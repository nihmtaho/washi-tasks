---
title: Hộp thoại thêm task mới và giữ vị trí cuộn
updated: 2026-12-17
---
# Hộp thoại thêm task mới và giữ vị trí cuộn

## Problem
Người dùng báo hai vấn đề:

1. "việc thêm task: mỗi lần tôi thêm task mới, nếu danh sách quá dài trang sẽ bị nhảy về đầu, tôi không thấy những gì sẽ nhập."
2. "có thể thêm nút thêm task và sẽ hiển thị luôn dialog chẳng hạn."

Nguyên nhân gốc của việc nhảy trang khi thêm inline: `wtDraw` (`src/50-board.js`) chụp focus/cuộn bằng `const keep = this.wtCaptureFocus()`, đặt `const wanted = !!(this.editReq || this.refocus)` rồi chỉ gọi `this.wtRestoreFocus(keep)` khi `!wanted`. Khi thêm task inline, `wtDrawAdd` đặt `this.refocus = '.wt-newtask'`, nên `wanted` đúng và `wtRestoreFocus(keep)` bị bỏ qua; `root.scrollTop` (đã về 0 sau `root.empty()`) không được khôi phục nên trang nhảy về đầu. Ngoài ra input cũ bị thay DOM khi vẽ lại, nhưng blur handler trong `wtDrawAdd` vẫn chạy sau 150ms và có thể thấy input mới đang rỗng rồi tắt `addingTask`, đóng ô inline mới.

Cách sửa gốc: luôn khôi phục vị trí cuộn đã chụp khi vẽ lại (kể cả khi có `refocus`/`editReq`, và áp dụng sau khi focus để focus không kéo trang), đồng thời blur của input đã bị thay DOM không được đóng input mới. Thêm lối vào mới cho task mới bằng nút trên đầu trang, lệnh `new-task` và phím `a`, mở hộp thoại thêm task; vẫn giữ ô inline hiện có ở làn Chờ làm.

## Use cases
1. Trên đầu trang, nút `+ Thêm task` nằm trong `.wt-head-act` ngay trước nút "Mở file markdown"; bấm nút mở hộp thoại tiếng Việt "Thêm task mới" với các trường Tiêu đề, Loại, Ưu tiên, Hạn, Tag và hai nút "Tạo task"/"Huỷ".
2. Lệnh `new-task` và phím `a` cũng mở hộp thoại này thay vì chỉ bật ô inline; nếu hộp đang mở thì tái sử dụng hộp đó, không mở chồng. Nút `+ Thêm task` trong làn Chờ làm vẫn mở ô inline như cũ.
3. Ô Tiêu đề bắt buộc; hỗ trợ token nhanh `#tag`, `!P1`, `@YYYY-MM-DD`, `@mai`/`@tomorrow` như `parseCaptureTokens` (không đổi parser). Loại mặc định là phần tử đầu của `settings.types` nếu có (nếu không có thì `DEFAULTS.types[0]`), cho phép nhập tự do. Ưu tiên chọn P1/P2/P3, mặc định P2. Hạn nhập `YYYY-MM-DD`, `MM-DD` (qua `fromShort`), `@mai`/`@tomorrow` hoặc để trống. Tag cách nhau bằng phẩy hoặc khoảng trắng.
4. Giá trị ở ô riêng ghi đè token tương ứng trong tiêu đề và token còn lại vẫn áp dụng: Loại luôn lấy theo ô Loại; Hạn có nội dung thì thay hạn token; Tag có nội dung thì thay tag token; Ưu tiên nếu người dùng đã đổi khỏi mặc định P2 thì lựa chọn thắng token, còn nếu chưa đổi thì token `!Px` thắng và không có token thì dùng P2.
5. Enter hoặc Ctrl/Cmd+Enter tạo task (Ctrl/Cmd+Enter lưu được từ textarea/ô bất kỳ); Esc huỷ. Tiêu đề trống hoặc hạn nhập sai báo Notice tiếng Việt, không đóng hộp và không tạo file.
6. Tạo task dùng lại `plugin.createTaskFile(title, model)` (sinh `TASK-xxx`, không ghi đè, Journal ghi `j.created`), ghi frontmatter `type`, `priority`, `due`, `tags` nếu có, rồi một `wtCommit` thêm task vào đầu `lanes.todo` với nhãn `Đã tạo TASK-xxx.` và đóng hộp. Toàn bộ là một bước Journal: sau khi flush, một lần `undo()` xoá file mới và khôi phục `task-manager.md`/model. Nếu `wtPersist` lỗi, `wtRetry` giữ lại change Journal hiện tại (gồm `created`); *Thử lại* khôi phục change đó trước khi ghi nên sau khi thành công một lần `undo()` vẫn xoá file vừa tạo.
7. Khi thêm inline trong làn Chờ làm với danh sách dài (`view.contentEl.scrollTop = 800`), vẽ lại vẫn giữ `scrollTop = 800`, ô `.wt-newtask` mới vẫn tồn tại và được focus; blur muộn của input cũ không tắt `addingTask` hay đóng ô mới.

