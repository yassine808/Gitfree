# Local build & install

How to build this extension (GitLens, modified as "Gitfree") and install the resulting VSIX into VS Code.

## Prerequisites

- **Node.js** >= 24 (`node -v`)
- **pnpm** >= 11 (`pnpm -v`)
- **VS Code** with its CLI on `PATH` (`code --version`). On Windows, enable *Shell Command: Install 'code' command in PATH* from the Command Palette if `code` is not found.

## One-step build + install (recommended)

```bash
pnpm install
pnpm run install:local
```

`install:local` runs `scripts/build-and-install.mjs`, which:

1. asks **Build the latest version before installing? (Y/n)** — answering `n` skips the build and packages the existing `dist`;
2. builds the extension in production mode (`pnpm run bundle`) when you answer `y`,
3. packages it into `gitlens-<version>.vsix` in the project root (`vsce package --no-dependencies`),
4. installs that VSIX into VS Code (`code --install-extension ... --force`).

When there is no interactive terminal (CI, piped input) it builds by default.

When it finishes, reload VS Code: **Ctrl+Shift+P → Developer: Reload Window**.

## Manual equivalent

```bash
pnpm install
pnpm run bundle                                 # build the extension
pnpm vsce package --no-dependencies             # create gitlens-<version>.vsix
code --install-extension gitlens-<version>.vsix --force
```

## Notes

- A full build takes a few minutes; the VSIX lands in the project root and is git-ignored.
- Installing with `--force` replaces an already installed copy of the extension.
- During development you can skip packaging and run the extension from source with `pnpm run dev:launch` (or press <kbd>F5</kbd> in the *Run and Debug* view).
- To remove the locally installed copy: `code --uninstall-extension gitkraken.gitlens`.
