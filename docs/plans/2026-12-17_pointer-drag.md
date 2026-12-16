---
title: Kế hoạch kéo thả thẻ bằng pointer events
updated: 2026-12-17
spec: ../specs/pointer-drag.md
---
# Kế hoạch kéo thả thẻ bằng pointer events

## Goal
Thay kéo thả HTML5 của thẻ trên bảng bằng pointer events cho chuột, bút và cảm ứng; kéo bằng ngón đổi được làn trên mobile, có ghost/placeholder và tôn trọng `prefers-reduced-motion`, mà vẫn giữ nguyên mọi ngữ nghĩa `wtMove`, phím tắt, nút *Chuyển làn*, lọc Backlog và kéo thả các bước.

## Architecture
- `src/61-drag.js` là file mới đặt giữa `src/60-ui.js` và `src/70-modal.js`, khai báo top-level `wtMixin(WashiBoard, {...})`. Mọi thành viên thêm trên `WashiBoard` mang tiền tố `wt`: `wtDraggable`, `wtDragListen`, `wtDragMove`, `wtDragOver`, `wtDragUp`, `wtDragCancel`, `wtDragCleanup`, `wtDragHit`, `wtDropPlaceholder`, `wtClearPlaceholder`, `wtClearDrop`, `wtRenderIfPending`, `wtCards`, `wtDropIndex`. Không thành viên nào của lớp Obsidian được thêm mà thiếu tiền tố.
- `wtDraggable(el, key, from)` tạo tay nắm `.wt-drag-handle` (button, `wtIcon('grip-vertical', 'menu')`, `aria-label` tiếng Việt, `tabindex="-1"`), thêm class `has-drag-handle` cho thẻ và chèn tay nắm vào `.wt-now-title` nếu là `.wt-card-now`, ngược lại chèn làm con đầu của thẻ. Tay nắm không có listener HTML5; `pointerdown` được gắn trên thẻ. `wtDrawNow` (`src/50-board.js`) tạo `.wt-now-title` trước khi gọi `wtDraggable` để chỗ chèn tồn tại.
- `wtDropZone(zone, target)` trong `src/50-board.js` chỉ giữ `zone.dataset.zone = target` làm mốc hit-test và giữ nguyên class zone sẵn có (`wt-zone` hoặc `wt-done`); toàn bộ `dragstart`/`dragover`/`drop`/`dragend`, `wtDropLine` và `wtClearDrop` cũ bị gỡ khỏi `src/50-board.js`. `wtCards`/`wtDropIndex` chuyển sang `src/61-drag.js`; `wtCards` lọc `.wt-card`, bỏ `.is-dragging`, `[hidden]` và placeholder.
- Trạng thái kéo: `pointerdown` ghi nhận `this.wtDragPending = { key, from, el, pointerId, startX, startY, pointerType }`; chỉ khi di chuyển quá 6px mới chuyển sang `this.drag = { ...wtDragPending, active: true, target: null, zoneEl: null, index: null, ghost: null, rect: null, offset: null }`, đặt `wtDragPending = null`, thêm `.is-dragging` lên thẻ và `contentEl`, tạo ghost, bật `wtSuppressClick` và gọi `setPointerCapture` trong `try/catch`. `pointermove`/`pointerup`/`pointercancel`/`blur`/`keydown` nghe trên `window`; `lostpointercapture` nghe trên thẻ.
- Hit-test dùng `document.elementFromPoint` + `.closest('[data-zone]')`, fallback quét rect các `[data-zone]` trong `contentEl`. Zone đích nhận `.is-over`; `today` và 3 làn backlog chèn `.wt-drop-placeholder` theo `wtDropIndex`; `now`/`done` chỉ outline. Thả chụp `target`/`index`, dọn UI, đặt `this.drag = null`, gọi `wtMove(key, from, target, index)`, rồi render nếu `pending`. Hủy không gọi `wtMove`.
- CSS: `.wt-drag-handle` gọn trên desktop và ≥40×40px trong `@media (max-width:600px)` lẫn `@media (pointer:coarse)`, `touch-action:none`; `.wt-drag-ghost` cố định theo `translate3d`, `pointer-events:none`; `.wt-drop-placeholder` outline đồng với transition dùng `--wt-dur-fast`/`--wt-dur`/`--wt-ease-out`; thêm rule reduced-motion riêng cho ghost/placeholder.
- `tests/mock.js` bổ sung pointer capture, `document.elementFromPoint` mặc định `null`, listener cho `window` và `removeEventListener` cho `El`; `tests/cases.js` thêm case cho chuột, sắp thứ tự, now/done, hủy, control, cảm ứng và CSS guard.

