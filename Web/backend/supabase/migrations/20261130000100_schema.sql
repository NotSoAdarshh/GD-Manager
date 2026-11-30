create schema private;
revoke all on schema private from public, anon, authenticated, service_role;

alter default privileges revoke execute on functions from public;
alter default privileges in schema public revoke execute on functions from public, anon, authenticated, service_role;
alter default privileges in schema private revoke execute on functions from public, anon, authenticated, service_role;

create type public.lab_dataset as enum ('sample', 'live');
create type public.staff_role as enum ('owner', 'staff');
create type public.case_status as enum ('received', 'in_production', 'ready', 'on_hold', 'delivered', 'cancelled');
create type public.case_event_kind as enum (
  'received', 'edited', 'started', 'ready', 'reworked', 'held', 'resumed',
  'delivered', 'cancelled', 'reopened', 'note'
);

create table public.lab_settings (
  dataset public.lab_dataset primary key,
  timezone text not null,
  version integer not null default 1 check (version > 0)
);

create function private.validate_lab_timezone()
returns trigger language plpgsql set search_path = '' as $$
begin
  if not exists (select 1 from pg_catalog.pg_timezone_names where name = new.timezone) then
    raise sqlstate 'PT400' using message = 'Choose a valid IANA timezone.', detail = 'timezone';
  end if;
  return new;
end;
$$;

create trigger validate_lab_timezone before insert or update of timezone on public.lab_settings
for each row execute function private.validate_lab_timezone();

create table public.staff_profiles (
  user_id uuid primary key references auth.users (id),
  dataset public.lab_dataset not null references public.lab_settings (dataset),
  display_name text not null check (display_name ~ '[^[:space:]]'),
  role public.staff_role not null,
  active boolean not null default true,
  unique (dataset, user_id)
);

create table public.doctors (
  id uuid primary key default gen_random_uuid(),
  dataset public.lab_dataset not null references public.lab_settings (dataset),
  name text not null check (name ~ '[^[:space:]]'),
  clinic text not null check (clinic ~ '[^[:space:]]'),
  phone text,
  email text,
  active boolean not null default true,
  version integer not null default 1 check (version > 0),
  unique (dataset, id)
);

create sequence private.sample_case_numbers;
create sequence private.live_case_numbers;

create table public.cases (
  id uuid primary key default gen_random_uuid(),
  dataset public.lab_dataset not null references public.lab_settings (dataset),
  case_number bigint not null check (case_number > 0),
  gd_number text generated always as (
    'GD-' || lpad(case_number::text, greatest(6, length(case_number::text)), '0')
  ) stored,
  doctor_id uuid not null,
  clinic_reference text not null check (clinic_reference ~ '[^[:space:]]'),
  received_on date not null,
  due_on date not null,
  status public.case_status not null default 'received',
  held_from_status public.case_status,
  hold_reason text,
  instructions text,
  original_case_id uuid,
  version integer not null default 1 check (version > 0),
  created_by uuid not null,
  updated_by uuid not null,
  created_at timestamptz not null default clock_timestamp(),
  updated_at timestamptz not null default clock_timestamp(),
  unique (dataset, id),
  unique (dataset, case_number),
  foreign key (dataset, doctor_id) references public.doctors (dataset, id),
  foreign key (dataset, original_case_id) references public.cases (dataset, id),
  foreign key (dataset, created_by) references public.staff_profiles (dataset, user_id),
  foreign key (dataset, updated_by) references public.staff_profiles (dataset, user_id),
  check (original_case_id is distinct from id),
  check (isfinite(received_on) and isfinite(due_on) and due_on >= received_on),
  check (
    (status = 'on_hold' and held_from_status is not null
      and held_from_status in ('received', 'in_production', 'ready')
      and hold_reason is not null and hold_reason ~ '[^[:space:]]')
    or (status <> 'on_hold' and held_from_status is null and hold_reason is null)
  )
);

create table public.work_items (
  id uuid primary key default gen_random_uuid(),
  dataset public.lab_dataset not null,
  case_id uuid not null,
  position integer not null check (position > 0),
  work_type text not null check (work_type ~ '[^[:space:]]'),
  quantity integer not null check (quantity > 0),
  other_description text,
  tooth_or_arch jsonb,
  material text,
  shade text,
  instructions text,
  unique (dataset, case_id, position) deferrable initially deferred,
  foreign key (dataset, case_id) references public.cases (dataset, id),
  check (lower(work_type) <> 'other' or (other_description is not null and other_description ~ '[^[:space:]]'))
);

