/* ================= hộp sửa lớn ================= */
/* Hộp sửa lớn giữa màn hình (nền mờ). Ctrl+Enter: lưu. Esc / Ctrl+Shift+E: quay lại ô nhỏ, giữ chữ. */
class WashiZoom extends Modal {
  constructor(app, o) { super(app); this.wtOpt = o; this.wtSaved = false; this.wtInput = null; }
  onOpen() {
    const o = this.wtOpt;
    if (this.containerEl && this.containerEl.addClass) this.containerEl.addClass('wt-zoom-wrap');
    this.modalEl.addClass('wt');
    this.modalEl.addClass('wt-zoom');
    this.modalEl.toggleClass('wt-dark', !!o.dark);
    if (!this.wtScoped) { this.wtScoped = true; wtScopeSave(this.scope); }
    const c = this.contentEl;
    c.empty();
    const head = c.createDiv({ cls: 'wt-zoom-head' });
    head.createEl('h2', { cls: 'wt-zoom-title', text: o.title || 'Sửa' });
    head.createSpan({ cls: 'wt-d-hint', text: 'Ctrl+Enter để lưu. Esc để quay lại, chữ vẫn giữ.' });
    const ta = c.createEl('textarea', { cls: 'wt-input wt-zoom-input', attr: { spellcheck: 'false', placeholder: o.placeholder || '' } });
    ta.value = o.value || '';
    this.wtInput = ta;
    if (o.suggest) o.suggest(ta);
    wtModSave(ta, () => { this.wtSaved = true; this.close(); });
    ta.addEventListener('keydown', (e) => {
      if (e.isComposing || !(e.ctrlKey || e.metaKey) || !e.shiftKey || String(e.key).toLowerCase() !== 'e') return;
      e.preventDefault();
      this.close();
    });
    ta.focus();
    if (ta.setSelectionRange) ta.setSelectionRange(ta.value.length, ta.value.length);
  }
  onClose() {
    const v = this.wtInput ? this.wtInput.value : this.wtOpt.value;
    this.contentEl.empty();
    if (this.wtOpt.onDone) this.wtOpt.onDone(v, this.wtSaved);
  }
}
