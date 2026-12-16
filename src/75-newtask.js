/* ================= thêm task mới ================= */
/* Hộp thoại thêm task mới: tách token như ghi nhanh, ô riêng ghi đè token tương ứng.
 * Tạo file qua plugin.createTaskFile rồi wtCommit để cả thao tác là một bước Journal. */
class WashiNewTaskModal extends Modal {
  constructor(view) {
    super(view.app);
    this.wtView = view;
    this.wtFields = null;
    this.wtSaving = false;
    this.wtPriorityTouched = false;
  }

  onOpen() {
    this.modalEl.addClass('wt');
    this.modalEl.addClass('wt-newtask-modal');
    this.modalEl.toggleClass('wt-dark', !!(this.wtView.plugin.isDark && this.wtView.plugin.isDark()));
    this.wtSaving = false;
    this.wtPriorityTouched = false;
    this.wtDraw();
  }

  onClose() {
    this.contentEl.empty();
    if (this.wtView && this.wtView.wtNewTaskModal === this) this.wtView.wtNewTaskModal = null;
  }

  wtDraw() {
    const v = this.wtView;
    const c = this.contentEl;
    c.empty();
    c.createEl('h2', { cls: 'wt-zoom-title', text: 'Thêm task mới' });
    c.createEl('p', { cls: 'wt-d-hint', text: 'Enter để tạo, Esc để huỷ. Có thể gõ #tag, !P1, @YYYY-MM-DD hoặc @mai trong tiêu đề.' });

    const makeField = (label, cls, tag, opts = {}) => {
      const row = c.createDiv({ cls: 'wt-newtask-row' });
      const id = `wt-${cls}`;
      row.createEl('label', { cls: 'wt-newtask-label', text: label, attr: { for: id } });
      const attr = Object.assign({ id, 'aria-label': label }, opts.attr || {});
      return row.createEl(tag, Object.assign({}, opts, { cls: `wt-input ${cls}`, attr }));
    };

    const fallbackType = (v.plugin.settings.types && v.plugin.settings.types[0]) || DEFAULTS.types[0];
    const title = makeField('Tiêu đề', 'wt-newtask-title', 'input', {
      type: 'text', attr: { placeholder: 'Tên task, #tag, !P1, @mai', autocomplete: 'off' },
    });
    const type = makeField('Loại', 'wt-newtask-type', 'input', {
      type: 'text', attr: { placeholder: fallbackType, autocomplete: 'off' },
    });
    type.value = fallbackType;
    const priority = makeField('Ưu tiên', 'wt-newtask-priority', 'select');
    for (const p of ['P1', 'P2', 'P3']) priority.createEl('option', { text: p, value: p });
    priority.value = 'P2';
    priority.addEventListener('change', () => { this.wtPriorityTouched = true; });
    const due = makeField('Hạn', 'wt-newtask-due', 'input', {
      type: 'text', attr: { placeholder: 'YYYY-MM-DD, MM-DD, @mai', autocomplete: 'off' },
    });
    const tags = makeField('Tag', 'wt-newtask-tags', 'input', {
      type: 'text', attr: { placeholder: 'tag1, tag2 hoặc #tag1 #tag2', autocomplete: 'off' },
    });

    const foot = c.createDiv({ cls: 'wt-newtask-actions' });
    const submit = foot.createEl('button', { cls: 'wt-btn wt-btn-primary wt-newtask-submit', text: 'Tạo task', attr: { type: 'button' } });
    submit.onclick = () => this.wtSubmit();
    const cancel = foot.createEl('button', { cls: 'wt-btn wt-btn-quiet wt-newtask-cancel', text: 'Huỷ', attr: { type: 'button' } });
    cancel.onclick = () => this.close();

    this.wtFields = { title, type, priority, due, tags, submit, cancel };
    const bindKeys = (el) => {
      el.addEventListener('keydown', (e) => {
        if (e.isComposing) return;
        if (e.key === 'Escape') {
          e.preventDefault();
          this.close();
        } else if (e.key === 'Enter') {
          e.preventDefault();
          this.wtSubmit();
        }
      });
    };
    for (const el of [title, type, priority, due, tags]) bindKeys(el);
    title.focus();
  }