## Tech Stack
JavaScript thuần chạy trên mock Obsidian trong Node; CSS viết tay theo token có sẵn; không thêm npm, bundler hay dependency; ghép `src/*.js` theo thứ tự tên file bằng `python3 build.py`.

## Spec
[Spec kéo thả thẻ bằng pointer events](../specs/pointer-drag.md)

## Global Constraints
- Theo [CONSTRAINTS.md](../CONSTRAINTS.md): mọi checkpoint in `0 lỗi`, không bỏ test cũ, không đổi định dạng markdown/trạng thái `Todo | Doing | Blocked | Done`, giao diện và thông báo tiếng Việt.
- Không đổi `src/60-ui.js`/`wtSortSteps` kéo thả bước và test của nó; không đổi ngữ nghĩa `wtMove`, giới hạn Hôm nay 3 hay Journal/undo.
- Mọi thao tác ghi vẫn đi qua `wtCommit`/Journal; không sửa `main.js` trực tiếp, không thêm dependency.

## Review Focus
- `this.drag` chỉ được đặt sau ngưỡng 6px (giữ nguyên vai trò guard của `wtReload`/focusout như cũ); `wtDragPending` được xóa ở mọi đường kết thúc (`pointerup`, `pointercancel`, `Escape`, `lostpointercapture`, `blur`), kể cả khi chưa kích hoạt.
- `pointerdown` không `preventDefault()`; click sau kéo thật bị chặn đúng một lần, còn click control thường (check, chuyển làn, more, id, title, input) không bị nuốt.
- Cảm ứng chỉ bắt đầu từ `.wt-drag-handle`; thân thẻ giữ cuộn trang; `window.innerWidth` không còn chặn kéo.
- `wtDropIndex` bỏ qua thẻ đang kéo, `[hidden]` và placeholder; placeholder chỉ chèn vào `today`/3 làn backlog, không chèn vào `now`/`done`.
- Thả `done` vẫn đi qua `wtComplete`; thả `today` vẫn chịu giới hạn 3; thả `now` vẫn đẩy việc cũ xuống Hôm nay nếu còn chỗ.
- Reduced-motion: CSS riêng cho ghost/placeholder và nhánh JS không thêm transition/rotation/animation, nhưng vị trí thả vẫn đúng.
- Không làm đổi hành vi test kéo bước HTML5, Alt+↑/↓, nút chuyển làn, lọc Backlog, `content-visibility`.

## File Structure
- `docs/`: `specs/pointer-drag.md`, `plans/2026-12-17_pointer-drag.md`, `tasks/pointer-drag.md`, `specs/board-ux.md`, `PROJECT.md`.
- `src/61-drag.js` (mới), `src/50-board.js`.
- `styles.css`.
- `tests/mock.js`, `tests/cases.js`.
- `README.md`, `CHANGELOG.md`.

