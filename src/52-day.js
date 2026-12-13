/* ================= sức trong ngày, bước nhỏ nhất, kết thúc ngày ================= */
const STEP_GUESS = 2; // việc chưa chia bước: tạm tính 2 bước
const TINY_EXAMPLES = [
  'mở file và đọc lại 5 dòng đầu', 'viết tiêu đề cho email', 'nhắn hỏi @ai đó một câu', 'tạo nhánh git mới',
  'liệt kê 3 thứ còn thiếu', 'mở tài liệu, đọc mục lục', 'chạy lại test một lần', 'viết một câu mở đầu',
];

wtMixin(WashiBoard, {
  /* Số bước còn lại của Làm ngay + Hôm nay so với sức trong ngày (cài đặt dayCapacity, 0 = tắt). */
  wtDayLoad() {
    const m = this.model;
    const keys = [...new Set([...m.now, ...m.today])].filter((k) => m.tasks.has(k));
    let steps = 0;
    let guess = 0;
    const per = [];
    for (const k of keys) {
      const inf = this.info && this.info.get(k);
      const all = inf && inf.steps ? inf.steps.filter((x) => String(x.text || '').trim()) : [];
      const n = all.length ? all.filter((x) => !x.done).length : STEP_GUESS;
      if (!all.length) guess++;
      steps += n;
      per.push({ key: k, n, now: m.now.includes(k) });
    }
    const cap = Math.max(0, +this.s.dayCapacity || 0);
    const heavy = per.filter((x) => !x.now && m.today.includes(x.key)).sort((a, b) => b.n - a.n)[0] || null;
    return { steps, guess, cap, over: cap > 0 && steps > cap, heavy };
  },

  wtDrawLoad(sec) {
    const L = this.wtDayLoad();
    if (!L.over || this.s.loadOk === today()) return;
    const box = sec.createDiv({ cls: 'wt-load', attr: { role: 'status' } });
    box.createSpan({ cls: 'wt-load-text', text: `Hơi nhiều cho một ngày: còn ${L.guess ? 'khoảng ' : ''}${L.steps} bước, sức bạn chừng ${L.cap}.` });
    if (L.guess) box.createSpan({ cls: 'wt-load-note', text: `Việc chưa chia bước tạm tính ${STEP_GUESS} bước.` });
    const act = box.createDiv({ cls: 'wt-load-act' });
    if (L.heavy) {
      const t = this.model.tasks.get(L.heavy.key);
      wtLabelBtn(act, 'arrow-down', `Bỏ ${t.id || 'việc nặng nhất'} khỏi Hôm nay`, 'wt-btn wt-btn-quiet wt-load-move',
        () => this.wtCommit((mm) => { mm.today = mm.today.filter((x) => x !== L.heavy.key); }, null, `Đã bỏ ${t.id || 'việc'} khỏi Hôm nay. Việc vẫn nằm trong Backlog.`));
    }
    const ok = act.createEl('button', { cls: 'wt-btn wt-btn-quiet wt-load-ok', text: 'Vẫn làm' });
    ok.onclick = async () => { this.s.loadOk = today(); await this.plugin.saveSettings(); this.wtRender(); };
  },

  /* Hỏi "bước đầu tiên nhỏ nhất" rồi chèn nó làm bước kế tiếp. */
  wtAskTiny(onAdd) {
    const ex = TINY_EXAMPLES[Math.floor(Math.random() * TINY_EXAMPLES.length)];
    const p = new WashiPrompt(this.app, {
      title: 'Bước đầu tiên nhỏ nhất là gì?', placeholder: `vd: ${ex}`,
      hint: 'Một việc làm được trong 5 phút. Enter để đặt nó làm bước kế tiếp.',
      emptyMsg: 'Gõ một bước thật nhỏ, vd: mở file, viết một câu.',
      onSubmit: (v) => onAdd(v),
    });
    this.wtPrompt = p;
    p.open();
    return p;
  },

  wtOpenEod() {
    if (!this.model) return null;
    if (this.wtEodModal && this.wtEodModal.isOpen) return this.wtEodModal;
    const md = new WashiEod(this);
    this.wtEodModal = md;
    md.open();
    return md;
  },
});
