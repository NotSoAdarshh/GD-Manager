create policy "Lab members receive changes for their dataset"
on realtime.messages for select to authenticated
using (
  extension = 'broadcast'
  and realtime.topic() = 'lab-changes:' || (select private.authorized_dataset())::text
);

create function private.broadcast_lab_change()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  -- Notify clients to read through their existing RLS policies. The message contains no row data.
  perform realtime.send('{}'::jsonb, 'changed',
    'lab-changes:' || (case when tg_op = 'DELETE' then old.dataset else new.dataset end)::text, true);
  return null;
end;
$$;

create trigger broadcast_case_changes after update or delete on public.cases
for each row execute function private.broadcast_lab_change();

create trigger broadcast_doctor_changes after update or delete on public.doctors
for each row execute function private.broadcast_lab_change();

create trigger broadcast_work_item_changes after insert or update or delete on public.work_items
for each row execute function private.broadcast_lab_change();

create trigger broadcast_case_event_changes after insert on public.case_events
for each row execute function private.broadcast_lab_change();

create trigger broadcast_lab_settings_changes after update on public.lab_settings
for each row execute function private.broadcast_lab_change();
