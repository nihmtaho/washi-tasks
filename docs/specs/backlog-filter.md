---
title: Lọc nhanh trong Backlog
updated: 2026-12-15
---
# Lọc nhanh trong Backlog

## Problem
Backlog có ba làn và có thể dài dần theo thời gian. Người dùng cần tìm một việc theo tên hoặc mã ngay trên bảng mà không phải cuộn qua cả danh sách, không đổi dữ liệu và không thêm cấu hình.

## Use cases
1. Người dùng gõ một phần tên việc (có dấu hoặc không dấu, hoa hay thường) vào ô lọc trong Backlog: chỉ thẻ khớp còn hiện, số đếm ở tiêu đề Backlog và từng làn cập nhật theo kết quả.
2. Người dùng gõ mã task (vd `TASK-001`): lọc theo mã task.
3. Người dùng xoá ô lọc hoặc bấm Esc: toàn bộ thẻ Backlog hiện lại; từ khoá được giữ khi bảng vẽ lại trong cùng phiên xem.

## Structure
- `src/50-board.js`: thêm trạng thái `wtBacklogQuery` và ô `<input type="search">` trong `wtDrawBacklog`; hàm lọc ẩn/hiện thẻ theo tên + mã (dùng `foldVi`), cập nhật số đếm tiêu đề/làn, hiện "Không có việc khớp." cho làn có việc nhưng không khớp, Esc xoá lọc; `wtKey` bỏ qua thẻ đang ẩn khi điều hướng `j`/`k`.
- `styles.css`: CSS cho ô lọc gọn trong Backlog và ẩn thẻ/placeholder khi `[hidden]`.
- `tests/cases.js`: case lọc theo tên/mã/bỏ dấu, đếm kết quả, placeholder không khớp, Esc xoá lọc, giữ từ khoá khi vẽ lại, `j`/`k` bỏ qua thẻ bị ẩn.
- `README.md`, `docs/PROJECT.md`, `CHANGELOG.md`: mô tả tính năng.

## Code style
- Theo `src/50-board.js`: thành viên mới trên lớp Obsidian bắt đầu bằng `wt`, giao diện tiếng Việt, test viết trong `tests/cases.js` bằng `env()`/`run()`, không thêm dependency.

## Test plan
- `python3 build.py --test && node tests/.bundle.js` — in `0 lỗi`; case roundtrip `task-manager.md` và callout vẫn xanh.
- failure path: từ khoá không khớp ẩn mọi thẻ Backlog, hiện "Không có việc khớp." và đếm `0/...`; Esc hiện lại đủ thẻ.
- `bash scripts/check-docs.sh docs/CONSTRAINTS.md docs/specs/backlog-filter.md docs/plans/2026-12-15_backlog-filter.md docs/tasks/backlog-filter.md docs/PROJECT.md README.md CHANGELOG.md` — không FAIL.

## Acceptance criteria
- [ ] Có một ô lọc/tìm nhanh trong Backlog; gõ tên hoặc mã task (không phân biệt dấu/hoa thường) thì chỉ thẻ khớp hiện, số đếm tiêu đề/làn và "Không có việc khớp." đúng.
- [ ] Esc hoặc xoá nội dung hiện lại toàn bộ Backlog; từ khoá còn khi bảng vẽ lại trong phiên; `j`/`k` bỏ qua thẻ bị ẩn.
- [ ] Không đổi markdown, file hay trạng thái task; suite in `0 lỗi`; tài liệu khớp hành vi.

## Out of scope
- Lọc các mục ngoài Backlog (Làm ngay, Hôm nay, Inbox, Đã xong).
- Tìm theo tag/domain/nội dung callout; lưu từ khoá vào cài đặt hay file.
- Thay đổi thứ tự thẻ hoặc hành vi kéo thả khi đang lọc.
