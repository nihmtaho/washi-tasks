---
title: Kế hoạch hỗ trợ phát hành prerelease
updated: 2026-12-17
spec: ../specs/prerelease.md
---
# Kế hoạch hỗ trợ phát hành prerelease

## Goal
Mở rộng công cụ và workflow phát hành để chấp nhận phiên bản SemVer có hậu tố prerelease (ví dụ `0.21.0-beta`) không có tiền tố `v`, tạo GitHub Release đánh dấu prerelease và không Latest; giữ nguyên quy trình cho bản ổn định `x.y.z`.

## Architecture
- `scripts/bump.py`: `RE_VERSION` chấp nhận `x.y.z` và `x.y.z-<identifiers>`; `next_version` dùng phần số cho `patch`/`minor`/`major` và trả bản ổn định; `newer` so sánh SemVer chuẩn (core số, rồi prerelease: ổn định > prerelease, identifier số < chữ, so sánh từng phần). `changelog` giữ nguyên cách chèn mục/link với chuỗi version mới.
- `build.py`: hàm `valid_version` dùng chung cho `release()`; chấp nhận đúng `x.y.z` hoặc `x.y.z-prerelease`, từ chối tiền tố `v`; đóng gói `dist/<version>/` và zip giữ nguyên.
- `.github/workflows/release.yml`: trigger thêm pattern tag prerelease; bước tạo Release dùng `--prerelease --latest=false` khi tag có `-`, ngược lại `--latest=true`; kiểm tra tag khớp `manifest.json` giữ nguyên.
- `tests/cases.js`: case TDD gọi Python qua `child_process` để nạp module `bump.py`/`build.py`, kiểm regex, bump, so sánh SemVer và tạo changelog prerelease; không ghi file.
- `docs/RELEASE.md`, `docs/GIT.md`, `README.md`, `CHANGELOG.md`, `docs/PROJECT.md`: cập nhật quy ước và lệnh phát hành prerelease; nêu lưu ý Obsidian/BRAT khi nâng từ prerelease lên bản ổn định cùng số.

## Tech Stack
Python 3 không dependency ngoài thư viện chuẩn; GitHub Actions YAML/bash; Node test hiện có; không thêm npm hay bundler.

## Spec
[Spec hỗ trợ phát hành prerelease](../specs/prerelease.md)

## Global Constraints
- Theo [CONSTRAINTS.md](../CONSTRAINTS.md): toàn bộ suite in `0 lỗi`, không bỏ test cũ, không thêm dependency, không đổi định dạng markdown/vault.
- Tag luôn không có tiền tố `v`; tag phải trùng `manifest.json`; prerelease không được đặt làm Latest; release chỉ chạy từ tag trên `main` sau khi PR merge.
- Không sửa `src/*.js`, parser/serializer, giao diện hay dữ liệu vault cho việc này.

## Review Focus
- `bump.py 0.21.0-beta` nhận đúng, không cần sửa tay; `patch`/`minor`/`major` từ bản prerelease vẫn ra bản ổn định lớn hơn.
- `newer` xử lý đúng `0.21.0 > 0.21.0-beta`, `0.21.0-beta.2 > 0.21.0-beta.1`, identifier số nhỏ hơn chữ.
- `build.py --release` tạo đúng `dist/0.21.0-beta/` và zip, vẫn từ chối `v0.21.0-beta` và version thiếu CHANGELOG.
- Workflow chỉ thêm `--prerelease --latest=false` cho tag có dấu `-`; stable giữ nguyên; test mới không ghi file.

## File Structure
- `scripts/bump.py`, `build.py`, `.github/workflows/release.yml`.
- `tests/cases.js`.
- `docs/RELEASE.md`, `docs/GIT.md`, `README.md`, `CHANGELOG.md`, `docs/PROJECT.md`.
- `docs/specs/prerelease.md`, `docs/plans/2026-12-17_prerelease.md`, `docs/tasks/prerelease.md`.

<a id="task-1"></a>
### Task 1: SemVer prerelease trong bump/build
1. Viết case test trước trong `tests/cases.js` (cạnh case version cài đặt) gọi Python nạp `scripts/bump.py` và `build.py`: kỳ vọng `valid_version('0.21.0-beta')` đúng, `valid_version('v0.21.0-beta')` sai, `next_version('0.20.0', '0.21.0-beta') === '0.21.0-beta'`, `next_version('0.21.0-beta', 'patch') === '0.21.1'`, `newer` đúng cho các cặp stable/prerelease, `changelog` sinh mục/link `0.21.0-beta`; chạy thấy đỏ.
2. Cập nhật `scripts/bump.py`: regex version nhận prerelease, `next_version` xử lý explicit prerelease và patch/minor/major trên phần số, `newer` so sánh SemVer đầy đủ, cập nhật docstring và regex thay version trong `tests/mock.js`.
3. Cập nhật `build.py`: thêm `valid_version`, dùng trong `release()` với thông báo lỗi nêu `x.y.z`/`x.y.z-prerelease` và không có `v`; giữ nguyên kiểm tra CHANGELOG/mock/versions/dist/zip.
4. Chạy `python3 build.py --test && node tests/.bundle.js` — `0 lỗi`; thử `python3 scripts/bump.py 0.21.0-beta --dry-run` thấy đổi đúng các file dự kiến.

<a id="task-2"></a>
### Task 2: Workflow Release cho prerelease
1. Cập nhật `.github/workflows/release.yml`: thêm pattern tag prerelease vào `on.push.tags`, giữ kiểm tra tag trùng `manifest.json` và chạy test/đóng gói.
2. Trong bước `gh release create`, tạo mảng tham số: tag có `-` thêm `--prerelease --latest=false`, tag ổn định thêm `--latest=true`; giữ tiêu đề `Washi Tasks <tag>` và `--notes-file`.
3. Kiểm tra YAML bằng mắt và chạy lại `python3 build.py --test && node tests/.bundle.js` — `0 lỗi`.

<a id="task-3"></a>
### Task 3: Tài liệu và kiểm tra cuối
1. Cập nhật `docs/RELEASE.md` và `docs/GIT.md`: phiên bản/tag dạng `x.y.z` hoặc `x.y.z-beta` không có `v`, lệnh `bump.py 0.21.0-beta`, hành vi workflow prerelease/Latest, BRAT và lưu ý Obsidian không tự nâng từ prerelease lên bản ổn định cùng số.
2. Cập nhật `README.md` mục Phát hành, `CHANGELOG.md` mục Unreleased, `docs/PROJECT.md` hàng Features/Decisions; tick acceptance criteria spec và task.
3. Chạy `python3 build.py --test && node tests/.bundle.js` — `0 lỗi`; `bash scripts/check-docs.sh docs/specs/prerelease.md docs/plans/2026-12-17_prerelease.md docs/tasks/prerelease.md docs/PROJECT.md docs/RELEASE.md docs/GIT.md README.md CHANGELOG.md` — không FAIL.
