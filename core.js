// core.js - ο πυρήνας της σελίδας του ΛΜΧ4: στοιχεία, αποθήκευση, αναίρεση, πλοήγηση, βοηθητικά.
(function () {
'use strict';
const L = window.LMX;
const $ = id => document.getElementById(id);
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const MIKRA = ['Κυρ', 'Δευ', 'Τρί', 'Τετ', 'Πέμ', 'Παρ', 'Σάβ'];
const MERA_ON = ['Κυριακή', 'Δευτέρα', 'Τρίτη', 'Τετάρτη', 'Πέμπτη', 'Παρασκευή', 'Σάββατο'];
const MHNES = ['Ιανουάριος', 'Φεβρουάριος', 'Μάρτιος', 'Απρίλιος', 'Μάιος', 'Ιούνιος', 'Ιούλιος', 'Αύγουστος', 'Σεπτέμβριος', 'Οκτώβριος', 'Νοέμβριος', 'Δεκέμβριος'];
const MHNES_GEN = ['Ιανουαρίου', 'Φεβρουαρίου', 'Μαρτίου', 'Απριλίου', 'Μαΐου', 'Ιουνίου', 'Ιουλίου', 'Αυγούστου', 'Σεπτεμβρίου', 'Οκτωβρίου', 'Νοεμβρίου', 'Δεκεμβρίου'];
// σύγκριση χωρίς τόνους και κεφαλαία
const fold = s => String(s == null ? '' : s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase().replace(/\s+/g, ' ').trim();
const pad2 = L.pad2;

const A = window.A = {
  L, $, esc, fold, MIKRA, MERA_ON, MHNES, MHNES_GEN, pad2,
  D: null, ver: 0, settings: {}, paths: {}, kinito: {}, host: '',
  y: 0, m: 0, d: 1, page: 'mera',
  pages: {}, order: [],
  undoStack: [], redoStack: [],
};

// ------------------------------------------------------------------ επικοινωνία με τον server
A.api = async function (method, url, body, raw) {
  const opt = { method, headers: { 'x-lmx4': '1' } };
  if (body !== undefined) {
    if (raw) { opt.body = body; opt.headers['Content-Type'] = 'application/octet-stream'; }
    else { opt.body = JSON.stringify(body); opt.headers['Content-Type'] = 'application/json'; }
  }
  let r;
  try { r = await fetch(url, opt); }
  catch (e) { throw new Error('Η εφαρμογή δεν απαντά. Ξανάνοιξε το ΛΜΧ4.'); }
  const j = await r.json().catch(() => ({}));
  if (!r.ok) { const e = new Error(j.error || ('σφάλμα ' + r.status)); e.status = r.status; e.body = j; throw e; }
  return j;
};

// ------------------------------------------------------------------ η μηχανή του ΛΜΧ3 (ξαναφτιάχνεται μετά από κάθε αλλαγή)
let ENG = null;
A.eng = () => { if (!ENG && A.D) ENG = new L.Engine(A.D, {}); return ENG; };
A.ym = (y, m) => (y || A.y) + '-' + pad2(m || A.m);
A.nmer = (y, m) => L.daysIn(y || A.y, m || A.m);
A.dayLabel = (d, y, m) => { const dt = L.mkDate(y || A.y, m || A.m, d); return pad2(d) + ' ' + MIKRA[dt.getDay()]; };
A.isWe = (d, y, m) => { const w = L.mkDate(y || A.y, m || A.m, d).getDay(); return w === 0 || w === 6; };
A.isToday = (d, y, m) => { const n = new Date(); return n.getFullYear() === (y || A.y) && n.getMonth() + 1 === (m || A.m) && n.getDate() === d; };

// ------------------------------------------------------------------ αλλαγές, αναίρεση, αποθήκευση
let saveT = null, saving = false, dirty = false, saveErr = null, lastSaved = null;
A.commit = function (label, fn, opts) {
  opts = opts || {};
  const before = JSON.stringify(A.D);
  const r = fn(A.D);
  if (r === false) return false;
  if (JSON.stringify(A.D) === before) return false;
  A.undoStack.push({ label, s: before }); if (A.undoStack.length > 150) A.undoStack.shift();
  A.redoStack = [];
  ENG = null; dirty = true;
  scheduleSave(opts.reason);
  updUndo();
  if (!opts.noRender) A.refresh();
  return true;
};
A.undo = function () {
  const u = A.undoStack.pop(); if (!u) return;
  A.redoStack.push({ label: u.label, s: JSON.stringify(A.D) });
  A.D = JSON.parse(u.s); ENG = null; dirty = true; scheduleSave(); updUndo(); A.refresh();
  A.toast('Αναίρεση: ' + u.label);
};
A.redo = function () {
  const u = A.redoStack.pop(); if (!u) return;
  A.undoStack.push({ label: u.label, s: JSON.stringify(A.D) });
  A.D = JSON.parse(u.s); ENG = null; dirty = true; scheduleSave(); updUndo(); A.refresh();
  A.toast('Επανάληψη: ' + u.label);
};
function updUndo() {
  $('undo').disabled = !A.undoStack.length; $('redo').disabled = !A.redoStack.length;
  $('undo').title = A.undoStack.length ? 'Αναίρεση: ' + A.undoStack[A.undoStack.length - 1].label + ' (Ctrl+Z)' : 'Αναίρεση (Ctrl+Z)';
}
let pendingReason = null;
function scheduleSave(reason) {
  if (reason) pendingReason = reason;
  clearTimeout(saveT); setStatus();
  saveT = setTimeout(saveNow, 500);
}
async function saveNow() {
  if (saving) { scheduleSave(); return; }
  if (!dirty) return;
  saving = true; dirty = false; setStatus();
  const reason = pendingReason; pendingReason = null;
  try {
    const r = await A.api('PUT', '/api/data', { data: A.D, ver: A.ver, reason });
    A.ver = r.ver; lastSaved = new Date(); saveErr = null;
  } catch (e) {
    dirty = true; saveErr = e.message;
    if (e.status === 409) { A.toast(e.message); await A.load(); }
    else setTimeout(() => scheduleSave(), 4000);
  } finally { saving = false; setStatus(); }
}
A.flush = async () => { clearTimeout(saveT); if (dirty) await saveNow(); };
function setStatus() {
  const s = $('status');
  if (saveErr) { s.className = 'status bad'; s.textContent = 'Δεν σώθηκε: ' + saveErr; return; }
  s.className = 'status';
  s.textContent = saving || dirty ? 'Αποθήκευση…' : lastSaved ? 'Σώθηκε ' + pad2(lastSaved.getHours()) + ':' + pad2(lastSaved.getMinutes()) : A.D ? 'Όλα σωσμένα' : '';
}
window.addEventListener('beforeunload', e => { if (dirty || saving) { A.flush(); e.preventDefault(); e.returnValue = ''; } });

// ------------------------------------------------------------------ μήνες
A.monthKeys = function () {
  const ks = new Set(Object.keys((A.D && A.D.months) || {}));
  const now = new Date(); const add = (y, m) => ks.add(y + '-' + pad2(m));
  add(now.getFullYear(), now.getMonth() + 1);
  if (A.y) add(A.y, A.m);
  return [...ks].filter(k => /^\d{4}-\d{2}$/.test(k)).sort();
};
A.monthName = k => { const [y, m] = k.split('-').map(Number); return MHNES[m - 1] + ' ' + y; };
// ο μήνας γράφεται στα στοιχεία όπως τον δείχνει η μηχανή (ίδιοι άνθρωποι με τον προηγούμενο, άδειο πλέγμα)
A.ensureMonth = function (D, y, m) {
  const key = y + '-' + pad2(m);
  D.months = D.months || {};
  const mm = D.months[key] = D.months[key] || {};
  if (!mm.opl) {
    const rows = new L.Engine(D, {}).oplMina(y, m);
    mm.opl = rows.map(r => ({ on: r.on, d: [], ep: '' }));
  }
  if (!mm.ste) mm.ste = {};
  return mm;
};
A.trimArr = a => { while (a.length && (a[a.length - 1] == null || a[a.length - 1] === '')) a.pop(); return a; };
// γραμμή οπλίτη στον μήνα (προστίθεται αν λείπει, π.χ. νέος στη δύναμη)
A.oplRow = function (D, y, m, name) {
  const mm = A.ensureMonth(D, y, m), N = L.up(name);
  let r = mm.opl.find(x => L.up(x.on) === N);
  if (!r) { r = { on: name, d: [], ep: '' }; mm.opl.push(r); }
  return r;
};
A.setOpl = function (D, y, m, name, d, v) {
  const r = A.oplRow(D, y, m, name);
  while (r.d.length < d - 1) r.d.push('');
  r.d[d - 1] = v ? L.kodikos(v) : '';
  A.trimArr(r.d);
};
A.setSte = function (D, y, m, kod, d, v) {
  const mm = A.ensureMonth(D, y, m);
  const a = mm.ste[kod] = mm.ste[kod] || [];
  while (a.length < d - 1) a.push('');
  a[d - 1] = v || '';
  A.trimArr(a);
  if (!a.length) delete mm.ste[kod];
};
A.setMonth = function (k) {
  const [y, m] = k.split('-').map(Number);
  A.y = y; A.m = m; A.d = Math.min(A.d, L.daysIn(y, m));
  fillMonths(); A.refresh();
};
function fillMonths() {
  const sel = $('mina'), cur = A.ym();
  sel.innerHTML = A.monthKeys().map(k => '<option value="' + k + '"' + (k === cur ? ' selected' : '') + '>' + A.monthName(k) + '</option>').join('');
}
A.fillMonths = fillMonths;
function shiftMonth(n) {
  let y = A.y, m = A.m + n; if (m < 1) { m = 12; y--; } if (m > 12) { m = 1; y++; }
  A.setMonth(y + '-' + pad2(m));
}

// ------------------------------------------------------------------ πλοήγηση
const ICONS = {
  edit: '<path d="M4 20h4L19 9l-4-4L4 16v4z"/><path d="M14 6l4 4"/>',
  mera: '<path d="M4 5h16v15H4zM4 9h16M8 3v4M16 3v4"/><path d="M8 13h3v3H8z"/>',
  so: '<path d="M3 4h18v16H3zM3 9h18M3 14h18M8 4v16"/>',
  ss: '<path d="M3 4h18v16H3zM9 4v16M15 4v16M3 9h18"/>',
  print: '<path d="M6 9V3h12v6M6 18H4v-7h16v7h-2M7 14h10v7H7z"/>',
  sum: '<path d="M4 20V10M10 20V4M16 20v-8M22 20H2"/>',
  opl: '<circle cx="9" cy="8" r="3.2"/><path d="M3 20c.6-4 3-6 6-6s5.4 2 6 6M16 5.5a3 3 0 0 1 0 5.6M18 14c2 .8 3 2.6 3.4 5"/>',
  ste: '<circle cx="12" cy="7.5" r="3.5"/><path d="M5 21c.8-4.4 3.6-7 7-7s6.2 2.6 7 7M9 3.5l3-1.5 3 1.5"/>',
  kat: '<path d="M8 6h13M8 12h13M8 18h13M3.5 6h.01M3.5 12h.01M3.5 18h.01"/>',
  opla: '<path d="M3 14h11l3-3h4v3h-3l-2 2v4h-3v-3H3z"/>',
  ryth: '<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M4.9 19.1 7 17M17 7l2.1-2.1"/>',
  sys: '<path d="M4 4h16v12H4zM8 20h8M12 16v4"/><path d="M8 10l2 2 4-4"/>',
};
A.register = function (id, def) { A.pages[id] = def; if (!A.order.includes(id)) A.order.push(id); };
function renderNav() {
  const groups = [['', ['mera', 'so', 'ss', 'print', 'edit', 'sum']], ['Στοιχεία', ['opl', 'ste', 'kat', 'opla', 'ryth']], ['', ['sys']]];
  let h = '';
  for (const [g, ids] of groups) {
    if (g) h += '<h3>' + g + '</h3>'; else if (h) h += '<h3></h3>';
    for (const id of ids) {
      const p = A.pages[id]; if (!p) continue;
      const n = p.badge ? p.badge() : '';
      h += '<button data-page="' + id + '" class="' + (A.page === id ? 'on' : '') + '"' + (!A.D && id !== 'sys' ? ' disabled' : '') + '><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">' + (ICONS[id] || '') + '</svg>' + esc(p.nav || p.title) + (n ? '<span class="n">' + esc(n) + '</span>' : '') + '</button>';
    }
  }
  $('nav').innerHTML = h;
}
A.go = function (id, opts) {
  if (!A.pages[id]) return;
  if (!A.D && id !== 'sys' && id !== 'welcome') id = 'welcome';
  A.page = id;
  try { localStorage.setItem('lmx4-page', id); } catch (e) { }
  A.refresh(opts);
};
A.refresh = function () {
  const p = A.pages[A.page] || A.pages.welcome;
  renderNav();
  $('title').textContent = p.title;
  $('monBox').hidden = !p.month || !A.D;
  if (p.month && A.D) fillMonths();
  const v = $('view');
  v.className = 'view' + (p.flush ? ' flush' : '');
  const sx = v.scrollLeft, sy = v.scrollTop, same = v.dataset.page === A.page;
  v.dataset.page = A.page;
  A.closePop();
  try { p.render(v); }
  catch (e) { console.error(e); v.innerHTML = '<div class="card badbox"><b>Σφάλμα σελίδας:</b> ' + esc(e && e.message || e) + '</div>'; }
  if (same) { v.scrollLeft = sx; v.scrollTop = sy; } else { v.scrollTop = 0; }
  renderFoot();
};
function renderFoot() {
  const D = A.D;
  if (!D) { $('foot').innerHTML = 'Χωρίς στοιχεία ακόμα.'; return; }
  const k = A.kinito || {};
  const kin = !k.ok ? '<span title="Δεν βρέθηκε ο φάκελος ΛΜΧ3 ΚΙΝΗΤΟ">κινητό: —</span>'
    : k.pending ? '<span>κινητό: σε αναμονή</span>'
    : k.last ? '<span class="' + (k.last.ok ? '' : 'no') + '" title="' + esc(k.last.msg) + '">κινητό: ' + (k.last.ok ? '✓ ' : '! ') + A.fmtT(k.last.t) + '</span>' : '<span>κινητό: —</span>';
  $('foot').innerHTML = '<div class="row"><span>' + D.opl.length + ' οπλίτες</span><span>' + D.ste.length + ' στελέχη</span></div><div class="row" style="margin-top:3px">' + kin + '</div>';
}
A.renderFoot = renderFoot;

// ------------------------------------------------------------------ βοηθητικά σελίδας
A.fmtT = t => { const x = new Date(t); return isNaN(x) ? '' : pad2(x.getDate()) + '/' + pad2(x.getMonth() + 1) + ' ' + pad2(x.getHours()) + ':' + pad2(x.getMinutes()); };
let toastT = null;
A.toast = function (msg, action, fn, ms) {
  let t = document.querySelector('.toast');
  if (!t) { t = document.createElement('div'); t.className = 'toast'; t.setAttribute('role', 'status'); document.body.appendChild(t); }
  t.innerHTML = esc(msg) + (action ? '<button>' + esc(action) + '</button>' : '');
  if (action) t.querySelector('button').onclick = () => { t.remove(); fn(); };
  clearTimeout(toastT); toastT = setTimeout(() => t.remove(), ms || (action ? 7000 : 3200));
};
A.dialog = function (title, html, buttons) {
  return new Promise(resolve => {
    const d = document.createElement('dialog');
    d.innerHTML = '<h2>' + esc(title) + '</h2><div>' + html + '</div><div class="btnrow">' +
      buttons.map((b, i) => '<button data-i="' + i + '" class="' + (b.cls || '') + '">' + esc(b.label) + '</button>').join('') + '</div>';
    document.body.appendChild(d);
    d.addEventListener('click', e => { const b = e.target.closest('button[data-i]'); if (b) { const v = buttons[+b.dataset.i].value; d.close(); d.remove(); resolve(typeof v === 'function' ? v(d) : v); } });
    d.addEventListener('cancel', () => { d.remove(); resolve(null); });
    d.showModal();
    const f = d.querySelector('input,select,textarea') || d.querySelector('button.pri'); if (f) f.focus();
  });
};
A.confirm = (title, html, yes, cls) => A.dialog(title, html, [{ label: 'Άκυρο', value: false }, { label: yes || 'Ναι', value: true, cls: cls || 'pri' }]);
A.closePop = () => { $('pop').innerHTML = ''; };

// τύπος κωδικού για τα χρώματα
A.kodTypos = function (kod) {
  if (!kod) return '';
  const y = A.eng().KAT[L.kodikos(kod)];
  return y ? y.Typos : 'un';
};
A.ypLabel = function (kod) {
  const y = A.eng().KAT[kod];
  if (!y) return 'εκτός καταλόγου';
  let t = y.Thesi || y.Typos;
  if (y.Enotita && y.Enotita !== 'ΚΕΦΑΛΙΔΑ' && y.Enotita !== y.Thesi) t = y.Enotita + (y.Thesi ? ' · ' + y.Thesi : '');
  return t === kod ? y.Typos : t;
};
A.TYPOI = ['ΥΠΗΡΕΣΙΑ', 'ΚΕΦΑΛΙΔΑ', 'ΕΞΟΔΟΣ', 'ΥΠΗΡΕΣΙΑΚΟ', 'ΑΔΕΙΑ', 'ΑΠΟΣΠΑΣΗ', 'ΕΛΕΥΘΕΡΟΣ'];
A.TYPOS_ON = { 'ΥΠΗΡΕΣΙΑ': 'Υπηρεσία', 'ΚΕΦΑΛΙΔΑ': 'Κεφαλίδα', 'ΕΞΟΔΟΣ': 'Έξοδος', 'ΥΠΗΡΕΣΙΑΚΟ': 'Υπηρεσιακό', 'ΑΔΕΙΑ': 'Άδεια', 'ΑΠΟΣΠΑΣΗ': 'Απόσπαση', 'ΕΛΕΥΘΕΡΟΣ': 'Ελεύθερος', un: 'Εκτός καταλόγου' };
A.legend = () => '<div class="legend">' + A.TYPOI.concat('un').map(t => '<span><i class="k-' + t + '" style="background:var(--t-' + ({ 'ΥΠΗΡΕΣΙΑ': 'yp', 'ΚΕΦΑΛΙΔΑ': 'kef', 'ΕΞΟΔΟΣ': 'ex', 'ΑΔΕΙΑ': 'ad', 'ΑΠΟΣΠΑΣΗ': 'ap', 'ΥΠΗΡΕΣΙΑΚΟ': 'ypm', 'ΕΛΕΥΘΕΡΟΣ': 'el', un: 'un' }[t]) + ')"></i>' + A.TYPOS_ON[t] + '</span>').join('') + '</div>';
A.typeColor = t => 'var(--t-' + ({ 'ΥΠΗΡΕΣΙΑ': 'yp', 'ΚΕΦΑΛΙΔΑ': 'kef', 'ΕΞΟΔΟΣ': 'ex', 'ΑΔΕΙΑ': 'ad', 'ΑΠΟΣΠΑΣΗ': 'ap', 'ΥΠΗΡΕΣΙΑΚΟ': 'ypm', 'ΕΛΕΥΘΕΡΟΣ': 'el' }[t] || 'un') + ')';

// τιμή κελιού από το Excel σε κείμενο (ώρες 0.3125 -> 07:30)
A.txt = v => L.txt(v);
A.download = function (blob, name) {
  const url = URL.createObjectURL(blob), a = document.createElement('a');
  a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
};
A.fileToB64 = f => new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(String(r.result).split(',')[1]); r.onerror = rej; r.readAsDataURL(f); });
A.open = (what, file) => A.api('POST', '/api/open', { what, file }).catch(e => A.toast(e.message));

// ------------------------------------------------------------------ φόρτωμα
A.load = async function () {
  const r = await A.api('GET', '/api/data');
  A.D = r.data; A.ver = r.ver; A.settings = r.settings; A.paths = r.paths; A.kinito = r.kinito || {}; A.host = r.host;
  ENG = null;
  if (A.D) { // συμβατότητα με παλαιότερα
    A.D.months = A.D.months || {}; A.D.opla = A.D.opla && A.D.opla.list ? A.D.opla : { list: [], ryth: {} };
    A.D.vathmoi = A.D.vathmoi || []; A.D.wraria = A.D.wraria || []; A.D.ryth = A.D.ryth || {};
    // σημειώσεις του Excel που είχαν μπει ως τιμές (π.χ. «Η λίστα που βγαίνει στα dropdown…»)
    const note = v => /[a-zά-ώ]/.test(String(v)) || String(v).length > 40;
    A.D.vathmoi = A.D.vathmoi.filter(v => !note(v)); A.D.wraria = A.D.wraria.filter(v => !note(v));
  }
  lastSaved = r.saved ? new Date(r.saved) : null;
  setStatus();
};
A.setData = function (data, label, reason) {
  // ολόκληρα νέα στοιχεία (εισαγωγή, επαναφορά): μπαίνουν στην αναίρεση κι αυτά
  if (A.D) { A.undoStack.push({ label, s: JSON.stringify(A.D) }); A.redoStack = []; }
  A.D = data; ENG = null; dirty = true; scheduleSave(reason); updUndo();
};

// ------------------------------------------------------------------ τι διαφέρει ανάμεσα σε δύο εκδόσεις στοιχείων
// (αλλαγές από το κινητό: ποια κομμάτια άλλαξαν σε σχέση με αυτό που είχε έρθει από το laptop)
const PART_LABEL = { opl: 'Δύναμη · οπλίτες', ste: 'Δύναμη · στελέχη', yp: 'Κατάλογος υπηρεσιών', wraria: 'Ωράρια', ryth: 'Ρυθμίσεις', vathmoi: 'Βαθμοί', opla: 'Οπλισμός', cheir: 'Αλλαγές στο έντυπο' };
const sj = v => JSON.stringify(v == null ? null : v);
A.diffParts = function (base, data) {
  base = base || {}; data = data || {};
  const out = [];
  for (const k of Object.keys(PART_LABEL)) if (sj(base[k]) !== sj(data[k])) out.push({ k, label: PART_LABEL[k] });
  const ms = new Set([...Object.keys(base.months || {}), ...Object.keys(data.months || {})]);
  for (const m of [...ms].sort()) for (const w of ['opl', 'ste']) {
    if (sj(((base.months || {})[m] || {})[w]) === sj(((data.months || {})[m] || {})[w])) continue;
    const [y, mm] = m.split('-').map(Number);
    out.push({ k: 'm:' + m + ':' + w, label: (w === 'opl' ? 'Σεντόνι οπλιτών' : 'Σεντόνι στελεχών') + ' ' + MHNES[mm - 1] + ' ' + y });
  }
  return out;
};
A.partOf = function (D, k) { if (!k.startsWith('m:')) return D[k]; const [, m, w] = k.split(':'); return ((D.months || {})[m] || {})[w]; };
A.applyParts = function (D, src, keys) {
  for (const k of keys) {
    const v = A.partOf(src, k), cp = v === undefined ? undefined : JSON.parse(JSON.stringify(v));
    if (!k.startsWith('m:')) { if (cp === undefined) delete D[k]; else D[k] = cp; continue; }
    const [, m, w] = k.split(':'); D.months = D.months || {};
    if (cp === undefined) { if (D.months[m]) { delete D.months[m][w]; if (!Object.keys(D.months[m]).length) delete D.months[m]; } }
    else (D.months[m] = D.months[m] || {})[w] = cp;
  }
};

// ------------------------------------------------------------------ ενέργειες
document.addEventListener('click', e => {
  const t = e.target.closest('button'); if (!t) return;
  if (t.dataset.page) { A.go(t.dataset.page); return; }
  if (t.id === 'undo') { A.undo(); return; }
  if (t.id === 'redo') { A.redo(); return; }
  if (t.id === 'mPrev') { shiftMonth(-1); return; }
  if (t.id === 'mNext') { shiftMonth(1); return; }
});
document.addEventListener('change', e => { if (e.target.id === 'mina') A.setMonth(e.target.value); });
document.addEventListener('keydown', e => {
  const inField = e.target.closest('input,textarea,select,[contenteditable]');
  if ((e.ctrlKey || e.metaKey) && !e.altKey) {
    const k = e.key.toLowerCase();
    if (k === 'z' && !e.shiftKey && !inField) { e.preventDefault(); A.undo(); }
    else if ((k === 'y' || (k === 'z' && e.shiftKey)) && !inField) { e.preventDefault(); A.redo(); }
    else if (k === 's') { e.preventDefault(); A.flush().then(() => A.toast('Σώθηκε')); }
    else if (k === 'p' && A.D) { e.preventDefault(); A.go('print'); }
  }
  if (e.altKey && !e.ctrlKey && A.pages[A.page] && A.pages[A.page].month) {
    if (e.key === 'PageUp') { e.preventDefault(); shiftMonth(-1); }
    if (e.key === 'PageDown') { e.preventDefault(); shiftMonth(1); }
  }
});

// «είμαι εδώ»: όταν κλείσει το παράθυρο, κλείνει και ο server
function alive() { fetch('/api/alive', { method: 'POST', headers: { 'x-lmx4': '1' } }).catch(() => { }); }
setInterval(alive, 15000);
window.addEventListener('pagehide', () => { try { navigator.sendBeacon('/api/bye', ''); } catch (e) { } });
setInterval(async () => { try { A.kinito = await A.api('GET', '/api/kinito'); renderFoot(); } catch (e) { } }, 60000);

A.start = async function () {
  alive();
  try { await A.load(); }
  catch (e) { $('view').innerHTML = '<div class="card badbox" style="margin:20px">' + esc(e.message) + '</div>'; return; }
  const now = new Date();
  const ks = A.monthKeys(), cur = now.getFullYear() + '-' + pad2(now.getMonth() + 1);
  const k0 = ks.includes(cur) ? cur : ks[ks.length - 1];
  [A.y, A.m] = k0.split('-').map(Number);
  A.d = k0 === cur ? now.getDate() : 1;
  let p = 'mera'; try { p = localStorage.getItem('lmx4-page') || 'mera'; } catch (e) { }
  A.go(A.D ? (A.pages[p] ? p : 'mera') : 'welcome');
  window.LMXR.init().catch(e => A.toast('Δεν φορτώθηκαν τα εργαλεία PDF: ' + e.message));
};
})();
