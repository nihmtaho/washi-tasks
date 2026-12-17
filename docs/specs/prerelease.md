---
title: Hỗ trợ phát hành prerelease
updated: 2026-12-17
---
# Hỗ trợ phát hành prerelease

## Problem
Quy trình phát hành hiện chỉ chấp nhận phiên bản ổn định `x.y.z`: `bump.py`, `build.py --release` và workflow Release từ chối hậu tố prerelease. Người dùng muốn phát hành bản thử `0.21.0-beta` qua GitHub Release và BRAT trước khi chốt bản ổn định, nhưng vẫn phải giữ quy ước tag không có `v` và tag trùng `manifest.json`.

## Use cases
1. Người làm phát hành chạy `python3 scripts/bump.py 0.21.0-beta` trên nhánh phát hành: `manifest.json`, `versions.json`, `tests/mock.js`, `tests/cases.js` và `CHANGELOG.md` được đổi sang `0.21.0-beta`, không cần sửa tay; `patch`/`minor`/`major` vẫn tạo phiên bản ổn định và từ chối phiên bản không lớn hơn hiện tại.
2. Người làm phát hành chạy `python3 build.py --release`: kiểm tra phiên bản dạng `x.y.z` hoặc `x.y.z-<prerelease>`, đóng gói `dist/0.21.0-beta/` với `main.js`, `manifest.json`, `styles.css` và `washi-tasks-0.21.0-beta.zip`.
3. Khi tag `0.21.0-beta` được đẩy lên `main`, GitHub Actions chạy test, đóng gói và tạo GitHub Release tên `Washi Tasks 0.21.0-beta`, đánh dấu prerelease và không đặt làm bản Latest; tag ổn định như `0.21.0` vẫn tạo Release bình thường và được đặt Latest.
4. Người dùng BRAT cài bản prerelease qua *Add beta plugin* và thấy phiên bản `0.21.0-beta`; tài liệu phát hành nêu rõ cách tạo bản thử và lưu ý Obsidian có thể không tự nâng từ prerelease lên bản ổn định cùng số.

## Structure
- `scripts/bump.py`: nhận phiên bản SemVer có hậu tố `-prerelease`; `next_version` vẫn tính `patch`/`minor`/`major` trên phần số và luôn trả bản ổn định; `newer` so sánh đúng thứ tự SemVer (bản ổn định mới hơn prerelease cùng số, `beta.2` mới hơn `beta.1`); regex trong `tests/mock.js` và `tests/cases.js` chấp nhận hậu tố.
- `build.py`: dùng một hàm kiểm tra phiên bản dùng chung cho `release()`, chấp nhận `x.y.z` và `x.y.z-prerelease`, từ chối tiền tố `v`; `release_notes`, `dist/<version>/` và tên zip giữ nguyên quy tắc hiện có với chuỗi version mới.
- `.github/workflows/release.yml`: trigger thêm tag prerelease dạng số có hậu tố; bước `gh release create` thêm `--prerelease --latest=false` khi tag có dấu `-`, còn tag ổn định giữ hành vi Latest; kiểm tra tag trùng `manifest.json` giữ nguyên.
- `tests/cases.js`: thêm case kiểm tra helper Python của `bump.py`/`build.py` bằng tiến trình con (không ghi file), gồm so sánh SemVer, bump prerelease và từ chối `v`; case version trong cài đặt tiếp tục được `bump.py` cập nhật.
- `docs/RELEASE.md`, `docs/GIT.md`, `README.md`, `CHANGELOG.md`, `docs/PROJECT.md`: ghi quy ước prerelease, lệnh bump explicit, hành vi workflow và lưu ý nâng cấp của Obsidian/BRAT.

## Code style
Theo `scripts/bump.py` và `build.py`: Python không dependency ngoài thư viện chuẩn, hàm nhỏ, thông báo lỗi tiếng Việt, regex đặt tên rõ; workflow YAML giữ style hiện có và dùng bash thuần. Không thêm npm, bundler hay dependency mới.

## Test plan
- Chạy `python3 build.py --test && node tests/.bundle.js` — dòng cuối phải in `... kiểm tra đạt, 0 lỗi`.
- Case TDD mới trong `tests/cases.js`: dùng Python có sẵn (`python3`, fallback `python`) nạp `scripts/bump.py` và `build.py`, kiểm `valid_version('0.21.0-beta')` đúng, `valid_version('v0.21.0-beta')` sai, `next_version('0.20.0', '0.21.0-beta') === '0.21.0-beta'`, `next_version('0.21.0-beta', 'patch') === '0.21.1'`, `newer` đúng với `0.21.0-beta > 0.20.0`, `0.21.0 > 0.21.0-beta`, `0.21.0-beta.2 > 0.21.0-beta.1`, `0.21.0-beta > 0.21.0-alpha`, và `changelog` tạo đúng mục/link prerelease; không ghi đĩa.
- Failure path: regex cũ từ chối `0.21.0-beta`; so sánh tuple cũ ném lỗi khi gặp hậu tố; nếu thiếu case SemVer, `beta.2`/bản ổn định cùng số dễ bị so sai.
- Docs: `bash scripts/check-docs.sh docs/specs/prerelease.md docs/plans/2026-12-17_prerelease.md docs/tasks/prerelease.md docs/PROJECT.md docs/RELEASE.md docs/GIT.md` — không FAIL.

## Out of scope
- Không hỗ trợ build metadata `+...`, không cho phép tiền tố `v`, không đổi quy ước tag `x.y.z` không `v`.
- Không thêm kênh release tự động kiểu nightly; prerelease vẫn là một tag/release thủ công như bản ổn định.
- Không sửa logic plugin Obsidian, parser/serializer, giao diện, cài đặt hay dữ liệu vault; chỉ mở rộng công cụ và tài liệu phát hành.
- Không đổi ruleset hay bật auto-merge; không tạo release trước khi tag được merge vào `main`.

## Acceptance criteria
- [x] `bump.py 0.21.0-beta` chấp nhận và cập nhật đúng mọi nơi; `patch`/`minor`/`major` vẫn tạo bản ổn định; `newer` so sánh SemVer đúng cho prerelease.
- [x] `build.py --release` chấp nhận `0.21.0-beta`, tạo `dist/0.21.0-beta/` và zip `washi-tasks-0.21.0-beta.zip`, vẫn từ chối tiền tố `v` và phiên bản thiếu mục CHANGELOG.
- [x] Workflow Release chạy với tag prerelease, đánh dấu GitHub Release là prerelease và không Latest; tag ổn định vẫn chạy như cũ.
- [x] Case test mới trong `tests/cases.js` chứng minh các hành vi trên; toàn bộ suite in `0 lỗi`; tài liệu phát hành và `check-docs.sh` sạch.
