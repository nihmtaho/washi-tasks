/* Giả lập đủ phần Obsidian API mà plugin dùng, để chạy test bằng node. */
const NOTICES = [];
const NOTIFICATIONS = [];
function Notification(title, opts) { NOTIFICATIONS.push({ title, body: opts && opts.body }); }
Notification.permission = 'granted';
const document = { body: null, activeElement: null, elementFromPoint: () => null };
const window = {
  innerWidth: 1600, innerHeight: 900, setInterval: () => 0, open() {},
  matchMedia: () => ({ matches: true }),
  listeners: {},
  addEventListener(t, fn) { (this.listeners[t] = this.listeners[t] || []).push(fn); },
  removeEventListener(t, fn) {
    const a = this.listeners[t];
    if (a) this.listeners[t] = a.filter((f) => f !== fn);
  },
  fire(t, ev = {}) {
    ev.preventDefault = ev.preventDefault || (() => { ev.defaultPrevented = true; });
    ev.stopPropagation = ev.stopPropagation || (() => {});
    let stopped = false;
    ev.stopImmediatePropagation = ev.stopImmediatePropagation || (() => { stopped = true; });
    for (const f of (this.listeners[t] || []).slice()) { if (stopped) break; f(ev); }
    return ev;
  },
};

function match(n, sel) {
  const last = sel.trim().split(/\s+/).pop();
  const m = last.match(/^([a-z]*)((?:\.[\w-]+)*)((?:\[[^\]]+\])*)$/i);
  if (!m) return false;
  if (m[1] && n.tag !== m[1]) return false;
  for (const c of (m[2].match(/\.[\w-]+/g) || [])) if (!n.hasClass(c.slice(1))) return false;
  for (const a of (m[3].match(/\[[^\]]+\]/g) || [])) {
    const mm = a.match(/^\[([\w-]+)(?:="([^"]*)")?\]$/);
    const k = mm[1];
    const val = k.startsWith('data-') ? n.dataset[k.slice(5).replace(/-(\w)/g, (_, x) => x.toUpperCase())] : n.attrs[k];
    if (mm[2] === undefined ? val == null : String(val) !== mm[2]) return false;
  }
  return true;
}

