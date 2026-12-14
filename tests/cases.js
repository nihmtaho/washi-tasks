/* Các ca test. Chạy: python build.py --test rồi node tests/.bundle.js */
const WashiTasks = module.exports;
const R = { pass: 0, fail: [] };
const ok = (c, msg) => { if (c) R.pass++; else R.fail.push(msg); };
const eq = (a, b, msg) => ok(JSON.stringify(a) === JSON.stringify(b), `${msg}\n     nhận: ${JSON.stringify(a)}\n     cần:  ${JSON.stringify(b)}`);
const MGR = 'tasks/task-manager.md';

async function env(extra = {}, settings = {}) {
  const app = makeApp(Object.assign({}, FIXTURES, extra));
  const plugin = new WashiTasks(app);
  await plugin.onload();
  Object.assign(plugin.settings, { lastDay: today() }, settings);
  const view = new WashiBoard({ app }, plugin);
  await view.onOpen();
  return { app, plugin, view, j: plugin.j, fs: app.fsys };
}
const rendered = (v) => !v.contentEl.textAll().includes('Không vẽ được');
const flush = (j) => j.close();
/* Chờ các promise đang chạy xong (không dùng setTimeout để chạy được cả nơi không có hẹn giờ). */
const settle = async (n = 300) => { for (let i = 0; i < n; i++) await Promise.resolve(); };

async function run(name, fn) {
  const before = R.fail.length;
  try { await fn(); } catch (e) { R.fail.push(`${name}: lỗi ${e.stack.split('\n').slice(0, 3).join(' / ')}`); }
  console.log(`${R.fail.length === before ? '✓' : '✗'} ${name}`);
}

