/* ================= hộp chi tiết task ================= */
const CALLOUT_HINT = {
  detail: 'Vì sao làm, bối cảnh, ghi chú kỹ thuật.',
  links: 'Task liên quan, tài liệu, domain.',
  blocked: 'Đang chờ ai hay cái gì?',
  log: 'Chưa có ghi chép nào.',
};
/* Mục callout nằm ở panel phải cùng Nhật ký (mục còn lại ở cột chính). */
const SIDE_CO = 'links';

class TaskModal extends Modal {
  constructor(view, ref) {
    super(view.app);
    this.wtView = view;
    this.wtRef = ref;
    this.wtFile = view.wtTaskFile(ref);
    this.wtDoc = splitTaskDoc('');
    this.wtFm = {};
    this.wtComp = null;
    this.wtEditing = null;
    this.wtBodies = {};
    this.wtOther = '';
    this.wtAdding = null;
    this.wtConfirmDel = false;
    this.wtAskDone = false;
    this.wtRefocus = null;
    this.wtHeadEl = null;
    this.wtLogEdit = null;
    this.wtLogTop = null;
    this.wtTagging = false;
    this.wtFieldEdit = null;
    this.wtSeq = 0;
    this.wtDrawn = false;
    this.wtSig = null;
  }

  get wtKey() { return this.wtRef.done ? null : this.wtRef.key; }
  get wtTask() { const m = this.wtView.model; return this.wtKey && m ? m.tasks.get(this.wtKey) || null : null; }
  get wtLive() { return this.wtTask || this.wtRef; }
  get wtSrc() { return this.wtFile ? this.wtFile.path : null; }

  onOpen() {
    try {
    if (!this.wtScoped) { this.wtScoped = true; wtScopeSave(this.scope); }
    this.modalEl.addClass('wt');
    this.modalEl.addClass('wt-modal');
    this.modalEl.toggleClass('wt-dark', !!(this.wtView.plugin.isDark && this.wtView.plugin.isDark()));
    /* Esc khi đang gõ: chỉ huỷ ô đang sửa, không đóng hộp. */
    this.modalEl.addEventListener('keydown', (e) => {
      if (e.key !== 'Escape' || e.isComposing) return;
      const a = document.activeElement;
      if (!a || !this.modalEl.contains(a) || !/^(INPUT|TEXTAREA)$/.test(a.tagName)) return;
      e.preventDefault();
      e.stopPropagation();
      if (this.wtView.suggest && this.wtView.suggest.el) this.wtView.suggest.close();
      else if (a.wtCancel) a.wtCancel();
      else if (this.wtEditing) { this.wtEditing = null; this.wtDraw(); }
      else if (this.wtLogEdit != null) { this.wtLogEdit = null; this.wtDraw(); }
      else if (this.wtAdding) { this.wtAdding = null; this.wtDraw(); }
      else a.blur();
    }, true);
    this.wtRefresh().catch((err) => {
      console.error('[washi-tasks]', err);
      new Notice(`Không mở được chi tiết: ${err.message}`);
    });
    } catch (err) {
      console.error('[washi-tasks]', err);
      new Notice(`Không mở được chi tiết: ${err.message}`);
    }
  }

  onClose() {
    if (this.wtTipObs && this.wtTipObs.disconnect) this.wtTipObs.disconnect();
    this.wtTipObs = null;
    if (this.wtComp) { this.wtComp.unload(); this.wtComp = null; }
    if (this.wtView.suggest) this.wtView.suggest.close();
    if (this.wtView.detail === this) this.wtView.detail = null;
    this.contentEl.empty();
  }

  wtTyping() {
    const a = document.activeElement;
    return !!(a && this.modalEl.contains(a) && /^(INPUT|TEXTAREA)$/.test(a.tagName));
  }

  wtRefreshSoon() { if (!this.wtTyping() && !this.wtEditing && this.wtLogEdit == null) this.wtRefresh(); }

