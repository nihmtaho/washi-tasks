/* ================= sao lưu tự động ================= */
/* Trước khi plugin ghi đè, chuyển hay xoá một file, bản cũ được chép vào
 * .washi/backup/YYYY-MM-DD/HHmmss-<đường dẫn, / thành __>. Mỗi file nhiều nhất một bản mỗi 5 phút
 * (nhật ký hoàn tác lo các thay đổi gần hơn). Thư mục ngày cũ hơn backupDays ngày bị xoá. */
const BACKUP_GAP = 5 * 60 * 1000;
const RE_BACKUP_DAY = /^\d{4}-\d{2}-\d{2}$/;
const backupFlat = (path) => String(path).replace(/\//g, '__');

class Backup {
  constructor(plugin) { this.p = plugin; this.last = new Map(); this.pruned = ''; }
  get fs() { return this.p.app.vault.adapter || null; }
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
      await this.prune();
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
    return n;
  }

  /* Các bản sao lưu của một file, mới nhất trước. */
  async list(path) {
    if (!this.fs || !(await this.fs.exists(this.root))) return [];
    const flat = backupFlat(path);
    const out = [];
    for (const dir of (await this.fs.list(this.root)).folders) {
      const day = dir.split('/').pop();
      if (!RE_BACKUP_DAY.test(day)) continue;
      for (const f of (await this.fs.list(dir)).files) {
        const m = f.split('/').pop().match(/^(\d{6})-(.+)$/);
        if (m && m[2] === flat) out.push({ path: f, day, time: `${m[1].slice(0, 2)}:${m[1].slice(2, 4)}:${m[1].slice(4)}` });
      }
    }
    return out.sort((a, b) => `${b.day} ${b.time}`.localeCompare(`${a.day} ${a.time}`));
  }

  read(entry) { return this.fs.read(entry.path); }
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
