#!/usr/bin/env bash
set -u
cd "$(dirname "$0")/.."

FAILED=0
ok()   { echo "PASS $1"; }
fail() { echo "FAIL $1 -- $2"; FAILED=1; }

about=$(cat about.html)
games=$(cat games.html)
projects=$(cat projects.html)
css=$(cat style.css)

photo_pos=$(printf '%s' "$about" | grep -bo 'class="about-photo"' | head -1 | cut -d: -f1)
first_card_pos=$(printf '%s' "$about" | grep -bo '<section class="card">' | head -1 | cut -d: -f1)
if [ -n "$photo_pos" ] && [ -n "$first_card_pos" ] && [ "$photo_pos" -lt "$first_card_pos" ]; then
  ok "about.html: animated photo (class about-photo) before first card"
else
  fail "about.html: animated photo before first card" "photo_pos=${photo_pos:-none} first_card_pos=${first_card_pos:-none}"
fi

for page in games.html projects.html; do
  if awk '/<iframe/ { if (prev !~ /class="video-embed"/) bad=1 } { prev=$0 } END { exit bad ? 1 : 0 }' "$page"; then
    ok "$page: every iframe inside a .video-embed div"
  else
    fail "$page: iframe outside .video-embed" "see grep -B1 '<iframe' $page"
  fi
done

if printf '%s' "$css" | grep -q 'box-sizing: border-box'; then
  ok "style.css: box-sizing: border-box reset present"
else
  fail "style.css: box-sizing reset" "missing"
fi

if printf '%s' "$css" | grep -qE 'minmax\(([0-9]{3,})px'; then
  ok "style.css: minmax(<min-px>, 1fr) grid columns"
else
  fail "style.css: minmax(<min-px>, 1fr)" "missing"
fi

wide=$(printf '%s\n' "$css" | grep -E '(^|[^a-zA-Z-])width:[[:space:]]*[0-9]{4,}px' || true)
if [ -z "$wide" ]; then
  ok "style.css: no width: <4+ digit>px outside page max-width"
else
  fail "style.css: oversized fixed width" "$wide"
fi

if [ -f CV.pdf ] && [ "$(head -c 5 CV.pdf)" = "%PDF-" ]; then
  ok "CV.pdf: exists and is a valid PDF"
else
  fail "CV.pdf: missing or not a PDF" ""
fi

if grep -q '<embed src="CV.pdf"' about.html && grep -q 'class="cv-embed"' about.html; then
  ok "about.html: CV.pdf embedded via .cv-embed"
else
  fail "about.html: CV.pdf embed" "missing"
fi

# --- reel-technique guarantees ---

if [ -f assets/og-image.png ] && head -c 8 assets/og-image.png | grep -q 'PNG'; then
  ok "assets/og-image.png exists and is a PNG"
else
  fail "og-image" "assets/og-image.png missing or not a PNG"
fi

for page in index.html about.html games.html leaderboard.html projects.html cv.html; do
  if grep -q 'property="og:image"' "$page" && grep -q 'name="twitter:card"' "$page" && grep -q 'rel="canonical"' "$page" && grep -q 'name="theme-color"' "$page"; then
    ok "$page: og/twitter/canonical/theme-color meta present"
  else
    fail "$page: meta tags" "og:image / twitter:card / canonical / theme-color missing"
  fi
  if grep -q 'src="site.js"' "$page"; then
    ok "$page: loads site.js"
  else
    fail "$page: site.js" "missing <script src=\"site.js\">"
  fi
done

if [ -f site.js ]; then
  ok "site.js exists"
else
  fail "site.js" "missing"
fi

for pat in 'overflow-x: clip' '100svh' 'font-feature-settings: "zero"' 'border-radius: 50%' 'perspective:' 'data-theme="light"' '@view-transition'; do
  if printf '%s' "$css" | grep -qF "$pat"; then
    ok "style.css: contains $pat"
  else
    fail "style.css: $pat" "missing"
  fi
done

if [ "$FAILED" -eq 0 ]; then
  echo "== check_site.sh: all checks passed =="
  exit 0
fi
echo "== check_site.sh: FAILURES above =="
exit 1
