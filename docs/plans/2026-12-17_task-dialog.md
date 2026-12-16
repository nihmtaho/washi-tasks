---
title: Kế hoạch hộp thoại thêm task mới và giữ vị trí cuộn
updated: 2026-12-17
spec: ../specs/task-dialog.md
---
# Kế hoạch hộp thoại thêm task mới và giữ vị trí cuộn

## Goal
Thêm hộp thoại "Thêm task mới" mở từ nút đầu trang, lệnh `new-task` và phím `a`, đồng thời sửa nguyên nhân nhảy về đầu trang khi thêm task inline và lỗi blur muộn đóng ô mới; giữ nguyên ô inline ở làn Chờ làm và toàn bộ hành vi cũ.

## Architecture
- `src/75-newtask.js` là file mới đặt giữa `src/74-zoom.js` và `src/76-eod.js`, khai báo top-level: `class WashiNewTaskModal extends Modal` và `wtMixin(WashiBoard, { wtOpenNewTask() })`. Mọi thành viên thêm trên lớp Obsidian mang tiền tố `wt`: `wtView`, `wtFields`, `wtSaving`, `wtPriorityTouched`, `wtDraw`, `wtSubmit`. `wtOpenNewTask()` trả lại modal đang mở nếu có, ngược lại tạo mới và mở; nếu view chưa có `file`/`model` thì báo Notice tiếng Việt và trả `null`.
- Modal dùng `modalEl` class `wt` + `wt-newtask-modal`; form gồm `.wt-newtask-title` (bắt buộc), `.wt-newtask-type` (mặc định phần tử đầu `settings.types` hoặc `DEFAULTS.types[0]`), `.wt-newtask-priority` (select P1/P2/P3, mặc định P2), `.wt-newtask-due`, `.wt-newtask-tags`; nút `.wt-newtask-submit` "Tạo task" và `.wt-newtask-cancel` "Huỷ". Gắn keydown trực tiếp trên từng ô (và textarea nếu có) để Enter/Ctrl/Cmd+Enter gọi `wtSubmit`, Esc đóng; bỏ qua khi `e.isComposing`. `wtPriorityTouched` bật khi người dùng đổi select Ưu tiên để token `!Px` chỉ bị ghi đè khi người dùng thật sự chọn khác mặc định.
- `wtSubmit` bỏ qua nếu `wtSaving` đang bật; kiểm `rawTitle.trim()` rỗng → `Notice('Nhập tiêu đề task.')`, giữ hộp mở, không tạo file. Gọi `parseCaptureTokens(rawTitle)` để lấy `title`, `tags`, `priority`, `due`; tiêu đề sạch qua `clean(tok.title)`. Từng ô riêng ghi đè token tương ứng khi có giá trị: Loại lấy giá trị ô (rỗng thì mặc định); Ưu tiên lấy select nếu đã bị đổi, còn không có token `!Px` thì dùng P2; Hạn có nội dung thì chuẩn hoá `@mai`/`@tomorrow` thành ngày mai ISO hoặc `fromShort(value)` (sai thì Notice và giữ hộp mở), rỗng thì dùng hạn token; Tag có nội dung thì tách theo phẩy/khoảng trắng, bỏ `#`, loại trùng, rỗng thì dùng tag token. Token không bị ô tương ứng ghi đè vẫn áp dụng.
- Sau khi hợp lệ: gọi `plugin.createTaskFile(title, view.model)` (sinh mã `TASK-xxx`, không ghi đè, gọi `j.created`), ghi frontmatter qua `processFrontMatter` với `type`, `priority`, `due` và `tags` nếu có mảng không rỗng, lấy `id` từ `file.basename`, tính `path` bằng `relPath(dirOf(view.file.path), file.path)`, rồi `await view.wtCommit(...)` thêm task vào `model.tasks` và `model.lanes.todo.unshift(id)` với nhãn `Đã tạo ${id}.`. Thành công thì `close()`; lỗi thì Notice tiếng Việt, giữ hộp mở và tắt cờ `wtSaving`. Không gọi thêm `j.close()`/snap riêng để file tạo, snapshot manager và ghi manager nằm trong cùng một bước Journal.
- `src/50-board.js`: trong `wtDrawBoard` thêm nút `.wt-newtask-dialog` text `+ Thêm task` trong `hact` ngay trước nút `.wt-add`; trong `wtKey` đổi nhánh `a` thành `this.wtOpenNewTask()`; `wtDrawAdd` vẫn là lối inline của làn Chờ làm. Trong `wtDraw`, giữ `keep = this.wtCaptureFocus()` và sau khối focus `editReq`/`refocus` luôn đặt `root.scrollTop = keep.scroll` (kể cả khi `wanted`), còn nhánh `!wanted` vẫn gọi `wtRestoreFocus(keep)` để giữ focus/vị trí chọn cũ. Trong `wtRestoreFocus`, focus và đặt vùng chọn trước rồi mới đặt `scrollTop` để focus không kéo trang. Trong `wtDrawAdd`, timeout blur bỏ qua khi `!this.addingTask || !this.contentEl.contains(input)`.
- `src/80-plugin.js`: lệnh `new-task` giữ nguyên id, sau `const view = await this.activate()` gọi `view.wtOpenNewTask()` thay vì bật `addingTask`/`refocus`.

