#!/usr/bin/env python3
"""Static SEO Pre-renderer & Sitemap Generator for GTO 撲克學院（獨立版）.

Reads real data directly from static/js/ via Node.js (zero drift) and emits
crawlable static HTML pages + JSON-LD structured data + sitemap.xml + robots.txt
into docs/ (ready for Cloudflare Pages, GitHub Pages, or any custom domain):

  - docs/learn/index.html + 54 docs/learn/<id>/index.html  (Article JSON-LD)
  - docs/glossary/index.html + 262 docs/glossary/<id>/index.html (DefinedTerm JSON-LD)
  - docs/faq/index.html (83 FAQs + FAQPage JSON-LD for Google Rich Results)
  - docs/sitemap.xml & docs/robots.txt

Usage:
  python3 tools/build_seo.py [--out docs] [--base-url https://happycampushub.com/poker]
"""
from __future__ import annotations

import argparse
import datetime
import html
import json
import os
import re
import subprocess

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
STATIC_JS_DIR = os.path.join(ROOT, "static", "js")
DEFAULT_OUT_DIR = os.path.join(ROOT, "docs")
SITE_NAME = "GTO 撲克學院｜Poker GTO Lab"
DEFAULT_BASE_URL = "https://happycampushub.com/poker"

TAG_RE = re.compile(r"<[^>]+>")
WS_RE = re.compile(r"\s+")
H_TAG_RE = re.compile(r"<h[23][^>]*>(.*?)</h[23]>", re.IGNORECASE | re.DOTALL)
P_TAG_RE = re.compile(r"<p[^>]*>(.*?)</p>", re.IGNORECASE | re.DOTALL)

GLOSSARY_CAT_LABELS = {
    "basics": "基礎規則與動作",
    "position": "位置與桌面結構",
    "preflop": "翻前策略與範圍",
    "postflop": "翻後策略與牌面",
    "math": "機率、賠率與 EV",
    "gto": "GTO 與賽局理論",
    "sizing": "下注尺度與 SPR",
    "exploit": "實戰剝削與玩家類型",
    "mtt": "錦標賽 MTT 與 ICM",
    "mindset": "資金管理與心態",
    "venue": "現場禮儀與賽制",
}

