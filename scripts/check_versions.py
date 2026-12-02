import json
import re
import sys
from collections import Counter
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
HEADING = re.compile(r"^## \[(\d+\.\d+\.\d+)\]", re.MULTILINE)


def gitversion() -> str:
    match = re.search(r"^next-version:\s*['\"]?(\d+\.\d+\.\d+)", (ROOT / "GitVersion.yaml").read_text(), re.MULTILINE)
    if not match:
        sys.exit("GitVersion.yaml has no next-version")
    return match.group(1)


def package_json() -> str:
    return json.loads((ROOT / "frontend" / "package.json").read_text())["version"]


def changelog() -> tuple[str, list[str]]:
    versions = HEADING.findall((ROOT / "CHANGELOG.md").read_text())
    if not versions:
        sys.exit("CHANGELOG.md has no '## [x.y.z]' heading")
    repeated = sorted(v for v, n in Counter(versions).items() if n > 1)
    return versions[0], repeated


def main() -> int:
    found = {
        "GitVersion.yaml next-version": gitversion(),
        "frontend/package.json version": package_json(),
    }
    newest, repeated = changelog()
    found["CHANGELOG.md newest heading"] = newest

    problems = []
    if len(set(found.values())) != 1:
        problems.append("versions disagree:\n" + "\n".join(f"  {where}: {version}" for where, version in found.items()))
    if repeated:
        problems.append(f"CHANGELOG.md repeats version headings: {', '.join(repeated)}")
    if problems:
        print("\n".join(problems), file=sys.stderr)
        return 1
    print(f"versions agree: {newest}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
