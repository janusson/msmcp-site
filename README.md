# msmcp-site

Source for the [MSMCP](https://github.com/janusson/MSMCP) project site — a static,
no-JavaScript documentation site about a local Model Context Protocol server for
computational mass spectrometry.

**Live at:** https://msmcp.dev — deployed from this repository to GitHub Pages.

The site documents **MSMCP 1.1.0** (tag commit `4f5a89e`; published on PyPI
2026-12-17T23:57Z and GitHub Release 2026-12-17T23:58Z), the latest publicly verified
release. It exists to answer, for an analytical chemist who understands LC-MS/MS but
not MCP internals:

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
| `/tutorials/`      | Tutorials      | Five concise reproducible tutorials: accurate mass, isotope/adduct, MS/MS comparison, ambiguity, evidence  |
| `/get-started/`    | Get started    | Pinned install, allowed root, health check, client configurations, extras, troubleshooting                 |
| `/tools/`          | Tools          | Eleven task-oriented guides, then the complete reference for all 16 registered tools                       |
| `/inputs/`         | Inputs         | Compatibility matrices, library formats, missing-metadata rules, supported vs validated                    |
| `/interpretation/` | Interpretation | The chain from measurement to unsupported inference; mass error, isotopes, cosine, ranking, identification |
| `/validation/`     | Validation     | Status vocabulary, capability matrix, per-status evidence and limitations                                  |
| `/security/`       | Security       | Trust boundary, local data, structured errors, configuration defaults, limitations, permanent out-of-scope |

The route table lives in `src/data/msmcp.mjs` (`ROUTES`). The header, footer,
landing-page route grid, `sitemap.xml` and the build verifier all derive from it,
so adding a route means adding one entry and one page.

### Why routes rather than one page

The previous site was a single long page. Once the content had to cover two
workflows, five tutorials, eleven task guides, a compatibility matrix, a validation
matrix, a configuration reference and a full tool reference, a single document
became the wrong shape: it mixed reference material into the landing narrative and pushed
against the document-size contract. Focused routes keep the landing page to a
thirty-second answer and let each reference page carry its own outline.

### Why no site search

Nine routes with per-page outlines, a persistent header and inline cross-links
are navigable without search. A static search would need either a client-side
index (this site ships zero JavaScript by contract) or a third-party service
(no third parties, no telemetry). The decision is therefore: no search. If the
site ever grows past roughly a dozen routes, revisit it with a pre-built static
index — not with a runtime dependency.

### Why no structured data (JSON-LD)

JSON-LD requires a `<script>` element, and the build contract forbids every
script element to keep the zero-JavaScript guarantee verifiable. The metadata
that actually matters for this site — canonical URL, title, description, author,
robots directives, Open Graph and Twitter cards, and a `llms.txt` alternate link —
is in `<head>` on every route. Machine-readable discovery uses a generated plain-text
`/llms.txt` rather than JSON-LD; `llms.txt` is an optional convention, not an
interoperability guarantee.

## Single source of truth

`src/data/msmcp.mjs` is the only place the following are written down:

- release version, Python floor, repository, tagged commit, PyPI and GitHub URLs;
- the three install commands and the client configuration arguments;
- the generated `llms.txt` and all page metadata;
- the registered tool inventory, with inputs, outputs, file/reference/state
  behaviour, limits and caveats;
- acquisition and library format matrices, including SQLite and the opt-in
  synthetic demonstration fallback;
- instrument-class defaults, the 14 canonical adducts, environment variables and
  their defaults;
- validation capabilities, statuses, evidence classes and limitations;
- the captured scientific values and fixture digests, mirrored by the executable
  example specification in `tests/fixtures/scientific-examples.json`;
- the route table;
- the caution texts and which pages must carry them.

Pages import these values. They do not re-type them.

## How the claims are checked

Three layers, deliberately separate:

| Layer                      | Command                           | Proves                                                                                                                                                                                                                                                                                                                                                                                                                                             | Needs network |
| -------------------------- | --------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------- |
| Unit and invariant tests   | `make unit-test`                  | Helpers, parsing, palette contrast, data-module invariants, lockfile/Node pins, config snippets                                                                                                                                                                                                                                                                                                                                                    | No            |
| Build contracts            | `make verify` (inside `make all`) | Every route built; one entry per registered tool; tolerance, default, adduct, format and validation cells match the data module; cautions present; captured values and digests unchanged; tutorial sections and configs checked; every release string is the pinned version; internal routes and anchors resolve; no scripts, no insecure or untrusted links, no local absolute paths; sitemap and llms.txt list exactly the routes; zero JS files | No            |
| Upstream drift check       | `make check-upstream`             | Data module matches the pinned tag's `pyproject.toml`, tool registrations, `instruments.py`, adduct table, README configuration table, library suffixes, pinned documents; PyPI **latest** equals `RELEASE.version`; GitHub Release and tag commit match                                                                                                                                                                                           | Yes           |
| Executable examples check  | `make check-examples`             | Runs the published `msmcp==1.1.0` wheel over real stdio; checks all six quantitative examples with explicit tolerances, fixture SHA-256 hashes, and the structured error contract                                                                                                                                                                                                                                                                  | Yes           |
| Live link and anchor check | `make check-links`                | Every external HTTPS URL resolves, and every `blob/<ref>/*.md#heading` link names a heading that still exists at that tag                                                                                                                                                                                                                                                                                                                          | Yes           |

`make all` runs the first two. The networked checks are opt-in locally and run in
the weekly maintenance workflow (except `check-examples`, which needs `uvx` and is
run explicitly on release synchronization), because the CI gate stays deterministic
and offline.

### What is machine-checked, and what still needs a human

Machine-checked:

- release metadata and every printed version string;
- the registered tool inventory and that every tool entry carries a call;
- instrument-class tolerances, environment defaults and the adduct list,
  compared cell by cell against the data module — and, by `check-upstream`,
  against the release itself;
- format matrices and validation statuses;
- the exact captured scientific values and fixture digests (three synthetic fixtures);
- the five tutorial sections and their quantitative values;
- client configuration snippets for Claude Desktop/mcpServers, Zed, VS Code, OpenCode
  and Codex;
- `llms.txt`, author metadata, sitemap and robots;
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
| Version, Python floor, extras                        | `pyproject.toml` at tag `1.1.0`                                                                              |
| Published on PyPI as 1.1.0                           | `https://pypi.org/pypi/msmcp/json` (checked by `check-upstream`)                                             |
| Tool names, arguments, defaults, limits              | `src/msmcp/tools/*.py` at `1.1.0`                                                                            |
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
| Offline wheelhouse procedure and distribution notes  | `docs/distribution.md` at `1.1.0`                                                                            |
| Registry manifest and ownership marker               | `server.json` and PyPI metadata at `1.1.0` (marker checked by `check-upstream`)                              |
| Optional DreaMS checkpoint / offline provisioning    | `src/msmcp/models/backends.py`, README configuration table (`MSMCP_DREAMS_CKPT`)                             |
| Structured error contract and annotations            | `docs/protocol-error-contract.md`, `src/msmcp/protocol.py`, published 1.1.0 stdio probe                      |
| 1.1.0 research records                               | `VALIDATION_MATCHING_59.md`, `VALIDATION_SIGNED_EMBEDDING_103.md`, `VALIDATION_NULL_MODEL_12_51.md`          |

Prose lags resolved in favour of the published artefact:

- The `1.1.0` tag README status line still says `1.0.4` is current, while PyPI
  published `msmcp 1.1.0` (2026-12-17T23:57Z), GitHub Release `1.1.0` was published
  (2026-12-17T23:58Z) and annotated tag `1.1.0` resolves to commit
  `4f5a89eb5cbcf9400c8c194c76158c62c77f40fa`. `check-upstream` now fails unless
  PyPI latest, the GitHub Release and the tag commit all agree with the site's
  pinned release, so this class of stale prose cannot silently persist.
- Upstream `examples/reproducible_workflows.py` still describes `1.0.2` and 15 tools
  in its docstring; the released wheel independently reported `1.1.0` and 16 tools
  during qualification. The site follows the published package.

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
`make verify`; the machine-readable specification of inputs, units, expected
outputs, tolerances, assumptions, version, fixture provenance and limitations is
`tests/fixtures/scientific-examples.json`, executed by `scripts/verify-examples.py`.

| Value                   | Call                                                                        | Captured                                                                       |
| ----------------------- | --------------------------------------------------------------------------- | ------------------------------------------------------------------------------ |
| Glucose envelope        | `annotate_isotopes("C6H12O6", isotopologues=3)`                             | M 180.0634 / 1.0000, M+1 181.0668 / 0.0686, M+2 182.0680 / 0.0143              |
| Proton adduct           | `predict_adduct_offset("[M+H]+")`                                           | +1.007276 Da, positive, charge +1                                              |
| Passing precursor       | `validate_precursor(180.0634, 180.0628)`                                    | 3.33 ppm, PASSED, generic 5.0 ppm                                              |
| Rejected precursor      | `validate_precursor(194.0804, 194.0831)`                                    | 13.91 ppm, REJECTED                                                            |
| Cosine                  | three peaks against the same three plus one unmatched                       | 0.9132; 3/3 query matched; 3/4 reference utilised; ±0.020 Da                   |
| Caffeine fixture search | `list_spectra` → `load_spectrum` → `search_library` → `check_search_status` | Caffeine 1.0000, C8H10N4O2, 195.0877; 4 records excluded by the precursor gate |
| Fixture digests         | `sha256sum examples/caffeine_spectrum.mgf examples/caffeine_library.msp`    | `b185682e…a3f6`, `b2cbfb00…a436`                                               |

### Executable specification and verification

The example inputs, units, expected outputs, tolerances, assumptions, package
version, fixture provenance and interpretation limitations are recorded in
`tests/fixtures/scientific-examples.json`. Three synthetic fixtures live under
`tests/fixtures/`: the two caffeine files copied byte-for-byte from the published
`1.1.0` tag and an additional synthetic ambiguous-match library written for the
tutorial page. Their SHA-256 hashes are asserted before any tool runs.

```bash
# Run every scientific example against the published msmcp==1.1.0 wheel.
make check-examples

# Write a machine-readable verification receipt (tutorial 5 evidence record).
python3 scripts/verify-examples.py --json-out /tmp/msmcp-examples-receipt.json
```

`scripts/verify-examples.py` launches the published wheel over real stdio
JSON-RPC, never adjusts expected values to make a check pass, verifies the
structured error contract and leakage rules, and checks that the server reports
version `1.1.0` with 16 tools. It complements `scripts/capture-examples.py`,
which prints raw tool output when capturing a new release; both scripts read the
single release version from `src/data/msmcp.mjs` instead of hard-coding it.

To refresh an example after a real upstream change, run the pinned capture
script against the new tag, investigate any discrepancy, update `VALUES`, the
JSON specification and the tutorials page together only after confirming the
cause, then run `make all` and `make check-examples`. Never weaken a tolerance
just to make a check green.

### Headless verification path

`/get-started/` documents an optional stdio smoke test for hosts that have no desktop:
a CI container or a remote shell. The published wheel exposes only the `msmcp` stdio
entry point (upstream's source checkout adds example workflow scripts under
`examples/`), so the page quotes a minimal standard-library client for a wheel-only
headless check. Its captured output uses the same `VALUES.caffeine` numbers asserted
above, so a release change that moves them breaks the build rather than the page.

## Release synchronization

`src/data/msmcp.mjs` is the single authoritative release-version input. Pages,
metadata, `sitemap.xml`, `llms.txt` and the capture/verification scripts derive the
version, commit and commands from it; `verify-build` rejects mixed release strings
in the built HTML (`MSMCP x.y.z`, `msmcp==x.y.z`, `release/tag/PyPI as x.y.z`) and
welded versions such as `MSMCP1.1.0`.

`scripts/check-upstream.mjs` locks the site to published reality rather than just a
source tag:

- the pinned tag's `pyproject.toml`, tool registrations (including
  `assess_acquisition_comparability`), instrument classes, 14 adducts, README
  configuration table (13 environment variables), formats and pinned documents
  must match the data module;
