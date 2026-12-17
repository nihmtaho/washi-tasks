---
title: Hỗ trợ phát hành prerelease
updated: 2026-12-17
spec: ../specs/prerelease.md
plan: ../plans/2026-12-17_prerelease.md
---
# Hỗ trợ phát hành prerelease

Stopped at: hoàn tất; chờ review và merge.

## Checkpoint
Sau mỗi task, `python3 build.py --test && node tests/.bundle.js` phải in `... kiểm tra đạt, 0 lỗi`; cuối cùng thêm `bash scripts/check-docs.sh docs/specs/prerelease.md docs/plans/2026-12-17_prerelease.md docs/tasks/prerelease.md docs/PROJECT.md docs/RELEASE.md docs/GIT.md README.md CHANGELOG.md`.

- [x] **T1 — SemVer prerelease trong bump/build**
      Done means: `bump.py` nhận `0.21.0-beta`, `patch`/`minor`/`major` trả bản ổn định lớn hơn, `newer` so sánh SemVer đúng; `build.py --release` chấp nhận `x.y.z-prerelease` và từ chối tiền tố `v`; case mới trong `tests/cases.js` xanh, suite in `0 lỗi`.
      Touches: `scripts/bump.py`, `build.py`, `tests/cases.js`
      Detail: [T1](../plans/2026-12-17_prerelease.md#task-1)
- [x] **T2 — Workflow Release cho prerelease**
      Done means: workflow chạy với tag `0.21.0-beta`, tạo GitHub Release có `--prerelease --latest=false`, tag ổn định vẫn `--latest=true`, kiểm tra tag trùng manifest giữ nguyên; suite in `0 lỗi`.
      Touches: `.github/workflows/release.yml`
      Depends on: T1
      Detail: [T2](../plans/2026-12-17_prerelease.md#task-2)
- [x] **T3 — Tài liệu và kiểm tra cuối**
      Done means: `docs/RELEASE.md`, `docs/GIT.md`, `README.md`, `CHANGELOG.md`, `docs/PROJECT.md` khớp quy trình prerelease; acceptance criteria spec và checkbox task được tick; suite in `0 lỗi`; `check-docs.sh` không FAIL.
      Touches: `docs/RELEASE.md`, `docs/GIT.md`, `README.md`, `CHANGELOG.md`, `docs/PROJECT.md`, `docs/specs/prerelease.md`, `docs/tasks/prerelease.md`
      Depends on: T2
      Detail: [T3](../plans/2026-12-17_prerelease.md#task-3)
