/* ================= kết thúc ngày trong 60 giây ================= */
/* 1. tick việc đã xong hôm nay  2. chọn việc đầu tiên cho mai  3. lưu: đóng dấu các việc đã tick,
 * ghi "Xong" và "Mai làm đầu tiên" vào Cuối ngày, đưa việc của mai lên đầu Hôm nay (nếu còn chỗ). */
const EOD_SECONDS = 60;

class WashiEod extends Modal {
  constructor(view) {
    super(view.app);
    this.wtView = view;
    this.wtTicked = new Set();
    this.wtMai = undefined;
    this.wtMaiText = '';
    this.wtLeft = EOD_SECONDS;
    this.wtClock = null;
    this.wtTimer = null;
  }
  get wtModel() { return this.wtView.model; }

  onOpen() {
    this.modalEl.addClass('wt');
    this.modalEl.addClass('wt-eod-modal');
    this.modalEl.toggleClass('wt-dark', !!(this.wtView.plugin.isDark && this.wtView.plugin.isDark()));
    if (!this.wtScoped) {
      this.wtScoped = true;
      this.scope.register(['Mod'], 'Enter', () => { this.wtSave(); return false; });
    }
    const m = this.wtModel;
    this.wtCands = [...new Set([...m.now, ...m.today])].filter((k) => m.tasks.has(k));
    this.wtDraw();
    if (typeof window !== 'undefined' && window.setInterval) this.wtTimer = window.setInterval(() => this.wtTick(), 1000);
  }

  wtTick() {
    if (this.wtLeft <= 0) return;
    this.wtLeft--;
    this.wtPaintClock();
    if (this.wtLeft <= 0 && this.wtTimer) { window.clearInterval(this.wtTimer); this.wtTimer = null; }
  }

  wtPaintClock() {
    const el = this.wtClock;
    if (!el) return;
    el.setText(this.wtLeft > 0 ? `còn ${this.wtLeft} giây` : 'hết giờ, lưu là xong');
    el.toggleClass('is-up', this.wtLeft <= 0);
  }

  /* Việc có thể chọn cho mai: Làm ngay / Hôm nay chưa tick, rồi vài việc đầu Đang làm, Chờ làm. */
  wtPicks() {
    const m = this.wtModel;
    const out = this.wtCands.filter((k) => !this.wtTicked.has(k));
    for (const lane of ['doing', 'todo']) for (const k of (m.lanes[lane] || []).slice(0, 3)) if (m.tasks.has(k) && !out.includes(k) && !this.wtTicked.has(k)) out.push(k);
    return out.slice(0, 6);
  }

