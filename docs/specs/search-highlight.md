---
title: Highlight và ngữ cảnh kết quả tìm kiếm
updated: 2026-12-16
---
# Highlight và ngữ cảnh kết quả tìm kiếm

## Problem
Kết quả `Mod+K` hiện dòng khớp nguyên văn: từ khoá không nổi bật nên người dùng phải dò bằng mắt từng dòng, và dòng dài hơn 160 ký tự bị cắt từ đầu nên chỗ khớp nằm sâu có khi không nằm trong đoạn trích. Người dùng phải mở hộp chi tiết từng task mới biết đã chọn đúng chưa.

## Use cases
1. Người dùng gõ `mua sua` (không dấu); dòng kết quả "Mua sữa hôm nay" hiện với "Mua sữa" được tô sáng ở đúng vị trí chữ có dấu, dù truy vấn không có dấu.
2. Task có dòng callout dài hơn 160 ký tự với chỗ khớp ở giữa; đoạn trích lấy quanh chỗ khớp (kèm `…` khi bị cắt hai đầu) thay vì 160 ký tự đầu không chứa chỗ khớp.
3. Người dùng vẫn di chuyển `↑/↓`, `Enter`, click như cũ; highlight chỉ là hiển thị, không đổi nguồn tìm kiếm, giới hạn 30 kết quả hay hành vi mở hộp chi tiết.

## Structure
- `src/78-search.js`: helper thuần `wtMarkSegments(text, fq)` fold từng ký tự theo cách của `foldVi` (`src/45-daily.js`) và trả các đoạn `{ text, hit }` ánh xạ về chuỗi gốc; `rawHit` lấy cửa sổ quanh chỗ khớp đầu tiên, giữ lệnh bỏ tiền tố callout và trần ~160 ký tự, thêm `…` khi cắt; `wtPaintResults` vẽ label/snippet theo các đoạn, đoạn khớp dùng span `.wt-search-hl` qua `createSpan`/`createEl` (không innerHTML). Hợp đồng kết quả `{ type, key, label, snippet }` giữ nguyên chuỗi như nay.
- `styles.css`: rule `.wt-search-hl` cho giao diện sáng và `.wt-dark` cho tối, đặt sau dòng 41, không đụng khối font base64 đầu file.
- `tests/cases.js`: case mới đặt cạnh case "tìm kiếm toàn cục Mod+K…" hiện có.

## Code style
Theo `src/78-search.js` hiện có: thành viên lớp Obsidian mang tiền tố `wt`, helper thuần top-level, giao diện tiếng Việt, UI tạo bằng API `createEl`/`createSpan`; bỏ dấu khớp bằng `foldVi`, không thêm dependency.

## Test plan
- `python3 build.py --test && node tests/.bundle.js` — in `... kiểm tra đạt, 0 lỗi`.
- Failure path: truy vấn `mua sua` khớp `Mua sữa` — span highlight bọc đúng `Mua sữa` ở chuỗi gốc (ánh xạ fold không lệch vị trí); dòng dài hơn cửa sổ — đoạn trích chứa chỗ khớp và có `…` khi cắt; các test cũ về snippet (`Bước 2`, `Vì sao`, `đặc biệt`) vẫn xanh vì hành vi tìm không đổi.
- `bash scripts/check-docs.sh` trên các file đã sửa — không FAIL.

## Out of scope
- Không đổi nguồn tìm kiếm (title/bước/callout/nhật ký/Inbox), giới hạn 30 kết quả, debounce, bàn phím.
- Không fuzzy match (chấp nhận sai chính tả), không highlight trong hộp chi tiết sau khi mở.
- Không thêm dependency, không đổi định dạng markdown, không tối ưu hiệu năng tìm kiếm.
- Rủi ro: giả định fold từng ký tự cho kết quả giống fold cả chuỗi (NFD tách theo ký tự) — nếu sai thì vị trí highlight lệch; test `mua sua` → `Mua sữa` chạy đầu tiên để bắt sớm.

## Acceptance criteria
- [ ] Truy vấn không dấu: kết quả có span `.wt-search-hl` bọc đúng đoạn chữ có dấu gốc tương ứng.
- [ ] Dòng khớp dài hơn cửa sổ: đoạn trích lấy quanh chỗ khớp, có `…` khi cắt, luôn chứa chỗ khớp.
- [ ] `↑/↓`/`Enter`/click mở đúng hộp chi tiết như trước; suite in `0 lỗi`; `check-docs.sh` sạch.
