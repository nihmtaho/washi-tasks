---
title: Sắp xếp hộp chi tiết task, danh sách dài và hoạt cảnh kéo thả
updated: 2026-12-21
spec: ../specs/dialog-board-polish.md
plan: ../plans/2026-12-21_dialog-board-polish.md
---
# Sắp xếp hộp chi tiết task, danh sách dài và hoạt cảnh kéo thả

Stopped at: hoàn tất; chờ review và merge.

## Checkpoint
Sau mỗi task, `python3 build.py --test && node tests/.bundle.js` phải in `... kiểm tra đạt, 0 lỗi`; cuối cùng thêm `bash scripts/check-docs.sh docs/specs/dialog-board-polish.md docs/plans/2026-12-21_dialog-board-polish.md docs/tasks/dialog-board-polish.md docs/PROJECT.md README.md CHANGELOG.md` không có FAIL.

- [x] **T1 — Bố cục hộp chi tiết task**
      Done means: tag + task cha ngay dưới tiêu đề, lặp lại ngay dưới trạng thái, loại + domain trong footer sau nút nhân bản, "Xong khi" trước "Các bước", không còn mục "Chi tiết khác"; các chức năng sửa vẫn ghi file đúng; case hộp chi tiết mới + cũ xanh; suite in `0 lỗi`.
      Touches: `src/70-modal.js`, `src/73-modal-pickers.js`, `styles.css`, `tests/cases.js`
      Detail: [T1](../plans/2026-12-21_dialog-board-polish.md#task-1)
- [x] **T2 — Giới hạn chiều cao danh sách task dài**
      Done means: `.wt-lane .wt-zone`, `.wt-inbox-list`, `.wt-done .wt-list` có `max-height` + `overflow-y: auto`; nút Hiện thêm/Thu gọn vẫn ngoài vùng cuộn; case CSS và 500 thẻ xanh; suite in `0 lỗi`.
      Touches: `styles.css`, `tests/cases.js`
      Depends on: T1
      Detail: [T2](../plans/2026-12-21_dialog-board-polish.md#task-2)
- [x] **T3 — Hoạt cảnh kéo thả rõ vị trí**
      Done means: placeholder hiện tên thẻ đang kéo và cao theo thẻ gốc, không dựng lại DOM khi cùng vị trí; thẻ lân cận chạy FLIP khi không reduced-motion; thẻ vừa thả có class hạ cánh tự gỡ; case mới và các case kéo thả cũ xanh; suite in `0 lỗi`.
      Touches: `src/61-drag.js`, `src/50-board.js`, `styles.css`, `tests/cases.js`
      Depends on: T2
      Detail: [T3](../plans/2026-12-21_dialog-board-polish.md#task-3)
- [x] **T4 — Tài liệu và chốt**
      Done means: `README.md`, `CHANGELOG.md`, `docs/PROJECT.md`, `bible.md` khớp hành vi; hàng Features mới ở `done`; acceptance criteria và T1–T4 được tick; `Stopped at: hoàn tất; chờ review và merge.`; suite in `0 lỗi`; `check-docs.sh` không FAIL.
      Touches: `README.md`, `CHANGELOG.md`, `docs/PROJECT.md`, `docs/specs/dialog-board-polish.md`, `docs/tasks/dialog-board-polish.md`, `bible.md`
      Depends on: T3
      Detail: [T4](../plans/2026-12-21_dialog-board-polish.md#task-4)
