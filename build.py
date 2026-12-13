#!/usr/bin/env python3
"""Build Washi Tasks.

  python build.py          -> ghép src/*.js thành main.js
  python build.py --test   -> ghép thêm tests/mock.js + tests/cases.js thành tests/.bundle.js để chạy bằng node
  python build.py --release -> kiểm tra phiên bản, build, gom main.js + manifest.json + styles.css vào dist/<version>/
  python build.py --install "C:\\...\\.obsidian\\plugins\\washi-tasks"
                           -> chép main.js, styles.css, manifest.json vào thư mục plugin của vault
"""
import glob, os, re, sys

ROOT = os.path.dirname(os.path.abspath(__file__))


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
    fx = "const FIXTURES = " + json.dumps(dict(fixtures), ensure_ascii=False) + ";\n"
    out = mock + "\n" + fx + body + "\n" + cases
    path = os.path.join(ROOT, "tests", ".bundle.js")
    open(path, "w", encoding="utf-8", newline="\n").write(out)
    return path


RELEASE_FILES = ("main.js", "manifest.json", "styles.css")


def release():
    """Gom 3 file cài plugin vào dist/<version>/ và cập nhật versions.json.
    Dừng nếu phiên bản không khớp giữa manifest.json, README.md và tests/mock.js."""
    import json, shutil
    man = json.load(open(os.path.join(ROOT, "manifest.json"), encoding="utf-8"))
    ver = man["version"]
    if not re.fullmatch(r"\d+\.\d+\.\d+", ver):
        sys.exit(f"version '{ver}' phải dạng x.y.z (BRAT và Obsidian cần đúng dạng này).")
    problems = []
    if f"**{ver}**" not in open(os.path.join(ROOT, "README.md"), encoding="utf-8").read():
        problems.append(f"README.md chưa có mục **{ver}**")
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
    return ver, out


if __name__ == "__main__":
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