## Tech Stack
JavaScript thuần chạy trên mock Obsidian trong Node; không thêm npm, bundler hay dependency; ghép `src/*.js` theo thứ tự tên file bằng `python3 build.py`.

## Spec
[Spec hộp thoại thêm task mới và giữ vị trí cuộn](../specs/task-dialog.md)

## Global Constraints
- Theo [CONSTRAINTS.md](../CONSTRAINTS.md): toàn bộ suite in `0 lỗi`, không bỏ test cũ, giữ định dạng markdown và trạng thái `Todo | Doing | Blocked | Done`, giao diện/thông báo tiếng Việt, giao diện mới có đường vào từ UI hoặc lệnh và case trong `tests/cases.js`.
- Không sửa `src/20-markdown.js`; không đổi heading/thứ tự mục `task-manager.md` hay 4 callout của task; mọi thao tác ghi qua `wtCommit`/Journal và hoàn tác được.
- Thành viên mới trên lớp Obsidian bắt đầu bằng `wt`; mọi ghi chú/thông báo tiếng Việt; không thêm dependency.

## Review Focus
- Nguyên nhân nhảy trang: `wanted` không còn được dùng để bỏ khôi phục cuộn; sau focus vẫn đặt lại `scrollTop` đã chụp, và `wtRestoreFocus` đặt cuộn sau focus.
- Blur muộn của input đã bị thay DOM phải bị bỏ qua bằng kiểm tra `contentEl.contains(input)` (không chỉ dựa vào `wtTyping()`), nên ô `.wt-newtask` mới không bị tắt.
- Token trong tiêu đề vẫn có tác dụng khi ô riêng để mặc định; giá trị người dùng nhập/chọn ở ô riêng thắng token tương ứng; token khác vẫn áp dụng; `!P1` không bị mặc định P2 nuốt mất.
- Tạo task đi qua `plugin.createTaskFile`, không ghi đè file; frontmatter có `type`, `priority`, `due`, `tags`; task vào đầu `lanes.todo`; một lần `undo()` sau flush xoá file mới và khôi phục `task-manager.md`/model.
- Không làm đổi hành vi focus/cuộn của test `tối ưu: vẽ lại giữ cuộn, focus và vị trí con trỏ`; ô inline Chờ làm và các phím tắt khác giữ nguyên.

## File Structure
- `docs/`: `specs/task-dialog.md`, `plans/2026-12-17_task-dialog.md`, `tasks/task-dialog.md`, `PROJECT.md`.
- `src/75-newtask.js` (mới), `src/50-board.js`, `src/51-board-util.js`, `src/80-plugin.js`, `styles.css`.
- `tests/mock.js` (nếu cần mô phỏng `empty()` làm mất `scrollTop`), `tests/cases.js`.
- `README.md`, `CHANGELOG.md`.

<a id="task-1"></a>
### Task 1: Hộp thoại thêm task mới, nút đầu trang, lệnh và phím
Interfaces: Consumes — `Modal`, `wtMixin`, `parseCaptureTokens`, `fromShort`, `clean`, `plugin.createTaskFile`, `view.wtCommit`, `settings.types`; Produces — `WashiNewTaskModal`, `WashiBoard.prototype.wtOpenNewTask`, nút `.wt-newtask-dialog`, lệnh `new-task`, phím `a`.
1. Tạo `src/75-newtask.js` giữa `74-zoom.js` và `76-eod.js`: khai báo top-level `class WashiNewTaskModal extends Modal` với các thành viên `wtView`, `wtFields`, `wtSaving`, `wtPriorityTouched`, `wtDraw`, `wtSubmit`; `onOpen` dựng form tiếng Việt "Thêm task mới" với đủ 5 trường, giá trị mặc định Loại = `settings.types[0] || DEFAULTS.types[0]`, Ưu tiên = P2; nút "Tạo task"/"Huỷ"; focus ô Tiêu đề; gắn keydown trên từng ô cho Enter, Ctrl/Cmd+Enter, Esc (bỏ qua `isComposing`).
2. Trong `wtSubmit`: chặn gửi lặp, kiểm tiêu đề trống → Notice tiếng Việt, giữ hộp; tách token bằng `parseCaptureTokens`, áp quy tắc ghi đè của ô Loại/Ưu tiên/Hạn/Tag (theo `wtPriorityTouched` cho Ưu tiên), chuẩn hoá hạn `@mai`/`@tomorrow`/`fromShort` và báo Notice nếu sai; tạo file bằng `plugin.createTaskFile`, ghi frontmatter `type`/`priority`/`due`/`tags` nếu có, tính `id`/`path`, `wtCommit` thêm task vào `model.tasks` và đầu `lanes.todo` với nhãn `Đã tạo ${id}.`, đóng hộp; lỗi thì Notice và giữ hộp mở. Không gọi `j.close()` thủ công để giữ một bước Journal.
3. Thêm `wtMixin(WashiBoard, { wtOpenNewTask() })`: nếu `wtNewTaskModal` đang mở trả lại nó; nếu chưa có `file`/`model` báo Notice và trả `null`; ngược lại tạo modal mới, lưu lên view và mở; `onClose` của modal dọn tham chiếu.
4. Trong `src/50-board.js`, `wtDrawBoard`: thêm nút `.wt-newtask-dialog` text `+ Thêm task` vào `hact` ngay trước nút `.wt-add` "Mở file markdown"; trong `wtKey` đổi nhánh phím `a` thành `this.wtOpenNewTask()`. Trong `src/80-plugin.js`, callback lệnh `new-task` gọi `view.wtOpenNewTask()` sau `activate()`.
5. Thêm case TDD (a) và (b) vào `tests/cases.js`: mở hộp từ nút đầu trang, kiểm tiêu đề/trường/mặc định/nút; tiêu đề trống báo Notice, không tạo file, hộp còn mở; nhập tiêu đề có token + sửa Loại/Ưu tiên/Hạn/Tag, Enter tạo đúng `TASK-003` với frontmatter đúng, vào đầu Chờ làm, hộp đóng; flush Journal rồi `undo()` một lần xoá file mới và khôi phục manager/model; lệnh `new-task` và phím `a` mở hộp; tái sử dụng khi đang mở; ô inline Chờ làm vẫn mở được.
6. Chạy `python3 build.py --test && node tests/.bundle.js` — `0 lỗi`.

