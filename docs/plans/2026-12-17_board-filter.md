---
title: Kế hoạch lọc toàn bảng theo tag/type/domain và thu gọn Backlog
updated: 2026-12-17
spec: ../specs/board-filter.md
---
# Kế hoạch lọc toàn bảng theo tag/type/domain và thu gọn Backlog

## Goal
Mở rộng bộ lọc Backlog thành bộ lọc toàn bảng theo text + tag + type + domain (trạng thái tạm trong phiên, không ghi file/cài đặt), lọc thêm Inbox theo text, cập nhật summary và số đếm; đồng thời thu gọn mỗi làn Backlog còn 12 thẻ đầu khi không lọc với nút `Hiện thêm`/`Thu gọn`, bỏ giới hạn khi đang lọc.

## Architecture
- State trên `WashiBoard`: giữ `wtBacklogQuery` cho text để tương thích test cũ, thêm `wtFilterTag`, `wtFilterType`, `wtFilterDomain` (rỗng = không lọc) và `wtLaneExpanded = new Set()` trong constructor; không lưu vào file hay cài đặt.
- `wtLoadInfo` bổ sung `info.type` và `info.domain` đã chuẩn hoá (`[[...]]`, `|alias`, `normalizePath`, trim) từ frontmatter; `wtInfoSig` thêm hai trường này để đổi metadata kích hoạt vẽ lại. Không đụng `20-markdown.js`.
- `wtDrawBacklog` dựng `.wt-filter-bar` gồm ô text cũ, 3 select lấy option duy nhất/sắp xếp không dấu từ `this.info` của task đang hoạt động (vẫn thêm option cho state đang chọn nếu không còn dữ liệu), nút `Xoá lọc`, `.wt-filter-summary`; `input`/`change` chỉ cập nhật state và gọi `wtFilterBacklog(sec)` DOM-only để giữ focus; Esc xoá text, `Xoá lọc` reset cả 4 state và control.
- `wtFilterBacklog(sec)` quét mọi `.wt-card[data-key]` trong `this.contentEl`, áp text/tag/type/domain theo AND, ẩn/hiện `.wt-inbox-item` theo text, cập nhật `.wt-filter-summary`, `.wt-count` từng làn, tiêu đề Backlog, `.wt-lane-empty`.
- Hằng `BACKLOG_LIMIT = 12`: khi không lọc, làn Backlog ẩn thẻ từ thẻ thứ 13 trừ khi có trong `wtLaneExpanded`; làn > 12 thẻ có `li` chứa `button.wt-lane-more` (`Hiện thêm N việc`/`Thu gọn`) toggle tập rồi gọi `wtFilterBacklog(sec)`. Khi lọc, bỏ giới hạn 12, ẩn nút, hiện mọi thẻ khớp; xoá lọc trở về thu gọn trừ làn đã mở. DOM luôn giữ đủ thẻ (chỉ dùng `hidden`).
- `src/61-drag.js` chỉ kiểm tra lại `wtCards` đã loại `hidden`/`[hidden]`; sửa nếu cần. `styles.css` thêm style thanh lọc, summary, nút xoá, nút Hiện thêm/Thu gọn, dark, màn hẹp ≤600px và `[hidden]`.
- `tests/cases.js`: thêm case mới cho lọc tag/type/domain + Inbox + summary/counts + state + `j`/`k`, cập nhật case 500 thẻ cho hành vi thu gọn/Hiện thêm/Thu gọn.

## Tech Stack
- JavaScript thuần chạy trên mock Obsidian trong Node; không thêm dependency; build bằng `python3 build.py`.

## Spec
[Spec lọc toàn bảng theo tag/type/domain và thu gọn Backlog](../specs/board-filter.md)

## Global Constraints
- Theo [CONSTRAINTS.md](../CONSTRAINTS.md): mọi checkpoint phải in `0 lỗi`; không xoá/nới test cũ không liên quan; không đổi định dạng markdown, thứ tự 4 callout hay trạng thái `Todo | Doing | Blocked | Done`; không thêm dependency; giao diện tiếng Việt; thành viên Obsidian mang tiền tố `wt`.
- Chỉ sửa các file đã nêu trong kế hoạch; không commit, switch, merge hay push.
- Mọi thao tác lọc/thu gọn chỉ đổi DOM/state trong phiên, không gọi `wtCommit`, `saveSettings` hay ghi vault.

## Review Focus
- Lọc toàn bảng có áp đúng cho Làm ngay, Hôm nay và 3 làn Backlog không; AND điều kiện tag/type/domain/text; Inbox chỉ chịu text; Đã xong không bị chạm.
- Option select lấy đúng metadata từ `this.info` (đã bỏ `#`, chuẩn hoá domain, duy nhất, sắp xếp không dấu), giữ state khi không còn giá trị, và state sống qua `wtRender`.
- Không gọi `wtRender` khi gõ/chọn lọc để không mất focus; Esc và `Xoá lọc` reset đúng phạm vi.
- Thu gọn 12 thẻ/làn chỉ khi không lọc; `.wt-count` và tiêu đề Backlog đúng ở cả 3 trạng thái (thu gọn, mở rộng, đang lọc); DOM vẫn có đủ thẻ; `j`/`k` và kéo thả bỏ qua thẻ `hidden`.
- `wtInfoSig` đổi khi type/domain đổi; CSS `[hidden]` vẫn ẩn, màn ≤600px một cột và vùng chạm ≥40px.