(async () => {
  await run('đọc rồi ghi task-manager.md không đổi gì', async () => {
    const t = FIXTURES[MGR];
    const same = (a, b) => a.replace(/^updated: .*$/m, '') === b.replace(/^updated: .*$/m, '');
    eq(same(serializeManager(t, parseManager(t)), t), true, 'ghi lại phải giữ nguyên file');
  });

  await run('markdown trong dòng', async () => {
    const n = parseInline('**đậm** @Tuấn `x*y` a@b.com ==hl== ~~cũ~~');
    eq(n.filter((x) => x.k !== 'text').map((x) => x.k), ['b', 'at', 'code', 'mark', 's'], 'các loại định dạng');
  });

  await run('phát hiện lệch trạng thái giữa bảng và file', async () => {
    const { view } = await env();
    eq(view.drift.map((d) => [d.id, d.file, d.board]), [['TASK-001', 'blocked', 'doing']], 'TASK-001 lệch');
    ok(view.contentEl.textAll().includes('Trạng thái khác nhau'), 'banner lệch hiện ra');
    ok(rendered(view), 'bảng vẽ không lỗi');
  });

  await run('sửa lệch theo file rồi hoàn tác', async () => {
    const { view, j, fs } = await env();
    const before = fs.get(MGR);
    await view.wtFixDrift(view.drift, 'file');
    eq(laneOf(view.model, 'TASK-001'), 'blocked', 'TASK-001 sang Bị chặn');
    ok(!view.model.now.includes('TASK-001'), 'gỡ khỏi Làm ngay');
    flush(j);
    ok(NOTICES.some((n) => n.frag && n.msg.includes('Hoàn tác')), 'thông báo có nút Hoàn tác');
    await j.undo();
    eq(fs.get(MGR) === before, true, 'hoàn tác khôi phục task-manager.md');
  });

  await run('sửa lệch theo bảng ghi vào file', async () => {
    const { view, fs } = await env();
    await view.wtFixDrift(view.drift, 'board');
    ok(/status: Doing/.test(fs.get('tasks/items/TASK-001.md')), 'file TASK-001 thành Doing');
    eq(view.drift.length, 0, 'hết lệch');
  });

  await run('file task chưa có trên bảng', async () => {
    const extra = { 'tasks/items/TASK-005.md': '---\nid: TASK-005\nstatus: Blocked\npriority: P1\ndue: 2026-12-20\n---\n\n# TASK-005 – Chờ quyền DB của @Tuấn\n' };
    const { view, fs } = await env(extra);
    eq(view.orphans.map((f) => f.basename), ['TASK-005'], 'thấy TASK-005');
    await view.wtAddOrphans(view.orphans);
    eq(laneOf(view.model, 'TASK-005'), 'blocked', 'vào cột Bị chặn');
    ok(fs.get(MGR).includes('| [TASK-005](items/TASK-005.md) | Chờ quyền DB của @Tuấn 🔴 |'), 'ghi dòng vào bảng markdown');
    ok(view.people.has('Tuấn'), 'nhận ra @Tuấn');
  });

  await run('đóng dấu xong, lưu trữ rồi hoàn tác', async () => {
    const { view, j, fs } = await env();
    const mgr = fs.get(MGR);
    const t2 = fs.get('tasks/items/TASK-002.md');
    await view.wtComplete('TASK-002');
    ok(fs.has('tasks/items/archived/TASK-002.md') && !fs.has('tasks/items/TASK-002.md'), 'file vào archived');
    flush(j);
    await j.undo();
    ok(fs.has('tasks/items/TASK-002.md') && !fs.has('tasks/items/archived/TASK-002.md'), 'file về chỗ cũ');
    eq(fs.get('tasks/items/TASK-002.md') === t2, true, 'nội dung TASK-002 như cũ');
    eq(fs.get(MGR) === mgr, true, 'task-manager.md như cũ');
  });

  await run('tạo task từ Inbox rồi hoàn tác', async () => {
    const { view, j, fs } = await env();
    await view.wtCommit((m) => m.inbox.unshift('Gọi @Hà về spec'));
    flush(j);
    await view.wtNewTask('Gọi @Hà về spec', 0);
    ok(fs.has('tasks/items/TASK-003.md'), 'tạo TASK-003');
    flush(j);
    await j.undo();
    ok(!fs.has('tasks/items/TASK-003.md'), 'hoàn tác xoá file vừa tạo');
    ok(fs.get(MGR).includes('- Gọi @Hà về spec'), 'Inbox có lại dòng cũ');
  });

  await run('tự cập nhật khi sửa status trong file', async () => {
    const { app, view, j, fs } = await env();
    j.self.clear();
    fs.set('tasks/items/TASK-002.md', fs.get('tasks/items/TASK-002.md').replace('status: Todo', 'status: Blocked'));
    view.wtOnFile(app.F('tasks/items/TASK-002.md'));
    await view.wtReload(false);
    eq(laneOf(view.model, 'TASK-002'), 'blocked', 'TASK-002 sang Bị chặn');
    ok(!view.model.today.includes('TASK-002'), 'gỡ khỏi Hôm nay');
  });

  await run('bắt đầu ngày mới', async () => {
    const old = FIXTURES[MGR].replace('> - [x] ~~[TASK-000', '> - [x] ~~[TASK-090 – Việc cũ](items/archived/TASK-090.md)~~ · 2020-01-05\n> - [x] ~~[TASK-000')
      .replace('- Xong: ', '- Xong: gửi báo cáo').replace('- Mai làm đầu tiên: ', '- Mai làm đầu tiên: review PR #418');
    const { view, plugin, fs } = await env({ [MGR]: old }, { lastDay: '2026-12-10' });
    view.wtCheckDay();
    view.wtRender();
    ok(view.contentEl.textAll().includes('Ngày mới'), 'hiện banner ngày mới');
    ok(view.contentEl.textAll().includes('review PR #418'), 'nhắc việc định làm đầu tiên');
    view.keep.delete('TASK-002');
    await view.wtStartDay();
    const m = fs.get(MGR);
    ok(/## 2026-12-10\n- Xong: gửi báo cáo\n- Mai làm đầu tiên: review PR #418/.test(fs.get('tasks/daily-log.md') || ''), 'ghi daily-log.md');
    ok((fs.get('tasks/done-log.md') || '').includes('## 2020-01\n- [x] [TASK-090 – Việc cũ](items/archived/TASK-090.md) · 2020-01-05'), 'ghi done-log.md');
    ok(!m.includes('TASK-090'), 'gỡ việc cũ khỏi Đã xong');
    ok(m.includes('- Xong: \n') && !m.includes('gửi báo cáo'), 'xoá trống Cuối ngày');
    eq(view.model.today, [], 'bỏ TASK-002 khỏi Hôm nay');
    eq(plugin.settings.lastDay, today(), 'lưu ngày hôm nay');
  });

  await run('hẹn giờ tập trung', async () => {
    const { view, plugin } = await env();
    const now = view.model.now[0];
    const btn = view.contentEl.querySelectorAll('.wt-timer-start')[1];
    ok(!!btn, 'có nút 25 phút');
    btn.click();
    eq([plugin.settings.focus.key, plugin.settings.focus.mins], [now, 25], 'bắt đầu 25 phút');
    ok(!!view.contentEl.querySelector('.wt-ring'), 'hiện vòng đếm giờ');
    ok(/^2[45]:\d\d$/.test(view.contentEl.querySelector('.wt-timer-left').text), 'hiện thời gian còn lại');
    plugin.settings.focus.end = Date.now() - 1;
    view.wtTick();
    eq(plugin.settings.focus, null, 'hết giờ thì tắt');
    ok(NOTICES.some((n) => n.msg.includes('Hết 25 phút')), 'thông báo hết giờ');
  });

  await run('phím tắt', async () => {
    const { view, fs } = await env();
    const key = (k, extra = {}) => view.contentEl.fire('keydown', Object.assign({ key: k }, extra));
    key('j');
    eq(document.activeElement && document.activeElement.dataset.key, 'TASK-001', 'j chọn việc đầu');
    key('j');
    eq(document.activeElement.dataset.key, 'TASK-002', 'j chọn việc kế');
    key('g');
    await settle();
    ok(view.model.tasks.get('TASK-002').urgent, 'g đánh dấu gấp');
    view.contentEl.querySelector('.wt-card[data-key="TASK-002"]').focus();
    key('x');
    await settle();
    ok(!view.model.tasks.has('TASK-002') && fs.has('tasks/items/archived/TASK-002.md'), 'x đóng dấu xong');
    key('?');
    ok(!!view.contentEl.querySelector('.wt-head-act .wt-pop'), '? mở popover phím tắt cạnh nút trên đầu trang');
    ok(view.contentEl.querySelector('.wt-keys-btn').getAttr('aria-expanded') === 'true', 'nút phím tắt báo đang mở');
    document.activeElement = null;
    key('Escape');
    ok(!view.contentEl.querySelector('.wt-pop'), 'Esc đóng popover');
    view.contentEl.querySelector('.wt-keys-btn').click();
    ok(!!view.contentEl.querySelector('.wt-pop'), 'bấm nút bàn phím mở popover');
    view.contentEl.fire('mousedown', { target: view.contentEl.querySelector('.wt-date') });
    ok(!view.contentEl.querySelector('.wt-pop'), 'bấm ra ngoài đóng popover');
  });

  await run('gợi ý @tên', async () => {
    const { view } = await env({ 'tasks/items/TASK-002.md': FIXTURES['tasks/items/TASK-002.md'] + '\n- [ ] hỏi @Tuấn và @Tuấn về DB, @Hà\n' });
    eq([...view.people.keys()].sort(), ['Hà', 'Tuấn'], 'gom tên');
    const input = { value: 'gọi @tu', selectionStart: 7, setAttr() {}, addEventListener() {}, getBoundingClientRect: () => ({ left: 0, top: 0, bottom: 10, width: 300 }), setSelectionRange(a) { this.selectionStart = a; } };
    const sg = new LinkSuggest(view, input, 'inline');
    sg.update();
    eq(sg.items.map((x) => x.person), ['Tuấn'], 'gợi ý Tuấn (không dấu vẫn khớp)');
    sg.pick(0);
    eq(input.value, 'gọi @Tuấn ', 'chèn tên');
  });

  await run('gợi ý link vẫn chạy', async () => {
    const { view } = await env();
    const input = { value: 'xem [[TASK-00', selectionStart: 13, setAttr() {}, addEventListener() {}, getBoundingClientRect: () => ({ left: 0, top: 0, bottom: 10, width: 300 }), setSelectionRange() {} };
    const sg = new LinkSuggest(view, input, 'inline');
    sg.update();
    ok(sg.items.length >= 2, 'có gợi ý note');
    sg.pick(0);
    ok(/^xem \[\[TASK-00\d\]\]$/.test(input.value), `chèn wiki link: ${input.value}`);
  });

  await run('hộp chi tiết: sửa domain rồi hoàn tác', async () => {
    const { view, j, fs } = await env();
    const before = fs.get('tasks/items/TASK-002.md');
    view.wtOpenDetail(view.model.tasks.get('TASK-002'));
    const md = view.detail;
    await md.wtRefresh();
    ok(md.contentEl.labels().includes('Đóng dấu xong'), 'có nút đóng dấu');
    await md.wtRun(() => md.wtFmSet('domain', 'japanese'));
    ok(/domain: japanese/.test(fs.get('tasks/items/TASK-002.md')), 'ghi domain');
    flush(j);
    await j.undo();
    eq(fs.get('tasks/items/TASK-002.md') === before, true, 'hoàn tác domain');
  });

  await run('hộp chi tiết: xoá rồi hoàn tác', async () => {
    const { view, j, fs } = await env();
    const before = fs.get('tasks/items/TASK-002.md');
    const mgr = fs.get(MGR);
    view.wtOpenDetail(view.model.tasks.get('TASK-002'));
    await view.detail.wtRefresh();
    await view.detail.wtRemove();
    ok(!fs.has('tasks/items/TASK-002.md'), 'đã xoá file');
    flush(j);
    await j.undo();
    eq(fs.get('tasks/items/TASK-002.md') === before, true, 'file được tạo lại');
    eq(fs.get(MGR) === mgr, true, 'bảng như cũ');
  });

  await run('giao diện tối', async () => {
    const { view, plugin } = await env();
    ok(!view.contentEl.hasClass('wt-dark'), 'mặc định sáng');
    plugin.settings.theme = 'dark';
    view.wtRender();
    ok(view.contentEl.hasClass('wt-dark'), 'chuyển sang tối');
    plugin.settings.theme = 'auto';
    document.body.addClass('theme-dark');
    view.wtRender();
    ok(view.contentEl.hasClass('wt-dark'), 'tự theo theme tối của Obsidian');
    document.body.removeClass('theme-dark');
  });

  await run('callout trong file task: đọc và ghi lại không đổi', async () => {
    const t1 = FIXTURES['tasks/items/TASK-001.md'];
    const t2 = FIXTURES['tasks/items/TASK-002.md'];
    const b = readCallouts(t1);
    eq(b.detail, '**Vì sao làm:** Task dev mẫu, sinh ra từ TASK-002.\n\n**Dev:** repo/branch · PR · cách test', 'Chi tiết nhiều dòng, giữ dòng trống');
    eq(b.links.split('\n'), ['- Task cha: [TASK-002](TASK-002.md)', '- Domain: [TASKS](../../domains/1.4.7.9-02-poc-autotest/TASKS.md) · [RESOURCES](../../domains/1.4.7.9-02-poc-autotest/RESOURCES.md)'], 'Liên kết');
    eq(b.blocked, '', 'Bị chặn chỉ có gạch đầu dòng mẫu thì coi là rỗng');
    eq(b.log, '- 2026-12-11:', 'Nhật ký');
    for (const k of ['detail', 'links']) eq(applyCallout(t1, k, b[k]) === t1, true, `ghi lại ${k} không đổi file`);
    eq(applyCallout(t2, 'log', readCallouts(t2).log) === t2, true, 'ghi lại Nhật ký TASK-002 không đổi file');
    const once = applyCallout(t1, 'log', b.log);
    eq(applyCallout(once, 'log', readCallouts(once).log) === once, true, 'ghi lại lần hai ổn định');
  });

  await run('callout: sửa nhiều dòng chỉ đổi đúng callout đó', async () => {
    const t1 = FIXTURES['tasks/items/TASK-001.md'];
    const body = 'dòng 1 [[TASK-002]]\n\n- ý a\n  - ý con\n> trích dẫn\n```\ncode\n```';
    const out = applyCallout(t1, 'detail', body);
    eq(readCallouts(out).detail, body, 'đọc lại đúng nội dung vừa ghi');
    ok(out.includes('> [!note]- 📎 Chi tiết\n> dòng 1 [[TASK-002]]\n>\n> - ý a\n>   - ý con\n> > trích dẫn\n> ```\n> code\n> ```\n\n> [!info]- 🔗 Liên kết'), 'thêm "> " vào từng dòng, giữ tiêu đề và thứ tự');
    eq(readCallouts(out).links, readCallouts(t1).links, 'Liên kết không đổi');
    eq(out.split('> [!info]')[1], t1.split('> [!info]')[1], 'phần sau Chi tiết giữ nguyên từng chữ');
    eq(applyCallout(out, 'detail', '') .includes('> [!note]- 📎 Chi tiết\n\n'), true, 'xoá hết chữ thì còn tiêu đề callout');
    const evil = applyCallout(t1, 'detail', 'a\n[!warning] b');
    eq(readCallouts(evil).blocked, '', 'dòng giống tiêu đề callout không tách callout mới');
    eq((evil.match(/^> \[!\w+\]/gm) || []).length, 4, 'vẫn đúng 4 callout');
  });

  await run('callout thiếu: tạo theo thứ tự mẫu, giữ nội dung lạ', async () => {
    const head = FIXTURES['tasks/items/TASK-002.md'].split('> [!note]')[0];
    const heads = (t) => (t.match(/^> \[!\w+\][+-]? (.*)$/gm) || []).map((l) => l.replace(/^> \[!\w+\][+-]? /, ''));
    let t = head.replace(/\s+$/, '') + '\n\n## Ghi chú riêng\nđừng đụng vào\n\n> [!tip] Mẹo\n> giữ nguyên\n';
    t = applyCallout(t, 'log', 'một dòng');
    ok(heads(t).join('|').endsWith('Nhật ký|Mẹo') || heads(t).join('|').endsWith('Nhật ký|💡 Mẹo') || heads(t).join('|').startsWith('📓 Nhật ký'), `Nhật ký đặt trước mục lạ: ${heads(t)}`);
    t = applyCallout(t, 'links', '- [[TASK-001]]');
    t = applyCallout(t, 'detail', 'vì sao');
    t = applyCallout(t, 'blocked', 'chờ @Hà');
    const h = heads(t).filter((x) => /📎|🔗|⛔|📓/.test(x));
    eq(h, ['📎 Chi tiết', '🔗 Liên kết', '⛔ Bị chặn', '📓 Nhật ký'], 'đúng thứ tự mẫu');
    eq(readCallouts(t), { detail: 'vì sao', links: '- [[TASK-001]]', blocked: 'chờ @Hà', log: 'một dòng' }, 'đọc lại đủ 4 callout');
    ok(t.includes('## Ghi chú riêng\nđừng đụng vào') && t.includes('> [!tip] Mẹo\n> giữ nguyên'), 'giữ mục và callout lạ');
    eq(otherRest(t), '## Ghi chú riêng\nđừng đụng vào\n\n> [!tip] Mẹo\n> giữ nguyên', 'otherRest chỉ còn phần lạ');
    eq(applyCallout(head, 'detail', '  \n') === head, true, 'nội dung rỗng thì không tạo callout');
    const bare = applyCallout('---\nid: X\n---\n\n# X – t\n\n## ✅ Các bước\n- [ ] a\n', 'detail', 'x');
    ok(bare.endsWith('## ✅ Các bước\n- [ ] a\n\n> [!note]- 📎 Chi tiết\n> x\n'), `tạo callout ở cuối file: ${JSON.stringify(bare)}`);
  });

  await run('Nhật ký: thêm dòng có ngày', async () => {
    const t1 = FIXTURES['tasks/items/TASK-001.md'];
    const out = applyLogEntry(t1, 'gọi\nanh Tuấn');
    eq(readCallouts(out).log, `- ${today()}: gọi\n  anh Tuấn`, 'dòng mẫu trống ở cuối được dùng lại, dòng sau thụt 2 khoảng trắng');
    const again = applyLogEntry(out, 'xong');
    eq(readCallouts(again).log, `- ${today()}: gọi\n  anh Tuấn\n- ${today()}: xong`, 'thêm vào cuối');
    eq(applyLogEntry(t1, '   ') === t1, true, 'dòng rỗng thì bỏ qua');
  });

  await run('Cuối ngày / Review tuần nhiều dòng: ghi rồi đọc lại giống hệt', async () => {
    const src = FIXTURES[MGR];
    const m = parseManager(src);
    m.eod.xong = 'gửi báo cáo\n\n- ý a\n  - ý con\nxong bước 2';
    m.eod.mai = 'review PR\n- Mai làm đầu tiên: giả';
    m.week.lam = 'tốt\n   thụt lề thêm';
    m.week.doi = 'ngủ sớm\n\n\nthức dậy sớm';
    const out = serializeManager(src, m);
    ok(out.includes('## 🌙 Cuối ngày (2 phút)\n- Xong:\n  gửi báo cáo\n\n  - ý a\n    - ý con\n  xong bước 2\n- Mai làm đầu tiên:\n  review PR\n  - Mai làm đầu tiên: giả\n'), `định dạng Cuối ngày:\n${out}`);
    ok(out.includes('> - Làm được:\n>   tốt\n>      thụt lề thêm\n> - Lần sau đổi gì:\n>   ngủ sớm\n>\n>\n>   thức dậy sớm\n'), `định dạng Review tuần:\n${out}`);
    const back = parseManager(out);
    eq([back.eod, back.week], [m.eod, m.week], 'đọc lại giống hệt');
    eq(serializeManager(out, back) === out, true, 'ghi lần hai không đổi');
    eq(back.done.length, 1, 'mục Đã xong còn nguyên');
    eq(out.slice(out.indexOf('> [!success]'), out.indexOf('> [!note]')), src.slice(src.indexOf('> [!success]'), src.indexOf('> [!note]')), 'callout Đã xong không đổi');
    const cleared = serializeManager(out, Object.assign(back, { eod: { xong: '', mai: '' }, week: { lam: '', doi: '' } }));
    eq(cleared.replace(/^updated: .*$/m, '') === src.replace(/^updated: .*$/m, ''), true, 'xoá hết thì file về đúng bản gốc');
    const hand = parseManager(src.replace('- Xong: ', '- Xong: một\n  hai').replace('> - Làm được: ', '> - Làm được: x\n>   y'));
    eq([hand.eod.xong, hand.week.lam], ['một\nhai', 'x\ny'], 'đọc được dòng tiếp nối viết tay');
  });

  await run('bảng: ô nhiều dòng Enter xuống dòng, Ctrl+Enter lưu', async () => {
    const { view, fs } = await env();
    const area = (label) => view.contentEl.querySelectorAll('.wt-field-input').find((n) => n.parent.children[0].text === label);
    const ta = area('Xong');
    ok(!!ta && ta.tag === 'textarea', 'là textarea');
    ta.value = 'dòng 1\ndòng 2';
    const enter = ta.fire('keydown', { key: 'Enter' });
    ok(!enter.defaultPrevented, 'Enter thường để xuống dòng');
    ta.fire('keydown', { key: 'Enter', ctrlKey: true });
    await settle();
    ok(fs.get(MGR).includes('- Xong:\n  dòng 1\n  dòng 2\n- Mai làm đầu tiên: \n'), 'Ctrl+Enter ghi nhiều dòng');
    eq(view.model.eod.xong, 'dòng 1\ndòng 2', 'mô hình giữ 2 dòng');
    const wa = area('Lần sau đổi gì');
    wa.value = 'một\nhai';
    wa.fire('blur');
    await settle();
    ok(fs.get(MGR).includes('> - Lần sau đổi gì:\n>   một\n>   hai'), 'rời ô thì lưu Review tuần');
    eq(area('Xong').value, 'dòng 1\ndòng 2', 'vẽ lại đúng nhiều dòng');
  });

  await run('loại task: danh mục, bỏ dấu, gõ loại mới', async () => {
    const extra = {
      'tasks/items/archived/TASK-010.md': '---\nid: TASK-010\ntype: Nghiên cứu\nstatus: Done\n---\n# TASK-010 – x\n',
      'tasks/items/TASK-011.md': '---\nid: TASK-011\ntype: Nghiên cứu\nstatus: Todo\n---\n# TASK-011 – y\n',
      'tasks/items/TASK-012.md': '---\nid: TASK-012\ntype: dev\nstatus: Todo\n---\n# TASK-012 – z\n',
      'other/TASK-013.md': '---\ntype: Bỏ qua\n---\n',
    };
    const { app, plugin, view, fs } = await env(extra);
    const cat = collectTypes(app, plugin.settings);
    eq(cat.map((t) => [t.name, t.count]), [['Dev', 2], ['Office', 1], ['Nghiên cứu', 2]], 'cài đặt + loại có trong file (kể cả lưu trữ), Dev/dev gộp một');
    eq(rankNames(cat, 'nghien').map((t) => t.name), ['Nghiên cứu'], 'bỏ dấu khi khớp');
    eq(parseTypeList('Dev, office ,Nghiên cứu;  DEV\nBug'), ['Dev', 'office', 'Nghiên cứu', 'Bug'], 'đọc danh sách trong cài đặt');
    view.wtOpenDetail(view.model.tasks.get('TASK-002'));
    const md = view.detail;
    await md.wtRefresh();
    const chip = md.contentEl.querySelectorAll('button').find((b) => b.text === 'Office');
    chip.click();
    const input = md.contentEl.querySelector('.wt-inline');
    ok(!!input, 'chip biến thành ô nhập');
    input.fire('focus');
    const list = () => document.body.querySelector('.wt-suggest');
    eq(list().querySelectorAll('.wt-suggest-name').map((n) => n.text), ['Dev', 'Office', 'Nghiên cứu'], 'ô đang có sẵn loại thì hiện đủ danh sách');
    input.value = 'nghien';
    input.fire('input');
    eq(list().querySelectorAll('.wt-suggest-name').map((n) => n.text), ['Nghiên cứu', 'Dùng "nghien"'], 'khớp không dấu, kèm lựa chọn loại mới');
    input.fire('keydown', { key: 'Enter' });
    await settle();
    ok(/type: Nghiên cứu/.test(fs.get('tasks/items/TASK-002.md')), 'Enter chọn rồi lưu luôn');
    await md.wtRefresh();
    md.contentEl.querySelectorAll('button').find((b) => b.text === 'Nghiên cứu').click();
    const i2 = md.contentEl.querySelector('.wt-inline');
    i2.value = 'Ghi chép';
    i2.fire('input');
    i2.fire('keydown', { key: 'ArrowDown' });
    i2.fire('keydown', { key: 'Enter' });
    await settle();
    ok(/type: Ghi chép/.test(fs.get('tasks/items/TASK-002.md')), 'loại mới được lưu vào type:');
    ok(!list(), 'danh sách gợi ý đã đóng');
  });

  await run('task mới dùng loại đầu tiên trong cài đặt', async () => {
    const { app, plugin, fs } = await env({}, { types: ['Research', 'Dev'] });
    fs.delete('_templates/task.md');
    const f = await plugin.createTaskFile('thử', null);
    ok(/\ntype: Research\n/.test(fs.get(f.path)), 'type: Research');
  });

  await run('domain: thư mục hay ghi chú', async () => {
    const extra = {
      'domains/Tiếng Nhật/TASKS.md': '# t',
      'domains/Tiếng Nhật/RESOURCES.md': '# r',
      'domains/japanese.md': '# j',
      'domains/1.4.7.9-02-poc-autotest/TASKS.md': '# a',
      '.obsidian/x.md': '# hidden',
    };
    const { app, view, fs } = await env(extra);
    const entries = vaultEntries(app);
    ok(!entries.some((e) => e.path.startsWith('.obsidian')), 'bỏ thư mục ẩn');
    eq(entries.find((e) => e.path === 'domains/Tiếng Nhật').folder, true, 'nhận ra thư mục');
    eq(entries.find((e) => e.path === 'domains/japanese.md').name, 'japanese', 'tên ghi chú không có .md');
    eq(rankPaths(entries, 'tieng nhat').map((e) => e.path)[0], 'domains/Tiếng Nhật', 'khớp không dấu, thư mục trước file');
    eq(rankPaths(entries, 'jap').map((e) => e.path)[0], 'domains/japanese.md', 'khớp tên ghi chú');
    eq(rankPaths(entries, 'dmnsjp').length > 0, true, 'khớp rải rác');
    eq(['domains/Tiếng Nhật', 'domains/japanese.md', 'domains/japanese', 'Tiếng Nhật', '1.4.7.9-02-poc-autotest', '[[japanese]]', 'domains/nope', ''].map((v) => resolveDomain(app, v)),
      ['folder', 'file', 'file', 'folder', 'folder', 'file', 'none', ''], 'nhận ra thư mục, ghi chú, tên trong domains/, wikilink, không có');
    view.wtOpenDetail(view.model.tasks.get('TASK-002'));
    const md = view.detail;
    await md.wtRefresh();
    md.contentEl.querySelectorAll('button').find((b) => b.text === '+ domain').click();
    const input = md.contentEl.querySelector('.wt-d-dom-input');
    ok(!!input, 'có ô domain');
    ok(/Thư mục hoặc ghi chú, vd: domains\/japanese/.test(input.attrs.placeholder), 'placeholder giải thích');
    const status = () => md.contentEl.querySelector('.wt-d-resolved').textAll().trim();
    eq(status(), '', 'chưa nhập thì chưa báo gì');
    input.value = 'tieng';
    input.fire('input');
    const rows = document.body.querySelector('.wt-suggest').querySelectorAll('.wt-suggest-item');
    eq(rows.map((r) => r.querySelector('.wt-suggest-path').text), ['domains/Tiếng Nhật', 'domains/Tiếng Nhật/TASKS.md', 'domains/Tiếng Nhật/RESOURCES.md'], 'liệt kê thư mục và file');
    eq(rows.map((r) => !!r.querySelector('.icon-folder')), [true, false, false], 'thư mục có icon thư mục');
    eq(rows.map((r) => !!r.querySelector('.icon-file-text')), [false, true, true], 'file có icon file');
    input.fire('keydown', { key: 'ArrowDown' });
    input.fire('keydown', { key: 'Enter' });
    eq(input.value, 'domains/Tiếng Nhật/TASKS.md', 'Enter chọn mục đang chọn');
    ok(status().includes('Là ghi chú'), `báo là ghi chú: ${status()}`);
    input.value = 'domains/Tiếng Nhật';
    input.fire('input');
    ok(status().includes('Là thư mục'), 'báo là thư mục');
    input.value = 'domains/khong-co';
    input.fire('input');
    ok(status().includes('Chưa thấy'), 'báo chưa thấy');
    input.value = 'domains/Tiếng Nhật';
    input.fire('keydown', { key: 'Enter' });
    input.fire('keydown', { key: 'Enter' });
    await settle();
    ok(/domain: domains\/Tiếng Nhật\n/.test(fs.get('tasks/items/TASK-002.md')), 'lưu cùng dạng chuỗi vào domain:');
  });

  await run('hộp chi tiết: sửa từng callout bằng ô riêng', async () => {
    const { view, j, fs } = await env();
    const before = fs.get('tasks/items/TASK-001.md');
    view.wtOpenDetail(view.model.tasks.get('TASK-001'));
    const md = view.detail;
    await md.wtRefresh();
    ok(md.contentEl.querySelectorAll('.wt-d-co').length === 3, 'có 3 mục: Chi tiết, Bị chặn ở giữa, Liên kết ở panel bên phải');
    ok(!!md.contentEl.querySelector('.wt-d-side'), 'có panel Nhật ký');
    ok(!md.contentEl.querySelector('.wt-d-rest-input'), 'không còn ô markdown tự do');
    const sec = (k) => md.contentEl.querySelector(`.wt-d-co-${k}`);
    sec('blocked').querySelector('.wt-d-edit').click();
    const ta = md.contentEl.querySelector('.wt-d-co-input');
    ok(!!ta && ta.tag === 'textarea', 'mở textarea cho Bị chặn');
    eq(ta.value, '', 'thân rỗng, không hiện gạch đầu dòng mẫu');
    ta.value = 'chờ @Tuấn cấp quyền DB\nhạn thứ Sáu';
    ta.fire('keydown', { key: 'Enter', ctrlKey: true });
    await settle();
    const t = fs.get('tasks/items/TASK-001.md');
    ok(t.includes('> [!warning]- ⛔ Bị chặn\n> chờ @Tuấn cấp quyền DB\n> hạn thứ Sáu\n\n> [!example]- 📓 Nhật ký'), `ghi đúng chỗ:\n${t}`);
    eq(readCallouts(t).detail, readCallouts(before).detail, 'Chi tiết không đổi');
    eq(t.split('> [!warning]')[0], before.split('> [!warning]')[0], 'phần trước Bị chặn giữ nguyên');
    flush(j);
    const add = md.contentEl.querySelector('.wt-d-log-new');
    add.value = 'đã hỏi lại';
    add.fire('keydown', { key: 'Enter' });
    await settle();
    ok(readCallouts(fs.get('tasks/items/TASK-001.md')).log.endsWith(`- ${today()}: đã hỏi lại`), 'nút ghi thêm dòng có ngày');
    flush(j);
    await j.undo();
    eq(readCallouts(fs.get('tasks/items/TASK-001.md')).log, readCallouts(before).log, 'hoàn tác dòng nhật ký');
    eq(readCallouts(fs.get('tasks/items/TASK-001.md')).blocked, 'chờ @Tuấn cấp quyền DB\nhạn thứ Sáu', 'callout Bị chặn vẫn giữ');
    const now = fs.get('tasks/items/TASK-001.md');
    ok(now.includes('> [!warning]- ⛔ Bị chặn\n> chờ @Tuấn'), 'giữ nguyên cấu trúc callout');
    void before;
  });

  await run('Nhật ký: tách, sửa, xoá từng mục rồi ghi lại giống hệt', async () => {
    const t0 = FIXTURES['tasks/items/TASK-001.md'];
    let t = applyCallout(t0, 'log', '- 2026-12-10: gọi\n  anh Tuấn\n\n  chờ trả lời\n- 2026-12-11: xong bước 1');
    const p = parseLog(readCallouts(t).log);
    eq(p.entries.map((e) => [e.date, e.text]), [['2026-12-10', 'gọi\nanh Tuấn\n\nchờ trả lời'], ['2026-12-11', 'xong bước 1']], 'đọc đủ ngày và nội dung nhiều dòng');
    eq(joinLog(p) === readCallouts(t).log, true, 'ghép lại giống hệt');
    const e1 = applyLogEdit(t, 1, 'xong cả hai bước');
    eq(readCallouts(e1).log, '- 2026-12-10: gọi\n  anh Tuấn\n\n  chờ trả lời\n- 2026-12-11: xong cả hai bước', 'chỉ mục 1 đổi, giữ ngày');
    eq(applyLogEdit(t, 0, 'gọi\nanh Tuấn\n\nchờ trả lời') === t, true, 'không đổi gì thì file giữ nguyên');
    const e2 = applyLogEdit(t, 0, 'một\nhai');
    eq(readCallouts(e2).log, '- 2026-12-10: một\n  hai\n- 2026-12-11: xong bước 1', 'sửa thành nhiều dòng');
    eq(parseLog(readCallouts(e2).log).entries[0].text, 'một\nhai', 'đọc lại đúng');
    const d = applyLogEdit(t, 0, '  ');
    eq(readCallouts(d).log, '- 2026-12-11: xong bước 1', 'nội dung rỗng thì xoá mục');
    eq(applyLogEdit(d, 0, '') !== d && readCallouts(applyLogEdit(d, 0, '')).log === '', true, 'xoá hết mục thì Nhật ký trống');
    eq(t.split('> [!example]')[0], e1.split('> [!example]')[0], 'phần trước Nhật ký không đổi');
    const pre = applyCallout(t0, 'log', 'ghi chú tự do\n- 2026-12-11: a');
    const pp = parseLog(readCallouts(pre).log);
    eq([pp.pre, pp.entries.length], [['ghi chú tự do'], 1], 'dòng không có ngày ở đầu được giữ riêng');
    eq(readCallouts(applyLogEdit(pre, -1, 'sửa ghi chú')).log, 'sửa ghi chú\n- 2026-12-11: a', 'sửa được dòng tự do');
    eq(readCallouts(applyLogEdit(pre, -1, '')).log, '- 2026-12-11: a', 'xoá dòng tự do');
  });

  await run('tags: đọc và ghi danh sách YAML', async () => {
    eq(parseTags(['a', '#B', 'a b', 'A', '']), ['a', 'B', 'a-b'], 'danh sách, bỏ #, bỏ trùng');
    eq(parseTags('x, #y  z'), ['x', 'y', 'z'], 'chuỗi cách nhau bởi dấu phẩy hoặc khoảng trắng');
    eq(parseTags(null), [], 'không có tags');
    const o = { id: 'X' };
    setFmTags(o, ['a', '#b']);
    eq(o.tags, ['a', 'b'], 'ghi dạng mảng');
    setFmTags(o, []);
    eq('tags' in o, false, 'hết tag thì bỏ khoá');
    eq(parseTags(parseYaml('tags:\n  - học\n  - dev')['tags']), ['học', 'dev'], 'đọc danh sách YAML');
    eq(parseTags(parseYaml('tags: [a, b]')['tags']), ['a', 'b'], 'đọc danh sách trong dòng');
  });

  await run('hộp chi tiết: tag thêm, gỡ, Backspace, gợi ý không dấu', async () => {
    const { view, fs } = await env({ 'notes/n.md': '---\ntags:\n  - học-tập\n---\nxin chào #deep-work' });
    view.wtOpenDetail(view.model.tasks.get('TASK-002'));
    const md = view.detail;
    await md.wtRefresh();
    const c = md.contentEl;
    ok(!!c.querySelector('.wt-tag-add'), 'có nút thêm tag');
    c.querySelector('.wt-tag-add').click();
    const input = c.querySelector('.wt-d-tag-input');
    ok(!!input, 'mở ô nhập tag');
    input.value = 'hoc';
    input.fire('input');
    const names = document.body.querySelector('.wt-suggest').querySelectorAll('.wt-suggest-name').map((n) => n.text);
    ok(names.includes('#học-tập'), `gợi ý không dấu: ${names}`);
    input.fire('keydown', { key: 'Enter' });
    await settle();
    ok(/tags:\n  - học-tập\n/.test(fs.get('tasks/items/TASK-002.md')), `ghi YAML list:\n${fs.get('tasks/items/TASK-002.md')}`);
    ok(c.textAll().includes('#học-tập'), 'chip hiện dưới tiêu đề');
    const t1 = c.querySelector('.wt-d-tag-input');
    t1.value = 'dev, #Mới';
    t1.fire('keydown', { key: 'Enter' });
    await settle();
    eq(parseTags(readFm(splitTaskDoc(fs.get('tasks/items/TASK-002.md')).fmText).tags), ['học-tập', 'dev', 'Mới'], 'thêm nhiều tag một lúc');
    const t2 = c.querySelector('.wt-d-tag-input');
    t2.fire('keydown', { key: 'Backspace' });
    await settle();
    eq(parseTags(readFm(splitTaskDoc(fs.get('tasks/items/TASK-002.md')).fmText).tags), ['học-tập', 'dev'], 'Backspace trên ô trống bỏ tag cuối');
    const x = c.querySelectorAll('.wt-tag-x')[0];
    x.click();
    await settle();
    eq(parseTags(readFm(splitTaskDoc(fs.get('tasks/items/TASK-002.md')).fmText).tags), ['dev'], 'nút × gỡ tag');
    ok(fs.get('tasks/items/TASK-002.md').includes('# TASK-002 – Tên task văn phòng'), 'thân file không đổi');
  });

  await run('thẻ trên bảng: hiện tối đa 2 tag rồi +n', async () => {
    const src = FIXTURES['tasks/items/TASK-001.md'].replace('created: 2026-12-11\n---', 'created: 2026-12-11\ntags:\n  - a\n  - b\n  - c\n---');
    const { view } = await env({ 'tasks/items/TASK-001.md': src });
    const mini = view.contentEl.querySelector('.wt-tags-mini');
    ok(!!mini, 'có tag trên thẻ');
    eq(mini.text, '#a #b +1', 'tối đa 2 tag rồi +n');
  });

  await run('hộp chi tiết: panel Nhật ký thêm, sửa, xoá và hoàn tác', async () => {
    const { view, j, fs } = await env();
    const P = 'tasks/items/TASK-001.md';
    view.wtOpenDetail(view.model.tasks.get('TASK-001'));
    const md = view.detail;
    await md.wtRefresh();
    const c = md.contentEl;
    ok(!!c.querySelector('aside.wt-d-side'), 'nhật ký nằm trong panel bên phải');
    ok(c.querySelector('.wt-d-side .wt-gh-mark').text === '記', 'tiêu đề có 記');
    const nl = c.querySelector('.wt-d-log-new');
    nl.value = 'dòng một';
    nl.fire('keydown', { key: 'Enter', shiftKey: true });
    await settle();
    eq(readCallouts(fs.get(P)).log, '- 2026-12-11:', 'Shift+Enter không ghi');
    nl.fire('keydown', { key: 'Enter' });
    await settle();
    eq(readCallouts(fs.get(P)).log, `- ${today()}: dòng một`, 'Enter ghi dòng có ngày');
    const item = () => md.contentEl.querySelectorAll('.wt-d-log-item');
    eq(item()[0].querySelector('.wt-d-log-date').text, today().slice(5), 'ngày dạng MM-DD');
    flush(j);
    item()[0].querySelector('.wt-d-log-text').click();
    const ta = md.contentEl.querySelector('.wt-d-log-input');
    ok(!!ta, 'bấm vào mục để sửa');
    ta.value = 'đã sửa\nnhiều dòng';
    ta.fire('keydown', { key: 'Enter', ctrlKey: true });
    await settle();
    eq(readCallouts(fs.get(P)).log, `- ${today()}: đã sửa\n  nhiều dòng`, 'Ctrl+Enter lưu nhiều dòng');
    flush(j);
    item()[0].querySelector('.wt-d-log-text').click();
    const ta2 = md.contentEl.querySelector('.wt-d-log-input');
    ta2.value = '';
    ta2.fire('keydown', { key: 'Enter', ctrlKey: true });
    await settle();
    eq(item().length, 0, 'xoá hết chữ thì mục biến mất');
    flush(j);
    ok(NOTICES.some((n) => n.frag && n.msg.includes('Đã xoá một dòng nhật ký')), 'có thông báo hoàn tác');
    await j.undo();
    eq(readCallouts(fs.get(P)).log, `- ${today()}: đã sửa\n  nhiều dòng`, 'hoàn tác khôi phục mục đã xoá');
  });

  await run('mẫu brainstorming và lệnh Tạo brainstorming mới', async () => {
    const tpl = FIXTURES['_templates/brainstorming.md'];
    ok(!!tpl, 'có mẫu trong fixtures');
    const heads = tpl.split('\n').filter((l) => /^## /.test(l));
    eq(heads, ['## 🎯 Mục tiêu', '## 🧭 Bối cảnh / Cần gì', '## 💡 Ý tưởng', '## ❓ Câu hỏi mở', '## ✅ Quyết định', '## ➡️ Bước tiếp theo'], 'đủ 6 mục theo thứ tự');
    ok(tpl.includes('> [!note]- 📎 Tham khảo') && tpl.includes('> [!note]- 🗂️ Giai đoạn'), 'có 2 callout cuối');
    ok(/^type: brainstorm/m.test(tpl) && /^status: Ý tưởng/m.test(tpl) && /^created: \{\{date:YYYY-MM-DD\}\}/m.test(tpl), 'frontmatter đủ');
    ok((tpl.match(/<!--/g) || []).length >= 6, 'có gợi ý <!-- --> dưới mỗi mục');
    const { app, plugin, fs } = await env();
    ok(!!plugin.cmds['new-brainstorm'] && plugin.cmds['new-brainstorm'].name === 'Tạo brainstorming mới', 'có lệnh');
    const f = await plugin.createBrainstorm('Ứng dụng học Kanji');
    eq(f && f.path, 'brainstroming/ung-dung-hoc-kanji/brainstorming.md', 'thư mục theo slug, giữ nguyên "brainstroming"');
    const t = fs.get('brainstroming/ung-dung-hoc-kanji/brainstorming.md');
    ok(t.includes('# Ứng dụng học Kanji\n') && t.includes(`created: ${today()}\n`), 'điền tiêu đề và ngày');
    ok(t.includes('⬅️ [Task Manager](../../tasks/task-manager.md)'), 'link quay lại đúng');
    ok(!t.includes('{{'), 'không còn biến mẫu');
    eq(app.opened, 'brainstroming/ung-dung-hoc-kanji/brainstorming.md', 'mở file vừa tạo');
    fs.set('brainstroming/ung-dung-hoc-kanji/brainstorming.md', `${t}\nghi chú của tôi`);
    await plugin.createBrainstorm('ung dung hoc kanji');
    ok(fs.get('brainstroming/ung-dung-hoc-kanji/brainstorming.md').endsWith('ghi chú của tôi'), 'không ghi đè note có sẵn');
    let got = null;
    const pm = new WashiPrompt(app, { title: 'Tạo brainstorming mới', onSubmit: (v) => { got = v; } });
    pm.open();
    pm.wtInput.value = '  Ý tưởng mới ';
    pm.wtInput.fire('keydown', { key: 'Enter' });
    eq([got, pm.isOpen], ['Ý tưởng mới', false], 'hộp hỏi tên: Enter gửi tên đã cắt khoảng trắng và đóng');
    eq(topicSlug('Học Tiếng Nhật N3!'), 'hoc-tieng-nhat-n3', 'slug bỏ dấu');
  });

  await run('footer phiên bản đọc từ manifest, hiện cả ở cài đặt', async () => {
    const { app, plugin, view } = await env();
    eq(view.contentEl.querySelector('.wt-version').text, 'Washi Tasks v0.18.1', 'footer trên bảng');
    plugin.manifest.version = '1.2.3';
    view.wtRender();
    eq(view.contentEl.querySelector('.wt-version').text, 'Washi Tasks v1.2.3', 'không gán cứng số phiên bản');
    const st = new WashiSettings(app, plugin);
    st.display();
    eq(st.containerEl.querySelector('.wt-version-inline').text.trim(), 'v1.2.3', 'header cài đặt');
  });

  /* ---------- fusen ---------- */
  const SD = 'tasks/sticky';
  const fz = (color, pinned, body, extra = '') => `---\ncolor: ${color}\npinned: ${pinned}\ncreated: 2026-12-01\n${extra}---\n\n${body}\n`;
  const notes = (view) => view.contentEl.querySelectorAll('.wt-fusen-note');

  await run('fusen: đọc, ghi frontmatter và thân giữ nguyên nhau', async () => {
    const src = fz('sakura', 'true', '- [ ] a\n- [x] b\n\n```\n- [ ] trong code\n```\n- [ ] c', 'mood: tốt\n');
    const r = readFusen(src);
    eq([r.color, r.pinned, r.created], ['sakura', true, '2026-12-01'], 'đọc frontmatter');
    eq(r.body.split('\n')[0], '- [ ] a', 'đọc thân');
    const w = setFusenBody(src, 'mới\n\n');
    ok(w.startsWith('---\ncolor: sakura\npinned: true\ncreated: 2026-12-01\nmood: tốt\n---\n\nmới\n'), `giữ nguyên frontmatter:\n${w}`);
    eq(setFusenBody(w, readFusen(w).body) === w, true, 'ghi lại không đổi');
    eq(readFusen('chỉ có chữ').color, 'washi', 'thiếu frontmatter thì màu washi');
    eq(readFusen(fz('đỏ', 'false', 'x')).color, 'washi', 'màu lạ về washi');
    eq(toggleNthTask(r.body, 2).split('\n').filter((l) => /\[x\]/.test(l)).length, 2, 'ô tích thứ 3 bỏ qua khối code');
    ok(toggleNthTask(r.body, 2).endsWith('- [x] c'), 'đảo đúng ô');
    ok(toggleNthTask(r.body, 1).includes('- [ ] b'), 'đảo ngược lại ô đã tích');
    eq(nextFusenColor('sora'), 'washi', 'màu quay vòng');
  });

  await run('fusen: tạo, sửa tại chỗ, đổi màu, ghim', async () => {
    const { app, view, j, fs } = await env();
    ok(!!view.contentEl.querySelector('.wt-fusen'), 'panel hiện mặc định bên phải');
    eq(view.contentEl.querySelector('.wt-fusen').querySelector('.wt-gh-mark').text, '付', 'tiêu đề có 付');
    ok(view.contentEl.textAll().includes('Chưa có fusen nào. Ghi nhanh một ý ở đây.'), 'trạng thái trống');
    await view.wtFusenNew();
    const path = [...fs.keys()].find((p) => p.startsWith(`${SD}/`));
    ok(/^tasks\/sticky\/fusen-\d{8}-\d{6}(-\d+)?\.md$/.test(path), `tên file: ${path}`);
    eq(readFusen(fs.get(path)).color, 'washi', 'màu mặc định');
    const ta = view.contentEl.querySelector('.wt-fusen-input');
    ok(!!ta, 'vào chế độ sửa ngay');
    ta.value = 'ý đầu tiên\n- [ ] việc nhỏ';
    ta.fire('keydown', { key: 'Enter', ctrlKey: true });
    await settle();
    const t = fs.get(path);
    ok(t.startsWith('---\ncolor: washi\npinned: false\ncreated:'), 'frontmatter còn nguyên sau khi sửa');
    ok(t.endsWith('\n\nTạm\n'.replace('Tạm', 'ý đầu tiên\n- [ ] việc nhỏ') ) || t.endsWith('ý đầu tiên\n- [ ] việc nhỏ\n'), `ghi thân:\n${t}`);
    ok(view.contentEl.querySelector('.wt-fusen-body').textAll().includes('ý đầu tiên'), 'hiện bản đã render');
    ok(!view.contentEl.querySelector('.wt-fusen-input'), 'thoát chế độ sửa');
    eq(view.wtFxs().timer == null, true, 'ghi của chính plugin không kích hoạt làm mới');
    flush(j);
    view.contentEl.querySelector('.wt-fusen-sw').click();
    await settle();
    ok(readFusen(fs.get(path)).color === 'sakura' && readFusen(fs.get(path)).body.startsWith('ý đầu tiên'), 'đổi màu giữ nguyên thân');
    ok(view.contentEl.querySelector('.wt-fusen-note').hasClass('c-sakura'), 'giao diện đổi theo');
    view.contentEl.querySelector('.wt-fusen-pin').click();
    await settle();
    eq(readFusen(fs.get(path)).pinned, true, 'ghim');
    ok(view.contentEl.querySelector('.wt-fusen-note').hasClass('is-pinned'), 'đánh dấu đã ghim');
    view.contentEl.querySelector('.wt-fusen-open').click();
    eq(app.opened, path, 'mở file');
  });

  await run('fusen: tạo rồi để trống thì không để lại file; Esc huỷ sửa', async () => {
    const { view, fs } = await env({ [`${SD}/a.md`]: fz('washi', 'false', 'giữ') });
    await view.wtFusenNew();
    const before = [...fs.keys()].filter((p) => p.startsWith(`${SD}/`)).length;
    eq(before, 2, 'đã tạo file mới');
    view.contentEl.querySelector('.wt-fusen-input').fire('keydown', { key: 'Enter', ctrlKey: true });
    await settle();
    eq([...fs.keys()].filter((p) => p.startsWith(`${SD}/`)), [`${SD}/a.md`], 'fusen trống bị bỏ');
    view.contentEl.querySelector('.wt-fusen-body').click();
    const ta = view.contentEl.querySelector('.wt-fusen-input');
    ta.value = 'sẽ bỏ';
    ta.fire('keydown', { key: 'Escape' });
    await settle();
    eq(readFusen(fs.get(`${SD}/a.md`)).body, 'giữ', 'Esc không lưu');
  });

  await run('fusen: xoá có xác nhận và hoàn tác', async () => {
    const orig = fz('matcha', 'false', 'sẽ xoá', 'mood: giữ\n');
    const { view, j, fs } = await env({ [`${SD}/x.md`]: orig });
    view.contentEl.querySelector('.wt-fusen-del').click();
    ok(fs.has(`${SD}/x.md`), 'chưa xoá khi mới bấm');
    ok(view.contentEl.textAll().includes('Xoá fusen này?'), 'hỏi xác nhận');
    view.contentEl.querySelector('.wt-fusen-yes').click();
    await settle();
    ok(!fs.has(`${SD}/x.md`), 'đã xoá file');
    flush(j);
    ok(NOTICES.some((n) => n.frag && n.msg.includes('Đã xoá một fusen')), 'có thông báo hoàn tác');
    await j.undo();
    await view.wtReload();
    eq(fs.get(`${SD}/x.md`), orig, 'hoàn tác khôi phục đúng nội dung và frontmatter');
    eq(notes(view).length, 1, 'panel hiện lại fusen');
  });

  await run('fusen: thứ tự ghim trước rồi mới sửa gần nhất', async () => {
    const files = {
      [`${SD}/old.md`]: fz('washi', 'false', 'cũ'), [`${SD}/new.md`]: fz('washi', 'false', 'mới'),
      [`${SD}/pin.md`]: fz('sora', 'true', 'ghim cũ'), [`${SD}/mid.md`]: fz('washi', 'false', 'giữa'),
    };
    const app0 = makeApp(Object.assign({}, FIXTURES, files));
    const mt = { old: 1, mid: 2, new: 3, pin: 0 };
    for (const k of Object.keys(mt)) app0.F(`${SD}/${k}.md`).stat = { mtime: mt[k] };
    const plugin = new WashiTasks(app0);
    await plugin.onload();
    Object.assign(plugin.settings, { lastDay: today() });
    const view = new WashiBoard({ app: app0 }, plugin);
    await view.onOpen();
    eq(notes(view).map((n) => n.dataset.path.split('/').pop()), ['pin.md', 'new.md', 'mid.md', 'old.md'], 'thứ tự');
    eq(notes(view).map((n) => n.hasClass('is-alt')), [false, true, false, true], 'xoay xen kẽ');
  });

  await run('fusen: file đổi từ bên ngoài thì panel tự làm mới', async () => {
    const { app, view, fs } = await env({ [`${SD}/a.md`]: fz('washi', 'false', 'bản đầu') });
    ok(view.contentEl.textAll().includes('bản đầu'), 'hiện bản đầu');
    fs.set(`${SD}/a.md`, fz('washi', 'false', 'bản ngoài'));
    app.emit('modify', app.F(`${SD}/a.md`));
    app.emit('modify', app.F(`${SD}/a.md`));
    await new Promise((r) => setTimeout(r, 350));
    ok(view.contentEl.textAll().includes('bản ngoài'), 'hiện bản mới sau khi debounce');
    fs.set(`${SD}/b.md`, fz('sora', 'false', 'file mới'));
    app.emit('create', app.F(`${SD}/b.md`));
    await new Promise((r) => setTimeout(r, 350));
    eq(notes(view).length, 2, 'file mới xuất hiện');
    fs.delete(`${SD}/b.md`);
    app.emit('delete', { path: `${SD}/b.md` });
    await new Promise((r) => setTimeout(r, 350));
    eq(notes(view).length, 1, 'file xoá biến mất');
  });

  await run('fusen: bấm ô tích ghi vào file; ẩn/hiện bằng phím s', async () => {
    const { view, fs } = await env({ [`${SD}/a.md`]: fz('washi', 'false', '- [ ] một\n- [ ] hai') });
    const body = view.contentEl.querySelector('.wt-fusen-body');
    const b1 = body.createEl('input', { cls: 'task-list-item-checkbox', type: 'checkbox' });
    const b2 = body.createEl('input', { cls: 'task-list-item-checkbox', type: 'checkbox' });
    void b1;
    body.fire('click', { target: b2 });
    await settle();
    eq(readFusen(fs.get(`${SD}/a.md`)).body, '- [ ] một\n- [x] hai', 'ô tích thứ 2 được đảo trong file');
    ok(!view.contentEl.querySelector('.wt-fusen-input'), 'bấm ô tích không vào chế độ sửa');
    document.activeElement = null;
    const key = (k) => view.wtKey({ key: k, preventDefault() {} });
    key('s');
    await settle();
    ok(!view.contentEl.querySelector('.wt-fusen'), 's ẩn panel');
    eq(view.plugin.settings.stickyOpen, false, 'lưu trạng thái mở/đóng, giữ nguyên bên đã chọn');
    eq(view.plugin.settings.stickySide, 'right', 'không ghi đè vị trí bằng hidden');
    key('s');
    await settle();
    ok(!!view.contentEl.querySelector('.wt-fusen'), 's hiện lại panel');
    ok(view.contentEl.querySelector('.wt-head-act').querySelector('.wt-fusen-btn'), 'có nút ở đầu bảng');
    view.plugin.settings.stickySide = 'left';
    view.wtRender();
    eq(view.contentEl.querySelector('.wt-shell').children[0].hasClass('wt-fusen'), true, 'bên trái thì panel đứng trước');
  });

  await run('fusen: bố cục theo bề rộng pane (lề / ngăn kéo / ẩn)', async () => {
    const L = (o) => fusenLayout(Object.assign({ side: 'right', open: true, width: 2000, pageMax: 1152 }, o));
    eq(L({}).mode, 'wide', 'pane rộng: nằm ở lề');
    eq(L({}).w, 360, 'chiều rộng bị chặn ở 360');
    eq(L({ width: 1750 }).w, 267, 'lề 299 trừ khoảng cách 32');
    eq(L({ width: 1700 }).mode, 'drawer', 'lề không đủ 260 + 32 thì thành ngăn kéo');
    eq(L({ width: 900 }).mode, 'drawer', 'pane hẹp');
    eq(L({ width: 1750, open: false }).mode, 'none', 'đã tắt');
    eq(L({ side: 'hidden' }).mode, 'none', 'cài đặt ẩn');
    eq(L({ side: 'hidden', width: 900 }).mode, 'none', 'ẩn cả khi hẹp');
    eq(L({ width: 0 }).mode, 'wide', 'chưa đo được thì coi là rộng');

    const { view } = await env({});
    view.contentEl.clientWidth = 2000;
    view.wtRender();
    const shell = () => view.contentEl.querySelector('.wt-shell');
    ok(shell().hasClass('is-fx-wide'), 'rộng: shell có is-fx-wide');
    ok(shell().getAttr('style').includes('--wt-fx-w:360px'), 'đặt biến bề rộng');
    ok(!!view.contentEl.querySelector('.wt-fusen-empty'), 'trống vẫn hiện lời nhắn');
    ok(!!view.contentEl.querySelector('.wt-fusen-add'), 'trống vẫn có nút fusen mới');
    view.contentEl.clientWidth = 1200;
    view.wtFusenResize();
    ok(shell().hasClass('is-fx-drawer'), 'thu hẹp: chuyển sang ngăn kéo');
    ok(!shell().hasClass('is-fx-wide'), 'không còn is-fx-wide');
    view.plugin.settings.stickySide = 'left';
    view.contentEl.clientWidth = 2000;
    view.wtFusenResize();
    ok(shell().hasClass('is-fx-wide') && view.contentEl.querySelector('.wt-fusen').hasClass('is-left'), 'bên trái ở lề trái');
    view.plugin.settings.stickySide = 'hidden';
    view.wtRender();
    ok(!view.contentEl.querySelector('.wt-fusen'), 'hidden: không có panel');
  });

  await run('fusen: cài đặt cũ stickySide=hidden được khôi phục một lần', async () => {
    const { app } = await env({});
    const p = new WashiTasks(app);
    p.loadData = async () => ({ stickySide: 'hidden' });
    await p.onload();
    eq(p.settings.stickySide, 'right', 'đưa về bên phải');
    eq(p.settings.stickyMig, true, 'đánh dấu đã chuyển');
  });

  await run('fusen: kế hoạch kéo thả giữ nhóm ghim ở đầu', async () => {
    const I = (path, pinned, order = null) => ({ path, pinned, order });
    const base = [I('a', true), I('b', false), I('c', false), I('d', false)];
    const r1 = planFusenMove(base, 'd', 1);
    eq(r1.list.map((x) => x.path), ['a', 'd', 'b', 'c'], 'đưa d lên dưới a');
    eq(r1.list.map((x) => x.order), [1, 2, 3, 4], 'đánh số lại 1..n');
    eq(r1.list[1].pinned, false, 'thả dưới tờ ghim, trên tờ thường: giữ không ghim');
    const r2 = planFusenMove(base, 'c', 0);
    eq([r2.list[0].path, r2.list[0].pinned], ['c', true], 'thả lên trên tờ ghim thì ghim');
    ok(r2.changes.find((x) => x.path === 'c').pinChanged, 'ghi lại cờ ghim');
    const r3 = planFusenMove(base, 'a', 3);
    eq([r3.list[3].path, r3.list[3].pinned], ['a', false], 'kéo tờ ghim xuống cuối thì bỏ ghim');
    eq(planFusenMove(base, 'b', 1).changes.length, 0, 'thả về chỗ cũ không ghi gì');
    eq(planFusenMove(base, 'x', 0).changes.length, 0, 'tờ lạ bỏ qua');
    const done = [I('a', false, 1), I('b', false, 2), I('c', false, 3)];
    eq(planFusenMove(done, 'c', 1).changes.map((x) => x.path), ['c', 'b'], 'chỉ ghi các tờ đổi số');
    const s = sortFusen([I('o2', false, 2), I('new', false), I('o1', false, 1), I('p', true, 9)]);
    eq(s.map((x) => x.path), ['p', 'new', 'o1', 'o2'], 'ghim, rồi tờ chưa xếp, rồi theo order');
    eq(readFusen(fz('washi', 'false', 'x', 'order: 3\n')).order, 3, 'đọc order');
  });

  await run('fusen: kéo thả trên panel ghi order vào file và hoàn tác một lần', async () => {
    const { view, j, fs } = await env({
      [`${SD}/a.md`]: fz('washi', 'false', 'tờ A', 'order: 1\n'),
      [`${SD}/b.md`]: fz('sora', 'false', 'tờ B', 'order: 2\n'),
      [`${SD}/c.md`]: fz('matcha', 'false', 'tờ C', 'order: 3\n'),
    });
    const order = () => [...notes(view)].map((n) => n.dataset.path.slice(-4, -3));
    eq(order(), ['a', 'b', 'c'], 'thứ tự ban đầu');
    ok([...notes(view)].every((n) => n.getAttr('draggable') === 'true'), 'mọi tờ kéo được');
    const list = view.contentEl.querySelector('.wt-fusen-list');
    const ns = [...notes(view)];
    ns.forEach((n, k) => { n.getBoundingClientRect = () => ({ left: 0, top: k * 100, bottom: k * 100 + 80, width: 300, height: 80 }); });
    const dt = { setData() {}, effectAllowed: '', dropEffect: '' };
    ns[2].fire('dragstart', { dataTransfer: dt });
    ok(ns[2].hasClass('is-lifting'), 'tờ đang kéo mờ đi');
    list.fire('dragover', { clientY: 10, dataTransfer: dt });
    ok(ns[0].hasClass('is-drop-before'), 'vạch thả trước tờ A');
    list.fire('drop', { clientY: 10, dataTransfer: dt });
    await settle();
    eq(order(), ['c', 'a', 'b'], 'C lên đầu');
    eq([readFusen(fs.get(`${SD}/c.md`)).order, readFusen(fs.get(`${SD}/a.md`)).order, readFusen(fs.get(`${SD}/b.md`)).order], [1, 2, 3], 'order ghi vào frontmatter');
    eq(readFusen(fs.get(`${SD}/a.md`)).body, 'tờ A', 'thân không đổi');
    flush(j);
    await j.undo();
    await view.wtReload();
    eq([readFusen(fs.get(`${SD}/a.md`)).order, readFusen(fs.get(`${SD}/c.md`)).order], [1, 3], 'một lần hoàn tác trả lại cả lượt');
  });

  await run('fusen: Alt+mũi tên đổi chỗ bằng bàn phím, không tooltip trên tờ', async () => {
    const { view, fs } = await env({
      [`${SD}/a.md`]: fz('washi', 'false', 'tờ A', 'order: 1\n'),
      [`${SD}/b.md`]: fz('sora', 'false', 'tờ B', 'order: 2\n'),
    });
    const body = notes(view)[1].querySelector('.wt-fusen-body');
    body.fire('keydown', { key: 'ArrowUp', altKey: true });
    await settle();
    eq([...notes(view)].map((n) => n.dataset.path), [`${SD}/b.md`, `${SD}/a.md`], 'B lên trên');
    eq(readFusen(fs.get(`${SD}/b.md`)).order, 1, 'ghi order');
    const fus = view.contentEl.querySelector('.wt-fusen');
    eq(fus.labels().filter((l) => l !== 'Ẩn fusen (s)'), [], 'không còn aria-label (tooltip) trên tờ fusen');
    ok(fus.querySelector('.wt-fusen-del').textAll().includes('Xoá'), 'nút vẫn có tên cho trình đọc màn hình');
    const add = view.contentEl.querySelector('.wt-fusen-add');
    ok(add.textAll().includes('Viết fusen mới'), 'nút tạo mới');
    ok(add.hasClass('c-matcha'), 'cờ nút mang màu của tờ sắp tạo (tờ thứ 3)');
  });

  await run('các bước: đổi chỗ trong file, dòng con đi theo', async () => {
    const t = '# T\n\n## ✅ Các bước\n- [ ] A\n  ghi chú của A\n- [x] B\n- [ ] C\n\n> [!note]- 📎 Chi tiết\n> x';
    const names = (x) => stepSection(x.split('\n')).items.map((it) => it.text);
    const a = applyStep(t, { type: 'move', i: 0, to: 2 });
    eq(names(a), ['B', 'C', 'A'], 'A xuống cuối');
    ok(a.includes('- [ ] A\n  ghi chú của A\n\n> [!note]'), `dòng con đi theo A, trước dòng trống:\n${a}`);
    eq(names(applyStep(t, { type: 'move', i: 2, to: 0 })), ['C', 'A', 'B'], 'C lên đầu');
    eq(names(applyStep(t, { type: 'move', i: 1, to: 0 })), ['B', 'A', 'C'], 'B lên một bậc');
    ok(applyStep(t, { type: 'move', i: 1, to: 0 }).includes('- [x] B\n- [ ] A\n  ghi chú của A\n- [ ] C'), 'giữ trạng thái tick');
    eq(applyStep(t, { type: 'move', i: 1, to: 1 }), t, 'thả tại chỗ không đổi');
    eq(applyStep(t, { type: 'move', i: 9, to: 0 }), t, 'chỉ số lạ không đổi');
    eq(names(applyStep(t, { type: 'move', i: 0, to: 99 })), ['B', 'C', 'A'], 'to quá lớn thì về cuối');
  });

  await run('các bước: kéo thả trong hộp chi tiết và trên thẻ Làm ngay', async () => {
    const { view, j, fs } = await env();
    const P = 'tasks/items/TASK-001.md';
    const before = fs.get(P);
    const names = () => stepSection(fs.get(P).split('\n')).items.map((it) => it.text);
    view.wtOpenDetail(view.model.tasks.get('TASK-001'));
    const md = view.detail;
    await md.wtRefresh();
    const lis = () => md.contentEl.querySelector('.wt-steps').children.filter((c) => c.hasClass('wt-step'));
    ok(lis().every((li) => li.getAttr('draggable') === 'true'), 'mọi bước kéo được');
    lis().forEach((li, k) => { li.getBoundingClientRect = () => ({ left: 0, top: k * 30, bottom: k * 30 + 24, width: 300, height: 24 }); });
    const ul = md.contentEl.querySelector('.wt-steps');
    const dt = { setData() {}, effectAllowed: '', dropEffect: '' };
    let stopped = false;
    lis()[1].fire('dragstart', { dataTransfer: dt, stopPropagation() { stopped = true; } });
    ok(stopped, 'không kéo theo cả thẻ task');
    ok(lis()[1].hasClass('is-lifting'), 'bước đang kéo mờ đi');
    ul.fire('dragover', { clientY: 2, dataTransfer: dt });
    ok(lis()[0].hasClass('is-drop-before'), 'vạch thả trước bước 1');
    ul.fire('drop', { clientY: 2, dataTransfer: dt });
    await settle();
    eq(names(), ['Bước 2', 'Bước 1'], 'đổi chỗ trong file');
    flush(j);
    await j.undo();
    eq(fs.get(P) === before, true, 'hoàn tác');
    md.close && md.close();

    view.model.now = ['TASK-001'];
    for (const l of LANES) view.model.lanes[l.key] = view.model.lanes[l.key].filter((k) => k !== 'TASK-001');
    view.wtRender();
    const bul = view.contentEl.querySelector('.wt-steps');
    ok(!!bul, 'thẻ Làm ngay có danh sách bước');
    const t2 = bul.children.filter((c) => c.hasClass('wt-step'))[1].querySelector('.wt-title');
    t2.fire('keydown', { key: 'ArrowUp', altKey: true });
    await settle();
    eq(names(), ['Bước 2', 'Bước 1'], 'Alt+↑ trên thẻ Làm ngay');
  });

  await run('tooltip: chỉ nút chỉ có icon mới có tooltip', async () => {
    const tipped = (root) => { const out = []; root.walk((n) => { if (n.getAttr('aria-label') != null || n.getAttr('title') != null) out.push(n); }); return out; };
    const { view } = await env();
    view.model.now = ['TASK-001'];
    for (const l of LANES) view.model.lanes[l.key] = view.model.lanes[l.key].filter((k) => k !== 'TASK-001');
    view.wtRender();
    const bad = tipped(view.contentEl).filter((n) => !(n.tagName === 'BUTTON' && n.hasClass('wt-ibtn')));
    eq(bad.map((n) => `${n.tagName}.${n.cls} ${n.getAttr('aria-label') || n.getAttr('title')}`), [], 'bảng: không còn tooltip ngoài nút icon');
    ok(tipped(view.contentEl).length > 0, 'nút icon vẫn có tooltip');
    const chk = view.contentEl.querySelector('.wt-step-check');
    const id = chk.getAttr('aria-labelledby');
    ok(!!id && chk.querySelector('.wt-sr').getAttr('id') === id, 'ô tích bước vẫn có tên cho trình đọc màn hình');
    view.wtOpenDetail(view.model.tasks.get('TASK-001'));
    await view.detail.wtRefresh();
    const badM = tipped(view.detail.modalEl).filter((n) => !(n.tagName === 'BUTTON' && n.hasClass('wt-ibtn')));
    eq(badM.map((n) => `${n.tagName}.${n.cls} ${n.getAttr('aria-label') || n.getAttr('title')}`), [], 'hộp chi tiết: không còn tooltip ngoài nút icon');
    const box = createEl('div');
    const a = box.createEl('input', { attr: { 'aria-label': 'Tên', placeholder: 'Gõ tên' } });
    const b = box.createEl('textarea', { attr: { 'aria-label': 'Ghi chú' } });
    wtQuietTips(box);
    eq([a.getAttr('aria-label'), a.getAttr('aria-labelledby')], [null, null], 'ô có placeholder: bỏ aria-label');
    ok(b.getAttr('aria-label') == null && box.querySelector('.wt-sr').text === 'Ghi chú', 'ô không placeholder: tên chuyển sang chữ ẩn');
  });

  await run('lặp lại: đọc quy tắc và tính hạn lần sau', async () => {
    eq(parseRepeat('weekly'), { unit: 'week', n: 1 }, 'weekly');
    eq(parseRepeat('mỗi 3 ngày'), { unit: 'day', n: 3 }, 'tiếng Việt');
    eq(parseRepeat('every 2 months'), { unit: 'month', n: 2 }, 'every N');
    eq(parseRepeat('lung tung'), null, 'không hiểu thì bỏ qua');
    eq([repeatText('weekly'), repeatText('biweekly'), repeatText('weekdays')], ['hằng tuần', '2 tuần một lần', 'ngày làm việc'], 'nhãn');
    eq(nextDue('', parseRepeat('weekly'), '2026-12-12'), '2026-12-19', 'chưa có hạn: tính từ hôm nay');
    eq(nextDue('2026-01-31', parseRepeat('monthly'), '2026-01-15'), '2026-02-28', 'cuối tháng không tràn');
    eq(nextDue('2026-12-11', parseRepeat('weekdays'), '2026-12-11'), '2026-12-14', 'thứ Sáu sang thứ Hai');
    eq(nextDue('2026-11-01', parseRepeat('weekly'), '2026-12-12'), '2026-12-13', 'trễ lâu: nhảy tới lần kế sau hôm nay');
    const c = repeatCopy(FIXTURES['tasks/items/TASK-001.md'].replace('- [ ] Bước 1', '- [x] Bước 1').replace('status: Blocked', 'status: Done\ndone: 2026-12-12'), 'TASK-001', 'TASK-009', '2026-12-19');
    ok(/id: TASK-009/.test(c) && /status: Todo/.test(c) && /due: 2026-12-19/.test(c) && !/^done:/m.test(c), `frontmatter mới:\n${c.slice(0, 200)}`);
    ok(c.includes('# TASK-009 – ') && c.includes('- [ ] Bước 1'), 'tiêu đề mới, bỏ tick bước');
    ok(c.includes('↻ Lặp lại từ TASK-001'), 'Nhật ký ghi nguồn');
  });

  await run('lặp lại: đóng dấu xong thì tạo việc lần sau, hoàn tác một lần', async () => {
    const t2 = FIXTURES['tasks/items/TASK-002.md'].replace(/^(type:.*)$/m, '$1\nrepeat: weekly');
    const { view, plugin, j, fs } = await env({ 'tasks/items/TASK-002.md': t2 });
    const mgr = fs.get(MGR);
    ok(view.contentEl.textAll().includes('↻ hằng tuần'), 'thẻ hiện ↻ hằng tuần');
    const nid = plugin.nextTaskId(view.model);
    await view.wtComplete('TASK-002');
    await settle();
    const np = `tasks/items/${nid}.md`;
    ok(fs.has(np), `tạo ${np}`);
    ok(/status: Todo/.test(fs.get(np)) && /repeat: weekly/.test(fs.get(np)), 'việc mới là Todo, vẫn lặp');
    ok(view.model.lanes.todo.includes(nid) && fs.get(MGR).includes(nid), 'việc mới vào Chờ làm');
    flush(j);
    ok(NOTICES.some((n) => (n.msg && n.msg.textAll ? n.msg.textAll() : String(n.msg)).includes(`Lần sau: ${nid}`)), 'thông báo lần sau');
    await j.undo();
    ok(!fs.has(np), 'hoàn tác: bỏ file mới');
    eq(fs.get(MGR) === mgr, true, 'hoàn tác: bảng như cũ');
  });

  await run('hẹn giờ gắn với bước: hỏi khi hết giờ, ghi Nhật ký', async () => {
    const { view, plugin, fs } = await env();
    const P = 'tasks/items/TASK-001.md';
    view.model.now = ['TASK-001'];
    for (const l of LANES) view.model.lanes[l.key] = view.model.lanes[l.key].filter((k) => k !== 'TASK-001');
    view.wtRender();
    view.contentEl.querySelectorAll('.wt-timer-start')[1].click();
    eq(plugin.settings.focus.step, 'Bước 1', 'nhớ bước đang làm');
    ok(view.contentEl.querySelector('.wt-timer-note').textAll().includes('Bước 1'), 'hiện bước trên đồng hồ');
    plugin.settings.focus.end = Date.now() - 1;
    view.wtTick();
    await settle();
    ok(fs.get(P).includes(`- ${today()}: ⏱ 25 phút: Bước 1`), 'ghi Nhật ký');
    eq(plugin.settings.focusLog.length, 1, 'cộng phút cho Review tuần');
    const yes = view.contentEl.querySelector('.wt-timer-done');
    ok(!!yes && view.contentEl.textAll().includes('chưa?'), 'hỏi xong bước chưa');
    yes.click();
    await settle();
    ok(fs.get(P).includes('- [x] Bước 1'), 'tick bước');
    ok(!view.contentEl.querySelector('.wt-timer-done'), 'hết hỏi');
    view.contentEl.querySelectorAll('.wt-timer-start')[0].click();
    eq(plugin.settings.focus.step, 'Bước 2', 'lần sau sang bước kế');
  });

  await run('chế độ tập trung: chỉ còn Làm ngay, f/Esc bật tắt', async () => {
    const { view, fs } = await env();
    view.model.now = ['TASK-001'];
    view.wtRender();
    const key = (k) => view.contentEl.fire('keydown', { key: k });
    key('f');
    ok(view.contentEl.hasClass('wt-zen'), 'bật bằng f');
    ok(!view.contentEl.querySelector('.wt-inbox') && !view.contentEl.querySelector('.wt-week') && !view.contentEl.querySelector('.wt-fusen'), 'ẩn phần khác');
    ok(!!view.contentEl.querySelector('.wt-card-now'), 'còn thẻ Làm ngay');
    const inp = view.contentEl.querySelector('.wt-zen-input');
    inp.value = 'ý chợt đến';
    inp.fire('keydown', { key: 'Enter' });
    await settle();
    eq(parseManager(fs.get(MGR)).inbox[0], 'ý chợt đến', 'ghi Inbox ngay trong chế độ tập trung');
    ok(view.contentEl.hasClass('wt-zen'), 'vẫn ở chế độ tập trung');
    view.contentEl.querySelector('.wt-zen-input').fire('keydown', { key: 'Escape' });
    key('Escape');
    ok(!view.contentEl.hasClass('wt-zen') && !!view.contentEl.querySelector('.wt-inbox'), 'Esc thoát');
  });

  await run('nhắc hạn nhẹ: vạch đồng trên thẻ, một dòng ở đầu trang', async () => {
    const { view } = await env();
    const y = ymd(new Date(Date.now() - 86400000));
    const key = view.model.lanes.todo[0] || view.model.lanes.doing[0];
    view.model.tasks.get(key).due = y;
    view.wtRender();
    ok(!!view.contentEl.querySelector(`.wt-card.has-due-late[data-key="${key}"]`), 'thẻ trễ hạn có vạch');
    const n = view.contentEl.querySelector('.wt-nudge');
    ok(!!n && n.textAll().includes('trễ hạn'), 'dòng nhắc ở đầu');
    view.model.tasks.get(key).due = today();
    view.wtRender();
    ok(!!view.contentEl.querySelector(`.wt-card.has-due-today[data-key="${key}"]`), 'hạn hôm nay');
    for (const t of view.model.tasks.values()) t.due = '';
    view.wtRender();
    ok(!view.contentEl.querySelector('.wt-nudge'), 'không có hạn thì không nhắc');
  });

  await run('ghi nhanh từ mọi nơi: lệnh, đoạn chọn, Shift+Enter ghi tiếp', async () => {
    const { plugin, fs, j } = await env();
    ok(await plugin.captureInbox('ý mới\nhai dòng'), 'ghi được');
    eq(parseManager(fs.get(MGR)).inbox[0], 'ý mới hai dòng', 'vào đầu Inbox, gộp một dòng');
    flush(j);
    plugin.cmds['capture-selection'].editorCallback({ getSelection: () => 'đoạn chọn' }, { file: { basename: 'Note A' } });
    await settle();
    eq(parseManager(fs.get(MGR)).inbox[0], 'đoạn chọn ([[Note A]])', 'đoạn chọn kèm link note');
    const got = [];
    const pr = new WashiPrompt(plugin.app, { title: 'x', multi: true, onSubmit: (v) => got.push(v) });
    pr.open();
    pr.wtInput.value = 'a';
    pr.wtInput.fire('keydown', { key: 'Enter', shiftKey: true });
    pr.wtInput.value = 'b';
    pr.wtInput.fire('keydown', { key: 'Enter' });
    eq(got, ['a', 'b'], 'Shift+Enter giữ hộp, Enter đóng');
    eq(pr.isOpen, false, 'đã đóng');
  });

  await run('Review tuần: điền gợi ý từ việc xong, phút tập trung, việc bị chặn', async () => {
    const { view, plugin } = await env({ 'tasks/done-log.md': `# Việc đã xong\n\n## ${today().slice(0, 7)}\n- [x] [TASK-070 – Việc trong log](items/archived/TASK-070.md) · ${today()}\n- [x] [TASK-071 – Việc cũ](x.md) · 2020-01-01\n` });
    view.model.done.unshift({ key: 'done-x', id: 'TASK-060', title: 'Gửi **báo cáo**', path: '', date: today() });
    plugin.settings.focusLog = [{ date: today(), mins: 25, id: 'TASK-001' }, { date: today(), mins: 15, id: 'TASK-001' }];
    await view.wtFillWeek();
    await settle();
    const lam = view.model.week.lam;
    ok(/Xong \d+ việc: .*TASK-060 Gửi báo cáo.*TASK-070 Việc trong log/.test(lam) && !lam.includes('TASK-071'), `việc xong tuần này:\n${lam}`);
    ok(lam.includes('Tập trung 2 lần, tổng 40 phút.'), 'phút tập trung');
    const n0 = NOTICES.length;
    await view.wtFillWeek();
    ok(NOTICES.slice(n0).some((n) => String(n.msg).includes('đã có đủ')), 'bấm lại không nhân đôi');
  });

  await run('fusen: nút × ẩn panel cả ở lề (desktop) lẫn ngăn kéo', async () => {
    const { view, plugin } = await env();
    plugin.settings.stickyOpen = true;
    view.wtRender();
    const x = view.contentEl.querySelector('.wt-fusen-close');
    ok(!!x, 'có nút ×');
    x.click();
    await settle();
    eq(plugin.settings.stickyOpen, false, 'ở lề: ẩn panel');
    ok(!view.contentEl.querySelector('.wt-fusen-close'), 'panel đã ẩn');
    plugin.settings.stickyOpen = true;
    view.wtFxs().drawer = true;
    view.wtRender();
    view.contentEl.querySelector('.wt-fusen-close').click();
    await settle();
    eq([view.wtFxs().drawer, plugin.settings.stickyOpen], [false, true], 'ngăn kéo: chỉ đóng ngăn kéo');
  });

  await run('Ctrl+Enter lưu ở mọi ô nhiều dòng, kể cả khi bộ gõ đang ghép chữ', async () => {
    const { view, fs } = await env();
    const press = (el, extra = {}) => el.fire('keydown', Object.assign({ key: 'Enter', ctrlKey: true }, extra));
    // fusen: bộ gõ tiếng Việt đang ghép chữ
    await view.wtFusenNew();
    const path = [...fs.keys()].find((p) => p.startsWith(`${SD}/`));
    let ta = view.contentEl.querySelector('.wt-fusen-input');
    ta.value = 'ghi chú tiếng Việt';
    press(ta, { isComposing: true });
    await settle();
    ok(readFusen(fs.get(path)).body.startsWith('ghi chú tiếng Việt'), 'fusen: lưu dù isComposing');
    ok(!view.contentEl.querySelector('.wt-fusen-input'), 'fusen: thoát chế độ sửa');
    // fusen: popup gợi ý đang mở thì Ctrl+Enter vẫn lưu, không chèn gợi ý
    view.wtFxs().edit = path; view.wtFusenRedraw();
    ta = view.contentEl.querySelector('.wt-fusen-input');
    ta.value = 'xem [[TASK';
    ta.selectionStart = ta.value.length;
    ta.fire('input', {});
    press(ta);
    await settle();
    eq(readFusen(fs.get(path)).body.trim(), 'xem [[TASK', 'fusen: không chọn gợi ý khi Ctrl+Enter');
    // qua Scope của view: Obsidian bắt Mod+Enter trước ô nhập
    view.wtFxs().edit = path; view.wtFusenRedraw();
    ta = view.contentEl.querySelector('.wt-fusen-input');
    ta.value = 'qua scope';
    ta.focus();
    eq(view.scope.press({ key: 'Enter', ctrlKey: true, preventDefault() {} }), false, 'scope của bảng nhận Mod+Enter');
    await settle();
    eq(readFusen(fs.get(path)).body.trim(), 'qua scope', 'fusen: lưu qua scope');
    // Cuối ngày
    const f = view.contentEl.querySelector('.wt-eod .wt-field-input');
    f.value = 'dòng một\ndòng hai';
    press(f, { isComposing: true });
    await settle();
    ok(fs.get(MGR).includes('dòng một'), 'Cuối ngày: lưu');
    // Inbox
    const ib = view.contentEl.querySelector('.wt-inbox-input');
    ib.value = 'ý từ Ctrl+Enter';
    press(ib);
    await settle();
    eq(parseManager(fs.get(MGR)).inbox[0], 'ý từ Ctrl+Enter', 'Inbox: lưu một lần');
    eq(parseManager(fs.get(MGR)).inbox.filter((x) => x === 'ý từ Ctrl+Enter').length, 1, 'Inbox: không ghi đôi');
    // hộp chi tiết: callout + nhật ký, qua scope của hộp
    view.wtOpenDetail(view.model.tasks.get('TASK-001'));
    const md = view.detail;
    await md.wtRefresh();
    md.wtEditing = 'detail'; md.wtDraw();
    const co = md.contentEl.querySelector('.wt-d-co-input');
    ok(!!co, 'có ô sửa callout');
    co.value = 'Chi tiết mới';
    co.focus();
    eq(md.scope.press({ key: 'Enter', ctrlKey: true, preventDefault() {} }), false, 'scope của hộp nhận Mod+Enter');
    await settle();
    ok(fs.get('tasks/items/TASK-001.md').includes('> Chi tiết mới'), 'callout: lưu');
    const ln = md.contentEl.querySelector('.wt-d-log-new');
    ln.value = 'ghi bằng Ctrl+Enter';
    press(ln, { isComposing: true });
    await settle();
    ok(fs.get('tasks/items/TASK-001.md').includes(`${today()}: ghi bằng Ctrl+Enter`), 'nhật ký: lưu');
  });

  await run('hộp chi tiết: Liên kết và Nhật ký ở panel phải, gập/mở và nhớ trạng thái', async () => {
    const { view, plugin, fs } = await env();
    view.wtOpenDetail(view.model.tasks.get('TASK-001'));
    const md = view.detail;
    await md.wtRefresh();
    const side = md.contentEl.querySelector('.wt-d-side');
    const main = md.contentEl.querySelector('.wt-d-main');
    ok(!!side.querySelector('.wt-d-co-links') && !main.querySelector('.wt-d-co-links') && !!main.querySelector('.wt-d-co-detail'), 'Liên kết ở panel phải, Chi tiết ở cột chính');
    ok(side.textAll().includes('Task cha'), 'hiện nội dung Liên kết');
    ok(!!side.querySelector('.wt-d-fold-log').querySelector('.wt-d-log-new'), 'Nhật ký vẫn ở panel phải');
    const btn = (k) => md.contentEl.querySelector(`.wt-d-fold-${k}`).querySelector('.wt-d-fold-btn');
    eq(btn('links').getAttr('aria-expanded'), 'true', 'mặc định mở');
    btn('links').click();
    ok(md.contentEl.querySelector('.wt-d-fold-links').hasClass('is-closed'), 'gập Liên kết');
    ok(!md.contentEl.querySelector('.wt-d-co-links'), 'gập thì ẩn thân');
    eq(md.contentEl.querySelector('.wt-d-fold-links').querySelector('.wt-d-fold-btn').getAttr('aria-expanded'), 'false', 'aria-expanded=false');
    ok(md.contentEl.querySelector('.wt-d-side').hasClass('is-log-only'), 'Nhật ký giãn hết chỗ');
    eq(plugin.settings.detailFolds.links, false, 'lưu trạng thái');
    btn('log').click();
        ok(md.contentEl.querySelector('.wt-d-fold-log').hasClass('is-closed') && !md.contentEl.querySelector('.wt-d-log-new'), 'gập Nhật ký');
    ok(md.contentEl.querySelector('.wt-d-fold-log').textAll().includes('Nhật ký'), 'gập vẫn thấy tiêu đề Nhật ký');
    md.close();
    view.wtOpenDetail(view.model.tasks.get('TASK-001'));
    await view.detail.wtRefresh();
    ok(view.detail.contentEl.querySelector('.wt-d-fold-links').hasClass('is-closed'), 'mở lại hộp vẫn nhớ đã gập');
    const btn2 = (k) => view.detail.contentEl.querySelector(`.wt-d-fold-${k}`).querySelector('.wt-d-fold-btn');
    btn2('links').click();
    const ed = view.detail.contentEl.querySelector('.wt-d-fold-links').querySelector('.wt-d-edit');
    ok(!!ed, 'có nút sửa Liên kết trên tiêu đề');
    ed.click();
    const ta = view.detail.contentEl.querySelector('.wt-d-fold-links').querySelector('.wt-d-co-input');
    ta.value = '- Task cha: sửa trong panel';
    ta.fire('keydown', { key: 'Enter', ctrlKey: true });
    await settle();
    ok(fs.get('tasks/items/TASK-001.md').includes('> - Task cha: sửa trong panel'), 'sửa Liên kết từ panel phải');
    plugin.settings.detailFolds = { links: true, log: true };
  });

  await run('Chi tiết dạng danh sách: đọc, sửa, thêm, bỏ, ghi lại đúng markdown', async () => {
    const body = '**Vì sao làm:** Task dev mẫu.\n\n**Dev:** repo/branch · PR\ndòng hai\n\nđoạn tự do';
    eq(parseFields(body), [{ label: 'Vì sao làm', value: 'Task dev mẫu.' }, { label: 'Dev', value: 'repo/branch · PR\ndòng hai' }, { label: '', value: 'đoạn tự do' }], 'đọc');
    eq(joinFields(parseFields(body)), body, 'ghi lại giống hệt');
    eq(applyField(body, { type: 'del', i: 2 }), '**Vì sao làm:** Task dev mẫu.\n\n**Dev:** repo/branch · PR\ndòng hai', 'bỏ mục');
    ok(applyField(body, { type: 'add', label: 'PR', value: '#418' }).endsWith('\n\n**PR:** #418'), 'thêm mục');
    const { view, fs } = await env();
    const P = 'tasks/items/TASK-001.md';
    view.wtOpenDetail(view.model.tasks.get('TASK-001'));
    const md = view.detail;
    await md.wtRefresh();
    const sec = md.contentEl.querySelector('.wt-d-co-detail');
    ok(!!sec.querySelector('.wt-d-fields'), 'hiện dạng danh sách');
    eq(sec.querySelectorAll('.wt-d-field-label').map((x) => x.textAll().trim()), ['Vì sao làm', 'Dev'], 'nhãn');
    ok(!sec.querySelector('.wt-d-co-input'), 'không mở markdown');
    sec.querySelectorAll('.wt-d-field-value')[1].querySelector('.wt-title').click();
    const ta = md.contentEl.querySelector('.wt-d-field-input');
    eq(ta.value, 'repo/branch · PR · cách test', 'mở ô sửa giá trị');
    ta.value = 'feature/x · PR #12';
    ta.fire('keydown', { key: 'Enter', ctrlKey: true });
    await settle();
    ok(fs.get(P).includes('> **Dev:** feature/x · PR #12'), 'ghi giá trị vào callout');
    ok(fs.get(P).includes('> **Vì sao làm:** Task dev mẫu'), 'mục khác giữ nguyên');
    md.contentEl.querySelector('.wt-d-field-add').click();
    const nl = md.contentEl.querySelector('.wt-d-field-new-label');
    const nv = md.contentEl.querySelector('.wt-d-field-new-value');
    nl.value = 'Cách test'; nv.value = 'chạy e2e';
    nv.fire('keydown', { key: 'Enter' });
    await settle();
    ok(fs.get(P).includes('>\n> **Cách test:** chạy e2e'), `thêm mục mới:\n${fs.get(P)}`);
    ok(!!md.contentEl.querySelector('.wt-d-field-new-label'), 'ô thêm mở tiếp để nhập mục kế');
    md.wtAdding = null; md.wtDraw();
    md.contentEl.querySelector('.wt-d-co-detail').querySelectorAll('.wt-d-field-del')[0].click();
    await settle();
    ok(!fs.get(P).includes('Vì sao làm'), 'bỏ mục');
    md.contentEl.querySelector('.wt-d-raw').click();
    ok(!!md.contentEl.querySelector('.wt-d-co-detail').querySelector('.wt-d-co-input'), 'vẫn sửa được dạng markdown');
  });

  await run('task cha: gợi ý theo mã hoặc tên, chọn thì ghi mã', async () => {
    const { view, fs } = await env();
    view.wtOpenDetail(view.model.tasks.get('TASK-001'));
    const md = view.detail;
    await md.wtRefresh();
    md.contentEl.querySelector('.wt-d-parent').querySelector('button').click();
    const input = md.contentEl.querySelector('.wt-d-parent').querySelector('input');
    ok(!!input, 'mở ô task cha');
    input.value = '';
    input.fire('input', {});
    const sg = view.suggest;
    ok(!!sg && sg.items.length >= 1, 'có gợi ý');
    ok(!sg.items.some((x) => x.value === 'TASK-001'), 'không gợi ý chính nó');
    const t2 = view.model.tasks.get('TASK-002');
    input.value = foldVi(t2.title).slice(0, 4);
    input.fire('input', {});
    ok(view.suggest && view.suggest.items[0].value === 'TASK-002', 'tìm theo tên không dấu');
    view.suggest.pick(0);
    await settle();
    ok(/parent: TASK-002/.test(fs.get('tasks/items/TASK-001.md')), 'ghi mã task cha');
  });

  await run('khung sửa markdown: mở rộng thành hộp giữa màn hình, nền mờ', async () => {
    const { view, fs } = await env();
    const P = 'tasks/items/TASK-001.md';
    view.wtOpenDetail(view.model.tasks.get('TASK-001'));
    const md = view.detail;
    await md.wtRefresh();
    md.contentEl.querySelector('.wt-d-co-blocked').querySelector('.wt-d-edit').click();
    const ta = md.contentEl.querySelector('.wt-d-co-input');
    ta.value = 'chờ @Tuấn';
    const g = md.contentEl.querySelector('.wt-d-grow');
    let prevented = false;
    g.fire('mousedown', { preventDefault() { prevented = true; } });
    ok(prevented, 'bấm nút không làm ô mất focus');
    g.click();
    const z = md.wtZoom;
    ok(!!z && z.isOpen && z.modalEl.hasClass('wt-zoom'), 'mở hộp lớn');
    eq(z.wtInput.value, 'chờ @Tuấn', 'mang chữ sang hộp lớn');
    ta.fire('blur', {});
    await settle();
    ok(!!md.contentEl.querySelector('.wt-d-co-input'), 'ô nhỏ không tự lưu khi hộp lớn mở');
    z.wtInput.value = 'chờ @Tuấn\ndòng hai';
    z.close();
    eq(md.contentEl.querySelector('.wt-d-co-input').value, 'chờ @Tuấn\ndòng hai', 'Esc: chữ quay về ô nhỏ, vẫn đang sửa');
    md.contentEl.querySelector('.wt-d-co-input').fire('keydown', { key: 'E', ctrlKey: true, shiftKey: true });
    const z2 = md.wtZoom;
    ok(!!z2 && z2.isOpen, 'Ctrl+Shift+E mở hộp lớn');
    z2.wtInput.value = 'lưu từ hộp lớn';
    z2.wtInput.fire('keydown', { key: 'Enter', ctrlKey: true });
    await settle();
    ok(!z2.isOpen && fs.get(P).includes('> lưu từ hộp lớn'), 'Ctrl+Enter trong hộp lớn: lưu');
  });

  await run('Liên kết dạng danh sách: đọc, sửa, thêm, bỏ trong panel phải', async () => {
    const body = '- Task cha: [TASK-002](TASK-002.md)\n- Domain: [TASKS](../../domains/x/TASKS.md) · [RESOURCES](../../domains/x/RESOURCES.md)\n- https://example.com/a\n  ghi chú thêm\n- ';
    eq(parseBullets(body), [
      { label: 'Task cha', value: '[TASK-002](TASK-002.md)' },
      { label: 'Domain', value: '[TASKS](../../domains/x/TASKS.md) · [RESOURCES](../../domains/x/RESOURCES.md)' },
      { label: '', value: 'https://example.com/a\nghi chú thêm' },
    ], 'đọc, link https không bị hiểu là nhãn, bỏ gạch trống');
    eq(joinBullets(parseBullets(body)), body.replace(/\n- $/, ''), 'ghi lại giống hệt');
    const { view, fs } = await env();
    const P = 'tasks/items/TASK-001.md';
    view.wtOpenDetail(view.model.tasks.get('TASK-001'));
    const md = view.detail;
    await md.wtRefresh();
    const side = () => md.contentEl.querySelector('.wt-d-side').querySelector('.wt-d-co-links');
    ok(!!side().querySelector('.wt-d-fields'), 'Liên kết hiện dạng danh sách');
    eq(side().querySelectorAll('.wt-d-field-label').map((x) => x.textAll().trim()), ['Task cha', 'Domain'], 'nhãn');
    side().querySelectorAll('.wt-d-field-value')[0].querySelector('.wt-title').click();
    const ta = md.contentEl.querySelector('.wt-d-field-input');
    eq(ta.value, '[TASK-002](TASK-002.md)', 'mở ô sửa');
    ta.value = '[TASK-002](TASK-002.md) (tạm)';
    ta.fire('keydown', { key: 'Enter', ctrlKey: true });
    await settle();
    ok(fs.get(P).includes('> - Task cha: [TASK-002](TASK-002.md) (tạm)'), 'ghi giá trị');
    side().querySelector('.wt-d-field-add').click();
    const nl = md.contentEl.querySelector('.wt-d-field-new-label');
    const nv = md.contentEl.querySelector('.wt-d-field-new-value');
    nl.value = 'Tài liệu'; nv.value = '[[Spec A]]';
    nv.fire('keydown', { key: 'Enter' });
    await settle();
    ok(fs.get(P).includes('> - Tài liệu: [[Spec A]]\n'), `thêm mục:\n${fs.get(P)}`);
    md.wtAdding = null; md.wtDraw();
    side().querySelectorAll('.wt-d-field-del')[1].click();
    await settle();
    ok(!fs.get(P).includes('Domain:'), 'bỏ mục Domain');
    ok(!!md.contentEl.querySelector('.wt-d-fold-links').querySelector('.wt-d-raw'), 'vẫn có nút sửa markdown');
  });

  await run('Chi tiết / Liên kết viết tự do: không vỡ hiển thị, sửa một mục không làm hỏng phần còn lại', async () => {
    const F = FIELD_FMT;
    const free = {
      heading: '### Bối cảnh\nKhách hàng cần báo cáo.',
      table: '| A | B |\n|---|---|\n| 1 | 2 |',
      code: '```sql\nSELECT *\n\nFROM t;\n```',
      numbered: '1. bước một\n2. bước hai',
      nested: '- cha\n  - con\n    - cháu',
      quote: '> trích dẫn',
      mixed: '**Vì sao làm:** a\n\nđoạn tự do\n- gạch 1\n- gạch 2\n\n**Dev:** b',
    };
    for (const [k, v] of Object.entries(free)) {
      for (const key of ['detail', 'links']) {
        const fmt = F[key];
        const fit = fieldsFit(v, fmt);
        if (!fit) {
          eq(applyField(v, { type: 'set', i: 0, value: 'x' }, fmt), v, `${key}/${k}: không khớp cấu trúc thì sửa không đổi gì`);
          ok(applyField(v, { type: 'add', label: 'PR', value: '#1' }, fmt).startsWith(v), `${key}/${k}: thêm mục chỉ nối vào cuối`);
        } else {
          eq(fmt.join(fmt.parse(v)).trim(), v.trim(), `${key}/${k}: ghi lại nguyên vẹn`);
        }
      }
    }
    eq(parseFields(free.code).length, 1, 'code có dòng trống vẫn là một khối');
    ok(fieldsFit(free.nested, F.links), 'Liên kết: danh sách lồng giữ đủ cấp');
    eq(joinBullets(parseBullets(free.nested)), free.nested, 'Liên kết: lồng ghi lại giống hệt');
    ok(!fieldsFit(free.heading, F.links), 'Liên kết: tiêu đề → dạng tự do');

    const P = 'tasks/items/TASK-001.md';
    const t1 = applyCallout(applyCallout(FIXTURES[P], 'links', '### Tài liệu\n| Tên | Link |\n|---|---|\n| Spec | [[Spec A]] |'), 'detail', free.mixed);
    const { view, fs } = await env({ [P]: t1 });
    view.wtOpenDetail(view.model.tasks.get('TASK-001'));
    const md = view.detail;
    await md.wtRefresh();
    ok(rendered(view) && !md.contentEl.textAll().includes('Không vẽ được'), 'hộp vẽ bình thường');
    const lk = md.contentEl.querySelector('.wt-d-co-links');
    ok(lk.hasClass('is-freeform') && !lk.querySelector('.wt-d-fields'), 'Liên kết tự do: hiện markdown, không bẻ danh sách');
    ok(lk.textAll().includes('Spec A'), 'vẫn thấy nội dung');
    const dt = md.contentEl.querySelector('.wt-d-co-detail');
    ok(!!dt.querySelector('.wt-d-fields') && !!dt.querySelector('.is-block'), 'Chi tiết trộn: nhãn thành hàng, đoạn có gạch đầu dòng hiện markdown');
    dt.querySelectorAll('.wt-d-field-value')[2].querySelector('.wt-title').click();
    const ta = md.contentEl.querySelector('.wt-d-field-input');
    ta.value = 'b2';
    ta.fire('keydown', { key: 'Enter', ctrlKey: true });
    await settle();
    eq(readCallouts(fs.get(P)).detail, free.mixed.replace('**Dev:** b', '**Dev:** b2'), 'sửa Dev: đoạn tự do giữ nguyên');
    md.contentEl.querySelector('.wt-d-co-links').querySelector('.wt-d-field-add').click();
    const nl = md.contentEl.querySelector('.wt-d-field-new-label');
    const nv = md.contentEl.querySelector('.wt-d-field-new-value');
    nl.value = 'PR'; nv.value = '#9';
    nv.fire('keydown', { key: 'Enter' });
    await settle();
    ok(readCallouts(fs.get(P)).links.startsWith('### Tài liệu\n| Tên | Link |') && readCallouts(fs.get(P)).links.endsWith('\n- PR: #9'), `thêm vào Liên kết tự do chỉ nối cuối:\n${readCallouts(fs.get(P)).links}`);
  });

  await run('sao lưu tự động: bản cũ trước khi ghi, 5 phút một bản, dọn ngày cũ, khôi phục rồi hoàn tác', async () => {
    const { app, plugin, fs, j } = await env();
    const A = app.vault.adapter;
    const bk = () => [...A.raw.keys()].filter((k) => k.startsWith('.washi/backup/'));
    const before = fs.get(MGR);
    await plugin.captureInbox('việc A');
    await settle();
    eq(bk().length, 1, 'một bản sao lưu');
    ok(bk()[0].startsWith(`.washi/backup/${today()}/`) && bk()[0].endsWith('-tasks__task-manager.md'), `tên theo ngày và đường dẫn: ${bk()[0]}`);
    eq(A.raw.get(bk()[0]), before, 'nội dung là bản trước khi ghi');
    flush(j);
    await plugin.captureInbox('việc B');
    await settle();
    eq(bk().length, 1, 'trong 5 phút không sao lưu thêm');
    A.dirs.add('.washi/backup/2020-01-01');
    A.raw.set('.washi/backup/2020-01-01/101010-x.md', 'cũ');
    eq(await plugin.backup.prune(true), 1, 'dọn thư mục ngày cũ');
    ok(!A.raw.has('.washi/backup/2020-01-01/101010-x.md'), 'đã xoá bản cũ');
    ok(bk().length === 1, 'giữ bản hôm nay');
    const list = await plugin.backup.list(MGR);
    eq(list.length, 1, 'liệt kê bản sao lưu của file');
    const md = plugin.openBackups(app.vault.getAbstractFileByPath(MGR));
    await settle();
    eq(md.contentEl.querySelectorAll('.wt-bk-row').length, 1, 'hộp khôi phục hiện bản sao lưu');
    md.contentEl.querySelector('.wt-bk-view').click();
    await settle();
    ok(!!md.contentEl.querySelector('.wt-bk-pre'), 'xem trước');
    flush(j);
    md.contentEl.querySelector('.wt-bk-restore').click();
    await settle();
    eq(fs.get(MGR), before, 'khôi phục về bản cũ');
    ok(!md.isOpen, 'đóng hộp sau khi khôi phục');
    flush(j);
    await j.undo();
    ok(parseManager(fs.get(MGR)).inbox.includes('việc B'), 'hoàn tác được việc khôi phục');
    plugin.settings.backupDays = 0;
    plugin.backup.last.clear();
    flush(j);
    const n = bk().length;
    await plugin.captureInbox('việc C');
    await settle();
    eq(bk().length, n, 'đặt 0 ngày thì không sao lưu');
  });

  await run('sức trong ngày: nhắc khi Làm ngay + Hôm nay còn quá nhiều bước', async () => {
    const { view, fs, plugin } = await env({}, { dayCapacity: 1 });
    const L = view.wtDayLoad();
    ok(L.over && L.heavy && L.heavy.key === 'TASK-002', `quá sức, việc nặng nhất trong Hôm nay: ${JSON.stringify(L)}`);
    view.wtRender();
    const box = view.contentEl.querySelector('.wt-load');
    ok(!!box && box.textAll().includes(`còn`), 'hiện lời nhắc');
    box.querySelector('.wt-load-move').click();
    await settle();
    ok(!view.model.today.includes('TASK-002') && fs.get(MGR).includes('TASK-002'), 'bỏ khỏi Hôm nay, vẫn còn trong Backlog');
    view.contentEl.querySelector('.wt-load').querySelector('.wt-load-ok').click();
    await settle();
    eq(plugin.settings.loadOk, today(), 'Vẫn làm: ẩn cho hôm nay');
    ok(!view.contentEl.querySelector('.wt-load'), 'đã ẩn');
    plugin.settings.loadOk = '';
    plugin.settings.dayCapacity = 100;
    view.wtRender();
    ok(!view.contentEl.querySelector('.wt-load'), 'vừa sức thì không nhắc');
    plugin.settings.dayCapacity = 0;
    eq(view.wtDayLoad().over, false, '0 = tắt');
  });

  await run('bí thì chia nhỏ: bước nhỏ nhất thành bước kế tiếp', async () => {
    const t = '## ✅ Các bước\n- [x] xong rồi\n- [ ] bước to\n  - con\n- [ ] bước sau\n';
    eq(applyStep(t, { type: 'first', text: 'mở file' }), '## ✅ Các bước\n- [x] xong rồi\n- [ ] mở file\n- [ ] bước to\n  - con\n- [ ] bước sau\n', 'chèn trước bước chưa xong đầu tiên');
    const all = '## ✅ Các bước\n- [x] a\n';
    eq(applyStep(all, { type: 'first', text: 'b' }), applyStep(all, { type: 'add', text: 'b' }), 'xong hết thì thêm vào cuối');
    const { view, fs } = await env();
    const btn = view.contentEl.querySelector('.wt-card-now').querySelector('.wt-step-tiny');
    ok(!!btn, 'nút trên thẻ Làm ngay');
    btn.click();
    const p = view.wtPrompt;
    ok(p && p.isOpen, 'mở hộp hỏi');
    p.wtInput.value = 'mở file spec';
    p.wtInput.fire('keydown', { key: 'Enter' });
    await settle();
    eq(stepSection(fs.get('tasks/items/TASK-001.md').split('\n')).items.find((x) => !x.done).text, 'mở file spec', 'thành bước kế tiếp');
    view.wtOpenDetail(view.model.tasks.get('TASK-002'));
    const md = view.detail;
    await md.wtRefresh();
    md.contentEl.querySelector('.wt-step-tiny').click();
    view.wtPrompt.wtInput.value = 'gửi mail hỏi';
    view.wtPrompt.wtInput.fire('keydown', { key: 'Enter' });
    await settle();
    eq(stepSection(fs.get('tasks/items/TASK-002.md').split('\n')).items.find((x) => !x.done).text, 'gửi mail hỏi', 'trong hộp chi tiết');
  });

  await run('kết thúc ngày 60 giây: tick việc xong, chọn việc cho mai, ghi Cuối ngày', async () => {
    const { view, fs, app, j } = await env();
    document.activeElement = null;
    view.contentEl.fire('keydown', { key: 'd' });
    const md = view.wtEodModal;
    ok(md && md.isOpen, 'phím d mở màn hình kết thúc ngày');
    let items = md.contentEl.querySelectorAll('.wt-eod-item');
    eq(items.length, 2, 'Làm ngay + Hôm nay');
    items[0].click();
    items = md.contentEl.querySelectorAll('.wt-eod-item');
    eq(items[0].getAttr('aria-pressed'), 'true', 'đã tick');
    const picks = md.contentEl.querySelectorAll('.wt-eod-pick');
    ok(picks.length && picks.every((x) => !x.textAll().includes('TASK-001')), 'việc đã tick không có trong lựa chọn cho mai');
    eq(picks[0].getAttr('aria-checked'), 'true', 'chọn sẵn việc đầu tiên còn lại');
    md.wtTick();
    ok(md.contentEl.querySelector('.wt-eod-clock').textAll().includes('59'), 'đồng hồ đếm lùi');
    for (let i = 0; i < 70; i++) md.wtTick();
    ok(md.contentEl.querySelector('.wt-eod-clock').hasClass('is-up'), 'hết giờ chỉ đổi chữ, không tự đóng');
    ok(md.isOpen, 'vẫn mở');
    await md.wtSave();
    await settle();
    ok(view.model.done.some((d) => d.id === 'TASK-001' && d.date === today()), 'TASK-001 đã đóng dấu');
    ok(view.model.eod.xong.includes('Tên task dev'), `Xong: ${view.model.eod.xong}`);
    ok(view.model.eod.mai.startsWith('TASK-002'), `Mai: ${view.model.eod.mai}`);
    eq(view.model.today[0], 'TASK-002', 'việc của mai ở đầu Hôm nay');
    ok(fs.get(MGR).includes('Mai làm đầu tiên: TASK-002'), 'ghi vào file');
    ok(!md.isOpen, 'đóng sau khi lưu');
    ok([...app.vault.adapter.raw.keys()].some((k) => k.endsWith('-tasks__items__TASK-001.md')), 'file task được sao lưu trước khi đóng dấu');
    flush(j);
    const md2 = view.wtOpenEod();
    md2.contentEl.querySelector('.wt-eod-other').value = 'gọi điện cho @Lan';
    md2.contentEl.querySelector('.wt-eod-other').fire('input', {});
    md2.contentEl.querySelector('.wt-eod-other').fire('keydown', { key: 'Enter', preventDefault() {} });
    await settle();
    eq(view.model.eod.mai, 'gọi điện cho @Lan', 'gõ việc khác cho mai');
  });

  await run('khởi tạo vault mới: tạo file mẫu còn thiếu, không ghi đè, bảng chạy ngay', async () => {
    const app = makeApp({ '_templates/brainstorming.md': 'MẪU RIÊNG' });
    const plugin = new WashiTasks(app);
    await plugin.onload();
    plugin.settings.lastDay = today();
    const view = new WashiBoard({ app }, plugin);
    await view.onOpen();
    ok(rendered(view) && !!view.contentEl.querySelector('.wt-init'), 'bảng trống có nút Tạo file mẫu');
    ok(view.contentEl.textAll().includes('đã có, giữ nguyên'), 'báo file đã có');
    view.contentEl.querySelector('.wt-init').click();
    await settle();
    const fs = app.fsys;
    ok(fs.has('tasks/task-manager.md') && fs.has('_templates/task.md'), 'tạo task-manager.md và mẫu task');
    eq(fs.get('_templates/brainstorming.md'), 'MẪU RIÊNG', 'không ghi đè file có sẵn');
    const t = fs.get('tasks/task-manager.md');
    const same = (a, b) => a.replace(/^updated: .*$/m, '') === b.replace(/^updated: .*$/m, '');
    ok(same(serializeManager(t, parseManager(t)), t), 'file mẫu đọc rồi ghi lại không đổi');
    ok(t.includes('](items/)') && t.includes('](../_templates/task.md)'), 'link tương đối đúng theo cài đặt');
    ok(!!view.model && !view.contentEl.querySelector('.wt-init'), 'bảng chạy ngay sau khi tạo');
    await view.wtNewTask('Việc đầu tiên');
    await settle();
    const f = [...fs.keys()].find((k) => /^tasks\/items\/TASK-001\.md$/.test(k));
    ok(!!f, 'tạo task đầu tiên');
    const tx = fs.get(f);
    ok(tx.includes('# TASK-001 – Việc đầu tiên') && tx.includes('](../task-manager.md)') && tx.includes('📓 Nhật ký') && !tx.includes('{{date'), `task từ mẫu mới:\n${tx}`);
    const again = await plugin.initVault();
    eq(again.made, [], 'chạy lại không tạo gì');
    flush(plugin.j);
  });

  await run('khởi tạo: theo đường dẫn tự đặt, hoàn tác bỏ file vừa tạo; thiếu mẫu task vẫn tạo task đủ mục', async () => {
    const app = makeApp({});
    const plugin = new WashiTasks(app);
    await plugin.onload();
    Object.assign(plugin.settings, { managerPath: 'Work/Board.md', tasksFolder: 'Work/Tasks', templatePath: 'Mẫu/task.md' });
    const r = await plugin.initVault();
    eq(r.made, ['Work/Board.md', 'Mẫu/task.md', 'Mẫu/brainstorming.md'], 'đúng đường dẫn trong cài đặt');
    ok(app.fsys.get('Mẫu/task.md').includes('](../Board.md)'), 'link về bảng theo thư mục task');
    plugin.j.close();
    await plugin.j.undo();
    ok(!app.fsys.has('Work/Board.md') && !app.fsys.has('Mẫu/task.md'), 'hoàn tác bỏ file vừa tạo');
    plugin.settings.templatePath = 'không/có.md';
    const f = await plugin.createTaskFile('Không mẫu', null);
    ok(app.fsys.get(f.path).includes('🔗 Liên kết') && app.fsys.get(f.path).includes('# TASK-001 – Không mẫu'), 'không có mẫu thì dùng mẫu dựng sẵn đầy đủ');
  });

  await run('mở lại việc đã xong từ danh sách Đã xong', async () => {
    const { view, j, fs } = await env();
    await view.wtComplete('TASK-002');
    await settle();
    flush(j);
    ok(fs.has('tasks/items/archived/TASK-002.md'), 'đã vào lưu trữ');
    const reopen = view.contentEl.querySelectorAll('.wt-chip').find((b) => b.text === 'mở lại');
    ok(!!reopen, 'có nút mở lại');
    reopen.click();
    await settle();
    eq(laneOf(view.model, 'TASK-002'), 'todo', 'trở lại Chờ làm');
    ok(fs.has('tasks/items/TASK-002.md') && !fs.has('tasks/items/archived/TASK-002.md'), 'file về chỗ cũ');
    ok(/status: Todo/.test(fs.get('tasks/items/TASK-002.md')), 'file ghi Todo');
    flush(j);
    await j.undo();
    await view.wtReload();
    ok(!view.model.tasks.has('TASK-002'), 'hoàn tác gỡ khỏi bảng');
    ok(view.model.done.some((d) => d.id === 'TASK-002'), 'hoàn tác đưa lại Đã xong');
    ok(fs.has('tasks/items/archived/TASK-002.md'), 'hoàn tác chuyển file lại lưu trữ');
  });

  await run('menu ⋯ chuyển việc sang Bị chặn rồi hoàn tác', async () => {
    const { view, j, fs } = await env();
    const card = view.contentEl.querySelector('.wt-card[data-key="TASK-002"]');
    card.querySelector('.wt-more').click();
    const menu = Menu.last;
    const item = menu && menu.items.find((x) => x.title === 'Chuyển sang Bị chặn');
    ok(!!item, 'menu có mục chuyển làn');
    item.cb();
    await settle();
    eq(laneOf(view.model, 'TASK-002'), 'blocked', 'sang Bị chặn');
    ok(/status: Blocked/.test(fs.get('tasks/items/TASK-002.md')), 'file ghi Blocked');
    flush(j);
    await j.undo();
    await view.wtReload();
    eq(laneOf(view.model, 'TASK-002'), 'todo', 'hoàn tác về Chờ làm');
    ok(view.model.today.includes('TASK-002'), 'hoàn tác trả lại Hôm nay');
  });

  await run('nguồn: thêm link web, sửa, xoá và hoàn tác', async () => {
    const { view, j, fs } = await env();
    const count = () => parseManager(fs.get(MGR)).sources.length;
    const before = count();
    await view.wtAddSource('https://example.com/a?x=1');
    await settle();
    eq(count(), before + 1, 'thêm một nguồn');
    ok(fs.get(MGR).includes('> - [example.com](https://example.com/a?x=1)'), 'ghi link dạng markdown');
    flush(j);
    const item = () => [...view.contentEl.querySelectorAll('.wt-src-item')].pop();
    item().querySelectorAll('.wt-chip').find((b) => b.text === 'sửa').click();
    const input = view.contentEl.querySelector('.wt-inline');
    ok(!!input, 'mở ô sửa nguồn');
    input.value = '[example.com](https://example.com/b)';
    input.fire('keydown', { key: 'Enter' });
    await settle();
    eq(count(), before + 1, 'sửa không đổi số nguồn');
    ok(fs.get(MGR).includes('https://example.com/b'), 'ghi nội dung mới');
    flush(j);
    item().querySelectorAll('.wt-chip').find((b) => b.text === 'xoá').click();
    await settle();
    eq(count(), before, 'xoá nguồn');
    flush(j);
    await j.undo();
    await view.wtReload();
    ok(view.model.sources.some((s) => s.includes('https://example.com/b')), 'hoàn tác trả lại nguồn đã xoá');
  });

  await run('lệnh chuyển task đã xong vào lưu trữ và sửa link', async () => {
    const mgr = `---\nupdated: ${today()}\n---\n# Bảng\n\n> [!success]- ✅ Đã xong\n> - [x] ~~[TASK-020 – Việc xong](items/TASK-020.md)~~ · ${today()}\n`;
    const { plugin, fs } = await env({
      [MGR]: mgr,
      'tasks/items/TASK-020.md': '---\nid: TASK-020\nstatus: Done\n---\n# TASK-020 – Việc xong\n',
      'tasks/items/TASK-021.md': '---\nid: TASK-021\nstatus: Todo\n---\n# TASK-021 – Việc mở\n',
    });
    await plugin.archiveAllDone();
    await settle();
    ok(fs.has('tasks/items/archived/TASK-020.md') && !fs.has('tasks/items/TASK-020.md'), 'file Done vào lưu trữ');
    ok(fs.has('tasks/items/TASK-021.md'), 'file Todo giữ nguyên');
    ok(fs.get(MGR).includes('](items/archived/TASK-020.md)'), 'link trong bảng được sửa');
  });

  console.log(`\n${R.pass} kiểm tra đạt, ${R.fail.length} lỗi`);
  for (const f of R.fail) console.log(`  ✗ ${f}`);
  if (R.fail.length && typeof process !== 'undefined') process.exitCode = 1; // CI dừng khi có lỗi
})();
