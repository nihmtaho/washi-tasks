---
title: Danh sách task trễ hạn và hạn hôm nay
updated: 2026-12-17
---
# Danh sách task trễ hạn và hạn hôm nay

## Problem
Dòng nhắc ở đầu trang (`wtDrawNudge`) hiện có nút "xem" nhưng onclick chỉ tìm thẻ DOM đầu tiên khớp `.wt-card.has-due-late, .wt-card.has-due-today` rồi `scrollIntoView` và `focus`. Người dùng không xem được toàn bộ danh sách việc trễ/quá hạn và việc đến hạn hôm nay; thẻ đầu tiên có thể đang bị ẩn bởi bộ lọc Backlog (`hidden`) hoặc nằm ngoài vùng cuộn, nên bấm "xem" không thấy gì hoặc chỉ thấy một việc.

## Use cases
1. Có nhiều việc trễ hạn và việc hạn hôm nay, trong đó có thẻ đang bị bộ lọc Backlog ẩn: bấm nút "xem" mở hộp danh sách liệt kê đủ mọi việc thỏa `wtDueOf(t) < 0` hoặc `wtDueOf(t) === 0`, không phụ thuộc thẻ DOM đang ẩn hay đang cuộn.
2. Danh sách xếp việc trễ nhiều ngày nhất trước, rồi các việc trễ ít ngày hơn, cuối cùng là việc hạn hôm nay; cùng mức hạn thì xếp ổn định theo mã/key. Mỗi dòng hiện mã/tiêu đề, nhãn hạn `dueText(t.due).text`, làn hiện tại theo `LANE_NAME`/`laneOf`, và dấu `gấp` nếu `t.urgent`.
3. Bấm vào một dòng mở hộp chi tiết task đó (`wtOpenDetail`) và đóng hộp danh sách; nút "Đóng" hoặc phím Esc đóng hộp danh sách. Thao tác xem/đóng/click dòng không ghi file, không lưu cài đặt và không đổi bộ lọc Backlog.
4. Không có việc nào thỏa `wtDueOf`: khi vẽ bảng bình thường dòng nhắc và nút "xem" không xuất hiện (giữ hành vi hiện tại). Nếu nút cũ vẫn được bấm trong lúc model đã hết việc phù hợp (hoặc `wtOpenDueList()` được gọi trực tiếp), hộp vẫn mở và báo rỗng tiếng Việt, có nút Đóng, không lỗi và không ghi gì.
5. Task không có hạn, hạn tương lai, hoặc đang ở làn Bị chặn (khiến `wtDueOf` trả `null`) không vào danh sách; việc đang hoãn nhắc (`dueSnooze`) vẫn vào danh sách nếu hạn quá khứ/hôm nay vì đây là danh sách công việc, không phải lịch nhắc.

