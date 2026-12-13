/* ================= hộp hỏi tên chủ đề ================= */
class WashiPrompt extends Modal {
  constructor(app, o) { super(app); this.wtOpt = o; this.wtDone = false; }
  onOpen() {
    const c = this.contentEl;
    c.empty();
    c.createEl('h3', { text: this.wtOpt.title });
    const input = c.createEl('input', { type: 'text', cls: 'wt-input wt-prompt-input', attr: { placeholder: this.wtOpt.placeholder || '' } });
    if (this.wtOpt.value) input.value = this.wtOpt.value;
    this.wtInput = input;
    this.wtNote = c.createDiv({ cls: 'wt-d-hint', text: this.wtOpt.hint || '' });
    if (!this.wtScoped) { this.wtScoped = true; wtScopeSave(this.scope); }
    wtModSave(input, () => this.wtSubmit(false));
    input.addEventListener('keydown', (e) => {
      if (e.isComposing || e.wtDone || e.key !== 'Enter') return;
      e.preventDefault();
      this.wtSubmit(!!(e.shiftKey && this.wtOpt.multi));
    });
    input.focus();
  }
  wtSubmit(stay) {
    const v = this.wtInput.value.trim();
    if (!v) { new Notice(this.wtOpt.emptyMsg || 'Hãy gõ một tên trước khi tạo.'); return; }
    if (stay) {
      this.wtInput.value = '';
      this.wtCount = (this.wtCount || 0) + 1;
      if (this.wtNote) this.wtNote.setText(`Đã ghi ${this.wtCount} dòng. ${this.wtOpt.hint || ''}`);
      this.wtOpt.onSubmit(v);
      return;
    }
    this.wtDone = true;
    this.close();
    this.wtOpt.onSubmit(v);
  }
}

/* Tên chủ đề thành tên thư mục: bỏ dấu, chữ thường, gạch nối. Giữ nguyên chữ Nhật. */
function topicSlug(name) {
  return foldVi(name).replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-+|-+$/g, '');
}

const BRAINSTORM_FALLBACK = '---\ntype: brainstorm\nstatus: Ý tưởng\ndomain:\ntasks: []\ntags: []\ncreated: {{date:YYYY-MM-DD}}\n---\n\n# {{title}}\n\n⬅️ [Task Manager](../../tasks/task-manager.md)\n\n## 🎯 Mục tiêu\n\n## 🧭 Bối cảnh / Cần gì\n\n## 💡 Ý tưởng\n- \n\n## ❓ Câu hỏi mở\n- \n\n## ✅ Quyết định\n\n## ➡️ Bước tiếp theo\n- [ ] \n\n> [!note]- 📎 Tham khảo (PRD, mockup, link)\n> - \n\n> [!note]- 🗂️ Giai đoạn (Phase 1/2/3 nếu cần)\n> - Phase 1:\n';

