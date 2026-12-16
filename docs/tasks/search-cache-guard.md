---
title: Canh tìm kiếm toàn cục không đọc lại file
updated: 2026-12-16
spec: ../specs/search-cache-guard.md
plan: ../plans/2026-12-16_search-cache-guard.md
---
# Canh tìm kiếm toàn cục không đọc lại file

Stopped at: hoàn tất; chờ review và merge.

## Checkpoint
Sau mỗi task, `python3 build.py --test && node tests/.bundle.js` phải in `... kiểm tra đạt, 0 lỗi`; cuối cùng thêm `bash scripts/check-docs.sh docs/CONSTRAINTS.md docs/specs/search-cache-guard.md docs/plans/2026-12-16_search-cache-guard.md docs/tasks/search-cache-guard.md docs/PROJECT.md`.

- [x] **T1 — Case canh đọc file trong Mod+K**
      Done means: case chạy xanh chứng minh mở `Mod+K` + nhiều truy vấn không phát sinh đọc file; chỉ `tests/cases.js` đổi; suite in `0 lỗi`.
      Touches: `tests/cases.js`
      Detail: [T1](../plans/2026-12-16_search-cache-guard.md#task-1)
- [x] **T2 — Tài liệu**
      Done means: `docs/PROJECT.md` khớp (hàng ý 6 done, số test mới); acceptance criteria được tick; suite in `0 lỗi`; `check-docs.sh` không FAIL; không đụng `README.md`/`CHANGELOG.md` vì guard không phải hành vi người dùng nhìn thấy.
      Touches: `docs/PROJECT.md`, `docs/specs/search-cache-guard.md`, `docs/tasks/search-cache-guard.md`
      Depends on: T1
      Detail: [T2](../plans/2026-12-16_search-cache-guard.md#task-2)
