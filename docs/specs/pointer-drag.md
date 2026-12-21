---
title: Kéo thả thẻ bằng pointer events
updated: 2026-12-21
---
# Kéo thả thẻ bằng pointer events

> Cập nhật 2026-12-21: phần hiển thị ghost/placeholder chuyển sang bản xem trước đầy đủ của thẻ theo [drag-card-preview](drag-card-preview.md); hành vi pointer, hit-test, thả và hủy giữ nguyên.

## Problem
Kéo thả thẻ trên bảng đang dùng HTML5 Drag and Drop: `wtDraggable` gán `draggable="true"` rồi nghe `dragstart`/`dragend`, còn `wtDropZone` nghe `dragover`/`dragleave`/`drop`. API này không chạy trên cảm ứng, và `wtDraggable` lại return sớm khi `window.innerWidth <= 600`, nên trên mobile người dùng không kéo đổi làn được mà phải bấm nút *Chuyển làn*. Hoạt cảnh kéo thả cũng chưa có ghost/placeholder riêng: chỉ có vạch `.wt-drop-line`, chưa có vùng đích rõ và chưa tôn trọng `prefers-reduced-motion` ở lớp kéo thả. Ý 9 (kéo thả pointer events) và ý 10 (hoạt cảnh kéo thả) của lộ trình được gộp thành một feature để thay cơ chế và hoạt cảnh trong cùng một lần sửa, tránh làm hai lần rồi phải chỉnh lại test.

## Use cases
1. Kéo bằng chuột hoặc bút từ thân thẻ (trừ các control tương tác) sau khi di chuyển quá 6px: ghost nổi theo con trỏ, làn đích sáng `.is-over`, placeholder hiện đúng vị trí sắp thứ tự; thả thì `wtMove` chuyển làn/Hôm nay/Làm ngay/Đã xong, đồng bộ status, ghi Journal và hoàn tác được như trước. Khi đang lọc/thu gọn, chỉ số thả được quy đổi sang mảng model nên thẻ đang ẩn không làm lệch thứ tự.
2. Kéo bằng ngón trên mobile: chỉ bắt đầu từ tay nắm `.wt-drag-handle` để không cướp cuộn trang; kéo đổi được làn ở mọi bề rộng, kể cả 390px. Nút *Chuyển làn* vẫn giữ làm phương án dự phòng.
3. Thả vào `now` hoặc `done` giữ đúng ngữ nghĩa cũ: `now` chỉ giữ một việc và đẩy việc cũ xuống Hôm nay nếu còn chỗ; `done` gọi `wtComplete` (lưu trữ file nếu cài đặt bật). Hôm nay vẫn tối đa 3 việc.
4. Hủy kéo bằng `pointercancel`, `Escape`, `lostpointercapture` hoặc mất focus cửa sổ: không gọi `wtMove`, không đổi dữ liệu, dọn sạch ghost/placeholder/`.is-over`.
5. Bấm vào `.wt-check`, `.wt-lane-move`, `.wt-more`, `.wt-id`, `.wt-title` hay ô nhập inline không bắt đầu kéo; click của các control đó vẫn chạy đúng. Click kế tiếp ngay sau một lần kéo thật bị chặn để không mở nhầm sửa inline/đóng dấu xong.
6. Khi `prefers-reduced-motion: reduce`: ghost không xoay/transition, placeholder không chuyển động, nhưng vị trí thả và dữ liệu vẫn đúng.

