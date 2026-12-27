// pages2.js - Δύναμη (οπλίτες, στελέχη), Κατάλογος υπηρεσιών, Οπλισμός, Ρυθμίσεις, Σύστημα.
(function () {
'use strict';
const A = window.A, L = A.L, R = window.LMXR, $ = A.$, esc = A.esc, fold = A.fold;
const txt = v => L.txt(v);

// ============================================================ πίνακας επεξεργασίας
// cfg: { id, list: () => πίνακας, cols: [{key, label, type, options, list, w, ro, get}], label, onSet(i, key, v, D), newRow(), canMove }
const FILTER = {};
function tableEditor(host, cfg) {
  const list = cfg.list(A.D);
  const q = FILTER[cfg.id] || '';
  let h = '<div class="toolbar"><input type="search" id="tf-' + cfg.id + '" placeholder="Αναζήτηση…" value="' + esc(q) + '" aria-label="Αναζήτηση"><span class="note">' + list.length + ' ' + (cfg.plural || 'γραμμές') + '</span><span class="sp"></span>' + (cfg.tools || '') + '<button class="pri" data-tadd="' + cfg.id + '">+ ' + esc(cfg.addLabel || 'Νέα γραμμή') + '</button></div>';
  h += '<div class="tbl"><table class="t" data-tid="' + cfg.id + '"><thead><tr><th>#</th>' + cfg.cols.map(c => '<th' + (c.w ? ' style="min-width:' + c.w + 'px"' : '') + (c.help ? ' title="' + esc(c.help) + '"' : '') + '>' + esc(c.label) + '</th>').join('') + '<th></th></tr></thead><tbody>';
  const dls = {}, sz = {};
  for (const c of cfg.cols) sz[c.key] = Math.max(4, Math.min(34, ...list.map(r => Math.ceil((c.get ? c.get(r) : txt(r[c.key])).length * 1.4) + 1), typeof c.ph === 'string' ? c.ph.length : 0));
  list.forEach((row, i) => {
    const hit = !q || cfg.cols.some(c => fold(c.get ? c.get(row) : txt(row[c.key])).includes(fold(q)));
    h += '<tr data-i="' + i + '" class="' + (hit ? '' : 'flt') + (cfg.rowCls ? ' ' + cfg.rowCls(row) : '') + '"><td class="n">' + (i + 1) + '</td>';
    for (const c of cfg.cols) {
      const v = c.get ? c.get(row) : txt(row[c.key]);
      const w = c.w ? ' style="min-width:' + c.w + 'px"' : '';
      if (c.ro) { h += '<td class="note"' + w + '>' + esc(v) + '</td>'; continue; }
      if (c.type === 'select') {
        const opts = (typeof c.options === 'function' ? c.options(row) : c.options).slice();
        if (v && !opts.some(o => (o.v != null ? o.v : o) === v)) opts.unshift(v);
        h += '<td' + w + '><select data-k="' + esc(c.key) + '" aria-label="' + esc(c.label) + '">' + opts.map(o => { const ov = o.v != null ? o.v : o, ol = o.l != null ? o.l : (ov || '—'); return '<option value="' + esc(ov) + '"' + (ov === v ? ' selected' : '') + '>' + esc(ol) + '</option>'; }).join('') + '</select></td>';
      } else {
        let dl = '';
        if (c.list) { const id = 'dl-' + cfg.id + '-' + c.key.replace(/[^A-Za-zΑ-Ωα-ω0-9]/g, ''); dl = ' list="' + id + '"'; dls[id] = typeof c.list === 'function' ? c.list() : c.list; }
        h += '<td' + w + '><input size="' + sz[c.key] + '" style="min-width:' + Math.min(26, sz[c.key] * 0.5 + 0.5).toFixed(1) + 'em" data-k="' + esc(c.key) + '" value="' + esc(v) + '"' + dl + (c.ph ? ' placeholder="' + esc(typeof c.ph === 'function' ? c.ph(row) : c.ph) + '"' : '') + ' aria-label="' + esc(c.label) + '"' + (c.type === 'time' ? ' inputmode="numeric"' : '') + '></td>';
      }
    }
    h += '<td class="act">' + (cfg.canMove !== false ? '<button data-tmv="-1" title="Πάνω" aria-label="Πάνω">▲</button><button data-tmv="1" title="Κάτω" aria-label="Κάτω">▼</button>' : '') + '<button class="del" data-tdel title="Διαγραφή" aria-label="Διαγραφή">✕</button></td></tr>';
  });
  if (!list.length) h += '<tr><td colspan="' + (cfg.cols.length + 2) + '" class="empty" style="padding:12px">Καμία γραμμή ακόμα.</td></tr>';
  h += '</tbody></table></div>';
  h += Object.entries(dls).map(([id, arr]) => '<datalist id="' + id + '">' + [...new Set(arr)].map(o => '<option value="' + esc(o) + '">').join('') + '</datalist>').join('');
  host.insertAdjacentHTML('beforeend', h);
  TE[cfg.id] = cfg;
}
const TE = {};
const normTime = v => { const s = String(v || '').trim(); if (!s) return ''; const w = L.wra(s); return w == null ? s : L.fmtWra(w); };
document.addEventListener('change', e => {
  const t = e.target, tb = t.closest('table[data-tid]'); if (!tb || !t.dataset.k) return;
  const cfg = TE[tb.dataset.tid], i = +t.closest('tr').dataset.i, key = t.dataset.k;
  const col = cfg.cols.find(c => c.key === key);
  let v = t.value.trim();
  if (col && col.type === 'time') { v = normTime(v); t.value = v; }
  if (col && col.upper) { v = v.toUpperCase(); t.value = v; }
  const row = cfg.list(A.D)[i]; if (!row) return;
  const old = col && col.get ? col.get(row) : txt(row[key]);
  if (v === old) return;
  A.commit((cfg.what || 'Αλλαγή') + ': ' + key.toLowerCase(), D => { const r = cfg.list(D)[i]; if (cfg.onSet) cfg.onSet(r, key, v, D, old); else r[key] = v; }, { noRender: !cfg.renderOnSet });
  t.closest('td').classList.add('chg');
  // ζωντανή ενημέρωση της ίδιας γραμμής (στήλες μόνο για ανάγνωση, αχνές προτάσεις)
  const tr = t.closest('tr'), nr = cfg.list(A.D)[i];
  if (tr && nr) cfg.cols.forEach((c, ci) => {
    const td = tr.children[ci + 1]; if (!td) return;
    if (c.ro) td.textContent = c.get ? c.get(nr) : txt(nr[c.key]);
    else if (typeof c.ph === 'function') { const inp = td.querySelector('input'); if (inp) inp.placeholder = c.ph(nr); }
  });
});
document.addEventListener('input', e => {
  const t = e.target; if (!t.id || !t.id.startsWith('tf-')) return;
  const id = t.id.slice(3), cfg = TE[id]; FILTER[id] = t.value;
  const q = fold(t.value), list = cfg.list(A.D);
  document.querySelectorAll('table[data-tid="' + id + '"] tbody tr[data-i]').forEach(tr => {
    const row = list[+tr.dataset.i]; if (!row) return;
    tr.classList.toggle('flt', !!q && !cfg.cols.some(c => fold(c.get ? c.get(row) : txt(row[c.key])).includes(q)));
  });
});
document.addEventListener('click', async e => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.dataset.tadd) {
    const cfg = TE[b.dataset.tadd];
    A.commit(cfg.addLabel || 'Νέα γραμμή', D => { const l = cfg.list(D); l.push(cfg.newRow(D)); });
    setTimeout(() => { const rows = document.querySelectorAll('table[data-tid="' + cfg.id + '"] tbody tr[data-i]'); const last = rows[rows.length - 1]; if (last) { last.scrollIntoView({ block: 'center' }); const inp = last.querySelector('input,select'); if (inp) inp.focus(); } }, 30);
    return;
  }
  const tb = b.closest('table[data-tid]'); if (!tb) return;
  const cfg = TE[tb.dataset.tid], i = +b.closest('tr').dataset.i;
  if (b.dataset.tmv) {
    const j = i + +b.dataset.tmv, n = cfg.list(A.D).length; if (j < 0 || j >= n) return;
    A.commit('Μετακίνηση', D => { const l = cfg.list(D); [l[i], l[j]] = [l[j], l[i]]; if (cfg.onMove) cfg.onMove(D); });
    setTimeout(() => { const tr = document.querySelector('table[data-tid="' + cfg.id + '"] tbody tr[data-i="' + j + '"]'); if (tr) { const bb = tr.querySelector('[data-tmv="' + b.dataset.tmv + '"]'); if (bb) bb.focus(); } }, 20);
  } else if (b.dataset.tdel != null) {
    const row = cfg.list(A.D)[i];
    const nm = cfg.rowName ? cfg.rowName(row) : 'γραμμή ' + (i + 1);
    if (cfg.confirmDel !== false && !await A.confirm('Διαγραφή', '<p>Να διαγραφεί: <b>' + esc(nm) + '</b>;</p>' + (cfg.delNote ? '<p class="note">' + cfg.delNote + '</p>' : ''), 'Διαγραφή', 'pri bad')) return;
    A.commit('Διαγραφή: ' + nm, D => { cfg.list(D).splice(i, 1); });
    A.toast('Διαγράφηκε: ' + nm, 'Αναίρεση', A.undo);
  }
});
const nextR = list => Math.max(5, ...list.map(r => +r._r || 0)) + 1;
function extraCols(list, known) {
  const seen = new Set(known.map(c => c.key)), out = [];
  for (const r of list) for (const k of Object.keys(r)) if (!seen.has(k) && !k.startsWith('_') && !k.startsWith('#') && k !== 'Α/Α') { seen.add(k); out.push({ key: k, label: k }); }
  return out;
}

