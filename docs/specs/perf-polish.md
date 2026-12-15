---
title: Tối ưu hiệu năng và hoạt cảnh
updated: 2026-12-15
---
# Tối ưu hiệu năng và hoạt cảnh

## Problem
Bảng task vẽ lại và đọc lại toàn bộ file sau mỗi thao tác, gợi ý chạy mỗi ký tự và hoạt cảnh thiếu nhất quán làm trải nghiệm nặng và giật. Cần giảm việc đọc file/DOM thừa, giữ vị trí cuộn và focus, và thống nhất chuyển cảnh nhẹ, tôn trọng giảm hoạt cảnh.

## Use cases
1. Sau khi lưu một thay đổi, bảng chỉ đọc lại các file task thay đổi (dựa trên mtime/nội dung đã cache) thay vì đọc lại mọi file, và chỉ vẽ lại một lần sau khi ghi xong.
2. Khi bảng vẽ lại, vị trí cuộn và ô đang gõ (focus, vị trí con trỏ) được giữ nguyên thay vì nhảy về đầu.
3. Khi gõ trong ô có gợi ý `@tên` hoặc `[[note]]`, gợi ý chờ 80ms rồi mới chạy và dùng danh sách note/người đã cache trong phiên thay vì quét lại mỗi ký tự.
4. Vòng kiểm tra định kỳ 10 phút chỉ đọc lại `task-manager.md` khi file đổi (mtime khác), và duyệt sao lưu không quét lại nhiều lần trong cùng một lần mở.
5. Hoạt cảnh dùng chung token thời lượng/easing, có chuyển cảnh nhẹ khi gập/mở và đổi làn, phủ đầy đủ `prefers-reduced-motion`; code bảng tách bớt helper thuần sang file riêng để dễ đọc.

## Structure
- `src/50-board.js`: `wtLoadInfo` cache theo path + mtime/nội dung; `wtCommit` bỏ render trùng; `wtRender` lưu/khôi phục `scrollTop` và focus/selection; `wtSchedule`/`wtReload` có kiểm tra `mtime` trước khi đọc.
- `src/51-board-util.js`: tách một nhóm helper thuần của bảng khỏi `50-board.js` bằng `wtMixin` hoặc hàm top-level, nạp sau `50-board.js` theo thứ tự tên file.
- `src/40-suggest.js`: debounce 80ms cho `update()`, cache danh sách note/người dùng theo phiên và xoá cache khi vault đổi.
- `src/36-backup.js`: `Backup.list` và `listAll` dùng một lần quét cây thư mục theo lần gọi (cache ngắn) thay vì lặp `list` nhiều lần.
- `styles.css`: `:root` token `--wt-dur-*`, `--wt-ease-*`; transition cho gập/mở, đổi làn, modal; `@media (prefers-reduced-motion: reduce)` phủ mọi animation/transition; giữ font base64 ở đầu file.
- `tests/cases.js`, `tests/mock.js`: đếm số lần đọc file/render, kiểm tra scroll/focus, debounce, cache, mtime, CSS token và reduced-motion.

## Code style
Theo `src/50-board.js` và `src/60-ui.js`: không thêm dependency, tên thành viên Obsidian bắt đầu `wt`, helper thuần top-level đặt trong `src/` với tiền tố số; test trong `tests/cases.js`.

## Test plan
- `python3 build.py --test && node tests/.bundle.js` — in `... kiểm tra đạt, 0 lỗi`.
- Failure path: đổi nội dung một file task → chỉ file đó được đọc lại; lỗi xảy ra vẫn giữ hành vi cũ. Gõ nhanh nhiều ký tự trong suggest → chỉ một lần cập nhật sau debounce; xoá cache khi vault đổi.
- `bash scripts/check-docs.sh` trên tài liệu đã sửa — không FAIL.

## Out of scope
- Không viết lại toàn bộ renderer theo virtual DOM; chỉ cache, bỏ render thừa và giữ scroll/focus.
- Không đổi cơ chế lưu file, không thêm bundler hay dependency; font base64 giữ nguyên trong `styles.css`.
- Rủi ro: test Node dùng mock không có mtime thật; cần fallback đọc lại nếu adapter không trả `stat`.

## Acceptance criteria
- [ ] `wtLoadInfo` không đọc lại file task không đổi; commit chỉ vẽ lại một lần sau khi lưu; test đếm được số lần đọc.
- [ ] `wtRender` giữ `scrollTop`, focus và vị trí con trỏ của ô đang gõ.
- [ ] Gợi ý debounce 80ms và cache danh sách; test chứng minh gõ nhiều ký tự không gọi lại toàn bộ.
- [ ] Vòng 10 phút bỏ qua đọc khi `mtime` không đổi; `Backup.list`/duyệt sao lưu không quét lặp cây thư mục.
- [ ] CSS có token dùng chung, transition cho gập/mở và đổi làn, `prefers-reduced-motion` phủ mọi animation/transition; `50-board.js` gọn hơn nhờ helper tách sang file mới; suite `0 lỗi`.
