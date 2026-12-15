/* ================= gom xử lý lệch trạng thái ================= */
class WashiDriftModal extends Modal {
  constructor(view) { super(view.app); this.wtView = view; this.wtDetail = false; }
  onOpen() {
    this.modalEl.addClass('wt');
    this.modalEl.addClass('wt-drift-modal');
    this.modalEl.toggleClass('wt-dark', !!(this.wtView.plugin.isDark && this.wtView.plugin.isDark()));
    this.wtDraw();
  }
  wtDraw() {
    const v = this.wtView;
    const items = v.drift.slice();
    const c = this.contentEl;
    c.empty();
    c.createEl('h2', { cls: 'wt-zoom-title', text: 'Trạng thái khác nhau' });
    c.createEl('p', { cls: 'wt-d-hint', text: `${items.length} file task ghi trạng thái khác bảng. Chọn xử lý cả lượt hoặc xem từng cái.` });
    const act = c.createDiv({ cls: 'wt-drift-act' });
    wtLabelBtn(act, 'file-down', 'Theo file', 'wt-btn wt-btn-primary wt-drift-file', async () => { await v.wtFixDrift(items, 'file'); this.close(); });
    wtLabelBtn(act, 'layout-dashboard', 'Theo bảng', 'wt-btn wt-btn-secondary wt-drift-board', async () => { await v.wtFixDrift(items, 'board'); this.close(); });
    wtLabelBtn(act, 'list', 'Xem từng cái', 'wt-btn wt-btn-quiet wt-drift-toggle', () => { this.wtDetail = !this.wtDetail; this.wtDraw(); });
    if (!this.wtDetail) {
      const ul = c.createEl('ul', { cls: 'wt-drift-list' });
      for (const x of items) ul.createEl('li', { text: `${x.id || 'Một việc'}: file ghi ${LANE_NAME[x.file]}, bảng ghi ${LANE_NAME[x.board]}` });
      return;
    }
    const ul = c.createEl('ul', { cls: 'wt-drift-list wt-drift-detail' });
    for (const x of items) {
      const li = ul.createEl('li', { cls: 'wt-drift-row' });
      li.createSpan({ text: `${x.id || 'Một việc'}: file ghi ${LANE_NAME[x.file]}, bảng ghi ${LANE_NAME[x.board]}` });
      const rowAct = li.createSpan({ cls: 'wt-drift-row-act' });
      wtLabelBtn(rowAct, 'file-down', 'Theo file', 'wt-btn wt-btn-quiet wt-drift-one-file', async () => { await v.wtFixDrift([x], 'file'); this.wtAfterOne(); });
      wtLabelBtn(rowAct, 'layout-dashboard', 'Theo bảng', 'wt-btn wt-btn-quiet wt-drift-one-board', async () => { await v.wtFixDrift([x], 'board'); this.wtAfterOne(); });
    }
  }
  wtAfterOne() {
    if (!this.wtView.drift.length) this.close();
    else this.wtDraw();
  }
  onClose() { this.contentEl.empty(); if (this.wtView.wtDriftModal === this) this.wtView.wtDriftModal = null; }
}

wtMixin(WashiBoard, {
  wtOpenDriftDialog() {
    if (!this.drift.length) return null;
    if (this.wtDriftModal && this.wtDriftModal.isOpen) { this.wtDriftModal.wtDraw(); return this.wtDriftModal; }
    const md = new WashiDriftModal(this);
    this.wtDriftModal = md;
    md.open();
    return md;
  },
});
