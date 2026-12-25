"""Stamps one version number on every script and stylesheet address and lists all scripts for preloading.

Browsers keep old copies of these files. A new address after each change makes sure
that old and new files are never mixed. The preload list lets browsers fetch all scripts
at once instead of discovering them import by import. Usage: python tools/set_version.py 7
"""
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
IMPORT = re.compile(r'(\bfrom\s+"\.{1,2}/[^"?]+\.js)(?:\?v=[\w.]+)?(")')
ASSET = re.compile(r'((?:(?:src|href)="|import\("\./)(?:js|css|vendor)/[^"?]+\.(?:js|css))(?:\?v=[\w.]+)?(")')

PRELOADS = re.compile(r'(?:[ \t]*<link rel="modulepreload"[^>]*>\n)+')


def list_preloads(page: Path) -> None:
    """Rewrites the preload list of a page that uses the valley; other pages stay as they are."""
    scripts = ["vendor/three.bundle.js", *sorted(p.relative_to(ROOT).as_posix() for p in (ROOT / "js").rglob("*.js"))]
    links = "".join(f'    <link rel="modulepreload" href="{script}">\n' for script in scripts)
    page.write_text(PRELOADS.sub(links, page.read_text(encoding="utf-8"), count=1), encoding="utf-8")


def stamp(path: Path, pattern: re.Pattern, version: str) -> int:
    """Rewrites all matching addresses in a file and returns how many there were."""
    text, count = pattern.subn(rf"\g<1>?v={version}\g<2>", path.read_text(encoding="utf-8"))
    path.write_text(text, encoding="utf-8")
    return count


def main() -> None:
    if len(sys.argv) != 2 or not re.fullmatch(r"[\w.]+", sys.argv[1]):
        sys.exit("Usage: python tools/set_version.py <version>")
    version = sys.argv[1]
    for page in ROOT.glob("*.html"):
        list_preloads(page)
    total = sum(stamp(path, IMPORT, version) for path in (ROOT / "js").rglob("*.js"))
    total += sum(stamp(path, ASSET, version) for path in ROOT.glob("*.html"))
    print(f"{total} addresses now use version {version}")


if __name__ == "__main__":
    main()
