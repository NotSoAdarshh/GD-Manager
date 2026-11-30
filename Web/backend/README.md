# GD Dental Lab Supabase

Run the Supabase CLI from this directory. The migrations create one schema for the `sample` and `live` datasets. Each dataset gets its own case-number sequence and is usable after an administrator provisions its timezone and first owner.

## Hosted deployment

1. Use the lab's chosen Supabase organization, region and project. Confirm the live plan, retention and backups with the owner before using live records.
2. Sign in to the Supabase CLI and run `supabase link --project-ref PROJECT_REF`. Check the target and migrations with `supabase db push --remote --dry-run`, then apply with `supabase db push --remote`.
3. In Supabase Auth, disable public and anonymous signups and enable TOTP enrollment and verification. Set the Site URL to the app's HTTPS origin without a trailing slash. Configure the mail provider and install the [invitation](supabase/templates/invite.html) and [recovery](supabase/templates/recovery.html) templates. Review `supabase config diff` before applying configuration through the CLI. Override `SUPABASE_AUTH_SITE_URL` with the hosted origin when using configuration as code. The checked-in URL is for local Vite.
4. Deploy with `supabase functions deploy invite-staff --use-api`. The function uses the Supabase Auth credentials provided by the runtime. Set the allowed CORS origin secret with `supabase secrets set ALLOWED_ORIGIN=https://<hosted-origin>` (or rely on `SUPABASE_AUTH_SITE_URL`). Web and Android clients use the project URL and publishable key.
5. Push any pending migrations (e.g. `20261130000500_backend_hardening.sql`) using `supabase db push --remote`.
6. Once the web routes are available, invite the first owner for each dataset through Supabase Auth. Use a distinct email for each account. With the invited user's ID, run the following in the project's SQL Editor. Repeat with the chosen live timezone and live owner's details.

   ```sql
   select private.provision_first_owner(
     'sample',
     '<IANA timezone>',
     '<invited Auth user UUID>'::uuid,
     '<invited email>',
     '<owner display name>'
   );
   ```

Each owner accepts the invitation, sets a password and enrolls a TOTP factor. Verify the invitation and recovery routes, then exercise sample intake and sample/live isolation using the two invited accounts before enabling live use.

For a lost owner factor, the designated Supabase administrator verifies the owner through the lab's agreed contact, revokes their sessions and removes the lost factor through Supabase Auth administration. Record the reset in `private.owner_factor_resets` using the owner's dataset and user ID and the administrator's name in `performed_by`. The database records the time. The owner then signs in and verifies a replacement factor.

## Database contract

| Operation | Interface |
| --- | --- |
| Self-profile and case detail | Read `staff_profiles`, `cases`, `work_items` and `doctors` under RLS. Read linked remakes by `original_case_id`. |
| Paged reads | `list_register` takes the last `due_on` and `case_number` as its cursor. `list_doctors` takes the last name and ID. `list_case_history` pages backwards by `event_number`. `lab_clock` returns the server's date in the lab timezone. |
| Doctor writes | `save_doctor` creates a doctor when `p_doctor_id` is omitted and requires the displayed version when editing. `set_doctor_active` also requires that version. |
| Intake, edits and remakes | `save_case` takes the complete work-item list. Include IDs for existing items and omit IDs for added items. A normal intake supplies a doctor ID. An edit supplies its case ID and displayed version. A remake supplies the original case ID and its displayed version. When omitted on intake, the received date defaults to the lab's current date. |
| Case actions | `transition_case` accepts `start_production`, `mark_ready`, `return_to_production`, `hold`, `resume`, `deliver`, `cancel` and `reopen`. Supply the displayed version and any required reason. `add_case_note` writes an event without advancing the case version. |
| Owner actions | `set_lab_timezone` checks the displayed settings version. `set_staff_active` controls access. The `invite-staff` Edge Function accepts `email`, `display_name`, `role` and optional `resend` with the owner's bearer token. |
| Retries | Send the same `p_request_id` and payload after an interrupted save. Use `resolve_write` for an opaque pending ID kept at sign-out. It returns the committed receipt or cancels the unresolved request. |

Status RPCs use the enum values in the schema. On a stale write the API returns HTTP 409 with the latest record in the error details. Entries use server timestamps. The web password forms will consume the token hash from the fragment on `/auth/invite` and `/auth/recovery`.

## Production hardening notes

- **CORS**: `invite-staff` restricts allowed origins via `ALLOWED_ORIGIN` or `SUPABASE_AUTH_SITE_URL`. In production, set this secret via `supabase secrets set ALLOWED_ORIGIN=https://<app-domain>`.
- **Rate limiting**: API traffic is subject to Supabase API gateway limits. For public-facing endpoints or high volume, place a reverse proxy (Cloudflare/WAF) in front of the project or configure API rate limits in Supabase project settings.
- **Backups & uptime**: Ensure the project is on a paid plan before storing live clinical records to ensure continuous operation without auto-pausing and to maintain automated point-in-time recovery.
