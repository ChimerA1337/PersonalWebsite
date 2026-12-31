> The game is now **Yomiya** and lives at `/yomiya/` (old `/tetorisu/` URLs 301 there). Build file names inside `out/` are still `tetorisu.*` until the game-side rebrand.

# SPEC.md — tetorisu (WebAssembly-first)

This file is the go-forward spec for the project. The previous living
requirements log (W-01 … W-74, sessions 1–74) is preserved in this file's git
history; it is not repeated here.

## 1. Goal

tetorisu is a competitive 1v1 guideline Tetorisu in C + raylib. Its **primary
target is the browser**: the game must build to WebAssembly with emscripten and
run embedded on the personal website at `timsergelstam.dev/yomiya/`, where
`yomiya/index.html` redirects to `out/tetorisu.html`, which loads
`out/tetorisu.js` / `tetorisu.wasm` / `tetorisu.data` (plus
`trystero-torrent.min.js` for online multiplayer). Native desktop builds
(Linux / Windows / macOS) are **secondary**: keep them working if it is free,
but never let them block or gate a web change.

## 2. Hard requirements

Every change must keep ALL of these true. Each is mechanically checkable.

- **HR-1 — Wasm build path exists and works.** A single emscripten build
  script (`web/build-wasm.sh`, raylib `PLATFORM_WEB`; maintained on the web
  port branch — bring it into this repo under `web/`) builds
  `out/tetorisu.html`, `out/tetorisu.js`, `out/tetorisu.wasm`, `out/tetorisu.data`
  from `src/`. Check: the script exits 0 and produces all four files. The
  reference bundle currently shipped on the site lives at
  `PersonalWebsite/yomiya/out/`; refresh it by copying the new `out/*` there.
- **HR-2 — Runs in the browser, embedded on the site.** Serve the
  PersonalWebsite root (`python3 -m http.server`) and open `/yomiya/`:
  redirects to `out/tetorisu.html`; the fixed 1600×900 canvas is scaled to fit
  the viewport (`transform: scale(...)`, `overflow: hidden`, arrow/space
  keydown `preventDefault` so the page never scrolls); the main menu renders;
  **zero page/console errors**.
- **HR-3 — Solo works in-browser.** Play Solo → "Just me": move, rotate
  (Z/X/V), soft/hard drop and hold (C) all work; locking into the 4 buffer rows
  shows the game-over popup and click/Enter restarts with a new seed.
- **HR-4 — Vs bot works in-browser.** Play Solo → "Vs Bot": 3-2-1 countdown,
  the heuristic bot places pieces on its own board, clears send garbage both
  ways, bot death shows the win popup and restarts both boards.
- **HR-5 — Online multiplayer works in-browser over the existing
  Trystero/WebRTC path** (`window.tetorisuNet` in `out/tetorisu.html` →
  `trystero-torrent.min.js`, appId `tetorisu-v1`, room `tetorisu-<CODE>`):
  two browser tabs; the host gets a 4-letter code (alphabet A–Z0–9 minus
  ambiguous characters, with a copy-to-clipboard button); the guest joins by code
  (input normalized, lowercase accepted); the lobby shows both player names;
  character select (Jiawei/Lisa) + double-ready starts the match on both sides
  (MSG_START lockstep, MSG_INPUT unreliable, MSG_STATE ~60 Hz, MSG_SNAPSHOT
  ~1 s with FNV-1a checksum); line sends arrive as a `linesSent` delta in
  StateUpdate and land as garbage within the 3 s garbage interval (W-87; was 5 s).
  Native keeps the ENet IP host/join path; the web build must not use ENet.
- **HR-6 — Controls menu shows correct key names in the browser build.**
  `GetKeyName()` returns "" for letter/digit keys under wasm, so all binding
  labels must go through `keyDisplayName()` (`src/view/menu.c`), which maps them
  explicitly. Check: Settings → Controls shows `ArrowLeft`, `ArrowRight`,
  `ArrowDown`, `Space`, `Z`, `X`, `V`, `C`, `A`, `S`, `D`; covered by the
  regression test in `tests/test_ui.c` (keyDisplayName Z/X/V/C/Space/arrows).
