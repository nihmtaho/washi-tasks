/* ================= ngày tháng ================= */
const pad = (n) => String(n).padStart(2, '0');
const ymd = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const today = () => ymd(new Date());
const toShort = (iso) => (iso ? iso.slice(5) : '');

/* "12-11" (MM-DD) hoặc "2026-12-11" -> ISO. Năm suy ra theo ngày gần hôm nay nhất. */
function fromShort(s) {
  s = String(s || '').trim();
  let m = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (m) return m[0];
  m = s.match(/^(\d{1,2})-(\d{1,2})$/);
  if (!m) return '';
  const now = new Date();
  let y = now.getFullYear();
  const d = new Date(y, +m[1] - 1, +m[2]);
  const diff = (d - now) / 86400000;
  if (diff < -180) y++;
  else if (diff > 180) y--;
  return `${y}-${pad(+m[1])}-${pad(+m[2])}`;
}

function daysFromToday(iso) {
  return Math.round((new Date(`${iso}T00:00:00`) - new Date(`${today()}T00:00:00`)) / 86400000);
}

function dueText(iso) {
  if (!iso) return null;
  const n = daysFromToday(iso);
  if (n < 0) return { text: `trễ ${-n} ngày`, late: true };
  if (n === 0) return { text: 'hạn hôm nay', late: true };
  if (n === 1) return { text: 'hạn ngày mai' };
  if (n < 7) return { text: `còn ${n} ngày` };
  return { text: `hạn ${+iso.slice(8, 10)}/${+iso.slice(5, 7)}` };
}

/* ================= việc lặp lại (repeat: trong frontmatter) ================= */
const REPEAT_PRESETS = [
  ['daily', 'hằng ngày'], ['weekdays', 'ngày làm việc (T2–T6)'], ['weekly', 'hằng tuần'],
  ['biweekly', '2 tuần một lần'], ['monthly', 'hằng tháng'], ['yearly', 'hằng năm'],
];
function parseRepeat(s) {
  s = String(s || '').trim().toLowerCase();
  if (!s) return null;
  const alias = {
    daily: ['day', 1], 'hằng ngày': ['day', 1], weekdays: ['weekday', 1], 'ngày làm việc': ['weekday', 1],
    weekly: ['week', 1], 'hằng tuần': ['week', 1], biweekly: ['week', 2], monthly: ['month', 1], 'hằng tháng': ['month', 1],
    yearly: ['year', 1], 'hằng năm': ['year', 1],
  };
  if (alias[s]) return { unit: alias[s][0], n: alias[s][1] };
  const m = s.match(/^every\s+(\d+)\s*(day|week|month|year)s?$/) || s.match(/^mỗi\s+(\d+)\s*(ngày|tuần|tháng|năm)$/);
  if (!m || !(+m[1] > 0)) return null;
  const unit = { day: 'day', week: 'week', month: 'month', year: 'year', 'ngày': 'day', 'tuần': 'week', 'tháng': 'month', 'năm': 'year' }[m[2]];
  return { unit, n: +m[1] };
}
function repeatText(s) {
  const r = parseRepeat(s);
  if (!r) return '';
  if (r.unit === 'weekday') return 'ngày làm việc';
  const name = { day: 'ngày', week: 'tuần', month: 'tháng', year: 'năm' }[r.unit];
  return r.n === 1 ? `hằng ${name}` : `${r.n} ${name} một lần`;
}
function addRepeat(iso, r) {
  const d = new Date(`${iso}T00:00:00`);
  if (r.unit === 'day') d.setDate(d.getDate() + r.n);
  else if (r.unit === 'week') d.setDate(d.getDate() + 7 * r.n);
  else if (r.unit === 'weekday') { do d.setDate(d.getDate() + 1); while (d.getDay() === 0 || d.getDay() === 6); }
  else {
    const day = d.getDate();
    d.setDate(1);
    d.setMonth(d.getMonth() + (r.unit === 'year' ? 12 * r.n : r.n));
    d.setDate(Math.min(day, new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate()));
  }
  return ymd(d);
}
/* Hạn lần sau: tính từ hạn cũ (hoặc hôm nay nếu chưa có hạn), luôn rơi vào sau hôm nay. */
function nextDue(base, r, now = today()) {
  let d = /^\d{4}-\d{2}-\d{2}$/.test(String(base || '')) ? base : now;
  let guard = 0;
  do d = addRepeat(d, r); while (d <= now && ++guard < 2000);
  return d;
}

/* Tách token ghi nhanh: #tag, !P1, @YYYY-MM-DD, @mai/@tomorrow. @Tên và token sai giữ trong title. */
function parseCaptureTokens(text, now = new Date()) {
  const raw = String(text || '').replace(/\s+/g, ' ').trim();
  const tags = [];
  let priority = '';
  let due = '';
  const words = [];
  const validIso = (s) => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
    const d = new Date(`${s}T00:00:00`);
    return !isNaN(d) && ymd(d) === s;
  };
  for (const w of raw.split(' ').filter(Boolean)) {
    if (/^#[\p{L}\p{N}_/-]+$/u.test(w)) {
      const tag = w.slice(1);
      if (!tags.includes(tag)) tags.push(tag);
    } else if (/^![pP][123]$/.test(w)) {
      priority = w.slice(1).toUpperCase();
    } else if (/^@(\d{4}-\d{2}-\d{2})$/.test(w) && validIso(w.slice(1))) {
      due = w.slice(1);
    } else if (/^@(mai|tomorrow)$/i.test(w)) {
      const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
      due = ymd(d);
    } else words.push(w);
  }
  const title = words.join(' ').trim();
  if (!title) return { title: raw, tags: [], priority: '', due: '' };
  return { title, tags, priority, due };
}

/* Thứ Hai và Chủ nhật của tuần chứa ngày d. */
function weekRange(d = new Date()) {
  const mon = new Date(d.getFullYear(), d.getMonth(), d.getDate() - ((d.getDay() + 6) % 7));
  const sun = new Date(mon.getFullYear(), mon.getMonth(), mon.getDate() + 6);
  return [ymd(mon), ymd(sun)];
}

/* ================= đường dẫn ================= */
const dirOf = (p) => { const i = p.lastIndexOf('/'); return i < 0 ? '' : p.slice(0, i); };
function joinPath(dir, rel) {
  const out = dir ? dir.split('/') : [];
  for (const p of rel.split('/')) {
    if (p === '..') out.pop();
    else if (p && p !== '.') out.push(p);
  }
  return out.join('/');
}
function relPath(fromDir, to) {
  const a = fromDir ? fromDir.split('/') : [];
  const b = to.split('/');
  let i = 0;
  while (i < a.length && i < b.length - 1 && a[i] === b[i]) i++;
  return [...a.slice(i).map(() => '..'), ...b.slice(i)].map(encodeURIComponent).join('/').replace(/%2E%2E/g, '..');
}

/* Gắn thêm phương thức vào một lớp (để tách lớp lớn ra nhiều file). Giữ nguyên getter/setter. */
function wtMixin(cls, methods) {
  for (const [k, d] of Object.entries(Object.getOwnPropertyDescriptors(methods))) {
    Object.defineProperty(cls.prototype, k, Object.assign(d, { enumerable: false }));
  }
  return cls;
}
