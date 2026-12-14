---
title: Rà soát washi-tasks theo quy ước libra
updated: 2026-12-13
spec: ../specs/libra-conformance.md
---
# Rà soát washi-tasks theo quy ước libra

Stopped at: hoàn tất; chờ review và merge.

## Checkpoint
Sau mỗi task, `python3 build.py --test && node tests/.bundle.js` phải xanh; cuối cùng thêm `bash scripts/check-docs.sh docs/PROJECT.md docs/specs/libra-conformance.md docs/tasks/libra-conformance.md`.

- [x] **T1 — Tạo spec và task**
      Done means: hai file tồn tại và `check-docs.sh` xanh.
      Touches: `docs/specs/libra-conformance.md`, `docs/tasks/libra-conformance.md`
- [x] **T2 — Sửa tài liệu lệch code**
      Done means: `README.md` không còn đường dẫn vault cá nhân và mô tả `src/38-starter.js` đúng ba file mẫu.
      Touches: `README.md`, `docs/RELEASE.md`, `manifest.json`, `src/00-header.js`
- [x] **T3 — Thêm case cho hành vi chưa phủ**
      Done means: có case cho mở lại việc, nguồn, menu/kéo thả thẻ, lệnh lưu trữ; suite xanh và số kiểm tra tăng.
      Touches: `tests/cases.js`, `tests/mock.js`
- [x] **T4 — Tạo thư mục qua Journal**
      Done means: `createTaskFile` và `moveTaskFile` dùng `Journal.ensureFolder` khi có Journal; suite xanh.
      Touches: `src/80-plugin.js`
- [x] **T5 — Cập nhật PROJECT.md và xác minh cuối**
      Done means: `Next` ghi việc rename `wt`; test và docs check đều xanh.
      Touches: `docs/PROJECT.md`
