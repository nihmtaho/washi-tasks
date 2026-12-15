---
title: Gợi ý cú pháp trên làn trống
updated: 2026-12-16
spec: ../specs/lane-hint.md
plan: ../plans/2026-12-16_lane-hint.md
---
# Gợi ý cú pháp trên làn trống

Stopped at: hoàn tất; chờ review và merge.

## Checkpoint
Sau mỗi task, `python3 build.py --test && node tests/.bundle.js` phải in `... kiểm tra đạt, 0 lỗi`; cuối cùng thêm `bash scripts/check-docs.sh docs/CONSTRAINTS.md docs/specs/lane-hint.md docs/plans/2026-12-16_lane-hint.md docs/tasks/lane-hint.md docs/PROJECT.md README.md CHANGELOG.md`.

- [x] **T1 — Mẹo cú pháp khi Inbox trống**
      Done means: Inbox rỗng hiện đúng một dòng mẹo cú pháp `#tag`/`!P1`/`@mai`; thêm ghi chú rồi vẽ lại thì mẹo biến mất; không ghi file; suite in `0 lỗi`.
      Touches: `src/50-board.js`, `tests/cases.js`
      Detail: [T1](../plans/2026-12-16_lane-hint.md#task-1)
- [x] **T2 — Chữ dẫn cho làn backlog trống**
      Done means: ba làn backlog trống có chữ dẫn đúng làn (Bị chặn giữ "Không có gì bị chặn."); làn có thẻ không hiện chữ; lọc và kéo thả không đổi; suite in `0 lỗi`.
      Touches: `src/50-board.js`, `tests/cases.js`
      Depends on: T1
      Detail: [T2](../plans/2026-12-16_lane-hint.md#task-2)
- [x] **T3 — Tài liệu**
      Done means: `README.md`, `CHANGELOG.md`, `docs/PROJECT.md` khớp hành vi; acceptance criteria của spec/task được tick; suite in `0 lỗi`; `check-docs.sh` toàn bộ không FAIL.
      Touches: `README.md`, `CHANGELOG.md`, `docs/PROJECT.md`, `docs/specs/lane-hint.md`, `docs/tasks/lane-hint.md`
      Depends on: T2
      Detail: [T3](../plans/2026-12-16_lane-hint.md#task-3)
