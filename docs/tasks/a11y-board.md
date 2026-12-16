---
title: A11y bảng: focus ring và vùng đọc thao tác
updated: 2026-12-16
spec: ../specs/a11y-board.md
plan: ../plans/2026-12-16_a11y-board.md
---
# A11y bảng: focus ring và vùng đọc thao tác

Stopped at: hoàn tất; chờ review và merge.

## Checkpoint
Sau mỗi task, `python3 build.py --test && node tests/.bundle.js` phải in `... kiểm tra đạt, 0 lỗi`; cuối cùng thêm `bash scripts/check-docs.sh docs/CONSTRAINTS.md docs/specs/a11y-board.md docs/plans/2026-12-16_a11y-board.md docs/tasks/a11y-board.md docs/PROJECT.md README.md CHANGELOG.md`.

- [x] **T1 — Test canh focus ring thẻ**
      Done means: rule `.wt .wt-card:focus-visible` (2px copper, offset 4px) được canh bằng test; không có selector thẻ trùng lặp trong block dùng chung; `styles.css` không thêm rule mới; suite in `0 lỗi`.
      Touches: `styles.css`, `tests/cases.js`
      Detail: [T1](../plans/2026-12-16_a11y-board.md#task-1)
- [x] **T2 — Đọc thao tác ghi qua vùng aria-live**
      Done means: commit thành công đọc nhãn, ghi lỗi đọc "Không ghi được…" kèm nhắc *Thử lại*; toast/Notice giữ nguyên; test hết hẹn giờ cũ vẫn xanh; suite in `0 lỗi`.
      Touches: `src/50-board.js`, `tests/cases.js`
      Depends on: T1
      Detail: [T2](../plans/2026-12-16_a11y-board.md#task-2)
- [x] **T3 — Tài liệu**
      Done means: `README.md`, `CHANGELOG.md`, `docs/PROJECT.md` khớp hành vi; hàng a11y của `docs/CONSTRAINTS.md` đã nâng theo duyệt (nếu chưa ở nhánh này); acceptance criteria được tick; suite in `0 lỗi`; `check-docs.sh` toàn bộ không FAIL.
      Touches: `README.md`, `CHANGELOG.md`, `docs/PROJECT.md`, `docs/specs/a11y-board.md`, `docs/tasks/a11y-board.md`
      Depends on: T2
      Detail: [T3](../plans/2026-12-16_a11y-board.md#task-3)
