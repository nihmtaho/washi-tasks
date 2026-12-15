---
title: Tính năng mới cho bảng task
updated: 2026-12-15
spec: ../specs/board-features.md
plan: ../plans/2026-12-15_board-features.md
---
# Tính năng mới cho bảng task

Stopped at: hoàn tất; chờ review và merge.

## Checkpoint
Sau mỗi task, `python3 build.py --test && node tests/.bundle.js` phải in `... kiểm tra đạt, 0 lỗi`; cuối cùng thêm `bash scripts/check-docs.sh docs/CONSTRAINTS.md docs/specs/board-features.md docs/plans/2026-12-15_board-features.md docs/tasks/board-features.md docs/PROJECT.md README.md CHANGELOG.md`.

- [x] **T1 — Token ghi nhanh**
      Done means: `parseCaptureTokens` tách `#tag`, `!P1`, `@mai`/`@YYYY-MM-DD`; `wtNewTask` tạo task có title/frontmatter đúng; `@Tên` và token sai giữ nguyên; suite in `0 lỗi`.
      Touches: `src/10-util.js`, `src/50-board.js`, `tests/cases.js`, `README.md`, `CHANGELOG.md`
      Detail: [T1](../plans/2026-12-15_board-features.md#task-1)
- [x] **T2 — Lịch sử hoàn tác và redo**
      Done means: Journal có lịch sử nhiều bước, `redo()`, `undoTo()`; modal `WashiHistoryModal` và lệnh *Làm lại*; test undo/redo/undoTo xanh.
      Touches: `src/35-journal.js`, `src/37-history.js`, `src/50-board.js`, `src/80-plugin.js`, `tests/cases.js`, `README.md`, `CHANGELOG.md`, `docs/PROJECT.md`
      Depends on: T1
      Detail: [T2](../plans/2026-12-15_board-features.md#task-2)
- [x] **T3 — Nhắc hạn có hoãn**
      Done means: task trễ/đến hạn hiện thông báo hệ thống (nếu được phép) + Notice 3 nút hoãn; lưu `dueSnooze`/`dueNotified`; không nhắc lặp; suite in `0 lỗi`.
      Touches: `src/00-header.js`, `src/50-board.js`, `tests/cases.js`, `tests/mock.js`, `README.md`, `CHANGELOG.md`
      Depends on: T2
      Detail: [T3](../plans/2026-12-15_board-features.md#task-3)
- [x] **T4 — Tìm kiếm toàn cục**
      Done means: `Mod+K` mở `WashiSearchModal`; tìm được title, bước, callout/nhật ký, Inbox; chọn mở đúng hộp chi tiết task; có thông báo rỗng; suite in `0 lỗi`.
      Touches: `src/78-search.js`, `src/50-board.js`, `src/80-plugin.js`, `styles.css`, `tests/cases.js`, `README.md`, `CHANGELOG.md`
      Depends on: T3
      Detail: [T4](../plans/2026-12-15_board-features.md#task-4)
- [x] **T5 — Trình duyệt sao lưu**
      Done means: `Backup.listAll`/`diffLines` và modal `WashiBackupBrowser` cho chọn file, xem bản, xem trước diff, khôi phục hoàn tác được; có lệnh *Trình duyệt sao lưu*; suite in `0 lỗi`; tài liệu khớp.
      Touches: `src/36-backup.js`, `src/80-plugin.js`, `styles.css`, `tests/cases.js`, `README.md`, `CHANGELOG.md`, `docs/PROJECT.md`, `docs/specs/board-features.md`, `docs/tasks/board-features.md`
      Depends on: T4
      Detail: [T5](../plans/2026-12-15_board-features.md#task-5)