<a id="task-1"></a>
### Task 1: Nền tảng mock, tay nắm kéo và CSS
Interfaces: Consumes — `wtDraggable` tại `wtDrawNow`/`wtDrawCard`, `wtDropZone`, `wtIcon`, `createEl`, token CSS; Produces — `src/61-drag.js`, tay nắm `.wt-drag-handle`, class `has-drag-handle`, `dataset.zone`, CSS ghost/placeholder/reduced-motion, API pointer cho mock.
1. Trong `tests/mock.js`, thêm `El.setPointerCapture`/`releasePointerCapture`/`hasPointerCapture` (ghi nhận `pointerId`, không làm gì khác), `El.removeEventListener`, `window.addEventListener`/`removeEventListener`/`fire` (`fire` gán `preventDefault`/`stopPropagation`/`stopImmediatePropagation` mặc định như `El.fire`), và `document.elementFromPoint` mặc định trả `null`. Giữ nguyên các API cũ để test cũ không đỏ.
2. Trong `src/50-board.js`, thu gọn `wtDropZone(zone, target)` về một dòng gán `zone.dataset.zone = target`; gỡ listener `dragstart`/`dragover`/`dragleave`/`drop`/`dragend` và các method kéo cũ `wtDraggable`/`wtDropLine`/`wtClearDrop` khỏi lớp. Chuyển `wtCards`/`wtDropIndex` sang `src/61-drag.js`; cập nhật `wtCards` để bỏ qua `[hidden]`. Trong `wtDrawNow`, tạo `.wt-now-title` trước lời gọi `wtDraggable` để tay nắm chèn được vào tiêu đề.
3. Tạo `src/61-drag.js` với `wtMixin(WashiBoard, { wtDraggable(el, key, from) {...} })` ở dạng nền tảng: tạo button `.wt-drag-handle` với `wtIcon(el, 'grip-vertical', 'menu')`, `aria-label="Kéo để chuyển việc"`, `tabindex="-1"`, kiểu button; thêm `has-drag-handle` vào thẻ; chèn vào `.wt-now-title` nếu thẻ có class `wt-card-now`, ngược lại chèn làm con đầu. Không gán `draggable` và không gắn listener HTML5; logic pointer thuộc Task 2.
4. Trong `styles.css`, thay rule `.wt .wt-card[draggable='true'] { cursor: grab; }` bằng `.wt .wt-card.has-drag-handle` (giữ `cursor: pointer` cho `button`/`a` bên trong thẻ), thay rule `.wt-drop-line` cũ bằng `.wt-drop-placeholder`, thêm rule `.wt-drag-handle` (desktop gọn, `touch-action:none`, `user-select:none`), `.wt-row.has-drag-handle` với cột đầu `auto`, `.wt-card-now .wt-now-title .wt-drag-handle`, `.wt-drag-ghost`, `.wt-drop-placeholder` (transition dùng `--wt-dur-fast`/`--wt-dur`/`--wt-ease-out`), dark mode, `@media (max-width:600px)` và `@media (pointer:coarse)` cho 40×40px, cùng rule reduced-motion riêng cho ghost/placeholder.
5. Thêm case nền tảng trong `tests/cases.js`: thẻ `wt-card-now` và `wt-card.wt-row` có `.wt-drag-handle` và `has-drag-handle`, dòng `Đã xong` không có; tay nắm có nhãn tiếng Việt (qua `aria-label` hoặc `aria-labelledby` do `wtQuietTips` chuyển đổi); thẻ không còn `draggable="true"`; CSS guard cho `touch-action:none`, vùng 40px ở cả hai media, `pointer-events:none` của ghost và transition/`transition: none` của placeholder.
6. Chạy `python3 build.py --test && node tests/.bundle.js` — `0 lỗi`; case kéo bước HTML5 hiện có vẫn xanh.

