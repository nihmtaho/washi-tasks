#!/usr/bin/env python3
"""Build Washi Tasks.

  python build.py          -> ghép src/*.js thành main.js
  python build.py --test   -> ghép thêm tests/mock.js + tests/cases.js thành tests/.bundle.js để chạy bằng node
  python build.py --notes 0.17.0 -> in ghi chú phát hành lấy từ CHANGELOG.md
  python build.py --release -> kiểm tra phiên bản, build, gom main.js + manifest.json + styles.css vào dist/<version>/
  python build.py --install "C:\\...\\.obsidian\\plugins\\washi-tasks"
                           -> chép main.js, styles.css, manifest.json vào thư mục plugin của vault
"""
import glob, os, re, sys

ROOT = os.path.dirname(os.path.abspath(__file__))
RE_VERSION = re.compile(r"\d+\.\d+\.\d+(?:-[0-9A-Za-z-]+(?:\.[0-9A-Za-z-]+)*)?")


def valid_version(ver):
    return bool(RE_VERSION.fullmatch(ver))


def build():
    parts = []
    for p in sorted(glob.glob(os.path.join(ROOT, "src", "*.js"))):
        parts.append(open(p, encoding="utf-8").read().rstrip() + "\n")
    out = "\n".join(parts)
    open(os.path.join(ROOT, "main.js"), "w", encoding="utf-8", newline="\n").write(out)
    return out


def bundle(main):
    # Bỏ dòng lấy API từ obsidian: tests/mock.js đã khai báo sẵn các lớp cùng tên.
    body = re.sub(r"^const \{[^}]*\} = require\('obsidian'\);\n", "", main, count=1, flags=re.M).replace("'use strict';", "", 1)
    mock = open(os.path.join(ROOT, "tests", "mock.js"), encoding="utf-8").read()
    cases = open(os.path.join(ROOT, "tests", "cases.js"), encoding="utf-8").read()
    fixtures = []
    for p in sorted(glob.glob(os.path.join(ROOT, "tests", "fixtures", "**", "*.md"), recursive=True)):
        rel = os.path.relpath(p, os.path.join(ROOT, "tests", "fixtures")).replace(os.sep, "/")
        fixtures.append((rel, open(p, encoding="utf-8").read()))
    import json
    css = open(os.path.join(ROOT, "styles.css"), encoding="utf-8").read()
    fx = "const FIXTURES = " + json.dumps(dict(fixtures), ensure_ascii=False) + ";\n"
    fx += "const STYLES_SRC = " + json.dumps(css, ensure_ascii=False) + ";\n"
    out = mock + "\n" + fx + body + "\n" + cases
    path = os.path.join(ROOT, "tests", ".bundle.js")
    open(path, "w", encoding="utf-8", newline="\n").write(out)
    return path


RELEASE_FILES = ("main.js", "manifest.json", "styles.css")


def release_notes(ver):
    """Nội dung mục ## [ver] trong CHANGELOG.md (rỗng nếu chưa có)."""
    path = os.path.join(ROOT, "CHANGELOG.md")
    if not os.path.exists(path):
        return ""
    text = open(path, encoding="utf-8").read()
    m = re.search(rf"^## \[{re.escape(ver)}\][^\n]*\n(.*?)(?=^## \[|^\[[^\]]+\]: |\Z)", text, flags=re.M | re.S)
    return m.group(1).strip() if m else ""


import json


def release():
    """Gom 3 file cài plugin vào dist/<version>/ và cập nhật versions.json.
    Dừng nếu phiên bản không khớp giữa manifest.json, README.md và tests/mock.js."""
    import json, shutil
    man = json.load(open(os.path.join(ROOT, "manifest.json"), encoding="utf-8"))
    ver = man["version"]
    if not valid_version(ver):
        sys.exit(f"version '{ver}' phải dạng x.y.z hoặc x.y.z-prerelease (không có tiền tố v).")
    problems = []
    if not release_notes(ver):
        problems.append(f"CHANGELOG.md chưa có mục ## [{ver}] (chạy scripts/bump.py)")
    if f"version: '{ver}'" not in open(os.path.join(ROOT, "tests", "mock.js"), encoding="utf-8").read():
        problems.append(f"tests/mock.js chưa đổi version thành '{ver}'")
    if problems:
        sys.exit("Chưa đóng gói được:\n  - " + "\n  - ".join(problems))
    vpath = os.path.join(ROOT, "versions.json")
    versions = json.load(open(vpath, encoding="utf-8")) if os.path.exists(vpath) else {}
    versions[ver] = man.get("minAppVersion", "1.4.0")
    open(vpath, "w", encoding="utf-8", newline="\n").write(json.dumps(versions, indent=2) + "\n")
    build()
    out = os.path.join(ROOT, "dist", ver)
    os.makedirs(out, exist_ok=True)
    for f in RELEASE_FILES:
        shutil.copyfile(os.path.join(ROOT, f), os.path.join(out, f))
    release_zip(ver, out)
    return ver, out


def release_zip(ver, out):
    """dist/<ver>/washi-tasks-<ver>.zip chứa thư mục washi-tasks/ với 3 file cài plugin.
    Giải nén thẳng vào <vault>/.obsidian/plugins/ là dùng được."""
    import zipfile
    pid = json.load(open(os.path.join(ROOT, "manifest.json"), encoding="utf-8"))["id"]
    path = os.path.join(out, f"{pid}-{ver}.zip")
    with zipfile.ZipFile(path, "w", zipfile.ZIP_DEFLATED) as z:
        for f in RELEASE_FILES:
            z.write(os.path.join(out, f), f"{pid}/{f}")
    return path


if __name__ == "__main__":
    if "--notes" in sys.argv:
        i = sys.argv.index("--notes")
        v = sys.argv[i + 1] if i + 1 < len(sys.argv) else ""
        notes = release_notes(v)
        if not notes:
            sys.exit(f"CHANGELOG.md không có mục {v}.")
        sys.stdout.reconfigure(encoding="utf-8")
        print(notes)
        sys.exit(0)
    if "--release" in sys.argv:
        ver, out = release()
        print(f"v{ver} -> {out}")
        print(f"Tiếp theo: git tag {ver} && git push origin {ver}  (GitHub Actions tự tạo Release)")
        sys.exit(0)
    m = build()
    print(f"main.js: {len(m)//1024} KB")
    if "--test" in sys.argv:
        print("bundle:", bundle(m))
    if "--install" in sys.argv:
        import shutil
        i = sys.argv.index("--install")
        dest = sys.argv[i + 1] if i + 1 < len(sys.argv) else os.environ.get("WASHI_PLUGIN_DIR", "")
        if not dest:
            sys.exit("Thiếu thư mục plugin: --install <đường dẫn> hoặc đặt biến WASHI_PLUGIN_DIR.")
        os.makedirs(dest, exist_ok=True)
        for f in ("main.js", "styles.css", "manifest.json"):
            shutil.copy2(os.path.join(ROOT, f), os.path.join(dest, f))
        print("đã cài vào", dest)
