# timsergelstam.dev

Personal website — plain static HTML/CSS, no build step.

## Pages

The site is **one page**: home, about, games, leaderboard and projects are
sections of `index.html`, each with a clean path (`/`, `/about`, `/games`,
`/leaderboard`, `/projects`).

- `index.html` — the one page (sections `#home`, `#about`, `#games`, `#leaderboard`, `#projects`)
- `cv.html` — CV as a separate page (`/cv`)
- `_redirects` — Cloudflare Pages rules: `/about` etc. are 200 rewrites to `/index.html`;
  the old `/about.html` etc. 301 to the clean paths
- `site.js` — shared interactions, the leaderboard fetch (Supabase PostgREST,
  publishable key only) and the one-page router: nav clicks smooth-scroll and
  `pushState`, scrolling by hand updates the URL with `replaceState`, back/forward
  and deep links scroll to the section
- `style.css` — shared styles
- `yomiya/` — playable Yomiya, the 1v1 falling-block duel (WebAssembly build in `yomiya/out/`; old `/tetorisu/` URLs redirect)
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
