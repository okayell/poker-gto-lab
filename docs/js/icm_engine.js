/* GTO 撲克學院 — icm_engine.js
 * 錦標賽 ICM（Independent Chip Model / Malmuth–Harville）精確演算法引擎與互動計算器 UI。
 * 功能：
 *   1. GTO.ICM.calculate(stacks, payouts) — 支援 2–8 人精確 Malmuth–Harville 獎金期望值與各名次機率
 *   2. GTO.ICM.bubbleFactor(stacks, payouts, heroIdx, villainIdx, deadPot) — 精確計算氣泡係數 BF、風險溢價與跟注必要勝率
 *   3. GTO.ICM.renderCalculator(container, opts) — 互動 ICM 計算器與全下決策模擬器（供課程、範圍頁、練習頁與工具頁共用）
 */
(function () {
  'use strict';
  const GTO = (window.GTO = window.GTO || {});
  const esc = (s) => (GTO.esc ? GTO.esc(s) : String(s == null ? '' : s));

  // ---------------------------------------------------------------------------
  // 1. 精確 Malmuth–Harville ICM 計算（支援 2–8 人，O(N * 2^N) 快速無誤差）
  // ---------------------------------------------------------------------------
  function calculate(stacks, payouts) {
    const rawStacks = (stacks || []).map((x) => Math.max(0, Number(x) || 0));
    const n = rawStacks.length;
    const totalChips = rawStacks.reduce((a, b) => a + b, 0);
    const pay = (payouts || []).map((x) => Math.max(0, Number(x) || 0));
    const totalPool = pay.reduce((a, b) => a + b, 0);

    if (n === 0 || totalChips <= 0) {
      return {
        totalChips: 0,
        totalPool,
        players: rawStacks.map((_, idx) => ({
          idx, stack: 0, chipPct: 0, equity: 0, pctOfPool: 0, icmPerChip: 0, finishProbs: [],
        })),
      };
    }

    // 只對尚有籌碼的玩家做 ICM，籌碼為 0 者權益固定為 0
    const activeIdx = [];
    for (let i = 0; i < n; i++) {
      if (rawStacks[i] > 0) activeIdx.push(i);
    }
    const m = activeIdx.length;
    const activeStacks = activeIdx.map((i) => rawStacks[i]);
    const payPlaces = Math.min(m, pay.length);

    const equitiesActive = new Array(m).fill(0);
    const finishProbsActive = Array.from({ length: m }, () => new Array(m).fill(0));

    if (m === 1) {
      equitiesActive[0] = pay[0] || 0;
      finishProbsActive[0][0] = 1;
    } else if (m <= 8) {
      // 遞迴計算至最多前 payPlaces 名（其餘未給獎名次不影響 $EV；同時計算所有 m 名供機率顯示）
      // 使用狀態機 DP：dp[mask] = 到達「mask 中玩家已獲得前 k 名」的機率
      const fullMask = (1 << m) - 1;
      const sumByMask = new Float64Array(1 << m);
      for (let mask = 1; mask <= fullMask; mask++) {
        const lsb = mask & -mask;
        const bit = Math.clz32(lsb) ^ 31;
        sumByMask[mask] = sumByMask[mask ^ lsb] + activeStacks[bit];
      }

      // 分層（按 popcount = place）展開：僅需掃描每層 mask
      let curLayer = new Map();
      curLayer.set(0, 1.0);
      const maxPlace = Math.min(m, Math.max(payPlaces, m <= 6 ? m : payPlaces));

      for (let place = 0; place < maxPlace; place++) {
        const nextLayer = new Map();
        const prize = place < pay.length ? pay[place] : 0;
        for (const [mask, prob] of curLayer.entries()) {
          if (prob <= 1e-12) continue;
          const remChips = totalChips - sumByMask[mask];
          if (remChips <= 0) continue;
          for (let i = 0; i < m; i++) {
            if (mask & (1 << i)) continue;
            const pTake = prob * (activeStacks[i] / remChips);
            finishProbsActive[i][place] += pTake;
            if (prize > 0) equitiesActive[i] += pTake * prize;
            if (place + 1 < maxPlace) {
              const nm = mask | (1 << i);
              nextLayer.set(nm, (nextLayer.get(nm) || 0) + pTake);
            }
          }
        }
        curLayer = nextLayer;
      }
    } else {
      // 超過 8 人退化為前 payPlaces 名精確遞迴（保底安全）
      const rec = (usedMask, remChips, place, prob) => {
        if (place >= payPlaces || prob <= 1e-10) return;
        const prize = pay[place] || 0;
        for (let i = 0; i < m; i++) {
          if (usedMask & (1 << i)) continue;
          const pTake = prob * (activeStacks[i] / remChips);
          finishProbsActive[i][place] += pTake;
          equitiesActive[i] += pTake * prize;
          rec(usedMask | (1 << i), remChips - activeStacks[i], place + 1, pTake);
        }
      };
      rec(0, totalChips, 0, 1.0);
    }

    const players = rawStacks.map((st, idx) => ({
      idx,
      stack: st,
      chipPct: totalChips > 0 ? st / totalChips : 0,
      equity: 0,
      pctOfPool: 0,
      icmPerChip: 0,
      finishProbs: new Array(m).fill(0),
    }));

    for (let k = 0; k < m; k++) {
      const orig = activeIdx[k];
      const eq = equitiesActive[k];
      players[orig].equity = eq;
      players[orig].pctOfPool = totalPool > 0 ? eq / totalPool : 0;
      players[orig].icmPerChip = activeStacks[k] > 0 ? eq / activeStacks[k] : 0;
      players[orig].finishProbs = finishProbsActive[k];
    }

    return { totalChips, totalPool, players };
  }

  // ---------------------------------------------------------------------------
  // 2. Bubble Factor（氣泡係數）與全下 $EV 分析
  //    給定目前各家籌碼 stacks、獎金 payouts，Hero（heroIdx）面對 Villain（villainIdx）全下：
  //      - deadPot：已投入底池的死錢（如盲注＋Ante，已從各自籌碼中或由計算時視作額外爭奪池；
  //        這裡採標準定義：stacks 為雙方全下「前」的籌碼，Hero 投入 heroInvest 之前已投入 heroInPot，
  //        簡化模型中呼叫者可傳入 { deadPot, heroCall } 精準計算）
  // ---------------------------------------------------------------------------
  function bubbleFactor(stacks, payouts, heroIdx, villainIdx, opts) {
    opts = opts || {};
    const s = stacks.map((x) => Math.max(0, Number(x) || 0));
    const hStack = s[heroIdx] || 0;
    const vStack = s[villainIdx] || 0;
    const eff = opts.effStack != null ? Math.min(hStack, vStack, Number(opts.effStack)) : Math.min(hStack, vStack);
    const deadPot = Math.max(0, Number(opts.deadPot || 0));
    // 棄牌時：Hero 保留原本籌碼（或扣掉已投入盲注 heroPosted），Villain 收下死錢
    const heroPosted = Math.min(hStack, Math.max(0, Number(opts.heroPosted || 0)));
    const villainPosted = Math.min(vStack, Math.max(0, Number(opts.villainPosted || 0)));
    const extraDead = Math.max(0, deadPot - heroPosted - villainPosted);

    const foldStacks = s.slice();
    foldStacks[heroIdx] = Math.max(0, hStack - heroPosted);
    foldStacks[villainIdx] = vStack + heroPosted + extraDead;

    // 贏得全下時：Hero 贏得 eff + extraDead（若 Villain 較短則贏走 Villain 全部 + extraDead）
    const winStacks = s.slice();
    const riskToWin = Math.min(hStack, vStack);
    winStacks[heroIdx] = hStack + riskToWin + extraDead;
    winStacks[villainIdx] = Math.max(0, vStack - riskToWin);

    // 輸掉全下時：Hero 失去 riskToWin，Villain 收下 riskToWin + extraDead
    const loseStacks = s.slice();
    loseStacks[heroIdx] = Math.max(0, hStack - riskToWin);
    loseStacks[villainIdx] = vStack + riskToWin + extraDead;

    const eqFold = calculate(foldStacks, payouts).players[heroIdx].equity;
    const eqWin = calculate(winStacks, payouts).players[heroIdx].equity;
    const eqLose = calculate(loseStacks, payouts).players[heroIdx].equity;

    const gain = Math.max(1e-9, eqWin - eqFold);
    const loss = Math.max(0, eqFold - eqLose);

    // 純等額（無死錢）Bubble Factor：基準為 1.0；高於 1.0 代表輸的痛大於贏的爽
    const pureWinStacks = s.slice();
    pureWinStacks[heroIdx] = hStack + riskToWin;
    pureWinStacks[villainIdx] = Math.max(0, vStack - riskToWin);
    const pureLoseStacks = s.slice();
    pureLoseStacks[heroIdx] = Math.max(0, hStack - riskToWin);
    pureLoseStacks[villainIdx] = vStack + riskToWin;
    const eqBase = calculate(s, payouts).players[heroIdx].equity;
    const eqPureWin = calculate(pureWinStacks, payouts).players[heroIdx].equity;
    const eqPureLose = calculate(pureLoseStacks, payouts).players[heroIdx].equity;
    const pureGain = Math.max(1e-9, eqPureWin - eqBase);
    const pureLoss = Math.max(0, eqBase - eqPureLose);
    const bf = pureLoss / pureGain;

    // 實際含死錢的跟注必要勝率（$EV(call) >= $EV(fold)）
    const reqEquity = (eqFold - eqLose) / Math.max(1e-9, eqWin - eqLose);
    // 對照純籌碼期望值（cEV）的跟注必要勝率
    const callCost = Math.max(0, riskToWin - heroPosted);
    const totalShowdownPot = riskToWin * 2 + extraDead;
    const chipReqEquity = totalShowdownPot > 0 ? callCost / totalShowdownPot : 0.5;
    const riskPremium = reqEquity - chipReqEquity;

    return {
      bf,
      reqEquity: Math.max(0, Math.min(1, reqEquity)),
      chipReqEquity: Math.max(0, Math.min(1, chipReqEquity)),
      riskPremium,
      evFold: eqFold,
      evWin: eqWin,
      evLose: eqLose,
      evCallAt: (eq01) => eq01 * eqWin + (1 - eq01) * eqLose,
      diffAt: (eq01) => (eq01 * eqWin + (1 - eq01) * eqLose) - eqFold,
    };
  }

  // ---------------------------------------------------------------------------
  // 3. 互動 ICM 計算器與全下決策模擬器 UI（共用元件）
  // ---------------------------------------------------------------------------
  const ICM_PRESETS = [
    {
      id: 'bubble_3_6535',
      label: '🫧 3 人泡沫期（65 / 35）',
      desc: '6 人錦標賽剩 3 人搶 2 個獎金席位！大碼 45bb、中碼 20bb、短碼 8bb。',
      stacks: [20, 45, 8],
      payouts: [650, 350],
      heroIdx: 0,
      villainIdx: 1,
      deadPot: 2.5,
      heroPosted: 1.0,
      villainPosted: 0.5,
      handEq: 54,
    },
    {
      id: 'classic_503020',
      label: '🏆 3 人分獎經典（50 / 30 / 20）',
      desc: '對應課程範例：三人籌碼 60 / 30 / 10bb，獎金 $500 / $300 / $200。',
      stacks: [60, 30, 10],
      payouts: [500, 300, 200],
      heroIdx: 0,
      villainIdx: 1,
      deadPot: 2.5,
      heroPosted: 1.0,
      villainPosted: 0.5,
      handEq: 52,
    },
    {
      id: 'bubble_4_503020',
      label: '🎯 4 人泡沫期（50 / 30 / 20）',
      desc: '剩 4 人搶 3 獎！第 4 名空手出局，中碼面對大碼全下時壓力極大。',
      stacks: [22, 48, 18, 6],
      payouts: [500, 300, 200],
      heroIdx: 0,
      villainIdx: 1,
      deadPot: 2.5,
      heroPosted: 1.0,
      villainPosted: 0.5,
      handEq: 55,
    },
    {
      id: 'sng6_start',
      label: '⚔️ 6 人決賽桌中期（65 / 35）',
      desc: '6 人都在場，觀察大籌碼與短籌碼的單位籌碼 ICM 折價與溢價。',
      stacks: [25, 42, 30, 20, 18, 15],
      payouts: [650, 350],
      heroIdx: 0,
      villainIdx: 1,
      deadPot: 2.5,
      heroPosted: 1.0,
      villainPosted: 0.5,
      handEq: 52,
    },
  ];

  function renderCalculator(container, opts) {
    if (!container) return;
    opts = opts || {};
    const initPreset = ICM_PRESETS.find((p) => p.id === opts.preset) || ICM_PRESETS[0];

    const state = {
      stacks: (opts.stacks ? opts.stacks.slice() : initPreset.stacks.slice()),
      payouts: (opts.payouts ? opts.payouts.slice() : initPreset.payouts.slice()),
      heroIdx: opts.heroIdx != null ? opts.heroIdx : initPreset.heroIdx,
      villainIdx: opts.villainIdx != null ? opts.villainIdx : initPreset.villainIdx,
      deadPot: opts.deadPot != null ? opts.deadPot : initPreset.deadPot,
      heroPosted: opts.heroPosted != null ? opts.heroPosted : initPreset.heroPosted,
      villainPosted: opts.villainPosted != null ? opts.villainPosted : initPreset.villainPosted,
      handEq: opts.handEq != null ? opts.handEq : initPreset.handEq,
    };

    const seatLabel = (i) => i === 0 ? '你 (P1)' : '對手 P' + (i + 1);

    function draw() {
      const n = state.stacks.length;
      if (state.heroIdx >= n) state.heroIdx = 0;
      if (state.villainIdx >= n || state.villainIdx === state.heroIdx) {
        state.villainIdx = state.heroIdx === 0 ? 1 : 0;
      }

      const res = calculate(state.stacks, state.payouts);
      const avgPerChip = res.totalChips > 0 ? res.totalPool / res.totalChips : 0;
      const bfInfo = n >= 2
        ? bubbleFactor(state.stacks, state.payouts, state.heroIdx, state.villainIdx, {
            deadPot: state.deadPot,
            heroPosted: state.heroPosted,
            villainPosted: state.villainPosted,
          })
        : null;

      const eq01 = Math.max(0, Math.min(1, state.handEq / 100));
      const evDiff = bfInfo ? bfInfo.diffAt(eq01) : 0;
      const callEv = bfInfo ? bfInfo.evCallAt(eq01) : 0;
      const isCallPlusEv = evDiff >= 0;

      const playerRows = res.players.map((pl, idx) => {
        const chipPctStr = (pl.chipPct * 100).toFixed(1) + '%';
        const icmPctStr = (pl.pctOfPool * 100).toFixed(1) + '%';
        const ratio = avgPerChip > 0 ? (pl.icmPerChip / avgPerChip) : 1;
        const premTxt = ratio >= 1.03
          ? '<span class="icm-tag up">溢價 +' + Math.round((ratio - 1) * 100) + '%</span>'
          : ratio <= 0.97
            ? '<span class="icm-tag dn">折價 ' + Math.round((ratio - 1) * 100) + '%</span>'
            : '<span class="icm-tag eq">接近線性</span>';
        return '<tr>' +
          '<td><strong>' + seatLabel(idx) + '</strong></td>' +
          '<td><input type="number" class="inp icm-stk-inp" data-pidx="' + idx + '" value="' + pl.stack + '" min="0" max="999" step="1"> <small>bb</small></td>' +
          '<td>' + chipPctStr + '</td>' +
          '<td><strong>$' + pl.equity.toFixed(1) + '</strong> <small class="muted">(' + icmPctStr + ')</small></td>' +
          '<td>' + premTxt + '</td>' +
        '</tr>';
      }).join('');

      const payoutInputs = state.payouts.map((v, idx) =>
        '<label class="icm-pay-col"><span>第 ' + (idx + 1) + ' 名 ($)</span>' +
        '<input type="number" class="inp icm-pay-inp" data-payidx="' + idx + '" value="' + v + '" min="0" step="50"></label>'
      ).join('');

      const playerOpts = (selectedIdx, excludeIdx) => state.stacks.map((_, idx) =>
        idx === excludeIdx ? '' : '<option value="' + idx + '"' + (idx === selectedIdx ? ' selected' : '') + '>' + seatLabel(idx) + ' (' + state.stacks[idx] + 'bb)</option>'
      ).join('');

      container.innerHTML =
        '<div class="icm-calc-box">' +
          '<div class="icm-head">' +
            '<div><strong>🧮 互動 ICM 獎金權益 ＆ 氣泡係數計算器</strong>' +
            '<span class="muted">Malmuth–Harville 精確模型：即時換算籌碼的真實獎金價值（$EV）與泡沫壓力</span></div>' +
            '<div class="icm-presets">' +
              ICM_PRESETS.map((p) => '<button type="button" class="btn-xs" data-icm-preset="' + p.id + '">' + esc(p.label) + '</button>').join('') +
            '</div>' +
          '</div>' +
          '<div class="icm-ctrl-bar">' +
            '<div class="icm-count-ctrl">' +
              '<span>在場人數：<strong>' + n + ' 人</strong></span>' +
              '<button type="button" class="btn-xs" data-icm-n="-1"' + (n <= 2 ? ' disabled' : '') + '>− 減 1 人</button>' +
              '<button type="button" class="btn-xs" data-icm-n="1"' + (n >= 6 ? ' disabled' : '') + '>+ 加 1 人</button>' +
            '</div>' +
            '<div class="icm-pay-ctrl">' +
              payoutInputs +
              '<button type="button" class="btn-xs" data-icm-pay="-1"' + (state.payouts.length <= 1 ? ' disabled' : '') + '>− 獎金圈</button>' +
              '<button type="button" class="btn-xs" data-icm-pay="1"' + (state.payouts.length >= Math.min(4, n) ? ' disabled' : '') + '>+ 獎金圈</button>' +
            '</div>' +
          '</div>' +
          '<div class="icm-table-wrap">' +
            '<table class="tbl icm-tbl">' +
              '<thead><tr><th>玩家</th><th>籌碼量 (bb)</th><th>籌碼占比</th><th>ICM 獎金價值 ($EV)</th><th>每 bb 價值</th></tr></thead>' +
              '<tbody>' + playerRows + '</tbody>' +
            '</table>' +
          '</div>' +
          (bfInfo ? (
            '<div class="icm-sim">' +
              '<div class="icm-sim-head"><strong>💥 全下對決 $EV 與氣泡係數模擬</strong><span class="muted">比較「跟注全下」與「棄牌保命」的真實獎金差異</span></div>' +
              '<div class="icm-sim-row">' +
                '<label><span>防守方 (Hero)</span><select class="inp sm-inp" id="icmHeroSel">' + playerOpts(state.heroIdx, -1) + '</select></label>' +
                '<label><span>全下方 (Villain)</span><select class="inp sm-inp" id="icmVillSel">' + playerOpts(state.villainIdx, state.heroIdx) + '</select></label>' +
                '<label><span>底池死錢 (盲+Ante)</span><input type="number" class="inp sm-inp" id="icmDeadInp" value="' + state.deadPot + '" min="0" max="20" step="0.5"></label>' +
                '<label><span>Hero 估計勝率：<b>' + state.handEq + '%</b></span><input type="range" id="icmEqRange" min="25" max="80" step="1" value="' + state.handEq + '"></label>' +
              '</div>' +
              '<div class="calc-grid-4 icm-metrics">' +
                '<div class="cmetric"><div class="cm-val">' + bfInfo.bf.toFixed(2) + '</div><div class="cm-lbl">Bubble Factor 氣泡係數</div></div>' +
                '<div class="cmetric"><div class="cm-val">' + (bfInfo.chipReqEquity * 100).toFixed(1) + '%</div><div class="cm-lbl">現金桌 (cEV) 必要勝率</div></div>' +
                '<div class="cmetric ' + (bfInfo.riskPremium > 0.04 ? 'warn' : '') + '"><div class="cm-val">' + (bfInfo.reqEquity * 100).toFixed(1) + '%</div><div class="cm-lbl">ICM 必要勝率 (風險溢價 +' + (Math.max(0, bfInfo.riskPremium) * 100).toFixed(1) + '%)</div></div>' +
                '<div class="cmetric ' + (isCallPlusEv ? 'good' : 'bad') + '"><div class="cm-val">' + (evDiff >= 0 ? '+' : '') + '$' + evDiff.toFixed(1) + '</div><div class="cm-lbl">' + (isCallPlusEv ? '✅ 跟注 +$EV' : '❌ 應棄牌 (跟注 -$EV)') + '</div></div>' +
              '</div>' +
              '<div class="icm-explain muted small">' +
                '棄牌保底 <b>$' + bfInfo.evFold.toFixed(1) + '</b> ｜ 跟注贏翻倍 → <b>$' + bfInfo.evWin.toFixed(1) + '</b> ｜ 跟注輸掉 → <b>$' + bfInfo.evLose.toFixed(1) + '</b> ｜ 以 ' + state.handEq + '% 勝率跟注期望獎金為 <b>$' + callEv.toFixed(1) + '</b>。' +
                (bfInfo.bf >= 1.45 ? ' ⚠️ <strong>高度泡沫壓力（BF ≥ 1.45）</strong>：輸掉出局的代價遠大於翻倍收益，邊緣牌務必收緊！' :
                  bfInfo.bf <= 1.05 ? ' 🟢 <strong>低泡沫壓力</strong>：決策接近籌碼期望值（cEV），可依標準短碼表行動。' :
                  ' 🟡 <strong>中度 ICM 影響</strong>：跟注需比現金桌多約 ' + (Math.max(0, bfInfo.riskPremium) * 100).toFixed(1) + '% 勝率。') +
              '</div>' +
            '</div>'
          ) : '') +
        '</div>';
    }

    if (!container.__icmBound) {
      container.__icmBound = true;
      container.addEventListener('click', (e) => {
        const pre = e.target.closest('[data-icm-preset]');
        if (pre) {
          const p = ICM_PRESETS.find((x) => x.id === pre.getAttribute('data-icm-preset'));
          if (p) {
            state.stacks = p.stacks.slice();
            state.payouts = p.payouts.slice();
            state.heroIdx = p.heroIdx;
            state.villainIdx = p.villainIdx;
            state.deadPot = p.deadPot;
            state.heroPosted = p.heroPosted;
            state.villainPosted = p.villainPosted;
            state.handEq = p.handEq;
            draw();
          }
          return;
        }
        const nBtn = e.target.closest('[data-icm-n]');
        if (nBtn) {
          const delta = parseInt(nBtn.getAttribute('data-icm-n'), 10);
          if (delta > 0 && state.stacks.length < 6) state.stacks.push(15);
          else if (delta < 0 && state.stacks.length > 2) {
            state.stacks.pop();
            if (state.payouts.length > state.stacks.length) state.payouts.pop();
          }
          draw();
          return;
        }
        const pBtn = e.target.closest('[data-icm-pay]');
        if (pBtn) {
          const delta = parseInt(pBtn.getAttribute('data-icm-pay'), 10);
          if (delta > 0 && state.payouts.length < Math.min(4, state.stacks.length)) {
            state.payouts.push(Math.max(100, Math.round((state.payouts[state.payouts.length - 1] || 200) * 0.6)));
          } else if (delta < 0 && state.payouts.length > 1) {
            state.payouts.pop();
          }
          draw();
        }
      });

      container.addEventListener('change', (e) => {
        const t = e.target;
        if (t.classList.contains('icm-stk-inp')) {
          const idx = parseInt(t.getAttribute('data-pidx'), 10);
          state.stacks[idx] = Math.max(0, parseFloat(t.value) || 0);
          draw();
        } else if (t.classList.contains('icm-pay-inp')) {
          const idx = parseInt(t.getAttribute('data-payidx'), 10);
          state.payouts[idx] = Math.max(0, parseFloat(t.value) || 0);
          draw();
        } else if (t.id === 'icmHeroSel') {
          state.heroIdx = parseInt(t.value, 10) || 0;
          if (state.villainIdx === state.heroIdx) state.villainIdx = state.heroIdx === 0 ? 1 : 0;
          draw();
        } else if (t.id === 'icmVillSel') {
          state.villainIdx = parseInt(t.value, 10) || 0;
          draw();
        } else if (t.id === 'icmDeadInp') {
          state.deadPot = Math.max(0, parseFloat(t.value) || 0);
          draw();
        }
      });

      container.addEventListener('input', (e) => {
        if (e.target && e.target.id === 'icmEqRange') {
          state.handEq = parseInt(e.target.value, 10) || 50;
          draw();
        }
      });
    }

    draw();
  }

  GTO.ICM = {
    calculate,
    bubbleFactor,
    renderCalculator,
    PRESETS: ICM_PRESETS,
  };
})();