## File Structure
- `src/50-board.js`, `src/51-board-util.js`, `src/61-drag.js` (kiểm tra), `styles.css`, `tests/cases.js`.
- `docs/specs/board-filter.md`, `docs/plans/2026-12-17_board-filter.md`, `docs/tasks/board-filter.md`, `docs/PROJECT.md`.
- `README.md`, `CHANGELOG.md`.

<a id="task-1"></a>
### Task 1: Spec, plan, task và trạng thái ban đầu
1. Tạo `docs/specs/board-filter.md`, `docs/plans/2026-12-17_board-filter.md`, `docs/tasks/board-filter.md` với đủ phần theo quy ước Libra, ghi rõ thiết kế chốt và Test plan.
2. Cập nhật hàng Features ý 12 trong `docs/PROJECT.md` sang trạng thái đang làm kèm link spec/plan/task.
3. Chạy `bash scripts/check-docs.sh` cho các file tài liệu vừa tạo và `docs/PROJECT.md` — không FAIL.

<a id="task-2"></a>
### Task 2: Metadata, bộ lọc Backlog và lọc toàn bảng
1. Viết trước case TDD trong `tests/cases.js` với env có `TASK-001`/`TASK-002` khác tags/type/domain và Inbox có chữ: kiểm option select, lọc riêng tag/type/domain, AND, không dấu/hoa thường, thẻ Làm ngay/Hôm nay/Backlog ẩn hiện đúng, summary/counts, Inbox theo text, `Xoá lọc`, Esc, state qua `wtRender`, không ghi file/cài đặt, `wtInfoSig` đổi, `j`/`k` bỏ thẻ ẩn; chạy thấy đỏ.
2. Trong `src/50-board.js`, thêm state lọc vào constructor; bổ sung `type`/`domain` chuẩn hoá trong `wtLoadInfo`; thêm `type`/`domain` vào `wtInfoSig` ở `src/51-board-util.js`.
3. Dựng `.wt-filter-bar` trong `wtDrawBacklog` với ô text cũ, 3 select lấy option từ `this.info`, nút `Xoá lọc`, summary; gắn sự kiện `input`/`change` gọi `wtFilterBacklog(sec)` DOM-only; Esc xoá text; reset state/control khi bấm xoá.
4. Cài `wtFilterBacklog(sec)` lọc mọi `.wt-card[data-key]` toàn bảng theo AND, lọc `.wt-inbox-item` theo text, cập nhật summary/lane count/heading/empty hint. Thêm CSS thanh lọc và `[hidden]`; chạy suite tới khi các case mới xanh.

<a id="task-3"></a>
### Task 3: Thu gọn danh sách dài và hồi quy 500 thẻ
1. Viết/cập nhật case 500 thẻ trong `tests/cases.js` theo hành vi mới: 12 thẻ hiện mặc định + nút `Hiện thêm 489 việc`, `.wt-count` `12/501`, lọc thẻ cuối làn thấy thẻ đó, Esc về 12, Hiện thêm hiện đủ 501 + `Thu gọn`, Thu gọn về 12, `j` focus thẻ hiện; giữ xanh các case Backlog 2 task cũ.
2. Thêm `BACKLOG_LIMIT = 12`, logic ẩn phần thừa theo `wtLaneExpanded`, nút `.wt-lane-more` và toggle DOM-only trong `src/50-board.js`; bảo đảm khi có lọc bỏ giới hạn 12 và ẩn nút.
3. Kiểm tra `wtCards` trong `src/61-drag.js` đã bỏ thẻ `hidden`/`[hidden]`; thêm CSS `.wt-lane-more`, dark variant, màn hẹp và vùng chạm ≥40px; chạy suite tới `0 lỗi`.

<a id="task-4"></a>
### Task 4: Tài liệu, kiểm tra và chốt
1. Cập nhật `docs/PROJECT.md` hàng ý 12 sang `done` kèm mô tả bộ lọc + thu gọn và link spec/plan/task; cập nhật `Run & verify` theo số kiểm tra thật và dung lượng `main.js`.
2. Viết lại mục `## Lọc nhanh trong Backlog` trong `README.md`; thêm dòng Added/Changed vào `## [Unreleased]` của `CHANGELOG.md` (ghi rõ case 500 thẻ được cập nhật vì hành vi đổi).
3. Tick acceptance criteria trong spec và checkbox T1–T4 trong task; đặt `Stopped at: hoàn tất; chờ review và merge.`; chạy `python3 build.py --test && node tests/.bundle.js` in `0 lỗi` và `bash scripts/check-docs.sh docs/specs/board-filter.md docs/plans/2026-12-17_board-filter.md docs/tasks/board-filter.md docs/PROJECT.md README.md CHANGELOG.md` không FAIL.
