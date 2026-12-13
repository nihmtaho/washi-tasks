/* ================= file mẫu cho vault mới ================= */
/* Lệnh "Khởi tạo Washi Tasks" tạo các file còn thiếu theo đường dẫn trong cài đặt. Không bao giờ ghi đè. */

function starterManager(s) {
  const dir = dirOf(normalizePath(s.managerPath));
  const items = relPath(dir, `${normalizePath(s.tasksFolder)}/x`).replace(/x$/, '');
  const tpl = relPath(dir, normalizePath(s.templatePath));
  return `---
updated: ${today()}
---

# Task Manager

## 👉 Làm ngay bây giờ
- [ ] 

> Chỉ 1 việc. Xong thì kéo việc tiếp theo từ danh sách bên dưới lên đây.

## 🎯 Hôm nay (tối đa 3)
- [ ] 

## 📥 Inbox – ghi nhanh, phân loại sau
- 

---

## 🗂️ Backlog

### Đang làm
| ID | Việc | Due |
|----|------|-----|
|  |  |  |

### Chờ làm
| ID | Việc | Due |
|----|------|-----|
|  |  |  |

### ⛔ Bị chặn
| ID | Việc | Chờ ai / cái gì |
|----|------|-----------------|
|  |  |  |

---

## 🌙 Cuối ngày (2 phút)
- Xong: 
- Mai làm đầu tiên: 

---

> [!success]- ✅ Đã xong
> - 

> [!note]- 🧭 Review tuần
> - Làm được: 
> - Lần sau đổi gì: 

> [!info]- 🌐 Domains & nguồn
> - 

> [!tip]- ℹ️ Quy ước
> - Task mới: tạo trong [${items || './'}](${items || './'}) từ [template](${tpl}), ID \`TASK-xxx\`.
> - 🔴 = gấp (P1). Không đánh dấu = bình thường.
> - Trạng thái = mục đang nằm: Đang làm / Chờ làm / Bị chặn / Đã xong.
`;
}

function starterTask(s) {
  const back = relPath(normalizePath(s.tasksFolder), normalizePath(s.managerPath));
  const type = (s.types && s.types[0]) || DEFAULTS.types[0];
  return `---
id: TASK-XXX
type: ${type}
status: Todo # Todo | Doing | Blocked | Done
priority: P2 # P1 = gấp
due: 
parent: # vd: TASK-002
domain: 
created: {{date:YYYY-MM-DD}}
---

# TASK-XXX – Tên task

⬅️ [Task Manager](${back})

## 🎯 Xong khi
- 

## ✅ Các bước
<!-- Bước đầu tiên thật nhỏ, làm được trong 15 phút. Bước chưa tick đầu tiên là "bước tiếp theo". -->
- [ ] 
- [ ] 

> [!note]- 📎 Chi tiết
> **Vì sao làm:** 

> [!info]- 🔗 Liên kết
> - 

> [!warning]- ⛔ Bị chặn
> - 

> [!example]- 📓 Nhật ký
> - {{date:YYYY-MM-DD}}: 
`;
}

/* Danh sách file cần có: [đường dẫn, nội dung]. */
function starterFiles(s) {
  const tplDir = dirOf(normalizePath(s.templatePath)) || '_templates';
  return [
    [normalizePath(s.managerPath), starterManager(s)],
    [normalizePath(s.templatePath), starterTask(s)],
    [`${tplDir}/brainstorming.md`, BRAINSTORM_FALLBACK],
  ];
}
