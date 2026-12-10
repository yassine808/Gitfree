<div align="center">

<img src="images/gitlens-icon.png" alt="Git Free" width="96" />

<h1>Git Free</h1>

<p><strong>Supercharge Git in VS Code — free, open source, no account.</strong></p>

<p>
  <a href="https://github.com/yassine808/Gitfree/releases/latest"><img alt="Latest release" src="https://img.shields.io/github/v/release/yassine808/Gitfree?style=flat-square&label=release&color=2ea043" /></a>
  <a href="LICENSE"><img alt="MIT license" src="https://img.shields.io/github/license/yassine808/Gitfree?style=flat-square&color=blue" /></a>
  <img alt="VS Code 1.101+" src="https://img.shields.io/badge/VS%20Code-1.101%2B-007ACC?style=flat-square&logo=visualstudiocode&logoColor=white" />
</p>

<p>
  <a href="https://github.com/yassine808/Gitfree/releases/latest"><strong>Download the latest VSIX →</strong></a>
</p>

</div>

![The Commit Graph with GitHub CI check icons](images/docs/commit-graph-checks.png)

**Git Free** is a community fork of [GitLens](https://github.com/gitkraken/vscode-gitlens),
rebranded and unlocked. The full **Commit Graph** works in every repository — public, private, and
signed out of GitKraken — with no account, trial, or paywall. It also brings **GitHub CI checks**
into the graph, and it never sends telemetry.

> GitLens and GitKraken are trademarks of their respective owners. This fork is not affiliated with
> GitKraken. Built on the MIT-licensed GitLens codebase.

## Highlights

- **Commit Graph, always available** — browse thousands of commits with search, filters, minimap,
  WIP rows, worktrees, pending pull requests, and side-by-side details. No sign-in screen.
- **GitHub CI checks in the graph** — a green check for passing checks, a red X for failures, and a
  yellow dot for checks still running. Click any of them for the full list of failing, pending,
  skipped, and passed checks, with links to each check's logs.
- **Inline blame and hovers** — line-by-line authorship, rich commit and PR hovers, and Git CodeLens
  without leaving the editor.
- **Visual File History** — follow a file's evolution across renames, branches, and authors.
- **Compare anything** — any two branches, tags, commits, or worktrees, pinned for as long as you
  need.
- **Interactive Rebase Editor** — reorder, squash, reword, fixup, and drop commits with conflict
  warnings before you start.
- **Worktrees** — create, open, copy changes into, and delete worktrees from one place.
- **Pull requests, issues, and autolinks** — through your connected Git host and issue tracker.
- **No telemetry** — Git Free never reports usage to GitKraken or anyone else.

## CI checks, GitHub-native

![Checks popover inside the Commit Graph](images/docs/checks-popover.png)

Open a repository hosted on GitHub and the Checks column fills in as commits scroll into view. The
icons match GitHub's own:

| Icon                             | Meaning                            |
| -------------------------------- | ---------------------------------- |
| :white_check_mark: Green check   | Every check passed                 |
| :x: Red X                        | At least one check failed          |
| :large_yellow_circle: Yellow dot | Checks are queued or still running |
| _(blank)_                        | The commit has no checks           |

Click an icon to open the checks panel: failing checks are listed first, then pending, skipped, and
passed ones. Each row links to its logs on GitHub. The panel also links to the commit's checks page.

GitHub authentication uses **VS Code's built-in GitHub sign-in** when available. On desktop, an
authenticated **GitHub CLI** (`gh auth login`) is used as a silent fallback, so checks work even when
VS Code has no GitHub session. No GitKraken account is involved.

## Screenshots

### Commit Graph

![The Commit Graph](images/docs/commit-graph-preview.png)

History, branches, worktrees, pull requests, and working changes in one view.

### Visual File History

![Visual File History](images/docs/visual-history-preview.png)

See how a file or repository evolved over time.

### Side bar views

![Side bar views](images/docs/side-bar-views.png)

Commits, branches, remotes, stashes, tags, worktrees, contributors, search, and inspect.

### Worktrees

![Worktrees](images/docs/worktrees.png)

Work on several branches in parallel without stashing.

### Agent activity

![Agent activity](images/docs/agent-status-preview.png)

Live coding-agent sessions next to the commits they touch.

### Inline blame

![Inline blame](images/docs/gutter-blame.png)

Line-by-line authorship without leaving the editor.

## Install

Git Free is distributed as a `.vsix` attached to each
[GitHub release](https://github.com/yassine808/Gitfree/releases/latest).

### 1. Download

Open the [latest release](https://github.com/yassine808/Gitfree/releases/latest) and download
`gitlens-<version>.vsix`.

### 2. Install in VS Code

**From the UI**

1. Open the **Extensions** view (`Ctrl+Shift+X` / `Cmd+Shift+X`).
2. Click the **`...`** menu at the top right.
3. Choose **Install from VSIX...** and pick the downloaded file.
4. Reload the window when prompted.

**From the Command Palette**

1. Press `Ctrl+Shift+P` (`Cmd+Shift+P` on macOS).
2. Run **Extensions: Install from VSIX...**.
3. Pick the `.vsix` file and reload.

**From a terminal**

```powershell
code --install-extension "C:\path\to\gitlens-<version>.vsix" --force
```

Verify the installed version:

```powershell
code --list-extensions --show-versions | findstr gitlens
```

The extension id is **`yassine.gitlens`**. Upgrading with `--force` keeps your settings.

### 3. Open the graph

Click the **Git Free** icon in the activity bar, or run **Git Free: Show Commit Graph** from the
Command Palette. The graph opens directly, with no account prompt.

## First run

- **VS Code 1.101 or newer** and **Git** are required.
- For **GitHub CI checks**, **pull requests**, and **issues**, connect GitHub in one of two ways:
  - sign in through VS Code's built-in GitHub authentication, or
  - authenticate the [GitHub CLI](https://cli.github.com/) with `gh auth login` and keep it on your
    `PATH`. Git Free picks that token up automatically on desktop.
- The Commit Graph itself needs neither.

### Uninstall

Extensions view → search **Git Free** → **Uninstall**, or:

```powershell
code --uninstall-extension yassine.gitlens
```

## Build from source

Requirements: Node.js 24+, pnpm, Python 3, and Git.

```powershell
git clone https://github.com/yassine808/Gitfree.git
cd Gitfree
pnpm install
pnpm run build:packages
pnpm run bundle:desktop
```

`pnpm run bundle:desktop` writes the production bundle to `dist/`. To package a VSIX into
`release/`:

```powershell
pnpm run package
```

Or use the fork's one-shot build + package + install script:

```powershell
python install.py
```

### Develop

```powershell
pnpm run watch        # rebuild extension + webviews on change
pnpm run dev:launch   # launch a VS Code instance with the extension loaded
```

### Checks

```powershell
pnpm run check                      # dependency + lint + localization checks
npx tsc -b tsconfig.browser.json    # typecheck webviews
pnpm run test:packages              # package unit tests
```

## Project layout

```
src/                 extension host + webview apps
src/webviews/apps/   Lit webviews (graph, settings, welcome, rebase, ...)
packages/            TypeScript packages built with project references
packages/plus/       integrations, GitHub provider, commit graph UI, AI features
scripts/             build, localization, and contribution generation
patches/             pnpm patches
dist/                build output (generated)
release/             packaged VSIX files (generated)
```

## Contributing

Issues and pull requests are welcome at
[yassine808/Gitfree](https://github.com/yassine808/Gitfree). Keep changes scoped, match the
surrounding style, and run the checks above before opening a PR.

For build and packaging details, see [`AGENTS.md`](AGENTS.md).

## Credits

Git Free stands on the work of the GitLens team and its contributors. The upstream project is
[gitkraken/vscode-gitlens](https://github.com/gitkraken/vscode-gitlens), released under the MIT
license. This fork keeps the same license and removes the account and paywall gating from the
Commit Graph.

## License

[MIT](LICENSE) © 2026 Yassine. Based on GitLens, © GitKraken.
