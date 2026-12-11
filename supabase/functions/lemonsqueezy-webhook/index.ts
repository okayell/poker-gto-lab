// Supabase Edge Function: lemonsqueezy-webhook
// 接收 Lemon Squeezy 付款與訂閱事件，驗證 HMAC-SHA256 簽章後自動開通／取消 user_profiles.plan = 'pro'
//
// 部署步驟：
//   1. supabase secrets set LEMONSQUEEZY_WEBHOOK_SECRET="你的_signing_secret"
//   2. supabase functions deploy lemonsqueezy-webhook --no-verify-jwt
//   3. 將 Function URL 貼進 Lemon Squeezy Dashboard -> Settings -> Webhooks

import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

async function verifySignature(rawBody: string, signatureHex: string, secret: string): Promise<boolean> {
  if (!signatureHex || !secret) return false;
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey(
    "raw",
    enc.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const sigBuf = await crypto.subtle.sign("HMAC", key, enc.encode(rawBody));
  const expectedHex = Array.from(new Uint8Array(sigBuf))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
  return expectedHex.length === signatureHex.length && expectedHex === signatureHex.toLowerCase();
}

Deno.serve(async (req) => {
  if (req.method !== "POST") {
    return new Response("Method Not Allowed", { status: 405 });
  }

  const secret = Deno.env.get("LEMONSQUEEZY_WEBHOOK_SECRET") ?? "";
  const supabaseUrl = Deno.env.get("SUPABASE_URL") ?? "";
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";

  const rawBody = await req.text();
  const sig = req.headers.get("X-Signature") ?? "";
  const valid = await verifySignature(rawBody, sig, secret);
  if (!valid) {
    return new Response(JSON.stringify({ error: "Invalid webhook signature" }), { status: 401 });
  }

  const body = JSON.parse(rawBody);
  const eventName: string = body?.meta?.event_name ?? "";
  const customUserId: string | undefined = body?.meta?.custom_data?.user_id;
  const attrs = body?.data?.attributes ?? {};
  const email: string = attrs?.user_email ?? attrs?.customer_email ?? "";
  const externalId = String(body?.data?.id ?? "");

  const supabase = createClient(supabaseUrl, serviceRoleKey);

  // 優先使用 checkout[custom][user_id]，否則依 email 對應既有帳號
  let targetUserId = customUserId || null;
  if (!targetUserId && email) {
    const { data: prof } = await supabase
      .from("user_profiles")
      .select("id")
      .ilike("email", email)
      .maybeSingle();
    if (prof?.id) targetUserId = prof.id;
  }

  await supabase.from("billing_events").insert({
    provider: "lemonsqueezy",
    event_name: eventName,
    external_id: externalId,
    user_id: targetUserId,
    email,
    payload: body,
  });

  if (targetUserId) {
    const grantEvents = new Set(["order_created", "subscription_created", "subscription_updated", "subscription_resumed"]);
    const revokeEvents = new Set(["subscription_expired", "order_refunded"]);

    if (grantEvents.has(eventName)) {
      const status = String(attrs?.status ?? "active");
      const isActive = status === "active" || status === "on_trial" || eventName === "order_created";
      const renewsAt = attrs?.renews_at || attrs?.ends_at || null;
      await supabase.from("user_profiles").upsert({
        id: targetUserId,
        email,
        plan: isActive ? "pro" : "free",
        pro_source: "lemonsqueezy",
        pro_expires_at: renewsAt,
        lemon_customer_id: String(attrs?.customer_id ?? ""),
        lemon_subscription_id: externalId,
        updated_at: new Date().toISOString(),
      }, { onConflict: "id" });
    } else if (revokeEvents.has(eventName)) {
      await supabase
        .from("user_profiles")
        .update({ plan: "free", updated_at: new Date().toISOString() })
        .eq("id", targetUserId);
    }
  }

  return new Response(JSON.stringify({ ok: true, event: eventName, user_id: targetUserId }), {
    headers: { "Content-Type": "application/json" },
  });
});
