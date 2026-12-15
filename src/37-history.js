/* ================= lịch sử hoàn tác / làm lại ================= */
class WashiHistoryModal extends Modal {
  constructor(view) { super(view.app); this.wtView = view; this.wtBusy = false; }
  onOpen() {
    this.modalEl.addClass('wt');
    this.modalEl.addClass('wt-history-modal');
    this.modalEl.toggleClass('wt-dark', !!(this.wtView.plugin.isDark && this.wtView.plugin.isDark()));
    this.wtDraw();
  }
  wtDraw() {
    const v = this.wtView;
    const j = v.j;
    const c = this.contentEl;
    c.empty();
    c.createEl('h2', { cls: 'wt-zoom-title', text: 'Lịch sử hoàn tác' });
    c.createEl('p', { cls: 'wt-d-hint', text: 'Chọn một thao tác để hoàn tác tới trước thao tác đó. Làm lại được thao tác vừa hoàn tác.' });
    const list = j ? j.history.slice().reverse() : [];
    if (!list.length) c.createEl('p', { cls: 'wt-empty', text: 'Chưa có thao tác nào.' });
    else {
      const ul = c.createEl('ul', { cls: 'wt-hist-list' });
      for (const ch of list) {
        const i = j.history.indexOf(ch);
        const li = ul.createEl('li', { cls: 'wt-hist-row' });
        const at = new Date(ch.at || Date.now());
        li.createSpan({ cls: 'wt-hist-when', text: `${pad(at.getHours())}:${pad(at.getMinutes())}` });
        li.createSpan({ cls: 'wt-hist-label', text: ch.label || 'Thay đổi' });
        const b = li.createEl('button', { cls: 'wt-btn wt-btn-quiet wt-hist-undo', text: 'Hoàn tác tới đây', attr: { type: 'button' } });
        b.onclick = async () => {
          if (this.wtBusy) return;
          this.wtBusy = true;
          await j.undoTo(i);
          if (v.wtReload) await v.wtReload();
          this.wtBusy = false;
          this.wtDraw();
          if (!j.history.length) this.close();
        };
      }
    }
    const foot = c.createDiv({ cls: 'wt-hist-foot' });
    if (j && j.redoStack.length) {
      const rb = foot.createEl('button', { cls: 'wt-btn wt-btn-primary wt-hist-redo', text: 'Làm lại thao tác vừa hoàn tác', attr: { type: 'button' } });
      rb.onclick = async () => {
        if (this.wtBusy) return;
        this.wtBusy = true;
        await j.redo();
        if (v.wtReload) await v.wtReload();
        this.wtBusy = false;
        this.wtDraw();
      };
    }
    const close = foot.createEl('button', { cls: 'wt-btn wt-btn-quiet', text: 'Đóng', attr: { type: 'button' } });
    close.onclick = () => this.close();
  }
  onClose() { this.contentEl.empty(); }
}