## Structure
- `src/61-drag.js` (file mới, nạp giữa `src/60-ui.js` và `src/70-modal.js`, toàn bộ khai báo top-level): chứa `wtMixin(WashiBoard, {...})` với logic pointer drag. Các thành viên mới đều bắt đầu bằng `wt`: `wtDraggable`, `wtDragListen`, `wtDragMove`, `wtDragOver`, `wtDragUp`, `wtDragCancel`, `wtDragCleanup`, `wtDragHit`, `wtDropPlaceholder`, `wtClearPlaceholder`, `wtClearDrop`, `wtRenderIfPending`, cùng `wtCards`/`wtDropIndex`/`wtDragModelIndex` chuyển từ `src/50-board.js`. `wtDragModelIndex` quy đổi chỉ số trong danh sách thẻ hiện sang chỉ số trong `model.today` hoặc `model.lanes[target]` sau khi loại key đang kéo, dựa vào thẻ hiện tại vị trí thả (hoặc thẻ hiện cuối +1 khi thả cuối; không có thẻ hiện thì `full.length`/0). `wtDraggable` tạo tay nắm `.wt-drag-handle` (button, icon `grip-vertical` với fallback `menu`, `aria-label` tiếng Việt, `tabindex="-1"`, `touch-action:none` qua CSS), thêm class `has-drag-handle` cho thẻ và gắn `pointerdown`; với `.wt-card-now` tay nắm nằm trong `.wt-now-title` để không vỡ bố cục.
- `src/50-board.js`: `wtDropZone(zone, target)` chỉ còn gán `zone.dataset.zone = target` để hit-test, giữ nguyên class zone sẵn có (`wt-zone` hoặc `wt-done`); bỏ toàn bộ listener HTML5 `dragstart`/`dragover`/`drop`/`dragend` và các method kéo cũ khỏi thẻ bảng. `wtDrawNow` tạo `.wt-now-title` trước khi gọi `wtDraggable` để tay nắm chèn đúng chỗ. `wtMove` giữ nguyên từng dòng ngữ nghĩa now/today/3 làn backlog/done, giới hạn Hôm nay 3, đồng bộ status, Journal/undo.
- Pointer flow: `pointerdown` không gọi `preventDefault()` để giữ focus/click; ghi nhận drag chờ trong `this.wtDragPending = { key, from, el, pointerId, startX, startY, pointerType }` và gắn listener. Sau ngưỡng 6px mới kích hoạt: chuyển sang `this.drag = { ...wtDragPending, active: true, target: null, zoneEl: null, index: null, ghost: null, rect: null, offset: null }`, đặt `wtDragPending = null`, thêm `.is-dragging` lên thẻ và `contentEl`, tạo ghost `.wt-drag-ghost` (`aria-hidden="true"`, `pointer-events:none`, `translate3d(x,y,0)`, kích thước theo `getBoundingClientRect()` của thẻ gốc), gọi `setPointerCapture` trong `try/catch` và bật cờ `wtSuppressClick`. Nếu thẻ rời DOM giữa chừng thì hủy kéo. Nghe `pointermove`/`pointerup`/`pointercancel`/`blur`/`keydown` trên `window`, `lostpointercapture` trên thẻ.
- Hit-test: `document.elementFromPoint(clientX, clientY)` rồi `.closest('[data-zone]')`; nếu API không có hoặc trả `null` thì quét rect các `[data-zone]` trong `contentEl`; nếu trả phần tử ngoài mọi zone thì coi như không có zone. Đổi zone thì bỏ `.is-over` zone cũ, thêm `.is-over` zone mới; không còn zone nào thì bỏ `.is-over` cũ và placeholder. Với `today` và 3 làn backlog chèn `<li class="wt-drop-placeholder" aria-hidden="true">` theo `wtDropIndex` (bỏ qua thẻ `.is-dragging`, `[hidden]`, placeholder); `now`/`done` chỉ outline, không chèn placeholder.
- Thả: chụp `target`/`visibleIndex` khi zone còn trong DOM, quy đổi `visibleIndex` bằng `wtDragModelIndex` cho `today`/backlog (now/done không cần index), dọn UI, đặt `this.drag = null` và `this.wtDragPending = null`, rồi gọi `wtMove(key, from, target, index)`; nếu thả ngoài mọi zone thì hủy, không gọi `wtMove`; nếu `this.pending` thì render. Hủy: dọn UI, xóa cả hai trạng thái và render nếu `pending`, không gọi `wtMove`. `wtDragCleanup` gỡ listener pointer/keyboard/lost, còn listener chặn click được giữ tới `setTimeout(0)` để ăn đúng click kế tiếp. `wtClearDrop()` dọn cả placeholder/ghost/`.is-over`/`.is-dragging`.
- `styles.css`: thay rule cursor `[draggable='true']` bằng `.has-drag-handle`; thay rule `.wt-drop-line` cũ bằng `.wt-drop-placeholder` (outline đồng, transition dùng `--wt-dur-fast`/`--wt-dur`/`--wt-ease-out`); thêm `.wt-drag-handle` (desktop gọn, `touch-action:none`), `.wt-drag-ghost`, dark mode, vùng chạm ≥40×40px trong `@media (max-width:600px)` và `@media (pointer:coarse)`, cùng rule reduced-motion riêng cho ghost/placeholder. `wtClearDrop` vẫn dọn `.wt-drop-line` nếu DOM cũ còn sót.
- `tests/mock.js`: thêm `setPointerCapture`/`releasePointerCapture`/`hasPointerCapture` (no-op/ghi nhận), `document.elementFromPoint` mặc định trả `null` (test override), event listener cho `window` và `removeEventListener` cho `El` nếu code cần; không làm đỏ test cũ.
- `tests/cases.js`: thêm các case kéo chuột, sắp thứ tự, now/done, hủy, control, cảm ứng, CSS guard; giữ nguyên case kéo bước HTML5 và các case Alt+↑/↓, nút chuyển làn, lọc Backlog, `content-visibility`.
- `docs/specs/board-ux.md`: sửa các câu cũ ghi "không hỗ trợ kéo thả cảm ứng / nút chuyển làn thay kéo thả" cho đúng hành vi mới; không đụng lịch sử khác.