- **HR-7 — Assets load relative to the page URL / working directory.** `data/`
  (settings.txt, characters.txt, sounds/*.wav, shaders/*.fs) is packed into
  `tetorisu.data` (`--preload-file data`) and read through the emscripten FS
  relative to `out/tetorisu.html`; no absolute paths, no 404s in the network
  log. Settings persist via `localStorage` on web (through
  `fmemopen`/`open_memstream`), via `data/settings.txt` on native.
- **HR-8 — No desktop-only assumptions in the required (web) path.** The wasm
  build contains no ENet sockets, no direct filesystem writes, no threads or
  subprocesses; native-only code stays behind `WEB_BUILD` guards and the
  `emcc` compile is warning-free.
- **HR-9 — Size budget.** `tetorisu.wasm` ≤ 1 MB (current shipped bundle: 459 KB
  wasm, 164 KB js, ~13 MB data). The js+wasm+data ≤ 2 MB total budget is
  **currently exceeded by the data bundle** — it grew when music shipped in W-82;
  reviewing/shrinking that budget is a follow-up, not a silent pass.
- **HR-10 — The shared code keeps passing the native regression gate.**
  `bash test.bash` (unit suite + ASan/LSan pass; 17582 checks today) and
  `ctest` stay green — the wasm build shares all model/view code, so this is
  the cheapest guard against breaking the web build.

## 3. Deferred / out of scope for now

- Native desktop polish and packaging (`build.bash`, CMake presets,
  `tools/setup.*`, the `release.yml` zips): supported if free, never
  required.
- ENet IP-based hosting polish on native (the web build uses lobby codes only).
- New characters, abilities, or graphics features beyond the current
  presets (Minimal / Low / Medium / High / Custom). (The LLM bot was removed in
  W-21 — the bot is always the local heuristic.)

## 4. How to verify

```bash
# 1. native regression gate (model/view code shared with the wasm build)
cd Yomiya && bash test.bash    # 17582 checks, ASan/LSan clean

# 2. wasm build
bash web/build-wasm.sh                            # -> out/tetorisu.{html,js,wasm,data}
cp out/* ../PersonalWebsite/yomiya/out/          # refresh the shipped bundle

# 3. serve the site and check in a browser (headless chromium/playwright works)
cd ../PersonalWebsite && python3 -m http.server 8000
# open http://localhost:8000/yomiya/ and check:
#   - redirects to out/tetorisu.html, menu renders, 0 console errors, no scroll
#   - Play Solo -> Just me: play a few pieces
#   - Play Solo -> Vs Bot: countdown, bot plays, garbage both ways
#   - two tabs: Play Online -> host -> read 4-letter code -> other tab joins by
#     code -> both pick a character -> both Ready -> match starts, sent lines arrive
#   - Settings -> Controls: key names Z/X/V/C etc. are shown
```

## 4b. Deploying & assets

- **Deploy = push.** Commit on `vibe/personal-site-be8551` and push; Cloudflare
  Pages rebuilds and deploys automatically (verify at https://timsergelstam.dev/,
  hard-refresh — CDN cache can lag a few seconds). No FTP/control panel.
- **Game bundle refresh:** `bash web/build-wasm.sh` in the game repo, then
  `cp out/* ../PersonalWebsite/yomiya/out/` and commit here.
- **Pages on this site:** the leaderboard section of the one-page `index.html`,
  at `/leaderboard` (tetorisu top-20 ELO, live from Supabase PostgREST
  `profiles?order=elo.desc&limit=20`, public publishable key only), is linked
  from the nav and from the tetorisu card.
- **Art pipeline:** generated art lands in `ProjectSpace/assets/gen/`; run
  `LLMTetris/tools/import_art.py` to post-process portraits into the game's
  `data/art/portraits/` (512x768, <=256 KB, metadata stripped) and mirror them
  into `PersonalWebsite/assets/portraits/`. Prompt library + palette:
  `../ART_STYLE_GUIDE.md` (ProjectSpace root), direction enforced by the
  `art-direction` skill.

## 5. Non-goals

- Not a touch/mobile game; a keyboard is required.
- Online play is P2P WebRTC via Trystero's public trackers, rooms named
  `tetorisu-<CODE>`. Accounts + ELO do exist now (Supabase, W-79/W-83/W-88:
  email+password or guest; ELO is client-trusted/rudimentary — see the NOTE in
  `LLMTetris/tools/supabase_schema.sql`), and the public top-20 leaderboard is
  served from this site at `/leaderboard` (PostgREST, publishable key only).
- No persistence beyond `localStorage` (web) / `data/settings.txt` (native).
- Native binary size, installers and release packaging are not goals.