// ------------------------------------------------------------ μετονομασίες: περνάνε σε όλους τους μήνες
function renameOpl(D, oldN, newN) {
  if (!oldN || !newN || L.up(oldN) === L.up(newN)) return 0;
  let n = 0;
  for (const mm of Object.values(D.months || {})) for (const r of mm.opl || []) if (L.up(r.on) === L.up(oldN)) { r.on = newN; n++; }
  return n;
}
function renameSte(D, oldN, newN) {
  if (!oldN || !newN || L.up(oldN) === L.up(newN)) return 0;
  let n = 0;
  for (const mm of Object.values(D.months || {})) for (const k of Object.keys(mm.ste || {})) mm.ste[k] = mm.ste[k].map(v => { if (L.up(v) === L.up(oldN)) { n++; return newN; } return v; });
  for (const k of Object.keys(D.ryth || {})) if (L.up(D.ryth[k]) === L.up(oldN)) D.ryth[k] = newN;
  for (const k of Object.keys((D.opla && D.opla.ryth) || {})) if (L.up(D.opla.ryth[k]) === L.up(oldN)) D.opla.ryth[k] = newN;
  return n;
}
function renameKod(D, oldK, newK) {
  if (!oldK || !newK || oldK === newK) return 0;
  let n = 0;
  for (const mm of Object.values(D.months || {})) {
    for (const r of mm.opl || []) r.d = r.d.map(v => { if (v && L.kodikos(v) === oldK) { n++; return newK; } return v; });
    if (mm.ste && mm.ste[oldK]) { mm.ste[newK] = mm.ste[oldK]; delete mm.ste[oldK]; n++; }
  }
  return n;
}

// ============================================================ ΟΠΛΙΤΕΣ
A.register('opl', {
  title: 'Δύναμη · Οπλίτες', nav: 'Οπλίτες',
  render(v) {
    v.innerHTML = '<p class="note" style="margin-top:0">Οι ιδιομορφίες του καθενός. Κενές ώρες = οι γενικές από τις Ρυθμίσεις. Νέος οπλίτης εδώ μπαίνει μόνος του στο σεντόνι. Αλλαγή ονόματος περνάει σε όλους τους μήνες.</p>';
    const D = A.D;
    const epKey = D.opl.some(r => 'ΕΠΙΣΤΡΟΦΗ ΚΑΘΗΜΕΡΙΝΗ' in r) ? 'ΕΠΙΣΤΡΟΦΗ ΚΑΘΗΜΕΡΙΝΗ' : 'ΩΡΑ ΕΠΙΣΤΡΟΦΗΣ';
    const known = [
      { key: 'ΒΑΘΜΟΣ', label: 'ΒΑΘΜΟΣ', list: () => D.vathmoi, upper: true, w: 110 },
      { key: 'ΟΝΟΜΑΤΕΠΩΝΥΜΟ', label: 'ΟΝΟΜΑΤΕΠΩΝΥΜΟ', w: 210, upper: true },
      { key: 'ΜΟΝΑΔΑ / ΔΙΜΟΙΡΙΑ', label: 'ΜΟΝΑΔΑ / ΔΙΜΟΙΡΙΑ', w: 110 },
      { key: 'ΚΙΝΗΤΟ', label: 'ΚΙΝΗΤΟ', w: 110 },
      { key: 'ΤΟΠΟΣ ΑΔΕΙΑΣ', label: 'ΤΟΠΟΣ ΑΔΕΙΑΣ', w: 190, ph: 'την πόλη της ΚΟΖΑΝΗΣ', help: 'Ό,τι μπαίνει στο αδειόχαρτο μετά το «για». Τα ΚΕΦΑΛΑΙΑ τυπώνονται έντονα.' },
      { key: epKey, label: 'ΕΠΙΣΤΡΟΦΗ', type: 'time', w: 70, help: 'Ώρα επιστροφής (24ωρη έξοδος και άδεια)' },
      { key: 'ΕΠΙΣΤΡΟΦΗ ΣΑΒΒΑΤΟ', label: 'ΕΠΙΣΤ. ΣΑΒ', type: 'time', w: 66 },
      { key: 'ΕΠΙΣΤΡΟΦΗ ΚΥΡΙΑΚΗ', label: 'ΕΠΙΣΤ. ΚΥΡ', type: 'time', w: 66 },
      { key: 'ΕΞΟΔΟΣ ΚΑΘΗΜΕΡΙΝΗ', label: 'ΕΞΟΔΟΣ ΚΑΘ', type: 'time', w: 66, help: 'Μόνο για όποιον φεύγει άλλη ώρα από τη γενική' },
      { key: 'ΕΞΟΔΟΣ ΣΑΒΒΑΤΟ', label: 'ΕΞΟΔΟΣ ΣΑΒ', type: 'time', w: 66 },
      { key: 'ΕΞΟΔΟΣ ΚΥΡΙΑΚΗ', label: 'ΕΞΟΔΟΣ ΚΥΡ', type: 'time', w: 66 },
      { key: 'ΕΞ ΜΕΤΡΑΕΙ ΩΣ', label: 'ΕΞ ΜΕΤΡΑΕΙ ΩΣ', type: 'select', options: ['', 'ΕΞΟΔΟΣ'], w: 90, help: 'ΕΞΟΔΟΣ = η διανυκτέρευση δεν βγάζει αδειόχαρτο' },
      { key: 'ΠΑΡΑΤΗΡΗΣΕΙΣ', label: 'ΠΑΡΑΤΗΡΗΣΕΙΣ', w: 160 },
    ];
    tableEditor(v, {
      id: 'opl', what: 'Οπλίτης', plural: 'οπλίτες', addLabel: 'Νέος οπλίτης', list: D => D.opl,
      cols: known.concat(extraCols(D.opl, known)),
      rowName: r => txt(r['ΟΝΟΜΑΤΕΠΩΝΥΜΟ']) || 'κενή γραμμή',
      delNote: 'Μένει στα σεντόνια με κόκκινο διαγραμμένο όνομα, για να μη χαθούν οι υπηρεσίες του.',
      newRow: D => ({ _r: nextR(D.opl), 'ΒΑΘΜΟΣ': D.vathmoi.find(x => /ΣΤΡ/.test(x)) || '', 'ΟΝΟΜΑΤΕΠΩΝΥΜΟ': '' }),
      onSet: (r, k, val, D, old) => {
        if (k === 'ΟΝΟΜΑΤΕΠΩΝΥΜΟ') {
          if (val && D.opl.some(x => x !== r && L.up(txt(x['ΟΝΟΜΑΤΕΠΩΝΥΜΟ'])) === L.up(val))) A.toast('Προσοχή: υπάρχει ήδη οπλίτης «' + val + '».');
          const n = renameOpl(D, old, val); if (n) setTimeout(() => A.toast('Το όνομα άλλαξε και σε ' + n + ' σεντόνια μηνών.'), 50);
        }
        r[k] = val;
      },
    });
  },
});

