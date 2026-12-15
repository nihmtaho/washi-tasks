---
title: Kế hoạch tính năng mới cho bảng task
updated: 2026-12-15
spec: ../specs/board-features.md
---
# Kế hoạch tính năng mới cho bảng task

## Goal
Thêm năm tính năng dùng dữ liệu sẵn có: ghi nhanh có cú pháp, lịch sử hoàn tác/redo, nhắc hạn có hoãn, tìm kiếm toàn cục và trình duyệt sao lưu.

## Architecture
- Token ghi nhanh là hàm thuần `parseCaptureTokens` trong `src/10-util.js`, trả `{ title, tags, priority, due }`; `wtNewTask` dùng khi tạo task từ Inbox.
- Journal thêm `history` (các change đã đóng) và `redoStack`; `undo()` đẩy change sang redo, `redo()` áp lại bằng cùng cơ chế replay; modal `WashiHistoryModal` ở `src/37-history.js` hiển thị nhãn và nút hoàn tác tới bước.
- Nhắc hạn nằm trên `WashiBoard`: quét task có `due` trễ/hôm nay chưa hoãn; `settings.dueSnooze` lưu `{key: timestamp}`, `settings.dueNotified` lưu ngày đã nhắc; Notice có ba nút hoãn; gọi Notification nếu được phép.
- Tìm kiếm toàn cục `WashiSearchModal` ở `src/78-search.js` dùng dữ liệu `model`, `info` (steps/callout/journal đọc cachedRead) và inbox; chọn kết quả gọi `wtOpenDetail`.
- Trình duyệt sao lưu mở rộng `Backup` trong `src/36-backup.js`: `listAll()` và `diffLines`; modal `WashiBackupBrowser` cho chọn file, xem bản, xem trước diff, khôi phục qua `restoreBackup`.

## Tech Stack
- JavaScript thuần, không thêm dependency; `python3 build.py` ghép `src/*.js`; test Node trên mock Obsidian.

## Spec
[Spec tính năng mới](../specs/board-features.md)

## Global Constraints
- Theo [CONSTRAINTS.md](../CONSTRAINTS.md): mọi checkpoint in `0 lỗi`; giữ roundtrip markdown, aria-label, 4 callout; mọi ghi file qua Journal; giao diện tiếng Việt.

## Review Focus
- Token: `#tag`, `!P1`, `@mai`/`@YYYY-MM-DD` tách khỏi title, `@Tên` và token sai giữ nguyên; frontmatter được điền đúng khi tạo task.
- Lịch sử: undo nhiều bước, undo tới bước giữa, redo sau undo; không phá `undo()` một bước hiện có và test cũ.
- Nhắc hạn: không nhắc lặp trong ngày; nút hoãn lưu timestamp đúng; không lỗi khi Notification bị từ chối.
- Tìm kiếm: kết quả từ title, bước, callout, nhật ký, Inbox; rỗng hiện thông báo; `Mod+K` mở modal, Esc đóng.
- Sao lưu: danh sách file, snapshot theo ngày, diff và khôi phục hoàn tác được.

## File Structure
- `docs/`: `specs/board-features.md`, `plans/2026-12-15_board-features.md`, `tasks/board-features.md`, `PROJECT.md`.
- `src/10-util.js`, `src/35-journal.js`, `src/36-backup.js`, `src/37-history.js` (mới), `src/50-board.js`, `src/78-search.js` (mới), `src/80-plugin.js`, `styles.css`.
- `tests/cases.js`, `tests/mock.js`, `README.md`, `CHANGELOG.md`.

<a id="task-1"></a>
### Task 1: Token ghi nhanh
Interfaces: Consumes — `wtNewTask`, `parseCaptureTokens`; Produces — parser token và frontmatter tags/priority/due khi tạo task từ Inbox.
1. Thêm `parseCaptureTokens(text, now)` vào `src/10-util.js`: tách `#tag`, `!P1|P2|P3`, `@YYYY-MM-DD`, `@mai`/`@tomorrow`; giữ token sai và `@Tên` trong title; trả title đã trim.
2. Trong `src/50-board.js` sửa `wtNewTask` để dùng parser, đưa tags/priority/due vào frontmatter file task mới (qua `processFrontMatter` hoặc nội dung tạo file), không đổi Inbox ngoài việc xoá dòng đã chuyển.
3. Thêm case test trong `tests/cases.js`: token hợp lệ, `@Tên`, token sai, nhiều tag; kiểm tra title, frontmatter và test cũ vẫn xanh.
4. Cập nhật `README.md`, `CHANGELOG.md`.