class El {
  constructor(tag) {
    this.tag = tag; this.tagName = String(tag).toUpperCase(); this.children = []; this.cls = ''; this.text = '';
    this.attrs = {}; this.dataset = {}; this.listeners = {}; this.parent = null; this.value = '';
    this.capturedPointers = new Set();
    this.style = { _p: {}, setProperty(k, v) { this._p[k] = v; } };
  }
  _add(e) { e.parent = this; this.children.push(e); return e; }
  createEl(t, o = {}) {
    const e = new El(t);
    if (o.cls) e.cls = Array.isArray(o.cls) ? o.cls.join(' ') : o.cls;
    if (o.text != null) e.text = String(o.text);
    if (o.value != null) e.value = o.value;
    if (o.type) e.attrs.type = o.type;
    if (o.href) e.attrs.href = o.href;
    Object.assign(e.attrs, o.attr || {});
    return this._add(e);
  }
  createDiv(o) { return this.createEl('div', o); }
  createSpan(o) { return this.createEl('span', o); }
  empty() {
    for (const c of this.children) c.parent = null;
    this.children = [];
    this.text = '';
    this.scrollTop = 0;
  }
  get classes() { return this.cls.split(/\s+/).filter(Boolean); }
  addClass(...c) { for (const x of c) if (!this.hasClass(x)) this.cls = (this.cls + ' ' + x).trim(); }
  removeClass(...c) { this.cls = this.classes.filter((x) => !c.includes(x)).join(' '); }
  toggleClass(c, on) { if (on) this.addClass(c); else this.removeClass(c); }
  hasClass(c) { return this.classes.includes(c); }
  get classList() { return { contains: (c) => this.hasClass(c) }; }
  setAttr(k, v) { this.attrs[k] = String(v); }
  getAttr(k) { return this.attrs[k] == null ? null : this.attrs[k]; }
  setText(t) { this.text = String(t); this.children = []; }
  remove() { if (this.parent) this.parent.children = this.parent.children.filter((c) => c !== this); this.parent = null; }
  replaceWith(n) { const p = this.parent; if (!p) return; p.children[p.children.indexOf(this)] = n; n.parent = p; this.parent = null; }
  appendChild(n) { if (n.parent) n.remove(); return this._add(n); }
  insertBefore(n, ref) { if (n.parent) n.remove(); const i = this.children.indexOf(ref); n.parent = this; this.children.splice(i < 0 ? this.children.length : i, 0, n); return n; }
  addEventListener(t, fn) { (this.listeners[t] = this.listeners[t] || []).push(fn); }
  removeEventListener(t, fn) {
    const a = this.listeners[t];
    if (a) this.listeners[t] = a.filter((f) => f !== fn);
  }
  setPointerCapture(id) { this.capturedPointers.add(id); }
  releasePointerCapture(id) { this.capturedPointers.delete(id); }
  hasPointerCapture(id) { return this.capturedPointers.has(id); }
  fire(t, ev = {}) {
    ev.target = ev.target || this;
    ev.preventDefault = ev.preventDefault || (() => { ev.defaultPrevented = true; });
    ev.stopPropagation = ev.stopPropagation || (() => {});
    let stopped = false;
    ev.stopImmediatePropagation = ev.stopImmediatePropagation || (() => { stopped = true; });
    for (const f of (this.listeners[t] || []).slice()) { if (stopped) break; f(ev); }
    return ev;
  }
  click() { const ev = { preventDefault() {}, stopPropagation() {} }; if (this.onclick) this.onclick(ev); this.fire('click', ev); }
  focus() { document.activeElement = this; }
  select() {}
  setSelectionRange(a, b) { this.selectionStart = a; this.selectionEnd = b == null ? a : b; }
  blur() { if (document.activeElement === this) document.activeElement = null; }
  contains(n) { while (n) { if (n === this) return true; n = n.parent; } return false; }
  closest(sel) { let n = this; while (n) { if (match(n, sel)) return n; n = n.parent; } return null; }
  walk(fn) { fn(this); for (const c of this.children) c.walk(fn); }
  querySelectorAll(sel) { const out = []; for (const c of this.children) c.walk((n) => { if (match(n, sel)) out.push(n); }); return out; }
  querySelector(sel) { return this.querySelectorAll(sel)[0] || null; }
  get childElementCount() { return this.children.length; }
  getBoundingClientRect() { return { left: 0, top: 0, bottom: 20, width: 300, height: 20 }; }
  get offsetHeight() { return 0; }
  textAll() { let s = this.text; for (const c of this.children) s += ' ' + c.textAll(); return s; }
  labels() { const out = []; this.walk((n) => { if (n.attrs['aria-label']) out.push(n.attrs['aria-label']); }); return out; }
}
document.body = new El('body');
const createEl = (t, o) => new El('tmp').createEl(t, o);
const createFragment = () => new El('frag');

