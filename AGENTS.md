# AGENTS.md — Git Free (Gitfree)

## What this is

A VS Code extension: an MIT fork of GitLens, rebranded **Git Free**. Extension id `yassine.gitlens`,
publisher `Yassine`; the version is the `version` field in `package.json`. Active branch: `main`.

Fork-specific behaviour to preserve:

- The Commit Graph is available in every repo — public, private, signed-out — with no account or trial.
- Telemetry is removed. The extension never calls GitKraken servers for accounts, promos, product
  config, or AI token usage.

## Layout

```
src/                 extension host + webview apps
src/webviews/apps/   Lit webviews (graph, settings, welcome, rebase, ...)
packages/            TypeScript packages built with project references
packages/plus/ai     AI features (commit messages); has its own tests
scripts/             build + codegen (build.mjs, localization.mjs, generateContributions.mts)
patches/             pnpm patches
dist/                build output (gitignored)
```

## Working notes

`progress.md` and `todo.md` live at the repository root and are tracked; they are excluded from the
VSIX (`.vscodeignore`) so the package stays project-only.

## Commands

| Task                              | Command                                      |
| --------------------------------- | -------------------------------------------- |
| Install deps                      | `pnpm install`                               |
| Build TS packages                 | `pnpm run build:packages`                    |
| Watch (extension + webviews)      | `pnpm run watch`                             |
| Run extension from source         | `pnpm run dev:launch` (or F5)                |
| Production bundle into `dist/`    | `pnpm run bundle:desktop`                    |
| Build + package + install VSIX    | `python install.py`                          |
| Typecheck webviews                | `npx tsc -b tsconfig.browser.json`           |
| Typecheck one package             | `npx tsc -b packages/plus/ai`                |
| Lint                              | `pnpm exec oxlint --type-aware --type-check` |
| Format check                      | `pnpm exec oxfmt --check`                    |
| Package tests                     | `pnpm test` inside the package directory     |
| Localization check                | `pnpm run check:l10n`                        |
| Verify updater release logic      | `pnpm run check:autoupdater`                 |
| Verify updater install in VS Code | `pnpm run check:autoupdater:install`         |

Notes:

- `tsc -b tsconfig.browser.json` reports 4 pre-existing errors (as of 2026-11-23) unrelated to any
  given change. Compare against that baseline; do not fix them in unrelated work.
- `install.py` always runs `bundle:desktop` first, refuses to package without `dist/gitlens.js`, then
  packages and force-installs. The webworker bundle is skipped on purpose (build time and size).
- `check:autoupdater:install` needs `pnpm run bundle:desktop` first. It packages the current build as
  0.0.1 and 0.0.2, installs 0.0.1 into a throwaway profile, and requires a real VS Code to install
  0.0.2 in the background and activate it after a restart. The `Autoupdater` workflow runs it on
  every push. Set `GITFREE_E2E_CODE` to a Code executable to skip the VS Code download.

## Generated files — regenerate, never hand-edit

| File                                                               | Regenerate with                                                  |
| ------------------------------------------------------------------ | ---------------------------------------------------------------- |
| `package.json` → `contributes`                                     | `pnpm run generate:contributions` (source: `contributions.json`) |
| `src/constants.commands.generated.ts`                              | `pnpm run generate:commandTypes`                                 |
| `package.nls.json`, `package.nls.*.json`, `l10n/bundle.l10n*.json` | `pnpm run generate:l10n`                                         |
| `custom-elements.json`                                             | `pnpm run generate:customElements`                               |

## Conventions

- Every user-visible string goes through `l10n.t()`; add the source string and regenerate translations.
- Match surrounding style: tabs, single quotes, Lit templates, colocated styles.
- Keep changes scoped; do not refactor unrelated code or reformat untouched files.
- Verify with the checks that exist for the touched area (typecheck, lint, format, tests, l10n check)
  and report the observed results.

## Releases

- Build release artifacts into `release/`, never the repository root. `python install.py` writes
  `release/gitlens-<version>.vsix` and installs that VSIX into VS Code.
- Always push the latest release to git. A release is done only when the version commit and its
  `v<version>` tag are pushed and the matching `release/gitlens-<version>.vsix` is attached to a
  GitHub Release. The autoupdater reads `releases/latest`, so a local VSIX or an unpushed tag is not
  a release.
- Keep three versions identical: the `v<version>` tag, `package.json`, and the VSIX manifest. The
  updater rejects a mismatch.
- Publish with:

  ```powershell
  # after committing the version bump
  git tag v<version>
  git push origin main v<version>
  python install.py
  gh release create v<version> "release/gitlens-<version>.vsix" --title "Git Free v<version>" --generate-notes
  ```

  Verify with `gh release view v<version> --json tagName,assets`.

## Git

- Work on `main` (tracks `origin/main`). Commit changes by name with a descriptive message, then push.
