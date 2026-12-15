/* Ô nhiều dòng tự cao theo nội dung. */
function wtAutoGrow(ta) {
  const grow = () => {
    if (!ta.style || !ta.scrollHeight) return;
    ta.style.height = 'auto';
    ta.style.height = `${ta.scrollHeight}px`;
  };
  ta.addEventListener('input', grow);
  ta.addEventListener('focus', grow);
  if (typeof window.requestAnimationFrame === 'function') window.requestAnimationFrame(grow);
  return grow;
}

/* ================= Ctrl/Cmd+Enter để lưu =================
 * Mỗi ô nhập có el.wtSave. Bắt phím ngay trên ô (kể cả khi bộ gõ tiếng Việt đang ghép chữ),
 * và qua Scope của view/hộp để phím tắt toàn cục của Obsidian (Mod+Enter) không chặn mất. */
const wtIsModEnter = (e) => !!e && e.key === 'Enter' && (e.ctrlKey || e.metaKey) && !e.altKey;
function wtModSave(el, fn) {
  el.wtSave = fn;
  el.addEventListener('keydown', (e) => {
    if (!wtIsModEnter(e) || e.wtDone) return;
    e.wtDone = true;
    e.preventDefault();
    if (e.stopPropagation) e.stopPropagation();
    fn();
  });
  return el;
}
function wtScopeSave(scope) {
  if (!scope || !scope.register) return;
  scope.register(['Mod'], 'Enter', (e) => {
    const a = document.activeElement;
    if (!a || typeof a.wtSave !== 'function') return true;
    if (e) { if (e.wtDone) return false; e.wtDone = true; }
    a.wtSave();
    return false;
  });
}

/* ================= nút icon ================= */
function wtIcon(el, name, fallback) {
  try { if (typeof setIcon === 'function') setIcon(el, name); } catch (e) { /* bỏ qua */ }
  if (!el.childElementCount && fallback) {
    try { setIcon(el, fallback); } catch (e) { /* bỏ qua */ }
  }
}

/* Notice có nút hành động (Thử lại, Hoàn tác...). Trả về Notice để test/bấm được. */
function wtNoticeAction(message, actions, timeout = 8000) {
  if (typeof createFragment !== 'function') return new Notice(message, timeout);
  const frag = createFragment();
  frag.createSpan({ text: `${message} ` });
  let n = null;
  for (const a of actions || []) {
    const b = frag.createEl('button', { cls: `wt-notice-btn${a.cls ? ` ${a.cls}` : ''}`, text: a.label, attr: { type: 'button' } });
    b.addEventListener('click', (e) => {
      if (e.stopPropagation) e.stopPropagation();
      if (n && n.hide) n.hide();
      if (a.fn) a.fn();
    });
  }
  n = new Notice(frag, timeout);
  return n;
}

/* Nút chỉ có icon. Nhãn nằm ở aria-label, Obsidian tự hiện nó thành tooltip khi rê chuột. */
function wtIconBtn(parent, icon, label, cls, fn, fallback = 'circle') {
  const b = parent.createEl('button', {
    cls: 'wt-ibtn' + (cls ? ` ${cls}` : ''),
    attr: { type: 'button', 'aria-label': label, 'data-tooltip-position': 'top' },
  });
  wtIcon(b, icon, fallback);
  if (!b.childElementCount) b.setText(label);
  if (fn) b.onclick = fn;
  return b;
}

/* Kéo thả để xếp lại các bước (cả trên thẻ Làm ngay lẫn hộp chi tiết). Alt+↑/↓ khi đang chọn một bước.
 * onMove(from, to): `to` là chỉ số trong danh sách sau khi đã nhấc bước ra. id dùng để giữ focus sau khi vẽ lại. */