<a id="task-2"></a>
### Task 2: Giữ vị trí cuộn và chặn blur muộn khi thêm inline
Interfaces: Consumes — `wtDraw`, `wtCaptureFocus`, `wtRestoreFocus`, `wtDrawAdd`, `addingTask`, `refocus`; Produces — khôi phục `scrollTop` sau focus ở mọi lần vẽ lại và blur handler bỏ qua input đã rời DOM.
1. Trong `wtDraw` (`src/50-board.js`), giữ `keep = this.wtCaptureFocus()`; sau khối xử lý `editReq`/`refocus` và `wtRestoreFocus(keep)` luôn khôi phục `root.scrollTop = keep.scroll` (kể cả khi `wanted` đúng), để focus không làm nhảy trang. Trong `wtRestoreFocus` (`src/51-board-util.js`), focus và đặt vùng chọn xong mới đặt `root.scrollTop = keep.scroll`; không đổi hành vi focus/vùng chọn ở nhánh `!wanted`.
2. Trong `wtDrawAdd` (`src/50-board.js`), trong timeout blur kiểm tra `if (!this.addingTask || !this.contentEl.contains(input)) return;` trước khi tắt `addingTask`/vẽ lại để input cũ đã bị thay DOM không đóng ô `.wt-newtask` mới.
3. Thêm case TDD (c) vào `tests/cases.js`: đặt `view.contentEl.scrollTop = 800`, bấm nút thêm inline của làn Chờ làm, kiểm `scrollTop` vẫn `800`, `.wt-newtask` tồn tại và là `document.activeElement`; chụp input cũ, thay DOM/ô bằng lần vẽ mới có `refocus`, cho input cũ phát blur muộn khi không còn trong DOM (và không có ô nào đang focus), chờ quá 150ms rồi kiểm `addingTask` vẫn bật, `.wt-newtask` mới vẫn còn. Nếu mock `El.empty()` chưa mô phỏng việc mất `scrollTop` khi DOM rỗng, cập nhật `tests/mock.js` để `empty()` đặt `scrollTop = 0` trước khi kiểm.
4. Chạy `python3 build.py --test && node tests/.bundle.js` — toàn suite `0 lỗi`, đặc biệt case cũ `tối ưu: vẽ lại giữ cuộn, focus và vị trí con trỏ` vẫn xanh.

<a id="task-3"></a>
### Task 3: Tài liệu
Interfaces: Consumes — `docs/PROJECT.md`, `README.md`, `CHANGELOG.md`, `docs/specs/task-dialog.md`, `docs/tasks/task-dialog.md`; Produces — tài liệu khớp hành vi và trạng thái tính năng.
1. Cập nhật `README.md` (mục thêm task/bảng), `CHANGELOG.md` (mục **Unreleased → Added**) mô tả hộp thoại thêm task, nút đầu trang, lệnh `new-task`, phím `a` và sửa giữ vị trí cuộn/blur muộn.
2. Cập nhật `docs/PROJECT.md`: hàng Features của tính năng chuyển `in progress` → `done`, cột Stopped at để trống (hoặc ghi xong), cập nhật `Run & verify` với số kiểm tra thực tế sau khi chạy suite; tick toàn bộ acceptance criteria của `docs/specs/task-dialog.md` và task này; cập nhật `docs/tasks/task-dialog.md` `Stopped at:`.
3. Chạy `python3 build.py --test && node tests/.bundle.js` — `0 lỗi`; `bash scripts/check-docs.sh docs/specs/task-dialog.md docs/plans/2026-12-17_task-dialog.md docs/tasks/task-dialog.md docs/PROJECT.md README.md CHANGELOG.md` — không FAIL.
