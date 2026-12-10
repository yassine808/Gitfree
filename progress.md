# Progress — Gitfree

## Plan

- [x] Show the Commit Graph in the bottom panel (next to Ports) by default, and remove the one-time layout prompt
- [x] Minimal app: make everything simple and clean (header + WIP row + details header decluttered)
- [x] Delete dead code (the layout-prompt surface)
- [ ] Optimize start-up (baseline measured; fix not chosen yet)
- [x] Make the app fully standalone: no GitKraken network calls, account, CLI auto-install, MCP, GitKraken AI, cloud services
- [ ] Rebrand every visible GitKraken name/link to Git Free (display name, description, view containers and the welcome page are done; docs links and settings copy remain)
- [x] Make AI commit-message generation faster
- [x] Make `install.py` always build into `dist/` and refuse to package a missing bundle
- [x] Make the production build succeed locally (the `docs/` folder it generated into was deleted)
- [x] Document the repo in `AGENTS.md`
- [x] Add the GradientASCII backdrop behind the Commit Graph
- [x] Show the backdrop behind Working Changes too, darker than the graph
- [x] Offer "create / connect a repository" from the graph's "No repository open" screen when the open folder isn't a repo
- [ ] Color graph branch lanes per branch (each lane keeps its color, GitKraken/PR style) — blocked on confirming what Yassine sees today
- [x] Give every branch its own line in the graph, merging back into the trunk when the branch is merged
- [ ] Background settings panel (gradient ASCII on/off + image import + solid colors)
- [x] Make the header's privacy icon follow the repository (lock/globe, right of the repo icon) and check once at startup
- [x] GitHub-style CI checks column in the Commit Graph
- [x] GitHub-style checks details popover (click a check glyph for passed/failed checks)
- [x] Make the CI checks column load faster (short scan settle, host coalescing, first-screen prefetch)
- [x] Make GitHub authentication work without a GitKraken account (VS Code GitHub session, `gh` CLI fallback)

## Log

### 2026-12-10 — GitHub-style checks popover, README, and v19.7.16