- PyPI **latest** (`info.version`) must equal `RELEASE.version`, and the release
  artifact list must include it;
- GitHub Release `v` must be published (not draft/prerelease) and annotated tag
  `v` must resolve to `RELEASE.commit`;
- the PyPI description must carry the MCP Registry ownership marker.

This check caught the Phase 0 discrepancy that `msmcp 1.1.0` was published while
the site still pinned `1.0.4`. The site follows PyPI/GitHub Release/tag metadata
over stale README prose (the 1.1.0 tag README status line still says 1.0.4).

### Updating the pinned release

1. Read the new tag: `pyproject.toml`, `CHANGELOG.md`, `SCIENTIFIC_VALIDATION.md`,
   `VALIDATION_*.md`, `README.md`, `docs/`, the tool modules and `instruments.py`.
2. Edit `RELEASE` in `src/data/msmcp.mjs` (version, Python floor, commit and tag
   date); update `tests/fixtures/scientific-examples.json` version and docs links.
3. Re-run `scripts/capture-examples.py` against the new tag, investigate changes,
   then update `VALUES`, the example specification and tutorials only as justified.
4. Update `TOOLS`, `INSTRUMENT_CLASSES`, `ADDUCTS`, `ENV_VARS`,
   `ACQUISITION_FORMATS`, `LIBRARY_FORMATS` and `VALIDATION_CAPABILITIES` from the
   new source and update affected prose.
