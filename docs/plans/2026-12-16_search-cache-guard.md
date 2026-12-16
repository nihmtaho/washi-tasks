---
title: Kế hoạch canh tìm kiếm không đọc lại file
updated: 2026-12-16
spec: ../specs/search-cache-guard.md
---
# Kế hoạch canh tìm kiếm không đọc lại file

## Goal
Một case test canh tính chất "đường tìm `Mod+K` không đọc file"; không có code sản xuất nào thay đổi vì tính chất đã thỏa từ 0.20.0.

## Architecture
- Guard nằm trọn trong `tests/cases.js`: bọc các điểm đọc file của mock (`vault.read`, `vault.cachedRead`, hoặc đếm `fsys.get` qua vá tạm theo pattern `try/finally` đã dùng ở case giả `Date` và case vá `Setting.prototype.setName`).
- Trình tự: `env()` → `settle` cho bảng và `wtLoadInfo` chạy xong → chốt mốc đếm → mở `Mod+K` qua `fire('keydown', { key: 'k', ctrlKey: true })` → `wtUpdate` 2–3 truy vấn (title, callout, Inbox) → khẳng định mốc không đổi.
- `wtPick` (mở chi tiết đọc đúng file được chọn) ngoài guard, không assert.

## Tech Stack
- Test Node trên mock Obsidian; không thêm dependency; ghép bằng `python3 build.py`.

## Spec
[Spec canh tìm kiếm](../specs/search-cache-guard.md)

## Global Constraints
- Theo [CONSTRAINTS.md](../CONSTRAINTS.md): mọi checkpoint in `0 lỗi`; không bỏ test cũ; không đụng vault thật.

## Review Focus
- Mốc đếm chốt SAU khi bảng tải xong để không đếm nhầm read khởi tạo.
- Vá tạm luôn được trả lại trong `finally`; case tự sạch sau khi chạy.
- Không file `src/` nào đổi trong task này.

## File Structure
- `docs/`: `specs/search-cache-guard.md`, `plans/2026-12-16_search-cache-guard.md`, `tasks/search-cache-guard.md`, `PROJECT.md`.
- `tests/cases.js`.

<a id="task-1"></a>
### Task 1: Case canh đọc file trong Mod+K
Interfaces: Consumes — `WashiSearchModal.wtUpdate`, mock `vault.read`/`cachedRead`/`fsys`; Produces — case `tìm kiếm Mod+K không phát sinh đọc file`.
1. Thêm case vào `tests/cases.js` cạnh case tìm kiếm hiện có: bọc bộ đếm read theo pattern vá tạm `try/finally` của file; `env()` + `settle`; chốt mốc; mở `Mod+K`; `wtUpdate('Tên task dev')`, `wtUpdate('Vì sao làm')`, `wtUpdate('đặc biệt')`; `eq` mốc không đổi; đóng modal.
2. Chạy `python3 build.py --test && node tests/.bundle.js` — case xanh ngay (tính chất đã thỏa); nếu đỏ, dừng và báo thay vì sửa `src/`.
3. Xác nhận `git status` chỉ thấy `tests/cases.js` đổi.

<a id="task-2"></a>
### Task 2: Tài liệu
Interfaces: Consumes — `docs/PROJECT.md`; Produces — tài liệu khớp.
1. Cập nhật `docs/PROJECT.md` (hàng Features ý 6 → done, Run & verify số test mới); tick acceptance criteria của spec/task. Không đụng `README.md`/`CHANGELOG.md` (guard không phải hành vi người dùng nhìn thấy).
2. Chạy `python3 build.py --test && node tests/.bundle.js` — `0 lỗi`; `bash scripts/check-docs.sh docs/CONSTRAINTS.md docs/specs/search-cache-guard.md docs/plans/2026-12-16_search-cache-guard.md docs/tasks/search-cache-guard.md docs/PROJECT.md` — không FAIL.
