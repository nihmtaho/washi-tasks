/* ================= fusen 付: ghi chú dán ================= */
/* Mỗi fusen là một file .md trong thư mục sticky. Frontmatter: color, pinned, created. Thân file là markdown tự do. */
const FUSEN_COLORS = ['washi', 'sakura', 'matcha', 'sora'];
const FUSEN_COLOR_NAME = { washi: 'giấy', sakura: 'hoa anh đào', matcha: 'trà xanh', sora: 'trời' };
const RE_TASK_BOX = /^(\s*(?:[-*+]|\d+[.)])\s+\[)([ xX])(\])/;

function fusenStamp(d = new Date()) {
  return `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}-${pad(d.getHours())}${pad(d.getMinutes())}${pad(d.getSeconds())}`;
}

/* Tách frontmatter (giữ nguyên chữ) và thân file. */
function splitFusen(text) {
  const s = String(text || '').replace(/\r\n/g, '\n');
  if (s.startsWith('---\n')) {
    const e = s.indexOf('\n---', 3);
    if (e >= 0) {
      let end = s.indexOf('\n', e + 1);
      if (end < 0) end = s.length;
      return { head: s.slice(0, end), fmText: s.slice(4, e), body: s.slice(end).replace(/^\n+/, '') };
    }
  }
  return { head: '', fmText: '', body: s.replace(/^\n+/, '') };
}

function readFusen(text) {
  const sp = splitFusen(text);
  const fm = readFm(sp.fmText);
  return {
    color: FUSEN_COLORS.includes(fv(fm.color)) ? fv(fm.color) : 'washi',
    pinned: fm.pinned === true || fv(fm.pinned).toLowerCase() === 'true',
    created: fv(fm.created),
    order: fusenOrder(fm.order),
    body: sp.body.replace(/\s+$/, ''),
  };
}

/* Thay thân file, giữ nguyên frontmatter. */
function setFusenBody(text, body) {
  const sp = splitFusen(text);
  const b = String(body || '').replace(/\r\n/g, '\n').replace(/\s+$/, '');
  if (!sp.head) return b ? `${b}\n` : '';
  return b ? `${sp.head}\n\n${b}\n` : `${sp.head}\n`;
}

function newFusenText(color, created) {
  return `---\ncolor: ${color}\npinned: false\ncreated: ${created}\n---\n\n`;
}

