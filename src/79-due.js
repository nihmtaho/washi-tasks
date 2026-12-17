/* ================= danh sách task trễ hạn và hạn hôm nay ================= */
class WashiDueModal extends Modal {
  constructor(view) { super(view.app); this.wtView = view; }
  onOpen() {
    this.modalEl.addClass('wt');
    this.modalEl.addClass('wt-due-modal');
    this.modalEl.toggleClass('wt-dark', !!(this.wtView.plugin && this.wtView.plugin.isDark && this.wtView.plugin.isDark()));
    if (!this.wtScoped) {
      this.wtScoped = true;
      this.modalEl.addEventListener('keydown', (e) => {
        if (e.isComposing || e.key !== 'Escape') return;
        e.preventDefault();
        this.close();
      });
    }
    this.wtDraw();
  }
  wtItems() {
    const v = this.wtView;
    const m = v && v.model;
    if (!m || !m.tasks) return [];
    const rows = [];
    for (const t of m.tasks.values()) {
      const n = v.wtDueOf(t);
      if (n != null && n <= 0) rows.push({ t, n });
    }
    const kof = (t) => String(t.id || t.key || '');
    rows.sort((a, b) => {
      if (a.n !== b.n) return a.n - b.n;
      const ka = kof(a.t);
      const kb = kof(b.t);
      if (ka !== kb) return ka < kb ? -1 : 1;
      const xa = String(a.t.key || '');
      const xb = String(b.t.key || '');
      return xa < xb ? -1 : xa > xb ? 1 : 0;
    });
    return rows.map((x) => x.t);
  }
  wtDraw() {
    const v = this.wtView;
    const items = this.wtItems();
    const c = this.contentEl;
    c.empty();
    c.createEl('h2', { cls: 'wt-zoom-title', text: 'Trễ hạn và hạn hôm nay' });
    c.createEl('p', {
      cls: 'wt-d-hint',
      text: items.length ? `${items.length} việc cần xử lý hạn, trễ lâu nhất ở trên.` : 'Chọn việc trễ hạn hoặc đến hạn hôm nay để mở chi tiết.',
    });
    if (!items.length) {
      c.createEl('p', { cls: 'wt-empty wt-due-empty', text: 'Không có việc trễ hạn hoặc đến hạn hôm nay.' });
    } else {
      const ul = c.createEl('ul', { cls: 'wt-eod-list' });
      for (const t of items) {
        const li = ul.createEl('li');
        const b = li.createEl('button', { cls: 'wt-eod-row wt-eod-item wt-due-row', attr: { type: 'button' } });
        b.dataset.key = t.key;
        b.createSpan({ cls: 'wt-search-label', text: `${t.id || ''} ${t.title || ''}`.trim() || 'Việc chưa có tên' });
        const meta = b.createSpan({ cls: 'wt-meta' });
        const dt = dueText(t.due);
        if (dt) meta.createSpan({ cls: 'wt-due' + (dt.late ? ' is-late' : ''), text: dt.text });
        const m = v.model;
        const laneKey = m ? (laneOf(m, t.key) || (m.now.includes(t.key) ? 'now' : m.today.includes(t.key) ? 'today' : null)) : null;
        if (LANE_NAME[laneKey]) meta.createSpan({ cls: 'wt-due-lane', text: LANE_NAME[laneKey] });
        if (t.urgent) meta.createSpan({ cls: 'wt-urgent', text: 'gấp' });
        b.onclick = () => this.wtPick(t.key);
      }
    }
    const foot = c.createDiv({ cls: 'wt-eod-foot' });
    const close = foot.createEl('button', { cls: 'wt-btn wt-btn-quiet wt-due-close', text: 'Đóng' });
    close.onclick = () => this.close();
  }
  wtPick(key) {
    const v = this.wtView;
    const m = v && v.model;
    const t = m && m.tasks ? m.tasks.get(key) : null;
    this.close();
    if (t) v.wtOpenDetail(t);
  }
  onClose() {
    this.contentEl.empty();
    if (this.wtView && this.wtView.wtDueModal === this) this.wtView.wtDueModal = null;
  }
}

wtMixin(WashiBoard, {
  wtOpenDueList() {
    if (this.wtDueModal && this.wtDueModal.isOpen) { this.wtDueModal.wtDraw(); return this.wtDueModal; }
    const md = new WashiDueModal(this);
    this.wtDueModal = md;
    md.open();
    return md;
  },
});
