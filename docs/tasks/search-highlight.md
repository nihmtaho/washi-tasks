---
title: Highlight và ngữ cảnh kết quả tìm kiếm
updated: 2026-12-16
spec: ../specs/search-highlight.md
plan: ../plans/2026-12-16_search-highlight.md
---
# Highlight và ngữ cảnh kết quả tìm kiếm

Stopped at: hoàn tất; chờ review và merge.

## Checkpoint
Sau mỗi task, `python3 build.py --test && node tests/.bundle.js` phải in `... kiểm tra đạt, 0 lỗi`; cuối cùng thêm `bash scripts/check-docs.sh docs/CONSTRAINTS.md docs/specs/search-highlight.md docs/plans/2026-12-16_search-highlight.md docs/tasks/search-highlight.md docs/PROJECT.md README.md CHANGELOG.md`.

- [x] **T1 — Fold ánh xạ vị trí và vẽ highlight**
      Done means: `wtMarkSegments` tô đúng đoạn chữ có dấu gốc khi truy vấn không dấu; `wtPaintResults` vẽ span `.wt-search-hl`; chọn kết quả vẫn mở đúng hộp chi tiết; suite in `0 lỗi`.
      Touches: `src/78-search.js`, `tests/cases.js`
      Detail: [T1](../plans/2026-12-16_search-highlight.md#task-1)
- [x] **T2 — Đoạn trích lấy quanh chỗ khớp**
      Done means: dòng dài có chỗ khớp sâu — `snippet` chứa chỗ khớp, có `…` khi cắt; dòng ngắn giữ hành vi cũ; test cũ về snippet vẫn xanh.
      Touches: `src/78-search.js`, `tests/cases.js`
      Depends on: T1
      Detail: [T2](../plans/2026-12-16_search-highlight.md#task-2)
- [x] **T3 — Màu sáng/tối và tài liệu**
      Done means: `.wt-search-hl` có cho sáng và tối; `README.md`, `CHANGELOG.md`, `docs/PROJECT.md` khớp; suite in `0 lỗi`; `check-docs.sh` toàn bộ không FAIL.
      Touches: `styles.css`, `README.md`, `CHANGELOG.md`, `docs/PROJECT.md`, `docs/specs/search-highlight.md`, `docs/tasks/search-highlight.md`
      Depends on: T2
      Detail: [T3](../plans/2026-12-16_search-highlight.md#task-3)
