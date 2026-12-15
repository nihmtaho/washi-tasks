/* ================= hoàn tác ================= */
/* Ghi lại trạng thái file trước mỗi thao tác. Các lần ghi sát nhau (< 0,7 giây) gộp thành một bước.
 * Hoàn tác: chuyển file về chỗ cũ, khôi phục nội dung, tạo lại file đã xoá, bỏ file vừa tạo. */
class Journal {
  constructor(plugin) {
    this.p = plugin;
    this.cur = null;
    this.history = [];
    this.redoStack = [];
    this.timer = null;
    this.replaying = false;
    this.self = new Map();
  }

  get app() { return this.p.app; }
  get last() { return this.history[this.history.length - 1] || null; }

  mark(path) { if (path) this.self.set(path, Date.now()); }
  isSelf(path) { const t = this.self.get(path); return !!t && Date.now() - t < 3000; }

  open() {
    if (this.replaying) return null;
    if (!this.cur) this.cur = { label: '', files: new Map(), moves: [], created: [], trashed: [] };
    clearTimeout(this.timer);
    this.timer = setTimeout(() => this.close(), 700);
    return this.cur;
  }

  label(text) { const c = this.open(); if (c && text && !c.label) c.label = text; }

  /* Đường dẫn gốc của file trước các lần chuyển trong cùng bước. */
  origin(c, path) {
    for (let i = c.moves.length - 1; i >= 0; i--) if (c.moves[i][1] === path) path = c.moves[i][0];
    return path;
  }

  async snap(file) {
    if (!file || !file.path) return;
    this.mark(file.path);
    const c = this.open();
    if (!c) return;
    const key = this.origin(c, file.path);
    if (c.files.has(key) || c.created.includes(file.path)) return;
    c.files.set(key, null); // giữ chỗ để lần gọi song song không đọc lại
    try { c.files.set(key, await this.app.vault.read(file)); } catch (e) { c.files.delete(key); return; }
    if (this.p.backup) await this.p.backup.save(file.path, c.files.get(key));
  }

  moved(from, to) { this.mark(from); this.mark(to); const c = this.open(); if (c) c.moves.push([from, to]); }
  created(path) { this.mark(path); const c = this.open(); if (c) c.created.push(path); }
  trashed(path, content) {
    this.mark(path);
    if (this.p.backup) this.p.backup.save(path, content, true);
    const c = this.open();
    if (c) c.trashed.push([path, content]);
  }

  reset() {
    clearTimeout(this.timer);
    this.cur = null;
  }

  close() {
    clearTimeout(this.timer);
    const c = this.cur;
    this.cur = null;
    if (!c) return;
    if (!c.files.size && !c.moves.length && !c.created.length && !c.trashed.length) return;
    c.at = Date.now();
    this.history.push(c);
    if (this.history.length > 50) this.history.shift();
    this.redoStack = [];
    if (c.label) this.toast(c.label);
  }

  toast(label) {
    let n = null;
    if (typeof createFragment === 'function') {
      const frag = createFragment();
      frag.createSpan({ text: `${label} ` });
      const b = frag.createEl('button', { cls: 'wt-undo-btn', text: 'Hoàn tác (u)' });
      b.addEventListener('click', (e) => { e.stopPropagation(); if (n && n.hide) n.hide(); this.undo(); });
      n = new Notice(frag, 8000);
    } else {
      n = new Notice(`${label} Nhấn u trên bảng để hoàn tác.`, 8000);
    }
    return n;
  }

  async ensureFolder(dir) {
    if (!dir || this.app.vault.getAbstractFileByPath(dir)) return;
    const parent = dirOf(dir);
    if (parent) await this.ensureFolder(parent);
    await this.app.vault.createFolder(dir);
  }

  touchedPaths(c) {
    const set = new Set();
    for (const p of c.files.keys()) set.add(p);
    for (const p of c.created) set.add(p);
    for (const [p] of c.trashed) set.add(p);
    for (const [a, b] of c.moves) { set.add(a); set.add(b); }
    return [...set];
  }

