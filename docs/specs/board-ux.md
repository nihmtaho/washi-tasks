---
title: Cải thiện trải nghiệm bảng task
updated: 2026-12-17
---
# Cải thiện trải nghiệm bảng task

## Problem
Người dùng dùng bảng task hằng ngày dễ mất thao tác khi ghi file lỗi, phải xử lý lệch từng file một và bị chặn khi chỉ dùng bàn phím hoặc màn hẹp. Bảng cần báo lỗi rõ ràng, gom việc xử lý lệch thành một lượt, dùng được bằng bàn phím và có bố cục gọn trên màn nhỏ.

## Use cases
1. Khi ghi `task-manager.md` hoặc file task lỗi, người dùng thấy thông báo tiếng Việt nêu file và có nút *Thử lại*; thao tác vừa làm không bị xoá khỏi bảng. Sau mỗi lần ghi thành công, toast *Hoàn tác* nêu tên thao tác và bấm được hoặc nhấn `u`.
2. Khi nhiều file task lệch trạng thái với bảng, người dùng mở một hộp thoại chung và chọn *Theo file*, *Theo bảng* hoặc *Xem từng cái* thay vì xử lý lắt nhắt.
3. Người dùng chuyển task giữa các làn bằng bàn phím (Alt+↑/↓ khi thẻ đang chọn), nghe thông báo hết giờ qua vùng `aria-live`, và hệ thống giảm hoạt cảnh được tôn trọng ở mọi animation.
4. Trong lúc đọc file, bảng hiện *Đang đọc…*; phân biệt rõ chưa có file `task-manager.md`, chưa có task và đang tải.
5. Trên màn hẹp (≤600px), bảng xuống một cột, mỗi thẻ có tay nắm kéo riêng và nút *Chuyển làn* làm phương án dự phòng; vùng chạm tối thiểu 40px. Kéo thả bằng chuột/cảm ứng vẫn hoạt động ở mọi bề rộng.

## Structure
- `src/50-board.js`: `wtCommit` giữ model khi lỗi, lưu thao tác chờ thử lại và dựng Notice có nút *Thử lại*; toast hoàn tác nêu nhãn; `wtDriftModal` gom drift (theo file / theo bảng / xem từng cái); trạng thái `wtLoading`; nút chuyển làn trên thẻ; phím Alt+↑/↓ trên thẻ; vùng `aria-live` cho hết giờ.
- `src/60-ui.js`: helper nút hành động trên Notice và nút chuyển làn.
- `src/70-modal.js` hoặc file mới `src/77-drift.js`: modal gom drift.
- `src/35-journal.js`: toast hoàn tác giữ nút *Hoàn tác* và phím `u`.
- `styles.css`: breakpoint ≤600px, vùng chạm 40px, class trạng thái đang tải, phủ `prefers-reduced-motion` cho mọi animation/transition, vùng `.wt-sr`.
- `tests/cases.js`, `tests/mock.js`: case lỗi ghi + Thử lại, toast hoàn tác, gom drift, Alt+↑/↓, aria-live, trạng thái tải/rỗng, thuộc tính mobile.

## Code style
Theo `src/50-board.js` và `src/70-modal.js`: thành viên mới trên lớp Obsidian bắt đầu bằng `wt`, giao diện/thông báo tiếng Việt, không thêm dependency; test bằng `env()`/`run()` trong `tests/cases.js`.

## Test plan
- `python3 build.py --test && node tests/.bundle.js` — in `... kiểm tra đạt, 0 lỗi`; roundtrip markdown và callout vẫn xanh.
- Failure path: `vault.process` ném lỗi → Notice tiếng Việt có *Thử lại*, model vẫn giữ thay đổi; bấm *Thử lại* khi ghi được thì file có thay đổi. Nhiều drift → một modal, chọn *Theo file* xử lý hết.
- `bash scripts/check-docs.sh` trên các tài liệu đã sửa — không FAIL.

## Out of scope
- Kéo thả thẻ bằng chuột/cảm ứng và hoạt cảnh kéo thả (ghost, placeholder, reduced-motion) do [spec riêng](pointer-drag.md) xử lý; nút *Chuyển làn* vẫn giữ làm phương án dự phòng cho bàn phím và người không kéo được.
- Không thêm i18n, không đổi trạng thái `Todo | Doing | Blocked | Done`, không thêm dependency.
- Rủi ro: mock Obsidian không có layout thật; CSS mobile kiểm bằng rule và thuộc tính, còn hiển thị thật cần mở Obsidian.

## Acceptance criteria
- [x] Lỗi ghi file hiện Notice tiếng Việt nêu file, có *Thử lại*, không mất thay đổi vừa làm; ghi thành công có toast *Hoàn tác* kèm nhãn việc.
- [x] Nhiều file lệch mở một hộp thoại chung với *Theo file*, *Theo bảng*, *Xem từng cái*; xử lý xong hết lệch.
- [x] Alt+↑/↓ chuyển task đang chọn sang làn kế cận; vùng `aria-live` đọc thông báo hết giờ; mọi animation/transition tôn trọng `prefers-reduced-motion`.
- [x] Có trạng thái *Đang đọc…*, phân biệt chưa có file/chưa có task; màn ≤600px một cột, tay nắm kéo và nút chuyển làn, vùng chạm ≥40px.
- [x] Suite in `0 lỗi`; không đổi định dạng markdown; tài liệu khớp hành vi.
