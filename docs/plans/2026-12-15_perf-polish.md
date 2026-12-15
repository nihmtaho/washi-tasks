---
title: Kế hoạch tối ưu hiệu năng và hoạt cảnh
updated: 2026-12-15
spec: ../specs/perf-polish.md
---
# Kế hoạch tối ưu hiệu năng và hoạt cảnh

## Goal
Giảm đọc file/DOM thừa khi lưu và vẽ lại bảng, thêm debounce/cache cho gợi ý, tránh quét định kỳ khi file không đổi, và thống nhất hoạt cảnh có tôn trọng reduced-motion.

## Architecture
- `WashiBoard.wtLoadInfo` đọc file task qua cache `infoCache = Map(path -> {sig, info, text})`, sig từ `adapter.stat(path).mtime` (fallback đọc khi không có stat) + kích thước; chỉ đọc lại file đổi.
- `wtCommit` vẽ một lần sau khi mutate, không gọi thêm render trùng khi `wtLoadInfo` không đổi; `wtRender` lưu `scrollTop`, active element selector/id và selection rồi khôi phục sau khi dựng lại.
- `wtSchedule`/`wtReload` kiểm tra `mtime` file quản lý trước khi đọc lại.
- `src/40-suggest.js` bọc `update` bằng debounce 80ms và cache danh sách note/người; xoá cache khi vault create/delete/rename/modify.
- `src/36-backup.js` thêm cache danh sách thư mục ngắn hạn cho `list`/`listAll`/`prune`.
- `src/51-board-util.js` tách helper thuần của bảng (vd. `wtLaneSwitchText`, xử lý lane/filter/format) khỏi `50-board.js`; `styles.css` thêm token `--wt-dur-*`/`--wt-ease-*` và transition gập/mở/đổi làn, phủ reduced-motion.

## Tech Stack
- JavaScript thuần, không thêm dependency; `python3 build.py` ghép `src/*.js` theo thứ tự tên file; test Node trên mock Obsidian.

## Spec
[Spec tối ưu](../specs/perf-polish.md)

## Global Constraints
- Theo [CONSTRAINTS.md](../CONSTRAINTS.md): mọi checkpoint in `0 lỗi`; giữ roundtrip markdown, aria-label, 4 callout; không xoá test cũ; giao diện tiếng Việt.

## Review Focus
- Cache `wtLoadInfo`: file không đổi không bị đọc lại; file đổi được cập nhật; fallback khi adapter thiếu `stat`; commit không mất dữ liệu.
- Render giữ scroll/focus/selection; không gọi render trùng sau commit; không phá test DOM hiện có.
- Debounce suggest: gõ nhanh chỉ update một lần; cache xoá khi vault đổi; không làm hỏng chọn item và Esc.
- mtime: vòng 10 phút bỏ qua đọc khi file quản lý không đổi; backup không quét lặp trong một lần lấy danh sách.
- CSS token và reduced-motion phủ toàn bộ; helper tách file mới có tiền tố số và build đúng thứ tự.

## File Structure
- `docs/`: `specs/perf-polish.md`, `plans/2026-12-15_perf-polish.md`, `tasks/perf-polish.md`, `PROJECT.md`.
- `src/50-board.js`, `src/51-board-util.js` (mới), `src/40-suggest.js`, `src/36-backup.js`, `styles.css`.
- `tests/cases.js`, `tests/mock.js`, `README.md`, `CHANGELOG.md`.

<a id="task-1"></a>
### Task 1: Cache đọc file task và một lần vẽ sau commit
Interfaces: Consumes — `wtLoadInfo`, `wtCommit`, `app.vault.adapter.stat`; Produces — `this.wtInfoCache` Map, đếm số lần đọc trong test, `wtLoadInfo` dùng cache.
1. Trong `src/50-board.js` thêm cache theo path lưu `{sig, info}`; `wtLoadInfo` lấy sig từ `adapter.stat` (mtime+size), chỉ `cachedRead` khi sig khác/không có cache; fallback đọc khi không stat được; xoá entry khi task không còn trên bảng/không có file.
2. Giữ `texts` cho `collectPeople` bằng cách dùng text đã cache (hoặc đọc mới khi cần), không đọc lại file không đổi.
3. Trong `wtCommit` gộp đường vẽ: chỉ `wtRender` sau ghi thành công nếu `wtLoadInfo`/model thay đổi cần vẽ; bỏ lần vẽ trùng ngay sau `mutate` khi không cần (giữ cảm giác phản hồi tức thì cho thao tác UI bằng cách giữ lần vẽ đầu, bỏ lần vẽ sau nếu không có thay đổi ngoài model).
4. Thêm case test: spy `vault.cachedRead`, ghi một task, commit → file không đổi không bị đọc lại; sửa nội dung một file task → chỉ file đó đọc lại; kiểm tra nội dung info cập nhật.
5. Chạy checkpoint test.