  async wtRefresh() {
    const seq = ++this.wtSeq;
    const f = this.wtFile;
    const exists = !!(f && this.app.vault.getAbstractFileByPath(f.path));
    let text = '';
    if (exists) text = await this.app.vault.read(f);
    /* Lần đọc cũ về muộn sau lần đọc mới hơn thì bỏ, khỏi ghi đè nội dung mới. */
    if (seq !== this.wtSeq) return;
    if (exists) {
      this.wtDoc = splitTaskDoc(text);
      this.wtFm = readFm(this.wtDoc.fmText);
    } else {
      this.wtFile = null;
      this.wtDoc = splitTaskDoc('');
      this.wtFm = {};
    }
    this.wtBodies = readCallouts(text);
    this.wtOther = otherRest(text);
    /* File và trạng thái trên bảng không đổi thì giữ nguyên DOM, khỏi vẽ lại cả hộp. */
    const sig = this.wtDrawSig(text, exists);
    if (this.wtDrawn && sig === this.wtSig) return;
    this.wtSig = sig;
    this.wtDrawn = true;
    this.wtDraw();
  }

  wtDrawSig(text, exists) {
    const m = this.wtView.model;
    const k = this.wtKey;
    const t = this.wtTask;
    const r = this.wtRef;
    return JSON.stringify([
      exists ? text : null, k, !!r.done, r.id || '', r.title || '', r.path || '', r.date || '',
      t ? [t.id || '', t.title || '', t.path || '', !!t.urgent, t.waiting || '', t.due || ''] : null,
      m && k ? [laneOf(m, k), m.now.includes(k), m.today.includes(k)] : null,
    ]);
  }

  async wtRun(fn) {
    try { await fn(); } catch (err) {
      console.error('[washi-tasks]', err);
      new Notice(`Không ghi được: ${err.message}`);
    }
    await this.wtRefresh();
  }

  wtInline(el, value, onSave, opts = {}) {
    this.wtView.wtInline(el, value, (v) => this.wtRun(() => onSave(v)), Object.assign({ onCancel: () => this.wtDraw() }, opts));
  }

  async wtFileOp(fn) {
    if (!this.wtFile) return null;
    if (this.wtView.j) await this.wtView.j.snap(this.wtFile);
    return this.app.vault.process(this.wtFile, fn);
  }

  async wtFmSet(k, v) { return this.wtFmEdit((o) => { o[k] = v; }); }

  async wtFmEdit(fn) {
    if (!this.wtFile) return null;
    if (this.wtView.j) await this.wtView.j.snap(this.wtFile);
    return this.app.fileManager.processFrontMatter(this.wtFile, fn);
  }

  wtFrom() {
    const m = this.wtView.model;
    const k = this.wtKey;
    return m.now.includes(k) ? 'now' : m.today.includes(k) ? 'today' : laneOf(m, k);
  }

  /* ---------- vẽ ---------- */
  wtDraw() {
    if (!this.wtTipObs) this.wtTipObs = wtWatchTips(this.modalEl) || true;
    this.wtDrawBody();
    wtQuietTips(this.modalEl);
  }

  wtDrawBody() {
    const c = this.contentEl;
    if (this.wtView.suggest) this.wtView.suggest.close();
    const oldMain = c.querySelector ? c.querySelector('.wt-d-main') : null;
    const oldLog = c.querySelector ? c.querySelector('.wt-d-log-list') : null;
    const mainTop = oldMain ? oldMain.scrollTop : 0;
    const logTop = oldLog && !this.wtLogBottom ? oldLog.scrollTop : null;
    this.wtLogBottom = false;
    c.empty();
    c.addClass('wt-detail');
    if (this.wtComp) this.wtComp.unload();
    this.wtComp = new Component();
    this.wtComp.load();
    if (this.wtEditing && !this.wtRefocus) this.wtRefocus = '.wt-d-co-input';
    try {
      const cols = c.createDiv({ cls: 'wt-d-cols' + (this.wtFile ? '' : ' is-solo') });
      const main = cols.createDiv({ cls: 'wt-d-main' });
      this.wtDrawHead(main);
      if (this.wtFile) this.wtDrawUnderTitle(main);
      this.wtDrawState(main);
      if (this.wtFile) {
        this.wtDrawRepeat(main);
        this.wtDrawGoals(main);
        this.wtDrawSteps(main);
        this.wtDrawCallouts(main);
        this.wtDrawSide(cols.createEl('aside', { cls: 'wt-d-side' }), logTop);
      } else {
        main.createEl('p', { cls: 'wt-empty wt-d-missing', text: `Không tìm thấy file ${this.wtRef.path || this.wtRef.id || ''}. Bạn vẫn gỡ được task khỏi bảng.` });
      }
      main.scrollTop = mainTop;
      this.wtDrawFoot(c);
    } catch (err) {
      console.error('[washi-tasks]', err);
      c.createEl('p', { cls: 'wt-empty', text: `Không vẽ được chi tiết: ${err.message}` });
    }
    if (this.wtRefocus && c.querySelector) {
      const el = c.querySelector(this.wtRefocus);
      if (el) el.focus();
    }
    this.wtRefocus = null;
  }

