---
title: Sắp xếp hộp chi tiết task, danh sách dài và hoạt cảnh kéo thả
updated: 2026-12-21
---
# Sắp xếp hộp chi tiết task, danh sách dài và hoạt cảnh kéo thả

## Problem
Người dùng đang dùng bảng task hằng ngày gặp bốn điểm khó chịu:

1. Nút thêm task trên đầu trang cần dùng đúng hộp thoại thêm task đang có; hành vi này đã có trong bản dev nhưng phải được giữ nguyên và kiểm tra lại.
2. Trong hộp chi tiết task, tag, task cha, lặp lại, loại, domain và "Xong khi" đang bị gom vào mục "Chi tiết khác" gập sẵn hoặc nằm sai chỗ, nên mất thêm thao tác và khó thấy thông tin chính.
3. Danh sách task dài ở Backlog, Inbox hoặc Đã xong kéo trang cao mãi, không có giới hạn chiều cao.
4. Khi kéo một thẻ, placeholder chỉ là một ô trống chung chung; người dùng không biết thẻ nào sẽ rơi vào đúng vị trí nào, và các thẻ xung quanh nhảy đột ngột khi placeholder đổi chỗ.

## Use cases
1. Ở đầu trang, nút `+ Thêm task` (lớp `.wt-newtask-dialog`) mở hộp thoại *Thêm task mới* dùng chung với lệnh `new-task`, phím `a` và vẫn tái sử dụng hộp đang mở; lối thêm inline ở làn Chờ làm không đổi.
2. Trong hộp chi tiết task:
   - Tag và task cha nằm ngay dưới tiêu đề task, luôn nhìn thấy khi cuộn phần đầu.
   - Lặp lại nằm ngay dưới thanh trạng thái.
   - Loại và domain nằm trong thanh hành động dưới cùng, bắt đầu từ bên trái ngay sau nút nhân bản (icon copy).
   - Mục "Xong khi" nằm trước mục "Các bước".
   - Không còn mục "Chi tiết khác" rỗng; các chức năng sửa tag, task cha, lặp lại, loại, domain, Xong khi vẫn hoạt động như cũ.
3. Các danh sách task dài (làn Backlog, Inbox, Đã xong) có chiều cao tối đa và tự cuộn bên trong, trang không bị kéo dài vô hạn.
4. Khi kéo thẻ:
   - Placeholder tại vị trí sắp thả hiển thị đúng tên thẻ đang kéo và cao bằng thẻ gốc, để biết chính xác thẻ nào sẽ vào vị trí nào.
   - Khi placeholder đổi chỗ, các thẻ lân cận trượt mượt tới vị trí mới (FLIP bằng Web Animations nếu có), không giật cục.
   - Thẻ sau khi thả có phản hồi "hạ cánh" nhẹ để xác nhận vị trí mới.
   - Khi `prefers-reduced-motion: reduce`, không chạy FLIP/landing animation nhưng vị trí thả vẫn đúng.

## Structure
- `src/70-modal.js`: tách phần vẽ tag/task cha dưới tiêu đề, lặp lại dưới trạng thái; bỏ `wtDrawMore`; vẽ `Xong khi` trước `Các bước`; đưa nút loại/domain vào `wtDrawFoot` sau nút nhân bản và trước spacer.
- `src/73-modal-pickers.js`: giữ nguyên `wtDrawTags`, `wtTypeSuggest`, `wtEditDomain`; chỉ đổi nơi gọi và class phụ nếu cần.
- `src/50-board.js`: giữ nút `.wt-newtask-dialog` và `wtOpenNewTask`; thêm class/hook nhận trạng thái hạ cánh khi vẽ thẻ nếu cần.
- `src/61-drag.js`: placeholder có nhãn tên task và chiều cao theo thẻ gốc; chỉ cập nhật khi đổi vị trí; FLIP các thẻ trong zone; đặt cờ hạ cánh trước khi gọi `wtMove`.
- `styles.css`: khoảng cách mới cho tag/task cha dưới tiêu đề, repeat dưới trạng thái, cụm loại/domain trong footer; `max-height` + `overflow-y: auto` cho danh sách dài; style placeholder có nội dung; keyframes/transition hạ cánh; rule reduced-motion.
- `tests/cases.js`: cập nhật case bố cục hộp chi tiết cũ và thêm case cho thứ tự mới, footer, max-height, placeholder/FLIP/landing.