SEO_CSS = """\
:root{--bg:#0b0f14;--card:#131a23;--card2:#18222e;--border:rgba(255,255,255,.1);--text:#edf2f7;--muted:#9aa8b8;--accent:#26b88a;--accent2:#5be2b5;--coral:#f06449;--gold:#f59e0b}
*{box-sizing:border-box;margin:0;padding:0}
body{background:radial-gradient(circle at 85% 0%,rgba(38,184,138,.12),transparent 45%),var(--bg);color:var(--text);font-family:-apple-system,BlinkMacSystemFont,"Noto Sans TC","PingFang TC","Microsoft JhengHei",sans-serif;line-height:1.72;min-height:100vh}
a{color:var(--accent2);text-decoration:none}
a:hover{text-decoration:underline}
.wrap{max-width:860px;margin:0 auto;padding:24px 18px 64px}
.topbar{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:14px 0 22px;border-bottom:1px solid var(--border);margin-bottom:26px;flex-wrap:wrap}
.brand{display:flex;align-items:center;gap:10px;font-weight:800;font-size:18px;color:#fff}
.brand-ic{width:34px;height:34px;border-radius:10px;background:rgba(38,184,138,.16);border:1px solid rgba(38,184,138,.45);display:inline-flex;align-items:center;justify-content:center;color:var(--accent2)}
.top-links{display:flex;gap:14px;font-size:14px;font-weight:600;flex-wrap:wrap}
.crumb{font-size:13px;color:var(--muted);margin-bottom:14px}
.crumb a{color:var(--muted)}
.hero{background:var(--card);border:1px solid var(--border);border-radius:18px;padding:26px 24px;margin-bottom:22px}
.kicker{display:inline-block;background:rgba(38,184,138,.15);border:1px solid rgba(38,184,138,.4);color:var(--accent2);font-size:12px;font-weight:800;padding:4px 12px;border-radius:99px;margin-bottom:12px}
h1{font-size:clamp(24px,4vw,34px);line-height:1.28;color:#fff;margin-bottom:12px}
.lead{color:#cfd9e5;font-size:16px}
.cta-bar{display:flex;gap:12px;flex-wrap:wrap;margin-top:18px}
.btn{display:inline-flex;align-items:center;gap:8px;padding:11px 20px;border-radius:12px;font-weight:800;font-size:15px;border:1px solid var(--border);background:var(--card2);color:#fff}
.btn.primary{background:linear-gradient(135deg,#26b88a,#178a65);border-color:#39d6a4;color:#04150f}
.btn:hover{text-decoration:none;filter:brightness(1.08)}
.card{background:var(--card);border:1px solid var(--border);border-radius:16px;padding:22px 24px;margin-bottom:18px}
.card h2{font-size:19px;color:#fff;margin-bottom:12px}
.card p{margin-bottom:12px;color:#d6e0ec}
.card p:last-child{margin-bottom:0}
.kp-list{list-style:none;display:grid;gap:10px}
.kp-list li{background:var(--card2);border-left:4px solid var(--accent);padding:10px 14px;border-radius:10px;color:#e6eef7}
.analogy{background:rgba(245,158,11,.1);border:1px solid rgba(245,158,11,.35);border-radius:14px;padding:16px 18px;color:#fde68a;margin-bottom:18px}
.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(240px,1fr));gap:12px}
.item-card{display:block;background:var(--card);border:1px solid var(--border);border-radius:14px;padding:14px 16px;color:var(--text)}
.item-card:hover{border-color:rgba(38,184,138,.55);text-decoration:none}
.item-card b{display:block;color:#fff;font-size:15px;margin-bottom:4px}
.item-card small{color:var(--muted);font-size:13px;display:block;line-height:1.45}
.pill-row{display:flex;flex-wrap:wrap;gap:8px;margin-top:8px}
.pill{display:inline-block;background:var(--card2);border:1px solid var(--border);border-radius:99px;padding:5px 12px;font-size:13px;color:#d6e0ec}
.pager{display:flex;justify-content:space-between;gap:12px;margin-top:26px;flex-wrap:wrap}
details.faq-item{background:var(--card);border:1px solid var(--border);border-radius:14px;padding:16px 18px;margin-bottom:10px}
details.faq-item summary{cursor:pointer;font-weight:800;color:#fff;font-size:16px;list-style:none}
details.faq-item p{margin-top:10px;color:#cfd9e5;font-size:15px}
.footer{margin-top:42px;padding-top:20px;border-top:1px solid var(--border);font-size:13px;color:var(--muted);display:flex;justify-content:space-between;flex-wrap:wrap;gap:10px}
"""


def strip_html(raw: str) -> str:
    txt = TAG_RE.sub(" ", raw or "")
    txt = html.unescape(txt)
    return WS_RE.sub(" ", txt).strip()


def truncate(txt: str, max_len: int = 155) -> str:
    if len(txt) <= max_len:
        return txt
    return txt[: max_len - 1].rstrip("，。、； ") + "…"


