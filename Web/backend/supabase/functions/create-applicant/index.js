import { createClient } from "npm:@supabase/supabase-js@2.90.1";

const origin = Deno.env.get("ALLOWED_ORIGIN") ?? Deno.env.get("SUPABASE_AUTH_SITE_URL") ?? "http://127.0.0.1:5173";
const headers = {
  "Access-Control-Allow-Origin": origin,
  "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Vary": "Origin",
};

function respond(body, status) {
  return Response.json(body, { status, headers });
}

Deno.serve(async (request) => {
  if (request.method === "OPTIONS") return new Response(null, { status: 204, headers });
  if (request.method !== "POST") return respond({ error: "Use POST to create an account." }, 405);

  const body = await request.json().catch(() => null);
  const email = typeof body?.email === "string" ? body.email.trim() : "";
  const password = body?.password;
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+$/.test(email) ||
    typeof password !== "string" || password.length < 8 || new TextEncoder().encode(password).length > 72) {
    return respond({ error: "Enter a valid email and password." }, 400);
  }

  try {
    const key = JSON.parse(Deno.env.get("SUPABASE_SECRET_KEYS") ?? "{}").default ??
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    const client = createClient(Deno.env.get("SUPABASE_URL"), key, {
      auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    });
    // Admin creation can create a new account only. The caller supplies no role,
    // provisioning metadata or account ID, and receives no session from this function.
    const { error } = await client.auth.admin.createUser({ email, password, email_confirm: true });
    if (error) return respond({ error: "Could not create an account." }, error.status >= 500 ? 503 : 400);
    return respond({ created: true }, 201);
  } catch {
    return respond({ error: "Account creation is temporarily unavailable." }, 503);
  }
});
