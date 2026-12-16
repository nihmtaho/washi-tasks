---
title: Constraints for Washi Tasks
updated: 2026-12-16
---
# Constraints

## Quality bar
| Area | Bar | Proven by | Who can lower it |
|---|---|---|---|
| Correctness | Parser/serializer giữ nguyên `task-manager.md` và file task không quản lý; thứ tự 4 callout và giá trị cũ không bị mất | `python3 build.py --test && node tests/.bundle.js` | chủ dự án |
| Tests | Toàn bộ suite in `0 lỗi`, không bỏ qua case; case của tính năng bị xoá chỉ được xoá khi tính năng đó bị xoá và ghi rõ trong task/CHANGELOG | `python3 build.py --test && node tests/.bundle.js` | chủ dự án |
| Performance | n/a — bảng cục bộ trong Obsidian, không có ngưỡng số trong repo | không áp dụng | chủ dự án |
| Security | Không ghi đường dẫn vault cá nhân, secret hay token; sao lưu chỉ trong `.washi/backup` | `grep -rn "C:\\\\Users\\|Documents\\\\Obsidians" README.md docs/` | chủ dự án |
| Accessibility | Nút chỉ có icon giữ `aria-label`/tooltip; thẻ `.wt-card` có focus ring `:focus-visible`; mọi thao tác ghi qua `wtPersist` thông báo qua vùng `aria-live`; phím tắt và điều hướng bàn phím hiện có không bị gỡ | test `tooltip`, focus-ring CSS và `wtAnnounce` trong suite | chủ dự án (nâng 2026-12-16, đồng ý @nihmtaho) |
| Compatibility | Định dạng markdown của vault không đổi; trạng thái giữ `Todo | Doing | Blocked | Done`; dữ liệu của tính năng đã bỏ vẫn đọc/ghi nguyên vẹn | test roundtrip `task-manager.md`, callout và case dữ liệu cũ | chủ dự án |
| Docs | `docs/PROJECT.md`, `README.md`, `CHANGELOG.md` khớp hành vi sau mỗi tính năng | `bash scripts/check-docs.sh docs/PROJECT.md docs/specs/adhd-simplify.md docs/plans/2026-12-15_adhd-simplify.md docs/tasks/adhd-simplify.md` | chủ dự án |

## Never
- Không xoá hay sửa test không liên quan tới tính năng bị bỏ để lấy xanh.
- Không xoá dữ liệu cũ trong vault (fusen, brainstorming, nguồn, `Xong khi`) khi chỉ bỏ giao diện.
- Không đổi heading, thứ tự mục hoặc 4 callout của `task-manager.md`/file task.
- Không thêm npm, bundler hay dependency mới.

## When a check is red
Sửa nguyên nhân trong code hoặc cập nhật đúng test của hành vi vừa đổi. Chỉ đổi thanh chuẩn này trong `docs/CONSTRAINTS.md` khi chủ dự án đồng ý, kèm tên và ngày.
