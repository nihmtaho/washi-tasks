---
title: Cải thiện trải nghiệm bảng task
updated: 2026-12-15
spec: ../specs/board-ux.md
plan: ../plans/2026-12-15_board-ux.md
---
# Cải thiện trải nghiệm bảng task

Stopped at: hoàn tất; chờ review và merge.

## Checkpoint
Sau mỗi task, `python3 build.py --test && node tests/.bundle.js` phải in `... kiểm tra đạt, 0 lỗi`; cuối cùng thêm `bash scripts/check-docs.sh docs/CONSTRAINTS.md docs/specs/board-ux.md docs/plans/2026-12-15_board-ux.md docs/tasks/board-ux.md docs/PROJECT.md README.md CHANGELOG.md`.

- [x] **T1 — Lỗi ghi không mất thao tác và toast hoàn tác**
      Done means: lỗi ghi hiện Notice tiếng Việt nêu file, có nút *Thử lại*, model giữ thay đổi và thử lại ghi được; commit thành công có toast *Hoàn tác* kèm nhãn; suite in `0 lỗi`.
      Touches: `src/50-board.js`, `src/60-ui.js`, `src/35-journal.js`, `tests/cases.js`, `CHANGELOG.md`
      Detail: [T1](../plans/2026-12-15_board-ux.md#task-1)
- [x] **T2 — Gom drift thành một hộp thoại**
      Done means: nhiều file lệch mở một modal `WashiDriftModal` với *Theo file*, *Theo bảng*, *Xem từng cái*; chọn theo file/bảng xử lý hết lệch; suite in `0 lỗi`.
      Touches: `src/50-board.js`, `src/77-drift.js`, `tests/cases.js`, `README.md`, `CHANGELOG.md`, `docs/PROJECT.md`
      Depends on: T1
      Detail: [T2](../plans/2026-12-15_board-ux.md#task-2)
- [x] **T3 — Bàn phím, aria-live và reduced-motion**
      Done means: Alt+↑/↓ chuyển task đang chọn sang làn kế cận; vùng `aria-live` đổi text khi hết giờ; CSS có reduced-motion phủ mọi animation/transition; suite in `0 lỗi`.
      Touches: `src/50-board.js`, `styles.css`, `tests/cases.js`
      Depends on: T2
      Detail: [T3](../plans/2026-12-15_board-ux.md#task-3)
- [x] **T4 — Trạng thái đang đọc và phân biệt rỗng**
      Done means: `wtReload` hiện *Đang đọc…* khi đang tải; phân biệt chưa có file, chưa có task, đang tải; suite in `0 lỗi`.
      Touches: `src/50-board.js`, `styles.css`, `tests/cases.js`, `CHANGELOG.md`
      Depends on: T3
      Detail: [T4](../plans/2026-12-15_board-ux.md#task-4)
- [x] **T5 — Bố cục màn hẹp và nút chuyển làn**
      Done means: nút chuyển làn trên thẻ có aria-label và đổi trạng thái đúng; CSS có breakpoint ≤600px một cột và vùng chạm ≥40px; suite in `0 lỗi`; tài liệu khớp.
      Touches: `src/50-board.js`, `styles.css`, `tests/cases.js`, `README.md`, `CHANGELOG.md`, `docs/PROJECT.md`, `docs/specs/board-ux.md`, `docs/tasks/board-ux.md`
      Depends on: T4
      Detail: [T5](../plans/2026-12-15_board-ux.md#task-5)