5. Run `make check-upstream` (must agree with published PyPI/Release/tag), `make
all`, `make check-examples`, `make check-links`, and `make check-render`.
6. Commit the release bump as one coherent change; open a draft PR. Do not merge
   or deploy without owner authorization.

### Maintenance mode (2026-12-28)

The site is synchronized with MSMCP 1.1.0, the latest published release (PyPI,
GitHub Release and annotated tag agree; re-verified 2026-12-28 via
`make check-upstream`). MSMCP 1.2.0 is not published as of that date; when it
ships, follow "Updating the pinned release" above.

Active development has stopped. Future changes are limited to:

- release synchronization when a new MSMCP version is published;
- defect, security and compatibility fixes;
- documentation corrections required to keep the site accurate for the
  published release.

New sections, redesigns and feature work are out of scope. Dependency updates
follow the standing policy: patch/minor toolchain bumps are acceptable when the
deterministic gate (`make all`) stays green; forcing or major upgrades need an
explicit justification recorded in the "Technical maintenance review" notes.

### 1.2.0 candidate synchronization checklist (prepared 2026-12-30)

**Status: NOT PUBLISHED — do not sync production content.** As of 2026-12-30 the
upstream annotated tag `1.2.0` resolves to commit
`dc91e64452e6e1c7bb712e08b9ea25d9592f5326` (2026-12-28), but PyPI latest is
1.1.0 (no 1.2.0 files) and GitHub Releases has no 1.2.0 entry. Production
content stays pinned to 1.1.0. Candidate changes are prepared separately on a
local candidate branch; do not merge, publish or deploy them until the
publication checks pass and the owner authorizes the sync.

