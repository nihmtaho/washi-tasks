---
title: Phát hành Washi Tasks và cài bằng BRAT
updated: 2026-12-17
---
# Phát hành Washi Tasks và cài bằng BRAT

## 0. Nhánh và bảo vệ nhánh

| Nhánh / tag | Dùng để | Ruleset |
|---|---|---|
| `main` | bản ổn định, chỉ nhận qua Pull Request | `protect-main`: cấm xoá, cấm force-push, lịch sử thẳng (squash), bắt buộc PR (0 người duyệt, tự merge được), CI `test` phải xanh và cập nhật với main |
| `dev` | làm hằng ngày | `protect-dev`: cấm xoá, cấm force-push |
| `feat/...`, `fix/...` | việc lớn, tách từ `dev` | không |
| tag `x.y.z` hoặc `x.y.z-beta` | bản phát hành ổn định hoặc prerelease | `protect-release-tags`: cấm xoá, cấm sửa |

Thiết lập một lần, chỉ dùng git và trình duyệt:

1. github.com → **New repository** → `washi-tasks`, để **trống** (không tick README/.gitignore/license).
2. PowerShell: `.\scripts\setup-github.ps1` (commit, push `main` + `dev`, chuyển sang `dev`).
3. Repo → **Settings → General**:
   - *Default branch*: `main`.
   - *Pull Requests*: chỉ bật **Allow squash merging**, tắt merge commit và rebase; bật **Automatically delete head branches**.
4. Repo → **Settings → Rules → Rulesets → New ruleset ▾ → Import a ruleset**, chọn lần lượt 3 file trong `.github/rulesets/`: `main.json`, `dev.json`, `tags.json`. Mỗi file mở trang ruleset đã điền sẵn → **Create**.
5. Kiểm tra: `git push --force origin main` phải bị từ chối.

Repo private trên gói GitHub Free không áp dụng ruleset (trang Rulesets báo cần nâng cấp). Chuyển repo sang Public ở *Settings → General → Danger Zone*, hoặc dùng GitHub Pro.

Luồng làm việc: commit vào `dev` → `git push` → trên GitHub bấm **Compare & pull request** (base `main`, compare `dev`) → CI `test` xanh → **Squash and merge** → `git switch main; git pull` → gắn tag.

## 1. Lần đầu: đưa repo lên GitHub

PowerShell, trong thư mục repo:

```powershell
cd <thư-mục-repo>
git init -b main
git add .
git status            # kiểm tra: KHÔNG có main.js, data.json, dist/
git commit -m "Washi Tasks 0.17.0"
```

Tạo repo trống trên GitHub tên `washi-tasks` (Public hoặc Private, **không** tick README/.gitignore), rồi:

```powershell
git remote add origin git@github.com:nihmtaho/washi-tasks.git
git push -u origin main
```


## 2. Mỗi lần phát hành

1. Trong lúc làm, ghi thay đổi vào mục `## [Unreleased]` của `CHANGELOG.md`.
2. Trên `dev`:

```powershell
python scripts/bump.py patch            # minor / major tạo bản ổn định; --dry-run để xem trước
python scripts/bump.py 0.21.0-beta      # đặt thẳng bản prerelease (không có chữ v)
python build.py --test; node tests/.bundle.js
python build.py --release
git add -A; git commit -m "Release x.y.z"; git push
```

`bump.py` chấp nhận version dạng `x.y.z` hoặc `x.y.z-<prerelease>`; `patch`/`minor`/`major` luôn tính trên phần số và tạo bản ổn định. `build.py --release` từ chối tiền tố `v` và vẫn đóng gói bình thường vào `dist/<version>/` kèm zip `washi-tasks-<version>.zip`.

3. Mở PR `dev → main` trên GitHub (https://github.com/nihmtaho/washi-tasks/compare/main...dev), CI `test` xanh → **Squash and merge**.
4. Gắn tag trên `main`, rồi đồng bộ `dev` theo `main` (không force-push):

```powershell
git switch main; git pull
git tag -a x.y.z -m "Washi Tasks x.y.z"; git push origin x.y.z
git tag -a 0.21.0-beta -m "Washi Tasks 0.21.0-beta"; git push origin 0.21.0-beta
git switch dev; git pull; git merge --no-edit origin/main; git push
```

GitHub Actions chạy test và tạo Release `x.y.z` hoặc `x.y.z-<prerelease>` kèm `main.js`, `manifest.json`, `styles.css` (bắt buộc cho BRAT và Obsidian) và `washi-tasks-<version>.zip` (cài tay: giải nén vào `.obsidian/plugins/`); ghi chú lấy từ CHANGELOG. Tag không có chữ `v` và phải trùng version, sai thì workflow dừng. Tag có dấu `-` (prerelease) được đánh dấu GitHub prerelease và không đặt Latest; bản ổn định vẫn là Latest.

Vì sao merge `main` vào `dev`: squash tạo commit mới trên `main`, còn ruleset cấm force-push `dev`. Merge lại giúp PR sau chỉ hiện thay đổi mới.

## 3. Cài bằng BRAT (Windows, Mac, iPhone)

Làm trên **từng** máy:

1. Obsidian → Settings → Community plugins → Browse → cài và bật **BRAT** (Obsidian42 - BRAT).
2. Repo **private**: tạo token tại GitHub → Settings → Developer settings → Fine-grained tokens, chỉ cấp quyền *Contents: Read-only* cho repo `washi-tasks`. Dán vào BRAT → *GitHub personal access token*. Repo public thì bỏ qua bước này.
3. BRAT → **Add beta plugin** → nhập `<tài-khoản>/washi-tasks` → chọn bản mới nhất → Add.
4. Bật **Washi Tasks** trong Community plugins.
5. Bật *Auto-update plugins at startup* trong BRAT để tự lên bản mới.

Trên máy Windows hiện tại: plugin đang cài tay trong `.obsidian/plugins/washi-tasks/`. BRAT ghi đè cùng thư mục và **giữ `data.json`**, nên cài đặt không mất.

BRAT từ v1.1.0 lấy `manifest.json` từ GitHub Release và ưu tiên release prerelease mới nhất khi chọn *Add beta plugin*. Lưu ý Obsidian có thể không tự nâng từ bản prerelease `x.y.z-...` lên bản ổn định cùng số `x.y.z`; người dùng cài prerelease nên cập nhật bản ổn định bằng BRAT, hoặc phát hành bản ổn định kế tiếp cao hơn (ví dụ `1.0.2` sau `1.0.1-beta.1`).

## 4. Đồng bộ cài đặt và dữ liệu

- BRAT chỉ cài plugin. Dữ liệu task nằm trong vault, nên vault cần đồng bộ riêng (Obsidian Sync, iCloud, git…).
- `data.json` (cài đặt riêng) nằm trong `.obsidian/plugins/washi-tasks/`. Đồng bộ thư mục `.obsidian` thì cài đặt đi theo.
- Thư mục sao lưu `.washi/backup/` nên loại khỏi đồng bộ hoặc khỏi git của vault.

## 5. Khi phát triển hằng ngày

Không cần phát hành mỗi lần sửa. Cài thẳng vào vault máy này:

```powershell
$env:WASHI_PLUGIN_DIR="<vault>\.obsidian\plugins\washi-tasks"
python build.py --install
```

Rồi tắt/bật lại plugin. Chỉ gắn tag khi muốn các máy khác nhận bản mới.