## Structure
- `src/75-newtask.js` (load giữa `74-zoom.js` và `76-eod.js`, khai báo top-level): `class WashiNewTaskModal extends Modal`; mọi thành viên thêm trên lớp Obsidian bắt đầu bằng `wt` (`wtView`, `wtFields`, `wtSaving`, `wtPriorityTouched`, `wtDraw`, `wtSubmit`, …); thêm `wtMixin(WashiBoard, { wtOpenNewTask() })` để mở hoặc tái sử dụng modal đang mở. Nếu view chưa có `file`/`model`, báo Notice tiếng Việt và không mở.
- Hộp thoại dùng class `.wt-newtask-modal`; các ô `.wt-newtask-title`, `.wt-newtask-type`, `.wt-newtask-priority`, `.wt-newtask-due`, `.wt-newtask-tags`; nút `.wt-newtask-submit` ("Tạo task") và `.wt-newtask-cancel` ("Huỷ"). `onOpen` dựng lại form, focus ô Tiêu đề; `onClose` xoá nội dung và bỏ tham chiếu modal trên view nếu đang trỏ đúng instance.
- `src/50-board.js`: trong `.wt-head-act` (nhánh `wtDrawBoard`), thêm nút `.wt-newtask-dialog` text `+ Thêm task` ngay trước nút `.wt-add` "Mở file markdown"; trong `wtKey`, phím `a` gọi `this.wtOpenNewTask()`; `wtDrawAdd` giữ nguyên lối thêm inline ở làn Chờ làm. `wtPersist` giữ `j.cur` vào `wtRetry.journal` trước khi `j.reset()`, còn `wtRetryCommit` gọi `wtRestoreRetryJournal` để gộp an toàn vào current change (hoặc gán lại `j.cur` + `j.open()`) trước khi ghi lại.
- `styles.css`: thêm khối CSS ngắn cho `.modal.wt.wt-newtask-modal`, `.wt-newtask-row`, `.wt-newtask-label`, `.wt-newtask-actions` và `.wt select.wt-input` để hộp thoại khớp giao diện washi và ô chọn Ưu tiên có style nhất quán.
- `src/80-plugin.js`: lệnh `new-task` gọi `view.wtOpenNewTask()` sau khi `activate()` trả view.
- `src/50-board.js` + `src/51-board-util.js`: `wtDraw` luôn khôi phục `scrollTop` đã chụp sau bước focus/refocus/editReq (kể cả khi `wanted`); `wtRestoreFocus` focus/chọn trước rồi mới đặt lại `scrollTop`; blur handler trong `wtDrawAdd` bỏ qua nếu input không còn trong `this.contentEl` (`!this.contentEl.contains(input)`) hoặc `addingTask` đã tắt.
- Không đổi `src/20-markdown.js`, không đổi cú pháp token hay `parseCaptureTokens`.

## Code style
Theo `src/74-zoom.js`, `src/76-eod.js` và `src/50-board.js`: lớp `Modal` của Obsidian, UI qua `createEl`/`createDiv` với class `wt-*`, chữ tiếng Việt, thành viên mới mang tiền tố `wt`, không thêm dependency hay bundler. Ghi file qua `wtCommit`/Journal để hoàn tác được; giữ nguyên các quy ước hiện có của bảng.

