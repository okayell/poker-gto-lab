/**
 * GTO 撲克學院（獨立版）— Freemium Pro 鎖定規格、Portaly / Lemon Squeezy 金流與 Supabase 帳號雲端同步
 *
 * 設計原則：
 * 1. 未填寫 Supabase URL / Key 時完全靜默運作於本機模式（零外部請求、零 Console Error）。
 * 2. pro.gateEnabled 預設 false（鋪路期不擋老用戶）；網址帶 ?pro_gate=1 或改為 true 即啟用完整 Freemium 鎖定。
 * 3. 原免費基礎永遠保留：新手村＋基礎篇課程、8 組 6-Max 核心範圍表（5 組 RFI＋3 組精選對抗）、260+ 術語/FAQ、計算機、每日試打額度。
 */
(function () {
  'use strict';
  const GTO = (window.GTO = window.GTO || {});
  const esc = (s) => (GTO.esc ? GTO.esc(s) : String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])));

  const ARENA_DAILY_KEY = 'gto_poker_arena_daily_v1';
  const PREVIEW_GATE_KEY = 'gto_poker_preview_gate_v1';
  const PROGRESS_STORE_KEY = (GTO && GTO.PROGRESS_STORE_KEY) || 'gto_poker_academy_progress_v1';
  const SYNC_META_KEY = 'gto_poker_cloud_sync_meta_v1';
  const FOREGROUND_SYNC_COOLDOWN_MS = 15000;
  const SUPABASE_CDN = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/dist/umd/supabase.min.js';

  let sbClient = null;
  let sbLoadingPromise = null;
  let syncTimer = 0;
  let syncInFlight = null;
  let lastCloudPullMs = 0;

  const state = {
    configured: false,
    ready: false,
    user: null,
    profile: null, // { plan: 'free'|'pro', pro_expires_at, pro_source, updated_at }
    lastSyncAt: '',
    syncing: false,
  };

  function getProCfg() {
    const cfg = GTO.MONETIZE_CONFIG || {};
    return Object.assign({
      gateEnabled: false,
      freeStages: ['beginner', 'basics'],
      freeScenarioIds: ['rfi_utg', 'rfi_hj', 'rfi_co', 'rfi_btn', 'rfi_sb', 'vsrfi_sb_btn', 'vsrfi_bb_btn', 'vsrfi_btn_utg'],
      dailyFreeQuizLimit: 15,
      dailyFreeArenaHands: 10,
      earlyBirdCoupon: 'EARLYBIRD',
      portalyProUrl: 'https://portaly.cc/pokergtolab',
      lemonMonthlyUrl: '',
      lemonYearlyUrl: '',
      lemonCustomerPortalUrl: '',
      plans: [],
    }, cfg.pro || {});
  }

  function getSbCfg() {
    const cfg = GTO.MONETIZE_CONFIG || {};
    const sb = cfg.supabase || {};
    const url = String(sb.url || '').trim().replace(/\/+$/, '');
    const anonKey = String(sb.anonKey || '').trim();
    const googleLoginEnabled = sb.googleLoginEnabled !== false;
    return { url, anonKey, googleLoginEnabled, valid: /^https:\/\/[a-z0-9-]+\.supabase\.co$/i.test(url) && anonKey.length > 20 };
  }

  function detectPreviewGateParam() {
    try {
      const sp = new URLSearchParams(window.location.search || '');
      if (sp.get('pro_gate') === '1') localStorage.setItem(PREVIEW_GATE_KEY, '1');
      else if (sp.get('pro_gate') === '0') localStorage.removeItem(PREVIEW_GATE_KEY);
    } catch (_) {}
  }

  function isGateActive() {
    if (getProCfg().gateEnabled) return true;
    try {
      return localStorage.getItem(PREVIEW_GATE_KEY) === '1';
    } catch (_) {
      return false;
    }
  }

  function isPro() {
    const p = state.profile;
    if (!p || p.plan !== 'pro') return false;
    if (p.pro_expires_at) {
      const exp = Date.parse(p.pro_expires_at);
      if (!Number.isNaN(exp) && exp < Date.now()) return false;
    }
    return true;
  }

  function getTodayArenaHands() {
    const key = GTO.todayKey ? GTO.todayKey() : new Date().toISOString().slice(0, 10);
    try {
      const obj = JSON.parse(localStorage.getItem(ARENA_DAILY_KEY) || '{}');
      return Number(obj[key] || 0);
    } catch (_) {
      return 0;
    }
  }

  function recordArenaHandPlayed() {
    const key = GTO.todayKey ? GTO.todayKey() : new Date().toISOString().slice(0, 10);
    try {
      const obj = JSON.parse(localStorage.getItem(ARENA_DAILY_KEY) || '{}');
      obj[key] = Number(obj[key] || 0) + 1;
      localStorage.setItem(ARENA_DAILY_KEY, JSON.stringify({ [key]: obj[key] }));
    } catch (_) {}
  }

  function getTodayQuizCount() {
    const p = GTO.progress || { daily: {} };
    const key = GTO.todayKey ? GTO.todayKey() : new Date().toISOString().slice(0, 10);
    return Number((p.daily && p.daily[key]) || 0);
  }

  function canAccessLesson(lesson) {
    if (!lesson || !isGateActive() || isPro()) return true;
    const freeStages = getProCfg().freeStages || ['beginner', 'basics'];
    return freeStages.includes(lesson.stage);
  }

  function canAccessScenario(scId) {
    if (!scId || !isGateActive() || isPro()) return true;
    const freeIds = getProCfg().freeScenarioIds || [];
    return freeIds.includes(scId);
  }

  function canPlayArenaHand(mode) {
    if (!isGateActive() || isPro()) return { allowed: true };
    if (mode === 'mtt') {
      return {
        allowed: false,
        title: '🏆 MTT 錦標賽模式（含 BB Ante・升盲・ICM）為 Pro 專屬功能',
        detail: '免費入門版可每日體驗 100bb 現金桌實戰；升級 Pro 立即解鎖無限現金桌＋MTT 錦標賽雙模式與完整雙軌教練覆盤室！',
      };
    }
    const limit = getProCfg().dailyFreeArenaHands || 10;
    const used = getTodayArenaHands();
    if (used >= limit) {
      return {
        allowed: false,
        title: '♠️ 今日 6 人 AI 實戰桌免費試打額度已達上限（' + used + ' / ' + limit + ' 手）',
        detail: '明天將自動重置 10 手免費額度；升級 Pro 立即享無限手數實戰、5 種 AI 性格切換、MTT 錦標賽與跨裝置雲端紀錄同步！',
      };
    }
    return { allowed: true, remaining: limit - used };
  }

  function canAnswerQuiz() {
    if (!isGateActive() || isPro()) return { allowed: true };
    const limit = getProCfg().dailyFreeQuizLimit || 15;
    const used = getTodayQuizCount();
    if (used >= limit) {
      return {
        allowed: false,
        title: '🎯 今日免費刷題額度已達上限（' + used + ' / ' + limit + ' 題）',
        detail: '每天自動補充 15 題免費練習；升級 Pro 即可無限刷完 16 種訓練模式與全套 380+ 實戰題庫！',
      };
    }
    return { allowed: true, remaining: limit - used, limit };
  }

  function canUseReplayPro(feature) {
    if (!isGateActive() || isPro()) return { allowed: true };
    const map = {
      god_mode: {
        title: '👁️ 上帝視角（揭曉 6 人底牌與 AI 隱藏性格）為 Pro 專屬功能',
        detail: '免費入門版可進行完整牌譜逐步回放；升級 Pro 立即解鎖上帝視角、GTO／剝削雙軌教練診斷與實戰漏洞雷達！',
      },
      leaks: {
        title: '📉 實戰漏洞雷達（Leak Finder）為 Pro 專屬功能',
        detail: '升級 Pro 自動統計你在 6 人實戰桌最常虧損 EV 的 TOP 漏洞，並對應專屬補課章節！',
      },
      coach: {
        title: '🧠 GTO／剝削雙軌教練診斷為 Pro 專屬功能',
        detail: '免費入門版保留完整手牌逐步回放與牌譜匯出入；升級 Pro 解鎖每一街的 GTO 範圍對照、剝削建議與對應課程章節！',
      },
    };
    const info = map[feature] || map.coach;
    return { allowed: false, title: info.title, detail: info.detail };
  }

  // ── Checkout URL Builder (passes Supabase user_id & email to Lemon Squeezy) ──
  function buildCheckoutUrl(provider) {
    const p = getProCfg();
    let raw = '';
    if (provider === 'portaly') raw = p.portalyProUrl || '';
    else if (provider === 'lemon_monthly') raw = p.lemonMonthlyUrl || '';
    else if (provider === 'lemon_yearly') raw = p.lemonYearlyUrl || '';
    if (!raw) return '';

    if (provider.startsWith('lemon_') && state.user) {
      try {
        const u = new URL(raw);
        if (state.user.email) u.searchParams.set('checkout[email]', state.user.email);
        if (state.user.id) u.searchParams.set('checkout[custom][user_id]', state.user.id);
        return u.toString();
      } catch (_) {}
    }
    return raw;
  }

  // ── Supabase Lazy Loader & Auth / Cloud Sync ──
  function loadSupabaseSdk() {
    if (window.supabase && typeof window.supabase.createClient === 'function') {
      return Promise.resolve(window.supabase);
    }
    if (sbLoadingPromise) return sbLoadingPromise;
    sbLoadingPromise = new Promise((resolve, reject) => {
      const sc = document.createElement('script');
      sc.src = SUPABASE_CDN;
      sc.async = true;
      sc.onload = () => resolve(window.supabase);
      sc.onerror = () => reject(new Error('無法載入 Supabase SDK'));
      document.head.appendChild(sc);
    });
    return sbLoadingPromise;
  }

  async function initSupabase() {
    detectPreviewGateParam();
    const cfg = getSbCfg();
    state.configured = cfg.valid;
    if (!cfg.valid) {
      state.ready = true;
      return;
    }
    try {
      const sdk = await loadSupabaseSdk();
      sbClient = sdk.createClient(cfg.url, cfg.anonKey, {
        auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, flowType: 'implicit' },
      });

      // 先檢查網址是否有 Auth 錯誤（例如連結過期或已使用）
      let authErrMsg = '';
      try {
        const spErr = new URLSearchParams(window.location.search || '');
        const hashErr = new URLSearchParams(String(window.location.hash || '').replace(/^#/, ''));
        authErrMsg = spErr.get('error_description') || hashErr.get('error_description') || '';
      } catch (_) {}

      const { data } = await sbClient.auth.getSession();
      state.user = (data && data.session && data.session.user) || null;
      if (state.user) await syncWithCloud({ force: true });

      // OAuth / Magic Link 回跳後清理 query/token，並真正觸發 hashchange 導回 #/pro
      try {
        const sp = new URLSearchParams(window.location.search || '');
        const rawHash = String(window.location.hash || '');
        const isAuthReturn =
          sp.get('auth_return') === 'pro' ||
          sp.has('code') ||
          /(?:^|[#&])(access_token|refresh_token|error_description)=/i.test(rawHash);
        if (isAuthReturn) {
          sp.delete('auth_return');
          sp.delete('code');
          sp.delete('error');
          sp.delete('error_code');
          sp.delete('error_description');
          const qs = sp.toString();
          const cleanBase = window.location.pathname + (qs ? '?' + qs : '');
          window.history.replaceState(null, '', cleanBase + '#/home');
          location.hash = '#/pro';
        }
      } catch (_) {}

      if (authErrMsg) {
        state.authNotice = '登入連結已失效或已使用，請重新輸入 Email 寄送新的登入連結（' + authErrMsg + '）';
      }

      sbClient.auth.onAuthStateChange(async (_evt, session) => {
        state.user = (session && session.user) || null;
        if (state.user) {
          state.authNotice = '';
          await syncWithCloud({ force: true });
        } else {
          state.profile = null;
          lastCloudPullMs = 0;
        }
        emitProUpdate();
        const main = document.getElementById('appMain');
        if (main && main.querySelector('.pro-page')) renderProPage(main);
      });
    } catch (err) {
      console.warn('[ProAuth] Supabase init skipped:', err && err.message);
    } finally {
      state.ready = true;
      emitProUpdate();
      const main = document.getElementById('appMain');
      if (main && main.querySelector('.pro-page')) renderProPage(main);
    }
  }

  function emitProUpdate() {
    if (isPro()) closeUpgradeModal();
    if (GTO.emit) GTO.emit('pro-state', state);
  }

  function getProgressTimestamp(p) {
    if (!p || typeof p !== 'object') return 0;
    return Math.max(Number(p.updatedAt || 0), Number(p._updatedAt || 0));
  }

  function getLastSyncedTs(uid) {
    if (!uid) return 0;
    try {
      const obj = JSON.parse(localStorage.getItem(SYNC_META_KEY) || '{}');
      return Number(obj[uid] || 0);
    } catch (_) {
      return 0;
    }
  }

  function setLastSyncedTs(uid, ts) {
    if (!uid) return;
    try {
      const obj = JSON.parse(localStorage.getItem(SYNC_META_KEY) || '{}');
      obj[uid] = Number(ts || 0);
      localStorage.setItem(SYNC_META_KEY, JSON.stringify(obj));
    } catch (_) {}
  }

  function cloneProgress(p) {
    try {
      return JSON.parse(JSON.stringify(p || {}));
    } catch (_) {
      return Object.assign({}, p || {});
    }
  }

  function activityScore(p) {
    if (!p || typeof p !== 'object') return 0;
    const answers = Number((p.totals && p.totals.a) || 0);
    const lessons = Object.keys(p.lessonsRead || {}).length;
    const planDays = Object.keys(p.plan || {}).length;
    const arenaHands = Number((p.arenaStats && p.arenaStats.handsPlayed) || 0);
    return answers + lessons * 10 + planDays * 5 + arenaHands * 3;
  }

  function normalizeProgressTs(p, ts) {
    const out = cloneProgress(p);
    const t = Number(ts || 0);
    out.updatedAt = t;
    out._updatedAt = t;
    return out;
  }

  /**
   * 雙向比對並合併本機與雲端進度：
   * - 單邊更新（依上次同步基準 baseTs 判斷）：直接採納有變動的一方（完整保留取消勾選、清空錯題與重置）。
   * - 雙邊同時有未同步變動（或新裝置首次登入且兩邊皆有紀錄）：以較新／紀錄較豐富者為底，安全合併課程、計畫、最高分與每日紀錄。
   */
  function mergeProgressSnapshots(localProg, cloudProg, baseTs) {
    const local = localProg && typeof localProg === 'object' ? localProg : {};
    const cloud = cloudProg && typeof cloudProg === 'object' ? cloudProg : {};
    const localTs = getProgressTimestamp(local);
    const cloudTs = getProgressTimestamp(cloud);
    const base = Number(baseTs || 0);

    if (localTs === 0 && cloudTs === 0) {
      return { action: 'noop', ts: 0 };
    }
    if (localTs === 0 && cloudTs > 0) {
      return { action: 'adopt', progress: normalizeProgressTs(cloud, cloudTs), ts: cloudTs };
    }
    if (localTs > 0 && cloudTs === 0) {
      return { action: 'push', progress: normalizeProgressTs(local, localTs), ts: localTs };
    }
    if (localTs === cloudTs) {
      return { action: 'noop', ts: cloudTs };
    }

    const localDirty = localTs > base;
    const cloudChanged = cloudTs > base;

    if (cloudChanged && !localDirty) {
      return { action: 'adopt', progress: normalizeProgressTs(cloud, cloudTs), ts: cloudTs };
    }
    if (localDirty && !cloudChanged) {
      return { action: 'push', progress: normalizeProgressTs(local, localTs), ts: localTs };
    }

    // 明確重置保護：若其中一方在另一方最後更新之後執行了重置，尊重重置結果
    const localReset = Number(local._resetAt || 0);
    const cloudReset = Number(cloud._resetAt || 0);
    if (localReset > cloudTs && localReset >= cloudReset) {
      return { action: 'push', progress: normalizeProgressTs(local, localTs), ts: localTs };
    }
    if (cloudReset > localTs && cloudReset > localReset) {
      return { action: 'adopt', progress: normalizeProgressTs(cloud, cloudTs), ts: cloudTs };
    }

    // 雙邊並行變動或首次綁定合併：首次綁定（base === 0）優先以歷史紀錄較豐富的一方為底，避免訪客 1 題蓋掉雲端完整紀錄
    let preferCloud = cloudTs >= localTs;
    if (base === 0) {
      const cScore = activityScore(cloud);
      const lScore = activityScore(local);
      if (cScore !== lScore) preferCloud = cScore > lScore;
    }
    const winner = preferCloud ? cloud : local;
    const other = preferCloud ? local : cloud;
    const merged = cloneProgress(winner);

    // 合併已讀課程與學習計畫（僅併入 baseTs 之後的新增項目，不復活已被取消勾選的舊項目）
    merged.lessonsRead = Object.assign({}, merged.lessonsRead || {});
    const otherLessons = other.lessonsRead || {};
    Object.keys(otherLessons).forEach((id) => {
      const t = Number(otherLessons[id] || 0);
      if (t > base) {
        merged.lessonsRead[id] = Math.max(Number(merged.lessonsRead[id] || 0), t);
      }
    });

    if (other.plan && typeof other.plan === 'object') {
      merged.plan = Object.assign({}, merged.plan || {});
      Object.keys(other.plan).forEach((day) => {
        const t = Number(other.plan[day] || 0);
        if (t > base || (other.plan[day] && base === 0)) {
          merged.plan[day] = Math.max(Number(merged.plan[day] || 0), t || 1);
        }
      });
    }

    // 合併塗色最佳成績、每日練習題數與歷史最高連勝（皆為單調取最大值）
    merged.paint = merged.paint && typeof merged.paint === 'object' ? merged.paint : { best: {} };
    merged.paint.best = Object.assign({}, merged.paint.best || {});
    const otherPaintBest = (other.paint && other.paint.best) || {};
    Object.keys(otherPaintBest).forEach((scId) => {
      merged.paint.best[scId] = Math.max(Number(merged.paint.best[scId] || 0), Number(otherPaintBest[scId] || 0));
    });

    merged.daily = Object.assign({}, merged.daily || {});
    const otherDaily = other.daily || {};
    Object.keys(otherDaily).forEach((dk) => {
      merged.daily[dk] = Math.max(Number(merged.daily[dk] || 0), Number(otherDaily[dk] || 0));
    });

    merged.streak = Object.assign({ cur: 0, best: 0 }, merged.streak || {});
    if (other.streak && Number(other.streak.best || 0) > Number(merged.streak.best || 0)) {
      merged.streak.best = Number(other.streak.best || 0);
    }

    const nextTs = Math.max(localTs, cloudTs, Date.now());
    merged.updatedAt = nextTs;
    merged._updatedAt = nextTs;
    return { action: 'merge_push', progress: merged, ts: nextTs };
  }

  function persistMergedProgress(nextProg) {
    if (!nextProg || typeof nextProg !== 'object') return;
    if (GTO.applyExternalProgress) {
      GTO.applyExternalProgress(nextProg);
    } else if (GTO.progress) {
      Object.assign(GTO.progress, nextProg);
      try {
        localStorage.setItem(PROGRESS_STORE_KEY, JSON.stringify(GTO.progress));
      } catch (_) {}
      if (GTO.emit) GTO.emit('progress-replaced', GTO.progress);
    }
  }

  async function syncWithCloud(opts) {
    const o = opts || {};
    if (!sbClient || !state.user) return;
    if (syncInFlight) return syncInFlight;
    const now = Date.now();
    if (!o.force && lastCloudPullMs && (now - lastCloudPullMs) < FOREGROUND_SYNC_COOLDOWN_MS) {
      return;
    }
    if (syncTimer) {
      clearTimeout(syncTimer);
      syncTimer = 0;
    }
    lastCloudPullMs = now;
    syncInFlight = pullCloudProfileAndProgress().finally(() => {
      syncInFlight = null;
    });
    return syncInFlight;
  }

  async function pullCloudProfileAndProgress() {
    if (!sbClient || !state.user) return;
    const uid = state.user.id;
    state.syncing = true;
    emitProUpdate();
    try {
      // 若使用者先在 Lemon Squeezy 付款、之後才登入，自動補領暫存 Pro 權限（舊版 DB 未建此 RPC 時靜默略過）
      if (!isPro()) {
        try {
          await sbClient.rpc('claim_pending_pro');
        } catch (_) {}
      }

      let data = null;
      let error = null;
      const res = await sbClient
        .from('user_profiles')
        .select('plan, pro_expires_at, pro_source, subscription_status, payment_failed_at, progress_json, updated_at')
        .eq('id', uid)
        .maybeSingle();
      data = res.data;
      error = res.error;

      if (error && /subscription_status|payment_failed_at/i.test(String(error.message || ''))) {
        const fb = await sbClient
          .from('user_profiles')
          .select('plan, pro_expires_at, pro_source, progress_json, updated_at')
          .eq('id', uid)
          .maybeSingle();
        data = fb.data;
        error = fb.error;
      }

      if (error) throw error;
      if (data) {
        state.profile = {
          plan: data.plan || 'free',
          pro_expires_at: data.pro_expires_at || null,
          pro_source: data.pro_source || null,
          subscription_status: data.subscription_status || (data.plan === 'pro' ? 'active' : 'free'),
          payment_failed_at: data.payment_failed_at || null,
          updated_at: data.updated_at || '',
        };
        const outcome = mergeProgressFromCloud(data.progress_json || {}, uid);
        if (outcome.action === 'push' || outcome.action === 'merge_push') {
          await pushProgressToCloud();
        } else if (outcome.ts > 0) {
          setLastSyncedTs(uid, outcome.ts);
        }
      } else {
        // 首次登入自動建立 profile 並上傳本機進度
        await pushProgressToCloud();
        state.profile = { plan: 'free', pro_expires_at: null, pro_source: null, subscription_status: 'free', payment_failed_at: null };
      }
      state.lastSyncAt = new Date().toLocaleTimeString('zh-TW', { hour: '2-digit', minute: '2-digit' });
    } catch (err) {
      console.warn('[ProAuth] pull cloud error:', err && err.message);
    } finally {
      state.syncing = false;
      emitProUpdate();
    }
  }

  function mergeProgressFromCloud(cloudProg, uid) {
    if (!GTO.progress || !cloudProg || typeof cloudProg !== 'object') {
      return { action: 'noop', ts: 0 };
    }
    const baseTs = getLastSyncedTs(uid || (state.user && state.user.id));
    const res = mergeProgressSnapshots(GTO.progress, cloudProg, baseTs);
    if (res.action === 'adopt' || res.action === 'merge_push') {
      persistMergedProgress(res.progress);
    }
    return res;
  }

  async function pushProgressToCloud() {
    if (!sbClient || !state.user || !GTO.progress) return;
    const uid = state.user.id;
    try {
      const ts = getProgressTimestamp(GTO.progress);
      const snapshot = normalizeProgressTs(GTO.progress, ts);
      GTO.progress.updatedAt = ts;
      GTO.progress._updatedAt = ts;
      try {
        localStorage.setItem(PROGRESS_STORE_KEY, JSON.stringify(GTO.progress));
      } catch (_) {}
      const nowIso = new Date().toISOString();
      if (state.profile) {
        const { error } = await sbClient
          .from('user_profiles')
          .update({ email: state.user.email || '', progress_json: snapshot, updated_at: nowIso })
          .eq('id', uid);
        if (error) throw error;
      } else {
        const { error: insErr } = await sbClient.from('user_profiles').insert({
          id: uid,
          email: state.user.email || '',
          plan: 'free',
          progress_json: snapshot,
          updated_at: nowIso,
        });
        if (insErr) {
          const { error: updErr } = await sbClient
            .from('user_profiles')
            .update({ email: state.user.email || '', progress_json: snapshot, updated_at: nowIso })
            .eq('id', uid);
          if (updErr) throw updErr;
        }
      }
      if (ts > 0) setLastSyncedTs(uid, ts);
      state.lastSyncAt = new Date().toLocaleTimeString('zh-TW', { hour: '2-digit', minute: '2-digit' });
      emitProUpdate();
    } catch (err) {
      console.warn('[ProAuth] push cloud error:', err && err.message);
    }
  }

  function scheduleCloudPush() {
    if (!sbClient || !state.user) return;
    if (syncTimer) clearTimeout(syncTimer);
    syncTimer = setTimeout(() => {
      syncTimer = 0;
      pushProgressToCloud();
    }, 2500);
  }

  function buildAuthReturnUrl() {
    const extra = (isGateActive() && !getProCfg().gateEnabled) ? '&pro_gate=1' : '';
    return window.location.origin + window.location.pathname + '?auth_return=pro' + extra;
  }

  async function signInWithGoogle() {
    if (!sbClient) return { ok: false, error: '站長尚未完成 Supabase 連線設定（請於 monetize_config.js 填入 supabase.url 與 anonKey）。' };
    const redirectTo = buildAuthReturnUrl();
    const { error } = await sbClient.auth.signInWithOAuth({ provider: 'google', options: { redirectTo } });
    if (error) return { ok: false, error: error.message };
    return { ok: true };
  }

  async function signInWithEmail(email) {
    if (!sbClient) return { ok: false, error: '站長尚未完成 Supabase 連線設定。' };
    const cleaned = String(email || '').trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleaned)) return { ok: false, error: '請輸入正確的 Email 格式' };
    const emailRedirectTo = buildAuthReturnUrl();
    const { error } = await sbClient.auth.signInWithOtp({ email: cleaned, options: { emailRedirectTo } });
    if (error) return { ok: false, error: error.message };
    return { ok: true };
  }

  async function signOut() {
    if (!sbClient) return;
    if (syncTimer) {
      clearTimeout(syncTimer);
      syncTimer = 0;
    }
    lastCloudPullMs = 0;
    await sbClient.auth.signOut();
    state.user = null;
    state.profile = null;
    emitProUpdate();
  }

  async function redeemCode(rawCode) {
    const code = String(rawCode || '').trim().toUpperCase();
    if (!code) return { ok: false, error: '請輸入兌換序號' };
    if (!sbClient) return { ok: false, error: '雲端驗證尚未啟用（需先於 monetize_config.js 連接 Supabase）。' };
    if (!state.user) return { ok: false, error: '請先登入 Google 或 Email 帳號，才能將 Pro 權限綁定到你的帳號！' };
    try {
      const { data, error } = await sbClient.rpc('redeem_pro_code', { p_code: code });
      if (error) return { ok: false, error: error.message };
      if (!data || !data.ok) return { ok: false, error: (data && data.message) || '序號無效或已被使用' };
      await syncWithCloud({ force: true });
      return { ok: true, message: data.message || '🎉 Pro 權限已開通！全站課程、範圍表與 AI 實戰桌已全面解鎖。' };
    } catch (err) {
      return { ok: false, error: (err && err.message) || '驗證過程發生錯誤' };
    }
  }

  // ── Upgrade Paywall Modal ──
  function closeUpgradeModal() {
    const m = document.getElementById('proUpgradeModal');
    if (m) m.remove();
  }

  function openUpgradeModal(title, detail) {
    closeUpgradeModal();
    const cfg = getProCfg();
    const portalyUrl = buildCheckoutUrl('portaly');
    const lemonUrl = buildCheckoutUrl('lemon_monthly') || buildCheckoutUrl('lemon_yearly');

    const wrap = document.createElement('div');
    wrap.id = 'proUpgradeModal';
    wrap.className = 'pro-modal-backdrop no-en';
    wrap.innerHTML =
      '<div class="pro-modal" role="dialog" aria-modal="true" aria-label="升級 Pro 進階方案">' +
        '<button type="button" class="pro-modal-close" aria-label="關閉">✕</button>' +
        '<span class="pro-kicker">👑 GTO 撲克學院 Pro 進階方案</span>' +
        '<h3>' + esc(title || '解鎖全站進階 GTO 訓練系統') + '</h3>' +
        '<p class="pro-modal-desc">' + esc(detail || '原免費基礎永遠保留；升級 Pro 立即解鎖全部 54 堂課、74 組範圍表、無限 AI 實戰桌（含 MTT 錦標賽）與跨裝置雲端同步。') + '</p>' +
        '<ul class="pro-modal-perks">' +
          '<li>✅ 全套 54 堂核心 GTO／翻後策略／實戰進階課程</li>' +
          '<li>✅ 74 組 6-Max 範圍表（含 3-Bet / 4-Bet 與 34 組 MTT 含 Ante）</li>' +
          '<li>✅ 無限 6 人 AI 實戰桌（現金桌＋MTT）與雙軌覆盤室</li>' +
          '<li>✅ Supabase 跨裝置雲端進度、錯題本與牌譜同步</li>' +
        '</ul>' +
        '<div class="pro-modal-actions">' +
          (portalyUrl ? '<a class="btn primary lg" href="' + esc(portalyUrl) + '" target="_blank" rel="noopener noreferrer">🔥 搶早鳥 1 年通行證 NT$990（Portaly）</a>' : '') +
          (lemonUrl ? '<a class="btn lg" href="' + esc(lemonUrl) + '" target="_blank" rel="noopener noreferrer">💳 月／年費訂閱（Lemon Squeezy）</a>' : '') +
          '<a class="btn" href="#/pro" id="proModalGoPage">查看完整方案與序號兌換 →</a>' +
        '</div>' +
      '</div>';

    document.body.appendChild(wrap);
    wrap.addEventListener('click', (e) => {
      if (e.target === wrap || e.target.closest('.pro-modal-close') || e.target.closest('#proModalGoPage')) {
        closeUpgradeModal();
      }
    });
    if (GTO.Monetize) GTO.Monetize.trackEvent('pro_paywall_open', { title: title || 'generic' });
  }

  // ── Inline Lock Card (for locked lesson / range) ──
  function lockCardHtml(opts) {
    const o = opts || {};
    return (
      '<div class="pro-lock-card no-en">' +
        '<div class="plc-icon">🔒</div>' +
        '<span class="pro-kicker">Pro 進階專屬內容</span>' +
        '<h3>' + esc(o.title || '升級 Pro 解鎖本單元完整內容') + '</h3>' +
        '<p>' + esc(o.detail || '新手入門課、基礎 8 組核心範圍表與 260+ 術語百科永久免費開放；升級 Pro 立即解鎖全部 54 堂進階課、74 組範圍表與無限 AI 實戰桌。') + '</p>' +
        '<div class="plc-actions">' +
          '<a class="btn primary lg" href="#/pro">' + esc(o.cta || '👑 查看 Pro 方案（創始早鳥 1 年 NT$990）') + '</a>' +
          (o.backHref ? '<a class="btn" href="' + esc(o.backHref) + '">' + esc(o.backLabel || '← 返回列表') + '</a>' : '') +
        '</div>' +
      '</div>'
    );
  }

  // ── Dedicated #/pro Pricing + Account + Redeem Page ──
  function renderProPage(root) {
    const cfg = getProCfg();
    const sbCfg = getSbCfg();
    const proActive = isPro();
    const user = state.user;
    const gateOn = isGateActive();

    const subStatus = (state.profile && state.profile.subscription_status) || '';
    const expStr = state.profile && state.profile.pro_expires_at
      ? new Date(state.profile.pro_expires_at).toLocaleDateString('zh-TW')
      : '';
    let billingNoticeHtml = '';
    if (user && subStatus === 'past_due') {
      billingNoticeHtml =
        '<div class="pro-acc-box" style="border-color:rgba(245,158,11,0.55);background:rgba(245,158,11,0.10)">' +
          '<div><strong>⚠️ 續訂扣款失敗（目前仍在寬限期）</strong>' +
          '<p class="muted" style="margin:4px 0 0">你的 Pro 權限暫時保留，但若持續扣款失敗將會自動降級為免費版。請前往帳單中心更新信用卡資訊。</p></div>' +
          (cfg.lemonCustomerPortalUrl
            ? '<a class="btn primary" target="_blank" rel="noopener noreferrer" href="' + esc(cfg.lemonCustomerPortalUrl) + '">立即更新付款卡片 →</a>'
            : '') +
        '</div>';
    } else if (user && proActive && subStatus === 'cancelled' && expStr) {
      billingNoticeHtml =
        '<div class="pro-acc-box" style="border-color:rgba(96,165,250,0.45);background:rgba(96,165,250,0.08)">' +
          '<div><strong>ℹ️ 已取消自動續訂</strong>' +
          '<p class="muted" style="margin:4px 0 0">你的 Pro 權限將完整保留至 <strong>' + esc(expStr) + '</strong>，到期後自動恢復為免費入門版（學習紀錄皆會保留）。</p></div>' +
        '</div>';
    } else if (user && !proActive && (subStatus === 'expired' || subStatus === 'unpaid' || subStatus === 'refunded')) {
      const reasonText = subStatus === 'refunded'
        ? '該筆訂單已完成退款，帳號已恢復為免費入門版（所有免費功能與歷史進度皆完整保留）。'
        : '你的 Pro 訂閱已到期並自動降級為免費入門版（所有歷史學習進度皆完整保留），隨時可再次升級。';
      billingNoticeHtml =
        '<div class="pro-acc-box">' +
          '<div><strong>' + (subStatus === 'refunded' ? '💳 訂單已退款' : '⏳ Pro 訂閱已到期') + '</strong>' +
          '<p class="muted" style="margin:4px 0 0">' + reasonText + '</p></div>' +
        '</div>';
    }

    const accountHtml = !sbCfg.valid
      ? '<div class="pro-acc-box">' +
          '<div><strong>☁️ 跨裝置雲端帳號同步（Supabase）</strong><p class="muted" style="margin:4px 0 0">目前以本機瀏覽器儲存學習進度；完成 Supabase 設定後將自動啟用 Google / Email 登入與跨裝置雲端同步。</p></div>' +
          '<span class="chip info">本機模式</span>' +
        '</div>'
      : user
        ? '<div class="pro-acc-box connected">' +
            '<div>' +
              '<strong>' + (proActive ? '👑 Pro 會員已啟用' : '👤 已登入（免費入門版）') + '</strong>' +
              '<p class="muted" style="margin:4px 0 0">' + esc(user.email || user.id) + (expStr && proActive ? ' · 效期至 ' + esc(expStr) : '') + (state.lastSyncAt ? ' · 上次雲端同步 ' + esc(state.lastSyncAt) : '') + '</p>' +
            '</div>' +
            '<div class="pro-acc-btns">' +
              '<button type="button" class="btn" id="proSyncNowBtn">' + (state.syncing ? '同步中…' : '☁️ 立即同步進度') + '</button>' +
              (cfg.lemonCustomerPortalUrl && (proActive || subStatus === 'past_due') ? '<a class="btn" target="_blank" rel="noopener noreferrer" href="' + esc(cfg.lemonCustomerPortalUrl) + '">管理訂閱帳單</a>' : '') +
              '<button type="button" class="btn" id="proSignOutBtn">登出</button>' +
            '</div>' +
          '</div>' + billingNoticeHtml
        : '<div class="pro-acc-box">' +
            '<div style="flex:1;min-width:240px">' +
              '<strong>☁️ 登入雲端帳號・同步進度與 Pro 權限</strong>' +
              '<p class="muted" style="margin:4px 0 10px">登入後可跨手機與電腦同步 54 堂課進度、錯題本，並在購買後自動綁定 Pro 資格。</p>' +
              '<div class="pro-login-row">' +
                (sbCfg.googleLoginEnabled ? '<button type="button" class="btn primary" id="proGoogleLoginBtn">G 使用 Google 一鍵登入</button>' : '') +
                '<input type="email" id="proEmailInp" class="pro-inp" placeholder="' + (sbCfg.googleLoginEnabled ? '或輸入 Email 收免密碼登入連結' : '輸入 Email 收免密碼登入連結') + '">' +
                '<button type="button" class="btn' + (sbCfg.googleLoginEnabled ? '' : ' primary') + '" id="proEmailLoginBtn">寄送免密碼登入連結</button>' +
              '</div>' +
              '<div id="proAuthMsg" class="pro-msg">' + (state.authNotice ? '⚠️ ' + esc(state.authNotice) : '') + '</div>' +
            '</div>' +
          '</div>';

    const allPlans = cfg.plans || [];
    const readyPlans = allPlans.filter((pl) => Boolean(buildCheckoutUrl(pl.provider)));
    const visiblePlans = readyPlans.length ? readyPlans : allPlans;
    const planCards = visiblePlans.map((pl) => {
      const url = buildCheckoutUrl(pl.provider);
      const isReady = Boolean(url);
      return (
        '<article class="mon-card tone-' + esc(pl.tone || 'mint') + '">' +
          '<div class="mon-card-top">' +
            '<span class="mon-badge">' + esc(pl.badge) + '</span>' +
            '<span class="mon-price">' + esc(pl.price) + '</span>' +
          '</div>' +
          '<h3>' + esc(pl.title) + '</h3>' +
          '<div class="pro-period">' + esc(pl.period || '') + '</div>' +
          '<p>' + esc(pl.desc) + '</p>' +
          (isReady
            ? '<a class="mon-cta" target="_blank" rel="noopener noreferrer" data-pro-plan="' + esc(pl.id) + '" href="' + esc(url) + '">' + esc(pl.cta) + '</a>'
            : '<button type="button" class="mon-cta secondary" disabled>即將推出（目前推薦創始早鳥 1 年通行證）</button>') +
        '</article>'
      );
    }).join('');

    root.innerHTML =
      '<div class="mon-page pro-page no-en">' +
        '<div class="mon-hero">' +
          '<div class="mon-hero-top">' +
            '<span class="mon-kicker">♠ GTO 撲克學院 · Freemium 方案說明</span>' +
            (proActive ? '<span class="mon-utm-pill">👑 你目前已是 Pro 會員</span>' : (!gateOn ? '<span class="mon-utm-pill">🎁 早鳥體驗期：全站目前開放試用</span>' : '')) +
          '</div>' +
          '<h1>原本免費的基礎永遠免費，<br>升級 Pro 解鎖完整 GTO 實戰系統</h1>' +
          '<p class="mon-lead">收費是為了支持獨立網域、雲端跨裝置同步與持續開發更強的 AI 教練與 MTT 實戰題庫。老朋友與新手永遠都能零門檻免費入門。</p>' +
        '</div>' +

        accountHtml +

        '<section class="mon-section">' +
          '<div class="mon-sec-head"><div><h2>⚖️ 免費入門版 vs Pro 進階版對照</h2><p class="mon-sec-sub">透明公開，絕無隱藏扣款或強制綁卡。</p></div></div>' +
          '<div class="pro-compare-wrap">' +
            '<table class="pro-compare-tbl">' +
              '<thead><tr><th>功能項目</th><th>免費入門版（永久免費）</th><th class="col-pro">👑 Pro 進階版</th></tr></thead>' +
              '<tbody>' +
                '<tr><td>圖解系統課程</td><td>新手村 ＋ 基礎篇（完整免費）</td><td class="col-pro">全部 54 堂課（含 GTO 核心／翻後／進階）</td></tr>' +
                '<tr><td>6-Max 翻前範圍表</td><td>8 組核心範圍表（5 大位置 RFI 開池＋3 組精選對抗表）</td><td class="col-pro">全部 74 組（現金桌 40 組 ＋ MTT 含 Ante 34 組）</td></tr>' +
                '<tr><td>6 人 AI 實戰練習桌</td><td>每日免費試打 ' + cfg.dailyFreeArenaHands + ' 手（現金桌）</td><td class="col-pro">無限手數 ＋ 🏆 MTT 錦標賽模式（含 ICM）</td></tr>' +
                '<tr><td>雙軌教練覆盤室</td><td>基礎手牌回放檢視</td><td class="col-pro">完整上帝視角 ＋ GTO／剝削雙軌診斷 ＋ 漏洞雷達</td></tr>' +
                '<tr><td>隨機練習題庫</td><td>每日免費 ' + cfg.dailyFreeQuizLimit + ' 題</td><td class="col-pro">16 種訓練模式無限刷題（含翻後情境與 ICM）</td></tr>' +
                '<tr><td>術語百科 / FAQ / 計算機</td><td>262 術語 ＋ 83 FAQ ＋ 4 大計算機全開</td><td class="col-pro">完整開放 ＋ 跨裝置雲端進度與錯題本同步</td></tr>' +
              '</tbody>' +
            '</table>' +
          '</div>' +
        '</section>' +

        '<section class="mon-section">' +
          '<div class="mon-sec-head"><div><h2>💳 選擇適合你的升級方式</h2><p class="mon-sec-sub">台灣用戶推薦 Portaly（支援信用卡與簽帳金融卡 Visa / Mastercard / JCB，代開電子發票）；無信用卡者可私訊 IG @pokergtolab 轉帳開通。</p></div></div>' +
          '<div class="mon-grid">' + planCards + '</div>' +
        '</section>' +

        '<section class="mon-section">' +
          '<div class="pro-redeem-box">' +
            '<div>' +
              '<h3>🎟️ 已有 Portaly 通行證序號或社團團購兌換碼？</h3>' +
              '<p class="muted" style="margin:4px 0 12px">在 Portaly 完成購買後，於此輸入信箱收到的兌換碼即可立即啟用 Pro 權限。</p>' +
              '<div class="pro-login-row">' +
                '<input type="text" id="proRedeemInp" class="pro-inp" placeholder="輸入兌換碼（例如 GTOPRO-XXXX-XXXX）">' +
                '<button type="button" class="btn primary" id="proRedeemBtn">立即兌換開通</button>' +
              '</div>' +
              '<div id="proRedeemMsg" class="pro-msg"></div>' +
            '</div>' +
          '</div>' +
        '</section>' +

        '<footer class="mon-disclaimer">' +
          '<strong>透明保障：</strong>所有付款皆透過 Portaly 或 Lemon Squeezy 加密金流處理，本站不儲存信用卡資訊；訂閱制隨時可一鍵取消。詳見 <a href="#/legal/refund">退費與方案說明</a> 與 <a href="#/legal/privacy">隱私權政策</a>。' +
        '</footer>' +
      '</div>';

    const gBtn = root.querySelector('#proGoogleLoginBtn');
    if (gBtn) gBtn.addEventListener('click', async () => {
      const res = await signInWithGoogle();
      if (!res.ok) {
        const m = root.querySelector('#proAuthMsg');
        if (m) m.textContent = '⚠️ ' + res.error;
      }
    });

    const eBtn = root.querySelector('#proEmailLoginBtn');
    if (eBtn) eBtn.addEventListener('click', async () => {
      const inp = root.querySelector('#proEmailInp');
      const m = root.querySelector('#proAuthMsg');
      const res = await signInWithEmail(inp ? inp.value : '');
      if (m) m.textContent = res.ok ? '✅ 登入連結已寄出，請至信箱點擊連結完成登入！' : ('⚠️ ' + res.error);
    });

    const syncBtn = root.querySelector('#proSyncNowBtn');
    if (syncBtn) syncBtn.addEventListener('click', async () => {
      syncBtn.disabled = true;
      syncBtn.textContent = '同步中…';
      await syncWithCloud({ force: true });
      if (root && root.querySelector('.pro-page')) renderProPage(root);
    });

    const outBtn = root.querySelector('#proSignOutBtn');
    if (outBtn) outBtn.addEventListener('click', async () => {
      await signOut();
      renderProPage(root);
    });

    const rBtn = root.querySelector('#proRedeemBtn');
    if (rBtn) rBtn.addEventListener('click', async () => {
      const inp = root.querySelector('#proRedeemInp');
      const m = root.querySelector('#proRedeemMsg');
      if (m) m.textContent = '驗證序號中…';
      const res = await redeemCode(inp ? inp.value : '');
      if (m) m.textContent = res.ok ? res.message : ('⚠️ ' + res.error);
      if (res.ok) setTimeout(() => renderProPage(root), 900);
    });

    root.querySelectorAll('[data-pro-plan]').forEach((a) => {
      a.addEventListener('click', () => {
        if (GTO.Monetize) {
          GTO.Monetize.trackOutbound('pro_checkout', a.getAttribute('data-pro-plan'), a.textContent.trim(), a.getAttribute('href'));
        }
      });
    });
  }

  if (GTO.on) {
    GTO.on('progress', scheduleCloudPush);
    GTO.on('visibility', (hidden) => {
      if (!sbClient || !state.user) return;
      if (hidden) {
        if (syncTimer) {
          clearTimeout(syncTimer);
          syncTimer = 0;
          pushProgressToCloud();
        }
      } else {
        syncWithCloud({ force: false });
      }
    });
  }
  if (typeof window !== 'undefined' && window.addEventListener) {
    window.addEventListener('online', () => {
      if (sbClient && state.user) syncWithCloud({ force: false });
    });
  }
  if (typeof document !== 'undefined') {
    document.addEventListener('DOMContentLoaded', () => { initSupabase(); });
  }

  GTO.Pro = {
    state,
    isGateActive,
    isPro,
    canAccessLesson,
    canAccessScenario,
    canPlayArenaHand,
    recordArenaHandPlayed,
    canAnswerQuiz,
    canUseReplayPro,
    openUpgradeModal,
    closeUpgradeModal,
    lockCardHtml,
    renderProPage,
    syncWithCloud,
    pushProgressToCloud,
    mergeProgressSnapshots,
    redeemCode,
  };
})();
