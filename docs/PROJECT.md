---
title: Washi Tasks
updated: 2026-12-21
---
# Washi Tasks là plugin Obsidian biến file markdown trong vault thành bảng task hằng ngày cho một người dùng.

## Run & verify
- Cài để dùng thật: `python3 build.py --install "<vault>/.obsidian/plugins/washi-tasks"` (hoặc đặt `WASHI_PLUGIN_DIR`), rồi bật plugin trong Obsidian và mở bảng bằng icon con dấu hoặc lệnh *Mở bảng task hôm nay*.
- Test: `python3 build.py --test && node tests/.bundle.js`.
- Đã chạy 2026-12-21: `1093 kiểm tra đạt, 0 lỗi`, `main.js` 294 KB (308.618 byte). Máy macOS này không có `python` trên PATH nên dùng `python3`; CI dùng `python` trên Ubuntu.
- Kiểm tra tài liệu: `bash scripts/check-docs.sh docs/PROJECT.md`.

## Module map
- `src/20-markdown.js` — đọc/ghi `task-manager.md`, các bước, callout, trường nhiều dòng; dễ vỡ nhất khi đổi heading, thụt dòng hoặc định dạng callout.
- `src/50-board.js` (+ `51-board-util.js`, `52-day.js`, `76-eod.js`) — view chính, model, phím tắt, bước nhỏ nhất, kết thúc ngày, thanh trạng thái hẹn giờ; dễ vỡ khi thứ tự sự kiện DOM hoặc đồng bộ status thay đổi.
- `src/61-drag.js` — kéo thả thẻ bằng pointer events: tay nắm `.wt-drag-handle`, ghost + placeholder dạng bản xem trước đầy đủ của thẻ (mã, tiêu đề, chip), FLIP thẻ lân cận, hạ cánh, hit-test, hủy kéo và chặn click kế tiếp; dễ vỡ khi thứ tự sự kiện pointer hoặc dọn trạng thái `.is-over`/`.is-dragging`.
- `src/70-modal.js`–`75-newtask.js` — hộp chi tiết task với tag/task cha dưới tiêu đề, lặp lại dưới trạng thái, loại/domain ở footer, Xong khi trước Các bước; callout và list field, hộp sửa lớn, hộp thêm task mới; dễ vỡ khi thứ tự section/footer hoặc thân callout bị viết lại.
- `src/35-journal.js`, `src/37-history.js`, `src/36-backup.js` — hoàn tác/lịch sử/redo và sao lưu, trình duyệt sao lưu trước khi ghi; dễ vỡ nếu thiếu `snap` hoặc gộp thao tác sai.
- `src/80-plugin.js`, `src/38-starter.js` — vòng đời plugin, cài đặt, lệnh, khởi tạo vault, chuyển file; dễ vỡ khi đường dẫn hoặc cài đặt đổi.
- `src/40-suggest.js`, `src/45-daily.js`, `src/60-ui.js`, `src/77-drift.js`, `src/78-search.js`, `src/79-due.js` — gợi ý link/@tên có debounce/cache, trạng thái/tag/domain, helper UI dùng chung, hộp xử lý drift, tìm kiếm toàn cục và danh sách task trễ hạn/hạn hôm nay.
- `build.py`, `tests/` — ghép `src/*.js` theo thứ tự tên file thành `main.js`; bundle test chạy trên mock Obsidian trong `tests/mock.js`.
- `styles.css` — CSS viết tay, font nhúng base64 nằm trong khoảng 40 dòng đầu; sửa rule từ dòng 41 trở đi.

