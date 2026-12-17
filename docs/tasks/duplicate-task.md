---
title: Nhân bản task có callout và các bước
updated: 2026-12-17
spec: ../specs/duplicate-task.md
plan: ../plans/2026-12-17_duplicate-task.md
---
# Nhân bản task có callout và các bước

Stopped at: hoàn tất; chờ review và merge.

## Checkpoint
Sau mỗi task, `python3 build.py --test && node tests/.bundle.js` phải in `... kiểm tra đạt, 0 lỗi`; cuối cùng thêm `bash scripts/check-docs.sh docs/specs/duplicate-task.md docs/plans/2026-12-17_duplicate-task.md docs/tasks/duplicate-task.md docs/PROJECT.md README.md CHANGELOG.md`.

- [x] **T1 — Bản sao task nguyên văn và thao tác nhân bản**
      Done means: `duplicateTaskCopy` giữ nguyên body 4 callout/Các bước/Xong khi/field, chỉ đổi `id`/`status: Todo`/`created`, xoá `done:`, thay H1, file nguồn không đổi, không frontmatter vẫn copy body và đổi H1; `WashiBoard.wtDuplicate(key)` tạo file mới bằng `nextTaskId`, thêm task vào đầu `lanes.todo` với `title`/`due`/`urgent`/`path` đúng, một `wtCommit`/một bước Journal và một `undo()` xoá file mới + khôi phục `task-manager.md`/model; gọi liên tiếp tạo `TASK-003`/`TASK-004` không ghi đè; nguồn thiếu báo Notice không tạo task mồ côi; suite in `0 lỗi`.
      Touches: `src/20-markdown.js`, `src/50-board.js`, `tests/cases.js`
      Detail: [T1](../plans/2026-12-17_duplicate-task.md#task-1)
- [x] **T2 — Lối vào footer, menu và lệnh duplicate-task**
      Done means: footer `TaskModal` có nút icon `copy` aria-label `Nhân bản task` (`.wt-d-duplicate`) hoạt động, menu `⋯` có mục `Nhân bản task` hoạt động, lệnh `duplicate-task` tên `Nhân bản task đang chọn` nhân bản thẻ đang focus; không có thẻ thì Notice `Chọn một thẻ trước khi nhân bản.` và không tạo file; khi `wtPersist` lỗi còn `wtRetry`, bấm *Thử lại* chỉ ghi bảng, không tạo file trùng và vẫn giữ `created` để một `undo()` xoá file mới; gọi nhân bản lần nữa không tạo file trùng; các nút/lệnh cũ giữ nguyên; suite in `0 lỗi`.
      Touches: `src/70-modal.js`, `src/50-board.js`, `src/80-plugin.js`, `tests/cases.js`
      Depends on: T1
      Detail: [T2](../plans/2026-12-17_duplicate-task.md#task-2)
- [x] **T3 — Tài liệu và kiểm tra cuối**
      Done means: acceptance criteria của spec và checkbox T1–T3 được tick; `Stopped at` là `hoàn tất; chờ review và merge.`; `docs/PROJECT.md` hàng Features chuyển `done` kèm link spec/plan/task và Run & verify khớp ngày 2026-12-17 + số kiểm tra thật + dung lượng `main.js`; `README.md` có mục `## Nhân bản task`; `CHANGELOG.md` thêm dòng trong `## [Unreleased]` → `### Added`; suite in `0 lỗi`; `check-docs.sh` toàn bộ không FAIL.
      Touches: `docs/PROJECT.md`, `docs/specs/duplicate-task.md`, `docs/tasks/duplicate-task.md`, `README.md`, `CHANGELOG.md`
      Depends on: T2
      Detail: [T3](../plans/2026-12-17_duplicate-task.md#task-3)
