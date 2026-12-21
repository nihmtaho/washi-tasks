---
title: Kế hoạch hoạt cảnh kéo thả dạng thẻ đầy đủ
updated: 2026-12-21
spec: ../specs/drag-card-preview.md
---
# Kế hoạch hoạt cảnh kéo thả dạng thẻ đầy đủ

## Goal
Khi kéo một task, ghost và placeholder phải trông như chính thẻ task đó (mã, tiêu đề, chip, khung thẻ) theo bản tham chiếu Image #2, thay cho ô chữ chỉ có tiêu đề.

## Architecture
- `src/61-drag.js`: thêm `wtCardPreview(key, from)` trả về một phần tử `.wt-card-preview` tĩnh, dựng đúng cấu trúc thẻ hiện tại: tay nắm `.wt-drag-handle` (span/button `tabindex=-1`), `.wt-check`, `.wt-row-main` chứa `.wt-row-title` (`.wt-id` + `.wt-title` qua `wtRich`) và `.wt-meta` (chip gấp/hạn/bước), nút `.wt-more` `⋯`. Với `from === 'now'`, dùng cấu trúc `.wt-now-preview` / `.wt-now-title`. Không đặt class `.wt-card`, không đặt `data-key`, không gắn listener.
- `wtDragBegin`: tạo `.wt-drag-ghost` rồi gắn preview vào; vẫn đặt width/height theo rect thẻ gốc, `aria-hidden`, transform `translate3d`.
- `wtDropPlaceholder`: tạo `<li class="wt-drop-placeholder" aria-hidden="true">` rồi gắn preview; bỏ markup chữ `.wt-drop-ph-*`, giữ `--wt-drop-h` theo rect thẻ gốc, `is-settled`, FLIP và dọn placeholder.
- `styles.css`: thêm `.wt-card-preview` khung thẻ bo góc 6px, nền `--wt-paper-hi`, viền `--wt-rule`, padding gọn, lưới giống thẻ thật; `.wt-drag-ghost` bọc preview với viền đồng + bóng nổi + xoay nhẹ; `.wt-drop-placeholder` bọc preview mờ (~.38), height `var(--wt-drop-h)`, `pointer-events:none`; zone `.is-over` bo góc nhẹ; giữ rule reduced-motion.
- `tests/cases.js`: thêm/cập nhật case kiểm ghost/placeholder có preview đầy đủ và không lộ thẻ giả cho `wtCards`, kiểm CSS mới, giữ toàn bộ case kéo thả hiện có.

## Tech Stack
JavaScript thuần trong `src/`, CSS viết tay trong `styles.css`, test Node mock Obsidian; không thêm dependency.

## Spec
[Spec hoạt cảnh kéo thả dạng thẻ đầy đủ](../specs/drag-card-preview.md)

## Global Constraints
- Theo `docs/CONSTRAINTS.md`: suite in `0 lỗi`, không bỏ case cũ, không đổi markdown/trạng thái/callout, giữ `wtMove`/Journal/undo.
- Không sửa `src/20-markdown.js`, không đổi kiểu thẻ thường trên bảng, không thêm npm/bundler.
- Mọi thành viên mới trên lớp Obsidian bắt đầu bằng `wt`; giao diện tiếng Việt.

## Review Focus
- Preview không được có class `.wt-card` hoặc `data-key` để `wtCards`, bộ lọc Backlog và kéo thả không nhận nhầm; preview phải có `pointer-events:none`/`tabindex=-1`.
- Ghost vẫn là `.wt-drag-ghost` ở `contentEl`, có `aria-hidden="true"`, width/height theo rect và `translate3d`; placeholder vẫn là `<li class="wt-drop-placeholder">` con trực tiếp của `.wt-zone`.
- Placeholder giữ chiều cao `--wt-drop-h`, `is-settled`, FLIP khi đổi chỗ và được dọn sạch khi hủy/thả; reduced-motion không chạy FLIP/hạ cánh.
- Nội dung preview khớp thẻ thật: mã, tiêu đề (markdown inline qua `wtRich`), chip gấp/hạn/bước, `⋯`; task không tiêu đề/mất task vẫn không lỗi.

## File Structure
- `docs/`: `specs/drag-card-preview.md`, `plans/2026-12-21_drag-card-preview.md`, `tasks/drag-card-preview.md`, `PROJECT.md`, `specs/pointer-drag.md`, `README.md`, `CHANGELOG.md`.
- `src/61-drag.js`, `styles.css`, `tests/cases.js`.

