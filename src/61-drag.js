/* ================= kéo thả thẻ bằng pointer events ================= */
wtMixin(WashiBoard, {
  wtDraggable(el, key, from) {
    el.addClass('has-drag-handle');
    const handle = el.createEl('button', {
      cls: 'wt-drag-handle',
      attr: { type: 'button', 'aria-label': 'Kéo để chuyển việc', tabindex: '-1' },
    });
    wtIcon(handle, 'grip-vertical', 'menu');
    const nowTitle = el.querySelector('.wt-now-title');
    if (nowTitle) nowTitle.insertBefore(handle, nowTitle.children[0] || null);
    else {
      const first = el.children[0] && el.children[0] !== handle ? el.children[0] : null;
      if (first) el.insertBefore(handle, first);
    }
    el.addEventListener('pointerdown', (e) => {
      if (this.drag || this.wtDragPending) return;
      if ((e.button != null && e.button !== 0) || e.isPrimary === false) return;
      const target = e.target;
      if (!target || !target.closest) return;
      const onHandle = target.closest('.wt-drag-handle');
      if (e.pointerType === 'touch' && !onHandle) return;
      if (!onHandle) {
        const blocked = ['button', 'a', 'input', 'textarea', 'select', '[contenteditable]',
          '.wt-title', '.wt-steps', '.wt-actions', '.wt-check', '.wt-lane-move', '.wt-more', '.wt-id'];
        for (const sel of blocked) if (target.closest(sel)) return;
      }
      if (el.querySelector('.wt-inline') || el.querySelector('input') ||
          el.querySelector('textarea') || el.querySelector('[contenteditable]')) return;
      const pending = {
        key, from, el,
        pointerId: e.pointerId,
        startX: e.clientX == null ? 0 : e.clientX,
        startY: e.clientY == null ? 0 : e.clientY,
        pointerType: e.pointerType || 'mouse',
      };
      this.wtDragPending = pending;
      this.wtDragListen(pending);
    });
  },

  wtDragListen(p) {
    const move = (e) => this.wtDragMove(e);
    const up = (e) => this.wtDragUp(e);
    const cancel = (e) => this.wtDragCancel(e);
    const blur = (e) => this.wtDragCancel(e);
    const key = (e) => {
      if (!e || e.key !== 'Escape') return;
      if (e.preventDefault) e.preventDefault();
      this.wtDragCancel(e);
    };
    const lost = (e) => {
      const cur = this.drag || this.wtDragPending;
      if (!cur) return;
      if (e && e.pointerId != null && cur.pointerId != null && e.pointerId !== cur.pointerId) return;
      this.wtDragCancel(e);
    };
    this.wtDragRefs = { el: p.el, move, up, cancel, blur, key, lost };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', cancel);
    window.addEventListener('blur', blur);
    window.addEventListener('keydown', key);
    if (p.el.addEventListener) p.el.addEventListener('lostpointercapture', lost);
  },

  wtDragBegin(p, x, y) {
    this.wtDragPending = null;
    const rect = p.el.getBoundingClientRect();
    const offset = { x: p.startX - rect.left, y: p.startY - rect.top };
    const d = Object.assign({}, p, {
      active: true, target: null, zoneEl: null, index: null,
      ghost: null, rect, offset, x, y, cardHeight: rect.height || 0,
    });
    this.drag = d;
    p.el.addClass('is-dragging');
    this.contentEl.addClass('is-dragging');
    const ghost = this.contentEl.createDiv({ cls: 'wt-drag-ghost', attr: { 'aria-hidden': 'true' } });
    ghost.appendChild(this.wtCardPreview(p.key, p.from));
    ghost.style.width = `${rect.width || 0}px`;
    ghost.style.height = `${rect.height || 0}px`;
    ghost.style.transform = `translate3d(${x - offset.x}px, ${y - offset.y}px, 0)`;
    d.ghost = ghost;
    try {
      if (p.el.setPointerCapture && p.pointerId != null) p.el.setPointerCapture(p.pointerId);
    } catch (e) { /* bỏ qua trình duyệt không hỗ trợ */ }
    this.wtDragBlockClick();
  },

  wtDragBlockClick() {
    if (this.wtClickTimer != null) { clearTimeout(this.wtClickTimer); this.wtClickTimer = null; }
    this.wtSuppressClick = true;
    if (this.wtClickBlocker) return;
    this.wtClickBlocker = (e) => {
      if (!this.wtSuppressClick) return;
      if (e.preventDefault) e.preventDefault();
      if (e.stopPropagation) e.stopPropagation();
      if (e.stopImmediatePropagation) e.stopImmediatePropagation();
      this.wtSuppressClick = false;
    };
    window.addEventListener('click', this.wtClickBlocker, true);
  },

  wtDragScheduleClickClear() {
    if (this.wtClickTimer != null) return;
    this.wtClickTimer = setTimeout(() => {
      this.wtClickTimer = null;
      if (this.wtClickBlocker) {
        window.removeEventListener('click', this.wtClickBlocker, true);
        this.wtClickBlocker = null;
      }
      this.wtSuppressClick = false;
    }, 0);
  },

  wtDragMove(e) {
    const cur = this.drag || this.wtDragPending;
    if (!cur) return;
    if (e.pointerId != null && cur.pointerId != null && e.pointerId !== cur.pointerId) return;
    if (!this.contentEl.contains(cur.el)) { this.wtDragCancel(e); return; }
    const x = e.clientX == null ? 0 : e.clientX;
    const y = e.clientY == null ? 0 : e.clientY;
    if (!this.drag) {
      if (Math.hypot(x - cur.startX, y - cur.startY) < 6) return;
      this.wtDragBegin(cur, x, y);
    }
    const d = this.drag;
    if (!d) return;
    if (e.cancelable && e.preventDefault) e.preventDefault();
    d.x = x;
    d.y = y;
    if (d.ghost) {
      const off = d.offset || { x: 0, y: 0 };
      d.ghost.style.transform = `translate3d(${x - off.x}px, ${y - off.y}px, 0)`;
    }
    this.wtDragOver(x, y);
  },

  wtDragHit(x, y) {
    if (document && typeof document.elementFromPoint === 'function') {
      let under = null;
      try { under = document.elementFromPoint(x, y); } catch (e) { under = null; }
      if (under) return under.closest ? under.closest('[data-zone]') : null;
    }
    const zones = this.contentEl.querySelectorAll ? this.contentEl.querySelectorAll('[data-zone]') : [];
    for (const zone of zones) {
      const r = zone.getBoundingClientRect();
      const right = r.right != null ? r.right : r.left + (r.width || 0);
      const bottom = r.bottom != null ? r.bottom : r.top + (r.height || 0);
      if (x >= r.left && x <= right && y >= r.top && y <= bottom) return zone;
    }
    return null;
  },

  wtDragOver(x, y) {
    const d = this.drag;
    if (!d) return;
    const zoneEl = this.wtDragHit(x, y);
    if (!zoneEl) {
      if (d.zoneEl) d.zoneEl.removeClass('is-over');
      d.zoneEl = null;
      d.target = null;
      d.index = null;
      this.wtClearPlaceholder();
      return;
    }
    const target = zoneEl.dataset.zone;
    if (zoneEl !== d.zoneEl) {
      const oldZone = d.zoneEl;
      const oldRects = oldZone ? this.wtCardRects(oldZone) : null;
      if (oldZone) oldZone.removeClass('is-over');
      this.wtClearPlaceholder();
      if (oldZone && oldRects) this.wtFlipCards(oldZone, oldRects);
      zoneEl.addClass('is-over');
      d.zoneEl = zoneEl;
      d.target = target;
      d.index = null;
    } else {
      d.target = target;
    }
    if (target === 'now' || target === 'done') {
      this.wtClearPlaceholder();
      d.index = null;
      return;
    }
    const idx = this.wtDropIndex(zoneEl, y);
    if (d.phZone === zoneEl && d.phIndex === idx) { d.index = idx; return; }
    d.index = idx;
    const phNow = this.contentEl.querySelector('.wt-drop-placeholder');
    const sameZone = !!(phNow && phNow.parent === zoneEl);
    const before = sameZone ? this.wtCardRects(zoneEl) : null;
    if (this.wtDropPlaceholder(zoneEl, idx) && before) this.wtFlipCards(zoneEl, before);
    d.phZone = zoneEl;
    d.phIndex = idx;
  },

  wtDragUp(e) {
    if (!this.drag && !this.wtDragPending) return;
    const cur = this.drag || this.wtDragPending;
    if (e && e.pointerId != null && cur.pointerId != null && e.pointerId !== cur.pointerId) return;
    if (!this.drag) { this.wtDragCleanup(); this.wtDragRenderPending(); return; }
    if (!this.contentEl.contains(this.drag.el)) { this.wtDragCancel(e); return; }
    const d = this.drag;
    const x = e && e.clientX != null ? e.clientX : (d.x != null ? d.x : 0);
    const y = e && e.clientY != null ? e.clientY : (d.y != null ? d.y : 0);
    const zoneEl = this.wtDragHit(x, y);
    let target = null;
    let index = null;
    if (zoneEl) {
      target = zoneEl.dataset.zone;
      if (target !== 'now' && target !== 'done') {
        const visibleIndex = this.wtDropIndex(zoneEl, y);
        index = this.wtDragModelIndex(zoneEl, target, visibleIndex, d.key);
      }
    }
    const { key, from } = d;
    this.wtDragCleanup();
    if (!target) { this.wtDragRenderPending(); return; }
    if (target !== 'done') {
      this.wtDropLanding = { key, target };
      if (this.wtLandingTimer) clearTimeout(this.wtLandingTimer);
      this.wtLandingTimer = setTimeout(() => {
        this.wtDropLanding = null;
        this.wtLandingTimer = null;
        if (this.contentEl && this.contentEl.querySelectorAll) {
          this.contentEl.querySelectorAll('.is-drop-landing').forEach((x) => x.removeClass('is-drop-landing'));
        }
      }, 280);
    }
    this.wtMove(key, from, target, index);
    this.wtDragRenderPending();
  },

  wtDragCancel(e) {
    const cur = this.drag || this.wtDragPending;
    if (!cur) return;
    if (e && e.pointerId != null && cur.pointerId != null && e.pointerId !== cur.pointerId) return;
    this.wtDragCleanup();
    this.wtDragRenderPending();
  },

  wtDragCleanup() {
    const refs = this.wtDragRefs;
    const cur = this.drag || this.wtDragPending;
    if (refs) {
      window.removeEventListener('pointermove', refs.move);
      window.removeEventListener('pointerup', refs.up);
      window.removeEventListener('pointercancel', refs.cancel);
      window.removeEventListener('blur', refs.blur);
      window.removeEventListener('keydown', refs.key);
      if (refs.el && refs.el.removeEventListener) refs.el.removeEventListener('lostpointercapture', refs.lost);
      this.wtDragRefs = null;
    }
    if (cur && cur.el) {
      try {
        if (cur.el.releasePointerCapture && cur.pointerId != null) cur.el.releasePointerCapture(cur.pointerId);
      } catch (e) { /* bỏ qua */ }
      cur.el.removeClass('is-dragging');
    }
    this.contentEl.removeClass('is-dragging');
    this.wtClearDrop();
    this.drag = null;
    this.wtDragPending = null;
    if (this.wtClickBlocker) this.wtDragScheduleClickClear();
  },

  wtDragRenderPending() {
    if (!this.pending) return;
    this.pending = false;
    this.wtRender();
  },

  wtRenderIfPending() {
    this.wtDragRenderPending();
  },

  wtCards(zone) {
    return Array.from(zone.children || []).filter((c) =>
      c.hasClass && c.hasClass('wt-card') &&
      !c.hasClass('is-dragging') &&
      !c.hidden && !(c.attrs && c.attrs.hidden != null) &&
      !c.hasClass('wt-drop-placeholder'));
  },

  wtDropIndex(zone, y) {
    const cards = this.wtCards(zone);
    const i = cards.findIndex((c) => {
      const r = c.getBoundingClientRect();
      const h = r.height != null ? r.height : (r.bottom - r.top);
      return y < r.top + h / 2;
    });
    return i < 0 ? cards.length : i;
  },

  wtCardRects(zoneEl) {
    const map = new Map();
    for (const c of this.wtCards(zoneEl)) {
      if (c && typeof c.getBoundingClientRect === 'function') map.set(c, c.getBoundingClientRect());
    }
    return map;
  },

  /* FLIP: thẻ lân cận trượt từ vị trí cũ sang vị trí mới khi placeholder đổi chỗ. */
  wtFlipCards(zoneEl, before) {
    if (!before || !before.size || reduceMotion()) return 0;
    let count = 0;
    for (const c of this.wtCards(zoneEl)) {
      const a = before.get(c);
      if (!a) continue;
      const b = c.getBoundingClientRect ? c.getBoundingClientRect() : null;
      if (!b) continue;
      const dy = (a.top || 0) - (b.top || 0);
      if (Math.abs(dy) < 1 || typeof c.animate !== 'function') continue;
      try {
        c.animate(
          [{ transform: `translateY(${dy}px)` }, { transform: 'none' }],
          { duration: 180, easing: 'cubic-bezier(.2, .9, .3, 1)' },
        );
        count++;
      } catch (e) { /* trình duyệt không hỗ trợ thì bỏ qua */ }
    }
    return count;
  },

  /* Quy đổi chỉ số hiển thị (bỏ thẻ đang kéo/thẻ ẩn) thành chỉ số trong mảng model,
   * sau khi loại key giống `put` của wtMove, để thẻ ẩn không làm lệch vị trí thả. */
  wtDragModelIndex(zoneEl, target, visibleIndex, key) {
    if (!this.model) return visibleIndex;
    const arr = target === 'today' ? this.model.today : (this.model.lanes && this.model.lanes[target]);
    if (!Array.isArray(arr)) return visibleIndex;
    const full = arr.filter((k) => k !== key);
    if (!full.length) return 0;
    const cards = this.wtCards(zoneEl);
    if (!cards.length) return full.length;
    const at = Math.max(0, Math.min(Number(visibleIndex) || 0, cards.length));
    if (at >= cards.length) {
      const last = cards[cards.length - 1];
      const i = last && last.dataset ? full.indexOf(last.dataset.key) : -1;
      return i >= 0 ? i + 1 : full.length;
    }
    const before = cards[at];
    const i = before && before.dataset ? full.indexOf(before.dataset.key) : -1;
    if (i >= 0) return i;
    for (let j = at - 1; j >= 0; j--) {
      const k = cards[j] && cards[j].dataset ? cards[j].dataset.key : null;
      const found = k ? full.indexOf(k) : -1;
      if (found >= 0) return found + 1;
    }
    return Math.min(at, full.length);
  },

  wtDropPlaceholder(zoneEl, index) {
    const cards = this.wtCards(zoneEl);
    const kids = Array.from(zoneEl.children || []);
    let ref = cards[index] || null;
    if (!ref && cards.length) {
      const last = cards[cards.length - 1];
      const li = kids.indexOf(last);
      ref = kids[li + 1] || null;
    }
    let ph = this.contentEl.querySelector('.wt-drop-placeholder');
    let moved = false;
    if (!ph) {
      ph = createEl('li', { cls: 'wt-drop-placeholder', attr: { 'aria-hidden': 'true' } });
      const d = this.drag;
      if (d) ph.appendChild(this.wtCardPreview(d.key, d.from));
      zoneEl.insertBefore(ph, ref);
      moved = true;
    } else if (ph.parent !== zoneEl) {
      zoneEl.insertBefore(ph, ref);
      moved = true;
    } else {
      const pIdx = kids.indexOf(ph);
      const rIdx = ref ? kids.indexOf(ref) : -1;
      const atEnd = ref == null && pIdx === kids.length - 1;
      const beforeRef = ref != null && pIdx >= 0 && pIdx + 1 === rIdx;
      if (!atEnd && !beforeRef) { zoneEl.insertBefore(ph, ref); moved = true; }
    }
    const d = this.drag;
    const h = d && d.cardHeight;
    let phH = h && h > 0 ? h : 0;
    const prev = ph.querySelector ? ph.querySelector('.wt-card-preview') : null;
    if (prev && typeof prev.getBoundingClientRect === 'function') {
      const pr = prev.getBoundingClientRect();
      if (pr && pr.height > phH) phH = pr.height;
    }
    ph.style.setProperty('--wt-drop-h', phH > 0 ? `${Math.max(Math.round(phH), 40)}px` : '2.75rem');
    if (!ph.hasClass('is-settled')) {
      if (reduceMotion() || typeof window.requestAnimationFrame !== 'function') ph.addClass('is-settled');
      else window.requestAnimationFrame(() => { if (ph.parent) ph.addClass('is-settled'); });
    }
    return moved;
  },

  /* Bản xem trước tĩnh của thẻ thật, dùng chung cho ghost và placeholder. */
  wtCardPreview(key, from) {
    const t = this.model && this.model.tasks.get(key);
    const box = createEl('div', {
      cls: 'wt-card-preview wt-row has-drag-handle',
      attr: { 'aria-hidden': 'true' },
    });
    if (!t) {
      box.createSpan({ cls: 'wt-title', text: key });
      return box;
    }
    const h = box.createEl('button', {
      cls: 'wt-drag-handle',
      attr: { type: 'button', tabindex: '-1', 'aria-hidden': 'true' },
    });
    wtIcon(h, 'grip-vertical', 'menu');
    box.createEl('button', {
      cls: 'wt-check',
      attr: { type: 'button', tabindex: '-1', 'aria-hidden': 'true' },
    });
    const main = box.createDiv({ cls: 'wt-row-main' });
    const p = main.createEl('p', { cls: 'wt-row-title' });
    if (t.id) p.createSpan({ cls: 'wt-id', text: t.id });
    this.wtPreviewTitle(p, t.title);
    this.wtPreviewChips(main, t, from);
    box.createEl('button', {
      cls: 'wt-more',
      text: '⋯',
      attr: { type: 'button', tabindex: '-1', 'aria-hidden': 'true' },
    });
    return box;
  },

  wtPreviewTitle(parent, title) {
    const span = parent.createSpan({ cls: 'wt-title' });
    if (title) this.wtRich(span, title);
    else span.createSpan({ text: 'Chưa có tên' });
  },

  wtPreviewChips(parent, t, from) {
    const meta = parent.createDiv({ cls: 'wt-meta' });
    if (t.urgent) meta.createSpan({ cls: 'wt-urgent', text: 'gấp' });
    if (laneOf(this.model, t.key) !== 'blocked' && t.due) {
      const dt = dueText(t.due) || { text: 'đặt hạn' };
      meta.createSpan({ cls: 'wt-chip wt-due' + (dt.late ? ' is-late' : ''), text: dt.text });
    }
    const tinf = this.info && this.info.get(t.key);
    if (from !== 'now' && tinf && tinf.steps.length) {
      const done = tinf.steps.filter((x) => x.done).length;
      meta.createSpan({ cls: 'wt-stepcount', text: `${done}/${tinf.steps.length} bước` });
    }
    if (!meta.childElementCount) meta.remove();
  },

  wtClearPlaceholder() {
    if (this.drag) { this.drag.phZone = null; this.drag.phIndex = null; }
    if (!this.contentEl || !this.contentEl.querySelectorAll) return;
    this.contentEl.querySelectorAll('.wt-drop-placeholder').forEach((x) => x.remove());
  },

  wtClearDrop() {
    if (!this.contentEl || !this.contentEl.querySelectorAll) return;
    this.contentEl.querySelectorAll('.wt-drop-placeholder').forEach((x) => x.remove());
    this.contentEl.querySelectorAll('.wt-drop-line').forEach((x) => x.remove());
    this.contentEl.querySelectorAll('.wt-drag-ghost').forEach((x) => x.remove());
    this.contentEl.querySelectorAll('.is-over').forEach((x) => x.removeClass('is-over'));
    this.contentEl.querySelectorAll('.is-dragging').forEach((x) => x.removeClass('is-dragging'));
    this.contentEl.removeClass('is-dragging');
  },
});