  wtDraw() {
    const v = this.wtView;
    const m = this.wtModel;
    const c = this.contentEl;
    c.empty();
    const head = c.createDiv({ cls: 'wt-eod-head' });
    head.createSpan({ cls: 'wt-gh-mark', text: '夕', attr: { 'aria-hidden': 'true' } });
    head.createEl('h2', { cls: 'wt-zoom-title', text: 'Kết thúc ngày' });
    this.wtClock = head.createSpan({ cls: 'wt-eod-clock' });
    this.wtPaintClock();

    const s1 = c.createEl('section', { cls: 'wt-eod-sec' });
    s1.createEl('h3', { cls: 'wt-eod-q', text: 'Hôm nay xong gì?' });
    const ul = s1.createEl('ul', { cls: 'wt-eod-list' });
    for (const d of m.done.filter((x) => x.date === today())) {
      const li = ul.createEl('li', { cls: 'wt-eod-row is-was' });
      li.createSpan({ cls: 'wt-eod-check', text: '✓', attr: { 'aria-hidden': 'true' } });
      v.wtRich(li.createSpan({ cls: 'wt-eod-name' }), `${d.id ? `${d.id} ` : ''}${d.title}`);
    }
    for (const k of this.wtCands) {
      const t = m.tasks.get(k);
      const on = this.wtTicked.has(k);
      const li = ul.createEl('li', { cls: 'wt-eod-row' });
      const b = li.createEl('button', { cls: 'wt-eod-item' + (on ? ' is-on' : ''), attr: { type: 'button', 'aria-pressed': String(on) } });
      b.createSpan({ cls: 'wt-eod-check', text: on ? '✓' : '', attr: { 'aria-hidden': 'true' } });
      v.wtRich(b.createSpan({ cls: 'wt-eod-name' }), `${t.id ? `${t.id} ` : ''}${t.title}`);
      b.onclick = () => {
        if (on) this.wtTicked.delete(k); else this.wtTicked.add(k);
        if (this.wtMai === k) this.wtMai = undefined;
        this.wtDraw();
        const again = this.contentEl.querySelector(`.wt-eod-item[data-key="${k}"]`);
        if (again && again.focus) again.focus();
      };
      b.dataset.key = k;
    }
    if (!ul.children.length) ul.createEl('li', { cls: 'wt-empty', text: 'Làm ngay và Hôm nay đang trống.' });

    const s2 = c.createEl('section', { cls: 'wt-eod-sec' });
    s2.createEl('h3', { cls: 'wt-eod-q', text: 'Mai làm gì đầu tiên?' });
    const picks = this.wtPicks();
    if (this.wtMai === undefined) this.wtMai = this.wtMaiText ? null : picks[0] || null;
    const row = s2.createDiv({ cls: 'wt-eod-picks', attr: { role: 'radiogroup' } });
    for (const k of picks) {
      const t = m.tasks.get(k);
      const on = this.wtMai === k && !this.wtMaiText;
      const b = row.createEl('button', { cls: 'wt-eod-pick' + (on ? ' is-on' : ''), attr: { type: 'button', role: 'radio', 'aria-checked': String(on) } });
      v.wtRich(b, `${t.id ? `${t.id} ` : ''}${t.title}`);
      b.onclick = () => { this.wtMai = k; this.wtMaiText = ''; this.wtDraw(); };
    }
    const other = s2.createEl('input', { type: 'text', cls: 'wt-input wt-eod-other', attr: { placeholder: picks.length ? 'hoặc gõ việc khác…' : 'Gõ việc đầu tiên cho mai…' } });
    other.value = this.wtMaiText;
    other.addEventListener('input', () => {
      const was = !!this.wtMaiText;
      this.wtMaiText = other.value;
      if (!!this.wtMaiText !== was) for (const p of row.children) { p.removeClass('is-on'); p.setAttr('aria-checked', 'false'); }
      if (!this.wtMaiText.trim()) this.wtMai = undefined;
    });
    other.addEventListener('keydown', (e) => { if (!e.isComposing && e.key === 'Enter') { e.preventDefault(); this.wtSave(); } });

    const foot = c.createDiv({ cls: 'wt-eod-foot' });
    const save = foot.createEl('button', { cls: 'wt-btn wt-btn-primary wt-eod-save', text: 'Lưu và đóng ngày' });
    save.onclick = () => this.wtSave();
    foot.createSpan({ cls: 'wt-d-hint', text: 'Ctrl+Enter để lưu' });
    const later = foot.createEl('button', { cls: 'wt-btn wt-btn-quiet wt-eod-later', text: 'Để sau' });
    later.onclick = () => this.close();
  }

  async wtSave() {
    if (this.wtSaving) return;
    this.wtSaving = true;
    const v = this.wtView;
    try {
      for (const k of this.wtCands.filter((x) => this.wtTicked.has(x))) if (v.model.tasks.has(k)) await v.wtComplete(k);
      const m = v.model;
      const done = m.done.filter((d) => d.date === today()).map((d) => clean(d.title)).filter(Boolean);
      let xong = normMulti(m.eod.xong || '');
      const add = done.filter((x) => !xong.includes(x));
      if (add.length) xong = xong ? `${xong}; ${add.join('; ')}` : add.join('; ');
      let mai = this.wtMaiText.trim();
      let maiKey = null;
      if (!mai && this.wtMai && m.tasks.has(this.wtMai)) {
        const t = m.tasks.get(this.wtMai);
        maiKey = this.wtMai;
        mai = `${t.id ? `${t.id} – ` : ''}${clean(t.title)}`;
      }
      await v.wtCommit((mm) => {
        mm.eod.xong = xong;
        if (mai) mm.eod.mai = mai;
        if (maiKey && !mm.now.includes(maiKey) && !mm.today.includes(maiKey) && mm.today.length < TODAY_LIMIT) mm.today.unshift(maiKey);
        else if (maiKey && mm.today.includes(maiKey)) mm.today = [maiKey, ...mm.today.filter((x) => x !== maiKey)];
      }, null, 'Đã đóng ngày.');
      this.close();
      new Notice(mai ? `Đã đóng ngày. Mai bắt đầu: ${mai}` : 'Đã đóng ngày. Nghỉ thôi.');
    } finally {
      this.wtSaving = false;
    }
  }

  onClose() {
    if (this.wtTimer) { window.clearInterval(this.wtTimer); this.wtTimer = null; }
    this.contentEl.empty();
  }
}
