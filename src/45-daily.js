/* ================= trạng thái, @tên, nhật ký ================= */
const LANE_NAME = { now: 'Làm ngay', today: 'Hôm nay', doing: 'Đang làm', todo: 'Chờ làm', blocked: 'Bị chặn', done: 'Đã xong' };

function normStatus(s) {
  const v = String(s == null ? '' : s).toLowerCase().trim();
  if (!v) return '';
  if (['doing', 'in progress', 'in-progress', 'wip'].includes(v)) return 'doing';
  if (['blocked', 'block'].includes(v)) return 'blocked';
  if (['done', 'complete', 'completed'].includes(v)) return 'done';
  if (['todo', 'to do', 'open', 'review'].includes(v)) return 'todo';
  return '';
}

const isoOf = (v) => { const m = fv(v).match(/^\d{4}-\d{2}-\d{2}/); return m ? m[0] : ''; };

/* Bỏ dấu để so khớp: "Tuấn" khớp "tuan". */
function foldVi(s) {
  return String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase();
}

const RE_PERSON = /(?<![\p{L}\p{N}_@./])@([\p{L}\p{N}_](?:[\p{L}\p{N}_.-]*[\p{L}\p{N}_])?)/gu;

function collectPeople(texts, map = new Map()) {
  for (const raw of texts) {
    const t = String(raw || '').replace(/`[^`]*`/g, ' ');
    for (const m of t.matchAll(RE_PERSON)) map.set(m[1], (map.get(m[1]) || 0) + 1);
  }
  return map;
}

function rankPeople(map, q, limit = 8) {
  const fq = foldVi(q);
  const out = [];
  for (const [name, count] of map) {
    const f = foldVi(name);
    const sc = !fq ? 1 : f.startsWith(fq) ? 0 : f.includes(fq) ? 1 : -1;
    if (sc >= 0 && name !== q) out.push({ name, count, sc });
  }
  out.sort((a, b) => a.sc - b.sc || b.count - a.count || a.name.localeCompare(b.name));
  return out.slice(0, limit);
}

/* Chèn các dòng vào cuối mục "heading" của file nhật ký; chưa có mục thì thêm ở cuối file. */
function insertLogSection(text, heading, lines) {
  const L = String(text || '').split('\n');
  const idx = L.findIndex((l) => l.trim() === heading);
  if (idx < 0) {
    while (L.length && L[L.length - 1].trim() === '') L.pop();
    L.push('', heading, ...lines);
    return L.join('\n') + '\n';
  }
  let j = idx + 1;
  while (j < L.length && !/^#{1,2}\s/.test(L[j])) j++;
  let k = j;
  while (k > idx + 1 && L[k - 1].trim() === '') k--;
  L.splice(k, 0, ...lines);
  return L.join('\n');
}

const doneLogLine = (d) =>
  `- [x] ${d.id ? `[${d.id} – ${clean(d.title)}](${d.path})` : clean(d.title)}${d.date ? ` · ${d.date}` : ''}`;

/* Việc đã xong cũ hơn "keep" ngày (không có ngày thì giữ lại). */
function oldDone(done, keep) {
  return done.filter((d) => d.date && daysFromToday(d.date) < -Math.max(0, keep));
}

/* ================= loại task (type:) ================= */
function parseTypeList(s) {
  const seen = new Set();
  const out = [];
  for (const raw of String(s || '').split(/[,;\n]/)) {
    const v = raw.trim();
    const k = foldVi(v);
    if (v && !seen.has(k)) { seen.add(k); out.push(v); }
  }
  return out;
}

/* Danh mục loại = danh sách trong cài đặt + mọi "type:" đang có trong file task (cả đã lưu trữ).
 * Cách viết trong cài đặt được ưu tiên; loại tìm thấy trong file xếp theo số lần dùng. */
function collectTypes(app, s) {
  const map = new Map();
  for (const n of s.types || []) if (String(n).trim() && !map.has(foldVi(n))) map.set(foldVi(n), { name: String(n).trim(), count: 0, listed: true });
  const roots = [s.tasksFolder, s.archiveFolder].filter(Boolean).map((p) => `${normalizePath(p)}/`);
  const found = new Map();
  for (const f of app.vault.getMarkdownFiles()) {
    if (!roots.some((r) => f.path.startsWith(r))) continue;
    const v = fv(((app.metadataCache.getFileCache(f) || {}).frontmatter || {}).type);
    if (!v) continue;
    const k = foldVi(v);
    const cur = map.get(k) || found.get(k);
    if (cur) cur.count++;
    else found.set(k, { name: v, count: 1, listed: false });
  }
  const extra = [...found.values()].sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
  return [...map.values(), ...extra];
}

/* Khớp không phân biệt dấu/hoa thường: bắt đầu bằng > chứa > khớp rải rác. */
function rankNames(items, q, limit = 8) {
  const fq = foldVi(q).trim();
  const subseq = (h, n) => { let i = 0; for (const ch of h) if (ch === n[i]) i++; return i === n.length; };
  const out = [];
  for (const it of items) {
    const f = foldVi(it.name);
    const sc = !fq ? 1 : f === fq ? 0 : f.startsWith(fq) ? 1 : f.includes(fq) ? 2 : subseq(f, fq) ? 3 : -1;
    if (sc >= 0) out.push({ it, sc });
  }
  out.sort((a, b) => a.sc - b.sc);
  return out.slice(0, limit).map((x) => x.it);
}

/* ================= tags ================= */
/* Mọi tag trong vault (không có "#"), nhiều nhất trước. */
function collectTags(app) {
  const raw = (app.metadataCache.getTags && app.metadataCache.getTags()) || {};
  return Object.entries(raw).map(([k, n]) => ({ name: k.replace(/^#/, ''), count: n }))
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
}

/* ================= domain: thư mục hoặc ghi chú ================= */
/* Mọi thư mục và file .md trong vault (bỏ thư mục ẩn như .obsidian). */
function vaultEntries(app) {
  const all = app.vault.getAllLoadedFiles ? app.vault.getAllLoadedFiles() : [];
  const out = [];
  for (const f of all) {
    if (!f.path || f.path === '/' || f.path.split('/').some((p) => p.startsWith('.'))) continue;
    const folder = f.children !== undefined;
    if (!folder && !/\.md$/i.test(f.path)) continue;
    const seg = f.path.split('/').pop();
    out.push({ path: f.path, folder, name: folder ? seg : seg.replace(/\.md$/i, '') });
  }
  return out;
}

/* Xếp hạng theo tên rồi đường dẫn, bỏ dấu. Hoà điểm thì thư mục lên trước. */
function rankPaths(entries, q, limit = 10) {
  const fq = foldVi(q).trim();
  const subseq = (h, n) => { let i = 0; for (const ch of h) if (ch === n[i]) i++; return i === n.length; };
  const words = fq.split(/\s+/).filter(Boolean);
  const scored = [];
  for (const e of entries) {
    const name = foldVi(e.name);
    const path = foldVi(e.path);
    let sc = -1;
    if (!fq) sc = e.folder && !e.path.includes('/') ? 0 : 5;
    else if (name === fq || path === fq) sc = 0;
    else if (name.startsWith(fq)) sc = 1;
    else if (name.includes(fq)) sc = 2;
    else if (path.includes(fq) || (words.length > 1 && words.every((w) => path.includes(w)))) sc = 3;
    else if (subseq(path, fq.replace(/\s+/g, ''))) sc = 4;
    if (sc >= 0) scored.push([sc, e]);
  }
  scored.sort((a, b) => a[0] - b[0] || (b[1].folder ? 1 : 0) - (a[1].folder ? 1 : 0) || a[1].path.length - b[1].path.length || a[1].path.localeCompare(b[1].path));
  return scored.slice(0, limit).map((x) => x[1]);
}

/* Domain có thể là đường dẫn trong vault (thư mục hoặc ghi chú), tên thư mục nằm trong domains/, hoặc tên ghi chú.
 * Trả về 'folder' | 'file' | 'none' | '' (để trống). */
function resolveDomain(app, value) {
  let v = String(value || '').trim();
  if (!v) return '';
  const w = v.match(/^\[\[([^\]|#]+)/);
  if (w) v = w[1].trim();
  v = normalizePath(v);
  if (!v) return 'none';
  for (const c of [v, `domains/${v}`]) {
    const f = app.vault.getAbstractFileByPath(c);
    if (f) return f.children !== undefined ? 'folder' : 'file';
    if (!/\.md$/i.test(c) && app.vault.getAbstractFileByPath(`${c}.md`)) return 'file';
  }
  return app.metadataCache.getFirstLinkpathDest(v, '') ? 'file' : 'none';
}