  async captureState(c) {
    const v = this.app.vault;
    const out = new Map();
    for (const path of this.touchedPaths(c)) {
      const f = v.getAbstractFileByPath(path);
      out.set(path, f instanceof TFile ? await v.read(f) : null);
    }
    return out;
  }

  async applyUndoChange(c) {
    const v = this.app.vault;
    for (const [from, to] of [...c.moves].reverse()) {
      const f = v.getAbstractFileByPath(to);
      if (f && !v.getAbstractFileByPath(from)) {
        this.mark(from); this.mark(to);
        await this.ensureFolder(dirOf(from));
        await this.app.fileManager.renameFile(f, from);
      }
    }
    for (const [path, content] of c.trashed) {
      if (!v.getAbstractFileByPath(path)) {
        this.mark(path);
        await this.ensureFolder(dirOf(path));
        await v.create(path, content);
      }
    }
    for (const [path, content] of c.files) {
      if (content == null) continue;
      const f = v.getAbstractFileByPath(path);
      this.mark(path);
      if (f instanceof TFile && this.p.backup) await this.p.backup.save(path, await v.read(f));
      if (f instanceof TFile) await v.modify(f, content);
      else if (!f) { await this.ensureFolder(dirOf(path)); await v.create(path, content); }
    }
    for (const path of c.created) {
      const f = v.getAbstractFileByPath(path);
      if (!f) continue;
      this.mark(path);
      if (this.app.fileManager.trashFile) await this.app.fileManager.trashFile(f);
      else await v.trash(f, true);
    }
  }

  async applyState(state) {
    const v = this.app.vault;
    for (const [path, content] of state) {
      const f = v.getAbstractFileByPath(path);
      this.mark(path);
      if (content == null) {
        if (!f) continue;
        if (this.app.fileManager.trashFile) await this.app.fileManager.trashFile(f);
        else await v.trash(f, true);
        continue;
      }
      if (f instanceof TFile) {
        if (this.p.backup) await this.p.backup.save(path, await v.read(f));
        if ((await v.read(f)) !== content) await v.modify(f, content);
      } else if (!f) {
        await this.ensureFolder(dirOf(path));
        await v.create(path, content);
      }
    }
  }

  async undo() {
    if (this.cur) this.close();
    const c = this.history.pop();
    if (!c) { new Notice('Chưa có thao tác nào để hoàn tác.'); return false; }
    this.replaying = true;
    try {
      const post = await this.captureState(c);
      await this.applyUndoChange(c);
      this.redoStack.push({ change: c, state: post });
      new Notice(c.label ? `Đã hoàn tác: ${c.label.replace(/\.$/, '').toLowerCase()}.` : 'Đã hoàn tác.');
      return true;
    } catch (err) {
      this.history.push(c);
      console.error('[washi-tasks]', err);
      new Notice(`Không hoàn tác hết được: ${err.message}`);
      return false;
    } finally {
      this.replaying = false;
      if (this.p.refreshViews) this.p.refreshViews();
    }
  }

  async undoTo(index) {
    if (this.cur) this.close();
    if (index < 0 || index >= this.history.length) return false;
    let ok = true;
    while (ok && this.history.length > index) ok = await this.undo();
    return ok;
  }

  async redo() {
    if (this.cur) this.close();
    const r = this.redoStack.pop();
    if (!r) { new Notice('Chưa có thao tác nào để làm lại.'); return false; }
    this.replaying = true;
    try {
      await this.applyState(r.state);
      this.history.push(r.change);
      new Notice(r.change.label ? `Đã làm lại: ${r.change.label.replace(/\.$/, '').toLowerCase()}.` : 'Đã làm lại.');
      return true;
    } catch (err) {
      this.redoStack.push(r);
      console.error('[washi-tasks]', err);
      new Notice(`Không làm lại được: ${err.message}`);
      return false;
    } finally {
      this.replaying = false;
      if (this.p.refreshViews) this.p.refreshViews();
    }
  }
}
