# msmcp-site

Source for the [MSMCP](https://github.com/janusson/MSMCP) project site — a single
landing page for the Model Context Protocol server for computational mass
spectrometry.

MSMCP puts your own mass spectrometry data in front of an AI client: it is an
open-source MCP server that lets Claude, Zed or any other MCP host read your
mzML, MGF and imzML files and work on them with real chemistry — precursor and
isotope calculations, MS/MS library matching, QC.

The site's job is narrow: inside thirty seconds, a mass spectrometrist or a
scientific-software developer should understand what MSMCP does, see a real
workflow, and find a working path to installation. It is one page — not a docs
portal, not a blog, and not a marketing site.

**Live at:** https://msmcp.dev — deployed from this repository to GitHub Pages
(see [Deployment](#deployment))

## Project status — 2026-11-17

**Completed development (maintenance mode):** The live site presents MSMCP `1.0.2`
and its 15 tools (`bd18245` / [deploy run 44147563916](https://github.com/janusson/msmcp-site/actions/runs/44147563916),
passing Gate, Build, Deploy, and 36 post-build checks). Reproducible offline
scientific examples and their smoke test were migrated upstream to
[`janusson/MSMCP#105`](https://github.com/janusson/MSMCP/pull/105) (`0aedae4`),
and the superseded `codex/scientific-examples` branch was removed.

**Ongoing dependency maintenance:** [`.github/dependabot.yml`](.github/dependabot.yml)
and [`.github/workflows/weekly-maintenance.yml`](.github/workflows/weekly-maintenance.yml)
run weekly checks (`astro@7.4.12` via `#15`, `@tailwindcss/vite@4.3.5` via `#17`,
`tailwindcss@4.3.5` via `#13`). [Issue #12](https://github.com/janusson/msmcp-site/issues/12)
remains open tracking upstream `picomatch` advisory
[`GHSA-fc5q-39xc-vjpf`](https://github.com/advisories/GHSA-fc5q-39xc-vjpf)
(no patched release available; 12 build/dev dependency findings under
`astro@7.4.12`, zero runtime exposure on the static site). Incompatible major
Dependabot PRs `#14` (`prettier-plugin-astro 1.1.2`) and `#16` (`typescript 7.0.2`)
remain unmerged on account of failing Gate checks.

---

## Stack

| Piece     | Choice                                     | Why                                                                                                                                                                             |
| --------- | ------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Framework | **Astro 7** (static output)                | The same framework as the personal site, so the toolchain, conventions and deployment shape are already familiar. Static output means no runtime, no server, no database.       |
| Styling   | **Tailwind CSS 4** via `@tailwindcss/vite` | Tokens live in `src/styles/global.css` under `@theme`, exactly as on the personal site.                                                                                         |
| Fonts     | Inter + Source Code Pro (Google Fonts CDN) | Inter for prose; Source Code Pro carries a real 600 for the mono labels, where JetBrains Mono shipped 400/500 and the browser synthesised the bold. `preconnect` on both hosts. |
| Scripts   | None                                       | No client-side JavaScript is shipped. The mobile layout wraps instead of hiding behind a drawer, and the figures are CSS positioned from data.                                  |

Nothing else. No analytics, no trackers, no cookie banner, no newsletter, no
backend, no contact form, no separate documentation engine.

## Local development

Requires Node 22.12+ (`.node-version` and CI use 24).

```bash
make deps          # npm install, stamped so it only runs when package files change
make ci-deps       # clean lockfile install (npm ci), matching CI
make dev           # Astro dev server with HMR at http://localhost:4321
make build         # static build into dist/
make preview       # serve the production build locally
```

The offline gate, in the order CI runs it:

```bash
make check         # astro check + prettier --check + unit/contract tests — fast, no build
make verify        # build, then assert HTML, asset, security, and a11y contracts
make test          # unit tests + build verification
make all           # check, then verify (deterministic offline CI gate)
```

Optional maintenance targets (dependency audit and live network checks):

```bash
make deps-sync     # verify package-lock.json satisfies package.json (offline)
make audit         # run npm security audit (exits non-zero on findings)
make outdated      # list outdated direct/transitive npm packages
make check-links   # verify external HTTPS links in built HTML resolve (networked)
```

`tests/site-contracts.test.mjs` uses Node's built-in test runner (`node --test`) to
exercise security/regression cases and lockfile/config invariants without needing a
prior build, while `scripts/verify-build.mjs` verifies the built `dist/` output
directly:

- zero `<script>` tags, zero JavaScript bundles in `dist/`, no inline `on*=` handlers,
  and no `javascript:` / `vbscript:` / `data:text/html` URIs;
- semantic landmarks (`<main id="main" tabindex="-1">` skip target, distinct `<nav>`
  `aria-label`s), non-skipping heading levels, zero duplicate IDs, and resolvable local
  assets (`og:image`, stylesheets, icons, `robots.txt`, `sitemap.xml`);
- **every in-page `#anchor` resolves** — a dead nav link is the most likely
  regression on a one-page site;
- **every registered MSMCP tool name still appears**, and the tools reference has
  exactly one `data-tool` row per tool with a call in it, so a renamed or added
  tool cannot drift the page out of sync with the server;
- **the printed parameter values still match 1.0.2** — one `data-instrument-class`
  row per class and one `data-env-var` row per variable, each compared
  cell-by-cell, plus the fourteen canonical adducts compared as an ordered list
  — so a drifted ppm/Da gate, size cap or default is caught instead of shipping
  as prose. Like `TOOLS`, these tables must be updated together with the page
  when it is intentionally migrated to a new MSMCP release;
- the hero phrasing and the "candidates, not identifications" framing are intact;
- no `http://` links, `target="_blank"` implies `rel="noopener"`, and no external
  link points outside a small allowlist of trusted hosts;
- no `undefined` / `NaN` / `[object Object]` template leaks, and the document stays
  under 120 KB.

## Layout checks (what the gate cannot catch)

`make check` and `make verify` prove the HTML is sound. Neither can prove the page
_looks_ right, and both were green while two real layout defects were live:

- the document scrolled horizontally on a 390 px viewport (593 px wide) because a
  `<pre>` inside a CSS grid item stretches the track — grid items default to
  `min-width: auto`, so the item needs `min-w-0` for the block to scroll instead;
- three pairs of words were welded together (`server-side:validate_precursor`,
  `withscoring_method`, `belong inGitHub Issues`) because Astro trims whitespace
  around an inline tag when the source breaks the line there — the fix is an
  explicit `{" "}`.

The second class is now asserted by `scripts/verify-build.mjs`, since it is
invisible in the HTML source. The first is not, and cannot be: **after any layout
change, render the page and look at it.** It was checked in headless Chromium at
1440×1000 and 390×844; screenshots and the render method are recorded in
`~/Hermes/Artifacts/msmcp-site/` (`screenshots/` and `REPORT.md`).

## Project layout

```
.
├── astro.config.mjs          # `site` origin — the single source of the canonical URL
├── Makefile                  # deps / dev / build / check / verify / test / all / maintenance
├── public/
│   ├── favicon.svg
│   ├── og.png                # 1200x630 link-preview card, from scripts/make-og-card.py
│   ├── robots.txt
│   └── sitemap.xml
├── scripts/
│   ├── check-links.mjs       # external HTTPS link resolver (`make check-links`)
│   ├── make-og-card.py       # regenerates og.png by hand when the headline changes
│   └── verify-build.mjs      # post-build HTML, asset, security, and a11y verifier
├── tests/
│   └── site-contracts.test.mjs # offline regression and lockfile/config tests (`node --test`)
├── src/
│   ├── components/
│   │   ├── IsotopeFigure.astro   # glucose isotope envelope, from real tool output
│   │   ├── ReferenceFlow.astro   # the data-reference mechanism, drawn
│   │   ├── SiteFooter.astro
│   │   └── SiteHeader.astro
│   ├── layouts/BaseLayout.astro  # head, meta/OG, skip link, header, footer
│   ├── pages/index.astro         # the whole page
│   └── styles/global.css         # @theme tokens + a handful of primitives
└── .github/workflows/pages.yml   # gate, then deploy to GitHub Pages
```

## Deployment

**Host: GitHub Pages · domain: `msmcp.dev` · DNS: Cloudflare (DNS only).**
`.github/workflows/pages.yml` is Astro's official deployment workflow —
`withastro/action@v6` installs, builds and uploads the site, and
`actions/deploy-pages@v5` publishes it — with one addition: a `gate` job that
`build` depends on. `withastro/action` installs, builds and uploads in a single
step, so there is no seam to run a check between its build and its upload; a
separate job is the only way a red gate can be kept from reaching Pages. Pull
requests run the gate and the build and stop before the deploy job.

The site has a build step, so Pages must publish **from GitHub Actions**, not from
a branch: the repository holds Astro sources, `dist/` is gitignored, and a branch
source would publish this repository's Markdown instead of the built site.

### Repository settings (one-time, owner action)

1. **Settings → Pages → Build and deployment → Source: GitHub Actions.**
2. **Settings → Pages → Custom domain: `msmcp.dev`**, then Save.

   Set this in the settings UI, **not** with a `CNAME` file. When the publishing
   source is a custom GitHub Actions workflow, GitHub ignores any `CNAME` file and
   the repository setting is the source of truth — which is why this repository
   deliberately has no `public/CNAME`, and why adding one back would have no effect.

Account-level domain verification for `msmcp.dev` is already complete (the
`_github-pages-challenge-janusson` TXT record is live in the zone). That is a
separate thing from the two settings above, and it needs nothing further.

### Do not pick a starter workflow from the Pages gallery

When you enable Pages, the **Source → GitHub Actions** control offers a searchable
gallery of starter workflows. Choosing the Astro one commits `.github/workflows/astro.yml`
to `main`: a second, competing deployment workflow that does not use
`withastro/action`, hardcodes Node 20, runs no checks, and — before this branch is
merged — fails immediately at "Detect package manager", because no `package.json`
exists on `main` yet. Two workflows deploying one Pages site is a race, not
belt-and-braces.

Set **Source: GitHub Actions** and leave the gallery alone. This repository already
has the deployment workflow, and that starter file is deliberately not present: it
was committed on 2026-10-11 and removed by this branch.

### DNS records required at Cloudflare

The zone is registered with Cloudflare and served by Cloudflare's nameservers, but
Cloudflare is **DNS only** here — GitHub Pages serves the site and GitHub's
custom-domain certificate provides HTTPS.

`msmcp.dev` is an apex domain, so it takes `A` records; an apex cannot have a
CNAME. GitHub also publishes IPv6 addresses and recommends an `A` record alongside
any `AAAA`.

| Type    | Name              | Value                 | Proxy    |
| ------- | ----------------- | --------------------- | -------- |
| `A`     | `msmcp.dev` (`@`) | `185.199.108.153`     | DNS only |
| `A`     | `msmcp.dev` (`@`) | `185.199.109.153`     | DNS only |
| `A`     | `msmcp.dev` (`@`) | `185.199.110.153`     | DNS only |
| `A`     | `msmcp.dev` (`@`) | `185.199.111.153`     | DNS only |
| `AAAA`  | `msmcp.dev` (`@`) | `2606:50c0:8000::153` | DNS only |
| `AAAA`  | `msmcp.dev` (`@`) | `2606:50c0:8001::153` | DNS only |
| `AAAA`  | `msmcp.dev` (`@`) | `2606:50c0:8002::153` | DNS only |
| `AAAA`  | `msmcp.dev` (`@`) | `2606:50c0:8003::153` | DNS only |
| `CNAME` | `www`             | `janusson.github.io`  | DNS only |

**Every one of these must be DNS-only (grey cloud).** With Cloudflare's proxy in
front, the certificate challenge cannot reach GitHub, so GitHub cannot issue the
certificate for the domain, _Enforce HTTPS_ stays unavailable, and the HTTPS in
use would be Cloudflare's rather than GitHub's. The proxy stays off.

`www.msmcp.dev` then redirects to the apex automatically: GitHub creates redirects
between the apex and the `www` variant once the records for both resolve to Pages.
No redirect rule is needed. GitHub's documentation is explicit that `www` is the
only subdomain that may accompany an apex domain, and that wildcard records must
never be used.

### HTTPS

`.dev` is on the HSTS preload list, so browsers refuse plain `http://` with no
fallback: `https://msmcp.dev` is unreachable until GitHub's certificate exists.
GitHub issues it automatically once the records resolve; DNS changes can take up to
24 hours. When the certificate is issued, tick **Enforce HTTPS** under
Settings → Pages.

### Verify a deploy

```bash
dig +short msmcp.dev                                     # expect the four 185.199.10x.153 addresses
dig +short www.msmcp.dev CNAME                           # expect janusson.github.io.
curl -sSI https://msmcp.dev | head -3                    # expect 200 once the certificate is issued
curl -sSI https://www.msmcp.dev | head -3                # expect a redirect to the apex
```

The Actions run is the other check: the `Gate`, `Build` and `Deploy` jobs appear
separately, and a failed gate means the build never ran and nothing was published.

### Hosting history

Cloudflare Pages was considered, because the domain is registered at Cloudflare, and
rejected: this repository exists in order to host the site, so a second host for the
same content would split the canonical URL. Cloudflare's role is DNS only — no
Pages, Workers, server or backend. `msmcp.ericjanusson.ca` was the host proposed in
the original brief; `msmcp.dev` is what was registered. To change the canonical
origin, edit `site` in `astro.config.mjs` and the custom domain in
Settings → Pages.

## Maintaining the page

Where the load-bearing content lives, and what has to be re-checked when MSMCP
changes:

| Content                                | Lives in                                                                     | Re-check when                                                                             |
| -------------------------------------- | ---------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------- |
| The synthetic caffeine example         | `src/pages/index.astro` — `#example` section                                 | `examples/` fixtures or `search_library` report formatting changes in the tagged release. |
| The isotope envelope                   | `src/components/IsotopeFigure.astro` — the `peaks` array                     | `annotate_isotopes` maths changes. Re-run the tool and paste its output.                  |
| The tool list                          | `src/pages/index.astro` — `toolGuide`; guarded by `scripts/verify-build.mjs` | A tool is added, renamed or removed in `src/msmcp/tools/`.                                |
| Install commands                       | `src/pages/index.astro` — `installSnippet`, `claudeSnippet`, `zedSnippet`    | The distribution story changes (PyPI version, extras, client schema).                     |
| Instrument classes & env configuration | `src/pages/index.astro` — `instrumentClasses`, `envVars`                     | Defaults in `src/msmcp/instruments.py` or `README.md` change.                             |
| Document links                         | `src/pages/index.astro` — `docs`                                             | A file is renamed or moved in the MSMCP repository.                                       |

**Cardinal rule for edits:** every number and every code block on the page must be
something the software actually printed or a file that actually exists. No
benchmark, testimonial, adoption figure or security guarantee is invented. If a
claim cannot be reproduced, it comes off the page rather than getting softened.

## Provenance of the examples on the page

- **Library search demo:** reproduces the synthetic caffeine fixture shipped in
  release `1.0.2` (`examples/caffeine_spectrum.mgf` against
  `examples/caffeine_library.msp`). Because the query duplicates a library record,
  this verifies tool mechanics only — not identification accuracy or statistical
  significance (production `search_library` does not report p-values, q-values,
  or calibrated FDR).
- **The isotope envelope** is `annotate_isotopes("C6H12O6", isotopologues=3)` output
  from `1.0.2` (`M` at `180.0634`, `M+1` at `181.0668` / `0.0686`, `M+2` at
  `182.0680` / `0.0143`), matching `SCIENTIFIC_VALIDATION.md` without rounding.

## Accessibility and performance notes

- Semantic landmarks (`header`, `main`, `nav`, `footer`), one `<h1>`, a skip link,
  visible focus rings, and `<table>` markup with `<caption>`/`scope` for the hit
  table rather than a styled div grid.
- Figures carry `role="img"` with a full text description, so the plotted values
  reach a screen reader.
- Colour contrast targets WCAG AA against the dark canvas; the palette is a dark
  sibling of the personal site's Kanagawa Dragon tokens rather than a copy.
- No JavaScript, no web fonts beyond two families, one HTML document (~52 KB) and
  one small CSS file. `prefers-reduced-motion` is respected (there is no animation
  to disable, but smooth scrolling is switched off for users who ask).

---

_MIT licensed — see [LICENSE](LICENSE). Copyright (c) 2026 Eric Janusson._
