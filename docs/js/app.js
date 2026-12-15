/* GTO 撲克學院 — app.js
 * 主程式：導覽列、Hash 路由與各頁面：
 *   #/home              首頁（學習路線、繼續學習、今日練習、今日一招）
 *   #/learn[/<id>]      學習地圖與課程（learn.js）
 *   #/ranges[/<id>]     6 人桌 40 組翻前範圍表（三步驟選情境、簡易 / GTO 混合、手牌解析、雙表對比）
 *   #/quiz[/<mode>]     練習中心與 11 種無限隨機練習（quiz.js + drills.js）
 *   #/tools             計算工具（勝率、MDF / Alpha、底池賠率 / EV、SPR）
 *   #/wiki[/<tab>]      撲克百科：術語、技巧、漏洞、速查表、資源（wiki.js）
 *   #/stats             我的進度：課程完成度、練習統計、弱點熱力圖、錯題本
 */
(function () {
  'use strict';
  const GTO = (window.GTO = window.GTO || {});
  const ui = GTO.ui;
  const esc = (s) => GTO.esc(s);

  // ---------------------------------------------------------------------------
  // 導覽列與路由解析
  // ---------------------------------------------------------------------------
  const NAV_ITEMS = [
    { id: 'home', href: '#/home', icon: '🏠', label: '首頁', desktop: true, mobile: true },
    { id: 'play', href: '#/play', icon: '♠️', label: '實戰桌', mLabel: '實戰', desktop: true, mobile: true },
    { id: 'learn', href: '#/learn', icon: '🎓', label: '學習', desktop: true, mobile: true },
    { id: 'ranges', href: '#/ranges', icon: '📊', label: '範圍表', desktop: true, mobile: true },
    { id: 'quiz', href: '#/quiz', icon: '🎯', label: '練習', desktop: true, mobile: true },
    { id: 'pro', href: '#/pro', icon: '👑', label: 'Pro 方案', dLabel: 'Pro', mLabel: 'Pro', desktop: true, isPro: true, drawer: true, desc: '解鎖全套課程、74 組範圍表與雲端同步' },
    { id: 'replay', href: '#/replay', icon: '📜', label: '覆盤', desktopMore: true, drawer: true, desc: '雙軌教練覆盤與漏洞雷達' },
    { id: 'tools', href: '#/tools', icon: '🧮', label: '工具', desktopMore: true, drawer: true, desc: '勝率、MDF、EV 與 SPR 計算機' },
    { id: 'wiki', href: '#/wiki', icon: '📖', label: '百科', desktopMore: true, drawer: true, desc: '260+ 術語、FAQ、技巧與速查表' },
    { id: 'stats', href: '#/stats', icon: '📈', label: '進度', desktopMore: true, drawer: true, desc: '課程完成度、成就徽章與錯題本' },
    { id: 'resources', href: '#/resources', icon: '⚡', label: '進階資源', mLabel: '資源', desktopMore: true, drawer: true, desc: '翻後 30 招隨身卡與進階訓練工具' },
    { id: 'feedback', href: '#/feedback', icon: '💬', label: '意見回饋', mLabel: '回饋', desktopMore: true, drawer: true, desc: '問題回報、勘誤與功能許願' },
  ];
  const NAV_ALIAS = { theory: 'learn', glossary: 'wiki' };
  const DRAWER_IDS = new Set(['replay', 'tools', 'wiki', 'stats', 'pro', 'resources', 'feedback', 'legal']);
  const DESKTOP_MORE_IDS = new Set(['replay', 'tools', 'wiki', 'stats', 'resources', 'feedback', 'legal']);

  function closeDesktopMore() {
    const wrap = document.getElementById('navMoreWrap');
    const btn = document.getElementById('navMoreBtn');
    if (wrap) wrap.classList.remove('open');
    if (btn) btn.setAttribute('aria-expanded', 'false');
  }

  function toggleDesktopMore(e) {
    if (e) e.stopPropagation();
    const wrap = document.getElementById('navMoreWrap');
    const btn = document.getElementById('navMoreBtn');
    if (!wrap || !btn) return;
    const willOpen = !wrap.classList.contains('open');
    wrap.classList.toggle('open', willOpen);
    btn.setAttribute('aria-expanded', willOpen ? 'true' : 'false');
  }

  let desktopMoreBound = false;
  function bindDesktopMoreGlobalEvents() {
    if (desktopMoreBound) return;
    desktopMoreBound = true;
    document.addEventListener('click', (e) => {
      const wrap = document.getElementById('navMoreWrap');
      if (wrap && wrap.classList.contains('open') && !wrap.contains(e.target)) {
        closeDesktopMore();
      }
    });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') closeDesktopMore();
    });
  }

  function closeMobileDrawer() {
    const dr = document.getElementById('mobileMoreDrawer');
    if (dr) dr.classList.remove('open');
    const btn = document.getElementById('mnavMoreBtn');
    if (btn) btn.setAttribute('aria-expanded', 'false');
  }

  function toggleMobileDrawer(act) {
    let dr = document.getElementById('mobileMoreDrawer');
    if (!dr) {
      dr = document.createElement('div');
      dr.id = 'mobileMoreDrawer';
      dr.className = 'mnav-drawer';
      dr.innerHTML =
        '<div class="mnav-drawer-sheet" role="dialog" aria-label="更多功能導覽">' +
          '<div class="mnav-drawer-head"><b>更多功能</b><button type="button" class="mnav-drawer-close" aria-label="關閉">✕</button></div>' +
          '<div class="mnav-drawer-grid">' +
            NAV_ITEMS.filter((it) => it.drawer).map((it) =>
              '<a class="mnav-drawer-item" data-nav="' + it.id + '" href="' + it.href + '">' +
                '<span class="mdi-ic">' + it.icon + '</span>' +
                '<span class="mdi-txt"><b>' + it.label + '</b><small>' + (it.desc || '') + '</small></span>' +
              '</a>'
            ).join('') +
            '<a class="mnav-drawer-item" data-nav="legal" href="#/legal/terms">' +
              '<span class="mdi-ic">⚖️</span>' +
              '<span class="mdi-txt"><b>法務與聯絡</b><small>非博弈聲明、隱私權與客服</small></span>' +
            '</a>' +
          '</div>' +
        '</div>';
      document.body.appendChild(dr);
      dr.addEventListener('click', (e) => {
        if (e.target === dr || e.target.closest('.mnav-drawer-close') || e.target.closest('.mnav-drawer-item')) {
          closeMobileDrawer();
        }
      });
    }
    const curAct = act || NAV_ALIAS[parseHash().page] || parseHash().page;
    dr.querySelectorAll('.mnav-drawer-item').forEach((a) => {
      a.classList.toggle('active', a.getAttribute('data-nav') === curAct);
    });
    const willOpen = !dr.classList.contains('open');
    dr.classList.toggle('open', willOpen);
    const btn = document.getElementById('mnavMoreBtn');
    if (btn) btn.setAttribute('aria-expanded', willOpen ? 'true' : 'false');
  }

  function parseHash() {
    const raw = (location.hash || '#/home').replace(/^#\/?/, '');
    const [pathPart, queryPart] = raw.split('?');
    const segs = pathPart.split('/').filter(Boolean).map((s) => decodeURIComponent(s));
    const query = {};
    if (queryPart) new URLSearchParams(queryPart).forEach((v, k) => { query[k] = v; });
    return { page: segs[0] || 'home', sub: segs[1] || '', extra: segs[2] || '', query };
  }

  function renderHeader(activePage) {
    const act = NAV_ALIAS[activePage] || activePage;
    closeDesktopMore();
    const navEl = document.getElementById('mainNav');
    if (navEl) {
      if (!navEl.__built) {
        const primaryLinks = NAV_ITEMS.filter((it) => it.desktop && !it.isPro).map((it) =>
          '<a class="nav-link" data-nav="' + it.id + '" href="' + it.href + '"><span class="nav-ic">' + it.icon + '</span><span>' + (it.dLabel || it.label) + '</span></a>'
        ).join('');
        const moreItems = NAV_ITEMS.filter((it) => it.desktopMore).map((it) =>
          '<a class="nav-more-item" data-nav="' + it.id + '" href="' + it.href + '">' +
            '<span class="nmi-ic">' + it.icon + '</span>' +
            '<span class="nmi-txt"><b>' + it.label + '</b><small>' + (it.desc || '') + '</small></span>' +
          '</a>'
        ).join('') +
        '<a class="nav-more-item" data-nav="legal" href="#/legal/terms">' +
          '<span class="nmi-ic">⚖️</span>' +
          '<span class="nmi-txt"><b>法務與聯絡</b><small>非博弈聲明、隱私權與客服</small></span>' +
        '</a>';
        const proItem = NAV_ITEMS.find((it) => it.isPro);
        const proLink = proItem
          ? '<a class="nav-link nav-pro" data-nav="' + proItem.id + '" href="' + proItem.href + '"><span class="nav-ic">' + proItem.icon + '</span><span>' + (proItem.dLabel || proItem.label) + '</span></a>'
          : '';
        navEl.innerHTML =
          primaryLinks +
          '<div class="nav-more-wrap" id="navMoreWrap">' +
            '<button type="button" class="nav-link nav-more-btn" id="navMoreBtn" data-nav="more" aria-haspopup="true" aria-expanded="false">' +
              '<span>更多</span><span class="nav-caret" aria-hidden="true">▾</span>' +
            '</button>' +
            '<div class="nav-more-menu" id="navMoreMenu" role="menu" aria-label="更多功能導覽">' + moreItems + '</div>' +
          '</div>' +
          proLink;
        const moreBtn = navEl.querySelector('#navMoreBtn');
        if (moreBtn) moreBtn.addEventListener('click', toggleDesktopMore);
        const moreMenu = navEl.querySelector('#navMoreMenu');
        if (moreMenu) moreMenu.addEventListener('click', (e) => {
          if (e.target.closest('.nav-more-item')) closeDesktopMore();
        });
        bindDesktopMoreGlobalEvents();
        navEl.__built = true;
      }
      navEl.querySelectorAll('.nav-link[data-nav]').forEach((a) => {
        const key = a.getAttribute('data-nav');
        a.classList.toggle('active', key === 'more' ? DESKTOP_MORE_IDS.has(act) : key === act);
      });
      navEl.querySelectorAll('.nav-more-item[data-nav]').forEach((a) => {
        a.classList.toggle('active', a.getAttribute('data-nav') === act);
      });
    }
    const mob = document.getElementById('mobileNav');
    if (mob) {
      if (!mob.__built) {
        mob.innerHTML = NAV_ITEMS.filter((it) => it.mobile).map((it) =>
          '<a class="mnav-link" data-nav="' + it.id + '" href="' + it.href + '"><span>' + it.icon + '</span><small>' + (it.mLabel || it.label) + '</small></a>'
        ).join('') +
        '<button type="button" class="mnav-link mnav-more-btn" id="mnavMoreBtn" data-nav="more" aria-expanded="false"><span>☰</span><small>更多</small></button>';
        const moreBtn = mob.querySelector('#mnavMoreBtn');
        if (moreBtn) moreBtn.addEventListener('click', () => toggleMobileDrawer());
        mob.__built = true;
      }
      const mLinks = mob.children;
      for (let i = 0; i < mLinks.length; i++) {
        const key = mLinks[i].getAttribute('data-nav');
        mLinks[i].classList.toggle('active', key === 'more' ? DRAWER_IDS.has(act) : key === act);
      }
    }
    updateHeaderStats();
  }

  let lastHdrSig = '';
  function updateHeaderStats() {
    const el = document.getElementById('headerStats');
    if (!el) return;
    const p = GTO.progress;
    const todayCnt = p.daily[GTO.todayKey()] || 0;
    const days = GTO.studyDays();
    if (!el.__built) {
      el.innerHTML =
        '<button type="button" class="search-btn" id="openSearchBtn" title="搜尋全站（快捷鍵 / 或 Ctrl+K）"><span>🔍</span><span class="sb-txt">搜尋</span><kbd>/</kbd></button>' +
        '<a class="hstat-pill" href="#/stats" title="我的學習進度"><span id="hdrDays">🔥 ' + days + ' 天</span><span class="sep">·</span><span>今日 <strong id="hdrToday">' + todayCnt + '</strong> 題</span></a>';
      el.querySelector('#openSearchBtn').addEventListener('click', () => ui.openSearch());
      el.__built = true;
      lastHdrSig = days + ':' + todayCnt;
      return;
    }
    const sig = days + ':' + todayCnt;
    if (sig === lastHdrSig) return;
    lastHdrSig = sig;
    const dEl = document.getElementById('hdrDays');
    const tEl = document.getElementById('hdrToday');
    if (dEl) dEl.textContent = '🔥 ' + days + ' 天';
    if (tEl) tEl.textContent = String(todayCnt);
  }

  // ===========================================================================
  // 1. 首頁
  // ===========================================================================
  let cachedImp3 = null;
  function renderHomePage(root) {
    const p = GTO.progress;
    const ov = ui.overallProgress();
    const nl = ui.nextLesson();
    const todayCnt = p.daily[GTO.todayKey()] || 0;
    const goal = (p.settings && p.settings.dailyGoal) || 30;
    const started = ov.done > 0 || (p.totals && p.totals.a > 0);
    const lessonsN = (GTO.THEORY || []).length;
    const termsN = (GTO.GLOSSARY || []).length;
    const tips = GTO.TIPS || [];
    const tip = tips.length ? tips[Math.floor(Date.now() / 86400000) % tips.length] : null;
    if (!cachedImp3) cachedImp3 = (GTO.GLOSSARY || []).filter((g) => g.imp >= 3);
    const term = cachedImp3.length ? cachedImp3[Math.floor(Date.now() / 86400000) % cachedImp3.length] : null;

    const heroCtas = '<a class="btn primary xl" href="#/play">🃏 進入 6 人實戰桌</a>' +
      (started && nl
        ? '<a class="btn xl" href="#/learn/' + nl.id + '">▶ 繼續學習：' + esc(nl.title) + '</a>'
        : '<a class="btn xl" href="#/learn/' + ((ui.getLesson('welcome') || nl || { id: '' }).id) + '">🐣 新手第一課</a>') +
      '<a class="btn xl" href="#/replay">📜 覆盤分析室</a>';

    const stageCards = ui.STAGES.map((st) => {
      const sp = ui.stageProgress(st.id);
      if (!sp.total) return '';
      const first = ui.lessonsOfStage(st.id).find((l) => !ui.isDone(l.id)) || ui.lessonsOfStage(st.id)[0];
      return '<a class="path-card ' + (sp.done === sp.total ? 'done' : '') + '" href="#/learn/' + first.id + '" style="' + ui.stageVars(st) + '">' +
        '<div class="pc-top"><span class="pc-ic">' + st.icon + '</span><small>STAGE ' + st.no + '</small></div>' +
        '<b>' + st.title + '</b><p>' + st.sub + '</p>' +
        '<div class="pc-bar"><i style="width:' + sp.pct + '%"></i></div><small class="pc-cnt">' + sp.done + ' / ' + sp.total + ' 課</small>' +
      '</a>';
    }).join('<span class="path-arrow">›</span>');

    const quick = [
      ['🃏', '6 人 AI 實戰桌', '現金桌 ＆ 🏆 MTT 錦標賽雙模式（含 Ante・升盲・泡沫 ICM）', '#/play'],
      ['📜', '牌局覆盤教練', '雙軌 GTO 與剝削解析，短碼 / ICM 提示', '#/replay'],
      ['📊', '翻前範圍表', '現金桌 40 組 ＋ MTT 含 Ante 34 組範圍矩陣', '#/ranges'],
      ['💥', 'MTT 推擠 ＆ ICM 特訓', '10–40bb Push/Fold 與氣泡係數實戰刷題', '#/quiz/mtt_pushfold'],
      ['🏆', '牌型大小', '10 種牌型一張圖看懂', '#/learn/hand-rankings'],
      ['📋', '速查表', '牌型、Outs、MDF 一頁搞定', '#/wiki/cheatsheet'],
    ].filter((q) => !q[3].startsWith('#/learn/') || ui.getLesson(q[3].split('/')[2]));

    const todayPlan = GTO.todayPlanDay ? GTO.todayPlanDay() : null;
    const drillPick = ['showdown', 'preflop', 'mtt_pushfold', 'mtt_icm'].map((id) => (GTO.QUIZ_MODES || []).find((m) => m.id === id)).filter(Boolean);
    const totalRangesN = (GTO.getScenarioList ? GTO.getScenarioList('all').length : (GTO.SCENARIO_LIST || []).length);

    root.innerHTML =
      '<section class="home-hero">' +
        '<div class="hh-main">' +
          '<span class="hero-badge">♠ 免費入門 · 繁體中文 · 💵 現金桌 ＋ 🏆 MTT 錦標賽雙模式</span>' +
          '<h1>學會德州撲克，<br>從這裡開始。</h1>' +
          '<p class="hero-sub">' + lessonsN + ' 堂圖解課程、' + (GTO.QUIZ_MODES || []).length + ' 種無限隨機練習、' + totalRangesN + ' 張 6 人桌 GTO 範圍表（含 100bb 現金桌 ＆ 10–40bb MTT 含 Ante）與 ' + termsN + ' 個術語解釋。<br>完全新手也能一步一步學會，每天 15 分鐘就有感。</p>' +
          '<div class="hero-ctas">' + heroCtas + '</div>' +
          '<div class="hero-meta"><span>🔍 按 <kbd>/</kbd> 搜尋任何術語</span><span>💾 進度自動儲存</span><span>📱 手機也能練</span></div>' +
        '</div>' +
        '<div class="hh-side">' +
          GTO.pk.miniTable({
            cls: 'hero-table',
            seats: { BTN: { cards: ['As', 'Ks'], hero: true, label: 'BTN', sub: '你', hl: true }, SB: { cards: 'back' }, BB: { cards: 'back', bet: 1 }, UTG: { folded: true }, HJ: { folded: true }, CO: { folded: true } },
            board: ['Ah', 'Kd', '7s'], pot: 6.5,
          }) +
          '<div class="today-card">' +
            '<div class="tc-item">' + ui.progressRing(ov.pct, 58) + '<div><small>課程進度</small><b>' + ov.done + ' / ' + ov.total + ' 課</b></div></div>' +
            '<div class="tc-item">' + ui.progressRing(Math.min(100, Math.round(todayCnt / goal * 100)), 58, todayCnt) + '<div><small>今日練習</small><b>目標 ' + goal + ' 題</b></div></div>' +
          '</div>' +
        '</div>' +
      '</section>' +

      '<section class="home-sec">' +
        '<div class="sec-head"><h2>🗺️ 學習路線</h2><a href="#/learn">看全部課程 →</a></div>' +
        '<div class="path-row">' + stageCards + '</div>' +
      '</section>' +

      '<section class="home-sec">' +
        '<div class="sec-head"><h2>⚡ 新手快速入口</h2></div>' +
        '<div class="quick-grid">' + quick.map((q) => '<a class="quick-card" href="' + q[3] + '"><span>' + q[0] + '</span><b>' + q[1] + '</b><small>' + q[2] + '</small></a>').join('') + '</div>' +
      '</section>' +

      '<section class="home-sec home-two">' +
        '<div class="home-col">' +
          '<div class="sec-head"><h2>🎯 今日練習</h2><a href="#/quiz">練習中心 →</a></div>' +
          '<div class="mini-modes">' + drillPick.map((m) => '<a class="mini-mode" href="#/quiz/' + m.id + '"><span>' + m.icon + '</span><div><b>' + m.title + '</b><small>' + m.sub + '</small></div><em>→</em></a>').join('') + '</div>' +
        '</div>' +
        '<div class="home-col">' +
          (todayPlan ? '<a class="plan-hero" href="#/learn?view=plan"><span>📅</span><div><small>30 天計畫 · Day ' + todayPlan.day + '</small><b>' + esc(todayPlan.title) + '</b><em>🎯 ' + esc(todayPlan.goal) + '</em></div><i>→</i></a>' : '') +
          (tip ? '<div class="sec-head"><h2>💡 今日一招</h2><a href="#/wiki/tips">更多技巧 →</a></div><div class="tip-hero"><b>' + esc(tip.title) + '</b><p>' + tip.text + '</p></div>' : '') +
          (term ? '<div class="term-hero"><small>今日術語</small><b>' + esc(term.term) + '｜' + esc(term.zh) + '</b><p>' + esc(term.short) + '</p><a href="#/wiki/glossary/' + term.id + '">看解釋 →</a></div>' : '') +
        '</div>' +
      '</section>' +

      (GTO.Monetize ? GTO.Monetize.bannerHtml('home') : '');
    GTO.hydrateCards(root);
  }

  // ===========================================================================
  // 2. 翻前範圍表（支援 💵 現金桌 100bb 與 🏆 錦標賽 MTT 含 Ante 雙模式切換）
  // ===========================================================================
  const CAT_INFO = {
    rfi: { icon: '🚀', label: '開池', desc: '前面的人都棄牌，你要不要第一個加注？', heroLbl: '② 你的位置', villLbl: '' },
    vsrfi: { icon: '⚔️', label: '面對加注', desc: '有人先加注了，你要 3-Bet、跟注還是棄牌？', heroLbl: '② 你的位置', villLbl: '③ 誰先加注？' },
    vs3bet: { icon: '🛡️', label: '被 3-Bet', desc: '你開池後被再加注，要 4-Bet、跟注還是棄牌？', heroLbl: '② 你在哪開池？', villLbl: '③ 誰 3-Bet 你？' },
    vs4bet: { icon: '💥', label: '被 4-Bet', desc: '你 3-Bet 後被 4-Bet，要全下、跟注還是棄牌？', heroLbl: '② 你在哪 3-Bet？', villLbl: '③ 誰 4-Bet 你？' },
  };
  const rangeState = {
    scId: 'rfi_utg',
    cashScId: 'rfi_utg',
    mttScId: 'mtt_10_push_btn',
    simple: true,
    compare: false,
    compareId: 'rfi_btn',
    hand: 'AKs',
    showIcm: false,
  };
  let lastTrackedRangeScId = '';
  let lastTrackedHandKey = '';

  function renderRangesPage(root, subScId) {
    if (subScId && GTO.SCENARIOS[subScId]) {
      const targetSc = GTO.SCENARIOS[subScId];
      const targetMode = targetSc.format === 'mtt' ? 'mtt' : 'cash';
      if (GTO.getGameMode() !== targetMode) GTO.setGameMode(targetMode);
      rangeState.scId = subScId;
      if (targetMode === 'mtt') rangeState.mttScId = subScId;
      else rangeState.cashScId = subScId;
    }

    const mode = GTO.getGameMode();
    const cashList = GTO.getScenarioList ? GTO.getScenarioList('cash') : GTO.SCENARIO_LIST;
    const mttList = GTO.getScenarioList ? GTO.getScenarioList('mtt') : [];
    const list = (mode === 'mtt' && mttList.length) ? mttList : cashList;

    // 確保目前 scId 屬於當前賽制
    const curCheck = GTO.SCENARIOS[rangeState.scId];
    if (!curCheck || (mode === 'mtt' && curCheck.format !== 'mtt') || (mode === 'cash' && curCheck.format === 'mtt')) {
      rangeState.scId = mode === 'mtt' ? (GTO.SCENARIOS[rangeState.mttScId] ? rangeState.mttScId : (mttList[0] ? mttList[0].id : cashList[0].id))
        : (GTO.SCENARIOS[rangeState.cashScId] ? rangeState.cashScId : cashList[0].id);
    }

    const pct = (x) => (x * 100).toFixed(1) + '%';

    let wrap = root.querySelector('#rangePageWrap');
    if (!wrap) {
      const cmpOptionsHtml =
        '<optgroup label="💵 現金桌 100bb（40 組）">' +
          cashList.map((s) => '<option value="' + s.id + '">' + esc(s.title) + '</option>').join('') +
        '</optgroup>' +
        (mttList.length ? '<optgroup label="🏆 錦標賽 MTT 含 Ante（' + mttList.length + ' 組）">' +
          mttList.map((s) => '<option value="' + s.id + '">' + esc(s.title) + '</option>').join('') +
        '</optgroup>' : '');

      root.innerHTML =
        '<div id="rangePageWrap">' +
          ui.pageHead({
            icon: '📊', title: '翻前範圍表',
            sub: '6 人桌 GTO 翻前範圍矩陣：支援「現金桌 100bb 無前注」與「錦標賽 MTT 含 1bb BB Ante（10–40bb）」一鍵切換與跨賽制雙表對比。',
            actions:
              '<div class="seg big"><button type="button" data-simple="1">✨ 簡易版（好記）</button>' +
              '<button type="button" data-simple="0">♟️ GTO 混合頻率</button></div>' +
              '<button type="button" class="btn" id="cmpBtn"></button>',
          }) +
          '<div class="mode-bar card" id="rangeModeBar"></div>' +
          '<div class="card icm-drawer-card" id="rangeIcmDrawer" hidden></div>' +
          '<details class="help-box"><summary>❓ 第一次看範圍表？30 秒看懂</summary><div class="help-body">' +
            '<div><b>表格怎麼排</b><p>13×13 = 169 種起手牌。<b>對角線</b>是口袋對子（AA、KK…）；<b>右上半</b>是同花（s）；<b>左下半</b>是不同花（o）。越靠左上越強。</p></div>' +
            '<div><b>顏色代表動作</b><p><span class="sw-dot act-raise"></span>紅＝加注 <span class="sw-dot act-push"></span>琥珀＝Push 全下 <span class="sw-dot act-reshove"></span>橘紅＝Re-shove <span class="sw-dot act-3bet"></span>玫瑰＝3-Bet <span class="sw-dot act-4bet"></span>紫＝4-Bet <span class="sw-dot act-call"></span>綠＝跟注 <span class="sw-dot act-fold"></span>灰＝棄牌。</p></div>' +
            '<div><b>現金桌 vs 錦標賽</b><p><b>現金桌 100bb</b> 無前注且有抽水，開池較緊；<b>錦標賽 MTT</b> 有 1bb BB Ante 且無每手抽水，BB 防守更寬，10–20bb 轉為 Push/Fold 與 Re-shove 主導。</p></div>' +
          '</div></details>' +
          '<div class="picker card" id="rangePicker"></div>' +
          '<div class="range-layout" id="rangeLayout">' +
            '<div class="card range-card">' +
              '<div class="rc-head" id="rcHead"></div>' +
              '<div class="freq-bar" id="freqBar"></div>' +
              '<div id="mainGrid"></div>' +
              '<div class="embed-legend" id="embedLegend"></div>' +
            '</div>' +
            '<div class="card range-card" id="cmpCard" hidden>' +
              '<div class="rc-head"><div><h2>對比（可跨現金／MTT）</h2><select class="inp" id="cmpSel">' + cmpOptionsHtml + '</select></div></div>' +
              '<div id="cmpGrid"></div>' +
            '</div>' +
            '<div class="card range-side">' +
              '<div class="rs-sec" id="rangeSummary"></div>' +
              '<div class="rs-sec" id="handInspector"></div>' +
            '</div>' +
          '</div>' +
        '</div>';
      wrap = root.querySelector('#rangePageWrap');

      wrap.addEventListener('click', (e) => {
        const gmodeBtn = e.target.closest('[data-gmode]');
        if (gmodeBtn) {
          const nextMode = gmodeBtn.getAttribute('data-gmode');
          GTO.setGameMode(nextMode);
          const nextId = nextMode === 'mtt' ? rangeState.mttScId : rangeState.cashScId;
          location.hash = '#/ranges/' + nextId;
          return;
        }
        if (e.target.closest('#toggleRangeIcmBtn')) {
          rangeState.showIcm = !rangeState.showIcm;
          renderRangesPage(root);
          return;
        }
        const simpleBtn = e.target.closest('[data-simple]');
        if (simpleBtn) {
          const nextSimple = simpleBtn.getAttribute('data-simple') === '1';
          if (nextSimple !== rangeState.simple) {
            rangeState.simple = nextSimple;
            if (GTO.Monetize && GTO.Monetize.trackEvent) {
              GTO.Monetize.trackEvent('range_mode_toggle', {
                action_type: 'view_mode',
                value: rangeState.simple ? 'simple' : 'gto_mix',
                scenario_id: rangeState.scId,
              });
            }
          }
          renderRangesPage(root);
          return;
        }
        if (e.target.closest('#cmpBtn')) {
          rangeState.compare = !rangeState.compare;
          if (rangeState.compare) {
            const curSc = GTO.getScenario(rangeState.scId);
            if (curSc.format === 'mtt' && rangeState.compareId === 'rfi_btn') {
              rangeState.compareId = 'rfi_' + (curSc.hero || 'BTN').toLowerCase();
              if (!GTO.SCENARIOS[rangeState.compareId]) rangeState.compareId = 'rfi_btn';
            }
          }
          if (GTO.Monetize && GTO.Monetize.trackEvent) {
            GTO.Monetize.trackEvent('range_mode_toggle', {
              action_type: 'compare',
              value: rangeState.compare ? 'on' : 'off',
              scenario_id: rangeState.scId,
            });
          }
          renderRangesPage(root);
          return;
        }
        const curSc = GTO.getScenario(rangeState.scId);
        const curMode = GTO.getGameMode();
        const curList = GTO.getScenarioList ? GTO.getScenarioList(curMode) : GTO.SCENARIO_LIST;
        const stackBtn = e.target.closest('[data-stack]');
        if (stackBtn) {
          const bb = Number(stackBtn.getAttribute('data-stack'));
          const first = curList.find((s) => s.stackBb === bb && s.hero === curSc.hero) || curList.find((s) => s.stackBb === bb);
          if (first) location.hash = '#/ranges/' + first.id;
          return;
        }
        const catBtn = e.target.closest('[data-cat]');
        if (catBtn) {
          const k = catBtn.getAttribute('data-cat');
          const pool = curMode === 'mtt' ? curList.filter((s) => s.stackBb === curSc.stackBb) : curList;
          const first = pool.find((s) => s.cat === k && s.hero === curSc.hero) || pool.find((s) => s.cat === k);
          if (first) location.hash = '#/ranges/' + first.id;
          return;
        }
        const heroBtn = e.target.closest('[data-hero]');
        if (heroBtn) {
          const h = heroBtn.getAttribute('data-hero');
          const pool = curMode === 'mtt' ? curList.filter((s) => s.stackBb === curSc.stackBb) : curList;
          const s = pool.find((x) => x.cat === curSc.cat && x.hero === h && x.villain === curSc.villain) || pool.find((x) => x.cat === curSc.cat && x.hero === h);
          if (s) location.hash = '#/ranges/' + s.id;
          return;
        }
        const villBtn = e.target.closest('[data-vill]');
        if (villBtn) {
          const v = villBtn.getAttribute('data-vill');
          const pool = curMode === 'mtt' ? curList.filter((s) => s.stackBb === curSc.stackBb) : curList;
          const s = pool.find((x) => x.cat === curSc.cat && x.hero === curSc.hero && x.villain === v);
          if (s) location.hash = '#/ranges/' + s.id;
        }
      });

      wrap.querySelector('#cmpSel').addEventListener('change', (e) => {
        rangeState.compareId = e.target.value;
        renderRangesPage(root);
      });
    }

    const sc = GTO.getScenario(rangeState.scId);
    const isMtt = sc.format === 'mtt';
    const stackPool = isMtt ? list.filter((s) => s.stackBb === sc.stackBb) : list;
    const cat = sc.cat;
    const catMap = isMtt ? (GTO.MTT_CAT_INFO || CAT_INFO) : CAT_INFO;
    const ci = catMap[cat] || { icon: '📊', label: cat, desc: '', heroLbl: '你的位置', villLbl: '對手位置' };
    const availCats = Object.keys(catMap).filter((k) => stackPool.some((s) => s.cat === k));
    const heroes = GTO.POSITIONS.filter((pos) => stackPool.some((s) => s.cat === cat && s.hero === pos));
    const villains = sc.villain ? GTO.POSITIONS.filter((pos) => stackPool.some((s) => s.cat === cat && s.hero === sc.hero && s.villain === pos)) : [];
    const pAct = sc.primaryAction, st = sc.stats, isSub = !!sc.baseScenario;

    // 頂部賽制切換列 ＋ MTT 專屬工具按鈕
    wrap.querySelector('#rangeModeBar').innerHTML =
      '<div class="mb-left">' +
        GTO.modeSwitchHtml(mode, {
          cashLabel: '💵 現金桌 100bb（' + cashList.length + ' 組）',
          mttLabel: '🏆 錦標賽 MTT 含 Ante（' + mttList.length + ' 組）',
        }) +
        '<span class="mb-hint muted small">' +
          (isMtt ? '已套用 6-Max · 1bb BB Ante 錦標賽範圍（全站練習／實戰同步記住）' : '已套用 6-Max · 100bb 無前注現金桌範圍（可點右側「雙表對比」直接對照 MTT）') +
        '</span>' +
      '</div>' +
      (isMtt ? '<div class="mb-right">' +
        '<button type="button" class="btn ' + (rangeState.showIcm ? 'accent' : '') + '" id="toggleRangeIcmBtn">🧮 ' + (rangeState.showIcm ? '收合 ICM 計算器' : '互動 ICM 計算器') + '</button>' +
        '<a class="btn primary" href="#/quiz/mtt_pushfold">💥 練習 MTT 推擠</a>' +
      '</div>' : '');

    // 可展開的 ICM 計算器抽屜
    const icmDrawer = wrap.querySelector('#rangeIcmDrawer');
    icmDrawer.hidden = !(isMtt && rangeState.showIcm);
    if (isMtt && rangeState.showIcm && !icmDrawer.__icmInit && GTO.ICM && GTO.ICM.renderCalculator) {
      icmDrawer.__icmInit = true;
      GTO.ICM.renderCalculator(icmDrawer, { preset: 'bubble_3_6535' });
    }

    wrap.querySelectorAll('[data-simple]').forEach((b) => b.classList.toggle('on', (b.getAttribute('data-simple') === '1') === rangeState.simple));
    const cmpBtn = wrap.querySelector('#cmpBtn');
    cmpBtn.className = 'btn' + (rangeState.compare ? ' accent' : '');
    cmpBtn.textContent = '⚖️ ' + (rangeState.compare ? '關閉對比' : '雙表對比');

    const stackRowHtml = isMtt && GTO.MTT_STACKS ? (
      '<div class="pk-row"><span class="pk-lbl">① 籌碼深度</span><div class="pk-stacks">' +
        GTO.MTT_STACKS.map((sk) =>
          '<button type="button" class="pk-stack ' + (sk.bb === sc.stackBb ? 'on' : '') + '" data-stack="' + sk.bb + '">' +
            '<b>' + sk.label + '</b><small>' + sk.sub + '</small>' +
          '</button>'
        ).join('') +
      '</div></div>'
    ) : '';

    wrap.querySelector('#rangePicker').innerHTML =
      stackRowHtml +
      '<div class="pk-row"><span class="pk-lbl">' + (isMtt ? '② 情境' : '① 情境') + '</span><div class="pk-cats">' + availCats.map((k) =>
        '<button type="button" class="pk-cat ' + (k === cat ? 'on' : '') + '" data-cat="' + k + '"><span>' + catMap[k].icon + '</span><b>' + catMap[k].label + '</b><small>' + catMap[k].desc + '</small></button>').join('') + '</div></div>' +
      '<div class="pk-row"><span class="pk-lbl">' + ci.heroLbl + '</span><div class="pk-pos">' + heroes.map((pos) =>
        '<button type="button" class="pos-btn ' + (pos === sc.hero ? 'on' : '') + '" data-hero="' + pos + '"><b>' + pos + '</b><small>' + GTO.POS_ZH[pos] + '</small></button>').join('') + '</div></div>' +
      (villains.length ? '<div class="pk-row"><span class="pk-lbl">' + ci.villLbl + '</span><div class="pk-pos">' + villains.map((pos) =>
        '<button type="button" class="pos-btn vill ' + (pos === sc.villain ? 'on' : '') + '" data-vill="' + pos + '"><b>' + pos + '</b><small>' + GTO.POS_ZH[pos] + '</small></button>').join('') + '</div></div>' : '');

    wrap.querySelector('#rangeLayout').classList.toggle('cmp', rangeState.compare);
    const quizHref = isMtt ? '#/quiz/mtt_pushfold?scenario=' + sc.id : '#/quiz/preflop?scenario=' + sc.id;
    wrap.querySelector('#rcHead').innerHTML =
      '<div><h2>' + (isMtt ? '<span class="mtt-inline-tag">🏆 MTT ' + sc.stackBb + 'bb</span> ' : '') + esc(sc.title) + '</h2><div class="rc-chips"><span class="chip">尺度 ' + esc(sc.openSize) + '</span><span class="chip info">範圍 ' + esc(sc.targetPct) + '</span>' + (isMtt ? '<span class="chip warn">含 1bb BB Ante</span>' : '') + '</div></div>' +
      '<div class="rc-actions"><a class="btn primary" href="' + quizHref + '">🎯 測驗這張表</a><a class="btn" href="#/quiz/paint?scenario=' + sc.id + '">🎨 默寫</a></div>';

    wrap.querySelector('#freqBar').innerHTML =
      '<div class="fq act-' + pAct + '"><small>' + GTO.ACTIONS[pAct].label + '</small><b>' + Math.round(st.primaryCombos) + ' 組</b><em>' + (isSub ? '佔開池 ' + pct(st.primaryPctBase) : '全部 ' + pct(st.primaryPctAll)) + '</em></div>' +
      (sc.secondaryAction ? '<div class="fq act-call"><small>跟注</small><b>' + Math.round(st.callCombos) + ' 組</b><em>' + (isSub ? '佔開池 ' + pct(st.callPctBase) : '全部 ' + pct(st.callPctAll)) + '</em></div>' : '') +
      '<div class="fq act-fold"><small>棄牌</small><b>' + (isSub ? pct(st.foldPctBase) : pct(1 - st.continuePctAll)) + '</b><em>' + (isSub ? '的開池牌' : '的手牌') + '</em></div>';

    wrap.querySelector('#embedLegend').innerHTML =
      '<span class="lg-item"><i class="sw act-' + pAct + '"></i>' + GTO.ACTIONS[pAct].label + '</span>' +
      (sc.secondaryAction ? '<span class="lg-item"><i class="sw act-call"></i>跟注</span>' : '') +
      (!rangeState.simple ? '<span class="lg-item"><i class="sw act-mix"></i>混合頻率（色條比例）</span>' : '') +
      '<span class="lg-item"><i class="sw act-fold"></i>棄牌</span>' + (isSub ? '<span class="lg-item"><i class="sw not-base"></i>不在原本開池範圍</span>' : '');

    wrap.querySelector('#rangeSummary').innerHTML =
      '<h3>💡 這張表的重點</h3><p>' + esc(sc.summary) + '</p><ul class="tips-list">' + (sc.tips || []).map((t) => '<li>' + esc(t) + '</li>').join('') + '</ul>';

    const onSel = (h) => {
      rangeState.hand = h;
      const cur = GTO.getScenario(rangeState.scId);
      renderHandInspector(wrap.querySelector('#handInspector'), cur, h);
      const handKey = cur.id + ':' + h;
      if (handKey !== lastTrackedHandKey && GTO.Monetize && GTO.Monetize.trackEvent) {
        lastTrackedHandKey = handKey;
        GTO.Monetize.trackEvent('range_hand_inspect', {
          scenario_id: cur.id,
          hand: h,
        });
      }
    };
    const scLocked = GTO.Pro && !GTO.Pro.canAccessScenario(sc.id);
    if (scLocked) {
      wrap.querySelector('#mainGrid').innerHTML = GTO.Pro.lockCardHtml({
        title: '🔒 「' + sc.title + '」為 Pro 進階範圍表',
        detail: '6 人桌 5 大位置開池（RFI）與 3 組精選實戰對抗表（共 8 組）永久免費開放；升級 Pro 立即解鎖全部 74 組範圍矩陣（含完整 vs RFI、vs 3-Bet、vs 4-Bet 與 34 組 MTT 含 Ante 範圍）！',
        backHref: '#/ranges/rfi_btn',
        backLabel: '← 回到免費 BTN 開池表',
      });
      wrap.querySelector('#handInspector').innerHTML = '<div class="muted" style="padding:14px">升級 Pro 即可點擊檢視此範圍表內全部 169 手牌解析與混合頻率。</div>';
    } else {
      GTO.renderGrid(wrap.querySelector('#mainGrid'), sc, { simple: rangeState.simple, selectedHand: rangeState.hand, onSelect: onSel });
    }

    const cmpCard = wrap.querySelector('#cmpCard');
    cmpCard.hidden = !rangeState.compare || scLocked;
    if (rangeState.compare && !scLocked) {
      wrap.querySelector('#cmpSel').value = rangeState.compareId;
      const cmpSc = GTO.getScenario(rangeState.compareId);
      const cmpLocked = GTO.Pro && !GTO.Pro.canAccessScenario(rangeState.compareId);
      if (cmpLocked) {
        wrap.querySelector('#cmpGrid').innerHTML = GTO.Pro.lockCardHtml({
          title: '🔒 對比表「' + cmpSc.title + '」為 Pro 進階範圍表',
          detail: '免費入門版可雙表對比 8 組免費核心範圍（5 組 RFI＋3 組精選對抗）；升級 Pro 立即解鎖全部 74 組現金桌與 MTT 含 Ante 跨賽制雙表對比！',
        });
      } else {
        GTO.renderGrid(wrap.querySelector('#cmpGrid'), cmpSc, { simple: rangeState.simple, selectedHand: rangeState.hand, onSelect: onSel });
      }
    }
    if (!scLocked) renderHandInspector(wrap.querySelector('#handInspector'), sc, rangeState.hand);

    if (sc.id !== lastTrackedRangeScId && GTO.Monetize && GTO.Monetize.trackEvent) {
      lastTrackedRangeScId = sc.id;
      GTO.Monetize.trackEvent('range_scenario_view', {
        scenario_id: sc.id,
        scenario_cat: sc.cat,
        hero_pos: sc.hero,
        villain_pos: sc.villain || 'none',
        view_mode: rangeState.simple ? 'simple' : 'gto_mix',
      });
    }
  }

  function renderHandInspector(box, sc, hand) {
    if (!box) return;
    hand = hand || 'AKs';
    const info = GTO.HAND_INFO[hand];
    const typeLabel = info.type === 'pair' ? '口袋對子 · 6 種組合' : info.type === 'suited' ? '同花 · 4 種組合' : '不同花 · 12 種組合';
    const isMtt = sc.format === 'mtt';
    let posIds = ['rfi_utg', 'rfi_hj', 'rfi_co', 'rfi_btn', 'rfi_sb'];
    let posTitle = '這手牌在各位置的開池建議（現金桌 100bb）';
    let actVerb = '開池';
    if (isMtt) {
      const bb = sc.stackBb || 10;
      const prefix = bb === 10 ? 'mtt_10_push_' : 'mtt_' + bb + '_rfi_';
      posIds = ['utg', 'hj', 'co', 'btn', 'sb'].map((p) => prefix + p).filter((id) => GTO.SCENARIOS[id]);
      posTitle = '這手牌在各位置的進攻建議（MTT ' + bb + 'bb 含 Ante）';
      actVerb = bb === 10 ? '全下' : '進攻';
    }
    const rows = posIds.map((id) => {
      const s = GTO.SCENARIOS[id];
      const c = s.cells[hand];
      const lbl = c.primary === 1 ? actVerb : c.primary > 0 ? '混合' : '棄牌';
      const cls = c.primary === 1 ? 'ok' : c.primary > 0 ? 'warn' : 'bad';
      return '<span class="pos-pill ' + cls + '"><b>' + s.hero + '</b>' + lbl + '</span>';
    }).join('');
    const tier = GTO.tierMap ? GTO.HAND_TIERS[GTO.tierMap()[hand] - 1] : null;
    box.innerHTML =
      '<h3>🔍 手牌解析 <span class="hand lg">' + hand + '</span></h3>' +
      '<div class="muted small">' + typeLabel + (tier ? ' · 新手分級：<span class="tier-tag" style="background:' + tier.color + ';color:' + tier.fg + '">' + tier.name + '</span>' : '') + ' · 點表格任一格切換</div>' +
      '<div class="callout key">' + GTO.explainHand(sc, hand) + '</div>' +
      '<div class="pos-pills-title">' + posTitle + '</div><div class="pos-pills">' + rows + '</div>';
  }

  // ===========================================================================
  // 成就徽章
  // ===========================================================================
  function badgesHtml() {
    const p = GTO.progress;
    const ov = ui.overallProgress();
    const bg = ui.stageProgress('beginner');
    const m = (id) => (p.modes && p.modes[id]) || { a: 0, c: 0 };
    const days = GTO.studyDays();
    const list = [
      ['🌱', '踏出第一步', '完成第 1 堂課', ov.done, 1],
      ['🐣', '新手村畢業', '完成新手村全部課程', bg.done, Math.max(1, bg.total)],
      ['📚', '勤學不倦', '完成 10 堂課', ov.done, 10],
      ['🎓', 'GTO 學士', '完成全部課程', ov.done, Math.max(1, ov.total)],
      ['🎯', '百題斬', '累計練習 100 題', p.totals.a, 100],
      ['⚔️', '千題戰士', '累計練習 1000 題', p.totals.a, 1000],
      ['⚡', '手感火燙', '連續答對 10 題', p.streak.best || 0, 10],
      ['🔥', '無懈可擊', '連續答對 25 題', p.streak.best || 0, 25],
      ['📅', '三日不懈', '連續學習 3 天', days, 3],
      ['🗓️', '一週不間斷', '連續學習 7 天', days, 7],
      ['🏆', '比牌高手', '「誰贏了？」答對 50 題', m('showdown').c, 50],
      ['♠️', '翻前達人', '翻前決策答對 200 題', m('preflop').c, 200],
    ];
    const got = list.filter((b) => b[3] >= b[4]).length;
    return '<div class="card badge-card"><div class="spc-head"><h2>🏅 成就徽章</h2><span class="chip ok">' + got + ' / ' + list.length + '</span></div>' +
      '<div class="badge-grid">' + list.map((b) => {
        const ok = b[3] >= b[4];
        const pct = Math.min(100, Math.round((b[3] / b[4]) * 100));
        return '<div class="badge ' + (ok ? 'ok' : '') + '" title="' + esc(b[2]) + '"><span class="bd-ic">' + b[0] + '</span><b>' + b[1] + '</b><small>' + b[2] + '</small>' +
          (ok ? '<em>已解鎖</em>' : '<div class="bd-bar"><i style="width:' + pct + '%"></i></div><em>' + Math.min(b[3], b[4]) + ' / ' + b[4] + '</em>') + '</div>';
      }).join('') + '</div></div>';
  }

  // ===========================================================================
  // 5. GTO 計算機工具箱視圖 (#/tools)
  // ===========================================================================
  function renderToolsPage(root) {

    root.innerHTML =
      ui.pageHead({ icon: '🧮', title: '計算工具', sub: '勝率、底池賠率、MDF / Alpha、EV 與 SPR，全部在瀏覽器即時計算。不知道怎麼用？每個工具下方都有說明與一鍵範例。' }) +
      '<div class="tools-mini one">' + GTO.widgetHtml('pot-odds-mini') + '</div>' +

      '<div class="tools-grid">' +
        // 工具 1：Monte Carlo 勝率計算機
        '<section class="card tool-card">' +
          '<h2>🎲 1. 勝率計算機（Monte Carlo Equity Calculator）</h2>' +
          '<p class="muted">支援輸入具體兩張牌（如 <code>AsKh</code>）或範圍語法（如 <code>QQ+, AKs, AQs</code>），並可指定翻牌/轉牌公共牌！</p>' +
          '<div class="tool-presets">' +
            '<span class="muted">經典對決一鍵帶入：</span>' +
            '<button type="button" class="btn-xs" data-eqp="AsAd|KsKd|">AA vs KK</button>' +
            '<button type="button" class="btn-xs" data-eqp="QsQd|AsKs|">QQ vs AKs (跑馬)</button>' +
            '<button type="button" class="btn-xs" data-eqp="AsKd|AhQd|">AKo vs AQo (壓制)</button>' +
            '<button type="button" class="btn-xs" data-eqp="JhTh|As9d|9h8h2c">15 Outs 怪獸聽牌 vs 頂對</button>' +
            '<button type="button" class="btn-xs" data-eqp="QQ+,AKs,AKo|TT+,AQs+,AKo|">3B 範圍 vs 4B 範圍</button>' +
          '</div>' +
          '<div class="form-row">' +
            '<div class="fcol"><label class="lbl">玩家 1（手牌或範圍）</label><input id="eqP1Inp" class="inp" value="QsQd"></div>' +
            '<div class="fcol"><label class="lbl">玩家 2（手牌或範圍）</label><input id="eqP2Inp" class="inp" value="AsKs"></div>' +
            '<div class="fcol"><label class="lbl">公共牌（選填 0/3/4/5 張，如 Ks7d2c）</label><input id="eqBoardInp" class="inp" placeholder="留空代表翻牌前" value=""></div>' +
          '</div>' +
          '<button type="button" class="btn primary" id="runEquityBtn" style="margin-top:10px">⚡ 執行 20,000 次 Monte Carlo 勝率模擬</button>' +
          '<div id="eqResultBox" style="margin-top:12px"></div>' +
        '</section>' +

        // 工具 2：MDF / Alpha / 河牌最佳詐唬比計算機
        '<section class="card tool-card">' +
          '<h2>🛡️ 2. MDF 最小防守頻率 · Alpha · 價值詐唬比計算機</h2>' +
          '<p class="muted">輸入底池與對手下注金額（或點選常用底池比例），即時算出 MDF、Alpha、跟注必要勝率與河牌最佳價值詐唬比。</p>' +
          '<div class="tool-presets">' +
            '<span class="muted">快速尺度：</span>' +
            [25, 33, 50, 66, 75, 100, 150, 200].map((pctVal) =>
              '<button type="button" class="btn-xs" data-mdf-pct="' + pctVal + '">' + pctVal + '% 底池</button>'
            ).join('') +
          '</div>' +
          '<div class="form-row">' +
            '<div class="fcol"><label class="lbl">目前底池大小 (Pot)</label><input type="number" id="mdfPotInp" class="inp" value="100" min="1"></div>' +
            '<div class="fcol"><label class="lbl">對手下注金額 (Bet)</label><input type="number" id="mdfBetInp" class="inp" value="50" min="1"></div>' +
          '</div>' +
          '<div id="mdfResultBox" style="margin-top:12px"></div>' +
        '</section>' +

        // 工具 3：Outs 二四法則 & 跟注 EV 期望值計算機
        '<section class="card tool-card">' +
          '<h2>💰 3. 聽牌 Outs 成牌率 & 跟注期望值 (EV) 計算機</h2>' +
          '<p class="muted">輸入你的補牌數（Outs）或估計勝率，搭配上方底池與下注額，立即判斷跟注是否為 +EV！</p>' +
          '<div class="tool-presets">' +
            '<span class="muted">常見聽牌：</span>' +
            [['暗三條 2 Outs', 2], ['卡順 4 Outs', 4], ['兩高牌 6 Outs', 6], ['兩頭順 8 Outs', 8], ['同花聽 9 Outs', 9], ['花順複合 15 Outs', 15]].map(([lbl, o]) =>
              '<button type="button" class="btn-xs" data-outs="' + o + '">' + lbl + '</button>'
            ).join('') +
          '</div>' +
          '<div class="form-row">' +
            '<div class="fcol"><label class="lbl">補牌數 (Outs, 1–20)</label><input type="number" id="evOutsInp" class="inp" value="9" min="1" max="20"></div>' +
            '<div class="fcol"><label class="lbl">或直接輸入你的估計勝率 (%)</label><input type="number" id="evEqInp" class="inp" value="35" min="0" max="100"></div>' +
          '</div>' +
          '<div id="evResultBox" style="margin-top:12px"></div>' +
        '</section>' +

        // 工具 4：SPR 與幾何下注尺度 (Geometric Sizing) 計算機
        '<section class="card tool-card">' +
          '<h2>📐 4. SPR 籌碼底池比 & 幾何下注尺度 (e-sizing) 計算機</h2>' +
          '<p class="muted">計算進入翻牌圈時的 SPR，以及若想在 2 條街或 3 條街用等比例下注剛好打光籌碼（All-in），每一條街應下幾 % 底池與多少 bb。</p>' +
          '<div class="tool-presets">' +
            '<span class="muted">標準 100bb 底池帶入：</span>' +
            '<button type="button" class="btn-xs" data-spr="5.5|97.5">單次加注池 SRP (5.5bb / 97.5bb)</button>' +
            '<button type="button" class="btn-xs" data-spr="16.5|92.5">IP 3-Bet 池 (16.5bb / 92.5bb)</button>' +
            '<button type="button" class="btn-xs" data-spr="22.5|89">OOP 3-Bet 池 (22.5bb / 89bb)</button>' +
            '<button type="button" class="btn-xs" data-spr="43.5|79">4-Bet 池 (43.5bb / 79bb)</button>' +
          '</div>' +
          '<div class="form-row">' +
            '<div class="fcol"><label class="lbl">當前底池大小 (bb)</label><input type="number" id="sprPotInp" class="inp" value="16.5" step="0.5"></div>' +
            '<div class="fcol"><label class="lbl">剩餘有效籌碼 (bb)</label><input type="number" id="sprStackInp" class="inp" value="92.5" step="0.5"></div>' +
          '</div>' +
          '<div id="sprResultBox" style="margin-top:12px"></div>' +
        '</section>' +

        // 工具 5：錦標賽 ICM 獎金權益 & 氣泡係數計算機
        '<section class="card tool-card tool-card-full" id="toolIcmCard">' +
          '<h2>🏆 5. 錦標賽 ICM 獎金權益 ＆ 氣泡係數 (Bubble Factor) 計算機</h2>' +
          '<div id="toolsIcmSlot"></div>' +
        '</section>' +
      '</div>';

    const toolsIcmSlot = root.querySelector('#toolsIcmSlot');
    if (toolsIcmSlot && GTO.ICM && GTO.ICM.renderCalculator) {
      GTO.ICM.renderCalculator(toolsIcmSlot, { preset: 'bubble_3_6535' });
    }

    const toolsGrid = root.querySelector('.tools-grid');
    const eqP1Inp = root.querySelector('#eqP1Inp');
    const eqP2Inp = root.querySelector('#eqP2Inp');
    const eqBoardInp = root.querySelector('#eqBoardInp');
    const eqResultBox = root.querySelector('#eqResultBox');
    const mdfPotInp = root.querySelector('#mdfPotInp');
    const mdfBetInp = root.querySelector('#mdfBetInp');
    const mdfResultBox = root.querySelector('#mdfResultBox');
    const evOutsInp = root.querySelector('#evOutsInp');
    const evEqInp = root.querySelector('#evEqInp');
    const evResultBox = root.querySelector('#evResultBox');
    const sprPotInp = root.querySelector('#sprPotInp');
    const sprStackInp = root.querySelector('#sprStackInp');
    const sprResultBox = root.querySelector('#sprResultBox');

    // 1. 勝率模擬邏輯（非同步執行首輪，避免切換到工具頁時阻塞渲染）
    const runEq = () => {
      if (!eqResultBox.isConnected) return;
      try {
        const s1 = eqP1Inp.value.trim();
        const s2 = eqP2Inp.value.trim();
        const bStr = eqBoardInp.value.trim();
        const bdCards = bStr ? GTO.parseCards(bStr) : [];
        if (bStr && (!bdCards || ![0, 3, 4, 5].includes(bdCards.length))) {
          throw new Error('公共牌請輸入 0、3、4 或 5 張牌（例如 Ks7d2c）');
        }
        const bdInts = (bdCards || []).map(GTO.cardToInt);
        const c1 = GTO.toCombos(s1).combos;
        const c2 = GTO.toCombos(s2).combos;
        const res = GTO.simulate([c1, c2], bdInts, 20000);
        const e1 = (res.equity[0] * 100).toFixed(1);
        const e2 = (res.equity[1] * 100).toFixed(1);
        eqResultBox.innerHTML =
          '<div class="calc-res-box">' +
            '<div class="eq-bar-wrap">' +
              '<div class="eq-bar-p1" style="width:' + e1 + '%">玩家 1：' + e1 + '%</div>' +
              '<div class="eq-bar-p2" style="width:' + e2 + '%">玩家 2：' + e2 + '%</div>' +
            '</div>' +
            '<div class="calc-metrics">' +
              '<div>玩家 1 獨贏：<strong>' + (res.win[0] * 100).toFixed(1) + '%</strong>（可用 ' + c1.length + ' 組）</div>' +
              '<div>平分底池 (Tie)：<strong>' + (res.tie[0] * 100).toFixed(1) + '%</strong></div>' +
              '<div>玩家 2 獨贏：<strong>' + (res.win[1] * 100).toFixed(1) + '%</strong>（可用 ' + c2.length + ' 組）</div>' +
            '</div>' +
          '</div>';
      } catch (err) {
        eqResultBox.innerHTML = '<div class="callout warn">' + GTO.esc(err.message || String(err)) + '</div>';
      }
    };
    eqResultBox.innerHTML = '<div class="muted small" style="padding:10px 0">⏳ 正在計算 20,000 次模擬勝率…</div>';
    requestAnimationFrame(() => setTimeout(runEq, 16));

    // 2 & 3. MDF + EV 同步計算
    let mdfRaf = 0;
    const updateMdfAndEv = () => {
      mdfRaf = 0;
      const pot = Math.max(0.1, parseFloat(mdfPotInp.value) || 100);
      const bet = Math.max(0.1, parseFloat(mdfBetInp.value) || 50);
      const pctPot = (bet / pot) * 100;
      const reqEq = (bet / (pot + 2 * bet)) * 100;
      const alpha = (bet / (pot + bet)) * 100;
      const mdf = (pot / (pot + bet)) * 100;
      const valRatio = (pot + bet) / bet;

      mdfResultBox.innerHTML =
        '<div class="calc-grid-4">' +
          '<div class="cmetric"><div class="cm-val">' + mdf.toFixed(1) + '%</div><div class="cm-lbl">MDF 最小防守頻率</div></div>' +
          '<div class="cmetric"><div class="cm-val">' + alpha.toFixed(1) + '%</div><div class="cm-lbl">Alpha 詐唬回本棄牌率</div></div>' +
          '<div class="cmetric"><div class="cm-val">' + reqEq.toFixed(1) + '%</div><div class="cm-lbl">跟注所需最低勝率</div></div>' +
          '<div class="cmetric"><div class="cm-val">' + valRatio.toFixed(2).replace(/\.00$/, '') + ' : 1</div><div class="cm-lbl">河牌最佳 價值:詐唬 (' + reqEq.toFixed(1) + '% 詐唬)</div></div>' +
        '</div>' +
        '<div class="muted" style="margin-top:6px">當前下注尺度為 <strong>' + pctPot.toFixed(1) + '% 底池</strong>，防守方最多只能棄牌 <strong>' + alpha.toFixed(1) + '%</strong>。</div>';

      const outs = Math.max(0, Math.min(25, parseInt(evOutsInp.value, 10) || 0));
      const eqUser = Math.max(0, Math.min(100, parseFloat(evEqInp.value) || 0));
      const turnHit = (outs / 47) * 100;
      const river2Hit = (1 - ((47 - outs) / 47) * ((46 - outs) / 46)) * 100;
      const evCall = (eqUser / 100) * (pot + bet) - (1 - eqUser / 100) * bet;

      evResultBox.innerHTML =
        '<div class="calc-grid-3">' +
          '<div class="cmetric"><div class="cm-val">' + turnHit.toFixed(1) + '%</div><div class="cm-lbl">' + outs + ' Outs 轉牌一張命中率</div></div>' +
          '<div class="cmetric"><div class="cm-val">' + river2Hit.toFixed(1) + '%</div><div class="cm-lbl">' + outs + ' Outs 翻到河兩張命中率</div></div>' +
          '<div class="cmetric ' + (evCall >= 0 ? 'good' : 'bad') + '"><div class="cm-val">' + (evCall >= 0 ? '+' : '') + evCall.toFixed(1) + '</div><div class="cm-lbl">以 ' + eqUser + '% 勝率跟注之 EV</div></div>' +
        '</div>';
    };
    updateMdfAndEv();

    // 4. SPR 與幾何尺度計算
    let sprRaf = 0;
    const updateSpr = () => {
      sprRaf = 0;
      const p = Math.max(0.5, parseFloat(sprPotInp.value) || 16.5);
      const s = Math.max(0.5, parseFloat(sprStackInp.value) || 92.5);
      const spr = s / p;
      const g2 = (Math.pow(1 + 2 * spr, 1 / 2) - 1) / 2;
      const g3 = (Math.pow(1 + 2 * spr, 1 / 3) - 1) / 2;
      const b1_3 = p * g3;
      const p2_3 = p + 2 * b1_3;
      const b2_3 = p2_3 * g3;
      const p3_3 = p2_3 + 2 * b2_3;
      const b3_3 = p3_3 * g3;

      sprResultBox.innerHTML =
        '<div class="calc-grid-3">' +
          '<div class="cmetric"><div class="cm-val">SPR = ' + spr.toFixed(2) + '</div><div class="cm-lbl">' + (spr <= 2.5 ? '極低 SPR（頂對即全下）' : spr <= 6.5 ? '中低 SPR（超對/TPTK 可打光）' : '高 SPR（需兩對/暗三條以上打光）') + '</div></div>' +
          '<div class="cmetric"><div class="cm-val">' + (g2 * 100).toFixed(0) + '% 底池</div><div class="cm-lbl">2 條街幾何全下每街比例 (首街 ' + (p * g2).toFixed(1) + 'bb)</div></div>' +
          '<div class="cmetric"><div class="cm-val">' + (g3 * 100).toFixed(0) + '% 底池</div><div class="cm-lbl">3 條街幾何全下每街比例</div></div>' +
        '</div>' +
        '<div class="muted" style="margin-top:8px">📏 <strong>三條街等比打光路線：</strong>翻牌下 <strong>' + b1_3.toFixed(1) + 'bb</strong>（底池變 ' + p2_3.toFixed(1) + 'bb）→ 轉牌下 <strong>' + b2_3.toFixed(1) + 'bb</strong>（底池變 ' + p3_3.toFixed(1) + 'bb）→ 河牌全下剩餘 <strong>' + b3_3.toFixed(1) + 'bb</strong>！</div>';
    };
    updateSpr();

    toolsGrid.addEventListener('click', (e) => {
      if (e.target.closest('#runEquityBtn')) { runEq(); return; }
      const eqp = e.target.closest('[data-eqp]');
      if (eqp) {
        const [p1, p2, bd] = eqp.getAttribute('data-eqp').split('|');
        eqP1Inp.value = p1;
        eqP2Inp.value = p2;
        eqBoardInp.value = bd || '';
        runEq();
        return;
      }
      const mdfBtn = e.target.closest('[data-mdf-pct]');
      if (mdfBtn) {
        const pot = parseFloat(mdfPotInp.value) || 100;
        const pctVal = parseFloat(mdfBtn.getAttribute('data-mdf-pct'));
        mdfBetInp.value = Math.round((pot * pctVal) / 100);
        updateMdfAndEv();
        return;
      }
      const outsBtn = e.target.closest('[data-outs]');
      if (outsBtn) {
        const o = parseInt(outsBtn.getAttribute('data-outs'), 10);
        evOutsInp.value = o;
        evEqInp.value = ((1 - ((47 - o) / 47) * ((46 - o) / 46)) * 100).toFixed(1);
        updateMdfAndEv();
        return;
      }
      const sprBtn = e.target.closest('[data-spr]');
      if (sprBtn) {
        const [p, s] = sprBtn.getAttribute('data-spr').split('|');
        sprPotInp.value = p;
        sprStackInp.value = s;
        updateSpr();
      }
    });

    toolsGrid.addEventListener('input', (e) => {
      if (e.isComposing || e.keyCode === 229) return;
      const t = e.target;
      if (t === evOutsInp) {
        const outs = Math.max(0, Math.min(25, parseInt(t.value, 10) || 0));
        evEqInp.value = ((1 - ((47 - outs) / 47) * ((46 - outs) / 46)) * 100).toFixed(1);
        if (!mdfRaf) mdfRaf = requestAnimationFrame(updateMdfAndEv);
      } else if (t === mdfPotInp || t === mdfBetInp || t === evEqInp) {
        if (!mdfRaf) mdfRaf = requestAnimationFrame(updateMdfAndEv);
      } else if (t === sprPotInp || t === sprStackInp) {
        if (!sprRaf) sprRaf = requestAnimationFrame(updateSpr);
      }
    });
  }

  // ===========================================================================
  // 6. 學習統計與錯題本視圖 (#/stats)
  // ===========================================================================
  function renderStatsPage(root) {
    const p = GTO.progress;
    const totalA = p.totals.a || 0;
    const totalAcc = totalA ? Math.round((p.totals.c / totalA) * 100) : 0;

    const modeRows = GTO.QUIZ_MODES.map((m) => {
      const st = (p.modes && p.modes[m.id]) || { a: 0, c: 0 };
      const acc = st.a ? Math.round((st.c / st.a) * 100) + '%' : '尚未作答';
      return '<tr><td>' + m.icon + ' <strong>' + m.title + '</strong></td><td>' + st.a + ' 題</td><td>' + st.c + ' 題</td><td><strong>' + acc + '</strong></td><td><a class="btn-xs primary" href="#/quiz/' + m.id + '">繼續練習</a></td></tr>';
    }).join('');

    const posRows = GTO.POSITIONS.map((pos) => {
      const st = (p.preflop && p.preflop.byPos && p.preflop.byPos[pos]) || { a: 0, c: 0 };
      const acc = st.a ? Math.round((st.c / st.a) * 100) + '%' : '—';
      return '<tr><td><strong>' + pos + '</strong> (' + GTO.POS_ZH[pos] + ')</td><td>' + st.a + ' 題</td><td><strong>' + acc + '</strong></td></tr>';
    }).join('');

    // 計算 169 手牌累計答錯次數熱力圖
    const handMissCnt = {};
    const missedMap = (p.preflop && p.preflop.missed) || {};
    for (const k in missedMap) {
      const h = k.split(':')[1];
      if (h) handMissCnt[h] = (handMissCnt[h] || 0) + missedMap[k];
    }

    const heatmapCells = GTO.HANDS.map((h) => {
      const cnt = handMissCnt[h] || 0;
      const cls = cnt >= 3 ? 'hm-high' : cnt === 2 ? 'hm-mid' : cnt === 1 ? 'hm-low' : '';
      return '<div class="rcell ' + cls + '" title="' + h + ' 累計答錯 ' + cnt + ' 次"><span class="rh">' + h + '</span>' + (cnt ? '<span class="rmix-dot">' + cnt + '</span>' : '') + '</div>';
    }).join('');

    const mistakes = p.mistakes || [];
    const mistakeHtml = mistakes.length ? mistakes.slice(0, 40).map((m, idx) => {
      if (m.kind === 'preflop') {
        return (
          '<div class="mistake-item">' +
            '<div>' +
              '<span class="chip warn">翻前實戰</span> ' +
              '<strong>' + GTO.esc(m.title) + '</strong> · 手牌 <span class="hand">' + GTO.esc(m.hand) + '</span>：' +
              '你選了「' + GTO.esc((GTO.ACTIONS[m.chosen] || {}).label || m.chosen) + '」，標準動作為「<strong>' + GTO.esc((GTO.ACTIONS[m.best] || {}).label || m.best) + '</strong>」' +
            '</div>' +
            '<div class="mi-btns">' +
              '<a class="btn-xs" href="#/ranges/' + m.scId + '">查看範圍表</a>' +
              '<button type="button" class="btn-xs primary" data-retest-pf="' + m.scId + ':' + m.hand + '">🔁 重練此手牌</button>' +
            '</div>' +
          '</div>'
        );
      }
      return (
        '<div class="mistake-item">' +
          '<div>' +
            '<span class="chip info">' + GTO.esc(m.badge || '選擇題') + '</span> ' +
            '<strong>' + GTO.esc(m.q) + '</strong><br>' +
            '<span class="muted">你的答案：' + GTO.esc(m.chosen) + ' ｜ 正確答案：<strong>' + GTO.esc(m.best) + '</strong></span>' +
          '</div>' +
          '<button type="button" class="btn-xs" data-del-mistake="' + idx + '">移除</button>' +
        '</div>'
      );
    }).join('') : '<div class="muted" style="padding:18px 0">🎉 目前沒有錯題紀錄！快去「隨機測驗練習」挑戰幾題吧！</div>';

    const arenaStats = p.arenaStats || { handsPlayed: 0, totalProfitBb: 0, totalDecisions: 0, goodDecisions: 0, leaks: {} };
    const leakList = Object.values(arenaStats.leaks || {}).sort((a, b) => b.evLossBb - a.evLossBb);
    const leakRows = leakList.length ? leakList.map((item, idx) => {
      const def = (GTO.CoachEngine && GTO.CoachEngine.LEAK_DEFINITIONS && GTO.CoachEngine.LEAK_DEFINITIONS[item.code]) || {};
      const theoryList = GTO.THEORY || [];
      const lessonCards = (item.lessons || []).map((lid) => {
        const f = theoryList.find((l) => l.id === lid);
        return f ? '<a href="#/learn/' + f.id + '" class="leak-lesson-pill">📖 <b>' + GTO.esc(f.title) + '</b></a>' : '';
      }).join(' ');
      return '<tr><td><span class="lc-rank">TOP ' + (idx + 1) + '</span> <strong>' + GTO.esc(def.title || item.title || item.code) + '</strong></td>' +
        '<td>' + item.count + ' 次</td>' +
        '<td><strong class="minus">-' + item.evLossBb + 'bb</strong></td>' +
        '<td>' + lessonCards + '</td></tr>';
    }).join('') : '<tr><td colspan="4" class="muted">目前尚未在 6 人實戰桌累積顯著失誤，表現優異！</td></tr>';

    const arenaStatsCard =
      '<div class="card" style="margin-top:18px">' +
        '<div class="sec-head"><h3>♠️ 6 人實戰桌戰績與個人漏洞雷達（Leak Finder）</h3><a href="#/replay" class="btn-xs">前往覆盤室 →</a></div>' +
        '<div class="stats-kpi-row" style="margin-bottom:14px">' +
          '<div class="card skpi"><span>實戰手數</span><strong>' + arenaStats.handsPlayed + ' 手</strong></div>' +
          '<div class="card skpi"><span>總盈虧 (bb)</span><strong class="' + (arenaStats.totalProfitBb >= 0 ? 'plus' : 'minus') + '">' + (arenaStats.totalProfitBb >= 0 ? '+' : '') + arenaStats.totalProfitBb + ' bb</strong></div>' +
          '<div class="card skpi"><span>決策標準率</span><strong>' + (arenaStats.totalDecisions ? Math.round((arenaStats.goodDecisions / arenaStats.totalDecisions) * 100) : 0) + '%</strong></div>' +
          '<div class="card skpi"><span>待改善漏洞</span><strong>' + leakList.length + ' 項</strong></div>' +
        '</div>' +
        '<div class="tbl-wrap"><table class="tbl"><thead><tr><th>常犯漏洞觀念</th><th>發生次數</th><th>累計損耗 EV</th><th>推薦補課指引</th></tr></thead><tbody>' + leakRows + '</tbody></table></div>' +
      '</div>';

    root.innerHTML =
      ui.pageHead({ icon: '📈', title: '我的進度', sub: canDownloadDist
        ? '課程完成度、練習正確率、翻前弱點熱力圖與錯題本——紀錄自動儲存在瀏覽器與本機伺服器。'
        : '課程完成度、練習正確率、翻前弱點熱力圖與錯題本——紀錄自動儲存在你的瀏覽器本機，可隨時匯出 JSON 備份。',
        actions: '<button type="button" class="btn" id="exportProgressBtn">📥 匯出進度</button>' +
          '<label class="btn" style="cursor:pointer;margin:0">📤 匯入進度<input type="file" id="importProgressInp" accept=".json,application/json" style="display:none"></label>' +
          '<button type="button" class="btn" id="resetProgressBtn">🗑️ 重置紀錄</button>' }) +
      '<div class="card stage-progress-card"><div class="spc-head"><h2>🎓 課程進度</h2>' + ui.progressRing(ui.overallProgress().pct, 64) + '</div>' +
        '<div class="sp-rows">' + ui.STAGES.map((st) => {
          const sp = ui.stageProgress(st.id);
          if (!sp.total) return '';
          return '<a class="sp-row" href="#/learn?stage=' + st.id + '"><span>' + st.icon + ' ' + st.title + '</span><div class="sp-bar"><i style="width:' + sp.pct + '%;background:' + st.color + '"></i></div><b>' + sp.done + ' / ' + sp.total + '</b></a>';
        }).join('') + '</div></div>' +
      badgesHtml() +

      arenaStatsCard +

      '<div class="stats-kpi-row">' +
        '<div class="card skpi"><span>總練習題數</span><strong>' + totalA + ' 題</strong></div>' +
        '<div class="card skpi"><span>總平均正確率</span><strong>' + totalAcc + '%</strong></div>' +
        '<div class="card skpi"><span>最高連勝紀錄</span><strong>🔥 ' + (p.streak.best || 0) + ' 連勝</strong></div>' +
        '<div class="card skpi"><span>連續學習天數</span><strong>📅 ' + GTO.studyDays() + ' 天</strong></div>' +
      '</div>' +

      '<div class="stats-grid">' +
        '<div class="card">' +
          '<h3>🎯 各練習模式成績統計</h3>' +
          '<div class="tbl-wrap"><table class="tbl"><thead><tr><th>測驗模式</th><th>作答題數</th><th>答對題數</th><th>正確率</th><th>操作</th></tr></thead><tbody>' + modeRows + '</tbody></table></div>' +
          '<h3 style="margin-top:20px">🧭 6 人桌各位置翻前決策準確率</h3>' +
          '<div class="tbl-wrap"><table class="tbl"><thead><tr><th>位置</th><th>作答題數</th><th>正確率</th></tr></thead><tbody>' + posRows + '</tbody></table></div>' +
        '</div>' +

        '<div class="card">' +
          '<h3>🔥 13×13 翻前弱點手牌熱力圖（數字代表累計答錯次數）</h3>' +
          '<p class="muted">越紅的手牌代表你在實戰測驗中越常猶豫或答錯，點擊「隨機測驗」開啟邊緣牌強化即可優先複習這些手牌！</p>' +
          '<div class="rgrid heatmap-grid">' + heatmapCells + '</div>' +
        '</div>' +
      '</div>' +

      '<div class="card" style="margin-top:18px">' +
        '<div class="sec-head">' +
          '<h3>📓 最近錯題本（共 ' + mistakes.length + ' 筆）</h3>' +
          (mistakes.length ? '<button type="button" class="btn-xs" id="clearMistakesBtn">清空錯題本</button>' : '') +
        '</div>' +
        '<div class="mistake-list">' + mistakeHtml + '</div>' +
      '</div>';

    const expBtn = root.querySelector('#exportProgressBtn');
    if (expBtn) {
      expBtn.addEventListener('click', () => {
        const blob = new Blob([JSON.stringify(GTO.progress, null, 2)], { type: 'application/json' });
        const a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = 'poker_gto_progress_' + GTO.todayKey() + '.json';
        a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 1000);
        GTO.toast('✅ 已匯出學習進度 JSON', 'ok');
      });
    }
    const impInp = root.querySelector('#importProgressInp');
    if (impInp) {
      impInp.addEventListener('change', (e) => {
        const file = e.target.files && e.target.files[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = () => {
          try {
            const data = JSON.parse(String(reader.result || '{}'));
            if (!data || typeof data !== 'object') throw new Error('bad json');
            Object.assign(GTO.progress, data);
            GTO.saveProgress(true);
            renderStatsPage(root);
            updateHeaderStats();
            GTO.toast('🎉 學習進度匯入成功！', 'ok');
          } catch (err) {
            GTO.toast('匯入失敗：請選擇有效的進度 JSON 檔案', 'bad');
          }
        };
        reader.readAsText(file);
      });
    }

    root.querySelector('#resetProgressBtn').addEventListener('click', () => {
      if (confirm('確定要重置所有練習統計與錯題紀錄嗎？')) {
        GTO.resetProgress();
        renderStatsPage(root);
        updateHeaderStats();
      }
    });
    const clrBtn = root.querySelector('#clearMistakesBtn');
    if (clrBtn) {
      clrBtn.addEventListener('click', () => {
        GTO.progress.mistakes = [];
        GTO.saveProgress();
        renderStatsPage(root);
      });
    }
    const mistakeList = root.querySelector('.mistake-list');
    if (mistakeList) {
      mistakeList.addEventListener('click', (e) => {
        const delBtn = e.target.closest('[data-del-mistake]');
        if (delBtn && mistakeList.contains(delBtn)) {
          const i = Number(delBtn.getAttribute('data-del-mistake'));
          GTO.progress.mistakes.splice(i, 1);
          GTO.saveProgress();
          renderStatsPage(root);
          return;
        }
        const retestBtn = e.target.closest('[data-retest-pf]');
        if (retestBtn && mistakeList.contains(retestBtn)) {
          const [scId, hand] = retestBtn.getAttribute('data-retest-pf').split(':');
          location.hash = '#/quiz/preflop?scenario=' + scId + '&hand=' + hand;
        }
      });
    }
  }

  // ===========================================================================
  // 路由器啟動
  // ===========================================================================
  let prevPage = '';
  let enterRaf = 0;
  function route() {
    closeMobileDrawer();
    const { page, sub, extra, query } = parseHash();
    const main = document.getElementById('appMain');
    if (!main) return;
    if (page === 'theory') { location.replace('#/learn' + (sub ? '/' + sub : '')); return; }
    if (page === 'glossary') { location.replace('#/wiki/glossary' + (sub ? '/' + sub : '')); return; }
    if (GTO.teardownLearn) GTO.teardownLearn();
    if (GTO.teardownWiki) GTO.teardownWiki();
    if (GTO.teardownQuiz) GTO.teardownQuiz();
    if (GTO.ArenaUI && GTO.ArenaUI.teardownPlay) GTO.ArenaUI.teardownPlay();
    if (GTO.ReplayUI && GTO.ReplayUI.teardownReplay) GTO.ReplayUI.teardownReplay();
    if (page !== 'ranges') lastTrackedRangeScId = '';
    const isPageSwitch = prevPage && prevPage !== page;
    renderHeader(page);
    main.className = 'app-main page-' + page;
    try {
      if (page === 'play') { if (GTO.ArenaUI) GTO.ArenaUI.renderPlayPage(main, sub, query); }
      else if (page === 'replay') { if (GTO.ReplayUI) GTO.ReplayUI.renderReplayPage(main, sub); }
      else if (page === 'learn') GTO.renderLearnPage(main, sub, query);
      else if (page === 'ranges') renderRangesPage(main, sub);
      else if (page === 'quiz') {
        if (!sub && !query.topic && !query.scenario) GTO.renderPracticeHub(main);
        else if (query.topic) GTO.renderQuizPage(main, 'theory', query);
        else {
          GTO.renderQuizPage(main, sub || 'preflop', query);
          if (query.scenario && query.hand && GTO.SCENARIOS[query.scenario]) {
            GTO.nextQuestion(GTO.generatePreflopQuestion(GTO.SCENARIOS[query.scenario], query.hand));
          }
        }
      } else if (page === 'wiki') GTO.renderWikiPage(main, sub || 'glossary', query, extra);
      else if (page === 'tools') renderToolsPage(main);
      else if (page === 'stats') renderStatsPage(main);
      else if (page === 'pro') { if (GTO.Pro) GTO.Pro.renderProPage(main); }
      else if (page === 'resources') { if (GTO.Monetize) GTO.Monetize.renderResourcesPage(main); }
      else if (page === 'legal') { if (GTO.Legal) GTO.Legal.renderLegalPage(main, sub); }
      else if (page === 'feedback') GTO.renderFeedbackPage(main);
      else renderHomePage(main);
      if (GTO.hydrateWidgets) GTO.hydrateWidgets(main);
      if (GTO.Monetize) GTO.Monetize.trackPageView(page, sub, extra, query);
    } catch (e) {
      console.error(e);
      main.innerHTML = '<div class="empty">頁面載入失敗：' + esc(e.message) + '　<a href="#/home">回首頁</a></div>';
    }
    if (GTO.Pro && GTO.Pro.closeUpgradeModal) GTO.Pro.closeUpgradeModal();
    if (GTO.Legal) GTO.Legal.renderFooter(page);
    const keepRangeScroll = prevPage === 'ranges' && page === 'ranges';
    prevPage = page;
    const skipScrollTop = keepRangeScroll || (page === 'learn' && query && query.sec);
    if (!skipScrollTop) window.scrollTo(0, 0);
    if (isPageSwitch) {
      if (enterRaf) cancelAnimationFrame(enterRaf);
      main.classList.add('page-enter');
      enterRaf = requestAnimationFrame(() => {
        enterRaf = requestAnimationFrame(() => {
          main.classList.remove('page-enter');
          enterRaf = 0;
        });
      });
    }
  }

  window.addEventListener('hashchange', route);
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeMobileDrawer(); });
  GTO.on('progress', updateHeaderStats);
  GTO.on('progress-replaced', () => {
    updateHeaderStats();
    const { page } = parseHash();
    if (['home', 'learn', 'stats'].includes(page)) route();
  });
  function currentProAccessSig() {
    const proOn = !!(GTO.Pro && GTO.Pro.isPro && GTO.Pro.isPro());
    const gateOn = !!(GTO.Pro && GTO.Pro.isGateActive && GTO.Pro.isGateActive());
    const loggedIn = !!(GTO.Pro && GTO.Pro.state && GTO.Pro.state.user);
    return [proOn ? 1 : 0, gateOn ? 1 : 0, loggedIn ? 1 : 0].join(':');
  }
  let lastProAccessSig = '';
  GTO.on('pro-state', () => {
    const proOn = !!(GTO.Pro && GTO.Pro.isPro && GTO.Pro.isPro());
    const sig = currentProAccessSig();
    document.querySelectorAll('.nav-pro').forEach((el) => {
      const span = el.querySelector('span:last-child');
      if (span) span.textContent = proOn ? 'Pro ✓' : 'Pro';
    });
    if (lastProAccessSig && sig !== lastProAccessSig) {
      const { page } = parseHash();
      if (['learn', 'ranges', 'play', 'replay', 'quiz', 'pro'].includes(page)) route();
    }
    lastProAccessSig = sig;
  });

  document.addEventListener('DOMContentLoaded', () => {
    ui.prepareContent();
    lastProAccessSig = currentProAccessSig();
    route();
    Promise.resolve(GTO.syncFromServer()).catch(() => {}).then(() => {
      const p = parseHash().page;
      if (!p || p === 'home') ui.maybeOnboard();
    });
    // 截圖 / 自動化測試用：?shot=1&open=search:關鍵字 或 ?shot=1&open=onboard
    const open = /[?&]open=([^&]+)/.exec(location.search);
    if (open) {
      const v = decodeURIComponent(open[1]);
      if (v.startsWith('search')) ui.openSearch(v.split(':')[1] || '');
      else if (v === 'onboard') ui.maybeOnboard(true);
    }
  });
})();