def load_site_data() -> dict:
    node_code = r"""
const fs = require('fs');
const vm = require('vm');
const path = require('path');
const dir = process.argv[1];
const noop = () => {};
const ctx = {
  window: {},
  console,
  location: { protocol: 'file:', hostname: 'localhost', href: 'file:///' },
  localStorage: { getItem: () => null, setItem: noop, removeItem: noop },
  sessionStorage: { getItem: () => null, setItem: noop },
  document: {
    querySelectorAll: () => [],
    getElementById: () => null,
    addEventListener: noop,
    documentElement: { classList: { add: noop, remove: noop, toggle: noop } },
  },
  addEventListener: noop,
  GTO_STATIC_ONLY: true,
};
ctx.window = ctx;
ctx.globalThis = ctx;
const files = [
  'core.js', 'theory_part1.js', 'theory_part2.js',
  'lessons_beginner.js', 'lessons_core_plus.js',
  'lessons_postflop_plus.js', 'lessons_advanced_plus.js',
  'lesson_meta.js', 'glossary.js', 'glossary_extra.js',
  'faq.js', 'ui.js', 'monetize_config.js'
];
for (const f of files) {
  const fp = path.join(dir, f);
  if (fs.existsSync(fp)) vm.runInNewContext(fs.readFileSync(fp, 'utf8'), ctx);
}
if (ctx.GTO && ctx.GTO.ui && ctx.GTO.ui.prepareContent) {
  ctx.GTO.ui.prepareContent();
}
const out = {
  siteUrl: (ctx.GTO.MONETIZE_CONFIG && ctx.GTO.MONETIZE_CONFIG.siteUrl) || '',
  stages: (ctx.GTO.ui && ctx.GTO.ui.STAGES) || [],
  lessons: (ctx.GTO.THEORY || []).map((l) => ({
    id: l.id,
    title: l.title || '',
    icon: l.icon || '📘',
    stage: l.stage || '',
    level: l.level || 1,
    minutes: l.minutes || 5,
    tldr: l.tldr || '',
    summary: l.summary || '',
    analogy: l.analogy || '',
    keyPoints: Array.isArray(l.keyPoints) ? l.keyPoints : [],
    html: l.html || '',
  })),
  glossary: (ctx.GTO.GLOSSARY || []).map((g) => ({
    id: g.id,
    term: g.term || '',
    zh: g.zh || '',
    aka: Array.isArray(g.aka) ? g.aka : [],
    cat: g.cat || 'basics',
    short: g.short || '',
    def: g.def || '',
    ex: g.ex || '',
    rel: Array.isArray(g.rel) ? g.rel : [],
  })),
  faq: (ctx.GTO.FAQ || []).map((f) => ({
    id: f.id || '',
    cat: f.cat || '',
    q: f.q || '',
    a: f.a || '',
    lesson: f.lesson || '',
  })),
};
process.stdout.write(JSON.stringify(out));
"""
    raw = subprocess.check_output(
        ["node", "-e", node_code, STATIC_JS_DIR],
        text=True,
        timeout=20,
    )
    return json.loads(raw)


def render_shell(
    title: str,
    description: str,
    canonical_url: str,
    body_html: str,
    json_ld: dict | None = None,
    root_rel: str = "../../",
) -> str:
    ld_tag = ""
    if json_ld:
        ld_safe = json.dumps(json_ld, ensure_ascii=False).replace("</", "<\\/")
        ld_tag = f'\n  <script type="application/ld+json">{ld_safe}</script>'
    return f"""<!DOCTYPE html>
<html lang="zh-TW">
<head>
  <meta charset="utf-8">
  <script>(function(){{try{{if(location.hostname==='poker-gto-lab.pages.dev'&&!/[?&]no_redirect=1\\b/.test(location.search||'')){{var p=location.pathname||'/';if(p==='/index.html')p='/';location.replace('https://happycampushub.com/poker'+p+(location.search||'')+(location.hash||''));}}}}catch(_){{}}}})();</script>
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="theme-color" content="#0b0f14">
  <title>{html.escape(title)}</title>
  <meta name="description" content="{html.escape(description)}">
  <link rel="canonical" href="{html.escape(canonical_url)}">
  <meta property="og:type" content="article">
  <meta property="og:site_name" content="{html.escape(SITE_NAME)}">
  <meta property="og:title" content="{html.escape(title)}">
  <meta property="og:description" content="{html.escape(description)}">
  <meta property="og:url" content="{html.escape(canonical_url)}">
  <meta property="og:image" content="{html.escape(DEFAULT_BASE_URL)}/og-cover.jpg">
  <meta property="og:image:width" content="1200">
  <meta property="og:image:height" content="630">
  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:image" content="{html.escape(DEFAULT_BASE_URL)}/og-cover.jpg">
  <style>{SEO_CSS}</style>{ld_tag}
</head>
<body>
  <div class="wrap">
    <header class="topbar">
      <a class="brand" href="{root_rel}#/home"><span class="brand-ic">♠</span><span>GTO 撲克學院</span></a>
      <nav class="top-links" aria-label="快速導覽">
        <a href="{root_rel}learn/">54 堂圖解課</a>
        <a href="{root_rel}glossary/">260+ 術語辭典</a>
        <a href="{root_rel}faq/">新手 FAQ</a>
        <a href="{root_rel}#/ranges">74 組範圍表</a>
        <a href="{root_rel}#/play">6 人 AI 實戰桌</a>
      </nav>
    </header>
    {body_html}
    <footer class="footer">
      <span>♠ GTO 撲克學院（Poker GTO Lab）— 繁體中文德州撲克 GTO 策略與機率教學室</span>
      <span><a href="{root_rel}#/pro">Pro 進階方案</a> · <a href="{root_rel}#/legal/terms">非博弈聲明</a> · <a href="{root_rel}#/legal/privacy">隱私權政策</a></span>
    </footer>
  </div>
</body>
</html>
"""