<a id="task-2"></a>
### Task 2: Giữ cuộn, focus và vị trí con trỏ khi vẽ lại
Interfaces: Consumes — `wtRender`, DOM `contentEl`; Produces — hành vi giữ `scrollTop`, focus/selection qua render.
1. Trong `src/50-board.js` trước khi `empty()` lưu `scrollTop`, phần tử đang focus (nếu nằm trong `contentEl`) bằng selector ổn định (data-key/class/thứ tự) và `selectionStart/End`; sau khi dựng lại khôi phục scroll, focus và selection.
2. Tránh reset cuộn khi chỉ mở/đóng popup hoặc tick nếu có thể; bổ sung test mock hỗ trợ `scrollTop`.
3. Thêm case test: đặt `scrollTop`, focus một input/textarea, gọi `wtRender` (ví dụ commit đổi task khác) → scrollTop và focus/selection được giữ.
4. Chạy checkpoint test và cập nhật `CHANGELOG.md`.

<a id="task-3"></a>
### Task 3: Debounce và cache gợi ý
Interfaces: Consumes — `Suggest.update`, `LinkSuggest.update`, vault events; Produces — `wtScheduleSuggestUpdate`, cache note/người.
1. Trong `src/40-suggest.js` thêm debounce 80ms cho cập nhật khi gõ input (giữ cập nhật đồng bộ cho mở/focus hoặc phím điều hướng nếu cần), huỷ timer khi đóng; cache danh sách note/người tìm kiếm theo lần mở/phiên và xoá khi vault đổi.
2. Đảm bảo `pick`, `onKey`, `close` hoạt động với timer đang chờ (clear timer) và không rò rỉ timer.
3. Thêm case test với timer giả trong `tests/mock.js`: gõ nhiều ký tự liên tiếp chỉ gọi cập nhật/danh sách một lần sau khi chờ; đóng trước khi timer chạy không lỗi; vault đổi thì cache mới.
4. Chạy checkpoint test.

<a id="task-4"></a>
### Task 4: Kiểm tra mtime định kỳ và cache duyệt sao lưu
Interfaces: Consumes — `wtSchedule`, `wtReload`, `Backup.list/listAll/prune`; Produces — kiểm tra mtime trước khi đọc và cache danh sách backup.
1. Trong `src/50-board.js` lưu `lastMtime` của file quản lý; trong `wtReload(skipOwn)`/vòng 10 phút nếu `adapter.stat` trả mtime không đổi và không có yêu cầu reload cưỡng bức thì bỏ qua đọc/parse; vẫn xử lý file mới/xoá.
2. Trong `src/36-backup.js` cache kết quả liệt kê thư mục (root + ngày) trong thời gian ngắn/cho một lần gọi; `list` và `listAll` dùng chung dữ liệu quét; invalidate khi `save`/`prune` ghi/xoá.
3. Thêm case test mock: gọi `wtReload` khi mtime không đổi → không gọi `vault.read`; mtime đổi → đọc lại; gọi `Backup.list`/`listAll` nhiều lần → adapter `list` không bị gọi lặp vượt mức mong đợi.
4. Chạy checkpoint test.

<a id="task-5"></a>
### Task 5: Token hoạt cảnh, reduced-motion và tách helper bảng
Interfaces: Consumes — `styles.css`, `src/50-board.js`; Produces — CSS tokens, transition gập/mở/đổi làn, file `src/51-board-util.js` và test tương ứng.
1. Trong `styles.css` thêm biến `:root` cho thời lượng/easing, áp cho các transition/animation hiện có và thêm transition gập/mở `<details>`/popup/đổi làn nhẹ; thêm media `prefers-reduced-motion: reduce` phủ toàn bộ `*, *::before, *::after` animation/transition.
2. Tách một nhóm helper thuần của bảng khỏi `src/50-board.js` sang `src/51-board-util.js` (dùng `wtMixin(WashiBoard, {...})` hoặc hàm top-level, nạp sau `50-board.js`), giữ nguyên hành vi; cập nhật `docs/PROJECT.md` Module map.
3. Thêm case test kiểm tra CSS có token, reduced-motion toàn cục, transition mới; kiểm tra các method tách vẫn hoạt động qua test cũ và case mới.
4. Chạy checkpoint test, cập nhật `README.md`, `CHANGELOG.md`, `docs/PROJECT.md` và tick acceptance criteria của spec/task.

