// Supabase Edge Function: lemonsqueezy-webhook
// 接收 Lemon Squeezy 付款與訂閱事件，驗證 HMAC-SHA256 簽章後自動處理：
// - 訂閱開通 / 續訂 / 恢復 / 取消（保留至週期末）
// - 續訂扣款失敗（past_due 寬限期提醒，不誤殺權限）與扣款恢復
// - 訂閱暫停 / 到期降級 / 訂單退款即時撤權
// - 冪等去重（防重放）、防亂序覆蓋（order_created 不覆蓋訂閱到期日）、防誤降級（保護 Portaly 永久買斷與新訂閱）
// - 先付款後登入暫存授權（pending_pro_grants）
//
// 部署步驟：
//   1. supabase secrets set LEMONSQUEEZY_WEBHOOK_SECRET="你的_signing_secret"
//   2. supabase functions deploy lemonsqueezy-webhook --no-verify-jwt
//   3. 將 Function URL 貼進 Lemon Squeezy Dashboard -> Settings -> Webhooks
//      建議勾選事件：
//      order_created, order_refunded,
//      subscription_created, subscription_updated, subscription_cancelled,
//      subscription_resumed, subscription_expired, subscription_paused, subscription_unpaused,
//      subscription_payment_failed, subscription_payment_success, subscription_payment_recovered

import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function timingSafeEqualHex(a: string, b: string): boolean {
  const la = a.toLowerCase();
  const lb = b.toLowerCase();
  if (la.length !== lb.length || la.length === 0) return false;
  let diff = 0;
  for (let i = 0; i < la.length; i++) {
    diff |= la.charCodeAt(i) ^ lb.charCodeAt(i);
  }
  return diff === 0;
}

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
  return timingSafeEqualHex(expectedHex, signatureHex);
}

interface ExistingProfile {
  id: string;
  email: string | null;
  plan: string;
  pro_source: string | null;
  subscription_status: string | null;
  pro_expires_at: string | null;
  payment_failed_at: string | null;
  lemon_customer_id: string | null;
  lemon_subscription_id: string | null;
  lemon_order_id: string | null;
}

function isProtectedLifetime(existing: ExistingProfile | null): boolean {
  return Boolean(
    existing &&
    existing.plan === "pro" &&
    existing.pro_source === "portaly_code" &&
    !existing.pro_expires_at,
  );
}

function isFutureIso(iso: string | null | undefined): boolean {
  if (!iso) return false;
  const ts = Date.parse(iso);
  return !Number.isNaN(ts) && ts > Date.now();
}

