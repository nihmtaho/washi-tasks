---
title: Nhân bản task có callout và các bước
updated: 2026-12-17
---
# Nhân bản task có callout và các bước

## Problem
Người dùng thường cần tạo một việc mới gần giống một task đã có (cùng 4 callout, Các bước, Xong khi, type/priority/due/parent/domain/tags/repeat) mà không phải chép tay từng phần. Hiện chưa có thao tác nhân bản: nếu tạo task mới rồi mở file gốc chép nội dung thì dễ mất callout, quên đổi mã hoặc để lại trạng thái Done và ngày done của task cũ.

## Use cases
1. Trong hộp chi tiết task, người dùng bấm nút icon *Nhân bản task* ở footer. Plugin tạo file task mới trong `tasksFolder` với mã kế tiếp từ `nextTaskId`, sao chép nguyên văn toàn bộ nội dung file nguồn sang file mới, chỉ đổi `id:` thành mã mới, `status:` thành `Todo`, `created:` thành ngày hôm nay (nếu các dòng này có mặt), xoá dòng `done:` nếu có và thay mã cũ bằng mã mới trong dòng H1 `# ...`. File nguồn không bị chạm. Task mới được thêm vào `model.tasks` và đầu `lanes.todo` (Chờ làm), với `title` lấy từ task nguồn, `due = fromShort(fm.due) || t.due || ''`, `urgent = t.urgent || priority === 'P1'`, `path` tương đối từ thư mục bảng đến file mới.
2. Người dùng mở menu `⋯` của thẻ và chọn *Nhân bản task*, hoặc chạy lệnh bảng lệnh `duplicate-task` (*Nhân bản task đang chọn*) khi một thẻ đang được focus. Cả hai lối vào chạy cùng một thao tác `wtDuplicate(key)`. Nếu lệnh không tìm thấy thẻ đang focus/đang chọn thì báo Notice tiếng Việt `Chọn một thẻ trước khi nhân bản.` và không tạo file.
3. Sau khi nhân bản, người dùng có thể hoàn tác bằng một lần `undo()`: file mới bị xoá, `task-manager.md` và model trở về như trước, file nguồn vẫn nguyên vẹn. Gọi nhân bản liên tiếp hai lần tạo hai mã khác nhau (`TASK-003`, `TASK-004`) và không ghi đè nhau. Khi task hoặc file nguồn không còn tồn tại, plugin báo Notice tiếng Việt và không tạo task mồ côi. Nếu đích đã tồn tại, plugin không ghi đè. Nếu `wtPersist` lỗi và còn `wtRetry`, bấm *Thử lại* chỉ ghi lại bảng chứ không tạo thêm file, giữ lại `created` của file mới để một lần `undo()` sau đó vẫn xoá file; gọi nhân bản lần nữa khi còn `wtRetry` báo Notice và không tạo thêm file trùng.

## Structure
- `src/20-markdown.js`: thêm hàm top-level `duplicateTaskCopy(text, oldId, newId)` ngay cạnh `repeatCopy`. Hàm chỉ thao tác trên chuỗi:
  - Nếu file bắt đầu bằng khối frontmatter `---` ... `---`: bỏ các dòng `done:`, thay `id:` bằng `id: ${newId}`, `status:` bằng `status: Todo`, `created:` bằng `created: ${today()}` nếu dòng đó có mặt; mọi field khác (`type`, `priority`, `due`, `parent`, `domain`, `tags`, `repeat`, …) và mọi dòng không khớp giữ nguyên. Không tự thêm field nếu thiếu.
  - Nếu không có frontmatter: vẫn sao chép toàn bộ nội dung và thay H1.
  - Với mọi dòng H1 `# ...` có `oldId`, thay `oldId` bằng `newId`; không sửa dòng khác trong body.
  - Không có logic uncheck bước, xoá Nhật ký, đổi hạn hay chuẩn hoá callout — đó là hành vi của `repeatCopy`.
