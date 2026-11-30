create schema if not exists extensions;
create extension if not exists pg_trgm with schema extensions;

create index doctors_name_search_idx on public.doctors using gin (lower(name) extensions.gin_trgm_ops);
create index doctors_clinic_search_idx on public.doctors using gin (lower(clinic) extensions.gin_trgm_ops);
create index cases_reference_search_idx on public.cases using gin (lower(clinic_reference) extensions.gin_trgm_ops);

create function private.search_pattern(p_search text)
returns text language sql immutable set search_path = '' as $$
  select '%' || replace(replace(replace(lower(private.clean_text(p_search)), '!', '!!'), '%', '!%'), '_', '!_') || '%';
$$;

create function public.lab_clock()
returns table (timezone text, today date)
language plpgsql stable security definer set search_path = '' as $$
declare
  actor public.staff_profiles := private.require_staff();
begin
  return query select settings.timezone, (statement_timestamp() at time zone settings.timezone)::date
  from public.lab_settings as settings where settings.dataset = actor.dataset;
end;
$$;

create function public.list_doctors(
  p_search text default null,
  p_active_only boolean default false,
  p_after_name text default null,
  p_after_id uuid default null,
  p_limit integer default 50
)
returns setof public.doctors language plpgsql stable security definer set search_path = '' as $$
declare
  actor public.staff_profiles := private.require_staff();
  pattern text := private.search_pattern(p_search);
begin
  if (p_after_name is null) <> (p_after_id is null) then
    raise sqlstate 'PT400' using message = 'Provide both doctor cursor fields.';
  end if;
  return query
  select doctor.*
  from public.doctors as doctor
  where doctor.dataset = actor.dataset
    and (not coalesce(p_active_only, false) or doctor.active)
    and (pattern is null or lower(doctor.name) like pattern escape '!' or lower(doctor.clinic) like pattern escape '!')
    and (p_after_id is null or (lower(doctor.name), doctor.id) > (lower(p_after_name), p_after_id))
  order by lower(doctor.name), doctor.id
  limit least(greatest(coalesce(p_limit, 50), 1), 100);
end;
$$;

create function public.list_register(
  p_view text default 'open',
  p_search text default null,
  p_doctor_id uuid default null,
  p_status public.case_status default null,
  p_due_on date default null,
  p_work_type text default null,
  p_after_due_on date default null,
  p_after_case_number bigint default null,
  p_limit integer default 50
)
returns table (
  id uuid, case_number bigint, gd_number text, doctor_id uuid, doctor_name text, clinic text,
  clinic_reference text, received_on date, due_on date, status public.case_status, version integer,
  original_case_id uuid, urgency text, work_summary jsonb
)
language plpgsql stable security definer set search_path = '' as $$
declare
  actor public.staff_profiles := private.require_staff();
  search_term text := private.clean_text(p_search);
  pattern text := private.search_pattern(p_search);
  gd_prefix text := substring(upper(search_term) from '^GD-[0-9]*$');
  today date;
begin
  if p_view is null or p_view not in ('open', 'due_today', 'overdue', 'all') then
    raise sqlstate 'PT400' using message = 'Unknown register view.';
  end if;
  if (p_after_due_on is null) <> (p_after_case_number is null) then
    raise sqlstate 'PT400' using message = 'Provide both case cursor fields.';
  end if;
  select (statement_timestamp() at time zone timezone)::date into today
  from public.lab_settings where dataset = actor.dataset;

  return query
  with page as materialized (
    select job.*, doctor.name as doctor_name, doctor.clinic,
      job.status in ('received', 'in_production', 'ready', 'on_hold') as is_open
    from public.cases as job
    join public.doctors as doctor on doctor.dataset = job.dataset and doctor.id = job.doctor_id
    where job.dataset = actor.dataset
      and (p_view = 'all' or job.status in ('received', 'in_production', 'ready', 'on_hold'))
      and (p_view <> 'due_today' or job.due_on = today)
      and (p_view <> 'overdue' or job.due_on < today)
      and (p_doctor_id is null or job.doctor_id = p_doctor_id)
      and (p_status is null or job.status = p_status)
      and (p_due_on is null or job.due_on = p_due_on)
      and (pattern is null or job.gd_number like gd_prefix || '%'
        or lower(job.clinic_reference) like pattern escape '!'
        or lower(doctor.name) like pattern escape '!'
        or lower(doctor.clinic) like pattern escape '!')
      and (p_after_case_number is null or (job.due_on, job.case_number) > (p_after_due_on, p_after_case_number))
      and (p_work_type is null or exists (
        select 1 from public.work_items as item
        where item.dataset = job.dataset and item.case_id = job.id and lower(item.work_type) = lower(p_work_type)
      ))
    order by job.due_on, job.case_number
    limit least(greatest(coalesce(p_limit, 50), 1), 100)
  )
  select page.id, page.case_number, page.gd_number, page.doctor_id, page.doctor_name, page.clinic,
    page.clinic_reference, page.received_on, page.due_on, page.status, page.version, page.original_case_id,
    case when page.is_open and page.due_on < today then 'overdue'
      when page.is_open and page.due_on = today then 'due_today' end,
    summary.items
  from page
  cross join lateral (
    select jsonb_agg(jsonb_build_object('id', item.id, 'work_type', item.work_type, 'quantity', item.quantity,
      'other_description', item.other_description, 'tooth_or_arch', item.tooth_or_arch) order by item.position) as items
    from public.work_items as item where item.dataset = page.dataset and item.case_id = page.id
  ) as summary
  order by page.due_on, page.case_number;
end;
$$;

create function public.list_case_history(
  p_case_id uuid, p_before_event_number integer default null, p_limit integer default 50
)
returns table (
  id uuid, event_number integer, case_version integer, kind public.case_event_kind, actor_id uuid,
  actor_name text, occurred_at timestamptz, changes jsonb, reason text, note text
)
language plpgsql stable security definer set search_path = '' as $$
declare
  actor public.staff_profiles := private.require_staff();
begin
  return query
  select event.id, event.event_number, event.case_version, event.kind, event.actor_id,
    staff.display_name, event.occurred_at, event.changes, event.reason, event.note
  from public.case_events as event
  join public.staff_profiles as staff on staff.dataset = event.dataset and staff.user_id = event.actor_id
  where event.dataset = actor.dataset and event.case_id = p_case_id
    and (p_before_event_number is null or event.event_number < p_before_event_number)
  order by event.event_number desc
  limit least(greatest(coalesce(p_limit, 50), 1), 100);
end;
$$;

grant execute on function
  public.lab_clock(),
  public.list_doctors(text, boolean, text, uuid, integer),
  public.list_register(text, text, uuid, public.case_status, date, text, date, bigint, integer),
  public.list_case_history(uuid, integer, integer)
to authenticated;
