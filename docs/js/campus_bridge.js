/**
 * 開心學園 · 同源校園導覽與成就橋接器（campus_bridge.js）
 *
 * 行為設計（零負擔、零雙邊同步）：
 *   1. 當本站透過開心學園正式主網域反向代理開啟（路徑為 `/poker/`，與開心學園同 Origin），
 *      且網址未帶 `?hide_campus=1` 時：
 *      - 於頂部 `.brand-wrap` 最前方插入「🏫 校園」返回按鈕（深色模式）。
 *      - 動態載入同源的 `/campus_nav.js`，自動啟用跨學院學習計時、互動次數統計、
 *        6 枚德州撲克成就（acad_pkr_1–6）、7 組稱號與每日任務同步。
 *   2. 當本站以獨立測試網址（如 `https://poker-gto-lab.pages.dev/` 根路徑）開啟時：
 *      - 不執行任何注入也不發送任何額外請求，保持完全純淨。
 */
(function () {
  'use strict';
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  if (window.__GTO_CAMPUS_BRIDGE_INIT) return;

  var loc = window.location;
  if (!loc || (loc.protocol !== 'http:' && loc.protocol !== 'https:')) return;
  if (!/^\/poker(\/|$)/i.test(loc.pathname || '')) return;

  try {
    var sp = new URLSearchParams(loc.search || '');
    if (sp.get('hide_campus') === '1') return;
  } catch (e) { /* ignore */ }

  window.__GTO_CAMPUS_BRIDGE_INIT = true;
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
    s.src = '/campus_nav.js';
    s.defer = true;
    s.onerror = function () { /* 若尚未掛載同源 /campus_nav.js 則靜默退回純返回連結 */ };
    (document.head || document.documentElement).appendChild(s);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', mountCampusBridge);
  } else {
    mountCampusBridge();
  }
})();
