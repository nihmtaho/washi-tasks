---
title: Kế hoạch tinh gọn Washi Tasks cho người ADHD
updated: 2026-12-15
spec: ../specs/adhd-simplify.md
---
# Kế hoạch tinh gọn Washi Tasks cho người ADHD

## Goal
Cắt các khối và lối ghi chú thừa khỏi bảng, gom metadata trong hộp chi tiết, rồi thêm báo hết giờ và tự đưa việc cho mai vào Làm ngay. Không đổi định dạng markdown và không xoá dữ liệu cũ trong vault.

## Architecture
- Một view chính (`WashiBoard`) vẽ ít khối hơn; các phần phụ dùng `<details>` đóng sẵn.
- Dữ liệu markdown vẫn là nguồn duy nhất: parser/serializer của `task-manager.md`, file task và 4 callout giữ nguyên; bỏ UI không bỏ khả năng đọc/ghi lại phần cũ.
- Cài đặt chỉ còn thứ dùng thật (`DEFAULTS` trong `src/00-header.js`), main.js vẫn ghép từ `src/*.js` theo thứ tự tên file.
- Hẹn giờ vẫn lưu trong `settings.focus`; thanh trạng thái do plugin tạo, view cập nhật; `Notification` được gọi có kiểm tra tồn tại/quyền.

## Tech Stack
- JavaScript thuần trong Obsidian plugin (không npm, không bundler), `python3 build.py` ghép `src/*.js`, test chạy Node trên mock Obsidian trong `tests/mock.js`.
- CSS viết tay trong `styles.css`; tài liệu markdown có frontmatter.

## Spec
[Spec tinh gọn cho người ADHD](../specs/adhd-simplify.md)

## Global Constraints
- Theo [CONSTRAINTS.md](../CONSTRAINTS.md): mọi checkpoint chạy `python3 build.py --test && node tests/.bundle.js` và phải in `0 lỗi`; không sửa test không liên quan; giữ roundtrip markdown, aria-label và 4 callout.
- Task nào đụng UI phải có case trong `tests/cases.js`; task nào bỏ tính năng phải xoá case của tính năng đó và thêm/chỉnh case chứng minh dữ liệu cũ vẫn giữ nguyên.

## Review Focus
- Roundtrip `task-manager.md` có `Domains & nguồn`, Review tuần nhiều dòng, `### Đang làm` vẫn giống hệt sau khi lưu việc khác.
- Modal: mở được fold "Chi tiết khác" và sửa tag/domain/task cha/lặp lại/Xong khi vẫn ghi đúng file.
- EOD: không còn đồng hồ đếm ngược, lưu được khi bỏ trống, chỉ có một chỗ nhập.
- Timer: status bar đổi `mm:ss` mỗi tick, xoá khi dừng/hết giờ; `Notification` chỉ gọi khi hết giờ và có quyền.
- Ngày mới: `now` trống thì "Mai làm đầu tiên" vào `now`; `now` đang có việc thì không ghi đè; việc bị bỏ chọn khỏi Hôm nay thì không tự thêm.
- Tiếng Việt trong UI/thông báo, thuộc tính mới trên lớp Obsidian có tiền tố `wt`.

## File Structure
- `docs/`: `CONSTRAINTS.md`, `specs/adhd-simplify.md`, `plans/2026-12-15_adhd-simplify.md`, `tasks/adhd-simplify.md`, `PROJECT.md`.
- `src/`: xoá `55-sticky.js`; sửa `00-header.js`, `38-starter.js`, `50-board.js`, `52-day.js`, `70-modal.js`, `73-modal-pickers.js`, `76-eod.js`, `80-plugin.js`.
- `styles.css`, `tests/cases.js`, `tests/mock.js`, `tests/fixtures/_templates/brainstorming.md`.
- `README.md`, `CHANGELOG.md`.

<a id="task-1"></a>
### Task 1: Hồ sơ spec, plan, task và constraints
Interfaces: Consumes — quyết định trong review tính năng; Produces — `docs/CONSTRAINTS.md`, spec/task/plan và dòng Features `in progress` trong `docs/PROJECT.md`.
1. Viết `docs/CONSTRAINTS.md` từ chuẩn hiện có trong `AGENTS.md`/`docs/PROJECT.md`.
2. Viết spec, plan và task `adhd-simplify` với 6 task; thêm dòng Features vào `docs/PROJECT.md`.
3. Chạy `bash scripts/check-docs.sh` trên các file vừa viết và sửa tới khi sạch.

<a id="task-2"></a>
### Task 2: Bỏ fusen và brainstorming
Interfaces: Consumes — `DEFAULTS`, `WashiBoard`, `WashiSettings`, `starterFiles`; Produces — bundle không còn fusen/brainstorming, `starterFiles` còn 2 file.
1. Xoá `src/55-sticky.js` và gỡ mọi tham chiếu trong `src/50-board.js` (load, sự kiện vault, resize, nút đầu bảng, phím `s`, CSS fusen trong `styles.css`).
2. Gỡ cài đặt/migrate fusen, `BRAINSTORM_FALLBACK`, `topicSlug`, lệnh và `createBrainstorm` trong `src/80-plugin.js`; gỡ mẫu brainstorming khỏi `src/38-starter.js`.
3. Dọn `DEFAULTS` và cập nhật `tests/cases.js`/fixture: bỏ case fusen/brainstorming, sửa case khởi tạo vault còn 2 file, thêm case khẳng định không còn settings/lệnh và file fusen cũ trong vault không bị xoá.
4. Chạy checkpoint test và xác nhận không còn chuỗi fusen/brainstorm trong `src/`.

