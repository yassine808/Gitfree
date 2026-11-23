# Progress — Gitfree

## Plan
- [x] Show the Commit Graph in the bottom panel (next to Ports) by default, and remove the one-time layout prompt
- [ ] Minimal app: make everything simple and clean (scope not agreed yet)
- [x] Delete dead code (the layout-prompt surface)
- [ ] Optimize start-up (needs a measurable target)
- [x] Make AI commit-message generation faster

## Log

### 2026-11-23 — Graph default location, dead-code cleanup, faster commit messages
- Goal: work through `todo.md` items 1, 3, and 5.
- Done: moved the graph view contribution to `gitlensPanel` (regenerated `package.json` + l10n); deleted the one-time Side Bar vs Bottom Panel prompt end to end (webview, RPC protocol, telemetry, onboarding key, translations); added a 24,000-character cap on the commit-message diff input via `ResolvePromptOptions.maxCharacters`, which also keeps prompts under the default large-prompt warning threshold.
- Verified: `pnpm run build:packages` (exit 0), `tsc -b tsconfig.browser.json` (only the 4 pre-existing errors), `tsc -b packages/plus/ai` (exit 0), `pnpm test` in `packages/plus/ai` (120 passing, 3 new), `onboardingDismissals` test (3 passing), `oxlint --type-aware --type-check` and `oxfmt --check` clean, `pnpm run check:l10n` validated 6948 runtime messages.
- Next: agree on scope for items 2 and 4.
