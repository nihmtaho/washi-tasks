/* ================= Hộp chi tiết: panel phải (Liên kết + Nhật ký gập/mở, dòng thời gian Nhật ký) ================= */
wtMixin(TaskModal, {
  /* ---------- panel phải: Liên kết + Nhật ký, mỗi mục gập/mở được ---------- */
  wtFolds() {
    const s = this.wtView.s;
    if (!s.detailFolds || typeof s.detailFolds !== 'object') s.detailFolds = { links: true, log: true };
    return s.detailFolds;
  },

  wtToggleFold(key) {
    const f = this.wtFolds();
    f[key] = !f[key];
    if (this.wtView.plugin && this.wtView.plugin.saveSettings) this.wtView.plugin.saveSettings();
    this.wtRefocus = `.wt-d-fold-${key} .wt-d-fold-btn`;
    this.wtDraw();
  },

  /* Một mục gập: nút tiêu đề (mũi tên + tên + số đếm), nút phụ bên phải, thân bên dưới. */
  wtDrawFold(side, key, o) {
    const f = this.wtFolds();
    const open = f[key] !== false || this.wtEditing === key || (key === 'log' && this.wtLogEdit != null);
    const fold = side.createEl('section', { cls: `wt-d-fold wt-d-fold-${key}` + (open ? ' is-open' : ' is-closed') });
    const head = fold.createDiv({ cls: 'wt-d-fold-head' });
    const bodyId = `wt-fold-${key}-${++wtTipSeq}`;
    const btn = head.createEl('button', { cls: 'wt-d-fold-btn', attr: { type: 'button', 'aria-expanded': String(open), 'aria-controls': bodyId } });
    wtIcon(btn.createSpan({ cls: 'wt-d-fold-chev', attr: { 'aria-hidden': 'true' } }), 'chevron-right', 'chevron-right');
    if (o.mark) btn.createSpan({ cls: 'wt-gh-mark', text: o.mark, attr: { 'aria-hidden': 'true' } });
    btn.createEl('h2', { cls: 'wt-d-fold-title', text: o.label });
    if (o.count) btn.createSpan({ cls: 'wt-count', text: o.count });
    btn.onclick = () => this.wtToggleFold(key);
    if (o.tool && open) o.tool(head);
    const body = fold.createDiv({ cls: 'wt-d-fold-body', attr: { id: bodyId } });
    if (!open) { body.setAttr('hidden', ''); return fold; }
    o.fill(body);
    return fold;
  },

  wtDrawSide(side, logTop) {
    const f = this.wtFolds();
    const spec = TASK_CALLOUTS.find((x) => x.key === SIDE_CO);
    const p = parseLog(this.wtBodies.log);
    const n = p.entries.filter((e) => e.text).length + (p.pre.length ? 1 : 0);
    const dOpen = f[SIDE_CO] !== false || this.wtEditing === SIDE_CO;
    const lOpen = f.log !== false || this.wtLogEdit != null;
    side.addClass(dOpen && lOpen ? 'is-both' : dOpen ? 'is-side-only' : lOpen ? 'is-log-only' : 'is-none');
    this.wtDrawFold(side, SIDE_CO, {
      label: spec.label,
      tool: this.wtEditing === SIDE_CO ? null : (h) => this.wtRawBtn(h, spec),
      fill: (b) => {
        const sec = b.createDiv({ cls: `wt-d-co wt-d-co-${SIDE_CO}` });
        const body = this.wtBodies[SIDE_CO] || '';
        if (this.wtEditing === SIDE_CO) { this.wtDrawCalloutEditor(sec, spec, body); return; }
        if (FIELD_FMT[SIDE_CO]) { this.wtDrawFieldList(sec, spec); return; }
        const box = sec.createDiv({ cls: 'wt-d-md' });
        if (body.trim()) this.wtRenderMd(box, body);
        else box.createEl('p', { cls: 'wt-empty', text: CALLOUT_HINT[SIDE_CO] });
      },
    });
    this.wtDrawFold(side, 'log', {
      label: 'Nhật ký', mark: '記', count: n ? String(n) : null,
      fill: (b) => this.wtDrawLog(b, logTop),
    });
  },

  /* ---------- Nhật ký: khung bên phải ---------- */
  wtDrawLog(side, keepTop) {
    const v = this.wtView;
    const p = parseLog(this.wtBodies.log);
    const items = [];
    if (p.pre.length) items.push({ i: -1, date: '', text: normMulti(p.pre.join('\n')) });
    p.entries.forEach((e, i) => { if (e.text) items.push({ i, date: e.date, text: e.text }); });
    const list = side.createEl('ol', { cls: 'wt-d-log-list' });
    if (!items.length) list.createEl('li', { cls: 'wt-empty wt-d-log-empty', text: CALLOUT_HINT.log });
    for (const it of items) this.wtDrawLogItem(list, it);
    list.scrollTop = keepTop == null ? list.scrollHeight : keepTop;
    const ta = side.createEl('textarea', {
      cls: 'wt-input wt-d-log-new',
      attr: { rows: '1', spellcheck: 'false', placeholder: 'ghi một dòng', 'aria-label': 'Ghi một dòng vào nhật ký', title: 'Enter để ghi, Shift+Enter xuống dòng' },
    });
    wtAutoGrow(ta);
    new LinkSuggest(v, ta, 'inline', this.wtSrc);
    const addLog = () => {
      const x = normMulti(ta.value);
      if (!x) return;
      this.wtRefocus = '.wt-d-log-new';
      this.wtLogBottom = true;
      this.wtRun(() => this.wtFileOp((s) => applyLogEntry(s, x)));
    };
    wtModSave(ta, addLog);
    ta.addEventListener('keydown', (e) => {
      if (e.isComposing || e.wtDone || e.key !== 'Enter' || e.shiftKey) return;
      e.preventDefault();
      addLog();
    });
  },

  wtDrawLogItem(list, it) {
    const li = list.createEl('li', { cls: 'wt-d-log-item' });
    li.createSpan({ cls: 'wt-d-log-date', text: it.date ? it.date.slice(5) : '' });
    const body = li.createDiv({ cls: 'wt-d-log-text' });
    if (this.wtLogEdit === it.i) { this.wtDrawLogEditor(body, it); return; }
    body.setAttr('tabindex', '0');
    body.setAttr('role', 'button');
    body.setAttr('title', 'Bấm để sửa. Xoá hết chữ để bỏ dòng này.');
    it.text.split('\n').forEach((line) => {
      if (!line.trim()) { body.createEl('br'); return; }
      this.wtView.wtRich(body.createDiv({ cls: 'wt-d-log-line' }), line, '', this.wtSrc);
    });
    const edit = () => { this.wtLogEdit = it.i; this.wtRefocus = '.wt-d-log-input'; this.wtDraw(); };
    body.onclick = (e) => { if (e && e.target && e.target.closest && e.target.closest('a')) return; edit(); };
    body.addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target === body) { e.preventDefault(); edit(); } });
  },

  wtDrawLogEditor(body, it) {
    body.removeClass('wt-d-log-text');
    const ta = body.createEl('textarea', { cls: 'wt-input wt-d-log-input', attr: { rows: '2', spellcheck: 'false', 'aria-label': 'Sửa dòng nhật ký' } });
    ta.value = it.text;
    wtAutoGrow(ta);
    new LinkSuggest(this.wtView, ta, 'inline', this.wtSrc);
    body.createDiv({ cls: 'wt-d-hint', text: 'Ctrl+Enter hoặc bấm ra ngoài để lưu. Xoá hết chữ để bỏ dòng.' });
    let done = false;
    const finish = (save) => {
      if (done) return;
      done = true;
      this.wtLogEdit = null;
      const val = normMulti(ta.value);
      if (!save || val === it.text) { this.wtDraw(); return; }
      if (!val && this.wtView.j) this.wtView.j.label('Đã xoá một dòng nhật ký.');
      this.wtRun(() => this.wtFileOp((s) => applyLogEdit(s, it.i, val)));
    };
    ta.wtCancel = () => finish(false);
    wtModSave(ta, () => finish(true));
    ta.addEventListener('blur', () => finish(true));
  },
});
