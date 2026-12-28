// pages3.js - Αλλαγές στο έντυπο: ό,τι θες, γραμμένο απευθείας πάνω στο πρόγραμμα, στα αδειόχαρτα και στον οπλισμό.
// Οι αλλαγές σώζονται στα στοιχεία (D.cheir) ανά ημέρα και μπαίνουν σε κάθε PDF εκείνης της ημέρας.
(function () {
'use strict';
const A = window.A, L = A.L, R = window.LMXR, $ = A.$, esc = A.esc, pad2 = A.pad2;

const KINDS = [['prog', 'Πρόγραμμα υπηρεσιών'], ['sim', 'Αδειόχαρτα - υπηρεσιακά'], ['opl', 'Οπλισμός']];
const ZOOMS = [[0, 'Πλάτος οθόνης'], [760, '100%'], [950, '125%'], [1140, '150%']];
let CUR = null;   // { kind, pages, k }
let EP = null;    // ανοιχτό παράθυρο αλλαγής
const kind = () => localStorage.getItem('lmx4-ed-kind') || 'prog';
const zoomSel = () => { const v = localStorage.getItem('lmx4-ed-zoom'); return v != null ? +v : (window.innerWidth < 860 ? 0 : 760); };
const zoomW = () => { const z = zoomSel(); if (z) return z; const b = $('edPages'); return Math.max(280, Math.min(1140, ((b && b.clientWidth) || window.innerWidth - 24) - 8)); };
const prefix = () => kind() + '|' + A.ymd(A.y, A.m, A.d) + '|';
const isBold = f => f === 'B' || f === 'BI';

// ------------------------------------------------------------ άτομα της δύναμης (για τις λίστες)
function people() {
  const eng = A.eng();
  const ste = eng.stelexi.map(s => ({ t: 'Σ', on: s.Onoma, yp: s.OnomaYp, v: s.Vathmos, vy: s.VathmosYp }));
  const opl = eng.oplites.map(o => ({ t: 'Ο', on: o.Onoma, yp: L.onomaYp(o.Onoma, ''), v: o.Vathmos, vy: L.vathmosYp(o.Vathmos) }));
  return { ste, opl, all: ste.concat(opl) };
}
const hasLower = s => /[a-zά-ώ]/.test(String(s || ''));
function rankLike(text, P) {
  const t = L.up(text);
  if (!t) return true;
  return P.all.some(p => L.up(p.v) === t || L.up(p.vy) === t) || (A.D.vathmoi || []).some(v => L.up(v) === t);
}
// το κομμάτι του βαθμού δίπλα σε ένα όνομα: από κάτω (υπογραφές) ή αριστερά στην ίδια γραμμή (πίνακες)
function rankUnit(pg, un) {
  const P = people();
  let best = null, bd = 1e9;
  for (const r of pg.units) {
    if (r === un || r.g !== un.g || r.add) continue;
    const a = r.box, b = un.box;
    const ovX = Math.min(a.x2, b.x2) - Math.max(a.x1, b.x1);
    const below = a.y1 >= b.y2 - 3 && a.y1 - b.y2 < 16 && ovX > 0;
    const cyA = (a.y1 + a.y2) / 2, cyB = (b.y1 + b.y2) / 2;
    const left = Math.abs(cyA - cyB) < 3 && a.x2 <= b.x1 + 3 && b.x1 - a.x2 < 160;
    if (!below && !left) continue;
    if (!rankLike(r.cur, P)) continue;
    const d = below ? a.y1 - b.y2 : 100 + b.x1 - a.x2;
    if (d < bd) { bd = d; best = r; }
  }
  return best;
}

// ------------------------------------------------------------ η σελίδα
A.register('edit', {
  title: 'Αλλαγές στο έντυπο', nav: 'Αλλαγές στο έντυπο', month: true,
  render(v) {
    closeEd();
    const N = A.nmer(), k = kind();
    const dOpts = Array.from({ length: N }, (_, i) => { const d = i + 1, w = L.mkDate(A.y, A.m, d).getDay(); return '<option value="' + d + '"' + (d === A.d ? ' selected' : '') + '>' + L.MERES_MIKRA[w] + ' ' + d + '</option>'; }).join('');
    let h = '<div class="toolbar edtool"><div class="seg">' + KINDS.map(([id, l]) => '<button data-edk="' + id + '" class="' + (id === k ? 'on' : '') + '">' + l + '</button>').join('') + '</div>' +
      '<div class="seg"><button data-edd="-1" aria-label="Προηγούμενη μέρα">‹</button><select id="edDay" aria-label="Ημέρα">' + dOpts + '</select><button data-edd="1" aria-label="Επόμενη μέρα">›</button></div>' +
      '<div class="seg">' + ZOOMS.map(([w, l]) => '<button data-edz="' + w + '" class="' + (w === zoomSel() ? 'on' : '') + '">' + l + '</button>').join('') + '</div>' +
      '<span class="sp"></span><button id="edPdf" class="pri">Φτιάξε το PDF</button></div>';
    h += '<div class="edwrap"><div class="edpages" id="edPages"><p class="note">Ετοιμάζω το έντυπο…</p></div><aside class="card edside" id="edSide"></aside></div>';
    v.innerHTML = h;
    side();
    R.init().then(draw).catch(e => { const b = $('edPages'); if (b) b.innerHTML = '<p class="st bad">' + esc(e.message) + '</p>'; });
  },
});

function draw() {
  const box = $('edPages'); if (!box) return;
  const k = kind(), b = A.buildPages(k, A.y, A.m, [A.d]);
  const W = zoomW(), sc = W / R.PW;
  CUR = { kind: k, pages: b.pages, k: sc };
  if (!b.pages.length) { box.innerHTML = '<div class="card empty" style="width:' + W + 'px">' + (k === 'sim' ? 'Κανένα αδειόχαρτο ή υπηρεσιακό αυτή τη μέρα.' : 'Τίποτα για εκτύπωση αυτή τη μέρα.') + '</div>'; return; }
  box.innerHTML = '';
  b.pages.forEach((pg, pi) => {
    const wrap = document.createElement('div'); wrap.className = 'edpg'; wrap.dataset.pi = pi;
    const cv = document.createElement('canvas'); wrap.appendChild(cv);
    R.toCanvas(cv, pg, W);
    const ov = document.createElement('div'); ov.className = 'edov'; ov.dataset.pi = pi;
    ov.innerHTML = pg.units.map((u, ui) => {
      const bx = u.box; if (!bx || !(bx.x2 > bx.x1)) return '';
      return '<div class="eu' + (u.edited ? ' ed' : '') + (u.slot && !u.edited ? ' slot' : '') + '" data-ui="' + ui + '" title="' + esc(u.slot && !u.edited ? 'Κενό: κλικ για να γράψεις' : (u.edited && !u.add ? 'Αρχικό: ' + (u.text || '(κενό)') : u.cur)) + '" style="left:' + (bx.x1 * sc).toFixed(1) + 'px;top:' + (bx.y1 * sc).toFixed(1) + 'px;width:' + ((bx.x2 - bx.x1) * sc).toFixed(1) + 'px;height:' + ((bx.y2 - bx.y1) * sc).toFixed(1) + 'px"></div>';
    }).join('');
    wrap.appendChild(ov);
    const cap = document.createElement('div'); cap.className = 'note'; cap.textContent = 'Σελίδα ' + (pi + 1) + ' από ' + b.pages.length;
    box.appendChild(wrap); box.appendChild(cap);
  });
}

// ------------------------------------------------------------ λίστα αλλαγών της ημέρας
function side() {
  const el = $('edSide'); if (!el) return;
  const C = A.D.cheir || {}, pre = prefix(), items = [];
  for (const g of Object.keys(C)) {
    if (!g.startsWith(pre)) continue;
    for (const key of Object.keys(C[g])) {
      if (key === '_add') { (C[g]._add || []).forEach((a, ai) => items.push({ g, key: '+' + ai, html: '<b>+</b> «' + esc(a.s) + '»' })); continue; }
      const orig = key.replace(/#\d+$/, ''), nw = C[g][key].s;
      items.push({ g, key, html: '«' + esc(orig === '∅' ? '(κενό)' : orig) + '» → ' + (nw ? '«<b>' + esc(nw) + '</b>»' : '<i>σβησμένο</i>') });
    }
  }
  const all = Object.keys(C).reduce((n, g) => n + Object.keys(C[g]).reduce((a, k) => a + (k === '_add' ? C[g]._add.length : 1), 0), 0);
  el.innerHTML = '<h2>Πώς δουλεύει</h2><ul class="note" style="margin:0 0 10px;padding-left:18px;line-height:1.6">' +
    '<li><b>Κλικ πάνω σε κείμενο</b>: το αλλάζεις, γράφοντας ή από λίστα (π.χ. άλλος διοικητής).</li>' +
    '<li><b>Κλικ σε κενό κελί</b>: γράφεις μέσα του.</li><li><b>Κλικ σε άδειο σημείο</b>: προσθέτεις δικό σου κείμενο.</li>' +
    '<li>Οι αλλαγές ισχύουν μόνο γι’ αυτή τη μέρα και μπαίνουν σε κάθε PDF της. Τα στοιχεία (σεντόνια, δύναμη) δεν αλλάζουν.</li></ul>' +
    '<h2>Αλλαγές αυτής της μέρας <span>' + items.length + '</span></h2>' +
    (items.length ? '<ul class="files">' + items.map(it => '<li><span class="nm" style="white-space:normal">' + it.html + '</span><button class="ghost" data-rg="' + esc(it.g) + '" data-rk="' + esc(it.key) + '" title="Επαναφορά">↺</button></li>').join('') + '</ul><div class="btnrow" style="margin-top:8px"><button id="edResetDay" class="bad">Επαναφορά όλων</button></div>'
      : '<p class="note">Καμία ακόμα.</p>') +
    (all > items.length ? '<p class="note">Σε άλλες μέρες/έντυπα: ' + (all - items.length) + ' αλλαγές.</p>' : '');
}

// ------------------------------------------------------------ αποθήκευση
function setEdit(D, g, key, val) {
  const C = D.cheir = D.cheir || {}, G = C[g] = C[g] || {};
  if (key[0] === '+') {
    const ai = +key.slice(1); G._add = G._add || [];
    if (val == null) G._add.splice(ai, 1); else G._add[ai] = val;
    if (!G._add.length) delete G._add;
  } else if (val == null) delete G[key]; else G[key] = val;
  if (!Object.keys(G).length) delete C[g];
}
function addEdit(D, g, val) { const C = D.cheir = D.cheir || {}, G = C[g] = C[g] || {}; (G._add = G._add || []).push(val); }

// ------------------------------------------------------------ παράθυρο αλλαγής
function closeEd() { if (EP) { EP.pop.remove(); EP = null; } document.querySelectorAll('.eu.sel').forEach(e => e.classList.remove('sel')); }
function openEd(pi, ui, at) {
  closeEd();
  const pg = CUR.pages[pi], un = pg.units[ui]; if (!un) return;
  const P = people();
  const f0 = un.bx ? un.bx.f : 'R';
  const b0 = isBold(f0);
  EP = { pi, un, b0, b: un.ed && un.ed.b != null ? !!un.ed.b : (un.add ? !!un.ed.b : b0), k: un.ed && un.ed.k ? un.ed.k : 1, sz: un.add ? (un.ed.sz || 11) : 0 };
  const forms = new Set();
  for (const p of P.all) [p.on, p.yp, p.v, p.vy].forEach(x => { if (x) forms.add(x); });
  (A.D.vathmoi || []).forEach(x => forms.add(x));
  const pop = document.createElement('div'); pop.className = 'edpop';
  pop.innerHTML = '<div class="edhead"><div class="h">' + (un.add ? 'Δικό σου κείμενο' : un.slot ? 'Κενό κελί' : 'Αρχικό: «' + esc(un.text) + '»') + '</div><button class="ghost" id="epX" title="Κλείσιμο" aria-label="Κλείσιμο">✕</button></div>' +
    '<input id="epT" list="epDl" autocomplete="off" spellcheck="false" value="' + esc(un.cur) + '" aria-label="Κείμενο">' +
    '<datalist id="epDl">' + [...forms].map(x => '<option value="' + esc(x) + '">').join('') + '</datalist>' +
    '<select id="epP" aria-label="Άτομο από τη δύναμη"><option value="">Άτομο από τη δύναμη…</option><optgroup label="Στελέχη">' + P.ste.map((p, i) => '<option value="s' + i + '">' + esc(p.v + ' ' + p.on) + '</option>').join('') + '</optgroup><optgroup label="Οπλίτες">' + P.opl.map((p, i) => '<option value="o' + i + '">' + esc(p.v + ' ' + p.on) + '</option>').join('') + '</optgroup></select>' +
    '<label class="chk" id="epRankL" hidden><input type="checkbox" id="epRank" checked> <span id="epRankT"></span></label>' +
    '<label class="chk" id="epFrL" hidden><input type="checkbox" id="epFr" checked> <span id="epFrT"></span></label>' +
    '<div class="btnrow"><button id="epB" class="' + (EP.b ? 'on' : '') + '" title="Έντονα"><b>B</b></button><button id="epSm" title="Μικρότερα">A−</button><button id="epLg" title="Μεγαλύτερα">A+</button><span class="note" id="epK"></span><span class="sp"></span>' +
    (un.edited ? '<button id="epReset" title="Όπως ήταν">' + (un.add ? 'Διαγραφή' : 'Επαναφορά') + '</button>' : '') +
    (!un.add && !un.slot ? '<button id="epDel" title="Να μη φαίνεται">Σβήσιμο</button>' : '') +
    '<button id="epNo">Άκυρο</button><button class="pri" id="epOk">Εντάξει</button></div><div class="note" style="margin-top:6px"><kbd>Enter</kbd> εντάξει · <kbd>Esc</kbd> ή πάτημα έξω: άκυρο</div>';
  document.body.appendChild(pop);
  EP.pop = pop;
  EP.at = at || document.querySelector('.edov[data-pi="' + pi + '"] .eu[data-ui="' + ui + '"]').getBoundingClientRect();
  place();
  const sel = document.querySelector('.edov[data-pi="' + pi + '"] .eu[data-ui="' + ui + '"]'); if (sel) sel.classList.add('sel');
  showK();
  const inp = $('epT'); inp.focus(); inp.select();
}
function openAdd(pi, x, y, rect) {
  closeEd();
  const pg = CUR.pages[pi];
  // σε ποια ομάδα πέφτει το σημείο (στα αδειόχαρτα: σε ποιο χαρτί)
  let g = pg.g, o = { x: 0, y: 0 }, s = (pg.zoom || 100) / 100;
  if (pg.gorig) { let best = null; for (const [gg, oo] of Object.entries(pg.gorig)) if (oo.y <= y + 4 && (!best || oo.y > best[1].y)) best = [gg, oo]; if (!best) best = Object.entries(pg.gorig)[0]; if (best) { g = best[0]; o = best[1]; s = best[1].s || s; } }
  if (!g) return;
  const sz = Math.round((CUR.kind === 'sim' ? 12 : 11) * s * 10) / 10;
  const un = { g, key: '+new', text: '', cur: '', add: true, isNew: true, ed: { x: +(x - o.x).toFixed(1), y: +(y - o.y + sz * 0.35).toFixed(1), sz, b: false }, edited: false };
  pg.units.push(un);
  openEd(pi, pg.units.length - 1, rect);
}
// κάτω από το κομμάτι· αν δεν χωράει, από πάνω του
function place() {
  if (!EP) return;
  const r = EP.at, pop = EP.pop, h = pop.offsetHeight, w = pop.offsetWidth;
  let top = r.bottom + 6;
  if (top + h > window.innerHeight - 8) top = Math.max(8, (r.top != null ? r.top : r.bottom) - h - 6);
  pop.style.top = top + 'px'; pop.style.left = Math.max(8, Math.min(r.left, window.innerWidth - w - 8)) + 'px';
}
function showK() { const e = $('epK'); if (!e || !EP) return; const k = EP.un.add ? EP.sz : Math.round(EP.k * 100); e.textContent = EP.un.add ? k + 'pt' : (k === 100 ? '' : k + '%'); const b = $('epB'); if (b) b.classList.toggle('on', EP.b); }
function personPicked(val) {
  if (!val || !EP) return;
  const P = people(), p = (val[0] === 's' ? P.ste : P.opl)[+val.slice(1)]; if (!p) return;
  const un = EP.un;
  // ίδια μορφή με το αρχικό: «Λαγός Ευστάθιος» (υπογραφές) ή «ΛΑΓΟΣ ΕΥΣΤΑΘΙΟΣ» (πίνακες)
  const orig = un.text || un.cur;
  let form = hasLower(orig) ? 'yp' : 'on';
  const q = P.all.find(x => x.yp === orig || L.up(x.on) === L.up(orig)); if (q) form = q.yp === orig && hasLower(orig) ? 'yp' : 'on';
  $('epT').value = form === 'yp' ? (p.yp || p.on) : p.on;
  EP.rank = null; $('epRankL').hidden = true; EP.frasi = null; $('epFrL').hidden = true;
  if (un.add) return;
  const pg = CUR.pages[EP.pi];
  const ru = rankUnit(pg, un);
  // ο μόνιμος διοικητής δεν θέλει «(Για τον απουσιάζοντα Διοικητή)» από κάτω
  const mon = A.eng().dioikitisMonimos();
  if (mon && L.up(mon) === L.up(p.on)) {
    const ref = ru || un;
    const fr = pg.units.find(r => r.g === un.g && !r.add && /απουσ/i.test(r.cur) && r.box.y1 >= ref.box.y2 - 3 && r.box.y1 - ref.box.y2 < 18 && Math.min(r.box.x2, ref.box.x2) > Math.max(r.box.x1, ref.box.x1));
    if (fr) { EP.frasi = fr; $('epFrT').textContent = 'Βγάλε και τη φράση «' + fr.cur + '»'; $('epFrL').hidden = false; }
  }
  if (ru) {
    const nv = hasLower(ru.cur) ? p.vy : p.v;
    if (nv && nv !== ru.cur) { EP.rank = { un: ru, s: nv }; $('epRankT').textContent = 'Άλλαξε και τον βαθμό: «' + (ru.cur || '—') + '» → «' + nv + '»'; $('epRankL').hidden = false; $('epRank').checked = true; }
  }
  place();
}
function okEd() {
  if (!EP) return;
  const un = EP.un, s = $('epT').value.trim();
  const rank = EP.rank && $('epRank').checked ? EP.rank : null;
  const frasi = EP.frasi && $('epFr').checked ? EP.frasi : null;
  A.commit('Αλλαγή στο έντυπο', D => {
    if (un.add) {
      const val = { x: un.ed.x, y: un.ed.y, s, sz: EP.sz || un.ed.sz || 11, b: EP.b };
      if (un.isNew) { if (s) addEdit(D, un.g, val); }
      else setEdit(D, un.g, un.key, s ? val : null);
    } else {
      const val = { s };
      if (EP.b !== EP.b0) val.b = EP.b;
      if (Math.abs(EP.k - 1) > 0.001) val.k = +EP.k.toFixed(2);
      setEdit(D, un.g, un.key, s === un.text && val.b == null && val.k == null ? null : val);
    }
    if (rank) setEdit(D, rank.un.g, rank.un.key, rank.s === rank.un.text ? null : Object.assign({}, (rank.un.ed || {}), { s: rank.s }));
    if (frasi) setEdit(D, frasi.g, frasi.key, { s: '' });
  });
  closeEd();
}

// ------------------------------------------------------------ συμβάντα
document.addEventListener('click', e => {
  if (A.page !== 'edit') return;
  const t = e.target;
  const b = t.closest('button');
  if (EP && !t.closest('.edpop') && !t.closest('.eu') && !t.closest('.edov')) closeEd();
  if (b) {
    if (b.dataset.edk) { localStorage.setItem('lmx4-ed-kind', b.dataset.edk); A.refresh(); return; }
    if (b.dataset.edz) { localStorage.setItem('lmx4-ed-zoom', b.dataset.edz); A.refresh(); return; }
    if (b.dataset.edd) { const d = A.d + +b.dataset.edd; if (d >= 1 && d <= A.nmer()) { A.d = d; A.refresh(); } return; }
    if (b.id === 'edPdf') { A.quickPrint(kind(), [A.d]); return; }
    if (b.dataset.rg) { A.commit('Επαναφορά αλλαγής', D => setEdit(D, b.dataset.rg, b.dataset.rk, null)); return; }
    if (b.id === 'edResetDay') {
      A.confirm('Επαναφορά', '<p>Να φύγουν όλες οι χειροκίνητες αλλαγές αυτού του εντύπου για τις ' + A.d + ' ' + L.MHNES_GEN[A.m - 1] + ';</p>', 'Επαναφορά', 'pri bad').then(ok => {
        if (ok) A.commit('Επαναφορά αλλαγών ημέρας', D => { const pre = prefix(); for (const g of Object.keys(D.cheir || {})) if (g.startsWith(pre)) delete D.cheir[g]; });
      });
      return;
    }
    if (EP) {
      if (b.id === 'epOk') { okEd(); return; }
      if (b.id === 'epX' || b.id === 'epNo') { closeEd(); return; }
      if (b.id === 'epB') { EP.b = !EP.b; showK(); return; }
      if (b.id === 'epSm' || b.id === 'epLg') { const up = b.id === 'epLg'; if (EP.un.add) EP.sz = Math.max(5, Math.min(30, EP.sz + (up ? 0.5 : -0.5))); else EP.k = Math.max(0.5, Math.min(2, EP.k + (up ? 0.05 : -0.05))); showK(); return; }
      if (b.id === 'epDel') { $('epT').value = ''; okEd(); return; }
      if (b.id === 'epReset') { const un = EP.un; A.commit('Επαναφορά αλλαγής', D => setEdit(D, un.g, un.key, null)); closeEd(); return; }
    }
    return;
  }
  const eu = t.closest('.eu');
  if (eu) { openEd(+eu.parentNode.dataset.pi, +eu.dataset.ui); return; }
  const ov = t.closest('.edov');
  // με ανοιχτό παράθυρο, πάτημα σε άδειο σημείο απλώς το κλείνει (νέο κείμενο: με δεύτερο πάτημα)
  if (ov && EP) { closeEd(); return; }
  if (ov && CUR) {
    const r = ov.getBoundingClientRect(), x = (e.clientX - r.left) / CUR.k, y = (e.clientY - r.top) / CUR.k;
    openAdd(+ov.dataset.pi, x, y, { left: e.clientX, bottom: e.clientY, top: e.clientY });
  }
});
document.addEventListener('change', e => {
  if (A.page !== 'edit') return;
  if (e.target.id === 'edDay') { A.d = +e.target.value; A.refresh(); }
  if (e.target.id === 'epP') personPicked(e.target.value);
});
document.addEventListener('keydown', e => {
  if (A.page !== 'edit' || !EP) return;
  if (e.key === 'Escape') { e.preventDefault(); closeEd(); }
  else if (e.key === 'Enter' && e.target.closest('.edpop') && e.target.tagName !== 'SELECT') { e.preventDefault(); okEd(); }
}, true);
})();

// νέο ξεκίνημα χωρίς Excel
document.addEventListener('click', e => {
  if (e.target.id !== 'startEmpty') return;
  window.A.setData({ lmx4: 1, exported: new Date().toISOString(),
    ryth: { 'ΜΟΝΑΔΑ': 'ΛΟΧΟΣ ΜΗΧΑΝΙΚΟΥ', 'ΤΙΤΛΟΣ': 'ΚΑΤΑΣΤΑΣΗ ΥΠΗΡΕΣΙΩΝ' }, yp: [], opl: [], ste: [], months: {}, opla: { list: [], ryth: {} },
    vathmoi: ['ΣΤΡΤΗΣ', 'ΔΕΚΕΑΣ', 'ΛΧΙΑΣ', 'ΕΠΧΙΑΣ', 'ΑΛΧΙΑΣ', 'ΑΝΘΣΤΗΣ', 'ΑΝΘΛΓΟΣ', 'ΥΠΛΓΟΣ', 'ΛΓΟΣ', 'ΤΧΗΣ'], wraria: [] }, 'Νέο ξεκίνημα', 'ΝΕΟ');
  window.A.go('ste');
});
