---
title: Lọc toàn bảng theo tag/type/domain và thu gọn Backlog
updated: 2026-12-17
spec: ../specs/board-filter.md
plan: ../plans/2026-12-17_board-filter.md
---
# Lọc toàn bảng theo tag/type/domain và thu gọn Backlog

Stopped at: hoàn tất; chờ review và merge.

## Checkpoint
Sau mỗi task, `python3 build.py --test && node tests/.bundle.js` phải in `... kiểm tra đạt, 0 lỗi`; cuối cùng thêm `bash scripts/check-docs.sh docs/specs/board-filter.md docs/plans/2026-12-17_board-filter.md docs/tasks/board-filter.md docs/PROJECT.md README.md CHANGELOG.md`.

- [x] **T1 — Spec, plan, task và trạng thái ban đầu**
      Done means: ba file spec/plan/task tồn tại đúng cấu trúc; hàng ý 12 trong `docs/PROJECT.md` được cập nhật; `check-docs.sh` cho các file tài liệu không FAIL.
      Touches: `docs/specs/board-filter.md`, `docs/plans/2026-12-17_board-filter.md`, `docs/tasks/board-filter.md`, `docs/PROJECT.md`
      Detail: [T1](../plans/2026-12-17_board-filter.md#task-1)
- [x] **T2 — Metadata, bộ lọc Backlog và lọc toàn bảng**
      Done means: `wtLoadInfo` có `type`/`domain` đã chuẩn hoá và `wtInfoSig` phản ánh chúng; thanh `.wt-filter-bar` có ô text cũ, 3 select lấy option đúng, nút `Xoá lọc`, summary; lọc AND toàn bảng + Inbox only theo chữ `.wt-title` (không khớp nút hành động) + summary/counts/empty hint đúng; Esc, `Xoá lọc`, state qua `wtRender`, không ghi file/cài đặt; `j`/`k` bỏ thẻ ẩn; CSS thanh lọc và `[hidden]`; case test mới xanh, suite `0 lỗi`.
      Touches: `src/50-board.js`, `src/51-board-util.js`, `styles.css`, `tests/cases.js`
      Depends on: T1
      Detail: [T2](../plans/2026-12-17_board-filter.md#task-2)
- [x] **T3 — Thu gọn danh sách dài và hồi quy 500 thẻ**
      Done means: mỗi làn Backlog hiện tối đa 12 thẻ khi không lọc, có nút `Hiện thêm ${total - 12} việc`/`Thu gọn`; số đếm làn `12/${total}` hoặc `String(total)`; khi lọc bỏ giới hạn 12, ẩn nút và thấy thẻ sâu trong làn; xoá lọc về thu gọn trừ làn đã mở; DOM giữ đủ thẻ; `wtCards` bỏ thẻ hidden và kéo thả quy đổi đúng chỉ số model khi có thẻ ẩn; case 500 thẻ được cập nhật có chủ đích cho hành vi mới và xanh; các case Backlog cũ vẫn xanh; suite `0 lỗi`.
      Touches: `src/50-board.js`, `src/61-drag.js`, `styles.css`, `tests/cases.js`
      Depends on: T2
      Detail: [T3](../plans/2026-12-17_board-filter.md#task-3)
- [x] **T4 — Tài liệu, kiểm tra và chốt**
      Done means: `docs/PROJECT.md` hàng ý 12 ở `done` kèm mô tả bộ lọc + thu gọn + link spec/plan/task, `Run & verify` khớp số kiểm tra thật và `main.js`; `README.md` mục lọc Backlog viết lại; `CHANGELOG.md` có dòng Added/Changed ghi rõ cập nhật case 500 thẻ; acceptance criteria và T1–T4 được tick; `Stopped at: hoàn tất; chờ review và merge.`; suite `0 lỗi`; `check-docs.sh` toàn bộ sáu file không FAIL.
      Touches: `docs/PROJECT.md`, `docs/specs/board-filter.md`, `docs/tasks/board-filter.md`, `README.md`, `CHANGELOG.md`
      Depends on: T3
      Detail: [T4](../plans/2026-12-17_board-filter.md#task-4)
