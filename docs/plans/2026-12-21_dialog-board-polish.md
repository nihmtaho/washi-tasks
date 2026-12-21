---
title: Kế hoạch sắp xếp hộp chi tiết task, danh sách dài và hoạt cảnh kéo thả
updated: 2026-12-21
spec: ../specs/dialog-board-polish.md
---
# Kế hoạch sắp xếp hộp chi tiết task, danh sách dài và hoạt cảnh kéo thả

## Goal
Đưa các trường chính của hộp chi tiết task ra đúng chỗ, giới hạn chiều cao danh sách dài và làm hoạt cảnh kéo thả rõ ràng để người dùng biết chính xác thẻ nào sẽ vào vị trí nào.

## Architecture
- Hộp chi tiết vẫn dùng `TaskModal` trong `src/70-modal.js` và mixin trong `src/73-modal-pickers.js`. `wtDrawBody` vẽ theo thứ tự: đầu (tiêu đề, tag, task cha) → trạng thái (kèm lặp lại ngay dưới) → `Xong khi` → `Các bước` → callout → `Nội dung khác` (nếu có) → aside → footer. Bỏ `wtDrawMore` và trạng thái `wtMoreOpen`; mọi chức năng sửa trước đây trong "Chi tiết khác" được chuyển sang đúng vị trí mới.
- Trong `wtDrawFoot`, sau nút nhân bản `.wt-d-duplicate` thêm cụm `.wt-d-foot-meta` chứa nút loại `.wt-d-type` và nút domain `.wt-d-domain` (chỉ khi có file), trước `.wt-d-spacer`. Các nút dùng lại `wtInline` + `wtTypeSuggest` và `wtEditDomain`.
- Danh sách dài dùng CSS: `.wt-lane .wt-zone`, `.wt-inbox-list`, `.wt-done .wt-list` có `max-height` và `overflow-y: auto`; các nút `Hiện thêm`/`Thu gọn` vẫn nằm ngoài vùng cuộn của làn.
- `src/61-drag.js`: `wtDragBegin` lưu tiêu đề và chiều cao thẻ nguồn vào `this.drag`; `wtDropPlaceholder` tạo placeholder có `.wt-drop-ph-mark` + `.wt-drop-ph-title`, đặt `--wt-drop-h` theo chiều cao thẻ và chỉ cập nhật DOM khi zone/chỉ số đổi. Trước khi đổi placeholder, chụp rect các thẻ trong zone (`wtCardRects`), sau khi đổi thì chạy FLIP (`wtFlipCards`) bằng `element.animate` nếu có và không reduced-motion. `wtDragUp` đặt `this.wtDropLanding = { key, target }` trước khi gọi `wtMove`; khi vẽ thẻ trúng key đó thì gắn class `is-drop-landing` trong thời gian ngắn.
- `src/50-board.js`: `wtDrawCard`/`wtDrawNow` thêm class hạ cánh nếu khớp `this.wtDropLanding`; `wtDrawNow`/`wtDrawCard`/`wtDrawDone` không đổi ngữ nghĩa khác. Nút đầu trang `.wt-newtask-dialog` và `wtOpenNewTask` giữ nguyên, có case hồi quy.

## Tech Stack
JavaScript thuần trên mock Obsidian trong Node, CSS viết tay theo token có sẵn, Web Animations API có guard; không thêm npm, bundler hay dependency.

## Spec
[Spec sắp xếp hộp chi tiết task, danh sách dài và hoạt cảnh kéo thả](../specs/dialog-board-polish.md)

## Global Constraints
- Theo [CONSTRAINTS.md](../CONSTRAINTS.md): toàn bộ suite in `0 lỗi`, không bỏ case cũ; markdown/trạng thái/callout không đổi; UI và thông báo tiếng Việt; mọi ghi file qua `wtCommit`/Journal.
- Không sửa `src/20-markdown.js`; không đổi `wtMove`/giới hạn Hôm nay 3; không thêm dependency.
- Không phá hành vi đã có của kéo thả pointer, phím tắt, bộ lọc Backlog, thu gọn 12 thẻ và lưu vị trí cuộn.

