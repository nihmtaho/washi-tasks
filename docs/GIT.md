---
title: Quy trình Git và phiên bản
updated: 2026-12-17
---
# Quy trình Git và phiên bản

Tài liệu này chốt bốn quyết định: mô hình nhánh, đơn vị commit, cách hợp nhất và phiên bản. Chi tiết phát hành nằm trong [RELEASE.md](RELEASE.md).

## Mô hình nhánh
- `main` là bản ổn định, chỉ nhận thay đổi qua pull request từ `dev`; không commit trực tiếp, không force-push, không xoá.
- `dev` là nhánh tích hợp dài hạn, có lý do: dự án một người, `main` được bảo vệ và mỗi bản phát hành cần một mốc rõ ràng; `dev` gom thay đổi hằng ngày trước khi mở PR phát hành.
- Mọi thay đổi bắt đầu trên nhánh ngắn hạn cắt từ `dev`: `feat/`, `fix/`, `refactor/`, `docs/`, `test/`, `chore/` cộng slug. Nhánh sống ngắn, merge trong ngày khi có thể.
- Không commit trực tiếp vào `main` hoặc `dev`; nhánh được tạo trước lần sửa đầu tiên, như ghi trong [AGENTS.md](../AGENTS.md).

## Đơn vị commit
- Mỗi commit là một điểm lưu: build được và test xanh. Không commit WIP, fixup hay code đỏ.
- Một thay đổi = một nhánh, một mục đích; không gộp hai việc không liên quan vào một nhánh.
- Conventional Commits: `feat`, `fix`, `docs`, `style`, `refactor`, `perf`, `test`, `build`, `ci`, `chore`, `revert`; scope tuỳ chọn trong ngoặc; subject thường, không dấu chấm cuối; body chỉ khi cần giải thích *why*; breaking dùng `!` hoặc footer `BREAKING CHANGE:`.
- Không thêm dòng co-author hay chữ ký AI vào commit hoặc PR; git/GitHub tự ghi tác giả.
- Lịch sử trước tài liệu này không nhất thiết theo Conventional Commits; quy ước áp dụng từ mốc này.

## Hợp nhất
- Nhánh tính năng vào `dev`: giữ commit khi từng commit build và test xanh, merge bằng `--no-ff` (hoặc fast-forward nếu lịch sử thẳng). Squash chỉ khi commit là WIP, fixup hoặc đỏ.
- `dev` vào `main`: squash một commit cho mỗi PR phát hành, vì `main` yêu cầu lịch sử thẳng và mỗi PR là một mốc phát hành.
- Không rebase hay force-push sau khi một commit đã được review; làm sạch lịch sử trước review, không phải sau.
- Không dùng `--admin` để vượt bảo vệ nhánh.

## Phiên bản
- SemVer `x.y.z` cho bản ổn định, `x.y.z-<prerelease>` cho bản thử (ví dụ `0.21.0-beta`); tag không có chữ `v`, trùng `manifest.json` và `versions.json`.
- Tăng version bằng `python3 scripts/bump.py patch|minor|major` cho bản ổn định, hoặc đặt thẳng bản prerelease bằng `python3 scripts/bump.py 0.21.0-beta`; đóng gói bằng `python3 build.py --release`.
- Tag chỉ gắn trên `main` sau khi PR đã merge. Luồng đầy đủ ở [RELEASE.md](RELEASE.md).

## Hook
- Hook nằm trong `.githooks/`, bật bằng `git config core.hooksPath .githooks`.
- `commit-msg` kiểm tra Conventional Commits; `pre-commit` chạy `scripts/test.sh` trước mỗi commit.
- Lệnh test của dự án: `python3 build.py --test && node tests/.bundle.js` (chạy trong `scripts/test.sh`).
- Nếu máy chưa bật hook, CI job `test` vẫn là cổng bắt buộc.

## Bảo vệ nhánh
- Ruleset nằm trong `.github/rulesets/`: `main` cấm xoá và force-push, yêu cầu PR, lịch sử thẳng, check `test` xanh, 0 approval (dự án một người), bắt buộc giải quyết conversation; `dev` cấm xoá và force-push; tag `*.*.*` cấm xoá và sửa.
- Muốn đổi ruleset thì sửa file JSON trước, xem diff, rồi mới áp dụng. Không bật auto-merge khi chưa có check bắt buộc.
