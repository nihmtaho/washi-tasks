---
title: Gợi ý cú pháp trên làn trống
updated: 2026-12-16
---
# Gợi ý cú pháp trên làn trống

## Problem
Khi Inbox rỗng, bảng không dạy cú pháp ghi nhanh (`#tag`, `!P1`, `@mai`) ngay chỗ người dùng nhìn, nên tính năng tách token của 0.20.0 dễ bị quên; ba làn backlog (Đang làm, Chờ làm, Bị chặn) khi trống hiện placeholder không một chữ dẫn, lệch với các làn khác vốn có hướng dẫn kéo việc.

## Use cases
1. Inbox đang trống: dưới ô ghi nhanh hiện đúng một dòng mẹo cú pháp (`#tag`, `!P1`, `@mai`/`@YYYY-MM-DD` tách thành tag/ưu tiên/hạn khi tạo task); thêm ghi chú vào Inbox thì dòng mẹo biến mất.
2. Một làn backlog trống: placeholder của làn có một dòng chữ dẫn riêng theo làn; làn đã có thẻ thì không hiện chữ (placeholder giữ đúng vai trò hiện tại).
3. Các làn vốn có chữ dẫn (Làm ngay, Hôm nay, Đã xong) và mọi dữ liệu file không đổi; gợi ý chỉ là hiển thị khi trống, không ghi markdown hay cài đặt.

## Structure
- `src/50-board.js`: trong `wtDrawInbox`, khi `!m.inbox.length` tạo một `p` mang class có sẵn `wt-empty` với dòng mẹo cú pháp rồi return như hiện nay; trong `wtDrawBacklog`, `li.wt-lane-empty` nhận chữ dẫn theo `l.key` (`doing`/`todo`/`blocked`) chỉ khi làn rỗng, placeholder vẫn luôn được tạo như hiện tại.
- `tests/cases.js`: case mới cạnh các case render bảng hiện có — Inbox trống có mẹo, có ghi chú thì mất; làn backlog trống có chữ dẫn đúng làn, làn có thẻ không có.
- Không đụnh `styles.css` (dùng class `wt-empty` có sẵn); không đụnh parser/serializer.

## Code style
Theo `src/50-board.js` xung quanh: UI qua `createEl` với class có sẵn, chữ tiếng Việt, thành viên mang tiền tố `wt`, không thêm dependency.

## Test plan
- `python3 build.py --test && node tests/.bundle.js` — in `... kiểm tra đạt, 0 lỗi`.
- Failure path: Inbox trống nhưng mẹo vắng, hoặc Inbox có ghi chú mà mẹo vẫn còn; làn backlog trống không có chữ; làn có thẻ lại hiện chữ — bốn nhánh đều phải có assertion; sau khi thêm ghi chú bằng `wtCommit`, bảng vẽ lại và mẹo biến mất.
- `bash scripts/check-docs.sh` trên các file đã sửa — không FAIL.

## Out of scope
- Không đổi cú pháp token hay hành vi tách token (`parseCaptureTokens` giữ nguyên).
- Không thêm gợi ý động/đóng mở được, không ghi cài đặt, không đụnh trạng thái rỗng cả bảng (dòng "Chưa có việc nào trên bảng" giữ nguyên).
- Không đụnh `styles.css`, không đổi heading/thứ tự mục trong `task-manager.md`.
- Rủi ro: placeholder `li.wt-lane-empty` hiện tại được tạo cả khi làn có thẻ (neo kéo thả) — chỉ thêm chữ khi rỗng, không đổi cấu trúc để không vỡ kéo thả.

## Acceptance criteria
- [ ] Inbox trống hiện đúng một dòng mẹo cú pháp; có ghi chú thì mẹo biến mất sau khi vẽ lại; không ghi file.
- [ ] Ba làn backlog trống có chữ dẫn riêng; làn có thẻ không hiện chữ; các làn đã có chữ dẫn không đổi.
- [ ] Kéo thả vào làn và placeholder hoạt động như trước; suite in `0 lỗi`; `check-docs.sh` sạch.
