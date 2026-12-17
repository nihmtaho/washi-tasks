---
title: Lọc toàn bảng theo tag/type/domain và thu gọn Backlog
updated: 2026-12-17
---
# Lọc toàn bảng theo tag/type/domain và thu gọn Backlog

## Problem
Ô lọc Backlog hiện chỉ tìm theo tên hoặc mã task và chỉ ẩn/hiện thẻ trong 3 làn Backlog. Người dùng cần lọc cả bảng theo tag, type và domain để tập trung vào một nhóm việc, đồng thời Backlog dài hàng trăm thẻ làm bảng nặng và khó quét. Bộ lọc và trạng thái thu gọn phải là trạng thái tạm trong phiên xem, không ghi vào file hay cài đặt.

## Use cases
1. Người dùng gõ tên/mã task, chọn tag, type hoặc domain ở thanh lọc Backlog: mọi thẻ khớp ở Làm ngay, Hôm nay và 3 làn Backlog vẫn hiện, mọi thẻ không khớp bị ẩn; các điều kiện kết hợp AND.
2. Lọc tag/type/domain không ảnh hưởng Inbox; khi có từ khoá text, các mục `.wt-inbox-item` không khớp chữ tiêu đề `.wt-title` (fallback cả mục nếu thiếu `.wt-title`) cũng bị ẩn, không khớp nhầm chữ trên nút *thành task*/*xoá*. Mục Đã xong giữ nguyên, không đọc file lưu trữ.
3. Khi có bất kỳ bộ lọc nào, `.wt-filter-summary` báo `Đang lọc: ${matched}/${total} việc` hoặc `Không có việc nào khớp bộ lọc.`; số đếm từng làn và tiêu đề Backlog phản ánh kết quả lọc.
4. Người dùng xoá text bằng Esc trong ô lọc hoặc bấm `Xoá lọc`: các điều khiển và thẻ trở lại trạng thái không lọc. State lọc còn nguyên khi bảng vẽ lại trong phiên.
5. Khi không lọc, mỗi làn Backlog chỉ hiện tối đa 12 thẻ đầu; làn dài có nút `Hiện thêm ${total - 12} việc` và đổi thành `Thu gọn` khi mở. Khi lọc, giới hạn 12 được bỏ để thấy mọi thẻ khớp, kể cả thẻ sâu trong làn.
6. `j`/`k` và kéo thả bỏ qua thẻ đang bị ẩn bởi bộ lọc hoặc thu gọn.

## Structure
- `src/50-board.js`:
  - Constructor khởi tạo `wtBacklogQuery` (text, giữ tương thích cũ), `wtFilterTag`, `wtFilterType`, `wtFilterDomain` (chuỗi rỗng = không lọc) và `wtLaneExpanded = new Set()`. Tất cả là state trên view, không ghi file/cài đặt.
  - `wtLoadInfo` thêm vào mỗi entry `info` trường `type: String(fm.type || '').trim()` và `domain` đã chuẩn hoá từ frontmatter (bỏ `[[...]]`, phần `|alias`, `normalizePath`, trim). Không sửa parser/serializer `20-markdown.js`.
  - `wtDrawBacklog` vẽ `.wt-filter-bar` gồm ô text `.wt-backlog-filter` (giữ class, placeholder, type, aria cũ), 3 `<select class="wt-input ...">` `.wt-filter-tag` (`Mọi tag`), `.wt-filter-type` (`Mọi loại`), `.wt-filter-domain` (`Mọi domain`), nút `.wt-filter-clear` (`Xoá lọc`) và dòng `.wt-filter-summary`. Options lấy từ `this.info` của các task đang hoạt động (tag bỏ `#`, type, domain; duy nhất, sắp xếp không dấu/tên); giá trị đang chọn không còn trong danh sách vẫn được thêm option để giữ state. Sự kiện `input`/`change` cập nhật state rồi gọi `this.wtFilterBacklog(sec)` ngay, không `wtRender`, để giữ focus con trỏ. Esc trong ô text xoá text, `preventDefault`/`stopPropagation` rồi lọc lại; `Xoá lọc` reset cả 4 state và value các control rồi lọc lại. `wtRender` dựng lại value/selected từ state.
  - `wtFilterBacklog(sec)` quét mọi `.wt-card[data-key]` trong `this.contentEl` (Làm ngay, Hôm nay, 3 làn Backlog). Text khớp `foldVi(id + ' ' + title)` dạng chứa; tag khớp `info.tags` (foldVi, bỏ `#`, chính xác); type khớp foldVi; domain khớp foldVi sau chuẩn hoá; các điều kiện AND. Khi text khác rỗng, lọc thêm `.wt-inbox-item` theo chữ của `.wt-title` bên trong (fallback cả mục nếu không có). Làn có việc nhưng không khớp hiện `Không có việc khớp.`; làn trống giữ hint cũ.
  - Hằng `BACKLOG_LIMIT = 12`: khi không lọc, mỗi làn Backlog chỉ hiện tối đa 12 thẻ đầu (phần còn lại `hidden = true`) trừ làn có trong `wtLaneExpanded`. Làn có hơn 12 thẻ có `li` chứa `button.wt-lane-more`: nếu chưa mở ghi `Hiện thêm ${total - 12} việc`, nếu đã mở ghi `Thu gọn`; bấm toggle tập mở rồi gọi `wtFilterBacklog(sec)` DOM-only. Khi chưa mở `.wt-count` làn là `12/${total}`; khi mở hoặc tổng ≤ 12 là `String(total)`; tiêu đề Backlog không lọc vẫn là `String(total)`. Khi có lọc, bỏ giới hạn 12, ẩn `.wt-lane-more`, `.wt-count` làn `shown/total`, tiêu đề Backlog `matched/total`. Xoá lọc trở về thu gọn trừ làn đã mở.
- `src/51-board-util.js`: `wtInfoSig` thêm `type` và `domain` để đổi metadata làm vẽ lại bảng.
- `src/61-drag.js`: `wtCards` bỏ thẻ `hidden`/`[hidden]`; `wtDragModelIndex` quy đổi `visibleIndex` sang chỉ số trong mảng model (sau khi loại key đang kéo) để thả đúng khi làn còn thẻ ẩn.
- `styles.css`: `.wt-filter-bar` (flex wrap, gap, margin-bottom, align-items), input/select gọn vừa, `.wt-filter-summary` nhỏ màu ink-soft chỉ chiếm dòng khi có nội dung, `.wt-filter-clear` dạng chip/link quiet, `.wt-lane-more` quiet canh trái có focus-visible, biến thể dark nếu cần, breakpoint ≤600px vẫn một cột và vùng chạm ≥40px, `[hidden]` vẫn ẩn.
- `tests/cases.js`: thêm case cho bộ lọc tag/type/domain, AND, không dấu/hoa thường, Inbox, summary/counts, Esc/`Xoá lọc`, state qua `wtRender`, không ghi file/cài đặt, `j`/`k` bỏ thẻ ẩn; cập nhật case 500 thẻ cho hành vi thu gọn 12 thẻ + Hiện thêm/Thu gọn.

## Code style
Theo `src/50-board.js`, `src/51-board-util.js` và `src/61-drag.js`: thành viên mới trên lớp Obsidian bắt đầu bằng `wt`, giao diện và comment tiếng Việt, dựng DOM bằng `createEl`/`createDiv`/`createSpan` (không `innerHTML`), dùng lại `foldVi`, `normalizePath`, `parseTags`, không thêm dependency; giữ trạng thái `Todo | Doing | Blocked | Done`.

## Test plan
- Chạy `python3 build.py --test && node tests/.bundle.js` — dòng cuối `... kiểm tra đạt, 0 lỗi`.
- Env mẫu có `TASK-001` và `TASK-002` khác tags/type/domain (fixture thêm qua extra file), kèm Inbox có chữ để kiểm lọc text:
  - Thanh lọc có đủ input `.wt-backlog-filter` giữ thuộc tính cũ, 3 select với option đầu rỗng và nhãn `Mọi tag`/`Mọi loại`/`Mọi domain`, options duy nhất/sắp xếp không dấu, domain đã chuẩn hoá bỏ `[[...]]`/alias; nút `Xoá lọc`; summary ẩn khi không lọc.
  - Lọc riêng tag, type, domain; kết hợp AND; không phân biệt dấu/hoa thường; thẻ ở Làm ngay, Hôm nay và Backlog bị ẩn/hiện đúng; summary/counts đúng; Inbox chỉ lọc theo text; `Xoá lọc` reset control + thẻ; Esc xoá text và chặn nổi sự kiện; state giữ qua `wtRender`; file/cài đặt không đổi; `wtInfoSig` đổi khi type/domain đổi.
  - `j`/`k` bỏ qua thẻ bị ẩn bởi bộ lọc mới.
- Case 500 thẻ: mặc định làn Chờ làm có 501 thẻ DOM nhưng chỉ 12 thẻ hiện, `.wt-count` `12/501`, nút `Hiện thêm 489 việc`; lọc tên thẻ cuối làn thấy đúng thẻ đó hiện và thẻ khác ẩn, `.wt-lane-more` ẩn; Esc về 12; bấm Hiện thêm hiện đủ 501 và nút `Thu gọn`; bấm Thu gọn về 12; `j` focus được thẻ hiện. Tiêu đề Backlog không lọc `502`, khi lọc `1/502`.
- Các case Backlog cũ với dữ liệu 2 task (count `2`, `1/2`, Esc, giữ từ khoá khi vẽ lại) vẫn xanh; toàn suite `0 lỗi`.
- Docs: `bash scripts/check-docs.sh docs/specs/board-filter.md docs/plans/2026-12-17_board-filter.md docs/tasks/board-filter.md docs/PROJECT.md README.md CHANGELOG.md` — không FAIL.
- Failure path: nếu lọc chỉ quét 3 làn Backlog thì thẻ Làm ngay/Hôm nay không bị ẩn; nếu gọi `wtRender` khi gõ thì mất focus; nếu xoá thẻ khỏi DOM thay vì `hidden` thì tìm/lọc sâu và test 500 thẻ vỡ; nếu ghi file/cài đặt thì snapshot khác trước.

## Out of scope
- Không lọc mục Đã xong, không đọc thêm file trong thư mục lưu trữ (`archiveFolder`).
- Không lưu state lọc hay thu gọn vào cài đặt, `task-manager.md` hay file task.
- Không đổi parser/serializer `src/20-markdown.js`, định dạng markdown, trạng thái `Todo | Doing | Blocked | Done`, thứ tự thẻ hay hành vi kéo thả ngoài việc bỏ qua thẻ đang ẩn.
- Không thêm dependency, npm, bundler; không sửa `main.js`, không đổi `styles.css` phần font base64.
- Không thêm tìm theo nội dung callout/nhật ký vào bộ lọc này (đã có `Mod+K`).

## Acceptance criteria
- [x] Thanh lọc Backlog có ô text cũ, 3 select tag/type/domain lấy option từ metadata task đang hoạt động, nút `Xoá lọc` và dòng summary; state lọc sống qua `wtRender`, không ghi file/cài đặt.
- [x] Bộ lọc áp cho toàn bảng (Làm ngay, Hôm nay, 3 làn Backlog) theo AND, không phân biệt dấu/hoa thường; Inbox chỉ lọc theo chữ `.wt-title` (không tính nút hành động); Đã xong giữ nguyên; summary, số đếm làn/tiêu đề và thông báo làn không khớp đúng.
- [x] Khi không lọc, mỗi làn Backlog hiện tối đa 12 thẻ kèm nút `Hiện thêm ${total - 12} việc`/`Thu gọn`; khi lọc bỏ giới hạn 12 và thấy thẻ sâu trong làn; xoá lọc trở về thu gọn trừ làn đã mở.
- [x] `j`/`k` và `wtCards` bỏ qua thẻ đang ẩn; kéo thả khi lọc quy đổi đúng chỉ số sang mảng model; `wtInfoSig` đổi khi type/domain đổi; CSS đáp ứng yêu cầu và màn ≤600px vẫn một cột, vùng chạm ≥40px.
- [x] Case test mới và case 500 thẻ cập nhật đạt; các case Backlog cũ vẫn xanh; `python3 build.py --test && node tests/.bundle.js` in `0 lỗi`; `check-docs.sh` sạch.