## Review Focus
- Thứ tự DOM trong hộp chi tiết phải đúng yêu cầu nhưng không làm mất chức năng sửa tag/task cha/lặp lại/loại/domain/Xong khi; type/domain không hiện khi không có file.
- Footer hẹp/mobile: cụm loại/domain phải wrap gọn, không đẩy nút xoá/mở file ra ngoài; domain editor vẫn dùng được trong footer.
- Placeholder mới phải giữ `aria-hidden="true"`, dọn sạch khi hủy/thả, không làm lệch `wtDropIndex`/`wtDragModelIndex`; chiều cao placeholder lấy từ rect thẻ gốc và có fallback khi rect bằng 0.
- FLIP chỉ chạy khi không reduced-motion và có `animate`; mock không có `animate` phải không lỗi; không gọi lại animation liên tục khi chỉ số không đổi.
- Class hạ cánh phải tự hết sau thời gian ngắn, không khiến thẻ bị kẹt trạng thái khi render lại; `wtMove` và undo không đổi.

## File Structure
- `docs/`: `specs/dialog-board-polish.md`, `plans/2026-12-21_dialog-board-polish.md`, `tasks/dialog-board-polish.md`, `PROJECT.md`, `README.md`, `CHANGELOG.md`.
- `src/`: `70-modal.js`, `73-modal-pickers.js`, `50-board.js`, `61-drag.js`.
- `styles.css`, `tests/cases.js`.

<a id="task-1"></a>
### Task 1: Bố cục hộp chi tiết task
Interfaces: Consumes — `TaskModal`, `wtDrawTags`, `wtTypeSuggest`, `wtEditDomain`, `wtInline`, `wtDrawGoals`, `wtDrawSteps`; Produces — thứ tự DOM mới trong hộp chi tiết, footer có `.wt-d-foot-meta`.
1. Trong `src/70-modal.js`, tách phần vẽ task cha khỏi `wtDrawMore` thành `wtDrawParent(c)` / vẽ ngay dưới tiêu đề cùng `wtDrawTags(head)`; thêm vùng chứa tag + task cha ngay sau `.wt-d-title`.
2. Tách phần vẽ lặp lại thành `wtDrawRepeat(c)` và gọi ngay dưới trạng thái; bỏ `wtDrawMore`, `wtMoreOpen` và `details.wt-d-more` khỏi luồng vẽ.
3. Trong `wtDrawBody`, gọi `wtDrawGoals(main)` trước `wtDrawSteps(main)`; giữ callout và `Nội dung khác` sau `Các bước`.
4. Trong `wtDrawFoot`, sau nút nhân bản thêm nút loại/domain (khi có file) và trước `.wt-d-spacer`; dùng lại `wtInline`/`wtTypeSuggest`/`wtEditDomain`; thêm class `.wt-d-type`, `.wt-d-domain`, `.wt-d-foot-meta`.
5. Trong `styles.css`, thêm khoảng cách cho cụm dưới tiêu đề, lặp lại dưới trạng thái, footer meta gọn và wrap trên màn hẹp; xoá rule không còn dùng của `.wt-d-more` nếu an toàn.
6. Cập nhật case `hộp chi tiết: metadata và Xong khi nằm trong Chi tiết khác gập sẵn` thành kiểm bố cục mới và thêm case kiểm thứ tự DOM, footer sau nút nhân bản, sửa tag/task cha/lặp lại/loại/domain/Xong khi vẫn ghi file đúng.
7. Chạy `python3 build.py --test && node tests/.bundle.js` — `0 lỗi`.

