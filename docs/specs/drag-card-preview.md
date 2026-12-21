---
title: Hoạt cảnh kéo thả dạng thẻ đầy đủ
updated: 2026-12-21
---
# Hoạt cảnh kéo thả dạng thẻ đầy đủ

## Problem
Người dùng so sánh bản `0.21.1-beta` với bản demo tham chiếu (thẻ TASK-204 mờ trong làn) và báo: "that task moving need look like image 2". Hiện khi kéo một task, ghost chỉ là ô chữ trắng chứa tiêu đề, còn placeholder trong làn đích chỉ là một ô có chữ "thả vào đây"; người dùng không thấy mã task, chip hạn/bước hay hình dạng thẻ thật ở vị trí sắp thả.

## Use cases
1. Kéo một thẻ trong làn Backlog/Hôm nay: bóng kéo (`.wt-drag-ghost`) là bản xem trước đầy đủ của chính thẻ đó — tay nắm, vòng tick, mã task, tiêu đề, chip hạn/bước/gấp, nút `⋯` — có khung thẻ bo góc, viền đồng và bóng nổi, thay cho ô chữ chỉ có tiêu đề.
2. Khi rê vào làn có thứ tự: placeholder (`.wt-drop-placeholder`) là bản xem trước đầy đủ của thẻ đang kéo nhưng mờ (opacity khoảng 0.38), cùng chiều cao với thẻ gốc, nằm đúng vị trí sắp thả; không còn chữ "thả vào đây" hay ô gạch chéo rỗng.
3. Khi placeholder đổi chỗ, các thẻ lân cận vẫn trượt bằng FLIP; thả xong thẻ mới vẫn có phản hồi hạ cánh; `prefers-reduced-motion` tắt FLIP/hạ cánh nhưng vẫn thả đúng vị trí.
4. Thả vào *Làm ngay* / *Đã xong* vẫn chỉ làm sáng vùng đích (không chèn placeholder), và kéo bằng cảm ứng từ tay nắm vẫn hoạt động như trước.
5. Bản xem trước không nhận focus/click, không bị `wtCards`, bộ lọc, hay kéo thả nhận nhầm là thẻ thật (không có class `.wt-card`/`data-key`).

## Structure
- `src/61-drag.js`: thêm `wtCardPreview(key, from)` dựng bản tĩnh của thẻ bằng `createEl`, `wtIcon`, `wtRich` và các chip giống `wtDrawChips` (không gắn sự kiện, nút có `tabindex="-1"`); `wtDragBegin` đặt preview vào `.wt-drag-ghost`; `wtDropPlaceholder` đặt preview vào `.wt-drop-placeholder`, bỏ `.wt-drop-ph-mark`/`.wt-drop-ph-title`/`.wt-drop-ph-hint`; giữ `--wt-drop-h`, `is-settled`, FLIP và dọn trạng thái.
- `styles.css`: thêm `.wt-card-preview` (khung thẻ bo góc, nền giấy, viền mảnh, padding, lưới giống thẻ thật), `.wt-drag-ghost` chỉ là khung nổi bọc preview (viền đồng, bóng, xoay nhẹ như cũ), `.wt-drop-placeholder` cao theo `--wt-drop-h`, mờ ~0.38 và không còn outline gạch chéo/chữ; giữ rule reduced-motion cho ghost/placeholder/hạ cánh; bo góc nhẹ cho zone `.is-over` khi kéo.
- `tests/cases.js`: cập nhật case CSS kéo thả và case placeholder/FLIP/hạ cánh để kiểm preview đầy đủ (mã, tiêu đề, chip) trong cả ghost và placeholder, kích thước/chiều cao, không còn `.wt-drop-ph-*`, không có `.wt-card` lồng nhau; giữ các case hủy/thả/now/done/cảm ứng.
- `docs/specs/pointer-drag.md`: ghi chú cập nhật rằng phần hiển thị ghost/placeholder nay theo spec này; các hành vi pointer khác giữ nguyên.

## Code style
Theo `src/61-drag.js` và `src/50-board.js`: JavaScript thuần, dựng DOM bằng `createEl`/`createDiv`, class `wt-*`, icon qua `wtIcon`, nội dung markdown qua `wtRich`, chữ tiếng Việt, không thêm dependency/bundler. Không đổi `src/20-markdown.js`.

## Test plan
- `python3 build.py --test && node tests/.bundle.js` phải in `... kiểm tra đạt, 0 lỗi`.
- Case mới/cập nhật: ghost có `.wt-card-preview`, `.wt-id`, `.wt-title`, `.wt-meta`/chip, `aria-hidden="true"`, kích thước theo rect thẻ gốc; placeholder có cùng preview mờ, đúng `--wt-drop-h`, không chứa `.wt-drop-ph-title`/`.wt-drop-ph-hint`; preview không dùng class `.wt-card` và không có `data-key`; `wtCards` vẫn chỉ trả thẻ thật; FLIP/hạ cánh/reduced-motion và các case kéo thả cũ vẫn xanh.
- Fail paths: ghost/placeholder thiếu mã hoặc chip; clone bị `wtCards`/lọc nhận nhầm; placeholder mất `pointer-events:none`; thả vào now/done bị chèn placeholder; reduced-motion vẫn chạy FLIP.
- `bash scripts/check-docs.sh docs/specs/drag-card-preview.md docs/plans/2026-12-21_drag-card-preview.md docs/tasks/drag-card-preview.md docs/PROJECT.md docs/specs/pointer-drag.md` không FAIL.

## Out of scope
- Không đổi kiểu thẻ thường trên bảng (vẫn là hàng phẳng gọn của bản ADHD; không khôi phục tag/type chip trên thẻ tĩnh).
- Không đổi ngữ nghĩa `wtMove`, giới hạn Hôm nay 3, Journal/undo, phím tắt hay ô thêm task.
- Không thêm thư viện animation; chỉ CSS và Web Animations API có sẵn.

## Acceptance criteria
- [x] Ghost kéo thả hiển thị bản xem trước đầy đủ của thẻ (tay nắm, tick, mã, tiêu đề, chip, `⋯`), có khung thẻ nổi và giữ `aria-hidden`, `pointer-events:none`.
- [x] Placeholder trong làn đích hiển thị bản xem trước mờ của chính thẻ đang kéo, cao theo thẻ gốc, đúng vị trí; không còn chữ "thả vào đây" hay ô gạch chéo rỗng.
- [x] Preview không bị `wtCards`/bộ lọc nhận nhầm là thẻ thật; FLIP, hạ cánh, reduced-motion, now/done và kéo cảm ứng vẫn đúng.
- [x] Suite in `0 lỗi`; docs check không FAIL.