- `src/50-board.js`: thêm phương thức `WashiBoard.wtDuplicate(key)` (async, trả về `boolean`/promise hợp lý) gần `wtNewTask` và thêm mục menu `Nhân bản task` (icon `copy`) trong `wtMenu` gọi `this.wtDuplicate(key)`. `wtDuplicate` kiểm tra `model.tasks.get(key)`, `wtTaskFile(t)`, `wtRetry`, đọc file nguồn, sinh `newId = plugin.nextTaskId(model)`, dựng đích `${normalizePath(s.tasksFolder)}/${newId}.md`, kiểm tra đích chưa tồn tại rồi `vault.create(dest, duplicateTaskCopy(text, t.id, newId))` + `j.created(dest)`. Sau đó đọc frontmatter nguồn qua `readFm(splitTaskDoc(text).fmText)`, tính `urgent`/`due`/`path` và gọi đúng một `wtCommit` thêm task mới vào `model.tasks` và `m.lanes.todo.unshift(newId)` với nhãn `Đã nhân bản ${newId} từ ${t.id || 'việc'}.`. Toàn bộ là một bước Journal: flush + một `undo()` xoá file mới và khôi phục bảng/model. Khi `wtPersist` lỗi, `wtRetry.journal` giữ `j.cur` (gồm `created` của đích) và `wtRetryCommit` khôi phục/gộp change đó trước khi ghi lại để `undo()` sau *Thử lại* vẫn xoá file mới. Kiểm tra cờ in-flight để hai lần bấm sát nhau không ghi đè và khi `wtRetry` còn tồn tại thì báo Notice, không tạo thêm file.
- `src/70-modal.js`: trong `TaskModal.wtDrawFoot`, bên trong nhánh `if (t)`, thêm nút icon `copy` với aria-label `Nhân bản task`, class `wt-d-duplicate`, gọi `this.wtRun(() => v.wtDuplicate(k))`; không đổi các nút footer hiện có.
- `src/80-plugin.js`: đăng ký lệnh `duplicate-task` tên `Nhân bản task đang chọn`; lấy view qua `activate()`, tìm thẻ qua `document.activeElement.closest('.wt-card[data-key]')` (dự phòng thẻ đang chọn nếu có), gọi `view.wtDuplicate(key)`; không có thẻ thì `new Notice('Chọn một thẻ trước khi nhân bản.')`. Không đổi các lệnh cũ.
- `tests/cases.js`: thêm các case TDD cho helper, nút footer, mục menu, lệnh bảng lệnh, hai lần gọi liên tiếp và các đường lỗi/hoàn tác.
- Tài liệu: `docs/PROJECT.md`, `README.md`, `CHANGELOG.md`, và bộ `docs/specs/duplicate-task.md`, `docs/plans/2026-12-17_duplicate-task.md`, `docs/tasks/duplicate-task.md`.

## Code style
- Theo `src/20-markdown.js` (`repeatCopy`): helper top-level thuần chuỗi, không thêm dependency, không đổi parser/serializer.
- Theo `src/50-board.js` và `src/75-newtask.js`: thành viên mới trên `WashiBoard` bắt đầu bằng `wt`; thao tác ghi file đi qua Journal (`j.created`, `j.snap` trong `wtCommit`) và thông báo qua `wtAnnounce`/Notice tiếng Việt; không dùng `innerHTML`.
- Theo `src/70-modal.js`: nút chỉ có icon dùng `wtIconBtn` với `aria-label` tiếng Việt và class `wt-d-*`.
- Không thêm npm, bundler, dependency hay CSS mới bắt buộc; không sửa `main.js` trực tiếp.

## Test plan
- Chạy `python3 build.py --test && node tests/.bundle.js` — dòng cuối phải in `... kiểm tra đạt, 0 lỗi`; test cũ giữ nguyên và vẫn xanh.
- Case helper (a): `duplicateTaskCopy` trên fixture `TASK-001` (có thêm `done:`, `repeat:`, `tags:`, bước đã tick, Xong khi có nội dung) giữ nguyên 4 callout, Các bước, Xong khi và toàn bộ body sau H1; đổi `id`, `status: Todo`, `created: today()`, xoá `done:`, đổi H1; file nguồn không đổi; không frontmatter vẫn copy body và thay H1; `splitTaskDoc`/`readFm`/`readCallouts`/`stepSection`/`goalItems` đọc đúng kết quả và các test roundtrip hiện có vẫn xanh.
- Case footer (b): mở `TaskModal` của `TASK-001`, bấm `.wt-d-duplicate`; tạo `tasks/items/TASK-003.md`, model thêm vào đầu `lanes.todo`, `title`/`due`/`urgent`/`path` đúng; file mới có H1 mới, 4 callout và Các bước giữ nguyên, `status: Todo`; file gốc nguyên vẹn; `flush(j)` rồi một `undo()` xoá file mới, khôi phục `task-manager.md` và model; `j.history` là một bước với nhãn `Đã nhân bản TASK-003 từ TASK-001.`.
- Case menu (c): mở menu `⋯` của `TASK-002`, tìm mục `Nhân bản task`, gọi callback; tạo `TASK-003`, model/đầu Chờ làm/H1 đúng, hoàn tác một bước xoá file và khôi phục bảng.
- Case lệnh (d): đặt `document.activeElement` là thẻ `TASK-002`, gọi `plugin.cmds['duplicate-task'].callback()`; nhân bản đúng thẻ focus. Sau đó bỏ focus, gọi lại; có Notice `Chọn một thẻ trước khi nhân bản.` và không tạo file.
- Case liên tiếp (e): gọi `wtDuplicate('TASK-001')` hai lần liên tiếp; tạo hai file `TASK-003`/`TASK-004` với H1 và nội dung riêng, không ghi đè nhau; model có đủ hai task ở đầu Chờ làm.
- Failure path: task/file nguồn không tồn tại báo Notice tiếng Việt và không tạo task mồ côi; khi `wtPersist` lỗi và còn `wtRetry`, bấm *Thử lại* hoặc gọi `wtDuplicate` lần nữa không tạo thêm file trùng; đích đã tồn tại không bị ghi đè.
- Docs: `bash scripts/check-docs.sh docs/specs/duplicate-task.md docs/plans/2026-12-17_duplicate-task.md docs/tasks/duplicate-task.md docs/PROJECT.md README.md CHANGELOG.md` — không FAIL.

