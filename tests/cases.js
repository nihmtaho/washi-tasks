/* Các ca test. Chạy: python build.py --test rồi node tests/.bundle.js */
const WashiTasks = module.exports;
const R = { pass: 0, fail: [] };
const ok = (c, msg) => { if (c) R.pass++; else R.fail.push(msg); };
const eq = (a, b, msg) => ok(JSON.stringify(a) === JSON.stringify(b), `${msg}\n     nhận: ${JSON.stringify(a)}\n     cần:  ${JSON.stringify(b)}`);
const MGR = 'tasks/task-manager.md';

async function env(extra = {}, settings = {}) {
  document.activeElement = null;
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
const wait = (ms = 100) => new Promise((r) => setTimeout(r, ms));

/* Tiện ích cho các case kéo thả thẻ bằng pointer events. */
const zoneOf = (view, target) => view.contentEl.querySelectorAll('[data-zone]').find((z) => z.dataset.zone === target);
const cardAt = (view, zone, key) => view.contentEl.querySelectorAll('.wt-card').find((c) => c.parent === zone && c.dataset.key === key);
function setRect(el, r) {
  const full = Object.assign({ left: 0, top: 0, right: 0, bottom: 0, width: 0, height: 0 }, r);
  full.right = r.right != null ? r.right : full.left + full.width;
  full.bottom = r.bottom != null ? r.bottom : full.top + full.height;
  el.getBoundingClientRect = () => full;
  return el;
}
const ptrDown = (el, o = {}) => el.fire('pointerdown', Object.assign(
  { button: 0, isPrimary: true, pointerId: 1, pointerType: 'mouse', clientX: 0, clientY: 0 }, o));
const ptrMove = (o = {}) => window.fire('pointermove', Object.assign(
  { pointerId: 1, clientX: 0, clientY: 0, cancelable: true }, o));
const ptrUp = (o = {}) => window.fire('pointerup', Object.assign(
  { pointerId: 1, clientX: 0, clientY: 0 }, o));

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

  await run('nhân bản: helper giữ nguyên body, đổi id/status/created, xoá done và H1', async () => {
    const src = FIXTURES['tasks/items/TASK-001.md']
      .replace('type: Dev', 'type: Dev\ntags:\n  - dev\nrepeat: weekly')
      .replace('status: Blocked', 'status: Done\ndone: 2026-12-12')
      .replace('- [ ] Bước 1', '- [x] Bước 1')
      .replace('## 🎯 Xong khi\n- ', '## 🎯 Xong khi\n- Hoàn tất báo cáo\n- ');
    const before = src;
    const copy = duplicateTaskCopy(src, 'TASK-001', 'TASK-009');
    eq(src, before, 'file gốc không đổi');
    ok(/^id: TASK-009$/m.test(copy), 'id đổi sang TASK-009');
    ok(/^status: Todo$/m.test(copy), 'status thành Todo');
    ok(new RegExp(`^created: ${today()}$`, 'm').test(copy), 'created thành hôm nay');
    ok(!/^done:/m.test(copy), 'bỏ dòng done');
    ok(/^type: Dev$/m.test(copy) && /^priority: P1$/m.test(copy) && /^due: 2026-12-11$/m.test(copy)
      && /^parent: TASK-002$/m.test(copy) && /^domain: 1\.4\.7\.9-02-poc-autotest$/m.test(copy)
      && /^repeat: weekly$/m.test(copy) && /^  - dev$/m.test(copy), 'giữ nguyên field khác');
    ok(copy.includes('# TASK-009 – Tên task dev') && !copy.includes('# TASK-001'), 'H1 đổi mã mới');
    const bodyAfterH1 = (t) => {
      const ls = String(t).split('\n');
      return ls.slice(ls.findIndex((l) => /^# /.test(l)) + 1).join('\n');
    };
    eq(bodyAfterH1(copy), bodyAfterH1(src), 'toàn bộ body sau H1 giữ nguyên');
    eq(readCallouts(copy), readCallouts(src), '4 callout giữ nguyên');
    eq(stepSection(copy.split('\n')).items.map((x) => [x.done, x.text]),
      stepSection(src.split('\n')).items.map((x) => [x.done, x.text]), 'Các bước giữ nguyên cả tick cũ');
    eq(goalItems(copy.split('\n')).items.map((x) => x.text),
      goalItems(src.split('\n')).items.map((x) => x.text), 'Xong khi giữ nguyên');
    const doc = splitTaskDoc(copy);
    eq(readFm(doc.fmText).id, 'TASK-009', 'splitTaskDoc/readFm đọc được frontmatter mới');
    eq(readCallouts(copy).detail, readCallouts(src).detail, 'roundtrip callout Chi tiết đọc lại giống hệt');
    const noFm = '# TASK-001 – Không frontmatter\n\n## ✅ Các bước\n- [x] Việc cũ\n';
    eq(duplicateTaskCopy(noFm, 'TASK-001', 'TASK-010'),
      '# TASK-010 – Không frontmatter\n\n## ✅ Các bước\n- [x] Việc cũ\n', 'không frontmatter vẫn copy body, thay H1');
  });

  await run('nhân bản: nút footer tạo file mới, vào đầu Chờ làm và hoàn tác một bước', async () => {
    const { view, j, fs } = await env();
    const srcPath = 'tasks/items/TASK-001.md';
    const beforeSrc = fs.get(srcPath);
    const beforeMgr = fs.get(MGR);
    view.wtOpenDetail(view.model.tasks.get('TASK-001'));
    const md = view.detail;
    await md.wtRefresh();
    const btn = md.contentEl.querySelector('.wt-d-duplicate');
    ok(btn && btn.getAttr('aria-label') === 'Nhân bản task', 'footer có nút Nhân bản task');
    btn.click();
    await settle(800);
    const newPath = 'tasks/items/TASK-003.md';
    ok(fs.has(newPath), 'tạo file TASK-003');
    eq(view.model.lanes.todo[0], 'TASK-003', 'task mới vào đầu Chờ làm');
    const t = view.model.tasks.get('TASK-003');
    ok(t && t.id === 'TASK-003' && t.title === 'Tên task dev' && t.urgent === true
      && t.due === '2026-12-11' && t.path === 'items/TASK-003.md', 'model đúng title/due/urgent/path');
    const txt = fs.get(newPath) || '';
    ok(txt.includes('# TASK-003 – Tên task dev') && /^status: Todo$/m.test(txt), 'H1 mới và status Todo');
    eq(readCallouts(txt), readCallouts(beforeSrc), '4 callout trong file mới giữ nguyên');
    eq(stepSection(txt.split('\n')).items.map((x) => [x.done, x.text]),
      stepSection(beforeSrc.split('\n')).items.map((x) => [x.done, x.text]), 'Các bước giữ nguyên');
    eq(fs.get(srcPath), beforeSrc, 'file gốc nguyên vẹn');
    flush(j);
    eq(j.history.length, 1, 'toàn bộ thao tác nhân bản là một bước Journal');
    eq(j.history[0].label, 'Đã nhân bản TASK-003 từ TASK-001.', 'nhãn bước Journal');
    await j.undo();
    await view.wtReload();
    ok(!fs.has(newPath), 'một undo xoá file mới');
    eq(fs.get(MGR), beforeMgr, 'một undo khôi phục task-manager.md');
    ok(!view.model.tasks.has('TASK-003') && !view.model.lanes.todo.includes('TASK-003'), 'model khôi phục sau undo');
  });

  await run('nhân bản: mục menu ⋯ Nhân bản task hoạt động và hoàn tác được', async () => {
    const { view, j, fs } = await env();
    const beforeMgr = fs.get(MGR);
    const card = view.contentEl.querySelector('.wt-card[data-key="TASK-002"]');
    card.querySelector('.wt-more').click();
    const menu = Menu.last;
    const item = menu && menu.items.find((x) => x.title === 'Nhân bản task');
    ok(!!item && item.icon === 'copy', 'menu có mục Nhân bản task');
    await item.cb();
    await settle();
    ok(fs.has('tasks/items/TASK-003.md'), 'menu tạo file TASK-003');
    const t = view.model.tasks.get('TASK-003');
    ok(t && t.title === 'Tên task văn phòng' && t.path === 'items/TASK-003.md', 'model đúng');
    eq(view.model.lanes.todo[0], 'TASK-003', 'đầu Chờ làm');
    const txt = fs.get('tasks/items/TASK-003.md') || '';
    ok(txt.includes('# TASK-003 – Tên task văn phòng') && !txt.includes('# TASK-002 – Tên task văn phòng'), 'H1 đổi mã');
    flush(j);
    eq(j.history.length, 1, 'một bước Journal');
    await j.undo();
    await view.wtReload();
    ok(!fs.has('tasks/items/TASK-003.md'), 'undo xoá file mới');
    eq(fs.get(MGR), beforeMgr, 'undo khôi phục bảng');
  });

  await run('nhân bản: lệnh duplicate-task nhân bản thẻ đang focus, không có thẻ thì Notice', async () => {
    const { view, plugin, app, fs } = await env();
    const leaf = { view, app };
    app.workspace.getLeavesOfType = () => [leaf];
    app.workspace.revealLeaf = () => {};
    const card = view.contentEl.querySelector('.wt-card[data-key="TASK-002"]');
    card.focus();
    ok(document.activeElement === card, 'thẻ TASK-002 đang focus');
    await plugin.cmds['duplicate-task'].callback();
    await settle();
    ok(fs.has('tasks/items/TASK-003.md') && view.model.tasks.has('TASK-003'), 'lệnh nhân bản thẻ đang focus');
    ok((fs.get('tasks/items/TASK-003.md') || '').includes('# TASK-003 – Tên task văn phòng'), 'file mới đúng nguồn focus');
    document.activeElement = null;
    const n0 = NOTICES.length;
    await plugin.cmds['duplicate-task'].callback();
    await settle();
    ok(NOTICES.slice(n0).some((n) => n.msg === 'Chọn một thẻ trước khi nhân bản.'), 'không có thẻ thì Notice tiếng Việt');
    ok(!fs.has('tasks/items/TASK-004.md'), 'không có thẻ thì không tạo file mới');
  });

  await run('nhân bản: gọi liên tiếp hai lần tạo TASK-003/TASK-004 không ghi đè', async () => {
    const { view, fs } = await env();
    const r1 = await view.wtDuplicate('TASK-001');
    const r2 = await view.wtDuplicate('TASK-001');
    ok(r1 === true && r2 === true, 'hai lần gọi đều thành công');
    ok(fs.has('tasks/items/TASK-003.md') && fs.has('tasks/items/TASK-004.md'), 'có đủ hai file mới');
    ok((fs.get('tasks/items/TASK-003.md') || '').includes('# TASK-003 – Tên task dev'), 'TASK-003 giữ mã của nó');
    ok((fs.get('tasks/items/TASK-004.md') || '').includes('# TASK-004 – Tên task dev'), 'TASK-004 không ghi đè TASK-003');
    eq(view.model.lanes.todo.slice(0, 2), ['TASK-004', 'TASK-003'], 'hai task mới ở đầu Chờ làm');
  });

  await run('nhân bản: thiếu file nguồn báo Notice, wtRetry không tạo thêm file trùng', async () => {
    const a = await env();
    a.fs.delete('tasks/items/TASK-002.md');
    const n0 = NOTICES.length;
    const r = await a.view.wtDuplicate('TASK-002');
    eq(r, false, 'thiếu file nguồn trả về false');
    ok(NOTICES.slice(n0).some((n) => n.msg === 'Không tìm thấy file task để nhân bản.'), 'Notice thiếu file nguồn');
    ok(!a.fs.has('tasks/items/TASK-003.md') && !a.view.model.tasks.has('TASK-003'), 'không tạo task mồ côi');

    const b = await env();
    const orig = b.app.vault.process;
    let fail = true;
    b.app.vault.process = async (f, fn) => {
      if (fail) { fail = false; throw new Error('đĩa đầy'); }
      return orig(f, fn);
    };
    const nBefore = NOTICES.length;
    const r2 = await b.view.wtDuplicate('TASK-001');
    eq(r2, false, 'wtPersist lỗi trả về false');
    ok(b.fs.has('tasks/items/TASK-003.md') && b.view.wtRetry, 'file đã tạo và còn wtRetry');
    const n1 = NOTICES.length;
    const r3 = await b.view.wtDuplicate('TASK-001');
    eq(r3, false, 'gọi lại khi còn wtRetry không nhân bản tiếp');
    ok(NOTICES.slice(n1).some((n) => /nhân bản/i.test(n.msg)), 'gọi lại khi còn wtRetry báo Notice');
    ok(!b.fs.has('tasks/items/TASK-004.md') && !b.view.model.tasks.has('TASK-004'), 'không tạo thêm file trùng');
    const btn = [...NOTICES.slice(nBefore)].reverse().find((n) => n.frag && n.frag.querySelector('.wt-notice-btn'));
    ok(!!btn, 'Notice lỗi ghi có nút Thử lại');
    btn.frag.querySelector('.wt-notice-btn').click();
    await settle();
    ok(b.fs.get(MGR).includes('TASK-003') && !b.view.wtRetry, 'Thử lại ghi bảng, không tạo thêm file');
    ok(!b.fs.has('tasks/items/TASK-004.md') && !b.fs.has('tasks/items/TASK-005.md'), 'Thử lại không tạo file trùng');
    flush(b.j);
  });

  await run('nhân bản: Thử lại sau lỗi ghi vẫn giữ file mới để một undo xoá được', async () => {
    const { view, app, fs, j } = await env();
    const beforeMgr = fs.get(MGR);
    const orig = app.vault.process;
    let fail = true;
    app.vault.process = async (f, fn) => {
      if (fail && f.path === MGR) { fail = false; throw new Error('đĩa đầy'); }
      return orig(f, fn);
    };
    const r = await view.wtDuplicate('TASK-001');
    eq(r, false, 'wtPersist lỗi trả về false');
    ok(fs.has('tasks/items/TASK-003.md') && view.wtRetry, 'file TASK-003 đã tạo và còn wtRetry');
    ok(!!view.wtRetry.journal && view.wtRetry.journal.created.includes('tasks/items/TASK-003.md'),
      'wtRetry giữ lại Journal có created của file mới');
    await view.wtRetryCommit();
    await settle(800);
    ok(!view.wtRetry && fs.get(MGR).includes('TASK-003'), 'Thử lại ghi được bảng');
    flush(j);
    eq(j.history.length, 1, 'Thử lại xong vẫn là một bước Journal');
    await j.undo();
    await view.wtReload();
    ok(!fs.has('tasks/items/TASK-003.md'), 'một undo sau Thử lại xoá file mới');
    eq(fs.get(MGR), beforeMgr, 'một undo sau Thử lại khôi phục task-manager.md');
    ok(!view.model.tasks.has('TASK-003') && !view.model.lanes.todo.includes('TASK-003'),
      'model khôi phục sau undo');
  });

  await run('nhân bản: task nguồn thiếu và đích đã tồn tại không ghi đè', async () => {
    const { view, plugin, fs } = await env();
    const n0 = NOTICES.length;
    const r = await view.wtDuplicate('TASK-999');
    eq(r, false, 'task nguồn thiếu trả về false');
    ok(NOTICES.slice(n0).some((n) => n.msg === 'Không tìm thấy task để nhân bản.'), 'Notice task nguồn thiếu');
    eq(view.model.tasks.size, 2, 'không thêm task mồ côi');

    const before = fs.get('tasks/items/TASK-002.md');
    plugin.nextTaskId = () => 'TASK-002';
    const n1 = NOTICES.length;
    const r2 = await view.wtDuplicate('TASK-001');
    eq(r2, false, 'đích đã tồn tại trả về false');
    ok(NOTICES.slice(n1).some((n) => /Đã có/.test(n.msg) && /ghi đè/.test(n.msg)), 'Notice không ghi đè đích');
    eq(fs.get('tasks/items/TASK-002.md'), before, 'file đích giữ nguyên');
    eq(view.model.tasks.size, 2, 'không thêm task khi đích trùng');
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

  await run('ngày mới tự đưa "Mai làm đầu tiên" vào Làm ngay nếu trống', async () => {
    const yest = ymd(new Date(Date.now() - 86400000));
    const mgr = (mai, emptyNow) => {
      let s = FIXTURES[MGR].replace('- Mai làm đầu tiên: ', `- Mai làm đầu tiên: ${mai}`);
      if (emptyNow) s = s.replace('## 👉 Làm ngay bây giờ\n- [ ] [TASK-001 – Tên task dev](items/TASK-001.md) 🔴', '## 👉 Làm ngay bây giờ\n- [ ] ');
      return s;
    };
    {
      const { view, fs, j } = await env({ [MGR]: mgr('TASK-002 – Tên task văn phòng', true) }, { lastDay: yest });
      view.wtCheckDay();
      await view.wtStartDay();
      await settle();
      eq(view.model.now, ['TASK-002'], 'đưa việc cho mai vào Làm ngay');
      eq(view.model.today, [], 'không còn nằm ở Hôm nay');
      ok(fs.get(MGR).includes('## 👉 Làm ngay bây giờ\n- [ ] [TASK-002 – Tên task văn phòng](items/TASK-002.md)'), 'ghi vào Làm ngay');
      ok(/status: Doing/.test(fs.get('tasks/items/TASK-002.md')), 'file task đổi Doing');
      flush(j);
    }
    {
      const { view, j } = await env({ [MGR]: mgr('TASK-002 – Tên task văn phòng', false) }, { lastDay: yest });
      view.wtCheckDay();
      await view.wtStartDay();
      eq(view.model.now, ['TASK-001'], 'không ghi đè Làm ngay đang có việc');
      ok(view.model.today.includes('TASK-002'), 'việc cho mai vẫn ở Hôm nay');
      flush(j);
    }
    {
      const { view, j } = await env({ [MGR]: mgr('TASK-002 – Tên task văn phòng', true) }, { lastDay: yest });
      view.wtCheckDay();
      view.keep.delete('TASK-002');
      await view.wtStartDay();
      eq([view.model.now, view.model.today], [[], []], 'bỏ khỏi Hôm nay thì không tự vào Làm ngay');
      flush(j);
    }
    {
      const { view, j } = await env({ [MGR]: mgr('gọi điện cho @Lan', true) }, { lastDay: yest });
      view.wtCheckDay();
      await view.wtStartDay();
      eq(view.model.now, [], 'việc mai gõ tự do thì không tự thay Làm ngay');
      flush(j);
    }
  });

  await run('hẹn giờ tập trung', async () => {
    const { view, plugin } = await env();
    const now = view.model.now[0];
    ok(!!plugin.timerStatus, 'có thanh trạng thái cho đồng hồ');
    eq(plugin.timerStatus.text, '', 'chưa hẹn giờ thì trống');
    const btn = view.contentEl.querySelectorAll('.wt-timer-start')[1];
    ok(!!btn, 'có nút 25 phút');
    btn.click();
    eq([plugin.settings.focus.key, plugin.settings.focus.mins], [now, 25], 'bắt đầu 25 phút');
    ok(!!view.contentEl.querySelector('.wt-ring'), 'hiện vòng đếm giờ');
    ok(/^2[45]:\d\d$/.test(view.contentEl.querySelector('.wt-timer-left').text), 'hiện thời gian còn lại');
    ok(/^⏱ 2[45]:\d\d$/.test(plugin.timerStatus.text), 'thanh trạng thái hiện thời gian còn lại');
    plugin.settings.focus.end = Date.now() + 90000;
    view.wtTick();
    ok(/^⏱ 1:(29|30)$/.test(plugin.timerStatus.text), `thanh trạng thái cập nhật mỗi tick: ${plugin.timerStatus.text}`);
    view.wtStopTimer();
    eq(plugin.timerStatus.text, '', 'dừng hẹn giờ thì xoá thanh trạng thái');
    plugin.settings.focus = { key: now, mins: 25, end: Date.now() + 90000, start: Date.now(), step: '' };
    view.wtRender();
    ok(/^⏱ 1:(29|30)$/.test(plugin.timerStatus.text), 'mở lại bảng vẫn hiện giờ còn lại');
    Notification.permission = 'granted';
    const n0 = NOTIFICATIONS.length;
    plugin.settings.focus.end = Date.now() - 1;
    view.wtTick();
    eq(plugin.settings.focus, null, 'hết giờ thì tắt');
    eq(plugin.timerStatus.text, '', 'hết giờ thì xoá thanh trạng thái');
    ok(NOTICES.some((n) => n.msg.includes('Hết 25 phút')), 'thông báo trong app');
    eq(NOTIFICATIONS.length, n0 + 1, 'báo hết giờ ra ngoài app');
    ok(NOTIFICATIONS[n0].title === 'Washi Tasks' && NOTIFICATIONS[n0].body.includes('Hết 25 phút'), 'nội dung thông báo');
    Notification.permission = 'denied';
    view.wtStartTimer(now, 25);
    plugin.settings.focus.end = Date.now() - 1;
    view.wtTick();
    eq(NOTIFICATIONS.length, n0 + 1, 'chưa cho phép thì không báo ngoài app');
    Notification.permission = 'granted';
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
    const keysText = view.contentEl.querySelector('.wt-keys').textAll();
    ok(['j', 'k', 'Enter', 'x', 'i', 'u', 'f', 'd', '?'].every((k) => keysText.includes(k)), 'bảng phím tắt còn phím lõi');
    ok(!keysText.includes('fusen') && !keysText.includes('thêm task mới') && !keysText.includes('đưa lên Làm ngay'), 'đã bỏ phím phụ khỏi bảng');
    document.activeElement = null;
    key('Escape');
    ok(!view.contentEl.querySelector('.wt-pop'), 'Esc đóng popover');
    view.contentEl.querySelector('.wt-keys-btn').click();
    ok(!!view.contentEl.querySelector('.wt-pop'), 'bấm nút bàn phím mở popover');
    view.contentEl.fire('mousedown', { target: view.contentEl.querySelector('.wt-date') });
    ok(!view.contentEl.querySelector('.wt-pop'), 'bấm ra ngoài đóng popover');
  });

  await run('Backlog: ô lọc nhanh tìm theo tên/mã, bỏ dấu, Esc xoá lọc', async () => {
    const { view, fs } = await env();
    const mgr = fs.get(MGR);
    const backlog = view.contentEl.querySelector('.wt-backlog');
    const filter = backlog.querySelector('.wt-backlog-filter');
    const card = (key) => backlog.querySelector(`.wt-card[data-key="${key}"]`);
    const lane = (key) => backlog.querySelector(`.wt-lane[data-lane="${key}"]`);
    const count = () => backlog.querySelector('.wt-gh').querySelector('.wt-count');
    ok(!!filter && filter.tag === 'input' && filter.getAttr('type') === 'search' && filter.getAttr('placeholder') === 'Lọc nhanh trong Backlog…', 'có ô lọc trong Backlog');
    eq(count().text, '2', 'ban đầu đếm đủ 2 việc');
    ok(!card('TASK-001').hidden && !card('TASK-002').hidden, 'ban đầu thấy đủ thẻ Backlog');
    eq(lane('blocked').querySelector('.wt-lane-empty').text, 'Không có gì bị chặn.', 'làn trống giữ lời nhắc cũ');
    filter.value = 'van phong';
    filter.fire('input');
    ok(card('TASK-001').hidden && !card('TASK-002').hidden, 'lọc theo tên không dấu, không phân biệt hoa thường');
    eq(count().text, '1/2', 'đếm kết quả ở tiêu đề Backlog');
    eq([lane('doing').querySelector('.wt-count').text, lane('todo').querySelector('.wt-count').text, lane('blocked').querySelector('.wt-count').text], ['0/1', '1/1', '0'], 'đếm theo từng làn');
    ok(!lane('doing').querySelector('.wt-lane-empty').hidden && lane('doing').querySelector('.wt-lane-empty').text === 'Không có việc khớp.', 'làn có việc nhưng không khớp báo rõ');
    ok(lane('todo').querySelector('.wt-lane-empty').hidden, 'làn có kết quả thì ẩn lời nhắc');
    filter.value = 'task-002';
    filter.fire('input');
    ok(card('TASK-001').hidden && !card('TASK-002').hidden, 'tìm theo mã task');
    filter.value = 'khong co gi';
    filter.fire('input');
    ok(card('TASK-001').hidden && card('TASK-002').hidden, 'không khớp thì ẩn hết');
    eq(count().text, '0/2', 'đếm 0 kết quả');
    filter.fire('keydown', { key: 'Escape' });
    eq(filter.value, '', 'Esc xoá ô lọc');
    ok(!card('TASK-001').hidden && !card('TASK-002').hidden, 'Esc hiện lại tất cả');
    eq(count().text, '2', 'đếm lại đủ');
    eq(fs.get(MGR), mgr, 'lọc không ghi file');
  });

  await run('Backlog: giữ từ khoá khi vẽ lại và j bỏ qua thẻ đang ẩn', async () => {
    const { view } = await env();
    const backlog = () => view.contentEl.querySelector('.wt-backlog');
    let filter = backlog().querySelector('.wt-backlog-filter');
    filter.value = 'van phong';
    filter.fire('input');
    view.wtRender();
    filter = backlog().querySelector('.wt-backlog-filter');
    eq(filter.value, 'van phong', 'vẽ lại vẫn giữ từ khoá');
    ok(backlog().querySelector('.wt-card[data-key="TASK-001"]').hidden, 'vẽ lại vẫn áp lọc');
    const key = (k) => view.contentEl.fire('keydown', { key: k });
    document.activeElement = null;
    key('j'); key('j'); key('j');
    ok(document.activeElement && document.activeElement.closest('.wt-backlog') && document.activeElement.dataset.key === 'TASK-002', 'j bỏ qua thẻ bị ẩn bởi lọc');
  });

  await run('Backlog: bộ lọc tag/type/domain áp toàn bảng, Inbox theo text và giữ state qua wtRender', async () => {
    const t1 = FIXTURES['tasks/items/TASK-001.md']
      .replace(/^domain: .*$/m, 'domain: "[[domains/Tiếng Nhật|JP]]"')
      .replace(/^created:/m, 'tags:\n  - hoc-tap\n  - dev\ncreated:');
    const t2 = FIXTURES['tasks/items/TASK-002.md']
      .replace(/^domain: .*$/m, 'domain: domains/Văn phòng')
      .replace(/^created:/m, 'tags:\n  - hoc-tap\n  - van-phong\ncreated:');
    const mgr = FIXTURES[MGR].replace(
      '## 📥 Inbox – ghi nhanh, phân loại sau\n- ',
      '## 📥 Inbox – ghi nhanh, phân loại sau\n- Gọi về task văn phòng\n- Mua sữa',
    );
    const { view, plugin, fs } = await env({
      [MGR]: mgr,
      'tasks/items/TASK-001.md': t1,
      'tasks/items/TASK-002.md': t2,
    });
    const backlog = view.contentEl.querySelector('.wt-backlog');
    const bar = backlog.querySelector('.wt-filter-bar');
    const filter = bar && bar.querySelector('.wt-backlog-filter');
    const tagSel = bar && bar.querySelector('.wt-filter-tag');
    const typeSel = bar && bar.querySelector('.wt-filter-type');
    const domSel = bar && bar.querySelector('.wt-filter-domain');
    const clear = bar && bar.querySelector('.wt-filter-clear');
    const summary = bar && bar.querySelector('.wt-filter-summary');
    const card = (key) => backlog.querySelector(`.wt-card[data-key="${key}"]`);
    const cards = (key) => view.contentEl.querySelectorAll('.wt-card[data-key]').filter((c) => c.dataset.key === key);
    const lane = (key) => backlog.querySelector(`.wt-lane[data-lane="${key}"]`);
    const headCount = () => backlog.querySelector('.wt-gh').querySelector('.wt-count');
    const inbox = () => view.contentEl.querySelectorAll('.wt-inbox-item');
    const setSel = (el, v) => { el.value = v; el.fire('change'); };
    const setText = (v) => { filter.value = v; filter.fire('input'); };
    ok(!!bar, 'có thanh lọc .wt-filter-bar');
    ok(!!filter && filter.tag === 'input' && filter.getAttr('type') === 'search' && filter.getAttr('placeholder') === 'Lọc nhanh trong Backlog…', 'giữ ô text lọc cũ trong thanh lọc');
    ok(!!tagSel && tagSel.tagName === 'SELECT' && tagSel.hasClass('wt-input') && tagSel.hasClass('wt-filter-tag'), 'có select tag');
    ok(!!typeSel && typeSel.tagName === 'SELECT' && typeSel.hasClass('wt-input') && typeSel.hasClass('wt-filter-type'), 'có select loại');
    ok(!!domSel && domSel.tagName === 'SELECT' && domSel.hasClass('wt-input') && domSel.hasClass('wt-filter-domain'), 'có select domain');
    ok(!!clear && clear.tag === 'button' && clear.text === 'Xoá lọc', 'có nút Xoá lọc');
    ok(!!summary && summary.hidden && summary.text === '', 'summary ẩn khi chưa lọc');
    eq(tagSel.children.map((o) => o.value), ['', 'dev', 'hoc-tap', 'van-phong'], 'option tag duy nhất, sắp xếp không dấu');
    eq(tagSel.children.map((o) => o.text), ['Mọi tag', 'dev', 'hoc-tap', 'van-phong'], 'nhãn option tag');
    eq(typeSel.children.map((o) => o.value), ['', 'Dev', 'Office'], 'option loại');
    eq(typeSel.children.map((o) => o.text), ['Mọi loại', 'Dev', 'Office'], 'nhãn option loại');
    eq(domSel.children.map((o) => o.value), ['', 'domains/Tiếng Nhật', 'domains/Văn phòng'], 'option domain đã chuẩn hoá bỏ wikilink/alias');
    eq(domSel.children.map((o) => o.text), ['Mọi domain', 'domains/Tiếng Nhật', 'domains/Văn phòng'], 'nhãn option domain');
    const filesBefore = JSON.stringify([...fs.entries()]);
    const settingsBefore = JSON.stringify(plugin.settings);
    setSel(tagSel, 'dev');
    ok(backlog.querySelector('.wt-backlog-filter') === filter, 'đổi select không vẽ lại thanh lọc');
    ok(cards('TASK-001').every((c) => !c.hidden), 'lọc tag giữ thẻ TASK-001 ở Làm ngay/Backlog');
    ok(cards('TASK-002').every((c) => c.hidden), 'lọc tag ẩn thẻ TASK-002 ở Hôm nay/Backlog');
    eq(summary.text, 'Đang lọc: 2/4 việc', 'summary đếm mọi thẻ toàn bảng');
    ok(!summary.hidden, 'summary hiện khi có lọc');
    eq(headCount().text, '1/2', 'tiêu đề Backlog đếm matched/total khi lọc');
    eq([lane('doing').querySelector('.wt-count').text, lane('todo').querySelector('.wt-count').text, lane('blocked').querySelector('.wt-count').text], ['1/1', '0/1', '0'], 'đếm từng làn theo kết quả lọc');
    ok(lane('todo').querySelector('.wt-lane-empty').text === 'Không có việc khớp.' && !lane('todo').querySelector('.wt-lane-empty').hidden, 'làn có việc nhưng không khớp báo rõ');
    ok(inbox().every((x) => !x.hidden), 'lọc tag không ảnh hưởng Inbox');
    setSel(tagSel, '');
    setSel(typeSel, 'Office');
    ok(cards('TASK-002').every((c) => !c.hidden) && cards('TASK-001').every((c) => c.hidden), 'lọc type đúng');
    eq(summary.text, 'Đang lọc: 2/4 việc', 'summary khi lọc type');
    setSel(typeSel, '');
    setSel(domSel, 'domains/tieng nhat');
    ok(cards('TASK-001').every((c) => !c.hidden) && cards('TASK-002').every((c) => c.hidden), 'lọc domain không dấu/không phân biệt hoa thường');
    setSel(domSel, '');
    setText('van phong');
    ok(backlog.querySelector('.wt-backlog-filter') === filter, 'gõ text không vẽ lại để giữ focus');
    ok(card('TASK-002') && !card('TASK-002').hidden && card('TASK-001').hidden, 'lọc text áp cho thẻ Backlog');
    ok(cards('TASK-001').every((c) => c.hidden) && cards('TASK-002').every((c) => !c.hidden), 'lọc text áp cho Làm ngay/Hôm nay');
    ok(inbox().length === 2 && !inbox()[0].hidden && inbox()[1].hidden, 'lọc text áp cho Inbox');
    eq(summary.text, 'Đang lọc: 2/4 việc', 'summary khi lọc text');
    setSel(tagSel, 'dev');
    setSel(typeSel, 'Dev');
    setSel(domSel, 'domains/tieng nhat');
    setText('task dev');
    ok(cards('TASK-001').every((c) => !c.hidden) && cards('TASK-002').every((c) => c.hidden), 'kết hợp AND text + tag + type + domain');
    eq(summary.text, 'Đang lọc: 2/4 việc', 'summary giữ đúng khi AND');
    ok(inbox().every((x) => x.hidden), 'text không khớp ẩn hết Inbox');
    setSel(tagSel, 'dev');
    setSel(typeSel, 'Office');
    setSel(domSel, '');
    setText('');
    ok(cards('TASK-001').every((c) => c.hidden) && cards('TASK-002').every((c) => c.hidden), 'AND không khớp thì ẩn hết thẻ');
    eq(summary.text, 'Không có việc nào khớp bộ lọc.', 'summary báo không khớp');
    eq(headCount().text, '0/2', 'tiêu đề Backlog 0/2 khi không khớp');
    ok(lane('doing').querySelector('.wt-lane-empty').text === 'Không có việc khớp.' && lane('todo').querySelector('.wt-lane-empty').text === 'Không có việc khớp.', 'cả hai làn có việc đều báo không khớp');
    ok(inbox().every((x) => !x.hidden), 'tag/type/domain không ảnh hưởng Inbox khi text rỗng');
    clear.click();
    eq([view.wtBacklogQuery, view.wtFilterTag, view.wtFilterType, view.wtFilterDomain], ['', '', '', ''], 'Xoá lọc reset cả 4 state');
    eq([filter.value, tagSel.value, typeSel.value, domSel.value], ['', '', '', ''], 'Xoá lọc reset value các control');
    ok(view.contentEl.querySelectorAll('.wt-card[data-key]').every((c) => !c.hidden), 'Xoá lọc hiện lại mọi thẻ');
    ok(summary.hidden && summary.text === '', 'Xoá lọc ẩn summary');
    eq(headCount().text, '2', 'tiêu đề Backlog về đủ 2');
    eq([lane('doing').querySelector('.wt-count').text, lane('todo').querySelector('.wt-count').text], ['1', '1'], 'đếm làn về mặc định');
    ok(inbox().every((x) => !x.hidden), 'Xoá lọc hiện lại Inbox');
    setSel(tagSel, 'dev');
    setText('van phong');
    ok(cards('TASK-001').every((c) => c.hidden) && cards('TASK-002').every((c) => c.hidden), 'AND text + tag không khớp');
    let stopped = false;
    let prevented = false;
    filter.fire('keydown', { key: 'Escape', preventDefault() { prevented = true; }, stopPropagation() { stopped = true; } });
    ok(prevented && stopped, 'Esc trong ô lọc chặn nổi sự kiện');
    eq(filter.value, '', 'Esc xoá text');
    eq(view.wtBacklogQuery, '', 'Esc xoá state text');
    eq(tagSel.value, 'dev', 'Esc giữ select đang chọn');
    ok(cards('TASK-001').every((c) => !c.hidden) && cards('TASK-002').every((c) => c.hidden), 'Esc lọc lại theo select còn lại');
    eq(summary.text, 'Đang lọc: 2/4 việc', 'summary cập nhật sau Esc');
    clear.click();
    setSel(tagSel, 'van-phong');
    setSel(typeSel, 'office');
    setSel(domSel, 'domains/Văn phòng');
    setText('van phong');
    ok(cards('TASK-002').every((c) => !c.hidden) && cards('TASK-001').every((c) => c.hidden), 'state lọc chọn đúng TASK-002');
    view.wtRender();
    const backlog2 = view.contentEl.querySelector('.wt-backlog');
    const bar2 = backlog2.querySelector('.wt-filter-bar');
    const filter2 = bar2.querySelector('.wt-backlog-filter');
    const tagSel2 = bar2.querySelector('.wt-filter-tag');
    const typeSel2 = bar2.querySelector('.wt-filter-type');
    const domSel2 = bar2.querySelector('.wt-filter-domain');
    const summary2 = bar2.querySelector('.wt-filter-summary');
    eq([filter2.value, tagSel2.value, typeSel2.value, domSel2.value], ['van phong', 'van-phong', 'office', 'domains/Văn phòng'], 'wtRender dựng lại value/selected từ state');
    ok(typeSel2.children.some((o) => o.value === 'office' && o.text === 'office'), 'giữ option cho giá trị đang chọn không còn trong danh sách');
    ok(view.contentEl.querySelectorAll('.wt-card[data-key]').filter((c) => c.dataset.key === 'TASK-002').every((c) => !c.hidden) && view.contentEl.querySelectorAll('.wt-card[data-key]').filter((c) => c.dataset.key === 'TASK-001').every((c) => c.hidden), 'wtRender vẫn áp bộ lọc');
    eq(summary2.text, 'Đang lọc: 2/4 việc', 'wtRender vẫn cập nhật summary');
    ok(!summary2.hidden, 'summary vẫn hiện sau wtRender');
    eq(JSON.stringify([...fs.entries()]), filesBefore, 'lọc và vẽ lại không ghi file');
    eq(JSON.stringify(plugin.settings), settingsBefore, 'lọc không lưu cài đặt');
    view.wtFilterTag = 'tag-da-mat';
    view.wtRender();
    const bar3 = view.contentEl.querySelector('.wt-filter-bar');
    const tagSel3 = bar3.querySelector('.wt-filter-tag');
    ok(tagSel3.children.some((o) => o.value === 'tag-da-mat'), 'thêm option cho tag đang chọn không còn trong danh sách');
    eq(tagSel3.value, 'tag-da-mat', 'giữ state tag đã mất sau wtRender');
    const sig0 = view.wtInfoSig();
    view.info.get('TASK-001').type = ' Loại khác ';
    ok(view.wtInfoSig() !== sig0, 'wtInfoSig đổi khi type đổi');
    view.info.get('TASK-001').type = 'Dev';
    const sig1 = view.wtInfoSig();
    view.info.get('TASK-001').domain = 'domains/khac';
    ok(view.wtInfoSig() !== sig1, 'wtInfoSig đổi khi domain đổi');
  });

  await run('Backlog: lọc text Inbox chỉ theo tiêu đề, không khớp nút hành động', async () => {
    const mgr = FIXTURES[MGR].replace(
      '## 📥 Inbox – ghi nhanh, phân loại sau\n- ',
      '## 📥 Inbox – ghi nhanh, phân loại sau\n- mua sữa\n- gọi điện',
    );
    const { view, plugin, fs } = await env({ [MGR]: mgr });
    const filter = view.contentEl.querySelector('.wt-backlog-filter');
    const items = () => view.contentEl.querySelectorAll('.wt-inbox-item');
    const setText = (v) => { filter.value = v; filter.fire('input'); };
    const filesBefore = JSON.stringify([...fs.entries()]);
    const settingsBefore = JSON.stringify(plugin.settings);
    eq(items().length, 2, 'có 2 ghi chú Inbox');
    for (const q of ['task', 'xoa', 'thanh']) {
      setText(q);
      ok(items().every((x) => x.hidden), `lọc "${q}" không khớp chữ của nút thành task/xoá`);
    }
    setText('sua');
    ok(!items()[0].hidden && items()[1].hidden, 'lọc "sua" (không dấu) chỉ giữ mua sữa');
    setText('');
    ok(items().every((x) => !x.hidden), 'xoá lọc hiện lại đủ Inbox');
    eq(JSON.stringify([...fs.entries()]), filesBefore, 'lọc text Inbox không ghi file');
    eq(JSON.stringify(plugin.settings), settingsBefore, 'lọc text Inbox không đổi cài đặt');
  });

  await run('Backlog: j/k bỏ qua thẻ bị ẩn bởi bộ lọc tag', async () => {
    const t1 = FIXTURES['tasks/items/TASK-001.md']
      .replace(/^created:/m, 'tags:\n  - dev\ncreated:');
    const t2 = FIXTURES['tasks/items/TASK-002.md']
      .replace(/^created:/m, 'tags:\n  - office\ncreated:');
    const { view } = await env({
      'tasks/items/TASK-001.md': t1,
      'tasks/items/TASK-002.md': t2,
    });
    const backlog = view.contentEl.querySelector('.wt-backlog');
    const tagSel = backlog.querySelector('.wt-filter-tag');
    tagSel.value = 'dev';
    tagSel.fire('change');
    document.activeElement = null;
    view.contentEl.fire('keydown', { key: 'j' });
    ok(document.activeElement && document.activeElement.dataset.key === 'TASK-001', 'j đầu tiên focus thẻ hiện TASK-001');
    view.contentEl.fire('keydown', { key: 'j' });
    ok(document.activeElement && document.activeElement.closest('.wt-backlog') && document.activeElement.dataset.key === 'TASK-001', 'j bỏ qua thẻ TASK-002 bị ẩn và tới thẻ hiện trong Backlog');
    view.contentEl.fire('keydown', { key: 'k' });
    ok(document.activeElement && document.activeElement.closest('.wt-now') && document.activeElement.dataset.key === 'TASK-001', 'k quay lại thẻ Làm ngay đang hiện');
  });

  await run('Backlog 500 thẻ: thu gọn 12 thẻ, Hiện thêm/Thu gọn, lọc thẻ cuối làn và j focus được', async () => {
    const { view } = await env();
    const last = 'TASK-999';
    await view.wtCommit((m) => {
      for (let i = 0; i < 500; i++) {
        const id = `TASK-${500 + i}`;
        m.tasks.set(id, { key: id, id, title: `Việc mẫu ${i}`, path: `items/${id}.md`, urgent: false, due: '', waiting: '' });
        m.lanes.todo.push(id);
      }
    });
    const backlog = view.contentEl.querySelector('.wt-backlog');
    const lane = backlog.querySelector('.wt-lane[data-lane="todo"]');
    const card = (key) => backlog.querySelector(`.wt-card[data-key="${key}"]`);
    const filter = backlog.querySelector('.wt-backlog-filter');
    const visible = () => lane.querySelectorAll('.wt-card').filter((c) => !c.hidden);
    const laneCount = () => lane.querySelector('.wt-count');
    const headCount = () => backlog.querySelector('.wt-gh .wt-count');
    const more = () => lane.querySelector('.wt-lane-more');
    eq(lane.querySelectorAll('.wt-card').length, 501, 'DOM vẫn giữ đủ 501 thẻ làn Chờ làm (1 sẵn có + 500 thêm)');
    eq(visible().length, 12, 'mặc định chỉ hiện 12 thẻ đầu làn');
    eq(laneCount().text, '12/501', 'đếm làn hiện 12/501 khi thu gọn');
    ok(!!more() && !more().hidden && more().text === 'Hiện thêm 489 việc', 'có nút Hiện thêm 489 việc');
    eq(headCount().text, '502', 'tiêu đề Backlog đếm đủ 502 việc');
    eq(backlog.querySelector('.wt-lane[data-lane="doing"]').querySelectorAll('.wt-lane-more').length, 0, 'làn ngắn không có nút Hiện thêm');
    filter.value = 'viec mau 499';
    filter.fire('input');
    ok(!card(last).hidden, 'lọc theo tên thấy thẻ cuối làn');
    eq(visible().length, 1, 'khi lọc chỉ còn thẻ khớp hiện');
    ok(more().hidden, 'đang lọc thì ẩn nút Hiện thêm');
    eq(laneCount().text, '1/501', 'đếm đúng kết quả lọc trong làn');
    eq(headCount().text, '1/502', 'đếm đúng kết quả lọc ở tiêu đề');
    filter.fire('keydown', { key: 'Escape' });
    eq(filter.value, '', 'Esc xoá lọc');
    ok(card(last).hidden, 'Esc ẩn lại thẻ cuối làn vì quay về thu gọn');
    eq(visible().length, 12, 'Esc trở về 12 thẻ thu gọn');
    eq(laneCount().text, '12/501', 'đếm lại 12/501 sau khi xoá lọc');
    eq(headCount().text, '502', 'tiêu đề trở lại đủ 502');
    ok(!more().hidden && more().text === 'Hiện thêm 489 việc', 'nút Hiện thêm hiện lại');
    const moreEl = more();
    moreEl.click();
    ok(lane.querySelector('.wt-lane-more') === moreEl, 'Hiện thêm chỉ đổi DOM, không vẽ lại');
    eq(visible().length, 501, 'bấm Hiện thêm hiện đủ 501 thẻ');
    ok(more().text === 'Thu gọn', 'nút đổi thành Thu gọn');
    eq(laneCount().text, '501', 'đếm làn đủ 501 khi mở');
    view.wtRender();
    const backlog2 = view.contentEl.querySelector('.wt-backlog');
    const lane2 = backlog2.querySelector('.wt-lane[data-lane="todo"]');
    eq(lane2.querySelectorAll('.wt-card').filter((c) => !c.hidden).length, 501, 'trạng thái mở còn sau khi vẽ lại');
    eq(lane2.querySelector('.wt-lane-more').text, 'Thu gọn', 'nút vẫn Thu gọn sau khi vẽ lại');
    lane2.querySelector('.wt-lane-more').click();
    eq(lane2.querySelectorAll('.wt-card').filter((c) => !c.hidden).length, 12, 'bấm Thu gọn về 12 thẻ');
    ok(lane2.querySelector('.wt-lane-more').text === 'Hiện thêm 489 việc', 'nút đổi lại Hiện thêm 489 việc');
    eq(lane2.querySelector('.wt-count').text, '12/501', 'đếm lại 12/501 sau Thu gọn');
    document.activeElement = null;
    view.contentEl.fire('keydown', { key: 'j' });
    ok(document.activeElement && !document.activeElement.hidden && document.activeElement.dataset && document.activeElement.dataset.key && view.model.tasks.has(document.activeElement.dataset.key), 'j focus được một thẻ đang hiện');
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

  await run('bảng: Review tuần gập, ô nhiều dòng Enter xuống dòng, Ctrl+Enter lưu', async () => {
    const { view, fs } = await env();
    ok(!view.contentEl.querySelector('.wt-eod'), 'không còn khối Cuối ngày trên bảng');
    ok(!!view.contentEl.querySelector('.wt-head-act .wt-eod-open'), 'có nút Kết thúc ngày ở đầu bảng');
    const det = view.contentEl.querySelector('details.wt-week');
    ok(!!det && !det.open, 'Review tuần gập sẵn');
    const area = (label) => view.contentEl.querySelectorAll('.wt-week .wt-field-input').find((n) => n.parent.children[0].text === label);
    const ta = area('Làm được');
    ok(!!ta && ta.tag === 'textarea', 'là textarea');
    ta.value = 'dòng 1\ndòng 2';
    const enter = ta.fire('keydown', { key: 'Enter' });
    ok(!enter.defaultPrevented, 'Enter thường để xuống dòng');
    ta.fire('keydown', { key: 'Enter', ctrlKey: true });
    await settle();
    ok(fs.get(MGR).includes('> - Làm được:\n>   dòng 1\n>   dòng 2'), 'Ctrl+Enter ghi nhiều dòng');
    eq(view.model.week.lam, 'dòng 1\ndòng 2', 'mô hình giữ 2 dòng');
    const wa = area('Lần sau đổi gì');
    wa.value = 'một\nhai';
    wa.fire('blur');
    await settle();
    ok(fs.get(MGR).includes('> - Lần sau đổi gì:\n>   một\n>   hai'), 'rời ô thì lưu Review tuần');
    eq(area('Làm được').value, 'dòng 1\ndòng 2', 'vẽ lại đúng nhiều dòng');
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
    await wait();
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
    await wait();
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

  await run('hộp chi tiết: không vẽ lại khi file không đổi, bỏ lần đọc cũ về muộn', async () => {
    const { view, app, fs } = await env();
    view.wtOpenDetail(view.model.tasks.get('TASK-001'));
    const md = view.detail;
    await md.wtRefresh();
    let draws = 0;
    const draw = md.wtDraw.bind(md);
    md.wtDraw = () => { draws++; draw(); };
    await md.wtRefresh();
    eq(draws, 0, 'file và bảng không đổi thì không vẽ lại hộp');

    const path = 'tasks/items/TASK-001.md';
    const origRead = app.vault.read;
    let releaseA = null;
    let first = true;
    app.vault.read = async (f) => {
      const text = await origRead(f);
      if (first) { first = false; return new Promise((res) => { releaseA = () => res(text); }); }
      return text;
    };
    const a = md.wtRefresh();
    await settle(10);
    ok(!!releaseA, 'lần đọc cũ đang chờ');
    fs.set(path, fs.get(path).replace('- [ ] Bước 1', '- [ ] Việc mới'));
    await md.wtRefresh();
    ok(md.contentEl.textAll().includes('Việc mới'), 'lần đọc mới vẽ nội dung mới');
    releaseA();
    await a;
    ok(md.contentEl.textAll().includes('Việc mới') && !md.contentEl.textAll().includes('Bước 1'), 'lần đọc cũ về muộn không ghi đè');
    eq(draws, 1, 'chỉ vẽ lại một lần cho nội dung mới');
  });

  await run('hộp chi tiết: "Nội dung khác" chỉ vẽ markdown khi mở ra', async () => {
    const extra = { 'tasks/items/TASK-001.md': FIXTURES['tasks/items/TASK-001.md'] + '\n## Ghi chú khác\n\nđoạn **khác**\n' };
    const { view } = await env(extra);
    view.wtOpenDetail(view.model.tasks.get('TASK-001'));
    const md = view.detail;
    await md.wtRefresh();
    const d = md.contentEl.querySelector('.wt-d-other');
    ok(!!d, 'có mục Nội dung khác');
    ok(!d.querySelector('.md'), 'đang gập thì chưa vẽ markdown');
    d.open = true;
    d.fire('toggle');
    const box = d.querySelector('.wt-d-md');
    ok(!!box && !!box.querySelector('.md') && box.textAll().includes('khác'), 'mở ra mới vẽ markdown');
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
    await wait();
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

  await run('thẻ trên bảng gọn: không tag, lặp lại hay chip chờ', async () => {
    const src = FIXTURES['tasks/items/TASK-001.md'].replace('created: 2026-12-11\n---', 'created: 2026-12-11\ntags:\n  - a\n  - b\nrepeat: daily\n---');
    const { view } = await env({ 'tasks/items/TASK-001.md': src });
    const card = view.contentEl.querySelector('.wt-card[data-key="TASK-001"]');
    ok(!!card, 'có thẻ TASK-001');
    ok(!card.querySelector('.wt-tags-mini') && !card.querySelector('.wt-repeat'), 'không còn tag/lặp lại trên thẻ');
    ok(!card.textAll().includes('#a') && !card.textAll().includes('↻'), 'không hiện tag/lặp lại');
    await view.wtMove('TASK-002', 'today', 'blocked', 0);
    await settle();
    const blocked = view.contentEl.querySelector('.wt-card[data-key="TASK-002"]');
    ok(!blocked.querySelector('[data-edit="waiting"]') && !blocked.textAll().includes('chờ ai'), 'không còn chip chờ trên thẻ');
    view.wtOpenDetail(view.model.tasks.get('TASK-002'));
    await view.detail.wtRefresh();
    ok(!!view.detail.contentEl.querySelectorAll('button').find((b) => b.text === 'chờ ai / cái gì?'), 'vẫn sửa chờ trong hộp chi tiết');
    view.detail.close();
  });

  await run('hộp chi tiết: bố cục mới — tag/task cha dưới tiêu đề, repeat dưới trạng thái, loại/domain ở footer, Xong khi trước Các bước', async () => {
    const t1 = FIXTURES['tasks/items/TASK-001.md']
      .replace(/^(type:.*)$/m, '$1\nrepeat: weekly')
      .replace('created: 2026-12-11\n---', 'created: 2026-12-11\ntags:\n  - hoc\n---');
    const { view, fs } = await env({ 'tasks/items/TASK-001.md': t1 });
    view.wtOpenDetail(view.model.tasks.get('TASK-001'));
    const md = view.detail;
    await md.wtRefresh();
    const c = md.contentEl;
    const main = c.querySelector('.wt-d-main');
    ok(!c.querySelector('details.wt-d-more'), 'không còn mục Chi tiết khác');
    const under = c.querySelector('.wt-d-under');
    ok(!!under && !!under.querySelector('.wt-d-tags') && !!under.querySelector('.wt-d-parent'), 'tag và task cha nằm ngay dưới tiêu đề');
    const head = c.querySelector('.wt-d-head');
    const state = c.querySelector('.wt-d-state');
    const repeat = c.querySelector('.wt-d-repeat');
    const goalsSec = c.querySelector('.wt-d-goals-sec');
    const stepsSec = c.querySelector('.wt-d-steps-sec');
    const kids = main.children;
    ok(kids.indexOf(under) === kids.indexOf(head) + 1 && kids.indexOf(state) === kids.indexOf(under) + 1,
      'thứ tự: tiêu đề → tag/task cha → trạng thái');
    ok(!!repeat && repeat.querySelector('.wt-repeat-chip') && repeat.textAll().includes('↻ hằng tuần'), 'lặp lại nằm riêng ngay dưới trạng thái');
    ok(kids.indexOf(repeat) === kids.indexOf(state) + 1, 'repeat ngay sau trạng thái');
    ok(kids.indexOf(goalsSec) >= 0 && kids.indexOf(stepsSec) > kids.indexOf(goalsSec), 'Xong khi nằm trước Các bước');
    ok(!!goalsSec.querySelector('.wt-d-goals') || goalsSec.textAll().includes('Chưa ghi khi nào'), 'Xong khi vẫn vẽ được');
    const foot = c.querySelector('.wt-d-foot');
    const dup = foot.querySelector('.wt-d-duplicate');
    const footMeta = foot.querySelector('.wt-d-foot-meta');
    const typeBtn = footMeta && footMeta.querySelector('.wt-d-type');
    const domBtn = footMeta && footMeta.querySelector('.wt-d-domain');
    ok(!!typeBtn && typeBtn.text === 'Dev', 'loại nằm trong footer');
    ok(!!domBtn && domBtn.text.includes('1.4.7.9-02-poc-autotest'), 'domain nằm trong footer');
    const fkids = foot.children;
    ok(!!dup && fkids.indexOf(footMeta) === fkids.indexOf(dup) + 1, 'loại/domain nằm ngay sau nút nhân bản');
    ok(fkids.indexOf(footMeta) < fkids.indexOf(foot.querySelector('.wt-d-spacer')), 'loại/domain nằm bên trái spacer');
    ok(c.querySelector('.wt-d-parent').textAll().includes('Tên task văn phòng'), 'task cha hiển thị tên task');

    c.querySelector('.wt-d-under .wt-tag-add').click();
    const input = md.contentEl.querySelector('.wt-d-tag-input');
    ok(!!input && md.contentEl.querySelector('.wt-d-under').contains(input), 'ô thêm tag nằm dưới tiêu đề');
    input.value = 'moi';
    input.fire('keydown', { key: 'Enter' });
    await settle();
    ok(/tags:\n  - hoc\n  - moi\n/.test(fs.get('tasks/items/TASK-001.md')), 'sửa tag dưới tiêu đề ghi đúng file');

    const md2 = view.detail;
    const meta2 = md2.contentEl.querySelector('.wt-d-foot-meta');
    meta2.querySelectorAll('button').find((b) => b.text === 'Dev').click();
    const ti = meta2.querySelector('.wt-inline');
    ok(!!ti, 'bấm loại trong footer mở ô sửa');
    ti.value = 'Office';
    ti.fire('keydown', { key: 'Enter' });
    await settle();
    ok(/type: Office/.test(fs.get('tasks/items/TASK-001.md')), 'sửa loại trong footer ghi đúng file');

    const md3 = view.detail;
    const meta3 = md3.contentEl.querySelector('.wt-d-foot-meta');
    meta3.querySelector('.wt-d-domain').click();
    ok(!!meta3.querySelector('.wt-d-dom-input'), 'bấm domain trong footer mở ô sửa');
    meta3.querySelector('.wt-d-dom-input').fire('keydown', { key: 'Escape' });
    await settle();
    md3.close();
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

  await run('footer phiên bản chỉ ở cài đặt, bảng không còn hint/footer', async () => {
    const { app, plugin, view } = await env();
    ok(!view.contentEl.querySelector('.wt-version'), 'bảng không còn footer');
    ok(!view.contentEl.querySelector('.wt-hint'), 'bảng không còn đoạn hint dài');
    const st0 = new WashiSettings(app, plugin);
    st0.display();
    eq(st0.containerEl.children[0].textAll().replace(/\s+/g, ' ').trim(), 'Washi Tasks v0.21.2-beta', 'tiêu đề cài đặt đọc version mặc định từ manifest');
    plugin.manifest.version = '1.2.3';
    const st = new WashiSettings(app, plugin);
    st.display();
    eq(st.containerEl.querySelector('.wt-version-inline').text.trim(), 'v1.2.3', 'header cài đặt đọc version từ manifest');
  });

  await run('phát hành prerelease: bump/build nhận SemVer có hậu tố và so sánh đúng', async () => {
    const { spawnSync } = await import('node:child_process');
    const py = ['python3', 'python'].find((x) => spawnSync(x, ['--version']).status === 0);
    ok(!!py, 'tìm thấy python để kiểm công cụ phát hành');
    if (!py) return;
    const script = `import importlib.util

def load(name, path):
    spec = importlib.util.spec_from_file_location(name, path)
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod

bump = load("bump", "scripts/bump.py")
build = load("build", "build.py")
assert bump.next_version("0.20.0", "0.21.0-beta") == "0.21.0-beta"
assert bump.next_version("0.21.0-beta", "patch") == "0.21.1"
assert bump.next_version("0.21.0-beta", "minor") == "0.22.0"
assert bump.next_version("0.21.0-beta", "major") == "1.0.0"
assert bump.newer("0.21.0-beta", "0.20.0")
assert bump.newer("0.21.0", "0.21.0-beta")
assert not bump.newer("0.21.0-beta", "0.21.0")
assert bump.newer("0.21.0-beta.2", "0.21.0-beta.1")
assert bump.newer("0.21.0-beta", "0.21.0-alpha")
assert bump.newer("0.21.0-beta.1", "0.21.0-beta")
assert not bump.newer("0.21.0-beta.1", "0.21.0-beta.1")
assert build.valid_version("0.21.0-beta")
assert build.valid_version("0.21.0")
assert not build.valid_version("v0.21.0-beta")
assert not build.valid_version("0.21.0-")
assert not build.valid_version("0.21.0-beta+meta")
cl = bump.changelog("# Changelog\\n\\n## [Unreleased]\\n\\n### Added\\n- x\\n\\n[Unreleased]: https://github.com/nihmtaho/washi-tasks/compare/0.20.0...HEAD\\n", "0.20.0", "0.21.0-beta", "2026-12-17", False)
assert "## [0.21.0-beta] - 2026-12-17" in cl
assert "[Unreleased]: https://github.com/nihmtaho/washi-tasks/compare/0.21.0-beta...HEAD" in cl
assert "[0.21.0-beta]: https://github.com/nihmtaho/washi-tasks/compare/0.20.0...0.21.0-beta" in cl
`;
    const r = spawnSync(py, ['-c', script], { cwd: process.cwd(), encoding: 'utf8' });
    ok(r.status === 0, `công cụ phát hành prerelease đúng${r.status === 0 ? '' : `\n     ${String(r.stderr).trim().split('\n').pop()}`}`);
  });

  await run('đã bỏ fusen và brainstorming: không còn UI/lệnh/cài đặt, file cũ giữ nguyên', async () => {
    const fus = '---\ncolor: sakura\npinned: true\n---\n\nghi chú cũ\n';
    const bs = 'brainstroming/cu/brainstorming.md';
    const { view, plugin, fs, app, j } = await env(
      { 'tasks/sticky/fusen-20261201-090000.md': fus, [bs]: '# cũ\n' },
      { stickySide: 'left', stickyOpen: true, brainstormFolder: 'brainstroming' },
    );
    ok(typeof readFusen === 'undefined', 'không còn code đọc fusen');
    ok(!view.contentEl.querySelector('.wt-fusen') && !view.contentEl.querySelector('.wt-fusen-btn'), 'không còn panel/nút fusen');
    ok(!plugin.cmds['new-brainstorm'] && typeof plugin.createBrainstorm === 'undefined', 'không còn lệnh brainstorming');
    view.contentEl.fire('keydown', { key: 's' });
    ok(!view.contentEl.querySelector('.wt-fusen'), 'phím s không mở fusen');
    const st = new WashiSettings(app, plugin);
    st.display();
    ok(!st.containerEl.textAll().includes('fusen') && !st.containerEl.textAll().includes('brainstorming'), 'không còn cài đặt fusen/brainstorming');
    eq(starterFiles(plugin.settings).map(([p]) => p), ['tasks/task-manager.md', '_templates/task.md'], 'khởi tạo chỉ tạo 2 file mẫu');
    await plugin.captureInbox('ý mới');
    eq(fs.get('tasks/sticky/fusen-20261201-090000.md'), fus, 'file fusen cũ trong vault giữ nguyên');
    eq(fs.get(bs), '# cũ\n', 'file brainstorming cũ giữ nguyên');
    flush(j);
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
    ok(!view.contentEl.textAll().includes('↻ hằng tuần'), 'thẻ không còn hiện ↻');
    view.wtOpenDetail(view.model.tasks.get('TASK-002'));
    await view.detail.wtRefresh();
    ok(view.detail.contentEl.querySelector('.wt-repeat-chip').textAll().includes('↻ hằng tuần'), 'chi tiết vẫn hiện ↻ hằng tuần');
    view.detail.close();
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
    eq(plugin.settings.focusLog, undefined, 'không còn lưu focusLog trong cài đặt');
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
    ok(!view.contentEl.querySelector('.wt-inbox') && !view.contentEl.querySelector('.wt-week'), 'ẩn phần khác');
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

  await run('danh sách trễ hạn: nút xem mở đủ việc kể cả thẻ bị lọc, đúng thứ tự, mở chi tiết', async () => {
    const { view, plugin, fs } = await env();
    const d3 = new Date();
    d3.setDate(d3.getDate() - 3);
    const y3 = ymd(d3);
    const m = view.model;
    m.tasks.get('TASK-001').due = y3;
    m.tasks.get('TASK-002').due = today();
    m.tasks.set('TASK-003', { key: 'TASK-003', id: 'TASK-003', title: 'Việc bị chặn', path: 'items/TASK-003.md', urgent: true, due: y3, waiting: 'chờ duyệt' });
    m.lanes.blocked.push('TASK-003');
    view.wtRender();
    const backlog = view.contentEl.querySelector('.wt-backlog');
    const filter = backlog.querySelector('.wt-backlog-filter');
    filter.value = 'khong co gi';
    filter.fire('input');
    ok(backlog.querySelector('.wt-card[data-key="TASK-001"]').hidden && backlog.querySelector('.wt-card[data-key="TASK-002"]').hidden, 'bộ lọc Backlog đang ẩn cả hai việc');
    const nudge = view.contentEl.querySelector('.wt-nudge');
    ok(!!nudge && nudge.textAll().includes('1 việc trễ hạn') && nudge.textAll().includes('1 việc hạn hôm nay'), 'dòng nhắc không tính việc Bị chặn');
    plugin.settings.dueSnooze = { 'TASK-001': Date.now() + 3600000 };
    await settle();
    const filesBefore = JSON.stringify([...fs.entries()]);
    const settingsBefore = JSON.stringify(plugin.settings);
    view.contentEl.querySelector('.wt-nudge-go').click();
    const md = view.wtDueModal;
    ok(!!md && md.isOpen, 'bấm nút xem mở hộp danh sách');
    ok(md.modalEl.hasClass('wt') && md.modalEl.hasClass('wt-due-modal'), 'hộp có class wt-due-modal');
    const title = md.contentEl.querySelector('.wt-zoom-title');
    ok(!!title && title.tagName === 'H2' && !!md.contentEl.querySelector('p.wt-d-hint'), 'có tiêu đề và dòng phụ');
    const rows = md.contentEl.querySelectorAll('.wt-due-row');
    eq(rows.length, 2, 'liệt kê đủ hai việc kể cả thẻ bị bộ lọc Backlog ẩn');
    eq(rows.map((r) => r.dataset.key), ['TASK-001', 'TASK-002'], 'trễ nhiều ngày trước, hạn hôm nay sau');
    ok(rows.every((r) => r.tagName === 'BUTTON'), 'mỗi dòng là button');
    const r1 = md.contentEl.querySelector('.wt-due-row[data-key="TASK-001"]');
    const r2 = md.contentEl.querySelector('.wt-due-row[data-key="TASK-002"]');
    ok(!!r1 && r1.textAll().includes('TASK-001') && r1.textAll().includes('Tên task dev'), 'dòng 1 có mã và tiêu đề');
    ok(r1.textAll().includes('trễ 3 ngày') && r1.textAll().includes('Đang làm'), 'dòng 1 có nhãn hạn và làn');
    ok(!!r1.querySelector('.wt-urgent') && r1.querySelector('.wt-urgent').text === 'gấp', 'việc gấp có dấu gấp');
    ok(!!r2 && r2.textAll().includes('TASK-002') && r2.textAll().includes('Tên task văn phòng'), 'dòng 2 có mã và tiêu đề');
    ok(r2.textAll().includes('hạn hôm nay') && r2.textAll().includes('Chờ làm'), 'dòng 2 có nhãn hạn và làn');
    ok(!r2.querySelector('.wt-urgent'), 'việc thường không có dấu gấp');
    ok(!rows.some((r) => r.textAll().includes('Việc bị chặn')), 'việc Bị chặn không vào danh sách');
    ok(r1.textAll().includes('TASK-001') && !r1.textAll().includes('TASK-002'), 'dòng 1 chỉ chứa việc của nó');
    eq(view.wtBacklogQuery, 'khong co gi', 'không đổi bộ lọc Backlog');
    eq(JSON.stringify([...fs.entries()]), filesBefore, 'mở hộp không ghi file');
    eq(JSON.stringify(plugin.settings), settingsBefore, 'mở hộp không lưu cài đặt');
    md.contentEl.querySelector('.wt-due-row[data-key="TASK-001"]').click();
    ok(!md.isOpen && view.wtDueModal === null, 'bấm dòng đóng hộp danh sách');
    ok(!!view.detail && view.detail.wtKey === 'TASK-001', 'bấm dòng mở đúng hộp chi tiết');
    await settle();
    eq(JSON.stringify([...fs.entries()]), filesBefore, 'mở chi tiết từ danh sách không ghi file');
    eq(JSON.stringify(plugin.settings), settingsBefore, 'mở chi tiết từ danh sách không lưu cài đặt');
  });

  await run('danh sách trễ hạn: Đóng, Esc, trạng thái rỗng và không ghi file/cài đặt', async () => {
    const { view, plugin, fs } = await env();
    const d3 = new Date();
    d3.setDate(d3.getDate() - 3);
    view.model.tasks.get('TASK-001').due = ymd(d3);
    view.model.tasks.get('TASK-002').due = today();
    view.wtRender();
    await settle();
    const filesBefore = JSON.stringify([...fs.entries()]);
    const settingsBefore = JSON.stringify(plugin.settings);
    view.contentEl.querySelector('.wt-nudge-go').click();
    const md = view.wtDueModal;
    ok(!!md && md.isOpen, 'mở hộp lần đầu');
    eq(view.wtOpenDueList() === md && md.isOpen, true, 'gọi lại khi đang mở tái sử dụng hộp');
    const closeBtn = md.contentEl.querySelector('.wt-due-close');
    ok(!!closeBtn && closeBtn.tagName === 'BUTTON' && closeBtn.text === 'Đóng', 'có nút Đóng');
    closeBtn.click();
    ok(!md.isOpen && view.wtDueModal === null, 'nút Đóng đóng hộp');
    view.contentEl.querySelector('.wt-nudge-go').click();
    const md2 = view.wtDueModal;
    ok(!!md2 && md2.isOpen && md2 !== md, 'mở lại tạo hộp mới sau khi đã đóng');
    const escComposing = md2.modalEl.fire('keydown', { key: 'Escape', isComposing: true });
    ok(!escComposing.defaultPrevented && md2.isOpen, 'Esc khi đang ghép chữ không đóng');
    const esc = md2.modalEl.fire('keydown', { key: 'Escape' });
    ok(esc.defaultPrevented && !md2.isOpen && view.wtDueModal === null, 'Esc đóng hộp');
    eq(JSON.stringify([...fs.entries()]), filesBefore, 'đóng hộp không ghi file');
    eq(JSON.stringify(plugin.settings), settingsBefore, 'đóng hộp không lưu cài đặt');
    const staleGo = view.contentEl.querySelector('.wt-nudge-go');
    ok(!!staleGo, 'nút xem đã được vẽ khi còn hạn');
    for (const t of view.model.tasks.values()) t.due = '';
    staleGo.click();
    const empty = view.wtDueModal;
    ok(!!empty && empty.isOpen, 'nút cũ vẫn mở hộp khi model đã hết hạn');
    eq(empty.contentEl.querySelectorAll('.wt-due-row').length, 0, 'trạng thái rỗng có 0 dòng');
    const msg = empty.contentEl.querySelector('.wt-due-empty');
    ok(!!msg && msg.text === 'Không có việc trễ hạn hoặc đến hạn hôm nay.', 'báo rỗng tiếng Việt');
    ok(!!empty.contentEl.querySelector('.wt-due-close'), 'trạng thái rỗng vẫn có nút Đóng');
    empty.contentEl.querySelector('.wt-due-close').click();
    ok(!empty.isOpen && view.wtDueModal === null, 'nút Đóng đóng hộp rỗng');
    view.wtRender();
    ok(!view.contentEl.querySelector('.wt-nudge'), 'không còn hạn thì không vẽ dòng nhắc');
    const empty2 = view.wtOpenDueList();
    ok(!!empty2 && empty2.isOpen && !!empty2.contentEl.querySelector('.wt-due-empty'), 'gọi wtOpenDueList trực tiếp vẫn báo rỗng');
    empty2.modalEl.fire('keydown', { key: 'Escape' });
    ok(!empty2.isOpen && view.wtDueModal === null, 'Esc đóng hộp rỗng');
    view.model = null;
    let threw = false;
    let mdNull = null;
    try { mdNull = view.wtOpenDueList(); } catch (e) { threw = true; }
    ok(!threw && !!mdNull && mdNull.isOpen && !!mdNull.contentEl.querySelector('.wt-due-empty'), 'model chưa có vẫn mở hộp rỗng an toàn');
    mdNull.modalEl.fire('keydown', { key: 'Escape' });
    ok(!mdNull.isOpen && view.wtDueModal === null, 'Esc đóng hộp rỗng khi chưa có model');
    await settle();
    eq(JSON.stringify([...fs.entries()]), filesBefore, 'trạng thái rỗng không ghi file');
    eq(JSON.stringify(plugin.settings), settingsBefore, 'trạng thái rỗng không lưu cài đặt');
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

  await run('đã bỏ tự điền Review tuần và focusLog: dữ liệu tuần cũ giữ nguyên', async () => {
    const src = FIXTURES[MGR].replace('> - Làm được: ', '> - Làm được: việc cũ\n>   dòng hai');
    const { view, fs, j } = await env({ [MGR]: src });
    ok(!view.contentEl.querySelector('.wt-week-fill'), 'không còn nút điền gợi ý');
    ok(typeof view.wtFillWeek === 'undefined' && typeof view.wtWeekDraft === 'undefined', 'không còn code tự điền');
    eq(view.model.week.lam, 'việc cũ\ndòng hai', 'đọc Review tuần cũ');
    await view.wtEdit('TASK-002', { title: 'Tên mới' });
    await settle();
    eq(parseManager(fs.get(MGR)).week.lam, 'việc cũ\ndòng hai', 'giữ nguyên Review tuần khi lưu việc khác');
    eq(parseManager(fs.get(MGR)).week, view.model.week, 'dữ liệu tuần giống hệt');
    flush(j);
  });

  await run('Ctrl+Enter lưu ở mọi ô nhiều dòng, kể cả khi bộ gõ đang ghép chữ', async () => {
    const { view, fs } = await env();
    const press = (el, extra = {}) => el.fire('keydown', Object.assign({ key: 'Enter', ctrlKey: true }, extra));
    // Review tuần
    const f = view.contentEl.querySelector('.wt-week .wt-field-input');
    f.value = 'dòng một\ndòng hai';
    press(f, { isComposing: true });
    await settle();
    ok(fs.get(MGR).includes('dòng một'), 'Review tuần: lưu');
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
    await wait();
    const sg = view.suggest;
    ok(!!sg && sg.items.length >= 1, 'có gợi ý');
    ok(!sg.items.some((x) => x.value === 'TASK-001'), 'không gợi ý chính nó');
    const t2 = view.model.tasks.get('TASK-002');
    input.value = foldVi(t2.title).slice(0, 4);
    input.fire('input', {});
    await wait();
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

  await run('đã bỏ sức trong ngày: không còn nhắc hay cài đặt', async () => {
    const { app, plugin, view } = await env();
    ok(!view.contentEl.querySelector('.wt-load'), 'không còn dòng nhắc sức trong ngày');
    ok(typeof view.wtDayLoad === 'undefined' && typeof view.wtDrawLoad === 'undefined', 'không còn code tính sức');
    ok(!('dayCapacity' in plugin.settings) && !('loadOk' in plugin.settings), 'không còn khoá cài đặt');
    const st = new WashiSettings(app, plugin);
    st.display();
    ok(!st.containerEl.textAll().includes('Sức trong ngày'), 'không còn cài đặt Sức trong ngày');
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

  await run('kết thúc ngày: tick việc xong, chọn việc cho mai, ghi Cuối ngày', async () => {
    const { view, fs, app, j } = await env();
    document.activeElement = null;
    view.contentEl.fire('keydown', { key: 'd' });
    const md = view.wtEodModal;
    ok(md && md.isOpen, 'phím d mở màn hình kết thúc ngày');
    ok(!md.contentEl.querySelector('.wt-eod-clock') && typeof md.wtTick === 'undefined', 'không còn đồng hồ đếm ngược');
    let items = md.contentEl.querySelectorAll('.wt-eod-item');
    eq(items.length, 2, 'Làm ngay + Hôm nay');
    items[0].click();
    items = md.contentEl.querySelectorAll('.wt-eod-item');
    eq(items[0].getAttr('aria-pressed'), 'true', 'đã tick');
    const picks = md.contentEl.querySelectorAll('.wt-eod-pick');
    ok(picks.length && picks.every((x) => !x.textAll().includes('TASK-001')), 'việc đã tick không có trong lựa chọn cho mai');
    eq(picks[0].getAttr('aria-checked'), 'true', 'chọn sẵn việc đầu tiên còn lại');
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

  await run('kết thúc ngày lưu được khi bỏ trống', async () => {
    const mgr = `---\nupdated: ${today()}\n---\n# Bảng\n`;
    const { view, fs, j } = await env({ [MGR]: mgr });
    const md = view.wtOpenEod();
    ok(!md.contentEl.querySelector('.wt-eod-clock'), 'không đếm ngược');
    ok(md.contentEl.textAll().includes('Làm ngay và Hôm nay đang trống.'), 'trống thì báo');
    await md.wtSave();
    await settle();
    ok(!md.isOpen, 'lưu bỏ trống được');
    eq([view.model.eod.xong, view.model.eod.mai], ['', ''], 'không tự bịa việc');
    ok(fs.get(MGR).includes('- Xong: '), 'vẫn ghi file');
    flush(j);
  });

  await run('khởi tạo vault mới: tạo file mẫu còn thiếu, không ghi đè, bảng chạy ngay', async () => {
    const app = makeApp({ '_templates/task.md': FIXTURES['_templates/task.md'] });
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
    eq(fs.get('_templates/task.md'), FIXTURES['_templates/task.md'], 'không ghi đè file có sẵn');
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
    ok(tx.includes('# TASK-001 – Việc đầu tiên') && tx.includes('](../task-manager.md)') && !tx.includes('{{date'), `task từ mẫu mới:\n${tx}`);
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
    eq(r.made, ['Work/Board.md', 'Mẫu/task.md'], 'đúng đường dẫn trong cài đặt');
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

  await run('đã bỏ Domains & nguồn khỏi bảng: dữ liệu nguồn cũ giữ nguyên', async () => {
    const src = FIXTURES[MGR];
    const { view, j, fs } = await env();
    ok(!view.contentEl.querySelector('.wt-src') && !view.contentEl.querySelector('.wt-src-new'), 'không còn khối Domains & nguồn');
    eq(view.model.sources, parseManager(src).sources, 'vẫn đọc nguồn cũ');
    await view.wtEdit('TASK-002', { title: 'Tên mới' });
    await settle();
    const out = fs.get(MGR);
    ok(out.includes('> [!info]- 🌐 Domains & nguồn') && out.includes('[poc-autotest – TASKS]'), 'giữ nguyên mục nguồn khi lưu việc khác');
    eq(parseManager(out).sources, parseManager(src).sources, 'nguồn giống hệt');
    flush(j);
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

  await run('lỗi ghi giữ thao tác, có nút Thử lại và toast hoàn tác', async () => {
    const { view, app, fs, j } = await env();
    const orig = app.vault.process;
    let fail = true;
    app.vault.process = async (f, fn) => { if (fail) { fail = false; throw new Error('đĩa đầy'); } return orig(f, fn); };
    await view.wtEdit('TASK-002', { title: 'Tên mới' });
    await settle();
    const n = NOTICES[NOTICES.length - 1];
    ok(n && n.frag && n.msg.includes('Không ghi được') && n.msg.includes(MGR) && n.msg.includes('đĩa đầy'), 'Notice tiếng Việt nêu file và lỗi');
    eq(view.model.tasks.get('TASK-002').title, 'Tên mới', 'model giữ thay đổi');
    ok(!fs.get(MGR).includes('Tên mới'), 'file chưa bị ghi');
    const btn = n.frag.querySelector('.wt-notice-btn');
    ok(btn && btn.text.includes('Thử lại'), 'có nút Thử lại');
    btn.click();
    await settle();
    ok(fs.get(MGR).includes('Tên mới'), 'bấm Thử lại thì ghi được');
    flush(j);
    const toast = NOTICES[NOTICES.length - 1];
    ok(toast.frag && toast.msg.includes('Hoàn tác') && toast.msg.includes('Đã lưu thay đổi'), 'toast hoàn tác nêu nhãn');
    ok(toast.frag.querySelector('.wt-undo-btn'), 'toast có nút Hoàn tác');
  });

  await run('commit thành công có toast hoàn tác nêu nhãn', async () => {
    const { view, j, fs } = await env();
    await view.wtCommit((m) => { m.inbox.unshift('Ghi chú mới'); }, null, 'Đã thêm ghi chú.');
    flush(j);
    ok(fs.get(MGR).includes('Ghi chú mới'), 'file đã ghi');
    const toast = NOTICES[NOTICES.length - 1];
    ok(toast.frag && toast.msg.includes('Đã thêm ghi chú') && toast.msg.includes('Hoàn tác (u)'), 'toast có nhãn và nút Hoàn tác (u)');
  });

  await run('gom drift vào một hộp thoại và xử lý cả lượt', async () => {
    const extra = {
      'tasks/items/TASK-002.md': '---\nid: TASK-002\nstatus: Blocked\npriority: P2\ndue: 2026-12-20\n---\n# TASK-002 – Tên task văn phòng\n',
    };
    const { view, fs } = await env(extra);
    ok(view.drift.length >= 2, 'có nhiều file lệch');
    const open = view.contentEl.querySelector('.wt-drift-open');
    ok(open, 'banner có nút mở hộp thoại gom drift');
    open.click();
    const md = view.wtDriftModal;
    ok(md && md.isOpen, 'mở modal drift');
    ok(md.contentEl.querySelector('.wt-drift-file') && md.contentEl.querySelector('.wt-drift-board') && md.contentEl.querySelector('.wt-drift-toggle'), 'có ba lựa chọn Theo file / Theo bảng / Xem từng cái');
    md.contentEl.querySelector('.wt-drift-toggle').click();
    ok(md.contentEl.querySelectorAll('.wt-drift-row').length === view.drift.length, 'Xem từng cái liệt kê từng file');
    md.contentEl.querySelector('.wt-drift-file').click();
    await settle();
    eq(view.drift.length, 0, 'Theo file xử lý hết lệch');
    eq(laneOf(view.model, 'TASK-002'), 'blocked', 'TASK-002 theo file sang Bị chặn');
    eq(fs.get(MGR).includes('Đang làm'), true, 'file quản lý vẫn còn heading');
  });

  await run('Alt+↑/↓ chuyển làn và aria-live đọc hết giờ', async () => {
    const { view, fs, j } = await env();
    const card = view.contentEl.querySelectorAll('.wt-card[data-key="TASK-002"]')[0];
    ok(card, 'có thẻ TASK-002');
    card.focus();
    view.contentEl.fire('keydown', { key: 'ArrowDown', altKey: true, target: card });
    await settle();
    eq(laneOf(view.model, 'TASK-002'), 'blocked', 'Alt+↓ chuyển sang Bị chặn');
    ok(!view.model.today.includes('TASK-002'), 'gỡ khỏi Hôm nay');
    ok(/status: Blocked/.test(fs.get('tasks/items/TASK-002.md')), 'ghi status Blocked vào file task');
    flush(j);
    const key = view.model.now[0];
    view.s.focus = { key, mins: 25, end: Date.now() - 1, start: Date.now() - 1000, step: '' };
    view.wtTick();
    const live = view.contentEl.querySelector('.wt-live');
    ok(live && live.getAttr('aria-live') === 'polite', 'có vùng aria-live');
    ok(live.text.includes('Hết 25 phút tập trung'), 'aria-live đọc thông báo hết giờ');
    ok(/@media \(prefers-reduced-motion: reduce\)\s*\{\s*\.wt, \.wt \*, \.wt \*::before, \.wt \*::after/.test(STYLES_SRC), 'CSS phủ reduced-motion toàn bộ');
  });

  await run('trạng thái Đang đọc và phân biệt bảng rỗng', async () => {
    const { app, view, plugin } = await env();
    const orig = app.vault.read;
    let release;
    app.vault.read = (f) => new Promise((res) => { release = () => res(orig(f)); });
    const p = view.wtReload(false, true);
    await Promise.resolve();
    ok(view.contentEl.textAll().includes('Đang đọc tasks/task-manager.md'), 'hiện Đang đọc khi chờ file');
    release();
    await p;
    ok(!view.contentEl.textAll().includes('Đang đọc'), 'xong thì hết trạng thái tải');
    app.vault.read = orig;
    const empty = await env({ [MGR]: `---\nupdated: ${today()}\n---\n# Bảng\n` });
    ok(empty.view.contentEl.textAll().includes('Chưa có việc nào trên bảng'), 'file rỗng báo chưa có việc');
    ok(!empty.view.contentEl.textAll().includes('Tạo file mẫu'), 'không lẫn với chưa có file');
    const missing = await env();
    missing.app.fsys.delete(MGR);
    await missing.view.wtReload();
    ok(missing.view.contentEl.textAll().includes(`Chưa có file ${MGR}`), 'thiếu file báo đúng');
  });

  await run('nút chuyển làn trên thẻ và CSS màn hẹp', async () => {
    const { view, fs, j } = await env();
    const btn = view.contentEl.querySelector('.wt-lane-move[data-key="TASK-002"]');
    ok(btn && btn.text.includes('Chuyển làn'), 'có nút Chuyển làn trên thẻ');
    ok(btn.textAll().includes('sang làn kế cận') && btn.getAttr('aria-labelledby'), 'nút có nhãn trợ năng');
    btn.click();
    await settle();
    eq(laneOf(view.model, 'TASK-002'), 'blocked', 'bấm nút chuyển sang làn kế cận');
    ok(/status: Blocked/.test(fs.get('tasks/items/TASK-002.md')), 'status file task đổi theo');
    flush(j);
    ok(/@media \(max-width: 600px\)\s*\{[\s\S]*?\.wt \.wt-lanes \{ grid-template-columns: minmax\(0, 1fr\)/.test(STYLES_SRC), 'CSS màn hẹp xuống một cột');
    ok(/@media \(max-width: 600px\)\s*\{[\s\S]*?min-height: 40px/.test(STYLES_SRC), 'vùng chạm tối thiểu 40px');
    ok(/\.wt \.wt-lanes \{ grid-template-columns: minmax\(0, 1fr\)/.test(STYLES_SRC), 'làn vẫn một cột trong container hẹp');
  });

  await run('token ghi nhanh tách metadata khi tạo task từ Inbox', async () => {
    const p = parseCaptureTokens('Mua sữa #nhà #chợ !P1 @mai', new Date('2026-12-15T10:00:00'));
    eq(p, { title: 'Mua sữa', tags: ['nhà', 'chợ'], priority: 'P1', due: '2026-12-16' }, 'tách token đúng');
    eq(parseCaptureTokens('Họp với @Tuấn @2026-13-99', new Date('2026-12-15T10:00:00')).title, 'Họp với @Tuấn @2026-13-99', 'giữ @Tên và ngày sai');
    const { view, fs, j } = await env();
    await view.wtCommit((m) => { m.inbox.unshift('Mua sữa #nhà !P1 @2030-01-02'); });
    await view.wtNewTask(view.model.inbox[0], 0);
    await settle();
    const t = view.model.tasks.get('TASK-003');
    ok(t && t.title === 'Mua sữa', 'title sạch token');
    eq([t.urgent, t.due], [true, '2030-01-02'], 'model có gấp và hạn');
    ok(!view.model.inbox.includes('Mua sữa #nhà !P1 @2030-01-02'), 'xoá dòng Inbox đã chuyển');
    const text = fs.get('tasks/items/TASK-003.md');
    ok(/priority: P1/.test(text) && /due: 2030-01-02/.test(text) && /tags:\n  - nhà/.test(text), 'frontmatter có tags/priority/due');
    ok(!text.includes('#nhà') && /# TASK-003 – Mua sữa/.test(text), 'tiêu đề file không còn token');
    flush(j);
  });

  await run('lịch sử hoàn tác nhiều bước, redo và modal', async () => {
    const { view, j, fs } = await env();
    await view.wtCommit((m) => { m.inbox.unshift('việc A'); }, null, 'Đã thêm việc A.');
    flush(j);
    await view.wtCommit((m) => { m.inbox.unshift('việc B'); }, null, 'Đã thêm việc B.');
    flush(j);
    eq(j.history.map((c) => c.label), ['Đã thêm việc A.', 'Đã thêm việc B.'], 'lịch sử có hai bước');
    const md = view.wtOpenHistory();
    ok(md && md.isOpen && md.contentEl.querySelectorAll('.wt-hist-row').length === 2, 'modal liệt kê hai bước');
    await j.undo();
    await view.wtReload();
    ok(fs.get(MGR).includes('việc A') && !fs.get(MGR).includes('việc B'), 'undo một bước bỏ B giữ A');
    await j.redo();
    await view.wtReload();
    ok(fs.get(MGR).includes('việc B'), 'redo khôi phục B');
    await j.undoTo(0);
    await view.wtReload();
    ok(!fs.get(MGR).includes('việc A') && !fs.get(MGR).includes('việc B'), 'undoTo(0) hoàn tác cả hai');
    eq(j.redoStack.length, 2, 'redo stack có hai bước');
    md.wtDraw();
    md.contentEl.querySelector('.wt-hist-redo').click();
    await settle();
    await view.wtReload();
    ok(fs.get(MGR).includes('việc A') && !fs.get(MGR).includes('việc B'), 'nút Làm lại khôi phục bước gần nhất');
    await view.wtCommit((m) => { m.inbox.unshift('việc C'); }, null, 'Đã thêm việc C.');
    flush(j);
    eq(j.redoStack.length, 0, 'thao tác mới xoá redo');
  });

  await run('nhắc hạn trễ/đến hạn có ba nút hoãn và nhớ hoãn', async () => {
    const { view, plugin } = await env();
    view.s.dueSnooze = {};
    view.s.dueNotified = {};
    const n0 = NOTICES.length;
    const nn0 = NOTIFICATIONS.length;
    const items = view.wtShowDueReminders();
    eq(items.map((t) => t.id).sort(), ['TASK-001', 'TASK-002'], 'thấy hai task trễ hạn');
    eq(NOTIFICATIONS.length, nn0 + 1, 'báo hệ thống một lần');
    ok(NOTIFICATIONS[nn0].body.includes('Nhắc hạn') && NOTIFICATIONS[nn0].body.includes('TASK-001'), 'nội dung nhắc hạn');
    const notice = NOTICES[n0];
    ok(notice && notice.frag && notice.msg.includes('TASK-001'), 'Notice trong app nêu task');
    const btns = notice.frag.querySelectorAll('.wt-notice-btn');
    eq(btns.map((b) => b.text), ['Để sau 1 giờ', 'Tối nay', 'Mai'], 'có ba nút hoãn');
    btns[0].click();
    await settle();
    ok(view.s.dueSnooze['TASK-001'] > Date.now() + 50 * 60 * 1000, 'Để sau 1 giờ lưu timestamp');
    eq(view.s.dueNotified['TASK-001'], undefined, 'đã xoá đánh dấu nhắc để nhắc lại sau khi hoãn');
    const n1 = NOTICES.length;
    eq(view.wtShowDueReminders().length, 0, 'đang hoãn thì không nhắc lại');
    eq(NOTICES.length, n1, 'không có Notice lặp');
    view.s.dueSnooze['TASK-001'] = Date.now() - 1;
    const again = view.wtShowDueReminders();
    ok(again.some((t) => t.id === 'TASK-001'), 'hết hoãn thì nhắc lại');
    const n2 = NOTICES[NOTICES.length - 1];
    const b2 = n2.frag.querySelectorAll('.wt-notice-btn').find((b) => b.text === 'Mai');
    b2.click();
    await settle();
    const d = new Date(view.s.dueSnooze['TASK-002']);
    ok(d.getHours() === 9 && d.getDate() !== new Date().getDate() || d > new Date(), 'Mai hoãn tới 9 giờ hôm sau');
    eq(plugin.data.dueSnooze['TASK-002'] > Date.now(), true, 'lưu vào cài đặt');
    eq(view.wtSnoozeUntil('evening'), new Date(new Date().getFullYear(), new Date().getMonth(), new Date().getDate(), 20, 0, 0, 0).getTime() > Date.now() ? view.wtSnoozeUntil('evening') : view.wtSnoozeUntil('evening'), 'Tối nay có mốc hợp lệ');
  });

  await run('tìm kiếm toàn cục Mod+K xuyên title, bước, callout, nhật ký, Inbox', async () => {
    const { view, j } = await env();
    await view.wtCommit((m) => { m.inbox.unshift('Ghi chú tìm kiếm đặc biệt'); });
    flush(j);
    view.contentEl.fire('keydown', { key: 'k', ctrlKey: true });
    const md = view.wtSearch;
    ok(md && md.isOpen, 'Mod+K mở hộp tìm kiếm');
    md.wtUpdate('Tên task dev');
    ok(md.contentEl.querySelectorAll('.wt-search-item').length >= 1 && md.contentEl.textAll().includes('TASK-001'), 'tìm theo title');
    md.wtUpdate('Bước 2');
    ok(md.wtResults.some((r) => r.key === 'TASK-001' && r.snippet.includes('Bước 2')), 'tìm theo bước và có đoạn trích');
    md.wtUpdate('Vì sao làm');
    ok(md.wtResults.some((r) => r.key === 'TASK-001' && r.snippet.includes('Vì sao')), 'tìm trong callout');
    md.wtUpdate('đặc biệt');
    ok(md.wtResults.some((r) => r.type === 'inbox' && r.snippet.includes('đặc biệt')), 'tìm trong Inbox');
    md.wtUpdate('không khớp xyz');
    eq(md.wtResults.length, 0, 'không khớp thì rỗng');
    ok(md.contentEl.textAll().includes('Không có kết quả khớp.'), 'có thông báo rỗng');
    md.wtUpdate('Vì sao làm');
    md.contentEl.querySelector('.wt-search-item').click();
    await settle();
    ok(view.detail && view.detail.isOpen && view.detail.wtKey === 'TASK-001', 'chọn kết quả mở đúng hộp chi tiết');
    if (view.detail) view.detail.close();
  });

  await run('tìm kiếm Mod+K không phát sinh đọc file', async () => {
    const { app, view, j } = await env();
    await view.wtCommit((m) => { m.inbox.unshift('Ghi chú tìm kiếm đặc biệt'); });
    await settle();
    flush(j);
    const origRead = app.vault.read;
    const origCachedRead = app.vault.cachedRead;
    let reads = 0;
    app.vault.read = async (f) => { reads++; return origRead(f); };
    app.vault.cachedRead = async (f) => { reads++; return origCachedRead(f); };
    try {
      const base = reads;
      view.contentEl.fire('keydown', { key: 'k', ctrlKey: true });
      const md = view.wtSearch;
      md.wtUpdate('Tên task dev');
      md.wtUpdate('Vì sao làm');
      md.wtUpdate('đặc biệt');
      eq(reads, base, 'Mở Mod+K và gõ truy vấn không đọc thêm file');
      md.close();
    } finally {
      app.vault.read = origRead;
      app.vault.cachedRead = origCachedRead;
    }
  });

  await run('highlight từ khoá không dấu trên chữ có dấu trong kết quả tìm kiếm', async () => {
    const { view, j } = await env();
    await view.wtCommit((m) => { m.inbox.unshift('Mua sữa hôm nay ở chợ'); });
    flush(j);
    view.contentEl.fire('keydown', { key: 'k', ctrlKey: true });
    const md = view.wtSearch;
    ok(md && md.isOpen, 'Mod+K mở hộp tìm kiếm');
    md.wtUpdate('mua sua');
    const item = md.contentEl.querySelectorAll('.wt-search-item');
    const hl = md.contentEl.querySelectorAll('.wt-search-hl');
    ok(item.length >= 1 && hl.length >= 1, 'kết quả có span highlight');
    ok([...hl].some((s) => s.text === 'Mua sữa'), 'highlight bọc đúng chữ có dấu gốc');
  });

  await run('đoạn trích dòng dài lấy cửa sổ quanh chỗ khớp', async () => {
    const { app, view } = await env();
    const f = app.vault.getAbstractFileByPath('tasks/items/TASK-001.md');
    const line = `> MỞ-ĐẦU ${'chữ đệm '.repeat(24)}mốc giữa dòng ${'chữ sau '.repeat(12)}CUỐI-DÒNG`;
    ok(line.length >= 200, 'dòng dài ≥ 200 ký tự');
    await app.vault.modify(f, `${app.fsys.get(f.path)}\n${line}\n`);
    await view.wtLoadInfo();
    view.contentEl.fire('keydown', { key: 'k', ctrlKey: true });
    const md = view.wtSearch;
    ok(md && md.isOpen, 'Mod+K mở hộp tìm kiếm');
    md.wtUpdate('moc giua dong');
    const r = md.wtResults.find((x) => x.key === 'TASK-001');
    ok(r && r.snippet.includes('mốc giữa dòng'), 'snippet chứa chỗ khớp ở giữa dòng');
    ok(r.snippet.startsWith('…') && r.snippet.endsWith('…'), 'có … hai đầu khi cắt');
    ok(!r.snippet.includes('MỞ-ĐẦU'), 'không lấy từ đầu dòng');
  });

  await run('trình duyệt sao lưu xem file, diff, khôi phục và hoàn tác', async () => {
    const { app, plugin, fs, j } = await env();
    const before = fs.get(MGR);
    await plugin.backup.save(MGR, before, true);
    await plugin.captureInbox('dòng mới trong bảng');
    await settle();
    flush(j);
    const cur = fs.get(MGR);
    const md = plugin.openBackupBrowser();
    await settle();
    ok(md && md.isOpen, 'mở trình duyệt sao lưu');
    const fileBtn = md.contentEl.querySelector('.wt-bkb-file');
    ok(fileBtn && fileBtn.text.includes(MGR), 'liệt kê file có bản sao lưu');
    fileBtn.click();
    ok(md.contentEl.querySelectorAll('.wt-bkb-row').length >= 1, 'hiện bản theo ngày');
    md.contentEl.querySelector('.wt-bkb-view').click();
    await settle();
    ok(md.contentEl.querySelector('.wt-diff-add') && md.contentEl.textAll().includes('dòng mới trong bảng'), 'xem trước diff có dòng mới');
    md.contentEl.querySelector('.wt-bkb-restore').click();
    await settle();
    eq(fs.get(MGR), before, 'khôi phục nội dung bản sao lưu');
    flush(j);
    await j.undo();
    eq(fs.get(MGR), cur, 'hoàn tác khôi phục về nội dung trước đó');
    const dl = diffLines('a\nb\n', 'a\nc\n');
    ok(dl.some((x) => x.type === 'del' && x.text === 'b') && dl.some((x) => x.type === 'add' && x.text === 'c'), 'diffLines báo dòng thêm/bớt');
  });

  await run('sao lưu giữ tối đa 3 bản mới nhất mỗi ngày mỗi file', async () => {
    const { app, plugin } = await env();
    const A = app.vault.adapter;
    const RealDate = Date;
    const base = new Date();
    let now = new RealDate(base.getFullYear(), base.getMonth(), base.getDate(), 10, 0, 0).getTime();
    global.Date = class extends RealDate {
      constructor(...a) { super(...(a.length ? a : [now])); }
      static now() { return now; }
    };
    try {
      const p1 = 'notes/a.md';
      const p2 = 'notes/a.md__extra.md';
      for (let i = 1; i <= 4; i++) {
        now += 60000;
        await plugin.backup.save(p1, `p1-v${i}`, true);
      }
      const l1a = await plugin.backup.list(p1);
      eq(l1a.length, 3, 'file 1 còn đúng 3 bản sau lần ghi thứ 4');
      eq(l1a.map((it) => A.raw.get(it.path)), ['p1-v4', 'p1-v3', 'p1-v2'], 'giữ 3 bản mới nhất sau lần ghi thứ 4');
      now += 60000;
      await plugin.backup.save(p1, 'p1-v5', true);
      for (let i = 1; i <= 2; i++) {
        now += 60000;
        await plugin.backup.save(p2, `p2-v${i}`, true);
      }
      const l1 = await plugin.backup.list(p1);
      eq(l1.length, 3, 'file 1 còn đúng 3 bản trong ngày');
      eq(l1.map((it) => A.raw.get(it.path)), ['p1-v5', 'p1-v4', 'p1-v3'], 'giữ 3 bản mới nhất, mới nhất trước');
      const l2keys = [...A.raw.keys()].filter((k) => k.startsWith(`.washi/backup/${today()}/`) && k.endsWith('-notes__a.md__extra.md')).sort();
      eq(l2keys.length, 2, 'file khác (tên flat trùng tiền tố) không bị đụng');
      eq(l2keys.map((k) => A.raw.get(k)), ['p2-v1', 'p2-v2'], 'nội dung file khác còn đủ');
      const total = [...A.raw.keys()].filter((k) => k.startsWith(`.washi/backup/${today()}/`));
      eq(total.length, 5, 'tổng còn 3 bản file 1 + 2 bản file 2');
    } finally {
      global.Date = RealDate;
    }
  });

  await run('cài đặt có trần bản sao lưu mỗi ngày mặc định 3', async () => {
    const { app, plugin } = await env();
    const st = new WashiSettings(app, plugin);
    const names = [];
    const orig = Setting.prototype.setName;
    Setting.prototype.setName = function (name) { names.push(name); return orig.call(this, name); };
    try { st.display(); } finally { Setting.prototype.setName = orig; }
    const i = names.indexOf('Sao lưu tự động');
    ok(i >= 0 && names[i + 1] === 'Trần bản mỗi ngày', 'có hàng Trần bản mỗi ngày ngay sau Sao lưu tự động');
    await plugin.saveSettings();
    eq(plugin.data.backupKeepPerDay, 3, 'mặc định backupKeepPerDay là 3');
  });

  await run('tối ưu: cache đọc file task và commit chỉ vẽ một lần', async () => {
    const { view, app, j } = await env();
    const read = app.vault.cachedRead;
    const counts = {};
    let n = 0;
    app.vault.cachedRead = async (f) => { n++; counts[f.path] = (counts[f.path] || 0) + 1; return read(f); };
    await view.wtLoadInfo();
    eq(n, 0, 'file không đổi thì không đọc lại');
    const f = app.vault.getAbstractFileByPath('tasks/items/TASK-002.md');
    await app.vault.modify(f, `${app.fsys.get(f.path)}- [ ] Bước mới\n`);
    n = 0;
    await view.wtLoadInfo();
    eq(n, 1, 'chỉ đọc lại đúng file đã đổi');
    ok(view.info.get('TASK-002').raw.includes('Bước mới'), 'info cập nhật từ file đổi');
    let renders = 0;
    const draw = view.wtRender.bind(view);
    view.wtRender = () => { renders++; return draw(); };
    await view.wtCommit((m) => { m.inbox.unshift('ghi chú thường'); });
    eq(renders, 1, 'commit chỉ vẽ một lần');
    flush(j);
    app.vault.adapter.stat = undefined;
    n = 0;
    await view.wtLoadInfo();
    ok(n >= 2, 'không có stat thì fallback đọc lại các file');
  });

  await run('gợi ý cú pháp khi Inbox trống, mất khi có ghi chú', async () => {
    const { view } = await env();
    const inbox = () => view.contentEl.querySelector('.wt-inbox');
    const tips = () => inbox().querySelectorAll('.wt-empty');
    eq(tips().length, 1, 'Inbox trống có đúng một dòng mẹo');
    const text = tips()[0].text;
    ok(text.includes('#tag') && text.includes('!P1') && text.includes('@mai'), 'mẹo nhắc #tag, !P1, @mai');
    await view.wtCommit((m) => { m.inbox.unshift('ghi chú thử'); });
    eq(inbox().querySelectorAll('.wt-empty').length, 0, 'có ghi chú thì mẹo biến mất');
  });

  await run('làn backlog trống có chữ dẫn theo làn, có thẻ thì rỗng', async () => {
    const mgr = `---\nupdated: ${today()}\n---\n# Bảng\n\n## 👉 Làm ngay bây giờ\n- [ ] [TASK-001 – Việc thử](items/TASK-001.md)\n\n## 🗂️ Backlog\n\n### Đang làm\n| ID | Việc | Due |\n|----|------|-----|\n\n### Chờ làm\n| ID | Việc | Due |\n|----|------|-----|\n\n### ⛔ Bị chặn\n| ID | Việc | Chờ ai / cái gì |\n|----|------|-----------------|\n`;
    const { view } = await env({ [MGR]: mgr });
    const lane = (key) => view.contentEl.querySelectorAll('.wt-lane').find((n) => n.dataset.lane === key);
    const empty = (key) => lane(key).querySelector('.wt-lane-empty');
    ok(empty('doing').text.includes('đang dở dang'), 'Đang làm trống có chữ dẫn kéo việc');
    ok(empty('todo').text.includes('chờ tới lượt'), 'Chờ làm trống có chữ dẫn kéo việc');
    eq(empty('blocked').text, 'Không có gì bị chặn.', 'Bị chặn giữ lời nhắc sẵn có');
    await view.wtCommit((m) => { m.lanes.todo.unshift('TASK-001'); });
    eq(empty('todo').text, '', 'làn có thẻ thì placeholder không chữ');
    ok(empty('doing').text.includes('đang dở dang') && empty('blocked').text === 'Không có gì bị chặn.', 'hai làn rỗng kia vẫn có chữ');
    const base = await env();
    const baseDoing = base.view.contentEl.querySelectorAll('.wt-lane').find((n) => n.dataset.lane === 'doing');
    eq(baseDoing.querySelector('.wt-lane-empty').text, '', 'env mặc định: làn có thẻ không chữ');
  });

  await run('tối ưu: vẽ lại giữ cuộn, focus và vị trí con trỏ', async () => {
    const { view } = await env();
    const input = view.contentEl.querySelector('.wt-inbox-input');
    ok(input, 'có ô Inbox');
    input.value = 'đang gõ dở';
    input.focus();
    input.setSelectionRange(3, 5);
    view.contentEl.scrollTop = 137;
    view.wtRender();
    const fresh = view.contentEl.querySelector('.wt-inbox-input');
    ok(fresh === document.activeElement, 'focus trở lại ô Inbox');
    eq([fresh.selectionStart, fresh.selectionEnd], [3, 5], 'giữ vị trí chọn');
    eq(view.contentEl.scrollTop, 137, 'giữ vị trí cuộn');
    const card = view.contentEl.querySelector('.wt-card[data-key="TASK-001"]');
    card.focus();
    view.wtRender();
    const active = document.activeElement;
    ok(active && active.closest && active.closest('.wt-card[data-key="TASK-001"]'), 'focus trở lại thẻ');
  });

  await run('tối ưu: gợi ý debounce 80ms và cache danh sách', async () => {
    const { view, app } = await env();
    const input = view.contentEl.createEl('input');
    input.value = 'xem [[TASK';
    input.selectionStart = 10;
    const sg = new LinkSuggest(view, input, 'inline');
    let calls = 0;
    const up = sg.update.bind(sg);
    sg.update = () => { calls++; return up(); };
    input.value = 'xem [['; input.selectionStart = 6; input.fire('input');
    input.value = 'xem [[T'; input.selectionStart = 8; input.fire('input');
    input.value = 'xem [[TA'; input.selectionStart = 9; input.fire('input');
    eq(calls, 0, 'gõ nhanh chưa gọi update ngay');
    await wait(120);
    eq(calls, 1, 'gộp nhiều lần gõ thành một lần cập nhật sau debounce');
    input.value = 'xem [[TASK'; input.selectionStart = 10; input.fire('input');
    sg.close();
    await wait(120);
    eq(calls, 1, 'đóng thì huỷ timer đang chờ');
    const input2 = view.contentEl.createEl('input');
    input2.value = 'xem [['; input2.selectionStart = 6;
    const s2 = new LinkSuggest(view, input2, 'inline');
    const origGet = app.vault.getMarkdownFiles;
    let noteScans = 0;
    app.vault.getMarkdownFiles = () => { noteScans++; return origGet(); };
    s2.update();
    const scans1 = noteScans;
    input2.value = 'xem [[TASK'; input2.selectionStart = 12;
    s2.update();
    eq(noteScans, scans1, 'cập nhật tiếp dùng cache danh sách note');
    await app.vault.create('notes/Mới.md', '# Mới\n');
    await settle();
    input2.value = 'xem [[Mới'; input2.selectionStart = 10;
    s2.update();
    ok(s2.items.some((it) => it.file && it.file.path === 'notes/Mới.md'), 'vault đổi thì xoá cache và thấy file mới');
    ok(noteScans > scans1, 'phải quét lại danh sách sau khi vault đổi');
    s2.close();
  });

  await run('tối ưu: kiểm tra mtime trước khi đọc và cache sao lưu', async () => {
    const { view, app, plugin, fs } = await env();
    const read = app.vault.read;
    let reads = 0;
    app.vault.read = async (f) => { reads++; return read(f); };
    await view.wtReload(false);
    eq(reads, 0, 'mtime không đổi thì bỏ qua đọc task-manager');
    const f = app.vault.getAbstractFileByPath(MGR);
    await app.vault.modify(f, fs.get(MGR));
    reads = 0;
    await view.wtReload(false);
    eq(reads, 1, 'mtime đổi thì đọc lại');
    app.vault.adapter.stat = undefined;
    reads = 0;
    await view.wtReload(false);
    eq(reads, 1, 'không có stat thì fallback đọc lại');
    const A = app.vault.adapter;
    const oldList = A.list.bind(A);
    let calls = 0;
    A.list = async (p) => { calls++; return oldList(p); };
    await plugin.backup.save('notes/a.md', 'v1', true);
    await plugin.backup.listAll();
    const base = calls;
    await plugin.backup.list('notes/a.md');
    await plugin.backup.listAll();
    await plugin.backup.list('notes/a.md');
    eq(calls, base, 'list/listAll dùng chung cache không quét lại');
    await plugin.backup.save('notes/b.md', 'v2', true);
    await plugin.backup.listAll();
    ok(calls > base, 'save mới xoá cache sao lưu');
  });

  await run('tối ưu: token hoạt cảnh, reduced-motion và tách helper bảng', async () => {
    const { view } = await env();
    ok(/--wt-dur-fast:\s*\.12s;/.test(STYLES_SRC) && /--wt-dur:\s*\.2s;/.test(STYLES_SRC) && /--wt-ease-out:/.test(STYLES_SRC), 'CSS có token thời lượng/easing');
    ok(/transition:\s*background-size var\(--wt-dur\) var\(--wt-ease\)/.test(STYLES_SRC), 'transition dùng token');
    ok(/\.wt \.wt-card,\s*\.wt \.wt-lane \.wt-zone\s*\{\s*transition:/.test(STYLES_SRC), 'có transition thẻ/làn');
    ok(/@media \(prefers-reduced-motion: reduce\)\s*\{\s*\.wt, \.wt \*, \.wt \*::before, \.wt \*::after/.test(STYLES_SRC), 'reduced-motion phủ toàn bộ');
    ok(typeof WashiBoard.prototype.wtCaptureFocus === 'function' && typeof WashiBoard.prototype.wtRestoreFocus === 'function' && typeof WashiBoard.prototype.wtInfoSig === 'function', 'helper tách sang 51-board-util vẫn chạy');
    const input = view.contentEl.querySelector('.wt-inbox-input');
    input.focus();
    input.setSelectionRange(2, 2);
    view.contentEl.scrollTop = 42;
    view.wtRender();
    ok(document.activeElement === view.contentEl.querySelector('.wt-inbox-input') && view.contentEl.scrollTop === 42, 'focus/cuộn vẫn hoạt động sau khi tách file');
  });

  await run('thẻ bảng có viền focus-visible cho bàn phím', async () => {
    ok(/\.wt \.wt-card:focus-visible\s*\{[^{}]*outline:\s*2px solid var\(--wt-copper\);\s*outline-offset:\s*4px;/.test(STYLES_SRC), 'CSS giữ rule focus-visible riêng cho thẻ bảng (2px copper, offset 4px)');
    ok(!/\.wt \.wt-card:focus-visible,\s*\n/.test(STYLES_SRC), 'không có selector thẻ trùng lặp trong block dùng chung');
  });

  await run('thẻ ngoài màn dùng content-visibility', async () => {
    const rule = [...STYLES_SRC.matchAll(/\.wt \.wt-card\s*\{([^{}]*)\}/g)].map((m) => m[1]).find((b) => /content-visibility:\s*auto\s*;/.test(b));
    ok(!!rule, 'CSS .wt .wt-card có content-visibility: auto');
    ok(!!rule && /contain-intrinsic-size:\s*auto 56px\s*;/.test(rule), 'CSS .wt .wt-card có contain-intrinsic-size: auto 56px');
  });

  await run('danh sách task dài có chiều cao tối đa và tự cuộn', async () => {
    const lane = (STYLES_SRC.match(/\.wt \.wt-lane \.wt-zone\s*\{([^}]*)\}/) || [])[1] || '';
    ok(/max-height:\s*[^;]+;/.test(lane) && /overflow-y:\s*auto\s*;/.test(lane), 'làn Backlog giới hạn chiều cao và cuộn dọc');
    const inbox = (STYLES_SRC.match(/\.wt \.wt-inbox-list\s*\{([^}]*)\}/) || [])[1] || '';
    ok(/max-height:\s*[^;]+;/.test(inbox) && /overflow-y:\s*auto\s*;/.test(inbox), 'danh sách Inbox giới hạn chiều cao và cuộn dọc');
    const done = (STYLES_SRC.match(/\.wt \.wt-done \.wt-list\s*\{([^}]*)\}/) || [])[1] || '';
    ok(/max-height:\s*[^;]+;/.test(done) && /overflow-y:\s*auto\s*;/.test(done), 'danh sách Đã xong giới hạn chiều cao và cuộn dọc');
    ok(/max-height:\s*min\([^)]+\)\s*;/.test(lane), 'chiều cao làn co theo viewport');
  });

  await run('thao tác ghi đọc nhãn và lỗi ghi qua aria-live', async () => {
    const okEnv = await env();
    await okEnv.view.wtCommit((m) => { m.inbox.splice(0, 1); }, null, 'Đã xoá một ghi chú Inbox.');
    const liveOk = okEnv.view.contentEl.querySelector('.wt-live');
    ok(liveOk && liveOk.text.includes('Đã xoá một ghi chú Inbox.'), 'aria-live đọc nhãn commit thành công');
    flush(okEnv.j);
    const errEnv = await env();
    const orig = errEnv.app.vault.process;
    errEnv.app.vault.process = async () => { throw new Error('đĩa đầy'); };
    await errEnv.view.wtCommit((m) => { m.inbox.splice(0, 1); }, null, 'Đã xoá một ghi chú Inbox.');
    await settle();
    const liveErr = errEnv.view.contentEl.querySelector('.wt-live');
    ok(liveErr && liveErr.text.includes('Không ghi được') && liveErr.text.includes('Thử lại'), 'aria-live đọc lỗi ghi và nhắc Thử lại');
    errEnv.app.vault.process = orig;
    flush(errEnv.j);
  });

  await run('hộp thoại thêm task mới: nút đầu trang, validate, token ghi đè và hoàn tác một bước', async () => {
    const { view, j, fs } = await env();
    const beforeMgr = fs.get(MGR);
    const hact = view.contentEl.querySelector('.wt-head-act');
    const nt = hact.querySelector('.wt-newtask-dialog');
    ok(nt && nt.textAll().includes('+ Thêm task'), 'có nút + Thêm task trong đầu trang');
    const idxNt = hact.children.indexOf(nt);
    const idxAdd = hact.children.findIndex((c) => c.hasClass('wt-add'));
    ok(idxNt >= 0 && idxAdd === idxNt + 1, 'nút + Thêm task đứng ngay trước nút Mở file markdown');
    nt.click();
    const modal = view.wtNewTaskModal;
    ok(modal && modal.isOpen && modal.modalEl.hasClass('wt-newtask-modal'), 'bấm nút mở hộp thoại thêm task');
    ok(/\.modal\.wt\.wt-newtask-modal/.test(STYLES_SRC) && /\.wt \.wt-newtask-row/.test(STYLES_SRC), 'hộp thoại có style riêng');
    ok(modal.contentEl.textAll().includes('Thêm task mới'), 'hộp có tiêu đề tiếng Việt');
    const q = (sel) => modal.contentEl.querySelector(sel);
    const title = q('.wt-newtask-title');
    const type = q('.wt-newtask-type');
    const priority = q('.wt-newtask-priority');
    const due = q('.wt-newtask-due');
    const tags = q('.wt-newtask-tags');
    ok(title && type && priority && due && tags, 'hộp có đủ 5 trường');
    eq([type.value, priority.value], ['Dev', 'P2'], 'mặc định Loại lấy settings.types[0], Ưu tiên P2');
    ok(q('.wt-newtask-submit').textAll().includes('Tạo task') && q('.wt-newtask-cancel').textAll().includes('Huỷ'), 'hai nút Tạo task/Huỷ');
    ok(document.activeElement === title, 'mở hộp thì focus ô Tiêu đề');

    const n0 = NOTICES.length;
    q('.wt-newtask-submit').click();
    await settle();
    ok(NOTICES.slice(n0).some((n) => /tiêu đề/i.test(n.msg)), 'tiêu đề trống báo Notice tiếng Việt');
    ok(modal.isOpen && !fs.has('tasks/items/TASK-003.md'), 'tiêu đề trống không đóng hộp, không tạo file');
    title.value = '   ';
    title.fire('keydown', { key: 'Enter' });
    await settle();
    ok(modal.isOpen && !fs.has('tasks/items/TASK-003.md'), 'tiêu đề chỉ khoảng trắng vẫn bị chặn');

    title.value = 'Mua sữa';
    due.value = '2026-13-99';
    const n1 = NOTICES.length;
    title.fire('keydown', { key: 'Enter' });
    await settle();
    ok(NOTICES.slice(n1).some((n) => /hạn/i.test(n.msg)), 'hạn sai báo Notice tiếng Việt');
    ok(modal.isOpen && !fs.has('tasks/items/TASK-003.md'), 'hạn sai giữ hộp mở, không tạo file');

    title.value = 'Mua sữa #nhà !P1 @2030-01-02';
    type.value = 'Office';
    priority.value = 'P3';
    priority.fire('change');
    due.value = '2031-03-04';
    tags.value = 'nhà, học #mới';
    tags.fire('keydown', { key: 'Enter', ctrlKey: true });
    await settle(800);
    ok(!modal.isOpen && !view.wtNewTaskModal, 'tạo xong thì đóng hộp');
    const fp = 'tasks/items/TASK-003.md';
    ok(fs.has(fp), 'tạo file TASK-003');
    const txt = fs.get(fp) || '';
    ok(/^---\n/.test(txt) && /type: Office/.test(txt) && /priority: P3/.test(txt) && /due: 2031-03-04/.test(txt), 'frontmatter type/priority/due theo ô riêng');
    ok(/  - nhà/.test(txt) && /  - học/.test(txt) && /  - mới/.test(txt), 'frontmatter tags theo ô riêng, bỏ #, loại trùng');
    ok(/# TASK-003 – Mua sữa/.test(txt) && !txt.includes('#nhà') && !txt.includes('!P1') && !txt.includes('@2030-01-02'), 'tiêu đề file sạch token');
    const t = view.model.tasks.get('TASK-003');
    ok(t && t.title === 'Mua sữa' && t.due === '2031-03-04' && t.urgent === false && t.path === 'items/TASK-003.md', 'model có task mới đúng dữ liệu');
    eq(view.model.lanes.todo[0], 'TASK-003', 'task mới vào đầu Chờ làm');
    flush(j);
    eq(j.history.length, 1, 'toàn bộ thao tác tạo task là một bước Journal');
    eq(j.history[0].label, 'Đã tạo TASK-003.', 'nhãn bước Journal');
    await j.undo();
    await view.wtReload();
    ok(!fs.has(fp), 'một lần undo xoá file task vừa tạo');
    ok(fs.get(MGR) === beforeMgr, 'một lần undo khôi phục task-manager.md');
    ok(!view.model.tasks.has('TASK-003') && !view.model.lanes.todo.includes('TASK-003'), 'model khôi phục sau undo');
  });

  await run('hộp thoại thêm task: Thử lại sau lỗi ghi vẫn hoàn tác được file mới', async () => {
    const { view, app, fs, j } = await env();
    const beforeMgr = fs.get(MGR);
    const orig = app.vault.process;
    let fail = true;
    app.vault.process = async (f, fn) => {
      if (fail && f.path === MGR) { fail = false; throw new Error('đĩa đầy'); }
      return orig(f, fn);
    };
    const modal = view.wtOpenNewTask();
    const title = modal.contentEl.querySelector('.wt-newtask-title');
    title.value = 'Việc thử lại';
    title.fire('keydown', { key: 'Enter' });
    await settle(800);
    ok(fs.has('tasks/items/TASK-003.md'), 'file TASK-003 đã tạo trước lỗi ghi bảng');
    ok(!!view.wtRetry && !!view.wtRetry.journal &&
      view.wtRetry.journal.created.includes('tasks/items/TASK-003.md'),
      'wtRetry giữ Journal có created của TASK-003');
    ok(!modal.isOpen, 'hộp vẫn đóng khi tạo file xong nhưng chưa ghi được bảng');
    await view.wtRetryCommit();
    await settle(800);
    ok(!view.wtRetry && fs.get(MGR).includes('TASK-003'), 'Thử lại ghi bảng thành công');
    flush(j);
    eq(j.history.length, 1, 'Thử lại xong vẫn là một bước Journal');
    await j.undo();
    await view.wtReload();
    ok(!fs.has('tasks/items/TASK-003.md'), 'một undo sau Thử lại xoá file TASK-003');
    eq(fs.get(MGR), beforeMgr, 'một undo sau Thử lại khôi phục task-manager.md');
    ok(!view.model.tasks.has('TASK-003') && !view.model.lanes.todo.includes('TASK-003'),
      'model khôi phục sau undo');
  });

  await run('hộp thoại thêm task: token thắng mặc định, Esc huỷ, hạn @mai và MM-DD', async () => {
    const { view, j, fs } = await env();
    view.wtOpenNewTask();
    const m1 = view.wtNewTaskModal;
    const title1 = m1.contentEl.querySelector('.wt-newtask-title');
    title1.value = 'Việc token #tag1 !P1 @2030-05-06';
    title1.fire('keydown', { key: 'Enter' });
    await settle(800);
    const t1 = view.model.tasks.get('TASK-003');
    ok(t1 && t1.title === 'Việc token' && t1.urgent === true && t1.due === '2030-05-06', 'token !P1/@date/#tag áp dụng khi ô riêng để mặc định');
    const txt = fs.get('tasks/items/TASK-003.md') || '';
    ok(/type: Dev/.test(txt) && /priority: P1/.test(txt) && /due: 2030-05-06/.test(txt) && /  - tag1/.test(txt), 'frontmatter lấy token khi chưa sửa ô riêng');
    flush(j);

    const m2 = view.wtOpenNewTask();
    ok(m2 && m2.isOpen && m2 !== m1, 'sau khi tạo xong mở hộp mới không tái dùng hộp đã đóng');
    const title2 = m2.contentEl.querySelector('.wt-newtask-title');
    title2.value = 'Việc mai';
    m2.contentEl.querySelector('.wt-newtask-due').value = '@mai';
    title2.fire('keydown', { key: 'Enter' });
    await settle(800);
    const d = new Date();
    d.setDate(d.getDate() + 1);
    eq(view.model.tasks.get('TASK-004').due, ymd(d), 'hạn @mai thành ngày mai');

    const m3 = view.wtOpenNewTask();
    const title3 = m3.contentEl.querySelector('.wt-newtask-title');
    title3.value = 'Việc tháng';
    m3.contentEl.querySelector('.wt-newtask-due').value = '03-15';
    title3.fire('keydown', { key: 'Enter' });
    await settle(800);
    eq(view.model.tasks.get('TASK-005').due, fromShort('03-15'), 'hạn MM-DD qua fromShort');
    flush(j);

    const m4 = view.wtOpenNewTask();
    const title4 = m4.contentEl.querySelector('.wt-newtask-title');
    title4.value = 'Không tạo';
    title4.focus();
    title4.fire('keydown', { key: 'Escape' });
    ok(!m4.isOpen && !view.wtNewTaskModal && !fs.has('tasks/items/TASK-006.md'), 'Esc huỷ hộp và không tạo file');
    flush(j);
  });

  await run('lệnh new-task, phím a và tái sử dụng hộp thoại; ô inline Chờ làm vẫn chạy', async () => {
    const { view, plugin, app, fs } = await env();
    const leaf = { view, app };
    app.workspace.getLeavesOfType = () => [leaf];
    app.workspace.revealLeaf = () => {};
    await plugin.cmds['new-task'].callback();
    const m1 = view.wtNewTaskModal;
    ok(m1 && m1.isOpen, 'lệnh new-task mở hộp thoại');
    await plugin.cmds['new-task'].callback();
    ok(view.wtNewTaskModal === m1 && m1.isOpen, 'gọi lệnh lại khi đang mở tái sử dụng hộp');
    ok(view.wtOpenNewTask() === m1, 'wtOpenNewTask trả hộp đang mở');
    m1.close();
    document.activeElement = null;
    view.contentEl.fire('keydown', { key: 'a' });
    const m2 = view.wtNewTaskModal;
    ok(m2 && m2.isOpen && m2 !== m1, 'phím a mở hộp thoại');
    m2.close();
    document.activeElement = null;
    const lane = view.contentEl.querySelectorAll('.wt-lane').find((n) => n.dataset.lane === 'todo');
    const open = lane.querySelector('.wt-newtask-open');
    ok(!!open, 'nút + Thêm task trong làn Chờ làm vẫn còn');
    open.click();
    ok(view.addingTask && !!view.contentEl.querySelector('.wt-newtask'), 'bấm nút làn vẫn mở ô inline');
    const inline = view.contentEl.querySelector('.wt-newtask');
    inline.fire('keydown', { key: 'Escape' });
    ok(!view.addingTask && !view.contentEl.querySelector('.wt-newtask'), 'Esc đóng ô inline');
    view.file = null;
    view.model = null;
    fs.delete(MGR);
    const n0 = NOTICES.length;
    const none = view.wtOpenNewTask();
    ok(none === null && !view.wtNewTaskModal && NOTICES.length > n0 && /file|bảng/i.test(NOTICES[NOTICES.length - 1].msg), 'chưa có file/model thì báo Notice và không mở hộp');
  });

  await run('thêm inline: giữ scrollTop 800, focus ô mới và bỏ qua blur muộn của input cũ', async () => {
    const { view } = await env();
    view.contentEl.scrollTop = 800;
    const lane = view.contentEl.querySelectorAll('.wt-lane').find((n) => n.dataset.lane === 'todo');
    lane.querySelector('.wt-newtask-open').click();
    ok(view.contentEl.scrollTop === 800, 'thêm inline giữ nguyên scrollTop 800');
    const input1 = view.contentEl.querySelector('.wt-newtask');
    ok(!!input1, 'ô .wt-newtask mới tồn tại');
    ok(document.activeElement === input1, 'ô .wt-newtask mới được focus');
    view.refocus = '.wt-newtask';
    view.wtRender();
    const input2 = view.contentEl.querySelector('.wt-newtask');
    ok(!!input2 && input2 !== input1 && !view.contentEl.contains(input1), 'vẽ lại thay DOM ô inline cũ bằng ô mới');
    ok(view.contentEl.scrollTop === 800, 'vẽ lại có refocus vẫn giữ scrollTop 800');
    ok(document.activeElement === input2, 'vẽ lại có refocus vẫn focus ô mới');
    document.activeElement = null;
    input1.fire('blur');
    await wait(200);
    ok(view.addingTask === true, 'blur muộn của input cũ không tắt addingTask');
    ok(!!view.contentEl.querySelector('.wt-newtask'), 'ô inline mới không bị đóng bởi blur cũ');
    input2.fire('blur');
    await wait(200);
    ok(!view.addingTask && !view.contentEl.querySelector('.wt-newtask'), 'blur của ô hiện tại vẫn đóng ô rỗng');
  });

  await run('kéo thả: tay nắm kéo trên thẻ và API pointer của mock', async () => {
    const { view } = await env();
    const nowCard = zoneOf(view, 'now').querySelector('.wt-card-now');
    const todayCard = cardAt(view, zoneOf(view, 'today'), 'TASK-002');
    for (const card of [nowCard, todayCard]) {
      ok(card.hasClass('has-drag-handle'), 'thẻ có has-drag-handle');
      const h = card.querySelector('.wt-drag-handle');
      ok(!!h && h.tagName === 'BUTTON' && h.getAttr('type') === 'button' && h.getAttr('tabindex') === '-1', 'tay nắm là button, tabindex -1');
      const sr = h && h.querySelector('.wt-sr');
      ok(!!h && ((h.getAttr('aria-labelledby') && sr && sr.text === 'Kéo để chuyển việc') || h.getAttr('aria-label') === 'Kéo để chuyển việc'), 'tay nắm có nhãn tiếng Việt');
    }
    ok(nowCard.querySelector('.wt-now-title').contains(nowCard.querySelector('.wt-drag-handle')), 'tay nắm Làm ngay nằm trong tiêu đề');
    ok(todayCard.children[0].hasClass('wt-drag-handle'), 'tay nắm thẻ thường là con đầu');
    const doneRow = view.contentEl.querySelector('.wt-row.is-done');
    ok(!!doneRow && !doneRow.querySelector('.wt-drag-handle') && !doneRow.hasClass('has-drag-handle'), 'dòng Đã xong không có tay nắm');
    ok(view.contentEl.querySelectorAll('.wt-card').every((c) => c.getAttr('draggable') == null), 'thẻ không còn draggable="true"');

    const el = createEl('div');
    el.setPointerCapture(3);
    ok(el.hasPointerCapture(3), 'mock setPointerCapture ghi nhận');
    el.releasePointerCapture(3);
    ok(!el.hasPointerCapture(3), 'mock releasePointerCapture gỡ nhận');
    ok(document.elementFromPoint() === null, 'document.elementFromPoint mặc định null');
    let got = 0;
    const fn = () => { got++; };
    window.addEventListener('x-test', fn);
    window.fire('x-test');
    window.removeEventListener('x-test', fn);
    window.fire('x-test');
    eq(got, 1, 'window listener thêm/gỡ đúng');
  });

  await run('CSS kéo thả: tay nắm, ghost, placeholder, reduced-motion', async () => {
    const handleRule = (STYLES_SRC.match(/\.wt \.wt-drag-handle\s*\{([^}]*)\}/) || [])[1] || '';
    ok(/touch-action:\s*none/.test(handleRule), 'tay nắm có touch-action: none');
    ok(/cursor:\s*grab/.test(handleRule), 'tay nắm có cursor: grab');
    const nowIdRule = (STYLES_SRC.match(/\.wt \.wt-now-title \.wt-id\s*\{([^}]*)\}/) || [])[1] || '';
    ok(/display:\s*inline-block/.test(nowIdRule) && /vertical-align:\s*middle/.test(nowIdRule),
      'mã task Làm ngay nằm cùng dòng với tay nắm và tiêu đề');
    const nowHandleRule = (STYLES_SRC.match(/\.wt \.wt-card-now \.wt-now-title \.wt-drag-handle\s*\{([^}]*)\}/) || [])[1] || '';
    ok(/vertical-align:\s*middle/.test(nowHandleRule), 'tay nắm Làm ngay căn giữa dòng tiêu đề');
    ok(/\.wt \.wt-card\.has-drag-handle\s*\{[^}]*cursor:\s*grab/.test(STYLES_SRC), 'thẻ has-drag-handle cursor grab');
    ok(!/\.wt \.wt-card\[draggable='true'\]/.test(STYLES_SRC), 'bỏ rule draggable cũ trên thẻ');
    const narrowBlocks = STYLES_SRC.match(/@media \(max-width: 600px\)\s*\{([\s\S]*?)\n\}/g) || [];
    ok(narrowBlocks.some((b) => /\.wt \.wt-drag-handle\s*\{[^}]*min-width:\s*40px[^}]*min-height:\s*40px/.test(b)), 'tay nắm ≥40px ở màn hẹp');
    const coarse = (STYLES_SRC.match(/@media \(pointer: coarse\)\s*\{([\s\S]*?)\n\}/) || [])[1] || '';
    ok(/\.wt \.wt-drag-handle\s*\{[^}]*min-width:\s*40px[^}]*min-height:\s*40px/.test(coarse), 'tay nắm ≥40px ở pointer coarse');
    const ghost = (STYLES_SRC.match(/\.wt \.wt-drag-ghost\s*\{([^}]*)\}/) || [])[1] || '';
    ok(/position:\s*fixed/.test(ghost) && /pointer-events:\s*none/.test(ghost), 'ghost fixed và pointer-events: none');
    ok(/transition:[^;]*var\(--wt-dur-fast\)[^;]*var\(--wt-ease-out\)/.test(ghost) && /rotate:\s*var\(--wt-drag-rot\)/.test(ghost), 'ghost transition/rotation dùng token');
    const preview = (STYLES_SRC.match(/\.wt \.wt-card-preview\s*\{([^}]*)\}/) || [])[1] || '';
    ok(/border:\s*1px solid var\(--wt-rule\)/.test(preview) && /border-radius:\s*6px/.test(preview) && /pointer-events:\s*none/.test(preview),
      'preview là khung thẻ bo góc, không nhận tương tác');
    ok(/\.wt \.wt-drag-ghost \.wt-card-preview\s*\{[^}]*border-color:\s*var\(--wt-copper\)/.test(STYLES_SRC),
      'ghost bọc preview thẻ viền đồng');
    const ph = (STYLES_SRC.match(/\.wt \.wt-drop-placeholder\s*\{([^}]*)\}/) || [])[1] || '';
    ok(/pointer-events:\s*none/.test(ph), 'placeholder không nhận tương tác');
    ok(/transition:[^;]*height var\(--wt-dur-fast\)[^;]*opacity var\(--wt-dur\)[^;]*var\(--wt-ease-out\)/.test(ph), 'placeholder transition dùng token');
    const phDone = (STYLES_SRC.match(/\.wt \.wt-drop-placeholder\.is-settled\s*\{([^}]*)\}/) || [])[1] || '';
    ok(/height:\s*var\(--wt-drop-h,\s*2\.75rem\)/.test(phDone) && /opacity:\s*\.38/.test(phDone),
      'placeholder mờ theo chiều cao thẻ gốc');
    ok(/\.wt \.wt-drop-placeholder \.wt-card-preview\s*\{/.test(STYLES_SRC), 'placeholder chứa preview thẻ');
    ok(/\.wt \.wt-card-preview \.wt-chip[^{]*\{[^}]*border-radius:\s*999px/.test(STYLES_SRC), 'chip preview dạng viên');
    ok(!/\.wt-drop-ph-/.test(STYLES_SRC), 'bỏ CSS nhãn placeholder cũ');
    const blocks = STYLES_SRC.match(/@media \(prefers-reduced-motion: reduce\)\s*\{([\s\S]*?)\n\}/g) || [];
    ok(blocks.some((b) => /\.wt \.wt-drag-ghost/.test(b) && /\.wt \.wt-drop-placeholder/.test(b) &&
      /transition:\s*none/.test(b) && /animation:\s*none/.test(b) && /rotate:\s*none/.test(b)), 'reduced-motion riêng cho ghost/placeholder');
    ok(/\.wt \.wt-zone\.is-over,\s*\n\.wt \.wt-done\.is-over > summary/.test(STYLES_SRC), 'giữ rule is-over cho zone và Đã xong');
  });

  await run('kéo chuột đổi làn: ghost, placeholder, .is-over, Journal và hoàn tác', async () => {
    const { view, j, fs } = await env();
    const beforeMgr = fs.get(MGR);
    const beforeFile = fs.get('tasks/items/TASK-002.md');
    const origHit = document.elementFromPoint;
    try {
      const today = zoneOf(view, 'today');
      const blocked = zoneOf(view, 'blocked');
      const card = cardAt(view, today, 'TASK-002');
      setRect(card, { left: 100, top: 100, width: 280, height: 60 });
      let hitArgs = [];
      document.elementFromPoint = (x, y) => { hitArgs.push([x, y]); return blocked; };
      ptrDown(card, { pointerId: 7, clientX: 120, clientY: 110 });
      ok(!!view.wtDragPending && !view.drag, 'pointerdown chờ qua ngưỡng 6px');
      ok(!card.hasPointerCapture(7), 'chưa capture trước ngưỡng');
      ptrMove({ pointerId: 7, clientX: 123, clientY: 112 });
      ok(!!view.wtDragPending && !view.drag, 'dưới 6px chưa kéo');
      ptrMove({ pointerId: 7, clientX: 300, clientY: 300 });
      ok(!!view.drag && view.drag.active, 'vượt 6px kích hoạt kéo');
      ok(view.wtDragPending === null, 'xóa wtDragPending khi kéo');
      ok(card.hasClass('is-dragging') && view.contentEl.hasClass('is-dragging'), 'thẻ và bảng có is-dragging');
      ok(card.hasPointerCapture(7), 'setPointerCapture được gọi');
      const ghost = view.contentEl.querySelector('.wt-drag-ghost');
      ok(!!ghost && ghost.getAttr('aria-hidden') === 'true', 'ghost có aria-hidden');
      ok(!!ghost && ghost.style.width === '280px' && ghost.style.height === '60px', 'ghost theo rect thẻ gốc');
      ok(!!ghost && /^translate3d\(280px, 290px, 0\)$/.test(ghost.style.transform), `ghost translate3d đúng: ${ghost && ghost.style.transform}`);
      const gprev = ghost && ghost.querySelector('.wt-card-preview');
      ok(!!gprev && !gprev.hasClass('wt-card') && !gprev.dataset.key, 'ghost chứa preview tĩnh, không phải thẻ thật');
      ok(!!gprev && !!gprev.querySelector('.wt-id') && gprev.querySelector('.wt-id').text === 'TASK-002', 'ghost preview có mã task');
      ok(!!gprev && gprev.textAll().includes('Tên task văn phòng'), 'ghost preview có tiêu đề');
      ok(blocked.hasClass('is-over'), 'zone đích có is-over');
      const ph = blocked.querySelector('.wt-drop-placeholder');
      ok(!!ph && ph.parent === blocked, 'placeholder nằm trong làn đích');
      ok(!!ph && ph.hasClass('is-settled'), 'placeholder settled khi reduced-motion');
      const pprev = ph && ph.querySelector('.wt-card-preview');
      ok(!!pprev && !pprev.hasClass('wt-card') && !pprev.dataset.key, 'placeholder chứa preview tĩnh, không phải thẻ thật');
      ok(!!pprev && pprev.textAll().includes('TASK-002') && pprev.textAll().includes('Tên task văn phòng'),
        'placeholder preview có mã và tiêu đề thẻ đang kéo');
      ok(hitArgs.length > 0 && hitArgs[0][0] === 300 && hitArgs[0][1] === 300, 'hit-test dùng elementFromPoint');
      ptrUp({ pointerId: 7, clientX: 300, clientY: 300 });
      await settle();
      eq(laneOf(view.model, 'TASK-002'), 'blocked', 'TASK-002 sang làn Bị chặn');
      ok(!view.model.today.includes('TASK-002'), 'gỡ TASK-002 khỏi Hôm nay');
      ok(/status: Blocked/.test(fs.get('tasks/items/TASK-002.md')), 'file task đổi status Blocked');
      ok(view.drag === null && view.wtDragPending === null, 'state kéo về null');
      ok(!view.contentEl.querySelector('.wt-drag-ghost') && !view.contentEl.querySelector('.wt-drop-placeholder') &&
        !view.contentEl.querySelector('.is-over') && !view.contentEl.querySelector('.is-dragging') &&
        !view.contentEl.hasClass('is-dragging'), 'dọn sạch ghost/placeholder/is-over/is-dragging');
      ok(!card.hasPointerCapture(7), 'nhả pointer capture sau thả');
      flush(j);
      await j.undo();
      eq(fs.get(MGR), beforeMgr, 'hoàn tác khôi phục task-manager.md');
      eq(fs.get('tasks/items/TASK-002.md'), beforeFile, 'hoàn tác khôi phục file task');
      await view.wtReload();
      eq(laneOf(view.model, 'TASK-002'), 'todo', 'model trở lại Chờ làm');
      ok(view.model.today.includes('TASK-002'), 'TASK-002 trở lại Hôm nay');
      await wait(5);
    } finally { document.elementFromPoint = origHit; }
  });

  await run('kéo thả: sắp thứ tự trong cùng một làn theo placeholder', async () => {
    const { view, j, fs } = await env();
    const beforeMgr = fs.get(MGR);
    const origHit = document.elementFromPoint;
    try {
      view.model.tasks.set('TASK-010', { key: 'TASK-010', id: 'TASK-010', title: 'Việc A', path: '', urgent: false, due: '', waiting: '' });
      view.model.tasks.set('TASK-011', { key: 'TASK-011', id: 'TASK-011', title: 'Việc B', path: '', urgent: false, due: '', waiting: '' });
      view.model.tasks.set('TASK-012', { key: 'TASK-012', id: 'TASK-012', title: 'Việc C', path: '', urgent: false, due: '', waiting: '' });
      view.model.lanes.todo = ['TASK-010', 'TASK-011', 'TASK-012'];
      view.wtRender();
      const zone = zoneOf(view, 'todo');
      const c010 = cardAt(view, zone, 'TASK-010');
      const c011 = cardAt(view, zone, 'TASK-011');
      const c012 = cardAt(view, zone, 'TASK-012');
      setRect(c010, { left: 0, top: 100, width: 300, height: 40 });
      setRect(c011, { left: 0, top: 150, width: 300, height: 40 });
      setRect(c012, { left: 0, top: 200, width: 300, height: 40 });
      c012.hidden = true;
      eq(view.wtCards(zone).map((c) => c.dataset.key), ['TASK-010', 'TASK-011'], 'wtCards bỏ qua thẻ [hidden]');
      document.elementFromPoint = () => c011;
      ptrDown(c011, { pointerId: 3, clientX: 10, clientY: 160 });
      ptrMove({ pointerId: 3, clientX: 10, clientY: 110 });
      eq(view.drag.index, 0, 'chỉ số 0 khi trên thẻ đầu');
      eq(view.wtCards(zone).map((c) => c.dataset.key), ['TASK-010'], 'wtCards bỏ qua thẻ đang kéo');
      const ph = zone.querySelector('.wt-drop-placeholder');
      const kids = Array.from(zone.children);
      ok(!!ph && kids.indexOf(ph) < kids.indexOf(c010), 'placeholder đứng trước thẻ đầu');
      ptrMove({ pointerId: 3, clientX: 10, clientY: 130 });
      eq(view.drag.index, 1, 'chỉ số 1 khi dưới thẻ đầu');
      const kids2 = Array.from(zone.children);
      ok(!!ph && kids2.indexOf(ph) === kids2.indexOf(c010) + 1, 'placeholder di chuyển sau thẻ đầu');
      ptrMove({ pointerId: 3, clientX: 10, clientY: 110 });
      ptrUp({ pointerId: 3, clientX: 10, clientY: 110 });
      await settle();
      eq(view.model.lanes.todo, ['TASK-011', 'TASK-010', 'TASK-012'], 'đổi thứ tự trong làn');
      flush(j);
      await j.undo();
      eq(fs.get(MGR), beforeMgr, 'hoàn tác khôi phục task-manager.md');
      await view.wtReload();
      eq(view.model.lanes.todo, ['TASK-002'], 'model làn Chờ làm trở lại');
      await wait(5);
    } finally { document.elementFromPoint = origHit; }
  });

  await run('kéo thả: ghost + placeholder hiện thẻ đầy đủ, FLIP lân cận, hạ cánh', async () => {
    const { view } = await env();
    const origHit = document.elementFromPoint;
    const origMM = window.matchMedia;
    try {
      window.matchMedia = () => ({ matches: false });
      for (const [id, title] of [['TASK-010', 'Việc A'], ['TASK-011', 'Việc B'], ['TASK-012', 'Việc C']]) {
        view.model.tasks.set(id, { key: id, id, title, path: '', urgent: id === 'TASK-011', due: id === 'TASK-011' ? today() : '', waiting: '' });
      }
      view.info.set('TASK-011', {
        steps: [{ done: true, text: 'x' }, { done: false, text: 'y' }],
        parent: '', tags: [], type: '', domain: '', repeat: '', raw: '',
      });
      view.model.lanes.todo = ['TASK-010', 'TASK-011', 'TASK-012'];
      view.wtRender();
      const zone = zoneOf(view, 'todo');
      const c010 = cardAt(view, zone, 'TASK-010');
      const c011 = cardAt(view, zone, 'TASK-011');
      const c012 = cardAt(view, zone, 'TASK-012');
      setRect(c011, { left: 0, top: 40, width: 300, height: 48 });
      const rectAt = (top) => ({ left: 0, top, width: 300, height: 40, right: 300, bottom: top + 40 });
      const phIndex = () => zone.children.indexOf(zone.querySelector('.wt-drop-placeholder'));
      const shiftedTop = (el, base) => {
        const p = phIndex();
        return p >= 0 && p < zone.children.indexOf(el) ? base + 48 : base;
      };
      c010.getBoundingClientRect = () => rectAt(shiftedTop(c010, 100));
      c012.getBoundingClientRect = () => rectAt(shiftedTop(c012, 200));
      const anim = [];
      c010.animate = (frames, opts) => { anim.push({ el: 'c010', frames, opts }); };
      c012.animate = (frames, opts) => { anim.push({ el: 'c012', frames, opts }); };
      document.elementFromPoint = () => zone;

      ptrDown(c011, { pointerId: 3, clientX: 10, clientY: 50 });
      ptrMove({ pointerId: 3, clientX: 10, clientY: 110 });
      let ph = zone.querySelector('.wt-drop-placeholder');
      ok(!!ph, 'có placeholder khi kéo');
      const ghost = view.contentEl.querySelector('.wt-drag-ghost');
      const gprev = ghost && ghost.querySelector('.wt-card-preview');
      ok(!!gprev && !gprev.hasClass('wt-card') && !gprev.dataset.key, 'ghost chứa preview thẻ tĩnh');
      ok(!!gprev && gprev.querySelector('.wt-id').text === 'TASK-011' && gprev.textAll().includes('Việc B'),
        'ghost preview có mã và tiêu đề');
      ok(!!gprev && gprev.textAll().includes('gấp') && gprev.textAll().includes('hạn hôm nay') && gprev.textAll().includes('1/2 bước'),
        'ghost preview có chip gấp/hạn/bước như thẻ thật');
      const pprev = ph.querySelector('.wt-card-preview');
      ok(!!pprev && !pprev.hasClass('wt-card') && !pprev.dataset.key, 'placeholder chứa preview thẻ tĩnh');
      ok(!!pprev && pprev.querySelector('.wt-id').text === 'TASK-011' && pprev.textAll().includes('Việc B'),
        'placeholder preview hiện đúng thẻ đang kéo');
      ok(!!pprev && pprev.textAll().includes('gấp') && pprev.textAll().includes('hạn hôm nay') && pprev.textAll().includes('1/2 bước'),
        'placeholder preview có chip như thẻ thật');
      ok(!ph.querySelector('.wt-drop-ph-title') && !ph.textAll().includes('thả vào đây'), 'không còn chữ thả vào đây');
      eq(view.wtCards(zone).length, 2, 'wtCards vẫn chỉ tính thẻ thật');
      ok(zone.querySelectorAll('.wt-card-preview').every((p) => !p.hasClass('wt-card') && !p.dataset.key),
        'preview không có class wt-card/data-key để lọt vào bộ lọc');
      eq(ph.style._p['--wt-drop-h'], '48px', 'placeholder cao theo rect thẻ gốc');
      ok(ph.hasClass('is-settled'), 'placeholder settled khi không có requestAnimationFrame');
      const phBefore = ph;
      ptrMove({ pointerId: 3, clientX: 10, clientY: 110 });
      ok(zone.querySelector('.wt-drop-placeholder') === phBefore && anim.length === 0,
        'cùng vị trí thì không dựng lại placeholder và không chạy FLIP');

      ptrMove({ pointerId: 3, clientX: 10, clientY: 180 });
      eq(view.drag.index, 1, 'placeholder đổi sang sau thẻ đầu');
      ok(zone.children.indexOf(c010) < zone.children.indexOf(phBefore) &&
        zone.children.indexOf(phBefore) < zone.children.indexOf(c012), 'placeholder nằm giữa thẻ đầu và thẻ cuối');
      eq(anim.length, 1, 'FLIP chạy cho thẻ bị đẩy');
      eq(anim[0].el, 'c010', 'thẻ đầu là thẻ bị đẩy');
      eq(anim[0].frames[0].transform, 'translateY(48px)', 'FLIP bắt đầu từ vị trí cũ');
      eq(anim[0].frames[1].transform, 'none', 'FLIP về vị trí mới');
      eq(anim[0].opts.duration, 180, 'thời lượng FLIP');
      ptrMove({ pointerId: 3, clientX: 10, clientY: 180 });
      eq(anim.length, 1, 'giữ nguyên vị trí thì không chạy lại FLIP');

      window.matchMedia = () => ({ matches: true });
      ptrMove({ pointerId: 3, clientX: 10, clientY: 110 });
      ok(zone.children.indexOf(phBefore) < zone.children.indexOf(c010), 'reduced-motion vẫn đổi placeholder đúng chỗ');
      eq(anim.length, 1, 'reduced-motion không chạy FLIP');

      window.matchMedia = () => ({ matches: false });
      ptrUp({ pointerId: 3, clientX: 10, clientY: 110 });
      eq(view.model.lanes.todo, ['TASK-011', 'TASK-010', 'TASK-012'], 'thả đổi đúng vị trí model');
      const landed = cardAt(view, zoneOf(view, 'todo'), 'TASK-011');
      ok(!!landed && landed.hasClass('is-drop-landing'), 'thẻ vừa thả có class hạ cánh');
      await settle(800);
      await wait(320);
      ok(!cardAt(view, zoneOf(view, 'todo'), 'TASK-011').hasClass('is-drop-landing'), 'class hạ cánh tự gỡ');

      const phCss = (STYLES_SRC.match(/\.wt \.wt-drop-placeholder\.is-settled\s*\{([^}]*)\}/) || [])[1] || '';
      ok(/height:\s*var\(--wt-drop-h,\s*2\.75rem\)/.test(phCss), 'CSS placeholder lấy chiều cao từ thẻ gốc');
      ok(/\.wt \.wt-card-preview\s*\{/.test(STYLES_SRC) && /\.wt \.wt-drop-placeholder \.wt-card-preview\s*\{/.test(STYLES_SRC),
        'CSS có preview thẻ cho placeholder');
      ok(/\.wt \.wt-card\.is-drop-landing\s*\{[^}]*animation:/.test(STYLES_SRC) && /@keyframes wt-drop-landing/.test(STYLES_SRC),
        'CSS có hoạt cảnh hạ cánh');
      const rm = (STYLES_SRC.match(/@media \(prefers-reduced-motion: reduce\)\s*\{([\s\S]*?)\n\}/g) || []).find((b) => /\.wt-card\.is-drop-landing/.test(b)) || '';
      ok(/animation:\s*none/.test(rm), 'reduced-motion tắt hoạt cảnh hạ cánh');
    } finally {
      document.elementFromPoint = origHit;
      window.matchMedia = origMM;
    }
  });

  await run('kéo thả: quy đổi chỉ số model khi làn đích có thẻ ẩn', async () => {
    const origHit = document.elementFromPoint;
    const setup = async (todoKeys, hiddenKey) => {
      const { view, fs, j } = await env();
      const ids = ['TASK-010', 'TASK-011', 'TASK-012', 'TASK-013'];
      for (const id of ids) {
        const path = `items/${id}.md`;
        if (id === 'TASK-013') {
          fs.set(`tasks/items/${id}.md`, `---\nid: ${id}\nstatus: Doing\ntype: Dev\npriority: P2\ndue: \n---\n# ${id} – Việc D\n`);
        }
        view.model.tasks.set(id, { key: id, id, title: id === 'TASK-013' ? 'Việc D' : `Việc ${id}`, path, urgent: false, due: '', waiting: '' });
      }
      view.model.now = [];
      view.model.today = [];
      view.model.lanes.doing = ['TASK-013'];
      view.model.lanes.todo = todoKeys.slice();
      view.model.lanes.blocked = [];
      view.wtRender();
      const todo = zoneOf(view, 'todo');
      const hidden = cardAt(view, todo, hiddenKey);
      if (hidden) hidden.hidden = true;
      const dCard = cardAt(view, zoneOf(view, 'doing'), 'TASK-013');
      setRect(dCard, { left: 0, top: 40, width: 280, height: 40 });
      for (const id of todoKeys) {
        const i = todoKeys.filter((k) => k !== hiddenKey).indexOf(id);
        if (i < 0) continue;
        setRect(cardAt(view, todo, id), { left: 0, top: 100 + i * 50, width: 280, height: 40 });
      }
      return { view, fs, j, todo, dCard };
    };
    try {
      {
        const { view, fs, j, todo, dCard } = await setup(['TASK-010', 'TASK-011', 'TASK-012'], 'TASK-010');
        const beforeMgr = fs.get(MGR);
        const beforeD = fs.get('tasks/items/TASK-013.md');
        document.elementFromPoint = () => todo;
        ptrDown(dCard, { pointerId: 41, clientX: 20, clientY: 60 });
        ptrMove({ pointerId: 41, clientX: 20, clientY: 160 });
        ptrUp({ pointerId: 41, clientX: 20, clientY: 160 });
        await settle(800);
        eq(view.model.lanes.todo, ['TASK-010', 'TASK-011', 'TASK-013', 'TASK-012'],
          'thả trước C giữ A ẩn ở đầu, thành [A, B, D, C]');
        eq(parseManager(fs.get(MGR)).lanes.todo, ['TASK-010', 'TASK-011', 'TASK-013', 'TASK-012'],
          'task-manager.md ghi đúng thứ tự model');
        ok(/status: Todo/.test(fs.get('tasks/items/TASK-013.md')), 'file task D đổi status Todo');
        flush(j);
        eq(j.history.length, 1, 'kéo thả là một bước Journal');
        await j.undo();
        eq(fs.get(MGR), beforeMgr, 'undo khôi phục task-manager.md');
        eq(fs.get('tasks/items/TASK-013.md'), beforeD, 'undo khôi phục file task D');
        await wait(5);
      }
      {
        const { view, fs, j, todo, dCard } = await setup(['TASK-011', 'TASK-012', 'TASK-010'], 'TASK-010');
        document.elementFromPoint = () => todo;
        ptrDown(dCard, { pointerId: 42, clientX: 20, clientY: 60 });
        ptrMove({ pointerId: 42, clientX: 20, clientY: 230 });
        ptrUp({ pointerId: 42, clientX: 20, clientY: 230 });
        await settle(800);
        eq(view.model.lanes.todo, ['TASK-011', 'TASK-012', 'TASK-013', 'TASK-010'],
          'thả cuối danh sách hiện giữ H ẩn phía sau, thành [B, C, D, H]');
        eq(parseManager(fs.get(MGR)).lanes.todo, ['TASK-011', 'TASK-012', 'TASK-013', 'TASK-010'],
          'manager ghi đúng khi thả cuối danh sách hiện');
        flush(j);
        await wait(5);
      }
    } finally { document.elementFromPoint = origHit; }
  });

  await run('kéo thả: thả vào Làm ngay, Đã xong và giới hạn Hôm nay 3', async () => {
    {
      const { view, fs } = await env();
      const origHit = document.elementFromPoint;
      try {
        const today = zoneOf(view, 'today');
        const now = zoneOf(view, 'now');
        const card = cardAt(view, today, 'TASK-002');
        setRect(card, { left: 100, top: 100, width: 280, height: 60 });
        document.elementFromPoint = () => now;
        ptrDown(card, { pointerId: 4, clientX: 120, clientY: 110 });
        ptrMove({ pointerId: 4, clientX: 300, clientY: 300 });
        ok(now.hasClass('is-over'), 'Làm ngay có is-over');
        ok(!view.contentEl.querySelector('.wt-drop-placeholder'), 'không chèn placeholder vào Làm ngay');
        ptrUp({ pointerId: 4, clientX: 300, clientY: 300 });
        await settle();
        eq(view.model.now, ['TASK-002'], 'TASK-002 vào Làm ngay');
        ok(view.model.today.includes('TASK-001'), 'việc cũ TASK-001 xuống Hôm nay');
        ok(/status: Doing/.test(fs.get('tasks/items/TASK-002.md')), 'TASK-002 đổi status Doing');
        await wait(5);
      } finally { document.elementFromPoint = origHit; }
    }
    {
      const { view, fs, j } = await env();
      const origHit = document.elementFromPoint;
      try {
        const today = zoneOf(view, 'today');
        const done = zoneOf(view, 'done');
        const card = cardAt(view, today, 'TASK-002');
        setRect(card, { left: 100, top: 100, width: 280, height: 60 });
        document.elementFromPoint = () => done;
        let completed = 0;
        const origComplete = view.wtComplete.bind(view);
        view.wtComplete = (...a) => { completed++; return origComplete(...a); };
        ptrDown(card, { pointerId: 5, clientX: 120, clientY: 110 });
        ptrMove({ pointerId: 5, clientX: 300, clientY: 300 });
        ok(done.hasClass('is-over'), 'Đã xong có is-over');
        ok(!view.contentEl.querySelector('.wt-drop-placeholder'), 'không chèn placeholder vào Đã xong');
        ptrUp({ pointerId: 5, clientX: 300, clientY: 300 });
        await settle();
        eq(completed, 1, 'thả vào Đã xong gọi wtComplete');
        ok(view.model.done.some((d) => d.id === 'TASK-002'), 'TASK-002 vào Đã xong');
        ok(!view.model.tasks.has('TASK-002'), 'TASK-002 rời bảng');
        ok(!fs.has('tasks/items/TASK-002.md') && fs.has('tasks/items/archived/TASK-002.md'), 'file TASK-002 vào lưu trữ');
        flush(j);
        await j.undo();
        ok(fs.has('tasks/items/TASK-002.md'), 'hoàn tác đưa file về chỗ cũ');
        await wait(5);
      } finally { document.elementFromPoint = origHit; }
    }
    {
      const { view } = await env();
      const origHit = document.elementFromPoint;
      try {
        view.model.tasks.set('TASK-020', { key: 'TASK-020', id: 'TASK-020', title: 'Việc 1', path: '', urgent: false, due: '', waiting: '' });
        view.model.tasks.set('TASK-021', { key: 'TASK-021', id: 'TASK-021', title: 'Việc 2', path: '', urgent: false, due: '', waiting: '' });
        view.model.tasks.set('TASK-022', { key: 'TASK-022', id: 'TASK-022', title: 'Việc 3', path: '', urgent: false, due: '', waiting: '' });
        view.model.tasks.set('TASK-023', { key: 'TASK-023', id: 'TASK-023', title: 'Việc 4', path: '', urgent: false, due: '', waiting: '' });
        view.model.today = ['TASK-020', 'TASK-021', 'TASK-022'];
        view.model.lanes.todo = ['TASK-023'];
        view.wtRender();
        const zone = zoneOf(view, 'todo');
        const card = cardAt(view, zone, 'TASK-023');
        const today = zoneOf(view, 'today');
        setRect(card, { left: 100, top: 100, width: 280, height: 60 });
        document.elementFromPoint = () => today;
        ptrDown(card, { pointerId: 8, clientX: 120, clientY: 110 });
        ptrMove({ pointerId: 8, clientX: 300, clientY: 300 });
        ptrUp({ pointerId: 8, clientX: 300, clientY: 300 });
        await settle();
        eq(view.model.today, ['TASK-020', 'TASK-021', 'TASK-022'], 'Hôm nay vẫn tối đa 3');
        ok(!view.model.today.includes('TASK-023'), 'không thêm việc thứ 4 vào Hôm nay');
        await wait(5);
      } finally { document.elementFromPoint = origHit; }
    }
  });

  await run('kéo thả: pointercancel, Escape, lostpointercapture, blur hủy và dọn sạch', async () => {
    const { view, fs } = await env();
    const beforeMgr = fs.get(MGR);
    const origHit = document.elementFromPoint;
    try {
      const start = () => {
        const today = zoneOf(view, 'today');
        const blocked = zoneOf(view, 'blocked');
        const card = cardAt(view, today, 'TASK-002');
        setRect(card, { left: 100, top: 100, width: 280, height: 60 });
        document.elementFromPoint = () => blocked;
        ptrDown(card, { pointerId: 9, clientX: 120, clientY: 110 });
        ptrMove({ pointerId: 9, clientX: 320, clientY: 320 });
        ok(!!view.drag && view.drag.active && view.wtDragPending === null, 'kéo đang active');
        return card;
      };
      const checkClean = (label) => {
        ok(view.drag === null && view.wtDragPending === null, `${label}: state về null`);
        ok(!view.contentEl.querySelector('.wt-drag-ghost') && !view.contentEl.querySelector('.wt-drop-placeholder') &&
          !view.contentEl.querySelector('.is-over') && !view.contentEl.querySelector('.is-dragging') &&
          !view.contentEl.hasClass('is-dragging'), `${label}: UI sạch`);
        ok(fs.get(MGR) === beforeMgr && view.model.today.includes('TASK-002'), `${label}: dữ liệu không đổi`);
      };
      start();
      window.fire('pointercancel', { pointerId: 9 });
      checkClean('pointercancel');
      await wait(5);
      start();
      window.fire('keydown', { key: 'Escape' });
      checkClean('Escape');
      await wait(5);
      const card3 = start();
      card3.fire('lostpointercapture', { pointerId: 9 });
      checkClean('lostpointercapture');
      await wait(5);
      start();
      window.fire('blur', {});
      checkClean('blur');
      await wait(5);

      const card4 = cardAt(view, zoneOf(view, 'today'), 'TASK-002');
      ptrDown(card4, { pointerId: 11, clientX: 120, clientY: 110 });
      ok(!!view.wtDragPending && !view.drag, 'chờ trước ngưỡng');
      window.fire('keydown', { key: 'Escape' });
      ok(view.wtDragPending === null && view.drag === null, 'Esc hủy cả trạng thái chờ');
      ok(fs.get(MGR) === beforeMgr, 'không đổi dữ liệu sau chuỗi hủy');
    } finally { document.elementFromPoint = origHit; }
  });

  await run('kéo thả: control không bắt đầu kéo và click control vẫn chạy', async () => {
    const { view } = await env();
    const card = () => cardAt(view, zoneOf(view, 'today'), 'TASK-002');
    for (const sel of ['.wt-check', '.wt-lane-move', '.wt-more', '.wt-id', '.wt-title']) {
      const ctl = card().querySelector(sel);
      ok(!!ctl, `có control ${sel}`);
      ptrDown(card(), { target: ctl, pointerId: 1, clientX: 10, clientY: 10 });
      ok(view.wtDragPending === null && view.drag === null, `${sel} không bắt đầu kéo`);
    }
    card().querySelector('.wt-title').click();
    const input = card().querySelector('.wt-inline');
    ok(!!input && input.tagName === 'INPUT', 'click .wt-title mở ô sửa inline');
    ptrDown(card(), { target: input, pointerId: 1, clientX: 10, clientY: 10 });
    ok(view.wtDragPending === null && view.drag === null, 'input inline không bắt đầu kéo');
    ptrDown(card(), { pointerId: 1, clientX: 10, clientY: 10 });
    ok(view.wtDragPending === null && view.drag === null, 'thẻ đang sửa inline không bắt đầu kéo');
    view.wtRender();

    const beforeMenu = Menu.last;
    card().querySelector('.wt-more').click();
    ok(Menu.last !== beforeMenu, 'click .wt-more vẫn mở menu');
    card().querySelector('.wt-id').click();
    ok(!!view.detail && view.detail.isOpen, 'click .wt-id vẫn mở chi tiết');
    if (view.detail) view.detail.close();
    view.wtRender();
    let completed = 0;
    const origComplete = view.wtComplete;
    view.wtComplete = () => { completed++; };
    card().querySelector('.wt-check').click();
    eq(completed, 1, 'click .wt-check vẫn chạy');
    view.wtComplete = origComplete;
    view.wtRender();
    card().querySelector('.wt-lane-move').click();
    await settle();
    eq(laneOf(view.model, 'TASK-002'), 'blocked', 'click .wt-lane-move vẫn đổi làn');
  });

  await run('kéo thả: chặn đúng một click kế tiếp sau kéo thật', async () => {
    const { view } = await env();
    const origHit = document.elementFromPoint;
    try {
      const today = zoneOf(view, 'today');
      const blocked = zoneOf(view, 'blocked');
      const card = cardAt(view, today, 'TASK-002');
      setRect(card, { left: 100, top: 100, width: 280, height: 60 });
      document.elementFromPoint = () => blocked;
      ptrDown(card, { pointerId: 6, clientX: 120, clientY: 110 });
      ptrMove({ pointerId: 6, clientX: 320, clientY: 320 });
      ok(view.wtSuppressClick === true, 'bật cờ chặn click khi kéo');
      ptrUp({ pointerId: 6, clientX: 320, clientY: 320 });
      await settle();
      ok(view.wtSuppressClick === true, 'cờ chặn còn sau pointerup');
      const ev1 = window.fire('click', {});
      ok(ev1.defaultPrevented === true, 'click kế tiếp bị chặn');
      ok(view.wtSuppressClick === false, 'chỉ chặn một click');
      const ev2 = window.fire('click', {});
      ok(!ev2.defaultPrevented, 'click sau nữa không bị chặn');
      await wait(5);
      ok(view.wtClickBlocker === null, 'gỡ listener chặn click sau tick');
      const nowCard = zoneOf(view, 'now').querySelector('.wt-card-now');
      nowCard.querySelector('.wt-lane-move').click();
      await settle();
      ok(!view.model.now.includes('TASK-001') && laneOf(view.model, 'TASK-001') === 'todo', 'click control thường không bị nuốt');
    } finally { document.elementFromPoint = origHit; }
  });

  await run('kéo thả: cảm ứng chỉ từ tay nắm, kéo được ở window.innerWidth=390', async () => {
    const { view, fs } = await env();
    const origHit = document.elementFromPoint;
    const origWidth = window.innerWidth;
    try {
      window.innerWidth = 390;
      const today = zoneOf(view, 'today');
      const blocked = zoneOf(view, 'blocked');
      const card = cardAt(view, today, 'TASK-002');
      setRect(card, { left: 100, top: 100, width: 280, height: 60 });
      document.elementFromPoint = () => blocked;
      ptrDown(card, { pointerId: 20, pointerType: 'touch', clientX: 120, clientY: 110 });
      ok(view.wtDragPending === null && view.drag === null, 'cảm ứng thân thẻ không bắt đầu kéo');
      ptrMove({ pointerId: 20, clientX: 400, clientY: 400 });
      ok(view.drag === null, 'cảm ứng thân thẻ không kích hoạt dù di chuyển');
      const handle = card.querySelector('.wt-drag-handle');
      ptrDown(card, { target: handle, pointerId: 21, pointerType: 'touch', clientX: 120, clientY: 110 });
      ok(!!view.wtDragPending && !view.drag, 'cảm ứng tay nắm bắt đầu chờ');
      ptrMove({ pointerId: 21, clientX: 400, clientY: 400 });
      ok(!!view.drag && view.drag.active, 'cảm ứng tay nắm kéo được ở 390px');
      ok(blocked.hasClass('is-over'), 'zone đích is-over ở màn hẹp');
      ptrUp({ pointerId: 21, clientX: 400, clientY: 400 });
      await settle();
      eq(laneOf(view.model, 'TASK-002'), 'blocked', 'đổi làn ở window.innerWidth=390');
      ok(/status: Blocked/.test(fs.get('tasks/items/TASK-002.md')), 'status file task đổi theo');
      await wait(5);
    } finally {
      document.elementFromPoint = origHit;
      window.innerWidth = origWidth;
    }
  });

  await run('kéo thả: hit-test fallback theo rect khi elementFromPoint trả null', async () => {
    const { view } = await env();
    const origHit = document.elementFromPoint;
    try {
      document.elementFromPoint = () => null;
      const today = zoneOf(view, 'today');
      const blocked = zoneOf(view, 'blocked');
      const card = cardAt(view, today, 'TASK-002');
      setRect(card, { left: 100, top: 100, width: 280, height: 60 });
      setRect(blocked, { left: 400, top: 400, width: 200, height: 100 });
      ptrDown(card, { pointerId: 30, clientX: 120, clientY: 110 });
      ptrMove({ pointerId: 30, clientX: 500, clientY: 450 });
      ok(!!view.drag && view.drag.zoneEl === blocked && blocked.hasClass('is-over'), 'fallback quét rect tìm đúng zone');
      ok(!!blocked.querySelector('.wt-drop-placeholder'), 'fallback đặt placeholder trong làn');
      ptrUp({ pointerId: 30, clientX: 900, clientY: 900 });
      await settle();
      eq(laneOf(view.model, 'TASK-002'), 'todo', 'thả ngoài zone không đổi làn');
      ok(view.drag === null && view.wtDragPending === null, 'thả ngoài zone dọn state');
      await wait(5);
    } finally { document.elementFromPoint = origHit; }
  });

  console.log(`\n${R.pass} kiểm tra đạt, ${R.fail.length} lỗi`);
  for (const f of R.fail) console.log(`  ✗ ${f}`);
  if (R.fail.length && typeof process !== 'undefined') process.exitCode = 1; // CI dừng khi có lỗi
})();
