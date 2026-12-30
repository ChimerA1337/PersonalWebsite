#!/usr/bin/env python3
"""Static verification tests for timsergelstam.dev (PersonalWebsite).

Stdlib only. Run from the repo root:

    python3 tests/test_site.py

Exits 0 if all tests pass, 1 on any regression.
"""
import os
import re
import sys
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import urlparse

BASE = Path(__file__).resolve().parent.parent
# one page: home, about, games, leaderboard and projects are sections of
# index.html, reached at clean paths (/about ...) via _redirects 200 rewrites
PAGES = ["index.html"]
LINK_PAGES = PAGES + ["cv.html", "tetorisu/index.html"]
BALANCE_HTML = PAGES + ["cv.html", "tetorisu/index.html", "tetorisu/out/tetorisu.html"]
EXPECTED_ACTIVE = {"index.html": "home"}
NAV_LABELS = ["home", "about", "games", "leaderboard", "projects"]
SECTION_ROUTES = {"home": "/", "about": "/about", "games": "/games",
                  "leaderboard": "/leaderboard", "projects": "/projects"}
OLD_PAGES = ["about.html", "games.html", "leaderboard.html", "projects.html"]
# (host, required path prefix); external links must match one of these
WHITELIST = [("github.com", "/ChimerA1337"), ("sillyrepo.timsergelstam.dev", ""),
             ("www.youtube.com", "/embed/"), ("www.linkedin.com", "/in/"),
             ("profile.indeed.com", ""), ("timsergelstam.dev", ""),
             ("fonts.googleapis.com", ""), ("fonts.gstatic.com", "")]

RESULTS = []


def check(name, ok, detail=""):
    RESULTS.append((name, bool(ok), detail))
    print(("PASS " if ok else "FAIL ") + name + ((" -- " + detail) if detail else ""))


# ---------------------------------------------------------------- css parsing

def load_css():
    raw = (BASE / "style.css").read_text(encoding="utf-8")
    no_comments = re.sub(r"/\*.*?\*/", "", raw, flags=re.S)
    rules = []  # (order, [selectors], {prop: value})
    for i, m in enumerate(re.finditer(r"([^{}]+)\{([^{}]*)\}", no_comments)):
        sels = [s.strip() for s in m.group(1).split(",") if s.strip()]
        decls = {}
        for part in m.group(2).split(";"):
            if ":" in part:
                k, v = part.split(":", 1)
                decls[k.strip().lower()] = v.strip()
        rules.append((i, sels, decls))
    return raw, no_comments, rules


def find_rules(rules, pred):
    return [(sels, d) for _, sels, d in rules if pred(sels)]


def to_px(value, rem=16.0):
    """Parse a CSS length to px. Returns None if not a simple length."""
    if value is None:
        return None
    v = value.strip().lower()
    if v in ("0", "auto", "none"):
        return 0.0 if v == "0" else None
    m = re.fullmatch(r"([\d.]+)(px|rem|em)", v)
    if not m:
        return None
    n = float(m.group(1))
    unit = m.group(2)
    return n * (rem if unit in ("rem", "em") else 1.0)


def padding_vertical(decls):
    """Vertical padding in px from a padding shorthand, or None."""
    p = decls.get("padding")
    if not p:
        return None
    parts = p.split()
    px = [to_px(x) for x in parts]
    if any(x is None for x in px):
        return None
    if len(px) == 1:
        v = h = px[0]
    elif len(px) == 2:
        v, h = px
    elif len(px) == 3:
        v, h = px[0], px[1]
    else:
        v, h = px[0], px[2]
    return v


def flex_grow(decls):
    """Flex-grow from flex shorthand or flex-grow prop. None if unset."""
    if "flex-grow" in decls:
        try:
            return float(decls["flex-grow"].split()[0])
        except ValueError:
            return None
    if "flex" in decls:
        tok = decls["flex"].split()
        if tok and tok[0] == "none":
            return 0.0
        try:
            return float(tok[0])
        except ValueError:
            return None
    return None


# ------------------------------------------------------------------- the tests

