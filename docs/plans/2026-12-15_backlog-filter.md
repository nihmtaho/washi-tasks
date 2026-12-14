---
title: Kế hoạch lọc nhanh trong Backlog
updated: 2026-12-15
spec: ../specs/backlog-filter.md
---
# Kế hoạch lọc nhanh trong Backlog

## Goal
Thêm một ô lọc/tìm nhanh trong Backlog để ẩn/hiện thẻ theo tên hoặc mã task ngay trên bảng, không đổi dữ liệu markdown hay thêm cài đặt.

## Architecture
- Trạng thái lọc nằm trên view (`wtBacklogQuery`), chỉ sống trong phiên xem; không ghi vào `settings`, `task-manager.md` hay file task.
- Ô lọc và việc lọc DOM nằm trong `WashiBoard`; dùng `foldVi` sẵn có để không phân biệt dấu/hoa thường; thẻ không khớp dùng thuộc tính `hidden`.
- Số đếm tiêu đề Backlog, số đếm từng làn và placeholder "Không có việc khớp." được cập nhật khi gõ; Esc xoá từ khoá.

## Tech Stack
- JavaScript thuần trong Obsidian plugin (không npm, không bundler), `python3 build.py` ghép `src/*.js`, test chạy Node trên mock Obsidian trong `tests/mock.js`.
- CSS viết tay trong `styles.css`; tài liệu markdown có frontmatter.

## Spec
[Spec lọc nhanh trong Backlog](../specs/backlog-filter.md)

## Global Constraints
- Theo [CONSTRAINTS.md](../CONSTRAINTS.md): mọi checkpoint chạy `python3 build.py --test && node tests/.bundle.js` và phải in `0 lỗi`; không sửa test không liên quan; giữ roundtrip markdown, aria-label và 4 callout.
- Tính năng mới phải có case trong `tests/cases.js`, có đường vào từ UI (ô lọc trong Backlog) và cập nhật tài liệu.

## Review Focus
- Gõ tên có dấu/không dấu hoặc mã task: chỉ thẻ khớp hiện; tiêu đề Backlog và từng làn đếm đúng; làn có việc nhưng không khớp hiện "Không có việc khớp.".
- Esc hoặc xoá ô lọc: mọi thẻ hiện lại, số đếm về mặc định.
- Vẽ lại bảng khi đang lọc: ô lọc giữ từ khoá và thẻ vẫn được lọc.
- `j`/`k` không dừng ở thẻ đang ẩn; không ghi file hay đổi trạng thái task.
- Tiếng Việt trong UI/thông báo, thuộc tính mới trên lớp Obsidian có tiền tố `wt`.

## File Structure
- `docs/`: `specs/backlog-filter.md`, `plans/2026-12-15_backlog-filter.md`, `tasks/backlog-filter.md`, `PROJECT.md`.
- `src/50-board.js`, `styles.css`, `tests/cases.js`.
- `README.md`, `CHANGELOG.md`.

<a id="task-1"></a>
### Task 1: Hồ sơ spec, plan, task
Interfaces: Consumes — yêu cầu lọc nhanh Backlog; Produces — spec, plan, task và dòng Features `in progress` trong `docs/PROJECT.md`.
1. Viết `docs/specs/backlog-filter.md`, `docs/plans/2026-12-15_backlog-filter.md`, `docs/tasks/backlog-filter.md`.
2. Thêm dòng Features vào `docs/PROJECT.md`.
3. Chạy `bash scripts/check-docs.sh` trên các file vừa viết và sửa tới khi sạch.

<a id="task-2"></a>
### Task 2: Ô lọc Backlog, test và tài liệu
Interfaces: Consumes — `WashiBoard.wtDrawBacklog`, `wtHeading`, `wtKey`, `foldVi`; Produces — ô lọc `.wt-backlog-filter`, trạng thái `wtBacklogQuery`, lọc thẻ theo tên/mã, số đếm và placeholder cập nhật.
1. Trong `src/50-board.js` thêm `wtBacklogQuery`, ô lọc trong `wtDrawBacklog`, hàm lọc cập nhật `hidden`, số đếm tiêu đề/làn, placeholder và Esc xoá lọc; sửa `wtKey` bỏ qua thẻ đang ẩn.
2. Thêm CSS tối thiểu trong `styles.css` cho ô lọc và `[hidden]` trong Backlog.
3. Thêm case trong `tests/cases.js`: lọc theo tên không dấu/không phân biệt hoa thường, theo mã, đếm tiêu đề và làn, placeholder, Esc, giữ từ khoá khi vẽ lại, `j` bỏ qua thẻ ẩn.
4. Cập nhật `README.md`, `CHANGELOG.md`, `docs/PROJECT.md` (Features done), tick acceptance criteria trong spec và task T1–T2.
5. Chạy checkpoint test và `bash scripts/check-docs.sh` trên tài liệu đã sửa; xác nhận dòng cuối test là `... kiểm tra đạt, 0 lỗi`.
