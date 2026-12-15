---
title: Tối ưu hiệu năng và hoạt cảnh
updated: 2026-12-15
spec: ../specs/perf-polish.md
plan: ../plans/2026-12-15_perf-polish.md
---
# Tối ưu hiệu năng và hoạt cảnh

Stopped at: hoàn tất; chờ review và merge.

## Checkpoint
Sau mỗi task, `python3 build.py --test && node tests/.bundle.js` phải in `... kiểm tra đạt, 0 lỗi`; cuối cùng thêm `bash scripts/check-docs.sh docs/CONSTRAINTS.md docs/specs/perf-polish.md docs/plans/2026-12-15_perf-polish.md docs/tasks/perf-polish.md docs/PROJECT.md README.md CHANGELOG.md`.

- [x] **T1 — Cache đọc file task và một lần vẽ sau commit**
      Done means: `wtLoadInfo` không đọc lại file task không đổi, đọc lại file đổi; `wtCommit` không vẽ trùng; test đếm số lần đọc xanh.
      Touches: `src/50-board.js`, `tests/cases.js`, `tests/mock.js`
      Detail: [T1](../plans/2026-12-15_perf-polish.md#task-1)
- [x] **T2 — Giữ cuộn, focus và vị trí con trỏ khi vẽ lại**
      Done means: `wtRender` giữ `scrollTop`, focus và selection của ô đang gõ; test mock hỗ trợ và case test xanh.
      Touches: `src/50-board.js`, `tests/cases.js`, `tests/mock.js`, `CHANGELOG.md`
      Depends on: T1
      Detail: [T2](../plans/2026-12-15_perf-polish.md#task-2)
- [x] **T3 — Debounce và cache gợi ý**
      Done means: gợi ý debounce 80ms, cache danh sách note/người, xoá cache khi vault đổi; test timer giả chứng minh gõ nhanh chỉ cập nhật một lần; suite in `0 lỗi`.
      Touches: `src/40-suggest.js`, `src/80-plugin.js`, `tests/cases.js`, `tests/mock.js`
      Depends on: T2
      Detail: [T3](../plans/2026-12-15_perf-polish.md#task-3)
- [x] **T4 — Kiểm tra mtime định kỳ và cache duyệt sao lưu**
      Done means: `wtReload` bỏ qua đọc khi mtime file quản lý không đổi; `Backup.list`/`listAll` không quét lặp cây thư mục; test mock xanh.
      Touches: `src/50-board.js`, `src/36-backup.js`, `tests/cases.js`, `tests/mock.js`
      Depends on: T3
      Detail: [T4](../plans/2026-12-15_perf-polish.md#task-4)
- [x] **T5 — Token hoạt cảnh, reduced-motion và tách helper bảng**
      Done means: CSS có token thời lượng/easing, transition gập/mở/đổi làn, reduced-motion toàn cục; helper tách sang `src/51-board-util.js` và test xanh; tài liệu khớp.
      Touches: `src/50-board.js`, `src/51-board-util.js`, `styles.css`, `tests/cases.js`, `README.md`, `CHANGELOG.md`, `docs/PROJECT.md`, `docs/specs/perf-polish.md`, `docs/tasks/perf-polish.md`
      Depends on: T4
      Detail: [T5](../plans/2026-12-15_perf-polish.md#task-5)
