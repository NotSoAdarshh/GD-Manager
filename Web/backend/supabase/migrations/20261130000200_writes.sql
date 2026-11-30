create function private.lock_request(p_actor uuid, p_request uuid)
returns void language plpgsql set search_path = '' as $$
begin
  if p_request is null then
    raise sqlstate 'PT400' using message = 'A request ID is required.', detail = 'request_id';
  end if;
  -- Both save and sign-out reconciliation lock this key, even when no receipt exists.
  perform pg_advisory_xact_lock(hashtextextended(p_actor::text || ':' || p_request::text, 0));
end;
$$;

create function private.request_fingerprint(p_input jsonb)
returns bytea language sql immutable set search_path = '' as $$
  select sha256(convert_to(p_input::text, 'UTF8'));
$$;

create function private.replay_write(
  p_actor public.staff_profiles, p_request uuid, p_operation text, p_input jsonb
)
returns jsonb language plpgsql set search_path = '' as $$
declare
  receipt private.write_receipts;
begin
  perform private.lock_request(p_actor.user_id, p_request);
  select * into receipt from private.write_receipts
  where actor_id = p_actor.user_id and request_id = p_request and dataset = p_actor.dataset;
  if not found then
    return null;
  end if;
  if receipt.operation = 'cancelled' then
    raise sqlstate 'PT409' using message = 'This request was cancelled.', detail = 'request_cancelled';
  end if;
  if receipt.operation <> p_operation or receipt.fingerprint is distinct from private.request_fingerprint(p_input) then
    raise sqlstate 'PT409' using message = 'This request ID already belongs to a different submission.',
      detail = 'request_mismatch';
  end if;
  return receipt.result;
end;
$$;

create function private.record_write(
  p_actor public.staff_profiles, p_request uuid, p_operation text, p_input jsonb, p_result jsonb
)
returns jsonb language sql set search_path = '' as $$
  insert into private.write_receipts (dataset, actor_id, request_id, operation, fingerprint, result)
  values (p_actor.dataset, p_actor.user_id, p_request, p_operation, private.request_fingerprint(p_input), p_result)
  returning result;
$$;