## Features
| Feature | Status | Stopped at | Docs |
|---|---|---|---|
| Bảng task hằng ngày: Làm ngay, Hôm nay (tối đa 3), Inbox, backlog 3 làn, Đã xong | done | | [README](../README.md) |
| Hộp chi tiết task: Xong khi, Các bước, 4 callout, tag/type/domain/task cha, hộp sửa lớn | done | | [README](../README.md) |
| Đồng bộ trạng thái bảng với file task, phát hiện lệch và file task mồ côi | done | | |
| Hoàn tác thao tác ghi file bằng Journal (gộp các lần ghi sát nhau) | done | | [CHANGELOG](../CHANGELOG.md) |
| Sao lưu tự động trước khi ghi, xem trước và khôi phục bản cũ | done | | [CHANGELOG](../CHANGELOG.md) |
| Khởi tạo vault mới: tạo `task-manager.md`, mẫu task, không ghi đè | done | | [CHANGELOG](../CHANGELOG.md) |
| Việc lặp lại (`repeat:`), đóng dấu xong thì tạo lần kế tiếp | done | | [CHANGELOG](../CHANGELOG.md) |
| Chế độ tập trung, hẹn giờ gắn với bước, báo hết giờ ngoài app + thanh trạng thái, nhắc hạn nhẹ | done | | [CHANGELOG](../CHANGELOG.md) |
| Ngày mới (tự đưa "Mai làm đầu tiên" vào Làm ngay nếu trống), Kết thúc ngày, `daily-log.md` và `done-log.md` | done | | [CHANGELOG](../CHANGELOG.md) |
| Ghi nhanh vào Inbox từ mọi nơi, gồm cả đoạn đang chọn | done | | [CHANGELOG](../CHANGELOG.md) |
| Phát hành theo tag: `bump.py`, `build.py --release`, CI và GitHub Release | done | | [RELEASE.md](RELEASE.md) · [CHANGELOG](../CHANGELOG.md) |
| Hỗ trợ phát hành prerelease (`x.y.z-beta`, GitHub prerelease, BRAT) | done | | [spec](specs/prerelease.md) · [plan](plans/2026-12-17_prerelease.md) · [task](tasks/prerelease.md) |
| Tinh gọn cho người ADHD: bỏ fusen/brainstorming/nguồn/sức trong ngày/đếm ngược, gập metadata, báo hết giờ, ngày mới tự chọn việc | done | | [spec](specs/adhd-simplify.md) · [task](tasks/adhd-simplify.md) |
| Lọc/tìm nhanh trong Backlog theo tên hoặc mã task | done | | [spec](specs/backlog-filter.md) · [task](tasks/backlog-filter.md) |
| Cải thiện trải nghiệm bảng task (lỗi ghi/thử lại, gom drift, bàn phím, tải/rỗng, mobile) | done | | [spec](specs/board-ux.md) · [plan](plans/2026-12-15_board-ux.md) · [task](tasks/board-ux.md) |
| Tính năng mới 0.20.0 (token ghi nhanh, lịch sử undo/redo, nhắc hạn, tìm kiếm, trình duyệt sao lưu) | done | | [spec](specs/board-features.md) · [plan](plans/2026-12-15_board-features.md) · [task](tasks/board-features.md) |
| Tối ưu hiệu năng và hoạt cảnh 0.20.0 | done | | [spec](specs/perf-polish.md) · [plan](plans/2026-12-15_perf-polish.md) · [task](tasks/perf-polish.md) |
| Highlight + ngữ cảnh kết quả tìm kiếm `Mod+K` | done | | [spec](specs/search-highlight.md) · [plan](plans/2026-12-16_search-highlight.md) · [task](tasks/search-highlight.md) · [lộ trình](plans/2026-12-16_roadmap-2026.md) |
| Gợi ý cú pháp trên làn trống | done | | [spec](specs/lane-hint.md) · [plan](plans/2026-12-16_lane-hint.md) · [task](tasks/lane-hint.md) · [lộ trình](plans/2026-12-16_roadmap-2026.md) |
| A11y bảng: role, live region, focus ring | done | | [spec](specs/a11y-board.md) · [plan](plans/2026-12-16_a11y-board.md) · [task](tasks/a11y-board.md) · [lộ trình](plans/2026-12-16_roadmap-2026.md) |
| Quyết định làn "Đang làm" (bỏ hoặc giữ kèm migration) | done | | [ADR](adr/0001-giu-lan-dang-lam.md) · [lộ trình](plans/2026-12-16_roadmap-2026.md) |
| Dọn sao lưu + Journal theo chính sách giữ | done | | [spec](specs/backup-cap.md) · [plan](plans/2026-12-16_backup-cap.md) · [task](tasks/backup-cap.md) · [lộ trình](plans/2026-12-16_roadmap-2026.md) |
| Cache tìm kiếm toàn cục theo mtime | done | | [spec](specs/search-cache-guard.md) · [plan](plans/2026-12-16_search-cache-guard.md) · [task](tasks/search-cache-guard.md) · [lộ trình](plans/2026-12-16_roadmap-2026.md) |
| Subset font base64 trong CSS | bỏ | | [ADR](adr/0002-khong-subset-font-literata.md) · [lộ trình](plans/2026-12-16_roadmap-2026.md) |
| Vẽ bảng theo làn, `content-visibility`, giới hạn thẻ | done | | [spec](specs/card-visibility.md) · [plan](plans/2026-12-16_card-visibility.md) · [task](tasks/card-visibility.md) · [lộ trình](plans/2026-12-16_roadmap-2026.md) |
| Kéo thả pointer events cho chuột + cảm ứng | done | | [spec](specs/pointer-drag.md) · [plan](plans/2026-12-17_pointer-drag.md) · [task](tasks/pointer-drag.md) |
| Hoạt cảnh kéo thả: ghost, placeholder, reduced-motion | done | | [spec](specs/pointer-drag.md) · [plan](plans/2026-12-17_pointer-drag.md) · [task](tasks/pointer-drag.md) |
| Nhân bản task có callout và các bước | done | | [spec](specs/duplicate-task.md) · [plan](plans/2026-12-17_duplicate-task.md) · [task](tasks/duplicate-task.md) |
| Lọc toàn bảng theo tag/type/domain; bộ lọc Backlog (tag/type/domain + Xoá lọc) và thu gọn 12 thẻ/làn + Hiện thêm | done | | [spec](specs/board-filter.md) · [plan](plans/2026-12-17_board-filter.md) · [task](tasks/board-filter.md) · [lộ trình](plans/2026-12-16_roadmap-2026.md) |
| Chọn nhiều thẻ và thao tác nhóm | idea | | [lộ trình](plans/2026-12-16_roadmap-2026.md) |
| Tổng quan tuần từ nhật ký, SVG không dependency | idea | | [lộ trình](plans/2026-12-16_roadmap-2026.md) |
| Chế độ xem tuần, kéo thẻ gán hạn | idea | | [lộ trình](plans/2026-12-16_roadmap-2026.md) |
| Nút "xem" ở đầu trang mở danh sách task trễ hạn và hạn hôm nay | done | | [spec](specs/due-list.md) · [plan](plans/2026-12-17_due-list.md) · [task](tasks/due-list.md) |
| Hộp thoại thêm task mới, nút/lệnh/phím `a` và giữ vị trí cuộn khi thêm inline | done | | [spec](specs/task-dialog.md) · [plan](plans/2026-12-17_task-dialog.md) · [task](tasks/task-dialog.md) |
| Sắp xếp hộp chi tiết task, giới hạn chiều cao danh sách và hoạt cảnh kéo thả rõ vị trí | done | | [spec](specs/dialog-board-polish.md) · [plan](plans/2026-12-21_dialog-board-polish.md) · [task](tasks/dialog-board-polish.md) |
| Hoạt cảnh kéo thả dạng bản xem trước đầy đủ của thẻ (ghost + placeholder mờ) | done | | [spec](specs/drag-card-preview.md) · [plan](plans/2026-12-21_drag-card-preview.md) · [task](tasks/drag-card-preview.md) |