## Structure
- `src/79-due.js` (file mới, top-level, nạp sau `src/78-search.js` và trước `src/80-plugin.js`): `class WashiDueModal extends Modal`; mọi thành viên thêm trên lớp Obsidian bắt đầu bằng `wt` (`wtView`, `wtItems`, `wtDraw`, `wtPick`). `wtMixin(WashiBoard, { wtOpenDueList() })` theo mẫu `WashiDriftModal`/`wtOpenDriftDialog`: tái sử dụng modal đang mở và vẽ lại, nếu chưa mở thì tạo `this.wtDueModal`, gọi `open()` và trả về modal.
- Nguồn danh sách: duyệt `this.wtView.model.tasks.values()`, gọi `this.wtView.wtDueOf(t)` cho từng task, giữ task có `n != null && n <= 0`; sắp xếp theo `n` tăng dần (trễ nhiều ngày trước, hạn hôm nay cuối), cùng `n` theo `id`/`key`. Không đọc `hidden` của thẻ, không phụ thuộc `wtBacklogQuery`, không lọc theo `dueSnooze`/`dueNotified`.
- Hộp thoại: class `wt` + `wt-due-modal` trên `modalEl`, nền tối theo `plugin.isDark` như các modal hiện có; tiêu đề `h2.wt-zoom-title`, dòng phụ `p.wt-d-hint`; danh sách dùng class tái sử dụng (`wt-eod-list`/`wt-eod-row`/`wt-eod-item`, `wt-meta`, `wt-urgent`, `wt-search-label`), mỗi dòng có `data-key` và là button để dùng được bằng bàn phím; nút đóng `button.wt-btn.wt-btn-quiet.wt-due-close` chữ "Đóng". Không thêm dependency hay CSS mới bắt buộc.
- Mỗi dòng: mã/tiêu đề (`t.id` + `t.title`), nhãn hạn `dueText(t.due).text`, tên làn `LANE_NAME[laneOf(model, t.key)]` (dự phòng `Làm ngay`/`Hôm nay` nếu task chỉ ghim ở đó), và `gấp` khi `t.urgent`. Trạng thái rỗng: `p.wt-empty.wt-due-empty` với câu "Không có việc trễ hạn hoặc đến hạn hôm nay." và vẫn có nút Đóng.
- Hành vi đóng/mở: click dòng gọi `this.close()` rồi `v.wtOpenDetail(t)`; `onClose` xoá `contentEl` và `this.wtView.wtDueModal` nếu trùng; nghe Escape trên `modalEl` (bỏ qua `e.isComposing`) để `preventDefault()` và `close()`. Không gọi `wtCommit`, `saveSettings`, `wtFmEdit` hay ghi vault.
- `src/50-board.js`: trong `wtDrawNudge(head)` giữ nguyên cách đếm/câu chữ và đổi `go.onclick` từ `querySelector('.wt-card.has-due-late, .wt-card.has-due-today')` + `scrollIntoView`/`focus` sang `this.wtOpenDueList()`. Không đổi `wtDueOf`, `wtShowDueReminders`, `wtDueCls`, `wtDrawBacklog`/`wtFilterBacklog`.
- `tests/cases.js`: thêm case mới cạnh case `nhắc hạn nhẹ` (và giữ nguyên case lọc Backlog) theo Test plan.
- `docs/PROJECT.md`: thêm một hàng `## Features` với trạng thái `in progress`, link spec/task; cập nhật `updated: 2026-12-17`.

## Code style
Theo `src/78-search.js`, `src/77-drift.js`, `src/76-eod.js`: class top-level, thành viên thêm trên lớp Obsidian có tiền tố `wt`, UI dựng bằng `createEl`/`createSpan` (không `innerHTML`), chữ tiếng Việt, không thêm dependency; dùng lại class hộp thoại/pattern hiện có; giữ trạng thái `Todo | Doing | Blocked | Done` và không đổi parser/serializer.

