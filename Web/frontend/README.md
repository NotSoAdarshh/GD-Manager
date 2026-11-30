# GD Dental Lab frontend

Start the local Supabase backend from `Web/backend` and run `npm run status` to obtain its Project URL and Publishable Key. If using the native runtime, keep `SUPABASE_EXPERIMENTAL_STACK=true` in the backend shell. See the [backend setup](../backend/README.md) for provisioning the initial invited owner.

In `Web/frontend/.env.local`, set the values printed for the **local** stack:

```dotenv
VITE_SUPABASE_URL=http://127.0.0.1:54321
VITE_SUPABASE_PUBLISHABLE_KEY=<local publishable key>
```

The URL above is the standard Docker default. Use the URL shown by your stack. The frontend uses the publishable key. Keep the service-role key on the server.

From `Web/frontend`:

```sh
npm install
npm run dev -- --host 127.0.0.1 --port 5173 --strictPort
```

Open [the local app](http://127.0.0.1:5173/). Use Mailpit at the URL printed by the backend to open the invitation, set a password, and sign in. The local Auth configuration uses the exact frontend origin above in invitation and recovery emails.

If the experimental native gateway returns `404 Function not found` for `invite-staff`, use the standard container-based Supabase stack to test that route. The database and Auth flows were verified with the native stack. The invitation handler was also verified separately with local Deno and the same Supabase database.
