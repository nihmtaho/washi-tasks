---
title: Trần bản sao lưu mỗi ngày mỗi file
updated: 2026-12-16
spec: ../specs/backup-cap.md
plan: ../plans/2026-12-16_backup-cap.md
---
# Trần bản sao lưu mỗi ngày mỗi file

Stopped at: hoàn tất; chờ review và merge.

## Checkpoint
Sau mỗi task, `python3 build.py --test && node tests/.bundle.js` phải in `... kiểm tra đạt, 0 lỗi`; cuối cùng thêm `bash scripts/check-docs.sh docs/CONSTRAINTS.md docs/specs/backup-cap.md docs/plans/2026-12-16_backup-cap.md docs/tasks/backup-cap.md docs/PROJECT.md README.md CHANGELOG.md`.

- [x] **T1 — Trần N bản trong save()**
      Done means: cùng một file có 5 bản trong một ngày thì còn đúng 3 bản mới nhất sau lần ghi kế; file khác không bị đụng; `prune()` theo ngày không đổi; suite in `0 lỗi`.
      Touches: `src/00-header.js`, `src/36-backup.js`, `tests/cases.js`
      Detail: [T1](../plans/2026-12-16_backup-cap.md#task-1)
- [x] **T2 — Cài đặt backupKeepPerDay**
      Done means: tab cài đặt có hàng *Trần bản mỗi ngày* mặc định 3 cạnh *Sao lưu tự động*; đổi giá trị áp dụng ngay từ lần ghi kế; suite in `0 lỗi`.
      Touches: `src/80-plugin.js`, `tests/cases.js`
      Depends on: T1
      Detail: [T2](../plans/2026-12-16_backup-cap.md#task-2)
- [x] **T3 — Tài liệu**
      Done means: `README.md`, `CHANGELOG.md`, `docs/PROJECT.md` khớp hành vi; acceptance criteria được tick; suite in `0 lỗi`; `check-docs.sh` toàn bộ không FAIL.
      Touches: `README.md`, `CHANGELOG.md`, `docs/PROJECT.md`, `docs/specs/backup-cap.md`, `docs/tasks/backup-cap.md`
      Depends on: T2
      Detail: [T3](../plans/2026-12-16_backup-cap.md#task-3)
