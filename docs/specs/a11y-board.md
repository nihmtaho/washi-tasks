---
title: A11y bảng: focus ring và vùng đọc thao tác
updated: 2026-12-16
---
# A11y bảng: focus ring và vùng đọc thao tác

## Problem
Task đang chọn trên bảng được đánh dấu bằng DOM focus (j/k focus thẻ, Alt+↑/↓ di chuyển rồi refocus); `styles.css` đã có rule `:focus-visible` riêng cho thẻ nhưng chưa có test canh, nên rule dễ bị xoá mất khi dọn CSS mà không ai biết. Mọi phản hồi sau thao tác ghi (nhãn "Đã lưu…", lỗi ghi có nút *Thử lại*) chỉ hiện toast/Notice thị giác; vùng `aria-live` có sẵn chỉ đọc đúng một tin nhắn hết hẹn giờ.

## Use cases
1. Nhấn `j`/`k` đi qua các thẻ: thẻ đang focus có viền focus sẵn có (rule riêng 2px copper, offset 4px) — việc của feature này là canh rule bằng test, không thêm rule mới.
2. Thực hiện một thao tác bảng (kéo thẻ, sửa, xoá, đóng dấu xong, thêm ghi chú Inbox): vùng `aria-live` đọc đúng nhãn thao tác; khi ghi lỗi, vùng live đọc câu "Không ghi được …" và nhắc có nút *Thử lại* — toast/Notice thị giác giữ nguyên.
3. Toàn bộ phím tắt hiện có (`j`/`k`, `Alt+↑/↓`, `Enter`, `u`, `Mod+Z`) và ngữ nghĩa native `ul`/`li` của làn/thẻ không đổi; không thêm role aria thừa.

## Structure
- `styles.css`: không đổi — rule `.wt .wt-card:focus-visible` (2px copper, offset 4px) đã có sẵn; T1 là test canh trong `tests/cases.js` kèm cờ không cho selector thẻ xuất hiện trùng trong block dùng chung.
- `src/50-board.js`: trong `wtPersist` (đường ghi dùng chung của mọi thao tác), sau khi ghi thành công gọi `this.wtAnnounce(lbl)`; trong nhánh `catch` gọi `this.wtAnnounce(...)` với câu "Không ghi được <đường dẫn>, có nút Thử lại trong thông báo.". Không thêm Notice mới, không đổi toast.
- `tests/cases.js`: case mới — commit thường → `.wt-live` chứa nhãn; ép mock ghi lỗi (pattern test *Thử lại* hiện có) → `.wt-live` chứa "Không ghi được"; `styles.css` có rule `.wt-card:focus-visible` (theo pattern test CSS token của perf-polish).

## Code style
Theo `src/50-board.js` quanh `wtPersist` và `wtAnnounce`: thành viên tiền tố `wt`, UI tiếng Việt, không thêm dependency, không innerHTML.

## Test plan
- `python3 build.py --test && node tests/.bundle.js` — in `... kiểm tra đạt, 0 lỗi`.
- Failure path: ghi lỗi (mock vault throw) nhưng vùng live im lặng, hoặc commit thành công đọc sai nhãn; CSS thiếu rule `.wt-card:focus-visible` — cả ba đều phải có assertion.
- `bash scripts/check-docs.sh` trên các file đã sửa — không FAIL.

## Out of scope
- Không thêm `role`/`aria-*` thừa lên làn/thẻ (`ul`/`li` native đã đúng).
- Không đụng Notice/toast hiện có, không thêm skip-link hay landmark.
- Không đụng item kết quả tìm kiếm (không tabbable, `is-selected` đã có nền).
- Không đổi phím tắt, không đổi cấu trúc vùng live (giữ `wtLiveEl` như có).
- Rủi ro: đọc nhãn sau mỗi commit có thể nhiều câu khi thao tác dồn; nhãn sẵn có đã ngắn và mỗi lần ghi chỉ đọc một câu.

## Acceptance criteria
- [ ] Rule `.wt-card:focus-visible` (2px copper, offset 4px) được test canh; không có selector thẻ trùng lặp trong block dùng chung.
- [ ] Mọi thao tác qua `wtPersist` đọc nhãn lên vùng `aria-live`; ghi lỗi đọc câu "Không ghi được…" nhắc nút *Thử lại*; toast/Notice giữ nguyên.
- [ ] Role native `ul`/`li` và phím tắt hiện có không đổi; hàng Accessibility trong `CONSTRAINTS.md` đã nâng theo duyệt của chủ dự án; suite in `0 lỗi`; `check-docs.sh` sạch.