## Out of scope
- Không đổi định dạng markdown, parser/serializer, `task-manager.md` hay bất kỳ field nào khác ngoài `id`/`status`/`created`/`done` đã nêu; không tự thêm frontmatter nếu file nguồn thiếu.
- Không reset các bước đã tick, không xoá callout/Nhật ký, không thêm dòng nhật ký, không tự đổi hạn hoặc đổi tiêu đề có hậu tố.
- Không tự mở hộp chi tiết của task mới, không nhân bản hàng loạt, không chép file đính kèm/thư mục domain và không sửa file nguồn.
- Không thêm dependency, không bắt buộc CSS mới, không đổi các lệnh/nút footer hiện có, không sửa `main.js` bằng tay.
- Rủi ro: gọi hai lần liên tiếp trước khi lần đầu ghi xong có thể sinh cùng mã nếu thiếu cờ in-flight; đích đã tồn tại có thể bị `vault.create` ném lỗi hoặc ghi đè nếu không kiểm tra trước. Cần test hai lần gọi liên tiếp và đường lỗi/`wtRetry`.

## Acceptance criteria
- [x] `duplicateTaskCopy(text, oldId, newId)` sao chép nguyên văn body (4 callout, Các bước, Xong khi, mọi field không quản lý), chỉ đổi frontmatter `id`/`status: Todo`/`created: today()`, xoá `done:`, thay `oldId` trong H1, không chạm file gốc; file không có frontmatter vẫn copy body và đổi H1.
- [x] `WashiBoard.wtDuplicate(key)` tạo file mới bằng `nextTaskId`, kiểm tra task/file nguồn và đích tồn tại, thêm task vào đầu `lanes.todo` với `title`/`due`/`urgent`/`path` đúng, nhãn Journal `Đã nhân bản ${newId} từ ${t.id || 'việc'}.`, và cả thao tác hoàn tác được bằng một `undo()` xoá file mới + khôi phục `task-manager.md`/model trong khi file gốc nguyên vẹn.
- [x] Footer `TaskModal` có nút icon `copy` aria-label `Nhân bản task` (`.wt-d-duplicate`), menu `⋯` có mục `Nhân bản task`, và lệnh `duplicate-task` tên `Nhân bản task đang chọn` nhân bản thẻ focus; không có thẻ thì Notice `Chọn một thẻ trước khi nhân bản.` và không tạo file; các nút/lệnh cũ giữ nguyên.
- [x] Gọi liên tiếp hai lần tạo hai mã khác nhau `TASK-003`/`TASK-004` không ghi đè; khi nguồn thiếu báo Notice và không tạo task mồ côi; khi `wtPersist` lỗi/`wtRetry` không tạo thêm file trùng và *Thử lại* vẫn giữ `created` để một `undo()` xoá file mới.
- [x] Test TDD mới trong `tests/cases.js` chứng minh các hành vi trên; `python3 build.py --test && node tests/.bundle.js` in `0 lỗi`; `check-docs.sh` sạch; `docs/PROJECT.md`, `README.md`, `CHANGELOG.md` đã cập nhật.