## Test plan
- Chạy `python3 build.py --test && node tests/.bundle.js` — dòng cuối phải in `... kiểm tra đạt, 0 lỗi`.
- Case chính (TDD): dùng fixture bảng hiện có, gán `TASK-001` hạn 3 ngày trước (đang urgent, làn Đang làm) và `TASK-002` hạn hôm nay (làn Chờ làm); vẽ bảng rồi đặt bộ lọc Backlog sao cho ít nhất một thẻ bị `hidden` (hoặc cả hai). Chụp lại toàn bộ file trong vault và cài đặt; bấm `.wt-nudge-go`; kiểm `view.wtDueModal` đang mở, có đủ hai dòng `.wt-due-row` kể cả task bị ẩn, đúng thứ tự trễ nhiều ngày trước rồi hạn hôm nay, mỗi dòng có mã/tiêu đề, nhãn `dueText` (`trễ 3 ngày`, `hạn hôm nay`), tên làn (`Đang làm`/`Chờ làm`) và dấu `gấp` cho task urgent; bấm một dòng kiểm `view.detail` mở đúng `wtKey` và modal danh sách đã đóng; kiểm file và cài đặt không đổi.
- Case đóng: mở lại modal, bấm `.wt-due-close` thì đóng; mở lại, bắn `keydown` Escape trên `modalEl` thì đóng; không ghi file/cài đặt.
- Case biên rỗng: sau khi nút đã được vẽ, xoá hạn/đưa task ra khỏi điều kiện `wtDueOf` trong model (không vẽ lại) rồi bấm nút cũ — hộp mở báo rỗng "Không có việc trễ hạn hoặc đến hạn hôm nay.", 0 dòng, nút Đóng/Esc đóng được, không ném lỗi, không ghi file/cài đặt. Render lại khi không còn hạn vẫn không có `.wt-nudge` như test cũ.
- Regression: case `nhắc hạn nhẹ: vạch đồng trên thẻ, một dòng ở đầu trang` và các case `Backlog: ...` giữ nguyên và xanh; toàn suite `0 lỗi`.
- Docs: `bash scripts/check-docs.sh docs/specs/due-list.md docs/plans/2026-12-17_due-list.md docs/tasks/due-list.md docs/PROJECT.md` — không FAIL.
- Failure path: nếu danh sách lấy từ DOM/card, task bị lọc Backlog sẽ thiếu; nếu chỉ cuộn tới thẻ đầu, số dòng không đủ 2; nếu sắp xếp sai, thứ tự trễ/hôm nay đảo; nếu ghi file/cài đặt, snapshot khác trước.

## Out of scope
- Không đổi định nghĩa `wtDueOf` (task Bị chặn/không hạn vẫn không tính) và không đổi dòng nhắc, cách đếm, `wtShowDueReminders`, hoãn nhắc, Notification hay `dueNotified`.
- Không thêm bộ lọc, tìm kiếm, sắp xếp tuỳ chọn hay thao tác sửa/xoá/hoàn tác trong hộp danh sách; chỉ xem và mở chi tiết.
- Không đổi bộ lọc Backlog, hành vi ẩn/hiện thẻ, vùng cuộn/focus thẻ, parser/serializer hay định dạng markdown.
- Không thêm dependency, không đổi font/CSS lớn, không sửa `task-manager.md` hay file task.
- Rủi ro: dùng `t.due` thô thay vì `wtDueOf` sẽ làm danh sách khác dòng nhắc (gồm cả task Bị chặn); test nên thêm một task Bị chặn có hạn quá khứ để chắc chắn nó không xuất hiện, khớp đúng `wtDueOf`. Gọi `wtOpenDueList` khi bảng chưa có model phải trả về danh sách rỗng an toàn, không lỗi.

## Acceptance criteria
- [ ] Bấm nút "xem" mở hộp danh sách tiếng Việt, liệt kê đủ mọi task có `wtDueOf(t) < 0` hoặc `== 0` kể cả task bị bộ lọc Backlog ẩn, sắp xếp trễ nhiều ngày trước rồi hạn hôm nay.
- [ ] Mỗi dòng hiện mã/tiêu đề, nhãn hạn `dueText(t.due).text`, làn hiện tại (`LANE_NAME`/`laneOf`) và dấu `gấp` nếu urgent; bấm dòng mở đúng hộp chi tiết qua `wtOpenDetail` và đóng hộp danh sách.
- [ ] Esc và nút "Đóng" đóng hộp; không ghi file hay cài đặt; khi không có việc phù hợp, render bình thường không hiện nút, còn nếu nút được kích hoạt ở trạng thái rỗng thì báo rỗng hợp lý và không lỗi.
- [ ] Case test mới trong `tests/cases.js` chứng minh các hành vi trên; test cũ "nhắc hạn nhẹ" và lọc Backlog vẫn xanh; `python3 build.py --test && node tests/.bundle.js` in `0 lỗi`; `check-docs.sh` sạch.
