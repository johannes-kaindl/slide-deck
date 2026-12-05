# Contributing to Slide Deck

Thanks for your interest in improving **Slide Deck** — an Obsidian plugin that turns a Markdown note into a slide deck and exports it to PDF or a PNG image series, with live readability checks.

Contributions of all sizes are welcome: bug reports, fixes, docs, and features. Before you start, please skim [`AGENTS.md`](AGENTS.md) in the repo root — it holds the detailed engineering conventions — and [`docs/internal/architecture.md`](docs/internal/architecture.md) for the architecture and module layout. This document is the contributor-facing summary. The conventions below follow the workspace's leading **comply-or-explain** convention: deviate when you have a good reason, and say why in the PR.

## Branch model

- `main` is always green — it must build, pass tests, and typecheck at every commit.
- Do feature work on a `feat/<name>` branch.
- Merge into `main` with `--no-ff` so the history keeps the merge structure.
- Direct pushes to `main` happen only with explicit authorization.

## Commits

- Follow [Conventional Commits](https://www.conventionalcommits.org/): `feat|fix|docs|chore|refactor|test(scope): …`. The description itself may be written in German.
- Stage **only the files you actually touched**. Never use `git add -A`.
- When an AI tool made a substantial contribution to a commit, add a trailer:

  ```
  Co-Authored-By: Claude Opus <Version> (1M context) <noreply@anthropic.com>
  ```

- Don't bypass the pre-commit hooks (no `--no-verify`).

## Tags and remotes

- Releases are tagged with [SemVer](https://semver.org/) **without** a `v` prefix — e.g. `0.1.0`, not `v0.1.0`.
- [Forgejo](https://git.jkaindl.de/jkaindl/slide-deck) is the canonical, primary remote (`origin`).
- GitHub carries the releases again (since 2026-09-24): the release script pushes the branch and the tag to `github` (`git@github.com:johannes-kaindl/slide-deck.git`), and the tag triggers the release workflow. It is not a place for contributions — open those on Forgejo.

## Quality gate

Run these locally before you commit, and make sure they are green:

- **Tests:** `npm test` — runs the absolute-path guard, the core purity check, the bundle smoke test, and the Vitest suite.
- **Typecheck:** `npx tsc --noEmit` — must be clean.
- **Lint:** `npm run lint` — reproduces the Obsidian community review ESLint checks.
- **Pre-commit hooks:** let them run; don't skip them with `--no-verify`.

The project is test-driven, so new behavior should arrive with tests.

## Architecture constraint — pure core

The plugin code lives in [obsidian-kit](https://git.jkaindl.de/jkaindl/obsidian-kit) under `src/apps/slide-deck/` and is vendored into `src/vendor/kit-app/slide-deck/`; change it there, never in the copy.

`src/vendor/deck-core/**` (the vendored core, pinned from the [`deck-core`](https://git.jkaindl.de/jkaindl/deck-core) repo) must remain **Obsidian-free** — `pure/` additionally free of any DOM/window access, `dom/` may touch a document but not Obsidian. A purity check script (`scripts/check-core-purity.mjs`) enforces both tiers, plus the vendored `src/vendor/kit/`, as part of `npm test`. See [`AGENTS.md`](AGENTS.md) for the full module layout and the pure-core ↔ adapter seam.

All user-facing strings (UI labels, commands, notices) go through the app's string module in obsidian-kit (`src/apps/slide-deck/strings.ts`) with English canonical + German translation; never hard-code UI text — see [`AGENTS.md`](AGENTS.md) § Conventions.

## Where to work

- File issues and open pull requests on **Forgejo**: <https://git.jkaindl.de/jkaindl/slide-deck>. (GitHub only carries the releases, not the place for contributions.)
- For larger features, work through **brainstorm → spec → plan → TDD**, and keep the resulting artefacts out of the repository (the maintainer keeps them in a private project folder; for a contribution, put the design in the pull request description). Smaller fixes can go straight to a `feat/<name>` branch with tests.
- The detailed conventions live in [`AGENTS.md`](AGENTS.md); the architecture and module layout live in [`docs/internal/architecture.md`](docs/internal/architecture.md).

## License of contributions

This project is dual-licensed by content type:

- **Code** is licensed under **AGPL-3.0-or-later** (see [`LICENSE`](LICENSE)). By contributing code, you agree that your contribution is licensed under AGPL-3.0-or-later.
- **Documentation and other text** is licensed under **CC BY-SA 4.0** (see [`LICENSE-DOCS`](LICENSE-DOCS)). By contributing docs, you agree that your contribution is licensed under CC BY-SA 4.0.

A commercial dual-license is available on request for users for whom the AGPL copyleft is not a fit.
