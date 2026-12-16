---
title: Thẻ ngoài màn không tốn render
updated: 2026-12-16
---
# Thẻ ngoài màn không tốn render

## Problem
Bảng vẽ mọi thẻ backlog lên DOM; với vài trăm task, Chromium phải layout/paint toàn bộ kể cả thẻ ngoài màn hình, khiến cuộn và mỗi lần vẽ lại nặng lên không cần thiết. Người dùng sao chép backlog lớn sẽ thấy bảng giật dần theo số thẻ.

## Use cases
1. Backlog có 500 thẻ: cuộn mượt — thẻ ngoài viewport bị Chromium bỏ qua layout/paint nhờ `content-visibility: auto` trên `.wt-card`.
2. Thanh cuộn không nhảy: `contain-intrinsic-size` cho thẻ một chiều cao dự phòng (`auto` để trình duyệt nhớ kích thước thật sau lần vẽ đầu).
3. Hành vi không đổi: kéo thả, focus bằng `j`/`k` (trình duyệt tự cuộn tới thẻ được focus), lọc Backlog vẫn thấy và hiện đúng mọi thẻ khớp, kể cả thẻ sâu trong làn.

## Structure
- `styles.css`: thêm một rule nhỏ `.wt .wt-card { content-visibility: auto; contain-intrinsic-size: auto 56px; }` đặt cạnh cụm rule thẻ (~dòng 1288–1293); không đụng font base64, không đụng transition/token có sẵn.
- `tests/cases.js`: (a) guard CSS theo pattern test token — khẳng định rule tồn tại với đủ hai thuộc tính; (b) case smoke: dựng model với 500 task trong các làn backlog (pattern `wtCommit` hàng loạt), bảng vẽ không lỗi, `.wt-card` đủ số, lọc Backlog tìm đúng một thẻ ở cuối làn, `j`/`k` vẫn focus được thẻ.
- Không đụng `src/`: toàn bộ là CSS + test.

## Code style
CSS viết tay theo token/Quy ước hiện có (`styles.css` sau dòng 41); test theo pattern `env()`, `ok`/`eq`, tên case mô tả hành vi.

## Test plan
- `python3 build.py --test && node tests/.bundle.js` — in `... kiểm tra đạt, 0 lỗi`.
- Failure path: thiếu rule CSS → guard đỏ; 500 thẻ làm vỡ vẽ/lọc → smoke đỏ; thẻ cuối làn không tìm thấy bằng lọc → đỏ.
- `bash scripts/check-docs.sh` trên các file đã sửa — không FAIL.

## Out of scope
- Không giới hạn "N thẻ đầu + còn X việc": bộ lọc Backlog phải thấy mọi thẻ, cắt N sẽ giấu kết quả khớp sâu — nếu sau này cần thì làm task riêng có khảo sát riêng.
- Không lazy-render bằng IntersectionObserver, không đổi cấu trúc DOM, không đụng `wtDrawCard`.
- Mock không đo được chi phí paint thật — hiệu năng được suy ra từ thuộc tính CSS chuẩn của Chromium (Obsidian dùng Chromium); guard là regression test, phép đo thật thuộc lần chạy Obsidian.
- Rủi ro: `contain-intrinsic-size` sai chiều cao khiến thanh cuộn ước lệ lệch nhẹ lần đầu — dùng `auto` để trình duyệt tự chỉnh sau lần vẽ đầu.

## Acceptance criteria
- [ ] `.wt .wt-card` có `content-visibility: auto` và `contain-intrinsic-size: auto 56px`, được test canh.
- [ ] Smoke 500 thẻ: bảng vẽ đủ, lọc Backlog tìm đúng thẻ cuối làn, `j`/`k` focus được; kéo thả không đổi.
- [ ] Không file `src/` nào thay đổi; suite in `0 lỗi`; `check-docs.sh` sạch.
