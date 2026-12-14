---
title: Tinh gọn Washi Tasks cho người ADHD
updated: 2026-12-15
spec: ../specs/adhd-simplify.md
plan: ../plans/2026-12-15_adhd-simplify.md
---
# Tinh gọn Washi Tasks cho người ADHD

Stopped at: hoàn tất; chờ review và merge.

## Checkpoint
Sau mỗi task, `python3 build.py --test && node tests/.bundle.js` phải in `... kiểm tra đạt, 0 lỗi`; cuối cùng thêm `bash scripts/check-docs.sh docs/CONSTRAINTS.md docs/specs/adhd-simplify.md docs/plans/2026-12-15_adhd-simplify.md docs/tasks/adhd-simplify.md docs/PROJECT.md`.

- [x] **T1 — Hồ sơ spec, plan, task và constraints**
      Done means: các file tài liệu tồn tại và `bash scripts/check-docs.sh docs/CONSTRAINTS.md docs/specs/adhd-simplify.md docs/plans/2026-12-15_adhd-simplify.md docs/tasks/adhd-simplify.md docs/PROJECT.md` không in FAIL.
      Touches: `docs/CONSTRAINTS.md`, `docs/specs/adhd-simplify.md`, `docs/plans/2026-12-15_adhd-simplify.md`, `docs/tasks/adhd-simplify.md`, `docs/PROJECT.md`
      Detail: [T1](../plans/2026-12-15_adhd-simplify.md#task-1)
- [x] **T2 — Bỏ fusen và brainstorming**
      Done means: `src/55-sticky.js` không còn, không còn settings/lệnh/nút/phím `s` fusen hay lệnh/template brainstorming, `starterFiles` chỉ tạo 2 file; suite xanh và có case dữ liệu fusen cũ không bị xoá.
      Touches: `src/55-sticky.js`, `src/00-header.js`, `src/38-starter.js`, `src/50-board.js`, `src/80-plugin.js`, `styles.css`, `tests/cases.js`, `tests/fixtures/_templates/brainstorming.md`
      Detail: [T2](../plans/2026-12-15_adhd-simplify.md#task-2)
- [x] **T3 — Gọn bảng chính và kết thúc ngày**
      Done means: bảng không còn 2 ô EOD ở sidebar, Sức trong ngày, Domains & nguồn, nút điền gợi ý Review tuần, focusLog, hint/footer; Review tuần là `<details>` đóng sẵn; EOD chỉ còn trong modal không đếm ngược; suite xanh và case roundtrip dữ liệu nguồn/week cũ giữ nguyên.
      Touches: `src/50-board.js`, `src/52-day.js`, `src/76-eod.js`, `src/00-header.js`, `src/80-plugin.js`, `styles.css`, `tests/cases.js`
      Depends on: T2
      Detail: [T3](../plans/2026-12-15_adhd-simplify.md#task-3)
- [x] **T4 — Làm sạch thẻ và hộp chi tiết**
      Done means: thẻ không còn tag/lặp lại/chờ; modal gom type/domain/tag/task cha/lặp lại/Xong khi vào `<details class="wt-d-more">` đóng sẵn và sửa được sau khi mở fold; bảng phím tắt chỉ còn phím lõi; suite xanh.
      Touches: `src/50-board.js`, `src/70-modal.js`, `src/73-modal-pickers.js`, `styles.css`, `tests/cases.js`
      Depends on: T3
      Detail: [T4](../plans/2026-12-15_adhd-simplify.md#task-4)
- [x] **T5 — Báo hết giờ ngoài bảng và đồng hồ thanh trạng thái**
      Done means: thanh trạng thái hiện `mm:ss` mỗi tick và xoá khi dừng/hết giờ; hết giờ gọi `Notification` khi tồn tại và được phép, không gọi khi thiếu quyền; suite xanh.
      Touches: `src/50-board.js`, `src/80-plugin.js`, `tests/mock.js`, `tests/cases.js`
      Depends on: T4
      Detail: [T5](../plans/2026-12-15_adhd-simplify.md#task-5)
- [x] **T6 — Ngày mới tự vào Làm ngay và cập nhật tài liệu**
      Done means: `wtStartDay` đưa "Mai làm đầu tiên" còn được giữ vào `now` khi trống và không ghi đè khi `now` có việc; README/PROJECT/CHANGELOG/spec/task khớp; test in `0 lỗi` và `check-docs.sh` sạch.
      Touches: `src/50-board.js`, `tests/cases.js`, `README.md`, `docs/PROJECT.md`, `CHANGELOG.md`, `docs/specs/adhd-simplify.md`, `docs/tasks/adhd-simplify.md`
      Depends on: T5
      Detail: [T6](../plans/2026-12-15_adhd-simplify.md#task-6)
