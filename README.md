# msmcp-site

Source for the [MSMCP](https://github.com/janusson/MSMCP) project site — a static,
no-JavaScript documentation site about a local Model Context Protocol server for
computational mass spectrometry.

**Live at:** https://msmcp.dev — deployed from this repository to GitHub Pages.

The site documents **MSMCP 1.0.4** (tagged 2026-12-17, commit `106e5ca`; published on
PyPI 2026-12-17), the latest published release. The `1.1.0` release candidate lives
upstream in a draft PR and is deliberately not advertised here until publication is
verified. It exists
to answer, for an analytical chemist who understands LC-MS/MS but not MCP
internals:

1. what MSMCP can do today;
2. which acquisition and library formats it reads;
3. how to install it and connect a host safely;
4. how a real analytical workflow runs;
5. which parameters and assumptions control each calculation;
6. how to interpret the output;
7. what is validated, partially validated, or not validated;
8. what MSMCP does **not** establish.

Everything scientific on the site is a value the pinned release printed or a
document it ships. Nothing is benchmarked, estimated, or invented.

## Routes

| Route              | Page           | Primary content                                                                                            |
| ------------------ | -------------- | ---------------------------------------------------------------------------------------------------------- |
| `/`                | Overview       | Product statement, analytical task categories, boundaries, validation strip, install command               |
| `/workflows/`      | Workflows      | Investigating an unknown feature; run-level triage; the synthetic worked example                           |
| `/get-started/`    | Get started    | Pinned install, allowed root, health check, client configuration, extras, troubleshooting                  |
| `/tools/`          | Tools          | Ten task-oriented guides, then the complete reference for all 15 registered tools                          |
| `/inputs/`         | Inputs         | Compatibility matrices, library formats, missing-metadata rules, supported vs validated                    |
| `/interpretation/` | Interpretation | The chain from measurement to unsupported inference; mass error, isotopes, cosine, ranking, identification |
| `/validation/`     | Validation     | Status vocabulary, capability matrix, per-status evidence and limitations                                  |
| `/security/`       | Security       | Trust boundary, local data, configuration defaults, limitations, permanent out-of-scope                    |

The route table lives in `src/data/msmcp.mjs` (`ROUTES`). The header, footer,
landing-page route grid, `sitemap.xml` and the build verifier all derive from it,
so adding a route means adding one entry and one page.

### Why routes rather than one page

The previous site was a single long page. Once the content had to cover two
workflows, ten task guides, a compatibility matrix, a validation matrix, a
configuration reference and a full tool reference, a single document became the
wrong shape: it mixed reference material into the landing narrative and pushed
against the document-size contract. Focused routes keep the landing page to a
thirty-second answer and let each reference page carry its own outline.

### Why no site search

Eight routes with per-page outlines, a persistent header and inline cross-links
are navigable without search. A static search would need either a client-side
index (this site ships zero JavaScript by contract) or a third-party service
(no third parties, no telemetry). The decision is therefore: no search. If the
site ever grows past roughly a dozen routes, revisit it with a pre-built static
index — not with a runtime dependency.

### Why no structured data (JSON-LD)

JSON-LD requires a `<script>` element, and the build contract forbids every
script element to keep the zero-JavaScript guarantee verifiable. The metadata
that actually matters for this site — canonical URL, title, description, Open
Graph and Twitter cards — is in `<head>` on every route.

## Single source of truth

`src/data/msmcp.mjs` is the only place the following are written down:

- release version, Python floor, repository, tagged commit, PyPI and GitHub URLs;
- the three install commands and the two client configurations' arguments;
- the registered tool inventory, with inputs, outputs, file/reference/state
  behaviour, limits and caveats;
- acquisition and library format matrices, including SQLite and the opt-in
  synthetic demonstration fallback;
- instrument-class defaults, the 14 canonical adducts, environment variables and
  their defaults;
- validation capabilities, statuses, evidence classes and limitations;
- the captured scientific values and fixture digests;
- the route table;
- the caution texts and which pages must carry them.

Pages import these values. They do not re-type them.

## How the claims are checked

Three layers, deliberately separate:

| Layer                      | Command                           | Proves                                                                                                                                                                                                                                                                                                                                                                                          | Needs network |
| -------------------------- | --------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------- |
| Unit and invariant tests   | `make unit-test`                  | Helpers, parsing, palette contrast, data-module invariants, lockfile/Node pins                                                                                                                                                                                                                                                                                                                  | No            |
| Build contracts            | `make verify` (inside `make all`) | Every route built; one entry per registered tool; tolerance, default, adduct, format and validation cells match the data module; cautions present; captured values and digests unchanged; every release string is the pinned version; internal routes and anchors resolve; no scripts, no insecure or untrusted links, no local absolute paths; sitemap lists exactly the routes; zero JS files | No            |
| Upstream drift check       | `make check-upstream`             | The data module still matches the pinned tag's `pyproject.toml`, tool registrations, `instruments.py`, adduct table, README configuration table, library suffixes, pinned documents and PyPI metadata                                                                                                                                                                                           | Yes           |
| Live link and anchor check | `make check-links`                | Every external HTTPS URL resolves, and every `blob/<ref>/*.md#heading` link names a heading that still exists at that tag                                                                                                                                                                                                                                                                       | Yes           |

`make all` runs the first two. The networked checks are opt-in locally and run in
the weekly maintenance workflow, because the CI gate stays deterministic and
offline.

### What is machine-checked, and what still needs a human

Machine-checked:

- release metadata and every printed version string;
- the registered tool inventory and that every tool entry carries a call;
- instrument-class tolerances, environment defaults and the adduct list,
  compared cell by cell against the data module — and, by `check-upstream`,
  against the release itself;
- format matrices and validation statuses;
- the exact captured scientific values and the two fixture digests;
- the required caution sentences on the pages that need them;
- route/anchor integrity, security hygiene, accessibility structure, sitemap,
  robots and asset existence;
- palette contrast ratios (WCAG AA, both themes) from the CSS tokens.

Manual review:

- whether a page reads well, and whether the hierarchy reflects analytical
  importance;
- whether a claim is _supported_ — the verifier proves a value is unchanged, not
  that the sentence around it is honest;
- rendered layout at each viewport, horizontal overflow, table readability,
  print output;
- whether new upstream documentation changes the meaning of a pinned link.

**Cardinal rule for edits:** every number and every code block on the site must be
something the software actually printed or a file that actually exists. If a claim
cannot be reproduced, it comes off the site rather than being softened.

## Claim and source reconciliation

Where the site's claims come from, and the upstream inconsistencies resolved
during this work:

| Claim on the site                                    | Source                                                                                                       |
| ---------------------------------------------------- | ------------------------------------------------------------------------------------------------------------ |
| Version, Python floor, extras                        | `pyproject.toml` at tag `1.0.4`                                                                              |
| Published on PyPI as 1.0.4                           | `https://pypi.org/pypi/msmcp/json` (checked by `check-upstream`)                                             |
| Tool names, arguments, defaults, limits              | `src/msmcp/tools/*.py` at `1.0.4`                                                                            |
| Instrument-class tolerances                          | `src/msmcp/instruments.py`                                                                                   |
| 14 canonical adducts                                 | `src/msmcp/tools/chem.py` (`_ADDUCT_DB`)                                                                     |
| Environment variables and defaults                   | `README.md` configuration table, cross-checked against `security.py`, `state/store.py`, `models/backends.py` |
| Acquisition formats                                  | `src/msmcp/ingest.py`, `massflow_io.py`, README input-format table                                           |
| Library formats                                      | `src/msmcp/library.py` (`MSP_SUFFIXES`, `MGF_SUFFIXES`, `SQLITE_SUFFIXES`), `docs/sqlite_schema.md`          |
| Context gating and opt-in synthetic fallback         | `CHANGELOG.md`, `tools/search.py`, `VALIDATION_SIGNIFICANCE.md`                                              |
| Descriptive QC metrics (no SNR or purity estimate)   | `tools/qc.py`, `CHANGELOG.md`, `examples/README.md`                                                          |
| Content-digest budget for `load_spectrum`            | `tools/io.py`, `SCIENTIFIC_VALIDATION.md` §7                                                                 |
| Validation statuses, scopes, limitations             | `SCIENTIFIC_VALIDATION.md` §2–§7                                                                             |
| Similarity numbers (ρ = 0.9995, top-1 = 0.7360)      | `VALIDATION_SIMILARITY.md`                                                                                   |
| Chromatogram schema and bounds                       | `docs/chromatograms.md`                                                                                      |
| Security boundaries                                  | `README.md` security notes, `ARCHITECTURE.md`                                                                |
| Isotope, adduct, precursor, cosine and search output | Captured from the released tools; see below                                                                  |
| Offline wheelhouse procedure and distribution notes  | `docs/distribution.md` at `1.0.4`                                                                            |
| Registry manifest and ownership marker               | `server.json` and PyPI metadata at `1.0.4` (marker checked by `check-upstream`)                              |
| Optional DreaMS checkpoint download                  | `src/msmcp/models/backends.py` (`PreTrainedModel.from_name` on first use)                                    |

Prose lags resolved in favour of the published artefact:

- The `1.0.3` tag's README still named `1.0.2`; `1.0.4` corrected its status
  block and added the offline installation procedure and registry manifest. The
  site follows the published package (PyPI metadata, wheel and tag), not stale
  prose. `1.0.4` changes distribution and documentation only; no analytical
  code changed from `1.0.3`, so the captured scientific values are unchanged.

### Claims removed or corrected from the previous single page

- The old hero said the assistant could "open" files and left the identification
  boundary to a footnote. The landing page now states the local/stdin boundary
  and links the "not an identification" caution directly under the task cards.
- The old tool descriptions called `load_mzml_summary` a general acquisition
  summary. It reads mzML only and refuses MGF; the workflow and tool pages now say
  so, verified by running it against the shipped MGF fixture.
- The old environment table omitted `MSMCP_LSM_MS2_CKPT` and
  `MSMCP_LSM_MS2_ALLOW_UNSAFE`; both are documented, including the unsafe
  checkpoint opt-in.
- The old page placed `predict_adduct_offset`'s 14-adduct list inside a collapsed
  detail, where it drifted silently. It is now an asserted list.
- The old page described the tool surface as "15 tools, one question each" but
  did not say which tools read files, create references or mutate state. The tool
  reference now states it per tool.
- The old page's `ptr:spectrum:264a5ae9…` example looked like a captured token. It
  is now an unmistakable placeholder, because reference tokens are random per run.

## Verified scientific examples

Every captured value lives in `VALUES` in `src/data/msmcp.mjs` and is asserted by
`make verify`.

| Value                   | Call                                                                        | Captured                                                                       |
| ----------------------- | --------------------------------------------------------------------------- | ------------------------------------------------------------------------------ |
| Glucose envelope        | `annotate_isotopes("C6H12O6", isotopologues=3)`                             | M 180.0634 / 1.0000, M+1 181.0668 / 0.0686, M+2 182.0680 / 0.0143              |
| Proton adduct           | `predict_adduct_offset("[M+H]+")`                                           | +1.007276 Da, positive, charge +1                                              |
| Passing precursor       | `validate_precursor(180.0634, 180.0628)`                                    | 3.33 ppm, PASSED, generic 5.0 ppm                                              |
| Rejected precursor      | `validate_precursor(194.0804, 194.0831)`                                    | 13.91 ppm, REJECTED                                                            |
| Cosine                  | three peaks against the same three plus one unmatched                       | 0.9132; 3/3 query matched; 3/4 reference utilised; ±0.020 Da                   |
| Caffeine fixture search | `list_spectra` → `load_spectrum` → `search_library` → `check_search_status` | Caffeine 1.0000, C8H10N4O2, 195.0877; 4 records excluded by the precursor gate |
| Fixture digests         | `sha256sum examples/caffeine_spectrum.mgf examples/caffeine_library.msp`    | `b185682e…a3f6`, `b2cbfb00…a436`                                               |

### Regenerating them

The two example files are synthetic fixtures shipped with the release; the values
above are what the tools print, not analytical results.

```bash
# Fetch the pinned fixtures (outside this repository).
git clone --depth 1 --branch 1.0.4 https://github.com/janusson/MSMCP.git /tmp/MSMCP-1.0.4

# Run the same calls the pages quote, through a real stdio session.
uv run --with "mcp[cli]>=2.2.0" python scripts/capture-examples.py \
    --examples-dir /tmp/MSMCP-1.0.4/examples

# Verify the fixture bytes match the published digests.
shasum -a 256 /tmp/MSMCP-1.0.4/examples/caffeine_spectrum.mgf \
               /tmp/MSMCP-1.0.4/examples/caffeine_library.msp
```

Copy any changed values into `VALUES`, then run `make all`. If a value changes
without an intentional release bump, the build fails before the site ships.

### Headless verification path

`/get-started/` documents an optional stdio smoke test for hosts that have no desktop:
a CI container or a remote shell. The published wheel exposes only the `msmcp` stdio
entry point (upstream's source checkout adds example workflow scripts under
`examples/`), so the page quotes a minimal standard-library client for a wheel-only
headless check. Its captured output uses the same `VALUES.caffeine` numbers asserted
above, so a release change that moves them breaks the build rather than the page.

## Updating the pinned release

1. Read the new tag: `pyproject.toml`, `CHANGELOG.md`, `SCIENTIFIC_VALIDATION.md`,
   `VALIDATION_SIMILARITY.md`, `VALIDATION_SIGNIFICANCE.md`, `README.md`,
   `docs/chromatograms.md`, the tool modules and `instruments.py`.
2. Edit `RELEASE` in `src/data/msmcp.mjs` (version, Python floor, commit and tag
   date). Every command, link and version string derives from it.
3. Re-run `scripts/capture-examples.py` against the new tag and update `VALUES`.
4. Update `TOOLS`, `INSTRUMENT_CLASSES`, `ADDUCTS`, `ENV_VARS`,
   `ACQUISITION_FORMATS`, `LIBRARY_FORMATS` and `VALIDATION_CAPABILITIES` from the
   new source. Update the prose on `/tools/`, `/inputs/`, `/interpretation/`,
   `/validation/` and `/security/` where behaviour changed.
5. Run `make check-upstream` — it fails on any remaining mismatch against the tag.
6. Run `make all`, then `make check-links`, then review the rendered pages.
7. Commit the release bump as one change. Never bump the version without
   re-capturing the values, and never leave an old version string anywhere: the
   build rejects mixed versions.

## Local development

Requires Node 22.12+ (`.node-version` and CI use 24).

```bash
make deps          # npm install, stamped so it only runs when package files change
make ci-deps       # clean lockfile install (npm ci), matching CI
make dev           # Astro dev server at http://localhost:4321
make build         # static build into dist/
make preview       # serve the production build locally
```

Gates, in the order CI runs them:

```bash
make check         # astro check + prettier --check + unit/contract tests (fast, no build)
make verify        # build, then assert every route's HTML, assets and contracts
make test          # unit tests + build verification
make all           # check, then verify — the deterministic offline CI gate
```

Networked maintenance targets, run by the weekly workflow and by hand when
updating the release:

```bash
make deps-sync       # verify package-lock.json satisfies package.json (offline)
make audit           # npm audit; classifies any advisories instead of hiding them
make outdated        # list outdated npm packages
make check-links     # every external URL and pinned documentation anchor
make check-upstream  # site data still matches the pinned MSMCP release
make check-render    # every route in headless Chromium (needs `make preview` in another shell)
```

### Reviewing the finished site locally

```bash
make all                    # must pass: types, formatting, unit tests, build contracts
make build && make preview  # http://localhost:4321
make check-links            # networked link and anchor check
```

Then look at every route in a browser at 390 px, 768 px, 1024 px, 1440 px and
1920 px wide, in both the dark and light (`prefers-color-scheme: light`) themes,
and in print preview. The build checks cannot see layout: horizontal overflow,
welded words inside a flex row, and a table that becomes unreadable on a phone
are all invisible in the HTML.

`make check-render` automates the mechanical part of that review: it opens every
route over the Chrome DevTools Protocol at five widths, emulates both colour
schemes and print media, fails on document overflow, elements that escape the
viewport outside a scroll container, and console errors, and writes screenshots
to `$TMPDIR/msmcp-render` for a human to inspect. It needs a running preview
server and a Chromium binary (`CHROME`, default
`/Applications/Chromium.app/Contents/MacOS/Chromium`).

## Project layout

```text
.
├── astro.config.mjs             # `site` origin — the single source of the canonical URL
├── Makefile                     # deps / dev / build / check / verify / test / networked checks
├── public/
│   ├── favicon.svg
│   ├── og.png                   # 1200x630 link-preview card, from scripts/make-og-card.py
│   └── robots.txt               # sitemap is generated from ROUTES
├── scripts/
│   ├── capture-examples.py      # re-runs the pinned tools and prints the values the site quotes
│   ├── check-links.mjs          # external URL + pinned documentation anchor resolver
│   ├── check-render.mjs         # headless-Chromium overflow, theme and print audit
│   ├── check-upstream.mjs       # drift check against the pinned MSMCP release
│   ├── make-og-card.py          # regenerates og.png by hand when the headline changes
│   └── verify-build.mjs         # per-route and cross-route build contracts
├── src/
│   ├── components/              # header, footer, caution, status badge, figures
│   ├── data/msmcp.mjs           # THE single source of truth (see above)
│   ├── layouts/BaseLayout.astro # head, meta/OG, skip link, header, outline, footer
│   ├── pages/                   # the eight routes plus the generated sitemap
│   └── styles/global.css        # @theme tokens + shared primitives
└── tests/site-contracts.test.mjs # offline unit and invariant tests
```

## Design and accessibility decisions

- **Pacific Twilight aesthetic:** a deep marine-night canvas, cyan tide accent
  and warm parchment headings for the dark theme, paired with a warm-paper
  light theme under `prefers-color-scheme: light`. The tokens live in
  `src/styles/global.css`; no decorative imagery or redraw-on-scroll effects.
- Semantic landmarks on every route: one `<h1>`, non-skipping heading order,
  distinct `<nav>` labels, a focusable `<main>` skip target, and
  `aria-current="page"` on the current route.
- The current route is marked by weight and underline as well as colour, so the
  state does not depend on colour perception.
- Disclosure uses native `<details>`/`<summary>`, which print expanded and work
  without JavaScript.
- Tables are wrapped in a keyboard-reachable, horizontally scrolling region so a
  wide matrix scrolls inside its own box instead of widening the document.
- WCAG AA contrast in both palettes is asserted from the CSS tokens by the unit
  tests. Code and terminal surfaces stay dark in both themes and use their own
  foreground tokens.
- `prefers-reduced-motion` is respected; the only motion is a short card
  transition, removed under the preference.
- Print styles drop navigation and outline, expand disclosures, avoid breaking
  inside cards and tables, and append visible URLs for external links.
- The only scientific graphic is the glucose isotope figure. It plots captured
  tool output, labels both axes (including the ×10 zoom panel), carries a text
  description for assistive technology, and repeats every value in a table.
  There are no decorative spectra or invented peak plots anywhere else.

## Ecosystem, privacy and optional-model disclosures

- The landing page and footer link the related projects: **MassFlow**
  (`github.com/janusson/MassFlow`), **ChromaMCP**
  (`github.com/janusson/ChromaMCP`) and **MassPilot** (its public description
  at `ericjanusson.ca/projects/#masspilot`, because its repository is private).
  None is described as a runtime dependency or shipped integration.
- The security and get-started pages state that the **core server** makes no
  runtime network calls, while the optional DreaMS embedding backend downloads
  its pre-trained checkpoint on first use and LSM-MS2 loads only a checkpoint
  path supplied by the operator. The same disclosure is a required caution on
  the overview, tools, interpretation, get-started and security pages, checked
  by `verify-build`.
- `/get-started/` documents the offline wheelhouse install from
  `docs/distribution.md`; the core wheelhouse deliberately excludes optional
  extras and model weights.

## Provenance of the examples on the site

- **Library search demo:** reproduces the synthetic caffeine fixtures shipped in
  release 1.0.4 (`examples/caffeine_spectrum.mgf` against
  `examples/caffeine_library.msp`). Because the query duplicates a library record,
  this verifies tool mechanics only — not identification accuracy or statistical
  significance. Production `search_library` reports no p-values, q-values or
  calibrated FDR.
- **Isotope envelope:** `annotate_isotopes("C6H12O6", isotopologues=3)` output,
  matching `SCIENTIFIC_VALIDATION.md` without rounding.
- **Cosine, adduct and precursor examples:** captured from the pinned tools with
  the calls shown on the page.

## Deployment

**Host: GitHub Pages · domain: `msmcp.dev` · DNS: Cloudflare (DNS only).**
`.github/workflows/pages.yml` is Astro's official deployment workflow
(`withastro/action@v6`, `actions/deploy-pages@v5`) with one addition: a `gate` job
that `build` depends on, so a failing check cannot reach Pages. Pull requests run
the gate and the build and stop before the deploy job.

The site has a build step, so Pages must publish **from GitHub Actions**, not from
a branch: `dist/` is gitignored, and a branch source would publish this
repository's Markdown instead of the built site.

### Repository settings (one-time, owner action)

1. **Settings → Pages → Build and deployment → Source: GitHub Actions.**
2. **Settings → Pages → Custom domain: `msmcp.dev`**, then Save.

Set the custom domain in the settings UI, **not** with a `CNAME` file: with a
custom GitHub Actions workflow as the publishing source, GitHub ignores any CNAME
file and the repository setting is the source of truth. That is why this
repository deliberately has no `public/CNAME`.

### DNS records required at Cloudflare

Cloudflare is **DNS only** here — GitHub Pages serves the site and GitHub's
certificate provides HTTPS.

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

Every record must stay **DNS-only (grey cloud)**: with Cloudflare's proxy in
front, the certificate challenge cannot reach GitHub and _Enforce HTTPS_ stays
unavailable. `www.msmcp.dev` redirects to the apex once both resolve; no redirect
rule is needed.

### HTTPS

`.dev` is on the HSTS preload list, so browsers refuse plain `http://` with no
fallback. GitHub issues the certificate automatically once the records resolve
(DNS changes can take up to 24 hours); then tick **Enforce HTTPS** under
Settings → Pages.

### Verify a deploy

```bash
dig +short msmcp.dev                                     # the four 185.199.10x.153 addresses
dig +short www.msmcp.dev CNAME                           # janusson.github.io.
curl -sSI https://msmcp.dev | head -3                    # 200 once the certificate is issued
curl -sSI https://www.msmcp.dev | head -3                # redirect to the apex
```

The Actions run is the other check: `Gate`, `Build` and `Deploy` appear
separately, and a failed gate means nothing was published.

### Hosting history

Cloudflare Pages was considered and rejected: this repository exists to host the
site, and a second host for the same content would split the canonical URL.
Cloudflare's role is DNS only — no Pages, Workers, server or backend. To change
the canonical origin, edit `site` in `astro.config.mjs` and the custom domain in
Settings → Pages; `verify-build` asserts every canonical URL against it.

---

_MIT licensed — see [LICENSE](LICENSE). Copyright (c) 2026 Eric Janusson._
