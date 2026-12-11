-- ============================================================================
-- GTO 撲克學院（Poker GTO Lab）— Supabase 雲端帳號、進度同步與 Pro 權限資料庫結構
-- 使用方式：登入 Supabase Dashboard -> SQL Editor -> 整份貼上並按 Run 即可完成建表。
-- ============================================================================

-- 1. 使用者檔案與學習進度表（1:1 對應 auth.users）
create table if not exists public.user_profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text,
  plan text not null default 'free' check (plan in ('free', 'pro')),
  pro_source text,               -- 'portaly_code' | 'lemonsqueezy_monthly' | 'lemonsqueezy_yearly' | 'manual'
  pro_expires_at timestamptz,    -- NULL 代表永久買斷（Lifetime）
  lemon_customer_id text,
  lemon_subscription_id text,
  progress_json jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 2. Portaly 買斷 / 社團團購一次性兌換碼表
create table if not exists public.pro_redeem_codes (
  code text primary key,
  note text,                     -- 例如 'Portaly 早鳥批次 #1' 或 '台大撲克社團購'
  duration_days integer,         -- NULL 代表永久買斷；365 代表一年期
  redeemed_by uuid references auth.users(id) on delete set null,
  redeemed_at timestamptz,
  created_at timestamptz not null default now()
);

-- 3. 金流 Webhook 稽核紀錄表（防止重放攻擊與方便對帳）
create table if not exists public.billing_events (
  id bigserial primary key,
  provider text not null,        -- 'lemonsqueezy' | 'portaly'
  event_name text not null,
  external_id text,
  user_id uuid references auth.users(id) on delete set null,
  email text,
  payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

-- 啟用 Row Level Security（嚴格權限隔離）
alter table public.user_profiles enable row level security;
alter table public.pro_redeem_codes enable row level security;
alter table public.billing_events enable row level security;

-- 使用者只能讀取自己的 profile
drop policy if exists "Users can read own profile" on public.user_profiles;
create policy "Users can read own profile"
  on public.user_profiles for select
  using (auth.uid() = id);

-- 使用者首次登入可建立自己的免費 profile（強制 plan = 'free'，不可自行寫成 'pro'）
drop policy if exists "Users can insert own free profile" on public.user_profiles;
create policy "Users can insert own free profile"
  on public.user_profiles for insert
  with check (auth.uid() = id and plan = 'free' and pro_expires_at is null and pro_source is null);

-- 使用者只能更新自己的 progress_json / email，無法竄改 plan / pro_expires_at
drop policy if exists "Users can update own progress only" on public.user_profiles;
create policy "Users can update own progress only"
  on public.user_profiles for update
  using (auth.uid() = id)
  with check (
    auth.uid() = id
    and plan = (select up.plan from public.user_profiles up where up.id = auth.uid())
    and pro_expires_at is not distinct from (select up.pro_expires_at from public.user_profiles up where up.id = auth.uid())
  );

-- 4. 安全兌換碼 RPC（只有後端函數可把使用者升級為 Pro）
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
  v_expires timestamptz;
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
  if v_rec.duration_days is not null then
    v_expires := now() + make_interval(days => v_rec.duration_days);
  else
    v_expires := null; -- 永久買斷
  end if;

  insert into public.user_profiles (id, email, plan, pro_source, pro_expires_at, updated_at)
  values (v_uid, v_email, 'pro', 'portaly_code', v_expires, now())
  on conflict (id) do update
    set plan = 'pro',
        pro_source = 'portaly_code',
        pro_expires_at = v_expires,
        updated_at = now();

  update public.pro_redeem_codes
  set redeemed_by = v_uid, redeemed_at = now()
  where code = v_rec.code;

  return jsonb_build_object(
    'ok', true,
    'message', '🎉 兌換成功！你的帳號已升級為 GTO 撲克學院 Pro 會員。'
  );
end;
$$;

grant execute on function public.redeem_pro_code(text) to authenticated;

-- 5. 批次產生 10 組 Portaly 早鳥買斷序號的範例查詢（需要時取消註解執行）：
-- insert into public.pro_redeem_codes (code, note, duration_days)
-- select 'GTOPRO-' || upper(substr(md5(random()::text), 1, 4)) || '-' || upper(substr(md5(random()::text), 5, 4)),
--        'Portaly 早鳥買斷批次 #1',
--        null
-- from generate_series(1, 10)
-- returning code;
