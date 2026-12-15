/* Cache danh sách note/người cho gợi ý; xoá khi vault đổi. */
const WT_SUGGEST_MS = 80;
const wtSuggestCache = { files: null, peopleMap: null, peopleList: null };
function wtInvalidateSuggestCache() {
  wtSuggestCache.files = null;
  wtSuggestCache.peopleMap = null;
  wtSuggestCache.peopleList = null;
}
function wtSuggestFiles(app) {
  if (!wtSuggestCache.files) wtSuggestCache.files = app.vault.getMarkdownFiles();
  return wtSuggestCache.files;
}
function wtSuggestPeople(view) {
  const map = view.people || new Map();
  if (wtSuggestCache.peopleMap !== map) {
    wtSuggestCache.peopleMap = map;
    wtSuggestCache.peopleList = [...map.entries()].map(([name, count]) => ({ name, count }));
  }
  return wtSuggestCache.peopleList;
}
function rankCachedPeople(list, q, limit = 8) {
  const fq = foldVi(q);
  const out = [];
  for (const it of list) {
    const f = foldVi(it.name);
    const sc = !fq ? 1 : f.startsWith(fq) ? 0 : f.includes(fq) ? 1 : -1;
    if (sc >= 0 && it.name !== q) out.push({ name: it.name, count: it.count, sc });
  }
  out.sort((a, b) => a.sc - b.sc || b.count - a.count || a.name.localeCompare(b.name));
  return out.slice(0, limit);
}