## Code style
Theo `src/70-modal.js`, `src/61-drag.js` và `src/50-board.js`: JavaScript thuần, UI qua `createEl`/`createDiv`, class `wt-*`, chữ tiếng Việt, thành viên mới trên lớp Obsidian có tiền tố `wt`, không thêm dependency hay bundler. Mọi thay đổi tài liệu/ghi file vẫn qua quy ước hiện có; parser markdown không đổi.

## Test plan
- Chạy `python3 build.py --test && node tests/.bundle.js`, kết quả cuối phải là `... kiểm tra đạt, 0 lỗi`.
- Case hộp chi tiết kiểm thứ tự DOM: tiêu đề → tag/task cha → trạng thái → lặp lại → Xong khi → Các bước; không còn `details.wt-d-more`; nút loại/domain nằm trong `.wt-d-foot` sau `.wt-d-duplicate` và trước `.wt-d-spacer`; sửa tag, task cha, lặp lại, loại, domain, thêm điều kiện Xong khi vẫn ghi file đúng.
- Case danh sách dài kiểm CSS có `max-height` và `overflow-y: auto` cho `.wt-lane .wt-zone`, `.wt-inbox-list`, `.wt-done .wt-list`.
- Case kéo thả kiểm placeholder có tên task đang kéo, chiều cao theo rect thẻ nguồn, FLIP gọi `animate` khi không reduced-motion và không gọi khi reduced-motion; case cũ ghost/placeholder/thả/hủy vẫn xanh.
- Fail paths: mất tag/task cha/lặp lại/loại/domain/Xong khi sau khi đổi bố cục; type/domain rơi mất khi không có file; kéo thả đổi sai chỉ số model; placeholder cũ còn sót; animation chạy khi reduced-motion.
- `bash scripts/check-docs.sh docs/specs/dialog-board-polish.md docs/plans/2026-12-21_dialog-board-polish.md docs/tasks/dialog-board-polish.md docs/PROJECT.md` không FAIL.

## Out of scope
- Không đổi `src/20-markdown.js`, parser/serializer, cú pháp markdown hay 4 callout cố định.
- Không đổi ngữ nghĩa `wtMove`, giới hạn Hôm nay 3, trạng thái `Todo | Doing | Blocked | Done`, Journal/undo hay lệnh/phím tắt hiện có.
- Không đổi ô thêm task inline ở làn Chờ làm thành modal và không bỏ nút *Chuyển làn*.
- Không thêm npm, bundler, dependency hay thư viện animation; chỉ dùng CSS và Web Animations API có kiểm tra tồn tại.

## Acceptance criteria
- [x] Nút đầu trang `+ Thêm task` mở hộp thoại thêm task dùng chung, tái sử dụng khi đang mở; ô inline Chờ làm vẫn chạy.
- [x] Hộp chi tiết task có tag + task cha ngay dưới tiêu đề, lặp lại ngay dưới trạng thái, loại + domain trong footer sau nút nhân bản, "Xong khi" trước "Các bước"; không còn mục "Chi tiết khác".
- [x] Danh sách task dài ở Backlog, Inbox và Đã xong có chiều cao tối đa và tự cuộn bên trong.
- [x] Kéo thả hiển thị placeholder mang tên thẻ đang kéo, đúng chiều cao thẻ gốc; thẻ lân cận trượt mượt bằng FLIP; thẻ vừa thả có phản hồi hạ cánh; reduced-motion tắt animation nhưng vẫn thả đúng.
- [x] `python3 build.py --test && node tests/.bundle.js` in `... kiểm tra đạt, 0 lỗi`; `check-docs.sh` các file tài liệu không FAIL.