/* Đảo ô tích thứ n (tính từ 0, bỏ qua khối code) trong thân fusen. */
function toggleNthTask(body, n) {
  const lines = String(body || '').split('\n');
  let fence = null;
  let k = 0;
  for (let i = 0; i < lines.length; i++) {
    const f = lines[i].match(/^\s*(```+|~~~+)/);
    if (f) { fence = fence ? (f[1][0] === fence[0] ? null : fence) : f[1]; continue; }
    if (fence) continue;
    const m = lines[i].match(RE_TASK_BOX);
    if (!m) continue;
    if (k++ === n) {
      lines[i] = lines[i].replace(RE_TASK_BOX, (_, a, x, b) => `${a}${x === ' ' ? 'x' : ' '}${b}`);
      break;
    }
  }
  return lines.join('\n');
}

function fusenOrder(v) {
  const n = parseFloat(fv(v));
  return Number.isFinite(n) ? n : null;
}

const nextFusenColor = (c) => FUSEN_COLORS[(FUSEN_COLORS.indexOf(c) + 1) % FUSEN_COLORS.length];

/* Ghim trước. Trong mỗi nhóm: tờ chưa xếp (chưa từng kéo) đứng đầu theo sửa gần nhất, rồi tới tờ đã xếp theo order. */
function sortFusen(items) {
  const has = (x) => (Number.isFinite(x.order) ? 1 : 0);
  return items.slice().sort((a, b) => (b.pinned - a.pinned)
    || (has(a) - has(b))
    || (has(a) && has(b) ? a.order - b.order : 0)
    || ((b.mtime || 0) - (a.mtime || 0))
    || (a.path < b.path ? 1 : -1));
}

/* Kéo tờ `from` tới chỗ `to` (chỉ số trong danh sách sau khi đã nhấc tờ đó ra).
 * Thả dưới một tờ không ghim thì bỏ ghim, thả trên một tờ đang ghim thì ghim, để nhóm ghim luôn ở đầu.
 * Trả về danh sách mới và những tờ cần ghi lại (order đánh số 1..n). */
function planFusenMove(items, from, to) {
  const list = items.slice();
  const i = list.findIndex((x) => x.path === from);
  if (i < 0) return { list: items, changes: [] };
  const it = list.splice(i, 1)[0];
  const at = Math.max(0, Math.min(Number.isFinite(to) ? to : list.length, list.length));
  const before = list[at - 1];
  const after = list[at];
  let pinned = it.pinned;
  if (before && !before.pinned) pinned = false;
  else if (after && after.pinned) pinned = true;
  if (at === i && pinned === it.pinned) return { list: items, changes: [] };
  list.splice(at, 0, Object.assign({}, it, { pinned }));
  const changes = [];
  const out = list.map((x, k) => {
    const old = items.find((y) => y.path === x.path);
    if (old.order !== k + 1 || old.pinned !== x.pinned) changes.push({ path: x.path, order: k + 1, pinned: x.pinned, pinChanged: old.pinned !== x.pinned });
    return Object.assign({}, x, { order: k + 1 });
  });
  return { list: out, changes };
}

/* Nút không có aria-label: Obsidian hiện tooltip cho mọi aria-label, nên tên nút nằm trong chữ ẩn cho trình đọc màn hình. */
function fusenBtn(parent, icon, label, cls, fn) {
  const b = parent.createEl('button', { cls: 'wt-ibtn' + (cls ? ` ${cls}` : ''), attr: { type: 'button' } });
  wtIcon(b, icon, 'circle');
  b.createSpan({ cls: 'wt-sr', text: label });
  if (fn) b.onclick = fn;
  return b;
}

const FX_GAP = 32, FX_MIN = 260, FX_MAX = 360;

/* Chọn cách hiện panel theo bề rộng pane: wide = nằm ở lề trống cạnh cột bảng, drawer = ngăn kéo, none = ẩn. */
function fusenLayout({ side, open = true, width = 0, pageMax = 1152 }) {
  if (side === 'hidden') return { mode: 'none', w: 0 };
  if (!width) return open ? { mode: 'wide', w: 300 } : { mode: 'none', w: 0 };
  const avail = (width - Math.min(pageMax, width)) / 2 - FX_GAP;
  if (avail >= FX_MIN) return open ? { mode: 'wide', w: Math.min(FX_MAX, Math.floor(avail)) } : { mode: 'none', w: 0 };
  return { mode: 'drawer', w: 0 };
}

Object.assign(WashiBoard.prototype, {
  wtFxs() {
    if (!this.wtFxState) this.wtFxState = { items: [], edit: null, isNew: false, confirm: null, drawer: false, timer: null, pending: false, mode: null };
    return this.wtFxState;
  },

  wtFusenFolder() { return normalizePath(this.s.stickyFolder || DEFAULTS.stickyFolder); },

  wtFusenIsPath(path) { return !!path && path.endsWith('.md') && path.startsWith(this.wtFusenFolder() + '/'); },

  wtFusenMode(page) {
    let pageMax = 72 * 16;
    try {
      const mw = parseFloat(window.getComputedStyle(page).maxWidth);
      if (mw > 0) pageMax = mw;
    } catch (e) { /* dùng mặc định */ }
    return fusenLayout({ side: this.s.stickySide, open: this.s.stickyOpen !== false, width: this.contentEl.clientWidth, pageMax });
  },

  /* Khi pane đổi cỡ: chỉ vẽ lại nếu đổi chế độ, còn lại cập nhật bề rộng panel. */
  wtFusenResize() {
    const shell = this.contentEl.querySelector ? this.contentEl.querySelector('.wt-shell') : null;
    const page = this.contentEl.querySelector ? this.contentEl.querySelector('.wt-board') : null;
    if (!shell || !page || !this.model) return;
    const fx = this.wtFxs();
    const lay = this.wtFusenMode(page);
    if (lay.mode !== fx.mode) {
      if (this.wtTyping()) { this.pending = true; return; }
      this.wtRender();
    } else if (lay.mode === 'wide') {
      shell.setAttr('style', `--wt-fx-w:${lay.w}px`);
    }
  },

  async wtFusenLoad() {
    const fx = this.wtFxs();
    const items = [];
    for (const f of this.app.vault.getMarkdownFiles()) {
      if (!this.wtFusenIsPath(f.path)) continue;
      try {
        const text = await this.app.vault.read(f);
        items.push(Object.assign({ file: f, path: f.path, text, mtime: (f.stat && f.stat.mtime) || 0 }, readFusen(text)));
      } catch (err) { console.error('[washi-tasks]', err); }
    }
    fx.items = sortFusen(items);
  },

  /* Sự kiện vault: chỉ quan tâm file trong thư mục fusen, bỏ qua những lần ghi do chính plugin làm. */
  wtFusenOnFile(f, oldPath) {
    if (!f || !f.path) return;
    const mine = this.wtFusenIsPath(f.path) || this.wtFusenIsPath(oldPath);
    if (!mine) return;
    if (this.j && this.j.isSelf(f.path)) return;
    const fx = this.wtFxs();
    clearTimeout(fx.timer);
    fx.timer = setTimeout(async () => {
      await this.wtFusenLoad();
      if (fx.edit || fx.drag) { fx.pending = true; return; }
      this.wtFusenRedraw();
    }, 200);
  },

  /* Chạy một thao tác ghi fusen, báo lỗi tại một chỗ. */
  async wtFusenTry(fn) {
    try { await fn(); } catch (err) {
      console.error('[washi-tasks]', err);
      new Notice(`Không lưu được fusen: ${err.message}`);
    }
  },

  async wtFusenWrite(item, fn, redraw = true) {
    await this.wtFusenTry(async () => {
      if (this.j) await this.j.snap(item.file);
      await this.app.vault.process(item.file, fn);
      await this.wtFusenLoad();
      if (redraw) this.wtFusenRedraw();
    });
  },

  async wtFusenFm(item, fn) {
    await this.wtFusenTry(async () => {
      if (this.j) await this.j.snap(item.file);
      await this.app.fileManager.processFrontMatter(item.file, fn);
      await this.wtFusenLoad();
      this.wtFusenRedraw();
    });
  },

  async wtFusenNew() {
    const fx = this.wtFxs();
    try {
      const folder = this.wtFusenFolder();
      if (this.j) await this.j.ensureFolder(folder);
      let path = `${folder}/fusen-${fusenStamp()}.md`;
      for (let n = 2; this.app.vault.getAbstractFileByPath(path); n++) path = `${folder}/fusen-${fusenStamp()}-${n}.md`;
      if (this.j) this.j.mark(path);
      await this.app.vault.create(path, newFusenText(FUSEN_COLORS[fx.items.length % FUSEN_COLORS.length], today()));
      if (this.j) this.j.created(path);
      await this.wtFusenLoad();
      fx.edit = path;
      fx.isNew = true;
      this.wtFusenRedraw();
    } catch (err) {
      console.error('[washi-tasks]', err);
      new Notice(`Không tạo được fusen: ${err.message}`);
    }
  },

  async wtFusenDelete(item, silent) {
    try {
      if (this.j) {
        if (!silent) this.j.label('Đã xoá một fusen.');
        this.j.mark(item.path);
        if (!silent) this.j.trashed(item.path, item.text);
      }
      if (this.app.fileManager.trashFile) await this.app.fileManager.trashFile(item.file);
      else await this.app.vault.trash(item.file, true);
      await this.wtFusenLoad();
      this.wtFusenRedraw();
    } catch (err) {
      console.error('[washi-tasks]', err);
      new Notice(`Không xoá được fusen: ${err.message}`);
    }
  },

  async wtFusenToggle() {
    const fx = this.wtFxs();
    const page = this.contentEl.querySelector ? this.contentEl.querySelector('.wt-board') : null;
    const mode = page ? this.wtFusenMode(page).mode : 'wide';
    if (this.s.stickySide === 'hidden') { this.s.stickySide = 'right'; this.s.stickyOpen = true; fx.drawer = true; }
    else if (mode === 'drawer') fx.drawer = !fx.drawer;
    else this.s.stickyOpen = this.s.stickyOpen === false;
    await this.plugin.saveSettings();
    this.wtRender();
  },

  /* Nút × trên panel: ngăn kéo thì đóng ngăn kéo, ở lề (desktop) thì ẩn panel như phím s. */
  async wtFusenClose() {
    const fx = this.wtFxs();
    if (fx.drawer) fx.drawer = false;
    else { this.s.stickyOpen = false; await this.plugin.saveSettings(); }
    this.wtRender();
  },

  wtFusenRedraw() {
    const aside = this.contentEl.querySelector ? this.contentEl.querySelector('.wt-fusen') : null;
    if (!aside) return;
    const inner = aside.querySelector('.wt-fusen-in');
    const top = aside.scrollTop;
    const topIn = inner ? inner.scrollTop : 0;
    if (this.suggest) this.suggest.close();
    aside.empty();
    this.wtFusenFill(aside);
    wtQuietTips(aside);
    aside.scrollTop = top;
    const in2 = aside.querySelector('.wt-fusen-in');
    if (in2) in2.scrollTop = topIn;
  },

  /* Vẽ panel cạnh bảng chính. */
  wtDrawFusen(shell, page, lay) {
    const fx = this.wtFxs();
    const side = this.s.stickySide;
    fx.mode = lay.mode;
    if (lay.mode === 'none') return;
    shell.addClass(lay.mode === 'wide' ? 'is-fx-wide' : 'is-fx-drawer');
    if (lay.mode === 'wide') shell.setAttr('style', `--wt-fx-w:${lay.w}px`);
    const aside = shell.createEl('aside', {
      cls: `wt-fusen is-${side === 'left' ? 'left' : 'right'}` + (lay.mode === 'drawer' && fx.drawer ? ' is-open' : ''),
    });
    if (side === 'left') shell.insertBefore(aside, page);
    this.wtFusenFill(aside);
  },

  wtFusenFill(aside) {
    const fx = this.wtFxs();
    if (this.wtFxComp) this.wtFxComp.unload();
    this.wtFxComp = new Component();
    this.wtFxComp.load();
    const box = aside.createDiv({ cls: 'wt-fusen-in' });
    const h = this.wtHeading(box, { mark: '付', text: 'Fusen', count: fx.items.length || null });
    h.addClass('is-sm');
    wtIconBtn(h, 'x', 'Ẩn fusen (s)', 'wt-ibtn-sm wt-fusen-close', () => this.wtFusenClose());
    this.wtFusenDrawAdd(box);
    const list = box.createDiv({ cls: 'wt-fusen-list' });
    this.wtFusenDropZone(list);
    if (!fx.items.length) list.createEl('p', { cls: 'wt-empty wt-fusen-empty', text: 'Chưa có fusen nào. Ghi nhanh một ý ở đây.' });
    fx.items.forEach((it, i) => this.wtFusenDrawNote(list, it, i));
    if (fx.focus) {
      const host = Array.from(list.children).find((c) => c.dataset && c.dataset.path === fx.focus);
      const n = host ? host.querySelector('.wt-fusen-body') : null;
      fx.focus = null;
      if (n) n.focus();
    }
    const ta = aside.querySelector('.wt-fusen-input');
    if (ta) { ta.focus(); if (ta.setSelectionRange) ta.setSelectionRange(ta.value.length, ta.value.length); if (ta.scrollIntoView) ta.scrollIntoView({ block: 'nearest' }); }
  },

  wtFusenDrawNote(list, it, i) {
    const fx = this.wtFxs();
    const note = list.createEl('article', {
      cls: `wt-fusen-note c-${it.color}` + (it.pinned ? ' is-pinned' : '') + (i % 2 ? ' is-alt' : ''),
      attr: { 'data-path': it.path },
    });
    note.dataset.path = it.path;
    if (fx.edit === it.path) { this.wtFusenDrawEditor(note, it); return; }
    this.wtFusenDraggable(note, it);
    const body = note.createDiv({ cls: 'wt-fusen-body', attr: { tabindex: '0' } });
    this.wtFusenRenderBody(body, it);
    const edit = () => { fx.edit = it.path; fx.isNew = false; this.wtFusenRedraw(); };
    body.addEventListener('click', (e) => {
      const t = e.target;
      const box = t && t.closest ? t.closest('input.task-list-item-checkbox') : null;
      if (box) {
        const n = Array.from(body.querySelectorAll('input.task-list-item-checkbox')).indexOf(box);
        if (n >= 0) this.wtFusenWrite(it, (s) => setFusenBody(s, toggleNthTask(splitFusen(s).body, n)), false);
        return;
      }
      const a = t && t.closest ? t.closest('a') : null;
      if (a) {
        if (a.hasClass && a.hasClass('internal-link')) {
          e.preventDefault();
          this.app.workspace.openLinkText(a.getAttr('data-href') || a.getAttr('href'), it.path, true);
        }
        return;
      }
      edit();
    });
    body.addEventListener('keydown', (e) => {
      if (e.target && e.target !== body) return;
      if (e.key === 'Enter') { e.preventDefault(); edit(); return; }
      if (e.altKey && (e.key === 'ArrowUp' || e.key === 'ArrowDown')) {
        e.preventDefault();
        e.stopPropagation();
        const k = fx.items.findIndex((x) => x.path === it.path);
        fx.focus = it.path;
        this.wtFusenMove(it.path, e.key === 'ArrowUp' ? k - 1 : k + 1);
      }
    });
    this.wtFusenDrawActs(note, it);
  },

  wtFusenRenderBody(el, it) {
    el.addClass('markdown-rendered');
    if (!it.body.trim()) { el.createEl('p', { cls: 'wt-empty', text: 'Fusen trống. Bấm để viết.' }); return; }
    try {
      if (MarkdownRenderer && MarkdownRenderer.render) MarkdownRenderer.render(this.app, it.body, el, it.path, this.wtFxComp);
      else if (MarkdownRenderer && MarkdownRenderer.renderMarkdown) MarkdownRenderer.renderMarkdown(it.body, el, it.path, this.wtFxComp);
      else el.createEl('pre', { text: it.body });
    } catch (err) {
      el.createEl('pre', { text: it.body });
    }
  },

  wtFusenDrawActs(note, it) {
    const fx = this.wtFxs();
    const acts = note.createDiv({ cls: 'wt-fusen-acts' });
    if (fx.confirm === it.path) {
      acts.addClass('is-confirm');
      acts.createSpan({ cls: 'wt-fusen-ask', text: 'Xoá fusen này?' });
      const yes = acts.createEl('button', { cls: 'wt-chip wt-fusen-yes', text: 'Xoá', attr: { type: 'button' } });
      yes.onclick = () => { fx.confirm = null; this.wtFusenDelete(it); };
      const no = acts.createEl('button', { cls: 'wt-chip', text: 'Giữ', attr: { type: 'button' } });
      no.onclick = () => { fx.confirm = null; this.wtFusenRedraw(); };
      return;
    }
    const sw = fusenBtn(acts, 'circle', `Đổi màu (đang là ${FUSEN_COLOR_NAME[it.color]})`, `wt-ibtn-sm wt-fusen-sw c-${it.color}`,
      () => this.wtFusenFm(it, (o) => { o.color = nextFusenColor(it.color); }));
    sw.addClass('wt-fusen-act');
    const pin = fusenBtn(acts, 'pin', it.pinned ? 'Bỏ ghim' : 'Ghim lên đầu', 'wt-ibtn-sm wt-fusen-pin' + (it.pinned ? ' is-on' : ''),
      () => this.wtFusenFm(it, (o) => { o.pinned = !it.pinned; }));
    pin.setAttr('aria-pressed', String(it.pinned));
    fusenBtn(acts, 'file-text', 'Mở file', 'wt-ibtn-sm wt-fusen-open', () => this.app.workspace.getLeaf('tab').openFile(it.file));
    fusenBtn(acts, 'trash-2', 'Xoá', 'wt-ibtn-sm wt-fusen-del', () => { fx.confirm = it.path; this.wtFusenRedraw(); });
  },

  /* Nút tạo mới là chính tập fusen: tờ trên cùng còn trắng, cờ mang màu của tờ sẽ tạo, hai mép giấy bên dưới. */
  wtFusenDrawAdd(box) {
    const fx = this.wtFxs();
    const c = FUSEN_COLORS[fx.items.length % FUSEN_COLORS.length];
    const b = box.createEl('button', { cls: `wt-fusen-add c-${c}`, attr: { type: 'button' } });
    const sheet = b.createSpan({ cls: 'wt-fusen-add-sheet' });
    sheet.createSpan({ cls: 'wt-fusen-add-plus', text: '+', attr: { 'aria-hidden': 'true' } });
    sheet.createSpan({ cls: 'wt-fusen-add-text', text: 'Viết fusen mới' });
    b.onclick = () => this.wtFusenNew();
    return b;
  },

  wtFusenDraggable(note, it) {
    const fx = this.wtFxs();
    note.setAttr('draggable', 'true');
    note.addEventListener('dragstart', (e) => {
      const t = e.target;
      if (t && t.closest && t.closest('textarea, input, .wt-fusen-acts')) { e.preventDefault(); return; }
      fx.drag = it.path;
      if (e.dataTransfer) {
        e.dataTransfer.effectAllowed = 'move';
        try { e.dataTransfer.setData('application/x-washi-fusen', it.path); } catch (err) { /* bỏ qua */ }
      }
      note.addClass('is-lifting');
      const list = note.parentElement;
      if (list) list.addClass('is-sorting');
    });
    note.addEventListener('dragend', () => {
      note.removeClass('is-lifting');
      const list = note.parentElement;
      if (list) this.wtFusenClearDrop(list);
      if (list) list.removeClass('is-sorting');
      fx.drag = null;
      if (fx.pending) { fx.pending = false; this.wtFusenRedraw(); }
    });
  },

  /* Chỉ số chỗ thả, tính trên các tờ còn lại (không kể tờ đang kéo). */
  wtFusenDropIndex(list, y) {
    const fx = this.wtFxs();
    const notes = Array.from(list.children).filter((c) => c.hasClass && c.hasClass('wt-fusen-note') && c.dataset.path !== fx.drag);
    const i = notes.findIndex((c) => { const r = c.getBoundingClientRect(); return y < r.top + r.height / 2; });
    return { i: i < 0 ? notes.length : i, notes };
  },

  wtFusenClearDrop(list) {
    list.removeClass('is-drop-end');
    for (const c of Array.from(list.children)) if (c.removeClass) c.removeClass('is-drop-before');
  },

  wtFusenDropZone(list) {
    const fx = this.wtFxs();
    list.addEventListener('dragover', (e) => {
      if (!fx.drag) return;
      e.preventDefault();
      if (e.dataTransfer) e.dataTransfer.dropEffect = 'move';
      const { i, notes } = this.wtFusenDropIndex(list, e.clientY);
      if (fx.dropAt === i && (i < notes.length ? notes[i].hasClass('is-drop-before') : list.hasClass('is-drop-end'))) return;
      fx.dropAt = i;
      this.wtFusenClearDrop(list);
      if (i < notes.length) notes[i].addClass('is-drop-before');
      else list.addClass('is-drop-end');
    });
    list.addEventListener('dragleave', (e) => {
      if (e.relatedTarget && list.contains && list.contains(e.relatedTarget)) return;
      this.wtFusenClearDrop(list);
    });
    list.addEventListener('drop', (e) => {
      if (!fx.drag) return;
      e.preventDefault();
      const from = fx.drag;
      const { i } = this.wtFusenDropIndex(list, e.clientY);
      fx.drag = null;
      fx.dropAt = null;
      this.wtFusenClearDrop(list);
      this.wtFusenMove(from, i);
    });
  },

  /* Đổi chỗ: vẽ ngay theo thứ tự mới, rồi ghi order (và ghim nếu đổi nhóm) vào frontmatter. Một lần hoàn tác trả lại cả lượt. */
  async wtFusenMove(from, to) {
    const fx = this.wtFxs();
    const plan = planFusenMove(fx.items, from, to);
    if (!plan.changes.length) { if (fx.focus) this.wtFusenRedraw(); return; }
    const focus = fx.focus;
    const files = new Map(fx.items.map((x) => [x.path, x.file]));
    fx.items = plan.list;
    this.wtFusenRedraw();
    try {
      if (this.j) this.j.label('Đã đổi chỗ fusen.');
      for (const c of plan.changes) {
        const f = files.get(c.path);
        if (!f) continue;
        if (this.j) await this.j.snap(f);
        await this.app.fileManager.processFrontMatter(f, (o) => {
          o.order = c.order;
          if (c.pinChanged) o.pinned = c.pinned;
        });
      }
    } catch (err) {
      console.error('[washi-tasks]', err);
      new Notice(`Không đổi chỗ được fusen: ${err.message}`);
    }
    await this.wtFusenLoad();
    fx.focus = focus;
    this.wtFusenRedraw();
  },

  wtFusenDrawEditor(note, it) {
    const fx = this.wtFxs();
    const ta = note.createEl('textarea', {
      cls: 'wt-input wt-fusen-input',
      attr: { rows: '3', spellcheck: 'false', placeholder: 'Ghi nhanh một ý. Gõ [[ để chèn link, @ để nhắc người.' },
    });
    ta.value = it.body;
    wtAutoGrow(ta);
    new LinkSuggest(this, ta, 'inline', it.path);
    note.createDiv({ cls: 'wt-d-hint', text: 'Ctrl+Enter hoặc bấm ra ngoài để lưu, Esc để huỷ.' });
    let done = false;
    const finish = async (save) => {
      if (done) return;
      done = true;
      const wasNew = fx.isNew;
      fx.edit = null;
      fx.isNew = false;
      const val = ta.value.replace(/\r\n/g, '\n').replace(/\s+$/, '');
      if (wasNew && !val) { await this.wtFusenDelete(it, true); return; }
      if (save && val !== it.body) await this.wtFusenWrite(it, (s) => setFusenBody(s, val));
      else { await this.wtFusenLoad(); this.wtFusenRedraw(); }
      fx.pending = false;
    };
    ta.wtCancel = () => finish(false);
    wtModSave(ta, () => finish(true));
    ta.addEventListener('keydown', (e) => {
      if (e.isComposing) return;
      if (e.key === 'Escape') { e.preventDefault(); finish(false); }
    });
    ta.addEventListener('blur', () => finish(true));
  },
});
