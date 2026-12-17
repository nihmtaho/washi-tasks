---
title: Kéo thả thẻ bằng pointer events
updated: 2026-12-17
spec: ../specs/pointer-drag.md
plan: ../plans/2026-12-17_pointer-drag.md
---
# Kéo thả thẻ bằng pointer events

Stopped at: hoàn tất; chờ review và merge.

## Checkpoint
Sau mỗi task, `python3 build.py --test && node tests/.bundle.js` phải in `... kiểm tra đạt, 0 lỗi`; cuối cùng thêm `bash scripts/check-docs.sh docs/specs/pointer-drag.md docs/plans/2026-12-17_pointer-drag.md docs/tasks/pointer-drag.md docs/PROJECT.md docs/specs/board-ux.md README.md CHANGELOG.md`.

- [x] **T1 — Nền tảng mock, tay nắm kéo và CSS**
      Done means: mock có pointer capture/`elementFromPoint`/event `window`; thẻ now và thẻ thường có `.wt-drag-handle` với nhãn tiếng Việt, dòng Đã xong không có; thẻ không còn `draggable="true"`; CSS có `touch-action:none`, vùng 40px ở cả hai media, ghost `pointer-events:none`, placeholder dùng token và rule reduced-motion riêng; suite in `0 lỗi`.
      Touches: `tests/mock.js`, `src/50-board.js`, `src/61-drag.js`, `styles.css`, `tests/cases.js`
      Detail: [T1](../plans/2026-12-17_pointer-drag.md#task-1)
- [x] **T2 — Kéo chuột/bút, ghost, placeholder, thả và hủy**
      Done means: chuột/bút kéo sau ngưỡng 6px, ghost `translate3d`, zone `.is-over`, placeholder đúng vị trí trong today/3 làn; thả giữ ngữ nghĩa `wtMove` (now/today/done, giới hạn 3, status, Journal/undo) và quy đổi đúng chỉ số model khi làn đích có thẻ ẩn; `pointercancel`/`Escape`/`lostpointercapture`/`blur` hủy không đổi dữ liệu, dọn UI và đưa `this.drag`/`wtDragPending` về `null`; control không bắt đầu kéo, click vẫn chạy; suite in `0 lỗi`.
      Touches: `src/61-drag.js`, `src/50-board.js`, `tests/cases.js`
      Depends on: T1
      Detail: [T2](../plans/2026-12-17_pointer-drag.md#task-2)
- [x] **T3 — Cảm ứng, màn hẹp, reduced-motion và bảo vệ hành vi cũ**
      Done means: cảm ứng chỉ kéo từ `.wt-drag-handle`, thân thẻ giữ cuộn trang, kéo đổi làn được ở `window.innerWidth = 390`; reduced-motion không transition/rotation/animation mà vẫn thả đúng; case kéo bước HTML5, Alt+↑/↓, nút chuyển làn, lọc Backlog, `content-visibility` vẫn xanh; suite in `0 lỗi`.
      Touches: `src/61-drag.js`, `tests/cases.js`
      Depends on: T2
      Detail: [T3](../plans/2026-12-17_pointer-drag.md#task-3)
- [x] **T4 — Tài liệu**
      Done means: `README.md`, `CHANGELOG.md`, `docs/PROJECT.md`, `docs/specs/board-ux.md` khớp hành vi pointer drag; hai hàng Features ý 9 và 10 chuyển `done`; acceptance criteria của spec/task được tick; `Stopped at` được cập nhật; suite in `0 lỗi`; `check-docs.sh` toàn bộ không FAIL.
      Touches: `README.md`, `CHANGELOG.md`, `docs/PROJECT.md`, `docs/specs/pointer-drag.md`, `docs/specs/board-ux.md`, `docs/tasks/pointer-drag.md`
      Depends on: T3
      Detail: [T4](../plans/2026-12-17_pointer-drag.md#task-4)