<a id="task-2"></a>
### Task 2: Giới hạn chiều cao danh sách task dài
Interfaces: Consumes — CSS `.wt-lane .wt-zone`, `.wt-inbox-list`, `.wt-done .wt-list`; Produces — chiều cao tối đa và cuộn nội bộ.
1. Trong `styles.css`, thêm `max-height` và `overflow-y: auto` cho `.wt .wt-lane .wt-zone`, `.wt .wt-inbox-list`, `.wt .wt-done .wt-list`; giữ nút `Hiện thêm`/`Thu gọn` ngoài vùng cuộn của làn, thêm khoảng đệm thanh cuộn nếu cần.
2. Thêm case CSS trong `tests/cases.js` kiểm các rule có `max-height` và `overflow-y: auto`; kiểm lại case 500 thẻ và `Hiện thêm` vẫn xanh.
3. Chạy `python3 build.py --test && node tests/.bundle.js` — `0 lỗi`.

<a id="task-3"></a>
### Task 3: Hoạt cảnh kéo thả rõ vị trí
Interfaces: Consumes — `wtDragBegin`, `wtDragOver`, `wtDropPlaceholder`, `wtClearPlaceholder`, `wtDragCleanup`, `wtMove`, `wtDrawCard`, `wtDrawNow`; Produces — placeholder có tên + chiều cao thẻ, FLIP lân cận, class `is-drop-landing`.
1. Trong `src/61-drag.js`, lưu tiêu đề/chiều cao thẻ nguồn khi bắt đầu kéo; tạo placeholder `.wt-drop-placeholder` có `.wt-drop-ph-mark` và `.wt-drop-ph-title`; đặt biến `--wt-drop-h`, fallback khi rect rỗng; bỏ qua cập nhật DOM khi zone/chỉ số không đổi.
2. Thêm `wtCardRects`/`wtFlipCards`: chụp rect trước khi đổi placeholder, sau đó animate các thẻ lân cận bằng `transform: translateY(delta)` → `none` nếu không reduced-motion và phần tử có `animate`.
3. Trong `wtDragUp`, đặt `this.wtDropLanding = { key, target }` trước `wtMove`; trong `wtDragCleanup`/`wtClearDrop` dọn trạng thái kéo; trong `wtDrawCard`/`wtDrawNow` thêm class `is-drop-landing` cho thẻ vừa thả và tự gỡ sau một nhịp ngắn.
4. Trong `styles.css`, thêm style placeholder có nội dung, keyframes hạ cánh, và tắt animation trong rule reduced-motion.
5. Thêm case trong `tests/cases.js`: placeholder có tên thẻ đang kéo và chiều cao theo rect; không tạo lại DOM khi cùng vị trí; FLIP gọi `animate` khi có và không gọi khi reduced-motion; class hạ cánh xuất hiện sau thả và tự gỡ; các case kéo thả/hủy/thả now-done cũ vẫn xanh.
6. Chạy `python3 build.py --test && node tests/.bundle.js` — `0 lỗi`.

<a id="task-4"></a>
### Task 4: Tài liệu và chốt
Interfaces: Consumes — `docs/PROJECT.md`, `docs/specs/dialog-board-polish.md`, `docs/plans/2026-12-21_dialog-board-polish.md`, `docs/tasks/dialog-board-polish.md`, `README.md`, `CHANGELOG.md`; Produces — tài liệu khớp hành vi và trạng thái done.
1. Cập nhật `README.md` mục hộp chi tiết task, danh sách dài và kéo thả; thêm mục `CHANGELOG.md` **Unreleased → Changed/Added** mô tả thay đổi.
2. Cập nhật `docs/PROJECT.md` hàng Features mới sang `done`, `Run & verify` với số kiểm tra thực tế và kích thước `main.js`; tick acceptance criteria của spec/task, cập nhật `Stopped at`.
3. Cập nhật `bible.md` ghi nhận quyết định/taste về bố cục hộp chi tiết và hoạt cảnh kéo thả.
4. Chạy `python3 build.py --test && node tests/.bundle.js` — `0 lỗi`; `bash scripts/check-docs.sh docs/specs/dialog-board-polish.md docs/plans/2026-12-21_dialog-board-polish.md docs/tasks/dialog-board-polish.md docs/PROJECT.md README.md CHANGELOG.md` — không FAIL.