  async wtSubmit() {
    if (this.wtSaving) return;
    const v = this.wtView;
    const f = this.wtFields;
    if (!v || !f || !v.file || !v.model) return;
    const rawTitle = String(f.title.value || '');
    if (!rawTitle.trim()) {
      new Notice('Nhập tiêu đề task.');
      return;
    }
    const tok = parseCaptureTokens(rawTitle);
    const title = clean(tok.title);
    if (!title) {
      new Notice('Nhập tiêu đề task.');
      return;
    }

    const fallbackType = (v.plugin.settings.types && v.plugin.settings.types[0]) || DEFAULTS.types[0];
    const type = clean(String(f.type.value || '').trim()) || fallbackType;

    let priority = 'P2';
    const selected = String(f.priority.value || 'P2').toUpperCase();
    const picked = /^P[123]$/.test(selected) ? selected : 'P2';
    if (this.wtPriorityTouched) priority = picked;
    else if (tok.priority) priority = tok.priority;
    else priority = picked;

    const validIso = (s) => {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
      const d = new Date(`${s}T00:00:00`);
      return !isNaN(d) && ymd(d) === s;
    };
    let due = tok.due || '';
    const dueRaw = String(f.due.value || '').trim();
    if (dueRaw) {
      if (/^@?(mai|tomorrow)$/i.test(dueRaw)) {
        const d = new Date();
        d.setDate(d.getDate() + 1);
        due = ymd(d);
      } else {
        const iso = fromShort(dueRaw);
        if (!validIso(iso)) {
          new Notice('Hạn không hợp lệ. Nhập YYYY-MM-DD, MM-DD, @mai/@tomorrow hoặc để trống.');
          return;
        }
        due = iso;
      }
    }

    const tags = [];
    const addTag = (x) => {
      const t = String(x || '').replace(/^#/, '').trim();
      if (t && !tags.includes(t)) tags.push(t);
    };
    const tagsRaw = String(f.tags.value || '').trim();
    if (tagsRaw) tagsRaw.split(/[,\s]+/).forEach(addTag);
    else (tok.tags || []).forEach(addTag);

    this.wtSaving = true;
    if (f.submit) f.submit.disabled = true;
    try {
      const file = await v.plugin.createTaskFile(title, v.model);
      await v.app.fileManager.processFrontMatter(file, (o) => {
        o.type = type;
        o.priority = priority;
        o.due = due;
        if (tags.length) o.tags = tags;
      });
      const match = String(file.basename || '').match(/^TASK-\d+/i);
      const id = match ? match[0].toUpperCase() : String(file.basename || '').toUpperCase();
      const path = relPath(dirOf(v.file.path), file.path);
      await v.wtCommit((m) => {
        m.tasks.set(id, { key: id, id, title, path, urgent: priority === 'P1', due, waiting: '' });
        m.lanes.todo.unshift(id);
      }, null, `Đã tạo ${id}.`);
      if (v.wtRetry) {
        this.wtSaving = false;
        if (f.submit) f.submit.disabled = false;
        new Notice('Đã tạo file task nhưng chưa ghi được bảng. Bấm Thử lại trong thông báo.');
        this.close();
        return;
      }
      this.wtSaving = false;
      if (f.submit) f.submit.disabled = false;
      this.close();
    } catch (err) {
      console.error('[washi-tasks]', err);
      this.wtSaving = false;
      if (f.submit) f.submit.disabled = false;
      new Notice(`Không tạo được task: ${err.message}`);
    }
  }
}

wtMixin(WashiBoard, {
  wtOpenNewTask() {
    if (this.wtNewTaskModal && this.wtNewTaskModal.isOpen) return this.wtNewTaskModal;
    if (!this.file || !this.model) {
      new Notice(`Chưa có file ${this.s.managerPath} để thêm task.`);
      return null;
    }
    const md = new WashiNewTaskModal(this);
    this.wtNewTaskModal = md;
    md.open();
    return md;
  },
});
