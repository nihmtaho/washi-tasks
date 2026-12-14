/* ================= bước nhỏ nhất, kết thúc ngày ================= */
const TINY_EXAMPLES = [
  'mở file và đọc lại 5 dòng đầu', 'viết tiêu đề cho email', 'nhắn hỏi @ai đó một câu', 'tạo nhánh git mới',
  'liệt kê 3 thứ còn thiếu', 'mở tài liệu, đọc mục lục', 'chạy lại test một lần', 'viết một câu mở đầu',
];

wtMixin(WashiBoard, {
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
