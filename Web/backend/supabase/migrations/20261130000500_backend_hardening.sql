create function private.has_active_session()
returns boolean language sql stable security definer set search_path = '' as $$
  select (select auth.jwt()->>'is_anonymous') is distinct from 'true'
    and exists (
      select 1
      from auth.sessions as session
      join auth.users as account on account.id = session.user_id
      where session.id = (
        select case when pg_input_is_valid(auth.jwt()->>'session_id', 'uuid')
          then (auth.jwt()->>'session_id')::uuid end
      )
        and session.user_id = (select auth.uid())
        and account.deleted_at is null
        and (account.banned_until is null or account.banned_until <= statement_timestamp())
    );
$$;

revoke all on function private.has_active_session() from public, anon, authenticated, service_role;
grant execute on function private.has_active_session() to authenticated;

create or replace function private.authorized_dataset(p_require_owner boolean default false)
returns public.lab_dataset language sql stable security definer set search_path = '' as $$
  select profile.dataset
  from public.staff_profiles as profile
  where profile.user_id = (select auth.uid())
    and profile.active
    and (select private.has_active_session())
    and (not p_require_owner or profile.role = 'owner')
    and (profile.role = 'staff' or (
      (select auth.jwt()->>'aal') = 'aal2'
      and exists (
        select 1 from auth.mfa_factors as factor
        where factor.user_id = profile.user_id and factor.factor_type = 'totp' and factor.status = 'verified'
      )
    ));
$$;

alter policy read_own_profile on public.staff_profiles
using (user_id = (select auth.uid()) and (select private.has_active_session()));

create or replace function private.working_owner(p_user_id uuid)
returns boolean language sql stable set search_path = '' as $$
  select exists (
    select 1 from auth.users as account
    join auth.mfa_factors as factor on factor.user_id = account.id
    where account.id = p_user_id and account.invited_at is not null and account.email_confirmed_at is not null
      and account.deleted_at is null
      and (account.banned_until is null or account.banned_until <= statement_timestamp())
      and factor.factor_type = 'totp' and factor.status = 'verified'
  );
$$;

create or replace function private.replace_case_items(p_case public.cases, p_items jsonb)
returns void language plpgsql set search_path = '' as $$
declare
  item jsonb;
  item_id uuid;
  item_position integer := 0;
  submitted_ids uuid[] := '{}';
  allowed_ids uuid[];
  work_type text;
  other_description text;
  quantity numeric;
begin
  if jsonb_typeof(p_items) is distinct from 'array' then
    raise sqlstate 'PT400' using message = 'At least one work item is required.', detail = 'work_items';
  end if;
  if jsonb_array_length(p_items) = 0 then
    raise sqlstate 'PT400' using message = 'At least one work item is required.', detail = 'work_items';
  end if;

  select coalesce(array_agg(id), '{}') into allowed_ids from public.work_items
  where dataset = p_case.dataset and case_id = p_case.id;

  for item in select value from jsonb_array_elements(p_items)
  loop
    item_position := item_position + 1;
    if jsonb_typeof(item) is distinct from 'object'
      or jsonb_typeof(item->'quantity') is distinct from 'number'
      or jsonb_typeof(item->'work_type') is distinct from 'string' then
      raise sqlstate 'PT400' using message = 'Enter a work type and whole-number quantity for every item.', detail = 'work_items';
    end if;
    quantity := (item->>'quantity')::numeric;
    work_type := private.clean_text(item->>'work_type');
    other_description := private.clean_text(item->>'other_description');
    if quantity < 1 or quantity > 2147483647 or trunc(quantity) <> quantity then
      raise sqlstate 'PT400' using message = 'Work item quantity must be a positive whole number.', detail = 'work_items';
    end if;
    if work_type is null or (lower(work_type) = 'other'
      and (jsonb_typeof(item->'other_description') is distinct from 'string' or other_description is null)) then
      raise sqlstate 'PT400' using message = 'A work type is required and Other needs a description.', detail = 'work_items';
    end if;

    if item->>'id' is not null and not pg_input_is_valid(item->>'id', 'uuid') then
      raise sqlstate 'PT400' using message = 'The work item ID must be a valid UUID.', detail = 'work_items';
    end if;
    item_id := (item->>'id')::uuid;
    if item_id is null then
      item_id := gen_random_uuid();
    elsif item_id = any(submitted_ids) or not (item_id = any(allowed_ids)) then
      raise sqlstate 'PT400' using message = 'An existing work item must belong to this case and appear once.',
        detail = 'work_items';
    end if;
    submitted_ids := array_append(submitted_ids, item_id);

    insert into public.work_items (id, dataset, case_id, position, work_type, quantity, other_description,
      tooth_or_arch, material, shade, instructions)
    values (item_id, p_case.dataset, p_case.id, item_position, work_type, quantity::integer, other_description,
      nullif(item->'tooth_or_arch', 'null'::jsonb), private.clean_text(item->>'material'),
      private.clean_text(item->>'shade'), private.clean_text(item->>'instructions'))
    on conflict (id) do update set position = excluded.position, work_type = excluded.work_type,
      quantity = excluded.quantity, other_description = excluded.other_description, tooth_or_arch = excluded.tooth_or_arch,
      material = excluded.material, shade = excluded.shade, instructions = excluded.instructions
    where work_items.dataset = p_case.dataset and work_items.case_id = p_case.id;
  end loop;

  delete from public.work_items
  where dataset = p_case.dataset and case_id = p_case.id and not (id = any(submitted_ids));
end;
$$;
