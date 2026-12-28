// pages.js - Ημέρα, Σεντόνι οπλιτών, Σεντόνι στελεχών, Εκτυπώσεις, Σύνολα, Καλωσόρισμα.
(function () {
'use strict';
const A = window.A, L = A.L, R = window.LMXR, $ = A.$, esc = A.esc, pad2 = A.pad2;

// ============================================================ βοηθητικά
function codeOpts(poios) {
  const eng = A.eng(), seen = new Set(), out = [];
  for (const y of eng.ypiresies) {
    if (poios && y.Poios !== poios) continue;
    if (seen.has(y.Kodikos)) continue; seen.add(y.Kodikos);
    out.push({ v: y.Kodikos, label: A.ypLabel(y.Kodikos), color: A.typeColor(y.Typos) });
  }
  return out;
}
function steOpts() {
  const eng = A.eng(), seen = new Set(), out = [];
  for (const s of eng.stelexi) { const k = L.up(s.Onoma); if (seen.has(k)) continue; seen.add(k); out.push({ v: s.Onoma, label: s.Vathmos + (s.Kinito ? ' · ' + s.Kinito : '') }); }
  return out;
}
A.codeOpts = codeOpts; A.steOpts = steOpts;
// «Ημέρες»: από τη μέρα που βλέπεις μέχρι και τον επόμενο μήνα (τιμή = πόσες μέρες μετά)
function untilOpts(d) {
  let s = ''; const N = A.nmer(), ny = A.m === 12 ? A.y + 1 : A.y, nm = A.m === 12 ? 1 : A.m + 1, NN = L.daysIn(ny, nm);
  for (let x = d; x <= N; x++) s += '<option value="' + (x - d) + '">' + (x === d ? 'μόνο αυτή' : 'έως ' + A.dayLabel(x)) + '</option>';
  s += '<optgroup label="' + A.MHNES[nm - 1] + ' ' + ny + '">';
  for (let x = 1; x <= NN; x++) s += '<option value="' + (N - d + x) + '">έως ' + A.MIKRA[L.mkDate(ny, nm, x).getDay()] + ' ' + pad2(x) + '/' + pad2(nm) + '</option>';
  return s + '</optgroup>';
}
// οι μέρες από (y, m, d) και για n μέρες ακόμα, και σε επόμενους μήνες
function eachDay(y, m, d, n, fn) { for (let i = 0; i <= n; i++) { const dt = L.mkDate(y, m, d + i); fn(dt.getFullYear(), dt.getMonth() + 1, dt.getDate()); } }
const isAway = kod => { const yp = A.eng().KAT[L.kodikos(kod)]; return !!(yp && (yp.Typos === 'ΑΔΕΙΑ' || yp.Metraei === 'ΑΠΩΝ')); };
const fmtDM = dt => pad2(dt.getDate()) + '/' + pad2(dt.getMonth() + 1) + '/' + dt.getFullYear();
// άδεια που περνάει στον επόμενο μήνα: σε κάθε μήνα που φτάνει ως το τέλος του, γράφεται η μέρα επιστροφής
function setEpistrofi(D, y, m, d, n, name) {
  const ret = L.mkDate(y, m, d + n + 1);
  eachDay(y, m, d, n, (yy, mm, dd) => { if (dd === L.daysIn(yy, mm) && L.mkDate(yy, mm, dd + 1) < ret) A.oplRow(D, yy, mm, name).ep = fmtDM(ret); });
}
// «Επιστροφή από άδεια» γραμμένη με το χέρι: γεμίζει και τις κενές μέρες του επόμενου μήνα ως την προηγούμενη της επιστροφής
function parseEp(val, y, m) {
  const x = /^(\d{1,2})\s*[\/.\-]\s*(\d{1,2})(?:\s*[\/.\-]\s*(\d{2,4}))?$/.exec(String(val || '').trim()); if (!x) return null;
  let yy = x[3] ? +x[3] : y; if (yy < 100) yy += 2000;
  let dt = L.mkDate(yy, +x[2], +x[1]);
  if (!x[3] && dt <= L.mkDate(y, m, L.daysIn(y, m))) dt = L.mkDate(yy + 1, +x[2], +x[1]);
  return dt;
}
A.eachDay = eachDay;
// οι επιλογές της «Επιστροφής από άδεια»: οι μέρες του επόμενου και του μεθεπόμενου μήνα
function epOpts(cur) {
  const sel = cur == null || cur === '' ? null : parseEp(fmtEp(cur), A.y, A.m);
  let h = '<option value="">— δεν ξέρω ακόμα</option>', found = !sel;
  for (let k = 1; k <= 2; k++) {
    const y = A.m + k > 12 ? A.y + 1 : A.y, m = (A.m + k - 1) % 12 + 1;
    h += '<optgroup label="' + A.MHNES[m - 1] + ' ' + y + '">';
    for (let d = 1; d <= L.daysIn(y, m); d++) {
      const dt = L.mkDate(y, m, d), on = sel && +sel === +dt; if (on) found = true;
      h += '<option value="' + fmtDM(dt) + '"' + (on ? ' selected' : '') + '>' + A.MIKRA[dt.getDay()] + ' ' + pad2(d) + '/' + pad2(m) + '</option>';
    }
    h += '</optgroup>';
  }
  if (!found) h += '<option value="' + esc(fmtEp(cur)) + '" selected>' + esc(fmtEp(cur)) + '</option>';
  return h;
}
function dayStrip(onPick) {
  const N = A.nmer();
  let h = '<nav class="days" id="days" aria-label="Ημέρες">';
  for (let d = 1; d <= N; d++) {
    const w = L.mkDate(A.y, A.m, d).getDay();
    h += '<button data-day="' + d + '" class="' + (d === A.d ? 'on ' : '') + (w === 0 || w === 6 ? 'we ' : '') + (A.isToday(d) ? 'today' : '') + '" aria-pressed="' + (d === A.d) + '"><b>' + d + '</b><small>' + A.MIKRA[w] + '</small></button>';
  }
  return h + '</nav>';
}
document.addEventListener('click', e => {
  const t = e.target.closest('button[data-day]'); if (!t) return;
  A.d = +t.dataset.day; A.refresh();
});
function warnList(warn) {
  const w = [];
  for (const k in warn.agnwstoi) w.push('Κωδικός εκτός καταλόγου: <b>' + esc(k) + '</b> (μπαίνει στις ΛΟΙΠΕΣ ΥΠΗΡΕΣΙΕΣ). Πρόσθεσέ τον στον Κατάλογο.');
  for (const a of warn.anoixtes) w.push('Χωρίς επιστροφή: ' + esc(a) + '. Γράψε «Επιστροφή από άδεια».');
  for (const a of warn.synexeia) w.push('Συνέχεια: ' + esc(a) + '. Το αδειόχαρτο βγήκε τον προηγούμενο μήνα.');
  for (const k in warn.xorisTonous) w.push('Στέλεχος χωρίς «ΟΝΟΜΑ ΣΤΗΝ ΥΠΟΓΡΑΦΗ»: ' + esc(k) + ' (τυπώνεται χωρίς τόνους).');
  return w;
}
A.warnList = warnList;
function previewPages(box, pages, w) {
  box.innerHTML = '';
  pages.forEach((pg, i) => {
    const f = document.createElement('figure'), cv = document.createElement('canvas'), cap = document.createElement('figcaption');
    cap.textContent = 'Σελίδα ' + (i + 1) + (pg.zoom && pg.zoom !== 100 ? ' · κλίμακα ' + pg.zoom + '%' : '') + (pg.anaSelida ? ' · ' + pg.anaSelida + ' ανά σελίδα' : '');
    f.appendChild(cv); f.appendChild(cap); box.appendChild(f);
    R.toCanvas(cv, pg, w);
  });
}
A.previewPages = previewPages;

// ============================================================ ΚΑΛΩΣΟΡΙΣΜΑ (χωρίς στοιχεία)
A.register('welcome', {
  title: 'Καλώς ήρθες', render(v) {
    v.innerHTML = '<div class="welcome"><h2>ΛΜΧ4</h2><p class="note" style="font-size:14px">Το πρόγραμμα υπηρεσιών και ο οπλισμός σε μία εφαρμογή, χωρίς Excel και χωρίς ίντερνετ. ' +
      'Ξεκίνα από την αρχή, ή φέρε μία φορά τα στοιχεία από τα Excel του ΛΜΧ3 (μόνο τα διαβάζει, δεν αλλάζει τίποτα εκεί). Μετά όλα γίνονται εδώ μέσα.</p>' +
      '<div class="card"><h2>Νέο ξεκίνημα</h2><p class="note" style="margin-top:0">Άδειος ΛΜΧ4: γράφεις δύναμη, κατάλογο υπηρεσιών και όπλα από εδώ.</p><button class="pri" id="startEmpty">Ξεκίνα χωρίς Excel</button></div>' +
      '<div class="card" id="impCard"><h2>Εισαγωγή από τον ΛΜΧ3</h2><div id="impScan" class="note">Ψάχνω τον φάκελο ΛΜΧ3…</div></div></div>';
    A.importUI($('impCard'));
  },
});

// ============================================================ ΗΜΕΡΑ
A.register('mera', {
  title: 'Ημέρα', nav: 'Ημέρα', month: true,
  render(v) {
    const eng = A.eng(), d = Math.min(A.d, A.nmer()), key = A.ym(), N = A.nmer(); A.d = d;
    const dt = L.mkDate(A.y, A.m, d);
    const warn = { agnwstoi: {}, anoixtes: [], synexeia: [], xorisTonous: {} };
    const m = eng.mera(A.y, A.m, d, warn);
    const SS = eng.steMina(A.y, A.m), SO = eng.oplMina(A.y, A.m);
    let h = dayStrip();
    h += '<div class="cols-day"><div>';
    h += '<div class="dayt">' + A.MERA_ON[dt.getDay()] + ' ' + d + ' ' + A.MHNES_GEN[A.m - 1] + ' ' + A.y + '</div>';
    h += '<div class="cnt" style="margin-bottom:12px"><span>Δύναμη <b>' + eng.oplites.length + '</b></span><span>Φρουρά <b>' + m.metra.nFrour + '</b></span><span>Διανυκτέρευση <b>' + m.metra.nDianykt + '</b></span><span>Απόντες <b>' + m.metra.nApont + '</b></span><span>Θαλαμιζόμενοι <b>' + m.metra.nThalam + '</b></span><span>Χαρτάκια <b>' + m.sim.length + '</b></span></div>';
    if (!eng.exeiMina(A.y, A.m)) h += '<div class="card warn">Ο μήνας ' + A.MHNES[A.m - 1] + ' ' + A.y + ' δεν έχει ακόμα σεντόνι. Ξεκινάει άδειος, με τους ίδιους ανθρώπους, μόλις γράψεις κάτι.</div>';

    // στελέχη
    const kods = eng.duties.map(x => x.Kodikos).concat(Object.keys(SS).filter(k => !k.startsWith('#') && !eng.duties.some(x => x.Kodikos === k)));
    let li = '';
    for (const k of [...new Set(kods)]) {
      const val = String((SS[k] || [])[d - 1] || '').trim(); if (!val) continue;
      const st = eng.STE[L.up(val)];
      li += '<li><div class="who">' + esc(val) + '</div><div class="what"><b>' + esc(k) + '</b> · ' + esc(A.ypLabel(k)) + (st ? ' · ' + esc(st.Vathmos) : ' · <span style="color:var(--bad)">όχι στη δύναμη</span>') + '</div><button class="x" data-sdel="' + esc(k) + '" title="Βγάλε" aria-label="Βγάλε">✕</button></li>';
    }
    h += '<section class="card"><h2>Στελέχη <span>όσοι έχουν υπηρεσία</span></h2><ul class="list">' + (li || '<li class="empty">Κανένα στέλεχος αυτή τη μέρα.</li>') + '</ul>';
    h += '<div class="add"><label>Υπηρεσία<select id="sK">' + eng.duties.map(x => '<option value="' + esc(x.Kodikos) + '">' + esc(x.Kodikos + ' · ' + A.ypLabel(x.Kodikos)) + '</option>').join('') + '</select></label>'
      + '<label>Στέλεχος<select id="sP">' + steOpts().map(o => '<option value="' + esc(o.v) + '">' + esc(o.label.split(' · ')[0] + ' ' + o.v) + '</option>').join('') + '</select></label>'
      + '<label>Ημέρες<select id="sU">' + untilOpts(d) + '</select></label><button class="pri" id="sAdd">Βάλε</button></div></section>';

    // οπλίτες
    li = '';
    for (const r of SO) {
      const raw = String(r.d[d - 1] || '').trim(); if (!raw) continue;
      const kod = L.kodikos(raw), N_ = L.up(r.on), yp = eng.KAT[kod], st = eng.OPL[N_];
      let ep = '';
      if (yp && (yp.Typos === 'ΑΔΕΙΑ' || yp.Metraei === 'ΑΠΩΝ')) {
        let e = d; while (e < N && L.kodikos(r.d[e]) === kod) e++;
        if (e === N) ep = '<div class="ep"><label>Επιστροφή από άδεια <select data-ep="' + esc(r.on) + '">' + epOpts(r.ep) + '</select></label></div>';
      }
      li += '<li><div class="who">' + esc(r.on) + '</div><div class="what"><b>' + esc(raw) + '</b> · ' + (yp ? esc(A.ypLabel(kod)) : '<span style="color:var(--bad)">εκτός καταλόγου</span>') + (st && st.Vathmos ? ' · ' + esc(st.Vathmos) : '') + '</div><button class="x" data-odel="' + esc(r.on) + '" title="Βγάλε" aria-label="Βγάλε">✕</button>' + ep + '</li>';
    }
    h += '<section class="card"><h2>Οπλίτες <span>όσοι έχουν κωδικό</span></h2><ul class="list">' + (li || '<li class="empty">Κανένας οπλίτης αυτή τη μέρα.</li>') + '</ul>';
    h += '<div class="add"><label>Οπλίτης<select id="oP">' + SO.map(r => '<option value="' + esc(r.on) + '">' + esc(r.on) + '</option>').join('') + '</select></label>'
      + '<label>Κωδικός<select id="oK">' + codeOpts('ΟΠΛΙΤΗΣ').map(o => '<option value="' + esc(o.v) + '">' + esc(o.v + ' · ' + o.label) + '</option>').join('') + '</select></label>'
      + '<label>Ημέρες<select id="oU">' + untilOpts(d) + '</select></label><button class="pri" id="oAdd">Βάλε</button></div></section>';

    // υπογραφές
    const cell = k => String((SS[k] || [])[d - 1] || '').trim();
    const dktA = eng.dioikitisXrewn(), axA = String(eng.rythmisi('ΑΧΙΑΣ ΛΟΧΟΥ', ''));
    const sig = (id, k, lab, auto) => '<label>' + lab + '<select id="' + id + '" data-sig="' + k + '"><option value="">Αυτόματα (' + esc(auto) + ')</option>' + steOpts().map(o => '<option value="' + esc(o.v) + '"' + (L.up(cell(k)) === L.up(o.v) ? ' selected' : '') + '>' + esc(o.v) + '</option>').join('') + '</select></label>';
    h += '<details class="card"' + (cell('#ΔΙΟΙΚΗΤΗΣ') || cell('#ΑΧΙΑΣ') || cell('#ΦΡΑΣΗ') ? ' open' : '') + '><summary style="cursor:pointer;font-weight:600">Υπογραφές της ημέρας · <span class="note">' + esc(m.ypografi.dkt) + ' / ' + esc(m.ypografi.ax) + (m.ypografi.anapl ? ' · με τη φράση' : '') + '</span></summary><div class="add" style="grid-template-columns:1fr 1fr;border:0">'
      + sig('gD', '#ΔΙΟΙΚΗΤΗΣ', 'Υπογράφει ως Διοικητής', dktA) + sig('gA', '#ΑΧΙΑΣ', 'Υπογράφει ως Αχίας λόχου', axA)
      + '<label>«Για τον απουσιάζοντα»<select id="gF" data-sig="#ΦΡΑΣΗ">' + ['', 'ΝΑΙ', 'ΟΧΙ'].map(x => '<option value="' + x + '"' + (L.up(cell('#ΦΡΑΣΗ')) === x ? ' selected' : '') + '>' + (x || 'Αυτόματα') + '</option>').join('') + '</select></label>'
      + '<label>Ημέρες<select id="gU">' + untilOpts(d) + '</select></label></div></details>';

    const w = warnList(warn);
    if (w.length) h += '<div class="card warn"><b>Προσοχή</b><ul>' + w.map(x => '<li>' + x + '</li>').join('') + '</ul></div>';
    h += '</div>';
    // προεπισκόπηση
    h += '<div class="pvbox"><div class="card"><h2>Πρόγραμμα υπηρεσιών</h2><div class="btnrow" style="margin:-2px 0 10px;flex-wrap:wrap"><button data-quick="prog">PDF υπηρεσιών</button><button data-quick="sim"' + (m.sim.length ? '' : ' disabled') + '>Αδειόχαρτα (' + m.sim.length + ')</button><button data-quick="opl">Οπλισμός</button><button class="pri" data-page="edit" title="Γράψε ό,τι θες πάνω στο έντυπο">✎ Αλλαγές στο έντυπο</button></div><div class="pages" id="dayPv"><p class="note">Ετοιμάζω την προεπισκόπηση…</p></div></div></div>';
    h += '</div>';
    v.innerHTML = h;
    const on = $('days').querySelector('.on'); if (on) on.scrollIntoView({ block: 'nearest', inline: 'center' });
    R.init().then(() => { const box = $('dayPv'); if (!box) return; previewPages(box, buildPages('prog', A.y, A.m, [A.d]).pages, Math.min(box.clientWidth || 560, 640)); })
      .catch(e => { const box = $('dayPv'); if (box) box.innerHTML = '<p class="st bad">' + esc(e.message) + '</p>'; });
  },
});
function fmtEp(v) {
  if (v == null || v === '') return '';
  if (typeof v === 'number') { const dt = L.mkDate(1899, 12, 30 + Math.floor(v)); return pad2(dt.getDate()) + '/' + pad2(dt.getMonth() + 1) + '/' + dt.getFullYear(); }
  return String(v);
}
A.fmtEp = fmtEp;
document.addEventListener('click', e => {
  if (A.page !== 'mera') return;
  const t = e.target.closest('button'); if (!t) return;
  const y = A.y, m = A.m, d = A.d;
  if (t.dataset.sdel) { const k = t.dataset.sdel; A.commit('Βγήκε ' + k + ' ' + d + '/' + m, D => A.setSte(D, y, m, k, d, '')); }
  else if (t.dataset.odel) { const n = t.dataset.odel; A.commit('Βγήκε ' + n + ' ' + d + '/' + m, D => A.setOpl(D, y, m, n, d, '')); }
  else if (t.id === 'sAdd') {
    const k = $('sK').value, n = $('sP').value, u = +$('sU').value; if (!k || !n) return;
    A.commit(k + ': ' + n, D => eachDay(y, m, d, u, (yy, mm, dd) => A.setSte(D, yy, mm, k, dd, n)));
  } else if (t.id === 'oAdd') {
    const n = $('oP').value, k = $('oK').value, u = +$('oU').value; if (!k || !n) return;
    A.commit(n + ': ' + k, D => { eachDay(y, m, d, u, (yy, mm, dd) => A.setOpl(D, yy, mm, n, dd, k)); if (isAway(k)) setEpistrofi(D, y, m, d, u, n); });
    if (L.mkDate(y, m, d + u).getMonth() + 1 !== m) A.toast('Γράφτηκε και στον επόμενο μήνα, ως ' + fmtDM(L.mkDate(y, m, d + u)) + '.');
  } else if (t.dataset.quick) A.quickPrint(t.dataset.quick, [d]);
});
document.addEventListener('change', e => {
  if (A.page !== 'mera') return;
  const t = e.target, y = A.y, m = A.m, d = A.d;
  if (t.dataset.sig) {
    const u = +$('gU').value || 0;
    A.commit('Υπογραφές ' + d + '/' + m, D => eachDay(y, m, d, u, (yy, mm, dd) => A.setSte(D, yy, mm, t.dataset.sig, dd, t.value)));
  } else if (t.dataset.ep != null) {
    const val = t.value.trim();
    if (val && !/^\d{1,2}\s*[\/.\-]\s*\d{1,2}(\s*[\/.\-]\s*\d{2,4})?$/.test(val)) { t.style.borderColor = 'var(--bad)'; A.toast('Γράψε την ημερομηνία ως ηη/μμ'); return; }
    const name = t.dataset.ep, row = A.eng().oplMina(y, m).find(r => L.up(r.on) === L.up(name)), N = L.daysIn(y, m);
    const kod = row ? L.kodikos(row.d[N - 1]) : '', ret = parseEp(val, y, m), oldRet = row && row.ep ? parseEp(fmtEp(row.ep), y, m) : null;
    let filled = 0, cleared = 0;
    A.commit('Επιστροφή ' + name, D => {
      A.oplRow(D, y, m, name).ep = val;
      // νωρίτερη επιστροφή (ή «δεν ξέρω»): φεύγουν οι μέρες της άδειας που περισσεύουν στον επόμενο μήνα
      if (kod && oldRet && (!ret || ret < oldRet)) for (let dt = ret && ret > L.mkDate(y, m, N) ? ret : L.mkDate(y, m, N + 1); dt < oldRet; dt = L.mkDate(dt.getFullYear(), dt.getMonth() + 1, dt.getDate() + 1)) {
        const yy = dt.getFullYear(), mm = dt.getMonth() + 1, dd = dt.getDate(), r2 = A.oplRow(D, yy, mm, name);
        if (L.kodikos(r2.d[dd - 1]) === kod) { A.setOpl(D, yy, mm, name, dd, ''); cleared++; }
        if (dd === L.daysIn(yy, mm)) r2.ep = '';
      }
      // οι μέρες του επόμενου μήνα ως την προηγούμενη της επιστροφής (μόνο όσες είναι κενές)
      if (kod && ret) for (let dt = L.mkDate(y, m, N + 1); dt < ret; dt = L.mkDate(dt.getFullYear(), dt.getMonth() + 1, dt.getDate() + 1)) {
        const yy = dt.getFullYear(), mm = dt.getMonth() + 1, dd = dt.getDate(), r2 = A.oplRow(D, yy, mm, name);
        if (!String(r2.d[dd - 1] || '').trim()) { A.setOpl(D, yy, mm, name, dd, kod); filled++; }
        if (dd === L.daysIn(yy, mm) && L.mkDate(yy, mm, dd + 1) < ret) r2.ep = fmtDM(ret);
      }
    });
    if (filled) A.toast('Γράφτηκε ' + kod + ' και στον επόμενο μήνα (' + filled + (filled === 1 ? ' μέρα' : ' μέρες') + ').');
    else if (cleared) A.toast('Σβήστηκαν ' + cleared + (cleared === 1 ? ' μέρα' : ' μέρες') + ' ' + kod + ' από τον επόμενο μήνα.');
  }
});

// ============================================================ ΣΕΝΤΟΝΙ ΟΠΛΙΤΩΝ
A.register('so', {
  title: 'Σεντόνι οπλιτών', nav: 'Σεντόνι οπλιτών', month: true, flush: true,
  render(v) {
    const eng = A.eng(), y = A.y, m = A.m, N = A.nmer();
    const rows = eng.oplMina(y, m);
    const exists = eng.exeiMina(y, m);
    const gone = rows.filter(r => !eng.OPL[L.up(r.on)]);
    v.innerHTML = '<div class="gridbar">' + A.legend() + '<span class="sp"></span>' +
      '<span class="note" id="soInfo"></span>' +
      (gone.length ? '<button id="soGone" title="Όσοι δεν είναι πια στη δύναμη">Βγάλε όσους έφυγαν (' + gone.length + ')</button>' : '') +
      '<button id="soSort" title="Σειρά όπως στη Δύναμη">Σειρά όπως η δύναμη</button>' +
      (exists ? '<button class="bad" id="soDelM">Σβήσε τον μήνα</button>' : '') + '</div>';
    if (!exists) v.insertAdjacentHTML('beforeend', '<div class="card warn" style="margin:10px 20px 0">Ο ' + A.MHNES[m - 1] + ' ' + y + ' δεν έχει ακόμα σεντόνι: ίδιοι άνθρωποι με τον προηγούμενο μήνα, άδειο πλέγμα. Γράψε σε ένα κελί και φτιάχνεται.</div>');
    const cols = [];
    for (let d = 1; d <= N; d++) cols.push({ label: String(d), sub: A.MIKRA[L.mkDate(y, m, d).getDay()].slice(0, 2), we: A.isWe(d), today: A.isToday(d) });
    cols.push({ label: 'ΕΠΙΣΤΡΟΦΗ', sub: 'από άδεια', wide: true, title: 'Μόνο για άδεια που περνάει στον επόμενο μήνα: ημερομηνία επιστροφής (ηη/μμ)' });
    const opts = codeOpts('ΟΠΛΙΤΗΣ'), allOpts = codeOpts();
    const cnt = r => { const c = { y: 0, e: 0, a: 0, k: 0 }; for (let d = 0; d < N; d++) { const t = A.kodTypos(r.d[d]); if (!r.d[d]) c.k++; else if (t === 'ΥΠΗΡΕΣΙΑ' || t === 'ΚΕΦΑΛΙΔΑ') c.y++; else if (t === 'ΕΞΟΔΟΣ') c.e++; else if (t === 'ΑΔΕΙΑ') c.a++; } return c; };
    A.Grid(v, {
      id: 'so', label: 'Σεντόνι οπλιτών', enter: 'right',
      fixed: window.innerWidth < 860 ? [{ label: '#', w: 24 }, { label: 'ΒΑΘΜ.', w: 52 }, { label: 'ΟΝΟΜΑ', w: 116 }] : [{ label: 'Α/Α', w: 34 }, { label: 'ΒΑΘΜΟΣ', w: 104 }, { label: 'ΟΝΟΜΑΤΕΠΩΝΥΜΟ', w: 220 }],
      rows: rows.map((r, i) => { const st = eng.OPL[L.up(r.on)]; return { fixed: [i + 1, esc(st ? st.Vathmos : ''), '<b>' + esc(r.on) + '</b>'], cls: st ? '' : 'gone', tip: st ? (st.Kinito ? 'κινητό ' + st.Kinito : '') : 'Δεν είναι πια στη δύναμη' }; }),
      cols, emptyText: 'Δεν υπάρχουν οπλίτες. Πρόσθεσε στη Δύναμη › Οπλίτες.',
      sums: [{ label: 'Υπ', title: 'Υπηρεσίες' }, { label: 'Εξ', title: 'Έξοδοι' }, { label: 'Αδ', title: 'Ημέρες άδειας' }, { label: 'Κεν', title: 'Χωρίς καταχώρηση' }],
      sumVals: ri => { const c = cnt(rows[ri]); return [c.y, c.e, c.a, c.k]; },
      get: (ri, ci) => ci < N ? (rows[ri].d[ci] || '') : fmtEp(rows[ri].ep),
      cellCls: (ri, ci, val) => ci < N && val ? 'k-' + A.kodTypos(val) : '',
      title: (ri, ci, val) => ci < N && val ? val + ' · ' + A.ypLabel(L.kodikos(val)) : '',
      options: ci => ci < N ? opts : [],
      normalize: (ci, val) => ci < N ? (val ? L.kodikos(val) : '') : String(val || '').trim(),
      set: ch => A.commit('Σεντόνι οπλιτών (' + ch.length + (ch.length === 1 ? ' κελί' : ' κελιά') + ')', D => {
        for (const c of ch) { const r = rows[c.ri]; if (c.ci < N) A.setOpl(D, y, m, r.on, c.ci + 1, c.v); else A.oplRow(D, y, m, r.on).ep = c.v; }
      }),
      onSel: (ri, ci, q) => {
        const info = $('soInfo'); if (!info || !rows[ri]) return;
        const n = (q.r1 - q.r0 + 1) * (q.c1 - q.c0 + 1);
        const val = ci < N ? rows[ri].d[ci] : '';
        info.textContent = rows[ri].on + (ci < N ? ' · ' + A.dayLabel(ci + 1) + (val ? ' · ' + val + ' = ' + A.ypLabel(L.kodikos(val)) : '') : '') + (n > 1 ? ' · ' + n + ' κελιά' : '');
      },
    });
    void allOpts;
  },
});
document.addEventListener('click', async e => {
  if (A.page !== 'so') return;
  const t = e.target.closest('button'); if (!t) return;
  const y = A.y, m = A.m, key = A.ym();
  if (t.id === 'soSort') {
    A.commit('Σειρά όπως η δύναμη', D => {
      const mm = A.ensureMonth(D, y, m), order = new Map(D.opl.map((r, i) => [L.up(L.txt(r['ΟΝΟΜΑΤΕΠΩΝΥΜΟ'])), i]));
      for (const r of D.opl) { const n = L.txt(r['ΟΝΟΜΑΤΕΠΩΝΥΜΟ']); if (n) A.oplRow(D, y, m, n); }
      mm.opl.sort((a, b) => (order.has(L.up(a.on)) ? order.get(L.up(a.on)) : 1e6) - (order.has(L.up(b.on)) ? order.get(L.up(b.on)) : 1e6));
    });
  } else if (t.id === 'soGone') {
    const eng = A.eng(), gone = eng.oplMina(y, m).filter(r => !eng.OPL[L.up(r.on)]);
    const withData = gone.filter(r => r.d.some(Boolean));
    if (!await A.confirm('Βγάλε όσους έφυγαν', '<p>Θα βγουν από το σεντόνι του ' + A.monthName(key) + ':</p><ul>' + gone.map(r => '<li>' + esc(r.on) + (r.d.some(Boolean) ? ' <span class="note">(έχει ' + r.d.filter(Boolean).length + ' καταχωρήσεις)</span>' : '') + '</li>').join('') + '</ul>' + (withData.length ? '<p class="note">Οι καταχωρήσεις τους χάνονται από αυτόν τον μήνα (μένουν στα αντίγραφα ασφαλείας).</p>' : ''), 'Βγάλ\' τους', 'pri bad')) return;
    const names = new Set(gone.map(r => L.up(r.on)));
    A.commit('Βγήκαν όσοι έφυγαν', D => { const mm = A.ensureMonth(D, y, m); mm.opl = mm.opl.filter(r => !names.has(L.up(r.on))); });
  } else if (t.id === 'soDelM') {
    if (!await A.confirm('Σβήσιμο μήνα', '<p>Να σβηστεί ολόκληρος ο <b>' + A.monthName(key) + '</b> (και των οπλιτών και των στελεχών);</p><p class="note">Κρατιέται αντίγραφο ασφαλείας πριν σβηστεί. Το μηνιαίο Excel στο ΑΡΧΕΙΟ δεν αγγίζεται.</p>', 'Σβήσ\' τον', 'pri bad')) return;
    A.commit('Σβήστηκε ο ' + A.monthName(key), D => { delete D.months[key]; }, { reason: 'ΣΒΗΣΙΜΟ ' + key });
  }
});

// ============================================================ ΣΕΝΤΟΝΙ ΣΤΕΛΕΧΩΝ
A.register('ss', {
  title: 'Σεντόνι στελεχών', nav: 'Σεντόνι στελεχών', month: true, flush: true,
  render(v) {
    const eng = A.eng(), y = A.y, m = A.m, N = A.nmer();
    const SS = eng.steMina(y, m);
    const extra = Object.keys(SS).filter(k => !k.startsWith('#') && !eng.duties.some(x => x.Kodikos === k) && SS[k].some(Boolean));
    const kods = eng.duties.map(x => x.Kodikos).concat(extra);
    const cols = kods.map(k => { const yp = eng.KAT[k]; return { label: k, sub: yp ? (yp.Enotita && yp.Enotita !== k ? yp.Enotita : yp.Thesi || yp.Typos) : 'εκτός καταλόγου', wide: true, key: k, title: A.ypLabel(k) + (yp && yp.Wres ? ' · ' + yp.Wres : '') }; });
    cols.push({ label: 'ΔΙΟΙΚΗΤΗΣ', sub: 'υπογράφει ως', wide: true, key: '#ΔΙΟΙΚΗΤΗΣ', title: 'Κενό = ' + eng.dioikitisXrewn() + ' (Ρυθμίσεις)' });
    cols.push({ label: 'ΑΧΙΑΣ ΛΟΧΟΥ', sub: 'υπογράφει ως', wide: true, key: '#ΑΧΙΑΣ', title: 'Κενό = ' + eng.rythmisi('ΑΧΙΑΣ ΛΟΧΟΥ', '') + ' (Ρυθμίσεις)' });
    cols.push({ label: 'ΦΡΑΣΗ', sub: '«για τον απουσ.»', key: '#ΦΡΑΣΗ', title: 'ΝΑΙ / ΟΧΙ / κενό = αυτόματα' });
    v.innerHTML = '<div class="gridbar"><span class="note">Γραμμές οι ημέρες, στήλες οι υπηρεσίες στελεχών (από τον Κατάλογο). Γράψε επώνυμο και διάλεξε.</span><span class="sp"></span><span class="note" id="ssInfo"></span></div>';
    const so = steOpts(), names = new Set(so.map(o => L.up(o.v)));
    A.Grid(v, {
      id: 'ss', label: 'Σεντόνι στελεχών', enter: 'down',
      fixed: window.innerWidth < 860 ? [{ label: '#', w: 30 }, { label: 'ΗΜΕΡΑ', w: 44 }] : [{ label: 'ΗΜ/ΝΙΑ', w: 44 }, { label: 'ΗΜΕΡΑ', w: 76 }],
      rows: Array.from({ length: N }, (_, i) => ({ fixed: ['<b>' + (i + 1) + '</b>', '<span style="color:' + (A.isWe(i + 1) ? 'var(--bad)' : 'inherit') + '">' + (window.innerWidth < 860 ? A.MIKRA : A.MERA_ON)[L.mkDate(y, m, i + 1).getDay()] + '</span>'], cls: A.isToday(i + 1) ? 'today' : '' })),
      cols,
      get: (ri, ci) => String((SS[cols[ci].key] || [])[ri] || ''),
      cellCls: (ri, ci, val) => {
        let c = A.isWe(ri + 1) ? 'we' : '';
        if (val && cols[ci].key !== '#ΦΡΑΣΗ' && !/^\d/.test(val) && !names.has(L.up(val))) c += ' k-un';
        return c;
      },
      title: (ri, ci, val) => val && cols[ci].key !== '#ΦΡΑΣΗ' && !names.has(L.up(val)) ? val + ': δεν είναι στη Δύναμη › Στελέχη' : '',
      options: ci => cols[ci].key === '#ΦΡΑΣΗ' ? [{ v: 'ΝΑΙ', label: 'βάλε τη φράση' }, { v: 'ΟΧΙ', label: 'χωρίς φράση' }] : so,
      normalize: (ci, val) => cols[ci].key === '#ΦΡΑΣΗ' ? L.up(val) : String(val || '').trim(),
      set: ch => A.commit('Σεντόνι στελεχών (' + ch.length + (ch.length === 1 ? ' κελί' : ' κελιά') + ')', D => { for (const c of ch) A.setSte(D, y, m, cols[c.ci].key, c.ri + 1, c.v); }),
      onSel: (ri, ci) => { const info = $('ssInfo'); if (info && cols[ci]) info.textContent = A.dayLabel(ri + 1) + ' · ' + cols[ci].label + (cols[ci].title ? ' · ' + cols[ci].title : ''); },
    });
  },
});

// ============================================================ ΕΚΤΥΠΩΣΕΙΣ
const PSEL = A.printSel = {};   // ym -> Set ημερών
function selDays() { const k = A.ym(); if (!PSEL[k]) PSEL[k] = new Set([Math.min(A.d, A.nmer())]); return PSEL[k]; }
let lastRun = null;
A.register('print', {
  title: 'Εκτυπώσεις', nav: 'Εκτυπώσεις', month: true,
  render(v) {
    const N = A.nmer(), S = selDays();
    for (const d of [...S]) if (d > N) S.delete(d);
    const first = L.mkDate(A.y, A.m, 1).getDay(), off = (first + 6) % 7;
    let cal = '<div class="daypick">' + ['Δ', 'Τ', 'Τ', 'Π', 'Π', 'Σ', 'Κ'].map(x => '<div class="wd">' + x + '</div>').join('');
    for (let i = 0; i < off; i++) cal += '<span></span>';
    for (let d = 1; d <= N; d++) cal += '<button data-pd="' + d + '" class="' + (S.has(d) ? 'on ' : '') + (A.isWe(d) ? 'we' : '') + '"' + (A.isToday(d) ? ' style="border-color:var(--acc)"' : '') + '>' + d + '</button>';
    cal += '</div>';
    const ks = JSON.parse(localStorage.getItem('lmx4-print-kinds') || '{"prog":1,"sim":1,"opl":0,"mhn":1}');
    v.innerHTML = '<div class="cols2" style="grid-template-columns:minmax(330px,400px) minmax(0,1fr)"><div>' +
      '<div class="card"><h2>Ημέρες <span id="pdTxt"></span></h2>' + cal +
      '<div class="btnrow" style="margin-top:10px"><button data-pq="today">Σήμερα</button><button data-pq="tom">Αύριο</button><button data-pq="we">Σαββατοκύριακο</button><button data-pq="all">Όλες</button><button data-pq="none" class="ghost">Καμία</button></div>' +
      '<label class="f" style="margin-top:10px">ή γράψε ημέρες<input id="pdIn" placeholder="π.χ. 16-22 ή 16,18,20" value=""></label>' +
      '<p class="note">Κλικ = μία μέρα · Shift+κλικ = από-έως</p></div>' +
      '<div class="card"><h2>Τι βγαίνει</h2>' +
      '<label class="chk"><input type="checkbox" data-pk="prog"' + (ks.prog ? ' checked' : '') + '> Πρόγραμμα υπηρεσιών <span class="note">(μία σελίδα ανά μέρα)</span></label>' +
      '<label class="chk"><input type="checkbox" data-pk="sim"' + (ks.sim ? ' checked' : '') + '> Αδειόχαρτα - υπηρεσιακά σημειώματα</label>' +
      '<label class="chk"><input type="checkbox" data-pk="opl"' + (ks.opl ? ' checked' : '') + '> Κατάσταση οπλισμού</label>' +
      '<label class="chk" style="margin-top:6px"><input type="checkbox" data-pk="mhn"' + (ks.mhn ? ' checked' : '') + '> Ενημέρωση μηνιαίου αρχείου (Excel)</label>' +
      '<div class="btnrow" style="margin-top:12px"><button class="pri" id="pGo">Φτιάξε τα PDF</button><button id="pFolder">Άνοιγμα φακέλου</button></div>' +
      '<div class="st" id="pSt" style="margin-top:8px"></div><ul class="files list" id="pRes"></ul></div>' +
      '<div class="card"><h2>Πρόσφατα PDF <span><button class="ghost" id="pRef">↻</button></span></h2><ul class="files" id="pRecent"><li class="note">…</li></ul></div>' +
      '</div><div><div class="card"><h2 id="pvH">Προεπισκόπηση</h2><div id="pWarn"></div><div class="pages pagesRow" id="pPv"><p class="note">Διάλεξε ημέρες και πάτα «Φτιάξε τα PDF». Θα σωθούν στον φάκελο <b>ΠΡΟΣ ΕΚΤΥΠΩΣΗ</b> με τα ίδια ονόματα που έβγαζε ο ΛΜΧ3.</p></div></div></div></div>';
    updPd();
    loadRecent();
    if (lastRun && lastRun.ym === A.ym()) showRun(lastRun);
  },
});
function updPd() {
  const S = [...selDays()].sort((a, b) => a - b);
  const t = $('pdTxt'); if (t) t.textContent = S.length ? L.formatImeres(S) + ' ' + A.MHNES_GEN[A.m - 1] : 'καμία';
  const g = $('pGo'); if (g) g.disabled = !S.length;
}
let lastPd = null;
document.addEventListener('click', async e => {
  if (A.page !== 'print') return;
  const t = e.target.closest('button'); if (!t) return;
  const S = selDays(), N = A.nmer();
  if (t.dataset.pd) {
    const d = +t.dataset.pd;
    if (e.shiftKey && lastPd) { const a = Math.min(lastPd, d), b = Math.max(lastPd, d); for (let x = a; x <= b; x++) S.add(x); }
    else if (e.ctrlKey) { S.has(d) ? S.delete(d) : S.add(d); }
    else if (S.size === 1 && S.has(d)) S.delete(d);
    else if (S.has(d) && S.size > 1) S.delete(d); else S.add(d);
    lastPd = d; A.refresh(); return;
  }
  if (t.dataset.pq) {
    const q = t.dataset.pq, now = new Date(); S.clear();
    const cur = now.getFullYear() === A.y && now.getMonth() + 1 === A.m;
    if (q === 'today') S.add(cur ? now.getDate() : 1);
    else if (q === 'tom') S.add(Math.min(N, cur ? now.getDate() + 1 : 1));
    else if (q === 'all') for (let x = 1; x <= N; x++) S.add(x);
    else if (q === 'we') { let d0 = cur ? now.getDate() : 1; for (let x = d0; x <= N; x++) { const w = L.mkDate(A.y, A.m, x).getDay(); if (w === 6 || w === 0 || w === 5) { S.add(x); if (w === 0) break; } } }
    A.refresh(); return;
  }
  if (t.id === 'pGo') { runPrint(); return; }
  if (t.id === 'pFolder') { A.open('print'); return; }
  if (t.id === 'pRef') { loadRecent(); return; }
  if (t.dataset.openf) { A.open('print', t.dataset.openf); return; }
  if (t.dataset.pvi != null && lastRun) { showRun(lastRun, +t.dataset.pvi); return; }
});
document.addEventListener('change', e => {
  if (A.page !== 'print') return;
  const t = e.target;
  if (t.dataset.pk) { const ks = {}; document.querySelectorAll('[data-pk]').forEach(c => { ks[c.dataset.pk] = c.checked ? 1 : 0; }); localStorage.setItem('lmx4-print-kinds', JSON.stringify(ks)); }
  if (t.id === 'pdIn') { const ds = L.imeresApoKeimeno(t.value, A.nmer()); if (ds.length) { const S = selDays(); S.clear(); ds.forEach(d => S.add(d)); A.refresh(); } else A.toast('Δεν κατάλαβα τις ημέρες.'); }
});
async function loadRecent() {
  const ul = $('pRecent'); if (!ul) return;
  try {
    const r = await A.api('GET', '/api/files?n=12');
    ul.innerHTML = r.list.length ? r.list.map(f => '<li><span class="nm" title="' + esc(f.file) + '">' + esc(f.file) + '</span><span class="note">' + A.fmtT(f.t) + '</span><button data-openf="' + esc(f.file) + '">Άνοιγμα</button></li>').join('') : '<li class="note">Κανένα ακόμα.</li>';
  } catch (e) { ul.innerHTML = '<li class="st bad">' + esc(e.message) + '</li>'; }
}
// φτιάχνει τις σελίδες ενός είδους
// (με τις χειροκίνητες αλλαγές της σελίδας «Αλλαγές στο έντυπο»)
const ymd = (y, m, d) => y + '-' + pad2(m) + '-' + pad2(d);
function tagPages(pages, g) { pages.forEach((pg, pi) => { pg.g = g + '|' + pi; }); return pages; }
function buildPages(kind, y, m, days) {
  const eng = A.eng(), r = eng.trexe(y, m, days), E = A.D.cheir || {};
  if (kind === 'prog') return { pages: R.applyEdits(r.meres.flatMap((x, i) => tagPages(R.programPage(x), 'prog|' + ymd(y, m, days[i]))), E), name: r.onomaProg, warn: r.warn, titlos: 'Πρόγραμμα υπηρεσιών' };
  if (kind === 'sim') return { pages: R.applyEdits(R.simeiomataPages(r.sim, r.ctx), E), name: r.onomaSim, warn: r.warn, titlos: 'Αδειόχαρτα - υπηρεσιακά' };
  return { pages: R.applyEdits(days.flatMap(d => tagPages(R.oplismosPages(eng, y, m, d), 'opl|' + ymd(y, m, d))), E), name: 'ΟΠΛΙΣΜΟΣ ' + L.formatImeres(days) + ' ' + L.MHNES_GEN[m - 1] + ' ' + y, warn: null, titlos: 'Οπλισμός' };
}
A.ymd = ymd;
A.buildPages = buildPages;
async function savePdf(b, sub, open) {
  const blob = R.toPdf(b.pages);
  const buf = await blob.arrayBuffer();
  return A.api('POST', '/api/pdf?name=' + encodeURIComponent(b.name) + (sub ? '&sub=' + encodeURIComponent(sub) : '') + (open ? '&open=1' : ''), buf, true);
}
async function runPrint() {
  const st = $('pSt'), res = $('pRes');
  const days = [...selDays()].sort((a, b) => a - b);
  const kinds = [...document.querySelectorAll('[data-pk]')].filter(c => c.checked).map(c => c.dataset.pk);
  if (!days.length || !kinds.length) { st.className = 'st bad'; st.textContent = 'Διάλεξε ημέρες και τι θα βγει.'; return; }
  $('pGo').disabled = true; st.className = 'st'; st.textContent = 'Ετοιμάζω…'; res.innerHTML = '';
  await A.flush();
  try {
    await R.init();
    const out = [], warn = { agnwstoi: {}, anoixtes: [], synexeia: [], xorisTonous: {} };
    for (const k of kinds.filter(k => k !== 'mhn')) {
      const b = buildPages(k, A.y, A.m, days);
      if (b.warn) { Object.assign(warn.agnwstoi, b.warn.agnwstoi); Object.assign(warn.xorisTonous, b.warn.xorisTonous); for (const x of b.warn.anoixtes) if (!warn.anoixtes.includes(x)) warn.anoixtes.push(x); for (const x of b.warn.synexeia) if (!warn.synexeia.includes(x)) warn.synexeia.push(x); }
      if (!b.pages.length) { out.push({ titlos: b.titlos, keno: k === 'sim' ? 'Κανένα αδειόχαρτο ή υπηρεσιακό αυτές τις μέρες.' : 'Τίποτα για εκτύπωση.' }); continue; }
      st.textContent = 'Σώζω: ' + b.name + '.pdf';
      const r = await savePdf(b);
      out.push({ titlos: b.titlos, pages: b.pages, name: r.name, file: r.name });
    }
    let mhn = null;
    if (kinds.includes('mhn')) { try { mhn = await A.saveMonthXlsx(A.y, A.m); } catch (e) { mhn = { error: e.message }; } }
    lastRun = { ym: A.ym(), out, warn, mhn };
    showRun(lastRun, out.findIndex(o => o.pages));
    st.className = 'st ok'; st.textContent = 'Έτοιμα στον φάκελο ΠΡΟΣ ΕΚΤΥΠΩΣΗ.';
    loadRecent();
  } catch (e) { st.className = 'st bad'; st.textContent = 'Σφάλμα: ' + e.message; }
  finally { const g = $('pGo'); if (g) g.disabled = false; }
}
function showRun(run, idx) {
  const res = $('pRes'); if (!res) return;
  res.innerHTML = run.out.map((o, i) => o.pages
    ? '<li><span class="ok">✓</span><span class="nm"><b>' + esc(o.titlos) + '</b><br><span class="note">' + esc(o.name) + ' · ' + o.pages.length + (o.pages.length === 1 ? ' σελίδα' : ' σελίδες') + '</span></span><button data-pvi="' + i + '">Προβολή</button><button class="pri" data-openf="' + esc(o.file) + '">Άνοιγμα / εκτύπωση</button></li>'
    : '<li><span class="note">—</span><span class="nm"><b>' + esc(o.titlos) + '</b><br><span class="note">' + esc(o.keno) + '</span></span></li>').join('') +
    (run.mhn ? '<li>' + (run.mhn.error ? '<span class="no">!</span><span class="nm">Μηνιαίο αρχείο: ' + esc(run.mhn.error) + '</span>' : '<span class="ok">✓</span><span class="nm"><b>Μηνιαίο αρχείο</b><br><span class="note">' + esc(run.mhn.path.split(/[\\/]/).slice(-2).join(' › ')) + '</span></span>') + '</li>' : '');
  const w = warnList(run.warn);
  $('pWarn').innerHTML = w.length ? '<div class="card warn" style="margin-bottom:10px"><b>Προσοχή</b><ul>' + w.map(x => '<li>' + x + '</li>').join('') + '</ul></div>' : '';
  if (idx == null || idx < 0 || !run.out[idx] || !run.out[idx].pages) return;
  const o = run.out[idx];
  $('pvH').textContent = o.titlos + ' · ' + o.name;
  previewPages($('pPv'), o.pages, 380);
}
// γρήγορη εκτύπωση από την Ημέρα: φτιάχνει, σώζει και ανοίγει το PDF
A.quickPrint = async function (kind, days) {
  await A.flush();
  try {
    await R.init();
    const b = buildPages(kind, A.y, A.m, days);
    if (!b.pages.length) { A.toast(kind === 'sim' ? 'Κανένα αδειόχαρτο ή υπηρεσιακό.' : 'Τίποτα για εκτύπωση.'); return; }
    const r = await savePdf(b, '', true);
    A.toast('Σώθηκε και ανοίγει: ' + r.name);
  } catch (e) { A.toast('Σφάλμα: ' + e.message); }
};

// ============================================================ ΣΥΝΟΛΑ (μηνιαία, τρίμηνο)
const SYN_KAT = [['y', 'ΥΠΗΡΕΣΙΕΣ', t => t === 'ΥΠΗΡΕΣΙΑ' || t === 'ΚΕΦΑΛΙΔΑ'], ['e', 'ΕΞΟΔΟΙ', t => t === 'ΕΞΟΔΟΣ'], ['ym', 'ΥΠΗΡΕΣΙΑΚΑ', t => t === 'ΥΠΗΡΕΣΙΑΚΟ'],
  ['a', 'ΗΜΕΡΕΣ ΑΔΕΙΑΣ', t => t === 'ΑΔΕΙΑ'], ['p', 'ΗΜΕΡΕΣ ΑΠΟΣΠΑΣΗΣ', t => t === 'ΑΠΟΣΠΑΣΗ'], ['l', 'ΕΛΕΥΘΕΡΕΣ', t => t === 'ΕΛΕΥΘΕΡΟΣ'], ['u', 'ΕΚΤΟΣ ΚΑΤΑΛΟΓΟΥ', t => t === 'un']];
A.SYN_KAT = SYN_KAT;
A.summary = function (y, m) {
  const eng = A.eng(), N = L.daysIn(y, m), has = eng.exeiMina(y, m) || !!((A.D.months || {})[y + '-' + pad2(m)]);
  const SO = eng.oplMina(y, m), SS = eng.steMina(y, m);
  const kodOpl = [], kodSte = [];
  const opl = SO.map(r => {
    const c = { k: 0, per: {} }; SYN_KAT.forEach(([k]) => { c[k] = 0; });
    const days = [];
    for (let d = 0; d < N; d++) {
      const raw = String(r.d[d] || '').trim(), kod = raw ? L.kodikos(raw) : '';
      days.push(kod);
      if (!kod) { c.k++; continue; }
      const t = A.kodTypos(kod);
      for (const [k, , f] of SYN_KAT) if (f(t)) c[k]++;
      c.per[kod] = (c.per[kod] || 0) + 1;
      if (!kodOpl.includes(kod)) kodOpl.push(kod);
    }
    const st = eng.OPL[L.up(r.on)];
    return { on: r.on, v: st ? st.Vathmos : '', gone: !st, days, c };
  });
  const katOrder = eng.ypiresies.map(x => x.Kodikos);
  const ordK = a => a.sort((p, q) => { const i = katOrder.indexOf(p), j = katOrder.indexOf(q); return (i < 0 ? 1e4 : i) - (j < 0 ? 1e4 : j) || p.localeCompare(q, 'el'); });
  ordK(kodOpl);
  // στελέχη
  const steMap = new Map();
  const steRow = n => { const k = L.up(n); if (!steMap.has(k)) { const s = eng.STE[k]; steMap.set(k, { on: s ? s.Onoma : n, v: s ? s.Vathmos : '', gone: !s, days: Array(N).fill(''), c: { y: 0, dk: 0, ax: 0, per: {} } }); } return steMap.get(k); };
  for (const s of eng.stelexi) steRow(s.Onoma);
  for (const k of Object.keys(SS)) {
    if (k.startsWith('#')) continue;
    SS[k].forEach((n, d) => {
      n = String(n || '').trim(); if (!n || /^\d/.test(n) || d >= N) return;
      const r = steRow(n); r.days[d] = r.days[d] ? r.days[d] + '/' + k : k; r.c.y++; r.c.per[k] = (r.c.per[k] || 0) + 1;
      if (!kodSte.includes(k)) kodSte.push(k);
    });
  }
  ordK(kodSte);
  const sig = { dk: [], ax: [] };
  const dktA = eng.dioikitisXrewn(), axA = String(eng.rythmisi('ΑΧΙΑΣ ΛΟΧΟΥ', ''));
  for (let d = 0; d < N; d++) {
    const dk = String((SS['#ΔΙΟΙΚΗΤΗΣ'] || [])[d] || '').trim() || dktA, ax = String((SS['#ΑΧΙΑΣ'] || [])[d] || '').trim() || axA;
    sig.dk.push(dk); sig.ax.push(ax);
    if (dk) steRow(dk).c.dk++;
    if (ax) steRow(ax).c.ax++;
  }
  return { y, m, N, has, opl, ste: [...steMap.values()], kodOpl, kodSte, sig };
};
A.register('sum', {
  title: 'Σύνολα', nav: 'Σύνολα', month: true,
  render(v) {
    const s = A.summary(A.y, A.m);
    const max = Math.max(1, ...s.opl.map(r => r.c.y));
    let h = '<div class="toolbar"><span class="note">' + A.monthName(A.ym()) + (s.has ? '' : ' · δεν έχει ακόμα σεντόνι') + '</span><span class="sp"></span>' +
      '<button class="pri" id="sumX">Μηνιαίο σε Excel</button>' +
      '<select id="sumQ" aria-label="Τρίμηνο">' + [1, 2, 3, 4].map(q => '<option value="' + q + '"' + (Math.ceil(A.m / 3) === q ? ' selected' : '') + '>' + q + 'ο τρίμηνο ' + A.y + '</option>').join('') + '</select><button id="sumT">Τρίμηνο σε Excel</button><button id="sumF">Άνοιγμα ΑΡΧΕΙΟΥ</button></div>';
    h += '<div class="card"><h2>Οπλίτες <span>ανά κατηγορία και ανά κωδικό</span></h2><div style="overflow:auto"><table class="sum"><thead><tr><th>Α/Α</th><th>ΒΑΘΜΟΣ</th><th>ΟΝΟΜΑΤΕΠΩΝΥΜΟ</th>' +
      SYN_KAT.filter(([k]) => k !== 'u' || s.opl.some(r => r.c.u)).map(([, t]) => '<th>' + t.replace('ΗΜΕΡΕΣ ', 'ΗΜ. ') + '</th>').join('') + '<th>ΧΩΡΙΣ ΚΑΤΑΧ.</th><th></th>' +
      s.kodOpl.map(k => '<th title="' + esc(A.ypLabel(k)) + '">' + esc(k) + '</th>').join('') + '</tr></thead><tbody>';
    s.opl.forEach((r, i) => {
      h += '<tr><td>' + (i + 1) + '</td><td class="l">' + esc(r.v) + '</td><td class="l"' + (r.gone ? ' style="color:var(--bad);text-decoration:line-through"' : '') + '><b>' + esc(r.on) + '</b></td>' +
        SYN_KAT.filter(([k]) => k !== 'u' || s.opl.some(x => x.c.u)).map(([k]) => '<td class="' + (r.c[k] ? '' : 'z') + '">' + r.c[k] + '</td>').join('') + '<td class="' + (r.c.k ? '' : 'z') + '">' + r.c.k + '</td>' +
        '<td class="l"><span class="bar" style="width:' + Math.round(60 * r.c.y / max) + 'px"></span></td>' +
        s.kodOpl.map(k => '<td class="' + (r.c.per[k] ? '' : 'z') + '">' + (r.c.per[k] || 0) + '</td>').join('') + '</tr>';
    });
    h += '</tbody></table></div></div>';
    h += '<div class="card"><h2>Στελέχη <span>υπηρεσίες και υπογραφές</span></h2><div style="overflow:auto"><table class="sum"><thead><tr><th>ΒΑΘΜΟΣ</th><th>ΟΝΟΜΑΤΕΠΩΝΥΜΟ</th><th>ΥΠΗΡΕΣΙΕΣ</th><th>ΥΠΟΓΡ. ΔΙΟΙΚΗΤΗ</th><th>ΥΠΟΓΡ. ΑΧΙΑ</th>' + s.kodSte.map(k => '<th>' + esc(k) + '</th>').join('') + '</tr></thead><tbody>';
    for (const r of s.ste) {
      if (!r.c.y && !r.c.dk && !r.c.ax && r.gone) continue;
      h += '<tr><td class="l">' + esc(r.v) + '</td><td class="l"><b>' + esc(r.on) + '</b></td><td class="' + (r.c.y ? '' : 'z') + '">' + r.c.y + '</td><td class="' + (r.c.dk ? '' : 'z') + '">' + r.c.dk + '</td><td class="' + (r.c.ax ? '' : 'z') + '">' + r.c.ax + '</td>' + s.kodSte.map(k => '<td class="' + (r.c.per[k] ? '' : 'z') + '">' + (r.c.per[k] || 0) + '</td>').join('') + '</tr>';
    }
    h += '</tbody></table></div></div>';
    v.innerHTML = h;
  },
});
document.addEventListener('click', async e => {
  if (A.page !== 'sum') return;
  const t = e.target.closest('button'); if (!t) return;
  try {
    if (t.id === 'sumX') { const r = await A.saveMonthXlsx(A.y, A.m, true); A.toast('Σώθηκε: ' + r.path.split(/[\\/]/).pop()); }
    else if (t.id === 'sumT') { const r = await A.saveTrimhnoXlsx(A.y, +$('sumQ').value, true); A.toast('Σώθηκε: ' + r.path.split(/[\\/]/).pop()); }
    else if (t.id === 'sumF') A.open('archive');
  } catch (x) { A.toast('Σφάλμα: ' + x.message); }
});

// μηνιαίο σεντόνι σε Excel: ΑΡΧΕΙΟ\ΜΗΝΙΑΙΑ ΣΥΝΟΛΑ\ΥΠΗΡΕΣΙΕΣ <ΜΗΝΑΣ> <ΕΤΟΣ>.xlsx (όπως ο ΛΜΧ3)
A.saveMonthXlsx = async function (y, m, open) {
  await A.flush();
  const s = A.summary(y, m), N = s.N, rows = [], merges = [];
  const kat = SYN_KAT.filter(([k]) => k !== 'u' || s.opl.some(r => r.c.u));
  const dayHdr = Array.from({ length: N }, (_, i) => ({ v: (i + 1) + '\n' + A.MIKRA[L.mkDate(y, m, i + 1).getDay()].slice(0, 2), s: A.isWe(i + 1, y, m) ? 'wec' : 'h' }));
  const W = 3 + N + kat.length + 2 + Math.max(s.kodOpl.length, s.kodSte.length);
  rows.push([{ v: 'ΥΠΗΡΕΣΙΕΣ ' + L.MHNES_ON[m - 1] + ' ' + y + ' · ' + (A.eng().rythmisi('ΜΟΝΑΔΑ', '')), s: 't' }]);
  rows.push([]);
  rows.push([{ v: 'ΣΤΡΑΤΙΩΤΕΣ', s: 'b' }]);
  rows.push([{ v: 'Α/Α', s: 'h' }, { v: 'ΟΝΟΜΑΤΕΠΩΝΥΜΟ', s: 'h' }, { v: 'ΒΑΘΜΟΣ', s: 'h' }, ...dayHdr, ...kat.map(([, t]) => ({ v: t, s: 'h' })), { v: 'ΧΩΡΙΣ ΚΑΤΑΧΩΡΗΣΗ', s: 'h' }, ...s.kodOpl.map(k => ({ v: k, s: 'h' }))]);
  s.opl.forEach((r, i) => rows.push([{ v: i + 1, s: 'cc' }, { v: r.on, s: r.gone ? 'x' : 'c' }, { v: r.v, s: 'c' },
    ...r.days.map((k, d) => ({ v: k, s: A.isWe(d + 1, y, m) ? 'we' : 'cc' })), ...kat.map(([k]) => ({ v: r.c[k], s: 'cbc' })), { v: r.c.k, s: 'cc' }, ...s.kodOpl.map(k => ({ v: r.c.per[k] || 0, s: 'cc' }))]));
  rows.push([]);
  rows.push([{ v: 'ΣΤΕΛΕΧΗ', s: 'b' }]);
  rows.push([{ v: 'Α/Α', s: 'h' }, { v: 'ΟΝΟΜΑΤΕΠΩΝΥΜΟ', s: 'h' }, { v: 'ΒΑΘΜΟΣ', s: 'h' }, ...dayHdr, { v: 'ΥΠΗΡΕΣΙΕΣ', s: 'h' }, { v: 'ΥΠΟΓΡΑΦΕΣ ΩΣ ΔΙΟΙΚΗΤΗΣ', s: 'h' }, { v: 'ΥΠΟΓΡΑΦΕΣ ΩΣ ΑΧΙΑΣ', s: 'h' }, ...s.kodSte.map(k => ({ v: k, s: 'h' }))]);
  s.ste.filter(r => r.c.y || r.c.dk || r.c.ax || !r.gone).forEach((r, i) => rows.push([{ v: i + 1, s: 'cc' }, { v: r.on, s: 'c' }, { v: r.v, s: 'c' },
    ...r.days.map((k, d) => ({ v: k, s: A.isWe(d + 1, y, m) ? 'we' : 'cc' })), { v: r.c.y, s: 'cbc' }, { v: r.c.dk, s: 'cbc' }, { v: r.c.ax, s: 'cbc' }, ...s.kodSte.map(k => ({ v: r.c.per[k] || 0, s: 'cc' }))]));
  rows.push([]);
  rows.push([{ v: 'ΥΠΟΓΡΑΦΕΣ', s: 'b' }]);
  rows.push([{ v: '', s: 'h' }, { v: '', s: 'h' }, { v: '', s: 'h' }, ...dayHdr]);
  rows.push([{ v: '', s: 'c' }, { v: 'ΔΙΟΙΚΗΤΗΣ', s: 'cb' }, { v: '', s: 'c' }, ...s.sig.dk.map((n, d) => ({ v: n, s: A.isWe(d + 1, y, m) ? 'we' : 'cc' }))]);
  rows.push([{ v: '', s: 'c' }, { v: 'ΑΧΙΑΣ ΛΟΧΟΥ', s: 'cb' }, { v: '', s: 'c' }, ...s.sig.ax.map((n, d) => ({ v: n, s: A.isWe(d + 1, y, m) ? 'we' : 'cc' }))]);
  const cols = [5, 30, 12, ...Array(N).fill(7), ...Array(W).fill(11)];
  const heights = {}; heights[3] = 30;
  const name = 'ΥΠΗΡΕΣΙΕΣ ' + L.MHNES_ON[m - 1] + ' ' + y;
  return A.api('POST', '/api/xlsx', { name, folder: 'ΜΗΝΙΑΙΑ ΣΥΝΟΛΑ', open: !!open, sheets: [{ name: 'ΣΕΝΤΟΝΙ', rows, cols, freeze: { r: 4, c: 3 }, merges, landscape: true, heights }] });
};
// τρίμηνο: οι 3 μήνες δίπλα-δίπλα + σύνολα (ΑΡΧΕΙΟ\ΤΡΙΜΗΝΑ)
A.saveTrimhnoXlsx = async function (y, q, open) {
  await A.flush();
  const ms = [q * 3 - 2, q * 3 - 1, q * 3], S = ms.map(m => A.summary(y, m));
  const sk = [['y', 'ΥΠ'], ['e', 'ΕΞ'], ['ym', 'ΥΠΣ'], ['a', 'ΑΔ'], ['p', 'ΑΠ'], ['l', 'ΕΛ']];
  const people = []; const seen = new Set();
  for (const s of S) for (const r of s.opl) if (!seen.has(L.up(r.on))) { seen.add(L.up(r.on)); people.push({ on: r.on, v: r.v }); }
  const kods = []; for (const s of S) for (const k of s.kodOpl) if (!kods.includes(k)) kods.push(k);
  const rows = [];
  const label = ['ΙΑΝ-ΜΑΡ', 'ΑΠΡ-ΙΟΥΝ', 'ΙΟΥΛ-ΣΕΠ', 'ΟΚΤ-ΔΕΚ'][q - 1];
  rows.push([{ v: 'ΥΠΗΡΕΣΙΕΣ ' + q + 'ο ΤΡΙΜΗΝΟ ' + y + ' (' + label + ')', s: 't' }]);
  rows.push([]);
  const h1 = [{ v: '', s: 'h' }, { v: '', s: 'h' }, { v: '', s: 'h' }];
  ms.forEach((m, i) => { h1.push({ v: L.MHNES_ON[m - 1] + (S[i].has ? '' : ' (ΛΕΙΠΕΙ)'), s: 'h' }); for (let k = 1; k < sk.length; k++) h1.push({ v: '', s: 'h' }); });
  h1.push({ v: 'ΤΡΙΜΗΝΟ', s: 'h' }); for (let k = 1; k < sk.length; k++) h1.push({ v: '', s: 'h' });
  rows.push(h1);
  const h2 = [{ v: 'Α/Α', s: 'h' }, { v: 'ΟΝΟΜΑΤΕΠΩΝΥΜΟ', s: 'h' }, { v: 'ΒΑΘΜΟΣ', s: 'h' }];
  for (let i = 0; i < 4; i++) for (const [, t] of sk) h2.push({ v: t, s: 'h' });
  for (const k of kods) h2.push({ v: k, s: 'h' });
  rows.push(h2);
  const merges = [];
  const cn = n => { let s = ''; n++; while (n > 0) { const mm = (n - 1) % 26; s = String.fromCharCode(65 + mm) + s; n = Math.floor((n - 1) / 26); } return s; };
  for (let i = 0; i < 4; i++) merges.push(cn(3 + i * sk.length) + '3:' + cn(3 + i * sk.length + sk.length - 1) + '3');
  people.forEach((p, i) => {
    const row = [{ v: i + 1, s: 'cc' }, { v: p.on, s: 'c' }, { v: p.v, s: 'c' }];
    const tot = {}; sk.forEach(([k]) => { tot[k] = 0; }); const per = {};
    S.forEach(s => {
      const r = s.opl.find(x => L.up(x.on) === L.up(p.on));
      for (const [k] of sk) { const val = r ? r.c[k] : ''; row.push({ v: s.has ? (val || 0) : 'ΛΕΙΠΕΙ', s: s.has ? 'cc' : 'miss' }); if (r) tot[k] += r.c[k]; }
      if (r) for (const k in r.c.per) per[k] = (per[k] || 0) + r.c.per[k];
    });
    for (const [k] of sk) row.push({ v: tot[k], s: 'cbc' });
    for (const k of kods) row.push({ v: per[k] || 0, s: 'cc' });
    rows.push(row);
  });
  rows.push([]);
  rows.push([{ v: 'ΥΠ υπηρεσίες · ΕΞ έξοδοι · ΥΠΣ υπηρεσιακά · ΑΔ ημέρες άδειας · ΑΠ ημέρες απόσπασης · ΕΛ ελεύθερες', s: 'miss' }]);
  const name = 'ΥΠΗΡΕΣΙΕΣ ' + q + 'ο ΤΡΙΜΗΝΟ ' + y + ' (' + label + ')';
  return A.api('POST', '/api/xlsx', { name, folder: 'ΤΡΙΜΗΝΑ', open: !!open, sheets: [{ name: 'ΤΡΙΜΗΝΟ', rows, cols: [5, 30, 12, ...Array(4 * sk.length + kods.length).fill(6)], freeze: { r: 4, c: 3 }, merges, landscape: true }] });
};
})();