/* ================= gợi ý link ================= */
/* Xác định người dùng đang gõ link gì ở trước con trỏ. */
function linkContext(before, allowWhole) {
  let m = before.match(/\[\[([^\[\]|]*)$/);
  if (m) return { kind: 'wiki', start: before.length - m[0].length, query: m[1] };
  m = before.match(/\[([^\[\]]*)\]\(([^()\s]*)$/);
  if (m) return { kind: 'mdpath', start: before.length - m[2].length, query: m[2], label: m[1] };
  m = before.match(/(^|[^\[!\]])\[([^\[\]]*)$/);
  if (m) return { kind: 'mdlabel', start: before.length - m[2].length - 1, query: m[2] };
  m = before.match(/(?:^|[^\p{L}\p{N}_@./])@([\p{L}\p{N}_.-]*)$/u);
  if (m) return { kind: 'at', start: before.length - m[1].length - 1, query: m[1] };
  if (allowWhole && before.trim() && !/\]\(|\[\[|\]\]|^\s*[a-z][\w+.-]*:\/\//i.test(before)) {
    return { kind: 'whole', start: 0, query: before };
  }
  return null;
}

/* Xếp hạng note theo truy vấn: trùng tên > bắt đầu bằng > chứa > đường dẫn chứa > khớp rải rác. */
function rankFiles(files, q, recent, limit = 8) {
  q = String(q || '').trim().toLowerCase();
  if (!q) {
    const byPath = new Map(files.map((f) => [f.path, f]));
    const out = (recent || []).map((p) => byPath.get(p)).filter(Boolean);
    for (const f of files) { if (out.length >= limit) break; if (!out.includes(f)) out.push(f); }
    return out.slice(0, limit);
  }
  const subseq = (h, n) => { let i = 0; for (const ch of h) if (ch === n[i]) i++; return i === n.length; };
  const words = q.split(/\s+/).filter(Boolean);
  const scored = [];
  for (const f of files) {
    const name = f.basename.toLowerCase();
    const path = f.path.toLowerCase();
    let sc = -1;
    if (name === q) sc = 0;
    else if (name.startsWith(q)) sc = 1;
    else if (name.includes(q)) sc = 2;
    else if (path.includes(q)) sc = 3;
    else if (words.length > 1 && words.every((w) => path.includes(w))) sc = 3;
    else if (subseq(path, q.replace(/\s+/g, ''))) sc = 4;
    if (sc >= 0) scored.push([sc, f]);
  }
  scored.sort((a, b) => a[0] - b[0] || a[1].basename.length - b[1].basename.length || a[1].path.localeCompare(b[1].path));
  return scored.slice(0, limit).map((x) => x[1]);
}

/* Tên dễ đọc cho note: "TASKS" chung chung thì thêm tên thư mục. */
function noteLabel(f) {
  const folder = dirOf(f.path).split('/').pop();
  return clean(GENERIC_NOTE.test(f.basename) && folder ? `${folder} – ${f.basename}` : f.basename);
}

/* Đặt danh sách gợi ý ngay dưới ô nhập (hoặc phía trên nếu không đủ chỗ). */
function placeSuggest(el, input) {
  const r = input.getBoundingClientRect();
  const w = Math.max(260, Math.min(r.width, 440));
  const left = Math.max(8, Math.min(r.left, window.innerWidth - w - 8));
  el.style.width = `${w}px`;
  el.style.left = `${left}px`;
  const h = el.offsetHeight || 0;
  el.style.top = r.bottom + 4 + h > window.innerHeight && r.top - 4 - h > 0 ? `${r.top - 4 - h}px` : `${r.bottom + 4}px`;
}

/* Gợi ý theo danh sách cho ô một dòng (loại task, domain). getItems(chữ đang gõ) trả về
 * [{ value, name, hint?, icon? }]. Mũi tên chọn, Enter/Tab nhận, Esc đóng. */
class ListSuggest {
  constructor(view, input, getItems, opts = {}) {
    this.view = view;
    this.input = input;
    this.getItems = getItems;
    this.opts = opts;
    this.items = [];
    this.sel = 0;
    this.el = null;
    this.wtTimer = null;
    input.setAttr('aria-autocomplete', 'list');
    input.addEventListener('keydown', (e) => this.onKey(e));
    input.addEventListener('input', () => this.wtSchedule());
    input.addEventListener('focus', () => this.update());
    input.addEventListener('blur', () => this.close());
  }

  wtSchedule() {
    if (this.wtTimer) clearTimeout(this.wtTimer);
    this.wtTimer = setTimeout(() => { this.wtTimer = null; this.update(); }, WT_SUGGEST_MS);
  }

  wtCancel() {
    if (this.wtTimer) { clearTimeout(this.wtTimer); this.wtTimer = null; }
  }

  update() {
    this.wtCancel();
    let items = [];
    try { items = this.getItems(this.input.value) || []; } catch (err) { console.error('[washi-tasks]', err); }
    if (!items.length) return this.close();
    this.items = items;
    this.sel = Math.min(this.sel, items.length - 1);
    this.draw();
  }

  draw() {
    if (!this.el) {
      if (this.view.suggest && this.view.suggest !== this) this.view.suggest.close();
      this.el = document.body.createDiv({ cls: 'wt-suggest', attr: { role: 'listbox' } });
      this.view.suggest = this;
    }
    this.el.empty();
    this.items.forEach((it, i) => {
      const row = this.el.createDiv({ cls: 'wt-suggest-item', attr: { role: 'option' } });
      const line = row.createDiv({ cls: 'wt-suggest-line' });
      if (it.icon) wtIcon(line.createSpan({ cls: 'wt-suggest-icon', attr: { 'aria-hidden': 'true' } }), it.icon, 'circle');
      line.createSpan({ cls: 'wt-suggest-name', text: it.name });
      if (it.hint) row.createSpan({ cls: 'wt-suggest-path', text: it.hint });
      row.addEventListener('mousedown', (e) => { e.preventDefault(); this.pick(i); });
      row.addEventListener('mousemove', () => { if (this.sel !== i) { this.sel = i; this.mark(); } });
    });
    if (this.opts.tip) this.el.createDiv({ cls: 'wt-suggest-foot', text: this.opts.tip });
    this.el.toggleClass('wt-dark', !!(this.view.plugin && this.view.plugin.isDark && this.view.plugin.isDark()));
    this.mark();
    placeSuggest(this.el, this.input);
  }

  mark() {
    const rows = Array.from(this.el.children).filter((c) => c.hasClass('wt-suggest-item'));
    rows.forEach((c, i) => {
      c.toggleClass('is-selected', i === this.sel);
      c.setAttr('aria-selected', String(i === this.sel));
      if (i === this.sel && c.scrollIntoView) c.scrollIntoView({ block: 'nearest' });
    });
  }

  onKey(e) {
    if (this.wtTimer) this.update();
    if (!this.el || e.isComposing) return;
    if (wtIsModEnter(e)) { this.close(); return; }
    const stop = () => { e.preventDefault(); e.stopImmediatePropagation(); };
    if (e.key === 'ArrowDown' || (e.ctrlKey && e.key === 'n')) { stop(); this.sel = (this.sel + 1) % this.items.length; this.mark(); }
    else if (e.key === 'ArrowUp' || (e.ctrlKey && e.key === 'p')) { stop(); this.sel = (this.sel - 1 + this.items.length) % this.items.length; this.mark(); }
    else if (e.key === 'Enter' || e.key === 'Tab') { stop(); this.pick(this.sel); }
    else if (e.key === 'Escape') { stop(); this.close(); }
  }

  pick(i) {
    const it = this.items[i];
    if (!it) return;
    this.input.value = it.value;
    if (this.input.setSelectionRange) this.input.setSelectionRange(it.value.length, it.value.length);
    this.close();
    if (this.opts.onPick) this.opts.onPick(it);
  }

  close() {
    this.wtCancel();
    if (this.el) { this.el.remove(); this.el = null; }
    this.items = [];
    this.sel = 0;
    if (this.view.suggest === this) this.view.suggest = null;
  }
}

class LinkSuggest {
  /* kind: 'inline' = chỉ gợi ý khi gõ [[ hoặc [ ; 'source' = gợi ý cả khi gõ tên note trơn. */
  constructor(view, input, kind, srcPath) {
    this.view = view;
    this.input = input;
    this.srcPath = srcPath || null;
    this.whole = kind === 'source';
    this.items = [];
    this.sel = 0;
    this.ctx = null;
    this.el = null;
    this.wtTimer = null;
    input.setAttr('aria-autocomplete', 'list');
    input.addEventListener('keydown', (e) => this.onKey(e));
    input.addEventListener('input', () => this.wtSchedule());
    input.addEventListener('keyup', (e) => { if (/^(ArrowLeft|ArrowRight|Home|End)$/.test(e.key)) this.wtSchedule(); });
    input.addEventListener('blur', () => this.close());
  }

  get src() { return this.srcPath || (this.view.file ? this.view.file.path : ''); }

  wtSchedule() {
    if (this.wtTimer) clearTimeout(this.wtTimer);
    this.wtTimer = setTimeout(() => { this.wtTimer = null; this.update(); }, WT_SUGGEST_MS);
  }

  wtCancel() {
    if (this.wtTimer) { clearTimeout(this.wtTimer); this.wtTimer = null; }
  }

  update() {
    this.wtCancel();
    const v = this.input.value;
    const pos = this.input.selectionStart == null ? v.length : this.input.selectionStart;
    const ctx = linkContext(v.slice(0, pos), this.whole);
    if (!ctx) return this.close();
    if (ctx.kind === 'at') {
      const ppl = rankCachedPeople(wtSuggestPeople(this.view), ctx.query);
      if (!ppl.length) return this.close();
      this.ctx = Object.assign({}, ctx, { pos });
      this.items = ppl.map((x) => ({ person: x.name, count: x.count }));
      this.sel = 0;
      this.draw();
      return;
    }
    let q = ctx.query;
    try { q = decodeURIComponent(q); } catch (e) { /* giữ nguyên */ }
    const app = this.view.app;
    let items;
    const hash = q.indexOf('#');
    if (hash >= 0 && ctx.kind !== 'whole') {
      let note = q.slice(0, hash);
      if (ctx.kind === 'mdpath' && /^\.{1,2}\//.test(note)) note = joinPath(dirOf(this.src), note);
      const hq = q.slice(hash + 1).toLowerCase();
      let f = !note ? this.view.file
        : ctx.kind === 'wiki' ? app.metadataCache.getFirstLinkpathDest(note, this.src) : this.view.wtResolve(note, false, this.src);
      if (!(f instanceof TFile)) f = null;
      const hs = f ? ((app.metadataCache.getFileCache(f) || {}).headings || []) : [];
      items = hs.filter((h) => h.heading.toLowerCase().includes(hq)).slice(0, 8)
        .map((h) => ({ file: f, heading: h.heading, level: h.level }));
    } else {
      const recent = app.workspace.getLastOpenFiles ? app.workspace.getLastOpenFiles() : [];
      if (ctx.kind === 'mdpath' && /^\.{1,2}\//.test(q)) q = joinPath(dirOf(this.src), q);
      items = rankFiles(wtSuggestFiles(app), q, recent).map((f) => ({ file: f }));
    }
    if (!items.length) return this.close();
    this.ctx = Object.assign({}, ctx, { pos });
    this.items = items;
    this.sel = 0;
    this.draw();
  }

  draw() {
    if (!this.el) {
      if (this.view.suggest && this.view.suggest !== this) this.view.suggest.close();
      this.el = document.body.createDiv({ cls: 'wt-suggest', attr: { role: 'listbox' } });
      this.view.suggest = this;
    }
    this.el.empty();
    this.items.forEach((it, i) => {
      const row = this.el.createDiv({ cls: 'wt-suggest-item', attr: { role: 'option' } });
      if (it.person) {
        row.createSpan({ cls: 'wt-suggest-name', text: `@${it.person}` });
        row.createSpan({ cls: 'wt-suggest-path', text: `nhắc ${it.count} lần` });
      } else if (it.heading) {
        row.createSpan({ cls: 'wt-suggest-name', text: it.heading });
        row.createSpan({ cls: 'wt-suggest-path', text: `Tiêu đề cấp ${it.level} trong ${it.file.basename}` });
      } else {
        row.createSpan({ cls: 'wt-suggest-name', text: it.file.basename });
        row.createSpan({ cls: 'wt-suggest-path', text: dirOf(it.file.path) || 'Gốc vault' });
      }
      row.addEventListener('mousedown', (e) => { e.preventDefault(); this.pick(i); });
      row.addEventListener('mousemove', () => { if (this.sel !== i) { this.sel = i; this.mark(); } });
    });
    const tip = this.ctx.kind === 'at' ? 'Enter để chèn tên, Esc để đóng.' : this.ctx.kind === 'wiki' || this.ctx.kind === 'mdpath'
      ? 'Gõ # sau tên note để chọn tiêu đề. Enter để chèn, Esc để đóng.'
      : 'Enter để chèn link, Esc để đóng.';
    this.el.createDiv({ cls: 'wt-suggest-foot', text: tip });
    this.el.toggleClass('wt-dark', !!(this.view.plugin && this.view.plugin.isDark && this.view.plugin.isDark()));
    this.mark();
    placeSuggest(this.el, this.input);
  }

  mark() {
    const rows = Array.from(this.el.children).filter((c) => c.hasClass ? c.hasClass('wt-suggest-item') : true);
    rows.forEach((c, i) => {
      c.toggleClass('is-selected', i === this.sel);
      c.setAttr('aria-selected', String(i === this.sel));
      if (i === this.sel && c.scrollIntoView) c.scrollIntoView({ block: 'nearest' });
    });
  }

  onKey(e) {
    if (this.wtTimer) this.update();
    if (!this.el || e.isComposing) return;
    if (wtIsModEnter(e)) { this.close(); return; }
    const stop = () => { e.preventDefault(); e.stopImmediatePropagation(); };
    if (e.key === 'ArrowDown' || (e.ctrlKey && e.key === 'n')) { stop(); this.sel = (this.sel + 1) % this.items.length; this.mark(); }
    else if (e.key === 'ArrowUp' || (e.ctrlKey && e.key === 'p')) { stop(); this.sel = (this.sel - 1 + this.items.length) % this.items.length; this.mark(); }
    else if (e.key === 'Enter' || e.key === 'Tab') { stop(); this.pick(this.sel); }
    else if (e.key === 'Escape') { stop(); this.close(); }
  }

  pick(i) {
    const it = this.items[i];
    const c = this.ctx;
    if (!it || !c) return;
    if (it.person) {
      const val = this.input.value;
      const after = val.slice(c.pos);
      const ins = `@${it.person}${/^\s/.test(after) ? '' : ' '}`;
      this.input.value = val.slice(0, c.start) + ins + after;
      const at = c.start + ins.length;
      if (this.input.setSelectionRange) this.input.setSelectionRange(at, at);
      this.close();
      return;
    }
    const v = this.input.value;
    const rel = relPath(dirOf(this.src), it.file.path) + (it.heading ? `#${encodeURIComponent(it.heading)}` : '');
    let start = c.start;
    let end = c.pos;
    let ins;
    if (c.kind === 'wiki') {
      const lt = this.view.app.metadataCache.fileToLinktext
        ? this.view.app.metadataCache.fileToLinktext(it.file, this.src, true) : it.file.basename;
      ins = `[[${lt}${it.heading ? `#${it.heading}` : ''}]]`;
      if (v.slice(end).startsWith(']]')) end += 2;
    } else if (c.kind === 'mdpath') {
      ins = `${rel})`;
      if (v.slice(end).startsWith(')')) end += 1;
    } else if (c.kind === 'mdlabel') {
      ins = `[${it.heading ? clean(it.heading) : noteLabel(it.file)}](${rel})`;
    } else {
      start = 0;
      end = v.length;
      ins = `[${it.heading ? clean(it.heading) : noteLabel(it.file)}](${rel})`;
    }
    this.input.value = v.slice(0, start) + ins + v.slice(end);
    const caret = start + ins.length;
    if (this.input.setSelectionRange) this.input.setSelectionRange(caret, caret);
    this.close();
  }

  close() {
    this.wtCancel();
    if (this.el) { this.el.remove(); this.el = null; }
    this.items = [];
    this.ctx = null;
    if (this.view.suggest === this) this.view.suggest = null;
  }
}