let wtStepFocus = null;
function wtSortSteps(ul, id, onMove) {
  const st = { from: -1, at: -1 };
  const lis = () => Array.from(ul.children).filter((c) => c.hasClass && c.hasClass('wt-step'));
  const clear = () => { ul.removeClass('is-drop-end'); lis().forEach((c) => c.removeClass('is-drop-before')); };
  const spot = (y) => {
    const rest = lis().filter((c, k) => k !== st.from);
    const i = rest.findIndex((c) => { const r = c.getBoundingClientRect(); return y < r.top + r.height / 2; });
    return { i: i < 0 ? rest.length : i, rest };
  };
  const go = (from, to) => { wtStepFocus = { id, i: to }; onMove(from, to); };
  const all = lis();
  all.forEach((li, k) => {
    li.setAttr('draggable', 'true');
    li.addEventListener('dragstart', (e) => {
      const t = e.target;
      if (t && t.closest && t.closest('input, textarea')) { e.preventDefault(); return; }
      e.stopPropagation();
      st.from = k;
      if (e.dataTransfer) {
        e.dataTransfer.effectAllowed = 'move';
        try { e.dataTransfer.setData('application/x-washi-step', String(k)); } catch (err) { /* bỏ qua */ }
      }
      li.addClass('is-lifting');
      ul.addClass('is-sorting');
    });
    li.addEventListener('dragend', (e) => {
      if (e.stopPropagation) e.stopPropagation();
      li.removeClass('is-lifting');
      ul.removeClass('is-sorting');
      clear();
      st.from = -1;
      st.at = -1;
    });
    const title = li.querySelector('.wt-title');
    if (title) {
      title.addEventListener('keydown', (e) => {
        if (!e.altKey || (e.key !== 'ArrowUp' && e.key !== 'ArrowDown')) return;
        e.preventDefault();
        e.stopPropagation();
        const to = k + (e.key === 'ArrowUp' ? -1 : 1);
        if (to >= 0 && to < all.length) go(k, to);
      });
      if (wtStepFocus && wtStepFocus.id === id && wtStepFocus.i === k) {
        wtStepFocus = null;
        setTimeout(() => { if (title.isConnected !== false) title.focus(); }, 0);
      }
    }
  });
  ul.addEventListener('dragover', (e) => {
    if (st.from < 0) return;
    e.preventDefault();
    e.stopPropagation();
    if (e.dataTransfer) e.dataTransfer.dropEffect = 'move';
    const { i, rest } = spot(e.clientY);
    if (i === st.at) return;
    st.at = i;
    clear();
    if (i < rest.length) rest[i].addClass('is-drop-before');
    else ul.addClass('is-drop-end');
  });
  ul.addEventListener('dragleave', (e) => {
    if (e.relatedTarget && ul.contains && ul.contains(e.relatedTarget)) return;
    clear();
    st.at = -1;
  });
  ul.addEventListener('drop', (e) => {
    if (st.from < 0) return;
    e.preventDefault();
    e.stopPropagation();
    const { i } = spot(e.clientY);
    const from = st.from;
    st.from = -1;
    st.at = -1;
    clear();
    if (i !== from) go(from, i);
  });
}

/* ---------- bớt tooltip ----------
 * Obsidian hiện tooltip cho mọi phần tử có aria-label, trình duyệt hiện tooltip cho mọi title.
 * Chỉ giữ tooltip ở nút chỉ có icon (button.wt-ibtn): không có chữ thì mới cần biết nút làm gì.
 * Những chỗ khác (ô nhập, panel, chữ bấm để sửa, ô tích bước…) chuyển tên sang chữ ẩn cho trình đọc màn hình. */
let wtTipSeq = 0;
const wtKeepTip = (el) => el.tagName === 'BUTTON' && el.hasClass && el.hasClass('wt-ibtn') && !el.hasClass('wt-quiet-tip');
const wtRmAttr = (el, k) => { if (el.removeAttribute) el.removeAttribute(k); else if (el.attrs) delete el.attrs[k]; };
function wtQuietOne(el) {
  if (!el || !el.getAttr) return;
  if (el.getAttr('title') != null && !(el.dataset && el.dataset.wtTip)) wtRmAttr(el, 'title');
  const label = el.getAttr('aria-label');
  if (label == null || wtKeepTip(el)) return;
  wtRmAttr(el, 'aria-label');
  if (!String(label).trim()) return;
  const id = `wt-l-${++wtTipSeq}`;
  if (/^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName)) {
    const ph = el.getAttr('placeholder');
    if (ph && ph.trim()) return; // placeholder đã là tên của ô
    const parent = el.parentElement || el.parent;
    if (!parent || !parent.createSpan) return;
    const sp = parent.createSpan({ cls: 'wt-sr', text: label, attr: { id } });
    parent.insertBefore(sp, el.nextSibling || null);
  } else {
    if (!el.createSpan) return;
    el.createSpan({ cls: 'wt-sr', text: label, attr: { id } });
  }
  el.setAttr('aria-labelledby', id);
}
function wtQuietTips(root) {
  if (!root) return;
  const walk = (el) => {
    wtQuietOne(el);
    for (const c of Array.from(el.children || [])) walk(c);
  };
  walk(root);
}
/* Theo dõi phần tử mới (ô sửa tại chỗ, markdown vừa render…) để bớt tooltip ngay khi chúng xuất hiện. */
function wtWatchTips(root) {
  wtQuietTips(root);
  if (typeof MutationObserver !== 'function' || !root) return null;
  const obs = new MutationObserver((list) => {
    for (const m of list) {
      if (m.type === 'attributes') wtQuietOne(m.target);
      else for (const n of Array.from(m.addedNodes || [])) if (n.nodeType === 1) wtQuietTips(n);
    }
  });
  obs.observe(root, { subtree: true, childList: true, attributes: true, attributeFilter: ['aria-label', 'title'] });
  return obs;
}

/* Nút có icon đứng trước chữ. */
function wtLabelBtn(parent, icon, label, cls, fn) {
  const b = parent.createEl('button', { cls, attr: { type: 'button' } });
  wtIcon(b.createSpan({ cls: 'wt-bicon', attr: { 'aria-hidden': 'true' } }), icon, 'plus');
  b.createSpan({ text: label });
  if (fn) b.onclick = fn;
  return b;
}
