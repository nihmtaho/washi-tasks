<#
  Đưa Washi Tasks lên GitHub chỉ bằng git (không cần GitHub CLI). Chạy lại cũng an toàn.
  Trước khi chạy: tạo repo TRỐNG nihmtaho/washi-tasks trên github.com (không tick README/.gitignore/license)
  và đã thêm SSH key vào GitHub (kiểm tra: ssh -T git@github.com).

  .\scripts\setup-github.ps1         # commit, push main + dev
  .\scripts\setup-github.ps1 -Tag    # thêm: đẩy tag version hiện tại -> GitHub Actions tạo Release
#>
param(
  [string]$Remote = "git@github.com:nihmtaho/washi-tasks.git",
  [switch]$Tag
)
$ErrorActionPreference = "Stop"
function Step($m) { Write-Host "`n==> $m" -ForegroundColor Cyan }
function Run { & $args[0] $args[1..($args.Length - 1)]; if ($LASTEXITCODE -ne 0) { throw "Lỗi: $($args -join ' ')" } }

Set-Location (Split-Path $PSScriptRoot -Parent)
if (-not (Get-Command git -ErrorAction SilentlyContinue)) { throw "Chưa cài git." }
$ver = (Get-Content manifest.json -Raw | ConvertFrom-Json).version

Step "Commit"
if (-not (Test-Path .git)) { Run git init -b main }
Run git add -A
$bad = git diff --cached --name-only | Where-Object { $_ -match '(^|/)(main\.js|data\.json)$|^dist/' }
if ($bad) { throw "Không được commit: $($bad -join ', '). Kiểm tra .gitignore." }
git diff --cached --quiet
if ($LASTEXITCODE -ne 0) { Run git commit -m "Washi Tasks $ver" } else { Write-Host "Không có gì mới để commit" }
Run git branch -M main

Step "Push main + dev"
if (git remote) { Run git remote set-url origin $Remote } else { Run git remote add origin $Remote }
Run git push -u origin main
git show-ref --verify --quiet refs/heads/dev
if ($LASTEXITCODE -ne 0) { Run git branch dev main }
Run git push -u origin dev
Run git switch dev

if ($Tag) {
  Step "Tag $ver"
  git rev-parse -q --verify "refs/tags/$ver" *> $null
  if ($LASTEXITCODE -ne 0) { Run git tag $ver main }
  Run git push origin $ver
  Write-Host "Xem Release: https://github.com/nihmtaho/washi-tasks/releases"
}
Write-Host "`nXong phần git. Còn lại: tạo ruleset trên web, xem docs/RELEASE.md mục 0." -ForegroundColor Green
