/* ================= helper bảng: giữ focus/cuộn và chữ ký info ================= */
wtMixin(WashiBoard, {
  wtCaptureFocus() {
    const root = this.contentEl;
    const a = document.activeElement;
    const keep = { scroll: root.scrollTop || 0, sel: null, start: null, end: null };
    if (!a || !root.contains || !root.contains(a)) return keep;
    const cls = String(a.className || a.cls || '').split(/\s+/).filter(Boolean);
    const key = a.dataset && a.dataset.key;
    const edit = a.dataset && a.dataset.edit;
    if (a.id) keep.sel = `#${a.id}`;
    else if (key && edit) keep.sel = `[data-key="${key}"][data-edit="${edit}"]`;
    else if (key) keep.sel = `[data-key="${key}"]`;
    else {
      const preferred = ['wt-inbox-input', 'wt-zen-input', 'wt-newtask', 'wt-step-new', 'wt-inline', 'wt-search-input'];
      const c = preferred.find((x) => cls.includes(x)) || cls.find((x) => x.startsWith('wt-input')) || cls.find((x) => x.startsWith('wt-'));
      if (c) keep.sel = `.${c}`;
    }
    if (typeof a.selectionStart === 'number') { keep.start = a.selectionStart; keep.end = a.selectionEnd; }
    return keep;
  },

  wtRestoreFocus(keep) {
    if (!keep) return;
    const root = this.contentEl;
    if (keep.sel) {
      const el = root.querySelector(keep.sel);
      if (el) {
        if (el.focus) el.focus();
        if (keep.start != null && el.setSelectionRange) {
          try { el.setSelectionRange(keep.start, keep.end == null ? keep.start : keep.end); } catch (e) { /* ô không hỗ trợ chọn */ }
        }
      }
    }
    root.scrollTop = keep.scroll || 0;
  },

  wtInfoSig() {
    const inf = [...this.info.entries()].map(([k, v]) => [k, v.raw, v.steps.map((s) => `${s.done ? 1 : 0}:${s.text}`).join('|'), v.parent, v.tags.join(','), v.type, v.domain, v.repeat]);
    return JSON.stringify([inf, this.drift.map((d) => [d.key, d.id, d.path, d.file, d.board]), this.orphans.map((f) => f.path), this.people.size]);
  },
});