<a id="task-3"></a>
### Task 3: Gọn bảng chính và kết thúc ngày
Interfaces: Consumes — `WashiBoard`, `WashiEod`, `DEFAULTS`, `WashiSettings`; Produces — bảng chỉ còn Làm ngay/Hôm nay/Inbox/Backlog + nút Kết thúc ngày; EOD một chỗ, không đếm ngược.
1. Bỏ `wtDrawEod`/2 ô EOD ở sidebar, thêm nút mở EOD ở đầu bảng; bỏ đồng hồ và `setInterval` trong `src/76-eod.js`, đổi tên lệnh/thông báo kết thúc ngày.
2. Gỡ Sức trong ngày (`dayCapacity`, `loadOk`, `wtDayLoad`, `wtDrawLoad`, cài đặt), lí do/`STEP_GUESS` không còn dùng thì xoá; giữ `wtAskTiny`.
3. Gỡ UI Domains & nguồn (`wtDrawSources`, `wtAddSource`, nút/setting liên quan) nhưng giữ parse/serialize `sources`; gập Review tuần bằng `<details>` đóng sẵn, gỡ nút điền gợi ý/`wtWeekDraft`/`wtFillWeek`/`focusLog`; bỏ hint dài và footer phiên bản khỏi bảng.
4. Cập nhật CSS thừa (`wt-load`, `wt-eod-clock`, `wt-src`, `wt-week-fill`, hint, version), sửa/thêm case: EOD không clock + lưu trống, Review gập, nguồn/week cũ roundtrip, bảng không còn các khối đã bỏ.
5. Chạy checkpoint test; kiểm tra không còn tham chiếu UI tới các tính năng đã bỏ.

<a id="task-4"></a>
### Task 4: Làm sạch thẻ và hộp chi tiết
Interfaces: Consumes — `wtDrawChips`, `TaskModal`, `wtDrawTags`, `wtDrawGoals`; Produces — thẻ gọn chip; modal có `<details class="wt-d-more">` chứa metadata/Xong khi.
1. Trong `wtDrawChips` bỏ tag mini, repeat và waiting chip (chờ vẫn ở header/trạng thái chi tiết và menu); giữ gấp, hạn, tiến độ bước.
2. Trong `src/70-modal.js` gom type/domain/tag/task cha/lặp lại/Xong khi vào `<details class="wt-d-more">` đóng sẵn ("Chi tiết khác"), vẫn dùng các hàm vẽ/sửa hiện có; thêm CSS tối thiểu cho fold.
3. Rút bảng phím tắt (`wtDrawKeys`) còn phím lõi j/k, Enter, x, i, f, u, d, ?; giữ nguyên handler phụ.
4. Sửa/thêm case: thẻ không còn `.wt-tags-mini`/repeat/waiting; mở fold "Chi tiết khác" rồi sửa tag/domain/task cha/Xong khi vẫn ghi đúng; bảng phím tắt không còn `s`.
5. Chạy checkpoint test.

<a id="task-5"></a>
### Task 5: Báo hết giờ ngoài bảng và đồng hồ thanh trạng thái
Interfaces: Consumes — `WashiBoard.wtTick/wtStartTimer/wtStopTimer`, plugin status bar; Produces — status bar item `wtTimerStatus`, `Notification` khi hết giờ.
1. Thêm status bar item trong `src/80-plugin.js` (mock `addStatusBarItem` trong `tests/mock.js`); view cập nhật `mm:ss` mỗi tick, xoá khi không có hẹn giờ/dừng/hết giờ, giữ lại khi mở lại bảng nếu `settings.focus` còn hạn.
2. Thêm helper `wtNotifyTimer` gọi `Notification` khi tồn tại và `Notification.permission === 'granted'` (bọc try/catch); gọi trong `wtTick` lúc hết giờ, không gọi khi chưa được phép.
3. Thêm case test giả lập `Notification` và status bar: chạy tick thấy `mm:ss`, dừng thì rỗng, hết giờ gọi đúng một thông báo, không quyền thì không gọi.
4. Chạy checkpoint test.

<a id="task-6"></a>
### Task 6: Ngày mới tự vào Làm ngay và cập nhật tài liệu
Interfaces: Consumes — `wtStartDay`, `eod.mai`, `model.today/now`; Produces — việc mai vào `now` khi trống; tài liệu khớp.
1. Trong `wtStartDay`, trước khi xoá `eod`, xác định key của "Mai làm đầu tiên" (mã task trong `eod.mai`, khớp task còn trong `today`) và nếu `now` trống, `keep` còn giữ việc đó thì đặt `now = [key]`; không đổi khi `now` đã có việc.
2. Thêm case test cho: `now` trống → vào `now`; `now` có việc → giữ nguyên; bỏ khỏi `keep` → không vào `now`.
3. Cập nhật `README.md`, `docs/PROJECT.md` (Features, Decisions nếu cần, Module map) và `CHANGELOG.md` mục Unreleased; đánh dấu acceptance criteria trong spec và dòng task T1–T6.
4. Chạy test và `bash scripts/check-docs.sh` trên các tài liệu đã sửa; xác nhận dòng cuối test là `... kiểm tra đạt, 0 lỗi`.