// ============================================================ ΣΤΕΛΕΧΗ
A.register('ste', {
  title: 'Δύναμη · Στελέχη', nav: 'Στελέχη',
  render(v) {
    v.innerHTML = '<p class="note" style="margin-top:0">Από εδώ γεμίζουν οι επιλογές του σεντονιού στελεχών και οι υπογραφές. Το «όνομα στην υπογραφή» γράφεται με τόνους (π.χ. Λαγός Ευστάθιος).</p>';
    const D = A.D;
    const known = [
      { key: 'ΒΑΘΜΟΣ', label: 'ΒΑΘΜΟΣ', list: () => D.vathmoi, upper: true, w: 120 },
      { key: 'ΟΝΟΜΑΤΕΠΩΝΥΜΟ', label: 'ΟΝΟΜΑΤΕΠΩΝΥΜΟ', w: 230, upper: true },
      { key: 'ΟΝΟΜΑ ΣΤΗΝ ΥΠΟΓΡΑΦΗ', label: 'ΟΝΟΜΑ ΣΤΗΝ ΥΠΟΓΡΑΦΗ', w: 210, ph: r => L.onomaYp(txt(r['ΟΝΟΜΑΤΕΠΩΝΥΜΟ']), '') || 'Λαγός Ευστάθιος', help: 'Όπως θες να τυπωθεί το όνομα στις υπογραφές. Κενό = από το ονοματεπώνυμο (χωρίς τόνους).' },
      { key: 'ΒΑΘΜΟΣ ΣΤΗΝ ΥΠΟΓΡΑΦΗ', label: 'ΒΑΘΜΟΣ ΣΤΗΝ ΥΠΟΓΡΑΦΗ', w: 150, ph: r => L.vathmosYp(txt(r['ΒΑΘΜΟΣ'])), help: 'Όπως θες να τυπωθεί ο βαθμός κάτω από την υπογραφή. Κενό = αυτόματα (φαίνεται αχνά).' },
      { key: 'ΚΙΝΗΤΟ', label: 'ΚΙΝΗΤΟ', w: 110 },
      { key: 'ΠΑΡΑΤΗΡΗΣΕΙΣ', label: 'ΠΑΡΑΤΗΡΗΣΕΙΣ', w: 150 },
      { key: '_yp', label: 'ΤΥΠΩΝΕΤΑΙ', ro: true, get: r => L.onomaYp(txt(r['ΟΝΟΜΑΤΕΠΩΝΥΜΟ']), txt(r['ΟΝΟΜΑ ΣΤΗΝ ΥΠΟΓΡΑΦΗ'])) + ' · ' + (txt(r['ΒΑΘΜΟΣ ΣΤΗΝ ΥΠΟΓΡΑΦΗ']) || L.vathmosYp(txt(r['ΒΑΘΜΟΣ']))), w: 220 },
    ];
    tableEditor(v, {
      id: 'ste', what: 'Στέλεχος', plural: 'στελέχη', addLabel: 'Νέο στέλεχος', list: D => D.ste,
      cols: known.concat(extraCols(D.ste, known)),
      rowCls: r => txt(r['ΟΝΟΜΑΤΕΠΩΝΥΜΟ']) && !txt(r['ΟΝΟΜΑ ΣΤΗΝ ΥΠΟΓΡΑΦΗ']) ? 'hl' : '',
      rowName: r => txt(r['ΟΝΟΜΑΤΕΠΩΝΥΜΟ']) || 'κενή γραμμή',
      delNote: 'Όπου υπάρχει στα σεντόνια μένει, αλλά θα φαίνεται με κόκκινο (όχι στη δύναμη).',
      newRow: D => ({ _r: nextR(D.ste), 'ΒΑΘΜΟΣ': '', 'ΟΝΟΜΑΤΕΠΩΝΥΜΟ': '' }),
      renderOnSet: false,
      onSet: (r, k, val, D, old) => {
        if (k === 'ΟΝΟΜΑΤΕΠΩΝΥΜΟ') { const n = renameSte(D, old, val); if (n) setTimeout(() => A.toast('Το όνομα άλλαξε και σε ' + n + ' κελιά των σεντονιών.'), 50); }
        r[k] = val;
      },
    });
    v.insertAdjacentHTML('beforeend', '<p class="note">Κίτρινη γραμμή: λείπει το «όνομα στην υπογραφή» (θα τυπωθεί χωρίς τόνους).</p>');
  },
});

