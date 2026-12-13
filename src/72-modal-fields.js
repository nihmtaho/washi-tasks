/* ================= Hộp chi tiết: callout, Chi tiết / Liên kết dạng danh sách ================= */
wtMixin(TaskModal, {
  wtDrawCallout(c, spec) {
    if (spec.key === 'detail' && this.wtEditing !== 'detail') return this.wtDrawDetailList(c, spec);
    const key = spec.key;
    const sec = c.createEl('section', { cls: `wt-d-sec wt-d-co wt-d-co-${key}` });
    const h = this.wtView.wtHeading(sec, { text: spec.label });
    h.addClass('is-sm');
    const body = this.wtBodies[key] || '';
    if (this.wtEditing === key) { this.wtDrawCalloutEditor(sec, spec, body); return; }
    const ed = wtIconBtn(h, 'pencil', `Sửa ${spec.label}`, 'wt-ibtn-sm wt-d-edit');
    ed.onclick = () => { this.wtEditing = key; this.wtRefocus = '.wt-d-co-input'; this.wtDraw(); };
    const box = sec.createDiv({ cls: 'wt-d-md' });
    if (body.trim()) this.wtRenderMd(box, body);
    else box.createEl('p', { cls: 'wt-empty', text: CALLOUT_HINT[key] });
  },

  wtDrawCalloutEditor(sec, spec, body) {
    const key = spec.key;
    const wrap = sec.createDiv({ cls: 'wt-d-editwrap' });
    const ta = wrap.createEl('textarea', {
      cls: 'wt-input wt-d-co-input',
      attr: { rows: '3', spellcheck: 'false', placeholder: CALLOUT_HINT[key], 'aria-label': `Sửa ${spec.label}` },
    });
    ta.value = body;
    wtAutoGrow(ta);
    new LinkSuggest(this.wtView, ta, 'inline', this.wtSrc);
    /* Mở rộng: mở hộp lớn giữa màn hình, nền mờ. Đóng hộp thì chữ quay về ô này. */
    const grow = wtIconBtn(wrap, 'maximize-2', 'Mở rộng khung (Ctrl+Shift+E)', 'wt-ibtn-sm wt-d-grow');
    grow.addEventListener('mousedown', (e) => e.preventDefault());
    const zoom = () => {
      if (this.wtZoom && this.wtZoom.isOpen) return;
      ta.wtHold = true;
      this.wtZoom = new WashiZoom(this.app, {
        title: `Sửa ${spec.label}`, value: ta.value, placeholder: CALLOUT_HINT[key],
        dark: !!(this.wtView.plugin.isDark && this.wtView.plugin.isDark()),
        suggest: (el) => new LinkSuggest(this.wtView, el, 'inline', this.wtSrc),
        onDone: (val, save) => {
          ta.value = val;
          ta.wtHold = false;
          this.wtZoom = null;
          if (save) finish(true);
          else { ta.focus(); if (ta.setSelectionRange) ta.setSelectionRange(val.length, val.length); }
        },
      });
      this.wtZoom.open();
    };
    grow.onclick = zoom;
    ta.addEventListener('keydown', (e) => {
      if (e.isComposing || !(e.ctrlKey || e.metaKey) || !e.shiftKey || String(e.key).toLowerCase() !== 'e') return;
      e.preventDefault();
      zoom();
    });
    sec.createDiv({ cls: 'wt-d-hint', text: 'Enter xuống dòng. Ctrl+Enter hoặc bấm ra ngoài để lưu. Ctrl+Shift+E mở rộng khung. Gõ [[ để chèn link, @ để nhắc người.' });
    let done = false;
    const finish = (save) => {
      if (done) return;
      done = true;
      this.wtEditing = null;
      const val = ta.value;
      if (save && normMulti(val) !== normMulti(body)) this.wtRun(() => this.wtFileOp((s) => applyCallout(s, key, val)));
      else this.wtDraw();
    };
    ta.wtCancel = () => finish(false);
    wtModSave(ta, () => finish(true));
    ta.addEventListener('blur', () => { if (!ta.wtHold) finish(true); });
  },

  /* ---------- Chi tiết / Liên kết: danh sách nhãn / giá trị ---------- */
  wtFieldOp(key, op) {
    const fmt = FIELD_FMT[key];
    return this.wtRun(() => this.wtFileOp((s) => applyCallout(s, key, applyField(readCallouts(s)[key], op, fmt))));
  },

  wtDrawDetailList(c, spec) {
    const sec = c.createEl('section', { cls: `wt-d-sec wt-d-co wt-d-co-${spec.key}` });
    const h = this.wtView.wtHeading(sec, { text: spec.label });
    h.addClass('is-sm');
    this.wtRawBtn(h, spec);
    this.wtDrawFieldList(sec, spec);
  },

  wtRawBtn(h, spec) {
    const md = wtIconBtn(h, 'file-code', `Sửa ${spec.label} dạng markdown`, 'wt-ibtn-sm wt-d-edit wt-d-raw');
    md.onclick = () => { this.wtEditing = spec.key; this.wtRefocus = '.wt-d-co-input'; this.wtDraw(); };
    return md;
  },

  wtDrawFieldList(sec, spec) {
    const v = this.wtView;
    const key = spec.key;
    const fmt = FIELD_FMT[key];
    const raw = this.wtBodies[key] || '';
    const items = fmt.parse(raw);
    if (raw.trim() && !fieldsFit(raw, fmt)) {
      /* Nội dung tự do: hiển thị như markdown, không bẻ thành danh sách để khỏi làm hỏng khi lưu. */
      sec.addClass('is-freeform');
      this.wtRenderMd(sec.createDiv({ cls: 'wt-d-md wt-d-free' }), raw);
      const note = sec.createDiv({ cls: 'wt-d-hint wt-d-free-note' });
      note.createSpan({ text: 'Nội dung tự do, hiện như markdown. Bấm ' });
      const lk = note.createEl('button', { cls: 'wt-chip', text: 'sửa markdown' });
      lk.onclick = () => { this.wtEditing = key; this.wtRefocus = '.wt-d-co-input'; this.wtDraw(); };
      note.createSpan({ text: ' để chỉnh, hoặc thêm mục mới ở cuối.' });
    } else if (items.length) {
      const dl = sec.createEl('dl', { cls: 'wt-d-fields' });
      items.forEach((it, i) => {
        const row = dl.createDiv({ cls: 'wt-d-field' + (it.label ? '' : ' no-label') });
        const dt = row.createEl('dt', { cls: 'wt-d-field-label' });
        if (it.label) {
          const lb = dt.createSpan({ cls: 'wt-title', text: it.label, attr: { tabindex: '0', role: 'button' } });
          const edl = () => this.wtInline(lb, it.label, (x) => this.wtFieldOp(key, { type: 'set', i, label: x }), {
            allowEmpty: true, placeholder: 'Nhãn', attach: (input, save) => this.wtLabelSuggest(input, save, [], fmt.labels),
          });
          lb.onclick = edl;
          lb.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); edl(); } });
        }
        const dd = row.createEl('dd', { cls: 'wt-d-field-value' });
        if (this.wtFieldEdit === `${key}:${i}`) { this.wtDrawFieldEditor(dd, key, it, i); return; }
        const val = dd.createDiv({ cls: 'wt-title', attr: { tabindex: '0', role: 'button' } });
        if (it.value && isBlockMd(it.value)) { val.addClass('is-block'); this.wtRenderMd(val.createDiv({ cls: 'wt-d-md' }), it.value); }
        else if (it.value) it.value.split('\n').forEach((line) => v.wtRich(val.createDiv({ cls: 'wt-d-field-line' }), line, '', this.wtSrc));
        else val.createSpan({ cls: 'wt-empty', text: 'bấm để điền' });
        const ed = () => { this.wtFieldEdit = `${key}:${i}`; this.wtRefocus = '.wt-d-field-input'; this.wtDraw(); };
        val.onclick = (e) => { if (e && e.target && e.target.closest && e.target.closest('a')) return; ed(); };
        val.addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target === val) { e.preventDefault(); ed(); } });
        const del = wtIconBtn(row, 'x', `Bỏ mục ${it.label || 'này'}`, 'wt-ibtn-sm wt-d-field-del');
        del.onclick = () => this.wtFieldOp(key, { type: 'del', i });
      });
    } else {
      sec.createEl('p', { cls: 'wt-empty', text: CALLOUT_HINT[key] });
    }
    if (this.wtAdding === `field-${key}`) this.wtDrawFieldAdder(sec, key, items);
    else {
      const b = wtLabelBtn(sec, 'plus', 'Thêm mục', 'wt-btn wt-btn-quiet wt-d-add wt-d-field-add');
      b.onclick = () => { this.wtAdding = `field-${key}`; this.wtRefocus = '.wt-d-field-new-label'; this.wtDraw(); };
    }
  },

  wtDrawFieldEditor(dd, key, it, i) {
    const ta = dd.createEl('textarea', { cls: 'wt-input wt-d-field-input', attr: { rows: '1', spellcheck: 'false', placeholder: 'Giá trị. Gõ [[ để chèn link. Ctrl+Enter lưu.' } });
    ta.value = it.value;
    wtAutoGrow(ta);
    new LinkSuggest(this.wtView, ta, 'inline', this.wtSrc);
    let done = false;
    const finish = (save) => {
      if (done) return;
      done = true;
      this.wtFieldEdit = null;
      const x = normMulti(ta.value);
      if (save && x !== it.value) this.wtFieldOp(key, { type: 'set', i, value: x });
      else this.wtDraw();
    };
    ta.wtCancel = () => finish(false);
    wtModSave(ta, () => finish(true));
    ta.addEventListener('blur', () => finish(true));
  },

  wtDrawFieldAdder(sec, key, items) {
    const fmt = FIELD_FMT[key];
    const row = sec.createDiv({ cls: 'wt-d-field-new' });
    const lb = row.createEl('input', { type: 'text', cls: 'wt-input wt-d-field-new-label', attr: { placeholder: `Nhãn, vd: ${fmt.labels[0]}`, autocomplete: 'off' } });
    const val = row.createEl('input', { type: 'text', cls: 'wt-input wt-d-field-new-value', attr: { placeholder: key === 'links' ? 'Gõ [[ để chọn note. Enter để thêm.' : 'Giá trị. Enter để thêm.' } });
    new LinkSuggest(this.wtView, val, 'inline', this.wtSrc);
    this.wtLabelSuggest(lb, () => val.focus(), items.map((x) => x.label), fmt.labels);
    let done = false;
    const close = () => { if (done) return; done = true; this.wtAdding = null; this.wtDraw(); };
    const add = () => {
      const l = lb.value.trim();
      const x = val.value.trim();
      if (!l && !x) { close(); return; }
      done = true;
      this.wtAdding = `field-${key}`;
      this.wtRefocus = '.wt-d-field-new-label';
      this.wtFieldOp(key, { type: 'add', label: l, value: x });
    };
    lb.addEventListener('keydown', (e) => {
      if (e.isComposing || this.wtView.suggest) return;
      if (e.key === 'Enter') { e.preventDefault(); val.focus(); }
    });
    val.addEventListener('keydown', (e) => { if (!e.isComposing && !this.wtView.suggest && e.key === 'Enter') { e.preventDefault(); add(); } });
    wtModSave(val, add);
    lb.wtCancel = close;
    val.wtCancel = close;
    const leave = () => setTimeout(() => {
      const a = document.activeElement;
      if (a === lb || a === val || done) return;
      if (!lb.value.trim() && !val.value.trim()) close(); else add();
    }, 120);
    lb.addEventListener('blur', leave);
    val.addEventListener('blur', leave);
  },

  /* Gợi ý nhãn: nhãn hay dùng + nhãn đang có trong các task khác. */
  wtLabelSuggest(input, save, skip = [], labels = FIELD_FMT.detail.labels) {
    const seen = new Map();
    const bump = (l, n = 1) => { const k = foldVi(l); if (!k) return; const c = seen.get(k) || { name: l, count: 0 }; c.count += n; seen.set(k, c); };
    labels.forEach((l) => bump(l, 0));
    const skipK = new Set(skip.map(foldVi));
    new ListSuggest(this.wtView, input, (q) => {
      const typed = q.trim();
      const cat = [...seen.values()].filter((x) => !skipK.has(foldVi(x.name)));
      const items = rankNames(cat, typed).slice(0, 8).map((t) => ({ value: t.name, name: t.name, hint: '' }));
      if (items.length === 1 && foldVi(items[0].value) === foldVi(typed)) return [];
      return items;
    }, { onPick: () => save() });
  },

  /* Gợi ý task cha: mọi task trên bảng và đã xong, tìm theo mã hoặc tên (không dấu). */
  wtParentSuggest(input, save, current) {
    const v = this.wtView;
    const m = v.model;
    const self = (this.wtRef.id || '').toUpperCase();
    const all = [];
    const seen = new Set();
    const push = (t, done) => {
      const id = String(t.id || '').toUpperCase();
      if (!id || id === self || seen.has(id)) return;
      seen.add(id);
      all.push({ id, title: clean(t.title || '').replace(/[*_~=`]/g, ''), done });
    };
    if (m) { for (const t of m.tasks.values()) push(t, false); for (const d of m.done) push(d, true); }
    let touched = false;
    input.addEventListener('input', () => { touched = true; });
    new ListSuggest(v, input, (q) => {
      const typed = foldVi(q.trim());
      const all2 = !touched && foldVi(q.trim()) === foldVi(current || '');
      return all
        .map((t) => {
          const hay = foldVi(`${t.id} ${t.title}`);
          const score = !typed || all2 ? 1 : foldVi(t.id).startsWith(typed) ? 3 : hay.includes(typed) ? 2 : 0;
          return Object.assign({ score }, t);
        })
        .filter((t) => t.score > 0)
        .sort((a, b) => b.score - a.score || Number(a.done) - Number(b.done) || b.id.localeCompare(a.id))
        .slice(0, 8)
        .map((t) => ({ value: t.id, name: `${t.id} – ${t.title || 'chưa có tên'}`, hint: t.done ? 'đã xong' : '' }));
    }, { onPick: () => save(), tip: 'Gõ mã hoặc tên. Enter để chọn, xoá trống để bỏ task cha.' });
  },
});
