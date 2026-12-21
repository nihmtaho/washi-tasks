/* ================= view ================= */
const BACKLOG_LIMIT = 12;

function wtNormDomain(v) {
  let s = fv(v);
  if (!s) return '';
  if ((s.startsWith('"') && s.endsWith('"')) || (s.startsWith("'") && s.endsWith("'"))) s = s.slice(1, -1).trim();
  if (s.startsWith('[[') && s.endsWith(']]')) s = s.slice(2, -2);
  const bar = s.indexOf('|');
  if (bar >= 0) s = s.slice(0, bar);
  s = s.trim();
  return s ? normalizePath(s).trim() : '';
}

function wtUniqSorted(values) {
  const seen = new Set();
  const out = [];
  for (const raw of values) {
    const v = String(raw == null ? '' : raw).trim();
    if (!v) continue;
    const k = foldVi(v);
    if (seen.has(k)) continue;
    seen.add(k);
    out.push(v);
  }
  return out.sort((a, b) => foldVi(a).localeCompare(foldVi(b)) || a.localeCompare(b));
}

class WashiBoard extends ItemView {
  constructor(leaf, plugin) {
    super(leaf);
    this.plugin = plugin;
    if (typeof Scope === 'function') { this.scope = new Scope(this.app && this.app.scope); wtScopeSave(this.scope); }
    this.file = null;
    this.model = null;
    this.info = new Map(); // các bước + task cha, theo key
    this.wtInfoCache = new Map();
    this.addingStep = null;
    this.suggest = null;
    this.detail = null;
    this.orphans = [];
    this.drift = [];
    this.extChanged = new Set();
    this.people = new Map();
    this.showKeys = false;
    this.newDayLater = false;
    this.keep = null;
    this.askDone = null;
    this.drag = null;
    this.wtDragPending = null;
    this.wtDragRefs = null;
    this.wtSuppressClick = false;
    this.wtClickBlocker = null;
    this.wtClickTimer = null;
    this.lastWritten = null;
    this.pending = false;
    this.timer = null;
    this.refocus = null;
    this.editReq = null;
    this.addingTask = false;
    this.doneOpen = false;
    this.wtBacklogQuery = '';
    this.wtFilterTag = '';
    this.wtFilterType = '';
    this.wtFilterDomain = '';
    this.wtLaneExpanded = new Set();
  }

  getViewType() { return VIEW_TYPE; }
  getDisplayText() { return 'Hôm nay'; }
  getIcon() { return 'stamp'; }
  get s() { return this.plugin.settings; }
  get j() { return this.plugin.j || null; }

  async onOpen() {
    const onFile = (f) => {
      wtInvalidateSuggestCache();
      if (!f || !f.path) return;
      if (f.path === normalizePath(this.s.managerPath)) this.wtSchedule(true);
      else if (f.path.startsWith(normalizePath(this.s.tasksFolder) + '/')) {
        if (!this.j || !this.j.isSelf(f.path)) this.extChanged.add(f.path);
        this.wtSchedule(false);
      }
    };
    this.wtOnFile = onFile;
    this.contentEl.setAttr('tabindex', '-1');
    this.registerDomEvent(this.contentEl, 'keydown', (e) => this.wtKey(e));
    this.registerDomEvent(this.contentEl, 'mousedown', (e) => {
      if (!this.showKeys || !e.target || !e.target.closest) return;
      if (e.target.closest('.wt-pop') || e.target.closest('.wt-keys-btn')) return;
      this.showKeys = false;
      this.wtRender();
    });
    this.registerInterval(window.setInterval(() => this.wtTick(), 1000));
    if (this.app.workspace.on) this.registerEvent(this.app.workspace.on('css-change', () => this.wtRender()));
    this.registerEvent(this.app.vault.on('modify', onFile));
    this.registerEvent(this.app.vault.on('create', onFile));
    this.registerEvent(this.app.vault.on('delete', onFile));
    this.registerEvent(this.app.vault.on('rename', onFile));
    this.registerEvent(this.app.metadataCache.on('changed', onFile));
    this.registerDomEvent(this.contentEl, 'focusout', () => {
      setTimeout(() => {
        if (this.pending && !this.wtTyping() && !this.drag) { this.pending = false; this.wtRender(); }
      }, 60);
    });
    this.registerInterval(window.setInterval(() => this.wtSchedule(false), 10 * 60 * 1000));
    await this.wtReload();
  }

  async onClose() {
    if (this.wtTipObs && this.wtTipObs.disconnect) this.wtTipObs.disconnect();
    this.wtTipObs = null;
    clearTimeout(this.timer);
    if (this.suggest) this.suggest.close();
    if (this.detail) this.detail.close();
  }

  wtSchedule(skipOwn) {
    clearTimeout(this.timer);
    this.timer = setTimeout(() => this.wtReload(skipOwn), 200);
  }

  wtTyping() {
    const a = document.activeElement;
    return !!(a && this.contentEl.contains(a) && /^(INPUT|TEXTAREA)$/.test(a.tagName));
  }

  async wtReload(skipOwn, force = false) {
    const f = this.app.vault.getAbstractFileByPath(normalizePath(this.s.managerPath));
    this.file = f instanceof TFile ? f : null;
    if (!this.file) { this.model = null; this.wtLoading = false; this.wtMgrSig = ''; return this.wtRender(); }
    let sig = '';
    try {
      const adapter = this.app.vault.adapter;
      const st = adapter && adapter.stat ? await adapter.stat(this.file.path) : null;
      if (st) sig = `${st.mtime == null ? '' : st.mtime}:${st.size == null ? '' : st.size}`;
    } catch (e) { sig = ''; }
    if (!force && !skipOwn && sig && this.model && this.wtMgrSig === sig && !this.extChanged.size) return;
    if (!skipOwn) { this.wtLoading = true; this.wtRender(); }
    let text;
    try { text = await this.app.vault.read(this.file); }
    finally { this.wtLoading = false; }
    this.wtMgrSig = sig;
    if (skipOwn && text === this.lastWritten) return;
    this.model = parseManager(text);
    await this.wtLoadInfo();
    if (this.extChanged.size) {
      const paths = new Set(this.extChanged);
      this.extChanged.clear();
      const fixes = this.drift.filter((d) => paths.has(d.path));
      if (fixes.length) { await this.wtFixDrift(fixes, 'file'); return; }
    }
    this.wtCheckDay();
    this.wtShowDueReminders();
    if (this.detail) this.detail.wtRefreshSoon();
    if (this.wtTyping() || this.drag) { this.pending = true; return; }
    this.wtRender();
  }

  wtTaskFile(t) {
    if (!t || !t.path || !this.file) return null;
    let p = t.path;
    try { p = decodeURIComponent(p); } catch (e) { /* giữ nguyên */ }
    const direct = this.app.vault.getAbstractFileByPath(normalizePath(joinPath(dirOf(this.file.path), p)));
    if (direct instanceof TFile) return direct;
    const f = this.app.metadataCache.getFirstLinkpathDest(p.replace(/\.md$/i, ''), this.file.path);
    return f instanceof TFile ? f : null;
  }

  async wtLoadInfo() {
    const info = new Map();
    const known = new Set();
    const drift = [];
    const texts = [];
    const cache = this.wtInfoCache || (this.wtInfoCache = new Map());
    const adapter = this.app.vault.adapter;
    if (this.model) for (const t of this.model.tasks.values()) {
      const f = this.wtTaskFile(t);
      if (!f) continue;
      let sig = '';
      try {
        const st = adapter && adapter.stat ? await adapter.stat(f.path) : null;
        if (st) sig = `${st.mtime == null ? '' : st.mtime}:${st.size == null ? '' : st.size}`;
      } catch (e) { sig = ''; }
      let entry = cache.get(f.path);
      if (!sig || !entry || entry.sig !== sig) {
        const text = await this.app.vault.cachedRead(f);
        const fm = (this.app.metadataCache.getFileCache(f) || {}).frontmatter || {};
        entry = {
          sig,
          text,
          info: {
            steps: stepSection(text.split('\n')).items,
            parent: fm.parent ? String(fm.parent).trim().toUpperCase() : '',
            tags: parseTags(fm.tags),
            type: String(fm.type == null ? '' : fm.type).trim(),
            domain: wtNormDomain(fm.domain),
            repeat: fm.repeat ? String(fm.repeat).trim() : '',
            raw: text,
          },
        };
        cache.set(f.path, entry);
      }
      const text = entry.text;
      const fm = (this.app.metadataCache.getFileCache(f) || {}).frontmatter || {};
      info.set(t.key, entry.info);
      known.add(f.path);
      texts.push(text);
      const st = normStatus(fm.status);
      const lane = laneOf(this.model, t.key);
      if (st && lane && st !== lane) drift.push({ key: t.key, id: t.id, path: f.path, file: st, board: lane });
    }
    for (const p of [...cache.keys()]) if (!known.has(p)) cache.delete(p);
    if (this.model) for (const d of this.model.done) {
      const f = this.wtTaskFile(d);
      if (!f) continue;
      known.add(f.path);
      const st = normStatus(((this.app.metadataCache.getFileCache(f) || {}).frontmatter || {}).status);
      if (st && st !== 'done') drift.push({ doneRef: d, id: d.id, path: f.path, file: st, board: 'done' });
    }
    const folder = normalizePath(this.s.tasksFolder);
    const arch = normalizePath(this.s.archiveFolder || '');
    this.orphans = this.model ? this.app.vault.getMarkdownFiles().filter((f) =>
      f.path.startsWith(folder + '/') && !(arch && f.path.startsWith(arch + '/')) &&
      /^TASK-\d+/i.test(f.basename) && !known.has(f.path)) : [];
    this.drift = drift;
    if (this.model) {
      const m = this.model;
      texts.push(...[...m.tasks.values()].map((t) => t.title), ...m.inbox, ...m.sources, ...m.done.map((d) => d.title));
    }
    this.people = collectPeople(texts);
    this.info = info;
  }

  /* Ghi mô hình vào task-manager.md, rồi chạy đồng bộ file task (nếu có). */
  async wtCommit(mutate, sync, label) {
    if (!this.file || !this.model) return;
    mutate(this.model);
    this.wtRender();
    return this.wtPersist(sync, label);
  }

  /* Phần ghi dùng chung cho commit và Thử lại; lỗi thì giữ model để không mất thao tác. */
  async wtPersist(sync, label) {
    const lbl = label || 'Đã lưu thay đổi.';
    try {
      if (this.j) { this.j.label(lbl); await this.j.snap(this.file); }
      await this.app.vault.process(this.file, (text) => {
        const out = serializeManager(text, this.model);
        this.lastWritten = out;
        return out;
      });
      if (sync) await sync();
      const sigBefore = this.wtInfoSig();
      await this.wtLoadInfo();
      const sigAfter = this.wtInfoSig();
      this.wtRetry = null;
      if (!this.wtTyping() && sigBefore !== sigAfter) this.wtRender();
      this.wtAnnounce(lbl);
    } catch (err) {
      console.error('[washi-tasks]', err);
      const kept = this.j && this.j.cur ? this.j.cur : null;
      if (this.j && this.j.reset) this.j.reset();
      this.wtRetry = { sync, label: lbl, journal: kept };
      wtNoticeAction(`Không ghi được ${this.file.path}: ${err.message}`, [
        { label: 'Thử lại', fn: () => this.wtRetryCommit() },
      ], 15000);
      this.wtAnnounce(`Không ghi được ${this.file.path}. Có nút Thử lại trong thông báo.`);
    }
  }

  /* Đưa change Journal đã giữ lại vào current change trước khi thử lại. */
  wtRestoreRetryJournal(kept) {
    const j = this.j;
    if (!j || !kept) return;
    if (!j.cur) {
      j.cur = kept;
      if (j.open) j.open();
      return;
    }
    const cur = j.cur;
    if (cur !== kept) {
      if (!cur.files) cur.files = new Map();
      for (const [path, content] of (kept.files || [])) {
        if (!cur.files.has(path)) cur.files.set(path, content);
      }
      cur.created = cur.created || [];
      for (const path of (kept.created || [])) {
        if (!cur.created.includes(path)) cur.created.push(path);
      }
      cur.trashed = cur.trashed || [];
      for (const item of (kept.trashed || [])) {
        if (!cur.trashed.some((x) => x && x[0] === item[0])) cur.trashed.push(item);
      }
      cur.moves = cur.moves || [];
      for (const item of (kept.moves || [])) {
        if (!cur.moves.some((x) => x && x[0] === item[0] && x[1] === item[1])) cur.moves.push(item);
      }
      if (!cur.label && kept.label) cur.label = kept.label;
    }
    if (j.open) j.open();
  }