// ============================================================ ΚΑΤΑΛΟΓΟΣ ΥΠΗΡΕΣΙΩΝ
A.register('kat', {
  title: 'Κατάλογος υπηρεσιών', nav: 'Κατάλογος υπηρεσιών',
  render(v) {
    const D = A.D;
    v.innerHTML = '<p class="note" style="margin-top:0">Εδώ ορίζονται τα πάντα. Νέα υπηρεσία = μία γραμμή· εμφανίζεται αμέσως στα σεντόνια και στο έντυπο. Η σειρά των ενοτήτων στο έντυπο ακολουθεί τη σειρά των γραμμών εδώ. Αλλαγή κωδικού περνάει σε όλους τους μήνες.</p>';
    const enot = () => [...new Set(D.yp.map(r => txt(r['ΕΝΟΤΗΤΑ'])).filter(Boolean))];
    const known = [
      { key: 'ΚΩΔΙΚΟΣ', label: 'ΚΩΔΙΚΟΣ', w: 80, upper: true },
      { key: 'ΕΝΟΤΗΤΑ', label: 'ΕΝΟΤΗΤΑ', w: 150, list: enot },
      { key: 'ΣΕΙΡΑ ΕΝΟΤΗΤΑΣ', label: 'ΣΕΙΡΑ ΕΝ.', w: 50, help: 'Για την «Ταξινόμηση κατά σειρά»' },
      { key: 'ΝΟΥΜΕΡΟ', label: 'ΝΟΥΜΕΡΟ', w: 50, help: 'Πού κάθεται η γραμμή μέσα στην ενότητα: 1, 2, 3...' },
      { key: 'ΘΕΣΗ', label: 'ΘΕΣΗ', w: 90, help: 'Κενό = «Νο 1ο» από το ΝΟΥΜΕΡΟ' },
      { key: 'ΩΡΕΣ', label: 'ΩΡΕΣ', w: 150, list: () => D.wraria },
      { key: 'ΠΟΙΟΣ', label: 'ΠΟΙΟΣ', type: 'select', options: ['ΟΠΛΙΤΗΣ', 'ΣΤΕΛΕΧΟΣ'], w: 90 },
      { key: 'ΤΥΠΟΣ', label: 'ΤΥΠΟΣ', type: 'select', options: A.TYPOI, w: 110 },
      { key: 'ΜΕΤΡΑΕΙ ΩΣ', label: 'ΜΕΤΡΑΕΙ ΩΣ', type: 'select', options: ['', 'ΦΡΟΥΡΑ', 'ΔΙΑΝΥΚΤΕΡΕΥΣΗ', 'ΑΠΩΝ', 'ΟΧΙ'], w: 120 },
      { key: 'ΘΑΛΑΜΙΖΕΤΑΙ', label: 'ΘΑΛΑΜ.', type: 'select', options: ['', 'ΝΑΙ', 'ΟΧΙ'], w: 60 },
      { key: 'ΠΟΥ ΘΑΛΑΜΙΖΕΤΑΙ', label: 'ΠΟΥ ΘΑΛΑΜΙΖΕΤΑΙ', w: 150 },
      { key: 'ΕΧΕΙ ΥΠΗΡΕΣΙΑΚΟ', label: 'ΥΠΗΡΕΣΙΑΚΟ', type: 'select', options: ['', 'ΝΑΙ', 'ΟΧΙ'], w: 70 },
      { key: 'ΩΡΕΣ ΥΠΗΡΕΣΙΑΚΟΥ', label: 'ΩΡΕΣ ΥΠΗΡ/ΚΟΥ', w: 100, ph: '15:00-20:30' },
      { key: 'ΠΑΡΑΤΗΡΗΣΕΙΣ', label: 'ΠΑΡΑΤΗΡΗΣΕΙΣ', w: 150 },
      { key: 'ΕΙΔΟΣ ΑΔΕΙΑΣ', label: 'ΕΙΔΟΣ ΑΔΕΙΑΣ', w: 120, list: () => [...new Set(D.yp.map(r => txt(r['ΕΙΔΟΣ ΑΔΕΙΑΣ'])).filter(Boolean))] },
    ];
    tableEditor(v, {
      id: 'kat', what: 'Κατάλογος', plural: 'υπηρεσίες', addLabel: 'Νέα υπηρεσία', list: D => D.yp,
      cols: known.concat(extraCols(D.yp, known)),
      rowName: r => txt(r['ΚΩΔΙΚΟΣ']) || 'κενή γραμμή',
      delNote: 'Όπου υπάρχει στα σεντόνια, θα τυπώνεται στις «ΛΟΙΠΕΣ ΥΠΗΡΕΣΙΕΣ» μέχρι να τον ξαναβάλεις.',
      tools: '<button id="katSort" title="Ταξινόμηση κατά ΣΕΙΡΑ ΕΝΟΤΗΤΑΣ και ΝΟΥΜΕΡΟ">Ταξινόμηση κατά σειρά</button>',
      newRow: D => ({ _r: nextR(D.yp), 'ΚΩΔΙΚΟΣ': '', 'ΠΟΙΟΣ': 'ΟΠΛΙΤΗΣ', 'ΤΥΠΟΣ': 'ΥΠΗΡΕΣΙΑ' }),
      onMove: D => { D.yp.forEach((r, i) => { r._r = 6 + i; }); },
      onSet: (r, k, val, D, old) => {
        if (k === 'ΚΩΔΙΚΟΣ') {
          val = L.kodikos(val);
          if (D.yp.some(x => x !== r && L.kodikos(txt(x['ΚΩΔΙΚΟΣ'])) === val)) A.toast('Προσοχή: ο κωδικός ' + val + ' υπάρχει ήδη.');
          const n = renameKod(D, L.kodikos(old), val); if (n) setTimeout(() => A.toast('Ο κωδικός άλλαξε και σε ' + n + ' κελιά των σεντονιών.'), 50);
        }
        r[k] = val;
      },
    });
    v.insertAdjacentHTML('beforeend', '<div class="cols2" style="margin-top:14px"><div class="card"><h2>Ωράρια <span>οι επιλογές της στήλης ΩΡΕΣ</span></h2><textarea id="wrTa" rows="8" style="width:100%">' + esc(D.wraria.join('\n')) + '</textarea><p class="note">Ένα ανά γραμμή. Σώζεται όταν βγεις από το πλαίσιο.</p></div>' +
      '<div class="card"><h2>Τύποι</h2><ul class="note" style="margin:0;padding-left:18px">' +
      '<li><b>ΥΠΗΡΕΣΙΑ</b> κανονικός πίνακας · <b>ΚΕΦΑΛΙΔΑ</b> ψηλά, κάτω από την ημερομηνία</li><li><b>ΕΞΟΔΟΣ</b> 24ωρη, γυρνάει την επόμενη · <b>ΥΠΗΡΕΣΙΑΚΟ</b> σημείωμα ίδια μέρα</li><li><b>ΑΔΕΙΑ</b> στους αδειούχους · <b>ΑΠΟΣΠΑΣΗ</b> στους αποσπασμένους · <b>ΕΛΕΥΘΕΡΟΣ</b> ελεύθερος υπηρεσίας</li>' +
      '<li><b>ΜΕΤΡΑΕΙ ΩΣ</b>: ΦΡΟΥΡΑ / ΔΙΑΝΥΚΤΕΡΕΥΣΗ / ΑΠΩΝ για τους μετρητές</li><li><b>ΥΠΗΡΕΣΙΑΚΟ = ΝΑΙ</b>: όποιος την κάνει παίρνει και υπηρεσιακό με τις ΩΡΕΣ ΥΠΗΡ/ΚΟΥ</li></ul></div></div>');
  },
});
document.addEventListener('change', e => {
  if (e.target.id === 'wrTa') { const arr = e.target.value.split(/\r?\n/).map(s => s.trim()).filter(Boolean); A.commit('Ωράρια', D => { D.wraria = arr; }, { noRender: true }); }
  if (e.target.id === 'vthTa') { const arr = e.target.value.split(/\r?\n/).map(s => s.trim()).filter(Boolean); A.commit('Βαθμοί', D => { D.vathmoi = arr; }, { noRender: true }); }
});
document.addEventListener('click', e => {
  if (e.target.id === 'katSort') {
    A.commit('Ταξινόμηση καταλόγου', D => {
      const n = v => { const x = parseFloat(txt(v)); return isNaN(x) ? 1e6 : x; };
      D.yp = D.yp.map((r, i) => [r, i]).sort((a, b) => n(a[0]['ΣΕΙΡΑ ΕΝΟΤΗΤΑΣ']) - n(b[0]['ΣΕΙΡΑ ΕΝΟΤΗΤΑΣ']) || n(a[0]['ΝΟΥΜΕΡΟ']) - n(b[0]['ΝΟΥΜΕΡΟ']) || a[1] - b[1]).map(x => x[0]);
      D.yp.forEach((r, i) => { r._r = 6 + i; });
    });
  }
});

// ============================================================ ΟΠΛΙΣΜΟΣ
A.register('opla', {
  title: 'Οπλισμός', nav: 'Οπλισμός',
  render(v) {
    const D = A.D, OL = D.opla;
    const list = OL.list, K = R.OPL_KAT;
    const typoi = [...new Set(list.map(x => x.Typos).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'el'));
    let h = '<div class="cnt" style="margin-bottom:12px">';
    for (const t of typoi) { const tou = list.filter(x => x.Typos === t); h += '<span>' + esc(t) + ' <b>' + tou.length + '</b> · παρόντα ' + tou.filter(x => x.Katastasi === K[0] || !x.Katastasi).length + '</span>'; }
    h += '<span>Σύνολο <b>' + list.length + '</b></span><span>Υπηρεσία <b>' + list.filter(x => x.Katastasi === K[1]).length + '</b></span><span>ΑΟΤ <b>' + list.filter(x => x.Katastasi === K[2]).length + '</b></span></div>';
    v.innerHTML = h;
    const people = () => D.opl.map(r => txt(r['ΟΝΟΜΑΤΕΠΩΝΥΜΟ'])).concat(D.ste.map(r => txt(r['ΟΝΟΜΑΤΕΠΩΝΥΜΟ']))).filter(Boolean);
    tableEditor(v, {
      id: 'opla', what: 'Όπλο', plural: 'όπλα', addLabel: 'Νέο όπλο', list: D => D.opla.list,
      cols: [
        { key: 'Vathmos', label: 'ΒΑΘΜΟΣ', list: () => D.vathmoi, upper: true, w: 110 },
        { key: 'Onoma', label: 'ΟΝΟΜΑΤΕΠΩΝΥΜΟ', w: 200, list: people, upper: true },
        { key: 'Typos', label: 'ΤΥΠΟΣ ΟΠΛΟΥ', w: 90, list: () => typoi.concat(['G3A3', 'G3A4']) },
        { key: 'Arithmos', label: 'ΑΡΙΘΜΟΣ ΟΠΛΟΥ', w: 100 },
        { key: 'Oplovast', label: 'ΟΠΛΟΒΑΣΤΟΣ', w: 110, list: () => [...new Set(list.map(x => x.Oplovast).filter(Boolean))] },
        { key: 'Thesi', label: 'ΘΕΣΗ', w: 50 },
        { key: 'Paratir', label: 'ΠΑΡΑΤΗΡΗΣΕΙΣ', w: 170 },
        { key: 'Katastasi', label: 'ΚΑΤΑΣΤΑΣΗ', type: 'select', options: K, w: 100, get: r => r.Katastasi || K[0] },
      ],
      rowCls: r => r.Katastasi && r.Katastasi !== K[0] ? 'hl' : '',
      rowName: r => (r.Typos || 'όπλο') + ' ' + (r.Arithmos || '') + ' · ' + (r.Onoma || ''),
      tools: '<button id="oplSort">Ταξινόμηση (οπλοβαστός, θέση)</button><button id="oplPrint">Οπλισμός σήμερα (PDF)</button>',
      newRow: () => ({ Vathmos: '', Onoma: '', Typos: typoi[0] || '', Arithmos: '', Oplovast: '', Thesi: '', Paratir: '', Katastasi: K[0] }),
      renderOnSet: false,
    });
    // ρυθμίσεις οπλισμού
    const keys = ['ΜΟΝΑΔΑ', 'ΔΙΟΙΚΗΤΗΣ', 'ΑΞΚΟΣ ΟΠΛΙΣΜΟΥ', 'ΦΡΑΣΗ ΓΙΑ ΤΟΝ ΑΠΟΥΣΙΑΖΟΝΤΑ'];
    for (const k of Object.keys(OL.ryth || {})) if (!keys.includes(k) && !isTitle(k)) keys.push(k);
    const ste = A.steOpts().map(o => o.v);
    v.insertAdjacentHTML('beforeend', '<div class="card" style="margin-top:14px"><h2>Ρυθμίσεις οπλισμού <span>κενό = από τις γενικές Ρυθμίσεις</span></h2><div class="form">' + keys.map(k => {
      const val = txt((OL.ryth || {})[k]);
      if (k === 'ΔΙΟΙΚΗΤΗΣ' || k === 'ΑΞΚΟΣ ΟΠΛΙΣΜΟΥ') return '<label class="f">' + esc(k) + '<select data-oryth="' + esc(k) + '"><option value="">' + (k === 'ΔΙΟΙΚΗΤΗΣ' ? 'Αυτόματα (ο ίδιος με το πρόγραμμα)' : '—') + '</option>' + ste.concat(val && !ste.includes(val) ? [val] : []).map(n => '<option' + (n === val ? ' selected' : '') + '>' + esc(n) + '</option>').join('') + '</select></label>';
      if (k === 'ΦΡΑΣΗ ΓΙΑ ΤΟΝ ΑΠΟΥΣΙΑΖΟΝΤΑ') return '<label class="f">' + esc(k) + '<select data-oryth="' + esc(k) + '">' + ['', 'ΑΥΤΟΜΑΤΑ', 'ΝΑΙ', 'ΟΧΙ'].map(n => '<option value="' + n + '"' + (n === val ? ' selected' : '') + '>' + (n || 'Αυτόματα') + '</option>').join('') + '</select></label>';
      return '<label class="f">' + esc(k) + '<input data-oryth="' + esc(k) + '" value="' + esc(val) + '"></label>';
    }).join('') + '</div></div>');
  },
});
document.addEventListener('change', e => {
  const t = e.target; if (t.dataset.oryth == null) return;
  A.commit('Ρυθμίσεις οπλισμού', D => { D.opla.ryth = D.opla.ryth || {}; D.opla.ryth[t.dataset.oryth] = t.value.trim(); }, { noRender: true });
});
document.addEventListener('click', e => {
  if (e.target.id === 'oplSort') {
    A.commit('Ταξινόμηση όπλων', D => {
      const ord = []; for (const x of D.opla.list) if (!ord.includes(x.Oplovast || '')) ord.push(x.Oplovast || '');
      const n = v => { const x = parseFloat(v); return isNaN(x) ? 1e6 : x; };
      D.opla.list = D.opla.list.map((x, i) => [x, i]).sort((a, b) => ord.indexOf(a[0].Oplovast || '') - ord.indexOf(b[0].Oplovast || '') || n(a[0].Thesi) - n(b[0].Thesi) || a[1] - b[1]).map(x => x[0]);
    });
  }
  if (e.target.id === 'oplPrint') { const n = new Date(); const cur = n.getFullYear() === A.y && n.getMonth() + 1 === A.m; A.quickPrint('opl', [cur ? n.getDate() : A.d]); }
});

