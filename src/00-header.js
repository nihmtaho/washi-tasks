'use strict';
/* Washi Tasks 0.14 – bảng task tương tác cho nihmtaho-vault.
 * File này được tạo từ src/ bằng build.py. Sửa trong src/, đừng sửa main.js.
 * Nguồn dữ liệu duy nhất: tasks/task-manager.md. Mọi thao tác trên bảng ghi thẳng
 * vào file đó (chỉ các mục bảng quản lý), rồi đồng bộ status / priority / due /
 * tiêu đề sang file TASK-xxx.md tương ứng. */
const { Plugin, ItemView, PluginSettingTab, Setting, Notice, Menu, TFile, Modal, Component, MarkdownRenderer, normalizePath, parseYaml, setIcon, Scope } = require('obsidian');

const VIEW_TYPE = 'washi-tasks';
const DEFAULTS = {
  managerPath: 'tasks/task-manager.md', tasksFolder: 'tasks/items', templatePath: '_templates/task.md',
  archiveOnDone: true, archiveFolder: 'tasks/items/archived',
  doneKeepDays: 14, theme: 'auto', lastDay: '', focus: null,
  types: ['Dev', 'Office'],
  brainstormFolder: 'brainstroming', stickyFolder: 'tasks/sticky', stickySide: 'right', stickyOpen: true,
  focusLog: [], detailFolds: { links: true, log: true },
  backupDays: 7, backupFolder: '.washi/backup', dayCapacity: 10, loadOk: '',
};
const TODAY_LIMIT = 3;
const WEEKDAYS = ['Chủ nhật', 'Thứ Hai', 'Thứ Ba', 'Thứ Tư', 'Thứ Năm', 'Thứ Sáu', 'Thứ Bảy'];
const LANES = [
  { key: 'doing', label: 'Đang làm', status: 'Doing', heading: /Đang làm/i, title: '### Đang làm' },
  { key: 'todo', label: 'Chờ làm', status: 'Todo', heading: /Chờ làm/i, title: '### Chờ làm' },
  { key: 'blocked', label: 'Bị chặn', status: 'Blocked', heading: /Bị chặn/i, title: '### ⛔ Bị chặn' },
];
const SEC = {
  now: { level: 2, re: /Làm ngay/i, title: '## 👉 Làm ngay bây giờ' },
  today: { level: 2, re: /Hôm nay/i, title: '## 🎯 Hôm nay (tối đa 3)' },
  inbox: { level: 2, re: /Inbox/i, title: '## 📥 Inbox – ghi nhanh, phân loại sau' },
  eod: { level: 2, re: /Cuối ngày/i, title: '## 🌙 Cuối ngày (2 phút)' },
};
const EOD_FIELDS = [['xong', 'Xong'], ['mai', 'Mai làm đầu tiên']];
const WEEK_FIELDS = [['lam', 'Làm được'], ['doi', 'Lần sau đổi gì']];
const CALLOUT = {
  week: { re: /^>\s*\[!\w+\][+-]?.*Review tuần/i, title: '> [!note]- 🧭 Review tuần' },
  src: { re: /^>\s*\[!\w+\][+-]?.*(Domains|nguồn)/i, title: '> [!info]- 🌐 Domains & nguồn' },
};
function calloutRange(lines, re) {
  const i = lines.findIndex((l) => re.test(l));
  if (i < 0) return null;
  let j = i + 1;
  while (j < lines.length && /^>/.test(lines[j])) j++;
  return { start: i, end: j };
}
function weekLabel() {
  const d = new Date();
  const mon = new Date(d.getFullYear(), d.getMonth(), d.getDate() - ((d.getDay() + 6) % 7));
  const sun = new Date(mon.getFullYear(), mon.getMonth(), mon.getDate() + 6);
  return `${mon.getDate()}/${mon.getMonth() + 1} – ${sun.getDate()}/${sun.getMonth() + 1}`;
}
const RE_ANY_LINK = /\[\[([^\]|]+)(?:\|([^\]]+))?\]\]|\[([^\]]*)\]\(([^)]*)\)/g;
const GENERIC_NOTE = /^(TASKS|RESOURCES|README|BRAINSTORMINGS|index)$/i;