/* ================= cài đặt ================= */
class WashiSettings extends PluginSettingTab {
  constructor(app, plugin) { super(app, plugin); this.plugin = plugin; }
  display() {
    const { containerEl } = this;
    containerEl.empty();
    const head = containerEl.createEl('h2', { text: 'Washi Tasks' });
    head.createSpan({ cls: 'wt-version-inline', text: ` v${(this.plugin.manifest && this.plugin.manifest.version) || ''}` });
    const text = (name, desc, key) => new Setting(containerEl).setName(name).setDesc(desc)
      .addText((t) => t.setValue(this.plugin.settings[key]).onChange(async (v) => {
        this.plugin.settings[key] = v.trim() || DEFAULTS[key];
        await this.plugin.saveSettings();
      }));
    text('File quản lý task', 'Bảng đọc và ghi vào file này.', 'managerPath');
    text('Thư mục task', 'Nơi tạo các file TASK-xxx.md mới.', 'tasksFolder');
    text('Template task', 'File mẫu dùng khi tạo task mới.', 'templatePath');
    new Setting(containerEl).setName('Lưu trữ task đã xong')
      .setDesc('Khi đóng dấu xong, chuyển file task vào thư mục lưu trữ. Mở lại thì chuyển về.')
      .addToggle((t) => t.setValue(this.plugin.settings.archiveOnDone).onChange(async (v) => {
        this.plugin.settings.archiveOnDone = v;
        await this.plugin.saveSettings();
      }));
    text('Thư mục lưu trữ', 'Nơi chứa file task đã xong.', 'archiveFolder');
    text('Thư mục brainstorming', 'Lệnh "Tạo brainstorming mới" tạo thư mục chủ đề ở đây, mỗi chủ đề một file brainstorming.md.', 'brainstormFolder');
    text('Thư mục fusen', 'Mỗi fusen là một file .md trong thư mục này (tự tạo nếu chưa có).', 'stickyFolder');
    new Setting(containerEl).setName('Vị trí fusen')
      .setDesc('Panel fusen nằm cạnh bảng chính. Phím tắt s để mở hoặc ẩn.')
      .addDropdown((d) => d.addOptions({ right: 'Bên phải', left: 'Bên trái', hidden: 'Ẩn' })
        .setValue(this.plugin.settings.stickySide).onChange(async (v) => {
          this.plugin.settings.stickySide = v;
          if (v !== 'hidden') this.plugin.settings.stickyOpen = true;
          await this.plugin.saveSettings();
          this.plugin.refreshViews();
        }));
    new Setting(containerEl).setName('Danh sách loại task')
      .setDesc('Gợi ý cho ô "loại" trong chi tiết task, cách nhau bằng dấu phẩy. Loại đang có trong file task cũng được gợi ý, và bạn gõ loại mới tuỳ ý. Loại đầu tiên dùng cho task mới.')
      .addText((t) => t.setValue((this.plugin.settings.types || []).join(', ')).onChange(async (v) => {
        const list = parseTypeList(v);
        this.plugin.settings.types = list.length ? list : DEFAULTS.types.slice();
        await this.plugin.saveSettings();
      }));
    new Setting(containerEl).setName('Giữ việc đã xong trên bảng')
      .setDesc('Số ngày. Việc xong lâu hơn được chuyển sang done-log.md khi bắt đầu ngày mới.')
      .addText((t) => t.setValue(String(this.plugin.settings.doneKeepDays)).onChange(async (v) => {
        const n = parseInt(v, 10);
        this.plugin.settings.doneKeepDays = Number.isFinite(n) && n >= 0 ? n : DEFAULTS.doneKeepDays;
        await this.plugin.saveSettings();
      }));
    new Setting(containerEl).setName('Sức trong ngày')
      .setDesc('Số bước bạn thường làm được trong một ngày. Khi Làm ngay + Hôm nay còn nhiều bước hơn, bảng nhắc nhẹ. 0 để tắt.')
      .addText((t) => t.setValue(String(this.plugin.settings.dayCapacity)).onChange(async (v) => {
        const n = parseInt(v, 10);
        this.plugin.settings.dayCapacity = Number.isFinite(n) && n >= 0 ? n : DEFAULTS.dayCapacity;
        await this.plugin.saveSettings();
        this.plugin.refreshViews();
      }));
    new Setting(containerEl).setName('Sao lưu tự động')
      .setDesc('Số ngày giữ bản sao lưu. Trước khi ghi một file, plugin chép bản cũ vào thư mục sao lưu (mỗi file nhiều nhất một bản mỗi 5 phút). 0 để tắt. Khôi phục bằng lệnh "Khôi phục file đang mở từ bản sao lưu".')
      .addText((t) => t.setValue(String(this.plugin.settings.backupDays)).onChange(async (v) => {
        const n = parseInt(v, 10);
        this.plugin.settings.backupDays = Number.isFinite(n) && n >= 0 ? n : DEFAULTS.backupDays;
        await this.plugin.saveSettings();
      }));
    text('Thư mục sao lưu', 'Thư mục bắt đầu bằng dấu chấm sẽ ẩn khỏi danh sách file của Obsidian.', 'backupFolder');
    new Setting(containerEl).setName('Giao diện')
      .setDesc('Tự động theo theme của Obsidian, hoặc luôn sáng, luôn tối.')
      .addDropdown((d) => d.addOptions({ auto: 'Theo Obsidian', light: 'Giấy washi (sáng)', dark: 'Mực đêm (tối)' })
        .setValue(this.plugin.settings.theme).onChange(async (v) => {
          this.plugin.settings.theme = v;
          await this.plugin.saveSettings();
          this.plugin.refreshViews();
        }));
  }
}