def test_tag_stretch_guard(rules):
    """The reported bug: .game-tags is display:flex with default
    align-items:stretch, so the span pills stretch into tall ovals.
    Require an explicit safeguard."""
    container = find_rules(rules, lambda sels: ".game-tags" in sels)
    span_rules = find_rules(rules, lambda sels: any(
        s == ".game-tags span" or s.endswith(".game-tags span") for s in sels))
    if not container:
        check("TAG-STRETCH GUARD (align safeguard)", False, ".game-tags rule not found")
        return
    decls = container[0][1]
    has_flex = decls.get("display", "").lower() == "flex"

    safeguard = False
    if decls.get("align-items", "").lower() in ("flex-start", "center"):
        safeguard = True
    for _, sd in span_rules:
        if sd.get("align-self", "").lower() in ("flex-start", "center"):
            safeguard = True
        if sd.get("display", "").lower() in ("inline-block", "inline-flex"):
            safeguard = True

    grow = flex_grow(decls)
    no_grow = grow in (None, 0.0)
    fixed_height = decls.get("height") not in (None, "auto")

    ok = has_flex and safeguard and no_grow and not fixed_height
    detail = (f"display:flex={has_flex}, align safeguard={safeguard}, "
              f"flex-grow={grow}, fixed height={fixed_height}")
    check("TAG-STRETCH GUARD (align safeguard)", ok, detail)


def test_tag_stretch_flex_override(rules):
    """Deeper cause: .game-card p { flex: 1 } has specificity (0,1,1) and
    beats .game-tags (0,1,0), so the tags <p> itself grows and stretches."""
    bad = []
    for sels, d in find_rules(rules, lambda sels: ".game-card p" in sels):
        g = flex_grow(d)
        if g and g > 0:
            bad.append(f".game-card p flex-grow={g}")
    check("TAG-STRETCH GUARD (no flex-grow override on .game-card p)",
          not bad, "; ".join(bad) if bad else "no override")


def test_sizing(rules):
    body = find_rules(rules, lambda sels: "body" in sels)
    body_d = body[0][1] if body else {}
    body_fs = to_px(body_d.get("font-size"))
    check("SIZING body font-size 14-18px", body_fs is not None and 14 <= body_fs <= 18,
          f"body font-size={body_d.get('font-size')}")

    lh = body_d.get("line-height", "1.6")
    try:
        lh_n = float(lh)
    except ValueError:
        lh_n = to_px(lh) or 16.0

    btn_rules = find_rules(rules, lambda sels: ".btn" in sels)
    btn_d = next((d for s, d in btn_rules if s == [".btn"]), {})
    border_px = 0.0
    m = re.match(r"([\d.]+)px", btn_d.get("border", ""))
    if m:
        border_px = float(m.group(1))

    worst = None
    for sels, d in btn_rules:
        pad = padding_vertical(d) or padding_vertical(btn_d) or 0.0
        fs = to_px(d.get("font-size")) or body_fs or 16.0
        line = fs * lh_n if lh_n < 10 else lh_n  # unitless vs px line-height
        h = 2 * pad + line + 2 * border_px
        label = ",".join(sels)
        if worst is None or h < worst[1]:
            worst = (label, h)
    check("SIZING .btn tap target >= 32px", worst is not None and worst[1] >= 32,
          f"smallest button ({worst[0]}) height ~{worst[1]:.1f}px" if worst else "no .btn")

    span = find_rules(rules, lambda sels: any(
        s == ".game-tags span" or s.endswith(".game-tags span") for s in sels))
    span_d = span[0][1] if span else {}
    radius = to_px(span_d.get("border-radius"))
    check("SIZING .game-tags span pill radius (999px)", radius is not None and radius >= 999,
          f"border-radius={span_d.get('border-radius')}")
    pad_v = padding_vertical(span_d)
    check("SIZING .game-tags span small padding", pad_v is not None and pad_v <= 8,
          f"vertical padding={span_d.get('padding')}")
    tag_fs = to_px(span_d.get("font-size"))
    check("SIZING .game-tags span font-size ~12-13px",
          tag_fs is not None and 12 <= tag_fs <= 13.5, f"font-size={span_d.get('font-size')}")


