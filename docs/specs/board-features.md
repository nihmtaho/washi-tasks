---
title: Tính năng mới cho bảng task
updated: 2026-12-15
---
# Tính năng mới cho bảng task

## Problem
Người dùng muốn nhập việc nhanh có metadata, xem lại và làm lại nhiều bước hoàn tác, được nhắc hạn có hoãn, tìm mọi nội dung task và khôi phục bản sao lưu qua giao diện. Các tính năng tận dụng dữ liệu markdown, Journal và Backup sẵn có, không thêm database hay dependency.

## Use cases
1. Trong Inbox hoặc hộp ghi nhanh, người dùng gõ `Mua sữa #nhà !P1 @mai`; khi tạo task từ dòng đó, title thành `Mua sữa`, tag `nhà`, ưu tiên `P1`, hạn là ngày mai và các token được bỏ khỏi title.
2. Người dùng mở *Lịch sử hoàn tác* để xem các thao tác gần đây, chọn một bước để hoàn tác tới đó, và làm lại (redo) thao tác vừa hoàn tác bằng nút hoặc phím.
3. Khi có task trễ hạn hoặc đến hạn hôm nay, người dùng nhận thông báo hệ thống (nếu được phép) và Notice trong app có *Để sau 1 giờ*, *Tối nay*, *Mai*; lựa chọn hoãn được nhớ theo task.
4. Người dùng nhấn `Mod+K` để tìm xuyên tiêu đề task, bước, callout, nhật ký và Inbox; chọn kết quả là mở hộp chi tiết task tương ứng.
5. Người dùng mở *Trình duyệt sao lưu*: chọn file có bản sao lưu, xem các bản theo ngày, xem trước thay đổi so với bản hiện tại và khôi phục (hoàn tác được).

## Structure
- `src/10-util.js`: `parseCaptureTokens(text, now)` tách `#tag`, `!P1|P2|P3`, `@YYYY-MM-DD|@mai|@tomorrow` khỏi title, giữ `@Tên` thường.
- `src/50-board.js`: `wtNewTask` dùng token khi tạo task từ Inbox; `wtOpenDriftDialog`; `wtShowDueReminders` và lưu `dueSnooze`/`dueNotified` vào cài đặt; `Mod+K` mở tìm kiếm; nút *Lịch sử* cạnh nút Kết thúc ngày.
- `src/35-journal.js`: lịch sử nhiều bước, `redo()`, `undoTo(index)`, thông báo không chặn; giữ tương thích `undo()` hiện có.
- `src/36-backup.js`: `listAll()` gom file có bản sao lưu và snapshot; modal trình duyệt `WashiBackupBrowser`; `diffLines(old, cur)` đơn giản.
- `src/37-history.js`, `src/78-search.js`: modal lịch sử hoàn tác và tìm kiếm toàn cục.
- `src/80-plugin.js`: lệnh *Lịch sử hoàn tác*, *Làm lại*, *Tìm kiếm task*, *Trình duyệt sao lưu*; gọi nhắc hạn khi mở bảng và định kỳ; cài đặt `dueSnooze`, `dueNotified` mặc định an toàn.
- `styles.css`, `tests/cases.js`, `tests/mock.js`: UI modal, kết quả tìm kiếm, diff, test.

## Code style
Theo `src/50-board.js`, `src/36-backup.js`: lớp Obsidian mới có tiền tố `wt` (trừ `Washi*` như hiện có), UI tiếng Việt, thao tác ghi file qua Journal để hoàn tác được, test trong `tests/cases.js`.

## Test plan
- `python3 build.py --test && node tests/.bundle.js` — in `... kiểm tra đạt, 0 lỗi`.
- Failure path: token hạn sai định dạng giữ nguyên trong title; redo sau undo khôi phục lại thay đổi; khôi phục bản sao lưu rồi undo về nội dung trước đó; tìm không khớp hiện thông báo rỗng.
- `bash scripts/check-docs.sh` trên tài liệu đã sửa — không FAIL.

## Out of scope
- Không thêm cú pháp token cho ngày tương đối khác ngoài `@mai`/`@tomorrow` và `@YYYY-MM-DD`.
- Nhắc hạn không chạy khi Obsidian đóng; chỉ kiểm khi bảng mở/định kỳ.
- Không thay đổi định dạng markdown của `task-manager.md` hay file task ngoài việc điền frontmatter sẵn có (`tags`, `priority`, `due`).

## Acceptance criteria
- [ ] Token `#tag`, `!P1`, `@mai`/`@YYYY-MM-DD` được tách khi tạo task từ Inbox, điền đúng frontmatter và bỏ khỏi title; token sai hoặc `@Tên` giữ nguyên.
- [ ] Có lịch sử hoàn tác nhiều bước, hoàn tác tới bước chọn và redo; cả hai đều báo bằng Notice và cập nhật bảng.
- [ ] Có nhắc hạn trễ/đến hạn dạng thông báo hệ thống (nếu cho phép) + Notice có *Để sau 1 giờ*, *Tối nay*, *Mai*; hoãn được nhớ và không nhắc lại liên tục.
- [ ] `Mod+K` mở tìm kiếm xuyên title/bước/callout/nhật ký/Inbox; chọn kết quả mở đúng hộp chi tiết task.
- [ ] Có trình duyệt sao lưu xem danh sách file, bản theo ngày, xem trước và khôi phục; khôi phục hoàn tác được.
- [ ] Suite in `0 lỗi`; không đổi định dạng markdown; tài liệu khớp hành vi.
