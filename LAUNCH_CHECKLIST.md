# 🚀 GTO 撲克學院 — 專屬網域 & 正式收費上線前 Checklist

這份清單帶你走完「從本機／測試網址 → 專屬網域 → 正式開啟收費」的最後一哩路。每完成一項即可打勾 `[x]`。

---

## 階段一：購買與綁定專屬品牌網域

- [ ] **購買網域**：建議至 **Cloudflare Registrar**（成本價、免費 WHOIS 隱私保護、免費 SSL/CDN）註冊品牌網域（例如 `pokergtolab.com` 或 `pokergtolab.tw`）。
- [ ] **綁定託管平台（二選一）**：
  - **若用 Cloudflare Pages（目前 `siteUrl` 為 `poker-gto-lab.pages.dev`）**：
    - 進 Cloudflare Dashboard → Workers & Pages → `poker-gto-lab` → **Custom domains** → 輸入你的網域 → Cloudflare 會自動建立 CNAME 與 HTTPS 憑證（約 1–5 分鐘生效）。
  - **若用 GitHub Pages**：
    - 在 Cloudflare DNS 新增 4 組 A 紀錄指向 GitHub Pages（`185.199.108.153`、`185.199.109.153`、`185.199.110.153`、`185.199.111.153`），並新增 `www` CNAME 指向 `<帳號>.github.io`（DNS Only 灰雲，待憑證簽發完成後再開橘雲）。
    - 在 GitHub Repo Settings → Pages → 填入 Custom domain 並勾選 **Enforce HTTPS**。
- [ ] **同步全站 Canonical 與 Sitemap**：
  - 修改 `static/js/monetize_config.js` 的 `siteUrl: 'https://你的正式網域'`。
  - 執行 `python3 tools/build_github_pages.py` 重新產出 `docs/`（會自動更新 320 個頁面的 canonical 與 `sitemap.xml`）。
- [ ] **設定 www → 根網域 301 轉址**（Cloudflare Redirect Rules），避免 SEO 權重分散。
- [ ] **提交 Google Search Console**：驗證新網域並提交 `https://你的正式網域/sitemap.xml`。

---

## 階段二：Supabase 雲端帳號與資料庫上線

- [ ] **建立／升級資料表**：打開 Supabase Dashboard → **SQL Editor**，整份貼上 `supabase/schema.sql` 並按 Run（冪等腳本，可安全重複執行）。
- [ ] **設定 Auth 回跳網址**（Supabase → Authentication → URL Configuration）：
  - **Site URL**：`https://你的正式網域`
  - **Redirect URLs**：新增 `https://你的正式網域/**` 與 `https://你的正式網域/?auth_return=pro`
- [ ] **啟用登入方式**（Authentication → Providers）：
  - **Google OAuth**：至 Google Cloud Console 建立 OAuth 2.0 Client ID，將 Supabase 提供的 Callback URL（`https://<project>.supabase.co/auth/v1/callback`）加入 Authorized redirect URIs。
  - **Email Magic Link**：確認已開啟 Email 登入；若流量大建議接免費額度 SMTP（如 Resend）避免進垃圾信匣。
- [ ] **（可選）啟用每日到期自動降級排程**：
  - 在 Supabase → Database → Extensions 啟用 `pg_cron`，並於 SQL Editor 取消註解執行 `schema.sql` 內的 `cron.schedule('downgrade-expired-pro', ...)`。
- [ ] **填入前端連線參數**：將 `Project URL` 與 `anon public key` 填入 `static/js/monetize_config.js` 的 `supabase.url` 與 `supabase.anonKey`。

---

## 階段三：Lemon Squeezy 金流部署與 6 大邊界實測

- [ ] **部署 Webhook Edge Function**：
  ```bash
  supabase secrets set LEMONSQUEEZY_WEBHOOK_SECRET="你的_signing_secret"
  supabase functions deploy lemonsqueezy-webhook --no-verify-jwt
  ```
