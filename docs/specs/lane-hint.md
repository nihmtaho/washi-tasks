---
title: Gợi ý cú pháp trên làn trống
updated: 2026-12-16
---
# Gợi ý cú pháp trên làn trống

## Problem
Khi Inbox rỗng, bảng không dạy cú pháp ghi nhanh (`#tag`, `!P1`, `@mai`) ngay chỗ người dùng nhìn, nên tính năng tách token của 0.20.0 dễ bị quên; hai làn backlog Đang làm và Chờ làm khi trống chỉ hiện chữ chung "Trống.", thiếu dòng dẫn hữu ích như các làn khác vốn có.

## Use cases
1. Inbox đang trống: dưới ô ghi nhanh hiện đúng một dòng mẹo cú pháp (`#tag`, `!P1`, `@mai`/`@YYYY-MM-DD` tách thành tag/ưu tiên/hạn khi tạo task); thêm ghi chú vào Inbox thì dòng mẹo biến mất.
2. Một làn backlog trống: placeholder có một dòng chữ dẫn riêng — Đang làm/Chờ làm dẫn kéo việc vào đây, Bị chặn giữ lời nhắc sẵn có "Không có gì bị chặn."; làn đã có thẻ thì placeholder không chữ; đang lọc thì chữ "Không có việc khớp." giữ nguyên.
3. Các làn vốn có chữ dẫn (Làm ngay, Hôm nay, Đã xong) và mọi dữ liệu file không đổi; gợi ý chỉ là hiển thị khi trống, không ghi markdown hay cài đặt.

## Structure
- `src/50-board.js`: trong `wtDrawInbox`, khi `!m.inbox.length` tạo một `p` mang class có sẵn `wt-empty` với dòng mẹo cú pháp rồi return như hiện nay; chữ dẫn làn backlog nằm ở `wtFilterBacklog` — nơi vốn quản lý chữ của `.wt-lane-empty` mỗi lần vẽ: khi không lọc, làn rỗng nhận chữ dẫn theo `l.key` (đang dở dang / chờ tới lượt; Bị chặn giữ "Không có gì bị chặn."), làn có thẻ nhận chữ rỗng; khi lọc giữ "Không có việc khớp." như nay. `li.wt-lane-empty` vẫn luôn được tạo trong `wtDrawBacklog` như hiện tại.
- `tests/cases.js`: case mới cạnh các case render bảng hiện có — Inbox trống có mẹo, có ghi chú thì mất; làn backlog trống có chữ dẫn đúng làn, làn có thẻ không có.
- Không đụnh `styles.css` (dùng class `wt-empty` có sẵn); không đụnh parser/serializer.

## Code style
Theo `src/50-board.js` xung quanh: UI qua `createEl` với class có sẵn, chữ tiếng Việt, thành viên mang tiền tố `wt`, không thêm dependency.

## Test plan
- `python3 build.py --test && node tests/.bundle.js` — in `... kiểm tra đạt, 0 lỗi`.
- Failure path: Inbox trống nhưng mẹo vắng, hoặc Inbox có ghi chú mà mẹo vẫn còn; làn backlog trống giữ chữ "Trống." cũ, hoặc làn có thẻ lại hiện chữ; khi lọc, chữ "Không có việc khớp." và test cũ về "Không có gì bị chặn." phải nguyên vẹn.
- `bash scripts/check-docs.sh` trên các file đã sửa — không FAIL.

## Out of scope
- Không đổi cú pháp token hay hành vi tách token (`parseCaptureTokens` giữ nguyên).
- Không thêm gợi ý động/đóng mở được, không ghi cài đặt, không đụnh trạng thái rỗng cả bảng (dòng "Chưa có việc nào trên bảng" giữ nguyên).
- Không đụnh `styles.css`, không đổi heading/thứ tự mục trong `task-manager.md`.
- Rủi ro: chữ của `.wt-lane-empty` hiện được `wtFilterBacklog` ghi mỗi lần vẽ — đổi chữ phải nằm đúng ở đó (một nguồn chữ), nếu không sẽ bị ghi đè ngay trong cùng lần vẽ.

## Acceptance criteria
- [ ] Inbox trống hiện đúng một dòng mẹo cú pháp; có ghi chú thì mẹo biến mất sau khi vẽ lại; không ghi file.
- [ ] Ba làn backlog trống có chữ dẫn riêng (Bị chặn giữ "Không có gì bị chặn."); làn có thẻ không hiện chữ; chữ khi lọc và các làn đã có chữ dẫn không đổi.
- [ ] Kéo thả vào làn và placeholder hoạt động như trước; suite in `0 lỗi`; `check-docs.sh` sạch.
