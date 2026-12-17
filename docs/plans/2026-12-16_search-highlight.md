---
title: Kế hoạch highlight và ngữ cảnh kết quả tìm kiếm
updated: 2026-12-16
spec: ../specs/search-highlight.md
---
# Kế hoạch highlight và ngữ cảnh kết quả tìm kiếm

## Goal
Kết quả `Mod+K` tô sáng đúng từ khoá (kể cả khi truy vấn không dấu) và lấy đoạn trích quanh chỗ khớp trên dòng dài; không đổi tìm kiếm, bàn phím hay dữ liệu.

## Architecture
- `wtMarkSegments(text, fq)` là hàm thuần trong `src/78-search.js`: fold từng ký tự của `text` (NFD bỏ dấu, `đ`→`d`, như `foldVi`), tìm `fq` đã fold trong chuỗi đã fold, trả danh sách đoạn `{ text, hit }` cắt theo chuỗi gốc — vị trí khớp trên chuỗi fold ánh xạ 1-1 về chỉ số ký tự gốc.
- `rawHit` trong `wtSearch` tìm chỗ khớp đầu tiên trên dòng, cắt cửa sổ ~40 ký tự hai bên quanh chỗ khớp, trần 160 ký tự, thêm `…` hai đầu khi bị cắt; vẫn bỏ tiền tố callout `> ` như nay.
- `wtPaintResults` thay `createSpan({ text })` bằng vòng vẽ các đoạn từ `wtMarkSegments`; đoạn `hit` mang lớp `wt-search-hl`. Hợp đồng `wtResults` (`label`, `snippet` là chuỗi) không đổi để test cũ vẫn đọc được.
- `styles.css`: nền/đậm cho `.wt-search-hl`, biến thể `.wt-dark`; không đụng font base64 (dòng 1–40).

## Tech Stack
- JavaScript thuần trên mock Obsidian trong test Node; không thêm dependency; ghép bằng `python3 build.py`.

## Spec
[Spec highlight và ngữ cảnh](../specs/search-highlight.md)

## Global Constraints
- Theo [CONSTRAINTS.md](../CONSTRAINTS.md): mọi checkpoint in `0 lỗi`; không bỏ test cũ; nút giữ aria-label; không đổi định dạng markdown; giao diện tiếng Việt.

## Review Focus
- Fold ánh xạ đúng vị trí: `mua sua` tô sáng `Mua sữa` gốc, không lệch ký tự.
- Cửa sổ luôn chứa chỗ khớp; `…` chỉ hiện khi thật sự cắt; test cũ về `snippet.includes(...)` không đổi.
- Không innerHTML; chỉ `createEl`/`createSpan`; không đụng nguồn tìm kiếm và giới hạn 30 kết quả.

## File Structure
- `docs/`: `specs/search-highlight.md`, `plans/2026-12-16_search-highlight.md`, `tasks/search-highlight.md`, `PROJECT.md`.
- `src/78-search.js`, `styles.css`.
- `tests/cases.js`, `README.md`, `CHANGELOG.md`.

<a id="task-1"></a>
### Task 1: Fold ánh xạ vị trí và vẽ highlight
Interfaces: Consumes — `foldVi` (`src/45-daily.js`), `wtPaintResults`, `wtResults[].label/snippet`; Produces — `wtMarkSegments`, span `.wt-search-hl`.
1. Thêm `wtMarkSegments(text, fq)` vào `src/78-search.js`: fold từng ký tự giữ bảng ánh xạ chỉ số gốc → chỉ số fold, tìm `fq` đã fold, trả các đoạn `{ text, hit }` theo chuỗi gốc; không khớp thì trả một đoạn nguyên văn.
2. Trong `wtPaintResults` vẽ `label` và `snippet` theo các đoạn; đoạn `hit` dùng `createSpan({ cls: 'wt-search-hl' })`; giữ `is-selected`, `tabindex` và `onclick` như cũ.
3. Thêm case test cạnh case tìm kiếm hiện có: `md.wtUpdate('mua sua')` (task có tiêu đề/chứa `Mua sữa`) — có `.wt-search-hl` trong `.wt-search-item`, text của đoạn highlight là `Mua sữa` gốc; chọn kết quả vẫn mở đúng hộp chi tiết.
4. Chạy `python3 build.py --test && node tests/.bundle.js` — `0 lỗi`.

<a id="task-2"></a>
### Task 2: Đoạn trích lấy quanh chỗ khớp
Interfaces: Consumes — `rawHit`, `foldVi`; Produces — cửa sổ quanh chỗ khớp trong `snippet`, dấu `…` khi cắt.
1. Sửa `rawHit` trong `wtSearch`: sau khi bỏ tiền tố callout, xác định chỗ khớp đầu tiên qua bản fold của dòng; nếu dòng dài hơn 160 ký tự và chỗ khớp không nằm trong 160 ký tự đầu thì cắt cửa sổ ~40 ký tự hai bên quanh chỗ khớp, trần 160, thêm `…` phía thiếu.
2. Giữ nguyên hành vi khi dòng ngắn hoặc chỗ khớp đã nằm trong phần đầu — đoạn trích như cũ.
3. Thêm test: dòng callout dài ≥ 200 ký tự với chỗ khớp ở giữa — `snippet` chứa chỗ khớp và có `…`; các test cũ (`Bước 2`, `Vì sao`, `đặc biệt`) vẫn xanh.
4. Chạy `python3 build.py --test && node tests/.bundle.js` — `0 lỗi`.

<a id="task-3"></a>
### Task 3: Màu sáng/tối và tài liệu
Interfaces: Consumes — `styles.css` khối giao diện, `docs/PROJECT.md`; Produces — `.wt-search-hl` sáng/tối, tài liệu khớp.
1. Thêm `.wt-search-hl` (nền nhạt, chữ đậm) và `.wt-dark .wt-search-hl` vào `styles.css` sau dòng 41; không đụng font base64 đầu file.
2. Cập nhật `README.md` (mục tìm kiếm), `CHANGELOG.md`, `docs/PROJECT.md` (hàng Features và Run & verify); tick acceptance criteria của spec/task.
3. Chạy `python3 build.py --test && node tests/.bundle.js` — `0 lỗi`; `bash scripts/check-docs.sh docs/CONSTRAINTS.md docs/specs/search-highlight.md docs/plans/2026-12-16_search-highlight.md docs/tasks/search-highlight.md docs/PROJECT.md README.md CHANGELOG.md` — không FAIL.
