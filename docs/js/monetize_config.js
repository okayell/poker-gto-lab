/**
 * GTO 撲克學院（獨立版）— 網域、分析追蹤（GA4 / Clarity）、Freemium Pro 方案與 Supabase 設定檔
 *
 * 【上線與開啟收費只要改這個檔案！】
 * 1. siteUrl：綁定獨立網域後改為 'https://你的網域.tw'，執行 build_github_pages.py 會自動同步所有 SEO canonical 與 sitemap.xml。
 * 2. supabase：至 https://supabase.com 建立免費專案後，貼上 Project URL 與 anon public key，並執行 supabase/schema.sql。
 * 3. pro.gateEnabled：設定好 Supabase 與付款連結後，改成 true 即正式啟用 Freemium 鎖定（開發測試可在網址加 ?pro_gate=1 預覽）。
 * 4. 改完後跑 `python3 tools/build_github_pages.py` 驗證並部署即可生效！
 */
(function () {
  'use strict';
  const GTO = (window.GTO = window.GTO || {});

  GTO.MONETIZE_CONFIG = {
    // ── 0. 正式網站網域（供 SEO 預渲染 canonical 與 sitemap.xml 使用）──
    siteUrl: 'https://happycampushub.com/poker',

    // ── 1. Google Analytics 4 追蹤碼（留空或保留 G-XXXXXXXXXX 時不載入）──
    ga4MeasurementId: 'G-B8GN60K9V5',

    // ── 1b. Microsoft Clarity 熱圖與操作錄影（免費；留空時不載入）──
    clarityProjectId: '',

    // ── 1c. Supabase 帳號登入與雲端進度同步（留空時自動維持純本機模式，零報錯）──
    supabase: {
      url: 'https://iquqalutsrdguuzafupk.supabase.co',
      anonKey: 'sb_publishable_Az6mJt8DTdjxkZOOckdkTw_lFs-Cj59',
      googleLoginEnabled: true, // 已於 Supabase Authentication -> Providers 啟用 Google OAuth
    },

    // ── 1d. Freemium Pro 鎖定規格與金流設定 ──
    pro: {
      // false = 鋪路期（全站先開放使用，#/pro 頁面可預覽方案；網址加 ?pro_gate=1 可隨時預覽鎖定畫面）
      // true  = 正式啟用 Freemium 鎖定（新手村/基礎課/8組核心範圍表/術語/FAQ/計算機/每日限量練習永遠免費）
      gateEnabled: true,
      freeStages: ['beginner', 'basics'],
      freeScenarioIds: ['rfi_utg', 'rfi_hj', 'rfi_co', 'rfi_btn', 'rfi_sb', 'vsrfi_sb_btn', 'vsrfi_bb_btn', 'vsrfi_btn_utg'],
      dailyFreeQuizLimit: 15,
      dailyFreeArenaHands: 10,
      earlyBirdCoupon: 'EARLYBIRD',
      // 台灣金流（Portaly 創始早鳥 1 年通行證 / 兌換序號模式）
      portalyProUrl: 'https://portaly.cc/pokergtolab/product/ym2CjKatJWNufS8B5X3z',
      // 全球信用卡訂閱（Lemon Squeezy Checkout URL；系統會自動附帶 user_id 與 email 供 Webhook 自動開通）
      lemonMonthlyUrl: '',
      lemonYearlyUrl: '',
      lemonCustomerPortalUrl: '',
      plans: [
        {
          id: 'pro_earlybird_1y',
          provider: 'portaly',
          badge: '🔥 創始早鳥・現省 NT$500',
          tone: 'mint',
          title: 'Pro 創始早鳥 1 年通行證（Portaly 台灣金流）',
          price: 'NT$ 990',
          period: '/ 365 天（平均 NT$ 82.5/月・不自動續扣）',
          desc: '支援台灣信用卡與簽帳金融卡（Visa / Mastercard / JCB，平台代開電子發票）。一次付費、不綁卡、到期絕不自動扣款；付款後收到專屬兌換碼，於本站輸入立即解鎖 365 天全站 Pro 功能！（無信用卡者可私訊 IG @pokergtolab 轉帳開通）',
          cta: '透過 Portaly 搶早鳥 1 年通行證 →',
        },
        {
          id: 'pro_monthly',
          provider: 'lemon_monthly',
          badge: '彈性月付',
          tone: 'cobalt',
          title: 'Pro 月費訂閱（Lemon Squeezy）',
          price: 'NT$ 199',
          period: '/ 月・隨時一鍵取消',
          desc: '支援全球信用卡與 Apple Pay，自動處理稅務與發票。付款完成後系統透過 Webhook 10 秒內自動開通你的雲端 Pro 帳號。',
          cta: '訂閱 Pro 月費方案 →',
        },
        {
          id: 'pro_yearly',
          provider: 'lemon_yearly',
          badge: '省 37%・進階首選',
          tone: 'gold',
          title: 'Pro 年費訂閱（Lemon Squeezy）',
          price: 'NT$ 1,490',
          period: '/ 年（平均 NT$ 124/月）',
          desc: '解鎖全部 54 堂課、74 組現金桌＋MTT 範圍表、無限 6 人 AI 實戰桌與跨裝置雲端同步，適合長期備戰現金桌與錦標賽玩家。',
          cta: '訂閱 Pro 年費方案 →',
        },
      ],
    },

    // ── 2. 你的 IG / YouTube 頻道連結 ──
    social: {
      igHandle: '@pokergtolab',
      igUrl: 'https://www.instagram.com/pokergtolab/',
      youtubeUrl: 'https://www.youtube.com/@pokergtolab',
      portalyHomeUrl: 'https://portaly.cc/pokergtolab',
      contactEmail: 'pokergtolab.tw@gmail.com',
    },

    // ── 2b. 營運團隊與稅籍揭露設定 ──
    business: {
      operatorLabel: 'GTO 撲克學院（Poker GTO Lab）獨立開發團隊',
      businessName: '',
      taxId: '',
      lastUpdated: '2026-12-15',
    },

    // ── 3. Portaly 數位商品與贊助（台灣支援信用卡與簽帳金融卡 Visa / Mastercard / JCB）──
    products: [
      {
        id: 'pack_postflop_cards',
        badge: '熱銷數位手冊',
        tone: 'mint',
        title: '《翻後決策 30 招》暗黑圖解隨身卡 PDF',
        price: 'NT$ 390',
        desc: '把 IG 短影音最受歡迎的 30 支翻後觀念整理成手機高清圖解卡（JJ 高張面、AK 乾燥面 C-bet、Set 快慢打、阻擋張檢核表），上桌前 3 分鐘快速複習。',
        cta: '前往 Portaly 查看詳情 →',
        url: 'https://portaly.cc/pokergtolab/product/WwvCQQgIc04HyWfbuMVu',
      },
      {
        id: 'tip_coffee',
        badge: '支持學院營運',
        tone: 'gold',
        title: '請站長喝杯咖啡・支持學院持續更新',
        price: '隨喜贊助',
        desc: '本網站基礎課程、術語百科與每日模擬練習永久免費開放、無彈窗廣告。如果這個工具曾幫你省下一個 Buy-in，歡迎小額贊助支持主機與開發！',
        cta: '透過 Portaly 小額贊助 →',
        url: 'https://portaly.cc/pokergtolab/support',
      },
    ],

    // ── 4. 合法競技撲克訓練軟體聯盟推薦（純學習工具 SaaS，非博弈／真錢平台）──
    affiliates: [
      {
        id: 'aff_gtowizard',
        tag: '進階 Solver 首選',
        name: 'GTO Wizard',
        desc: '全球職業牌手最常用的雲端 GTO 資料庫與手牌自動分析工具。適合在本站練熟基礎後，進一步研究複雜翻後轉牌／河牌樹與自訂 AI 訓練。',
        benefit: '透過推薦連結註冊可享首月方案優惠',
        cta: '前往 GTO Wizard →',
        url: 'https://gtowizard.com/',
      },
      {
        id: 'aff_hand2note',
        tag: '牌局覆盤 / HUD',
        name: 'Hand2Note',
        desc: '高效能牌局紀錄資料庫與進階範圍分析工具，幫你長期統計自己的 VPIP / PFR / 3-Bet 與各位置真實盈虧曲線。',
        benefit: '支援免費入門版；首購輸入專屬優惠碼 GTOLAB 再享 9 折（10% OFF）',
        cta: '前往 Hand2Note（優惠碼 GTOLAB）→',
        url: 'https://hand2note.com?rid=90918',
      },
      {
        id: 'aff_pt4',
        tag: '經典數據追蹤',
        name: 'PokerTracker 4',
        desc: '老牌穩定的手牌紀錄管理與漏洞追蹤軟體（LeakTracker），一次性買斷制，適合系統化檢視數萬手樣本的長期表現。',
        benefit: '提供 14 天免費完整試用',
        cta: '了解 PokerTracker 4 →',
        url: 'https://www.pokertracker.com/',
      },
    ],
  };
})();
