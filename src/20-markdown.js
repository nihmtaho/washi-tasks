/* ================= đọc markdown ================= */
const RE_HEAD = /^(#{1,6})\s+(.*?)\s*$/;
const RE_BULLET = /^\s*[-*+]\s*(\[[ xX]\]\s*)?/;
const isList = (l) => /^\s*[-*+](\s|$)/.test(l);
const isTable = (l) => /^\s*\|/.test(l);
const isSep = (l) => /^\s*\|?\s*:?-{2,}:?\s*(\|\s*:?-{2,}:?\s*)*\|?\s*$/.test(l);
const LINK = /\[([^\]]*)\]\(([^)]*)\)/;
const RE_SUCCESS = /^>\s*\[!success\]/i;
const URG = /\s*🔴\s*/g;
const clean = (s) => String(s || '').replace(/[\r\n]+/g, ' ').replace(/\[/g, '(').replace(/\]/g, ')').trim();
const esc = (s) => clean(s).replace(/\|/g, '\\|');

function findSection(lines, level, re) {
  for (let i = 0; i < lines.length; i++) {
    const m = lines[i].match(RE_HEAD);
    if (m && m[1].length === level && re.test(m[2])) {
      let j = i + 1;
      while (j < lines.length) {
        const n = lines[j].match(RE_HEAD);
        if (n && n[1].length <= level) break;
        j++;
      }
      return { start: i, end: j };
    }
  }
  return null;
}

function findBlock(lines, from, to, test) {
  for (let i = from; i < to; i++) {
    if (test(lines[i])) {
      let j = i;
      while (j < to && test(lines[j])) j++;
      return { start: i, end: j };
    }
  }
  return null;
}

function parseLabel(label) {
  const m = String(label).match(/^\s*(TASK-\d+)\s*(?:[–—-]\s*(.*))?$/i);
  return m ? { id: m[1].toUpperCase(), title: (m[2] || '').trim() } : { id: '', title: String(label).trim() };
}

function parseItemText(text) {
  const urgent = /🔴/.test(text);
  const m = text.match(LINK);
  if (m) {
    const { id, title } = parseLabel(m[1]);
    return { id, title: title.replace(URG, ' ').trim(), path: m[2].trim(), urgent, rest: text.slice(m.index + m[0].length) };
  }
  return { id: '', title: text.replace(URG, ' ').trim(), path: '', urgent, rest: '' };
}

function splitRow(line) {
  let s = line.trim();
  if (s.startsWith('|')) s = s.slice(1);
  if (s.endsWith('|') && !s.endsWith('\\|')) s = s.slice(0, -1);
  return s.split(/(?<!\\)\|/).map((c) => c.trim().replace(/\\\|/g, '|'));
}

/* ===== giá trị nhiều dòng của "- Nhãn: giá trị" =====
 * Một dòng:  "- Nhãn: giá trị".
 * Nhiều dòng: "- Nhãn:" rồi mỗi dòng giá trị thụt 2 khoảng trắng (dòng trống giữa các dòng được giữ).
 * Trong callout thì mỗi dòng có thêm "> " ở đầu. Dòng trống có thể là dòng rỗng. */
const INDENT = /^(?: {2}|\t)/;
const normMulti = (v) => String(v == null ? '' : v).replace(/\r\n?/g, '\n').split('\n').map((l) => l.replace(/\s+$/, '')).join('\n').replace(/^\n+|\n+$/g, '');

/* Tìm trường "label" trong lines[from, to). quote = true nếu các dòng nằm trong callout. */
function fieldSpan(lines, from, to, label, quote) {
  const strip = quote ? (l) => (/^>/.test(l) ? l.replace(/^>\s?/, '') : null) : (l) => l;
  const re = new RegExp(`^ ?[-*+]\\s*${label}:\\s?(.*)$`);
  for (let i = from; i < to; i++) {
    const s = strip(lines[i]);
    const m = s != null ? s.match(re) : null;
    if (!m) continue;
    const val = [m[1]];
    let end = i + 1;
    let blanks = 0;
    for (let j = i + 1; j < to; j++) {
      const t = strip(lines[j]);
      if (t == null) break;
      if (!t.trim()) { blanks++; continue; }
      if (!INDENT.test(t)) break;
      for (; blanks > 0; blanks--) val.push('');
      val.push(t.replace(INDENT, ''));
      end = j + 1;
    }
    return { start: i, end, value: normMulti(val.join('\n')) };
  }
  return null;
}

function fieldLines(label, value, quote) {
  const q = quote ? '>' : '';
  const v = normMulti(value);
  if (!v.includes('\n')) return [`${q}${q ? ' ' : ''}- ${label}: ${v}`];
  return [`${q}${q ? ' ' : ''}- ${label}:`, ...v.split('\n').map((l) => (l ? `${q}${q ? ' ' : ''}  ${l}` : q))];
}

/* Ghi trường vào lines[from, to): thay chỗ cũ, hoặc chèn ngay đầu nếu chưa có. */
function putField(lines, from, to, label, value, quote) {
  const sp = fieldSpan(lines, from, to, label, quote);
  const out = fieldLines(label, value, quote);
  if (sp) lines.splice(sp.start, sp.end - sp.start, ...out);
  else lines.splice(from, 0, ...out);
}

function emptyModel() {
  return { tasks: new Map(), now: [], today: [], lanes: { doing: [], todo: [], blocked: [] }, done: [], inbox: [], eod: { xong: '', mai: '' }, week: { lam: '', doi: '' }, sources: [] };
}

