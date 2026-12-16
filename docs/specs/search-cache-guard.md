---
title: Canh tìm kiếm toàn cục không đọc lại file
updated: 2026-12-16
---
# Canh tìm kiếm toàn cục không đọc lại file

## Problem
Ý tưởng lộ trình cho rằng mỗi lần mở `Mod+K` quét lại vault; khảo sát 2026-12-16 cho thấy `src/78-search.js` không hề đọc file — truy vấn chạy trên `model` và `info` cache theo mtime (perf-polish 0.20.0). Rủi ro thật: tính chất "tìm không phát sinh đọc file" không được canh, nên một thay đổi sau này thêm đọc file vào đường tìm có thể làm chậm `Mod+K` trên vault lớn mà không test nào đỏ.

## Use cases
1. Mở `Mod+K`, gõ vài truy vấn liên tiếp: số lần đọc file không tăng một lần nào (guard hồi quy).
2. Chọn một kết quả mở hộp chi tiết như cũ — việc đọc đúng file được chọn khi mở chi tiết là hợp lệ, nằm ngoài guard.
3. Hành vi tìm (nguồn, kết quả, bàn phím) không đổi; không file `src/` nào được sửa.

## Structure
- `tests/cases.js`: case mới cạnh case tìm kiếm hiện có — bọc bộ đếm đọc file theo pattern tạm vá + trả lại trong `try/finally` của file (xem case T2 ý 5 vá `Setting.prototype.setName` và case giả `Date`), đếm qua `app.vault.read`/`cachedRead`/`fsys.get`; mở bảng cho info tải xong, chốt mốc đếm, mở `Mod+K`, chạy `wtUpdate` 2–3 truy vấn khác loại (title, callout, Inbox), khẳng định mốc không đổi.
- Không đụng `src/` nào: tính chất cần canh đã thỏa từ 0.20.0.

## Code style
Theo `tests/cases.js` hiện có: `env()`, `ok`/`eq`, vá tạm trong `try/finally`, tên case mô tả hành vi.

## Test plan
- `python3 build.py --test && node tests/.bundle.js` — in `... kiểm tra đạt, 0 lỗi`.
- Failure path: nếu sau này ai thêm `vault.read`/`cachedRead` vào `wtSearch`/`wtUpdate`, case này phải đỏ (thử nghiệm bằng cách tạm gọi một `vault.read` trong lúc phát triển — không giữ lại).
- `bash scripts/check-docs.sh` trên các file đã sửa — không FAIL.

## Out of scope
- Không đổi `src/` (đã thỏa), không đo suggest/backup (có cache riêng từ perf-polish), không đụng `wtPick`/hộp chi tiết.
- Không thêm gì vào CHANGELOG/README vì guard là regression test, không phải hành vi người dùng nhìn thấy.
- Rủi ro: bộ đếm đếm nhầm read của việc mở board nếu chốt mốc sai vị trí — chốt mốc SAU khi bảng tải xong (`settle`).

## Acceptance criteria
- [x] Case canh: mở `Mod+K` + nhiều truy vấn không làm tăng số lần đọc file; chọn kết quả mở chi tiết đúng như cũ.
- [x] Không file `src/` nào thay đổi; suite in `0 lỗi`; `check-docs.sh` sạch.
