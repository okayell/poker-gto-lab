#!/usr/bin/env python3
"""Build clean static site into docs/ (for Cloudflare Pages / GitHub Pages / custom domain).

Includes static SEO pre-rendered pages (learn/, glossary/, faq/, sitemap.xml, robots.txt).
"""
from __future__ import annotations

import argparse
import os
import shutil
import sys

TOOLS_DIR = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(TOOLS_DIR)
if TOOLS_DIR not in sys.path:
    sys.path.insert(0, TOOLS_DIR)

import build_seo  # pylint: disable=wrong-import-position

STATIC_DIR = os.path.join(ROOT, "static")
DOCS_DIR = os.path.join(ROOT, "docs")


def main() -> None:
    ap = argparse.ArgumentParser(description="Build static bundle + SEO pre-rendered pages into docs/.")
    ap.add_argument("--base-url", default=None, help="Override canonical siteUrl for SEO sitemap/canonical tags")
    args = ap.parse_args()

    if os.path.exists(DOCS_DIR):
        shutil.rmtree(DOCS_DIR)
    shutil.copytree(STATIC_DIR, DOCS_DIR)
    # Prevent GitHub Pages Jekyll processing
    with open(os.path.join(DOCS_DIR, ".nojekyll"), "w", encoding="utf-8") as f:
        f.write("")
    build_seo.build_seo(out_dir=DOCS_DIR, base_url=args.base_url)
    print(f"Built standalone static + SEO bundle -> {DOCS_DIR}")


if __name__ == "__main__":
    main()