function parseManager(text) {
  const lines = text.split('\n');
  const model = emptyModel();
  let n = 0;
  const upsert = (it) => {
    const key = it.id || `note-${++n}`;
    const cur = model.tasks.get(key);
    if (cur) {
      if (!cur.title && it.title) cur.title = it.title;
      if (!cur.path && it.path) cur.path = it.path;
      cur.urgent = cur.urgent || it.urgent;
    } else {
      model.tasks.set(key, { key, id: it.id, title: it.title, path: it.path, urgent: !!it.urgent, due: '', waiting: '' });
    }
    return key;
  };

  /* Backlog: 3 bảng */
  for (const lane of LANES) {
    const sec = findSection(lines, 3, lane.heading);
    if (!sec) continue;
    const blk = findBlock(lines, sec.start + 1, sec.end, isTable);
    if (!blk) continue;
    for (let i = blk.start; i < blk.end; i++) {
      if (isSep(lines[i])) continue;
      if (i + 1 < blk.end && isSep(lines[i + 1])) continue; // dòng tiêu đề bảng
      const cells = splitRow(lines[i]);
      if (!cells.some(Boolean)) continue;
      const head = parseItemText(cells[0] || '');
      const titleCell = cells[1] || '';
      const key = upsert({
        id: head.id,
        path: head.path,
        title: titleCell.replace(URG, ' ').trim() || head.title,
        urgent: /🔴/.test(titleCell) || head.urgent,
      });
      const t = model.tasks.get(key);
      if (lane.key === 'blocked') t.waiting = cells[2] || '';
      else t.due = fromShort(cells[2]);
      if (!LANES.some((l) => model.lanes[l.key].includes(key))) model.lanes[lane.key].push(key);
    }
  }

  /* Làm ngay + Hôm nay */
  const pins = (spec, arr) => {
    const sec = findSection(lines, spec.level, spec.re);
    if (!sec) return;
    const blk = findBlock(lines, sec.start + 1, sec.end, isList);
    if (!blk) return;
    for (let i = blk.start; i < blk.end; i++) {
      const body = lines[i].replace(RE_BULLET, '');
      if (!body.trim()) continue;
      const key = upsert(parseItemText(body));
      if (!arr.includes(key)) arr.push(key);
    }
  };
  pins(SEC.now, model.now);
  model.now = model.now.slice(0, 1);
  pins(SEC.today, model.today);
  model.today = model.today.filter((k) => !model.now.includes(k));

  /* Inbox */
  const ib = findSection(lines, SEC.inbox.level, SEC.inbox.re);
  if (ib) {
    const blk = findBlock(lines, ib.start + 1, ib.end, isList);
    if (blk) for (let i = blk.start; i < blk.end; i++) {
      const t = lines[i].replace(RE_BULLET, '').trim();
      if (t) model.inbox.push(t);
    }
  }

  /* Cuối ngày */
  const eod = findSection(lines, SEC.eod.level, SEC.eod.re);
  if (eod) for (const [field, label] of EOD_FIELDS) {
    const sp = fieldSpan(lines, eod.start + 1, eod.end, label, false);
    if (sp) model.eod[field] = sp.value;
  }

  /* Đã xong (callout) */
  const ci = lines.findIndex((l) => RE_SUCCESS.test(l));
  if (ci >= 0) for (let i = ci + 1; i < lines.length && /^>/.test(lines[i]); i++) {
    const m = lines[i].match(/^>\s*[-*+]\s*(?:\[[ xX]\]\s*)?(.*)$/);
    if (!m || !m[1].trim()) continue;
    const it = parseItemText(m[1].replace(/~~/g, ''));
    const dm = (it.rest || '').match(/(\d{4}-\d{2}-\d{2}|\d{1,2}-\d{1,2})\s*$/);
    model.done.push({ key: `done-${model.done.length}`, id: it.id, title: it.title, path: it.path, date: dm ? fromShort(dm[1]) : '' });
  }
  /* Review tuần + Domains & nguồn (callout) */
  const wk = calloutRange(lines, CALLOUT.week.re);
  if (wk) for (const [field, label] of WEEK_FIELDS) {
    const sp = fieldSpan(lines, wk.start + 1, wk.end, label, true);
    if (sp) model.week[field] = sp.value;
  }
  const sr = calloutRange(lines, CALLOUT.src.re);
  if (sr) for (let i = sr.start + 1; i < sr.end; i++) {
    const m = lines[i].match(/^>\s*[-*+]\s*(.*)$/);
    if (m && m[1].trim()) model.sources.push(m[1].trim());
  }
  return model;
}

