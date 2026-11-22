# Local build & install

How to build this extension (GitLens, modified as "Gitfree") and install the resulting VSIX into VS Code.

## Prerequisites

- **Node.js** >= 24 (`node -v`)
- **pnpm** >= 11 (`pnpm -v`)
- **Python** >= 3.8 (`python --version`, or `python3`)
- **VS Code** with its CLI on `PATH` (`code --version`). On Windows, enable _Shell Command: Install 'code' command in PATH_ from the Command Palette if `code` is not found.

## One-step build + install (recommended)

```bash
pnpm install
python install.py
```

`install.py` (in the project root) asks:

```
Create the latest build before installing? (Y/n)
```

- `Y` (default) rebuilds the extension in production mode (`pnpm run bundle`).
- `n` skips the build and packages the existing `dist`.

It then packages `gitlens-<version>.vsix` into the project root (`vsce package --no-dependencies`) and force-installs that VSIX into VS Code (`code --install-extension ... --force`), aborting with the failing command if any step fails. With no interactive input available it builds by default.

When it finishes, reload VS Code: **Ctrl+Shift+P → Developer: Reload Window**.

You can run it from any directory, and on Windows either `python install.py` or `py install.py` works. The workspace's `.vscode/settings.json` also configures Code Runner to launch it with `python` in an interactive terminal, so the Run button works there too (its default `/usr/bin/env python3` does not exist on Windows).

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
- During development you can skip packaging and run the extension from source with `pnpm run dev:launch` (or press <kbd>F5</kbd> in the _Run and Debug_ view).
- To remove the locally installed copy: `code --uninstall-extension gitkraken.gitlens`.
