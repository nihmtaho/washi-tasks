#!/usr/bin/env sh
# Chạy toàn bộ kiểm tra của dự án; dùng bởi .githooks/pre-commit.
set -eu
root=$(git rev-parse --show-toplevel)
cd "$root"

py=python3
command -v python3 >/dev/null 2>&1 || py=python

"$py" build.py --test
node tests/.bundle.js
