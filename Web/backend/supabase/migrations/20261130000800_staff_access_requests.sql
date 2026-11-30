-- Public sign-ups can supply user metadata. Bind invitations only after Auth marks
-- the account as invited, including when Auth sets invited_at after creating it.
create or replace function private.bind_invited_auth_user()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.invited_at is not null and new.raw_user_meta_data ? 'gd_invitation_id' then
    update private.staff_invitations set auth_user_id = new.id
    where id::text = new.raw_user_meta_data->>'gd_invitation_id'
      and email = lower(new.email) and auth_user_id is null;
  end if;
  return new;
end;
$$;

drop trigger bind_gd_invitation on auth.users;
create trigger bind_gd_invitation after insert or update of invited_at on auth.users
for each row execute function private.bind_invited_auth_user();

create table private.staff_access_requests (
  user_id uuid primary key references auth.users (id) on delete cascade,
  email text not null,
  display_name text not null,
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  requested_at timestamptz not null default now()
);

create function public.request_staff_access(p_display_name text default null)
returns text language plpgsql security definer set search_path = '' as $$
declare
  applicant uuid := auth.uid();
  applicant_email text;
  requested_name text := private.clean_text(p_display_name);
  result text;
begin
  if not private.has_password_session() then
    raise sqlstate 'PT403' using message = 'Sign in with your password to request staff access.';
  end if;
  select email into applicant_email from auth.users
  where id = applicant and email_confirmed_at is not null and invited_at is null;

  if applicant_email is null or exists (
    select 1 from public.staff_profiles where user_id = applicant
  ) then
    raise sqlstate 'PT403' using message = 'Staff access requests are available to confirmed accounts without a staff profile.';
  end if;

  if p_display_name is not null then
    if requested_name is null or length(requested_name) > 100 then
      raise sqlstate 'PT400' using message = 'Enter a name of 1 to 100 characters.';
    end if;
    insert into private.staff_access_requests (user_id, email, display_name)
    values (applicant, applicant_email, requested_name)
    on conflict (user_id) do nothing;
  end if;

  select status into result from private.staff_access_requests where user_id = applicant;
  return result;
end;
$$;

create function public.list_staff_access_requests()
returns table (user_id uuid, email text, display_name text)
language plpgsql stable security definer set search_path = '' as $$
declare
  reviewer public.staff_profiles := private.require_staff(true);
begin
  -- Public applicants request access to the live lab. Sample owners use invitations.
  if reviewer.dataset = 'live' then
    return query select request.user_id, request.email, request.display_name
    from private.staff_access_requests as request
    where request.status = 'pending'
    order by request.requested_at, request.user_id;
  end if;
end;
$$;

create function public.review_staff_access_request(p_user_id uuid, p_approve boolean)
returns void language plpgsql security definer set search_path = '' as $$
declare
  reviewer public.staff_profiles := private.lock_owner();
  request private.staff_access_requests;
begin
  if reviewer.dataset <> 'live' then
    raise sqlstate 'PT403' using message = 'Only a live lab owner can review access requests.';
  end if;
  if p_approve is null then
    raise sqlstate 'PT400' using message = 'Choose whether to approve the request.';
  end if;

  select * into request from private.staff_access_requests where user_id = p_user_id for update;
  if not found or request.status <> 'pending' then
    raise sqlstate 'PT409' using message = 'This request has already been reviewed or is unavailable.';
  end if;

  if p_approve then
    perform 1 from auth.users
    where id = request.user_id and email = request.email
      and email_confirmed_at is not null and invited_at is null and deleted_at is null
      and (banned_until is null or banned_until <= statement_timestamp());
    if not found then
      raise sqlstate 'PT409' using message = 'This account is no longer eligible for staff access.';
    end if;

    insert into public.staff_profiles (user_id, dataset, display_name, role)
    values (request.user_id, reviewer.dataset, request.display_name, 'staff')
    on conflict (user_id) do nothing;
    if not found then
      raise sqlstate 'PT409' using message = 'This account already has a staff profile.';
    end if;
  end if;

  update private.staff_access_requests set status = case when p_approve then 'approved' else 'rejected' end
  where user_id = request.user_id;
end;
$$;

revoke all on function public.request_staff_access(text), public.list_staff_access_requests(),
  public.review_staff_access_request(uuid, boolean) from public, anon, authenticated, service_role;
grant execute on function public.request_staff_access(text), public.list_staff_access_requests(),
  public.review_staff_access_request(uuid, boolean) to authenticated;