<a id="task-2"></a>
### Task 2: Lịch sử hoàn tác và redo
Interfaces: Consumes — `Journal.last`, `Journal.undo`; Produces — `Journal.history`, `redoStack`, `redo()`, `undoTo()`, modal `WashiHistoryModal`, lệnh `redo` và nút/nhãn.
1. Trong `src/35-journal.js` chuyển `last` thành stack `history` (giữ alias `last` cho tương thích test cũ nếu cần), thêm `redoStack`, `redo()` áp lại change đã hoàn tác, `undoTo(index)` hoàn tác lần lượt tới bước được chọn; xoá redo khi có thao tác mới.
2. Tạo `src/37-history.js` với modal liệt kê các thao tác gần đây (nhãn + thời gian) và nút *Hoàn tác tới đây*; thêm nút *Lịch sử* cạnh nút Kết thúc ngày trong `src/50-board.js`.
3. Trong `src/80-plugin.js` thêm lệnh *Làm lại thao tác vừa hoàn tác*; giữ lệnh `undo`; đăng ký phím/Mod+Shift+Z nếu scope của bảng cho phép.
4. Thêm case test: hai thao tác liên tiếp, undo một bước, redo khôi phục; `undoTo(0)` hoàn tác cả hai; thao tác mới xoá redo; modal hiện nhãn.
5. Cập nhật `README.md`, `CHANGELOG.md`, `docs/PROJECT.md`.

<a id="task-3"></a>
### Task 3: Nhắc hạn có hoãn
Interfaces: Consumes — `model.tasks`, `t.due`, `wtNotifyTimer`; Produces — `wtShowDueReminders`, `wtSnoozeDue`, settings `dueSnooze`/`dueNotified`.
1. Thêm mặc định `dueSnooze: {}`, `dueNotified: {}` trong `DEFAULTS` (`src/00-header.js`), xử lý an toàn khi settings cũ thiếu khóa.
2. Trong `src/50-board.js` thêm `wtShowDueReminders()` quét task có hạn trễ hoặc hôm nay, bỏ qua task đã hoãn (timestamp > now) và đã nhắc trong ngày; hiện Notice fragment với ba nút *Để sau 1 giờ*, *Tối nay*, *Mai*; gọi `new Notification` nếu được phép và không lỗi; lưu settings và vẽ lại vạch hạn nếu cần.
3. Gọi nhắc hạn sau `wtReload`/mở bảng và trong `wtTick` theo nhịp (không gọi mỗi giây nếu chưa đến hạn nhắc); tránh lặp Notice cùng lúc.
4. Thêm case test: task trễ/đến hạn hiện Notice 3 nút; bấm *Để sau 1 giờ* lưu `dueSnooze` và không nhắc lại ngay; hết hạn snooze nhắc lại; Notification được gọi một lần khi permission granted.
5. Cập nhật `README.md`, `CHANGELOG.md`.

<a id="task-4"></a>
### Task 4: Tìm kiếm toàn cục
Interfaces: Consumes — `model.tasks`, `model.inbox`, `info.steps`/callout/journal; Produces — `WashiSearchModal`, phím `Mod+K`, lệnh *Tìm kiếm task*.
1. Tạo `src/78-search.js`: modal có ô tìm kiếm, debounce nhẹ, gom kết quả từ title task, steps, callout/nhật ký đã đọc, và ghi chú Inbox; hiển thị mã/loại + đoạn trích; rỗng hiện "Không có kết quả khớp.".
2. Trong `src/50-board.js` bổ sung đọc nội dung callout/nhật ký vào cache `info` (tận dụng cache Task 1 nhóm tối ưu nếu có) hoặc đọc khi mở search; chọn kết quả task gọi `wtOpenDetail`, kết quả Inbox đưa con trỏ tới dòng Inbox.
3. Trong `src/80-plugin.js` thêm lệnh *Tìm kiếm task*; trong `wtKey` xử lý `Mod+K` (hoặc Ctrl+K) mở modal, Esc đóng.
4. Thêm case test: tìm theo title, bước, callout/nhật ký, Inbox; không khớp hiện thông báo rỗng; chọn kết quả mở hộp chi tiết task; `Mod+K` mở modal.
5. Cập nhật `README.md`, `CHANGELOG.md`.

<a id="task-5"></a>
### Task 5: Trình duyệt sao lưu
Interfaces: Consumes — `Backup.list`, `Backup.read`, `restoreBackup`; Produces — `Backup.listAll`, `diffLines`, `WashiBackupBrowser`, lệnh *Trình duyệt sao lưu*.
1. Trong `src/36-backup.js` thêm `listAll()` gom các file có bản sao lưu (từ cây thư mục backup) và `diffLines(old, cur)` trả dòng thêm/bớt đơn giản; giữ `list(path)` cho modal cũ.
2. Thêm modal `WashiBackupBrowser`: danh sách file, chọn file hiện các bản theo ngày, chọn bản xem trước diff so với file hiện tại (nếu có) và nút *Khôi phục* gọi `restoreBackup` (Journal snap, hoàn tác được); file không còn tồn tại thì không cho khôi phục hoặc báo rõ.
3. Trong `src/80-plugin.js` thêm lệnh *Trình duyệt sao lưu…*; giữ lệnh cũ *Khôi phục file đang mở…*.
4. Thêm case test: tạo vài bản sao lưu qua `Backup.save`, mở browser thấy file/bản, bấm khôi phục ghi nội dung cũ, undo trả lại nội dung trước; diff hiện dòng thay đổi.
5. Cập nhật `README.md`, `CHANGELOG.md`, `docs/PROJECT.md` và tick acceptance criteria của spec/task.

