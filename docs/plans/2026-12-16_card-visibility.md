---
title: Kế hoạch thẻ ngoài màn không tốn render
updated: 2026-12-16
spec: ../specs/card-visibility.md
---
# Kế hoạch thẻ ngoài màn không tốn render

## Goal
Một rule CSS cho Chromium bỏ qua layout/paint thẻ ngoài viewport; guard CSS + smoke 500 thẻ chứng minh không đổi hành vi.

## Architecture
- `styles.css`: rule mới `.wt .wt-card { content-visibility: auto; contain-intrinsic-size: auto 56px; }` — `auto` trong intrinsic-size để trình duyệt nhớ kích thước thật đã vẽ, thanh cuộn ổn định sau lần cuộn đầu.
- Guard + smoke nằm trọn trong `tests/cases.js`; không đụng `src/` — DOM và hành vi giữ nguyên, chỉ trình duyệt bỏ bớt công layout/paint ngoài màn.
- 500-thẻ smoke dựng model qua `wtCommit` hàng loạt (theo pattern các case Commit lớn hiện có), không đụng fixture file.

## Tech Stack
- CSS viết tay (không tiền xử lý), test Node trên mock Obsidian; không thêm dependency; ghép bằng `python3 build.py`.

## Spec
[Spec thẻ ngoài màn](../specs/card-visibility.md)

## Global Constraints
- Theo [CONSTRAINTS.md](../CONSTRAINTS.md): mọi checkpoint in `0 lỗi`; không bỏ test cũ; không đụng font base64 (dòng 1–40); kéo thả và phím tắt không bị gỡ.

## Review Focus
- Rule nằm cạnh cụm thẻ, đúng cú pháp, không đè transition/token cũ.
- Smoke không chỉ đếm DOM: phải lọc ra đúng một thẻ ở CUỐI làn và focus `j`/`k` được — chứng minh hành vi sống với 500 thẻ.
- Không đổi số lần vẽ, thứ tự DOM, hay `wtDrawCard`.

## File Structure
- `docs/`: `specs/card-visibility.md`, `plans/2026-12-16_card-visibility.md`, `tasks/card-visibility.md`, `PROJECT.md`.
- `styles.css`, `tests/cases.js`.
- `CHANGELOG.md` (mục **Unreleased → Changed**).

<a id="task-1"></a>
### Task 1: Rule CSS + guard + smoke 500 thẻ
Interfaces: Consumes — `.wt-card` DOM, `wtCommit`, bộ lọc Backlog; Produces — rule `content-visibility`, guard CSS, case smoke.
1. Thêm rule `.wt .wt-card { content-visibility: auto; contain-intrinsic-size: auto 56px; }` vào `styles.css` cạnh cụm rule thẻ (~1288–1293).
2. Thêm guard CSS vào `tests/cases.js` (pattern test token perf-polish): khẳng định có `content-visibility: auto` và `contain-intrinsic-size` trong rule `.wt .wt-card`.
3. Thêm case smoke cạnh case lọc Backlog hiện có: `wtCommit` thêm 500 task mẫu vào `m.lanes.todo` (tên khác nhau, mã `TASK-5xx`), bảng vẽ đủ 500 `.wt-card`; gõ vào ô lọc Backlog tên một task ở cuối → thẻ đó hiện và đếm đúng; `j` focus thẻ đầu không lỗi; xoá lọc (`Esc`) hiện lại đủ.
4. Chạy `python3 build.py --test && node tests/.bundle.js` — `0 lỗi`; test cũ (kéo thả, lọc, render giữ cuộn) vẫn xanh.

<a id="task-2"></a>
### Task 2: Tài liệu
Interfaces: Consumes — `docs/PROJECT.md`, `CHANGELOG.md`; Produces — tài liệu khớp.
1. Cập nhật `CHANGELOG.md` (**Unreleased → Changed**), `docs/PROJECT.md` (hàng Features ý 8 → done, Run & verify số test mới); tick acceptance criteria của spec/task.
2. Chạy `python3 build.py --test && node tests/.bundle.js` — `0 lỗi`; `bash scripts/check-docs.sh docs/CONSTRAINTS.md docs/specs/card-visibility.md docs/plans/2026-12-16_card-visibility.md docs/tasks/card-visibility.md docs/PROJECT.md CHANGELOG.md` — không FAIL.