  wtDrawHead(c) {
    const v = this.wtView;
    const t = this.wtLive;
    const fm = this.wtFm;
    const head = c.createDiv({ cls: 'wt-d-head' });
    this.wtHeadEl = head;
    const meta = head.createDiv({ cls: 'wt-d-meta' });
    if (t.id) meta.createSpan({ cls: 'wt-d-id', text: t.id });
    if (this.wtFile) {
      const cr = fv(fm.created);
      if (/^\d{4}-\d{2}-\d{2}/.test(cr)) meta.createSpan({ text: `tạo ${+cr.slice(8, 10)}/${+cr.slice(5, 7)}` });
    }

    const h = head.createEl('h2', { cls: 'wt-d-title' });
    const ts = h.createSpan({ cls: 'wt-title', attr: { tabindex: '0', role: 'button', title: 'Bấm để sửa tên' } });
    if (t.title) v.wtRich(ts, t.title); else ts.createSpan({ text: 'Chưa có tên' });
    const editTitle = () => this.wtInline(ts, t.title, (x) => this.wtSetTitle(x), { suggest: 'inline' });
    ts.onclick = editTitle;
    ts.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); editTitle(); } });

    if (!this.wtFile) return;
  }

  /* Tag và task cha nằm ngay dưới tiêu đề task. */
  wtDrawUnderTitle(c) {
    if (!this.wtFile) return;
    const v = this.wtView;
    const fm = this.wtFm;
    const under = c.createDiv({ cls: 'wt-d-under' });
    this.wtDrawTags(under);
    const pid = fv(fm.parent).toUpperCase();
    const row = under.createDiv({ cls: 'wt-thread wt-d-parent' + (pid ? '' : ' is-empty') });
    if (pid) {
      row.createSpan({ text: 'từ ' });
      const p = v.wtFindRef(pid);
      if (p) {
        const a = row.createEl('a', { cls: 'wt-link wt-link-soft', href: '#', attr: { title: `Xem chi tiết ${pid}` } });
        v.wtRich(a, p.title || p.id);
        a.onclick = (e) => { e.preventDefault(); v.wtOpenDetail(p); };
      } else row.createSpan({ text: pid });
    }
    const ch = pid
      ? wtIconBtn(row, 'pencil', 'Đổi task cha', 'wt-ibtn-sm wt-d-soft')
      : wtLabelBtn(row, 'link', 'task cha', 'wt-chip wt-d-soft');
    ch.onclick = () => this.wtInline(ch, pid, (x) => this.wtFmSet('parent', (String(x).match(/TASK-\d+/i) || [x])[0].toUpperCase()), {
      allowEmpty: true, placeholder: 'Gõ mã hoặc tên task',
      attach: (input, save) => this.wtParentSuggest(input, save, pid),
    });
  }

  /* Lặp lại nằm ngay dưới thanh trạng thái. */
  wtDrawRepeat(c) {
    const fm = this.wtFm;
    const rp = String(fm.repeat || '').trim();
    const rm = c.createDiv({ cls: 'wt-d-repeat' });
    const rb = rm.createEl('button', { cls: 'wt-chip wt-repeat-chip' + (rp ? ' is-on' : ''), text: rp ? `↻ ${repeatText(rp) || rp}` : 'lặp lại?' });
    rb.onclick = (e) => this.wtRepeatMenu(e, rp);
  }

  wtDrawState(c) {
    const v = this.wtView;
    const st = c.createDiv({ cls: 'wt-d-state' });
    if (this.wtRef.done) {
      st.createSpan({ cls: 'wt-hanko wt-hanko-sm', text: '済', attr: { 'aria-hidden': 'true' } });
      const dd = this.wtRef.date || fv(this.wtFm.done);
      st.createSpan({ cls: 'wt-d-statetext', text: /^\d{4}-\d{2}-\d{2}/.test(dd) ? `Đã xong ngày ${+dd.slice(8, 10)}/${+dd.slice(5, 7)}` : 'Đã xong' });
      return;
    }
    const t = this.wtTask;
    if (!t) { st.createSpan({ cls: 'wt-d-statetext', text: 'Task này không còn trên bảng.' }); return; }
    const m = v.model;
    const cur = laneOf(m, this.wtKey);
    const seg = st.createDiv({ cls: 'wt-seg-group', attr: { role: 'group', 'aria-label': 'Trạng thái' } });
    for (const l of LANES) {
      const on = cur === l.key;
      const b = seg.createEl('button', { cls: `wt-seg is-${l.key}` + (on ? ' is-active' : ''), attr: { 'aria-pressed': String(on) } });
      wtIcon(b.createSpan({ cls: 'wt-bicon', attr: { 'aria-hidden': 'true' } }), { doing: 'loader', todo: 'circle', blocked: 'octagon-x' }[l.key], 'circle');
      b.createSpan({ text: l.label });
      b.onclick = () => { if (!on) this.wtRun(() => v.wtMove(this.wtKey, this.wtFrom(), l.key, 0)); };
    }
    if (m.now.includes(this.wtKey)) st.createSpan({ cls: 'wt-d-pin', text: 'đang ở Làm ngay' });
    else if (m.today.includes(this.wtKey)) st.createSpan({ cls: 'wt-d-pin', text: 'có trong Hôm nay' });

    const meta = st.createDiv({ cls: 'wt-meta' });
    if (cur === 'blocked') {
      const w = meta.createEl('button', { cls: 'wt-chip', text: t.waiting ? `chờ ${t.waiting}` : 'chờ ai / cái gì?' });
      w.onclick = () => this.wtInline(w, t.waiting, (x) => v.wtEdit(this.wtKey, { waiting: x }), { allowEmpty: true, placeholder: 'Chờ ai / cái gì' });
    }
    const dt = dueText(t.due);
    const d = meta.createEl('button', { cls: 'wt-chip wt-due' + (dt && dt.late ? ' is-late' : ''), text: dt ? dt.text : 'đặt hạn', attr: { title: 'Bấm để đổi hạn' } });
    d.onclick = () => this.wtInline(d, t.due, (x) => v.wtEdit(this.wtKey, { due: x }), { type: 'date', allowEmpty: true });
  }

  wtRepeatMenu(e, cur) {
    const menu = new Menu();
    const set = (val) => this.wtRun(() => this.wtFmEdit((o) => { if (val) o.repeat = val; else delete o.repeat; }));
    for (const [val, label] of REPEAT_PRESETS) {
      menu.addItem((i) => { i.setTitle(label).setIcon(cur === val ? 'check' : 'repeat').onClick(() => set(val)); });
    }
    if (cur) { menu.addSeparator(); menu.addItem((i) => i.setTitle('Không lặp lại').setIcon('x').onClick(() => set(''))); }
    if (e && menu.showAtMouseEvent) menu.showAtMouseEvent(e);
    this.wtMenuRef = menu;
    return menu;
  }

  wtDrawGoals(c) {
    const v = this.wtView;
    const sec = c.createEl('section', { cls: 'wt-d-sec wt-d-goals-sec' });
    const g = goalItems(this.wtDoc.lines);
    v.wtHeading(sec, { text: 'Xong khi' }).addClass('is-sm');
    if (g.items.length) {
      const ul = sec.createEl('ul', { cls: 'wt-d-goals' });
      g.items.forEach((it, i) => {
        const li = ul.createEl('li', { cls: 'wt-d-goal' });
        this.wtDrawEditable(li, it.text, 'Bấm để sửa. Xoá hết chữ để bỏ dòng này.',
          (x) => this.wtFileOp((s) => applyGoal(s, { type: 'rename', i, text: x })));
      });
    } else {
      sec.createEl('p', { cls: 'wt-empty', text: 'Chưa ghi khi nào thì coi là xong.' });
    }
    this.wtDrawAdder(sec, 'goal', g.items.length ? '+ Thêm điều kiện' : '+ Ghi điều kiện xong',
      'Khi nào thì coi là xong? Enter để thêm.', (s, x) => applyGoal(s, { type: 'add', text: x }));
  }

  wtDrawSteps(c) {
    const v = this.wtView;
    const sec = c.createEl('section', { cls: 'wt-d-sec wt-d-steps-sec' });
    const steps = stepSection(this.wtDoc.lines).items;
    const n = steps.length;
    const done = steps.filter((x) => x.done).length;
    v.wtHeading(sec, { text: 'Các bước', count: n ? `${done}/${n}` : null }).addClass('is-sm');
    if (n) {
      const bar = sec.createDiv({ cls: 'wt-progress', attr: { role: 'progressbar', 'aria-label': 'Tiến độ các bước', 'aria-valuemin': '0', 'aria-valuemax': String(n), 'aria-valuenow': String(done) } });
      bar.createDiv({ cls: 'wt-bar' }).createSpan().style.width = `${Math.round((done / n) * 100)}%`;
      const cur = steps.findIndex((x) => !x.done);
      const ul = sec.createEl('ul', { cls: 'wt-steps' });
      steps.forEach((st, i) => {
        const li = ul.createEl('li', { cls: 'wt-step' + (st.done ? ' is-done' : '') + (i === cur ? ' is-current' : '') });
        const cb = li.createEl('button', {
          cls: 'wt-step-check', text: st.done ? '✓' : '',
          attr: { 'aria-label': st.done ? `Bỏ tick: ${st.text}` : `Tick xong: ${st.text}`, 'aria-pressed': String(st.done) },
        });
        cb.onclick = () => this.wtStepOp({ type: 'toggle', i });
        this.wtDrawEditable(li, st.text, 'Bấm để sửa. Xoá hết chữ để bỏ bước này.',
          (x) => this.wtFileOp((s) => applyStep(s, { type: 'rename', i, text: x })));
      });
      wtSortSteps(ul, `modal:${this.wtSrc}`, (from, to) => this.wtStepOp({ type: 'move', i: from, to }));
    } else {
      sec.createEl('p', { cls: 'wt-empty', text: 'Chưa chia bước. Bước đầu tiên nên làm được trong 15 phút.' });
    }
    if (this.wtAskDone && this.wtTask) {
      const ask = sec.createDiv({ cls: 'wt-ask' });
      ask.createSpan({ text: 'Xong hết các bước. Đóng dấu xong task này?' });
      const yes = wtIconBtn(ask, 'stamp', 'Đóng dấu xong', 'wt-ibtn-primary', null, 'check');
      yes.onclick = () => this.wtMarkDone();
      const no = wtIconBtn(ask, 'x', 'Chưa', '');
      no.onclick = () => { this.wtAskDone = false; this.wtDraw(); };
    }
    if (this.wtAdding !== 'step') {
      wtLabelBtn(sec, 'footprints', 'Bí? Bước nhỏ nhất', 'wt-btn wt-btn-quiet wt-d-add wt-step-tiny',
        () => this.wtView.wtAskTiny((v) => this.wtStepOp({ type: 'first', text: v })));
    }
    this.wtDrawAdder(sec, 'step', n ? '+ Thêm bước' : '+ Chia thành các bước nhỏ',
      'Bước mới, Enter để thêm. Gõ [[ để chèn link.', (s, x) => applyStep(s, { type: 'add', text: x }));
  }

  /* Một dòng chữ sửa tại chỗ (Xong khi / Các bước). */
  wtDrawEditable(li, text, hint, save) {
    const sp = li.createSpan({ cls: 'wt-title', attr: { tabindex: '0', role: 'button', title: hint } });
    this.wtView.wtRich(sp, text, '', this.wtSrc);
    const ed = () => this.wtInline(sp, text, save, { allowEmpty: true, suggest: 'inline', src: this.wtSrc });
    sp.onclick = ed;
    sp.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); ed(); } });
    return sp;
  }

  wtStepOp(op) {
    return this.wtRun(async () => {
      let out = null;
      await this.wtFileOp((s) => (out = applyStep(s, op)));
      if (op.type === 'toggle' && out != null) {
        const it = stepSection(out.split('\n')).items;
        this.wtAskDone = !!(it.length && it.every((x) => x.done));
      }
    });
  }

  wtDrawAdder(sec, kind, label, placeholder, make) {
    if (this.wtAdding !== kind) {
      const b = wtLabelBtn(sec, 'plus', label.replace(/^\+\s*/, ''), 'wt-btn wt-btn-quiet wt-d-add');
      b.onclick = () => { this.wtAdding = kind; this.wtRefocus = `.wt-d-new-${kind}`; this.wtDraw(); };
      return;
    }
    const input = sec.createEl('input', { type: 'text', cls: `wt-input wt-d-new wt-d-new-${kind}`, attr: { placeholder, 'aria-label': label } });
    new LinkSuggest(this.wtView, input, 'inline', this.wtSrc);
    input.addEventListener('keydown', (e) => {
      if (e.isComposing || e.key !== 'Enter') return;
      e.preventDefault();
      const x = input.value.trim();
      if (!x) return;
      this.wtRefocus = `.wt-d-new-${kind}`;
      this.wtRun(() => this.wtFileOp((s) => make(s, x)));
    });
    input.addEventListener('blur', () => {
      setTimeout(() => {
        if (this.wtAdding === kind && !input.value.trim() && !this.wtTyping()) { this.wtAdding = null; this.wtDraw(); }
      }, 150);
    });
  }

  /* Chi tiết, Liên kết, Bị chặn: mỗi cái một ô sửa riêng, không đụng tới dòng tiêu đề "> [!...]". Nhật ký nằm ở khung bên phải. */
  wtDrawCallouts(c) {
    for (const spec of TASK_CALLOUTS) if (spec.key !== 'log' && spec.key !== SIDE_CO) this.wtDrawCallout(c, spec);
    if (this.wtOther) {
      const d = c.createEl('details', { cls: 'wt-d-other' });
      d.createEl('summary', { text: 'Nội dung khác trong file (chỉ xem)' });
      const box = d.createDiv({ cls: 'wt-d-md' });
      let filled = false;
      const fill = () => {
        if (filled) return;
        filled = true;
        this.wtRenderMd(box, this.wtOther);
      };
      d.addEventListener('toggle', () => { if (d.open) fill(); });
      if (d.open) fill();
    }
  }

  wtRenderMd(el, md) {
    const path = this.wtSrc || '';
    el.addClass('markdown-rendered');
    try {
      if (MarkdownRenderer && MarkdownRenderer.render) MarkdownRenderer.render(this.app, md, el, path, this.wtComp);
      else if (MarkdownRenderer && MarkdownRenderer.renderMarkdown) MarkdownRenderer.renderMarkdown(md, el, path, this.wtComp);
      else el.createEl('pre', { text: md });
    } catch (err) {
      el.createEl('pre', { text: md });
    }
    el.addEventListener('click', (e) => {
      const a = e.target && e.target.closest ? e.target.closest('a.internal-link') : null;
      if (!a) return;
      e.preventDefault();
      this.app.workspace.openLinkText(a.getAttr('data-href') || a.getAttr('href'), path, true);
    });
  }

  wtDrawFoot(c) {
    const v = this.wtView;
    const t = this.wtTask;
    const k = this.wtKey;
    const f = c.createDiv({ cls: 'wt-d-foot' });
    if (t) {
      const inNow = v.model.now.includes(k);
      const nb = wtIconBtn(f, 'play', inNow ? 'Đang ở Làm ngay' : 'Làm ngay', 'wt-d-now' + (inNow ? ' is-on' : ''),
        inNow ? null : () => this.wtRun(() => v.wtMove(k, this.wtFrom(), 'now')));
      if (inNow) nb.setAttr('disabled', 'true');
      wtIconBtn(f, 'stamp', 'Đóng dấu xong', 'wt-ibtn-primary', () => this.wtMarkDone(), 'check');
      const ur = wtIconBtn(f, 'flame', t.urgent ? 'Bỏ gấp' : 'Đánh dấu gấp', 'wt-d-urgent' + (t.urgent ? ' is-on' : ''),
        () => this.wtRun(() => v.wtEdit(k, { urgent: !t.urgent })), 'alert-triangle');
      ur.setAttr('aria-pressed', String(!!t.urgent));
      wtIconBtn(f, 'copy', 'Nhân bản task', 'wt-d-duplicate', () => this.wtRun(() => v.wtDuplicate(k)));
    } else if (this.wtRef.done) {
      wtIconBtn(f, 'rotate-ccw', 'Mở lại task', 'wt-ibtn-primary', () => this.wtReopen());
    }
    if (this.wtFile) this.wtDrawFootMeta(f);
    f.createDiv({ cls: 'wt-d-spacer' });
    if (this.wtFile) {
      wtIconBtn(f, 'file-text', 'Mở markdown', '', () => { this.app.workspace.getLeaf('tab').openFile(this.wtFile); this.close(); });
    }
    if (this.wtConfirmDel) {
      f.createSpan({ cls: 'wt-d-warn', text: this.wtFile ? 'Xoá file task này?' : 'Gỡ task khỏi bảng?' });
      wtIconBtn(f, 'check', this.wtFile ? 'Xoá' : 'Gỡ', 'wt-ibtn-danger', () => this.wtRemove());
      wtIconBtn(f, 'x', 'Thôi', '', () => { this.wtConfirmDel = false; this.wtDraw(); });
    } else {
      wtIconBtn(f, 'trash-2', 'Xoá task', 'wt-d-del', () => { this.wtConfirmDel = true; this.wtRefocus = '.wt-ibtn-danger'; this.wtDraw(); }, 'trash');
    }
  }

  /* Loại và domain nằm trong thanh hành động, ngay sau nút nhân bản. */
  wtDrawFootMeta(f) {
    const fm = this.wtFm;
    const meta = f.createDiv({ cls: 'wt-d-foot-meta' });
    const type = fv(fm.type);
    const tb = meta.createEl('button', { cls: 'wt-chip wt-d-type', text: type || 'chọn loại', attr: { title: 'Bấm để đổi loại' } });
    tb.onclick = () => this.wtInline(tb, type, (x) => this.wtFmSet('type', x), {
      allowEmpty: true, placeholder: 'Loại, vd: Dev', attach: (input, save) => this.wtTypeSuggest(input, save, type),
    });
    const dom = fv(fm.domain);
    const db = meta.createEl('button', { cls: 'wt-chip wt-d-domain', text: dom || '+ domain', attr: { title: 'Bấm để sửa domain' } });
    db.onclick = () => this.wtEditDomain(db, dom);
  }

  /* ---------- thao tác ---------- */
  async wtSetTitle(x) {
    if (this.wtKey) { await this.wtView.wtEdit(this.wtKey, { title: x }); return; }
    const r = this.wtRef;
    if (this.wtFile && r.id) await this.wtFileOp((s) => s.replace(/^#\s+.*$/m, `# ${r.id} – ${clean(x)}`));
    await this.wtView.wtCommit((m) => {
      const d = m.done.find((y) => (r.id ? y.id === r.id : y.title === r.title));
      if (d) d.title = x;
    });
    r.title = x;
  }

  async wtMarkDone() {
    if (!this.wtTask) return;
    const k = this.wtKey;
    if (!reduceMotion() && this.wtHeadEl) {
      this.wtHeadEl.createSpan({ cls: 'wt-hanko wt-hanko-stamp', text: '済', attr: { 'aria-hidden': 'true' } });
      await new Promise((res) => setTimeout(res, 650));
    }
    this.close();
    await this.wtView.wtComplete(k);
  }

  async wtReopen() {
    const r = this.wtRef;
    const d = this.wtView.model.done.find((x) => (r.id ? x.id === r.id : x.title === r.title));
    if (!d) { new Notice('Không tìm thấy task trong mục Đã xong.'); return; }
    await this.wtView.wtReopen(d);
    const mm = this.wtView.model;
    const t = (r.id && mm.tasks.get(r.id)) || [...mm.tasks.values()].find((x) => x.title === r.title);
    this.wtRef = t ? { key: t.key, id: t.id, title: t.title, path: t.path, done: false } : r;
    await this.wtRefresh();
  }

  async wtRemove() {
    const r = this.wtRef;
    const f = this.wtFile;
    const k = this.wtKey;
    const j = this.wtView.j;
    try {
      if (f) {
        if (j) { j.label(`Đã xoá ${r.id || 'việc'}.`); j.trashed(f.path, await this.app.vault.read(f)); }
        if (this.app.fileManager.trashFile) await this.app.fileManager.trashFile(f);
        else await this.app.vault.trash(f, true);
      }
    } catch (err) {
      new Notice(`Không xoá được file: ${err.message}`);
      return;
    }
    this.close();
    await this.wtView.wtCommit((m) => {
      if (k) { removeEverywhere(m, k); m.tasks.delete(k); }
      m.done = m.done.filter((x) => !(r.id ? x.id === r.id : r.done && x.title === r.title));
    }, null, `Đã xoá ${r.id || 'việc'}.`);
  }
}
