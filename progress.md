# Progress — Gitfree

## Plan

- [x] Show the Commit Graph in the bottom panel (next to Ports) by default, and remove the one-time layout prompt
- [ ] Minimal app: make everything simple and clean (scope not agreed yet)
- [x] Delete dead code (the layout-prompt surface)
- [ ] Optimize start-up (baseline measured; fix not chosen yet)
- [x] Make AI commit-message generation faster
- [x] Make `install.py` always build into `dist/` and refuse to package a missing bundle
- [x] Make the production build succeed locally (the `docs/` folder it generated into was deleted)
- [x] Document the repo in `AGENTS.md`
- [x] Add the GradientASCII backdrop behind the Commit Graph
- [x] Show the backdrop behind Working Changes too, darker than the graph
- [x] Offer "create / connect a repository" from the graph's "No repository open" screen when the open folder isn't a repo

## Log

### 2026-11-24 — Graph "No repository open": set up the open folder

- Goal: when the window is opened on a folder that isn't a Git repository, the graph's empty state should offer to create a repository and connect the folder to it, or to connect the folder to an already-created empty repository — instead of only the generic "Start a New Project" (`git.init`).
- Done: added `gitlens.createRepository` (initialize the folder, make an initial commit when it has files, then run VS Code's `git.publish`) and `gitlens.connectRepository` (prompt for the remote URL, `git remote add origin`, fetch) in `src/commands/repositorySetup.ts`, imported from `src/commands.ts` and declared in `contributions.json` (contributions, command types, and English l10n regenerated). The empty state now names the folder and shows a "Set up this folder" group with both actions, and hides "Start a New Project" when the folder is known. The host populates a new optional `State.workspaceFolder`, guarded to a single, non-web, `file:` folder with no `.git` on disk so the copy can't claim a closed repository isn't one.
- Verified: `tsc -b tsconfig.browser.json` (only the 4 pre-existing errors), `oxlint --type-aware --type-check` clean, `oxfmt --check` clean, `pnpm run check:l10n` validated 6970 runtime and 2310 manifest messages, `pnpm run bundle:desktop` compiled successfully.
- Next: reload VS Code, open a non-repo folder, and run both actions end to end (create needs a signed-in GitHub account; connect needs an empty remote URL).

### 2026-11-23 — Backdrop behind Working Changes, dimmed for readable text

- Goal: the GradientASCII backdrop should also show behind the details pane ("Working Changes"), dimmed a bit so text stays readable, with the details pane darker than the commit graph.
- Done: the details pane was the only surface hiding the canvas — it painted an opaque `--vscode-sideBar-background`. It now paints a 65 % scrim of `--color-background` instead, and the graph pane a 35 % scrim, so the effect reaches both panes and reads darker on the details side. `[maximized]` restores an opaque fill because the pane then floats over the graph and must not let rows show through.
- Verified: `pnpm run build:webviews:quick` compiled; `stylelint` clean (only the pre-existing order warning at `graph.scss:330`); `oxfmt --check` clean; a Playwright/Chromium render of the component with mock graph + Working Changes panes confirmed the composite (graph veil 35 %, details 65 %, text legible) at the chosen values; `python install.py` built, packaged (4.46 MB VSIX) and installed.
- Next: reload VS Code and confirm on the real panel; tune the two scrim percentages if it is too dark or too faint.

### 2026-11-23 — Graph default location, dead-code cleanup, faster commit messages

- Goal: work through `todo.md` items 1, 3, and 5.
- Done: moved the graph view contribution to `gitlensPanel` (regenerated `package.json` + l10n); deleted the one-time Side Bar vs Bottom Panel prompt end to end (webview, RPC protocol, telemetry, onboarding key, translations); added a 24,000-character cap on the commit-message diff input via `ResolvePromptOptions.maxCharacters`, which also keeps prompts under the default large-prompt warning threshold.
- Verified: `pnpm run build:packages` (exit 0), `tsc -b tsconfig.browser.json` (only the 4 pre-existing errors), `tsc -b packages/plus/ai` (exit 0), `pnpm test` in `packages/plus/ai` (120 passing, 3 new), `onboardingDismissals` test (3 passing), `oxlint --type-aware --type-check` and `oxfmt --check` clean, `pnpm run check:l10n` validated 6948 runtime messages.
- Next: agree on scope for items 2 and 4.

### 2026-11-23 — install.py always builds into dist/, faster AI commit messages

- Goal: `install.py` must always produce the build in `dist/`; AI commit messages take too long.
- Done: `install.py` no longer prompts — it always runs `pnpm run bundle:desktop` (new script: production build of `extension:node` + webviews, skipping the browser bundle), verifies `dist/gitlens.js` exists, then packages and installs; console output is ASCII-only because the cp1252 console crashed on `→`. Removed the webpack `DocsPlugin`: it regenerated `docs/telemetry-events.md` into a folder deleted in `3ebb4f4`, so every non-quick build failed there. AI: commit messages now send `reasoning_effort: 'low'` through a new `AIModelOptions` type, gated by a per-provider `supportsReasoningEffort` hook (Gemini 2.5+/3.x/4.x), with one retry that drops the field if the provider 400s on it.
- Verified: GitLens log shows the slow case — Gemini request started 12:20:53, `Cancelled request to Generate Commit Message` at 12:21:24 (~31s). `pnpm test` in `packages/plus/ai` (123 passing, 3 new reasoning-effort tests), `tsc -b packages/plus/ai` (exit 0), `tsc -b tsconfig.browser.json` (only the 4 pre-existing errors), `oxlint --type-aware --type-check` and `oxfmt --check` clean. `python install.py` ran end to end: `extension:node` 21.8s and webviews 23.3s, `dist/gitlens.js` 3,093,392 bytes, VSIX 4.47 MB, extension installed, exit 0.
- Next: reload VS Code and time a commit message; then pick a fix for item 4 (start-up).

### 2026-11-23 — AGENTS.md and the GradientASCII backdrop

- Goal: document the repo for future agents; put the React Bits `GradientASCII` effect behind the Commit Graph.
- Done: wrote `AGENTS.md` (layout, commands, generated files, conventions). Ported `GradientASCII` from React/TypeScript to a vanilla WebGL2 renderer (`gradientAsciiRenderer.ts`) wrapped in a `<gl-gradient-ascii>` Lit element, with the requested settings as defaults (purple/black ramp, horizon, cell 18, etc.). Mounted it full-bleed in `GraphApp` behind the header/workspace; the graph host is transparent so the effect shows through, while the details pane keeps its solid surface.
- Verified: `oxlint --type-aware --type-check` and `oxfmt --check` clean on the changed files; `tsc -b src/webviews/apps` reports only the 4 pre-existing errors; `pnpm run build:webviews` compiled; a standalone Playwright/Chromium render of the component produced the purple ASCII horizon (screenshot checked); `python install.py` built, packaged (4.46 MB VSIX) and installed cleanly.
- Next: reload VS Code and confirm the graph backdrop visually; tune intensity/performance if it is too strong.