## Code style
Theo `src/50-board.js` quanh `wtMove`/`wtDrawCard` và `src/60-ui.js`: UI qua `createEl`/`wtIcon`, chữ tiếng Việt, thành viên mới trên `WashiBoard` mang tiền tố `wt`, không thêm dependency, không `innerHTML`. Dùng `reduceMotion()` có sẵn trong `src/20-markdown.js` cho nhánh JS; CSS dùng token `--wt-dur-fast`, `--wt-dur`, `--wt-ease-out` và giữ rule reduced-motion toàn cục.

## Test plan
- `python3 build.py --test && node tests/.bundle.js` — in `... kiểm tra đạt, 0 lỗi`.
- Case mới phải đỏ khi: kéo chuột không đổi làn/status hoặc không ghi Journal; ghost/placeholder/`.is-over` thiếu hoặc không dọn; sắp thứ tự sai; thả `now`/`done` sai ngữ nghĩa; `pointercancel`/`Escape` vẫn đổi dữ liệu; control bắt đầu kéo hoặc click bị nuốt; cảm ứng kéo từ thân thẻ hoặc không kéo được ở 390px; CSS thiếu `touch-action:none`/40px/reduced-motion.
- Chạy lại các case cũ `các bước: kéo thả trong hộp chi tiết và trên thẻ Làm ngay`, `Alt+↑/↓ chuyển làn và aria-live đọc hết giờ`, `nút chuyển làn trên thẻ và CSS màn hẹp`, `thẻ ngoài màn dùng content-visibility` — phải xanh nguyên vẹn.
- `bash scripts/check-docs.sh docs/specs/pointer-drag.md docs/plans/2026-12-17_pointer-drag.md docs/tasks/pointer-drag.md docs/PROJECT.md docs/specs/board-ux.md` — không FAIL.

## Out of scope
- Không đổi kéo thả các bước trong `src/60-ui.js` (`wtSortSteps` giữ HTML5 `dragstart`/`dragover`/`drop`) và test của nó.
- Không đổi ngữ nghĩa `wtMove`, giới hạn Hôm nay 3, trạng thái `Todo | Doing | Blocked | Done`, định dạng markdown hay 4 callout.
- Không thêm chọn nhiều thẻ, chế độ xem tuần, cài đặt mới, animation library hay dependency.
- Không bỏ nút *Chuyển làn*; nút này vẫn là fallback cho bàn phím và người không kéo được.
- Mock không có layout thật: `elementFromPoint`/rect do test gán; kiểm tra trên thiết bị thật thuộc lần chạy Obsidian thủ công, không phải test Node.
- Rủi ro: placeholder chiếm chỗ có thể làm `wtDropIndex` nhảy nếu tính lại rect liên tục — tính index trên `wtCards` đã loại thẻ đang kéo/hidden/placeholder và chỉ cập nhật khi đổi vị trí; pointer capture/`lostpointercapture` có thể khác nhau giữa Chromium và mock — mọi lời gọi capture phải bọc `try/catch`; chặn click sau kéo phải chỉ ăn đúng click kế tiếp, không nuốt click control thường.

## Acceptance criteria
- [x] Chuột/bút kéo từ thân thẻ (trừ control và đang sửa inline) sau ngưỡng 6px; cảm ứng chỉ bắt đầu từ `.wt-drag-handle`; kéo đổi làn được ở mọi bề rộng, kể cả `window.innerWidth = 390`.
- [x] Ghost `.wt-drag-ghost` có `aria-hidden="true"`, `pointer-events:none`, `translate3d(x,y,0)` và kích thước theo rect thẻ gốc; nguồn có `.is-dragging`, `contentEl` có `.is-dragging`.
- [x] Zone đích có `.is-over`; `today` và 3 làn backlog chèn `.wt-drop-placeholder` đúng vị trí theo `wtDropIndex`; `now`/`done` chỉ outline, không chèn placeholder.
- [x] Thả giữ nguyên ngữ nghĩa `wtMove`: now/today/3 làn backlog/done, giới hạn Hôm nay 3, đồng bộ status, Journal/undo, lọc Backlog (chỉ số thả quy đổi đúng khi có thẻ ẩn); thả `done` đi qua `wtComplete`.
- [x] `pointercancel`, `Escape`, `lostpointercapture`, `window blur` hủy kéo, không đổi dữ liệu, dọn ghost/placeholder/`.is-over`/`.is-dragging`; `this.drag` và `this.wtDragPending` về `null`.
- [x] `pointerdown` trên `.wt-check`, `.wt-lane-move`, `.wt-more`, `.wt-id`, `.wt-title`, input/textarea không bắt đầu kéo; click các control vẫn chạy; click kế tiếp sau kéo thật bị chặn.
- [x] `prefers-reduced-motion` tắt transition/rotation/animation của ghost/placeholder ở CSS và JS, nhưng kéo thả vẫn đúng vị trí.
- [x] Kéo bước trong `src/60-ui.js` không đổi; các case Alt+↑/↓, nút chuyển làn, lọc Backlog, `content-visibility` vẫn xanh; suite in `0 lỗi`; `check-docs.sh` sạch.