<a id="task-2"></a>
### Task 2: Kéo chuột/bút, ghost, placeholder, thả và hủy
Interfaces: Consumes — `this.drag`, `wtMove`, `wtFromOf`, `wtCards`/`wtDropIndex`, `dataset.zone`, `document.elementFromPoint`, `setPointerCapture`, `wtCommit`/Journal; Produces — state machine pointer drag, ghost, hit-test, placeholder, thả/hủy, chặn click sau kéo.
1. Hoàn thiện `wtDraggable` trong `src/61-drag.js`: `pointerdown` bỏ qua khi `this.drag` hoặc `this.wtDragPending` đang có, `e.button !== 0` hoặc `e.isPrimary === false`; xác định `handle = target.closest('.wt-drag-handle')`; nếu `pointerType === 'touch'` và không phải handle thì return; nếu không phải handle mà `target` khớp một trong các selector loại trừ (`button`, `a`, `input`, `textarea`, `select`, `[contenteditable]`, `.wt-title`, `.wt-steps`, `.wt-actions`, `.wt-check`, `.wt-lane-move`, `.wt-more`, `.wt-id`) thì return; nếu thẻ đang chứa `.wt-inline`/`input`/`textarea`/`[contenteditable]` thì return. Không `preventDefault()` ở `pointerdown`. Ghi `this.wtDragPending = { key, from, el, pointerId, startX, startY, pointerType }` và gắn listener `pointermove`/`pointerup`/`pointercancel`/`blur`/`keydown` trên `window`, `lostpointercapture` trên `el`.
2. Viết `wtDragMove(e)`: bỏ qua nếu `pointerId` khác; tính `dx`/`dy` từ điểm bắt đầu; nếu `Math.hypot(dx, dy) < 6` thì return; nếu `el` không còn trong `this.contentEl` thì hủy kéo (cả khi đang active). Khi vừa vượt ngưỡng, chuyển `wtDragPending` thành `this.drag` (`active: true`), đặt `wtDragPending = null`, thêm `.is-dragging` vào `el` và `contentEl`, tạo ghost `.wt-drag-ghost` với `aria-hidden="true"`, text là title/id, width/height theo `el.getBoundingClientRect()`, offset từ điểm grabs, gọi `setPointerCapture` trong `try/catch`, bật `this.wtSuppressClick` và thêm listener click capture. Sau khi kích hoạt, nếu `e.cancelable` thì `e.preventDefault()` trên `pointermove` để không bôi đen chữ; cập nhật ghost bằng `translate3d(x - offX, y - offY, 0)`; gọi `wtDragOver`.
3. Viết `wtDragHit(x, y)`: dùng `document.elementFromPoint` nếu có, `.closest('[data-zone]')`; nếu API không có hoặc trả `null` thì quét `this.contentEl.querySelectorAll('[data-zone]')` và lấy zone có rect chứa điểm; nếu trả phần tử ngoài mọi zone thì coi như không có zone. Viết `wtDragOver`: không có zone thì bỏ `.is-over` cũ và placeholder; đổi zone thì bỏ `.is-over` cũ, thêm `.is-over` mới; với `now`/`done` chỉ bỏ placeholder; với `today`/3 làn backlog tính `wtDropIndex(zoneEl, y)` rồi gọi `wtDropPlaceholder(zoneEl, index)`. `wtDropPlaceholder` tạo/di chuyển `<li class="wt-drop-placeholder" aria-hidden="true">`, thêm `is-settled` ngay khi `reduceMotion()` hoặc qua `requestAnimationFrame` khi không reduce.
4. Viết `wtDragUp(e)`: nếu chỉ có `wtDragPending` (chưa `active`) thì dọn drag chờ như click thường; nếu `this.drag` đang active thì hit-test lại tại điểm thả, chụp `target`/`index`; nếu không có zone đích thì hủy như thả ngoài vùng. Nếu có zone thì gọi `wtDragCleanup` (gỡ listener pointer/keyboard/lost, `releasePointerCapture` trong `try/catch`, bỏ `.is-dragging`, `wtClearDrop`, `this.drag = null`, `this.wtDragPending = null`; giữ listener click capture tới `setTimeout(0)` để ăn đúng click kế tiếp, rồi gỡ listener và tắt `wtSuppressClick` nếu không có click), rồi `wtMove(key, from, target, index)`; nếu `this.pending` thì `this.pending = false; this.wtRender()`. Viết `wtDragCancel` cho `pointercancel`/`Escape`/`lostpointercapture`/`blur`: dọn UI, xóa cả `this.drag` và `this.wtDragPending`, không gọi `wtMove`, render nếu `pending`. Viết `wtClearDrop` dọn placeholder/`.wt-drop-line`/ghost/`.is-over`/`.is-dragging`.
5. Thêm case trong `tests/cases.js`: (a) chuột kéo `TASK-002` từ `today`/làn sang làn khác qua rect + `elementFromPoint`, kiểm ghost/`.is-dragging`/`.is-over`/placeholder, model + lane + status file đổi, `undo()` khôi phục, UI dọn sạch; (b) sắp thứ tự trong cùng một làn theo placeholder trước/sau thẻ khác; (c) thả vào `now` và `done` giữ ngữ nghĩa cũ (giới hạn Hôm nay 3, `wtComplete`, hoàn tác); (d) hủy bằng `pointercancel` và `Escape` không đổi dữ liệu, dọn UI; (e) `pointerdown` trên `.wt-check`/`.wt-lane-move`/`.wt-more`/`.wt-id`/`.wt-title`/input không đặt `wtDragPending`/`this.drag`, click nút vẫn chạy.
6. Chạy `python3 build.py --test && node tests/.bundle.js` — `0 lỗi`.