def write_page(path: str, content: str) -> None:
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, "w", encoding="utf-8") as f:
        f.write(content)


def build_seo(out_dir: str = DEFAULT_OUT_DIR, base_url: str | None = None) -> dict[str, int]:
    data = load_site_data()
    resolved_base = (base_url or data.get("siteUrl") or DEFAULT_BASE_URL).rstrip("/")
    today = datetime.date.today().isoformat()

    lessons = data["lessons"]
    glossary = data["glossary"]
    faqs = data["faq"]
    stage_map = {s["id"]: s for s in data.get("stages", [])}
    glossary_map = {g["id"]: g for g in glossary}

    sitemap_entries: list[tuple[str, str, str]] = [
        (f"{resolved_base}/", "weekly", "1.0"),
        (f"{resolved_base}/learn/", "weekly", "0.9"),
        (f"{resolved_base}/glossary/", "weekly", "0.9"),
        (f"{resolved_base}/faq/", "monthly", "0.85"),
    ]

    # 1. /learn/ directory hub
    learn_sections = []
    for st in data.get("stages", []):
        st_ls = [l for l in lessons if l["stage"] == st["id"]]
        if not st_ls:
            continue
        cards = "".join(
            f'<a class="item-card" href="./{html.escape(l["id"])}/">'
            f'<b>{html.escape(l["icon"])} {html.escape(l["title"])}</b>'
            f'<small>{html.escape(truncate(strip_html(l["tldr"] or l["summary"]), 68))}</small></a>'
            for l in st_ls
        )
        learn_sections.append(
            f'<section class="card"><h2>{html.escape(st.get("icon", "🎓"))} STAGE {st.get("no", "")}｜{html.escape(st["title"])}</h2>'
            f'<div class="grid">{cards}</div></section>'
        )
    learn_hub_body = (
        '<div class="hero">'
        '<span class="kicker">繁體中文系統課程 · 免費入門</span>'
        f'<h1>德州撲克從零到 GTO：{len(lessons)} 堂圖解課程總覽</h1>'
        '<p class="lead">從完全沒玩過的新手村規則，一路學到 6 人桌翻前範圍表、底池賠率、MDF、SPR、翻後 C-Bet 與錦標賽 ICM 決策。</p>'
        '<div class="cta-bar"><a class="btn primary" href="../#/learn">▶ 進入互動學習地圖</a><a class="btn" href="../#/play">♠️ 試玩 6 人 AI 實戰桌</a></div>'
        '</div>'
        + "".join(learn_sections)
    )
    write_page(
        os.path.join(out_dir, "learn", "index.html"),
        render_shell(
            f"德州撲克 {len(lessons)} 堂圖解課程總覽｜{SITE_NAME}",
            f"系統化學習德州撲克與 GTO 策略：共 {len(lessons)} 堂繁體中文圖解課程，涵蓋規則、翻前範圍、底池賠率、翻後策略與 MTT 錦標賽 ICM。",
            f"{resolved_base}/learn/",
            learn_hub_body,
            root_rel="../",
        ),
    )

    # 2. 54 individual /learn/<id>/index.html pages
    for idx, l in enumerate(lessons):
        lid = l["id"]
        st = stage_map.get(l["stage"], {})
        st_title = st.get("title", "德州撲克課程")
        summary_txt = strip_html(l["tldr"] or l["summary"])
        desc = truncate(f"{l['title']}：{summary_txt}", 155)
        canonical = f"{resolved_base}/learn/{lid}/"
        sitemap_entries.append((canonical, "monthly", "0.8"))

        headings = [strip_html(h) for h in H_TAG_RE.findall(l["html"]) if strip_html(h)][:8]
        paras = [strip_html(p) for p in P_TAG_RE.findall(l["html"]) if len(strip_html(p)) >= 18][:6]

        kp_html = ""
        if l["keyPoints"]:
            kp_items = "".join(f"<li>{html.escape(strip_html(k))}</li>" for k in l["keyPoints"][:6])
            kp_html = f'<section class="card"><h2>本課核心重點</h2><ul class="kp-list">{kp_items}</ul></section>'

        analogy_html = (
            f'<div class="analogy"><strong>💡 白話比喻：</strong>{html.escape(strip_html(l["analogy"]))}</div>'
            if l["analogy"] else ""
        )

        outline_html = ""
        if headings or paras:
            h_pills = "".join(f'<span class="pill">{html.escape(h)}</span>' for h in headings)
            p_blocks = "".join(f"<p>{html.escape(p)}</p>" for p in paras)
            outline_html = (
                '<section class="card"><h2>課程精華導讀</h2>'
                + (f'<div class="pill-row" style="margin-bottom:14px">{h_pills}</div>' if h_pills else "")
                + p_blocks
                + '</section>'
            )

        prev_link = (
            f'<a class="btn" href="../{html.escape(lessons[idx - 1]["id"])}/">← 上一課：{html.escape(lessons[idx - 1]["title"])}</a>'
            if idx > 0 else "<span></span>"
        )
        next_link = (
            f'<a class="btn" href="../{html.escape(lessons[idx + 1]["id"])}/">下一課：{html.escape(lessons[idx + 1]["title"])} →</a>'
            if idx + 1 < len(lessons) else "<span></span>"
        )

        body = (
            f'<div class="crumb"><a href="../../#/home">首頁</a> / <a href="../">圖解課程</a> / {html.escape(st_title)}</div>'
            '<article class="hero">'
            f'<span class="kicker">{html.escape(st_title)} · 約 {l["minutes"]} 分鐘</span>'
            f'<h1>{html.escape(l["icon"])} {html.escape(l["title"])}</h1>'
            f'<p class="lead">{html.escape(summary_txt)}</p>'
            f'<div class="cta-bar">'
            f'<a class="btn primary" href="../../#/learn/{html.escape(lid)}">▶ 在互動課室讀完整圖解＋隨堂測驗</a>'
            f'<a class="btn" href="../../#/quiz?topic={html.escape(lid)}">🎯 刷本課練習題</a>'
            f'</div></article>'
            + analogy_html + kp_html + outline_html
            + f'<nav class="pager">{prev_link}{next_link}</nav>'
        )
        ld = {
            "@context": "https://schema.org",
            "@type": "Article",
            "headline": l["title"],
            "description": desc,
            "inLanguage": "zh-TW",
            "mainEntityOfPage": canonical,
            "author": {"@type": "Organization", "name": SITE_NAME},
            "publisher": {"@type": "Organization", "name": SITE_NAME},
            "dateModified": today,
        }
        write_page(
            os.path.join(out_dir, "learn", lid, "index.html"),
            render_shell(f"{l['title']}｜德州撲克圖解課｜{SITE_NAME}", desc, canonical, body, ld, root_rel="../../"),
        )

    # 3. /glossary/ directory hub + 262 individual term pages
    cats_grouped: dict[str, list[dict]] = {}
    for g in glossary:
        cats_grouped.setdefault(g["cat"], []).append(g)

    gl_sections = []
    for cat_id, items in cats_grouped.items():
        cat_label = GLOSSARY_CAT_LABELS.get(cat_id, cat_id)
        cards = "".join(
            f'<a class="item-card" href="./{html.escape(g["id"])}/">'
            f'<b>{html.escape(g["term"])}' + (f'（{html.escape(g["zh"])}）' if g["zh"] else "") + '</b>'
            f'<small>{html.escape(truncate(strip_html(g["short"] or g["def"]), 60))}</small></a>'
            for g in items
        )
        gl_sections.append(f'<section class="card"><h2>{html.escape(cat_label)}（{len(items)}）</h2><div class="grid">{cards}</div></section>')

    gl_hub_body = (
        '<div class="hero">'
        '<span class="kicker">繁體中文德州撲克百科</span>'
        f'<h1>德州撲克與 GTO 術語辭典（共 {len(glossary)} 條）</h1>'
        '<p class="lead">收錄 C-Bet、MDF、SPR、ICM、3-Bet、阻擋牌（Blocker）、底池賠率、剝削策略等完整實戰名詞與舉例。</p>'
        '<div class="cta-bar"><a class="btn primary" href="../#/wiki/glossary">🔍 開啟互動搜尋與閃卡背誦</a></div>'
        '</div>'
        + "".join(gl_sections)
    )
    write_page(
        os.path.join(out_dir, "glossary", "index.html"),
        render_shell(
            f"德州撲克術語辭典（{len(glossary)} 條 GTO 與實戰名詞）｜{SITE_NAME}",
            f"完整收錄 {len(glossary)} 個德州撲克與 GTO 核心術語解釋與實戰範例，支援繁體中文快速查詢。",
            f"{resolved_base}/glossary/",
            gl_hub_body,
            root_rel="../",
        ),
    )

    for g in glossary:
        gid = g["id"]
        label = f"{g['term']}（{g['zh']}）" if g["zh"] else g["term"]
        short_txt = strip_html(g["short"] or g["def"])
        def_txt = strip_html(g["def"])
        ex_txt = strip_html(g["ex"])
        desc = truncate(f"{label} 是什麼？{short_txt}", 155)
        canonical = f"{resolved_base}/glossary/{gid}/"
        sitemap_entries.append((canonical, "monthly", "0.7"))

        rel_links = "".join(
            f'<a class="pill" href="../{html.escape(rid)}/">{html.escape(glossary_map[rid]["term"])}</a>'
            for rid in g["rel"] if rid in glossary_map
        )
        aka_html = (
            f'<p style="color:#9aa8b8;font-size:14px;margin-top:8px">別稱：{"、".join(html.escape(a) for a in g["aka"])}</p>'
            if g["aka"] else ""
        )
        body = (
            f'<div class="crumb"><a href="../../#/home">首頁</a> / <a href="../">術語辭典</a> / {html.escape(GLOSSARY_CAT_LABELS.get(g["cat"], g["cat"]))}</div>'
            '<article class="hero">'
            f'<span class="kicker">德州撲克術語百科 · {html.escape(GLOSSARY_CAT_LABELS.get(g["cat"], g["cat"]))}</span>'
            f'<h1>{html.escape(label)} 是什麼？</h1>'
            f'<p class="lead">{html.escape(short_txt)}</p>'
            + aka_html
            + f'<div class="cta-bar"><a class="btn primary" href="../../#/wiki/glossary/{html.escape(gid)}">📖 在互動百科開啟（含閃卡測驗）</a><a class="btn" href="../../#/play">♠️ 上 6 人 AI 桌實戰</a></div>'
            + '</article>'
            + f'<section class="card"><h2>完整定義與實戰意義</h2><p>{html.escape(def_txt)}</p></section>'
            + (f'<section class="card"><h2>實戰舉例</h2><p>{html.escape(ex_txt)}</p></section>' if ex_txt else "")
            + (f'<section class="card"><h2>相關延伸術語</h2><div class="pill-row">{rel_links}</div></section>' if rel_links else "")
        )
        ld = {
            "@context": "https://schema.org",
            "@type": "DefinedTerm",
            "name": label,
            "description": def_txt or short_txt,
            "inDefinedTermSet": f"{resolved_base}/glossary/",
            "url": canonical,
        }
        write_page(
            os.path.join(out_dir, "glossary", gid, "index.html"),
            render_shell(f"{label} 是什麼？德州撲克術語解析｜{SITE_NAME}", desc, canonical, body, ld, root_rel="../../"),
        )

    # 4. /faq/index.html with FAQPage JSON-LD
    faq_blocks = []
    faq_ld_entities = []
    for f in faqs:
        q_txt = strip_html(f["q"])
        a_txt = strip_html(f["a"])
        faq_blocks.append(
            f'<details class="faq-item" open><summary>Q：{html.escape(q_txt)}</summary><p>{html.escape(a_txt)}</p></details>'
        )
        faq_ld_entities.append({
            "@type": "Question",
            "name": q_txt,
            "acceptedAnswer": {"@type": "Answer", "text": a_txt},
        })
    faq_body = (
        '<div class="hero">'
        '<span class="kicker">新手常見問題總整理</span>'
        f'<h1>德州撲克與 GTO 常見問題 FAQ（共 {len(faqs)} 題）</h1>'
        '<p class="lead">整理新手最常問的規則、籌碼、底池賠率、位置、GTO 範圍表與現場禮儀解答。</p>'
        '<div class="cta-bar"><a class="btn primary" href="../#/wiki/faq">🔍 在互動網站分類篩選 FAQ</a></div>'
        '</div>'
        + "".join(faq_blocks)
    )
    faq_ld = {
        "@context": "https://schema.org",
        "@type": "FAQPage",
        "mainEntity": faq_ld_entities,
    }
    write_page(
        os.path.join(out_dir, "faq", "index.html"),
        render_shell(
            f"德州撲克新手 FAQ（{len(faqs)} 題常見問題解析）｜{SITE_NAME}",
            f"收錄 {len(faqs)} 題德州撲克新手與 GTO 常見問題白話解答：規則、賠率、範圍表、線下禮儀與練習方式一次搞懂。",
            f"{resolved_base}/faq/",
            faq_body,
            faq_ld,
            root_rel="../",
        ),
    )

    # 5. sitemap.xml & robots.txt
    url_xml = "\n".join(
        f"  <url><loc>{html.escape(u)}</loc><lastmod>{today}</lastmod><changefreq>{freq}</changefreq><priority>{prio}</priority></url>"
        for u, freq, prio in sitemap_entries
    )
    sitemap_xml = (
        '<?xml version="1.0" encoding="UTF-8"?>\n'
        '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'
        f"{url_xml}\n"
        "</urlset>\n"
    )
    write_page(os.path.join(out_dir, "sitemap.xml"), sitemap_xml)
    write_page(
        os.path.join(out_dir, "robots.txt"),
        f"User-agent: *\nAllow: /\n\nSitemap: {resolved_base}/sitemap.xml\n",
    )

    stats = {
        "lessons": len(lessons),
        "glossary": len(glossary),
        "faqs": len(faqs),
        "sitemap_urls": len(sitemap_entries),
    }
    print(
        f"✅ SEO pre-render complete ({resolved_base}): "
        f"{stats['lessons']} lessons + {stats['glossary']} glossary + 1 FAQ ({stats['faqs']} Qs) "
        f"-> {stats['sitemap_urls']} URLs in sitemap.xml"
    )
    return stats


def main() -> int:
    ap = argparse.ArgumentParser(description="Pre-render static SEO pages & sitemap.xml for GTO 撲克學院.")
    ap.add_argument("--out", default=DEFAULT_OUT_DIR, help="Output directory (default: docs/)")
    ap.add_argument("--base-url", default=None, help="Canonical site origin (e.g. https://pokerlab.tw)")
    args = ap.parse_args()
    build_seo(out_dir=args.out, base_url=args.base_url)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
