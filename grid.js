// grid.js - πλέγμα σαν σεντόνι του Excel: επιλογή με ποντίκι/βελάκια, πληκτρολόγηση με προτάσεις,
// γέμισμα πολλών κελιών μαζί, αντιγραφή/επικόλληση (Ctrl+C / Ctrl+V), Delete για σβήσιμο.
(function () {
'use strict';
const A = window.A, esc = A.esc, fold = A.fold;
const STATE = A.gridState = {};

/* cfg:
   id        κλειδί για να θυμάται επιλογή/κύλιση
   fixed     [{label, w}]               σταθερές στήλες αριστερά (π.χ. Α/Α, βαθμός, όνομα)
   rows      [{fixed:[html...], cls}]
   cols      [{label, sub, we, today, wide, ro}]
   sums      [{label}]                  στήλες συνόλων δεξιά (μόνο ανάγνωση)
   get(ri,ci) -> τιμή · cellCls(ri,ci,v) · title(ri,ci,v) · sumVals(ri) -> [..]
   options(ci, q) -> [{v, label, color}] · normalize(ci, v) · set([{ri,ci,v}]) · enter: 'right'|'down'
   strict(ci) -> true αν δέχεται μόνο τιμές από τη λίστα */
A.Grid = function (host, cfg) {
  const st = STATE[cfg.id] = STATE[cfg.id] || { r: 0, c: 0, ar: 0, ac: 0, sx: 0, sy: 0, focus: false };
  const R = cfg.rows.length, C = cfg.cols.length;
  st.r = Math.min(st.r, Math.max(0, R - 1)); st.ar = Math.min(st.ar, Math.max(0, R - 1));
  st.c = Math.min(st.c, Math.max(0, C - 1)); st.ac = Math.min(st.ac, Math.max(0, C - 1));

  const wrap = document.createElement('div');
  wrap.className = 'gridwrap'; wrap.tabIndex = 0;
  wrap.setAttribute('role', 'grid'); wrap.setAttribute('aria-label', cfg.label || 'Πλέγμα');
  host.appendChild(wrap);

  // ------------------------------------------------------------ ζωγραφική
  let lefts = [], x = 0;
  for (const f of cfg.fixed) { lefts.push(x); x += f.w; }
  function cellHtml(ri, ci) {
    const v = cfg.get(ri, ci);
    const col = cfg.cols[ci];
    let cls = 'c' + (col.we ? ' we' : '') + (col.wide ? ' wide' : '') + (col.ro ? ' ro' : '');
    const k = cfg.cellCls ? cfg.cellCls(ri, ci, v) : ''; if (k) cls += ' ' + k;
    const t = cfg.title ? cfg.title(ri, ci, v) : '';
    return '<td class="' + cls + '" data-r="' + ri + '" data-c="' + ci + '"' + (t ? ' title="' + esc(t) + '"' : '') + '>' + esc(v) + '</td>';
  }
  function render() {
    let h = '<table class="g"><thead><tr>';
    cfg.fixed.forEach((f, i) => { h += '<th class="fx" style="left:' + lefts[i] + 'px;min-width:' + f.w + 'px;max-width:' + f.w + 'px">' + esc(f.label) + '</th>'; });
    cfg.cols.forEach(c => { h += '<th class="' + (c.we ? 'we ' : '') + (c.today ? 'today' : '') + '"' + (c.title ? ' title="' + esc(c.title) + '"' : '') + '>' + esc(c.label) + (c.sub ? '<small>' + esc(c.sub) + '</small>' : '') + '</th>'; });
    (cfg.sums || []).forEach(s => { h += '<th title="' + esc(s.title || '') + '">' + esc(s.label) + '</th>'; });
    h += '</tr></thead><tbody>';
    cfg.rows.forEach((row, ri) => {
      h += '<tr class="' + (row.cls || '') + '">';
      cfg.fixed.forEach((f, i) => { h += '<td class="fx" style="left:' + lefts[i] + 'px;min-width:' + f.w + 'px;max-width:' + f.w + 'px;overflow:hidden;text-overflow:ellipsis"' + (row.tip ? ' title="' + esc(row.tip) + '"' : '') + '>' + (row.fixed[i] == null ? '' : row.fixed[i]) + '</td>'; });
      for (let ci = 0; ci < C; ci++) h += cellHtml(ri, ci);
      if (cfg.sums) { const sv = cfg.sumVals(ri); sv.forEach(v => { h += '<td class="sum">' + (v ? esc(v) : '') + '</td>'; }); }
      h += '</tr>';
    });
    if (!R) h += '<tr><td class="fx" colspan="' + (cfg.fixed.length + C) + '" style="text-align:left;color:var(--mut);padding:10px">' + esc(cfg.emptyText || 'Καμία γραμμή.') + '</td></tr>';
    h += '</tbody></table>';
    wrap.innerHTML = h;
    paintSel();
  }
  const td = (r, c) => wrap.querySelector('td[data-r="' + r + '"][data-c="' + c + '"]');
  function rect() { return { r0: Math.min(st.r, st.ar), r1: Math.max(st.r, st.ar), c0: Math.min(st.c, st.ac), c1: Math.max(st.c, st.ac) }; }
  function paintSel() {
    wrap.querySelectorAll('td.s,td.cur').forEach(e => e.classList.remove('s', 'cur'));
    if (!R || !C) return;
    const q = rect();
    if (q.r0 !== q.r1 || q.c0 !== q.c1)
      for (let r = q.r0; r <= q.r1; r++) for (let c = q.c0; c <= q.c1; c++) { const e = td(r, c); if (e) e.classList.add('s'); }
    const cur = td(st.r, st.c); if (cur) cur.classList.add('cur');
    if (cfg.onSel) cfg.onSel(st.r, st.c, q);
  }
  function scrollTo(r, c) {
    const e = td(r, c); if (!e) return;
    const fx = x, er = e.getBoundingClientRect(), wr = wrap.getBoundingClientRect();
    const thH = wrap.querySelector('thead').getBoundingClientRect().height;
    if (er.left < wr.left + fx) wrap.scrollLeft -= wr.left + fx - er.left + 4;
    else if (er.right > wr.right - 14) wrap.scrollLeft += er.right - wr.right + 18;
    if (er.top < wr.top + thH) wrap.scrollTop -= wr.top + thH - er.top + 2;
    else if (er.bottom > wr.bottom - 14) wrap.scrollTop += er.bottom - wr.bottom + 18;
  }
  function move(dr, dc, extend) {
    if (!R || !C) return;
    st.r = Math.max(0, Math.min(R - 1, st.r + dr)); st.c = Math.max(0, Math.min(C - 1, st.c + dc));
    if (!extend) { st.ar = st.r; st.ac = st.c; }
    paintSel(); scrollTo(st.r, st.c);
  }
  function setCur(r, c, extend) { st.r = r; st.c = c; if (!extend) { st.ar = r; st.ac = c; } paintSel(); }

  // ------------------------------------------------------------ αλλαγές
  function apply(v, cellsList) {
    const ch = [];
    if (cellsList) { for (const [r, c, val] of cellsList) if (!cfg.cols[c].ro) ch.push({ ri: r, ci: c, v: cfg.normalize ? cfg.normalize(c, val) : val }); }
    else { const q = rect(); for (let r = q.r0; r <= q.r1; r++) for (let c = q.c0; c <= q.c1; c++) if (!cfg.cols[c].ro) ch.push({ ri: r, ci: c, v: cfg.normalize ? cfg.normalize(c, v) : v }); }
    const real = ch.filter(x => String(cfg.get(x.ri, x.ci) || '') !== String(x.v || ''));
    if (real.length) cfg.set(real);
  }

  // ------------------------------------------------------------ επεξεργασία κελιού (με προτάσεις)
  let ed = null;
  function openEditor(initial) {
    if (!R || !C || cfg.cols[st.c].ro) return;
    closeEditor(false);
    const cell = td(st.r, st.c); if (!cell) return;
    scrollTo(st.r, st.c);
    const cr = cell.getBoundingClientRect();
    const pop = document.createElement('div'); pop.className = 'cellpop';
    const q = rect(), many = (q.r1 - q.r0 + 1) * (q.c1 - q.c0 + 1);
    pop.innerHTML = '<input aria-label="Τιμή" autocomplete="off" spellcheck="false"><ul role="listbox"></ul><div class="h">' +
      (many > 1 ? '<b>' + many + ' κελιά</b> · ' : '') + '<kbd>Enter</kbd> ' + (cfg.enter === 'down' ? '↓' : '→') + ' · <kbd>Tab</kbd> → · <kbd>Esc</kbd> άκυρο · κενό + Enter = σβήσιμο</div>';
    document.getElementById('pop').appendChild(pop);
    const inp = pop.querySelector('input'), ul = pop.querySelector('ul');
    const top = Math.min(cr.bottom + 2, window.innerHeight - 360), left = Math.min(cr.left, window.innerWidth - 430);
    pop.style.top = Math.max(4, top) + 'px'; pop.style.left = Math.max(4, left) + 'px';
    inp.value = initial != null ? initial : String(cfg.get(st.r, st.c) || '');
    ed = { pop, inp, ul, list: [], hi: -1, typed: initial != null };
    const fill = () => {
      const qv = inp.value, f = fold(qv);
      let list = cfg.options ? cfg.options(st.c, qv) : [];
      if (f && ed.typed) {
        const pre = [], mid = [];
        for (const o of list) { const a = fold(o.v), b = fold(o.label || ''); if (a.startsWith(f)) pre.push(o); else if (a.includes(f) || b.includes(f)) mid.push(o); }
        list = pre.concat(mid);
      }
      ed.list = list.slice(0, 200);
      ed.hi = ed.list.length && f && ed.typed ? 0 : ed.list.findIndex(o => fold(o.v) === fold(qv));
      ul.innerHTML = ed.list.map((o, i) => '<li role="option" data-i="' + i + '" class="' + (i === ed.hi ? 'on' : '') + '">' + (o.color ? '<i style="background:' + o.color + '"></i>' : '') + '<b>' + esc(o.v) + '</b><span>' + esc(o.label || '') + '</span></li>').join('') ||
        (f ? '<li style="cursor:default;color:var(--mut)">' + (cfg.strict && cfg.strict(st.c) ? 'Δεν υπάρχει στη λίστα.' : 'Νέα τιμή: <b style="min-width:0">' + esc(qv) + '</b>') + '</li>' : '');
      const on = ul.querySelector('li.on'); if (on) on.scrollIntoView({ block: 'nearest' });
    };
    inp.addEventListener('input', () => { ed.typed = true; fill(); });
    inp.addEventListener('keydown', e => {
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault(); if (!ed.list.length) return;
        ed.hi = (ed.hi + (e.key === 'ArrowDown' ? 1 : -1) + ed.list.length) % ed.list.length;
        ul.querySelectorAll('li').forEach((li, i) => li.classList.toggle('on', i === ed.hi));
        const on = ul.querySelector('li.on'); if (on) on.scrollIntoView({ block: 'nearest' });
      } else if (e.key === 'Enter' || e.key === 'Tab') {
        e.preventDefault();
        commitEditor();
        if (e.key === 'Tab') move(0, e.shiftKey ? -1 : 1); else if (cfg.enter === 'down') move(1, 0); else move(0, 1);
      } else if (e.key === 'Escape') { e.preventDefault(); closeEditor(true); }
    });
    ul.addEventListener('mousedown', e => {
      const li = e.target.closest('li[data-i]'); if (!li) return;
      e.preventDefault(); ed.hi = +li.dataset.i; commitEditor(); if (cfg.enter === 'down') move(1, 0); else move(0, 1);
    });
    inp.addEventListener('blur', () => setTimeout(() => { if (ed && document.activeElement !== inp) closeEditor(false); }, 120));
    fill(); inp.focus();
    if (initial == null) inp.select(); else inp.setSelectionRange(inp.value.length, inp.value.length);
  }
  function commitEditor() {
    if (!ed) return;
    let v = ed.inp.value.trim();
    if (v && ed.hi >= 0 && ed.list[ed.hi] && ed.typed) v = ed.list[ed.hi].v;
    else if (v && ed.list.length) { const ex = ed.list.find(o => fold(o.v) === fold(v)); if (ex) v = ex.v; }
    if (v && cfg.strict && cfg.strict(st.c) && !ed.list.some(o => o.v === v)) { A.toast('«' + v + '»: δεν υπάρχει στη λίστα.'); return; }
    const keep = { r: st.r, c: st.c };
    closeEditor(true);
    st.r = keep.r; st.c = keep.c;
    apply(v);
  }
  function closeEditor(refocus) {
    if (!ed) return;
    ed.pop.remove(); ed = null;
    if (refocus) wrap.focus({ preventScroll: true });
  }

  // ------------------------------------------------------------ ποντίκι
  let drag = false, lastPT = 'mouse';
  // με το δάχτυλο (κινητό): ένα πάτημα σε κελί ανοίγει την επεξεργασία (και το πληκτρολόγιο)
  wrap.addEventListener('pointerdown', e => { lastPT = e.pointerType; }, true);
  wrap.addEventListener('click', e => { if (lastPT !== 'touch' || ed) return; const c = e.target.closest('td.c'); if (!c) return; setCur(+c.dataset.r, +c.dataset.c); openEditor(); });
  wrap.addEventListener('mousedown', e => {
    if (lastPT === 'touch') return;
    const c = e.target.closest('td.c'); if (!c) return;
    e.preventDefault(); wrap.focus({ preventScroll: true });
    closeEditor(false);
    setCur(+c.dataset.r, +c.dataset.c, e.shiftKey); drag = true;
  });
  wrap.addEventListener('mouseover', e => { if (!drag) return; const c = e.target.closest('td.c'); if (c) { st.r = +c.dataset.r; st.c = +c.dataset.c; paintSel(); } });
  window.addEventListener('mouseup', () => { drag = false; });
  wrap.addEventListener('dblclick', e => { if (e.target.closest('td.c')) openEditor(); });
  wrap.addEventListener('contextmenu', e => {
    const c = e.target.closest('td.c'); if (!c) return;
    e.preventDefault();
    const r = +c.dataset.r, cc = +c.dataset.c, q = rect();
    if (r < q.r0 || r > q.r1 || cc < q.c0 || cc > q.c1) setCur(r, cc);
    openEditor();
  });
  wrap.addEventListener('scroll', () => { st.sx = wrap.scrollLeft; st.sy = wrap.scrollTop; });
  wrap.addEventListener('focus', () => { st.focus = true; });
  wrap.addEventListener('blur', () => { setTimeout(() => { if (!ed && !wrap.contains(document.activeElement)) st.focus = false; }, 50); });

  // ------------------------------------------------------------ πληκτρολόγιο
  wrap.addEventListener('keydown', e => {
    if (ed) return;
    const k = e.key, ctrl = e.ctrlKey || e.metaKey;
    if (k === 'ArrowDown') { e.preventDefault(); move(ctrl ? R : 1, 0, e.shiftKey); }
    else if (k === 'ArrowUp') { e.preventDefault(); move(ctrl ? -R : -1, 0, e.shiftKey); }
    else if (k === 'ArrowRight') { e.preventDefault(); move(0, ctrl ? C : 1, e.shiftKey); }
    else if (k === 'ArrowLeft') { e.preventDefault(); move(0, ctrl ? -C : -1, e.shiftKey); }
    else if (k === 'Tab') { e.preventDefault(); move(0, e.shiftKey ? -1 : 1); }
    else if (k === 'Home') { e.preventDefault(); move(ctrl ? -R : 0, -C, e.shiftKey); }
    else if (k === 'End') { e.preventDefault(); move(ctrl ? R : 0, C, e.shiftKey); }
    else if (k === 'PageDown') { e.preventDefault(); move(15, 0, e.shiftKey); }
    else if (k === 'PageUp') { e.preventDefault(); move(-15, 0, e.shiftKey); }
    else if (k === 'Enter' || k === 'F2') { e.preventDefault(); openEditor(); }
    else if (k === 'Delete' || k === 'Backspace') { e.preventDefault(); apply(''); }
    else if (k === 'Escape') { wrap.querySelectorAll('td.cpy').forEach(x => x.classList.remove('cpy')); }
    else if (ctrl && k.toLowerCase() === 'a') { e.preventDefault(); st.ar = 0; st.ac = 0; st.r = R - 1; st.c = C - 1; paintSel(); }
    else if (ctrl && k.toLowerCase() === 'c') { e.preventDefault(); copy(false); }
    else if (ctrl && k.toLowerCase() === 'x') { e.preventDefault(); copy(true); }
    else if (ctrl && k.toLowerCase() === 'v') { /* χειρίζεται το paste */ }
    else if (ctrl && k.toLowerCase() === 'd') { e.preventDefault(); fillFrom('down'); }
    else if (ctrl && k.toLowerCase() === 'r') { e.preventDefault(); fillFrom('right'); }
    else if (!ctrl && !e.altKey && k.length === 1 && k !== ' ') { e.preventDefault(); openEditor(k); }
    else if (k === ' ' && !ctrl) { e.preventDefault(); openEditor(); }
  });
  function selText() {
    const q = rect(), lines = [];
    for (let r = q.r0; r <= q.r1; r++) { const row = []; for (let c = q.c0; c <= q.c1; c++) row.push(String(cfg.get(r, c) || '')); lines.push(row.join('\t')); }
    return lines.join('\r\n');
  }
  function copy(cut) {
    const t = selText();
    (navigator.clipboard && navigator.clipboard.writeText ? navigator.clipboard.writeText(t) : Promise.reject()).catch(() => {
      const ta = document.createElement('textarea'); ta.value = t; document.body.appendChild(ta); ta.select(); try { document.execCommand('copy'); } catch (x) { } ta.remove();
    });
    wrap.querySelectorAll('td.cpy').forEach(x => x.classList.remove('cpy'));
    const q = rect(); for (let r = q.r0; r <= q.r1; r++) for (let c = q.c0; c <= q.c1; c++) { const e2 = td(r, c); if (e2) e2.classList.add('cpy'); }
    if (cut) apply('');
    A.toast((cut ? 'Αποκοπή' : 'Αντιγραφή') + ': ' + ((q.r1 - q.r0 + 1) * (q.c1 - q.c0 + 1)) + ' κελιά · Ctrl+V για επικόλληση');
  }
  wrap.addEventListener('paste', e => {
    if (ed) return;
    e.preventDefault();
    const t = (e.clipboardData || window.clipboardData).getData('text');
    if (t == null) return;
    const rows = t.replace(/\r/g, '').replace(/\n$/, '').split('\n').map(l => l.split('\t'));
    const q = rect();
    if (rows.length === 1 && rows[0].length === 1) { apply(rows[0][0].trim()); return; }   // μία τιμή σε όλη την επιλογή
    const list = [];
    rows.forEach((row, i) => row.forEach((v, j) => { const r = q.r0 + i, c = q.c0 + j; if (r < R && c < C) list.push([r, c, v.trim()]); }));
    apply(null, list);
    st.ar = q.r0; st.ac = q.c0; st.r = Math.min(R - 1, q.r0 + rows.length - 1); st.c = Math.min(C - 1, q.c0 + Math.max(...rows.map(r => r.length)) - 1); paintSel();
  });
  // Ctrl+D / Ctrl+R: γεμίζει την επιλογή με την πρώτη γραμμή / στήλη της
  function fillFrom(dir) {
    const q = rect(), list = [];
    for (let r = q.r0; r <= q.r1; r++) for (let c = q.c0; c <= q.c1; c++) {
      const src = dir === 'down' ? cfg.get(q.r0, c) : cfg.get(r, q.c0);
      if ((dir === 'down' && r > q.r0) || (dir === 'right' && c > q.c0)) list.push([r, c, String(src || '')]);
    }
    if (list.length) apply(null, list);
  }

  render();
  wrap.scrollLeft = st.sx; wrap.scrollTop = st.sy;
  setTimeout(() => { const a = document.activeElement; if (st.focus || !a || a === document.body || a.closest("#nav")) wrap.focus({ preventScroll: true }); }, 0);
  return { el: wrap, st, focus: () => wrap.focus({ preventScroll: true }), select: (r, c) => { setCur(r, c); scrollTo(r, c); }, edit: openEditor, rect };
};
})();
