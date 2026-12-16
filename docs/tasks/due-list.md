---
title: Danh sách task trễ hạn và hạn hôm nay
updated: 2026-12-17
spec: ../specs/due-list.md
plan: ../plans/2026-12-17_due-list.md
---
# Danh sách task trễ hạn và hạn hôm nay

Stopped at: hoàn tất; chờ review và merge.

## Checkpoint
Sau mỗi task, `python3 build.py --test && node tests/.bundle.js` phải in `... kiểm tra đạt, 0 lỗi`; cuối cùng thêm `bash scripts/check-docs.sh docs/specs/due-list.md docs/plans/2026-12-17_due-list.md docs/tasks/due-list.md docs/PROJECT.md README.md CHANGELOG.md`.

- [x] **T1 — Hộp danh sách và nút xem**
      Done means: bấm nút "xem" mở `WashiDueModal` liệt kê đủ task có `wtDueOf(t) < 0` hoặc `== 0` kể cả task bị bộ lọc Backlog ẩn, sắp xếp trễ nhiều ngày trước rồi hạn hôm nay; mỗi dòng có mã/tiêu đề, nhãn hạn `dueText(t.due).text`, làn `LANE_NAME`/`laneOf`, dấu `gấp` nếu urgent; bấm dòng đóng danh sách và mở đúng `wtOpenDetail`; không ghi file/cài đặt; suite in `0 lỗi`.
      Touches: `src/79-due.js`, `src/50-board.js`, `tests/cases.js`
      Detail: [T1](../plans/2026-12-17_due-list.md#task-1)
- [x] **T2 — Đóng hộp, trạng thái rỗng và hồi quy**
      Done means: nút "Đóng" và Esc đóng hộp; khi không có việc phù hợp, render bình thường không hiện nút còn bấm nút cũ/gọi `wtOpenDueList()` báo rỗng hợp lý, không lỗi, không ghi file/cài đặt; task Bị chặn/không hạn/không có hạn không vào danh sách; test cũ "nhắc hạn nhẹ" và lọc Backlog vẫn xanh; suite in `0 lỗi`.
      Touches: `src/79-due.js`, `tests/cases.js`
      Depends on: T1
      Detail: [T2](../plans/2026-12-17_due-list.md#task-2)
- [x] **T3 — Tài liệu**
      Done means: acceptance criteria của spec và checkbox task được tick; `docs/PROJECT.md` hàng Features của bản sửa ở trạng thái `done` và Run & verify khớp số test thật; `README.md`/`CHANGELOG.md` khớp hành vi nếu đổi; suite in `0 lỗi`; `check-docs.sh` toàn bộ không FAIL.
      Touches: `README.md`, `CHANGELOG.md`, `docs/PROJECT.md`, `docs/specs/due-list.md`, `docs/tasks/due-list.md`
      Depends on: T2
      Detail: [T3](../plans/2026-12-17_due-list.md#task-3)
