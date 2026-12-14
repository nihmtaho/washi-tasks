---
title: Lọc nhanh trong Backlog
updated: 2026-12-15
spec: ../specs/backlog-filter.md
plan: ../plans/2026-12-15_backlog-filter.md
---
# Lọc nhanh trong Backlog

Stopped at: hoàn tất; chờ review và merge.

## Checkpoint
Sau mỗi task, `python3 build.py --test && node tests/.bundle.js` phải in `... kiểm tra đạt, 0 lỗi`; cuối cùng thêm `bash scripts/check-docs.sh docs/CONSTRAINTS.md docs/specs/backlog-filter.md docs/plans/2026-12-15_backlog-filter.md docs/tasks/backlog-filter.md docs/PROJECT.md README.md CHANGELOG.md`.

- [x] **T1 — Hồ sơ spec, plan, task**
      Done means: các file tài liệu tồn tại và `bash scripts/check-docs.sh docs/CONSTRAINTS.md docs/specs/backlog-filter.md docs/plans/2026-12-15_backlog-filter.md docs/tasks/backlog-filter.md docs/PROJECT.md` không in FAIL.
      Touches: `docs/specs/backlog-filter.md`, `docs/plans/2026-12-15_backlog-filter.md`, `docs/tasks/backlog-filter.md`, `docs/PROJECT.md`
      Detail: [T1](../plans/2026-12-15_backlog-filter.md#task-1)
- [x] **T2 — Ô lọc Backlog, test và tài liệu**
      Done means: Backlog có ô lọc `.wt-backlog-filter` tìm theo tên/mã không phân biệt dấu/hoa thường, cập nhật số đếm và placeholder, Esc xoá lọc, giữ từ khoá khi vẽ lại, `j`/`k` bỏ qua thẻ ẩn; suite in `0 lỗi`; README/PROJECT/CHANGELOG/spec/task khớp và `check-docs.sh` sạch.
      Touches: `src/50-board.js`, `styles.css`, `tests/cases.js`, `README.md`, `docs/PROJECT.md`, `CHANGELOG.md`, `docs/specs/backlog-filter.md`, `docs/tasks/backlog-filter.md`
      Depends on: T1
      Detail: [T2](../plans/2026-12-15_backlog-filter.md#task-2)
