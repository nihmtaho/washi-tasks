---
title: Trần bản sao lưu mỗi ngày mỗi file
updated: 2026-12-16
---
# Trần bản sao lưu mỗi ngày mỗi file

## Problem
Sao lưu tự động đã có trần theo ngày (`backupDays`, xoá thư mục ngày cũ) và gap 5 phút mỗi file, nhưng trong MỘT ngày, mỗi file có thể dồn hàng chục bản nếu chỉnh cách nhau vài phút — thư mục `.washi/backup` phình nhanh trong ngày bận, và trình duyệt sao lưu dài vô ích. Người dùng một mình không có cách nào giới hạn số bản trong ngày.

## Use cases
1. Một ngày chỉnh nhiều lần (mỗi lần cách hơn 5 phút): sau mỗi lần ghi, trong thư mục ngày hiện tại, file đó giữ tối đa N bản mới nhất (mặc định 3, đổi được qua cài đặt); bản cũ hơn trong ngày bị xoá ngay.
2. Thư mục ngày cũ hơn `backupDays` vẫn bị xoá như cũ (`prune()` không đổi); giá trị cài đặt 0/âm/nan dùng mặc định (tối thiểu 1), không thêm chế độ tắt mới.
3. Trình duyệt sao lưu và khôi phục hoàn tác vẫn hoạt động như trước, chỉ thấy các bản còn lại.

## Structure
- `src/00-header.js`: thêm `backupKeepPerDay: 3` vào `DEFAULTS`.
- `src/36-backup.js`: trong `save()`, sau khi ghi bản mới, liệt kê thư mục ngày hiện tại qua `fs.list`, lọc các bản cùng file (`HHmmss-<flat>`), sắp theo giờ giảm dần, xoá các bản ngoài N bằng `fs.remove`; không đụng `prune()`, `scanAll()`, `BACKUP_GAP`.
- `src/80-plugin.js`: thêm một hàng `num(...)` cho `backupKeepPerDay` cạnh *Sao lưu tự động*.
- `tests/cases.js`: case cạnh case trình duyệt sao lưu hiện có — ghi 5 bản forced cùng file trong ngày (fake time hoặc các giây khác nhau theo pattern test hiện có), khẳng định còn đúng 3 bản mới nhất; 5 bản của file khác không bị đụng; trình duyệt vẫn liệt kê đúng.

## Code style
Theo `src/36-backup.js` hiện có: class `Backup`, thành viên gọn, không thêm dependency, thông báo/lỗi qua `console.warn` tiếng Việt như sẵn có; adapter mock có sẵn `remove`.

## Test plan
- `python3 build.py --test && node tests/.bundle.js` — in `... kiểm tra đạt, 0 lỗi`.
- Failure path: ghi 5 bản cùng ngày mà không có bản nào bị xoá (trần không chạy); xoá nhầm bản của file khác (lọc prefix sai); bản MỚI NHẤT bị xoá thay vì bản cũ (sắp sai chiều) — cả ba đều có assertion.
- `bash scripts/check-docs.sh` trên các file đã sửa — không FAIL.

## Out of scope
- Không đổi `backupDays`, `BACKUP_GAP`, `prune()` theo ngày, trình duyệt sao lưu, Journal (thuần bộ nhớ, không ghi đĩa — phần "dọn Journal" của ý tưởng đã được gap 5 phút và trần ngày lo).
- Không thêm lệnh dọn thủ công, không lên lịch mới.
- Rủi ro: xoá nhầm khi tên file chứa `__` trùng tiền tố — lọc phải khớp ĐÚNG tên flat của file vừa ghi, không match gần.

## Acceptance criteria
- [ ] Sau mỗi lần ghi, mỗi file giữ tối đa N bản mới nhất trong thư mục ngày hiện tại; các bản dư bị xoá; file khác không bị đụng.
- [ ] `backupKeepPerDay` mặc định 3, hiện trong cài đặt cạnh *Sao lưu tự động*; giá trị không hợp lệ dùng mặc định.
- [ ] `prune()` theo ngày và trình duyệt sao lưu giữ nguyên hành vi; suite in `0 lỗi`; `check-docs.sh` sạch.