- Goal: clicking a check glyph in the Commit Graph should open the same failing/passed check list GitHub shows, and the repo should ship a rich README with real screenshots.
- Done: added `GitHubApi.getCommitStatusChecks` (GraphQL `statusCheckRollup.contexts`, single commit), the `GitHubCommitCheck*` models and integration wrapper, and `gl-graph-checksclick` dispatched from the checks glyph (`bubbles`/`composed` so it leaves the graph's shadow root). The host exposes `getChecksDetails` (30 s cache, in-flight dedupe, 500 entries) and `openChecksUrl` (http/https only). New `gl-graph-checks-popover` renders failed → pending → skipped → passed with per-check log links, a "View on GitHub" footer, loading/error states, outside-pointerdown + Escape + scroll dismissal, and viewport-clamped fixed positioning. During live testing the row hover card painted over the popover (same z-tier, later in DOM), so `graph-app` now hides the hover on `gl-graph-checksclick`; a second click on the glyph toggles the panel closed because the pointerdown dismiss ignores `.gl-graph__checks`. Rewrote `README.md` (hero, release badge, CI checks section, install, build, layout, credits) and captured `images/docs/commit-graph-checks.png` and `images/docs/checks-popover.png` from the live graph.
- Verified: live in RiotSwitcher with the installed 19.7.16 — the popover opens from both a green check and a red X (red X shows "1 failing check" with the failed, skipped, and passed entries), toggles closed on a second click, and Escape closes it; the screenshot shows the footer link. `pnpm test` in `packages/plus/git-github` passes including 5 new `commitStatusChecks` tests; `tsc -b packages/plus/git-github packages/plus/integrations` exit 0; `npx tsc -b tsconfig.browser.json` reports only the documented baseline errors; oxlint and oxfmt clean on every touched file; `pnpm run generate:l10n` regenerated the catalog; `python install.py` packaged 230 files (4.4 MB) and installed `yassine.gitlens@19.7.16`, which activated after a window reload.
- Next: tag `v19.7.16` and attach the VSIX to a GitHub Release.

### 2026-12-09 — GitHub CI checks work without a GitKraken account

- Goal: the Checks column stayed blank because `GitHubIntegration.isConnected()` was always false — the fork removed the GitKraken account that the package's cloud authentication provider requires, and VS Code had no GitHub session.
- Done: added a host `createAuthenticationProvider` hook for GitHub (`src/plus/integrations/host/githubAuthenticationProvider.ts`) that resolves the integration session from VS Code's built-in GitHub authentication first (`getBuiltInIntegrationSession`), then on desktop falls back to the token of an authenticated GitHub CLI (`gh auth token`; `src/env/node/githubCli.ts`, stubbed in `src/env/browser/githubCli.ts`). The CLI token is cached for 5 minutes (30 seconds when missing) so a graph load does not spawn `gh` per batch, and `authentication.onDidChangeSessions` invalidates it. Forced re-auth still goes to VS Code; the CLI is only a silent fallback. Wired the hook in `src/plus/integrations/host/context.ts` and bumped the version to 19.7.15.
- Verified: a GraphQL probe with the same `gh` token returns `SUCCESS`/`FAILURE`/none for RiotSwitcher's commits; after `python install.py` and a window restart the GitLens log shows `GitHub: using the authenticated GitHub CLI token (no VS Code GitHub session)` and `GitHubIntegration.isConnected returned true` (previously `false`); a screenshot of the Commit Graph in RiotSwitcher shows green checks on the two latest commits, a red X on `c99ef413` (FAILURE), and blanks on the commits the probe reported without checks. `oxlint --type-aware --type-check` and `oxfmt --check` clean on all four touched source files; `tsc -b tsconfig.node.json --force` reports only errors in files this change does not touch (`packages/utils/src/plural.ts`, `src/webviews/apps/shared/events.ts`).
- Next: none.

### 2026-12-09 — Faster CI checks loading in the graph

- Goal: the Checks column should populate right after rows render instead of lagging behind, without turning scroll bursts into a provider call per frame.
- Done: the webview now scans checks on its own 100 ms trailing settle (`checksSettleDelayMs`) instead of riding the 350 ms WIP/avatar scan, so a freshly loaded screen asks almost immediately; the scan moved into `scanChecks` and uses the pure `collectMissingCheckShas` helper (skips WIP rows, resolved shas, and already-requested shas, dedupes). A column change that reveals Checks re-runs it. The host now coalesces asks over a 16 ms window, dedupes input and per-sha in-flight requests (so overlapping scans and the prefetch share one provider round trip), keeps the existing 60 s per-sha cache, and prefetches the first 60 leading real rows after each `setGraph` when the Checks column is visible. Pending queue entries resolve on `dispose`.
- Verified: `pnpm test` in `packages/plus/commit-graph-ui` 75 passing (6 new `collectMissingCheckShas` tests); `npx tsc -b packages/plus/commit-graph-ui` exit 0; `npx tsc -b tsconfig.browser.json --force` only the documented baseline errors, none from the changed files; `oxlint --type-aware --type-check` and `oxfmt --check` clean on all six changed files; `pnpm run build:tests` exit 0 (builds the extension-host test bundle and runs the repo-wide type-aware lint + l10n check).
- Next: package and install, reload VS Code. Live rollups still need a connected GitHub integration in this profile — the speed work is observable only once checks can actually load.

### 2026-11-24 — Why Gemini is slow: the alias model never got `reasoning_effort`

- Goal: find out why a commit message from Gemini takes so long (the previous fix already sends `reasoning_effort: 'low'` for commit messages, yet the observed request ran ~31s before being cancelled).
- Cause: the gate that decides whether the field may be sent was an allow-list on the id prefix — `/^gemini-(?:2\.5|[34]\.)/` — and the configured model is `gemini:gemini-flash-latest` (`settings.json`), a Google alias that matches nothing there, so `reasoning_effort: 'low'` was silently dropped and Gemini ran at its default thinking level. The same prefix also missed the hyphenated ids (`gemini-3-flash-preview`). `fromApiModel` had the mirror-image bug for `temperature`: `id.startsWith('gemini-3'|'gemini-4')` skipped the alias, so a Gemini 3 model was sent `temperature: 0.7` — the exact parameter the static catalog marks as `null` for those models.
- Done: replaced both prefix tests with two id patterns in `geminiProvider.ts` — `reasoningEffortModelPattern` (`2.5`+ including `3-`/`4-` hyphenated ids and the `-latest` aliases) for `supportsReasoningEffort`, and `defaultTemperatureModelPattern` (`3+` plus the aliases) for `fromApiModel`'s `temperature: null`. Added `packages/plus/ai/src/providers/__tests__/geminiProvider.test.ts`, which builds each model from a fake models list (the real discovery path) and asserts the wire body.
- Verified: the new test failed before the fix (`undefined !== 'low'` for `gemini-flash-latest`, `gemini-pro-latest`, `gemini-3-flash-preview`, and `temperature` present) and passes after (6 passing); `pnpm test` in `packages/plus/ai` 129 passing (123 baseline + 6); `tsc -b packages/plus/ai` exit 0; `oxlint --type-aware --type-check` and `oxfmt --check` clean on both files. Printed the real request body for `gemini-flash-latest`: `fields=[max_tokens, messages, model, reasoning_effort, stream]`, `reasoning_effort: "low"`, no `temperature`; `gemini-1.5-flash` still sends `temperature: 0.7` and no `reasoning_effort`.
- Next: reload and time a commit message on `gemini-flash-latest`; if it is still slow, the remaining lever is streaming (`stream: false` is hardcoded in the shared OpenAI-compatible base, so nothing appears until the whole reply lands).

### 2026-11-24 — Simple UI on branch `agents`: the graph's clutter buttons are gone

- Goal: Yassine asked for a much simpler app — fan out agents, then strip the graph UI down to the buttons that matter and keep the rest out of the way. Work happens only on branch `agents`.
- Done: two read-only explore agents inventoried the header and the row/details actions while the header itself was read end to end. Removed from `graph-header.ts`: the promo strip row (`gl-graph-header-promo`), the Start menu (Start Work on an Issue / Start Review on a PR / Create Branch / Create Worktree / Apply-Pop Stash — the same commands stay in the Command Palette and the WIP details "more actions"), the Launchpad indicator and the account/plan indicator (both GitKraken-account surfaces this fork does not use), plus their imports and now-unused `BranchGitCommandArgs`/`createCommandLink` imports. The titlebar is now identity on the left (repo › PR › branch › focus) and git actions + background gear on the right, with the search/scope/layout row below. `graph-wrapper.ts`: an idle Working Changes row no longer draws the AI Compose/Review buttons (account-gated in this fork) — they appear only while a run is already engaged — so the row shows just Run Task (and Resolve on conflicts). `gl-details-wip-header.ts` / `gl-graph-details-panel.ts`: dropped the "Share as Cloud Patch" chip, its event binding and its handler (a GitKraken cloud command). No UI/UX skill is installed in this environment (only `opencode` and `report`), so the simplification was done directly against the usual heuristics: one action per job, no duplicate entry points, no account/promo surfaces.
- Verified: `npx tsc -b tsconfig.browser.json` reports exactly the 4 pre-existing baseline errors and nothing from the edited files; `oxlint --type-aware --type-check` and `oxfmt --check` clean on all four files; `pnpm run check:l10n` validated 6975 runtime and 2310 manifest messages; `python install.py` packaged and installed `19.7.6` (231 files, 4.44 MB) and the built `dist/webviews/graph.js` contains zero `gl-graph-account-indicator` / `gl-graph-launchpad-indicator` / `gl-start-new` occurrences, with the idle WIP row action list baked as `Object.freeze([run-task])`; the VSIX still excludes `progress.md`, `todo.md`, `AGENTS.md`, `install.py`.
- Next: reload the window and look at the header + a Working Changes row; if more should go, the next candidates are the minimap toggle and the background gear.

### 2026-11-24 — A line per branch, merged branches merge back into the trunk

- Goal: Yassine's graph shows one line for every branch because the branches are fully merged (`freebuff`, `listener`, `sonar-fixes`, … are all ancestors of `main`, so Git has no separate history to draw). He wants each branch on its own line, and a merged branch's line to merge into the trunk — like the reference screenshot's branch lanes.
- Done: the engine gained `mergedHeadShas` (`ComputeColumnsOptions`, `processGraphRows`, `CommitGraphEngineSession.update`). A head listed there keeps its dot on a lane of its own for its tip row only: `assignColumnForRow` claims a fresh column, pre-reserves the first parent on the trunk column the child held, and the existing reservation conflict hands the detour lane back at the merge-back row — so the branch's line is one row long, merges into the trunk right below its tip, and the lane is immediately reusable (N merged branches do not widen the graph). `canReplaceReservation` excludes detour rows so a detour can never drag its parent onto the lane it is about to free, and the row stays a member of the trunk's lane segment. The webview resolves the merged tips with `identifyFirstParentChain` (HEAD, falling back to the newest row, is the trunk; local heads only, pinned head excluded) in `collectMergedBranchHeadShas` and passes them from `recomputeRows`.
- Verified: a fixture run over `D:\Projects\unlimited opencode` (399 rows, 9 merged local heads) put `0dc2265 freebuff` on column 1 with its neighbours on column 0 and max column unchanged at 5, with the edge pair (`ending` on column 0, `starting` on column 1) the renderer already draws as a merge-back; 5 new engine tests (310 passing in `packages/plus/commit-graph`), 69 passing in `commit-graph-ui`, `tsc -b packages/plus/commit-graph` and `tsc -b tsconfig.browser.json` (only the 4 pre-existing errors), `oxlint --type-aware --type-check` and `oxfmt --check` clean.
- Next: reload the extension and look at the graph in `unlimited opencode`; if the one-row detour reads as noise, the next step is a dot per ref instead of a moved dot.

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

### 2026-11-24 - Background Settings button

- Goal: add the header settings button from `todo.md`: a switch for the gradient ASCII background, and the solid color's hex when it is off.
- Done: new `gl-graph-background-settings` gear beside the Launchpad opens a popover with a `gl-switch` for the gradient and, while off, a color picker plus an editable hex field. `graph-app` swaps `gl-gradient-ascii` for a solid backdrop (`cspStyleMap`); the preference is webview-local (`localStorage` via `graph/utils/background.utils.ts`) and normalized to `#rrggbb`. Regenerated the English catalog; marked the todo item done.
- Verified: `tsc -b tsconfig.browser.json` reports only the 4 pre-existing errors; `oxlint --type-aware --type-check` and `oxfmt --check` clean on the touched files; `pnpm run check:l10n` validated 6975 runtime messages.
- Next: reload the window and try the gear in the graph header.

### 2026-11-24 - Lane connectors meet the dot at its top/bottom

- Goal: a branch line changing lanes plugged into the side of the dot (the incoming edge ran horizontally into the dot's center), so the graph read wrong. The line should meet the dot's top/bottom.
- Done: rewrote `orthEdgeFromNode` (`packages/plus/commit-graph/src/lanes/window.ts`) to meet the dot vertically at its top/bottom carve point, step across to the other lane in the band between the dot and the row boundary, then run to the boundary; `computeGutterGeometry` now passes the node radius through. Updated the chain-lane fork elbow (`chainLaneOverlay.ts` + its scss comment) to end at the fork dot's top edge so the highlight still traces the art. Tests updated (4 connector-shape cases + the cross-column geometry case).
- Verified: `pnpm test` in `packages/plus/commit-graph` (312 passing); `pnpm test` in `packages/plus/commit-graph-ui` (69 passing); `tsc -b tsconfig.browser.json` only the 4 pre-existing errors; `oxlint --type-aware --type-check` and `oxfmt --check` clean; rendered the connector geometry for the 3-node case in both node modes (dots and avatars) and checked the visual.
- Next: rebuild/install, then check the graph on a real branch fan-out.

### 2026-11-24 - Notes back at the root, VSIX kept lean

- Goal: keep `todo.md` and `progress.md` in the project root (not a `.dev/` folder), and keep the package free of leftovers.
- Done: moved both files back to the repository root and re-tracked them; dropped `.dev/` from `.gitignore`, removed `.dev/**` from `.vscodeignore`, and added `progress.md` + `todo.md` to `.vscodeignore` so they stay out of the VSIX; updated the `AGENTS.md` working-notes section.
- Verified: `python install.py` packaged 232 files (was 241) and the VSIX listing no longer contains `progress.md`, `todo.md`, `setup.md`, `AGENTS.md` or `install.py`; the extension installed as `yassine.gitlens@19.7.2`.
- Next: none.

### 2026-11-24 - Lane connectors are smooth curves

- Goal: the branch connectors still had a hard rounded-rectangle elbow in the thin band above/below a dot; make the lane change read as a smooth curve.
- Done: replaced the elbow in `nodeConnectorPath` (was `orthEdgeFromNode`, `packages/plus/commit-graph/src/lanes/window.ts`) with a cubic Bézier that has a vertical tangent at BOTH ends — it leaves/enters the dot at its top/bottom carve point and joins the other lane's straight vertical exactly on the row boundary, so neither seam kinks. Handles reach half the dot-to-boundary span (`connectorEase`), the only free parameter the tight band allows. The ref-chain highlight elbow (`chainLaneOverlay.ts` + `graph.scss`) is now an SVG path built by the same function instead of a bordered box, so the highlight traces the art exactly; its `is-elbow-left/right` border variants are gone.
- Verified: `pnpm test` in `packages/plus/commit-graph` (312 passing, connector-shape and cross-column cases updated to the exact curve) and `packages/plus/commit-graph-ui` (69 passing); `tsc -b tsconfig.browser.json` only the 4 pre-existing errors; `oxlint`/`oxfmt` clean; rendered the real `computeGutterGeometry` output for the 3-node screenshot case in both node modes and checked the curve; printed the overlay box for a 3-row chain with a fork and confirmed the elbow path (`M 30.5 0 V 12 C 30.5 15 15.5 15 15.5 18`) is the row's connector continued up the lane.
- Next: reload and look at a wide fan-out; the curve is as smooth as the 24px row + dot radius allows - a larger row height would be the only way to bend more gently.

### 2026-11-24 - Lane art back to the original routing, UI polish pack imported

- Goal: Yassine rejected both connector reworks ("the lines are NOT smooth") and asked for the lane art exactly as it was at the very beginning (the pull-request-like orthogonal routing), then for his own UI polish pack (`gitlens-ui-polish.zip`) applied on top so both results are visible in VS Code.
- Done: restored `packages/plus/commit-graph/src/lanes/window.ts`, its tests, `chainLaneOverlay.ts` and `commit-graph-ui/src/graph.scss` to their pre-task state (`7d2287c`) - `orthEdgeFromNode` with `edgeCorner = 4` and the border-box chain elbow again; `git diff 7d2287c -- packages/` is empty. Copied his four files in byte-identically (`changed/src/webviews/apps/plus/graph/`): new `_refine.scss` (typography, focus ring, row/action/popover polish), `graph.scss` (+3 lines loading `refine` last), `styles/graph.css.ts` (+39 lines action-button motion), `styles/header.css.ts` (brand mark radius/opacity, split-toolbar radius + transition). None of it touches the lane art, so the two changes coexist. Version `19.7.4`.
- Verified: `packages/plus/commit-graph` 310 passing (original suite), `commit-graph-ui` 69 passing, UI `tsc -p tsconfig.json` clean; the polish files hash-identical to the zip; the `--gl-radius-*`/`--gl-duration-*`/`--gl-ease-out`/`--gl-border-width` tokens they reference are defined in `src/webviews/apps/shared/styles/tokens.scss` and loaded via `shared/base.scss`, so the polish actually resolves.
- Next: none - reload the window for 19.7.4.

### 2026-11-24 - Initials avatar uses the lane color, not a grey box

- Goal: where a commit has no profile image, the author-avatar cell painted the initials on a flat `--vscode-toolbar-hoverBackground` grey disc that read as a broken image (and disagreed with the lane-colored identity node for the same author right next to it).
- Done: `renderAvatar` (`packages/plus/commit-graph-ui/src/rows/render.ts`) now passes `--gl-graph-avatar-color` = `colorForColumn(row.column)` + `--gl-graph-avatar-on-color` = `contrastColor(...)` on the initials span (the same lane-fill + contrast-color pairing the ref pills use); `graph.scss`'s `.gl-graph__avatar--initials` backgrounds with that var (toolbar-hover grey stays only as the last-resort fallback) and colors the glyph from the on-color var.
- Verified: UI `tsc -p tsconfig.json` clean; `pnpm test` in `commit-graph-ui` 69 passing; `oxfmt --check` clean on both files; build + install of `19.7.5`.
- Next: none.

### 2026-11-25 - One Working Changes row, not one per worktree

- Goal: Yassine's graph showed a "Working Changes" row for every branch lane (`main`, `fix/opencode`, `fix/upstream`, `fix/data`, `fix/ui`, `fix/controller`, `fix/datapath`) - the graph synthesized one WIP row per worktree and interleaved each above its anchor commit. It should show exactly one.
- Done: `getDecoratedRows` (`src/webviews/apps/plus/graph/graph-wrapper/graph-wrapper.ts`) no longer interleaves peer worktree WIP rows; it pins only the graph's own row, plus - when a scope is active - the scope's focal worktree's row (a branch checked out in another worktree still leads its own scoped view). The interleave index map/walk is gone, the peer filter is `filterSecondariesForScope` (skipped entirely when unscoped), and `canSynthesizeWipRow` answers peers with the same focal-only rule. The ref finder (`refFind.utils.ts`) and its tests offer only the primary row plus that focal peer; the `type:wip` search (`graphSearchService.ts`) resolves to the single row and no longer walks every worktree (`getWipRows` dropped from its context and from `graphWebview.ts`). Branch selection (`branchSelection.utils.ts`) and the overview bar (`overviewBarController.ts`) no longer target a peer row that isn't drawn: picking such a branch selects its tip, and a peer pill opens that worktree's details without a failed jump. Worktree awareness stays in the overview bar, sidebar and minimap.
- Verified: `npx tsc -b tsconfig.browser.json` reports only the 3 documented baseline errors (`resets.ts`, `rpc/constants.ts`, `rpcHost.ts`); `oxlint` exit 0 and `oxfmt --check` clean on all 10 touched files; `pnpm run build:tests` compiled the unit-test bundle successfully; `pnpm run check:l10n` validated 6959 runtime and 2310 manifest messages; `python install.py` packaged and installed `19.7.7`.
- Next: reload the window and confirm the graph leads with a single Working Changes row.

### 2026-11-25 - Fully standalone: every GitKraken runtime path is gone

- Goal: Yassine asked for the app to be "100% ours, not dependable on gitkraken" - chosen scope was full standalone plus rebrand, keeping local Git features and BYOK AI.
- Done: `FeatureFlagService` is now `StaticFeatureFlagService` (no ConfigCat fetch; flags keep local defaults, `whenReady` resolves immediately). `CliBinaryInstaller` no longer downloads, installs or updates anything - only a user-supplied `gitlens.gitkraken.cli.localPath` binary is resolved, and `reset()` still deletes a binary left by an older install. `GkCliService` lost its 3s auto-install timer, insiders reinstall block and token authentication. MCP auto-registration is hard-wired off. `ServerConnection.fetch` rejects every `gitkraken.dev` / `gitkraken.com` host as a last line of defence, and `UrlsProvider.getLoginUrl` rejects instead of opening a GitKraken sign-in page. Subscription service ignores persisted GitKraken subscriptions, `ensureSession` is an always-`undefined` stub, and the startup check-in plus the Pro-trial auto-reset are gone (the latter is a no-op for its remaining callers). GitKraken AI was dropped from the provider map, along with the usage endpoint, AI All Access promo and its notification. Feedback no longer posts anything. Product config ships an empty promo list, and the org service applies local defaults (AI allowed, cloud drafts off) without asking GitKraken. Cloud Patches, Patch details and Workspaces views are contributed with `when: false`. `GitKraken Hooks` reads `Git Free Hooks` in the agent surfaces. `package.json` homepage points at the fork, and `package.nls.json` carries the Git Free display name, description and view-container titles; the welcome walkthrough no longer offers a trial. Runtime and translated l10n catalogs regenerated/pruned.
- Verified: `npx tsc -b tsconfig.node.json` reports only the 4 documented baseline errors (`packages/utils/src/plural.ts`, `src/webviews/apps/shared/events.ts`) and nothing from the changed files; `oxlint` exit 0 on all 15 changed sources; `oxfmt --check` clean; `pnpm run check:l10n` validated 6959 runtime and 2310 manifest messages; `pnpm run generate:contributions` regenerated `package.json` from `contributions.json`.
- Next: finish item 10 - the remaining `help.gitkraken.com` learn-more links, the settings account panel copy and the `gitkraken.dev` quick-wizard tooltip still name GitKraken.

### 2026-11-25 - Overview bar removed, private-repo lock, version footer, instant splash

- Goal: Yassine asked to remove the Commit Graph's worktree pill row completely, show a GitHub-style lock for private repos, show the app version in the top-right settings popover, and make startup feel instant.
- Done: deleted `overviewBarController`, `gl-graph-overview-bar` (+ CSS) and its tests; moved `revealForScope`/`unscopeToRevealWip` into `graph-app.ts`; removed the `graph.overviewBar.visibility` setting (and its NLS keys), the coach marks, keymap chords, protocol field and host probe gate; pruned regenerated l10n catalogs. Added `selectedRepositoryVisibility`-driven lock icon in the graph header (styled `titlebar__private-lock`), added `extensionVersion` to `GraphComponentConfig` and a `Git Free v{0}` footer in `gl-graph-background-settings`. Added an inline first-paint spinner inside `<gl-graph-apphost>` in `graph.html` (removed by Lit's first render) so the webview paints instantly while its module loads.
- Verified: `npx tsc -b tsconfig.browser.json` reports only the 3 documented baseline errors; `pnpm run build:tests` compiled successfully; `pnpm run check:l10n` validated 6945 runtime and 2305 manifest messages; `oxlint` exit 0 and `oxfmt --check` clean on all touched files; `python install.py` packaged and installed `gitlens-19.7.7.vsix`; built `dist/webviews/graph.html` contains `boot-splash` + 3 scripts.
- Next: reload/new VS Code window to pick up the installed 19.7.7 build; finish the remaining GitKraken-named help links/copy for the full rebrand.

### 2026-11-25 - Instant webview first paint and deferred git-health probes

- Goal: make a cold VS Code start feel instant and keep the startup CPU/IO burst low.
- Done: `WebviewsController` now paints a themed, script-free spinner into every new webview view/panel before resolving the provider chunk (`getWebviewLoadingHtml`), so the pane is never blank while the dynamic import and `onShowing` run. `GitHealthService` coalesces repo additions into one 3s-delayed probe pass (cleared on dispose) so its fs/git work no longer competes with activation and the graph's first history walk.
- Verified: `npx tsc -b tsconfig.browser.json` reports only the 3 documented baseline errors; `tsconfig.node.json` only the 4 baseline errors; `oxlint` exit 0 and `oxfmt --check` clean on all touched files; `pnpm run build:tests` compiled successfully; `pnpm run check:l10n` validated 6945 runtime and 2305 manifest messages.
- Next: reload VS Code and confirm the spinner paints immediately and the graph still opens normally.

### 2026-11-25 - Cold-start verification on the installed build

- Goal: verify the instant first paint, the deferred probes, and the graph on a real cold start.
- Done: restarted the test VS Code window on the installed `yassine.gitlens@19.7.7` (installed bundle contains `gl-spin` and `deferProbePass`); the graph view resolved and rendered with no extension errors.
- Verified (log `20261125T163549\window1\exthost\Yassine.gitlens\GitLens.log`): activation 185ms; view resolve to loading HTML 639ms (now covered by the pre-provider spinner); `show completed` 1670ms versus 2629ms in the previous cold start; webview connect 3585ms with `wasAlreadyReady=false`; first walk `incremental walk: fast (+0 new rows)`; the deferred health probe started 3.0s after activation (`git config --global --get-all maintenance.repo` 377ms, `getHealthSnapshot` 1556ms) instead of inside the first-paint window. `oxfmt --check` clean on `todo.md`/`progress.md`.
- Next: none - startup pass complete. (Optional future gain: the graph webview bundle load still dominates first interactivity.)

### 2026-11-25 - Fix blank Commit Graph (boot splash stayed in the light DOM)

- Goal: the graph showed its header but no commit rows on the installed build.
- Done: `gl-graph-apphost` renders into its light DOM (`createRenderRoot` returns `this`), and Lit appends after pre-existing children instead of replacing them, so the static `.boot-splash` from `graph.html` stayed in flow forever. It pushed the app down one viewport (document scrollHeight 994 vs 497), and the graph's initial `gl-graph__tree.focus()` scrolled the document; `lit-virtualizer` clips its viewport against `body`, so its cached viewport height became 0 and the fixed-size layout returned `_first/_last = -1` (0 rows). `GraphAppHost.firstUpdated()` now removes `.boot-splash` after the app's first render.
- Verified: live CDP probe on the running build - `.boot-splash` gone, document height equals the viewport (625), scrollY 0, virtualizer viewport 525.8px, 64 rendered row divs / 66 items, first=0. Settings popover shows `Git Free v19.7.7`, and the private-lock glyph renders next to the repo name. `npx tsc -b tsconfig.browser.json` reports only the 3 documented baseline errors; `oxlint` exit 0 and `oxfmt --check` clean on `graph.ts`; `python install.py` packaged 230 files (4.39 MB) and force-installed `yassine.gitlens@19.7.7`; the reloaded window activated in 279ms with no extension errors.
- Next: none.

### 2026-11-26 — Privacy icon follows the host, re-checked every 10 minutes

- Goal: a repo that is public on its host still showed the graph header's private lock. The verdict came from `repoVisibility` storage with a 30-day TTL and nothing ever re-probed it; the header also only ever rendered a lock, never a public state.
- Done: `getVisibilityInfoFromCache` now expires after 10 minutes (was 30 days); added `GitProviderService.refreshVisibility(repoPath)` to clear that repo's cached entry and probe again. `GraphWebviewProvider` runs a 10-minute `disposableInterval` and one refresh on `onReady`, compares the result with the last value it sent, and fires a new `repositoryVisibilityChanged` RPC event (`{ repoPath, visibility }`) only on a flip. `GraphStateProvider` applies it when the event names the selected repo. The header renders a lock for `private` and a globe for `public` (localized labels); the old `titlebar__private-lock` style became `titlebar__repo-visibility`. Version `19.7.8`.
- Verified: `npx tsc -b tsconfig.browser.json` reports only the 3 documented baseline errors (`resets.ts`, `rpc/constants.ts`, `rpcHost.ts`); `npx tsc -b tsconfig.node.json` only the 4 documented baseline errors (`plural.ts` x2, `events.ts` x2); `oxlint --type-aware --type-check` exit 0 and `oxfmt --check` clean on all 6 touched sources; `pnpm run check:l10n` validated 6946 runtime and 2305 manifest messages; `pnpm run build:webviews:quick` compiled; `python install.py` packaged 230 files (4.39 MB) and force-installed `yassine.gitlens@19.7.8`; `dist/gitlens.js` contains `repositoryVisibilityChanged`/`refreshVisibility` and `dist/webviews/graph.js` contains both visibility labels.
- Next: reload the window and confirm the lock on a private repo and the globe after making it public (the icon should flip within 10 minutes without a reload).

### 2026-11-26 — Privacy icon moved right of the repo icon, checked only at startup

- Goal: Yassine asked for the lock/globe to sit on the RIGHT side of the GitHub/repo icon, and to stop the every-10-minutes re-check — one check when VS Code starts is enough.
- Done: moved both visibility spans after `<gl-repo-button-group>` in `graph-header.ts`, so the order is repo icon → lock/globe → chevron → branch. Removed the `disposableInterval` and its 10-minute constant from `GraphWebviewProvider`; the single `onReady` probe (and its `repositoryVisibilityChanged` push) stays, and `getVisibilityInfoFromCache` is back to its 30-day TTL so no later state build re-probes. Comments in `gitProviderService.ts`, `graphService.ts` and `stateProvider.ts` now say "once at startup". Version `19.7.9`.
- Verified: `npx tsc -b tsconfig.browser.json` reports only the 3 documented baseline errors; `oxlint --type-aware --type-check` exit 0 and `oxfmt --check` clean on the touched files; `pnpm run build:webviews:quick` compiled; `python install.py` packaged and installed `yassine.gitlens@19.7.9`.
- Next: reload the window and confirm the icon sits right of the GitHub icon.

### 2026-12-02 - Autoupdater with a CI release pipeline check

- Goal: implement the open `todo.md` autoupdater item, then add a CI check that proves the updater is not broken.
- Done: added `src/updater/release.ts` (latest GitHub release lookup, `.vsix` selection, version comparison, SHA-256 verification, ZIP/VSIX manifest parsing and identity/version validation), `src/updater/updateService.ts` (daily silent check 30s after startup, manual `gitlens.checkForUpdates`, GitHub auth via the built-in provider with `repo` scope, verified download into global storage, install through `workbench.extensions.installExtension`, reload prompt), the `gitlens.autoUpdate.enabled` setting, the `updates:lastCheck` storage key, and the command contribution. Added `scripts/check-autoupdater.mjs` and `.github/workflows/autoupdater.yml` (push, PR, weekly cron, manual) to run it; the check exercises authentication, asset selection, download, digest failure/tamper cases, VSIX parsing, and the live private release.
- Verified: `node scripts/check-autoupdater.mjs` passes 9/9, including a live download of `gitlens-19.7.7.vsix` (4,611,926 bytes) whose SHA-256 and manifest were verified, with the installed `19.7.9` correctly reported as up to date; the VSIX bytes produced by the fake-release flow installed with `code --install-extension` and `code --list-extensions` showed `yassine.gitlens@19.7.9`; `npx tsc -b tsconfig.browser.json` still reports only the 3 baseline errors and `tsconfig.node.json` only the 4 baseline errors; `oxlint --type-aware --type-check` exit 0; `oxfmt --check` clean on all touched files; `pnpm run check:l10n` validated 6957 runtime and 2307 manifest messages; the production extension bundle compiled and contains the updater strings.
- Next: push and watch the first `Autoupdater` workflow run on GitHub.

### 2026-12-02 - Public release source for updates

- Goal: make the release repository public and remove the GitHub sign-in requirement from the autoupdater.
- Done: changed `yassine808/Gitfree` to public. `src/updater/updateService.ts` no longer calls `authentication.getSession`, so checks and downloads run anonymously; `src/updater/release.ts` downloads from `browser_download_url` first (no API quota) and reports generic HTTP errors; the `gitlens.autoUpdate.enabled` description no longer mentions a private repo; `scripts/check-autoupdater.mjs` serves the fake release anonymously, asserts no `Authorization` header is sent, and runs the live check without a token.
- Verified: anonymous API lookup returned `v19.7.7`; an unauthenticated asset download matched SHA-256 `deea50d8…` (4,611,926 bytes); `node scripts/check-autoupdater.mjs` passes 9/9 with no `GITHUB_TOKEN`/`GH_TOKEN`; `npx tsc -b tsconfig.node.json` and `tsconfig.browser.json` show only the baseline errors; `oxlint --type-aware --type-check` exit 0; `oxfmt --check` clean; `check:l10n` validated 6956 runtime and 2307 manifest messages; the production extension bundle compiled.
- Next: push and watch the `Autoupdater` workflow.

### 2026-12-02 - Release v19.7.9 and the release-folder rule

- Goal: record the release rule, stop writing VSIX files to the repository root, and ship the latest build.
- Done: added the Releases section to `AGENTS.md` (artifacts in `release/`; pushed tag + matching GitHub Release); `install.py` and the `package` script now write to `release/`; `release/**` is excluded from the VSIX; moved the old root VSIX files into `release/`; tagged `v19.7.9` and published the GitHub Release with `release/gitlens-19.7.9.vsix`; force-installed 19.7.9 into VS Code.
- Verified: `gh release view v19.7.9` reports the asset digest `sha256:edac095e…` (4,607,546 bytes), matching the local file; the live `check:autoupdater` downloaded `v19.7.9`, verified SHA-256 and manifest, and reported 19.7.9 up to date; `code --list-extensions --show-versions` shows `yassine.gitlens@19.7.9`; the offline check passes 9/9 with the real VSIX.
- Next: none.

### 2026-12-02 - Test release v19.7.10

- Goal: publish a version newer than the installed 19.7.9 so the autoupdater can be exercised.
- Done: bumped `package.json` to `19.7.10`; built `release/gitlens-19.7.10.vsix`; pushed the version commit and tag `v19.7.10`; published the GitHub Release with the VSIX; deliberately left the local VS Code install at 19.7.9.
- Verified: `releases/latest` is `v19.7.10` (not a draft or pre-release) with asset digest `sha256:8c28734b…` (4,607,547 bytes) matching the local file; the live updater check downloaded and validated it; `code --list-extensions` still reports `yassine.gitlens@19.7.9`.
- Next: Yassine runs "Git Free: Check for Updates" and confirms the install and reload prompts.

### 2026-12-02 - Check for Updates button, silent installs, and the real reason updates never applied

- Goal: Yassine asked for a "Check for Updates" button in Settings and reported that after restarting VS Code the extension was still on the old version even though v19.7.10 had been released.
- Cause (two bugs):
  1. The automatic check was throttled to once every 24 hours and had stored `gitlens:updates:lastCheck` at 17:02, so the 17:11 restart skipped the check completely - no prompt ever appeared. The silent path also stopped at an Install/Later prompt instead of installing.
  2. VS Code 1.148 hands out `context.globalStorageUri` with the `vscode-userdata:` scheme. The updater wrote the VSIX under it and passed that URI to `workbench.extensions.installExtension`, which only accepts `file:` URIs, so every install failed with the opaque "No Servers" error (reproduced with a probe extension in a throwaway profile).
- Done: added a `button` settings descriptor (`ButtonDescriptor`, `gl-button` render case, `SettingsActions.executeCommand`) and an "Updates" category in Settings with the automatic-check checkbox and a "Check for Updates" button; removed the 24h throttle so every start checks 10s after activation; silent checks now install the verified VSIX and only prompt to reload; the install call converts the storage URI with `Uri.file(vsixUri.fsPath)`; `check-autoupdater.mjs` now fails if the install call stops passing a file URI; `AGENTS.md` now pushes the tag explicitly (`git push origin main v<version>`) because `--follow-tags` skips the lightweight tags this repo uses. Released v19.7.11 (button + auto-install), v19.7.12 (test target), v19.7.13 (URI fix) and v19.7.14 (current test target); local VS Code is deliberately left on 19.7.13.
- Verified: throwaway VS Code 1.148 profile with 19.7.13 logged `Update check: v19.7.14 is available`, installed 19.7.14 in the background, and the relaunch logged `GitLens v19.7.14 activating` / `GitLens upgraded from v19.7.13 to v19.7.14` - the exact restart scenario that used to fail; `code --list-extensions` reports `yassine.gitlens@19.7.13` locally; `node scripts/check-autoupdater.mjs` passes 10/10 live (v19.7.14, 4,608,165 bytes, digest `sha256:733624b7...`); `npx tsc -b` browser/node show only the documented baseline errors; `oxlint --type-aware --type-check` exit 0; `oxfmt --check` clean; `pnpm run check:l10n` validated 6963 runtime and 2307 manifest messages; the `Autoupdater` workflow succeeded on all four pushes (runs 46934235853, 46934383982, 46934971684, 46935073587).
- Next: Yassine restarts VS Code (19.7.13 is installed), the check should install v19.7.14 within ~10s and offer "Reload Window".

### 2026-12-02 - CI now installs a real update instead of only checking release parsing

- Goal: Yassine asked to fix the Autoupdater CI check so it always proves the updater is not broken. The old check went green while the extension could not install an update.
- Done: added `scripts/check-autoupdater-install.mjs` and `check:autoupdater:install`. It packages the current build as v0.0.1 and v0.0.2, installs 0.0.1 into a throwaway VS Code profile, serves v0.0.2 from a local GitHub-compatible API (a tiny proxy extension redirects the updater's api.github.com request), waits for the background install, relaunches, and requires `GitLens v0.0.2 activating`. The workflow lost its path filters so it runs on every push/PR and gained an `install` job that builds the extension and runs the check under Xvfb. Documented the command in AGENTS.md.
- Verified: the new check passed with `Update check: v0.0.2 is available`, v0.0.2 installed, and `GitLens v0.0.2 activating` after the restart. Reintroducing the old `workbench.extensions.installExtension` storage-URI bug in `dist/gitlens.js` made the check fail with `No Servers` / `Failed to install update` (exit 1), proving it catches the real failure; the fixed bundle was restored. `node scripts/check-autoupdater.mjs` passes 10/10 live; `oxlint --type-aware --type-check` exit 0; `oxfmt --check` clean on the changed files; the workflow YAML parses with the `verify` and `install` jobs.
- Next: push and confirm the new `install` job passes on GitHub Actions (Linux/Xvfb path).

### 2026-12-02 - Autoupdater install check verified on GitHub

- Goal: confirm the new CI install check passes on a clean checkout and on Linux.
- Done: the first CI run exposed that `bundle:desktop` does not write `dist/browser/gitlens.js`, which `package.json` declares as the browser entrypoint, so vsce refused to package on a clean tree. The throwaway manifest now drops the `browser` field (the check only exercises the desktop updater).
- Verified: Autoupdater run 46948557003 on `5a0c430` passed both `verify` and `install`; the Linux/Xvfb log shows `vscode-linux-x64-1.149.0`, `Update check: v0.0.2 is available`, `v0.0.2 was installed`, `v0.0.2 activated`, `Updater install check passed.` The local Windows run also passes with `dist/browser` removed.
- Next: none.

### 2026-12-09 - GitHub-style CI checks column in the Commit Graph

- Goal: add a Checks column to the Commit Graph that shows each commit's CI rollup exactly like GitHub - green check (success), red X (failure), yellow dot (pending).
- Done: added the `checks` zone (`packages/plus/commit-graph/src/zones.ts`, 36px, after Changes) and its `GraphColumnSetting` in both the engine and protocol contracts, shifting Date/SHA to orders 6/7. `commit-graph-ui` renders one centered `code-icon` per row (`pass-filled`/`circle-filled`/`error`) with an aria label, colored by `--gl-graph-added-foreground` / `--gl-graph-checks-pending-foreground` / `--gl-graph-deleted-foreground`; WIP and skeleton rows stay blank. The graph dispatches `gl-graph-missingchecks` for visible unresolved shas only while the column is on screen (persistent per-rows-session dedup, re-scan when a columns change reveals the column), and the wrapper merges the response into a webview-local `checks` map via a new `checks` RPC service. The host resolves the repo's best integration and calls `GitHostIntegration.getCommitStatusCheckRollupBatch`; GitHub implements it as one aliased GraphQL document per 25 shas (`r0: repository(owner: $owner, name: $repo)` + `object(oid: $oN)`), mapping SUCCESS -> success, FAILURE/ERROR -> failed, PENDING/EXPECTED -> pending (EXPECTED deliberately differs from the shared PR mapper, matching what GitHub shows), while `null`/no rollup is a cacheable "no checks" and a failed slot is omitted so it is never cached as checkless. Host cache: 60s TTL, 5000 entries, safe across repo swaps because shas are unique. Added Show/Hide Checks Column commands + menus, regenerated contributions/command types/English l10n, and 7 new `GitHubApi` batch tests.
- Verified: `npx tsc -b tsconfig.browser.json` reports only the 4 documented baseline errors and `npx tsc -b src/webviews/apps` only the 2 baseline RPC errors; `commit-graph-ui` typecheck clean; `pnpm run build:packages` exit 0; `oxlint --type-aware --type-check` and `oxfmt --check` exit 0; `pnpm run check:l10n` validated 6965 runtime and 2309 manifest messages. Tests: `git-github` 257 passing (250 + 7 new), `commit-graph` 310 passing, `commit-graph-ui` 69 passing, `integrations` 2526 passing (its post-test `@gitkraken/core-gitlens` build still fails on the pre-existing deleted `LICENSE.plus`, unrelated). `python install.py` built `dist/gitlens.js` (3,074,282 bytes), packaged 230 files (4.4 MB) and force-installed `yassine.gitlens@19.7.14`; the installed host chunk `dist/webview-graph.js` contains `getMissingChecks`/`getCommitStatusCheckRollupBatch`, and `dist/webviews/graph.js` contains `gl-graph-missingchecks` and `gl-graph__checks`.
- Next: open a new window on the repo and confirm the Checks column shows real rollups (needs a connected GitHub integration and commits that have CI).

### 2026-12-09 - Checks column: final launch check

- Goal: open the installed build in VS Code and confirm the graph still loads with the new column.
- Done: opened a new window on `D:\Projects\Gitfree` running the installed `yassine.gitlens@19.7.14`.
- Verified: `20261209T221058\window2\exthost\Yassine.gitlens\GitLens.log` shows `GitLens v19.7.14 activated [1031ms]`, `resolveWebviewView(gitlens.views.graph...) ... parentVisible=true`, `show completed`, `triggerAutoFetch`, and `getState.refresh [graph] incremental walk: fast (+0 new rows)`. `GitHubIntegration.isConnected` is false in this profile, so live rollups stay blank until GitHub is connected; the cell states themselves are covered by the API tests and the bundle checks.
- Next: connect GitHub (and open a repo with CI) to see live green/red/yellow rollups in the column.