// ============================================================ ΡΥΘΜΙΣΕΙΣ
// γραμμές-τίτλοι και σημειώσεις των φύλλων ρυθμίσεων του ΛΜΧ3
const isTitle = k => /^ΡΥΘΜΙΣΕΙΣ/.test(k) || /[.!]$/.test(k) || k.length > 45;
const RYTH = [
  ['Μονάδα και έντυπο', [['ΜΟΝΑΔΑ', 'text', 'ΛΟΧΟΣ ΜΗΧΑΝΙΚΟΥ'], ['ΤΙΤΛΟΣ', 'text', 'ΚΑΤΑΣΤΑΣΗ ΥΠΗΡΕΣΙΩΝ']]],
  ['Υπογραφές', [['ΔΙΟΙΚΗΤΗΣ', 'ste', 'ο μόνιμος διοικητής'], ['ΚΑΘΗΚΟΝΤΑ ΔΙΟΙΚΗΤΗ', 'ste', 'όποιος υπογράφει τώρα'], ['ΑΧΙΑΣ ΛΟΧΟΥ', 'ste', ''], ['ΦΡΑΣΗ ΑΝΑΠΛΗΡΩΤΗ', 'text', '(Για τον απουσιάζοντα Διοικητή)']]],
  ['Ώρες εξόδου και επιστροφής (γενικές)', [['ΕΞΟΔΟΣ 24ΩΡΗΣ - ΚΑΘΗΜΕΡΙΝΗ', 'time', '15:00'], ['ΕΞΟΔΟΣ 24ΩΡΗΣ - ΣΑΒΒΑΤΟ', 'time', '12:00'], ['ΕΞΟΔΟΣ 24ΩΡΗΣ - ΚΥΡΙΑΚΗ', 'time', '10:00'], ['ΕΠΙΣΤΡΟΦΗ - ΣΑΒΒΑΤΟ', 'time', '07:30'], ['ΕΠΙΣΤΡΟΦΗ - ΚΥΡΙΑΚΗ', 'time', '07:30']]],
  ['Αδειόχαρτα και υπηρεσιακά σημειώματα', [['ΣΗΜΕΙΩΜΑΤΑ - ΓΡΑΦΕΙΟ', 'text', '1ο ΓΡΑΦΕΙΟ'], ['ΣΗΜΕΙΩΜΑΤΑ - ΣΤΡΑΤΟΠΕΔΟ', 'text', '……'], ['ΣΗΜΕΙΩΜΑΤΑ - ΤΟΠΟΣ ΥΠΟΓΡΑΦΗΣ', 'text', ''], ['ΥΠΗΡΕΣΙΑΚΟ - ΠΡΟΟΡΙΣΜΟΣ', 'text', '……']]],
];
A.register('ryth', {
  title: 'Ρυθμίσεις', nav: 'Ρυθμίσεις',
  render(v) {
    const D = A.D, ste = A.steOpts().map(o => o.v), known = new Set();
    let h = '<div class="cols2"><div>';
    for (const [title, keys] of RYTH) {
      h += '<div class="card"><h2>' + esc(title) + '</h2><div class="form">';
      for (const [k, type, ph] of keys) {
        known.add(k);
        const val = txt(D.ryth[k]);
        if (type === 'ste') h += '<label class="f">' + esc(k) + '<select data-ryth="' + esc(k) + '"><option value="">—</option>' + ste.concat(val && !ste.includes(val) ? [val] : []).map(n => '<option' + (n === val ? ' selected' : '') + '>' + esc(n) + '</option>').join('') + '</select>' + (ph ? '<span class="note">' + esc(ph) + '</span>' : '') + '</label>';
        else h += '<label class="f">' + esc(k) + '<input data-ryth="' + esc(k) + '" data-type="' + type + '" value="' + esc(val) + '" placeholder="' + esc(ph) + '"></label>';
      }
      h += '</div></div>';
    }
    const others = Object.keys(D.ryth).filter(k => !known.has(k) && !isTitle(k));
    h += '<div class="card"><h2>Άλλες ρυθμίσεις <span>πρόσθετες</span></h2><div class="form">' + (others.map(k => '<label class="f">' + esc(k) + '<input data-ryth="' + esc(k) + '" value="' + esc(txt(D.ryth[k])) + '"></label>').join('') || '<p class="note">Καμία.</p>') +
      '</div><div class="btnrow" style="margin-top:10px"><input id="rNewK" placeholder="ΝΕΑ ΡΥΘΜΙΣΗ" style="width:16em"><button id="rNew">Πρόσθεσε</button></div></div>';
    h += '</div><div>';
    const dk = A.eng().dioikitisXrewn(), mon = A.eng().dioikitisMonimos();
    h += '<div class="card"><h2>Ποιος υπογράφει</h2><p style="margin:0">Υπογράφει: <b>' + esc(dk || '—') + '</b>' + (dk && mon && L.up(dk) !== L.up(mon) ? ' · μπαίνει «' + esc(D.ryth['ΦΡΑΣΗ ΑΝΑΠΛΗΡΩΤΗ'] || '(Για τον απουσιάζοντα Διοικητή)') + '»' : ' · χωρίς φράση') + '</p><p class="note">Αν αυτός που υπογράφει δεν είναι ο μόνιμος ΔΙΟΙΚΗΤΗΣ, μπαίνει η φράση σε όλα: πρόγραμμα, αδειόχαρτα, οπλισμό. Για μία μόνο μέρα: Σεντόνι στελεχών › στήλη ΔΙΟΙΚΗΤΗΣ.</p></div>';
    h += '<div class="card"><h2>Βαθμοί <span>οι επιλογές της στήλης ΒΑΘΜΟΣ</span></h2><textarea id="vthTa" rows="12" style="width:100%">' + esc(D.vathmoi.join('\n')) + '</textarea><p class="note">Ένας ανά γραμμή.</p></div>';
    h += '<div class="card"><h2>Εμφάνιση</h2><div class="seg" id="theme">' + [['', 'Αυτόματα'], ['light', 'Φωτεινό'], ['dark', 'Σκούρο']].map(([k, l]) => '<button data-theme="' + k + '" class="' + ((localStorage.getItem('lmx4-theme') || '') === k ? 'on' : '') + '">' + l + '</button>').join('') + '</div></div>';
    h += '</div></div>';
    v.innerHTML = h;
  },
});
document.addEventListener('change', e => {
  const t = e.target; if (t.dataset.ryth == null) return;
  let val = t.value.trim();
  if (t.dataset.type === 'time') { val = normTime(val); t.value = val; }
  A.commit('Ρύθμιση ' + t.dataset.ryth.toLowerCase(), D => { D.ryth[t.dataset.ryth] = val; }, { noRender: true });
});
document.addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.id === 'rNew') { const k = $('rNewK').value.trim().toUpperCase(); if (!k) return; A.commit('Νέα ρύθμιση', D => { if (!(k in D.ryth)) D.ryth[k] = ''; }); }
  if (b.dataset.theme != null) { localStorage.setItem('lmx4-theme', b.dataset.theme); applyTheme(); A.refresh(); }
});
function applyTheme() { const t = localStorage.getItem('lmx4-theme') || ''; if (t) document.documentElement.dataset.theme = t; else delete document.documentElement.dataset.theme; }
applyTheme();

