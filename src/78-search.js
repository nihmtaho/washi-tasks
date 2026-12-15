/* ================= tìm kiếm toàn cục ================= */
/* Tách chuỗi gốc thành các đoạn theo chỗ khớp đầu tiên của fq đã bỏ dấu. */
function wtMarkSegments(text, fq) {
  const s = String(text || '');
  const needle = foldVi(fq || '');
  if (!needle) return [{ text: s, hit: false }];
  const chars = Array.from(s);
  let folded = '';
  const map = [];
  for (let i = 0; i < chars.length; i++) {
    const f = foldVi(chars[i]);
    for (let k = 0; k < f.length; k++) map.push(i);
    folded += f;
  }
  const at = folded.indexOf(needle);
  if (at < 0) return [{ text: s, hit: false }];
  const start = map[at];
  const end = map[at + needle.length - 1] + 1;
  const out = [];
  const before = chars.slice(0, start).join('');
  if (before) out.push({ text: before, hit: false });
  out.push({ text: chars.slice(start, end).join(''), hit: true });
  const after = chars.slice(end).join('');
  if (after) out.push({ text: after, hit: false });
  return out;
}

class WashiSearchModal extends Modal {
  constructor(view) { super(view.app); this.wtView = view; this.wtResults = []; this.wtSel = 0; this.wtQuery = ''; this.wtInput = null; }
  onOpen() {
    this.modalEl.addClass('wt');
    this.modalEl.addClass('wt-search-modal');
    this.modalEl.toggleClass('wt-dark', !!(this.wtView.plugin.isDark && this.wtView.plugin.isDark()));
    if (!this.wtScoped) { this.wtScoped = true; wtScopeSave(this.scope); }
    this.wtDraw();
  }
  wtDraw() {
    const c = this.contentEl;
    c.empty();
    c.createEl('h2', { cls: 'wt-zoom-title', text: 'Tìm kiếm' });
    const input = c.createEl('input', {
      type: 'search', cls: 'wt-input wt-search-input',
      attr: { placeholder: 'Tìm tiêu đề, bước, callout, nhật ký, Inbox…', 'aria-label': 'Tìm kiếm task' },
    });
    this.wtInput = input;
    input.addEventListener('input', () => this.wtUpdate(input.value));
    input.addEventListener('keydown', (e) => {
      if (e.isComposing) return;
      if (e.key === 'Escape') { e.preventDefault(); this.close(); return; }
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault();
        if (!this.wtResults.length) return;
        this.wtSel = (this.wtSel + (e.key === 'ArrowDown' ? 1 : -1) + this.wtResults.length) % this.wtResults.length;
        this.wtPaintResults();
      } else if (e.key === 'Enter') {
        e.preventDefault();
        const r = this.wtResults[this.wtSel];
        if (r) this.wtPick(r);
      }
    });
    this.wtResultEl = c.createDiv({ cls: 'wt-search-results' });
    this.wtUpdate('');
    input.focus();
  }
  wtUpdate(q) {
    this.wtQuery = String(q || '');
    this.wtResults = this.wtSearch(this.wtQuery);
    this.wtSel = 0;
    this.wtPaintResults();
  }
  wtSearch(q) {
    const v = this.wtView;
    const fq = foldVi(String(q || '').trim());
    if (!fq || !v.model) return [];
    const out = [];
    const seen = new Set();
    const rawHit = (raw) => {
      for (const line of String(raw || '').split('\n')) {
        const t = line.trim();
        if (!t || !foldVi(t).includes(fq)) continue;
        const s = t.replace(/^>\s*-?\s*/, '');
        if (s.length <= 160) return s;
        const segs = wtMarkSegments(s, fq);
        const hitSeg = segs.find((x) => x.hit);
        if (!hitSeg) return s.slice(0, 160);
        const hitAt = segs[0].hit ? 0 : segs[0].text.length;
        const hitEnd = hitAt + hitSeg.text.length;
        if (hitEnd <= 160) return s.slice(0, 160);
        let start = Math.max(0, hitAt - 40);
        let end = Math.min(s.length, hitEnd + 40);
        const pre = start > 0 ? 1 : 0;
        const post = end < s.length ? 1 : 0;
        const max = Math.max(hitEnd - hitAt, 160 - pre - post);
        if (end - start > max) {
          const spare = Math.max(0, max - (hitEnd - hitAt));
          const left = Math.min(hitAt - start, Math.floor(spare / 2));
          start = hitAt - left;
          end = Math.max(hitEnd, start + max);
          if (end > s.length) { end = s.length; start = Math.max(0, end - max); }
        }
        return (start > 0 ? '…' : '') + s.slice(start, end) + (end < s.length ? '…' : '');
      }
      return '';
    };
    for (const t of v.model.tasks.values()) {
      const inf = v.info.get(t.key) || {};
      const steps = inf.steps || [];
      const step = steps.find((s) => foldVi(s.text).includes(fq));
      const titleHit = foldVi(`${t.id || ''} ${t.title || ''}`).includes(fq);
      const rawSnippet = rawHit(inf.raw);
      if (!titleHit && !step && !rawSnippet) continue;
      seen.add(t.key);
      const snippet = rawSnippet || (step ? step.text : '');
      out.push({ type: 'task', key: t.key, label: `${t.id || ''} ${t.title || ''}`.trim(), snippet });
      if (out.length >= 30) return out;
    }
    for (let i = 0; i < v.model.inbox.length; i++) {
      const text = v.model.inbox[i];
      if (foldVi(text).includes(fq)) out.push({ type: 'inbox', index: i, label: 'Inbox', snippet: text.slice(0, 160) });
      if (out.length >= 30) return out;
    }
    return out;
  }
  wtPaintResults() {
    const el = this.wtResultEl;
    if (!el) return;
    el.empty();
    const q = this.wtQuery.trim();
    if (!q) { el.createEl('p', { cls: 'wt-empty', text: 'Gõ từ khoá để tìm task, bước, callout, nhật ký hoặc Inbox.' }); return; }
    if (!this.wtResults.length) { el.createEl('p', { cls: 'wt-empty wt-search-empty', text: 'Không có kết quả khớp.' }); return; }
    const ul = el.createEl('ul', { cls: 'wt-search-list' });
    this.wtResults.forEach((r, i) => {
      const li = ul.createEl('li', { cls: 'wt-search-item' + (i === this.wtSel ? ' is-selected' : ''), attr: { tabindex: '-1' } });
      const paint = (cls, text) => {
        const span = li.createSpan({ cls });
        for (const seg of wtMarkSegments(text, q)) {
          if (seg.hit) span.createSpan({ cls: 'wt-search-hl', text: seg.text });
          else span.createSpan({ text: seg.text });
        }
      };
      paint('wt-search-label', r.label);
      if (r.snippet) paint('wt-search-snippet', r.snippet);
      li.onclick = () => this.wtPick(r);
    });
  }
  wtPick(r) {
    const v = this.wtView;
    if (r.type === 'task') {
      const t = v.model.tasks.get(r.key);
      this.close();
      if (t) v.wtOpenDetail(t);
      return;
    }
    if (r.type === 'inbox') {
      this.close();
      const inp = v.contentEl.querySelector('.wt-inbox-input');
      if (inp && inp.focus) inp.focus();
    }
  }
  onClose() { this.contentEl.empty(); if (this.wtView.wtSearch === this) this.wtView.wtSearch = null; }
}
