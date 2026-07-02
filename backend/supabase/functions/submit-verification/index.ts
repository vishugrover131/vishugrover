// Supabase Edge Function: submit-verification
//
// MVP placeholder for the identity verification flow. Accepts the storage
// paths of an already-uploaded government ID photo and selfie, records a
// `verification_requests` row, and flips the profile to `pending`.
//
// In production this is where you'd call a real KYC/liveness provider
// (e.g. Onfido, HyperVerge, IDfy). For the MVP it just queues the request
// for manual review in the admin panel.
//
// Invoke: POST /functions/v1/submit-verification
//   { "idDocumentPath": "verification/<uid>/id.jpg", "selfiePath": "verification/<uid>/selfie.jpg" }

import { createClient } from "jsr:@supabase/supabase-js@2";
import { corsHeaders } from "../_shared/cors.ts";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const authHeader = req.headers.get("Authorization") ?? "";
    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_ANON_KEY")!,
      { global: { headers: { Authorization: authHeader } } },
    );

    const { data: userRes, error: userErr } = await supabase.auth.getUser();
    if (userErr || !userRes?.user) return json({ error: "Not authenticated" }, 401);

    const body = await req.json();
    const { idDocumentPath, selfiePath } = body ?? {};
    if (!idDocumentPath || !selfiePath) {
      return json({ error: "idDocumentPath and selfiePath are required" }, 400);
    }

    const profileId = userRes.user.id;

    const { error: reqErr } = await supabase.from("verification_requests").insert({
      profile_id: profileId,
      id_document_url: idDocumentPath,
      selfie_url: selfiePath,
      status: "pending",
    });
    if (reqErr) return json({ error: reqErr.message }, 500);

    const { error: profileErr } = await supabase
      .from("profiles")
      .update({
        id_document_url: idDocumentPath,
        selfie_url: selfiePath,
        verification_status: "pending",
      })
      .eq("id", profileId);
    if (profileErr) return json({ error: profileErr.message }, 500);

    return json({ status: "pending", message: "Verification submitted for review" });
  } catch (e) {
    console.error(e);
    return json({ error: "Internal error" }, 500);
  }
});

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}
