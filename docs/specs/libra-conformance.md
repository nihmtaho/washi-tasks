---
title: Rà soát washi-tasks theo quy ước libra
updated: 2026-12-13
---
# Rà soát washi-tasks theo quy ước libra

## Problem
Repo đã có `docs/PROJECT.md` và `AGENTS.md`, nhưng chưa có spec/task cho công việc hiện tại. Tài liệu người dùng lệch code ở hai chỗ (đường dẫn vault cá nhân trong `README.md`, mô tả file mẫu thiếu brainstorming), một số hành vi chưa có case trong `tests/cases.js`, và hai chỗ tạo thư mục đi thẳng vào vault thay vì qua Journal.

## Use cases
1. Người bảo trì mở `docs/specs/` và `docs/tasks/` thấy được mục tiêu, phạm vi và điểm dừng của đợt rà soát.
2. Người đọc `README.md` không thấy đường dẫn vault cá nhân, và bảng cấu trúc code mô tả đúng ba file mẫu mà `src/38-starter.js` tạo.
3. Chạy test thấy các hành vi mở lại việc, nguồn (Domains & nguồn), menu/kéo thả thẻ và lệnh chuyển lưu trữ đều có case.
4. Tạo task hoặc chuyển file trong thư mục nhiều cấp vẫn chạy, và thao tác tạo thư mục đi qua Journal.

## Structure
- `docs/specs/libra-conformance.md`, `docs/tasks/libra-conformance.md` — hồ sơ của đợt rà soát.
- `README.md` — bỏ đường dẫn cá nhân, sửa mô tả starter.
- `docs/PROJECT.md` — thêm việc rename `wt` vào `Next`, ghi quyết định về phạm vi.
- `tests/cases.js` — thêm case cho các hành vi chưa phủ.
- `src/80-plugin.js` — dùng `Journal.ensureFolder` khi tạo thư mục task.

## Code style
- Theo `src/*.js` hiện có: hàm và thuộc tính mới trên lớp Obsidian mang tiền tố `wt`; giao diện và thông báo bằng tiếng Việt.
- Test viết trong `tests/cases.js`, chạy trên mock Obsidian, theo mẫu `env()` và `run()` sẵn có.

## Test plan
- `python3 build.py --test && node tests/.bundle.js` — toàn bộ suite phải xanh, số kiểm tra tăng.
- `bash scripts/check-docs.sh docs/PROJECT.md docs/specs/libra-conformance.md docs/tasks/libra-conformance.md` — tài liệu đúng định dạng.
- `grep -rn "C:\\\\Users\|Documents\\\\Obsidians" README.md docs/` — không còn đường dẫn vault cá nhân.

## Acceptance criteria
- [x] Spec và task tồn tại, `check-docs.sh` xanh.
- [x] `README.md` không còn đường dẫn vault cá nhân và mô tả đúng ba file mẫu.
- [x] `tests/cases.js` có case cho mở lại việc, nguồn, menu/kéo thả thẻ, lệnh lưu trữ.
- [x] `createTaskFile` và `moveTaskFile` tạo thư mục qua Journal.
- [x] `python3 build.py --test && node tests/.bundle.js` in `0 lỗi`.

## Out of scope
- Rename ~550 tham chiếu thuộc tính `WashiBoard` sang tiền tố `wt`; tách thành task kế tiếp vì diff lớn và không đổi hành vi.
- Viết spec/task hồi tố cho từng feature cũ.
- Đổi giao diện, định dạng markdown hoặc hành vi người dùng.
