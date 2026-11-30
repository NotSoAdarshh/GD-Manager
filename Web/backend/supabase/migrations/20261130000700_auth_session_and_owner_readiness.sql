create or replace function private.has_active_session()
returns boolean language sql stable security definer set search_path = '' as $$
  select (select auth.jwt()->>'is_anonymous') is distinct from 'true'
    and exists (
      select 1
      from auth.sessions as session
      join auth.users as account on account.id = session.user_id
      where session.id = (
        select case
          when auth.jwt()->>'session_id' ~* '^[0-9a-f]{8}-([0-9a-f]{4}-){3}[0-9a-f]{12}$'
          then (auth.jwt()->>'session_id')::uuid
        end
      )
        and session.user_id = (select auth.uid())
        and account.deleted_at is null
        and (account.banned_until is null or account.banned_until <= statement_timestamp())
    );
$$;

create or replace function private.has_password_session()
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

create table private.owner_password_sign_ins (
  user_id uuid primary key references public.staff_profiles (user_id) on delete cascade
);

-- Preserve evidence for existing owners with a password-authenticated session.
insert into private.owner_password_sign_ins (user_id)
select profile.user_id
from public.staff_profiles as profile
where profile.role = 'owner' and exists (
  select 1 from auth.sessions as session
  join auth.mfa_amr_claims as claim on claim.session_id = session.id
  where session.user_id = profile.user_id and claim.authentication_method = 'password'
);

create or replace function private.working_owner(p_user_id uuid)
returns boolean language sql stable set search_path = '' as $$
  select exists (
    select 1 from auth.users as account
    where account.id = p_user_id
      and account.email_confirmed_at is not null
      and length(account.encrypted_password) > 0
      and account.deleted_at is null
      and (account.banned_until is null or account.banned_until <= statement_timestamp())
      -- An invitation can leave a generated password in Auth before the owner sets one.
      and (account.invited_at is null or exists (
        select 1 from private.owner_password_sign_ins as proof where proof.user_id = account.id
      ))
  );
$$;

create function public.get_own_staff_profile()
returns setof public.staff_profiles language plpgsql security definer set search_path = '' as $$
declare
  profile public.staff_profiles;
begin
  if not private.has_password_session() then
    return;
  end if;

  select * into profile from public.staff_profiles where user_id = (select auth.uid());
  if not found then
    return;
  end if;

  if profile.active and profile.role = 'owner' then
    insert into private.owner_password_sign_ins (user_id)
    values (profile.user_id) on conflict (user_id) do nothing;
  end if;

  return next profile;
end;
$$;

revoke all on function public.get_own_staff_profile() from public, anon, authenticated, service_role;
grant execute on function public.get_own_staff_profile() to authenticated;