<a id="task-3"></a>
### Task 3: Cảm ứng, màn hẹp, reduced-motion và bảo vệ hành vi cũ
Interfaces: Consumes — `pointerType`, `window.innerWidth`, `reduceMotion`, CSS media; Produces — kéo cảm ứng từ tay nắm, hoạt động ở 390px, nhánh reduced-motion, regression guard.
1. Kiểm tra và hoàn thiện nhánh cảm ứng: `pointerdown` với `pointerType: 'touch'` trên thân thẻ không đặt `this.drag`; trên `.wt-drag-handle` thì đặt và kéo được như chuột. Tay nắm có `touch-action:none`; không thêm `touch-action:none` cho cả thẻ. Bỏ mọi điều kiện `window.innerWidth <= 600` trong đường kéo; kéo phải hoạt động khi `window.innerWidth = 390`.
2. Hoàn thiện reduced-motion: khi `reduceMotion()` true, không thêm class/transition/rotation cho ghost, placeholder nhận `is-settled` ngay; khi false, giữ transition token và thêm `is-settled` qua `requestAnimationFrame` nếu có. Ghost chỉ dịch bằng `translate3d`, không xoay.
3. Thêm case trong `tests/cases.js`: (a) cảm ứng trên thân thẻ không kéo, trên tay nắm kéo được và đổi làn ở `window.innerWidth = 390`; (b) CSS guard `.wt-drag-handle` có `touch-action:none`, vùng ≥40px trong `@media (max-width:600px)` và `@media (pointer:coarse)`, ghost có `pointer-events:none`, placeholder dùng token `--wt-dur`/`--wt-ease-out`, rule reduced-motion riêng tắt transition/animation; (c) chạy lại nguyên vẹn case kéo bước HTML5, Alt+↑/↓, nút chuyển làn, lọc Backlog, `content-visibility`.
4. Chạy `python3 build.py --test && node tests/.bundle.js` — `0 lỗi`.

<a id="task-4"></a>
### Task 4: Tài liệu
Interfaces: Consumes — `docs/PROJECT.md`, `docs/specs/pointer-drag.md`, `docs/specs/board-ux.md`, `docs/tasks/pointer-drag.md`, `README.md`, `CHANGELOG.md`; Produces — tài liệu khớp hành vi pointer drag.
1. Cập nhật `README.md` (mục bảng/kéo thả) và `CHANGELOG.md` (mục **Unreleased → Added**) mô tả kéo thẻ bằng pointer events cho chuột/cảm ứng, tay nắm kéo, ghost/placeholder, reduced-motion, và việc nút *Chuyển làn* vẫn là fallback.
2. Cập nhật `docs/PROJECT.md`: hai hàng Features ý 9 và ý 10 chuyển `in progress` → `done`, cột Stopped at để trống hoặc ghi xong, cập nhật `Run & verify` với số kiểm tra thực tế sau khi chạy suite, thêm `src/61-drag.js` vào Module map (kéo thả pointer, hit-test, placeholder), cập nhật mục *Next* sang bước kế tiếp; tick toàn bộ acceptance criteria của spec/task; cập nhật `docs/tasks/pointer-drag.md` `Stopped at:`.
3. Cập nhật `docs/specs/board-ux.md`: sửa Use case 5, mục *Out of scope* và acceptance criterion đang ghi "nút chuyển làn thay kéo thả"/"không hỗ trợ kéo thả cảm ứng" thành đúng hành vi mới (tay nắm kéo + nút chuyển làn fallback, kéo cảm ứng hoạt động); đặt `updated: 2026-12-17`; không xoá các ghi chú lịch sử khác.
4. Chạy `python3 build.py --test && node tests/.bundle.js` — `0 lỗi`; chạy `bash scripts/check-docs.sh docs/specs/pointer-drag.md docs/plans/2026-12-17_pointer-drag.md docs/tasks/pointer-drag.md docs/PROJECT.md docs/specs/board-ux.md README.md CHANGELOG.md` — không FAIL.