class TFile {
  constructor(p) { this.path = p; }
  get name() { return this.path.split('/').pop(); }
  get basename() { return this.name.replace(/\.md$/, ''); }
  get extension() { return (this.name.match(/\.(\w+)$/) || [])[1] || ''; }
}
function parseYaml(src) {
  const o = {};
  let key = null;
  const scalar = (s) => s.replace(/(^|\s)#.*$/, '').trim();
  for (const l of String(src).split('\n')) {
    const item = l.match(/^\s+-\s+(.*)$/);
    if (item && key && Array.isArray(o[key])) { o[key].push(scalar(item[1])); continue; }
    const m = l.match(/^([\w-]+):\s*(.*?)\s*$/);
    if (!m) continue;
    key = m[1];
    const v = scalar(m[2]);
    if (v === '' && m[2].trim() === '') o[key] = [];
    else if (v === '') o[key] = null;
    else if (/^\[.*\]$/.test(v)) o[key] = v.slice(1, -1).split(',').map((x) => x.trim()).filter(Boolean);
    else o[key] = v;
  }
  for (const k of Object.keys(o)) if (Array.isArray(o[k]) && !o[k].length) o[k] = null;
  return o;
}
class Notice {
  constructor(m) { this.msg = typeof m === 'string' ? m : m.textAll(); this.frag = typeof m === 'string' ? null : m; NOTICES.push(this); }
  hide() { this.hidden = true; }
}
class Component { load() {} unload() {} }
class Scope {
  constructor(parent) { this.parent = parent; this.keys = []; }
  register(mods, key, fn) { const h = { mods, key, fn }; this.keys.push(h); return h; }
  /* Giả lập Obsidian: phím khớp thì gọi handler, trả false thì chặn mặc định. */
  press(e) { for (const h of this.keys) if (h.key === e.key && (!h.mods.includes('Mod') || e.ctrlKey || e.metaKey)) { const r = h.fn(e, {}); if (r === false && e.preventDefault) e.preventDefault(); return r; } return true; }
}
class Modal {
  constructor(app) { this.app = app; this.scope = new Scope(); this.modalEl = new El('div'); this.contentEl = this.modalEl.createDiv(); this.titleEl = new El('div'); }
  open() { this.isOpen = true; this.onOpen(); }
  onOpen() {}
  onClose() {}
  close() { if (!this.isOpen) return; this.isOpen = false; this.onClose(); }
}
class ItemView {
  constructor(leaf) { this.leaf = leaf; this.app = leaf && leaf.app; this.contentEl = new El('div'); }
  registerEvent() {} registerInterval() {}
  registerDomEvent(el, t, fn) { el.addEventListener(t, fn); }
}
class Plugin {
  constructor(app) { this.app = app; this.data = null; this.cmds = {}; this.manifest = { version: '0.21.1-beta' }; }
  async loadData() { return this.data; }
  async saveData(d) { this.data = JSON.parse(JSON.stringify(d)); }
  registerView() {} addRibbonIcon() {} addSettingTab() {}
  addCommand(c) { this.cmds[c.id] = c; }
  addStatusBarItem() { if (!this._sb) this._sb = new El('div'); return this._sb; }
}
class PluginSettingTab { constructor(app) { this.app = app; this.containerEl = new El('div'); } }
class Setting { constructor() {} setName() { return this; } setDesc() { return this; } addText() { return this; } addToggle() { return this; } addDropdown() { return this; } }
class Menu {
  constructor() { this.items = []; Menu.last = this; }
  addItem(fn) {
    const it = {
      title: '', icon: '', cb: null,
      setTitle(t) { this.title = t; return this; },
      setIcon(i) { this.icon = i; return this; },
      onClick(cb) { this.cb = cb; return this; },
    };
    if (fn) fn(it);
    this.items.push(it);
    return this;
  }
  addSeparator() { this.items.push({ sep: true }); return this; }
  showAtMouseEvent() {}
}
const MarkdownRenderer = { render(app, md, el) { el.createEl('div', { cls: 'md', text: md }); } };
const normalizePath = (p) => String(p).replace(/\\/g, '/').replace(/\/+/g, '/').replace(/^\/|\/$/g, '');
const setIcon = (el, n) => { el.createEl('svg', { cls: `icon-${n}` }); };
const __obs = { Plugin, ItemView, PluginSettingTab, Setting, Notice, Menu, TFile, Modal, Component, MarkdownRenderer, normalizePath, parseYaml, setIcon, Scope };
const module = { exports: {} };

function makeApp(files) {
  const fsys = new Map(Object.entries(files));
  const folders = new Set();
  const objs = new Map();
  const ev = {};
  const mt = new Map();
  let mtTick = 1;
  const touch = (p) => { mt.set(p, ++mtTick); };
  const addFolders = (p) => { const d = p.split('/'); d.pop(); while (d.length) { folders.add(d.join('/')); d.pop(); } };
  for (const k of fsys.keys()) addFolders(k);
  const F = (p) => { if (!objs.has(p)) objs.set(p, new TFile(p)); return objs.get(p); };
  const emit = (n, ...a) => { for (const f of ev[n] || []) f(...a); };
  const fmOf = (p) => { const m = (fsys.get(p) || '').match(/^---\n([\s\S]*?)\n---/); return m ? parseYaml(m[1]) : {}; };
  const app = {
    fsys, emit, F,
    vault: {
      getAbstractFileByPath: (p) => (fsys.has(p) ? F(p) : folders.has(p) ? { path: p, children: [] } : null),
      getMarkdownFiles: () => [...fsys.keys()].filter((p) => p.endsWith('.md')).map(F),
      getAllLoadedFiles: () => [...[...folders].map((p) => ({ path: p, children: [] })), ...[...fsys.keys()].map(F)],
      read: async (f) => { if (!fsys.has(f.path)) throw new Error(`missing ${f.path}`); return fsys.get(f.path); },
      cachedRead: async (f) => fsys.get(f.path),
      process: async (f, fn) => { const o = fn(fsys.get(f.path)); fsys.set(f.path, o); touch(f.path); emit('modify', F(f.path)); return o; },
      modify: async (f, c) => { fsys.set(f.path, c); touch(f.path); emit('modify', F(f.path)); },
      create: async (p, c) => { if (fsys.has(p)) throw new Error(`exists ${p}`); fsys.set(p, c); addFolders(p); touch(p); emit('create', F(p)); return F(p); },
      createFolder: async (p) => { folders.add(p); },
      trash: async (f) => { fsys.delete(f.path); mt.delete(f.path); },
      on: (n, fn) => { (ev[n] = ev[n] || []).push(fn); return {}; },
      adapter: (() => {
        const raw = new Map();
        const dirs = new Set();
        const up = (p) => p.slice(0, Math.max(0, p.lastIndexOf('/')));
        return {
          raw, dirs,
          exists: async (p) => raw.has(p) || dirs.has(p) || fsys.has(p) || folders.has(p),
          mkdir: async (p) => { dirs.add(p); },
          write: async (p, c) => { raw.set(p, c); },
          read: async (p) => { if (!raw.has(p)) throw new Error(`missing ${p}`); return raw.get(p); },
          list: async (p) => ({ files: [...raw.keys()].filter((k) => up(k) === p), folders: [...dirs].filter((d) => up(d) === p) }),
          rmdir: async (p) => { for (const k of [...raw.keys()]) if (k.startsWith(`${p}/`)) raw.delete(k); for (const d of [...dirs]) if (d === p || d.startsWith(`${p}/`)) dirs.delete(d); },
          remove: async (p) => { raw.delete(p); },
          stat: async (p) => {
            if (fsys.has(p)) { const s = fsys.get(p); return { mtime: mt.get(p) || 1, size: s.length, ctime: mt.get(p) || 1, type: 'file' }; }
            if (dirs.has(p) || folders.has(p)) return { mtime: 1, size: 0, ctime: 1, type: 'folder' };
            return null;
          },
        };
      })(),
    },
    metadataCache: {
      on: () => ({}),
      getTags: () => {
        const out = {};
        for (const t of fsys.values()) for (const m of t.matchAll(/(?:^|\s)(#[\p{L}\p{N}_/-]+)/gu)) out[m[1]] = (out[m[1]] || 0) + 1;
        for (const p of fsys.keys()) for (const x of [].concat(fmOf(p).tags || [])) { const k = `#${String(x).replace(/^#/, '')}`; out[k] = (out[k] || 0) + 1; }
        return out;
      },
      getFileCache: (f) => ({ frontmatter: fmOf(f.path), headings: [] }),
      getFirstLinkpathDest: (n) => {
        for (const p of fsys.keys()) if (p === n || p === `${n}.md` || p.split('/').pop().replace(/\.md$/, '') === n.split('/').pop()) return F(p);
        return null;
      },
      fileToLinktext: (f) => f.basename,
    },
    fileManager: {
      processFrontMatter: async (f, fn) => {
        const o = fmOf(f.path);
        fn(o);
        const y = Object.entries(o).map(([k, v]) => (Array.isArray(v) ? (v.length ? `${k}:\n${v.map((x) => `  - ${x}`).join('\n')}` : `${k}: []`) : `${k}: ${v == null ? '' : v}`)).join('\n');
        const t = fsys.get(f.path);
        fsys.set(f.path, /^---\n/.test(t) ? t.replace(/^---\n[\s\S]*?\n---/, `---\n${y}\n---`) : `---\n${y}\n---\n${t}`);
        touch(f.path);
        emit('modify', F(f.path));
      },
      renameFile: async (f, dest) => {
        const c = fsys.get(f.path);
        fsys.delete(f.path); objs.delete(f.path);
        const oldMt = mt.get(f.path) || 1;
        f.path = dest; objs.set(dest, f); fsys.set(dest, c); addFolders(dest); touch(dest); mt.set(dest, oldMt);
        emit('rename', f);
      },
      trashFile: async (f) => { fsys.delete(f.path); objs.delete(f.path); mt.delete(f.path); emit('delete', f); },
    },
    workspace: { getLeaf: () => ({ openFile: async (f) => { app.opened = f.path; } }), getLeavesOfType: () => [], getLastOpenFiles: () => [], on: () => ({}), openLinkText() {} },
  };
  return app;
}
