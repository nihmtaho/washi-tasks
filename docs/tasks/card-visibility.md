---
title: Thẻ ngoài màn không tốn render
updated: 2026-12-16
spec: ../specs/card-visibility.md
plan: ../plans/2026-12-16_card-visibility.md
---
# Thẻ ngoài màn không tốn render

Stopped at: hoàn tất; chờ review và merge.

## Checkpoint
Sau mỗi task, `python3 build.py --test && node tests/.bundle.js` phải in `... kiểm tra đạt, 0 lỗi`; cuối cùng thêm `bash scripts/check-docs.sh docs/CONSTRAINTS.md docs/specs/card-visibility.md docs/plans/2026-12-16_card-visibility.md docs/tasks/card-visibility.md docs/PROJECT.md CHANGELOG.md`.

- [x] **T1 — Rule CSS + guard + smoke 500 thẻ**
      Done means: rule `content-visibility` có mặt và được canh; smoke 500 thẻ vẽ đủ, lọc đúng thẻ cuối làn, `j`/`k` focus được; không file `src/` nào đổi; suite in `0 lỗi`.
      Touches: `styles.css`, `tests/cases.js`
      Detail: [T1](../plans/2026-12-16_card-visibility.md#task-1)
- [x] **T2 — Tài liệu**
      Done means: `CHANGELOG.md` ghi mục Changed, `docs/PROJECT.md` khớp (hàng ý 8 done, số test mới); acceptance criteria được tick; suite in `0 lỗi`; `check-docs.sh` không FAIL.
      Touches: `CHANGELOG.md`, `docs/PROJECT.md`, `docs/specs/card-visibility.md`, `docs/tasks/card-visibility.md`
      Depends on: T1
      Detail: [T2](../plans/2026-12-16_card-visibility.md#task-2)
