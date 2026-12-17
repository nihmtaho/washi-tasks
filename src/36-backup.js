/* ================= sao lưu tự động ================= */
/* Trước khi plugin ghi đè, chuyển hay xoá một file, bản cũ được chép vào
 * .washi/backup/YYYY-MM-DD/HHmmss-<đường dẫn, / thành __>. Mỗi file nhiều nhất một bản mỗi 5 phút
 * (nhật ký hoàn tác lo các thay đổi gần hơn). Thư mục ngày cũ hơn backupDays ngày bị xoá. */
const BACKUP_GAP = 5 * 60 * 1000;
const RE_BACKUP_DAY = /^\d{4}-\d{2}-\d{2}$/;
const backupFlat = (path) => String(path).replace(/\//g, '__');

class Backup {
  constructor(plugin) { this.p = plugin; this.last = new Map(); this.pruned = ''; this.scanCache = null; }
  get fs() { return this.p.app.vault.adapter || null; }
  invalidate() { this.scanCache = null; }
  get root() { return normalizePath(this.p.settings.backupFolder || DEFAULTS.backupFolder); }
  get on() { return (+this.p.settings.backupDays || 0) > 0 && !!this.fs; }

  async ensure(dir) {
    let cur = '';
    for (const part of dir.split('/')) {
      cur = cur ? `${cur}/${part}` : part;
      if (!(await this.fs.exists(cur))) await this.fs.mkdir(cur);
    }
  }

  async save(path, content, force = false) {
    if (!this.on || content == null || !path) return null;
    if (path === this.root || path.startsWith(`${this.root}/`)) return null;
    const now = Date.now();
    const t = this.last.get(path);
    if (!force && t && now - t < BACKUP_GAP) return null;
    this.last.set(path, now);
    try {
      const d = new Date();
      const dir = `${this.root}/${ymd(d)}`;
      await this.ensure(dir);
      const out = `${dir}/${pad(d.getHours())}${pad(d.getMinutes())}${pad(d.getSeconds())}-${backupFlat(path)}`;
      await this.fs.write(out, content);
      try {
        const keep = Math.max(1, +this.p.settings.backupKeepPerDay || DEFAULTS.backupKeepPerDay);
        const flat = backupFlat(path).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        const re = new RegExp(`^\\d{6}-${flat}$`);
        const files = (await this.fs.list(dir)).files.filter((f) => re.test(f.split('/').pop())).sort((a, b) => b.split('/').pop().localeCompare(a.split('/').pop()));
        for (const f of files.slice(keep)) await this.fs.remove(f);
      } catch (err) {
        console.warn('[washi-tasks] không dọn được bản dư', path, err);
      }
      await this.prune();
      this.invalidate();
      return out;
    } catch (err) {
      console.warn('[washi-tasks] không sao lưu được', path, err);
      return null;
    }
  }

  async prune(force = false) {
    const day = today();
    if (!this.fs || (!force && this.pruned === day)) return 0;
    this.pruned = day;
    if (!(await this.fs.exists(this.root))) return 0;
    const keep = Math.max(1, +this.p.settings.backupDays || DEFAULTS.backupDays);
    let n = 0;
    for (const dir of (await this.fs.list(this.root)).folders) {
      const name = dir.split('/').pop();
      if (RE_BACKUP_DAY.test(name) && daysFromToday(name) <= -keep) { await this.fs.rmdir(dir, true); n++; }
    }
    this.invalidate();
    return n;
  }

  /* Quét toàn bộ cây sao lưu một lần, trả bản ghi kèm đường dẫn file gốc. */
  async scanAll() {
    if (this.scanCache) return this.scanCache;
    if (!this.fs || !(await this.fs.exists(this.root))) { this.scanCache = []; return []; }
    const out = [];
    for (const dir of (await this.fs.list(this.root)).folders) {
      const day = dir.split('/').pop();
      if (!RE_BACKUP_DAY.test(day)) continue;
      for (const f of (await this.fs.list(dir)).files) {
        const m = f.split('/').pop().match(/^(\d{6})-(.+)$/);
        if (!m) continue;
        out.push({ path: f, day, time: `${m[1].slice(0, 2)}:${m[1].slice(2, 4)}:${m[1].slice(4)}`, filePath: m[2].replace(/__/g, '/') });
      }
    }
    out.sort((a, b) => `${b.day} ${b.time}`.localeCompare(`${a.day} ${a.time}`));
    this.scanCache = out;
    return out;
  }

  /* Các bản sao lưu của một file, mới nhất trước. */
  async list(path) {
    return (await this.scanAll()).filter((x) => x.filePath === path);
  }

  /* Tất cả file có bản sao lưu: [{ path, items }] mới nhất trước. */
  async listAll() {
    const by = new Map();
    for (const r of await this.scanAll()) {
      if (!by.has(r.filePath)) by.set(r.filePath, []);
      by.get(r.filePath).push(r);
    }
    return [...by.entries()].map(([path, items]) => ({ path, items })).sort((a, b) => `${b.items[0].day} ${b.items[0].time}`.localeCompare(`${a.items[0].day} ${a.items[0].time}`));
  }

  read(entry) { return this.fs.read(entry.path); }
}

/* Diff từng dòng đơn giản (LCS) để xem trước bản sao lưu so với file hiện tại. */
function diffLines(oldText, curText) {
  const a = String(oldText == null ? '' : oldText).split('\n');
  const b = String(curText == null ? '' : curText).split('\n');
  const n = a.length;
  const m = b.length;
  const dp = Array.from({ length: n + 1 }, () => new Uint32Array(m + 1));
  for (let i = n - 1; i >= 0; i--) {
    for (let j = m - 1; j >= 0; j--) {
      dp[i][j] = a[i] === b[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
    }
  }
  const out = [];
  let i = 0;
  let j = 0;
  while (i < n && j < m) {
    if (a[i] === b[j]) { out.push({ type: 'same', text: a[i] }); i++; j++; }
    else if (dp[i + 1][j] >= dp[i][j + 1]) { out.push({ type: 'del', text: a[i] }); i++; }
    else { out.push({ type: 'add', text: b[j] }); j++; }
  }
  while (i < n) { out.push({ type: 'del', text: a[i++] }); }
  while (j < m) { out.push({ type: 'add', text: b[j++] }); }
  return out;
}

/* Hộp chọn bản sao lưu để khôi phục một file. Khôi phục cũng hoàn tác được. */
class WashiBackupModal extends Modal {
  constructor(plugin, file) { super(plugin.app); this.wtPlugin = plugin; this.wtFile = file; this.wtOpenPrev = null; this.wtItems = null; }
  async onOpen() {
    this.modalEl.addClass('wt');
    this.modalEl.addClass('wt-bk');
    this.modalEl.toggleClass('wt-dark', !!(this.wtPlugin.isDark && this.wtPlugin.isDark()));
    this.wtItems = await this.wtPlugin.backup.list(this.wtFile.path);
    this.wtDraw();
  }
  wtDraw() {
    const c = this.contentEl;
    c.empty();
    c.createEl('h2', { cls: 'wt-zoom-title', text: 'Khôi phục bản sao lưu' });
    c.createEl('p', { cls: 'wt-d-hint', text: this.wtFile.path });
    const items = (this.wtItems || []).slice(0, 40);
    if (!items.length) {
      c.createEl('p', { cls: 'wt-empty', text: `Chưa có bản sao lưu nào. Plugin sao lưu trước khi ghi file, giữ ${this.wtPlugin.settings.backupDays} ngày.` });
      return;
    }
    const ul = c.createEl('ul', { cls: 'wt-bk-list' });
    for (const it of items) {
      const li = ul.createEl('li', { cls: 'wt-bk-row' });
      const d = it.day;
      li.createSpan({ cls: 'wt-bk-when', text: `${+d.slice(8, 10)}/${+d.slice(5, 7)} · ${it.time}` });
      const act = li.createDiv({ cls: 'wt-bk-act' });
      const pv = act.createEl('button', { cls: 'wt-btn wt-btn-quiet wt-bk-view', text: this.wtOpenPrev === it.path ? 'Ẩn' : 'Xem' });
      pv.onclick = async () => {
        if (this.wtOpenPrev === it.path) { this.wtOpenPrev = null; this.wtDraw(); return; }
        this.wtOpenPrev = it.path;
        this.wtPrevText = await this.wtPlugin.backup.read(it);
        this.wtDraw();
      };
      const rs = act.createEl('button', { cls: 'wt-btn wt-btn-primary wt-bk-restore', text: 'Khôi phục' });
      rs.onclick = async () => { await this.wtPlugin.restoreBackup(this.wtFile, it); this.close(); };
      if (this.wtOpenPrev === it.path) li.createEl('pre', { cls: 'wt-bk-pre', text: String(this.wtPrevText || '').slice(0, 4000) });
    }
  }
  onClose() { this.contentEl.empty(); }
}

/* Trình duyệt sao lưu: chọn file → bản theo ngày → xem trước diff → khôi phục. */
class WashiBackupBrowser extends Modal {
  constructor(plugin) {
    super(plugin.app);
    this.wtPlugin = plugin;
    this.wtFiles = [];
    this.wtFile = null;
    this.wtEntry = null;
    this.wtDiff = null;
    this.wtBusy = false;
  }
  async onOpen() {
    this.modalEl.addClass('wt');
    this.modalEl.addClass('wt-bkb');
    this.modalEl.toggleClass('wt-dark', !!(this.wtPlugin.isDark && this.wtPlugin.isDark()));
    this.wtFiles = await this.wtPlugin.backup.listAll();
    this.wtDraw();
  }
  wtDraw() {
    const c = this.contentEl;
    c.empty();
    c.createEl('h2', { cls: 'wt-zoom-title', text: 'Trình duyệt sao lưu' });
    if (!this.wtFiles.length) {
      c.createEl('p', { cls: 'wt-empty', text: `Chưa có bản sao lưu nào. Plugin sao lưu trước khi ghi file, giữ ${this.wtPlugin.settings.backupDays} ngày.` });
      return;
    }
    const files = c.createDiv({ cls: 'wt-bkb-files' });
    for (const f of this.wtFiles) {
      const b = files.createEl('button', { cls: 'wt-btn wt-btn-quiet wt-bkb-file' + (this.wtFile === f.path ? ' is-on' : ''), text: `${f.path} · ${f.items.length}` });
      b.onclick = () => { this.wtFile = f.path; this.wtEntry = null; this.wtDiff = null; this.wtDraw(); };
    }
    if (!this.wtFile) { c.createEl('p', { cls: 'wt-d-hint', text: 'Chọn một file để xem các bản sao lưu.' }); return; }
    const group = this.wtFiles.find((f) => f.path === this.wtFile);
    c.createEl('h3', { cls: 'wt-bkb-title', text: this.wtFile });
    const hasCurrent = this.wtPlugin.app.vault.getAbstractFileByPath(this.wtFile) instanceof TFile;
    if (!hasCurrent) c.createEl('p', { cls: 'wt-d-warn', text: 'File này không còn trong vault nên không khôi phục trực tiếp được.' });
    const ul = c.createEl('ul', { cls: 'wt-bk-list' });
    for (const it of group.items.slice(0, 40)) {
      const li = ul.createEl('li', { cls: 'wt-bk-row wt-bkb-row' });
      const d = it.day;
      li.createSpan({ cls: 'wt-bk-when', text: `${+d.slice(8, 10)}/${+d.slice(5, 7)} · ${it.time}` });
      const act = li.createDiv({ cls: 'wt-bk-act' });
      const pv = act.createEl('button', { cls: 'wt-btn wt-btn-quiet wt-bkb-view', text: 'Xem trước' });
      pv.onclick = async () => {
        if (this.wtBusy) return;
        this.wtBusy = true;
        const oldText = await this.wtPlugin.backup.read(it);
        const f = this.wtPlugin.app.vault.getAbstractFileByPath(this.wtFile);
        const cur = f instanceof TFile ? await this.wtPlugin.app.vault.read(f) : '';
        this.wtEntry = it.path;
        this.wtDiff = diffLines(oldText, cur);
        this.wtBusy = false;
        this.wtDraw();
      };
      const rs = act.createEl('button', { cls: 'wt-btn wt-btn-primary wt-bkb-restore', text: 'Khôi phục', attr: hasCurrent ? {} : { disabled: 'true' } });
      rs.onclick = async () => {
        if (this.wtBusy || !hasCurrent) return;
        this.wtBusy = true;
        const f = this.wtPlugin.app.vault.getAbstractFileByPath(this.wtFile);
        if (!(f instanceof TFile)) { this.wtBusy = false; return; }
        await this.wtPlugin.restoreBackup(f, it);
        this.wtBusy = false;
        this.close();
      };
      if (this.wtEntry === it.path && this.wtDiff) {
        const box = li.createDiv({ cls: 'wt-diff' });
        for (const line of this.wtDiff.slice(0, 300)) {
          const cls = line.type === 'add' ? 'wt-diff-add' : line.type === 'del' ? 'wt-diff-del' : 'wt-diff-same';
          box.createDiv({ cls: `wt-diff-line ${cls}`, text: `${line.type === 'add' ? '+' : line.type === 'del' ? '-' : ' '} ${line.text}` });
        }
      }
    }
  }
  onClose() { this.contentEl.empty(); }
}