## Decisions
- Markdown trong vault là nguồn dữ liệu duy nhất; không có database, để Obsidian Sync/iCloud/git tiếp tục là cách đồng bộ.
- `src/*.js` được ghép theo thứ tự tên file thành một `main.js` bằng `build.py`; không npm, không bundler, plugin chỉ cần ba file cài.
- Trạng thái task lấy từ làn đang chứa nó trên bảng; `status:` trong file task là bản phản chiếu, lệch được hiện ra để người dùng chọn thay vì tự ghi đè.
- Mọi thao tác ghi đè, chuyển hoặc xoá file đều được Journal ghi lại, và có thể vào `.washi/backup`; hoàn tác là bắt buộc cho thao tác phá huỷ.
- Parser/serializer giữ nguyên mọi phần không quản lý; thay đổi định dạng phải có test đọc rồi ghi lại giống hệt.
- Thành viên thêm vào lớp Obsidian (`ItemView`, `Modal`) mang tiền tố `wt` để không trùng API tương lai.
- Test chạy trên mock Obsidian trong Node; nhờ vậy view thật được kiểm tra mà không cần mở Obsidian.
- Phát hành theo tag `x.y.z` (ổn định) hoặc `x.y.z-<prerelease>` (bản thử, ví dụ `0.21.0-beta`) trùng `manifest.json`: CI chạy test, `build.py --release` đóng gói và GitHub Actions tạo Release; tag không có chữ `v`; prerelease được đánh dấu GitHub prerelease và không đặt Latest.
- `main` chỉ nhận PR với CI xanh và lịch sử thẳng; `dev` là nhánh làm việc hằng ngày, ruleset nằm trong `.github/rulesets/`; quy trình đầy đủ ở [GIT.md](GIT.md).
- Quy ước tiền tố `wt` áp dụng cho mọi thành viên mới trên lớp Obsidian; việc đổi tên các thuộc tính cũ của `WashiBoard` được tách thành task riêng để giữ diff nhỏ và test xanh.
- Bỏ giao diện của fusen, brainstorming, Domains & nguồn, Sức trong ngày và Xong khi nổi bật không xoá dữ liệu cũ: parser/serializer vẫn đọc và ghi lại nguyên vẹn các phần đó trong vault.
- Lọc toàn bảng theo text/tag/type/domain và thu gọn làn Backlog (12 thẻ/làn + `Hiện thêm`/`Thu gọn`) là trạng thái tạm trên view (`wtBacklogQuery`/`wtFilter*`/`wtLaneExpanded`), không ghi cài đặt hay markdown; thẻ không khớp hoặc bị thu gọn chỉ bị ẩn bằng thuộc tính `hidden`, DOM vẫn giữ đủ thẻ và state giữ trong phiên xem.
- Phân vai model cho subagent: chỉ dùng `opencode-go/deepseek-v4.1-flash` (`#max` cho spec/plan/task & việc nặng, `#high` hoặc thấp hơn khi việc nhẹ cho coding/debug/test), `opencode-go/hy4-flash` (effort mặc định, việc nhẹ/research) và `glm-5.3` (`glm5.3#default`, song song với deepseek `#max` cho việc cực nặng như suy nghĩ sâu, dùng hạn chế khi các model kia không đủ); không dùng model nào khác, chọn model/effort theo độ nặng của việc, không tự thay thế nếu model không khả dụng. Phiên cha điều phối, review và giữ commit.

## Next
1. Kiểm tra bằng mắt bản `0.21.0-beta` trên Obsidian thật (vault dev) các mục vừa xong: nút *xem* danh sách trễ hạn, hộp thoại *Thêm task mới* và giữ vị trí cuộn, kéo thả pointer + hoạt cảnh, nhân bản task, bộ lọc toàn bảng và thu gọn Backlog; ghi lại kết quả và sửa lỗi phát sinh trước khi phát hành bản ổn định.
2. Thêm `bash scripts/check-docs.sh docs/PROJECT.md` vào CI; sau khi kiểm tra thật đạt thì phát hành bản ổn định kế tiếp (Obsidian không tự nâng từ `0.21.0-beta` lên `0.21.0`, dùng BRAT hoặc phát hành số cao hơn như `0.22.0`) và đổi tên thuộc tính `WashiBoard` sang tiền tố `wt` khi có spec riêng.
3. Tuần sau làm tiếp ý 13–15 của lộ trình: chọn nhiều thẻ + thao tác nhóm, tổng quan tuần SVG không dependency, chế độ xem tuần 7 cột kéo thẻ gán `due:` (mỗi ý một nhánh spec → plan → task → TDD; xem [lộ trình](plans/2026-12-16_roadmap-2026.md)).
