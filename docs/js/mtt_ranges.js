/* GTO 撲克學院 — mtt_ranges.js
 * 錦標賽 MTT（6-Max、含 1bb BB Ante）34 組核心翻前 GTO 簡化範圍矩陣。
 * 涵蓋 4 大關鍵籌碼深度：
 *   - 10bb（純 Push / Fold 開推 5 組 ＋ BB 面對全下跟注 5 組 ＝ 10 組）
 *   - 15bb（短碼開池/推擠 5 組 ＋ 3-Bet All-in Re-shove 4 組 ＝ 9 組）
 *   - 20bb（短中碼 2bb 開池 5 組 ＋ 經典 Re-shove 2 組 ＝ 7 組）
 *   - 40bb（中深碼含 Ante 開池 5 組 ＋ 面對開池防守 3 組 ＝ 8 組）
 * 透過 GTO.registerScenarios(..., 'mtt') 註冊至 GTO.SCENARIOS 與 GTO.MTT_SCENARIO_LIST。
 */
(function () {
  'use strict';
  const GTO = (window.GTO = window.GTO || {});
  if (!GTO.registerScenarios) return;

  const MTT_RAW_SCENARIOS = [
    // =========================================================================
    // A. 10bb（含 1bb BB Ante）— 純 Push / Fold 全下開推（5 組）
    // =========================================================================
    {
      id: 'mtt_10_push_utg',
      cat: 'mtt_push',
      stackBb: 10,
      hero: 'UTG',
      villain: null,
      title: '10bb UTG 槍口位全下推擠 (Push)',
      shortTitle: '10bb UTG Push',
      openSize: 'All-in 10bb（含 1bb Ante）',
      primaryAction: 'push',
      secondaryAction: null,
      targetPct: '約 21%',
      hi: '44+, A4s+, K9s+, Q9s+, J9s+, T8s+, 98s, A9o+, KJo+, QJo',
      hiMix: '33, 22, A3s, A2s, K8s, 87s, A8o, KTo',
      summary: '10bb 含 1bb BB Ante 時，底池死錢已有 2.5bb（佔籌碼 25%！）。UTG 面對 5 家直接採 Push/Fold：44+、大部分同花 A、百老匯與 A9o+ 直接全下，搶下盲注與 Ante 就能大幅續命。',
      tips: [
        '10bb 以下千萬不要「開池 2bb 再棄給全下」——把 20% 籌碼丟掉後棄牌是極大 EV 失誤，直接全下才能最大化棄牌率（Fold Equity）。',
        '小對子 22–33 在 UTG 10bb 屬邊緣混合，若是泡沫期（高 ICM 壓力）可直接棄牌；若為 cEV（無 ICM）可推擠。',
        'A9o、KJo 等高牌阻擋對手的跟注範圍（AA/AK/KK/QQ），在 10bb 推擠時價值高於 65s 這類低同花連張。'
      ]
    },
    {
      id: 'mtt_10_push_hj',
      cat: 'mtt_push',
      stackBb: 10,
      hero: 'HJ',
      villain: null,
      title: '10bb HJ 劫持位全下推擠 (Push)',
      shortTitle: '10bb HJ Push',
      openSize: 'All-in 10bb（含 1bb Ante）',
      primaryAction: 'push',
      secondaryAction: null,
      targetPct: '約 27%',
      hi: '33+, A2s+, K7s+, Q8s+, J8s+, T8s+, 98s, 87s, A7o+, KTo+, QTo+, JTo',
      hiMix: '22, K6s, K5s, Q7s, 76s, A5o, A6o, K9o',
      summary: '後方剩 4 位對手，HJ 10bb 含 Ante 推擠範圍擴大至約 27%：所有同花 A、33+、A7o+ 與百老匯非同花（KTo+/QTo+/JTo）皆直接全下施壓。',
      tips: [
        '觀察後方 CO/BTN/盲位籌碼：如果後面坐著泡沫期最怕出局的中籌碼，你的推擠範圍可以再放寬 5–8%。',
        'A5o 比 A6o 具輪子順潛力，在邊緣全下時往往表現略優於 A6o。'
      ]
    },
    {
      id: 'mtt_10_push_co',
      cat: 'mtt_push',
      stackBb: 10,
      hero: 'CO',
      villain: null,
      title: '10bb CO 關煞位全下推擠 (Push)',
      shortTitle: '10bb CO Push',
      openSize: 'All-in 10bb（含 1bb Ante）',
      primaryAction: 'push',
      secondaryAction: null,
      targetPct: '約 36%',
      hi: '22+, A2s+, K4s+, Q6s+, J7s+, T7s+, 97s+, 87s, 76s, A2o+, K9o+, Q9o+, J9o+, T9o',
      hiMix: 'K3s, K2s, Q5s, 65s, 86s, K8o, Q8o',
      summary: '後方僅剩 BTN 與盲位 3 人！CO 10bb 含 Ante 時所有口袋對（22+）與所有 A（A2o+ / A2s+）皆為標準純推擠，積極偷取 2.5bb 死錢。',
      tips: [
        '只要還有 10bb，你仍具足夠「棄牌威懾力」；若拖到剩 5–6bb 才推，大盲賠率太好幾乎必跟，會失去棄牌權益。',
        '所有 Ax 在 CO 10bb 都有強大的 A 阻擋牌效應（減少對手 25% 的 AA/AK/AQ 組合），是純 +EV 推擠牌。'
      ]
    },
    {
      id: 'mtt_10_push_btn',
      cat: 'mtt_push',
      stackBb: 10,
      hero: 'BTN',
      villain: null,
      title: '10bb BTN 按鈕位全下推擠 (Push)',
      shortTitle: '10bb BTN Push',
      openSize: 'All-in 10bb（含 1bb Ante）',
      primaryAction: 'push',
      secondaryAction: null,
      targetPct: '約 49%',
      hi: '22+, A2s+, K2s+, Q2s+, J5s+, T6s+, 96s+, 86s+, 75s+, 65s, 54s, A2o+, K5o+, Q7o+, J8o+, T8o+, 98o',
      hiMix: 'J4s, T5s, 64s, K4o, K3o, Q6o, J7o, 87o',
      summary: '只需要過 SB 與 BB 兩人就能收下 2.5bb 死錢！BTN 10bb 含 Ante 推擠接近半副牌（約 49%）：全部對子、全部 Ax、全部同花 K/Q 與大量中段高牌直接推擠。',
      tips: [
        '許多新手在 BTN 10bb 拿 K6o、Q8o、J9o 覺得牌太弱不敢推，結果被盲注與 Ante 活活磨死。',
        '若你是泡沫期極短碼且旁邊有更短的 2–3bb 快出局，則可策略性收緊等別人先淘汰（ICM Ladder）。'
      ]
    },
    {
      id: 'mtt_10_push_sb',
      cat: 'mtt_push',
      stackBb: 10,
      hero: 'SB',
      villain: null,
      title: '10bb SB 小盲位全下推擠 (Push vs BB)',
      shortTitle: '10bb SB Push',
      openSize: 'All-in 10bb（含 1bb Ante）',
      primaryAction: 'push',
      secondaryAction: null,
      targetPct: '約 68%',
      hi: '22+, A2s+, K2s+, Q2s+, J2s+, T2s+, 94s+, 84s+, 74s+, 63s+, 53s+, 43s, A2o+, K2o+, Q2o+, J4o+, T6o+, 96o+, 86o+, 76o',
      hiMix: '93s, 83s, J3o, J2o, T5o, 95o, 85o, 65o',
      summary: '盲注單挑！SB 已投 0.5bb、只需過 BB 一人即可收下 2.5bb 死錢。10bb 含 Ante 納許推擠高達近 70%，只有最弱的非同花垃圾牌（如 72o、83o、94o）才棄牌！',
      tips: [
        '這是 MTT 短碼最容易漏掉的印鈔點：在 SB 對 BB 單挑時，很多業餘玩家只推 30%，白白把極高期望值的偷盲機會送人。',
        '如果 BB 是極度緊弱或正處於泡沫期害怕出局的中籌碼，SB 10bb 甚至可以用 85%–100% 任意兩張牌全下施壓！'
      ]
    },

    // =========================================================================
    // B. 10bb（含 1bb BB Ante）— BB 面對全下跟注（Call Shove，5 組）
    // =========================================================================
    {
      id: 'mtt_10_call_bb_utg',
      cat: 'mtt_call_shove',
      stackBb: 10,
      hero: 'BB',
      villain: 'UTG',
      title: '10bb BB 面對 UTG 全下跟注 (Call Shove)',
      shortTitle: '10bb BB vs UTG AI',
      openSize: '補跟 9bb 爭奪 21.5bb（含 Ante）',
      primaryAction: 'call',
      secondaryAction: null,
      targetPct: '約 16%',
      hi: '66+, A9s+, KTs+, QJs, ATo+, KQo',
      hiMix: '55, A8s, A7s, K9s, QTs, JTs, A9o',
      summary: 'BB 已投入 1bb 盲注＋1bb Ante，補跟 9bb 爭奪 21.5bb，cEV 必要勝率約 41.9%。但 UTG 10bb 推擠範圍很強（約 21%），因此 BB 仍須守住紀律，以 66+、ATo+、A9s+、KTs+ 為主跟注。',
      tips: [
        '面對前位（UTG）全下時，像 A6o、KJo、QTo 這種容易被對方大牌壓制的非同花牌在 10bb 都是標準棄牌！',
        '若是泡沫期且對面 UTG 覆蓋你，ICM 風險溢價會把跟注線大幅收緊到約 88+/AJs+/AQo+。'
      ]
    },
    {
      id: 'mtt_10_call_bb_hj',
      cat: 'mtt_call_shove',
      stackBb: 10,
      hero: 'BB',
      villain: 'HJ',
      title: '10bb BB 面對 HJ 全下跟注 (Call Shove)',
      shortTitle: '10bb BB vs HJ AI',
      openSize: '補跟 9bb 爭奪 21.5bb（含 Ante）',
      primaryAction: 'call',
      secondaryAction: null,
      targetPct: '約 21%',
      hi: '55+, A7s+, K9s+, QTs+, JTs, A9o+, KJo+, QJo',
      hiMix: '44, A5s, A6s, K8s, Q9s, T9s, A8o, KTo',
      summary: 'HJ 推擠較 UTG 寬（約 27%），BB 憑藉 1bb 盲注＋Ante 的底池賠率，跟注門檻放寬到 55+、A9o+、A7s+、KJo+ 與強同花高牌。',
      tips: [
        '同花高牌（如 K9s、QTs、JTs）面對對手的對子與 Ax 都有不錯的兩高張＋同花勝率，在 42% 必要勝率下常能輕鬆達標。'
      ]
    },
    {
      id: 'mtt_10_call_bb_co',
      cat: 'mtt_call_shove',
      stackBb: 10,
      hero: 'BB',
      villain: 'CO',
      title: '10bb BB 面對 CO 全下跟注 (Call Shove)',
      shortTitle: '10bb BB vs CO AI',
      openSize: '補跟 9bb 爭奪 21.5bb（含 Ante）',
      primaryAction: 'call',
      secondaryAction: null,
      targetPct: '約 29%',
      hi: '44+, A2s+, K7s+, Q9s+, J9s+, T9s, A6o+, KTo+, QTo+, JTo',
      hiMix: '33, 22, K6s, Q8s, J8s, 98s, A5o, K9o',
      summary: 'CO 推擠範圍高達 36%（含所有 Ax 與大量中牌），BB 在好賠率下應放寬至 44+、全部同花 A、A6o+ 與 KTo+/QTo+/JTo 跟注抓偷。',
      tips: [
        '別被 A7o、KTo 看起來「不夠漂亮」嚇到——面對 CO 36% 全下範圍，這些牌的真實勝率都超過 46%，在 cEV 下是明確 +EV 跟注！'
      ]
    },
    {
      id: 'mtt_10_call_bb_btn',
      cat: 'mtt_call_shove',
      stackBb: 10,
      hero: 'BB',
      villain: 'BTN',
      title: '10bb BB 面對 BTN 全下跟注 (Call Shove)',
      shortTitle: '10bb BB vs BTN AI',
      openSize: '補跟 9bb 爭奪 21.5bb（含 Ante）',
      primaryAction: 'call',
      secondaryAction: null,
      targetPct: '約 38%',
      hi: '22+, A2s+, K4s+, Q7s+, J8s+, T8s+, 98s, A2o+, K8o+, Q9o+, J9o+, T9o',
      hiMix: 'K3s, K2s, Q6s, J7s, 87s, K7o, Q8o',
      summary: 'BTN 10bb 推擠接近 50%！BB 面對這麼寬的偷盲範圍，全部口袋對（22+）、全部 Ax（A2o+）與 K8o+/Q9o+ 都達到必要勝率，應果斷跟注。',
      tips: [
        '只要確認對手是真的會按 MTT 寬範圍推擠（而不是只推 JJ+/AK 的超級大緊人），拿 A3o、33、K9o 在 BB 跟注都是長期獲利決策。',
        '若處於泡沫期且對方覆蓋你，請把邊緣牌（22–33、A2o–A5o、K8o、Q9o）收緊棄掉！'
      ]
    },
    {
      id: 'mtt_10_call_bb_sb',
      cat: 'mtt_call_shove',
      stackBb: 10,
      hero: 'BB',
      villain: 'SB',
      title: '10bb BB 面對 SB 全下跟注 (Call Shove)',
      shortTitle: '10bb BB vs SB AI',
      openSize: '補跟 9bb 爭奪 21bb（含 Ante）',
      primaryAction: 'call',
      secondaryAction: null,
      targetPct: '約 48%',
      hi: '22+, A2s+, K2s+, Q2s+, J5s+, T7s+, 97s+, 87s, A2o+, K4o+, Q7o+, J8o+, T8o+, 98o',
      hiMix: 'J4s, T6s, 76s, K3o, K2o, Q6o, J7o',
      summary: 'SB 單挑 10bb 推擠將近 70%，BB 只需約 42.8% 勝率即可回本！因此 BB 跟注範圍接近半副牌：任何對子、任何 A、K4o+、Q7o+ 與全部同花 K/Q 都是標準跟注。',
      tips: [
        '盲注單挑面對 10bb 全下，K5o 或 Q8o 在現金桌看似垃圾，但在這裡對上 68% 範圍竟然是領先方！'
      ]
    },

    // =========================================================================
    // C. 15bb（含 1bb BB Ante）— 短碼開池 / 推擠（5 組）＋ Re-shove（4 組）
    // =========================================================================
    {
      id: 'mtt_15_rfi_utg',
      cat: 'mtt_rfi',
      stackBb: 15,
      hero: 'UTG',
      villain: null,
      title: '15bb UTG 含 Ante 開池策略（2bb / Push）',
      shortTitle: '15bb UTG 開池',
      openSize: '2.0bb 開池（中對/Ax 可直接全下）',
      primaryAction: 'raise',
      secondaryAction: null,
      targetPct: '約 19%',
      hi: '55+, A5s+, K9s+, QTs+, JTs, T9s, ATo+, KQo',
      hiMix: '44, 33, A4s, A3s, A2s, Q9s, J9s, 98s, A9o, KJo',
      summary: '15bb 含 Ante 屬於「可 2bb 開池、也可部分全下」的過渡深度。UTG 範圍比 100bb 略偏向高牌與對子：AA–QQ/AK 用 2bb 誘敵，66–88/ATo/A9s 在現代 Solver 中常直接 15bb 全下保護權益。',
      tips: [
        '15bb 時開池尺度一律縮到最小加注 **2.0bb**（絕不用 2.5bb 或 3bb），保留被 3-Bet 全下時棄掉邊緣牌的籌碼空間。',
        '小同花連張（54s、65s、76s）在 15bb 缺乏隱含賠率，在 UTG 直接棄牌。'
      ]
    },
    {
      id: 'mtt_15_rfi_hj',
      cat: 'mtt_rfi',
      stackBb: 15,
      hero: 'HJ',
      villain: null,
      title: '15bb HJ 含 Ante 開池策略（2bb / Push）',
      shortTitle: '15bb HJ 開池',
      openSize: '2.0bb 開池（含 1bb Ante）',
      primaryAction: 'raise',
      secondaryAction: null,
      targetPct: '約 24%',
      hi: '44+, A2s+, K8s+, Q9s+, J9s+, T9s, 98s, A9o+, KJo+, QJo',
      hiMix: '33, 22, K7s, K6s, Q8s, T8s, 87s, A8o, KTo, QTo',
      summary: '15bb HJ 含 1bb Ante 已有足夠死錢激勵，開池擴展至 24%：所有同花 A、44+、A9o+ 與百老匯皆進場，22–66 與 A9o 也可視桌上對手直接 15bb 全下。',
      tips: [
        '若後方 CO/BTN/BB 都是 15–22bb 愛 Re-shove 的激進牌手，開池前就要先把弱非同花牌（KTo/QTo）收緊，避免一直開池後被迫棄給全下。'
      ]
    },
    {
      id: 'mtt_15_rfi_co',
      cat: 'mtt_rfi',
      stackBb: 15,
      hero: 'CO',
      villain: null,
      title: '15bb CO 含 Ante 開池策略（2bb / Push）',
      shortTitle: '15bb CO 開池',
      openSize: '2.0bb 開池（含 1bb Ante）',
      primaryAction: 'raise',
      secondaryAction: null,
      targetPct: '約 32%',
      hi: '22+, A2s+, K5s+, Q8s+, J8s+, T8s+, 98s, 87s, 76s, A7o+, A5o, KTo+, QTo+, JTo',
      hiMix: 'K4s, K3s, Q7s, J7s, 97s, 65s, A6o, A4o, A3o, K9o, Q9o',
      summary: '15bb CO 含 Ante 開池約 32%，22–77、A7o–ATo 很適合直接全下拒絕後位 Re-shove，其餘強牌（JJ+/AK）與可棄牌邊緣牌（KTo/Q9s）採 2bb 開池。',
      tips: [
        '15bb 時在 CO 拿到 44、55、A8o，直接全下比開池 2bb 被 BTN/BB 3-Bet 全下後陷入兩難簡單且不失 EV。'
      ]
    },
    {
      id: 'mtt_15_rfi_btn',
      cat: 'mtt_rfi',
      stackBb: 15,
      hero: 'BTN',
      villain: null,
      title: '15bb BTN 含 Ante 開池策略（2bb / Push）',
      shortTitle: '15bb BTN 開池',
      openSize: '2.0bb 開池（含 1bb Ante）',
      primaryAction: 'raise',
      secondaryAction: null,
      targetPct: '約 46%',
      hi: '22+, A2s+, K2s+, Q4s+, J6s+, T7s+, 97s+, 86s+, 76s, 65s, 54s, A2o+, K8o+, Q9o+, J9o+, T9o',
      hiMix: 'Q3s, Q2s, J5s, T6s, 96s, 75s, K7o, K6o, Q8o, J8o, 98o',
      summary: 'BTN 15bb 含 Ante 偷盲收益極高（只過盲位兩人即拿 2.5bb），進攻頻率達 46%！全部對子、全部 Ax、全部同花 K 與寬範圍百老匯均可開池或直接全下。',
      tips: [
        '面對 15bb 有效籌碼，用 2bb 開池被 BB 跟注後翻牌底池已有 5.5bb（SPR 僅 2.3），翻牌只要中頂對或強聽牌幾乎就能打光。'
      ]
    },
    {
      id: 'mtt_15_rfi_sb',
      cat: 'mtt_rfi',
      stackBb: 15,
      hero: 'SB',
      villain: null,
      title: '15bb SB 含 Ante 全下推擠 / 進攻（vs BB）',
      shortTitle: '15bb SB Push/Open',
      openSize: 'All-in 15bb（或 Limp/Min-raise 混合）',
      primaryAction: 'push',
      secondaryAction: null,
      targetPct: '約 55%',
      hi: '22+, A2s+, K2s+, Q2s+, J4s+, T6s+, 96s+, 85s+, 75s+, 65s, 54s, A2o+, K4o+, Q7o+, J8o+, T8o+, 98o',
      hiMix: 'J3s, J2s, T5s, 95s, 64s, K3o, K2o, Q6o, J7o, T7o, 87o',
      summary: '15bb SB 對 BB 單挑時，進階 GTO 會混用「平跟溜入（Limp）＋全下（Push）」，但實戰簡化版直接以約 55% 強健推擠範圍全下，就能避免翻後沒位置（OOP）犯錯並高效掠奪 2.5bb 死錢！',
      tips: [
        '15bb SB 單挑是少數進階理論允許 Limp 的情境，但在不熟 Limp-Trapping 結構前，採純 Push/Fold 簡化策略幾乎零 EV 損失且極難被剝削。'
      ]
    },
    {
      id: 'mtt_15_reshove_btn_co',
      cat: 'mtt_reshove',
      stackBb: 15,
      hero: 'BTN',
      villain: 'CO',
      title: '15bb BTN 面對 CO 開池（Re-shove 全下）',
      shortTitle: '15bb BTN vs CO',
      openSize: '面對 2bb → Re-shove 15bb 全下',
      primaryAction: 'reshove',
      secondaryAction: 'call',
      targetPct: 'Re-shove 約 19% / 平跟 4%',
      hi: '55+, A8s+, A5s, A4s, KTs+, QJs, ATo+, KQo',
      hiMix: '44, 33, A7s, A6s, A3s, K9s, QTs, JTs, A9o, KJo',
      call: 'AA, KK',
      callMix: 'QTs, JTs, T9s',
      summary: '15bb 面對 CO 2bb 開池是 MTT 最經典的「Re-shove（再推擠）」印鈔點！底池已有 4.5bb 死錢，你的 15bb 全下能逼迫 CO 棄掉超過一半的開池範圍。55+、ATo+、A8s+、KTs+ 與 A5s/A4s 阻擋牌直接全下！',
      tips: [
        '為什麼 15bb 在 BTN 幾乎不平跟、改以 Re-shove 為主？因為平跟會給 SB/BB 極好賠率擠壓，且翻牌沒中就很難打；全下能立刻拿下 4.5bb（籌碼暴增 30%！）。',
        '偶爾把 AA/KK 放進平跟（慢打設陷阱）能誘使後方盲位以為你很弱而全下擠壓！'
      ]
    },
    {
      id: 'mtt_15_reshove_sb_btn',
      cat: 'mtt_reshove',
      stackBb: 15,
      hero: 'SB',
      villain: 'BTN',
      title: '15bb SB 面對 BTN 開池（Re-shove 全下）',
      shortTitle: '15bb SB vs BTN',
      openSize: '面對 2bb → Re-shove 15bb 全下',
      primaryAction: 'reshove',
      secondaryAction: 'call',
      targetPct: 'Re-shove 約 25% / 平跟 2%',
      hi: '44+, A2s+, K9s+, QTs+, JTs, A9o+, KJo+, QJo',
      hiMix: '33, 22, K8s, Q9s, J9s, T9s, A8o, A7o, KTo',
      call: 'AA, KK',
      callMix: '',
      summary: 'BTN 含 Ante 開池高達 46%！SB 在沒位置（OOP）時放棄平跟，以極具侵略性的 25% 範圍直接 15bb Re-shove 反推：44+、所有同花 A、A9o+、KJo+、QJo 與同花百老匯全推！',
      tips: [
        '別在 SB 15bb 拿 KJo、A9o、66 平跟 BTN 開池——沒位置跟注後翻牌有 2/3 機率落空，直接 Re-shove 把棄牌率變現才是 MTT 正解！'
      ]
    },
    {
      id: 'mtt_15_reshove_bb_co',
      cat: 'mtt_reshove',
      stackBb: 15,
      hero: 'BB',
      villain: 'CO',
      title: '15bb BB 面對 CO 開池（Re-shove ＆ 寬防）',
      shortTitle: '15bb BB vs CO',
      openSize: '補跟 1bb 爭奪 5.5bb / 或 Re-shove 15bb',
      primaryAction: 'reshove',
      secondaryAction: 'call',
      targetPct: 'Re-shove 16% / 跟注 42%',
      hi: '66+, A9s+, A5s, A4s, KJs+, ATo+, KQo',
      hiMix: '55, 44, A8s, A3s, KTs, QJs, A9o, KJo',
      call: '33, 22, A7s, A6s, A2s, K9s, K8s, K7s, K6s, K5s, K4s, K3s, K2s, QTs, Q9s, Q8s, Q7s, Q6s, JTs, J9s, J8s, J7s, T9s, T8s, T7s, 98s, 97s, 87s, 86s, 76s, 75s, 65s, 54s, A8o, A7o, A6o, A5o, KTo, K9o, QJo, QTo, Q9o, JTo, J9o, T9o',
      callMix: 'Q5s, Q4s, J6s, 96s, 64s, 53s, A4o, A3o, K8o, Q8o, J8o, 98o',
      summary: 'BB 已投 1bb 盲注＋1bb Ante，面對 CO 2bb 只需再補 1bb 就能看翻牌搶 5.5bb 底池（賠率僅需 18.2% 勝率！）因此防守高達近 60%：強牌與中對/大 Ax 直接 15bb Re-shove，其餘幾乎全部同花與連接高牌平跟看翻牌！',
      tips: [
        '這是現金桌與錦標賽最大的體感差異之一：現金桌無 Ante 時 BB 面對 2.5bb 棄牌近半，但 MTT 有 1bb Ante 面對 2bb 開池時，BB 補 1bb 賠率好到爆表，過度棄牌會嚴重失血！'
      ]
    },
    {
      id: 'mtt_15_reshove_bb_btn',
      cat: 'mtt_reshove',
      stackBb: 15,
      hero: 'BB',
      villain: 'BTN',
      title: '15bb BB 面對 BTN 開池（Re-shove ＆ 超寬防）',
      shortTitle: '15bb BB vs BTN',
      openSize: '補跟 1bb 爭奪 5.5bb / 或 Re-shove 15bb',
      primaryAction: 'reshove',
      secondaryAction: 'call',
      targetPct: 'Re-shove 22% / 跟注 50%',
      hi: '55+, A7s+, A5s, A4s, A3s, KTs+, QJs, A9o+, KJo+, QJo',
      hiMix: '44, 33, A6s, A2s, K9s, QTs, JTs, A8o, A7o, KTo',
      call: '22, K8s, K7s, K6s, K5s, K4s, K3s, K2s, Q9s, Q8s, Q7s, Q6s, Q5s, Q4s, Q3s, Q2s, J9s, J8s, J7s, J6s, J5s, T9s, T8s, T7s, T6s, 98s, 97s, 96s, 87s, 86s, 76s, 75s, 65s, 64s, 54s, 53s, 43s, A6o, A5o, A4o, A3o, A2o, K9o, K8o, K7o, K6o, QTo, Q9o, Q8o, JTo, J9o, J8o, T9o, T8o, 98o, 87o',
      callMix: 'J4s, J3s, T5s, 85s, 74s, K5o, Q7o, J7o, 97o, 76o',
      summary: '面對 BTN 46% 寬開池＋1bb Ante 的超甜底池賠率，BB 總防守超過 70%！55+、A9o+、KJo+、QJo 與強同花直接 15bb Re-shove 懲罰偷盲，其餘幾乎所有同花牌與非同花高牌/連張都值得補 1bb 看翻牌！',
      tips: [
        '15bb BB 面對 BTN 2bb 開池時，所有同花 K/Q/J9s+ 與任意 Ax 都絕不能棄牌。',
        '翻後底池 5.5bb、後手 13bb（SPR ≈ 2.3），只要擊中任何對子或聽牌就準備積極過牌跟注或過牌全下。'
      ]
    },

    // =========================================================================
    // D. 20bb（含 1bb BB Ante）— 短中碼 2bb 開池（5 組）＋ Re-shove（2 組）
    // =========================================================================
    {
      id: 'mtt_20_rfi_utg',
      cat: 'mtt_rfi',
      stackBb: 20,
      hero: 'UTG',
      villain: null,
      title: '20bb UTG 含 Ante 開池（2.0bb）',
      shortTitle: '20bb UTG 開池',
      openSize: '2.0bb（含 1bb Ante）',
      primaryAction: 'raise',
      secondaryAction: null,
      targetPct: '約 20%',
      hi: '55+, A4s+, K9s+, QTs+, JTs, T9s, 98s, ATo+, KQo',
      hiMix: '44, 33, A3s, A2s, K8s, Q9s, J9s, 87s, A9o, KJo',
      summary: '20bb 是 MTT 中期最常見的標準深度。UTG 採 2.0bb 最小加注，比現金桌 100bb 略寬一點（因有 1bb Ante），但因 20bb 容易被後位 Re-shove，仍以高牌阻擋牌與對子為核心。',
      tips: [
        '20bb 開池一律用 2.0bb（極少數現場鬆桌可用 2.2bb），切忌開到 3bb 讓自己還沒看到翻牌就套池。',
        '開池前先掃描後方有沒有 12–20bb 的短碼，這決定了你被全下時能否接受棄牌。'
      ]
    },
    {
      id: 'mtt_20_rfi_hj',
      cat: 'mtt_rfi',
      stackBb: 20,
      hero: 'HJ',
      villain: null,
      title: '20bb HJ 含 Ante 開池（2.0bb）',
      shortTitle: '20bb HJ 開池',
      openSize: '2.0bb（含 1bb Ante）',
      primaryAction: 'raise',
      secondaryAction: null,
      targetPct: '約 25%',
      hi: '44+, A2s+, K8s+, Q9s+, J9s+, T9s, 98s, 87s, A9o+, KJo+, QJo',
      hiMix: '33, 22, K7s, K6s, Q8s, T8s, 76s, A8o, KTo, QTo',
      summary: '20bb HJ 含 Ante 範圍約 25%：所有同花 A、44+、A9o+、KJo+/QJo 與中高同花連張皆開池 2bb。',
      tips: [
        'A2s–A5s 在 20bb 很適合用來「開池 2bb → 被全下棄牌」，因為手裡有 A 阻擋牌能降低被 Re-shove 的機率。'
      ]
    },
    {
      id: 'mtt_20_rfi_co',
      cat: 'mtt_rfi',
      stackBb: 20,
      hero: 'CO',
      villain: null,
      title: '20bb CO 含 Ante 開池（2.0bb）',
      shortTitle: '20bb CO 開池',
      openSize: '2.0bb（含 1bb Ante）',
      primaryAction: 'raise',
      secondaryAction: null,
      targetPct: '約 33%',
      hi: '22+, A2s+, K5s+, Q8s+, J8s+, T8s+, 98s, 87s, 76s, 65s, A7o+, A5o, KTo+, QTo+, JTo',
      hiMix: 'K4s, K3s, Q7s, J7s, 97s, 86s, 54s, A6o, A4o, K9o, Q9o, J9o',
      summary: '20bb CO 含 Ante 開池達 33%，覆蓋全部對子、全部同花 A、K5s+、A7o+ 與全部百老匯非同花，穩定掠奪 2.5bb 死錢。',
      tips: [
        '在 CO 面對 20bb 全下時，標準跟注線約在 77+、AJs+、AQo+（視對手全下寬度可微調至 66/ATs/AJo）。'
      ]
    },
    {
      id: 'mtt_20_rfi_btn',
      cat: 'mtt_rfi',
      stackBb: 20,
      hero: 'BTN',
      villain: null,
      title: '20bb BTN 含 Ante 開池（2.0bb）',
      shortTitle: '20bb BTN 開池',
      openSize: '2.0bb（含 1bb Ante）',
      primaryAction: 'raise',
      secondaryAction: null,
      targetPct: '約 48%',
      hi: '22+, A2s+, K2s+, Q3s+, J6s+, T6s+, 96s+, 86s+, 75s+, 65s, 54s, A2o+, K8o+, Q9o+, J9o+, T9o',
      hiMix: 'Q2s, J5s, J4s, T5s, 85s, 64s, K7o, K6o, Q8o, J8o, T8o, 98o',
      summary: '20bb BTN 含 Ante 是整桌最重要的籌碼引擎！近半副牌（48%）都能用 2bb 開池施壓盲位，靠位置優勢與死錢持續累積籌碼。',
      tips: [
        '若盲位是極度緊弱或被 ICM 綁住的中籌碼，BTN 20bb 可以放大到 55–65% 幾乎用任何有連結的牌開池偷盲。'
      ]
    },
    {
      id: 'mtt_20_rfi_sb',
      cat: 'mtt_rfi',
      stackBb: 20,
      hero: 'SB',
      villain: null,
      title: '20bb SB 含 Ante 進攻範圍（Min-raise / Limp）',
      shortTitle: '20bb SB 進攻',
      openSize: '2.5bb 開池（簡化版：強牌與偷盲進場）',
      primaryAction: 'raise',
      secondaryAction: null,
      targetPct: '約 47%',
      hi: '22+, A2s+, K2s+, Q4s+, J6s+, T7s+, 97s+, 86s+, 76s, 65s, 54s, A2o+, K7o+, Q9o+, J9o+, T9o',
      hiMix: 'Q3s, Q2s, J5s, T6s, 96s, 75s, K6o, K5o, Q8o, J8o, T8o, 98o',
      summary: '20bb 盲注大戰因有 1bb Ante，SB 進攻頻率約 47%（進階 GTO 會混用 Limp，簡化版統一以 2.5bb 開池，面對 BB Re-shove 用 66+/ATs+/AJo+/KQs 跟注）。',
      tips: [
        '20bb SB 開池尺度建議 2.5bb（比現金桌 3bb 小），降低被 BB 3-Bet 全下時的棄牌損失。'
      ]
    },
    {
      id: 'mtt_20_reshove_sb_btn',
      cat: 'mtt_reshove',
      stackBb: 20,
      hero: 'SB',
      villain: 'BTN',
      title: '20bb SB 面對 BTN 開池（Re-shove 20bb）',
      shortTitle: '20bb SB vs BTN',
      openSize: '面對 2bb → Re-shove 20bb 全下',
      primaryAction: 'reshove',
      secondaryAction: 'call',
      targetPct: 'Re-shove 約 21% / 平跟 4%',
      hi: '55+, A7s+, A5s, A4s, KTs+, QJs, ATo+, KQo',
      hiMix: '44, 33, A6s, A3s, A2s, K9s, QTs, JTs, A9o, KJo',
      call: 'AA, KK, QTs, JTs, T9s',
      callMix: '98s, 87s',
      summary: '20bb 是 Re-shove 的黃金上限！面對 BTN 48% 寬開池，SB 拿 55+、ATo+、A7s+、A5s/A4s 與 KTs+ 直接 20bb 全下反推，把棄牌權益與全額攤牌勝率一次拿滿。',
      tips: [
        '20bb 在 SB 對 BTN 拿 AJo、KQo、77、88 直接 Re-shove，比小額 3-Bet 到 6bb 後陷入尷尬底池乾淨利落得多！'
      ]
    },
    {
      id: 'mtt_20_reshove_bb_btn',
      cat: 'mtt_reshove',
      stackBb: 20,
      hero: 'BB',
      villain: 'BTN',
      title: '20bb BB 面對 BTN 開池（Re-shove ＆ 寬防）',
      shortTitle: '20bb BB vs BTN',
      openSize: '補跟 1bb 爭奪 5.5bb / 或 Re-shove 20bb',
      primaryAction: 'reshove',
      secondaryAction: 'call',
      targetPct: 'Re-shove 17% / 跟注 53%',
      hi: '66+, A9s+, A5s, A4s, KJs+, ATo+, KQo',
      hiMix: '55, 44, A8s, A3s, KTs, QJs, A9o, KJo',
      call: '33, 22, A7s, A6s, A2s, K9s, K8s, K7s, K6s, K5s, K4s, K3s, K2s, QTs, Q9s, Q8s, Q7s, Q6s, Q5s, Q4s, Q3s, Q2s, JTs, J9s, J8s, J7s, J6s, J5s, T9s, T8s, T7s, T6s, 98s, 97s, 96s, 87s, 86s, 76s, 75s, 65s, 64s, 54s, 53s, 43s, A8o, A7o, A6o, A5o, A4o, A3o, A2o, KTo, K9o, K8o, K7o, QJo, QTo, Q9o, Q8o, JTo, J9o, J8o, T9o, T8o, 98o',
      callMix: 'J4s, T5s, 85s, K6o, Q7o, J7o, 87o',
      summary: '20bb BB 面對 BTN 2bb 含 Ante 開池：總防守約 70%！把 66+、ATo+、A9s+、KJs+、A5s/A4s 拿來 20bb Re-shove（或頂級 AA/KK 偶爾小 3-Bet），其餘超寬同花與高牌平跟利用極佳賠率打翻後。',
      tips: [
        '20bb 相比 15bb，Re-shove 範圍從 22% 略收斂至 17%，把更多中段同花連張與小對子放進平跟看翻牌。'
      ]
    },

    // =========================================================================
    // E. 40bb（含 1bb BB Ante）— 中深碼含 Ante 開池（5 組）＋ 面對開池防守（3 組）
    // =========================================================================
    {
      id: 'mtt_40_rfi_utg',
      cat: 'mtt_rfi',
      stackBb: 40,
      hero: 'UTG',
      villain: null,
      title: '40bb UTG 含 Ante 開池（2.1bb）',
      shortTitle: '40bb UTG 開池',
      openSize: '2.1bb（含 1bb Ante）',
      primaryAction: 'raise',
      secondaryAction: null,
      targetPct: '約 21%',
      hi: '44+, A2s+, K9s+, QTs+, JTs, T9s, 98s, ATo+, KQo',
      hiMix: '33, 22, K8s, Q9s, J9s, 87s, 76s, A9o, KJo',
      summary: '40bb 含 1bb Ante 的 MTT 前中期：開池尺度縮小為 2.1bb（比現金桌 2.5bb 便宜）且底池多 1bb 死錢，因此 UTG 開池從現金桌 17% 放寬至約 21%，同花 A 幾乎全開。',
      tips: [
        'MTT 沒有像現金桌那麼高的每手抽水（Rake），加上 1bb BB Ante，翻前開池與平跟範圍都比無前注現金桌明顯寬鬆。'
      ]
    },
    {
      id: 'mtt_40_rfi_hj',
      cat: 'mtt_rfi',
      stackBb: 40,
      hero: 'HJ',
      villain: null,
      title: '40bb HJ 含 Ante 開池（2.1bb）',
      shortTitle: '40bb HJ 開池',
      openSize: '2.1bb（含 1bb Ante）',
      primaryAction: 'raise',
      secondaryAction: null,
      targetPct: '約 26%',
      hi: '33+, A2s+, K7s+, Q9s+, J9s+, T8s+, 98s, 87s, 76s, A9o+, KJo+, QJo',
      hiMix: '22, K6s, K5s, Q8s, J8s, 65s, A8o, KTo, QTo',
      summary: '40bb HJ 含 Ante 開池達 26%，比現金桌 100bb（22%）多納入 33–44、K7s–K8s、T8s 與更多 A9o/KTo 混合。',
      tips: [
        '40bb 是最考驗綜合能力的深度：有足夠籌碼打翻後三條街，但 3-Bet 底池的 SPR 僅約 2.5–3，頂對好踢腳很容易就承諾籌碼。'
      ]
    },
    {
      id: 'mtt_40_rfi_co',
      cat: 'mtt_rfi',
      stackBb: 40,
      hero: 'CO',
      villain: null,
      title: '40bb CO 含 Ante 開池（2.1bb）',
      shortTitle: '40bb CO 開池',
      openSize: '2.1bb（含 1bb Ante）',
      primaryAction: 'raise',
      secondaryAction: null,
      targetPct: '約 35%',
      hi: '22+, A2s+, K4s+, Q7s+, J8s+, T8s+, 97s+, 87s, 76s, 65s, 54s, A7o+, A5o, KTo+, QTo+, JTo',
      hiMix: 'K3s, K2s, Q6s, J7s, T7s, 86s, A6o, A4o, K9o, Q9o, J9o',
      summary: '40bb CO 含 Ante 開池高達 35%：所有對子、所有同花 A、K4s+ 與大量同花連張都能用 2.1bb 穩定施壓。',
      tips: [
        '對比現金桌 CO 開池（約 29%），MTT 含 Ante 多出約 6% 的寬度，主要是因為無每手抽水且死錢多出 1bb。'
      ]
    },
    {
      id: 'mtt_40_rfi_btn',
      cat: 'mtt_rfi',
      stackBb: 40,
      hero: 'BTN',
      villain: null,
      title: '40bb BTN 含 Ante 開池（2.1bb）',
      shortTitle: '40bb BTN 開池',
      openSize: '2.1bb（含 1bb Ante）',
      primaryAction: 'raise',
      secondaryAction: null,
      targetPct: '約 51%',
      hi: '22+, A2s+, K2s+, Q2s+, J5s+, T6s+, 96s+, 85s+, 75s+, 64s+, 54s, A2o+, K7o+, Q8o+, J9o+, T9o, 98o',
      hiMix: 'J4s, J3s, T5s, 95s, 74s, 53s, K6o, K5o, Q7o, J8o, T8o, 87o',
      summary: '40bb BTN 含 Ante 開池突破一半手牌（約 51%）！2.1bb 只需成功偷盲不到 46% 就直接淨賺 2.5bb 死錢，再加上絕佳翻後位置優勢，是 MTT 前中期的核心印鈔位。',
      tips: [
        '若盲位皆為 40bb 深碼且防守很寬，開池後別無腦每手都 C-Bet，選擇有利牌面高頻小注即可。'
      ]
    },
    {
      id: 'mtt_40_rfi_sb',
      cat: 'mtt_rfi',
      stackBb: 40,
      hero: 'SB',
      villain: null,
      title: '40bb SB 含 Ante 開池（2.8bb）',
      shortTitle: '40bb SB 開池',
      openSize: '2.8bb（簡化版 Raise-or-Fold，含 Ante）',
      primaryAction: 'raise',
      secondaryAction: null,
      targetPct: '約 48%',
      hi: '22+, A2s+, K2s+, Q3s+, J6s+, T6s+, 96s+, 86s+, 75s+, 65s, 54s, A2o+, K7o+, Q9o+, J9o+, T9o, 98o',
      hiMix: 'Q2s, J5s, T5s, 95s, 85s, 64s, K6o, K5o, Q8o, J8o, T8o, 87o',
      summary: '40bb 含 Ante 盲注單挑：SB 可用 2.8bb 開池約 48%（進階玩家會在 40bb SB 混入大量平跟 Limp 策略，簡化版先以穩定開池與防守 3-Bet 為主）。',
      tips: [
        '相較現金桌 100bb SB（3bb 開池 42%），MTT 40bb 因無抽水且含 Ante，範圍更寬、尺度略小。'
      ]
    },
    {
      id: 'mtt_40_vsrfi_btn_co',
      cat: 'mtt_vsrfi',
      stackBb: 40,
      hero: 'BTN',
      villain: 'CO',
      title: '40bb BTN 面對 CO 開池（含 Ante）',
      shortTitle: '40bb BTN vs CO',
      openSize: '面對 2.1bb → 3-Bet 6.5bb 或平跟',
      primaryAction: '3bet',
      secondaryAction: 'call',
      targetPct: '3B 11% / 跟注 18%（無抽水平跟大增）',
      hi: 'TT+, AJs+, KQs, A5s, A4s, AKo, AQo',
      hiMix: '99, ATs, KJs, QJs, A3s, AJo, KQo',
      call: '99, 88, 77, 66, 55, 44, 33, 22, ATs, A9s, A8s, A7s, A6s, A3s, A2s, KJs, KTs, K9s, QJs, QTs, Q9s, JTs, J9s, T9s, 98s, 87s, 76s, 65s, AJo, ATo, KQo, KJo, QJo',
      callMix: 'K8s, Q8s, J8s, T8s, 54s, KTo',
      summary: '現金桌因為高抽水，BTN 面對 CO 很少平跟；但 MTT 40bb 無每手抽水又含 1bb Ante，BTN 憑藉位置優勢可以大幅放寬「冷跟（Cold Call）」範圍至約 18%，同時用 TT+/AJs+/AQo+ 搭配 A5s/A4s 進行 6.5bb 3-Bet！',
      tips: [
        '這是現金桌轉戰 MTT 最常見的思維調整：在 MTT 中，有位置平跟（Cold Call）小對子與同花連張不再被抽水吃光利潤，變得非常有利可圖！'
      ]
    },
    {
      id: 'mtt_40_vsrfi_bb_utg',
      cat: 'mtt_vsrfi',
      stackBb: 40,
      hero: 'BB',
      villain: 'UTG',
      title: '40bb BB 防守 UTG 開池（含 Ante）',
      shortTitle: '40bb BB vs UTG',
      openSize: '補跟 1.1bb 爭奪 5.7bb / 3-Bet 8bb',
      primaryAction: '3bet',
      secondaryAction: 'call',
      targetPct: '3B 6% / 跟注 45%',
      hi: 'JJ+, AKs, AQs, A5s, AKo',
      hiMix: 'TT, AJs, KQs, A4s, KJs, AQo',
      call: 'TT, 99, 88, 77, 66, 55, 44, 33, 22, AJs, ATs, A9s, A8s, A7s, A6s, A4s, A3s, A2s, KQs, KJs, KTs, K9s, K8s, K7s, K6s, K5s, QJs, QTs, Q9s, Q8s, Q7s, JTs, J9s, J8s, T9s, T8s, 98s, 97s, 87s, 86s, 76s, 65s, 54s, AQo, AJo, ATo, KQo, KJo, QJo',
      callMix: 'K4s, K3s, Q6s, J7s, T7s, 75s, 64s, A9o, KTo, QTo, JTo',
      summary: 'MTT 40bb BB 面對 UTG 2.1bb 開池，只需補 1.1bb 搶 5.7bb（必要勝率低至 19.3%！）。跟注防守達 45%，包含全部對子、全部同花 A、幾乎全部同花 K/Q 與同花連張，同時用極化 JJ+/AK/AQs/A5s 進行 3-Bet。',
      tips: [
        '對比現金桌 BB vs UTG（跟注約 27%），MTT 含 Ante 的 BB 防守整整寬了將近 20%！'
      ]
    },
    {
      id: 'mtt_40_vsrfi_bb_btn',
      cat: 'mtt_vsrfi',
      stackBb: 40,
      hero: 'BB',
      villain: 'BTN',
      title: '40bb BB 防守 BTN 開池（含 Ante 超寬防）',
      shortTitle: '40bb BB vs BTN',
      openSize: '補跟 1.1bb 爭奪 5.7bb / 3-Bet 8.5bb',
      primaryAction: '3bet',
      secondaryAction: 'call',
      targetPct: '3B 13% / 跟注 60%',
      hi: '99+, ATs+, KJs+, QJs, A5s, A4s, AJo+, KQo',
      hiMix: '88, A9s, A3s, A2s, KTs, QTs, JTs, K9s, ATo, KJo, QJo',
      call: '88, 77, 66, 55, 44, 33, 22, A9s, A8s, A7s, A6s, A3s, A2s, KTs, K9s, K8s, K7s, K6s, K5s, K4s, K3s, K2s, QTs, Q9s, Q8s, Q7s, Q6s, Q5s, Q4s, Q3s, Q2s, JTs, J9s, J8s, J7s, J6s, J5s, J4s, T9s, T8s, T7s, T6s, 98s, 97s, 96s, 87s, 86s, 85s, 76s, 75s, 65s, 64s, 54s, 53s, 43s, ATo, A9o, A8o, A7o, A6o, A5o, A4o, A3o, A2o, KJo, KTo, K9o, K8o, K7o, K6o, QJo, QTo, Q9o, Q8o, JTo, J9o, J8o, T9o, T8o, 98o, 87o',
      callMix: 'J3s, J2s, T5s, 95s, 74s, 63s, K5o, Q7o, J7o, T7o, 97o, 76o',
      summary: 'MTT 最具代表性的「BB 超寬防守」場景！面對 BTN 2.1bb 含 Ante 開池，BB 總防守超過 72%——除了最底層的垃圾非同花（如 72o、83o、94o）之外幾乎全數防守！',
      tips: [
        '別害怕跟注後沒位置很難打：因為你只需付出 1.1bb 就能爭奪 5.7bb，就算翻牌中底對、後門花順也能靠延遲反擊或免費看牌實現足夠權益！',
        '3-Bet 尺度在 40bb 時為 8.5bb（比現金桌 11bb 小），保留翻後操作空間與棄牌給 4-Bet 全下的彈性。'
      ]
    }
  ];

  GTO.registerScenarios(MTT_RAW_SCENARIOS, 'mtt');

  GTO.MTT_STACKS = [
    { bb: 10, label: '10bb', sub: '純 Push / Fold', badge: '短碼推棄' },
    { bb: 15, label: '15bb', sub: '開池 ＆ Re-shove', badge: '短碼反推' },
    { bb: 20, label: '20bb', sub: '2bb 開池 ＆ 3B 全下', badge: '短中碼' },
    { bb: 40, label: '40bb', sub: '含 Ante 深碼開防', badge: '中深碼' },
  ];

  GTO.MTT_CAT_INFO = {
    mtt_push: { icon: '🚀', label: '全下推擠 (Push)', desc: '10bb 含 Ante 前面都棄牌，直接 All-in 還是棄牌？', heroLbl: '③ 你的位置', villLbl: '' },
    mtt_call_shove: { icon: '🛡️', label: '面對全下跟注', desc: '前位直接全下 10bb，大盲該跟注還是棄牌？', heroLbl: '③ 你的位置', villLbl: '④ 誰全下？' },
    mtt_rfi: { icon: '🚀', label: '含 Ante 開池', desc: '前面棄牌到你，有 1bb BB Ante 時怎麼開池？', heroLbl: '③ 你的位置', villLbl: '' },
    mtt_reshove: { icon: '💥', label: '3B 全下 (Re-shove)', desc: '有人開池 2bb，15–20bb 該全下反推、平跟還是棄牌？', heroLbl: '③ 你的位置', villLbl: '④ 誰先開池？' },
    mtt_vsrfi: { icon: '⚔️', label: '含 Ante 面對開池', desc: '40bb 含 Ante 有人開池 2.1bb，3-Bet 還是超寬跟注？', heroLbl: '③ 你的位置', villLbl: '④ 誰先開池？' },
  };
})();
