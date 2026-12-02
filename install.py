"""Build this extension, package it as a VSIX in `release/`, and install it into VS Code.

Run from anywhere:

    python install.py

It always builds first: the production build writes the desktop extension bundle
(`dist/gitlens.js`) and the webviews into `dist/`, and packaging fails if that
bundle is missing.

Only what a desktop install needs is built. The browser (webworker) bundle is
skipped: it doubles the build time, and its size is over the 4 MiB budget the
build treats as an error.
"""

import json
import os
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent
DIST = ROOT / "dist"
RELEASE = ROOT / "release"


def run(command: str, env_overrides: dict | None = None) -> None:
    """Run a shell command from the project root and exit on failure."""
    env = os.environ.copy()
    if env_overrides:
        env.update(env_overrides)
    print(f"$ {command}\n", flush=True)
    result = subprocess.run(command, shell=True, cwd=ROOT, env=env)
    if result.returncode != 0:
        print(f"\nCommand failed (exit {result.returncode}): {command}", file=sys.stderr)
        sys.exit(result.returncode)


def build() -> None:
    """Build the desktop extension and webviews into `dist/`, then check the bundle is there."""
    run("pnpm run bundle:desktop")

    bundle = DIST / "gitlens.js"
    if not bundle.is_file():
        print(
            f"\nBuild finished but {bundle} is missing — refusing to package an empty build.",
            file=sys.stderr,
        )
        sys.exit(1)

    print(f"\nBuild output: {bundle} ({bundle.stat().st_size:,} bytes)\n")


def main() -> None:
    pkg = json.loads((ROOT / "package.json").read_text(encoding="utf-8"))
    name, version = pkg["name"], pkg["version"]
    RELEASE.mkdir(parents=True, exist_ok=True)
    vsix = RELEASE / f"{name}-{version}.vsix"

    print(f"\n=== 1/3 Building {name} v{version} into dist/ ===\n")
    build()

    print(f"=== 2/3 Packaging VSIX into {RELEASE.name}/ ===\n")
    # The build is already up to date, so stop `vsce package` from triggering
    # `vscode:prepublish` and rebuilding the extension a second time.
    run(f'pnpm vsce package --no-dependencies --out "{vsix}"', {"GL_SKIP_BUNDLE": "1"})

    print("\n=== 3/3 Installing into VS Code ===\n")
    run(f'code --install-extension "{vsix}" --force')

    print(
        f'\nDone. Installed "{vsix}" - reload VS Code '
        '(Ctrl+Shift+P -> "Developer: Reload Window").'
    )


if __name__ == "__main__":
    main()
