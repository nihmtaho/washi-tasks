---
title: Kế hoạch nhân bản task có callout và các bước
updated: 2026-12-17
spec: ../specs/duplicate-task.md
---
# Kế hoạch nhân bản task có callout và các bước

## Goal
Thêm thao tác nhân bản task từ hộp chi tiết, menu `⋯` của thẻ và lệnh `duplicate-task`: tạo file task mới với mã kế tiếp, sao chép nguyên văn 4 callout/Các bước/Xong khi/field, đổi trạng thái sang `Todo`, đưa task mới vào đầu Chờ làm, hoàn tác được bằng một bước Journal và không chạm file nguồn.

## Architecture
- `src/20-markdown.js`: `duplicateTaskCopy(text, oldId, newId)` là helper top-level cạnh `repeatCopy`, thao tác thuần chuỗi trên frontmatter (bỏ `done:`, đổi `id:`/`status:`/`created:` nếu có) và các dòng H1 (`# ...`); giữ nguyên body, không đổi parser/serializer.
- `src/50-board.js`: `WashiBoard.wtDuplicate(key)` là async method mới cạnh `wtNewTask`. Nó kiểm tra task/file nguồn, chặn khi còn `wtRetry` hoặc đang nhân bản, đọc text nguồn, sinh `newId = plugin.nextTaskId(model)`, dựng đích trong `tasksFolder`, chặn ghi đè nếu đích đã có, tạo file bằng `vault.create(dest, duplicateTaskCopy(text, t.id, newId))`, đánh dấu `j.created(dest)`, đọc frontmatter nguồn để tính `urgent`/`due`/`path`, rồi gọi một `wtCommit` thêm task vào `model.tasks` và `m.lanes.todo.unshift(newId)` với nhãn `Đã nhân bản ${newId} từ ${t.id || 'việc'}.`. `wtMenu` thêm mục `Nhân bản task` icon `copy`.
- `src/70-modal.js`: `TaskModal.wtDrawFoot` thêm `wtIconBtn('copy', 'Nhân bản task', 'wt-d-duplicate', ...)` trong nhánh `if (t)`, gọi `this.wtRun(() => v.wtDuplicate(k))`.
- `src/80-plugin.js`: lệnh `duplicate-task` tên `Nhân bản task đang chọn` lấy view qua `activate()`, tìm thẻ từ `document.activeElement.closest('.wt-card[data-key]')` (hoặc thẻ đang chọn nếu có), gọi `view.wtDuplicate(key)`; không có thẻ thì Notice `Chọn một thẻ trước khi nhân bản.`.
- `tests/cases.js`: thêm case TDD cho helper (a), nút footer (b), menu (c), lệnh (d), gọi liên tiếp (e) và các đường lỗi/hoàn tác.

## Tech Stack
- JavaScript thuần chạy trên mock Obsidian trong Node; không thêm dependency; ghép bằng `python3 build.py`.

## Spec
[Spec nhân bản task có callout và các bước](../specs/duplicate-task.md)

## Global Constraints
- Theo [CONSTRAINTS.md](../CONSTRAINTS.md): mọi checkpoint in `0 lỗi`; không bỏ hay nới test cũ; không đổi định dạng markdown/parser/serializer; không thêm dependency; giao diện, thông báo và comment tiếng Việt; thành viên mới trên lớp Obsidian mang tiền tố `wt`.
- Mọi thao tác ghi file đi qua Journal (`j.created`, `wtCommit`/`snap`) để hoàn tác được; không chạm file task nguồn; không sửa `main.js` trực tiếp.

## Review Focus
- `duplicateTaskCopy` chỉ đổi `id`, `status: Todo`, `created: today()`, bỏ `done:`, thay mã trong H1; 4 callout, Các bước (kể cả tick cũ), Xong khi, `type/priority/due/parent/domain/tags/repeat` và body giữ nguyên; file không frontmatter vẫn copy body và đổi H1.
- `wtDuplicate` trả về boolean/promise hợp lý; chặn task/file nguồn thiếu bằng Notice tiếng Việt, không tạo task mồ côi; chặn ghi đè đích; `urgent`/`due`/`path` đúng; thêm vào đầu `lanes.todo`; một `wtCommit`/một bước Journal; flush + một `undo()` xoá file mới và khôi phục `task-manager.md`/model, file nguồn nguyên vẹn.
- Hai lần gọi liên tiếp tạo `TASK-003`/`TASK-004` không ghi đè; khi `wtPersist` lỗi còn `wtRetry`, bấm *Thử lại* chỉ ghi bảng và gọi nhân bản lần nữa báo Notice không tạo thêm file.
- Nút footer `.wt-d-duplicate` có icon `copy`, aria-label `Nhân bản task`, không phá nút footer hiện có; menu `⋯` có mục `Nhân bản task`; lệnh `duplicate-task` dùng thẻ focus và báo `Chọn một thẻ trước khi nhân bản.` khi không có thẻ.
- Test cũ (tạo task, undo, modal, menu, token, phím tắt, roundtrip) giữ nguyên và xanh; `check-docs.sh` sạch.

## File Structure
- `src/20-markdown.js`, `src/50-board.js`, `src/70-modal.js`, `src/80-plugin.js`, `tests/cases.js`.
- `docs/specs/duplicate-task.md`, `docs/plans/2026-12-17_duplicate-task.md`, `docs/tasks/duplicate-task.md`, `docs/PROJECT.md`.
- `README.md`, `CHANGELOG.md`.