def test_structure():
    for page in PAGES:
        html = (BASE / page).read_text(encoding="utf-8")
        p = page
        check(f"STRUCTURE {p}: lang=en", '<html lang="en">' in html)
        check(f"STRUCTURE {p}: viewport meta", 'name="viewport"' in html)
        check(f"STRUCTURE {p}: exactly one h1", len(re.findall(r"<h1[\s>]", html)) == 1,
              f"h1 count={len(re.findall(r'<h1[\\s>]', html))}")
        check(f"STRUCTURE {p}: stylesheet link", re.search(r'href="/?style\.css"', html) is not None)
        check(f"STRUCTURE {p}: footer year script",
              'id="year"' in html and "getElementById('year')" in html)
        nav_m = re.search(r"<nav[^>]*>(.*?)</nav>", html, flags=re.S)
        if not nav_m:
            check(f"STRUCTURE {p}: nav links", False, "no <nav> found")
            continue
        links = re.findall(r'<a href="([^"]+)"( class="active")?>([^<]+)</a>',
                           nav_m.group(1))
        labels = [t.strip() for _, _, t in links]
        active = [t.strip() for _, a, t in links if a]
        check(f"STRUCTURE {p}: nav has 5 links home/about/games/leaderboard/projects",
              labels == NAV_LABELS, f"labels={labels}")
        check(f"STRUCTURE {p}: exactly one active link = {EXPECTED_ACTIVE[page]}",
              len(active) == 1 and active[0] == EXPECTED_ACTIVE[page],
              f"active={active}")


def load_redirects():
    """[(source, destination, code)] from the Cloudflare Pages _redirects file."""
    rules = []
    path = BASE / "_redirects"
    if not path.exists():
        return rules
    for line in path.read_text(encoding="utf-8").splitlines():
        line = line.strip()
        if line and not line.startswith("#"):
            rules.append(tuple(line.split()))
    return rules


def resolve_internal(ref, base_dir):
    """Where Cloudflare Pages would serve an internal ref from, or None."""
    path = ref.split("#")[0].split("?")[0]
    if not path:
        return base_dir
    if path.startswith("/"):
        for rule in load_redirects():
            if len(rule) == 3 and rule[0] == path and rule[2] == "200":
                path = rule[1]
                break
        target = (BASE / path.lstrip("/")).resolve()
    else:
        target = (base_dir / path).resolve()
    if target.is_dir():
        target = target / "index.html"
    elif not target.exists() and not target.suffix:
        target = target.with_suffix(".html")  # Pages pretty URLs: /cv -> cv.html
    return target if target.exists() else None


def test_links():
    for page in LINK_PAGES:
        html = (BASE / page).read_text(encoding="utf-8")
        base_dir = (BASE / page).parent
        refs = re.findall(r'(?:href|src)="([^"]+)"', html)
        bad = []
        for ref in refs:
            if ref.startswith(("#", "mailto:", "tel:", "javascript:", "data:")):
                continue
            if ref.startswith("http://"):
                bad.append(f"insecure http:// link: {ref}")
            elif ref.startswith("https://"):
                u = urlparse(ref)
                if not any(u.netloc == h and u.path.startswith(pref)
                           for h, pref in WHITELIST):
                    bad.append(f"non-whitelisted external: {ref}")
            elif resolve_internal(ref, base_dir) is None:
                bad.append(f"missing internal target: {ref}")
        check(f"LINKS {page}: internal resolve + https whitelist", not bad,
              "; ".join(bad) if bad else f"{len(refs)} refs ok")


