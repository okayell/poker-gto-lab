-- ============================================================================
-- GTO 撲克學院（Poker GTO Lab）— Supabase 雲端帳號、進度同步與 Pro 權限資料庫結構
-- 使用方式：登入 Supabase Dashboard -> SQL Editor -> 整份貼上並按 Run 即可完成建表／升級。
-- 本腳本為冪等設計（Idempotent），初次建表或既有專案升級皆可直接重複執行。
-- ============================================================================

-- 1. 使用者檔案與學習進度表（1:1 對應 auth.users）
create table if not exists public.user_profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text,
  plan text not null default 'free' check (plan in ('free', 'pro')),
  pro_source text,               -- 'portaly_code' | 'lemonsqueezy' | 'lemonsqueezy_monthly' | 'lemonsqueezy_yearly' | 'manual'
  subscription_status text not null default 'free'
    check (subscription_status in ('free', 'active', 'on_trial', 'cancelled', 'past_due', 'paused', 'unpaid', 'expired', 'refunded', 'lifetime')),
  pro_expires_at timestamptz,    -- NULL 代表永久買斷（Lifetime）
  payment_failed_at timestamptz, -- 最近一次續訂扣款失敗時間（供前端顯示換卡提醒）
  lemon_customer_id text,
  lemon_subscription_id text,
  lemon_order_id text,
  progress_json jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 既有資料庫平滑升級欄位（若已建過舊版表可安全補齊）
alter table public.user_profiles add column if not exists subscription_status text not null default 'free';
alter table public.user_profiles add column if not exists payment_failed_at timestamptz;
alter table public.user_profiles add column if not exists lemon_order_id text;

-- 補齊 subscription_status CHECK 約束（先移除再建立確保一致）
alter table public.user_profiles drop constraint if exists user_profiles_subscription_status_check;
alter table public.user_profiles add constraint user_profiles_subscription_status_check
  check (subscription_status in ('free', 'active', 'on_trial', 'cancelled', 'past_due', 'paused', 'unpaid', 'expired', 'refunded', 'lifetime'));

-- 常用查詢索引（Webhook 依 Email / Subscription ID 反查與到期掃描）
create index if not exists idx_user_profiles_email_lower
  on public.user_profiles (lower(email));
create index if not exists idx_user_profiles_lemon_sub
  on public.user_profiles (lemon_subscription_id)
  where lemon_subscription_id is not null;
create index if not exists idx_user_profiles_pro_expires
  on public.user_profiles (pro_expires_at)
  where plan = 'pro' and pro_expires_at is not null;

-- 2. Portaly 買斷 / 社團團購一次性兌換碼表
create table if not exists public.pro_redeem_codes (
  code text primary key,
  note text,                     -- 例如 'Portaly 早鳥批次 #1' 或 '台大撲克社團購'
  duration_days integer,         -- NULL 代表永久買斷；365 代表一年期
  redeemed_by uuid references auth.users(id) on delete set null,
  redeemed_at timestamptz,
  created_at timestamptz not null default now()
);