Deno.serve(async (req) => {
  if (req.method !== "POST") {
    return new Response("Method Not Allowed", { status: 405 });
  }

  const secret = Deno.env.get("LEMONSQUEEZY_WEBHOOK_SECRET") ?? "";
  const supabaseUrl = Deno.env.get("SUPABASE_URL") ?? "";
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";

  if (!secret || !supabaseUrl || !serviceRoleKey) {
    return new Response(JSON.stringify({ error: "Server webhook environment not configured" }), {
      status: 500,
      headers: { "Content-Type": "application/json" },
    });
  }

  const rawBody = await req.text();
  const sig = req.headers.get("X-Signature") ?? "";
  const valid = await verifySignature(rawBody, sig, secret);
  if (!valid) {
    return new Response(JSON.stringify({ error: "Invalid webhook signature" }), {
      status: 401,
      headers: { "Content-Type": "application/json" },
    });
  }

  let body: Record<string, any>;
  try {
    body = JSON.parse(rawBody);
  } catch {
    return new Response(JSON.stringify({ error: "Invalid JSON payload" }), {
      status: 400,
      headers: { "Content-Type": "application/json" },
    });
  }

  const eventName = String(body?.meta?.event_name ?? "");
  const customUserIdRaw = String(body?.meta?.custom_data?.user_id ?? "").trim();
  const customUserId = UUID_RE.test(customUserIdRaw) ? customUserIdRaw : null;
  const dataType = String(body?.data?.type ?? "");
  const externalId = String(body?.data?.id ?? "");
  const attrs = body?.data?.attributes ?? {};
  const email = String(attrs?.user_email ?? attrs?.customer_email ?? "").trim();
  const customerId = attrs?.customer_id != null ? String(attrs.customer_id) : null;
  const subscriptionId = dataType === "subscriptions"
    ? externalId
    : (attrs?.subscription_id != null ? String(attrs.subscription_id) : null);
  const orderId = dataType === "orders"
    ? externalId
    : (attrs?.order_id != null ? String(attrs.order_id) : null);

  const eventTs = String(attrs?.updated_at ?? attrs?.created_at ?? "");
  const eventKey = `${eventName}:${externalId}:${eventTs}`;
  const nowIso = new Date().toISOString();

  const supabase = createClient(supabaseUrl, serviceRoleKey);

  // 1. 解析目標使用者（優先順序：custom user_id -> lemon_subscription_id -> lemon_customer_id -> email）
  let existing: ExistingProfile | null = null;
  const profileCols =
    "id, email, plan, pro_source, subscription_status, pro_expires_at, payment_failed_at, lemon_customer_id, lemon_subscription_id, lemon_order_id";

  if (customUserId) {
    const { data } = await supabase.from("user_profiles").select(profileCols).eq("id", customUserId).maybeSingle();
    if (data) existing = data as ExistingProfile;
  }
  if (!existing && subscriptionId) {
    const { data } = await supabase
      .from("user_profiles")
      .select(profileCols)
      .eq("lemon_subscription_id", subscriptionId)
      .maybeSingle();
    if (data) existing = data as ExistingProfile;
  }
  if (!existing && customerId) {
    const { data } = await supabase
      .from("user_profiles")
      .select(profileCols)
      .eq("lemon_customer_id", customerId)
      .maybeSingle();
    if (data) existing = data as ExistingProfile;
  }
  if (!existing && email) {
    const { data } = await supabase
      .from("user_profiles")
      .select(profileCols)
      .ilike("email", email)
      .maybeSingle();
    if (data) existing = data as ExistingProfile;
  }

  const targetUserId = existing?.id ?? customUserId;

  // 2. 寫入稽核紀錄並執行冪等去重（若為 Lemon Squeezy 重送相同事件則直接回 200）
  const { error: logErr } = await supabase.from("billing_events").insert({
    provider: "lemonsqueezy",
    event_name: eventName,
    external_id: externalId,
    event_key: eventKey,
    user_id: targetUserId,
    email: email || existing?.email || "",
    payload: body,
  });

  if (logErr && logErr.code === "23505") {
    return new Response(JSON.stringify({ ok: true, duplicate: true, event: eventName }), {
      headers: { "Content-Type": "application/json" },
    });
  }

  // 3. 保護既有 Portaly 永久買斷會員：絕不因舊 Lemon Squeezy 訂閱事件而覆蓋降級
  if (isProtectedLifetime(existing)) {
    return new Response(
      JSON.stringify({ ok: true, event: eventName, user_id: targetUserId, skipped: "protected_lifetime" }),
      { headers: { "Content-Type": "application/json" } },
    );
  }

  // 4. 計算新的帳號計費狀態
  type BillingPatch = {
    plan: "free" | "pro";
    pro_source: string;
    subscription_status: string;
    pro_expires_at: string | null;
    payment_failed_at: string | null;
    lemon_customer_id: string | null;
    lemon_subscription_id: string | null;
    lemon_order_id: string | null;
  };

  let patch: BillingPatch | null = null;
  let skippedReason: string | null = null;

  const isDifferentActiveSub = Boolean(
    existing?.lemon_subscription_id &&
    subscriptionId &&
    existing.lemon_subscription_id !== subscriptionId &&
    existing.plan === "pro" &&
    (existing.subscription_status === "active" || existing.subscription_status === "on_trial"),
  );

  const subEvents = new Set([
    "subscription_created",
    "subscription_updated",
    "subscription_resumed",
    "subscription_unpaused",
    "subscription_cancelled",
    "subscription_paused",
    "subscription_expired",
  ]);

  if (subEvents.has(eventName)) {
    const rawStatus = String(attrs?.status ?? (eventName === "subscription_expired" ? "expired" : "active"));

    if (rawStatus === "expired" || rawStatus === "unpaid" || eventName === "subscription_expired") {
      if (isDifferentActiveSub) {
        skippedReason = "old_subscription_ignored";
      } else {
        patch = {
          plan: "free",
          pro_source: "lemonsqueezy",
          subscription_status: rawStatus === "unpaid" ? "unpaid" : "expired",
          pro_expires_at: attrs?.ends_at || nowIso,
          payment_failed_at: rawStatus === "unpaid" ? (existing?.payment_failed_at || nowIso) : null,
          lemon_customer_id: customerId || existing?.lemon_customer_id || null,
          lemon_subscription_id: subscriptionId || existing?.lemon_subscription_id || null,
          lemon_order_id: orderId || existing?.lemon_order_id || null,
        };
      }
    } else if (rawStatus === "past_due") {
      // 續訂扣款失敗寬限期：保留 Pro 權限但標記 past_due，由前端引導換卡
      patch = {
        plan: "pro",
        pro_source: "lemonsqueezy",
        subscription_status: "past_due",
        pro_expires_at: attrs?.renews_at || attrs?.ends_at || existing?.pro_expires_at || null,
        payment_failed_at: existing?.payment_failed_at || nowIso,
        lemon_customer_id: customerId || existing?.lemon_customer_id || null,
        lemon_subscription_id: subscriptionId || existing?.lemon_subscription_id || null,
        lemon_order_id: orderId || existing?.lemon_order_id || null,
      };
    } else if (rawStatus === "paused" || eventName === "subscription_paused") {
      const pauseEnds = attrs?.ends_at || attrs?.resumes_at || null;
      const keepPro = isFutureIso(pauseEnds);
      patch = {
        plan: keepPro ? "pro" : "free",
        pro_source: "lemonsqueezy",
        subscription_status: "paused",
        pro_expires_at: pauseEnds || nowIso,
        payment_failed_at: null,
        lemon_customer_id: customerId || existing?.lemon_customer_id || null,
        lemon_subscription_id: subscriptionId || existing?.lemon_subscription_id || null,
        lemon_order_id: orderId || existing?.lemon_order_id || null,
      };
    } else if (rawStatus === "cancelled" || eventName === "subscription_cancelled") {
      // 取消訂閱仍保有已付費週期至 ends_at
      const endsAt = attrs?.ends_at || attrs?.renews_at || existing?.pro_expires_at || null;
      const stillValid = !endsAt || isFutureIso(endsAt);
      patch = {
        plan: stillValid ? "pro" : "free",
        pro_source: "lemonsqueezy",
        subscription_status: stillValid ? "cancelled" : "expired",
        pro_expires_at: endsAt,
        payment_failed_at: null,
        lemon_customer_id: customerId || existing?.lemon_customer_id || null,
        lemon_subscription_id: subscriptionId || existing?.lemon_subscription_id || null,
        lemon_order_id: orderId || existing?.lemon_order_id || null,
      };
    } else {
      // active / on_trial / resumed / unpaused
      patch = {
        plan: "pro",
        pro_source: "lemonsqueezy",
        subscription_status: rawStatus === "on_trial" ? "on_trial" : "active",
        pro_expires_at: attrs?.renews_at || attrs?.ends_at || existing?.pro_expires_at || null,
        payment_failed_at: null,
        lemon_customer_id: customerId || existing?.lemon_customer_id || null,
        lemon_subscription_id: subscriptionId || existing?.lemon_subscription_id || null,
        lemon_order_id: orderId || existing?.lemon_order_id || null,
      };
    }
  } else if (eventName === "subscription_payment_failed") {
    if (isDifferentActiveSub) {
      skippedReason = "old_subscription_ignored";
    } else {
      patch = {
        plan: existing?.plan === "free" ? "free" : "pro",
        pro_source: "lemonsqueezy",
        subscription_status: "past_due",
        pro_expires_at: existing?.pro_expires_at || null,
        payment_failed_at: nowIso,
        lemon_customer_id: customerId || existing?.lemon_customer_id || null,
        lemon_subscription_id: subscriptionId || existing?.lemon_subscription_id || null,
        lemon_order_id: orderId || existing?.lemon_order_id || null,
      };
    }
  } else if (eventName === "subscription_payment_success" || eventName === "subscription_payment_recovered") {
    patch = {
      plan: "pro",
      pro_source: "lemonsqueezy",
      subscription_status: "active",
      pro_expires_at: existing?.pro_expires_at || null,
      payment_failed_at: null,
      lemon_customer_id: customerId || existing?.lemon_customer_id || null,
      lemon_subscription_id: subscriptionId || existing?.lemon_subscription_id || null,
      lemon_order_id: orderId || existing?.lemon_order_id || null,
    };
  } else if (eventName === "order_created") {
    // 重要：訂閱商品也會觸發 order_created（且無 renews_at）。
    // 若使用者已有訂閱資訊，僅補齊 lemon_order_id，不覆蓋 pro_expires_at 或 lemon_subscription_id。
    if (existing?.lemon_subscription_id) {
      patch = {
        plan: existing.plan === "pro" ? "pro" : "free",
        pro_source: existing.pro_source || "lemonsqueezy",
        subscription_status: existing.subscription_status || "active",
        pro_expires_at: existing.pro_expires_at,
        payment_failed_at: existing.payment_failed_at,
        lemon_customer_id: customerId || existing.lemon_customer_id || null,
        lemon_subscription_id: existing.lemon_subscription_id,
        lemon_order_id: orderId || existing.lemon_order_id || null,
      };
    } else {
      patch = {
        plan: "pro",
        pro_source: "lemonsqueezy",
        subscription_status: "active",
        pro_expires_at: existing?.pro_expires_at || null,
        payment_failed_at: null,
        lemon_customer_id: customerId || existing?.lemon_customer_id || null,
        lemon_subscription_id: existing?.lemon_subscription_id || null,
        lemon_order_id: orderId,
      };
    }
  } else if (eventName === "order_refunded") {
    const isFullRefund = attrs?.refunded === true || String(attrs?.status ?? "") === "refunded";
    if (!isFullRefund) {
      skippedReason = "partial_refund_kept_pro";
    } else if (existing?.lemon_order_id && orderId && existing.lemon_order_id !== orderId && existing.plan === "pro") {
      skippedReason = "different_order_refund_ignored";
    } else {
      patch = {
        plan: "free",
        pro_source: "lemonsqueezy",
        subscription_status: "refunded",
        pro_expires_at: nowIso,
        payment_failed_at: null,
        lemon_customer_id: customerId || existing?.lemon_customer_id || null,
        lemon_subscription_id: existing?.lemon_subscription_id || null,
        lemon_order_id: orderId || existing?.lemon_order_id || null,
      };
    }
  }

  // 5. 套用更新：已綁定帳號寫入 user_profiles；未登入先結帳者寫入 pending_pro_grants 待登入補領
  if (patch) {
    if (targetUserId) {
      await supabase.from("user_profiles").upsert(
        {
          id: targetUserId,
          email: email || existing?.email || "",
          ...patch,
          updated_at: nowIso,
        },
        { onConflict: "id" },
      );
    } else if (email) {
      await supabase.from("pending_pro_grants").upsert(
        {
          email_lower: email.toLowerCase(),
          ...patch,
          claimed_by: null,
          claimed_at: null,
          updated_at: nowIso,
        },
        { onConflict: "email_lower" },
      );
    }
  }

  return new Response(
    JSON.stringify({
      ok: true,
      event: eventName,
      user_id: targetUserId,
      pending_email: !targetUserId && email ? email.toLowerCase() : null,
      status: patch?.subscription_status ?? null,
      skipped: skippedReason,
    }),
    { headers: { "Content-Type": "application/json" } },
  );
});