## Test plan
- `python3 build.py --test && node tests/.bundle.js` phải in `... kiểm tra đạt, 0 lỗi`; case `tối ưu: vẽ lại giữ cuộn, focus và vị trí con trỏ` cũ vẫn xanh.
- Case TDD mới (a) trong `tests/cases.js`: mở hộp từ nút `.wt-newtask-dialog` đầu trang, kiểm tiêu đề hộp, các trường, giá trị mặc định và hai nút; tiêu đề trống báo Notice tiếng Việt, không tạo file và hộp vẫn mở; nhập tiêu đề có token (`#tag`, `!P1`, `@...`) rồi sửa Loại/Ưu tiên/Hạn/Tag, Enter tạo đúng `TASK-003`, kiểm frontmatter, vị trí đầu `lanes.todo`, hộp đóng; flush Journal rồi `undo()` một lần xoá file mới và khôi phục `task-manager.md`/model (sau `wtReload()` hoặc `refreshViews`).
- Case TDD mới (b): gọi callback lệnh `new-task` và phím `a` đều mở hộp thoại; gọi lại khi đang mở trả cùng instance; ô inline Chờ làm vẫn hoạt động.
- Case TDD mới (c): đặt `view.contentEl.scrollTop = 800`, mở thêm inline (nút làn Chờ làm), kiểm `scrollTop` vẫn 800, `.wt-newtask` tồn tại và là `document.activeElement`; thay DOM ô inline, cho input cũ phát blur muộn khi không còn trong DOM, chờ quá 150ms và kiểm `addingTask` vẫn bật, ô mới không bị tắt.
- Fail paths: tiêu đề chỉ khoảng trắng vẫn tạo file; hộp đóng khi lỗi; `scrollTop` về 0 khi có `refocus`/`editReq`; blur cũ đóng ô mới; hai lần undo mới xoá file hoặc manager không khôi phục; lỗi ghi rồi *Thử lại* làm mất `created` khiến undo để lại file mồ côi.
- `bash scripts/check-docs.sh docs/specs/task-dialog.md docs/plans/2026-12-17_task-dialog.md docs/tasks/task-dialog.md docs/PROJECT.md` — không FAIL.

## Out of scope
- Không đổi `src/20-markdown.js`, parser/serializer, cú pháp token hay hành vi `parseCaptureTokens`.
- Không gỡ ô inline ở làn Chờ làm và không đổi hành vi kéo thả, lọc Backlog, tìm kiếm hay các phím tắt khác.
- Không thêm trường mới vào hộp thoại (như task cha, domain, repeat, bước nhỏ nhất, Xong khi).
- Không đổi định dạng markdown, heading/thứ tự mục của `task-manager.md` hay 4 callout của file task.
- Không thêm npm, bundler, dependency; không đổi hành vi focus/cuộn đã được test `tối ưu: vẽ lại giữ cuộn, focus và vị trí con trỏ` bảo vệ.

## Acceptance criteria
- [x] Nút `+ Thêm task` trong `.wt-head-act` trước nút "Mở file markdown", lệnh `new-task` và phím `a` mở hộp thoại "Thêm task mới"; đang mở thì tái sử dụng, không mở chồng; ô inline Chờ làm vẫn hoạt động như cũ.
- [x] Hộp thoại có đủ trường Tiêu đề (bắt buộc, hỗ trợ token nhanh), Loại (mặc định loại đầu trong `settings.types`, nhập tự do), Ưu tiên (P1/P2/P3, mặc định P2), Hạn (chấp nhận `@mai`/`@tomorrow`, `MM-DD` qua `fromShort`), Tag; nút "Tạo task"/"Huỷ"; Enter/Ctrl/Cmd+Enter tạo, Esc huỷ; ô trống hoặc hạn sai báo Notice tiếng Việt và không đóng/không tạo file.
- [x] Giá trị ô riêng ghi đè token tương ứng và token còn lại vẫn áp dụng; task mới dùng `plugin.createTaskFile`, ghi frontmatter `type`/`priority`/`due`/`tags`, vào đầu Chờ làm, nhãn `Đã tạo TASK-xxx.`, đóng hộp; một lần `undo()` sau flush xoá file mới và khôi phục `task-manager.md`/model, kể cả sau khi *Thử lại* thành công sau lỗi ghi bảng.
- [x] Thêm inline với `scrollTop = 800` giữ nguyên vị trí cuộn, `.wt-newtask` mới vẫn tồn tại và được focus; blur muộn của input cũ không tắt `addingTask`; test focus/cuộn cũ vẫn xanh.
- [x] `python3 build.py --test && node tests/.bundle.js` in `... kiểm tra đạt, 0 lỗi`; `check-docs.sh` trên 4 file tài liệu không FAIL.