// ============================================================ ΣΥΣΤΗΜΑ: εισαγωγή, κινητό, αντίγραφα, φάκελοι
const PART_ON = { dyn: 'Δύναμη και ρυθμίσεις (ΔΥΝΑΜΗ)', yp: 'Κατάλογος υπηρεσιών (ΥΠΗΡΕΣΙΕΣ)', so: 'Σεντόνι οπλιτών', ss: 'Σεντόνι στελεχών', ob: 'Όπλα (ΟΠΛΑ)' };
A.importUI = function (card) {
  const box = document.createElement('div'); card.appendChild(box);
  const scan = card.querySelector('#impScan'); if (scan) scan.remove();
  box.innerHTML = '<div class="note">Ψάχνω τον φάκελο ΛΜΧ3…</div>';
  A.api('GET', '/api/import/scan').then(s => {
    const found = Object.values(s.files).filter(Boolean).length;
    let h = '<p class="note" style="margin-top:0">Φάκελος: <span class="mono">' + esc(s.dir) + '</span>' + (s.exists ? '' : ' <span class="no">δεν βρέθηκε</span>') + '</p><ul class="files">';
    for (const k of Object.keys(PART_ON)) { const f = s.files[k]; h += '<li><span class="' + (f ? 'ok' : 'no') + '">' + (f ? '✓' : '✕') + '</span><span class="nm">' + esc(PART_ON[k]) + (f ? ' <span class="note">· ' + esc(f.name) + ' · ' + A.fmtT(f.t) + '</span>' : '') + '</span>' + (A.D && f ? '<label class="chk"><input type="checkbox" data-ipart="' + k + '"> φέρε</label>' : '') + '</li>'; }
    h += '</ul><div class="btnrow" style="margin-top:10px">' + (found ? '<button class="pri" id="impGo">' + (A.D ? 'Εισαγωγή όσων διάλεξες' : 'Εισαγωγή από τον ΛΜΧ3') + '</button>' : '') +
      '<button id="impPick">Διάλεξε αρχεία Excel…</button><input type="file" id="impFiles" accept=".xlsx,.xlsm" multiple hidden></div><div class="st" id="impSt"></div>' +
      (A.D ? '<p class="note">Τα στοιχεία που διαλέγεις αντικαθιστούν τα τωρινά του ΛΜΧ4. Πριν γίνει, κρατιέται αντίγραφο ασφαλείας, και η «Αναίρεση» τα γυρίζει πίσω.</p>' : '') +
      (s.exists ? '' : '<p class="note">Αν ο ΛΜΧ3 είναι αλλού, άλλαξε τον φάκελο στο Σύστημα › Φάκελοι ή διάλεξε τα αρχεία με το χέρι (ΥΠΗΡΕΣΙΕΣ › ΣΥΜΠΛΗΡΩΝΩ και ΟΠΛΙΣΜΟΣ › ΣΥΜΠΛΗΡΩΝΩ).</p>');
    box.innerHTML = h;
  }).catch(e => { box.innerHTML = '<p class="st bad">' + esc(e.message) + '</p>'; });
};
async function doImport(promise) {
  const st = $('impSt'); st.className = 'st'; st.textContent = 'Διαβάζω τα Excel…';
  try {
    const r = await promise;
    const parts = [...document.querySelectorAll('[data-ipart]')].filter(c => c.checked).map(c => c.dataset.ipart);
    const c = r.counts;
    const html = '<ul><li>' + c.oplites + ' οπλίτες, ' + c.stelexi + ' στελέχη</li><li>' + c.ypiresies + ' υπηρεσίες στον κατάλογο</li><li>μήνες: ' + (c.mines.map(A.monthName).join(', ') || '—') + '</li><li>' + c.opla + ' όπλα</li></ul>' +
      (r.missing.length ? '<p class="warn" style="padding:6px 8px;border-radius:6px">Λείπουν: ' + esc(r.missing.join(', ')) + '</p>' : '') + (r.bad.length ? '<p class="st bad">' + r.bad.map(esc).join('<br>') + '</p>' : '');
    if (!A.D) {
      if (!await A.confirm('Εισαγωγή από τον ΛΜΧ3', html, 'Εισαγωγή')) { st.textContent = ''; return; }
      A.setData(r.data, 'Εισαγωγή', 'ΕΙΣΑΓΩΓΗ');
    } else {
      if (!parts.length) { st.textContent = 'Δεν διάλεξες τι θα φέρει.'; return; }
      if (!await A.confirm('Εισαγωγή από τον ΛΜΧ3', html + '<p>Θα αντικατασταθούν: <b>' + parts.map(p => PART_ON[p]).join(', ') + '</b>.</p>', 'Αντικατάσταση', 'pri bad')) { st.textContent = ''; return; }
      const D = JSON.parse(JSON.stringify(A.D)), N = r.data;
      if (parts.includes('dyn')) { D.ryth = N.ryth; D.opl = N.opl; D.ste = N.ste; if (N.vathmoi.length) D.vathmoi = N.vathmoi; }
      if (parts.includes('yp')) { D.yp = N.yp; if (N.wraria.length) D.wraria = N.wraria; }
      for (const [p, k] of [['so', 'opl'], ['ss', 'ste']]) if (parts.includes(p)) {
        for (const key of Object.keys(D.months)) { delete D.months[key][k]; if (!Object.keys(D.months[key]).length) delete D.months[key]; }
        for (const [key, mm] of Object.entries(N.months)) if (mm[k]) (D.months[key] = D.months[key] || {})[k] = mm[k];
      }
      if (parts.includes('ob')) D.opla = N.opla;
      D.eisagogi = N.eisagogi;
      A.setData(D, 'Εισαγωγή από ΛΜΧ3', 'ΕΙΣΑΓΩΓΗ');
    }
    await A.flush();
    A.toast('Η εισαγωγή έγινε.', 'Αναίρεση', A.undo);
    A.go(A.page === 'welcome' ? 'mera' : A.page);
  } catch (e) { st.className = 'st bad'; st.textContent = e.message; }
}
document.addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.id === 'impGo') doImport(A.api('POST', '/api/import/excel', {}));
  if (b.id === 'impPick') $('impFiles').click();
});
document.addEventListener('change', async e => {
  if (e.target.id !== 'impFiles') return;
  const fs = [...e.target.files]; e.target.value = ''; if (!fs.length) return;
  const files = []; for (const f of fs) files.push({ name: f.name, b64: await A.fileToB64(f) });
  doImport(A.api('POST', '/api/import/files', { files }));
});