  async wtRetryCommit() {
    if (!this.wtRetry || !this.file || !this.model) return;
    const r = this.wtRetry;
    if (this.j && r.journal) this.wtRestoreRetryJournal(r.journal);
    await this.wtPersist(r.sync, r.label);
  }

  /* Đồng bộ sang file TASK-xxx.md */
  async wtSync(t, fields, extra) {
    const f = this.wtTaskFile(t);
    if (!f) return;
    if (this.j) await this.j.snap(f);
    const fm = Object.entries(fields).filter(([k]) => k !== 'title');
    if (fm.length || extra) {
      await this.app.fileManager.processFrontMatter(f, (o) => {
        for (const [k, v] of fm) o[k] = v;
        if (extra) extra(o);
      });
    }
    if (fields.title !== undefined && t.id) {
      await this.app.vault.process(f, (s) => s.replace(/^#\s+.*$/m, `# ${t.id} – ${clean(fields.title)}`));
    }
  }

  /* ---------- thao tác ---------- */
  wtMove(key, from, to, index) {
    const m = this.model;
    const t = m.tasks.get(key);
    if (!t) return;
    if (to === 'done') return this.wtComplete(key);
    if (to === 'today' && !m.today.includes(key) && m.today.length >= TODAY_LIMIT) {
      new Notice('Hôm nay đã đủ 3 việc. Bỏ bớt một việc trước.');
      return;
    }
    let status = null;
    const put = (arr, i) => {
      const a = arr.filter((k) => k !== key);
      a.splice(i == null ? a.length : Math.min(i, a.length), 0, key);
      return a;
    };
    return this.wtCommit((mm) => {
      if (to === 'now') {
        const prev = mm.now.find((k) => k !== key);
        mm.now = [key];
        mm.today = mm.today.filter((k) => k !== key);
        if (prev && !mm.today.includes(prev) && mm.today.length < TODAY_LIMIT) mm.today.unshift(prev);
        if (laneOf(mm, key) !== 'doing') {
          for (const l of LANES) mm.lanes[l.key] = mm.lanes[l.key].filter((k) => k !== key);
          mm.lanes.doing.unshift(key);
          status = 'Doing';
        }
      } else if (to === 'today') {
        mm.now = mm.now.filter((k) => k !== key);
        mm.today = put(mm.today, index);
        if (laneOf(mm, key) === 'blocked') {
          mm.lanes.blocked = mm.lanes.blocked.filter((k) => k !== key);
          mm.lanes.todo.unshift(key);
          status = 'Todo';
        }
      } else {
        if (from === 'now' || from === 'today' || to === 'blocked') {
          mm.now = mm.now.filter((k) => k !== key);
          mm.today = mm.today.filter((k) => k !== key);
        }
        const cur = laneOf(mm, key);
        for (const l of LANES) if (l.key !== to) mm.lanes[l.key] = mm.lanes[l.key].filter((k) => k !== key);
        mm.lanes[to] = put(mm.lanes[to], index);
        if (cur !== to) status = LANES.find((l) => l.key === to).status;
      }
    }, () => status && this.wtSync(t, { status }), `Đã chuyển ${t.id || 'việc'} sang ${LANE_NAME[to] || to}.`);
  }

  /* Chuẩn bị chuyển file task sang thư mục khác: trả về file, thư mục đích và link mới. */
  wtPlanMove(t, destFolder) {
    const f = this.wtTaskFile(t);
    if (!f || !destFolder) return { f, path: t.path, go: false };
    destFolder = normalizePath(destFolder);
    if (dirOf(f.path) === destFolder) return { f, path: t.path, go: false };
    const dest = `${destFolder}/${f.name}`;
    if (this.app.vault.getAbstractFileByPath(dest)) {
      new Notice(`Đã có ${dest}, nên ${f.name} được giữ nguyên chỗ cũ.`);
      return { f, path: t.path, go: false };
    }
    return { f, dest: destFolder, path: relPath(dirOf(this.file.path), dest), go: true };
  }

  wtComplete(key, el) {
    const t = this.model.tasks.get(key);
    if (!t) return;
    this.askDone = null;
    if (this.timerAsk && this.timerAsk.key === key) this.timerAsk = null;
    const plan = this.wtPlanMove(t, this.s.archiveOnDone ? this.s.archiveFolder : null);
    const inf = this.info.get(key);
    const rule = inf && parseRepeat(inf.repeat);
    const src = rule ? this.wtTaskFile(t) : null;
    let next = null;
    if (rule && src) {
      const id = this.plugin.nextTaskId(this.model);
      next = { id, due: nextDue(t.due, rule), path: `${normalizePath(this.s.tasksFolder)}/${id}.md` };
    }
    const label = `Đã đóng dấu ${t.id || 'việc'}${plan.go ? ' và chuyển vào lưu trữ' : ''}.` +
      (next ? ` Lần sau: ${next.id}, hạn ${+next.due.slice(8, 10)}/${+next.due.slice(5, 7)}.` : '');
    const go = () => this.wtCommit((m) => {
      removeEverywhere(m, key);
      m.tasks.delete(key);
      m.done.unshift({ key: `done-${Date.now()}`, id: t.id, title: t.title, path: plan.path, date: today() });
      if (next) {
        m.tasks.set(next.id, { key: next.id, id: next.id, title: t.title, path: relPath(dirOf(this.file.path), next.path), urgent: t.urgent, due: next.due, waiting: '' });
        m.lanes.todo.unshift(next.id);
      }
    }, async () => {
      const text = next ? await this.app.vault.read(src) : null;
      await this.wtSync(t, { status: 'Done', done: today() });
      if (plan.go) await this.plugin.moveTaskFile(plan.f, plan.dest);
      if (next && !this.app.vault.getAbstractFileByPath(next.path)) {
        if (this.j) this.j.mark(next.path);
        await this.app.vault.create(next.path, repeatCopy(text, t.id, next.id, next.due));
        if (this.j) this.j.created(next.path);
      }
    }, label);
    if (el && !reduceMotion()) {
      el.addClass('is-stamped');
      el.createSpan({ cls: 'wt-hanko wt-hanko-stamp', text: '済', attr: { 'aria-hidden': 'true' } });
      this.pending = false;
      setTimeout(go, 750);
    } else return go();
  }

  wtReopen(d) {
    const f = this.wtTaskFile(d);
    const arch = normalizePath(this.s.archiveFolder);
    const back = f && (dirOf(f.path) === arch || f.path.startsWith(arch + '/')) ? this.s.tasksFolder : null;
    const plan = this.wtPlanMove(d, back);
    return this.wtCommit((m) => {
      m.done = m.done.filter((x) => x !== d);
      m.lanes.todo.unshift(this.wtRestoredTask(m, d, plan.path));
    }, async () => {
      await this.wtSync(d, { status: 'Todo' }, (o) => { delete o.done; });
      if (plan.go) await this.plugin.moveTaskFile(plan.f, plan.dest);
    }, `Đã mở lại ${d.id || 'việc'}.`);
  }

  /* Đưa một mục Đã xong trở lại bảng: dùng lại mã cũ nếu chưa có task cùng mã. */
  wtRestoredTask(m, d, path) {
    const key = d.id && !m.tasks.has(d.id) ? d.id : `note-r${Date.now()}`;
    m.tasks.set(key, { key, id: d.id, title: d.title, path, urgent: false, due: '', waiting: '' });
    return key;
  }

  wtEdit(key, patch) {
    const t = this.model.tasks.get(key);
    if (!t) return;
    return this.wtCommit((m) => Object.assign(m.tasks.get(key), patch), () => {
      const f = {};
      if ('title' in patch) f.title = patch.title;
      if ('due' in patch) f.due = patch.due || '';
      const extra = 'urgent' in patch
        ? (o) => { if (patch.urgent) o.priority = 'P1'; else if (String(o.priority).toUpperCase() === 'P1') o.priority = 'P2'; }
        : null;
      return this.wtSync(t, f, extra);
    }, 'urgent' in patch ? `Đã ${patch.urgent ? 'đánh dấu' : 'bỏ'} gấp ${t.id || 'việc'}.` : '');
  }

  async wtNewTask(title, inboxIndex) {
    const tok = parseCaptureTokens(title);
    title = clean(tok.title);
    if (!title || !this.file) return;
    try {
      const file = await this.plugin.createTaskFile(title, this.model);
      if (tok.tags.length || tok.priority || tok.due) {
        await this.app.fileManager.processFrontMatter(file, (o) => {
          if (tok.tags.length) o.tags = tok.tags;
          if (tok.priority) o.priority = tok.priority;
          if (tok.due) o.due = tok.due;
        });
      }
      const id = file.basename.match(/^TASK-\d+/i)[0].toUpperCase();
      const path = relPath(dirOf(this.file.path), file.path);
      await this.wtCommit((m) => {
        m.tasks.set(id, { key: id, id, title, path, urgent: tok.priority === 'P1', due: tok.due, waiting: '' });
        m.lanes.todo.unshift(id);
        if (inboxIndex != null) m.inbox.splice(inboxIndex, 1);
      }, null, `Đã tạo ${id}.`);
    } catch (err) {
      console.error('[washi-tasks]', err);
      new Notice(`Không tạo được task: ${err.message}`);
    }
  }

  /* Nhân bản task: chép nguyên file, tạo mã mới, thêm vào đầu Chờ làm; cả thao tác là một bước Journal. */
  async wtDuplicate(key) {
    if (this.wtDuplicating) return false;
    const m = this.model;
    const t = m && m.tasks.get(key);
    if (!t) {
      new Notice('Không tìm thấy task để nhân bản.');
      return false;
    }
    const f = this.wtTaskFile(t);
    if (!f) {
      new Notice('Không tìm thấy file task để nhân bản.');
      return false;
    }
    if (this.wtRetry) {
      new Notice('Chưa ghi được thay đổi trước. Bấm Thử lại trong thông báo trước khi nhân bản tiếp.');
      return false;
    }
    this.wtDuplicating = true;
    try {
      const text = await this.app.vault.read(f);
      const newId = this.plugin.nextTaskId(this.model);
      const folder = normalizePath(this.s.tasksFolder);
      const dest = `${folder}/${newId}.md`;
      if (this.app.vault.getAbstractFileByPath(dest)) {
        new Notice(`Đã có ${dest}, không nhân bản để tránh ghi đè.`);
        return false;
      }
      if (folder && !this.app.vault.getAbstractFileByPath(folder)) {
        await (this.j ? this.j.ensureFolder(folder) : this.app.vault.createFolder(folder));
      }
      await this.app.vault.create(dest, duplicateTaskCopy(text, t.id, newId));
      if (this.j) this.j.created(dest);
      const fm = readFm(splitTaskDoc(text).fmText);
      const priority = String(fm.priority || '').trim().toUpperCase();
      const urgent = !!(t.urgent || priority === 'P1');
      const due = fromShort(fm.due) || t.due || '';
      const path = relPath(dirOf(this.file.path), dest);
      await this.wtCommit((mm) => {
        mm.tasks.set(newId, { key: newId, id: newId, title: t.title, path, urgent, due, waiting: '' });
        mm.lanes.todo.unshift(newId);
      }, null, `Đã nhân bản ${newId} từ ${t.id || 'việc'}.`);
      return !this.wtRetry;
    } catch (err) {
      console.error('[washi-tasks]', err);
      new Notice(`Không nhân bản được task: ${err.message}`);
      return false;
    } finally {
      this.wtDuplicating = false;
    }
  }

  wtOpenSearch() {
    if (this.wtSearch && this.wtSearch.isOpen) { this.wtSearch.close(); }
    const md = new WashiSearchModal(this);
    this.wtSearch = md;
    md.open();
    return md;
  }

  wtOpenHistory() {
    if (!this.j) return null;
    if (this.wtHistoryModal && this.wtHistoryModal.isOpen) { this.wtHistoryModal.wtDraw(); return this.wtHistoryModal; }
    const md = new WashiHistoryModal(this);
    this.wtHistoryModal = md;
    md.open();
    return md;
  }

  wtOpenDetail(ref) {
    if (!ref) return;
    try {
      if (this.detail) this.detail.close();
      const done = ref.done === true || String(ref.key || '').startsWith('done-');
      this.detail = new TaskModal(this, Object.assign({}, ref, { done }));
      this.detail.open();
    } catch (err) {
      console.error('[washi-tasks]', err);
      this.detail = null;
      new Notice(`Không mở được chi tiết: ${err.message}`);
    }
  }

  wtFindRef(id) {
    const m = this.model;
    if (!m || !id) return null;
    const t = m.tasks.get(id) || [...m.tasks.values()].find((x) => x.id === id);
    if (t) return t;
    const d = m.done.find((x) => x.id === id);
    return d ? Object.assign({ done: true }, d) : null;
  }

  wtOpenTask(t) {
    const f = this.wtTaskFile(t);
    if (f) this.app.workspace.getLeaf('tab').openFile(f);
    else new Notice(`Không tìm thấy file ${t.path || t.id}`);
  }

  /* ---------- vẽ ---------- */
  wtRender() {
    if (this.suggest) this.suggest.close();
    if (!this.wtTipObs) this.wtTipObs = wtWatchTips(this.contentEl) || true;
    try {
      this.wtDraw();
      wtQuietTips(this.contentEl);
    } catch (err) {
      console.error('[washi-tasks]', err);
      const root = this.contentEl;
      root.empty();
      root.addClass('wt');
      const page = root.createDiv({ cls: 'wt-page' });
      page.createEl('h2', { cls: 'wt-label', text: 'Không vẽ được bảng task' });
      page.createEl('p', { cls: 'wt-empty', text: String((err && err.stack) || err) });
    }
  }

  wtDraw() {
    const root = this.contentEl;
    const keep = this.wtCaptureFocus();
    const wanted = !!(this.editReq || this.refocus);
    root.empty();
    root.addClass('wt');
    root.toggleClass('wt-dark', !!(this.plugin.isDark && this.plugin.isDark()));
    this.wtLiveEl = root.createDiv({ cls: 'wt-sr wt-live', attr: { 'aria-live': 'polite', 'aria-atomic': 'true' } });
    this.wtPaintStatus();
    const shell = root.createDiv({ cls: 'wt-shell' });
    const page = shell.createDiv({ cls: 'wt-page wt-board' });
    const d = new Date();
    const head = page.createEl('header', { cls: 'wt-head' });
    head.createEl('h1', { cls: 'wt-date', text: `${WEEKDAYS[d.getDay()]}, ${d.getDate()} tháng ${d.getMonth() + 1}` });

    if (this.wtLoading) {
      page.createEl('p', { cls: 'wt-loading', text: `Đang đọc ${this.s.managerPath}…`, attr: { role: 'status' } });
      return;
    }
    if (!this.file || !this.model) {
      head.createEl('p', { cls: 'wt-tally', text: `Chưa có file ${this.s.managerPath}.` });
      const box = page.createDiv({ cls: 'wt-welcome' });
      box.createEl('p', { text: 'Bảng đọc và ghi vào một file markdown. Tạo file mẫu để bắt đầu, hoặc chỉnh đường dẫn trong cài đặt nếu bạn đã có file ở chỗ khác.' });
      const ul = box.createEl('ul', { cls: 'wt-welcome-list' });
      for (const [p] of starterFiles(this.s)) {
        const has = !!this.app.vault.getAbstractFileByPath(p);
        ul.createEl('li', { text: `${p}${has ? ' · đã có, giữ nguyên' : ''}` });
      }
      const act = box.createDiv({ cls: 'wt-actions' });
      const mk = act.createEl('button', { cls: 'wt-btn wt-btn-primary wt-init', text: 'Tạo file mẫu' });
      mk.onclick = async () => { mk.disabled = true; await this.plugin.initVault(); await this.wtReload(); };
      const st = act.createEl('button', { cls: 'wt-btn wt-btn-quiet wt-init-settings', text: 'Mở cài đặt' });
      st.onclick = () => {
        const s = this.app.setting;
        if (s && s.open) { s.open(); if (s.openTabById) s.openTabById(this.plugin.manifest.id); }
      };
      return;
    }
    const m = this.model;
    const doneToday = m.done.filter((x) => x.date === today()).length;
    head.createEl('p', {
      cls: 'wt-tally',
      text: doneToday ? `Đã đóng dấu ${doneToday} việc hôm nay.` : 'Chưa xong việc nào hôm nay. Bắt đầu từ bước nhỏ nhất.',
    });
    this.wtDrawNudge(head);
    if (!m.tasks.size && !m.done.length && !m.inbox.length) {
      page.createEl('p', { cls: 'wt-empty wt-board-empty', text: 'Chưa có việc nào trên bảng. Thêm task mới hoặc ghi vào Inbox để bắt đầu.' });
    }
    const hact = head.createDiv({ cls: 'wt-head-act' });
    if (this.wtZen) {
      root.addClass('wt-zen');
      wtLabelBtn(hact, 'minimize-2', 'Thoát tập trung', 'wt-btn wt-btn-quiet wt-zen-exit', () => this.wtSetZen(false));
      this.wtDrawZen(page);
    } else {
      this.wtDrawBoard(page, shell, hact);
    }

    if (root.querySelector) {
      if (this.editReq) {
        const r = this.editReq;
        this.editReq = null;
        const el = root.querySelector(`[data-key="${r.key}"] [data-edit="${r.field}"]`);
        if (el) el.click();
      } else if (this.refocus) {
        const el = root.querySelector(this.refocus);
        if (el) el.focus();
      }
    }
    if (!wanted) this.wtRestoreFocus(keep);
    root.scrollTop = keep.scroll;
    this.refocus = null;
  }

  /* Vẽ bảng đầy đủ (không ở chế độ tập trung). */
  wtDrawBoard(page, shell, hact) {
    this.contentEl.removeClass('wt-zen');
    wtIconBtn(hact, 'focus', 'Chế độ tập trung (f)', 'wt-zen-btn', () => this.wtSetZen(true), 'target');
    wtIconBtn(hact, 'moon', 'Kết thúc ngày (d)', 'wt-eod-open', () => this.wtOpenEod(), 'moon');
    wtIconBtn(hact, 'history', 'Lịch sử hoàn tác', 'wt-history-open', () => this.wtOpenHistory(), 'history');
    const kb = wtIconBtn(hact, 'keyboard', 'Phím tắt (?)', 'wt-keys-btn' + (this.showKeys ? ' is-on' : ''),
      () => { this.showKeys = !this.showKeys; this.wtRender(); }, 'help-circle');
    kb.setAttr('aria-expanded', String(this.showKeys));
    kb.setAttr('aria-haspopup', 'dialog');
    const nt = hact.createEl('button', { cls: 'wt-btn wt-btn-quiet wt-newtask-dialog', text: '+ Thêm task' });
    nt.onclick = () => this.wtOpenNewTask();
    const src = hact.createEl('button', { cls: 'wt-btn wt-btn-quiet wt-add', text: 'Mở file markdown' });
    src.onclick = () => this.app.workspace.getLeaf('tab').openFile(this.file);
    if (this.showKeys) this.wtDrawKeys(hact);

    this.wtDrawNewDay(page);
    this.wtDrawSync(page);
    const grid = page.createDiv({ cls: 'wt-grid' });
    const focus = grid.createDiv({ cls: 'wt-focus' });
    this.wtDrawNow(focus);
    this.wtDrawToday(focus);
    const aside = grid.createEl('aside', { cls: 'wt-aside' });
    this.wtDrawInbox(aside);
    this.wtDrawBacklog(page);
    this.wtDrawRef(page);
    this.wtDrawDone(page);
  }

  wtDrawNow(parent) {
    const m = this.model;
    const key = m.now[0];
    const t = key && m.tasks.get(key);
    const sec = parent.createEl('section', { cls: 'wt-now' });
    sec.createSpan({ cls: 'wt-kanji', text: '今', attr: { 'aria-hidden': 'true' } });
    const body = sec.createDiv({ cls: 'wt-now-body' });
    this.wtHeading(body, { text: 'Làm ngay' });
    const zone = body.createDiv({ cls: 'wt-zone wt-zone-now' + (t ? '' : ' is-empty') });
    this.wtDropZone(zone, 'now');
    if (!t) {
      zone.createEl('p', { cls: 'wt-empty', text: 'Kéo một việc vào đây. Chỉ một việc mỗi lúc.' });
      return;
    }
    const card = zone.createDiv({ cls: 'wt-card wt-card-now' + this.wtDueCls(t) + (this.wtDropLanding && this.wtDropLanding.key === key ? ' is-drop-landing' : ''), attr: { tabindex: '0' } });
    card.dataset.key = key;
    const title = card.createEl('p', { cls: 'wt-now-title' });
    if (this.addingStep !== key) this.wtDraggable(card, key, 'now');
    this.wtDrawId(title, t);
    this.wtDrawTitle(title, t);
    const info = this.info.get(key) || null;
    this.wtDrawChips(card, t, 'now');
    if (info && info.parent) {
      const p = m.tasks.get(info.parent) || m.done.find((x) => x.id === info.parent);
      const th = card.createDiv({ cls: 'wt-thread' });
      th.createSpan({ text: 'từ ' });
      if (p) {
        const a = th.createEl('a', { cls: 'wt-link wt-link-soft', href: '#' });
        this.wtRich(a, p.title || p.id);
        a.onclick = (e) => { e.preventDefault(); this.wtOpenDetail(p); };
      } else th.createSpan({ text: info.parent });
    }
    this.wtDrawSteps(card, key, info);
    const act = card.createDiv({ cls: 'wt-actions' });
    const ok = act.createEl('button', { cls: 'wt-btn wt-btn-primary', text: 'Đóng dấu xong' });
    ok.onclick = () => this.wtComplete(key, card);
    const stop = act.createEl('button', { cls: 'wt-btn wt-btn-quiet', text: 'Đang bị chặn' });
    stop.onclick = () => this.wtMove(key, 'now', 'blocked', 0);
    const move = act.createEl('button', { cls: 'wt-chip wt-lane-move', text: 'Chuyển làn', attr: { type: 'button', 'aria-label': `Chuyển ${t.id || t.title} sang làn kế cận` } });
    move.dataset.key = key;
    move.onclick = (e) => { e.stopPropagation(); this.wtMoveLaneNext(key); };
    const more = act.createEl('button', { cls: 'wt-more', text: '⋯', attr: { 'aria-label': 'Thao tác khác' } });
    more.onclick = (e) => this.wtMenu(e, key, 'now');
    this.wtDrawTimer(card, key);
  }

  /* ---------- lệch giữa bảng và file task ---------- */
  wtDrawSync(page) {
    const o = this.orphans;
    const d = this.drift;
    if (!o.length && !d.length) return;
    const sec = page.createEl('section', { cls: 'wt-banner wt-sync', attr: { role: 'status' } });
    if (o.length) {
      const row = sec.createDiv({ cls: 'wt-banner-row' });
      const ids = o.slice(0, 4).map((f) => f.basename).join(', ') + (o.length > 4 ? ` và ${o.length - 4} file khác` : '');
      row.createEl('p', { text: `${o.length} file task chưa có trên bảng: ${ids}.` });
      wtLabelBtn(row, 'plus', 'Thêm vào bảng', 'wt-btn wt-btn-quiet', () => this.wtAddOrphans(o));
    }
    if (d.length) {
      const row = sec.createDiv({ cls: 'wt-banner-row' });
      const lines = d.slice(0, 3).map((x) => `${x.id || 'Một việc'}: file ghi ${LANE_NAME[x.file]}, bảng ghi ${LANE_NAME[x.board]}`);
      row.createEl('p', { text: `Trạng thái khác nhau. ${lines.join('; ')}${d.length > 3 ? `; và ${d.length - 3} việc khác` : ''}.` });
      const act = row.createDiv({ cls: 'wt-banner-act' });
      wtLabelBtn(act, 'git-compare', 'Xem và xử lý', 'wt-btn wt-btn-quiet wt-drift-open', () => this.wtOpenDriftDialog());
    }
  }

  wtFromOf(key) {
    const m = this.model;
    return m.now.includes(key) ? 'now' : m.today.includes(key) ? 'today' : laneOf(m, key);
  }

  wtMoveLaneNext(key) {
    const t = this.model && this.model.tasks.get(key);
    if (!t) return;
    const cur = laneOf(this.model, key);
    const i = LANES.findIndex((l) => l.key === cur);
    const to = LANES[(i + 1) % LANES.length].key;
    this.refocus = `.wt-card[data-key="${key}"]`;
    return this.wtMove(key, this.wtFromOf(key), to, 0);
  }

  wtInArchive(path) {
    const arch = normalizePath(this.s.archiveFolder || '');
    return !!arch && (dirOf(path) === arch || path.startsWith(arch + '/'));
  }

  async wtFixDrift(items, mode) {
    if (!items.length) return;
    if (mode === 'board') {
      const names = items.map((x) => x.id).filter(Boolean).join(', ');
      if (this.j) this.j.label(`Đã ghi trạng thái trên bảng vào ${names || 'file task'}.`);
      for (const x of items) {
        const ref = x.doneRef || this.model.tasks.get(x.key);
        if (!ref) continue;
        const st = x.board === 'done' ? 'Done' : LANES.find((l) => l.key === x.board).status;
        await this.wtSync(ref, { status: st }, x.board === 'done' ? (o) => { if (!o.done) o.done = x.doneRef.date || today(); } : null);
      }
      await this.wtLoadInfo();
      this.wtRender();
      return;
    }
    const moves = [];
    await this.wtCommit((m) => {
      for (const x of items) {
        if (x.doneRef) {
          const d = m.done.find((y) => y === x.doneRef || (x.id && y.id === x.id));
          if (!d) continue;
          m.done = m.done.filter((y) => y !== d);
          const back = this.wtPlanMove(d, this.wtInArchive(x.path) ? this.s.tasksFolder : null);
          m.lanes[x.file].unshift(this.wtRestoredTask(m, d, back.path));
          if (back.go) moves.push(back);
          continue;
        }
        const t = m.tasks.get(x.key);
        if (!t) continue;
        if (x.file === 'done') {
          const plan = this.wtPlanMove(t, this.s.archiveOnDone ? this.s.archiveFolder : null);
          removeEverywhere(m, x.key);
          m.tasks.delete(x.key);
          m.done.unshift({ key: `done-${Date.now()}-${x.key}`, id: t.id, title: t.title, path: plan.path, date: today() });
          if (plan.go) moves.push(plan);
          continue;
        }
        for (const l of LANES) m.lanes[l.key] = m.lanes[l.key].filter((k) => k !== x.key);
        m.lanes[x.file].unshift(x.key);
        if (x.file !== 'doing') m.now = m.now.filter((k) => k !== x.key);
        if (x.file === 'blocked') m.today = m.today.filter((k) => k !== x.key);
      }
    }, async () => {
      for (const mv of moves) await this.plugin.moveTaskFile(mv.f, mv.dest);
    }, `Đã cập nhật ${items.map((x) => x.id).filter(Boolean).join(', ') || 'bảng'} theo file task.`);
  }

  async wtAddOrphans(files) {
    const rows = [];
    for (const f of files) {
      const text = await this.app.vault.cachedRead(f);
      const fm = (this.app.metadataCache.getFileCache(f) || {}).frontmatter || {};
      const h1 = text.match(/^#\s+(.+)$/m);
      const id = String(fm.id || f.basename.match(/^TASK-\d+/i)[0]).trim().toUpperCase();
      const title = (h1 ? h1[1] : f.basename).replace(/^TASK-\d+\s*[–—-]\s*/i, '').trim() || id;
      rows.push({
        id, title, st: normStatus(fm.status) || 'todo',
        path: relPath(dirOf(this.file.path), f.path),
        due: isoOf(fm.due), done: isoOf(fm.done), urgent: String(fm.priority || '').toUpperCase().trim() === 'P1',
      });
    }
    await this.wtCommit((m) => {
      for (const r of rows) {
        if (m.tasks.has(r.id) || m.done.some((d) => d.id === r.id)) continue;
        if (r.st === 'done') {
          m.done.unshift({ key: `done-${Date.now()}-${r.id}`, id: r.id, title: r.title, path: r.path, date: r.done || today() });
          continue;
        }
        m.tasks.set(r.id, { key: r.id, id: r.id, title: r.title, path: r.path, urgent: r.urgent, due: r.due, waiting: '' });
        m.lanes[r.st].unshift(r.id);
      }
    }, null, `Đã thêm ${rows.length} task vào bảng.`);
  }

  /* ---------- bắt đầu ngày mới ---------- */
  wtCheckDay() {
    if (!this.model) return;
    const t0 = today();
    if (this.s.lastDay === t0) return;
    const m = this.model;
    const busy = m.today.length || m.eod.xong || m.eod.mai || oldDone(m.done, this.s.doneKeepDays).length;
    if (!this.s.lastDay || !busy) { this.s.lastDay = t0; this.plugin.saveSettings(); this.keep = null; return; }
    if (!this.keep) this.keep = new Set(m.today);
  }

  wtDrawNewDay(page) {
    const m = this.model;
    if (!this.s.lastDay || this.s.lastDay === today() || this.newDayLater || !this.keep) return;
    const sec = page.createEl('section', { cls: 'wt-banner wt-newday' });
    this.wtHeading(sec, { mark: '朝', text: 'Ngày mới', sub: `hôm trước là ${+this.s.lastDay.slice(8, 10)}/${+this.s.lastDay.slice(5, 7)}` }).addClass('is-sm');
    if (m.eod.mai) {
      const p = sec.createEl('p', { cls: 'wt-newday-tip' });
      p.createSpan({ text: 'Hôm qua bạn định làm đầu tiên: ' });
      this.wtRich(p.createEl('strong'), m.eod.mai);
    }
    if (m.today.length) {
      sec.createEl('p', { cls: 'wt-sub', text: 'Giữ lại việc nào trong Hôm nay? Bấm để bỏ chọn.' });
      const ul = sec.createEl('ul', { cls: 'wt-keep' });
      for (const k of m.today) {
        const t = m.tasks.get(k);
        if (!t) continue;
        const on = this.keep.has(k);
        const b = ul.createEl('li').createEl('button', { cls: 'wt-keep-item' + (on ? ' is-on' : ''), attr: { 'aria-pressed': String(on), type: 'button' } });
        wtIcon(b.createSpan({ cls: 'wt-bicon', attr: { 'aria-hidden': 'true' } }), on ? 'check-square' : 'square', 'check');
        this.wtRich(b.createSpan(), t.id ? `${t.id} ${t.title}` : t.title);
        b.onclick = () => { if (on) this.keep.delete(k); else this.keep.add(k); this.wtRender(); };
      }
    }
    const old = oldDone(m.done, this.s.doneKeepDays).length;
    const notes = [];
    if (m.eod.xong || m.eod.mai) notes.push('Ghi chú Cuối ngày hôm qua sẽ được lưu vào daily-log.md rồi xoá trống.');
    if (old) notes.push(`${old} việc xong quá ${this.s.doneKeepDays} ngày sẽ chuyển sang done-log.md.`);
    if (notes.length) sec.createEl('p', { cls: 'wt-sub', text: notes.join(' ') });
    const act = sec.createDiv({ cls: 'wt-banner-act' });
    wtLabelBtn(act, 'sunrise', 'Bắt đầu ngày', 'wt-btn wt-btn-primary', () => this.wtStartDay());
    wtLabelBtn(act, 'clock', 'Để sau', 'wt-btn wt-btn-quiet', () => { this.newDayLater = true; this.wtRender(); });
  }

  async wtStartDay() {
    const m = this.model;
    const prev = this.s.lastDay;
    const dir = dirOf(this.file.path);
    if (this.j) this.j.label('Đã bắt đầu ngày mới.');
    const eodLines = [];
    for (const [field, label] of EOD_FIELDS) if (m.eod[field]) eodLines.push(...fieldLines(label, m.eod[field], false));
    if (eodLines.length && prev) await this.plugin.appendLog(joinPath(dir, 'daily-log.md'), 'Nhật ký hằng ngày', `## ${prev}`, eodLines);
    const old = oldDone(m.done, this.s.doneKeepDays);
    await this.wtMoveOldDone(old, false);
    const keep = this.keep || new Set(m.today);
    const oldSet = new Set(old);
    const mid = String(m.eod.mai || '').match(/^(TASK-\d+)\b/i);
    const midKey = mid ? mid[1].toUpperCase() : '';
    let promote = null;
    await this.wtCommit((mm) => {
      mm.today = mm.today.filter((k) => keep.has(k));
      if (!mm.now.length && midKey && mm.today.includes(midKey) && mm.tasks.has(midKey)) {
        mm.now = [midKey];
        mm.today = mm.today.filter((k) => k !== midKey);
        for (const l of LANES) mm.lanes[l.key] = mm.lanes[l.key].filter((k) => k !== midKey);
        mm.lanes.doing.unshift(midKey);
        promote = midKey;
      }
      mm.eod = { xong: '', mai: '' };
      mm.done = mm.done.filter((d) => !oldSet.has(d));
    }, () => promote && this.wtSync(m.tasks.get(promote), { status: 'Doing' }));
    this.keep = null;
    this.s.lastDay = today();
    await this.plugin.saveSettings();
    this.wtRender();
  }

  /* Ghi việc đã xong cũ sang done-log.md, nhóm theo tháng. commit = true thì gỡ luôn khỏi task-manager.md. */
  async wtMoveOldDone(list, commit) {
    if (!list.length) return 0;
    const path = joinPath(dirOf(this.file.path), 'done-log.md');
    const byMonth = new Map();
    for (const d of [...list].sort((a, b) => a.date.localeCompare(b.date))) {
      const k = d.date.slice(0, 7);
      if (!byMonth.has(k)) byMonth.set(k, []);
      byMonth.get(k).push(doneLogLine(d));
    }
    for (const [k, lines] of byMonth) await this.plugin.appendLog(path, 'Việc đã xong', `## ${k}`, lines);
    if (commit) {
      const set = new Set(list);
      await this.wtCommit((mm) => { mm.done = mm.done.filter((d) => !set.has(d)); }, null, `Đã chuyển ${list.length} việc cũ sang done-log.md.`);
    }
    return list.length;
  }

  /* ---------- hẹn giờ tập trung (gắn với bước đang làm) ---------- */
  wtCurStep(key) {
    const inf = this.info.get(key);
    const st = inf && inf.steps.find((x) => !x.done);
    return st ? st.text : '';
  }

  wtStartTimer(key, mins, step) {
    this.timerAsk = null;
    this.s.focus = { key, mins, end: Date.now() + mins * 60000, start: Date.now(), step: step != null ? step : this.wtCurStep(key) };
    this.plugin.saveSettings();
    this.wtPaintStatus();
    this.wtRender();
  }

  wtStopTimer() {
    const f = this.s.focus;
    this.s.focus = null;
    this.plugin.saveSettings();
    this.wtPaintStatus();
    if (f && f.start) {
      const used = Math.round((Date.now() - f.start) / 60000);
      if (used >= 1) this.wtFocusLog(f.key, `⏱ ${used}/${f.mins} phút (dừng sớm)${f.step ? `: ${f.step}` : ''}`);
    }
    this.wtRender();
  }

  wtPaintStatus() {
    const el = this.plugin && this.plugin.timerStatus;
    if (!el || !el.setText) return;
    const f = this.s.focus;
    if (!f || !(f.end > Date.now())) { el.setText(''); return; }
    const sec = Math.ceil((f.end - Date.now()) / 1000);
    el.setText(`⏱ ${Math.floor(sec / 60)}:${pad(sec % 60)}`);
  }

  wtNotifyTimer(mins, t) {
    try {
      if (typeof Notification === 'undefined' || Notification.permission !== 'granted') return;
      const body = `Hết ${mins} phút tập trung${t && t.id ? ` cho ${t.id}` : ''}. Đứng dậy, uống nước, nghỉ 5 phút.`;
      new Notification('Washi Tasks', { body });
    } catch (err) { /* trình duyệt không cho thông báo */ }
  }

  /* Ghi một dòng vào Nhật ký của file task. */
  async wtFocusLog(key, line) {
    const t = this.model && this.model.tasks.get(key);
    const f = t && this.wtTaskFile(t);
    if (!f) return;
    try {
      if (this.j) await this.j.snap(f);
      await this.app.vault.process(f, (text) => applyLogEntry(text, line));
    } catch (err) {
      console.error('[washi-tasks]', err);
    }
  }

  wtDrawTimer(card, key) {
    const f = this.s.focus;
    if (f && f.key !== key) { this.s.focus = null; this.plugin.saveSettings(); }
    const box = card.createDiv({ cls: 'wt-timer' });
    const cur = this.s.focus;
    const src = (this.wtTaskFile(this.model.tasks.get(key)) || {}).path || null;
    if (cur && cur.end > Date.now()) {
      box.addClass('is-running');
      const ring = box.createDiv({ cls: 'wt-ring', attr: { role: 'timer', 'aria-label': `Hẹn giờ ${cur.mins} phút` } });
      ring.createSpan({ cls: 'wt-timer-left' });
      const note = box.createSpan({ cls: 'wt-timer-note' });
      if (cur.step) {
        note.createSpan({ text: `${cur.mins} phút cho: ` });
        this.wtRich(note.createSpan({ cls: 'wt-timer-step' }), cur.step, '', src);
      } else note.setText(`Tập trung ${cur.mins} phút. Chỉ làm việc này thôi.`);
      wtIconBtn(box, 'square', 'Dừng hẹn giờ', 'wt-ibtn-sm', () => this.wtStopTimer());
      this.wtPaintTimer(ring);
      return;
    }
    const ask = this.timerAsk && this.timerAsk.key === key ? this.timerAsk : null;
    if (ask) {
      box.addClass('is-ask');
      const q = box.createSpan({ cls: 'wt-timer-note' });
      if (ask.step) {
        q.createSpan({ text: `Hết ${ask.mins} phút. Xong bước ` });
        this.wtRich(q.createSpan({ cls: 'wt-timer-step' }), ask.step, '', src);
        q.createSpan({ text: ' chưa?' });
        wtLabelBtn(box, 'check', 'Xong bước này', 'wt-btn wt-btn-primary wt-timer-done', () => {
          const inf = this.info.get(key);
          const i = inf ? inf.steps.findIndex((x) => !x.done && x.text === ask.step) : -1;
          this.timerAsk = null;
          if (i >= 0) this.wtStepOp(key, { type: 'toggle', i }); else this.wtRender();
        });
      } else {
        q.setText(`Hết ${ask.mins} phút. Nghỉ 5 phút rồi làm tiếp nhé.`);
      }
      wtLabelBtn(box, 'timer', 'Làm tiếp 15 phút', 'wt-chip wt-timer-more', () => this.wtStartTimer(key, 15, ask.step));
      wtLabelBtn(box, 'coffee', 'Nghỉ đã', 'wt-chip wt-timer-rest', () => { this.timerAsk = null; this.wtRender(); });
      return;
    }
    const step = this.wtCurStep(key);
    box.createSpan({ cls: 'wt-timer-note', text: step ? 'Hẹn giờ cho bước đang làm' : 'Hẹn giờ tập trung' });
    for (const mins of [15, 25]) {
      wtLabelBtn(box, 'timer', `${mins} phút`, 'wt-chip wt-timer-start', () => this.wtStartTimer(key, mins));
    }
  }

  wtPaintTimer(ring) {
    const f = this.s.focus;
    if (!f || !ring) return;
    const left = Math.max(0, f.end - Date.now());
    const sec = Math.ceil(left / 1000);
    const el = ring.querySelector ? ring.querySelector('.wt-timer-left') : null;
    if (el) el.setText(`${Math.floor(sec / 60)}:${pad(sec % 60)}`);
    ring.style.setProperty('--wt-p', String(Math.min(1, Math.max(0, 1 - left / (f.mins * 60000)))));
  }

  wtAnnounce(text) {
    if (this.wtLiveEl && this.wtLiveEl.setText) this.wtLiveEl.setText(text || '');
  }

  wtSnoozeUntil(kind, now = Date.now()) {
    if (kind === 'hour') return now + 60 * 60 * 1000;
    const d = new Date(now);
    if (kind === 'evening') {
      const e = new Date(d.getFullYear(), d.getMonth(), d.getDate(), 20, 0, 0, 0).getTime();
      return e > now ? e : now + 60 * 60 * 1000;
    }
    return new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1, 9, 0, 0, 0).getTime();
  }

  async wtSnoozeDue(keys, until) {
    for (const key of keys) { this.s.dueSnooze[key] = until; delete this.s.dueNotified[key]; }
    await this.plugin.saveSettings();
  }

  /* Nhắc các task trễ hạn / đến hạn hôm nay một lần, có nút hoãn. */
  wtShowDueReminders() {
    const m = this.model;
    if (!m || !m.tasks) return [];
    const now = Date.now();
    const day = today();
    const items = [];
    for (const t of m.tasks.values()) {
      const n = this.wtDueOf(t);
      if (n == null || (n > 0)) continue;
      const until = +(this.s.dueSnooze && this.s.dueSnooze[t.key]) || 0;
      if (until > now) continue;
      if (!until && this.s.dueNotified && this.s.dueNotified[t.key] === day) continue;
      items.push(t);
    }
    if (!items.length) return [];
    if (this.s.dueNotified) for (const t of items) { this.s.dueNotified[t.key] = day; if (this.s.dueSnooze) delete this.s.dueSnooze[t.key]; }
    this.plugin.saveSettings().catch(() => {});
    const keys = items.map((t) => t.key);
    const text = `Nhắc hạn: ${items.map((t) => `${t.id || 'việc'} (${dueText(t.due).text})`).join(', ')}.`;
    try {
      if (typeof Notification !== 'undefined' && Notification.permission === 'granted') new Notification('Washi Tasks', { body: text });
    } catch (err) { /* trình duyệt không cho thông báo */ }
    const actions = [
      { label: 'Để sau 1 giờ', fn: () => this.wtSnoozeDue(keys, this.wtSnoozeUntil('hour')) },
      { label: 'Tối nay', fn: () => this.wtSnoozeDue(keys, this.wtSnoozeUntil('evening')) },
      { label: 'Mai', fn: () => this.wtSnoozeDue(keys, this.wtSnoozeUntil('tomorrow')) },
    ];
    wtNoticeAction(text, actions, 20000);
    return items;
  }

  wtTick() {
    const now = Date.now();
    if (!this.wtDueLast || now - this.wtDueLast >= 60000) {
      this.wtDueLast = now;
      if (this.model && !this.wtTyping()) this.wtShowDueReminders();
    }
    const f = this.s.focus;
    if (!f) return;
    if (f.end - Date.now() <= 0) {
      this.s.focus = null;
      this.plugin.saveSettings();
      this.wtPaintStatus();
      const t = this.model && this.model.tasks.get(f.key);
      this.timerAsk = t ? { key: f.key, mins: f.mins, step: f.step || '' } : null;
      this.wtFocusLog(f.key, `⏱ ${f.mins} phút${f.step ? `: ${f.step}` : ''}`);
      this.wtNotifyTimer(f.mins, t);
      const msg = `Hết ${f.mins} phút tập trung${t && t.id ? ` cho ${t.id}` : ''}. Đứng dậy, uống nước, nghỉ 5 phút.`;
      new Notice(msg, 12000);
      if (this.wtTyping()) this.pending = true; else this.wtRender();
      this.wtAnnounce(msg);
      return;
    }
    this.wtPaintStatus();
    if (this.contentEl.querySelectorAll) this.contentEl.querySelectorAll('.wt-ring').forEach((r) => this.wtPaintTimer(r));
  }

  /* ---------- chế độ tập trung ---------- */
  wtSetZen(on) {
    this.wtZen = !!on;
    this.showKeys = false;
    this.refocus = on ? '.wt-card-now' : null;
    this.wtRender();
  }

  wtDrawZen(page) {
    const m = this.model;
    const wrap = page.createDiv({ cls: 'wt-zen-wrap' });
    this.wtDrawNow(wrap);
    if (!m.now.length) {
      if (m.today.length) this.wtDrawToday(wrap);
      else wrap.createEl('p', { cls: 'wt-empty', text: 'Chưa có việc nào trong Hôm nay. Thoát tập trung để chọn việc.' });
    }
    const input = wrap.createEl('input', {
      type: 'text', cls: 'wt-input wt-zen-input',
      attr: { placeholder: 'Chợt nghĩ ra việc khác? Ghi vào Inbox rồi quay lại. Enter để lưu.' },
    });
    new LinkSuggest(this, input, 'inline');
    input.addEventListener('keydown', (e) => {
      if (e.isComposing) return;
      if (e.key === 'Escape' && !this.suggest) { e.preventDefault(); input.blur(); return; }
      if (e.key !== 'Enter') return;
      e.preventDefault();
      const v = input.value.trim();
      if (!v) return;
      this.refocus = '.wt-zen-input';
      this.wtCommit((mm) => mm.inbox.unshift(v.replace(/\s*\n\s*/g, ' ')));
      new Notice('Đã ghi vào Inbox.', 2000);
    });
    wrap.createEl('p', { cls: 'wt-hint', text: 'Chỉ một việc. Nhấn f hoặc Esc để quay lại bảng đầy đủ.' });
  }

  /* ---------- nhắc hạn nhẹ ---------- */
  wtDueOf(t) {
    if (!t || !t.due || laneOf(this.model, t.key) === 'blocked') return null;
    const iso = fromShort(t.due);
    return iso ? daysFromToday(iso) : null;
  }

  wtDueCls(t) {
    const n = this.wtDueOf(t);
    return n == null ? '' : n < 0 ? ' has-due-late' : n === 0 ? ' has-due-today' : '';
  }

  wtDrawNudge(head) {
    const m = this.model;
    if (!m) return;
    let late = 0;
    let now = 0;
    for (const t of m.tasks.values()) {
      const n = this.wtDueOf(t);
      if (n == null) continue;
      if (n < 0) late++;
      else if (n === 0) now++;
    }
    if (!late && !now) return;
    const parts = [];
    if (late) parts.push(`${late} việc trễ hạn`);
    if (now) parts.push(`${now} việc hạn hôm nay`);
    const p = head.createEl('p', { cls: 'wt-nudge' });
    p.createSpan({ cls: 'wt-nudge-dot', attr: { 'aria-hidden': 'true' } });
    p.createSpan({ text: parts.join(' · ') });
    const go = p.createEl('button', { cls: 'wt-chip wt-nudge-go', text: 'xem' });
    go.onclick = () => this.wtOpenDueList();
  }

  /* ---------- phím tắt ---------- */
  wtKey(e) {
    if (e.isComposing || e.defaultPrevented) return;
    const a = document.activeElement;
    if (a && (/^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName) || a.isContentEditable)) return;
    if (this.detail || !this.model) return;
    const mod = e.ctrlKey || e.metaKey;
    if (mod && !e.shiftKey && !e.altKey && String(e.key).toLowerCase() === 'k') {
      e.preventDefault();
      this.wtOpenSearch();
      return;
    }
    if (mod && !e.shiftKey && !e.altKey && String(e.key).toLowerCase() === 'z') {
      e.preventDefault();
      if (this.j) this.j.undo();
      return;
    }
    if (mod && e.shiftKey && !e.altKey && String(e.key).toLowerCase() === 'z') {
      e.preventDefault();
      if (this.j) this.j.redo();
      return;
    }
    const cards = Array.from(this.contentEl.querySelectorAll('.wt-card[data-key]')).filter((c) => !c.hidden);
    const cur = a && a.closest ? a.closest('.wt-card[data-key]') : null;
    const key = cur ? cur.dataset.key : null;
    if (e.altKey && (e.key === 'ArrowUp' || e.key === 'ArrowDown')) {
      e.preventDefault();
      if (!key || !this.model.tasks.has(key)) return;
      const lane = laneOf(this.model, key);
      const i = LANES.findIndex((l) => l.key === lane);
      const to = LANES[i + (e.key === 'ArrowDown' ? 1 : -1)];
      if (i < 0 || !to) return;
      this.refocus = `.wt-card[data-key="${key}"]`;
      this.wtMove(key, this.wtFromOf(key), to.key, 0);
      return;
    }
    if (mod || e.altKey) return;
    const go = (d) => {
      if (!cards.length) return;
      let i = cards.indexOf(cur);
      i = i < 0 ? (d > 0 ? 0 : cards.length - 1) : Math.max(0, Math.min(cards.length - 1, i + d));
      cards[i].focus();
    };
    const k = e.key;
    let done = true;
    if (k === 'j' || k === 'ArrowDown') go(1);
    else if (k === 'k' || k === 'ArrowUp') go(-1);
    else if (k === 'i') { const el = this.contentEl.querySelector('.wt-inbox-input'); if (el) el.focus(); }
    else if (k === 'a') this.wtOpenNewTask();
    else if (k === 'f') this.wtSetZen(!this.wtZen);
    else if (k === 'u') { if (this.j) this.j.undo(); }
    else if (k === '?') { this.showKeys = !this.showKeys; this.wtRender(); }
    else if (k === 'Escape' && this.showKeys) { this.showKeys = false; this.wtRender(); }
    else if (k === 'Escape' && this.wtZen) this.wtSetZen(false);
    else if (k === 'd') this.wtOpenEod();
    else if (k === 'Escape' && cur) cur.blur();
    else if (key && this.model.tasks.has(key)) {
      const t = this.model.tasks.get(key);
      const from = this.wtFromOf(key);
      this.refocus = `.wt-card[data-key="${key}"]`;
      if ((k === 'Enter' && a === cur) || k === 'o') { this.refocus = null; this.wtOpenDetail(t); }
      else if (k === 'x') { this.refocus = null; this.wtComplete(key, cur); }
      else if (k === 'n') this.wtMove(key, from, 'now');
      else if (k === 't') {
        if (this.model.today.includes(key)) this.wtCommit((mm) => { mm.today = mm.today.filter((x) => x !== key); }, null, `Đã bỏ ${t.id || 'việc'} khỏi Hôm nay.`);
        else this.wtMove(key, from, 'today');
      } else if (k === 'b') this.wtMove(key, from, 'blocked', 0);
      else if (k === 'g') this.wtEdit(key, { urgent: !t.urgent });
      else if (k === 'e') { this.refocus = null; this.editReq = { key, field: 'title' }; this.wtRender(); }
      else { done = false; this.refocus = null; }
    } else done = false;
    if (done) e.preventDefault();
  }

  wtDrawKeys(anchor) {
    const sec = anchor.createDiv({ cls: 'wt-keys wt-pop', attr: { role: 'dialog', 'aria-label': 'Phím tắt' } });
    const h = this.wtHeading(sec, { text: 'Phím tắt' });
    h.addClass('is-sm');
    wtIconBtn(h, 'x', 'Đóng (Esc)', 'wt-ibtn-sm wt-pop-close', () => { this.showKeys = false; this.wtRender(); });
    const dl = sec.createEl('dl');
    const rows = [
      [['j', 'k'], 'chọn việc kế tiếp, việc trước đó'], [['Enter'], 'xem chi tiết việc đang chọn'], [['x'], 'đóng dấu xong'],
      [['Alt', '↑', '↓'], 'chuyển việc đang chọn sang làn kế cận'],
      [['i'], 'ghi vào Inbox'], [['u', 'Ctrl+Z'], 'hoàn tác thao tác vừa rồi'], [['Mod+K'], 'tìm kiếm toàn cục'], [['f'], 'bật hoặc tắt chế độ tập trung'],
      [['d'], 'kết thúc ngày'], [['?'], 'xem hoặc ẩn bảng phím tắt'],
    ];
    for (const [keys, what] of rows) {
      const row = dl.createDiv({ cls: 'wt-keys-row' });
      const dt = row.createEl('dt');
      keys.forEach((x, i) => { if (i) dt.createSpan({ text: ' ' }); dt.createEl('kbd', { text: x }); });
      row.createEl('dd', { text: what });
    }
  }

  /* ---------- các bước trên thẻ Làm ngay ---------- */
  wtDrawSteps(card, key, info) {
    const tf = this.wtTaskFile(this.model.tasks.get(key));
    const src = tf ? tf.path : null;
    const steps = (info && info.steps) || [];
    const n = steps.length;
    const done = steps.filter((x) => x.done).length;
    const box = card.createDiv({ cls: 'wt-stepbox' });
    if (n) {
      const pr = box.createDiv({
        cls: 'wt-progress',
        attr: { role: 'progressbar', 'aria-label': 'Tiến độ các bước', 'aria-valuemin': '0', 'aria-valuemax': String(n), 'aria-valuenow': String(done) },
      });
      const bar = pr.createDiv({ cls: 'wt-bar' });
      bar.createSpan().style.width = `${Math.round((done / n) * 100)}%`;
      pr.createSpan({ cls: 'wt-count', text: `${done}/${n}` });
      const cur = steps.findIndex((x) => !x.done);
      const ul = box.createEl('ul', { cls: 'wt-steps' });
      steps.forEach((st, i) => {
        const li = ul.createEl('li', { cls: 'wt-step' + (st.done ? ' is-done' : '') + (i === cur ? ' is-current' : '') });
        const c = li.createEl('button', {
          cls: 'wt-step-check',
          text: st.done ? '✓' : '',
          attr: { 'aria-label': st.done ? `Bỏ tick: ${st.text}` : `Tick xong: ${st.text}`, 'aria-pressed': String(st.done) },
        });
        c.onclick = () => this.wtStepOp(key, { type: 'toggle', i });
        const sp = li.createSpan({ cls: 'wt-title', attr: { tabindex: '0', role: 'button', title: 'Bấm để sửa. Xoá hết chữ để bỏ bước này.' } });
        this.wtRich(sp, st.text, '', src);
        const edit = () => this.wtInline(sp, st.text, (v) => this.wtStepOp(key, { type: 'rename', i, text: v }), { allowEmpty: true, suggest: 'inline', src });
        sp.onclick = edit;
        sp.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); edit(); } });
      });
      if (info) wtSortSteps(ul, `board:${key}`, (from, to) => this.wtStepOp(key, { type: 'move', i: from, to }));
    }
    if (this.askDone === key) {
      const ask = box.createDiv({ cls: 'wt-ask' });
      ask.createSpan({ text: 'Xong hết các bước. Đóng dấu xong task này?' });
      const yes = ask.createEl('button', { cls: 'wt-btn wt-btn-primary', text: 'Đóng dấu xong' });
      yes.onclick = () => this.wtComplete(key, card);
      const no = ask.createEl('button', { cls: 'wt-btn wt-btn-quiet', text: 'Chưa' });
      no.onclick = () => { this.askDone = null; this.wtRender(); };
    }
    if (!info) return; // chưa có file task thì không ghi bước được
    if (this.addingStep === key) {
      const input = box.createEl('input', {
        type: 'text', cls: 'wt-input wt-step-new',
        attr: { placeholder: 'Bước mới, nhấn Enter. Gõ [[ để chèn link note.', 'aria-label': 'Thêm bước' },
      });
      new LinkSuggest(this, input, 'inline', src);
      input.addEventListener('keydown', (e) => {
        if (e.isComposing) return;
        if (e.key === 'Enter') {
          e.preventDefault();
          const v = input.value.trim();
          if (v) { this.refocus = '.wt-step-new'; this.wtStepOp(key, { type: 'add', text: v }); }
        } else if (e.key === 'Escape') {
          this.addingStep = null;
          this.wtRender();
        }
      });
      input.addEventListener('blur', () => {
        setTimeout(() => {
          if (this.addingStep === key && !input.value.trim() && !this.wtTyping()) { this.addingStep = null; this.wtRender(); }
        }, 150);
      });
    } else {
      const tools = box.createDiv({ cls: 'wt-step-tools' });
      const b = tools.createEl('button', { cls: 'wt-btn wt-btn-quiet wt-step-add', text: n ? '+ Thêm bước' : '+ Chia thành các bước nhỏ' });
      b.onclick = () => { this.addingStep = key; this.refocus = '.wt-step-new'; this.wtRender(); };
      wtLabelBtn(tools, 'footprints', 'Bí? Bước nhỏ nhất', 'wt-btn wt-btn-quiet wt-step-tiny',
        () => this.wtAskTiny((v) => this.wtStepOp(key, { type: 'first', text: v })));
    }
  }

  async wtStepOp(key, op) {
    const f = this.wtTaskFile(this.model.tasks.get(key));
    if (!f) { new Notice('Không tìm thấy file task để ghi bước.'); return; }
    let out = null;
    try {
      if (this.j) await this.j.snap(f);
      await this.app.vault.process(f, (text) => (out = applyStep(text, op)));
    } catch (err) {
      console.error('[washi-tasks]', err);
      new Notice(`Không ghi được bước: ${err.message}`);
      return;
    }
    const inf = this.info.get(key);
    if (inf && out != null) inf.steps = stepSection(out.split('\n')).items;
    if (op.type === 'toggle') this.askDone = inf && inf.steps.length && inf.steps.every((x) => x.done) ? key : null;
    this.pending = false;
    this.wtRender();
  }

  wtDrawToday(parent) {
    const m = this.model;
    const sec = parent.createEl('section', { cls: 'wt-sec wt-today' });
    this.wtHeading(sec, { mark: '日', text: 'Hôm nay', count: `${m.today.length}/${TODAY_LIMIT}` });
    const zone = sec.createEl('ul', { cls: 'wt-zone wt-list' });
    this.wtDropZone(zone, 'today');
    if (!m.today.length) zone.createEl('li', { cls: 'wt-empty wt-placeholder', text: 'Kéo tối đa 3 việc vào đây.' });
    for (const k of m.today) this.wtDrawCard(zone, k, 'today');
  }

  wtFilterOptions() {
    const active = this.model ? this.model.tasks : null;
    const tags = [];
    const types = [];
    const domains = [];
    for (const [key, inf] of this.info.entries()) {
      if (active && !active.has(key)) continue;
      if (!inf) continue;
      for (const tag of inf.tags || []) {
        const v = String(tag == null ? '' : tag).replace(/^#+/, '').trim();
        if (v) tags.push(v);
      }
      const type = String(inf.type == null ? '' : inf.type).trim();
      if (type) types.push(type);
      const domain = wtNormDomain(inf.domain);
      if (domain) domains.push(domain);
    }
    return { tags: wtUniqSorted(tags), types: wtUniqSorted(types), domains: wtUniqSorted(domains) };
  }

  wtFilterSelect(bar, cls, label, values, current, aria) {
    const sel = bar.createEl('select', { cls: `wt-input ${cls}`, attr: { 'aria-label': aria } });
    const cur = String(current == null ? '' : current);
    const opts = values.slice();
    if (cur && !opts.includes(cur)) opts.push(cur);
    sel.createEl('option', { value: '', text: label });
    for (const v of opts) sel.createEl('option', { value: v, text: v });
    sel.value = cur;
    for (const o of sel.children) if (o.tag === 'option' && o.value === cur) o.selected = true;
    return sel;
  }

  wtDrawBacklog(page) {
    const m = this.model;
    const sec = page.createEl('section', { cls: 'wt-backlog' });
    const total = LANES.reduce((n, l) => n + m.lanes[l.key].length, 0);
    this.wtHeading(sec, { mark: '帳', text: 'Backlog', count: String(total), region: true });
    const bar = sec.createDiv({ cls: 'wt-filter-bar' });
    const filter = bar.createEl('input', {
      type: 'search', cls: 'wt-input wt-backlog-filter', value: this.wtBacklogQuery,
      attr: { placeholder: 'Lọc nhanh trong Backlog…', 'aria-label': 'Lọc nhanh trong Backlog', autocomplete: 'off', spellcheck: 'false' },
    });
    const opts = this.wtFilterOptions();
    const tagSel = this.wtFilterSelect(bar, 'wt-filter-tag', 'Mọi tag', opts.tags, this.wtFilterTag, 'Lọc theo tag');
    const typeSel = this.wtFilterSelect(bar, 'wt-filter-type', 'Mọi loại', opts.types, this.wtFilterType, 'Lọc theo loại');
    const domSel = this.wtFilterSelect(bar, 'wt-filter-domain', 'Mọi domain', opts.domains, this.wtFilterDomain, 'Lọc theo domain');
    const clear = bar.createEl('button', { cls: 'wt-chip wt-filter-clear', text: 'Xoá lọc', attr: { type: 'button' } });
    const summary = bar.createDiv({ cls: 'wt-filter-summary', attr: { 'aria-live': 'polite' } });
    summary.hidden = true;
    filter.addEventListener('input', () => { this.wtBacklogQuery = filter.value; this.wtFilterBacklog(sec); });
    filter.addEventListener('keydown', (e) => {
      if (e.isComposing) return;
      if (e.key === 'Escape' && filter.value) {
        e.preventDefault();
        e.stopPropagation();
        filter.value = '';
        this.wtBacklogQuery = '';
        this.wtFilterBacklog(sec);
      }
    });
    tagSel.addEventListener('change', () => { this.wtFilterTag = tagSel.value; this.wtFilterBacklog(sec); });
    typeSel.addEventListener('change', () => { this.wtFilterType = typeSel.value; this.wtFilterBacklog(sec); });
    domSel.addEventListener('change', () => { this.wtFilterDomain = domSel.value; this.wtFilterBacklog(sec); });
    clear.onclick = () => {
      this.wtBacklogQuery = '';
      this.wtFilterTag = '';
      this.wtFilterType = '';
      this.wtFilterDomain = '';
      filter.value = '';
      tagSel.value = '';
      typeSel.value = '';
      domSel.value = '';
      this.wtFilterBacklog(sec);
    };
    const lanes = sec.createDiv({ cls: 'wt-lanes' });
    for (const l of LANES) {
      const col = lanes.createDiv({ cls: `wt-lane is-${l.key}` });
      col.dataset.lane = l.key;
      const h = col.createDiv({ cls: 'wt-lane-head' });
      h.createEl('h3', { cls: 'wt-lane-title', text: l.label });
      h.createSpan({ cls: 'wt-count', text: String(m.lanes[l.key].length) });
      const ul = col.createEl('ul', { cls: 'wt-zone wt-list' });
      this.wtDropZone(ul, l.key);
      ul.createEl('li', { cls: 'wt-empty wt-placeholder wt-lane-empty' });
      for (const k of m.lanes[l.key]) this.wtDrawCard(ul, k, l.key);
      if (m.lanes[l.key].length > BACKLOG_LIMIT) {
        const moreLi = ul.createEl('li', { cls: 'wt-lane-more-li' });
        const more = moreLi.createEl('button', {
          cls: 'wt-lane-more', text: '', attr: { type: 'button', 'aria-expanded': 'false' },
        });
        more.onclick = () => {
          if (this.wtLaneExpanded.has(l.key)) this.wtLaneExpanded.delete(l.key);
          else this.wtLaneExpanded.add(l.key);
          this.wtFilterBacklog(sec);
        };
      }
      if (l.key === 'todo') this.wtDrawAdd(col);
    }
    this.wtFilterBacklog(sec);
  }

  wtFilterBacklog(sec) {
    const q = foldVi(String(this.wtBacklogQuery || '').trim());
    const tag = foldVi(String(this.wtFilterTag || '').trim().replace(/^#+/, ''));
    const type = foldVi(String(this.wtFilterType || '').trim());
    const domain = foldVi(wtNormDomain(this.wtFilterDomain));
    const active = !!(q || tag || type || domain);
    const hitOf = (key) => {
      const t = this.model && this.model.tasks.get(key);
      if (!t) return false;
      if (q && !foldVi(`${t.id || ''} ${t.title || ''}`).includes(q)) return false;
      const inf = this.info.get(key) || {};
      if (tag) {
        const tags = (inf.tags || []).map((x) => foldVi(String(x == null ? '' : x).replace(/^#+/, '')));
        if (!tags.includes(tag)) return false;
      }
      if (type && foldVi(String(inf.type == null ? '' : inf.type).trim()) !== type) return false;
      if (domain && foldVi(wtNormDomain(inf.domain)) !== domain) return false;
      return true;
    };
    let total = 0;
    let matched = 0;
    for (const card of this.contentEl.querySelectorAll('.wt-card[data-key]')) {
      total++;
      const hit = active ? hitOf(card.dataset.key) : true;
      if (hit) matched++;
      card.hidden = !hit;
    }
    const summary = sec.querySelector('.wt-filter-summary');
    if (summary) {
      summary.hidden = !active;
      summary.setText(active ? (matched ? `Đang lọc: ${matched}/${total} việc` : 'Không có việc nào khớp bộ lọc.') : '');
    }
    for (const item of this.contentEl.querySelectorAll('.wt-inbox-item')) {
      if (!q) { item.hidden = false; continue; }
      const title = item.querySelector ? item.querySelector('.wt-title') : null;
      const src = title || item;
      const txt = typeof src.textAll === 'function' ? src.textAll() : (src.textContent || '');
      item.hidden = !foldVi(txt).includes(q);
    }
    let backlogTotal = 0;
    let backlogMatched = 0;
    for (const col of sec.querySelectorAll('.wt-lane')) {
      const cards = col.querySelectorAll('.wt-card');
      const expanded = this.wtLaneExpanded.has(col.dataset.lane);
      let shown = 0;
      let laneMatched = 0;
      for (let i = 0; i < cards.length; i++) {
        const card = cards[i];
        if (active) {
          const hit = hitOf(card.dataset.key);
          card.hidden = !hit;
          if (hit) { shown++; laneMatched++; }
        } else {
          card.hidden = !expanded && i >= BACKLOG_LIMIT;
          if (!card.hidden) shown++;
          laneMatched++;
        }
      }
      backlogTotal += cards.length;
      backlogMatched += laneMatched;
      const count = col.querySelector('.wt-count');
      if (count) {
        if (active) count.setText(cards.length ? `${shown}/${cards.length}` : String(cards.length));
        else if (cards.length > BACKLOG_LIMIT && !expanded) count.setText(`${BACKLOG_LIMIT}/${cards.length}`);
        else count.setText(String(cards.length));
      }
      const more = col.querySelector('.wt-lane-more');
      if (more) {
        const showMore = !active && cards.length > BACKLOG_LIMIT;
        more.hidden = !showMore;
        if (showMore) {
          more.setText(expanded ? 'Thu gọn' : `Hiện thêm ${cards.length - BACKLOG_LIMIT} việc`);
          more.setAttr('aria-expanded', String(expanded));
        }
      }
      const empty = col.querySelector('.wt-lane-empty');
      if (empty) {
        empty.hidden = shown > 0;
        const hint = col.dataset.lane === 'doing' ? 'Kéo việc đang dở dang vào đây.'
          : col.dataset.lane === 'todo' ? 'Kéo việc chờ tới lượt vào đây.'
            : 'Không có gì bị chặn.';
        empty.setText(active && cards.length ? 'Không có việc khớp.' : (cards.length ? '' : hint));
      }
    }
    const head = sec.querySelector('.wt-gh .wt-count');
    if (head) head.setText(active ? `${backlogMatched}/${backlogTotal}` : String(backlogTotal));
  }

  wtDrawAdd(col) {
    if (!this.addingTask) {
      const b = col.createEl('button', { cls: 'wt-btn wt-btn-quiet wt-newtask-open', text: '+ Thêm task' });
      b.onclick = () => { this.addingTask = true; this.refocus = '.wt-newtask'; this.wtRender(); };
      return;
    }
    const input = col.createEl('input', {
      type: 'text', cls: 'wt-input wt-newtask',
      attr: { placeholder: 'Tên task mới, nhấn Enter', 'aria-label': 'Tên task mới' },
    });
    input.addEventListener('keydown', (e) => {
      if (e.isComposing) return;
      if (e.key === 'Enter') {
        e.preventDefault();
        const v = input.value.trim();
        if (v) { this.refocus = '.wt-newtask'; this.wtNewTask(v); }
      } else if (e.key === 'Escape') {
        this.addingTask = false;
        this.wtRender();
      }
    });
    input.addEventListener('blur', () => {
      setTimeout(() => {
        if (!this.addingTask || !this.contentEl.contains(input)) return;
        if (!input.value.trim() && this.addingTask && !this.wtTyping()) { this.addingTask = false; this.wtRender(); }
      }, 150);
    });
  }

  wtDrawCard(zone, key, from) {
    const m = this.model;
    const t = m.tasks.get(key);
    if (!t) return;
    const li = zone.createEl('li', { cls: 'wt-card wt-row' + this.wtDueCls(t) + (this.wtDropLanding && this.wtDropLanding.key === key ? ' is-drop-landing' : ''), attr: { tabindex: '0' } });
    li.dataset.key = key;
    if (from !== 'today' && m.today.includes(key)) li.addClass('is-today');
    if (from !== 'now' && m.now.includes(key)) li.addClass('is-now');
    this.wtDraggable(li, key, from);
    const c = li.createEl('button', { cls: 'wt-check', attr: { 'aria-label': `Đóng dấu xong ${t.id || t.title}` } });
    c.onclick = () => this.wtComplete(key, li);
    const main = li.createDiv({ cls: 'wt-row-main' });
    const p = main.createEl('p', { cls: 'wt-row-title' });
    this.wtDrawId(p, t);
    this.wtDrawTitle(p, t);
    this.wtDrawChips(main, t, from);
    const move = li.createEl('button', { cls: 'wt-chip wt-lane-move', text: 'Chuyển làn', attr: { type: 'button', 'aria-label': `Chuyển ${t.id || t.title} sang làn kế cận` } });
    move.dataset.key = key;
    move.onclick = (e) => { e.stopPropagation(); this.wtMoveLaneNext(key); };
    const more = li.createEl('button', { cls: 'wt-more', text: '⋯', attr: { 'aria-label': 'Thao tác khác' } });
    more.onclick = (e) => this.wtMenu(e, key, from);
    li.addEventListener('contextmenu', (e) => { e.preventDefault(); this.wtMenu(e, key, from); });
  }

  wtDrawId(parent, t) {
    if (!t.id) return;
    const a = parent.createEl('a', { cls: 'wt-id', text: t.id, href: '#', attr: { title: 'Xem chi tiết task' } });
    a.onclick = (e) => { e.preventDefault(); e.stopPropagation(); this.wtOpenDetail(t); };
  }

  wtDrawTitle(parent, t) {
    const s = parent.createSpan({ cls: 'wt-title', attr: { tabindex: '0', role: 'button', title: 'Bấm để sửa tên' } });
    if (t.title) this.wtRich(s, t.title); else s.createSpan({ text: 'Chưa có tên' });
    s.dataset.edit = 'title';
    const edit = () => this.wtInline(s, t.title, (v) => this.wtEdit(t.key, { title: v }));
    s.onclick = edit;
    s.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); edit(); } });
  }

  wtDrawChips(parent, t, from) {
    const meta = parent.createDiv({ cls: 'wt-meta' });
    if (t.urgent) meta.createSpan({ cls: 'wt-urgent', text: 'gấp' });
    const req = this.editReq && this.editReq.key === t.key ? this.editReq.field : '';
    if (laneOf(this.model, t.key) !== 'blocked' && (t.due || req === 'due')) {
      const dt = dueText(t.due) || { text: 'đặt hạn' };
      const b = meta.createEl('button', { cls: 'wt-chip wt-due' + (dt.late ? ' is-late' : ''), text: dt.text, attr: { title: 'Bấm để đổi hạn' } });
      b.dataset.edit = 'due';
      b.onclick = () => this.wtInline(b, t.due, (v) => this.wtEdit(t.key, { due: v }), { type: 'date', allowEmpty: true });
    }
    const tinf = this.info.get(t.key);
    if (from !== 'now' && tinf && tinf.steps.length) meta.createSpan({ cls: 'wt-stepcount', text: `${tinf.steps.filter((x) => x.done).length}/${tinf.steps.length} bước` });
    if (!meta.childElementCount) meta.remove();
  }

  /* Sửa tại chỗ: thay phần tử bằng ô nhập. Enter/blur lưu, Esc huỷ. */
  wtInline(el, value, onSave, opts = {}) {
    const input = createEl('input', {
      type: opts.type || 'text',
      cls: 'wt-input wt-inline',
      value: value || '',
      attr: opts.placeholder ? { placeholder: opts.placeholder } : {},
    });
    el.replaceWith(input);
    if (opts.suggest) new LinkSuggest(this, input, opts.suggest, opts.src);
    if (opts.attach) opts.attach(input, () => finish(true));
    input.focus();
    if (opts.type !== 'date') input.select();
    let done = false;
    const finish = (save) => {
      if (done) return;
      done = true;
      const v = input.value.trim();
      if (save && v !== (value || '') && (v || opts.allowEmpty)) onSave(v);
      else if (opts.onCancel) opts.onCancel();
      else this.wtRender();
    };
    input.wtCancel = () => finish(false);
    wtModSave(input, () => finish(true));
    input.addEventListener('keydown', (e) => {
      if (e.isComposing || e.wtDone) return;
      if (e.key === 'Enter') { e.preventDefault(); finish(true); }
      else if (e.key === 'Escape') { e.preventDefault(); finish(false); }
    });
    input.addEventListener('blur', () => finish(true));
  }

  wtMenu(e, key, from) {
    const m = this.model;
    const t = m.tasks.get(key);
    if (!t) return;
    const menu = new Menu();
    const add = (title, icon, fn) => menu.addItem((i) => i.setTitle(title).setIcon(icon).onClick(fn));
    add('Xem chi tiết', 'panel-top-open', () => this.wtOpenDetail(t));
    add('Nhân bản task', 'copy', () => this.wtDuplicate(key));
    if (!m.now.includes(key)) add('Làm ngay', 'play', () => this.wtMove(key, from, 'now'));
    if (m.today.includes(key)) add('Bỏ khỏi Hôm nay', 'sun-dim', () => this.wtCommit((mm) => { mm.today = mm.today.filter((k) => k !== key); }, null, `Đã bỏ ${t.id || 'việc'} khỏi Hôm nay.`));
    else if (!m.now.includes(key)) add('Thêm vào Hôm nay', 'sun', () => this.wtMove(key, from, 'today'));
    menu.addSeparator();
    const lane = laneOf(m, key);
    for (const l of LANES) if (l.key !== lane) add(`Chuyển sang ${l.label}`, 'arrow-right', () => this.wtMove(key, from, l.key, 0));
    menu.addSeparator();
    add(t.urgent ? 'Bỏ đánh dấu gấp' : 'Đánh dấu gấp', 'flame', () => this.wtEdit(key, { urgent: !t.urgent }));
    if (lane !== 'blocked') add(t.due ? 'Đổi hạn' : 'Đặt hạn', 'calendar', () => { this.editReq = { key, field: 'due' }; this.wtRender(); });
    add('Sửa tên', 'pencil', () => { this.editReq = { key, field: 'title' }; this.wtRender(); });
    if (t.id) add('Mở file task', 'file-text', () => this.wtOpenTask(t));
    menu.addSeparator();
    add('Đóng dấu xong', 'stamp', () => this.wtComplete(key));
    add('Gỡ khỏi bảng (giữ file)', 'x', () => this.wtCommit((mm) => { removeEverywhere(mm, key); mm.tasks.delete(key); }, null, `Đã gỡ ${t.id || 'việc'} khỏi bảng.`));
    menu.showAtMouseEvent(e);
  }

  wtDrawInbox(parent) {
    const m = this.model;
    const sec = parent.createEl('section', { cls: 'wt-inbox' });
    this.wtHeading(sec, { mark: '箱', text: 'Inbox', count: m.inbox.length ? String(m.inbox.length) : null });
    sec.createEl('p', { cls: 'wt-sub', text: 'Ghi ra cho khỏi quên, phân loại sau.' });
    const input = sec.createEl('textarea', {
      cls: 'wt-input wt-inbox-input',
      attr: { rows: '2', placeholder: 'Đang nghĩ gì? Gõ [[ để chèn link note. Enter để lưu.', 'aria-label': 'Ghi nhanh vào Inbox' },
    });
    new LinkSuggest(this, input, 'inline');
    const addInbox = () => {
      const v = input.value.trim();
      if (!v) return;
      this.refocus = '.wt-inbox-input';
      this.wtCommit((mm) => mm.inbox.unshift(v.replace(/\s*\n\s*/g, ' ')));
    };
    wtModSave(input, addInbox);
    input.addEventListener('keydown', (e) => {
      if (e.isComposing || e.wtDone || e.key !== 'Enter' || e.shiftKey) return;
      e.preventDefault();
      addInbox();
    });
    if (!m.inbox.length) {
      sec.createEl('p', { cls: 'wt-empty', text: 'Mẹo: #tag gắn thẻ, !P1 ưu tiên, @mai hoặc @YYYY-MM-DD đặt hạn — tự tách khi bấm "thành task".' });
      return;
    }
    const ul = sec.createEl('ul', { cls: 'wt-inbox-list' });
    m.inbox.forEach((text, i) => {
      const li = ul.createEl('li', { cls: 'wt-inbox-item' });
      const s = li.createSpan({ cls: 'wt-title', attr: { tabindex: '0', role: 'button', title: 'Bấm để sửa' } });
      this.wtLinks(s, text, '');
      const edit = () => this.wtInline(s, text, (v) => this.wtCommit((mm) => {
        if (v) mm.inbox[i] = v; else mm.inbox.splice(i, 1);
      }), { allowEmpty: true, suggest: 'inline' });
      s.onclick = edit;
      s.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); edit(); } });
      const act = li.createDiv({ cls: 'wt-inbox-act' });
      const toTask = act.createEl('button', { cls: 'wt-chip', text: 'thành task' });
      toTask.onclick = () => this.wtNewTask(text, i);
      const del = act.createEl('button', { cls: 'wt-chip', text: 'xoá' });
      del.onclick = () => this.wtCommit((mm) => { mm.inbox.splice(i, 1); }, null, 'Đã xoá một ghi chú Inbox.');
    });
  }

  /* Enter xuống dòng. Ctrl/Cmd+Enter hoặc rời ô thì lưu. */
  wtDrawFields(sec, fields, bucket) {
    for (const [field, label] of fields) {
      const row = sec.createEl('label', { cls: 'wt-field' });
      row.createSpan({ cls: 'wt-field-label', text: label });
      const input = row.createEl('textarea', { cls: 'wt-input wt-field-input', attr: { rows: '1', spellcheck: 'false', 'aria-label': label } });
      input.value = this.model[bucket][field] || '';
      wtAutoGrow(input);
      const save = () => {
        const v = normMulti(input.value);
        if (v !== (this.model[bucket][field] || '')) this.wtCommit((mm) => { mm[bucket][field] = v; });
      };
      wtModSave(input, () => { save(); input.blur(); });
      input.addEventListener('blur', save);
    }
  }

  /* ---------- Review tuần (gập) ---------- */
  wtDrawRef(page) {
    const det = page.createEl('details', { cls: 'wt-fold wt-week' });
    const sum = det.createEl('summary', { cls: 'wt-gh is-fold' });
    sum.createSpan({ cls: 'wt-gh-mark', text: '週', attr: { 'aria-hidden': 'true' } });
    sum.createSpan({ cls: 'wt-gh-title', text: 'Review tuần' });
    sum.createSpan({ cls: 'wt-gh-sub', text: weekLabel() });
    this.wtDrawFields(det, WEEK_FIELDS, 'week');
  }

  /* Vẽ một dòng markdown: định dạng, link (mở note / trình duyệt) và @tên. */
  wtLinks(el, raw, plainCls = '') { this.wtRich(el, raw, plainCls); }

  wtRich(el, raw, plainCls = '', base = null) { this.wtRichNodes(el, parseInline(raw), plainCls, base); }

  wtRichNodes(el, nodes, plainCls, base) {
    const guard = (a, fn) => {
      a.onclick = (e) => { e.preventDefault(); e.stopPropagation(); fn(); };
      a.addEventListener('keydown', (e) => e.stopPropagation());
    };
    for (const n of nodes) {
      if (n.k === 'text') el.createSpan({ cls: plainCls, text: n.v });
      else if (n.k === 'code') el.createEl('code', { cls: 'wt-code', text: n.v });
      else if (n.k === 'at') {
        const a = el.createEl('a', { cls: 'wt-mention', text: `@${n.v}`, href: '#', attr: { title: `Mở note ${n.v} hoặc tìm @${n.v}` } });
        guard(a, () => this.wtMention(n.v));
      } else if (n.k === 'link') {
        const a = el.createEl('a', { cls: 'wt-link', href: '#', attr: { title: n.target } });
        this.wtRichNodes(a, n.kids, '', base);
        guard(a, () => this.wtOpenLink(n.target, n.wiki, base));
      } else {
        const tag = { b: 'strong', i: 'em', u: 'u', s: 'del', mark: 'mark' }[n.k];
        this.wtRichNodes(el.createEl(tag), n.kids, plainCls, base);
      }
    }
  }

  /* @tên: có note trùng tên thì mở, không thì tìm "@tên" trong cả vault. */
  wtMention(name) {
    const f = this.app.metadataCache.getFirstLinkpathDest(name, this.file ? this.file.path : '');
    if (f instanceof TFile) { this.app.workspace.getLeaf('tab').openFile(f); return; }
    const ip = this.app.internalPlugins;
    const gs = ip && ip.getPluginById && ip.getPluginById('global-search');
    if (gs && gs.instance && gs.instance.openGlobalSearch) gs.instance.openGlobalSearch(`"@${name}"`);
    else new Notice(`Chưa có note tên ${name}.`);
  }

  wtResolve(target, wiki, basePath) {
    let p = String(target || '').trim();
    try { p = decodeURIComponent(p); } catch (e) { /* giữ nguyên */ }
    p = p.replace(/#.*$/, '');
    const base = basePath || (this.file ? this.file.path : '');
    if (!wiki) {
      const direct = this.app.vault.getAbstractFileByPath(normalizePath(joinPath(dirOf(base), p)));
      if (direct) return direct;
    }
    const abs = this.app.vault.getAbstractFileByPath(normalizePath(p));
    if (abs) return abs;
    return this.app.metadataCache.getFirstLinkpathDest(p.replace(/\.md$/i, ''), base) || null;
  }

  wtOpenLink(target, wiki, base) {
    if (/^[a-z][\w+.-]*:\/\//i.test(target)) { window.open(target); return; }
    const f = this.wtResolve(target, wiki, base);
    if (f instanceof TFile) this.app.workspace.getLeaf('tab').openFile(f);
    else if (f) new Notice(`${f.path} là thư mục, hãy trỏ tới một note trong đó.`);
    else new Notice(`Không tìm thấy ${target}. Kiểm tra lại đường dẫn bằng nút sửa.`);
  }

  wtHeading(parent, o) {
    const h = parent.createDiv({ cls: 'wt-gh' + (o.region ? ' is-region' : '') + (o.mark ? '' : ' no-mark') });
    if (o.mark) h.createSpan({ cls: 'wt-gh-mark', text: o.mark, attr: { 'aria-hidden': 'true' } });
    h.createEl('h2', { cls: 'wt-gh-title', text: o.text });
    if (o.sub) h.createSpan({ cls: 'wt-gh-sub', text: o.sub });
    if (o.count != null) h.createSpan({ cls: 'wt-count', text: o.count });
    return h;
  }

  wtDrawDone(page) {
    const m = this.model;
    const det = page.createEl('details', { cls: 'wt-fold wt-done' });
    det.open = this.doneOpen;
    det.addEventListener('toggle', () => { this.doneOpen = det.open; });
    const sum = det.createEl('summary', { cls: 'wt-gh is-fold' });
    sum.createSpan({ cls: 'wt-gh-mark', text: '済', attr: { 'aria-hidden': 'true' } });
    sum.createSpan({ cls: 'wt-gh-title', text: 'Đã xong' });
    sum.createSpan({ cls: 'wt-count', text: String(m.done.length) });
    this.wtDropZone(det, 'done');
    if (!m.done.length) {
      det.createEl('p', { cls: 'wt-empty', text: 'Chưa có. Kéo một việc vào đây để đóng dấu xong.' });
      return;
    }
    const ul = det.createEl('ul', { cls: 'wt-list' });
    for (const d of m.done.slice(0, 20)) {
      const li = ul.createEl('li', { cls: 'wt-row is-done' });
      li.createSpan({ cls: 'wt-hanko wt-hanko-sm', text: '済', attr: { 'aria-label': 'Đã xong' } });
      const main = li.createDiv({ cls: 'wt-row-main' });
      const p = main.createEl('p', { cls: 'wt-row-title' });
      this.wtDrawId(p, d);
      this.wtRich(p.createSpan({ cls: 'wt-title-done' }), d.title);
      if (d.date) main.createDiv({ cls: 'wt-meta' }).createSpan({ text: `xong ${+d.date.slice(8, 10)}/${+d.date.slice(5, 7)}` });
      const b = li.createEl('button', { cls: 'wt-chip', text: 'mở lại' });
      b.onclick = () => this.wtReopen(d);
    }
    if (m.done.length > 20) det.createEl('p', { cls: 'wt-empty', text: `Còn ${m.done.length - 20} việc cũ hơn trong file markdown. Việc xong quá ${this.s.doneKeepDays} ngày sẽ được chuyển sang done-log.md khi bắt đầu ngày mới.` });
  }

  /* ---------- kéo thả ---------- */
  wtDropZone(zone, target) {
    zone.dataset.zone = target;
  }
}
