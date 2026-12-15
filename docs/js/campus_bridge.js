/**
 * 開心學園 · 同源校園導覽與成就橋接器（campus_bridge.js）
 *
 * 行為設計（零負擔、零雙邊同步）：
 *   1. 當本站透過開心學園正式主網域反向代理開啟（路徑為 `/poker/`，與開心學園同 Origin），
 *      且網址未帶 `?hide_campus=1` 時：
 *      - 於頂部 `.brand-wrap` 最前方插入「🏫 校園」返回按鈕（深色模式）。
 *      - 動態載入同源的 `/campus_nav.js`（帶每小時防快取參數），自動啟用跨學院學習計時、
 *        互動次數統計、6 枚德州撲克成就（acad_pkr_1–6）、7 組稱號、每日任務同步與站長數據上報。
 *      - 若同源 `/campus_nav.js` 暫時載入失敗，自動退回內建輕量 `record_academy_usage` 上報（含過期 JWT 401 自動匿名重送）。
 *   2. 當本站以獨立網址（如 `https://poker-gto-lab.pages.dev/` 根路徑）開啟時：
 *      - 不注入任何校園導覽按鈕，僅於正式公開 HTTPS 站啟用輕量學習使用量上報（`p_academy_id: 'poker'`）。
 */
(function () {
  'use strict';
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  if (window.__GTO_CAMPUS_BRIDGE_INIT) return;

  var loc = window.location;
  if (!loc || (loc.protocol !== 'http:' && loc.protocol !== 'https:')) return;
  window.__GTO_CAMPUS_BRIDGE_INIT = true;

  var fallbackTelemStarted = false;
  function startFallbackPokerTelemetry() {
    if (fallbackTelemStarted || window.CampusNav) return;
    fallbackTelemStarted = true;
    var host = String((loc && loc.hostname) || '').toLowerCase();
    var isBot = !!(
      (typeof navigator !== 'undefined' && (navigator.webdriver || /HeadlessChrome|PhantomJS|Playwright|Puppeteer|SlimerJS/i.test(navigator.userAgent || ''))) ||
      /[?&](shot|bot)=1(&|$)/.test(String((loc && loc.search) || ''))
    );
    if (loc.protocol !== 'https:' || !host || host === 'localhost' || host === '127.0.0.1' || /\.googlers\.com$/i.test(host) || isBot || typeof fetch !== 'function') {
      return;
    }
    var TELEM_URL = 'https://iquqalutsrdguuzafupk.supabase.co/rest/v1/rpc/record_academy_usage';
    var TELEM_KEY = 'sb_publishable_Az6mJt8DTdjxkZOOckdkTw_lFs-Cj59';
    var TELEM_AUTH_LS = 'sb-iquqalutsrdguuzafupk-auth-token';
    var TELEM_ACTOR_LS = 'okayell.campus.telem_actor.v1';
    var STU_KEY = 'okayell.campus.student.v1';
    var TEST_UID_RE = /^(u-verify|stu_test|test_|bot_|e2e_|headless_)/i;
    var TEST_NAMES = { '學員': 1, '開心學員': 1, '測試學員': 1, 'TestUser': 1 };
    var pVisits = 1, pSec = 0, pActs = 0;
    var cachedActorId = '';

    function isJwtFresh(token, expiresAtSec) {
      if (!token || typeof token !== 'string') return false;
      var nowMs = Date.now();
      if (typeof expiresAtSec === 'number' && expiresAtSec > 0) return (expiresAtSec * 1000) > (nowMs + 30000);
      try {
        var parts = token.split('.');
        if (parts.length !== 3) return false;
        var b64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
        while (b64.length % 4) b64 += '=';
        var claims = JSON.parse(window.atob(b64));
        if (claims && typeof claims.exp === 'number') return (claims.exp * 1000) > (nowMs + 30000);
      } catch (e) { return false; }
      return true;
    }
    function readFreshJwt() {
      try {
        var raw = window.localStorage.getItem(TELEM_AUTH_LS);
        if (!raw) return '';
        var parsed = JSON.parse(raw);
        var tok = (parsed && typeof parsed.access_token === 'string') ? parsed.access_token : '';
        return isJwtFresh(tok, parsed && parsed.expires_at) ? tok : '';
      } catch (e) { return ''; }
    }
    function stableActorId() {
      if (cachedActorId) return cachedActorId;
      try {
        var saved = String(window.localStorage.getItem(TELEM_ACTOR_LS) || '').trim();
        if (saved && saved.length >= 8) { cachedActorId = saved; return cachedActorId; }
      } catch (e0) { /* ignore */ }
      cachedActorId = 'stu_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 7);
      try { window.localStorage.setItem(TELEM_ACTOR_LS, cachedActorId); } catch (e1) { /* ignore */ }
      return cachedActorId;
    }
    function flushPokerTelemetry() {
      if (window.CampusNav || (!pVisits && !pSec && !pActs)) return;
      var sendV = pVisits, sendS = pSec, sendA = pActs;
      pVisits = 0; pSec = 0; pActs = 0;
      try {
        var stu = {};
        try { stu = JSON.parse(window.localStorage.getItem(STU_KEY) || '{}') || {}; } catch (e0) { stu = {}; }
        var actorId = String(stu.uid || '').trim() || stableActorId();
        if (TEST_UID_RE.test(actorId)) return;
        var sName = (stu.confirmed === true && stu.name) ? String(stu.name).trim().slice(0, 24) : '';
        if (sName && TEST_NAMES[sName]) return;
        var sNo = String(stu.stuNo || '').trim().slice(0, 24);
        var devKind = (/Mobi|Android|iPhone|iPad|iPod/i.test(navigator.userAgent || '') || (window.innerWidth && window.innerWidth <= 820)) ? 'mobile' : 'desktop';
        var jwt = readFreshJwt();
        var body = JSON.stringify({
          p_actor_id: actorId,
          p_academy_id: 'poker',
          p_student_name: sName,
          p_stu_no: sNo,
          p_add_visits: sendV,
          p_add_sec: sendS,
          p_add_acts: sendA,
          p_ach_count: 0,
          p_device_kind: devKind
        });
        fetch(TELEM_URL, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'apikey': TELEM_KEY, 'Authorization': 'Bearer ' + (jwt || TELEM_KEY) },
          body: body,
          keepalive: true
        }).then(function (r) {
          if (r && r.status === 401 && jwt) {
            return fetch(TELEM_URL, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json', 'apikey': TELEM_KEY, 'Authorization': 'Bearer ' + TELEM_KEY },
              body: body,
              keepalive: true
            }).catch(function () {});
          }
        }).catch(function () {});
      } catch (e) { /* ignore */ }
    }
    setInterval(function () { if (!document.hidden) pSec += 5; }, 5000);
    document.addEventListener('click', function (e) {
      var t = e.target && e.target.closest ? e.target.closest('button, .btn, [role="button"], .opt-btn, .card, .tab') : null;
      if (t) pActs++;
    }, true);
    setTimeout(flushPokerTelemetry, 8000);
    setInterval(function () { if (!document.hidden) flushPokerTelemetry(); }, 60000);
    window.addEventListener('pagehide', flushPokerTelemetry);
    document.addEventListener('visibilitychange', function () { if (document.hidden) flushPokerTelemetry(); });
  }

  var isCampusProxy = /^\/poker(\/|$)/i.test(loc.pathname || '');
  var hideCampus = false;
  try {
    var sp = new URLSearchParams(loc.search || '');
    hideCampus = sp.get('hide_campus') === '1';
  } catch (e) { /* ignore */ }

  if (!isCampusProxy || hideCampus) {
    startFallbackPokerTelemetry();
    return;
  }

  window.CAMPUS_TOOL_ID = 'poker';

  function mountCampusBridge() {
    var wrap = document.querySelector('.brand-wrap');
    if (wrap && !wrap.querySelector('[data-campus-home]')) {
      var a = document.createElement('a');
      a.className = 'campus-home';
      a.setAttribute('data-campus-home', 'poker');
      a.setAttribute('data-campus-theme', 'dark');
      a.setAttribute('href', '/?from=poker');
      a.setAttribute('title', '回到開心學園校園地圖');
      a.textContent = '🏫 校園';
      wrap.insertBefore(a, wrap.firstChild);
    }

    if (window.CampusNav || document.getElementById('campusNavBridgeScript')) return;
    var s = document.createElement('script');
    s.id = 'campusNavBridgeScript';
    s.src = '/campus_nav.js?v=' + Math.floor(Date.now() / 3600000);
    s.defer = true;
    s.onerror = function () { startFallbackPokerTelemetry(); };
    (document.head || document.documentElement).appendChild(s);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', mountCampusBridge);
  } else {
    mountCampusBridge();
  }
})();