- [ ] Verify PyPI latest is 1.2.0 with artifacts, `requires-python >=3.13` and
      the registry ownership marker; record publication timestamps and artifact
      hashes from PyPI rather than inventing them.
- [ ] Verify GitHub Release 1.2.0 is published (not draft/prerelease) and tag
      `1.2.0` still resolves to the recorded commit; re-read the tag commit and date.
- [ ] Update `RELEASE` (version, commit, taggedAt), fixture/example-spec versions
      and provenance, README release facts, and every release-derived string.
- [ ] Sync the 1.2.0 change set: raw signed embedding cosine in `[-1, 1]` under
      `msmcp.search.similarity.embedding.signed.v1`; `MSMCP_LIBRARY_VALIDATION_MODE`
      (`cached` default / `strict`) and `MSMCP_LIBRARY_VALIDATION_CACHE`; validation
      receipt statuses, cache failures and post-scan recheck; unchanged 16-tool
      inventory, tool arguments, structured error contract, packaging and Python
      floor; `docs/upgrading.md` and `docs/roadmap.md` links.
- [ ] Re-capture every quantitative example against the published 1.2.0 wheel
      with `scripts/capture-examples.py`; investigate any difference; update
      `VALUES`, the example spec and tutorials only from captured output; run
      `make check-examples` within declared tolerances.
- [ ] Run `make all`, `make check-upstream` (including the `server.json` version
      check), `make check-links`, `make check-examples` and `make check-render`.
- [ ] Obtain owner review/authorization, then commit the coherent release sync
      and deploy through the gated Pages workflow.

## Independent onboarding qualification (2026-12-18)

Performed against the published `msmcp==1.1.0` wheel:

- **Pinned uvx launch:** `initialize` reported version `1.1.0`, `tools/list`
  advertised 16 tools, representative chemistry/cosine/library calls succeeded.
- **Clean offline install:** built a 38-wheel wheelhouse from tag `1.1.0` using
  the documented `uv export` / `pip download` steps, installed into a fresh
  Python 3.13 venv with `pip --no-index --find-links`, and confirmed version
  `1.1.0` + 16 tools over stdio.
