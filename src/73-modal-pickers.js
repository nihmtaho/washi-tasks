/* ================= Hộp chi tiết: tag, loại, domain ================= */
wtMixin(TaskModal, {
  /* ---------- tags ---------- */
  wtTagList() { return parseTags(this.wtFm.tags); },

  wtSetTags(list) {
    return this.wtRun(() => this.wtFmEdit((o) => setFmTags(o, list)));
  },

  wtDrawTags(head) {
    const tags = this.wtTagList();
    const row = head.createDiv({ cls: 'wt-d-tags', attr: { role: 'list', 'aria-label': 'Tags' } });
    for (const t of tags) {
      const chip = row.createSpan({ cls: 'wt-tag', attr: { role: 'listitem' } });
      chip.createSpan({ cls: 'wt-tag-name', text: `#${t}` });
      const x = chip.createEl('button', { cls: 'wt-tag-x', text: '×', attr: { 'aria-label': `Bỏ tag ${t}`, title: `Bỏ tag ${t}` } });
      x.onclick = () => this.wtSetTags(tags.filter((y) => y !== t));
    }
    if (!this.wtTagging) {
      const add = row.createEl('button', { cls: 'wt-tag-add', text: tags.length ? '+ tag' : '+ thêm tag', attr: { title: 'Thêm tag' } });
      add.onclick = () => { this.wtTagging = true; this.wtRefocus = '.wt-d-tag-input'; this.wtDraw(); };
      return;
    }
    const input = row.createEl('input', {
      type: 'text', cls: 'wt-input wt-inline wt-d-tag-input',
      attr: { placeholder: 'tên tag', 'aria-label': 'Thêm tag', autocomplete: 'off' },
    });
    const commit = (keepOpen) => {
      const add = parseTags(input.value.replace(/,/g, ' '));
      const next = parseTags([...tags, ...add]);
      if (!add.length || next.length === tags.length) {
        if (!keepOpen) this.wtTagging = false;
        if (!keepOpen) this.wtDraw();
        return;
      }
      if (keepOpen) this.wtRefocus = '.wt-d-tag-input'; else this.wtTagging = false;
      done = true;
      this.wtSetTags(next);
    };
    const cat = collectTags(this.app);
    new ListSuggest(this.wtView, input, (q) => {
      const typed = parseTags(q)[0] || '';
      const free = cat.filter((t) => !tags.some((y) => foldVi(y) === foldVi(t.name)));
      const items = rankNames(free, typed).map((t) => ({ value: t.name, name: `#${t.name}`, hint: t.count ? `${t.count} ghi chú` : '' }));
      if (typed && !cat.some((t) => foldVi(t.name) === foldVi(typed)) && !tags.some((y) => foldVi(y) === foldVi(typed))) items.push({ value: typed, name: `Dùng #${typed}`, hint: 'tag mới' });
      return items;
    }, { onPick: () => commit(true), tip: 'Enter để chọn. Gõ tên mới nếu chưa có.' });
    let done = false;
    input.wtCancel = () => { done = true; this.wtTagging = false; this.wtDraw(); };
    input.addEventListener('keydown', (e) => {
      if (e.isComposing) return;
      if (e.key === 'Enter') { e.preventDefault(); commit(true); }
      else if (e.key === 'Backspace' && !input.value && tags.length) { e.preventDefault(); done = true; this.wtRefocus = '.wt-d-tag-input'; this.wtSetTags(tags.slice(0, -1)); }
    });
    input.addEventListener('blur', () => {
      if (done) return;
      done = true;
      commit(false);
    });
  },

  /* ---------- loại và domain ---------- */
  wtTypeSuggest(input, save, current) {
    const cat = collectTypes(this.app, this.wtView.s);
    let touched = false;
    input.addEventListener('input', () => { touched = true; });
    new ListSuggest(this.wtView, input, (q) => {
      const typed = q.trim();
      const all = !touched && foldVi(typed) === foldVi(current);
      const items = rankNames(cat, all ? '' : q).map((t) => ({ value: t.name, name: t.name, hint: t.count ? `${t.count} task` : '' }));
      if (typed && !cat.some((t) => foldVi(t.name) === foldVi(typed))) items.push({ value: typed, name: `Dùng "${typed}"`, hint: 'loại mới' });
      return items;
    }, { onPick: save, tip: 'Enter để chọn. Gõ tên mới nếu chưa có trong danh sách.' });
  },

  wtEditDomain(btn, current) {
    const entries = vaultEntries(this.app);
    const box = createEl('div', { cls: 'wt-d-domedit' });
    btn.replaceWith(box);
    const input = box.createEl('input', {
      type: 'text', cls: 'wt-input wt-inline wt-d-dom-input', value: current || '',
      attr: { placeholder: 'Thư mục hoặc ghi chú, vd: domains/japanese', 'aria-label': 'Domain: thư mục hoặc ghi chú trong vault' },
    });
    box.createDiv({ cls: 'wt-d-hint', text: 'Chọn thư mục hoặc ghi chú trong vault. Gõ để tìm, ↑↓ để chọn, Enter để lưu.' });
    const status = box.createDiv({ cls: 'wt-d-resolved' });
    const show = () => {
      const r = resolveDomain(this.app, input.value);
      status.empty();
      status.toggleClass('is-ok', r === 'folder' || r === 'file');
      status.toggleClass('is-none', r === 'none');
      if (!r) return;
      wtIcon(status.createSpan({ cls: 'wt-bicon', attr: { 'aria-hidden': 'true' } }), r === 'folder' ? 'folder' : r === 'file' ? 'file-text' : 'help-circle', 'circle');
      status.createSpan({ text: r === 'folder' ? 'Là thư mục' : r === 'file' ? 'Là ghi chú' : 'Chưa thấy trong vault (vẫn lưu được)' });
    };
    show();
    input.addEventListener('input', show);
    new ListSuggest(this.wtView, input, (q) => rankPaths(entries, q).map((e) => ({
      value: e.path, name: e.name, hint: e.path, icon: e.folder ? 'folder' : 'file-text',
    })), { onPick: show, tip: 'Thư mục hiện biểu tượng thư mục, ghi chú hiện biểu tượng file.' });
    let done = false;
    const finish = (save) => {
      if (done) return;
      done = true;
      const v = input.value.trim();
      if (save && v !== (current || '')) this.wtRun(() => this.wtFmSet('domain', v));
      else this.wtDraw();
    };
    input.wtCancel = () => finish(false);
    input.addEventListener('keydown', (e) => {
      if (e.isComposing) return;
      if (e.key === 'Enter') { e.preventDefault(); finish(true); }
    });
    input.addEventListener('blur', () => finish(true));
    input.focus();
    input.select();
  },
});
