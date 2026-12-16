# timsergelstam.dev

Personal website — plain static HTML/CSS, no build step.

## Pages

- `index.html` — home
- `about.html` — about
- `games.html` — games (tetorisu, playable in the browser)
- `leaderboard.html` — tetorisu ELO leaderboard (live from Supabase PostgREST, publishable key only)
- `projects.html` — software projects (apps, tools, scripts)
- `style.css` — shared styles
- `tetorisu/` — playable 1v1 Tetorisu (WebAssembly build in `tetorisu/out/`)
- `assets/portraits/` — tetorisu character portraits, post-processed from `../assets/gen/` by `LLMTetris/tools/import_art.py` (512x768, <=256 KB, metadata stripped)

tetorisu's art direction (anime battle-mage prompt library, palette, roster) lives in
`../ART_STYLE_GUIDE.md` at the ProjectSpace root — see also the `art-direction` skill.

## Deploying (Cloudflare Pages)

The site is statically hosted on **Cloudflare Pages** — timsergelstam.dev is served
by Cloudflare (check the `server: cloudflare` / `cf-ray` response headers). Pages is
connected to this repository, so deploying is just a push:

1. Commit your changes on the default branch (`vibe/personal-site-be8551`).
2. `git push origin vibe/personal-site-be8551`
3. Cloudflare Pages rebuilds and deploys automatically on push — no FTP, no control panel.
4. Verify at https://timsergelstam.dev/ (hard-refresh; the CDN cache can lag a few seconds).
