---
title: Tinh gọn Washi Tasks cho người ADHD
updated: 2026-12-21
---
# Tinh gọn Washi Tasks cho người ADHD

> Cập nhật 2026-12-21: bố cục "Chi tiết khác" đã được thay bằng tag/task cha dưới tiêu đề, lặp lại dưới trạng thái, loại/domain ở footer và Xong khi trước Các bước theo [dialog-board-polish](dialog-board-polish.md); các hành vi còn lại của spec này giữ nguyên.

## Problem
Bảng hằng ngày đang có hơn 12 khối và nhiều lối ghi chú/trạng thái chồng nhau, khiến người ADHD phải quyết định trước khi bắt tay làm. Cần cắt bề mặt trước, rồi chỉ thêm hai chi tiết giúp bớt mù thời gian và bớt quyết định buổi sáng.

## Use cases
1. Người dùng mở bảng: thấy Làm ngay, Hôm nay, Inbox, Backlog, nút Kết thúc ngày; Review tuần nằm trong mục gập; không còn fusen, brainstorming, Domains & nguồn, Sức trong ngày, hint/footer.
2. Mở chi tiết task: thấy tiêu đề, tag/task cha ngay dưới tiêu đề, trạng thái, lặp lại, Xong khi, Các bước, callout và Nhật ký; loại/domain nằm trong footer; thẻ ngoài bảng chỉ còn gấp, hạn và tiến độ bước.
3. Hết hẹn giờ khi đang ở app/tab khác: nhận thông báo hệ thống; trong lúc chạy, thanh trạng thái hiện thời gian còn lại.
4. Sáng hôm sau bấm Bắt đầu ngày: việc "Mai làm đầu tiên" tự vào Làm ngay nếu ô đó trống và việc còn được giữ trong Hôm nay.

## Structure
- `src/55-sticky.js`: xoá file; `src/50-board.js`, `src/00-header.js`, `src/80-plugin.js`, `styles.css` bỏ nút/phím `s`/panel/sự kiện/cài đặt fusen và CSS liên quan.
- `src/80-plugin.js`, `src/38-starter.js`, `src/50-board.js`: bỏ lệnh/cài đặt/template brainstorming; `starterFiles` chỉ còn `task-manager.md` và mẫu task.
- `src/50-board.js`, `src/52-day.js`, `src/76-eod.js`, `src/80-plugin.js`: bỏ 2 ô EOD ở sidebar, đồng hồ đếm ngược 60 giây, `dayCapacity`/`loadOk`, mục Domains & nguồn, nút điền gợi ý Review tuần, `focusLog`, hint/footer; nút Kết thúc ngày trên đầu bảng mở modal; Review tuần là `<details>` đóng sẵn.
- `src/50-board.js`, `src/70-modal.js`, `src/73-modal-pickers.js`, `styles.css`: thẻ bỏ chip tag/lặp lại/chờ; modal gom type/domain/tag/task cha/lặp lại/Xong khi vào `<details class="wt-d-more">`; bảng phím tắt chỉ liệt kê phím lõi.
- `src/50-board.js`, `src/80-plugin.js`: `wtTick` báo `Notification` khi hết giờ và cập nhật status bar item `mm:ss`; `wtStartDay` đưa việc của "Mai làm đầu tiên" vào `now` nếu `now` trống.
- `tests/cases.js`, `tests/mock.js`, `tests/fixtures/`: bỏ case của tính năng đã xoá, thêm case cho dữ liệu cũ giữ nguyên, modal gập, thông báo, thanh trạng thái và ngày mới.
- `README.md`, `docs/PROJECT.md`, `CHANGELOG.md`: cập nhật mô tả; không đổi định dạng markdown của vault.

## Code style
- Theo `src/50-board.js` và `src/70-modal.js`: thành viên mới trên lớp Obsidian bắt đầu bằng `wt`, giao diện/thông báo tiếng Việt, test viết trong `tests/cases.js` bằng `env()`/`run()`, không thêm dependency.

## Test plan
- `python3 build.py --test && node tests/.bundle.js` — in `0 lỗi`; case roundtrip `task-manager.md` và callout vẫn xanh.
- failure path: `task-manager.md` cũ còn `Domains & nguồn`, `Review tuần`, `### Đang làm` và file task còn `Xong khi` vẫn đọc/ghi nguyên vẹn khi thao tác việc khác.
- `bash scripts/check-docs.sh docs/CONSTRAINTS.md docs/specs/adhd-simplify.md docs/plans/2026-12-15_adhd-simplify.md docs/tasks/adhd-simplify.md docs/PROJECT.md` — không FAIL.

## Acceptance criteria
- [x] Không còn UI/cài đặt/lệnh/nút/phím `s` của fusen, brainstorming, Domains & nguồn, Sức trong ngày, focusLog, hint/footer trên bảng.
- [x] Bảng chính còn Làm ngay, Hôm nay, Inbox, Backlog và nút Kết thúc ngày; Review tuần là `<details>` đóng sẵn; EOD chỉ còn trong hộp Kết thúc ngày, không đếm ngược.
- [x] Chi tiết task gọn metadata và Xong khi (bố cục hiện tại theo [dialog-board-polish](dialog-board-polish.md)); thẻ không còn tag/lặp lại/chờ.
- [x] Hết giờ có thông báo hệ thống khi có `Notification` cho phép và thanh trạng thái cập nhật `mm:ss` mỗi giây khi đang chạy.
- [x] Bắt đầu ngày mới đưa "Mai làm đầu tiên" vào Làm ngay khi Làm ngay trống và việc còn trong Hôm nay.
- [x] Suite in `0 lỗi`; roundtrip và dữ liệu cũ của tính năng đã bỏ giữ nguyên.
- [x] `README.md`, `docs/PROJECT.md`, `CHANGELOG.md` khớp hành vi.

## Out of scope
- Bỏ làn "Đang làm": xung đột quy ước trạng thái `Todo | Doing | Blocked | Done` và cần migration dữ liệu; giữ nguyên, tách việc riêng nếu muốn.
- Xoá dữ liệu cũ trong vault (`tasks/sticky`, `brainstroming`, mục Domains & nguồn, `Xong khi`): chỉ bỏ UI, parser vẫn giữ nguyên.
- Đổi heading/thứ tự mục/4 callout của `task-manager.md` hoặc file task.
- Tự xin quyền `Notification`; chỉ báo khi đã được phép.
- Hành vi mobile và manifest `isDesktopOnly`.