def test_css_hygiene(raw, no_comments, rules):
    check("CSS braces balanced", no_comments.count("{") == no_comments.count("}"),
          f"{{={no_comments.count('{')} }}={no_comments.count('}')}")
    root = find_rules(rules, lambda sels: ":root" in sels)
    defined = set()
    if root:
        defined = set(re.findall(r"(--[\w-]+)\s*:", ";".join(
            f"{k}:{v}" for k, v in root[0][1].items())))
    used = set(re.findall(r"var\((--[\w-]+)\)", no_comments))
    missing = used - defined
    check("CSS all var(--x) defined in :root", not missing,
          f"undefined: {sorted(missing)}" if missing else f"{len(used)} vars ok")
    check("CSS no @import/@font-face",
          "@import" not in no_comments and "@font-face" not in no_comments)
    urls = re.findall(r"url\(([^)]*)\)", no_comments)
    ext = [u for u in urls if "http" in u]
    check("CSS no external url()", not ext, f"external: {ext}" if ext else "no url() at all")


VOID = {"area", "base", "br", "col", "embed", "hr", "img", "input",
        "link", "meta", "param", "source", "track", "wbr"}


class BalanceChecker(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.stack = []
        self.errors = []

    def handle_starttag(self, tag, attrs):
        if tag not in VOID:
            self.stack.append((tag, self.getpos()))

    def handle_endtag(self, tag):
        if tag in VOID:
            return
        if self.stack and self.stack[-1][0] == tag:
            self.stack.pop()
        elif any(t == tag for t, _ in self.stack):
            while self.stack and self.stack[-1][0] != tag:
                t, pos = self.stack.pop()
                self.errors.append(f"<{t}> from line {pos[0]} implicitly closed")
            self.stack.pop()
        else:
            self.errors.append(f"stray </{tag}> at line {self.getpos()[0]}")


def test_leaderboard():
    # the fetch lives in site.js, the markup in the index.html section
    page = (BASE / "index.html").read_text(encoding="utf-8")
    html = (BASE / "site.js").read_text(encoding="utf-8") + page
    check("LEADERBOARD: PostgREST profiles endpoint",
          "/rest/v1/profiles" in html, "missing /rest/v1/profiles")
    check("LEADERBOARD: orders by elo desc, limit 20",
          "order=elo.desc" in html and "limit=" in html and "20" in html,
          "query must rank top-20 by elo")
    check("LEADERBOARD: select username,elo,wins,losses",
          "select=username,elo,wins,losses" in html)
    check("LEADERBOARD: supabase url is https",
          'SUPABASE_URL = "https://' in html)
    check("LEADERBOARD: section in index.html with table body",
          'id="leaderboard"' in page and 'id="lb-body"' in page)
    check("LEADERBOARD: only the public publishable key, never a secret",
          "sb_publishable_" in html and "sb_secret" not in html
          and "service_role" not in html)
    check("LEADERBOARD: apikey + bearer headers sent",
          "apikey" in html and "Authorization" in html and "Bearer" in html)
    check("LEADERBOARD: graceful empty state + error state + loading row",
          'id="lb-empty"' in html and 'id="lb-error"' in html and 'id="lb-loading"' in html)
    check("LEADERBOARD: usernames rendered via textContent (no innerHTML injection)",
          "textContent" in html and "innerHTML" not in html)


def test_onepage():
    html = (BASE / "index.html").read_text(encoding="utf-8")
    js = (BASE / "site.js").read_text(encoding="utf-8")
    css = (BASE / "style.css").read_text(encoding="utf-8")
    sections = dict(re.findall(r'<section[^>]*\bid="([\w-]+)"[^>]*\bdata-route="([^"]+)"', html))
    check("ONEPAGE: index.html has a section per nav item with its clean path",
          sections == SECTION_ROUTES, f"sections={sections}")
    nav_m = re.search(r"<nav[^>]*>(.*?)</nav>", html, flags=re.S)
    hrefs = dict((t.strip(), h) for h, _, t in
                 re.findall(r'<a href="([^"]+)"( class="active")?>([^<]+)</a>', nav_m.group(1)))
    check("ONEPAGE: nav hrefs are the clean section paths",
          hrefs == SECTION_ROUTES, f"hrefs={hrefs}")
    for sid in SECTION_ROUTES:
        n = len(re.findall(rf'\bid="{sid}"', html))
        check(f"ONEPAGE: id={sid} is unique", n == 1, f"count={n}")
    left = [p for p in OLD_PAGES if (BASE / p).exists()]
    check("ONEPAGE: old about/games/leaderboard/projects.html removed (no stale copies)",
          not left, f"still present: {left}")
    for marker in ('class="hero"', 'id="photo-link"', 'id="heart-btn"', 'id="lb-body"',
                   'id="projects-grid"', 'class="github-section"'):
        n = html.count(marker)
        check(f"ONEPAGE: {marker} appears exactly once (no duplicated content)", n == 1, f"count={n}")
    for need in ("history.pushState", "history.replaceState", "popstate",
                 "prefers-reduced-motion", "scrollRestoration", "behavior:"):
        check(f"ONEPAGE: site.js uses {need}", need in js)
    check("ONEPAGE: sticky header offset on sections (scroll-margin-top)", "scroll-margin-top" in css)
    # scroll-padding-top on the root makes Chromium jump when a control inside
    # the sticky header (the mobile menu button) takes focus
    check("ONEPAGE: no scroll-padding-top on the root", "scroll-padding-top" not in css)
    check("ONEPAGE: no swipe-reveal bar over project cards",
          "swipe-reveal" not in js and "swipe-reveal" not in css)
    canon = re.search(r'<link rel="canonical" href="([^"]+)"', html)
    check("ONEPAGE: canonical is the site root", canon and canon.group(1) == "https://timsergelstam.dev/",
          canon.group(1) if canon else "missing")


def test_redirects():
    path = BASE / "_redirects"
    check("REDIRECTS: _redirects file at the site root", path.exists())
    if not path.exists():
        return
    lines = [l for l in path.read_text(encoding="utf-8").splitlines()
             if l.strip() and not l.strip().startswith("#")]
    rules = load_redirects()
    bad = [r for r in rules if len(r) != 3 or r[2] not in ("200", "301", "302", "303", "307", "308")
           or not r[0].startswith("/")]
    check("REDIRECTS: every rule is 'source destination code' with a valid code", not bad, f"bad={bad}")
    check("REDIRECTS: within Cloudflare limits (<=2000 static, <=1000 chars/line)",
          len(rules) <= 2000 and all(len(l) <= 1000 for l in lines), f"{len(rules)} rules")
    check("REDIRECTS: no splats (static rules only)", not any("*" in r[0] for r in rules))
    by_src = {}
    for r in rules:
        by_src.setdefault(r[0], r)  # first match wins
    for route in ("/about", "/games", "/leaderboard", "/projects"):
        r = by_src.get(route)
        check(f"REDIRECTS: {route} -> / 200 rewrite", r == (route, "/", "200"), f"{r}")
        r = by_src.get(route + ".html")
        check(f"REDIRECTS: {route}.html -> {route} 301", r == (route + ".html", route, "301"), f"{r}")
    for src, dst, code in rules:
        if code == "200":
            target = BASE / (dst.lstrip("/") or "index.html")  # "/" serves index.html
            check(f"REDIRECTS: rewrite target {dst} exists", target.is_file())


def test_html_balance():
    for page in BALANCE_HTML:
        c = BalanceChecker()
        c.feed((BASE / page).read_text(encoding="utf-8", errors="replace"))
        c.close()
        leftover = [f"<{t}> from line {pos[0]}" for t, pos in c.stack]
        problems = c.errors + leftover
        check(f"HTML balance {page}", not problems,
              "; ".join(problems[:3]) if problems else "well-formed")


def main():
    raw, no_comments, rules = load_css()
    print(f"== test_site.py — base={BASE} ==\n")
    test_tag_stretch_guard(rules)
    test_tag_stretch_flex_override(rules)
    test_sizing(rules)
    test_structure()
    test_links()
    test_leaderboard()
    test_onepage()
    test_redirects()
    test_css_hygiene(raw, no_comments, rules)
    test_html_balance()
    failed = [r for r in RESULTS if not r[1]]
    print(f"\n== {len(RESULTS) - len(failed)}/{len(RESULTS)} passed, {len(failed)} failed ==")
    for name, _, detail in failed:
        print(f"  FAILED: {name} -- {detail}")
    return 1 if failed else 0


if __name__ == "__main__":
    sys.exit(main())