create table public.case_events (
  id uuid primary key default gen_random_uuid(),
  dataset public.lab_dataset not null,
  case_id uuid not null,
  event_number integer not null check (event_number > 0),
  case_version integer not null check (case_version > 0),
  kind public.case_event_kind not null,
  actor_id uuid not null,
  occurred_at timestamptz not null default clock_timestamp(),
  request_id uuid not null,
  changes jsonb not null,
  reason text,
  note text,
  unique (case_id, event_number),
  unique (actor_id, request_id),
  foreign key (dataset, case_id) references public.cases (dataset, id),
  foreign key (dataset, actor_id) references public.staff_profiles (dataset, user_id)
);

create function private.reject_event_changes()
returns trigger language plpgsql set search_path = '' as $$
begin
  raise sqlstate 'PT403' using message = 'Case history is append-only.';
end;
$$;

create trigger immutable_case_events before update or delete or truncate on public.case_events
for each statement execute function private.reject_event_changes();

create table private.write_receipts (
  dataset public.lab_dataset not null,
  actor_id uuid not null,
  request_id uuid not null,
  operation text not null,
  fingerprint bytea,
  result jsonb not null,
  primary key (actor_id, request_id),
  foreign key (dataset, actor_id) references public.staff_profiles (dataset, user_id)
);

create index cases_due_idx on public.cases (dataset, due_on, case_number);
create index cases_open_due_idx on public.cases (dataset, due_on, case_number)
  where status in ('received', 'in_production', 'ready', 'on_hold');
create index cases_doctor_due_idx on public.cases (dataset, doctor_id, due_on, case_number);
create index cases_status_due_idx on public.cases (dataset, status, due_on, case_number);
create index cases_clinic_reference_idx on public.cases (dataset, lower(clinic_reference));
create index cases_original_idx on public.cases (dataset, original_case_id) where original_case_id is not null;
create index cases_gd_number_idx on public.cases (dataset, gd_number text_pattern_ops);
create index doctors_name_idx on public.doctors (dataset, lower(name), id);
create index doctors_clinic_idx on public.doctors (dataset, lower(clinic), id);
create index case_events_time_idx on public.case_events (dataset, case_id, occurred_at desc);

create function private.authorized_dataset(p_require_owner boolean default false)
returns public.lab_dataset language sql stable security definer set search_path = '' as $$
  select profile.dataset
  from public.staff_profiles as profile
  where profile.user_id = (select auth.uid())
    and profile.active
    and (select auth.jwt()->>'is_anonymous') is distinct from 'true'
    and (not p_require_owner or profile.role = 'owner')
    and (profile.role = 'staff' or (
      (select auth.jwt()->>'aal') = 'aal2'
      and exists (
        select 1 from auth.sessions as session
        where session.id = (select nullif(auth.jwt()->>'session_id', '')::uuid)
          and session.user_id = profile.user_id
      )
      and exists (
        select 1 from auth.mfa_factors as factor
        where factor.user_id = profile.user_id and factor.factor_type = 'totp' and factor.status = 'verified'
      )
    ));
$$;

create function private.require_staff(p_require_owner boolean default false)
returns public.staff_profiles language plpgsql stable set search_path = '' as $$
declare
  profile public.staff_profiles;
begin
  select * into profile from public.staff_profiles
  where user_id = (select auth.uid()) and dataset = private.authorized_dataset(p_require_owner);
  if not found then
    raise sqlstate 'PT403' using message = 'An active lab account with the required sign-in level is needed.';
  end if;
  return profile;
end;
$$;

alter table public.lab_settings enable row level security;
alter table public.staff_profiles enable row level security;
alter table public.doctors enable row level security;
alter table public.cases enable row level security;
alter table public.work_items enable row level security;
alter table public.case_events enable row level security;

revoke all on public.lab_settings, public.staff_profiles, public.doctors, public.cases,
  public.work_items, public.case_events from public, anon, authenticated, service_role;
grant select on public.lab_settings, public.staff_profiles, public.doctors, public.cases,
  public.work_items, public.case_events to authenticated;
grant execute on function private.authorized_dataset(boolean) to authenticated;

create policy read_own_profile on public.staff_profiles for select to authenticated
using (user_id = (select auth.uid()) and (select auth.jwt()->>'is_anonymous') is distinct from 'true');
create policy owners_read_staff on public.staff_profiles for select to authenticated
using (dataset = (select private.authorized_dataset(true)));
create policy read_lab_settings on public.lab_settings for select to authenticated
using (dataset = (select private.authorized_dataset()));
create policy read_doctors on public.doctors for select to authenticated
using (dataset = (select private.authorized_dataset()));
create policy read_cases on public.cases for select to authenticated
using (dataset = (select private.authorized_dataset()));
create policy read_work_items on public.work_items for select to authenticated
using (dataset = (select private.authorized_dataset()));
create policy read_case_events on public.case_events for select to authenticated
using (dataset = (select private.authorized_dataset()));