A.register('sys', {
  title: 'Σύστημα', nav: 'Σύστημα',
  render(v) {
    const k = A.kinito || {}, P = A.paths, S = A.settings;
    let h = '<div class="cols2"><div>';
    h += '<div class="card"><h2>Αλλαγές από το κινητό</h2><p class="note" style="margin-top:0">Στο κινητό: Σύστημα › «Στείλε τις αλλαγές στο laptop». Διάλεξε εδώ το αρχείο που ήρθε (ΑΛΛΑΓΕΣ ΚΙΝΗΤΟΥ ….json) για να περάσουν στον ΛΜΧ4.</p><div class="btnrow"><button id="chgPick">Διάλεξε αρχείο αλλαγών…</button><input type="file" id="chgFile" accept=".json" hidden></div><div class="st" id="chgSt"></div></div>';
    h += '<div class="card"><h2>Κινητό <span>' + (k.ok ? 'https://vagbount.github.io/lmx3/' : '') + '</span></h2>';
    if (!k.ok) h += '<p class="note" style="margin-top:0">Δεν βρέθηκε ο φάκελος «ΛΜΧ3 ΚΙΝΗΤΟ» (με το ΚΩΔΙΚΟΣ.txt και τον UNIVERSAL) στο <span class="mono">' + esc(k.dir || P.kinito) + '</span>. Χωρίς αυτόν το κινητό δεν ενημερώνεται από εδώ (π.χ. σε φλασάκι).</p>';
    else {
      h += '<p style="margin-top:0">' + (k.last ? (k.last.ok ? '<span class="ok">✓</span> ' : '<span class="no">!</span> ') + esc(k.last.msg) + ' <span class="note">(' + A.fmtT(k.last.t) + ')</span>' : 'Δεν έχει σταλεί ακόμα από τον ΛΜΧ4.') + (k.pending ? '<br><span class="note">Αλλαγές σε αναμονή: φεύγουν σε λίγο.</span>' : '') + '</p>';
      h += '<label class="chk"><input type="checkbox" id="autoK"' + (S.autoKinito ? ' checked' : '') + '> Στέλνε μόνο του 1,5 λεπτό μετά από κάθε αλλαγή (όταν υπάρχει ίντερνετ)</label>';
      h += '<div class="btnrow" style="margin-top:10px"><button class="pri" id="kNow">Στείλε τώρα</button></div><div class="st" id="kSt"></div>';
      h += '<p class="note">Τα στοιχεία φεύγουν κλειδωμένα με τον κωδικό του ΚΩΔΙΚΟΣ.txt, όπως πριν. Τα κινητά δεν χρειάζεται να αλλάξουν τίποτα.<br>Η παλιά εργασία των Windows «ΛΜΧ3 κινητό - αποστολή στοιχείων» (που έστελνε από τα Excel) δεν χρειάζεται πια και πρέπει να μένει απενεργοποιημένη.</p>';
      h += '<div class="kapp"><h3>Εφαρμογή κινητού</h3><p class="note" style="margin-top:0">Το κινητό τρέχει τον ίδιο τον ΛΜΧ4. Όταν ο ΛΜΧ4 αποκτήσει κάτι νέο (ή θες να ξαναστήσεις την εφαρμογή του κινητού), πάτα «Φτιάξε νέο αρχείο κινητού»: ανεβαίνει στο site και τα κινητά το παίρνουν μόνα τους. Δες πρώτα την προεπισκόπηση.</p>' +
        (k.app ? '<p class="note">' + (k.app.ok ? '<span class="ok">✓</span> ' : '<span class="no">!</span> ') + esc(k.app.msg) + ' (' + A.fmtT(k.app.t) + ')' + (k.app.ok && k.app.V !== k.appV ? '<br><b>Υπάρχει νεότερη έκδοση του ΛΜΧ4 για το κινητό.</b>' : '') + '</p>' : '') +
        '<div class="btnrow"><button id="kPrev">Προεπισκόπηση σε μέγεθος κινητού</button><button class="pri" id="kApp">Φτιάξε νέο αρχείο κινητού</button></div><div class="st" id="kAppSt"></div></div>';
      if (k.log && k.log.length) h += '<details><summary class="note" style="cursor:pointer">Ιστορικό</summary><ul class="note" style="padding-left:18px">' + k.log.map(x => '<li>' + A.fmtT(x.t) + ' · ' + esc(x.msg) + '</li>').join('') + '</ul></details>';
    }
    h += '</div>';
    h += '<details class="card" id="impDet"><summary><b>Εισαγωγή από τα παλιά Excel του ΛΜΧ3</b> <span class="note">(δεν χρειάζεται πια· μόνο αν το θες ποτέ)</span></summary><div id="impCard" style="margin-top:10px"><p class="warn" style="padding:6px 8px;border-radius:6px;margin-top:0">Ο ΛΜΧ4 δουλεύει μόνος του. Η εισαγωγή <b>αντικαθιστά</b> ό,τι διαλέξεις με τα στοιχεία των Excel (που μπορεί να είναι παλιότερα).</p></div></details>';
    h += '</div><div>';
    h += '<div class="card"><h2>Αντίγραφα ασφαλείας <span><button class="ghost" id="bkOpen">Άνοιγμα φακέλου</button></span></h2><p class="note" style="margin-top:0">Ένα αντίγραφο κάθε μέρα που αλλάζει κάτι, και πριν από κάθε εισαγωγή, επαναφορά ή σβήσιμο μήνα. Κράτα κι εσύ αντίγραφο του φακέλου ΔΕΔΟΜΕΝΑ (π.χ. σε φλασάκι).</p><div class="btnrow"><button id="bkNow">Πάρε αντίγραφο τώρα</button><button id="bkExp">Αποθήκευση όλων σε αρχείο…</button></div><ul class="files" id="bkList" style="margin-top:8px"><li class="note">…</li></ul></div>';
    h += '<div class="card"><h2>Φάκελοι</h2><div class="form" style="grid-template-columns:1fr">' +
      [['lmx3', 'Φάκελος ΛΜΧ3 (για εισαγωγή)'], ['kinito', 'Φάκελος ΛΜΧ3 ΚΙΝΗΤΟ (για το κινητό)'], ['print', 'PDF για εκτύπωση'], ['archive', 'Αρχείο (μηνιαία, τρίμηνα)']].map(([key, l]) => '<label class="f">' + l + '<input data-set="' + key + '" value="' + esc(S[key] || '') + '"><span class="note mono">' + esc(P[key] || '') + '</span></label>').join('') +
      '</div><p class="note">Σχετικά με τον φάκελο ΛΜΧ4 (π.χ. ..\\ΛΜΧ3) ή πλήρης διαδρομή. Τα στοιχεία: <span class="mono">' + esc(P.file) + '</span></p><div class="btnrow"><button data-openw="root">Άνοιγμα φακέλου ΛΜΧ4</button><button data-openw="data">Άνοιγμα ΔΕΔΟΜΕΝΑ</button></div></div>';
    h += '<div class="card"><h2>Πληκτρολόγιο</h2><ul class="note" style="margin:0;padding-left:18px;line-height:1.8">' +
      '<li>Σεντόνι: βελάκια, <kbd>Shift</kbd>+βελάκια για επιλογή, γράψε κωδικό και <kbd>Enter</kbd> (γεμίζει όλη την επιλογή)</li>' +
      '<li><kbd>Delete</kbd> σβήνει · <kbd>Ctrl</kbd>+<kbd>C</kbd>/<kbd>V</kbd> αντιγραφή/επικόλληση (και από/προς Excel) · <kbd>Ctrl</kbd>+<kbd>D</kbd> γεμίζει προς τα κάτω, <kbd>Ctrl</kbd>+<kbd>R</kbd> προς τα δεξιά</li>' +
      '<li><kbd>Ctrl</kbd>+<kbd>Z</kbd> αναίρεση · <kbd>Ctrl</kbd>+<kbd>Y</kbd> επανάληψη · <kbd>Ctrl</kbd>+<kbd>P</kbd> εκτυπώσεις · <kbd>Alt</kbd>+<kbd>PgUp</kbd>/<kbd>PgDn</kbd> μήνας</li></ul></div>';
    h += '</div></div>';
    v.innerHTML = h;
    $('impDet').addEventListener('toggle', e => { if (e.target.open && !e.target.dataset.done) { e.target.dataset.done = 1; A.importUI($('impCard')); } });
    loadBackups();
  },
});
// αλλαγές από τον ΛΜΧ4 του κινητού: περνάνε τα κομμάτια που άλλαξαν στο κινητό
async function phoneChanges(j, st) {
  const parts = A.diffParts(j.base, j.data);
  if (!parts.length) { st.className = 'st'; st.textContent = 'Το αρχείο δεν έχει αλλαγές.'; return; }
  const both = parts.filter(p => JSON.stringify(A.partOf(A.D, p.k) == null ? null : A.partOf(A.D, p.k)) !== JSON.stringify(A.partOf(j.base, p.k) == null ? null : A.partOf(j.base, p.k)));
  const html = '<p>Αλλαγές από το κινητό (' + esc(A.fmtT(j.t)) + '):</p><ul>' + parts.map(p => '<li>' + esc(p.label) + (both.includes(p) ? ' <span class="no">· άλλαξε και στο laptop από τότε</span>' : '') + '</li>').join('') + '</ul>' +
    (both.length ? '<p class="warn" style="padding:6px 8px;border-radius:6px">Όπου άλλαξε και το laptop, θα κρατηθεί η έκδοση του κινητού για εκείνο το κομμάτι. Η «Αναίρεση» τα γυρίζει πίσω.</p>' : '');
  if (!await A.confirm('Αλλαγές από το κινητό', html, 'Πέρασέ τες')) return;
  A.commit('Αλλαγές κινητού (' + parts.length + ')', D => A.applyParts(D, j.data, parts.map(p => p.k)));
  st.className = 'st ok'; st.textContent = 'Πέρασαν ' + parts.length + ' αλλαγές από το κινητό.';
  A.toast('Πέρασαν οι αλλαγές του κινητού.', 'Αναίρεση', A.undo);
}
async function loadBackups() {
  const ul = $('bkList'); if (!ul) return;
  try {
    const r = await A.api('GET', '/api/backups');
    ul.innerHTML = r.list.length ? r.list.slice(0, 15).map(b => '<li><span class="nm">' + esc(b.name.replace(/\.json$/, '')) + '</span><span class="note">' + Math.round(b.size / 1024) + ' KB</span><button data-restore="' + esc(b.name) + '">Επαναφορά</button></li>').join('') + (r.list.length > 15 ? '<li class="note">και ' + (r.list.length - 15) + ' παλαιότερα στον φάκελο</li>' : '') : '<li class="note">Κανένα ακόμα.</li>';
  } catch (e) { ul.innerHTML = '<li class="st bad">' + esc(e.message) + '</li>'; }
}
document.addEventListener('click', async e => {
  const b = e.target.closest('button'); if (!b || A.page !== 'sys') return;
  try {
    if (b.id === 'kPrev') { window.open('/kinito-preview/', 'lmx4kinito', 'width=410,height=860'); }
    else if (b.id === 'kApp') {
      if (!await A.confirm('Νέο αρχείο κινητού', '<p>Θα ανέβει στο site <b>η εφαρμογή κινητού από τον ΛΜΧ4 που έχεις τώρα</b>, μαζί με τα τωρινά στοιχεία (κλειδωμένα με τον ίδιο κωδικό).</p><p>Όλα τα κινητά θα την πάρουν μόνα τους μόλις ανοίξουν τη σελίδα. Τον κωδικό δεν χρειάζεται να τον ξαναγράψουν.</p>', 'Ανέβασέ το', 'pri')) return;
      const st = $('kAppSt'); st.className = 'st'; st.textContent = 'Φτιάχνω και ανεβάζω…'; b.disabled = true; await A.flush();
      try { A.kinito = await A.api('POST', '/api/kinito/app'); A.refresh(); A.toast('Η νέα εφαρμογή κινητού ανέβηκε.'); }
      catch (x) { st.className = 'st bad'; st.textContent = x.message; b.disabled = false; }
    }
    else if (b.id === 'kNow') { const st = $('kSt'); st.className = 'st'; st.textContent = 'Στέλνω…'; b.disabled = true; await A.flush(); A.kinito = await A.api('POST', '/api/kinito/now'); A.refresh(); }
    else if (b.id === 'bkNow') { await A.flush(); const r = await A.api('POST', '/api/backup', { label: 'ΧΕΙΡΟΚΙΝΗΤΟ' }); A.toast('Αντίγραφο: ' + r.name); loadBackups(); }
    else if (b.id === 'bkOpen') A.open('backups');
    else if (b.dataset.openw) A.open(b.dataset.openw);
    else if (b.id === 'bkExp') { await A.flush(); const n = new Date(); A.download(new Blob([JSON.stringify(A.D, null, 1)], { type: 'application/json' }), 'ΛΜΧ4 ΣΤΟΙΧΕΙΑ ' + n.getFullYear() + '-' + A.pad2(n.getMonth() + 1) + '-' + A.pad2(n.getDate()) + '.json'); }
    else if (b.dataset.restore) {
      if (!await A.confirm('Επαναφορά', '<p>Να γυρίσουν τα στοιχεία όπως ήταν στο αντίγραφο <b>' + esc(b.dataset.restore) + '</b>;</p><p class="note">Τα τωρινά φυλάγονται πρώτα σε αντίγραφο.</p>', 'Επαναφορά', 'pri bad')) return;
      await A.flush(); await A.api('POST', '/api/restore', { name: b.dataset.restore }); await A.load(); A.undoStack = []; A.redoStack = []; A.refresh(); A.toast('Έγινε επαναφορά.');
    }
    else if (b.id === 'chgPick') $('chgFile').click();
  } catch (x) { A.toast('Σφάλμα: ' + x.message); A.refresh(); }
});
document.addEventListener('change', async e => {
  const t = e.target;
  if (t.id === 'autoK') { const r = await A.api('PUT', '/api/settings', { autoKinito: t.checked }); A.settings = r.settings; A.kinito = r.kinito; }
  if (t.dataset.set) { const r = await A.api('PUT', '/api/settings', { [t.dataset.set]: t.value.trim() }); A.settings = r.settings; A.paths = r.paths; A.kinito = r.kinito; A.refresh(); }
  if (t.id === 'chgFile') {
    const f = t.files[0]; t.value = ''; if (!f) return;
    const st = $('chgSt');
    try {
      const j = JSON.parse(await f.text());
      if (j.lmx4kinito) { await phoneChanges(j, st); return; }
      const ed = j.allages || j;
      const keys = Object.keys(ed).filter(k => /^\d{4}-\d{2}\|(o|oe|s)\|/.test(k));
      if (!keys.length) throw new Error('Το αρχείο δεν έχει αλλαγές κινητού.');
      const show = keys.slice(0, 40).map(k => { const p = k.split('|'); return '<li>' + esc(p[0] + ' · ' + (p[1] === 's' ? 'στελέχη ' : p[1] === 'oe' ? 'επιστροφή ' : '') + p[2] + (p[3] ? ' · ' + p[3] + 'η' : '') + ' → ' + (ed[k] || '(κενό)')) + '</li>'; }).join('');
      if (!await A.confirm('Αλλαγές από το κινητό', '<p>' + keys.length + ' αλλαγές' + (j.apothikeftike ? ' (αποθηκεύτηκαν ' + esc(A.fmtT(j.apothikeftike)) + ')' : '') + ':</p><ul class="note" style="max-height:240px;overflow:auto">' + show + (keys.length > 40 ? '<li>…</li>' : '') + '</ul>', 'Πέρασέ τες')) return;
      A.commit('Αλλαγές κινητού (' + keys.length + ')', D => {
        for (const k of keys) {
          const [ym, kind, who, d] = k.split('|'), [y, m] = ym.split('-').map(Number), v = ed[k] == null ? '' : String(ed[k]);
          if (kind === 'o') A.setOpl(D, y, m, who, +d, v);
          else if (kind === 'oe') A.oplRow(D, y, m, who).ep = v;
          else A.setSte(D, y, m, who, +d, v);
        }
      });
      st.className = 'st ok'; st.textContent = 'Πέρασαν ' + keys.length + ' αλλαγές.';
    } catch (x) { st.className = 'st bad'; st.textContent = x.message; }
  }
});

A.start();
})();