/* ================= ghi markdown ================= */
function insertSection(lines, title) {
  let at = lines.findIndex((l) => /^##\s+.*Cuối ngày/i.test(l));
  if (at < 0) at = lines.findIndex((l) => /^>\s*\[!/.test(l));
  if (at < 0) at = lines.length;
  lines.splice(at, 0, title, '');
  return lines;
}

function replaceInSection(lines, level, re, title, test, block) {
  let sec = findSection(lines, level, re);
  if (!sec) { insertSection(lines, title); sec = findSection(lines, level, re); }
  const blk = findBlock(lines, sec.start + 1, sec.end, test);
  if (blk) lines.splice(blk.start, blk.end - blk.start, ...block);
  else lines.splice(sec.start + 1, 0, ...block);
  return lines;
}

const pinLine = (t) => `- [ ] ${t.id ? `[${t.id} – ${clean(t.title)}](${t.path})` : clean(t.title)}${t.urgent ? ' 🔴' : ''}`;
const rowLine = (t, lane) =>
  `| ${t.id ? `[${t.id}](${t.path})` : ''} | ${esc(t.title)}${t.urgent ? ' 🔴' : ''} | ${lane === 'blocked' ? esc(t.waiting) : toShort(t.due)} |`;

function serializeManager(text, model) {
  let lines = text.split('\n');
  const T = (k) => model.tasks.get(k);
  const pinsOut = (keys) => (keys.map(T).filter(Boolean).map(pinLine));

  const now = pinsOut(model.now);
  replaceInSection(lines, 2, SEC.now.re, SEC.now.title, isList, now.length ? now : ['- [ ] ']);
  const td = pinsOut(model.today);
  replaceInSection(lines, 2, SEC.today.re, SEC.today.title, isList, td.length ? td : ['- [ ] ']);
  replaceInSection(lines, 2, SEC.inbox.re, SEC.inbox.title, isList,
    model.inbox.length ? model.inbox.map((s) => `- ${String(s).replace(/[\r\n]+/g, ' ')}`) : ['- ']);

  for (const lane of LANES) {
    let sec = findSection(lines, 3, lane.heading);
    if (!sec) { insertSection(lines, lane.title); sec = findSection(lines, 3, lane.heading); }
    const blk = findBlock(lines, sec.start + 1, sec.end, isTable);
    let header = lane.key === 'blocked'
      ? ['| ID | Việc | Chờ ai / cái gì |', '|----|------|-----------------|']
      : ['| ID | Việc | Due |', '|----|------|-----|'];
    if (blk && blk.end - blk.start >= 2 && isSep(lines[blk.start + 1])) header = lines.slice(blk.start, blk.start + 2);
    const rows = model.lanes[lane.key].map(T).filter(Boolean).map((t) => rowLine(t, lane.key));
    const block = [...header, ...(rows.length ? rows : ['|  |  |  |'])];
    if (blk) lines.splice(blk.start, blk.end - blk.start, ...block);
    else lines.splice(sec.start + 1, 0, ...block);
  }

  let eod = findSection(lines, 2, SEC.eod.re);
  if (!eod) { insertSection(lines, SEC.eod.title); eod = findSection(lines, 2, SEC.eod.re); }
  for (const [field, label] of [...EOD_FIELDS].reverse()) {
    putField(lines, eod.start + 1, eod.end, label, model.eod[field], false);
    eod = findSection(lines, 2, SEC.eod.re);
  }

  const doneLines = model.done.map((d) =>
    `> - [x] ~~${d.id ? `[${d.id} – ${clean(d.title)}](${d.path})` : clean(d.title)}~~${d.date ? ` · ${toShort(d.date)}` : ''}`);
  const ci = lines.findIndex((l) => RE_SUCCESS.test(l));
  if (ci < 0) {
    lines.push('', '> [!success]- ✅ Đã xong', ...(doneLines.length ? doneLines : ['> - ']));
  } else {
    let j = ci + 1;
    while (j < lines.length && /^>/.test(lines[j])) j++;
    const blk = findBlock(lines, ci + 1, j, (l) => /^>\s*[-*+]/.test(l));
    const out = doneLines.length ? doneLines : ['> - '];
    if (blk) lines.splice(blk.start, blk.end - blk.start, ...out);
    else lines.splice(ci + 1, 0, ...out);
  }

  const ensureCallout = (spec) => {
    let r = calloutRange(lines, spec.re);
    if (!r) {
      while (lines.length && lines[lines.length - 1].trim() === '') lines.pop();
      lines.push('', spec.title, '');
      r = calloutRange(lines, spec.re);
    }
    return r;
  };
  let wk = ensureCallout(CALLOUT.week);
  for (const [field, label] of [...WEEK_FIELDS].reverse()) {
    putField(lines, wk.start + 1, wk.end, label, model.week[field], true);
    wk = calloutRange(lines, CALLOUT.week.re);
  }
  const sr = ensureCallout(CALLOUT.src);
  const srcOut = model.sources.length ? model.sources.map((x) => `> - ${String(x).replace(/[\r\n]+/g, ' ')}`) : ['> - '];
  const sblk = findBlock(lines, sr.start + 1, sr.end, (l) => /^>\s*[-*+]/.test(l));
  if (sblk) lines.splice(sblk.start, sblk.end - sblk.start, ...srcOut);
  else lines.splice(sr.start + 1, 0, ...srcOut);

  /* cập nhật ngày "updated" trong frontmatter */
  if (lines[0] === '---') {
    const end = lines.indexOf('---', 1);
    for (let i = 1; i > 0 && i < end; i++) if (/^updated:/.test(lines[i])) lines[i] = `updated: ${today()}`;
  }
  return lines.join('\n');
}

/* ================= các bước trong file task ================= */
const RE_STEP = /^(\s*[-*+]\s*\[)([ xX])(\]\s*)(.*)$/;
const RE_STEP_EMPTY = /^\s*[-*+]\s*\[ \]\s*$/;

/* Danh sách bước = checkbox có chữ trong "## ✅ Các bước".
 * Task cũ chỉ có "## 👉 Bước tiếp theo" thì đọc mục đó. */
function stepSection(lines) {
  const items = (sec) => {
    const out = [];
    if (!sec) return out;
    for (let i = sec.start + 1; i < sec.end; i++) {
      const m = lines[i].match(RE_STEP);
      if (m && m[4].trim()) out.push({ line: i, done: m[2] !== ' ', text: m[4].trim() });
    }
    return out;
  };
  const a = findSection(lines, 2, /Các bước/i);
  const b = findSection(lines, 2, /Bước tiếp theo/i);
  const ia = items(a);
  const ib = items(b);
  if (ia.length || !ib.length) return { sec: a || (ib.length ? b : null), items: ia.length ? ia : ib };
  return { sec: b, items: ib };
}

/* Dòng cuối (không tính) của khối một bước: dòng bước cộng các dòng thụt sâu hơn ngay sau nó mà không phải bước khác. */
function stepBlockEnd(lines, line, end) {
  const ind = (lines[line].match(/^\s*/) || [''])[0].length;
  let e = line + 1;
  while (e < end && lines[e].trim() && (lines[e].match(/^\s*/) || [''])[0].length > ind && !RE_STEP.test(lines[e])) e++;
  return e;
}

function applyStep(text, op) {
  const lines = text.split('\n');
  let st = stepSection(lines);
  const it = st.items[op.i];
  const label = String(op.text || '').replace(/[\r\n]+/g, ' ').trim();
  if (op.type === 'toggle' && it) {
    lines[it.line] = lines[it.line].replace(/\[([ xX])\]/, it.done ? '[ ]' : '[x]');
  } else if (op.type === 'rename' && it) {
    if (label) lines[it.line] = lines[it.line].replace(RE_STEP, (_, a, b, c) => a + b + c + label);
    else lines.splice(it.line, 1);
  } else if (op.type === 'move' && it) {
    const n = st.items.length;
    const to = Math.max(0, Math.min(Number.isFinite(op.to) ? op.to : n - 1, n - 1));
    if (to !== op.i) {
      const e = stepBlockEnd(lines, it.line, st.sec.end);
      const block = lines.splice(it.line, e - it.line);
      const st2 = stepSection(lines);
      let at;
      if (to < st2.items.length) at = st2.items[to].line;
      else { const last = st2.items[st2.items.length - 1]; at = stepBlockEnd(lines, last.line, st2.sec.end); }
      lines.splice(at, 0, ...block);
    }
  } else if (op.type === 'first' && label && st.sec && st.items.some((x) => !x.done)) {
    /* "Bước nhỏ nhất": chèn ngay trước bước chưa xong đầu tiên để nó thành bước kế tiếp. */
    const cur = st.items.find((x) => !x.done);
    const ind = (lines[cur.line].match(/^\s*/) || [''])[0];
    lines.splice(cur.line, 0, `${ind}- [ ] ${label}`);
  } else if ((op.type === 'add' || op.type === 'first') && label) {
    if (!st.sec) {
      let at = lines.findIndex((l) => /^>\s*\[!/.test(l));
      if (at < 0) at = lines.length;
      lines.splice(at, 0, '## ✅ Các bước', '- [ ] ', '');
      st = stepSection(lines);
    }
    const sec = st.sec;
    const line = `- [ ] ${label}`;
    let empty = -1;
    for (let i = sec.start + 1; i < sec.end; i++) if (RE_STEP_EMPTY.test(lines[i])) { empty = i; break; }
    if (empty >= 0) lines[empty] = line;
    else lines.splice(st.items.length ? st.items[st.items.length - 1].line + 1 : sec.start + 1, 0, line);
  }
  return lines.join('\n');
}

/* Bản sao file task cho lần lặp kế tiếp: mã mới, Todo, hạn mới, bỏ tick các bước, Nhật ký mới. */
function repeatCopy(text, oldId, newId, due) {
  let lines = String(text || '').split('\n');
  if (lines[0] === '---') {
    const end = lines.indexOf('---', 1);
    if (end > 0) {
      const fm = lines.slice(1, end).filter((l) => !/^done:/.test(l)).map((l) => l
        .replace(/^id:.*$/, `id: ${newId}`).replace(/^status:.*$/, 'status: Todo')
        .replace(/^due:.*$/, `due: ${due}`).replace(/^created:.*$/, `created: ${today()}`));
      if (!fm.some((l) => /^due:/.test(l))) fm.push(`due: ${due}`);
      lines = ['---', ...fm, ...lines.slice(end)];
    }
  }
  if (oldId) lines = lines.map((l) => (/^#\s/.test(l) ? l.replace(oldId, newId) : l));
  for (const it of stepSection(lines).items) if (it.done) lines[it.line] = lines[it.line].replace(/\[[xX]\]/, '[ ]');
  let out = applyCallout(lines.join('\n'), 'log', '');
  return applyLogEntry(out, `↻ Lặp lại từ ${oldId || 'việc trước'}`);
}

/* Bản sao task nguyên văn: chỉ đổi id/status/created trong frontmatter (nếu có), bỏ done, thay mã trong H1. */
function duplicateTaskCopy(text, oldId, newId) {
  let lines = String(text || '').split('\n');
  if (lines[0] === '---') {
    const end = lines.indexOf('---', 1);
    if (end > 0) {
      const fm = lines.slice(1, end)
        .filter((l) => !/^done:/.test(l))
        .map((l) => l
          .replace(/^id:.*$/, `id: ${newId}`)
          .replace(/^status:.*$/, 'status: Todo')
          .replace(/^created:.*$/, `created: ${today()}`));
      lines = ['---', ...fm, ...lines.slice(end)];
    }
  }
  if (oldId) lines = lines.map((l) => (/^#\s/.test(l) ? l.split(oldId).join(newId) : l));
  return lines.join('\n');
}

/* Dòng trong done-log.md: "- [x] [TASK-001 – Tên](đường-dẫn) · 2026-12-11" */
function parseDoneLog(text) {
  const out = [];
  for (const l of String(text || '').split('\n')) {
    const m = l.match(/^\s*-\s*\[x\]\s*(.*?)(?:\s*·\s*(\d{4}-\d{2}-\d{2}))?\s*$/i);
    if (!m || !m[2]) continue;
    const lk = m[1].match(/^\[([^\]]*)\]\([^)]*\)/);
    const { id, title } = parseLabel(lk ? lk[1] : m[1]);
    out.push({ id, title, date: m[2] });
  }
  return out;
}

/* ===== Chi tiết dạng danh sách: mỗi mục là một đoạn "**Nhãn:** giá trị", các mục cách nhau một dòng trống.
 * Dòng tiếp theo trong cùng đoạn thuộc giá trị. Đoạn không có nhãn giữ nguyên (nhãn rỗng). */
const RE_FIELD = /^\*\*([^*\n]+?):\*\*\s?(.*)$|^\*\*([^*\n]+?)\*\*:\s?(.*)$/;
function parseFields(body) {
  const out = [];
  let cur = null;
  let fence = false;
  for (const raw of String(body || '').replace(/\r\n?/g, '\n').split('\n')) {
    const l = raw.replace(/\s+$/, '');
    if (fence) {
      cur.value += `\n${l}`;
      if (/^\s*(```|~~~)/.test(l)) fence = false;
      continue;
    }
    if (/^\s*(```|~~~)/.test(l)) {
      fence = true;
      if (cur && !cur.label) cur.value += `\n${l}`;
      else { cur = { label: '', value: l }; out.push(cur); }
      continue;
    }
    if (!l.trim()) { cur = null; continue; }
    const m = l.match(RE_FIELD);
    if (m) { cur = { label: (m[1] || m[3]).trim(), value: (m[2] != null ? m[2] : m[4] || '').trim() }; out.push(cur); continue; }
    if (cur) cur.value = cur.value ? `${cur.value}\n${l}` : l;
    else { cur = { label: '', value: l }; out.push(cur); }
  }
  return out;
}
function joinFields(items) {
  return items
    .map((it) => ({ label: clean(it.label || '').replace(/[*:]+$/g, '').replace(/\*/g, ''), value: normMulti(it.value || '') }))
    .filter((it) => it.label || it.value)
    .map((it) => (it.label ? `**${it.label}:** ${it.value}`.replace(/\s+$/, '') : it.value))
    .join('\n\n');
}
/* ===== Liên kết dạng danh sách: "- Nhãn: giá trị"; dòng thụt 2 khoảng trắng bên dưới thuộc giá trị.
 * "- giá trị" (không nhãn) giữ nguyên. Gạch đầu dòng trống của mẫu bị bỏ qua. */
const RE_BULLET_FIELD = /^\s{0,1}[-*+]\s+([^:\[\]()`*\n]{1,40}?):(?:\s+(.*))?$/;
function parseBullets(body) {
  const out = [];
  let cur = null;
  for (const raw of String(body || '').replace(/\r\n?/g, '\n').split('\n')) {
    const l = raw.replace(/\s+$/, '');
    if (!l.trim()) { cur = null; continue; }
    if (/^\s{0,1}[-*+](\s|$)/.test(l)) {
      const m = l.match(RE_BULLET_FIELD);
      if (m) cur = { label: m[1].trim(), value: (m[2] || '').trim() };
      else {
        const v = l.replace(/^\s{0,1}[-*+]\s*/, '');
        if (!v) { cur = null; continue; }
        cur = { label: '', value: v };
      }
      out.push(cur);
      continue;
    }
    const v = l.replace(/^ {2}/, '');
    if (cur) cur.value = cur.value ? `${cur.value}\n${v}` : v;
    else { cur = { label: '', value: l.trim() }; out.push(cur); }
  }
  return out;
}
function joinBullets(items) {
  return items
    .map((it) => ({ label: clean(it.label || '').replace(/[*:]+$/g, ''), value: normMulti(it.value || '') }))
    .filter((it) => it.label || it.value)
    .map((it) => {
      const [first, ...rest] = it.value.split('\n');
      const head = it.label ? `- ${it.label}:${first ? ` ${first}` : ''}` : `- ${first}`;
      return [head, ...rest.map((l) => (l ? `  ${l}` : ''))].join('\n');
    })
    .join('\n');
}
/* Mục không nhãn chứa cú pháp khối (tiêu đề, bảng, code, trích dẫn, danh sách, ảnh) thì hiển thị bằng markdown. */
const RE_BLOCK_MD = /^(\s*[-*+]\s|\s*\d+[.)]\s|#{1,6}\s|\s*\||\s*```|\s*~~~|\s*>|\s*!\[)/m;
const isBlockMd = (v) => RE_BLOCK_MD.test(String(v || ''));

/* Nội dung có ghi lại được nguyên vẹn qua danh sách không? (bỏ qua khoảng trắng cuối dòng, dòng trống thừa, gạch đầu dòng trống).
 * Không được thì panel chỉ hiển thị markdown, không ghi đè cả mục khi sửa một dòng. */
function fieldsFit(body, fmt) {
  const norm = (s) => String(s || '').replace(/\r\n?/g, '\n').split('\n').map((l) => l.replace(/\s+$/, ''))
    .filter((l) => !/^\s{0,1}[-*+]$/.test(l)).join('\n').replace(/\n{3,}/g, '\n\n').trim();
  return norm(fmt.join(fmt.parse(body))) === norm(body);
}
/* Thêm một mục vào cuối mà không viết lại phần còn lại. */
function appendField(body, item, fmt) {
  const add = fmt.join([item]);
  if (!add) return body;
  const b = String(body || '').replace(/\s+$/, '');
  if (!b) return add;
  return `${b}${fmt === FIELD_FMT.detail ? '\n\n' : '\n'}${add}`;
}

const FIELD_FMT = {
  detail: { parse: parseFields, join: joinFields, labels: ['Vì sao làm', 'Bối cảnh', 'Dev', 'Repo/branch', 'PR', 'Cách test', 'Office', 'Người liên quan', 'Ghi chú'] },
  links: { parse: parseBullets, join: joinBullets, labels: ['Task cha', 'Task con', 'Domain', 'Tài liệu', 'Thiết kế', 'PR', 'Ticket', 'Note liên quan'] },
};

/* op: {type:'set', i, label, value} | {type:'add', label, value} | {type:'del', i} | {type:'move', i, to} */
function applyField(body, op, fmt = FIELD_FMT.detail) {
  if (!fieldsFit(body, fmt)) return op.type === 'add' ? appendField(body, { label: op.label, value: op.value }, fmt) : body;
  const items = fmt.parse(body);
  if (op.type === 'set' && items[op.i]) {
    if ('label' in op) items[op.i].label = op.label;
    if ('value' in op) items[op.i].value = op.value;
  } else if (op.type === 'add') items.push({ label: op.label || '', value: op.value || '' });
  else if (op.type === 'del') items.splice(op.i, 1);
  else if (op.type === 'move' && items[op.i]) {
    const [x] = items.splice(op.i, 1);
    items.splice(Math.max(0, Math.min(op.to, items.length)), 0, x);
  }
  return fmt.join(items);
}

function removeEverywhere(m, key) {
  m.now = m.now.filter((k) => k !== key);
  m.today = m.today.filter((k) => k !== key);
  for (const l of LANES) m.lanes[l.key] = m.lanes[l.key].filter((k) => k !== key);
}
const laneOf = (m, key) => (LANES.find((l) => m.lanes[l.key].includes(key)) || {}).key || null;
const reduceMotion = () => window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/* ================= markdown trong dòng ================= */
/* Hỗ trợ: `code`, [[wiki]], [link](đường-dẫn), **đậm**, __đậm__, *nghiêng*, _nghiêng_,
 * <u>gạch chân</u>, ~~gạch ngang~~, ==highlight==, @tên. Quy tắc trùng vị trí: quy tắc đứng trước thắng. */
const INLINE_RULES = [
  ['code', /`([^`]+)`/g],
  ['wiki', /\[\[([^\]|]+)(?:\|([^\]]+))?\]\]/g],
  ['link', /\[([^\]]*)\]\(([^)\s]*)\)/g],
  ['b', /\*\*(?=\S)([^]*?\S)\*\*|__(?=\S)([^]*?\S)__/g],
  ['s', /~~(?=\S)([^]*?\S)~~/g],
  ['mark', /==(?=\S)([^]*?\S)==/g],
  ['u', /<u>([^]*?)<\/u>/gi],
  ['i', /(?<![\p{L}\p{N}*])\*(?=[^\s*])([^*]*?[^\s*])\*(?!\*)|(?<![\p{L}\p{N}_])_(?=[^\s_])([^_]*?[^\s_])_(?![\p{L}\p{N}_])/gu],
  ['at', /(?<![\p{L}\p{N}_@./])@([\p{L}\p{N}_](?:[\p{L}\p{N}_.-]*[\p{L}\p{N}_])?)/gu],
];

function parseInline(str) {
  const s = String(str || '');
  const out = [];
  let pos = 0;
  while (pos < s.length) {
    let best = null;
    for (const [k, re] of INLINE_RULES) {
      re.lastIndex = pos;
      const m = re.exec(s);
      if (m && (!best || m.index < best.m.index)) best = { k, m };
    }
    if (!best) break;
    const { k, m } = best;
    if (m.index > pos) out.push({ k: 'text', v: s.slice(pos, m.index) });
    if (k === 'code') out.push({ k, v: m[1] });
    else if (k === 'wiki') out.push({ k: 'link', target: m[1], wiki: true, kids: parseInline(m[2] || m[1]) });
    else if (k === 'link') out.push({ k: 'link', target: m[2], wiki: false, kids: parseInline(m[1] || m[2]) });
    else if (k === 'at') out.push({ k, v: m[1] });
    else out.push({ k, kids: parseInline(m[1] != null ? m[1] : m[2]) });
    pos = m.index + m[0].length;
  }
  if (pos < s.length) out.push({ k: 'text', v: s.slice(pos) });
  return out;
}

/* ================= tài liệu task (hộp chi tiết) ================= */
const RE_GOAL = /^(\s*[-*+]\s+)(\[[ xX]\]\s*)?(.*)$/;
const MANAGED_H2 = /Xong khi|Các bước|Bước tiếp theo/i;
const fv = (v) => (v == null ? '' : v instanceof Date ? ymd(v) : String(v).trim());

/* frontmatter "tags:" (danh sách hoặc chuỗi "a, b c", có thể kèm #) thành mảng không trùng, không có "#". */
function parseTags(v) {
  const raw = Array.isArray(v) ? v : typeof v === 'string' ? v.split(/[,\s]+/) : [];
  const out = [];
  for (const x of raw) {
    const t = fv(x).replace(/^#+/, '').replace(/\s+/g, '-');
    if (t && !out.some((y) => y.toLowerCase() === t.toLowerCase())) out.push(t);
  }
  return out;
}

/* Ghi tags vào đối tượng frontmatter dưới dạng danh sách YAML; hết tag thì bỏ khoá. */
function setFmTags(o, list) {
  const t = parseTags(list);
  if (t.length) o.tags = t; else delete o.tags;
}

/* Tách file task: frontmatter, phần có cấu trúc (tiêu đề, Xong khi, Các bước) và phần còn lại (callout, mục khác). */
function splitTaskDoc(text) {
  const lines = String(text || '').split('\n');
  let bodyStart = 0;
  let fmText = '';
  if (lines[0] === '---') {
    const e = lines.indexOf('---', 1);
    if (e > 0) { fmText = lines.slice(1, e).join('\n'); bodyStart = e + 1; }
  }
  let restStart = lines.length;
  for (let i = bodyStart; i < lines.length; i++) {
    const h = lines[i].match(RE_HEAD);
    if (/^>\s*\[!/.test(lines[i]) || (h && h[1].length === 2 && !MANAGED_H2.test(h[2]))) { restStart = i; break; }
  }
  return { lines, fmText, bodyStart, restStart, rest: lines.slice(restStart).join('\n').replace(/\s+$/, '') };
}

function readFm(src) {
  if (!src) return {};
  try {
    if (typeof parseYaml === 'function') {
      const o = parseYaml(src);
      if (o && typeof o === 'object') return o;
    }
  } catch (e) { /* dùng cách đọc đơn giản bên dưới */ }
  const o = {};
  for (const l of src.split('\n')) {
    const m = l.match(/^([\w-]+):\s*(.*?)\s*(?:#.*)?$/);
    if (m) o[m[1]] = m[2];
  }
  return o;
}

function goalItems(lines) {
  const sec = findSection(lines, 2, /Xong khi/i);
  const items = [];
  if (sec) for (let i = sec.start + 1; i < sec.end; i++) {
    if (/^>/.test(lines[i])) break;
    const m = lines[i].match(RE_GOAL);
    if (m && m[3].trim()) items.push({ line: i, text: m[3].trim() });
  }
  return { sec, items };
}

function applyGoal(text, op) {
  const lines = text.split('\n');
  const g = goalItems(lines);
  const label = String(op.text || '').replace(/[\r\n]+/g, ' ').trim();
  const it = g.items[op.i];
  if (op.type === 'rename' && it) {
    if (label) lines[it.line] = lines[it.line].replace(RE_GOAL, (_, a, b) => a + (b || '') + label);
    else lines.splice(it.line, 1);
  } else if (op.type === 'add' && label) {
    if (!g.sec) {
      const doc = splitTaskDoc(text);
      let at = lines.findIndex((l, i) => i >= doc.bodyStart && /^##\s+.*(Các bước|Bước tiếp theo)/i.test(l));
      if (at < 0) at = doc.restStart;
      lines.splice(at, 0, '## 🎯 Xong khi', `- ${label}`, '');
      return lines.join('\n');
    }
    let empty = -1;
    for (let i = g.sec.start + 1; i < g.sec.end; i++) {
      if (/^>/.test(lines[i])) break;
      if (/^\s*[-*+]\s*(\[[ xX]\]\s*)?$/.test(lines[i])) { empty = i; break; }
    }
    if (empty >= 0) lines[empty] = `- ${label}`;
    else lines.splice(g.items.length ? g.items[g.items.length - 1].line + 1 : g.sec.start + 1, 0, `- ${label}`);
  }
  return lines.join('\n');
}

/* ===== 4 callout trong file task: Chi tiết, Liên kết, Bị chặn, Nhật ký =====
 * Mỗi callout sửa riêng phần thân (bỏ/thêm "> " tự động). Dòng tiêu đề callout, thứ tự và mọi nội dung khác được giữ nguyên. */
const TASK_CALLOUTS = [
  { key: 'detail', label: 'Chi tiết', re: /^>\s*\[!\w+\][+-]?.*Chi tiết/i, title: '> [!note]- 📎 Chi tiết' },
  { key: 'links', label: 'Liên kết', re: /^>\s*\[!\w+\][+-]?.*Liên kết/i, title: '> [!info]- 🔗 Liên kết' },
  { key: 'blocked', label: 'Bị chặn', re: /^>\s*\[!\w+\][+-]?.*Bị chặn/i, title: '> [!warning]- ⛔ Bị chặn' },
  { key: 'log', label: 'Nhật ký', re: /^>\s*\[!\w+\][+-]?.*Nhật ký/i, title: '> [!example]- 📓 Nhật ký' },
];
const RE_CALLOUT_HEAD = /^>\s*\[!\w+\]/;
const RE_BLANK_BULLET = /^\s*[-*+]\s*$/;

/* Callout bắt đầu ở dòng tiêu đề, kết thúc trước dòng không có ">" hoặc trước tiêu đề callout kế. */
function taskCalloutRange(lines, spec) {
  const i = lines.findIndex((l) => spec.re.test(l));
  if (i < 0) return null;
  let j = i + 1;
  while (j < lines.length && /^>/.test(lines[j]) && !RE_CALLOUT_HEAD.test(lines[j])) j++;
  return { start: i, end: j };
}

/* Thân callout dưới dạng chữ thường: bỏ "> ", bỏ dòng trống ở cuối. Chỉ có gạch đầu dòng trống (mẫu) thì coi như rỗng. */
function calloutBody(lines, r) {
  const body = lines.slice(r.start + 1, r.end).map((l) => l.replace(/^>\s?/, '').replace(/\s+$/, ''));
  while (body.length && !body[body.length - 1]) body.pop();
  if (body.every((l) => !l || RE_BLANK_BULLET.test(l))) return '';
  return body.join('\n');
}

function readCallouts(text) {
  const lines = String(text || '').split('\n');
  const out = {};
  for (const c of TASK_CALLOUTS) {
    const r = taskCalloutRange(lines, c);
    out[c.key] = r ? calloutBody(lines, r) : '';
  }
  return out;
}

/* Dòng bắt đầu bằng "[!loại]" sẽ bị hiểu là tiêu đề callout mới, nên thêm "\" phía trước. */
function quoteBody(body) {
  const v = String(body == null ? '' : body).replace(/\r\n?/g, '\n').split('\n').map((l) => l.replace(/\s+$/, ''));
  while (v.length && !v[0]) v.shift();
  while (v.length && !v[v.length - 1]) v.pop();
  return v.map((l) => (l ? `> ${/^\s*\[!\w+\]/.test(l) ? l.replace('[!', '\\[!') : l}` : '>'));
}

/* Ghi thân callout "key". Callout chưa có thì tạo theo thứ tự mẫu (chỉ khi có nội dung). */
function applyCallout(text, key, body) {
  const lines = String(text || '').split('\n');
  const idx = TASK_CALLOUTS.findIndex((c) => c.key === key);
  const spec = TASK_CALLOUTS[idx];
  if (!spec) return text;
  const out = quoteBody(body);
  const r = taskCalloutRange(lines, spec);
  if (r) {
    lines.splice(r.start + 1, r.end - r.start - 1, ...out);
    return lines.join('\n');
  }
  if (!out.length) return text;
  const block = [spec.title, ...out];
  for (const c of TASK_CALLOUTS.slice(idx + 1)) {
    const n = taskCalloutRange(lines, c);
    if (n) { lines.splice(n.start, 0, ...block, ''); return lines.join('\n'); }
  }
  for (const c of TASK_CALLOUTS.slice(0, idx).reverse()) {
    const p = taskCalloutRange(lines, c);
    if (p) { lines.splice(p.end, 0, '', ...block); return lines.join('\n'); }
  }
  const doc = splitTaskDoc(text);
  if (doc.restStart < lines.length) {
    lines.splice(doc.restStart, 0, ...block, '');
    return lines.join('\n');
  }
  while (lines.length && !lines[lines.length - 1].trim()) lines.pop();
  lines.push('', ...block, '');
  return lines.join('\n');
}

/* ===== Nhật ký: mỗi mục là "- YYYY-MM-DD: nội dung"; dòng thụt 2 khoảng trắng bên dưới là phần tiếp của mục đó. ===== */
const RE_LOG_HEAD = /^[-*+]\s*(\d{4}-\d{2}-\d{2})\s*:?\s?(.*)$/;

/* Tách thân Nhật ký thành các mục. Dòng đứng trước mục đầu tiên nằm ở "pre" và được giữ nguyên. */
function parseLog(body) {
  const pre = [];
  const entries = [];
  for (const raw of String(body || '').split('\n')) {
    const m = raw.match(RE_LOG_HEAD);
    if (m) { entries.push({ date: m[1], first: m[2], more: [], lines: [raw] }); continue; }
    const e = entries[entries.length - 1];
    if (!e) { if (raw.trim()) pre.push(raw); continue; }
    e.lines.push(raw);
    e.more.push(raw.replace(INDENT, ''));
  }
  for (const e of entries) {
    while (e.lines.length > 1 && !e.lines[e.lines.length - 1].trim()) { e.lines.pop(); e.more.pop(); }
    e.text = normMulti([e.first, ...e.more].join('\n'));
  }
  return { pre, entries };
}

function logEntryLines(date, text) {
  const t = normMulti(text).split('\n');
  return [`- ${date}: ${t[0]}`, ...t.slice(1).map((l) => (l ? `  ${l}` : ''))];
}

function joinLog(p) {
  return [...p.pre, ...p.entries.flatMap((e) => e.lines)].join('\n');
}

/* Sửa nội dung mục thứ i (giữ nguyên ngày). Nội dung rỗng thì xoá mục. */
function applyLogEdit(text, i, newText) {
  const p = parseLog(readCallouts(text).log);
  if (i === -1) {
    const next = normMulti(newText);
    if (next === p.pre.join('\n')) return text;
    p.pre = next ? next.split('\n') : [];
    return applyCallout(text, 'log', joinLog(p));
  }
  const e = p.entries[i];
  if (!e) return text;
  if (normMulti(newText) === e.text) return text;
  if (!normMulti(newText)) p.entries.splice(i, 1);
  else e.lines = logEntryLines(e.date, newText);
  return applyCallout(text, 'log', joinLog(p));
}

/* Thêm một mục "- YYYY-MM-DD: nội dung" vào cuối Nhật ký (nhiều dòng thì dòng sau thụt 2 khoảng trắng).
 * Mục mẫu "- ngày:" còn trống ở cuối thì được dùng lại. */
function applyLogEntry(text, entry) {
  const e = normMulti(entry);
  if (!e) return text;
  const p = parseLog(readCallouts(text).log);
  const last = p.entries[p.entries.length - 1];
  if (last && !last.text) p.entries.pop();
  p.entries.push({ lines: logEntryLines(today(), e) });
  return applyCallout(text, 'log', joinLog(p));
}

/* Phần còn lại của file task ngoài 4 callout trên (mục "##" khác, callout khác...). */
function otherRest(text) {
  const doc = splitTaskDoc(text);
  const lines = doc.lines;
  const skip = new Set();
  for (const c of TASK_CALLOUTS) {
    const r = taskCalloutRange(lines, c);
    if (r) for (let i = r.start; i < r.end; i++) skip.add(i);
  }
  return lines.slice(doc.restStart).filter((_, i) => !skip.has(doc.restStart + i)).join('\n').replace(/^\s+|\s+$/g, '');
}
