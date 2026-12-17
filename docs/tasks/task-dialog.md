---
title: Hộp thoại thêm task mới và giữ vị trí cuộn
updated: 2026-12-17
spec: ../specs/task-dialog.md
plan: ../plans/2026-12-17_task-dialog.md
---
# Hộp thoại thêm task mới và giữ vị trí cuộn

Stopped at: hoàn tất; chờ review và merge.

## Checkpoint
Sau mỗi task, `python3 build.py --test && node tests/.bundle.js` phải in `... kiểm tra đạt, 0 lỗi`; cuối cùng thêm `bash scripts/check-docs.sh docs/specs/task-dialog.md docs/plans/2026-12-17_task-dialog.md docs/tasks/task-dialog.md docs/PROJECT.md README.md CHANGELOG.md` và không có FAIL.

- [x] **T1 — Hộp thoại thêm task mới, nút đầu trang, lệnh và phím**
      Done means: nút `+ Thêm task` đầu trang, lệnh `new-task` và phím `a` mở hộp thoại "Thêm task mới"; đang mở thì tái sử dụng; hộp có đủ trường Tiêu đề/Loại/Ưu tiên/Hạn/Tag và nút Tạo task/Huỷ; Enter/Ctrl/Cmd+Enter tạo, Esc huỷ; tiêu đề trống hoặc hạn sai báo Notice, không đóng/không tạo file; token được tách và ô riêng ghi đè đúng; tạo `TASK-003` qua `createTaskFile`, frontmatter đúng, vào đầu Chờ làm, một lần `undo()` sau flush xoá file mới và khôi phục `task-manager.md`/model (kể cả sau *Thử lại* sau lỗi ghi bảng); ô inline Chờ làm vẫn dùng được; suite in `0 lỗi`.
      Touches: `src/75-newtask.js`, `src/50-board.js`, `src/80-plugin.js`, `styles.css`, `tests/cases.js`
      Detail: [T1](../plans/2026-12-17_task-dialog.md#task-1)
- [x] **T2 — Giữ vị trí cuộn và chặn blur muộn khi thêm inline**
      Done means: thêm inline với `view.contentEl.scrollTop = 800` vẫn giữ `scrollTop = 800`, `.wt-newtask` mới tồn tại và được focus; blur muộn của input cũ không tắt `addingTask`/không đóng ô mới; test focus/cuộn hiện có vẫn xanh; suite in `0 lỗi`.
      Touches: `src/50-board.js`, `src/51-board-util.js`, `tests/mock.js`, `tests/cases.js`
      Depends on: T1
      Detail: [T2](../plans/2026-12-17_task-dialog.md#task-2)
- [x] **T3 — Tài liệu**
      Done means: `README.md`, `CHANGELOG.md`, `docs/PROJECT.md` khớp hành vi; hàng Features chuyển `done`; `Run & verify` cập nhật số kiểm tra; acceptance criteria của spec/task được tick; suite in `0 lỗi`; `check-docs.sh` trên các file tài liệu không FAIL.
      Touches: `README.md`, `CHANGELOG.md`, `docs/PROJECT.md`, `docs/specs/task-dialog.md`, `docs/tasks/task-dialog.md`
      Depends on: T2
      Detail: [T3](../plans/2026-12-17_task-dialog.md#task-3)
