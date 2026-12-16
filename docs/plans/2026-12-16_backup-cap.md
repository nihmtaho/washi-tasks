---
title: Kế hoạch trần bản sao lưu mỗi ngày mỗi file
updated: 2026-12-16
spec: ../specs/backup-cap.md
---
# Kế hoạch trần bản sao lưu mỗi ngày mỗi file

## Goal
Mỗi file giữ tối đa N bản mới nhất trong một thư mục ngày; dọn ngay sau mỗi lần ghi, không đụng retention theo ngày và trình duyệt sao lưu.

## Architecture
- Điểm nối là `Backup.save()` (`src/36-backup.js`): sau khi `fs.write` bản mới thành công, liệt kê đúng thư mục ngày vừa ghi bằng `fs.list(dir)`, lọc file có tiền tố `HHmmss-<backupFlat(path)>` khớp ĐÚNG tên flat, sắp giảm dần theo `HHmmss`, gọi `fs.remove` cho các bản từ vị trí N trở đi.
- N lấy từ `this.p.settings.backupKeepPerDay`, ép an toàn `Math.max(1, +v || DEFAULTS.backupKeepPerDay)` theo cùng kiểu ép của `prune()`.
- `prune()`, `scanAll()`, `BACKUP_GAP`, `WashiBackupBrowser`, Journal không đổi; Journal thuần bộ nhớ nên không có gì phải dọn.

## Tech Stack
- JavaScript thuần trên mock Obsidian trong test Node; không thêm dependency; ghép bằng `python3 build.py`.

## Spec
[Spec trần bản sao lưu](../specs/backup-cap.md)

## Global Constraints
- Theo [CONSTRAINTS.md](../CONSTRAINTS.md): mọi checkpoint in `0 lỗi`; không bỏ test cũ; sao lưu chỉ trong `.washi/backup`; thao tác xoá bản dư KHÔNG đụng file vault thật, chỉ trong cây sao lưu.

## Review Focus
- Lọc khớp đúng tên flat của file vừa ghi — không match gần, không xoá bản của file khác.
- Bản MỚI NHẤT luôn được giữ (sắp giảm dần); N nhỏ nhất là 1.
- 5 bản forced cùng ngày (giờ khác nhau) còn đúng 3; test cũ về sao lưu/khôi phục vẫn xanh.

## File Structure
- `docs/`: `specs/backup-cap.md`, `plans/2026-12-16_backup-cap.md`, `tasks/backup-cap.md`, `PROJECT.md`.
- `src/00-header.js`, `src/36-backup.js`, `src/80-plugin.js`.
- `tests/cases.js`, `README.md`, `CHANGELOG.md`.

<a id="task-1"></a>
### Task 1: Trần N bản trong save()
Interfaces: Consumes — `Backup.save`, `backupFlat`, `fs.list`, `fs.remove`, `DEFAULTS.backupKeepPerDay`; Produces — dọn bản dư cùng ngày cùng file sau mỗi lần ghi.
1. Thêm `backupKeepPerDay: 3` vào `DEFAULTS` (`src/00-header.js`).
2. Trong `Backup.save()` (`src/36-backup.js`): sau khi ghi bản mới xong, liệt kê thư mục ngày vừa ghi, lọc các bản có tên khớp đúng `${HHmmss}-${backupFlat(path)}` của file vừa ghi, sắp giảm dần theo phần giờ, `fs.remove` các bản từ thứ N trở đi; sai số adapter thì `console.warn` tiếng Việt và bỏ qua (không chặn lưu).
3. Thêm case test cạnh case trình duyệt sao lưu: dùng `plugin.backup.save(path, content, true)` forced nhiều lần (mỗi lần giờ khác nhau theo pattern test hiện có — xem cách test cũ tạo nhiều bản theo ngày), cùng một file 5 lần + một file khác 2 lần; chạy lại `save` thường để thấy dọn; assert: file thứ nhất còn đúng 3 bản mới nhất trong ngày, file thứ hai còn đủ, thứ tự mới nhất trước giữ nguyên.
4. Chạy `python3 build.py --test && node tests/.bundle.js` — `0 lỗi`.

<a id="task-2"></a>
### Task 2: Cài đặt backupKeepPerDay
Interfaces: Consumes — `num(...)` trong tab cài đặt (`src/80-plugin.js`); Produces — hàng cài đặt *Trần bản mỗi ngày*.
1. Trong `src/80-plugin.js`, thêm `num('Trần bản mỗi ngày', 'Mỗi file giữ tối đa N bản sao lưu mới nhất trong một ngày. Bản cũ hơn trong ngày bị xoá sau lần ghi kế.', 'backupKeepPerDay')` đặt ngay sau hàng *Sao lưu tự động*.
2. Thêm assertion: mở tab cài đặt, kiểm có hàng tên *Trần bản mỗi ngày* và giá trị mặc định `3` (theo pattern các case test cài đặt hiện có).
3. Chạy `python3 build.py --test && node tests/.bundle.js` — `0 lỗi`.

<a id="task-3"></a>
### Task 3: Tài liệu
Interfaces: Consumes — `docs/PROJECT.md`, `README.md`, `CHANGELOG.md`; Produces — tài liệu khớp hành vi.
1. Cập nhật `README.md` (mục sao lưu), `CHANGELOG.md` (**Unreleased → Added**), `docs/PROJECT.md` (hàng Features và Run & verify); tick acceptance criteria của spec/task.
2. Chạy `python3 build.py --test && node tests/.bundle.js` — `0 lỗi`; `bash scripts/check-docs.sh docs/CONSTRAINTS.md docs/specs/backup-cap.md docs/plans/2026-12-16_backup-cap.md docs/tasks/backup-cap.md docs/PROJECT.md README.md CHANGELOG.md` — không FAIL.
