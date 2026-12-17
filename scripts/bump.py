#!/usr/bin/env python3
"""Tăng version Washi Tasks ở mọi chỗ cùng lúc.

  python scripts/bump.py patch          0.17.0 -> 0.17.1
  python scripts/bump.py minor          0.17.0 -> 0.18.0
  python scripts/bump.py major          0.17.0 -> 1.0.0
  python scripts/bump.py 0.18.0         đặt thẳng
  python scripts/bump.py 0.21.0-beta    đặt thẳng bản prerelease (không có chữ v)
  thêm --dry-run để chỉ xem sẽ đổi gì, --force để chạy khi mục Unreleased trống

Đổi: manifest.json, versions.json, tests/mock.js, tests/cases.js, CHANGELOG.md
(mục "## [Unreleased]" thành "## [version] - YYYY-MM-DD", thêm mục Unreleased trống, cập nhật link so sánh).
"""
import datetime, json, os, re, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
RE_VER = re.compile(r"^\d+\.\d+\.\d+(?:-[0-9A-Za-z-]+(?:\.[0-9A-Za-z-]+)*)?$")
REPO_URL = "https://github.com/nihmtaho/washi-tasks"


def p(*a):
    return os.path.join(ROOT, *a)


def read(path):
    return open(path, encoding="utf-8").read()


def parse_version(v):
    if not RE_VER.match(v):
        raise SystemExit(f"Version '{v}' phải dạng x.y.z hoặc x.y.z-prerelease (không có chữ v).")
    core, sep, pre = v.partition("-")
    return tuple(int(x) for x in core.split(".")), (pre.split(".") if sep else None)


def next_version(cur, part):
    if RE_VER.match(part):
        return part
    base = cur.split("-", 1)[0]
    ma, mi, pa = (int(x) for x in base.split("."))
    if part == "major":
        return f"{ma + 1}.0.0"
    if part == "minor":
        return f"{ma}.{mi + 1}.0"
    if part == "patch":
        return f"{ma}.{mi}.{pa + 1}"
    raise SystemExit(f"Không hiểu '{part}'. Dùng patch, minor, major, x.y.z hoặc x.y.z-prerelease (không có chữ v).")


def newer(a, b):
    ac, ap = parse_version(a)
    bc, bp = parse_version(b)
    if ac != bc:
        return ac > bc
    if ap is None:
        return bp is not None
    if bp is None:
        return False
    for x, y in zip(ap, bp):
        if x == y:
            continue
        xn, yn = x.isdigit(), y.isdigit()
        if xn and yn:
            return int(x) > int(y)
        if xn != yn:
            return not xn
        return x > y
    return len(ap) > len(bp)


def sub_once(text, pattern, repl, where):
    out, n = re.subn(pattern, repl, text, count=1, flags=re.M)
    if n != 1:
        raise SystemExit(f"Không tìm thấy chỗ cần đổi trong {where} (mẫu: {pattern}).")
    return out


def changelog(text, old, new, date, force):
    m = re.search(r"^## \[Unreleased\][^\n]*\n(.*?)(?=^## \[|\Z)", text, flags=re.M | re.S)
    if not m:
        raise SystemExit("CHANGELOG.md thiếu mục '## [Unreleased]'.")
    if re.search(rf"^## \[{re.escape(new)}\]", text, flags=re.M):
        raise SystemExit(f"CHANGELOG.md đã có mục {new}.")
    body = re.sub(r"<!--.*?-->", "", m.group(1), flags=re.S).strip()
    if not body and not force:
        raise SystemExit("Mục Unreleased trong CHANGELOG.md đang trống. Ghi vài dòng thay đổi trước (hoặc thêm --force).")
    block = f"## [Unreleased]\n\n<!-- Chưa có thay đổi. -->\n\n## [{new}] - {date}\n\n{body or '- Sửa lỗi nhỏ.'}\n\n"
    text = text[: m.start()] + block + text[m.end():]
    links = f"[Unreleased]: {REPO_URL}/compare/{new}...HEAD\n[{new}]: {REPO_URL}/compare/{old}...{new}\n"
    if re.search(r"^\[Unreleased\]:.*$", text, flags=re.M):
        text = re.sub(r"^\[Unreleased\]:.*\n?", links, text, count=1, flags=re.M)
    else:
        text = text.rstrip() + "\n\n" + links
    return text


def plan(part, force=False, today=None):
    man = json.loads(read(p("manifest.json")))
    old = man["version"]
    new = next_version(old, part)
    if not newer(new, old):
        raise SystemExit(f"Version mới {new} phải lớn hơn {old}.")
    date = today or datetime.date.today().isoformat()
    files = {}
    man["version"] = new
    files["manifest.json"] = json.dumps(man, indent=2, ensure_ascii=False) + "\n"
    vpath = p("versions.json")
    versions = json.loads(read(vpath)) if os.path.exists(vpath) else {}
    versions[new] = man.get("minAppVersion", "1.4.0")
    files["versions.json"] = json.dumps(versions, indent=2) + "\n"
    files["tests/mock.js"] = sub_once(
        read(p("tests", "mock.js")),
        r"version: '\d+\.\d+\.\d+(?:-[0-9A-Za-z-]+(?:\.[0-9A-Za-z-]+)*)?'",
        f"version: '{new}'",
        "tests/mock.js",
    )
    files["tests/cases.js"] = read(p("tests", "cases.js")).replace(f"'Washi Tasks v{old}'", f"'Washi Tasks v{new}'")
    if files["tests/cases.js"] == read(p("tests", "cases.js")):
        raise SystemExit("Không tìm thấy 'Washi Tasks vx.y.z' trong tests/cases.js.")
    files["CHANGELOG.md"] = changelog(read(p("CHANGELOG.md")), old, new, date, force)
    return old, new, files


def main(argv):
    args = [a for a in argv if not a.startswith("--")]
    if len(args) != 1:
        raise SystemExit(__doc__)
    old, new, files = plan(args[0], "--force" in argv)
    for rel, content in files.items():
        changed = content != read(p(*rel.split("/"))) if os.path.exists(p(*rel.split("/"))) else True
        print(f"  {'đổi' if changed else 'giữ'}  {rel}")
        if "--dry-run" not in argv:
            open(p(*rel.split("/")), "w", encoding="utf-8", newline="\n").write(content)
    print(f"{old} -> {new}" + ("  (chưa ghi, --dry-run)" if "--dry-run" in argv else ""))
    if "--dry-run" not in argv:
        print(f"Tiếp theo: test, commit 'Release {new}' lên dev, PR vào main, rồi trên main: git tag -a {new} -m \"Washi Tasks {new}\"; git push origin {new}")


if __name__ == "__main__":
    main(sys.argv[1:])