- **Optional dependency failures reproduced:** missing imaging extra returned
  `MISSING_DEPENDENCY` with the `msmcp[imaging]` recovery; SMILES without RDKit
  returned `MISSING_DEPENDENCY` with the `msmcp[chem]` recovery; `dreams`/`lsm-ms2`
  without backend/checkpoint returned `BACKEND_UNAVAILABLE` recommending
  `MSMCP_DREAMS_CKPT` / `MSMCP_LSM_MS2_CKPT` or classical scoring.
- **Malformed/boundary inputs reproduced:** malformed mzML → `MALFORMED_FILE`;
  unsupported library → `UNSUPPORTED_FORMAT`; `/etc/hosts` → `PATH_OUT_OF_ROOT`;
  unknown argument → `UNKNOWN_ARGUMENT` with sanitized `field_paths`; malformed
  job ID → `INVALID_ARGUMENT`; unknown well-formed job ID → successful
  `Failed (not found)`; after every error `ping()` still succeeded.
- **Client configurations:** Claude Desktop/mcpServers, Zed, VS Code portable
  `mcpServers`, OpenCode V2 `mcp.servers` and Codex `[mcp_servers.msmcp]` snippets
  were checked against official documentation on 2026-12-18; JSON forms are parsed
  by the build checks. No desktop host was launched in this qualification, and the
  site labels them as schema/document-reviewed rather than host-tested.

The reproduced failures above are the basis of the `/get-started/#troubleshooting`
entries; hypothetical failures were not added.

## Discoverability and metadata review (2026-12-18)

- Every route has a unique title, 50+ character description, canonical URL,
  Open Graph/Twitter card, author and robots metadata; `/sitemap.xml` lists all
  nine routes and `robots.txt` points at it.
- `/llms.txt` is generated from the data module with the release version, install
  command, 16-tool inventory, page descriptions, environment variables and
  interpretation cautions. It is treated as an optional orientation convention,
  not a standalone interoperability guarantee.
- JSON-LD remains deliberately excluded because the zero-JavaScript build
  contract forbids `<script>` elements; metadata and semantic HTML carry the
  indexable information instead.
- Repository, PyPI, release, changelog, citation, licence, validation and related
  project links are cross-checked by `make check-links`.

## Technical maintenance review (2026-12-18; dependency update 2026-12-31)

- **Dependency advisories (2026-12-31):** `npm audit` on `main` reports 5
  findings (3 moderate, 2 high) in the build-time `astro → svgo → css-select →
css-what/domutils` chain: `css-what` 7.0.0 (GHSA-4x64-245j-54h4,
  GHSA-2xp8-p559-r942, GHSA-9j36-46c5-8qff), `domutils` 3.2.2
  (GHSA-42h4-gpjh-8xhf, GHSA-qx47-vpjg-465w, GHSA-f3vc-4w2g-4762,
  GHSA-5pwf-qwq7-cwxj, GHSA-pvqx-4ghw-x6gp, GHSA-67qx-9g9r-35qr), plus the
  dependent `css-select`, `svgo` and `astro` entries. All are transitive
  build-time packages; there is no runtime exposure because the site emits zero
  client JavaScript and does not pass untrusted SVG/CSS to SVGO. The compatible
  parts of Dependabot PRs #42 (prettier 3.10.3) and #44 (astro 7.5.3) are
  included; astro 7.5.3+ still resolves the same SVGO chain.
- **SVGO override semver exception:** `svgo@4.1.0` declares
  `css-select: ^6.0.0` and `css-what: ^7.0.0`, while the patched releases are
  outside those ranges (`css-select@7.0.0`, `css-what@8.1.0`, bringing
  `domutils@4.1.2`). Package `overrides` pin `css-select@7.0.0` and
  `css-what@8.1.0` deliberately, without `npm audit fix --force` or an Astro
  downgrade. Compatibility evidence: SVGO's used API subset (`css-select`
  `is`/`selectAll`/`selectOne`; `css-what` `parse`/`stringify`/enums) is
  present, `svgo.optimize` with `preset-default`,
  `removeAttributesBySelector` and `reusePaths` produces the same output on
  `main` and this candidate, and an executable regression test in
  `tests/site-contracts.test.mjs` runs those plugins. `npm audit` reports zero
  findings; `make all` and the full qualification suite pass.
