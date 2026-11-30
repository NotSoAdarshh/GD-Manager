create function private.working_owner(p_user_id uuid)
returns boolean language sql stable set search_path = '' as $$
  select exists (
    select 1 from auth.users
    join auth.mfa_factors as factor on factor.user_id = users.id
    where users.id = p_user_id and users.invited_at is not null and users.email_confirmed_at is not null
      and factor.factor_type = 'totp' and factor.status = 'verified'
  );
$$;

create function private.keep_working_owner()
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
      raise sqlstate 'PT409' using message = 'Keep another active owner with a verified authenticator.';
    end if;
  end if;
  return new;
end;
$$;

create trigger preserve_owner_access before update on public.staff_profiles
for each row execute function private.keep_working_owner();

create function private.lock_owner()
returns public.staff_profiles language plpgsql set search_path = '' as $$
declare
  actor public.staff_profiles := private.require_staff(true);
begin
  perform 1 from public.lab_settings where dataset = actor.dataset for update;
  return private.require_staff(true);
end;
$$;

create function public.set_staff_active(p_request_id uuid, p_user_id uuid, p_active boolean)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  actor public.staff_profiles := private.require_staff(true);
  input jsonb := jsonb_build_array(p_user_id, p_active);
  result jsonb;
  target public.staff_profiles;
begin
  result := private.replay_write(actor, p_request_id, 'set_staff_active', input);
  if result is not null then
    return result;
  end if;
  actor := private.lock_owner();
  if p_active is null then
    raise sqlstate 'PT400' using message = 'Staff active status is required.';
  end if;
  update public.staff_profiles set active = p_active
  where dataset = actor.dataset and user_id = p_user_id returning * into target;
  if not found then
    raise sqlstate 'PT404' using message = 'Staff profile not found.';
  end if;
  return private.record_write(actor, p_request_id, 'set_staff_active', input,
    jsonb_build_object('id', target.user_id, 'active', target.active));
end;
$$;

create function public.set_lab_timezone(p_request_id uuid, p_expected_version integer, p_timezone text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  actor public.staff_profiles := private.require_staff(true);
  input jsonb := jsonb_build_array(p_expected_version, p_timezone);
  result jsonb;
  settings public.lab_settings;
begin
  result := private.replay_write(actor, p_request_id, 'set_lab_timezone', input);
  if result is not null then
    return result;
  end if;
  actor := private.lock_owner();
  select * into strict settings from public.lab_settings where dataset = actor.dataset;
  if settings.version is distinct from p_expected_version then
    raise sqlstate 'PT409' using message = 'The lab settings have changed.', detail = to_jsonb(settings)::text;
  end if;
  update public.lab_settings set timezone = private.clean_text(p_timezone), version = version + 1
  where dataset = actor.dataset returning * into settings;
  return private.record_write(actor, p_request_id, 'set_lab_timezone', input,
    jsonb_build_object('timezone', settings.timezone, 'version', settings.version));
end;
$$;

create table private.staff_invitations (
  id uuid primary key default gen_random_uuid(),
  email text not null unique,
  dataset public.lab_dataset not null references public.lab_settings (dataset),
  display_name text not null,
  role public.staff_role not null,
  invited_by uuid not null,
  auth_user_id uuid unique references auth.users (id),
  foreign key (dataset, invited_by) references public.staff_profiles (dataset, user_id)
);

create function private.bind_invited_auth_user()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  -- Bind only at Auth user creation. The marker never grants a role or dataset.
  if new.raw_user_meta_data ? 'gd_invitation_id' then
    update private.staff_invitations set auth_user_id = new.id
    where id::text = new.raw_user_meta_data->>'gd_invitation_id'
      and email = lower(new.email) and auth_user_id is null;
  end if;
  return new;
end;
$$;

create trigger bind_gd_invitation after insert on auth.users
for each row execute function private.bind_invited_auth_user();

create function public.prepare_staff_invitation(p_email text, p_display_name text, p_role public.staff_role)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  actor public.staff_profiles := private.lock_owner();
  normalized_email text := lower(private.clean_text(p_email));
  display_name text := private.clean_text(p_display_name);
  invitation private.staff_invitations;
  invited boolean;
  accepted boolean;
begin
  if normalized_email is null or normalized_email !~ '^[^[:space:]@]+@[^[:space:]@]+$'
    or display_name is null or p_role is null then
    raise sqlstate 'PT400' using message = 'Email, display name and role are required.';
  end if;

  insert into private.staff_invitations (email, display_name, role, dataset, invited_by)
  values (normalized_email, display_name, p_role, actor.dataset, actor.user_id)
  on conflict (email) do nothing;

  select * into strict invitation from private.staff_invitations
  where email = normalized_email for update;

  if invitation.dataset <> actor.dataset or invitation.role <> p_role or invitation.display_name <> display_name
    or exists (
      select 1 from auth.users
      where lower(email) = normalized_email and id is distinct from invitation.auth_user_id
    ) then
    raise sqlstate 'PT409' using message = 'This email is unavailable for the requested invitation.';
  end if;
  select invited_at is not null, email_confirmed_at is not null into invited, accepted
  from auth.users where id = invitation.auth_user_id;
  return jsonb_build_object('id', invitation.id, 'email', invitation.email,
    'invited', coalesce(invited, false), 'accepted', coalesce(accepted, false));
end;
$$;

create function public.complete_staff_invitation(p_invitation_id uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  actor public.staff_profiles := private.lock_owner();
  invitation private.staff_invitations;
  profile public.staff_profiles;
begin
  select * into invitation from private.staff_invitations
  where id = p_invitation_id and dataset = actor.dataset for update;
  if not found then
    raise sqlstate 'PT404' using message = 'Invitation not found.';
  end if;
  if not exists (
    select 1 from auth.users
    where id = invitation.auth_user_id and lower(email) = invitation.email and invited_at is not null
  ) then
    raise sqlstate 'PT409' using message = 'The Auth invitation is pending.';
  end if;

  insert into public.staff_profiles (user_id, dataset, display_name, role)
  values (invitation.auth_user_id, invitation.dataset, invitation.display_name, invitation.role)
  on conflict (user_id) do nothing;

  select * into strict profile from public.staff_profiles where user_id = invitation.auth_user_id;
  if profile.dataset <> invitation.dataset then
    raise sqlstate 'PT409' using message = 'This account is unavailable for the requested invitation.';
  end if;
  return jsonb_build_object('id', profile.user_id, 'display_name', profile.display_name,
    'role', profile.role, 'active', profile.active);
end;
$$;

-- Trusted project administration runs this after sending the first Auth invitation.
create function private.provision_first_owner(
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
  values (p_auth_user_id, p_dataset, private.clean_text(p_display_name), 'owner');
end;
$$;

create table private.owner_factor_resets (
  id uuid primary key default gen_random_uuid(),
  dataset public.lab_dataset not null,
  user_id uuid not null,
  performed_by text not null check (performed_by ~ '[^[:space:]]'),
  recorded_at timestamptz not null default clock_timestamp(),
  foreign key (dataset, user_id) references public.staff_profiles (dataset, user_id)
);

grant execute on function
  public.set_staff_active(uuid, uuid, boolean),
  public.set_lab_timezone(uuid, integer, text),
  public.prepare_staff_invitation(text, text, public.staff_role),
  public.complete_staff_invitation(uuid)
to authenticated;