create function public.resolve_write(p_request_id uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  actor public.staff_profiles := private.require_staff();
  receipt private.write_receipts;
begin
  perform private.lock_request(actor.user_id, p_request_id);
  select * into receipt from private.write_receipts
  where actor_id = actor.user_id and request_id = p_request_id and dataset = actor.dataset;
  if not found then
    insert into private.write_receipts (dataset, actor_id, request_id, operation, result)
    values (actor.dataset, actor.user_id, p_request_id, 'cancelled', '{"outcome":"cancelled"}')
    returning * into receipt;
  end if;
  if receipt.operation = 'cancelled' then
    return receipt.result;
  end if;
  return jsonb_build_object('outcome', 'committed', 'operation', receipt.operation, 'result', receipt.result);
end;
$$;

create function private.clean_text(p_value text)
returns text language sql immutable set search_path = '' as $$
  select nullif(regexp_replace(p_value, '^[[:space:]]+|[[:space:]]+$', '', 'g'), '');
$$;

create function private.check_active_doctor(p_dataset public.lab_dataset, p_doctor uuid)
returns void language plpgsql set search_path = '' as $$
begin
  perform 1 from public.doctors where dataset = p_dataset and id = p_doctor and active for share;
  if not found then
    raise sqlstate 'PT400' using message = 'Choose an active referring doctor.', detail = 'doctor_id';
  end if;
end;
$$;

create function public.save_doctor(
  p_request_id uuid,
  p_name text,
  p_clinic text,
  p_phone text default null,
  p_email text default null,
  p_doctor_id uuid default null,
  p_expected_version integer default null
)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  actor public.staff_profiles := private.require_staff();
  input jsonb := jsonb_build_array(p_name, p_clinic, p_phone, p_email, p_doctor_id, p_expected_version);
  result jsonb;
  doctor public.doctors;
begin
  result := private.replay_write(actor, p_request_id, 'save_doctor', input);
  if result is not null then
    return result;
  end if;
  if private.clean_text(p_name) is null or private.clean_text(p_clinic) is null then
    raise sqlstate 'PT400' using message = 'Doctor name and clinic are required.';
  end if;
  if p_doctor_id is null then
    if p_expected_version is not null then
      raise sqlstate 'PT400' using message = 'A new doctor has no expected version.';
    end if;
    insert into public.doctors (dataset, name, clinic, phone, email)
    values (actor.dataset, private.clean_text(p_name), private.clean_text(p_clinic),
      private.clean_text(p_phone), private.clean_text(p_email))
    returning * into doctor;
  else
    select * into doctor from public.doctors where dataset = actor.dataset and id = p_doctor_id for update;
    if not found then
      raise sqlstate 'PT404' using message = 'Doctor not found.';
    end if;
    if p_expected_version is distinct from doctor.version then
      raise sqlstate 'PT409' using message = 'This doctor has changed.', detail = to_jsonb(doctor)::text;
    end if;
    update public.doctors set name = private.clean_text(p_name), clinic = private.clean_text(p_clinic),
      phone = private.clean_text(p_phone), email = private.clean_text(p_email), version = version + 1
    where id = doctor.id returning * into doctor;
  end if;
  return private.record_write(actor, p_request_id, 'save_doctor', input,
    jsonb_build_object('id', doctor.id, 'version', doctor.version));
end;
$$;

create function public.set_doctor_active(
  p_request_id uuid, p_doctor_id uuid, p_expected_version integer, p_active boolean
)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  actor public.staff_profiles := private.require_staff(true);
  input jsonb := jsonb_build_array(p_doctor_id, p_expected_version, p_active);
  result jsonb;
  doctor public.doctors;
begin
  result := private.replay_write(actor, p_request_id, 'set_doctor_active', input);
  if result is not null then
    return result;
  end if;
  if p_active is null then
    raise sqlstate 'PT400' using message = 'Doctor active status is required.';
  end if;
  select * into doctor from public.doctors where dataset = actor.dataset and id = p_doctor_id for update;
  if not found then
    raise sqlstate 'PT404' using message = 'Doctor not found.';
  end if;
  if p_expected_version is distinct from doctor.version then
    raise sqlstate 'PT409' using message = 'This doctor has changed.', detail = to_jsonb(doctor)::text;
  end if;
  if doctor.active is distinct from p_active then
    update public.doctors set active = p_active, version = version + 1 where id = doctor.id returning * into doctor;
  end if;
  return private.record_write(actor, p_request_id, 'set_doctor_active', input,
    jsonb_build_object('id', doctor.id, 'version', doctor.version, 'active', doctor.active));
end;
$$;

create function private.case_items(p_case public.cases)
returns jsonb language sql stable set search_path = '' as $$
  select coalesce(jsonb_object_agg(item.id, to_jsonb(item) - 'case_id' - 'dataset' - 'id'), '{}'::jsonb)
  from public.work_items as item where item.dataset = p_case.dataset and item.case_id = p_case.id;
$$;

create function private.case_snapshot(p_case public.cases)
returns jsonb language sql stable set search_path = '' as $$
  select (to_jsonb(p_case) - 'created_by' - 'updated_by' - 'created_at' - 'updated_at' - 'dataset' - 'version')
    || jsonb_build_object('work_items', private.case_items(p_case));
$$;

create function private.field_changes(p_before jsonb, p_after jsonb)
returns jsonb language sql immutable set search_path = '' as $$
  select coalesce(jsonb_object_agg(key, jsonb_build_object('before', prior.value, 'after', current.value)), '{}')
  from jsonb_each(p_before) as prior full join jsonb_each(p_after) as current using (key)
  where prior.value is distinct from current.value;
$$;

create function private.lock_case(p_dataset public.lab_dataset, p_case_id uuid)
returns public.cases language plpgsql set search_path = '' as $$
declare
  target public.cases;
begin
  select * into target from public.cases where dataset = p_dataset and id = p_case_id for update;
  if not found then
    raise sqlstate 'PT404' using message = 'Case not found.';
  end if;
  return target;
end;
$$;

create function private.check_case_version(p_case public.cases, p_expected_version integer)
returns void language plpgsql set search_path = '' as $$
begin
  if p_expected_version is distinct from p_case.version then
    raise sqlstate 'PT409' using message = 'This case has changed.',
      detail = (to_jsonb(p_case) || jsonb_build_object('work_items', private.case_items(p_case)))::text;
  end if;
end;
$$;

create function private.replace_case_items(p_case public.cases, p_items jsonb)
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

create function private.append_case_event(
  p_case public.cases, p_actor uuid, p_request uuid, p_kind public.case_event_kind,
  p_changes jsonb, p_reason text default null, p_note text default null
)
returns integer language sql set search_path = '' as $$
  -- Callers hold the case lock or are creating the case in this transaction.
  insert into public.case_events (dataset, case_id, event_number, case_version, kind, actor_id,
    request_id, changes, reason, note)
  values (p_case.dataset, p_case.id,
    (select coalesce(max(event_number), 0) + 1 from public.case_events where case_id = p_case.id),
    p_case.version, p_kind, p_actor, p_request, p_changes, p_reason, p_note)
  returning event_number;
$$;

create function private.case_result(p_case public.cases)
returns jsonb language sql immutable set search_path = '' as $$
  select jsonb_build_object('id', p_case.id, 'case_number', p_case.case_number, 'gd_number', p_case.gd_number,
    'version', p_case.version, 'status', p_case.status);
$$;

create function public.save_case(
  p_request_id uuid,
  p_clinic_reference text,
  p_due_on date,
  p_work_items jsonb,
  p_doctor_id uuid default null,
  p_received_on date default null,
  p_instructions text default null,
  p_case_id uuid default null,
  p_original_case_id uuid default null,
  p_expected_version integer default null
)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  actor public.staff_profiles := private.require_staff();
  input jsonb := jsonb_build_array(p_clinic_reference, p_due_on, p_work_items, p_doctor_id, p_received_on,
    p_instructions, p_case_id, p_original_case_id, p_expected_version);
  result jsonb;
  target public.cases;
  original public.cases;
  doctor_id uuid := p_doctor_id;
  received_on date := p_received_on;
  clinic_reference text := private.clean_text(p_clinic_reference);
  before_case jsonb;
  after_case jsonb;
  field_changes jsonb;
  item_changes jsonb;
begin
  result := private.replay_write(actor, p_request_id, 'save_case', input);
  if result is not null then
    return result;
  end if;
  if clinic_reference is null then
    raise sqlstate 'PT400' using message = 'The clinic reference is required.', detail = 'clinic_reference';
  end if;

  if p_case_id is not null then
    if p_original_case_id is not null then
      raise sqlstate 'PT400' using message = 'A case edit cannot set a remake link.';
    end if;
    target := private.lock_case(actor.dataset, p_case_id);
    perform private.check_case_version(target, p_expected_version);
    if target.status in ('delivered', 'cancelled') then
      raise sqlstate 'PT409' using message = 'Only open cases can be edited.', detail = to_jsonb(target)::text;
    end if;
    before_case := private.case_snapshot(target);
    received_on := coalesce(received_on, target.received_on);
    doctor_id := coalesce(doctor_id, target.doctor_id);
    if doctor_id <> target.doctor_id then
      if target.original_case_id is not null then
        raise sqlstate 'PT400' using message = 'A remake keeps the original referring doctor.', detail = 'doctor_id';
      end if;
      perform private.check_active_doctor(actor.dataset, doctor_id);
    end if;
  elsif p_original_case_id is not null then
    original := private.lock_case(actor.dataset, p_original_case_id);
    perform private.check_case_version(original, p_expected_version);
    if original.status <> 'delivered' then
      raise sqlstate 'PT409' using message = 'Only delivered cases can be remade.', detail = to_jsonb(original)::text;
    end if;
    doctor_id := original.doctor_id;
  else
    if p_expected_version is not null then
      raise sqlstate 'PT400' using message = 'An unlinked new case has no expected version.';
    end if;
    perform private.check_active_doctor(actor.dataset, doctor_id);
  end if;

  if received_on is null then
    select (statement_timestamp() at time zone timezone)::date into received_on
    from public.lab_settings where dataset = actor.dataset;
  end if;
  if p_due_on is null or not isfinite(received_on) or not isfinite(p_due_on) or p_due_on < received_on then
    raise sqlstate 'PT400' using message = 'The due date must be on or after the received date.', detail = 'due_on';
  end if;

  if p_case_id is null then
    if jsonb_typeof(p_work_items) is distinct from 'array' then
      raise sqlstate 'PT400' using message = 'At least one work item is required.', detail = 'work_items';
    end if;
    insert into public.cases (dataset, case_number, doctor_id, clinic_reference, received_on, due_on,
      instructions, original_case_id, created_by, updated_by)
    values (actor.dataset, case actor.dataset when 'sample' then nextval('private.sample_case_numbers')
      else nextval('private.live_case_numbers') end, doctor_id, clinic_reference, received_on, p_due_on,
      private.clean_text(p_instructions), p_original_case_id, actor.user_id, actor.user_id)
    returning * into target;
    perform private.replace_case_items(target, p_work_items);
    perform private.append_case_event(target, actor.user_id, p_request_id, 'received',
      jsonb_build_object('snapshot', private.case_snapshot(target)));
  else
    perform private.replace_case_items(target, p_work_items);
    target.doctor_id := doctor_id;
    target.clinic_reference := clinic_reference;
    target.received_on := received_on;
    target.due_on := p_due_on;
    target.instructions := private.clean_text(p_instructions);
    after_case := private.case_snapshot(target);
    field_changes := private.field_changes(before_case - 'work_items', after_case - 'work_items');
    item_changes := private.field_changes(before_case->'work_items', after_case->'work_items');
    if field_changes <> '{}' or item_changes <> '{}' then
      update public.cases as saved set doctor_id = target.doctor_id, clinic_reference = target.clinic_reference,
        received_on = target.received_on, due_on = target.due_on, instructions = target.instructions,
        version = saved.version + 1, updated_by = actor.user_id, updated_at = clock_timestamp()
      where saved.id = target.id returning saved.* into target;
      perform private.append_case_event(target, actor.user_id, p_request_id, 'edited',
        jsonb_build_object('fields', field_changes, 'work_items', item_changes));
    end if;
  end if;

  return private.record_write(actor, p_request_id, 'save_case', input, private.case_result(target));
end;
$$;

create function public.transition_case(
  p_request_id uuid, p_case_id uuid, p_expected_version integer, p_action text, p_reason text default null
)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  actor public.staff_profiles := private.require_staff(coalesce(p_action = 'reopen', false));
  input jsonb := jsonb_build_array(p_case_id, p_expected_version, p_action, p_reason);
  result jsonb;
  target public.cases;
  next_status public.case_status;
  next_held_from public.case_status;
  next_hold_reason text;
  event_kind public.case_event_kind;
  reason text := private.clean_text(p_reason);
  before_status jsonb;
  closed_from jsonb;
  event_changes jsonb;
begin
  result := private.replay_write(actor, p_request_id, 'transition_case', input);
  if result is not null then
    return result;
  end if;
  target := private.lock_case(actor.dataset, p_case_id);
  perform private.check_case_version(target, p_expected_version);
  before_status := jsonb_build_object('status', target.status,
    'held_from_status', target.held_from_status, 'hold_reason', target.hold_reason);

  case p_action
    when 'start_production' then
      if target.status = 'received' then
        next_status := 'in_production';
        event_kind := 'started';
      end if;
    when 'mark_ready' then
      if target.status = 'in_production' then
        next_status := 'ready';
        event_kind := 'ready';
      end if;
    when 'return_to_production' then
      if target.status = 'ready' then
        next_status := 'in_production';
        event_kind := 'reworked';
      end if;
    when 'hold' then
      if target.status in ('received', 'in_production', 'ready') then
        next_status := 'on_hold';
        next_held_from := target.status;
        next_hold_reason := reason;
        event_kind := 'held';
      end if;
    when 'resume' then
      if target.status = 'on_hold' then
        next_status := target.held_from_status;
        event_kind := 'resumed';
      end if;
    when 'deliver' then
      if target.status = 'ready' then
        next_status := 'delivered';
        event_kind := 'delivered';
      end if;
    when 'cancel' then
      if target.status not in ('delivered', 'cancelled') then
        next_status := 'cancelled';
        event_kind := 'cancelled';
      end if;
    when 'reopen' then
      if target.status in ('delivered', 'cancelled') then
        if exists (select 1 from public.cases where dataset = target.dataset and original_case_id = target.id) then
          raise sqlstate 'PT409' using message = 'A case with a linked remake cannot be reopened.',
            detail = to_jsonb(target)::text;
        end if;
        select changes->'closed_from' into strict closed_from from public.case_events
        where case_id = target.id and kind in ('delivered', 'cancelled')
        order by event_number desc limit 1;
        next_status := (closed_from->>'status')::public.case_status;
        next_held_from := (closed_from->>'held_from_status')::public.case_status;
        next_hold_reason := closed_from->>'hold_reason';
        event_kind := 'reopened';
      end if;
    else
      raise sqlstate 'PT400' using message = 'Unknown case action.', detail = 'action';
  end case;

  if next_status is null then
    raise sqlstate 'PT409' using message = 'This action is unavailable for the current case status.',
      detail = to_jsonb(target)::text;
  end if;
  if p_action in ('hold', 'cancel', 'return_to_production', 'reopen') and reason is null then
    raise sqlstate 'PT400' using message = 'A reason is required for this action.', detail = 'reason';
  end if;

  update public.cases set status = next_status, held_from_status = next_held_from, hold_reason = next_hold_reason,
    version = version + 1, updated_by = actor.user_id, updated_at = clock_timestamp()
  where id = target.id returning * into target;

  event_changes := jsonb_build_object('fields', private.field_changes(before_status,
    jsonb_build_object('status', target.status, 'held_from_status', target.held_from_status, 'hold_reason', target.hold_reason)));
  if event_kind in ('delivered', 'cancelled') then
    event_changes := event_changes || jsonb_build_object('closed_from', before_status);
  end if;
  perform private.append_case_event(target, actor.user_id, p_request_id, event_kind, event_changes, reason);
  return private.record_write(actor, p_request_id, 'transition_case', input, private.case_result(target));
end;
$$;

create function public.add_case_note(p_request_id uuid, p_case_id uuid, p_note text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  actor public.staff_profiles := private.require_staff();
  input jsonb := jsonb_build_array(p_case_id, p_note);
  result jsonb;
  target public.cases;
  event_number integer;
begin
  result := private.replay_write(actor, p_request_id, 'add_case_note', input);
  if result is not null then
    return result;
  end if;
  if private.clean_text(p_note) is null then
    raise sqlstate 'PT400' using message = 'Enter a note.', detail = 'note';
  end if;
  target := private.lock_case(actor.dataset, p_case_id);
  if target.status in ('delivered', 'cancelled') then
    raise sqlstate 'PT409' using message = 'Only open cases accept notes.', detail = to_jsonb(target)::text;
  end if;
  event_number := private.append_case_event(target, actor.user_id, p_request_id, 'note', '{}',
    p_note => private.clean_text(p_note));
  return private.record_write(actor, p_request_id, 'add_case_note', input,
    private.case_result(target) || jsonb_build_object('event_number', event_number));
end;
$$;

grant execute on function
  public.resolve_write(uuid),
  public.save_doctor(uuid, text, text, text, text, uuid, integer),
  public.set_doctor_active(uuid, uuid, integer, boolean),
  public.save_case(uuid, text, date, jsonb, uuid, date, text, uuid, uuid, integer),
  public.transition_case(uuid, uuid, integer, text, text),
  public.add_case_note(uuid, uuid, text)
to authenticated;