- **Override removal condition:** remove both `overrides` only when an upstream
  `svgo` release declares patched compatible ranges (or pulls patched
  `css-select`/`css-what`/`domutils` itself) and a clean `npm ci`, `npm audit`
  (zero findings), `make deps-sync`, `make all` and the unchanged SVGO
  regression test pass with the overrides removed. Do not remove them earlier
  just because the audit is clean. Keep the regression test with any future
  SVGO update.
- **CI:** weekly maintenance now reads `.node-version` (24) like the Pages gate;
  the Pages gate still runs the full offline `make all` before build/deploy.
- **Accessibility/responsive/print:** `make check-render` passed across 9 routes ×
  5 viewports, both colour schemes and print. The print stylesheet pins a
  high-contrast light palette so printing from a dark-mode browser does not put
  dark-theme text tokens on white paper.
- **Asset/build sizes:** HTML stays under the 120 KB per-page budget, zero JS files
  emitted, one CSS bundle, one OG image and favicon.
- **Documentation consistency:** 16 tools, 13 environment variables, 9 routes and
  release 1.1.0 agree across the data module, pages, README and checks.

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
make check-upstream  # site data still matches the published MSMCP release
make check-examples  # verify scientific examples against the published wheel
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
│   ├── verify-examples.py       # asserts scientific examples, tolerances and error contract against the wheel
│   ├── check-links.mjs          # external URL + pinned documentation anchor resolver
│   ├── check-render.mjs         # headless-Chromium overflow, theme and print audit
│   ├── check-upstream.mjs       # drift check against published PyPI/Release/tag and source
│   ├── make-og-card.py          # regenerates og.png by hand when the headline changes
│   └── verify-build.mjs         # per-route and cross-route build contracts
├── src/
│   ├── components/              # header, footer, caution, status badge, figures
│   ├── data/msmcp.mjs           # THE single source of truth (see above)
│   ├── layouts/BaseLayout.astro # head, meta/OG, author, llms link, skip link, header, outline, footer
│   ├── pages/                   # nine routes, generated sitemap and generated llms.txt
│   └── styles/global.css        # @theme tokens + shared primitives
├── tests/
│   ├── fixtures/                # synthetic scientific fixtures + scientific-examples.json spec
│   └── site-contracts.test.mjs  # offline unit and invariant tests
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
  runtime network calls, while optional DreaMS/LSM-MS2 embedding backends may
  download or load weights (`openWorldHint=true` on `compute_cosine` and
  `search_library`). `MSMCP_DREAMS_CKPT` and `MSMCP_LSM_MS2_CKPT` accept
  pre-provisioned local checkpoints for offline inference. The same disclosure is
  a required caution on the overview, tutorials, tools, interpretation, get-started
  and security pages, checked by `verify-build`.
- `/get-started/` documents the offline wheelhouse install from
  `docs/distribution.md`; the core wheelhouse deliberately excludes optional
  extras and model weights. `MSMCP_JOB_DB` optionally persists search-job records
  in local SQLite; the default remains in-process, and interrupted work is never
  resumed.
- Failed tool calls return `isError: true` with a stable
  `structuredContent.error` (`code`, `category`, sanitized `field_paths`,
  input-free message and recovery). Scientific negatives and insufficient-evidence
  statuses remain successful results; unknown arguments are rejected; the stdio
  session survives errors.

## Provenance of the examples on the site

- **Library search demo:** reproduces the synthetic caffeine fixtures shipped in
  release 1.1.0 (`examples/caffeine_spectrum.mgf` against
  `examples/caffeine_library.msp`, copied into `tests/fixtures/` with matching
  SHA-256 digests). Because the query duplicates a library record, this verifies
  tool mechanics only — not identification accuracy or statistical significance.
  Production `search_library` reports no p-values, q-values or calibrated FDR.
- **Ambiguous library tutorial:** uses a synthetic `ambiguous_library.msp` written
  for this site; all three records are fabricated and share the query precursor to
  demonstrate why a ranked list is not an identification.
- **Isotope envelope:** `annotate_isotopes("C6H12O6", isotopologues=3)` output,
  matching `SCIENTIFIC_VALIDATION.md` without rounding.
- **Cosine, adduct and precursor examples:** captured from the pinned tools with
  the calls shown on the page; verified by `scripts/verify-examples.py`.
- **Comparability example:** captured structuredContent from
  `assess_acquisition_comparability` on explicit residuals and declared profiles;
  observed residual ranges are not confidence intervals.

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