<a id="task-1"></a>
### Task 1: Bản sao task nguyên văn và thao tác nhân bản
1. Viết case test trước trong `tests/cases.js` cho `duplicateTaskCopy` và chạy thấy đỏ: dùng fixture `TASK-001` có thêm `done:`, `repeat:`, `tags:`, bước đã tick và Xong khi có nội dung; kiểm tra body 4 callout/Các bước/Xong khi/field giữ nguyên, `id`/`status: Todo`/`created: today()`, bỏ `done:`, H1 mới, file gốc không đổi, file không frontmatter vẫn đổi H1, parser đọc đúng kết quả.
2. Thêm `duplicateTaskCopy(text, oldId, newId)` vào `src/20-markdown.js` cạnh `repeatCopy`, chỉ sửa frontmatter `id`/`status`/`created` (nếu có), xoá dòng `done:`, thay `oldId` trong dòng H1; không đổi parser/serializer hay body.
3. Thêm `WashiBoard.wtDuplicate(key)` vào `src/50-board.js`: kiểm tra task nguồn, file nguồn, `wtRetry` và cờ in-flight; đọc text nguồn; sinh `newId = plugin.nextTaskId(model)`; dựng đích `${normalizePath(s.tasksFolder)}/${newId}.md`; kiểm tra đích chưa tồn tại; `vault.create(dest, duplicateTaskCopy(text, t.id, newId))` rồi `j.created(dest)`; đọc `readFm(splitTaskDoc(text).fmText)` tính `urgent`/`due`/`path`; gọi một `wtCommit` thêm task vào `model.tasks` và đầu `lanes.todo` với nhãn `Đã nhân bản ${newId} từ ${t.id || 'việc'}.`.
4. Thêm case test hoàn tác và lỗi: gọi `wtDuplicate('TASK-001')`, kiểm tra file mới/model/nhãn, `flush(j)` rồi một `undo()` xoá file mới + khôi phục `task-manager.md`/model; gọi liên tiếp hai lần tạo `TASK-003`/`TASK-004` không ghi đè; nguồn thiếu báo Notice không tạo file. Chạy `python3 build.py --test && node tests/.bundle.js` — `0 lỗi`.

<a id="task-2"></a>
### Task 2: Lối vào footer, menu và lệnh duplicate-task
1. Viết các case test trước trong `tests/cases.js` và chạy thấy đỏ: (b) mở `TaskModal` của `TASK-001`, bấm `.wt-d-duplicate`, kiểm tra file `TASK-003`, model đầu `lanes.todo`, `title`/`due`/`urgent`/`path`, H1/callout/steps, file gốc nguyên vẹn, một bước Journal và một `undo()`; (c) mở menu `⋯` của `TASK-002`, tìm mục `Nhân bản task`, gọi callback và kiểm tra tương tự; (d) đặt thẻ đang focus rồi gọi `plugin.cmds['duplicate-task'].callback()`, sau đó bỏ focus và kiểm tra Notice `Chọn một thẻ trước khi nhân bản.` không tạo file; (e) gọi liên tiếp tạo `TASK-003`/`TASK-004`.
2. Trong `TaskModal.wtDrawFoot` (`src/70-modal.js`), thêm `wtIconBtn(f, 'copy', 'Nhân bản task', 'wt-d-duplicate', () => this.wtRun(() => v.wtDuplicate(k)))` bên trong `if (t)`, giữ nguyên các nút hiện có.
3. Trong `wtMenu` (`src/50-board.js`), thêm mục `Nhân bản task` icon `copy` gọi `this.wtDuplicate(key)`; trong `src/80-plugin.js`, đăng ký lệnh `duplicate-task` tên `Nhân bản task đang chọn`, lấy view qua `activate()`, tìm thẻ qua `document.activeElement.closest('.wt-card[data-key]')` (dự phòng thẻ đang chọn), gọi `view.wtDuplicate(key)`, không có thẻ thì `new Notice('Chọn một thẻ trước khi nhân bản.')`.
4. Kiểm tra đường lỗi `wtRetry`: khi `wtPersist` lỗi, bấm *Thử lại* chỉ ghi lại bảng, gọi `wtDuplicate` thêm lần nữa báo Notice và không tạo file trùng; chạy `python3 build.py --test && node tests/.bundle.js` — `0 lỗi`.

<a id="task-3"></a>
### Task 3: Tài liệu và kiểm tra cuối
1. Tick acceptance criteria trong `docs/specs/duplicate-task.md` và các checkbox T1–T3 trong `docs/tasks/duplicate-task.md`; cập nhật `Stopped at` thành `hoàn tất; chờ review và merge.`.
2. Cập nhật `docs/PROJECT.md`: hàng Features `Nhân bản task có callout và các bước` sang `done` kèm link spec/plan/task, `updated: 2026-12-17`, và `## Run & verify` với ngày 2026-12-17, số kiểm tra thật, dung lượng `main.js`.
3. Cập nhật `README.md` thêm mục `## Nhân bản task`; cập nhật `CHANGELOG.md` mục `## [Unreleased]` → `### Added` thêm một dòng mô tả, không xoá mục cũ.
4. Chạy `python3 build.py --test && node tests/.bundle.js` — `0 lỗi`; chạy `bash scripts/check-docs.sh docs/specs/duplicate-task.md docs/plans/2026-12-17_duplicate-task.md docs/tasks/duplicate-task.md docs/PROJECT.md README.md CHANGELOG.md` — không FAIL.
