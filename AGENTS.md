# AGENTS.md — msmcp-site

Instructions for coding agents working in this repository.

## Local-first qualification and CI

- Run the documented local checks before integration: `make ci-deps`, then `make all` (types, formatting, unit/contract tests, build and post-build contract checks). Networked checks such as `make check-examples`, `make check-upstream`, `make check-links` and `make check-render` are opt-in locally and run in the weekly maintenance workflow where applicable. Hosted CI mirrors these checks and does not replace local verification.
- Qualification evidence must name the exact candidate commit (SHA) and the relevant dependency/Node versions. Report local verification as local; a missing, cancelled, skipped or incomplete run is not a pass.
- This is a public repository: eligible free automatic GitHub Actions CI on standard GitHub-hosted runners is retained for push and pull requests. Do not add paid or larger runners.
- Automatic public deployment and maintenance remain enabled: `.github/workflows/pages.yml` publishes GitHub Pages from `main` and runs its `gate` job on pull requests; `.github/workflows/weekly-maintenance.yml` remains on its weekly schedule plus manual dispatch. Do not disable these deployments or schedules.
- Workflows keep `concurrency` configured: superseded pull-request runs are cancelled (`cancel-in-progress: true`), while production `main` Pages deployments serialize and must not be cancelled (`cancel-in-progress: false`), and weekly maintenance must not cancel (`cancel-in-progress: false`).
- The GitHub Actions additional spending budget is $0. Do not enable paid features or dispatch hosted workflows without explicit owner authorization.
- Never weaken tests, scientific validation or tolerances, branch protections, rulesets or deployment/release safeguards to reduce CI usage.
