---
title: Hoạt cảnh kéo thả dạng thẻ đầy đủ
updated: 2026-12-21
spec: ../specs/drag-card-preview.md
plan: ../plans/2026-12-21_drag-card-preview.md
---
# Hoạt cảnh kéo thả dạng thẻ đầy đủ

Stopped at: hoàn tất; chờ review và merge.

## Checkpoint
Sau mỗi task, `python3 build.py --test && node tests/.bundle.js` phải in `... kiểm tra đạt, 0 lỗi`; cuối cùng thêm `bash scripts/check-docs.sh docs/specs/drag-card-preview.md docs/plans/2026-12-21_drag-card-preview.md docs/tasks/drag-card-preview.md docs/PROJECT.md docs/specs/pointer-drag.md README.md CHANGELOG.md` không có FAIL.

- [x] **T1 — Dựng bản xem trước thẻ và gắn vào ghost/placeholder**
      Done means: `wtCardPreview` dựng đúng cấu trúc thẻ (tay nắm, tick, mã, tiêu đề, chip, `⋯`), không có class `.wt-card`/`data-key`; ghost và placeholder đều chứa preview; các case kéo thả cũ vẫn xanh.
      Touches: `src/61-drag.js`
      Detail: [T1](../plans/2026-12-21_drag-card-preview.md#task-1)
- [x] **T2 — Style thẻ preview, ghost, placeholder mờ và cập nhật test**
      Done means: ghost là khung thẻ nổi bọc preview; placeholder là thẻ mờ bo góc cao theo thẻ gốc; không còn chữ "thả vào đây"/outline rỗng; CSS guard và case preview/FLIP/hạ cánh/reduced-motion xanh; suite in `0 lỗi`.
      Touches: `styles.css`, `tests/cases.js`
      Depends on: T1
      Detail: [T2](../plans/2026-12-21_drag-card-preview.md#task-2)
- [x] **T3 — Tài liệu và đối chiếu ảnh tham chiếu**
      Done means: README/CHANGELOG/PROJECT/pointer-drag/bible khớp hành vi; đã so ảnh preview với Image #2 và sửa khác biệt; acceptance criteria được tick; `Stopped at: hoàn tất; chờ review và merge.`; suite in `0 lỗi`; docs check không FAIL.
      Touches: `docs/specs/drag-card-preview.md`, `docs/plans/2026-12-21_drag-card-preview.md`, `docs/tasks/drag-card-preview.md`, `docs/PROJECT.md`, `docs/specs/pointer-drag.md`, `README.md`, `CHANGELOG.md`, `bible.md`
      Depends on: T2
      Detail: [T3](../plans/2026-12-21_drag-card-preview.md#task-3)
