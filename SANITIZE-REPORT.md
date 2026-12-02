# SANITIZE-REPORT

**Verdict: PASS** (after remediation of one FAIL and the independent audit's warnings). Date: 2026-12-02.

## What was sanitised

| Area | Original | Open edition |
|---|---|---|
| Cast | caricatures of real people (names, portraits, anecdotes, nicknames) | 100 % fictional cast; names and ids replaced mechanically across code, data, tests and filenames, then the **whole story text was rewritten** in two passes (writer pass + adversarial audit against the original) |
| Portraits / sprites | AI sprites modelled on the real people; 7 human boss sheets | all named-cast sheets replaced by hue-shifted variants of generic role sheets (`tools/arte/recolor_sheet.py`); human boss sheets deleted (engine falls back to the character sprite) |
| Cloud save | Supabase URL + anon key + table in `site/save.js` | `CLOUD_URL = CLOUD_KEY = ''`; cloud logic inert without a URL; local `localStorage` saves only |
| Android APK | Capacitor project, keystore references, build script | not included |
| Private deployment | secret URL path in Dockerfile/nginx | generic Dockerfile/nginx; the private URL appears nowhere |
| Intro video / poster | private cinematic | not included (`intro.js` is opt-in via `window.ML_INTRO`) |
| Prompts | real-person character prompts | not included; only generic prompt template + non-person prompts (backdrops, walls, props, music) |
| Docs | story bible, design notes, evidence folders (229 MB) | only technical docs rewritten for the open edition |
| Git history | 867 MB, real names | new repository, **no history from the original** |
| Third-party brand names in prompts / tests | franchise names | removed from prompts and banned-word lists |

## Automated scan (23 pattern groups, run over every text file, vendor and node_modules excluded)

Secrets (JWT/Supabase keys, `sk-`, GitHub tokens, AWS keys, private keys, password assignments) · internal hosts (sslip.io, supabase,
coolify, hetzner, company/client names) · IPs · emails · phones · Telegram ids/handles · home paths and `~/.config` · the private game
URL fragment · keystores · 30 real first names/surnames incl. accents and id forms (`<name>_<place>`) · app/brand jokes (Tricount, Bizum...) ·
franchise names · wedding/partner references · physical/nationality jokes · cloud constants.

Result: **0 hits** except benign ones (localhost `127.0.0.1` in tests; hash constants that look like phone numbers in `art.js`/`hd2d.js`;
the Kenney licence files naming Kenney's own Instagram; the banned-word lists in `tests/validate.mjs` and `tools/check-guion.py`;
a code comment saying the optional cloud endpoint is "Supabase-like", the constants being empty).
Binary assets: PNG/JPG/OGG metadata checked; only third-party Poly Haven textures carry EXIF (Photoshop tag), no personal metadata.

## Independent audit (opensource-sanitizer agent) and what was done

| Finding | Severity | Resolution |
|---|---|---|
| `node_modules` symlink pointing to a home path | CRITICAL | removed; `.gitignore` now ignores `node_modules` (file or dir) |
| Internal id `cenizo`, quest id `sq_rata` (private nicknames) | WARNING | renamed (`conferencias`, `sq_gorron`) |
| Skill ids revealing the originals (`pregunta_bot`, `mazado_boda`, `lista_bizum`, `espiritu_rumano`, `excel_perfecto`, `serie_gym`, `modo_anime`, `tatuaje`, `mate`) and all `boda` ids/files | WARNING | renamed everywhere (ids, filenames `bd_verbena.jpg`, `music/verbena.ogg`) |
| `_gen/`, `promo/` present on disk | WARNING | git-ignored; never staged |
| Street name "Bravo Murillo" in an example | WARNING | replaced by "Maravillas" (public market name) |
| Reference to a non-existent design file | LOW | comment fixed |
| `docs/img` missing | quality | screenshots generated |
| Archetype gags (profession + quirk) for several characters | WARNING | kept as generic one-trait archetypes after rewrite; the audit could not tie any to a specific person, and no name, employer, family, address or private nickname remains |

## Residual risk (honest list)

- The cast archetypes (an investor, a trader, a DJ, an architect with an eternal building site...) are generic comic types. If a friend ever
  recognises themselves, change the gag: the story lives in `tools/guion-src/*.py`.
- The GitHub handle `DoubleN96` of the publishing account appears in docs/links by design.
- Images were reviewed visually as contact sheets (characters, backdrops, props); no readable text or likeness of a real person was found,
  but a second human look at `site/art/` is welcome.
