create function private.has_password_session()
returns boolean language sql stable security definer set search_path = '' as $$
  select (select private.has_active_session())
    and exists (
      select 1
      from jsonb_array_elements(
        case jsonb_typeof(auth.jwt()->'amr')
          when 'array' then auth.jwt()->'amr'
          else '[]'::jsonb
        end
      ) as element
      where element->>'method' = 'password'
         or (jsonb_typeof(element) = 'string' and element #>> '{}' = 'password')
    );
$$;

revoke all on function private.has_password_session() from public, anon, authenticated, service_role;
grant execute on function private.has_password_session() to authenticated;

create or replace function private.authorized_dataset(p_require_owner boolean default false)
returns public.lab_dataset language sql stable security definer set search_path = '' as $$
  select profile.dataset
  from public.staff_profiles as profile
  where profile.user_id = (select auth.uid())
    and profile.active
    and (select private.has_password_session())
    and (not p_require_owner or profile.role = 'owner');
$$;

alter policy read_own_profile on public.staff_profiles
using (user_id = (select auth.uid()) and (select private.has_password_session()));

create or replace function private.working_owner(p_user_id uuid)
returns boolean language sql stable set search_path = '' as $$
  select exists (
    select 1 from auth.users as account
    where account.id = p_user_id
      and account.email_confirmed_at is not null
      and account.encrypted_password is not null
      and length(account.encrypted_password) > 0
      and account.deleted_at is null
      and (account.banned_until is null or account.banned_until <= statement_timestamp())
  );
$$;

create or replace function private.keep_working_owner()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.dataset <> old.dataset or new.user_id <> old.user_id then
    raise sqlstate 'PT400' using message = 'An existing staff profile keeps its account and dataset.';
  end if;
  if old.role = 'owner' and old.active and (not new.active or new.role <> 'owner') then
    perform 1 from public.lab_settings where dataset = old.dataset for update;
    if private.working_owner(old.user_id) and not exists (
      select 1 from public.staff_profiles as profile
      where profile.dataset = old.dataset and profile.user_id <> old.user_id
        and profile.role = 'owner' and profile.active and private.working_owner(profile.user_id)
    ) then
      raise sqlstate 'PT409' using message = 'Keep another active owner with a configured password.';
    end if;
  end if;
  return new;
end;
$$;

create or replace function private.provision_first_owner(
  p_dataset public.lab_dataset, p_timezone text, p_auth_user_id uuid, p_email text, p_display_name text
)
returns void language plpgsql set search_path = '' as $$
begin
  if not exists (
    select 1 from auth.users
    where id = p_auth_user_id and lower(email) = lower(private.clean_text(p_email)) and invited_at is not null
  ) or exists (
    select 1 from private.staff_invitations
    where email = lower(private.clean_text(p_email)) or auth_user_id = p_auth_user_id
  ) or exists (
    select 1 from public.staff_profiles
    where user_id = p_auth_user_id and (dataset <> p_dataset or role <> 'owner')
  ) then
    raise sqlstate 'PT400' using message = 'Use the ID and email of the intended Auth invitation.';
  end if;

  insert into public.lab_settings (dataset, timezone)
  values (p_dataset, private.clean_text(p_timezone)) on conflict (dataset) do nothing;
  perform 1 from public.lab_settings where dataset = p_dataset for update;
  if exists (select 1 from public.staff_profiles where dataset = p_dataset and role = 'owner') then
    if exists (
      select 1 from public.staff_profiles where dataset = p_dataset and user_id = p_auth_user_id and role = 'owner'
    ) then
      return;
    end if;
    raise sqlstate 'PT409' using message = 'This dataset already has a provisioned owner.';
  end if;
  insert into public.staff_profiles (user_id, dataset, display_name, role)
  values (p_auth_user_id, p_dataset, private.clean_text(p_display_name), 'owner')
  on conflict (user_id) do nothing;
end;
$$;

create or replace function private.provision_manual_first_owner(
  p_dataset public.lab_dataset,
  p_timezone text,
  p_auth_user_id uuid,
  p_email text,
  p_display_name text
)
returns void language plpgsql set search_path = '' as $$
declare
  normalized_email text := lower(private.clean_text(p_email));
  cleaned_timezone text := private.clean_text(p_timezone);
  cleaned_name text := private.clean_text(p_display_name);
begin
  if p_auth_user_id is null or normalized_email is null or cleaned_timezone is null or cleaned_name is null then
    raise sqlstate 'PT400' using message = 'All parameters are required.';
  end if;

  if not exists (
    select 1 from auth.users as account
    where account.id = p_auth_user_id
      and lower(account.email) = normalized_email
      and account.email_confirmed_at is not null
      and account.encrypted_password is not null
      and length(account.encrypted_password) > 0
      and account.deleted_at is null
      and (account.banned_until is null or account.banned_until <= statement_timestamp())
  ) then
    raise sqlstate 'PT400' using message = 'Use the ID and email of an active, password-configured Auth account.';
  end if;

  if exists (
    select 1 from public.staff_profiles
    where user_id = p_auth_user_id
      and (dataset <> p_dataset or role <> 'owner')
  ) or exists (
    select 1 from private.staff_invitations
    where email = normalized_email or auth_user_id = p_auth_user_id
  ) then
    raise sqlstate 'PT409' using message = 'This account is unavailable for owner provisioning.';
  end if;

  insert into public.lab_settings (dataset, timezone)
  values (p_dataset, cleaned_timezone) on conflict (dataset) do nothing;
  perform 1 from public.lab_settings where dataset = p_dataset for update;

  if exists (select 1 from public.staff_profiles where dataset = p_dataset and role = 'owner') then
    if exists (
      select 1 from public.staff_profiles where dataset = p_dataset and user_id = p_auth_user_id and role = 'owner'
    ) then
      return;
    end if;
    raise sqlstate 'PT409' using message = 'This dataset already has a provisioned owner.';
  end if;

  insert into public.staff_profiles (user_id, dataset, display_name, role)
  values (p_auth_user_id, p_dataset, cleaned_name, 'owner')
  on conflict (user_id) do nothing;
end;
$$;