/* ================= plugin ================= */
module.exports = class WashiTasks extends Plugin {
  async onload() {
    this.settings = Object.assign({}, DEFAULTS, await this.loadData());
    delete this.settings.focusId;
    // 0.10.0: phím s từng ghi 'hidden' vào cài đặt và làm panel biến mất sau khi tải lại
    if (!this.settings.stickyMig) {
      if (this.settings.stickySide === 'hidden') this.settings.stickySide = 'right';
      this.settings.stickyMig = true;
      await this.saveSettings();
    }
    this.backup = new Backup(this);
    this.backup.prune().catch(() => {});
    this.j = new Journal(this);
    this.registerView(VIEW_TYPE, (leaf) => new WashiBoard(leaf, this));
    this.addRibbonIcon('stamp', 'Mở bảng task hôm nay', () => this.activate());
    this.addCommand({ id: 'open-dashboard', name: 'Mở bảng task hôm nay', callback: () => this.activate() });
    this.addCommand({
      id: 'new-task', name: 'Thêm task mới vào Chờ làm', callback: async () => {
        const view = await this.activate();
        if (view) { view.addingTask = true; view.refocus = '.wt-newtask'; view.wtRender(); }
      },
    });
    this.addRibbonIcon('inbox', 'Ghi nhanh vào Inbox', () => this.openCapture());
    this.addCommand({ id: 'capture-inbox', name: 'Ghi nhanh vào Inbox (ở bất kỳ đâu)', callback: () => this.openCapture() });
    this.addCommand({
      id: 'capture-selection', name: 'Ghi đoạn đang chọn vào Inbox',
      editorCallback: (editor, ctx) => {
        const sel = String((editor && editor.getSelection && editor.getSelection()) || '').replace(/\s*\n\s*/g, ' ').trim();
        const f = ctx && ctx.file;
        const link = f ? ` ([[${f.basename}]])` : '';
        if (sel) this.captureInbox(sel + link);
        else this.openCapture(link.trim());
      },
    });
    this.addCommand({
      id: 'toggle-focus', name: 'Bật/tắt chế độ tập trung', callback: async () => {
        const view = await this.activate();
        if (view) view.wtSetZen(!view.wtZen);
      },
    });
    this.addCommand({ id: 'undo', name: 'Hoàn tác thao tác vừa rồi', callback: () => this.j.undo() });
    this.addCommand({ id: 'init-vault', name: 'Khởi tạo Washi Tasks (tạo file mẫu còn thiếu)', callback: () => this.initVault() });
    this.addCommand({
      id: 'close-day', name: 'Kết thúc ngày (60 giây)', callback: async () => {
        const view = await this.activate();
        if (view) view.wtOpenEod();
      },
    });
    this.addCommand({
      id: 'restore-backup', name: 'Khôi phục file đang mở từ bản sao lưu', callback: () => {
        const ws = this.app.workspace;
        const f = (ws.getActiveFile && ws.getActiveFile()) || this.app.vault.getAbstractFileByPath(normalizePath(this.settings.managerPath));
        if (!(f instanceof TFile)) { new Notice('Mở một file trước, rồi chạy lại lệnh này.'); return; }
        this.openBackups(f);
      },
    });
    this.addCommand({
      id: 'clean-done', name: 'Dọn mục Đã xong (chuyển việc cũ sang done-log.md)', callback: async () => {
        const view = await this.activate();
        if (!view || !view.model) return;
        const n = await view.wtMoveOldDone(oldDone(view.model.done, this.settings.doneKeepDays), true);
        if (!n) new Notice(`Không có việc nào xong quá ${this.settings.doneKeepDays} ngày.`);
      },
    });
    this.addCommand({
      id: 'new-day', name: 'Bắt đầu ngày mới', callback: async () => {
        const view = await this.activate();
        if (!view || !view.model) return;
        view.newDayLater = false;
        view.keep = new Set(view.model.today);
        if (this.settings.lastDay === today()) this.settings.lastDay = ymd(new Date(Date.now() - 86400000));
        view.wtRender();
      },
    });
    this.addCommand({ id: 'archive-done', name: 'Chuyển các task đã xong vào lưu trữ', callback: () => this.archiveAllDone() });
    this.addCommand({
      id: 'new-brainstorm', name: 'Tạo brainstorming mới', callback: () => new WashiPrompt(this.app, {
        title: 'Tạo brainstorming mới', placeholder: 'Tên chủ đề, vd: Ứng dụng học kanji',
        hint: 'Enter để tạo. Ghi chú nằm trong thư mục riêng của chủ đề.',
        onSubmit: (name) => this.createBrainstorm(name),
      }).open(),
    });
    this.addSettingTab(new WashiSettings(this.app, this));
  }

  /* Tạo <brainstormFolder>/<slug>/brainstorming.md từ _templates/brainstorming.md rồi mở. Không bao giờ ghi đè note có sẵn. */
  async createBrainstorm(name) {
    try {
      const slug = topicSlug(name);
      if (!slug) { new Notice('Tên chủ đề cần có ít nhất một chữ cái hoặc chữ số.'); return null; }
      const v = this.app.vault;
      const dir = `${normalizePath(this.settings.brainstormFolder || DEFAULTS.brainstormFolder)}/${slug}`;
      const path = `${dir}/brainstorming.md`;
      let file = v.getAbstractFileByPath(path);
      if (file instanceof TFile) {
        new Notice(`Đã có ${path}, mở lại thay vì tạo mới.`);
      } else {
        const tplDir = dirOf(normalizePath(this.settings.templatePath)) || '_templates';
        const tpl = v.getAbstractFileByPath(`${tplDir}/brainstorming.md`);
        const src = tpl instanceof TFile ? await v.read(tpl) : BRAINSTORM_FALLBACK;
        const back = relPath(dir, normalizePath(this.settings.managerPath));
        const content = src
          .replace(/\{\{date(?::[^}]*)?\}\}/g, today())
          .replace(/\{\{title\}\}/g, name.trim())
          .replace(/^(⬅️\s*\[[^\]]*\]\()[^)]*(\))/m, `$1${back}$2`);
        if (this.j) { await this.j.ensureFolder(dir); this.j.mark(path); }
        else if (!v.getAbstractFileByPath(dir)) await v.createFolder(dir);
        file = await v.create(path, content);
        if (this.j) this.j.created(path);
      }
      await this.app.workspace.getLeaf('tab').openFile(file);
      return file;
    } catch (err) {
      console.error('[washi-tasks]', err);
      new Notice(`Không tạo được brainstorming: ${err.message}`);
      return null;
    }
  }

  openCapture(value) {
    new WashiPrompt(this.app, {
      title: 'Ghi nhanh vào Inbox', value: value || '',
      placeholder: 'Đang nghĩ gì? Ghi ra cho khỏi quên.',
      hint: 'Enter để lưu và đóng. Shift+Enter để lưu rồi ghi tiếp.',
      emptyMsg: 'Chưa có gì để ghi.', multi: true,
      onSubmit: (v) => this.captureInbox(v),
    }).open();
  }

  /* Ghi một dòng vào đầu Inbox của task-manager.md mà không cần mở bảng. */
  async captureInbox(text) {
    const line = String(text || '').replace(/\s*\n\s*/g, ' ').trim();
    if (!line) return false;
    const f = this.app.vault.getAbstractFileByPath(normalizePath(this.settings.managerPath));
    if (!(f instanceof TFile)) { new Notice(`Không thấy ${this.settings.managerPath}.`); return false; }
    try {
      if (this.j) { this.j.label('Đã ghi vào Inbox.'); await this.j.snap(f); }
      await this.app.vault.process(f, (s) => { const m = parseManager(s); m.inbox.unshift(line); return serializeManager(s, m); });
      return true;
    } catch (err) {
      console.error('[washi-tasks]', err);
      new Notice(`Không ghi được vào Inbox: ${err.message}`);
      return false;
    }
  }

  async saveSettings() { await this.saveData(this.settings); }

  isDark() {
    const t = this.settings.theme;
    if (t === 'dark') return true;
    if (t === 'light') return false;
    return !!(document.body && document.body.hasClass && document.body.hasClass('theme-dark'));
  }

  openBackups(file) {
    const md = new WashiBackupModal(this, file);
    md.open();
    return md;
  }

  async restoreBackup(file, entry) {
    const content = await this.backup.read(entry);
    this.j.label(`Đã khôi phục ${file.name || file.path} về bản ${entry.time} ngày ${+entry.day.slice(8, 10)}/${+entry.day.slice(5, 7)}.`);
    await this.j.snap(file);
    await this.app.vault.modify(file, content);
    this.refreshViews();
    return true;
  }

  /* Tạo file mẫu còn thiếu (task-manager.md, mẫu task, mẫu brainstorming). Không ghi đè file có sẵn. */
  async initVault() {
    const v = this.app.vault;
    const made = [];
    const kept = [];
    try {
      this.j.label('Đã tạo file mẫu Washi Tasks.');
      for (const [path, text] of starterFiles(this.settings)) {
        if (v.getAbstractFileByPath(path)) { kept.push(path); continue; }
        await this.j.ensureFolder(dirOf(path));
        this.j.mark(path);
        await v.create(path, text);
        this.j.created(path);
        made.push(path);
      }
      for (const dir of [this.settings.tasksFolder]) {
        const d = normalizePath(dir);
        if (d && !v.getAbstractFileByPath(d)) await this.j.ensureFolder(d);
      }
    } catch (err) {
      console.error('[washi-tasks]', err);
      new Notice(`Không tạo được file mẫu: ${err.message}`);
    }
    new Notice(made.length
      ? `Đã tạo ${made.length} file: ${made.join(', ')}.${kept.length ? ` Giữ nguyên ${kept.length} file có sẵn.` : ''}`
      : 'Đủ file rồi, không tạo gì thêm.');
    this.refreshViews();
    return { made, kept };
  }

  refreshViews() {
    const ws = this.app.workspace;
    if (!ws || !ws.getLeavesOfType) return;
    for (const leaf of ws.getLeavesOfType(VIEW_TYPE)) if (leaf.view instanceof WashiBoard) leaf.view.wtReload();
  }

  /* Thêm các dòng vào một mục của file nhật ký (tạo file nếu chưa có). */
  async appendLog(path, title, heading, lines) {
    path = normalizePath(path);
    const v = this.app.vault;
    const f = v.getAbstractFileByPath(path);
    if (f instanceof TFile) {
      if (this.j) await this.j.snap(f);
      await v.process(f, (text) => insertLogSection(text, heading, lines));
      return f;
    }
    const nf = await v.create(path, insertLogSection(`# ${title}\n`, heading, lines));
    if (this.j) this.j.created(path);
    return nf;
  }

  /* Chuyển file task (Obsidian tự sửa link trỏ tới nó nếu bật "Automatically update internal links"). */
  async moveTaskFile(f, destFolder) {
    destFolder = normalizePath(destFolder);
    const dest = `${destFolder}/${f.name}`;
    if (f.path === dest) return f;
    if (this.app.vault.getAbstractFileByPath(dest)) { new Notice(`Đã có ${dest}, không chuyển ${f.name}.`); return null; }
    if (!this.app.vault.getAbstractFileByPath(destFolder)) await this.app.vault.createFolder(destFolder);
    const oldDir = dirOf(f.path);
    const oldPath = f.path;
    if (this.j) await this.j.snap(f);
    await this.app.fileManager.renameFile(f, dest);
    if (this.j) this.j.moved(oldPath, dest);
    await fixRelLinks(this.app, f, oldDir);
    return f;
  }

  /* Chuyển mọi task status: Done còn nằm ngoài lưu trữ, và sửa link trong task-manager.md. */
  async archiveAllDone() {
    const folder = normalizePath(this.settings.tasksFolder);
    const arch = normalizePath(this.settings.archiveFolder);
    const mgr = this.app.vault.getAbstractFileByPath(normalizePath(this.settings.managerPath));
    const moved = [];
    for (const f of this.app.vault.getMarkdownFiles()) {
      if (!f.path.startsWith(folder + '/') || f.path.startsWith(arch + '/') || !/^TASK-\d+/i.test(f.basename)) continue;
      const fm = (this.app.metadataCache.getFileCache(f) || {}).frontmatter || {};
      if (String(fm.status || '').trim().toLowerCase() !== 'done') continue;
      const old = f.path;
      if (await this.moveTaskFile(f, arch)) moved.push([old, f.path]);
    }
    if (moved.length && mgr instanceof TFile) {
      const dir = dirOf(mgr.path);
      if (this.j) { this.j.label(`Đã chuyển ${moved.length} task vào lưu trữ.`); await this.j.snap(mgr); }
      await this.app.vault.process(mgr, (text) => {
        for (const [a, b] of moved) text = text.split(`](${relPath(dir, a)})`).join(`](${relPath(dir, b)})`);
        return text;
      });
    }
    if (!moved.length) new Notice('Không còn task đã xong nào nằm ngoài lưu trữ.');
  }

  async activate() {
    const existing = this.app.workspace.getLeavesOfType(VIEW_TYPE)[0];
    const leaf = existing || this.app.workspace.getLeaf('tab');
    if (!existing) await leaf.setViewState({ type: VIEW_TYPE, active: true });
    this.app.workspace.revealLeaf(leaf);
    return leaf.view instanceof WashiBoard ? leaf.view : null;
  }

  nextTaskId(model) {
    const folder = normalizePath(this.settings.tasksFolder);
    let max = 0;
    const bump = (s) => { const m = String(s || '').match(/^TASK-(\d+)/i); if (m) max = Math.max(max, +m[1]); };
    for (const f of this.app.vault.getMarkdownFiles()) if (f.path.startsWith(folder + '/')) bump(f.basename);
    if (model) { for (const t of model.tasks.values()) bump(t.id); for (const d of model.done) bump(d.id); }
    return `TASK-${String(max + 1).padStart(3, '0')}`;
  }

  async createTaskFile(title, model) {
    const folder = normalizePath(this.settings.tasksFolder);
    if (!this.app.vault.getAbstractFileByPath(folder)) await this.app.vault.createFolder(folder);
    const id = this.nextTaskId(model);

    const type = (this.settings.types && this.settings.types[0]) || DEFAULTS.types[0];
    const tpl = this.app.vault.getAbstractFileByPath(normalizePath(this.settings.templatePath));
    let content;
    {
      const raw = tpl instanceof TFile ? await this.app.vault.read(tpl) : starterTask(Object.assign({}, this.settings, { types: [type] }));
      content = raw
        .replace(/TASK-XXX/g, id)
        .replace(/\{\{date(?::[^}]*)?\}\}/g, today())
        .replace(/^(#\s+TASK-\d+\s*[–—-]\s*).*$/m, `$1${title}`);
    }
    const file = await this.app.vault.create(`${folder}/${id}.md`, content);
    if (this.j) this.j.created(file.path);
    return file;
  }
};