-- 3. 金流 Webhook 稽核紀錄表（防止重放攻擊、去重與方便對帳）
create table if not exists public.billing_events (
  id bigserial primary key,
  provider text not null,        -- 'lemonsqueezy' | 'portaly'
  event_name text not null,
  external_id text,
  event_key text,                -- 冪等去重鍵：避免金流重送同一筆 Webhook 重複執行
  user_id uuid references auth.users(id) on delete set null,
  email text,
  payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

alter table public.billing_events add column if not exists event_key text;
create unique index if not exists idx_billing_events_provider_key
  on public.billing_events (provider, event_key)
  where event_key is not null;

-- 4. 先付款、後登入的暫存授權表（使用者尚未建立帳號就結帳時暫存，登入後自動補領）
create table if not exists public.pending_pro_grants (
  email_lower text primary key,
  plan text not null default 'pro' check (plan in ('free', 'pro')),
  pro_source text not null default 'lemonsqueezy',
  subscription_status text not null default 'active'
    check (subscription_status in ('free', 'active', 'on_trial', 'cancelled', 'past_due', 'paused', 'unpaid', 'expired', 'refunded', 'lifetime')),
  pro_expires_at timestamptz,
  payment_failed_at timestamptz,
  lemon_customer_id text,
  lemon_subscription_id text,
  lemon_order_id text,
  claimed_by uuid references auth.users(id) on delete set null,
  claimed_at timestamptz,
  updated_at timestamptz not null default now()
);

-- 啟用 Row Level Security（嚴格權限隔離）
alter table public.user_profiles enable row level security;
alter table public.pro_redeem_codes enable row level security;
alter table public.billing_events enable row level security;
alter table public.pending_pro_grants enable row level security;

-- 使用者只能讀取自己的 profile
drop policy if exists "Users can read own profile" on public.user_profiles;
create policy "Users can read own profile"
  on public.user_profiles for select
  using (auth.uid() = id);

-- 使用者首次登入可建立自己的免費 profile（強制 plan = 'free'，不可自行寫成 'pro'）
drop policy if exists "Users can insert own free profile" on public.user_profiles;
create policy "Users can insert own free profile"
  on public.user_profiles for insert
  with check (
    auth.uid() = id
    and plan = 'free'
    and subscription_status = 'free'
    and pro_expires_at is null
    and pro_source is null
    and payment_failed_at is null
    and lemon_customer_id is null
    and lemon_subscription_id is null
    and lemon_order_id is null
  );

-- 使用者只能更新自己的列（由下方 Trigger 強制保護計費欄位不可被前端竄改）
drop policy if exists "Users can update own progress only" on public.user_profiles;
create policy "Users can update own progress only"
  on public.user_profiles for update
  using (auth.uid() = id)
  with check (auth.uid() = id);

create or replace function public.protect_user_profile_billing_fields()
returns trigger
language plpgsql
as $$
begin
  -- 使用 current_user 而非 current_setting('role')：
  -- PostgREST 會 SET LOCAL ROLE authenticated，但在 SECURITY DEFINER RPC（如 redeem_pro_code）內
  -- current_user 會切為 postgres 允許更新計費欄位，而前端直連 REST UPDATE 時 current_user 仍為 authenticated 會被擋下。
  if current_user in ('authenticated', 'anon') then
    new.plan := old.plan;
    new.pro_source := old.pro_source;
    new.subscription_status := old.subscription_status;
    new.pro_expires_at := old.pro_expires_at;
    new.payment_failed_at := old.payment_failed_at;
    new.lemon_customer_id := old.lemon_customer_id;
    new.lemon_subscription_id := old.lemon_subscription_id;
    new.lemon_order_id := old.lemon_order_id;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_protect_user_profile_billing_fields on public.user_profiles;
create trigger trg_protect_user_profile_billing_fields
  before update on public.user_profiles
  for each row execute function public.protect_user_profile_billing_fields();

-- 5. 安全兌換碼 RPC（只有後端函數可把使用者升級為 Pro，並保護既有永久會員不被有期限碼降級）
create or replace function public.redeem_pro_code(p_code text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_email text;
  v_rec public.pro_redeem_codes%rowtype;
  v_existing public.user_profiles%rowtype;
  v_expires timestamptz;
  v_status text;
begin
  if v_uid is null then
    return jsonb_build_object('ok', false, 'message', '請先登入帳號後再兌換序號');
  end if;

  select * into v_rec
  from public.pro_redeem_codes
  where upper(code) = upper(trim(p_code))
  for update;

  if not found then
    return jsonb_build_object('ok', false, 'message', '查無此兌換碼，請檢查是否輸入正確');
  end if;

  if v_rec.redeemed_by is not null then
    return jsonb_build_object('ok', false, 'message', '此兌換碼已被使用過');
  end if;

  select email into v_email from auth.users where id = v_uid;
  select * into v_existing from public.user_profiles where id = v_uid;

  if v_existing.plan = 'pro' and v_existing.pro_expires_at is null and v_rec.duration_days is not null then
    return jsonb_build_object('ok', false, 'message', '你的帳號已是永久 Pro 會員，無需使用有期限兌換碼（序號未消耗）。');
  end if;

  if v_rec.duration_days is not null then
    v_expires := greatest(coalesce(v_existing.pro_expires_at, now()), now()) + make_interval(days => v_rec.duration_days);
    v_status := 'active';
  else
    v_expires := null; -- 永久買斷
    v_status := 'lifetime';
  end if;

  insert into public.user_profiles (id, email, plan, pro_source, subscription_status, pro_expires_at, payment_failed_at, updated_at)
  values (v_uid, v_email, 'pro', 'portaly_code', v_status, v_expires, null, now())
  on conflict (id) do update
    set email = coalesce(excluded.email, public.user_profiles.email),
        plan = 'pro',
        pro_source = 'portaly_code',
        subscription_status = v_status,
        pro_expires_at = v_expires,
        payment_failed_at = null,
        updated_at = now();

  update public.pro_redeem_codes
  set redeemed_by = v_uid, redeemed_at = now()
  where code = v_rec.code;

  insert into public.billing_events (provider, event_name, external_id, event_key, user_id, email, payload)
  values (
    'portaly',
    'code_redeemed',
    v_rec.code,
    'portaly:code_redeemed:' || v_rec.code,
    v_uid,
    v_email,
    jsonb_build_object('note', v_rec.note, 'duration_days', v_rec.duration_days, 'expires_at', v_expires)
  )
  on conflict (provider, event_key) where event_key is not null do nothing;

  return jsonb_build_object(
    'ok', true,
    'message', '🎉 兌換成功！你的帳號已升級為 GTO 撲克學院 Pro 會員。'
  );
end;
$$;

grant execute on function public.redeem_pro_code(text) to authenticated;

-- 6. 登入後自動補領「先付款、後登入」的暫存 Pro 權限 RPC
create or replace function public.claim_pending_pro()
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_email text;
  v_confirmed timestamptz;
  v_pending public.pending_pro_grants%rowtype;
  v_existing public.user_profiles%rowtype;
begin
  if v_uid is null then
    return jsonb_build_object('ok', false, 'claimed', false);
  end if;

  select email, email_confirmed_at into v_email, v_confirmed
  from auth.users
  where id = v_uid;

  if v_email is null or v_confirmed is null then
    return jsonb_build_object('ok', true, 'claimed', false);
  end if;

  select * into v_pending
  from public.pending_pro_grants
  where email_lower = lower(trim(v_email))
    and claimed_by is null
  for update;

  if not found then
    return jsonb_build_object('ok', true, 'claimed', false);
  end if;

  select * into v_existing from public.user_profiles where id = v_uid;

  -- 若使用者已是永久買斷會員，不允許被暫存訂閱狀態覆蓋降級
  if v_existing.plan = 'pro' and v_existing.pro_source = 'portaly_code' and v_existing.pro_expires_at is null then
    update public.pending_pro_grants
    set claimed_by = v_uid, claimed_at = now(), updated_at = now()
    where email_lower = v_pending.email_lower;
    return jsonb_build_object('ok', true, 'claimed', false, 'reason', 'already_lifetime');
  end if;

  insert into public.user_profiles (
    id, email, plan, pro_source, subscription_status, pro_expires_at,
    payment_failed_at, lemon_customer_id, lemon_subscription_id, lemon_order_id, updated_at
  )
  values (
    v_uid, v_email, v_pending.plan, v_pending.pro_source, v_pending.subscription_status, v_pending.pro_expires_at,
    v_pending.payment_failed_at, v_pending.lemon_customer_id, v_pending.lemon_subscription_id, v_pending.lemon_order_id, now()
  )
  on conflict (id) do update
    set email = coalesce(excluded.email, public.user_profiles.email),
        plan = excluded.plan,
        pro_source = excluded.pro_source,
        subscription_status = excluded.subscription_status,
        pro_expires_at = excluded.pro_expires_at,
        payment_failed_at = excluded.payment_failed_at,
        lemon_customer_id = coalesce(excluded.lemon_customer_id, public.user_profiles.lemon_customer_id),
        lemon_subscription_id = coalesce(excluded.lemon_subscription_id, public.user_profiles.lemon_subscription_id),
        lemon_order_id = coalesce(excluded.lemon_order_id, public.user_profiles.lemon_order_id),
        updated_at = now();

  update public.pending_pro_grants
  set claimed_by = v_uid, claimed_at = now(), updated_at = now()
  where email_lower = v_pending.email_lower;

  return jsonb_build_object('ok', true, 'claimed', true);
end;
$$;

grant execute on function public.claim_pending_pro() to authenticated;

-- 7. 資料庫端到期自動降級函數（供 pg_cron 或後台排程呼叫，僅限 service_role / postgres 執行）
create or replace function public.downgrade_expired_profiles()
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_count integer;
begin
  update public.user_profiles
  set plan = 'free',
      subscription_status = 'expired',
      updated_at = now()
  where plan = 'pro'
    and pro_expires_at is not null
    and pro_expires_at < now();

  get diagnostics v_count = row_count;
  return v_count;
end;
$$;

revoke all on function public.downgrade_expired_profiles() from public, anon, authenticated;

-- （可選）若在 Supabase 啟用 pg_cron 擴充，可取消註解讓系統每天凌晨 03:00 自動降級到期帳號：
-- select cron.schedule('downgrade-expired-pro', '0 3 * * *', $$select public.downgrade_expired_profiles();$$);

-- 8. 批次產生 10 組 Portaly 早鳥買斷序號的範例查詢（需要時取消註解執行）：
-- insert into public.pro_redeem_codes (code, note, duration_days)
-- select 'GTOPRO-' || upper(substr(md5(random()::text), 1, 4)) || '-' || upper(substr(md5(random()::text), 5, 4)),
--        'Portaly 早鳥買斷批次 #1',
--        null
-- from generate_series(1, 10)
-- returning code;