<a id="task-1"></a>
### Task 1: Dựng bản xem trước thẻ và gắn vào ghost/placeholder
Interfaces: Consumes — `this.model`, `this.info`, `this.wtRich`, `wtIcon`, `dueText`, `laneOf`, `this.drag`; Produces — `wtCardPreview`, `wtPreviewTitle`, `wtPreviewChips`, ghost/placeholder chứa preview.
1. Trong `src/61-drag.js`, viết `wtPreviewTitle(parent, title)` dùng `wtRich` (fallback `Chưa có tên`) và `wtPreviewChips(parent, t, from)` tạo `.wt-meta` với chip gấp, hạn (`wt-chip wt-due`, thêm `is-late`), và đếm bước (bỏ qua khi `from === 'now'`).
2. Viết `wtCardPreview(key, from)`: thẻ thường là `.wt-card-preview.wt-row.has-drag-handle` với `.wt-drag-handle`, `.wt-check`, `.wt-row-main` (`.wt-row-title` gồm `.wt-id` + `.wt-title`, `.wt-meta`) và `.wt-more`; thẻ `from === 'now'` dùng `.wt-now-preview`/`.wt-now-title`; tất cả nút `tabindex="-1"`, `aria-hidden="true"`, không có `.wt-card`/`data-key`.
3. Trong `wtDragBegin`, tạo `.wt-drag-ghost` rồi gắn `wtCardPreview(p.key, p.from)` vào; giữ width/height, transform, click blocker và pointer capture.
4. Trong `wtDropPlaceholder`, khi tạo placeholder mới thì gắn `wtCardPreview(this.drag.key, this.drag.from)`; bỏ ba span `.wt-drop-ph-*` và logic cập nhật title cũ; giữ `--wt-drop-h`, `is-settled`, trả về `moved`.
5. Chạy `python3 build.py --test && node tests/.bundle.js` — các case cũ vẫn phải xanh (case CSS sẽ được cập nhật ở T2).

<a id="task-2"></a>
### Task 2: Style thẻ preview, ghost, placeholder mờ và cập nhật test
Interfaces: Consumes — CSS kéo thả hiện có; Produces — giao diện giống thẻ mờ TASK-204 trong ảnh tham chiếu.
1. Trong `styles.css`, thêm `.wt .wt-card-preview` với khung thẻ bo góc 6px, nền `--wt-paper-hi`, viền `--wt-rule`, padding gọn, lưới `auto 1.4rem minmax(0,1fr) auto`, `pointer-events:none`; style `.wt-now-preview` dạng khối; override border/padding/margin của `.wt-row` khi dùng chung class.
2. Sửa `.wt-drag-ghost`: bỏ padding/nền/chữ đơn, chỉ giữ khung nổi (fixed, width/height, bóng, viền đồng trên preview, xoay nhẹ, transition, pointer-events none); preview bên trong có viền đồng + bóng.
3. Sửa `.wt-drop-placeholder`: bỏ outline dashed/chữ/padding ngang; height 0 → `var(--wt-drop-h)`, opacity 0 → `.38`, `pointer-events:none`, bo góc; preview bên trong có khung thẻ viền `--wt-rule`, không bóng; xoá rule `.wt-drop-ph-*`; thêm bo góc cho `.wt-zone.is-over` khi kéo.
4. Giữ/kiểm rule reduced-motion cho ghost, placeholder, hạ cánh; không phá CSS thẻ thường.
5. Cập nhật case `CSS kéo thả` (bỏ kỳ vọng outline dashed/chữ placeholder, kiểm `.wt-card-preview`, placeholder mờ bo góc, ghost chứa preview) và case `placeholder hiện tên...` để kiểm preview có mã/tiêu đề/chip trong ghost và placeholder, không có `.wt-drop-ph-*`, không lọt `.wt-card`; giữ kiểm FLIP/hạ cánh/reduced-motion.
6. Chạy `python3 build.py --test && node tests/.bundle.js` — `0 lỗi`.

<a id="task-3"></a>
### Task 3: Tài liệu và đối chiếu ảnh tham chiếu
Interfaces: Consumes — tài liệu dự án; Produces — mô tả khớp hành vi, ghi chú cập nhật.
1. Ghi chú cập nhật ở đầu `docs/specs/pointer-drag.md` trỏ sang `drag-card-preview.md`; cập nhật `README.md` mục Kéo thả thẻ và `CHANGELOG.md` mục Unreleased.
2. Cập nhật `docs/PROJECT.md`: thêm hàng Features cho hoạt cảnh thẻ preview, cập nhật Module map `src/61-drag.js`/`styles.css`, cập nhật `Run & verify` với số kiểm tra thực tế; tick acceptance criteria của spec/task, cập nhật `Stopped at`.
3. Cập nhật `bible.md` ghi nhận phản hồi/taste và quyết định mới.
4. Đối chiếu ảnh: dựng preview HTML tạm (ngoài repo) dùng `styles.css` + DOM thẻ/ghost/placeholder để chụp và so với Image #2; sửa khác biệt về khung thẻ, khoảng cách, chip, độ mờ rồi lặp lại.
5. Chạy `python3 build.py --test && node tests/.bundle.js` — `0 lỗi`; `bash scripts/check-docs.sh docs/specs/drag-card-preview.md docs/plans/2026-12-21_drag-card-preview.md docs/tasks/drag-card-preview.md docs/PROJECT.md docs/specs/pointer-drag.md README.md CHANGELOG.md` — không FAIL.