- [ ] **設定 Lemon Squeezy Webhook**（Dashboard → Settings → Webhooks）：
  - URL 填入：`https://<project>.supabase.co/functions/v1/lemonsqueezy-webhook`
  - **務必勾選這 12 個事件**：
    - `order_created`、`order_refunded`
    - `subscription_created`、`subscription_updated`、`subscription_cancelled`、`subscription_resumed`、`subscription_expired`、`subscription_paused`、`subscription_unpaused`
    - `subscription_payment_failed`、`subscription_payment_success`、`subscription_payment_recovered`
- [ ] **填入結帳與帳單管理連結**：將 `lemonMonthlyUrl`、`lemonYearlyUrl`、`lemonCustomerPortalUrl` 填入 `static/js/monetize_config.js`。
- [ ] **用 Lemon Squeezy Test Mode 逐一驗證 6 大情境**：
  1. [ ] **正常訂閱**：先登入網站再點月費結帳 → 確認 URL 自動帶入 `checkout[custom][user_id]` → 付款後 10 秒內 `user_profiles.plan = 'pro'`、`subscription_status = 'active'`、`pro_expires_at` 為下個月（**不是 NULL**）。
  2. [ ] **先付款、後登入**：無痕未登入直接結帳 → 確認寫入 `pending_pro_grants` → 隨後用同一 Email 登入網站 → 自動補領並升級 Pro。
  3. [ ] **取消自動續訂**：在客戶入口按取消 → `subscription_status = 'cancelled'`，Pro 仍保留至 `ends_at`，`#/pro` 顯示到期日提示。
  4. [ ] **續訂扣款失敗**：觸發 `subscription_payment_failed` → `subscription_status = 'past_due'`，寬限期內保留 Pro，`#/pro` 出現黃色「立即更新付款卡片」提示。
  5. [ ] **訂閱到期降級**：觸發 `subscription_expired` → `plan = 'free'`、`subscription_status = 'expired'`，免費功能與學習進度完整保留。
  6. [ ] **全額退款撤權**：觸發 `order_refunded` → `plan = 'free'`、`subscription_status = 'refunded'`；同時確認若該帳號已是 `portaly_code` 永久買斷，**不會**被舊訂閱事件誤降級。
- [ ] **確認重放去重**：在 Lemon Squeezy Webhook Log 按 Resend 同一筆事件 → 回應 `200 { ok: true, duplicate: true }`，不重複寫入 `billing_events`。

---

## 階段四：Portaly 早鳥買斷與法務檢查

- [ ] **產生早鳥序號**：於 Supabase SQL Editor 執行 `schema.sql` 底部範例查詢批次產生序號，匯入 Portaly 商品的自動發貨序號庫。
- [ ] **實測序號兌換**：用測試帳號輸入 1 組序號 → 確認升級為 `subscription_status = 'lifetime'`、`pro_expires_at = null`，且同序號無法二次兌換、並寫入 `billing_events`。
- [ ] **確認法務與聯絡頁**：檢查 `monetize_config.js` 的 `social.contactEmail`、`business` 欄，以及 `#/legal/refund`（退費說明）、`#/legal/privacy`（隱私權政策）內容與收費方案一致。

---

## 階段五：正式開啟付費牆（Go-Live Smoke Test）

- [ ] **無痕預覽鎖定畫面**：先在網址加上 `?pro_gate=1`，確認免費項目（新手村、基礎篇、5 組 RFI、262 術語、83 FAQ、每日 10 手實戰桌與 15 題刷題）皆可正常使用，Pro 項目正確彈出升級視窗。
- [ ] **正式切換開關**：將 `static/js/monetize_config.js` 的 `pro.gateEnabled` 改為 `true`，執行驗證與打包：
  ```bash
  node tools/validate_content.js
  python3 tools/build_github_pages.py
  ```
- [ ] **雙端實機檢查**：手機（390px）與桌機（1440px）無痕實測登入、免費上限、付款按鈕、兌換碼流程。
- [ ] **確認數據追蹤**：打開 GA4 即時報表確認收到 `page_view`、`pro_paywall_open`、`pro_checkout` 事件。
- [ ] **更新所有對外導流連結**：將 IG Bio、YouTube 頻道說明欄、Portaly 連結全部更新為新專屬網域（含 UTM 參數）。
