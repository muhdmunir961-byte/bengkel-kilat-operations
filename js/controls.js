/* BJM-WORKSHOP — own form controls so no browser-default widgets show up:
   list picker (replaces <select>), calendar (replaces input[type=date]) and inline form validation
   (replaces the browser's validation bubble). The native elements stay in the DOM, hidden, so every
   existing handler, FormData and .value read keeps working. */
(function (global) {
  'use strict';
  const U = global.UI;
  let pop = null, popOwner = null, queued = false;

  const html = (v) => U.esc(v);
  const pad = (n) => String(n).padStart(2, '0');
  const iso = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

  function closePop() {
    if (pop) pop.remove();
    if (popOwner) { popOwner.setAttribute('aria-expanded', 'false'); popOwner.classList.remove('is-open'); }
    pop = null; popOwner = null;
  }

  function place(trigger, el, minWidth) {
    document.body.appendChild(el);
    const box = trigger.getBoundingClientRect(), vh = global.innerHeight || 700, vw = global.innerWidth || 1000;
    el.style.minWidth = Math.max(minWidth || 0, box.width) + 'px';
    const height = el.offsetHeight || 240, width = el.offsetWidth || box.width;
    const below = vh - box.bottom - 8, above = box.top - 8;
    const openUp = below < Math.min(height, 220) && above > below;
    el.style.maxHeight = Math.max(140, openUp ? above : below) + 'px';
    el.style.left = Math.max(8, Math.min(box.left, vw - width - 8)) + 'px';
    el.style.top = openUp ? Math.max(8, box.top - Math.min(height, above) - 4) + 'px' : (box.bottom + 4) + 'px';
  }

  function openPopover(trigger, el, minWidth) {
    closePop();
    pop = el; popOwner = trigger;
    trigger.setAttribute('aria-expanded', 'true'); trigger.classList.add('is-open');
    place(trigger, el, minWidth);
  }

  /* ---------- list picker ---------- */
  function selectedLabel(select) {
    const option = select.options[select.selectedIndex];
    return option && option.value !== '' ? option.textContent : (option ? option.textContent : '');
  }
  function syncSelect(select) {
    const trigger = select._trigger; if (!trigger) return;
    const option = select.options[select.selectedIndex];
    const label = option ? option.textContent : '';
    const empty = !option || option.value === '';
    trigger.querySelector('.ui-label').textContent = label || '\u00a0';
    trigger.classList.toggle('is-empty', empty);
    trigger.disabled = select.disabled;
  }
  function openSelect(select) {
    const trigger = select._trigger;
    if (popOwner === trigger) { closePop(); return; }
    const list = document.createElement('div');
    list.className = 'ui-pop ui-list'; list.setAttribute('role', 'listbox');
    list.innerHTML = [...select.options].map((option, i) => `<button type="button" role="option" class="ui-opt ${i === select.selectedIndex ? 'is-selected' : ''}" data-i="${i}" aria-selected="${i === select.selectedIndex}"><span>${html(option.textContent)}</span>${i === select.selectedIndex ? U.icon('check') : ''}</button>`).join('');
    list.addEventListener('click', (event) => {
      const item = event.target.closest('.ui-opt'); if (!item) return;
      select.selectedIndex = Number(item.dataset.i);
      closePop(); syncSelect(select);
      select.dispatchEvent(new Event('input', { bubbles: true }));
      select.dispatchEvent(new Event('change', { bubbles: true }));
      trigger.focus({ preventScroll: true });
    });
    openPopover(trigger, list, 160);
    const current = list.querySelector('.is-selected'); if (current && current.scrollIntoView) current.scrollIntoView({ block: 'nearest' });
  }
  function enhanceSelect(select) {
    if (select._trigger || select.multiple) return;
    select.classList.add('ui-native'); select.tabIndex = -1; select.setAttribute('aria-hidden', 'true');
    const trigger = document.createElement('button');
    trigger.type = 'button';
    trigger.className = ('ui-trigger ' + (select.className || '').replace('ui-native', '')).trim();
    trigger.setAttribute('aria-haspopup', 'listbox'); trigger.setAttribute('aria-expanded', 'false');
    const label = select.getAttribute('aria-label') || (select.id && document.querySelector(`label[for="${select.id}"]`) && document.querySelector(`label[for="${select.id}"]`).textContent);
    if (label) trigger.setAttribute('aria-label', label);
    trigger.innerHTML = '<span class="ui-label"></span>';
    trigger.addEventListener('click', (event) => { event.preventDefault(); openSelect(select); });
    trigger.addEventListener('keydown', (event) => { if (event.key === 'ArrowDown' || event.key === 'ArrowUp') { event.preventDefault(); openSelect(select); } });
    select.after(trigger); select._trigger = trigger;
    select.addEventListener('change', () => syncSelect(select));
    syncSelect(select);
  }

  /* ---------- calendar ---------- */
  function fmt(value) { return value ? U.fmtDate(value, 'long') : ''; }
  function syncDate(input) {
    const trigger = input._trigger; if (!trigger) return;
    trigger.querySelector('.ui-label').textContent = fmt(input.value) || 'Pilih tarikh';
    trigger.classList.toggle('is-empty', !input.value);
  }
  function calendarHtml(year, month, selected) {
    const first = new Date(year, month, 1), start = new Date(first); start.setDate(1 - first.getDay());
    const today = iso(new Date());
    const cells = Array.from({ length: 42 }, (_, i) => { const d = new Date(start); d.setDate(start.getDate() + i); const key = iso(d); return `<button type="button" class="cal-day ${d.getMonth() !== month ? 'is-out' : ''} ${key === today ? 'is-today' : ''} ${key === selected ? 'is-selected' : ''}" data-date="${key}" aria-label="${html(U.fmtDate(d, 'long'))}">${d.getDate()}</button>`; }).join('');
    return `<div class="cal-head"><button type="button" class="cal-nav" data-nav="-1" aria-label="Bulan sebelum">${U.icon('chevronL')}</button><strong>${U.MONTHS_MS[month]} ${year}</strong><button type="button" class="cal-nav" data-nav="1" aria-label="Bulan seterusnya">${U.icon('chevronR')}</button></div><div class="cal-grid">${U.DOW_SHORT.map((d) => `<span class="cal-dow">${d}</span>`).join('')}${cells}</div><div class="cal-foot"><button type="button" class="btn btn-ghost btn-sm" data-today>Hari ini</button><button type="button" class="btn btn-ghost btn-sm" data-clear>Kosongkan</button></div>`;
  }
  function openDate(input) {
    const trigger = input._trigger;
    if (popOwner === trigger) { closePop(); return; }
    const base = input.value ? new Date(input.value + 'T00:00:00') : new Date();
    let year = base.getFullYear(), month = base.getMonth();
    const box = document.createElement('div'); box.className = 'ui-pop ui-cal';
    const draw = () => { box.innerHTML = calendarHtml(year, month, input.value); };
    const commit = (value) => { input.value = value; closePop(); syncDate(input); input.dispatchEvent(new Event('input', { bubbles: true })); input.dispatchEvent(new Event('change', { bubbles: true })); trigger.focus({ preventScroll: true }); };
    box.addEventListener('click', (event) => {
      const nav = event.target.closest('[data-nav]');
      if (nav) { month += Number(nav.dataset.nav); if (month < 0) { month = 11; year--; } if (month > 11) { month = 0; year++; } draw(); return; }
      const day = event.target.closest('[data-date]'); if (day) { commit(day.dataset.date); return; }
      if (event.target.closest('[data-today]')) { commit(iso(new Date())); return; }
      if (event.target.closest('[data-clear]')) commit('');
    });
    draw(); openPopover(trigger, box, 280);
  }
  function enhanceDate(input) {
    if (input._trigger) return;
    input.classList.add('ui-native'); input.tabIndex = -1; input.setAttribute('aria-hidden', 'true');
    const trigger = document.createElement('button');
    trigger.type = 'button'; trigger.className = ('ui-trigger ui-date ' + (input.className || '').replace('ui-native', '')).trim();
    trigger.setAttribute('aria-haspopup', 'dialog'); trigger.setAttribute('aria-expanded', 'false');
    if (input.getAttribute('aria-label')) trigger.setAttribute('aria-label', input.getAttribute('aria-label'));
    trigger.innerHTML = `<span class="ui-label"></span>${U.icon('clock')}`;
    trigger.addEventListener('click', (event) => { event.preventDefault(); openDate(input); });
    input.after(trigger); input._trigger = trigger; syncDate(input);
  }

  /* ---------- inline validation (no browser bubble) ---------- */
  function clearInvalid(form) { form.querySelectorAll('.is-invalid').forEach((el) => el.classList.remove('is-invalid')); form.querySelectorAll('.field-error').forEach((el) => el.remove()); }
  function validate(form) {
    clearInvalid(form);
    let first = null;
    [...form.elements].forEach((el) => {
      if (!el.name || el.disabled || typeof el.checkValidity !== 'function' || el.checkValidity()) return;
      const holder = el.closest('.field') || el.parentElement, v = el.validity || {};
      const message = v.valueMissing ? 'Ruang ini wajib diisi' : (v.rangeUnderflow || v.rangeOverflow) ? 'Nilai di luar julat yang dibenarkan' : 'Nilai tidak sah';
      el.classList.add('is-invalid'); if (el._trigger) el._trigger.classList.add('is-invalid');
      const note = document.createElement('div'); note.className = 'field-error'; note.setAttribute('role', 'alert'); note.textContent = message;
      holder.appendChild(note);
      if (!first) first = el._trigger || el;
    });
    if (first) { first.focus({ preventScroll: false }); return false; }
    return true;
  }

  /* ---------- wiring ---------- */
  function enhance(root) {
    if (!root && typeof document === 'undefined') return;
    if (!(root || document) || !(root || document).querySelectorAll) return;
    (root || document).querySelectorAll('select:not(.ui-native)').forEach(enhanceSelect);
    (root || document).querySelectorAll('input[type="date"]:not(.ui-native)').forEach(enhanceDate);
    (root || document).querySelectorAll('form:not([novalidate])').forEach((form) => { form.noValidate = true; });
  }
  function schedule() { if (queued) return; queued = true; Promise.resolve().then(() => { queued = false; if (typeof document !== 'undefined' && document) enhance(document); }); }

  function init() {
    enhance(document);
    const observer = new MutationObserver(schedule);
    observer.observe(document.body, { childList: true, subtree: true });
    document.addEventListener('pointerdown', (event) => { if (pop && !pop.contains(event.target) && !(popOwner && popOwner.contains(event.target))) closePop(); }, true);
    document.addEventListener('keydown', (event) => { if (event.key === 'Escape' && pop) { event.stopPropagation(); closePop(); } }, true);
    global.addEventListener('resize', closePop);
    document.addEventListener('scroll', (event) => { if (pop && !pop.contains(event.target)) closePop(); }, true);
    document.addEventListener('input', (event) => { const t = event.target; if (t.classList && t.classList.contains('is-invalid')) { t.classList.remove('is-invalid'); if (t._trigger) t._trigger.classList.remove('is-invalid'); const note = (t.closest('.field') || t.parentElement).querySelector('.field-error'); if (note) note.remove(); } if (t._trigger && t.type === 'date') syncDate(t); });
  }

  global.Controls = { init, enhance, validate, closePop, sync: syncSelect };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})(window);
