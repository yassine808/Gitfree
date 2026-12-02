<p align="center">
  <img src="images/gitlens-icon.png" alt="Git Free" width="120" />
</p>

<h1 align="center">Git Free &mdash; Supercharge Git in VS Code</h1>

<p align="center">
  <em>A free, open-source Git toolkit for VS Code &mdash; no account, no paywall, no sign-in.</em>
</p>

<p align="center">
  <a href="https://github.com/yassine808/Gitfree/releases/latest">Download the VSIX</a> &middot;
  <a href="https://github.com/yassine808/Gitfree">Source</a> &middot;
  <a href="#install-from-a-vsix">Install from a VSIX</a>
</p>

---

**Git Free** is a community fork of [GitLens](https://github.com/gitkraken/vscode-gitlens), rebranded and unlocked. The **Commit Graph is always available** &mdash; in public repos, in private repos, and without ever signing in or starting a trial. Everything else you know from GitLens is still here: blame, hovers, CodeLens, history views, comparisons, worktrees, and the interactive rebase editor.

> Built on the open-source GitLens codebase (MIT). GitLens and GitKraken are trademarks of their respective owners; this fork is not affiliated with GitKraken.

## Screenshots

<p align="center">
  <img src="images/docs/commit-graph-preview.png" alt="The Commit Graph" />
</p>

<p align="center"><strong>The Commit Graph</strong> &mdash; history, working changes, branches, worktrees, and pull requests in one view.</p>

<p align="center">
  <img src="images/docs/visual-history-preview.png" alt="Visual History" />
</p>

<p align="center"><strong>Visual History</strong> &mdash; see how a file or repository evolved over time.</p>

<p align="center">
  <img src="images/docs/side-bar-views.png" alt="Side bar views" />
</p>

<p align="center"><strong>Side bar views</strong> &mdash; commits, branches, remotes, stashes, tags, worktrees, and contributors.</p>

<p align="center">
  <img src="images/docs/worktrees.png" alt="Worktrees" />
</p>

<p align="center"><strong>Worktrees</strong> &mdash; work on several branches in parallel without stashing.</p>

<p align="center">
  <img src="images/docs/agent-status-preview.png" alt="Agent status" />
</p>

<p align="center"><strong>Agent activity</strong> &mdash; live coding-agent sessions right next to the commits they touch.</p>

<p align="center">
  <img src="images/docs/gutter-blame.png" alt="Inline blame" />
</p>

<p align="center"><strong>Inline blame and hovers</strong> &mdash; line-by-line authorship without leaving the editor.</p>

## What's included

- **Commit Graph (always free)** &mdash; public and private repos, no sign-in required.
- **Inline and status bar blame**, rich commit hovers, and Git CodeLens.
- **File and line history**, revision navigation, and the Git Command Palette.
- **Side bar views** &mdash; Commits, Branches, Remotes, Stashes, Tags, Worktrees, Contributors, Search & Compare, Inspect.
- **Compare anything** &mdash; any two branches, tags, or commits, pinned for as long as you need.
- **Interactive Rebase Editor** &mdash; reorder, squash, reword, and drop commits with conflict warnings.
- **Worktree management** &mdash; create, open, copy changes into, and delete worktrees.
- **Pull requests, issues, and autolinks** through your connected Git host and issue tracker.

## Install from a VSIX

Git Free is distributed as a `.vsix` file attached to each [GitHub release](https://github.com/yassine808/Gitfree/releases/latest). Download `gitlens-<version>.vsix` before starting.

### Option 1 &mdash; VS Code UI (recommended)

1. Open **VS Code**.
2. Open the **Extensions** view (`Ctrl+Shift+X` on Windows/Linux, `Cmd+Shift+X` on macOS).
3. Click the **`...`** (More Actions) menu at the top right of the Extensions view.
4. Choose **Install from VSIX...**
5. Select the downloaded `gitlens-<version>.vsix` file.
6. When VS Code shows the install confirmation, click **Reload** (or run **Developer: Reload Window** from the Command Palette).

### Option 2 &mdash; Command Palette

1. Press `Ctrl+Shift+P` (`Cmd+Shift+P` on macOS) to open the **Command Palette**.
2. Run **Extensions: Install from VSIX...**
3. Pick the `.vsix` file and reload the window when prompted.

### Option 3 &mdash; Drag and drop

1. Open the **Extensions** view.
2. Drag the `.vsix` file from your file manager and drop it anywhere in the Extensions view.
3. Reload the window when prompted.

### Option 4 &mdash; Terminal

```powershell
code --install-extension "C:\path\to\gitlens-19.4.1.vsix"
```

To upgrade an existing install in place, add `--force`:

```powershell
code --install-extension "C:\path\to\gitlens-19.4.1.vsix" --force
```

Verify the installed version:

```powershell
code --list-extensions --show-versions | findstr gitlens
```

### After installing

- The extension id is **`yassine.gitlens`**. Installing a newer VSIX replaces the previous version (same id), so your settings carry over.
- Reload the VS Code window if the extension does not activate immediately.
- Open the Commit Graph with the **Git Free** icon in the activity bar or with **Git Free: Show Commit Graph** from the Command Palette.
- On a signed-out, private repository the graph should render directly, with no sign-in screen.

### Uninstall

Extensions view &rarr; search **Git Free** &rarr; **Uninstall**, or from a terminal:

```powershell
code --uninstall-extension yassine.gitlens
```

## Build from source

Requirements: Node.js 20+, pnpm, and Git.

```powershell
git clone https://github.com/yassine808/Gitfree.git
cd Gitfree
pnpm install
pnpm run build
pnpm run package
```

The packaged `.vsix` is written to the `release/` folder.

## Credits

Git Free stands on the work of the GitLens team and its contributors. The upstream project is [gitkraken/vscode-gitlens](https://github.com/gitkraken/vscode-gitlens), released under the MIT license. This fork keeps the same license and removes the account/paywall gating from the Commit Graph.

## License

[MIT](LICENSE) &copy; 2026 Yassine. Based on GitLens, &copy; GitKraken.
