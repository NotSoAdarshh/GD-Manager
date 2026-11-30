import { createClient } from "npm:@supabase/supabase-js@2.90.1";

const allowedOrigin = Deno.env.get("ALLOWED_ORIGIN") ?? Deno.env.get("SUPABASE_AUTH_SITE_URL") ?? "*";

const corsHeaders = {
  "Access-Control-Allow-Origin": allowedOrigin,
  "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  ...(allowedOrigin !== "*" && { "Vary": "Origin" }),
};

const authOptions = {
  persistSession: false,
  autoRefreshToken: false,
  detectSessionInUrl: false,
};

function respond(body, status = 200) {
  return Response.json(body, { status, headers: corsHeaders });
}

function projectKey(keyMap, legacyKey) {
  return JSON.parse(Deno.env.get(keyMap) ?? "{}").default ?? Deno.env.get(legacyKey);
}

function databaseError(error) {
  const match = /^PT([45][0-9]{2})$/.exec(error.code);
  return match
    ? respond({ error: error.message }, Number(match[1]))
    : respond({ error: "Staff invitation could not be saved. Retry with the same details." }, 500);
}

async function handleInvitation(request) {
  if (request.method === "OPTIONS") {
    return new Response(null, { status: 204, headers: corsHeaders });
  }
  if (request.method !== "POST") {
    return respond({ error: "Use POST to invite staff." }, 405);
  }

  const bearer = /^Bearer ([^\s]+)$/i.exec(request.headers.get("Authorization") ?? "");
  if (!bearer) {
    return respond({ error: "Sign in to invite staff." }, 401);
  }

  const url = Deno.env.get("SUPABASE_URL");
  const publishableKey = projectKey("SUPABASE_PUBLISHABLE_KEYS", "SUPABASE_ANON_KEY");
  const caller = createClient(url, publishableKey, {
    auth: authOptions,
    global: { headers: { Authorization: `Bearer ${bearer[1]}` } },
  });
  const { data: identity, error: identityError } = await caller.auth.getUser(bearer[1]);
  if (identityError && (!identityError.status || identityError.status >= 500)) {
    return respond({ error: "Sign-in verification is temporarily unavailable. Try again." }, 503);
  }
  if (identityError?.status === 429) {
    return respond({ error: "Too many sign-in verification requests. Try again shortly." }, 429);
  }
  if (identityError || !identity?.user) {
    return respond({ error: "Sign in to invite staff." }, 401);
  }

  const body = await request.json().catch(() => null);
  const { email, display_name: displayName, role, resend = false } = body ?? {};
  if (
    typeof email !== "string" || typeof displayName !== "string" ||
    (role !== "staff" && role !== "owner") || typeof resend !== "boolean"
  ) {
    return respond({ error: "Email, display name and role are required." }, 400);
  }

  const { data: invitation, error: prepareError } = await caller.rpc("prepare_staff_invitation", {
    p_email: email,
    p_display_name: displayName,
    p_role: role,
  });
  if (prepareError) return databaseError(prepareError);

  // Preparation verifies owner access and password authentication before the Auth administrative call.
  let accepted = invitation.accepted;
  let deliveryFailed = false;
  if (!invitation.invited || (resend && !accepted)) {
    const secretKey = projectKey("SUPABASE_SECRET_KEYS", "SUPABASE_SERVICE_ROLE_KEY");
    const admin = createClient(url, secretKey, { auth: authOptions });
    const { error } = await admin.auth.admin.inviteUserByEmail(invitation.email, {
      data: { gd_invitation_id: invitation.id },
    });
    accepted = resend && invitation.invited && error?.code === "email_exists";
    deliveryFailed = error !== null;
  }

  const { data: profile, error: completeError } = await caller.rpc("complete_staff_invitation", {
    p_invitation_id: invitation.id,
  });
  if (completeError?.code === "PT409" && deliveryFailed) {
    return respond({ error: "Auth could not send the invitation. Retry with the same details." }, 502);
  }
  if (completeError) return databaseError(completeError);
  if (resend && accepted) {
    return respond({ error: "This invitation was already accepted. Ask the recipient to request a password reset from the sign-in page." }, 409);
  }
  if (resend && deliveryFailed) {
    return respond({ error: "Auth could not resend the invitation." }, 502);
  }
  return respond(profile);
}

Deno.serve((request) => handleInvitation(request).catch(() =>
  respond({ error: "Staff invitation could not be saved. Retry with the same details." }, 500)
));
