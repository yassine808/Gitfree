#!/usr/bin/env python3
"""Build this extension, package it as a VSIX, and install it into VS Code.

Run from anywhere:

    python install.py

It asks whether to create the latest build first; answering "n" reuses the
existing build output and only packages + installs it.
"""

import json
import os
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent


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


def ask_build_latest() -> bool:
    """Ask whether to rebuild. Defaults to yes when nobody can answer."""
    try:
        answer = input("Create the latest build before installing? (Y/n) ").strip().lower()
    except EOFError:
        print("Y (no input available, building by default)")
        return True
    return answer not in ("n", "no")


def main() -> None:
    pkg = json.loads((ROOT / "package.json").read_text(encoding="utf-8"))
    name, version = pkg["name"], pkg["version"]
    vsix = f"{name}-{version}.vsix"

    build = ask_build_latest()

    if build:
        print(f"\n=== 1/3 Building {name} v{version} ===\n")
        run("pnpm run bundle")
    else:
        print("\n=== 1/3 Skipping build, using the existing dist ===\n")

    print("=== 2/3 Packaging VSIX ===\n")
    # The build is already up to date, so stop `vsce package` from triggering
    # `vscode:prepublish` and rebuilding the extension a second time.
    run(f'pnpm vsce package --no-dependencies --out "{vsix}"', {"GL_SKIP_BUNDLE": "1"})

    print("\n=== 3/3 Installing into VS Code ===\n")
    run(f'code --install-extension "{vsix}" --force')

    print(
        f'\nDone. Installed "{vsix}" — reload VS Code '
        '(Ctrl+Shift+P → "Developer: Reload Window").'
    )


if __name__ == "__main__":
    main()
