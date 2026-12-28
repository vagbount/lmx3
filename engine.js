// engine.js - η λογική του ΛΜΧ3 (ΔΗΜΙΟΥΡΓΙΑ / ΣΗΜΕΙΩΜΑΤΑ / ΟΠΛΙΣΜΟΣ) σε JavaScript.
// Δεν ζωγραφίζει τίποτα: από τα δεδομένα + τις αλλαγές του κινητού βγάζει
// το "μοντέλο" κάθε ημέρας (τι γράφει το πρόγραμμα, ποια σημειώματα βγαίνουν).
(function (root) {
'use strict';

const MHNES_GEN = ['ΙΑΝΟΥΑΡΙΟΥ','ΦΕΒΡΟΥΑΡΙΟΥ','ΜΑΡΤΙΟΥ','ΑΠΡΙΛΙΟΥ','ΜΑΪΟΥ','ΙΟΥΝΙΟΥ','ΙΟΥΛΙΟΥ','ΑΥΓΟΥΣΤΟΥ','ΣΕΠΤΕΜΒΡΙΟΥ','ΟΚΤΩΒΡΙΟΥ','ΝΟΕΜΒΡΙΟΥ','ΔΕΚΕΜΒΡΙΟΥ'];
const MHNES_ON = ['ΙΑΝΟΥΑΡΙΟΣ','ΦΕΒΡΟΥΑΡΙΟΣ','ΜΑΡΤΙΟΣ','ΑΠΡΙΛΙΟΣ','ΜΑΪΟΣ','ΙΟΥΝΙΟΣ','ΙΟΥΛΙΟΣ','ΑΥΓΟΥΣΤΟΣ','ΣΕΠΤΕΜΒΡΙΟΣ','ΟΚΤΩΒΡΙΟΣ','ΝΟΕΜΒΡΙΟΣ','ΔΕΚΕΜΒΡΙΟΣ'];
const MHNES_SYNT = ['ΙΑΝ','ΦΕΒ','ΜΑΡ','ΑΠΡ','ΜΑΪ','ΙΟΥΝ','ΙΟΥΛ','ΑΥΓ','ΣΕΠ','ΟΚΤ','ΝΟΕ','ΔΕΚ'];
const MERES_GR = ['ΚΥΡΙΑΚΗ','ΔΕΥΤΕΡΑ','ΤΡΙΤΗ','ΤΕΤΑΡΤΗ','ΠΕΜΠΤΗ','ΠΑΡΑΣΚΕΥΗ','ΣΑΒΒΑΤΟ'];
const MERES_MIKRA = ['Κ','Δ','Τ','Τ','Π','Π','Σ'];
const TELEIES = '……………………';
const LAT_GR = { A:'Α', B:'Β', E:'Ε', Z:'Ζ', H:'Η', I:'Ι', K:'Κ', M:'Μ', N:'Ν', O:'Ο', P:'Ρ', T:'Τ', Y:'Υ', X:'Χ' };

// ------------------------------------------------------------- βοηθητικά
const pad2 = n => String(n).padStart(2, '0');
const up = s => String(s == null ? '' : s).trim().toUpperCase();
function fmtWra(frac) {
  if (frac == null) return '';
  const mins = Math.round(frac * 1440);
  return pad2(Math.floor(mins / 60)) + ':' + pad2(mins % 60);
}
// όπως το .Text του Excel για τα κελιά που διαβάζει το Get-Txt
function txt(v) {
  if (v == null) return '';
  if (typeof v === 'number') {
    if (Number.isInteger(v)) return String(v);
    if (v > 0 && v < 1) return fmtWra(v);
    return String(v);
  }
  return String(v).trim();
}
function kodikos(v) {
  const s = up(v); let o = '';
  for (const ch of s) o += LAT_GR[ch] || ch;
  return o;
}
function wra(v) {
  if (v == null) return null;
  if (typeof v === 'number') return v - Math.floor(v);
  const s = String(v).trim(); if (!s) return null;
  let m = s.match(/^(\d{1,2})\s*[:.\-]\s*(\d{1,2})$/);
  if (m) { const h = +m[1], mi = +m[2]; if (h <= 24 && mi < 60) return h / 24 + mi / 1440; }
  m = s.match(/^(\d{1,2})$/); if (m) { const h = +m[1]; if (h <= 24) return h / 24; }
  const d = Number(s); if (s !== '' && !isNaN(d)) return d - Math.floor(d);
  return null;
}
function diastima(v) {
  if (v == null) return null;
  const s = String(v).trim(); if (!s) return null;
  const parts = s.split(/\s*(?:-|–|—|έως|ΕΩΣ|ως)\s*/).filter(x => x && x.trim());
  if (parts.length < 2) return null;
  const a = wra(parts[0]), b = wra(parts[1]);
  if (a == null || b == null) return null;
  return { Apo: a, Eos: b };
}
const mkDate = (y, m, d) => new Date(y, m - 1, d, 12);
const addDays = (dt, n) => new Date(dt.getFullYear(), dt.getMonth(), dt.getDate() + n, 12);
const daysIn = (y, m) => new Date(y, m, 0).getDate();
const fmtD = dt => pad2(dt.getDate()) + '/' + pad2(dt.getMonth() + 1) + '/' + dt.getFullYear();
const stigmi = (dt, frac) => frac == null ? fmtD(dt) : fmtD(dt) + ' ' + fmtWra(frac);
const mera = dt => MERES_GR[dt.getDay()];
const sameDay = (a, b) => a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
const dayNum = dt => Math.round(Date.UTC(dt.getFullYear(), dt.getMonth(), dt.getDate()) / 86400000);
function hmerYpografis(dt) {
  const w = dt.getDay();
  if (w === 6) return addDays(dt, -1);
  if (w === 0) return addDays(dt, -2);
  return dt;
}
const hmerLexi = dt => pad2(dt.getDate()) + ' ' + MHNES_GEN[dt.getMonth()] + ' ' + dt.getFullYear();
const hmerSynt = dt => pad2(dt.getDate()) + ' ' + MHNES_SYNT[dt.getMonth()] + ' ' + pad2(dt.getFullYear() % 100);
function hmerominia(v, meta) {
  if (v == null || v === '') return null;
  if (typeof v === 'number') { const d = new Date(Date.UTC(1899, 11, 30) + Math.floor(v) * 86400000); return mkDate(d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate()); }
  const s = String(v).trim();
  const m = s.match(/^(\d{1,2})\s*[\/.\-]\s*(\d{1,2})(?:\s*[\/.\-]\s*(\d{2,4}))?$/);
  if (!m) return null;
  const dd = +m[1], mm = +m[2];
  if (mm < 1 || mm > 12 || dd < 1 || dd > 31) return null;
  if (m[3]) { let yy = +m[3]; if (yy < 100) yy += 2000; return mkDate(yy, mm, dd); }
  let x = mkDate(meta.getFullYear(), mm, dd);
  if (dayNum(x) <= dayNum(meta)) x = mkDate(meta.getFullYear() + 1, mm, dd);
  return x;
}
function imeresApoKeimeno(s, nmer) {
  s = up(s);
  if (['ΟΛΕΣ','ΌΛΕΣ','ΟΛΟΣ','ΟΛΟ','ΟΛΑ','OLES','*'].includes(s)) return Array.from({ length: nmer }, (_, i) => i + 1);
  s = s.replace(/[‐-―]/g, '-').replace(/[^0-9,;\- ]/g, ' ').replace(/\s*-\s*/g, '-').trim();
  const out = [];
  for (const p of s.split(/[,; ]+/)) {
    if (!p) continue;
    let m = p.match(/^(\d{1,2})-(\d{1,2})$/);
    if (m) { let a = +m[1], b = +m[2]; if (a > b) [a, b] = [b, a]; for (let d = a; d <= b; d++) out.push(d); }
    else if (/^\d{1,2}$/.test(p)) out.push(+p);
  }
  return [...new Set(out)].filter(d => d >= 1 && d <= nmer).sort((a, b) => a - b);
}
function formatImeres(ds) {
  ds = [...new Set(ds)].sort((a, b) => a - b);
  if (!ds.length) return '';
  const parts = []; let a = ds[0], b = ds[0];
  const push = () => parts.push(a === b ? pad2(a) : pad2(a) + '-' + pad2(b));
  for (let i = 1; i < ds.length; i++) { if (ds[i] === b + 1) { b = ds[i]; continue; } push(); a = b = ds[i]; }
  push();
  let s = parts.join(', ');
  if (s.length > 40) s = pad2(ds[0]) + '-' + pad2(ds[ds.length - 1]) + ' (' + ds.length + ' ημέρες)';
  return s;
}

// ---------------------------------------------------------------- υπογραφές
const VATHMOI_YP = { 'ΣΤΡΤΗΣ':'Στρτης','ΣΤΡΑΤΙΩΤΗΣ':'Στρατιώτης','ΔΝΕΑΣ':'Δνέας','ΕΘΝΟΦΥΛΑΚΑΣ':'Εθνοφύλακας',
  'ΛΧΙΑΣ':'Λχίας','ΕΠΧΙΑΣ':'Επχίας','ΑΛΧΙΑΣ':'Αλχίας','ΑΝΘΣΤΗΣ':'Ανθστής','ΑΝΘΛΓΟΣ':'Ανθλγός','ΥΠΛΓΟΣ':'Υπλγός',
  'ΛΓΟΣ':'Λγός','ΤΧΗΣ':'Τχης','ΤΓΧΗΣ':'Τγχης','ΑΝΧΗΣ':'Ανχης','ΣΧΗΣ':'Σχης' };
const AKRONYMIA = ['ΕΠΟΠ','ΕΜΘ','ΣΜΥ','ΜΥ','ΕΣΣΟ'];
function mikra1(w) {
  if (!w) return w;
  const low = w.toLowerCase().replace(/σ(?=$|[^\p{L}])/gu, 'ς');
  return low.charAt(0).toUpperCase() + low.slice(1);
}
function vathmosYp(v) {
  const out = []; let mesa = false;
  for (const w of String(v || '').trim().split(/\s+/)) {
    if (!w) continue;
    if (w.startsWith('(')) mesa = true;
    if (mesa || AKRONYMIA.includes(w.toUpperCase())) out.push(w);
    else if (VATHMOI_YP[w.toUpperCase()]) out.push(VATHMOI_YP[w.toUpperCase()]);
    else out.push(mikra1(w));
    if (w.endsWith(')')) mesa = false;
  }
  return out.join(' ');
}
function onomaYp(onoma, grammeno) {
  if (grammeno) return grammeno;
  return String(onoma || '').trim().split(/\s+/).filter(Boolean).map(mikra1).join(' ');
}
function aitiatiki(s) {
  const out = []; let mesa = false;
  for (let w of String(s).trim().split(/\s+/)) {
    if (!w) continue;
    if (w.startsWith('(')) mesa = true;
    if (!mesa && w.length > 2) {
      if (/ΕΥΣ$/.test(w)) w = w.slice(0, -3) + 'ΕΑ';
      else if (/ευς$/.test(w)) w = w.slice(0, -3) + 'εα';
      else if (/[Σς]$/.test(w)) w = w.slice(0, -1);
    }
    if (w.endsWith(')')) mesa = false;
    out.push(w);
  }
  return out.join(' ');
}
function meresLexi(n) {
  const mon = ['','ΜΙΑΣ','ΔΥΟ','ΤΡΙΩΝ','ΤΕΣΣΑΡΩΝ','ΠΕΝΤΕ','ΕΞΙ','ΕΠΤΑ','ΟΚΤΩ','ΕΝΝΕΑ','ΔΕΚΑ','ΕΝΤΕΚΑ','ΔΩΔΕΚΑ','ΔΕΚΑΤΡΙΩΝ','ΔΕΚΑΤΕΣΣΑΡΩΝ','ΔΕΚΑΠΕΝΤΕ','ΔΕΚΑΕΞΙ','ΔΕΚΑΕΠΤΑ','ΔΕΚΑΟΚΤΩ','ΔΕΚΑΕΝΝΕΑ'];
  const dek = ['','','ΕΙΚΟΣΙ','ΤΡΙΑΝΤΑ','ΣΑΡΑΝΤΑ','ΠΕΝΗΝΤΑ','ΕΞΗΝΤΑ','ΕΒΔΟΜΗΝΤΑ','ΟΓΔΟΝΤΑ','ΕΝΕΝΗΝΤΑ'];
  let lex = '';
  if (n >= 1 && n <= 19) lex = mon[n];
  else if (n >= 20 && n <= 99) { lex = dek[Math.floor(n / 10)]; if (n % 10) lex += ' ' + mon[n % 10]; }
  lex = (lex + ' (' + n + ')').trim();
  return lex + (n === 1 ? ' ΗΜΕΡΑΣ' : ' ΗΜΕΡΩΝ');
}

// --------------------------------------------------------- φόρτωμα δεδομένων
function g(row, title) { return row[title]; }

function parseYp(rows) {
  const list = [];
  for (const row of rows) {
    const kod = txt(g(row, 'ΚΩΔΙΚΟΣ')); if (!kod) continue;
    let vardia = 0; const nouS = txt(g(row, 'ΝΟΥΜΕΡΟ')); const nou = /^\d+$/.test(nouS) ? +nouS : 0;
    const exNou = 'ΝΟΥΜΕΡΟ' in row || rows.some(r => 'ΝΟΥΜΕΡΟ' in r);
    if (nou >= 1) vardia = nou;
    else if (/^\d+$/.test(txt(g(row, 'ΒΑΡΔΙΑ')))) vardia = +txt(g(row, 'ΒΑΡΔΙΑ'));
    else vardia = 1000 + row._r;
    let thesi = txt(g(row, 'ΘΕΣΗ'));
    if (exNou) { if (!thesi && nou >= 1) thesi = 'Νο ' + nou + 'ο'; }
    else if (!thesi && vardia >= 1 && vardia <= 50) thesi = 'Νο ' + vardia + 'ο';
    list.push({
      Kodikos: kodikos(kod), Enotita: txt(g(row, 'ΕΝΟΤΗΤΑ')), Seira: 0, Vardia: vardia, Thesi: thesi,
      Wres: txt(g(row, 'ΩΡΕΣ')), Poios: up(txt(g(row, 'ΠΟΙΟΣ'))) || 'ΟΠΛΙΤΗΣ', Typos: up(txt(g(row, 'ΤΥΠΟΣ'))) || 'ΥΠΗΡΕΣΙΑ',
      Metraei: up(txt(g(row, 'ΜΕΤΡΑΕΙ ΩΣ'))), Thalamos: up(txt(g(row, 'ΘΑΛΑΜΙΖΕΤΑΙ'))) === 'ΝΑΙ',
      ThalamosPou: txt(g(row, 'ΠΟΥ ΘΑΛΑΜΙΖΕΤΑΙ')), Paratir: txt(g(row, 'ΠΑΡΑΤΗΡΗΣΕΙΣ')),
      ExeiYp: up(txt(g(row, 'ΕΧΕΙ ΥΠΗΡΕΣΙΑΚΟ'))) === 'ΝΑΙ', WresYp: diastima(txt(g(row, 'ΩΡΕΣ ΥΠΗΡΕΣΙΑΚΟΥ'))),
      EidosAdeias: txt(g(row, 'ΕΙΔΟΣ ΑΔΕΙΑΣ')), Grammi: row._r,
    });
  }
  const seiraOmadas = {}; let epomeni = 10;
  for (const y of list) {
    let key = up(y.Enotita); if (!key) key = 'ΤΥΠΟΣ:' + y.Typos;
    if (!(key in seiraOmadas)) { seiraOmadas[key] = epomeni; epomeni += 10; }
    y.Seira = seiraOmadas[key];
  }
  return list;
}
function kinito(v) {
  if (v == null) return '';
  if (typeof v === 'number') return String(Math.trunc(v));
  return String(v).trim();
}
function parseOpl(rows) {
  return rows.filter(r => txt(r['ΟΝΟΜΑΤΕΠΩΝΥΜΟ'])).map(r => {
    const epKa = 'ΕΠΙΣΤΡΟΦΗ ΚΑΘΗΜΕΡΙΝΗ' in r ? r['ΕΠΙΣΤΡΟΦΗ ΚΑΘΗΜΕΡΙΝΗ'] : r['ΩΡΑ ΕΠΙΣΤΡΟΦΗΣ'];
    return {
      Onoma: txt(r['ΟΝΟΜΑΤΕΠΩΝΥΜΟ']), Vathmos: txt(r['ΒΑΘΜΟΣ']), Monada: txt(r['ΜΟΝΑΔΑ / ΔΙΜΟΙΡΙΑ']),
      WraEpist: wra(epKa), EpSav: wra(r['ΕΠΙΣΤΡΟΦΗ ΣΑΒΒΑΤΟ']), EpKyr: wra(r['ΕΠΙΣΤΡΟΦΗ ΚΥΡΙΑΚΗ']),
      ExKath: wra(r['ΕΞΟΔΟΣ ΚΑΘΗΜΕΡΙΝΗ']), ExSav: wra(r['ΕΞΟΔΟΣ ΣΑΒΒΑΤΟ']), ExKyr: wra(r['ΕΞΟΔΟΣ ΚΥΡΙΑΚΗ']),
      Paratir: txt(r['ΠΑΡΑΤΗΡΗΣΕΙΣ']), Topos: txt(r['ΤΟΠΟΣ ΑΔΕΙΑΣ']), ExMetraei: up(txt(r['ΕΞ ΜΕΤΡΑΕΙ ΩΣ'])),
      Kinito: kinito(r['ΚΙΝΗΤΟ']),
    };
  });
}
function parseSte(rows) {
  return rows.filter(r => txt(r['ΟΝΟΜΑΤΕΠΩΝΥΜΟ'])).map(r => {
    const on = txt(r['ΟΝΟΜΑΤΕΠΩΝΥΜΟ']), yp = txt(r['ΟΝΟΜΑ ΣΤΗΝ ΥΠΟΓΡΑΦΗ']);
    return { Onoma: on, Vathmos: txt(r['ΒΑΘΜΟΣ']), Thesi: txt(r['ΘΕΣΗ / ΚΑΘΗΚΟΝΤΑ']), Paratir: txt(r['ΠΑΡΑΤΗΡΗΣΕΙΣ']),
      OnomaYp: onomaYp(on, yp), VathmosYp: txt(r['ΒΑΘΜΟΣ ΣΤΗΝ ΥΠΟΓΡΑΦΗ']) || vathmosYp(txt(r['ΒΑΘΜΟΣ'])), ExeiTonous: !!yp, Kinito: kinito(r['ΚΙΝΗΤΟ']) };
  });
}

// ------------------------------------------------------------------ Η ΜΗΧΑΝΗ
// data = data.json, edits = { "ym|o|ΟΝΟΜΑ|d": κωδικός, "ym|oe|ΟΝΟΜΑ": επιστροφή, "ym|s|ΚΩΔ|d": όνομα }
function Engine(data, edits) {
  this.data = data;
  this.edits = edits || {};
  this.ryth = data.ryth || {};
  this.ypiresies = parseYp(data.yp || []);
  this.oplites = parseOpl(data.opl || []);
  this.stelexi = parseSte(data.ste || []);
  this.KAT = {}; for (const y of this.ypiresies) if (!(y.Kodikos in this.KAT)) this.KAT[y.Kodikos] = y;
  this.OPL = {}; for (const x of this.oplites) this.OPL[up(x.Onoma)] = x;
  this.STE = {}; for (const x of this.stelexi) this.STE[up(x.Onoma)] = x;
  this.duties = this.ypiresies.filter(y => y.Poios === 'ΣΤΕΛΕΧΟΣ').slice()
    .sort((a, b) => a.Seira - b.Seira || a.Vardia - b.Vardia || a.Kodikos.localeCompare(b.Kodikos, 'el'));
  this.kodOpl = [...new Set(this.ypiresies.filter(y => y.Poios === 'ΟΠΛΙΤΗΣ').map(y => y.Kodikos))];
  this._cache = {};
}
const P = Engine.prototype;
P.rythmisi = function (key, def) {
  const v = this.ryth[up(key)];
  if (v != null && String(v).trim()) return v;
  return def;
};
P.rythmisiWra = function (key, def) { let v = wra(this.rythmisi(key, null)); if (v == null) v = wra(def); return v; };
P.ymKey = (y, m) => y + '-' + pad2(m);
P.monthsAvailable = function () { return Object.keys(this.data.months || {}).sort(); };

// Οι οπλίτες ενός μήνα (το tab του σεντονιού): όπως είναι στο σεντόνι, και
// στο τέλος όσοι της ΔΥΝΑΜΗΣ λείπουν (όπως το Update-SentoniOpliton). Αν ο
// μήνας δεν έχει tab, φτιάχνεται από τον προηγούμενο, με άδειο πλέγμα.
P.oplMina = function (y, m) {
  const key = this.ymKey(y, m);
  const ck = 'o' + key; if (this._cache[ck]) return this._cache[ck];
  const months = this.data.months || {};
  let base = months[key] && months[key].opl;
  let rows;
  if (base) rows = base.map(r => ({ on: r.on, d: r.d.slice(), ep: r.ep }));
  else {
    const prev = Object.keys(months).filter(k => k < key && months[k].opl).sort().pop();
    rows = prev ? months[prev].opl.map(r => ({ on: r.on, d: [], ep: '' })) : [];
  }
  const have = new Set(rows.map(r => up(r.on)));
  for (const o of this.oplites) if (!have.has(up(o.Onoma))) { rows.push({ on: o.Onoma, d: [], ep: '' }); have.add(up(o.Onoma)); }
  // οι αλλαγές του κινητού
  const nmer = daysIn(y, m);
  for (const r of rows) {
    const N = up(r.on);
    for (let d = 1; d <= nmer; d++) {
      const k = key + '|o|' + N + '|' + d;
      if (k in this.edits) r.d[d - 1] = this.edits[k];
    }
    const ke = key + '|oe|' + N;
    if (ke in this.edits) r.ep = this.edits[ke];
    for (let d = 0; d < nmer; d++) if (r.d[d] == null) r.d[d] = '';
  }
  this._cache[ck] = rows;
  return rows;
};
P.exeiMina = function (y, m) {
  const key = this.ymKey(y, m), mm = (this.data.months || {})[key];
  if (mm && mm.opl) return true;
  // μήνας που δεν υπάρχει στο laptop αλλά γράφτηκε από το κινητό
  for (const k in this.edits) if (k.startsWith(key + '|o')) return true;
  return false;
};
// Οι υπηρεσίες στελεχών ενός μήνα: ΚΩΔΙΚΟΣ -> [31 ονόματα] (+ #ΔΙΟΙΚΗΤΗΣ, #ΑΧΙΑΣ, #ΦΡΑΣΗ)
P.steMina = function (y, m) {
  const key = this.ymKey(y, m);
  const ck = 's' + key; if (this._cache[ck]) return this._cache[ck];
  const base = ((this.data.months || {})[key] || {}).ste || {};
  const out = {};
  const kods = new Set([...this.duties.map(x => x.Kodikos), '#ΔΙΟΙΚΗΤΗΣ', '#ΑΧΙΑΣ', '#ΦΡΑΣΗ', ...Object.keys(base)]);
  const nmer = daysIn(y, m);
  for (const k of kods) {
    const arr = (base[k] || []).slice();
    for (let d = 1; d <= nmer; d++) {
      const ek = key + '|s|' + k + '|' + d;
      if (ek in this.edits) arr[d - 1] = this.edits[ek];
      if (arr[d - 1] == null) arr[d - 1] = '';
    }
    out[k] = arr;
  }
  this._cache[ck] = out;
  return out;
};

// Τι είχε ο καθένας την τελευταία μέρα του προηγούμενου μήνα (Get-OuraProigoumenou)
P.ouraProigoumenou = function (y, m) {
  let pm = m - 1, py = y; if (pm < 1) { pm = 12; py--; }
  const h = {};
  if (!this.exeiMina(py, pm)) return h;
  const nmer = daysIn(py, pm);
  for (const r of this.oplMina(py, pm)) { const v = String(r.d[nmer - 1] || '').trim(); if (v) h[up(r.on)] = up(v); }
  return h;
};
P.arxiProigoumenou = function (y, m, onoma, kod) {
  let pm = m - 1, py = y; if (pm < 1) { pm = 12; py--; }
  if (!this.exeiMina(py, pm)) return null;
  const nmer = daysIn(py, pm);
  const row = this.oplMina(py, pm).find(r => up(r.on) === up(onoma));
  if (!row) return null;
  let d = nmer;
  if (kodikos(row.d[d - 1]) !== kod) return null;
  while (d > 1) { if (kodikos(row.d[d - 2]) !== kod) break; d--; }
  if (d === 1) { const pr = this.arxiProigoumenou(py, pm, onoma, kod); if (pr) return pr; }
  return mkDate(py, pm, d);
};
P.testKodAdeias = function (v) {
  const k = up(v); if (!k) return false;
  return !!(this.KAT[k] && this.KAT[k].Typos === 'ΑΔΕΙΑ');
};
P.kinitoOnomatos = function (on) {
  if (!on) return ''; const k = up(on);
  if (this.STE[k] && this.STE[k].Kinito) return this.STE[k].Kinito;
  if (this.OPL[k] && this.OPL[k].Kinito) return this.OPL[k].Kinito;
  return '';
};
P.wraEpistrofis = function (st, dEp) {
  const dw = dEp.getDay();
  const EP_SAV = this.rythmisiWra('ΕΠΙΣΤΡΟΦΗ - ΣΑΒΒΑΤΟ', '07:30'), EP_KYR = this.rythmisiWra('ΕΠΙΣΤΡΟΦΗ - ΚΥΡΙΑΚΗ', '07:30');
  if (dw === 6) { if (st && st.EpSav != null) return st.EpSav; if (EP_SAV != null) return EP_SAV; }
  else if (dw === 0) { if (st && st.EpKyr != null) return st.EpKyr; if (EP_KYR != null) return EP_KYR; }
  if (st && st.WraEpist != null) return st.WraEpist;
  return wra('07:30');
};
P.wraExodou = function (st, dt) {
  const dow = dt.getDay();
  let w = null;
  if (st) w = dow === 6 ? st.ExSav : dow === 0 ? st.ExKyr : st.ExKath;
  if (w == null) w = dow === 6 ? this.rythmisiWra('ΕΞΟΔΟΣ 24ΩΡΗΣ - ΣΑΒΒΑΤΟ', '12:00')
                 : dow === 0 ? this.rythmisiWra('ΕΞΟΔΟΣ 24ΩΡΗΣ - ΚΥΡΙΑΚΗ', '10:00')
                 : this.rythmisiWra('ΕΞΟΔΟΣ 24ΩΡΗΣ - ΚΑΘΗΜΕΡΙΝΗ', '15:00');
  return w;
};
P.dioikitisXrewn = function () {
  if ('ΚΑΘΗΚΟΝΤΑ ΔΙΟΙΚΗΤΗ' in this.ryth) return String(this.rythmisi('ΚΑΘΗΚΟΝΤΑ ΔΙΟΙΚΗΤΗ', ''));
  return String(this.rythmisi('ΔΙΟΙΚΗΤΗΣ', ''));
};
P.dioikitisMonimos = function () {
  const mon = 'ΚΑΘΗΚΟΝΤΑ ΔΙΟΙΚΗΤΗ' in this.ryth ? String(this.rythmisi('ΔΙΟΙΚΗΤΗΣ', '')) : String(this.rythmisi('ΜΟΝΙΜΟΣ ΔΙΟΙΚΗΤΗΣ', ''));
  if (mon.trim()) return mon.trim();
  for (const s of this.stelexi) if (/(^|[\s/])ΔΙΟΙΚΗΤΗΣ($|[\s/])/.test(up(s.Thesi))) return s.Onoma;
  return this.dioikitisXrewn();
};
P.ypografon = function (onoma) {
  if (!onoma) return { on: '', v: '', tonoi: true };
  const s = this.STE[up(onoma)];
  if (s) return { on: s.OnomaYp, v: s.VathmosYp, tonoi: s.ExeiTonous, Onoma: s.Onoma };
  return { on: onomaYp(onoma, ''), v: '', tonoi: true };
};
P.simCtx = function () {
  return {
    Monada: String(this.rythmisi('ΜΟΝΑΔΑ', 'ΛΟΧΟΣ ΜΗΧΑΝΙΚΟΥ')),
    Grafeio: String(this.rythmisi('ΣΗΜΕΙΩΜΑΤΑ - ΓΡΑΦΕΙΟ', '1ο ΓΡΑΦΕΙΟ')),
    Stratopedo: String(this.rythmisi('ΣΗΜΕΙΩΜΑΤΑ - ΣΤΡΑΤΟΠΕΔΟ', TELEIES)),
    Topos: String(this.rythmisi('ΣΗΜΕΙΩΜΑΤΑ - ΤΟΠΟΣ ΥΠΟΓΡΑΦΗΣ', '')),
    Proorismos: String(this.rythmisi('ΥΠΗΡΕΣΙΑΚΟ - ΠΡΟΟΡΙΣΜΟΣ', TELEIES)),
    Frasi: String(this.rythmisi('ΦΡΑΣΗ ΑΝΑΠΛΗΡΩΤΗ', '(Για τον απουσιάζοντα Διοικητή)')),
  };
};

// Μία μέρα: ό,τι μαζεύει ο βρόχος του ΔΗΜΙΟΥΡΓΙΑ.ps1 για το φύλλο της
P.mera = function (y, m, d, warn) {
  warn = warn || { agnwstoi: {}, anoixtes: [], synexeia: [], xorisTonous: {} };
  const NMER = daysIn(y, m);
  const dt = mkDate(y, m, d), dow = dt.getDay();
  const SO = this.oplMina(y, m), SS = this.steMina(y, m);
  const KAT = this.KAT, self = this;
  const kefalida = [], tomeis = [], tomIndex = {}, ypSim = [], ex24 = [], adeies = [], apospas = [], thalam = [], elef = [], loipes = [];
  let nFrour = 0, nDianykt = 0, nApont = 0;
  const simAd = [], simEx = [], simYp = [];
  const OURA = this.ouraProigoumenou(y, m);

  function getTomeas(en, seira) {
    if (en in tomIndex) { const t = tomIndex[en]; if (seira > 0 && (t.Seira <= 0 || seira < t.Seira)) t.Seira = seira; return t; }
    const t = { Enotita: en, Seira: seira, Rows: [] }; tomIndex[en] = t; tomeis.push(t); return t;
  }
  function addExodouxo(yp, vathmos, onoma, st) {
    let wStart = null, wEnd = null;
    const dia = diastima(yp.Wres);
    if (dia) { wStart = dia.Apo; wEnd = dia.Eos; } else wStart = wra(yp.Wres);
    if (wStart == null) wStart = self.wraExodou(st, dt);
    let we = wEnd; if (we == null) we = self.wraEpistrofis(st, addDays(dt, 1));
    ex24.push({ Vathmos: vathmos, Onoma: onoma, Apo: stigmi(dt, wStart), Eos: stigmi(addDays(dt, 1), we), Paratir: yp.Paratir });
    if (st && st.ExMetraei === 'ΕΞΟΔΟΣ') return;
    if (!yp.EidosAdeias) return;
    simEx.push({ Eidos: 'ΕΞΟΔΟΣ', Vathmos: vathmos, Onoma: onoma, Topos: st ? st.Topos : '', Titlos: yp.EidosAdeias, Hmera: dt,
      Apo: dt, WraApo: wStart, Eos: addDays(dt, 1), WraEpist: we });
  }
  function addYpiresiako(yp, vathmos, onoma) {
    let apo = '', eos = '';
    if (yp.WresYp) { apo = stigmi(dt, yp.WresYp.Apo); eos = stigmi(dt, yp.WresYp.Eos); }
    ypSim.push({ Vathmos: vathmos, Onoma: onoma, Apo: apo, Eos: eos, Paratir: yp.Thesi });
    simYp.push({ Eidos: 'ΥΠΗΡΕΣΙΑΚΟ', Vathmos: vathmos, Onoma: onoma, Hmera: dt, Wres: yp.WresYp });
  }
  function sera(row, kod) {
    let apo = d, eos = d;
    while (apo > 1) { const v = row.d[apo - 2]; if (!String(v || '').trim()) break; if (kodikos(v) !== kod) break; apo--; }
    while (eos < NMER) { const v = row.d[eos]; if (!String(v || '').trim()) break; if (kodikos(v) !== kod) break; eos++; }
    return { Apo: apo, Eos: eos };
  }

  // --- οπλίτες
  for (const row of SO) {
    const onoma = row.on; if (!onoma) continue;
    const raw = row.d[d - 1]; if (raw == null || !String(raw).trim()) continue;
    const kod = kodikos(raw); if (!kod) continue;
    const st = this.OPL[up(onoma)] || null;
    const vathmos = st ? st.Vathmos : '';
    const yp = KAT[kod];
    if (!yp) {
      warn.agnwstoi[kod] = true;
      loipes.push({ Seira: 900, Vardia: 900, Thesi: kod, Wres: '', Vathmos: vathmos, Onoma: onoma, Paratir: 'εκτός καταλόγου' });
      nFrour++; continue;
    }
    if (yp.Metraei === 'ΦΡΟΥΡΑ') nFrour++; else if (yp.Metraei === 'ΔΙΑΝΥΚΤΕΡΕΥΣΗ') nDianykt++; else if (yp.Metraei === 'ΑΠΩΝ') nApont++;
    if (yp.Thalamos) {
      let yEt = yp.Thesi;
      if (yp.Enotita && yp.Enotita !== 'ΚΕΦΑΛΙΔΑ' && yp.Enotita !== yp.Thesi) yEt = yp.Enotita + ' - ' + yp.Thesi;
      if (!yEt) yEt = yp.Kodikos;
      thalam.push({ Vathmos: vathmos, Onoma: onoma, Ypiresia: yEt, Pou: yp.ThalamosPou });
    }
    if (yp.Typos === 'ΥΠΗΡΕΣΙΑ' && yp.Metraei === 'ΔΙΑΝΥΚΤΕΡΕΥΣΗ' && !yp.Thalamos) addExodouxo(yp, vathmos, onoma, st);
    if (yp.ExeiYp && (yp.Typos === 'ΥΠΗΡΕΣΙΑ' || yp.Typos === 'ΚΕΦΑΛΙΔΑ')) addYpiresiako(yp, vathmos, onoma);

    if (yp.Typos === 'ΕΞΟΔΟΣ') addExodouxo(yp, vathmos, onoma, st);
    else if (yp.Typos === 'ΥΠΗΡΕΣΙΑΚΟ') addYpiresiako(yp, vathmos, onoma);
    else if (yp.Typos === 'ΑΔΕΙΑ') {
      let apo = d, eos = d;
      while (apo > 1 && this.testKodAdeias(row.d[apo - 2])) apo--;
      while (eos < NMER && this.testKodAdeias(row.d[eos])) eos++;
      const kodikoi = []; for (let x = apo; x <= eos; x++) { const k = up(row.d[x - 1]); if (!kodikoi.includes(k)) kodikoi.push(k); }
      const dA = mkDate(y, m, apo);
      let dEpist = addDays(mkDate(y, m, eos), 1);
      let anoixti = false;
      if (eos === NMER) {
        const telos = mkDate(y, m, NMER);
        const ep = hmerominia(row.ep, telos);
        if (ep && dayNum(ep) > dayNum(telos)) dEpist = ep; else anoixti = true;
      }
      const we = this.wraEpistrofis(st, dEpist);
      const nMeres = dayNum(dEpist) - dayNum(dA);
      const eidi = []; for (const k of kodikoi) { const e = KAT[k] && KAT[k].EidosAdeias; if (e && !eidi.includes(e)) eidi.push(e); }
      let eosLista = '', parLista = '';
      if (!anoixti) { eosLista = stigmi(dEpist, we); parLista = nMeres + ' ' + (nMeres === 1 ? 'ημέρα' : 'ημέρες'); }
      const synexeia = apo === 1 && (up(onoma) in OURA) && this.testKodAdeias(OURA[up(onoma)]);
      let wApo = null;
      if (!synexeia) wApo = this.wraExodou(st, dA);
      // άδεια που ξεκίνησε τον προηγούμενο μήνα: στη λίστα η πραγματική αρχή της και όλες οι μέρες της
      let dArxi = dA;
      if (synexeia) { const pr = this.arxiProigoumenou(y, m, onoma, up(OURA[up(onoma)])); if (pr) dArxi = pr; }
      if (!anoixti && dArxi !== dA) { const nn = dayNum(dEpist) - dayNum(dArxi); parLista = nn + ' ' + (nn === 1 ? 'ημέρα' : 'ημέρες'); }
      adeies.push({ Vathmos: vathmos, Onoma: onoma, Apo: synexeia ? fmtD(dArxi) : stigmi(dA, wApo), Eos: eosLista, Paratir: parLista });
      if (apo === d) {
        if (synexeia) warn.synexeia.push(onoma + ' (άδεια από τον προηγούμενο μήνα)');
        else {
          if (anoixti) warn.anoixtes.push(onoma + '  (από ' + pad2(dA.getDate()) + '/' + pad2(dA.getMonth() + 1) + ')');
          simAd.push({ Eidos: 'ΑΔΕΙΑ', Vathmos: vathmos, Onoma: onoma, Topos: st ? st.Topos : '', Titlos: eidi.join(' & '), Hmera: dt,
            Apo: dA, Eos: dEpist, WraEpist: we, Meres: nMeres, Anoixti: anoixti });
        }
      }
    }
    else if (yp.Typos === 'ΑΠΟΣΠΑΣΗ') {
      const s = sera(row, kod);
      apospas.push({ Vathmos: vathmos, Onoma: onoma, Monada: yp.Paratir || yp.Kodikos, Liksi: fmtD(mkDate(y, m, s.Eos)) });
    }
    else if (yp.Typos === 'ΕΛΕΥΘΕΡΟΣ') elef.push({ Vathmos: vathmos, Onoma: onoma, Paratir: yp.Paratir });
    else if (yp.Typos === 'ΚΕΦΑΛΙΔΑ') kefalida.push({ Seira: yp.Seira, Vardia: yp.Vardia, Thesi: yp.Thesi, Wres: yp.Wres, Vathmos: vathmos, Onoma: onoma });
    else {
      const en = yp.Enotita || 'ΛΟΙΠΕΣ ΥΠΗΡΕΣΙΕΣ';
      const t = getTomeas(en, yp.Seira);
      let xApo = '', xEos = '';
      if (yp.Metraei === 'ΑΠΩΝ') {
        const sx = sera(row, kod);
        let dApo = mkDate(y, m, sx.Apo);
        if (sx.Apo === 1) { const pr = this.arxiProigoumenou(y, m, onoma, kod); if (pr) dApo = pr; }
        let dEos = mkDate(y, m, sx.Eos), anoix = false;
        if (sx.Eos === NMER) {
          const telos = mkDate(y, m, NMER);
          const ep = hmerominia(row.ep, telos);
          if (ep && dayNum(ep) > dayNum(telos)) dEos = ep; else anoix = true;
        }
        xApo = fmtD(dApo);
        if (anoix) { xEos = TELEIES; warn.anoixtes.push(onoma + '  (' + en + ', από ' + pad2(dApo.getDate()) + '/' + pad2(dApo.getMonth() + 1) + ')'); }
        else xEos = fmtD(dEos);
      }
      t.Rows.push({ Seira: yp.Seira, Vardia: yp.Vardia, Thesi: yp.Thesi, Wres: yp.Wres, Apo: xApo, Eos: xEos, Vathmos: vathmos, Onoma: onoma, Paratir: yp.Paratir });
    }
  }

  // --- στελέχη
  for (const yp of this.duties) {
    const raw = (SS[yp.Kodikos] || [])[d - 1];
    const onoma = String(raw == null ? '' : raw).trim(); if (!onoma) continue;
    if (/^\d/.test(onoma)) continue;
    const vathmos = this.STE[up(onoma)] ? this.STE[up(onoma)].Vathmos : '';
    if (yp.ExeiYp && (yp.Typos === 'ΥΠΗΡΕΣΙΑ' || yp.Typos === 'ΚΕΦΑΛΙΔΑ')) addYpiresiako(yp, vathmos, onoma);
    let et = yp.Thesi;
    if (yp.Enotita && yp.Enotita !== 'ΚΕΦΑΛΙΔΑ' && yp.Enotita !== yp.Thesi) et = et ? yp.Enotita + ' - ' + et : yp.Enotita;
    if (!et) et = yp.Kodikos;
    if (yp.Metraei === 'ΑΠΩΝ') {
      const en = yp.Enotita || 'ΑΠΟΝΤΕΣ';
      const t = getTomeas(en, yp.Seira);
      const arr = SS[yp.Kodikos] || []; const N = up(onoma);
      let apo = d, eos = d;
      while (apo > 1 && up(arr[apo - 2]) === N && String(arr[apo - 2] || '').trim()) apo--;
      while (eos < NMER && up(arr[eos]) === N && String(arr[eos] || '').trim()) eos++;
      t.Rows.push({ Seira: yp.Seira, Vardia: yp.Vardia, Thesi: yp.Thesi, Wres: yp.Wres,
        Apo: fmtD(mkDate(y, m, apo)), Eos: fmtD(mkDate(y, m, eos)), Vathmos: vathmos, Onoma: onoma, Paratir: yp.Paratir });
    } else kefalida.push({ Seira: yp.Seira, Vardia: yp.Vardia, Thesi: et, Wres: yp.Wres, Vathmos: vathmos, Onoma: onoma });
  }
  if (loipes.length) { const t = getTomeas('ΛΟΙΠΕΣ ΥΠΗΡΕΣΙΕΣ', 900); for (const l of loipes) t.Rows.push(l); }

  // --- υπογραφές
  const cell = k => String((SS[k] || [])[d - 1] || '').trim();
  let dkt = cell('#ΔΙΟΙΚΗΤΗΣ'), ax = cell('#ΑΧΙΑΣ');
  const DKT_DEF = this.dioikitisXrewn(), DKT_MON = this.dioikitisMonimos();
  if (!dkt) dkt = DKT_DEF;
  let anapl = !!(dkt && DKT_MON && up(dkt) !== up(DKT_MON));
  const frOv = up(cell('#ΦΡΑΣΗ'));
  if (frOv === 'ΝΑΙ') anapl = true; else if (frOv === 'ΟΧΙ') anapl = false;
  if (!ax) ax = String(this.rythmisi('ΑΧΙΑΣ ΛΟΧΟΥ', ''));
  const dk = this.ypografon(dkt), axy = this.ypografon(ax);
  if (dkt && !dk.tonoi && dk.Onoma) warn.xorisTonous[dk.Onoma] = true;
  if (ax && !axy.tonoi && axy.Onoma) warn.xorisTonous[axy.Onoma] = true;

  const stable = (arr, cmp) => arr.map((x, i) => [x, i]).sort((a, b) => cmp(a[0], b[0]) || a[1] - b[1]).map(x => x[0]);
  const kefS = stable(kefalida, (a, b) => a.Seira - b.Seira || a.Vardia - b.Vardia);
  const tomS = stable(tomeis, (a, b) => a.Seira - b.Seira || a.Enotita.localeCompare(b.Enotita, 'el', { sensitivity: 'accent' }));
  for (const t of tomS) t.Rows = stable(t.Rows, (a, b) => a.Vardia - b.Vardia || a.Seira - b.Seira);

  const sim = [];
  for (const l of [simAd, simEx, simYp]) for (const x of l) { x.Dkt = dk.on; x.DktV = dk.v; x.Anapl = anapl; sim.push(x); }

  let topYp = hmerSynt(hmerYpografis(dt));
  const ctx = this.simCtx();
  if (ctx.Topos) topYp = ctx.Topos + ', ' + topYp;

  return {
    d, dt, mera: mera(dt),
    titlos: mera(dt) + '  ' + pad2(d) + ' ' + MHNES_GEN[m - 1] + ' ' + y,
    monada: String(this.rythmisi('ΜΟΝΑΔΑ', 'ΛΟΧΟΣ ΜΗΧΑΝΙΚΟΥ')),
    titlosEggrafou: String(this.rythmisi('ΤΙΤΛΟΣ', 'ΚΑΤΑΣΤΑΣΗ ΥΠΗΡΕΣΙΩΝ')),
    kefalida: kefS.map(k => Object.assign({}, k, { Kinito: this.kinitoOnomatos(k.Onoma) })),
    counters: [['ΔΥΝΑΜΗ ΟΠΛΙΤΩΝ', this.oplites.length, 2, 3], ['ΦΡΟΥΡΑ', nFrour, 4, 4], ['ΔΙΑΝΥΚΤΕΡΕΥΣΗ', nDianykt, 5, 6], ['ΑΠΟΝΤΕΣ', nApont, 7, 7], ['ΘΑΛΑΜΙΖΟΜΕΝΟΙ', thalam.length, 8, 8]],
    tomeis: tomS,
    thalam: thalam.map(x => Object.assign({}, x, { Kinito: this.kinitoOnomatos(x.Onoma) })),
    ypSim, ex24: ex24.map(x => Object.assign({}, x, { Kinito: this.kinitoOnomatos(x.Onoma) })),
    adeies: adeies.map(x => Object.assign({}, x, { Kinito: this.kinitoOnomatos(x.Onoma) })),
    apospas, elef,
    ypografi: { topos: topYp, dkt: dk.on, dktV: dk.v, ax: axy.on, axV: axy.v, anapl, frasi: ctx.Frasi },
    sim,
    metra: { nFrour, nDianykt, nApont, nThalam: thalam.length },
  };
};

// Πολλές μέρες μαζί: ό,τι βγάζει ένα τρέξιμο του ΦΤΙΑΞΕ ΠΡΟΓΡΑΜΜΑΤΑ.bat
P.trexe = function (y, m, days) {
  const warn = { agnwstoi: {}, anoixtes: [], synexeia: [], xorisTonous: {} };
  const meres = days.map(d => this.mera(y, m, d, warn));
  const sim = []; for (const x of meres) for (const s of x.sim) sim.push(s);
  const perigrafi = formatImeres(days);
  return {
    meres, sim, warn, ctx: this.simCtx(),
    onomaProg: 'ΥΠΗΡΕΣΙΕΣ ' + perigrafi + ' ' + MHNES_GEN[m - 1] + ' ' + y,
    onomaSim: 'ΑΔΕΙΟΧΑΡΤΑ-ΥΠΗΡΕΣΙΑΚΑ ' + perigrafi + ' ' + MHNES_GEN[m - 1] + ' ' + y,
  };
};

const api = { Engine, MHNES_GEN, MHNES_ON, MHNES_SYNT, MERES_GR, MERES_MIKRA, TELEIES,
  txt, up, kodikos, wra, diastima, fmtWra, fmtD, stigmi, hmerLexi, hmerSynt, hmerYpografis, meresLexi, aitiatiki,
  imeresApoKeimeno, formatImeres, daysIn, mkDate, addDays, pad2, vathmosYp, onomaYp };
if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.LMX = api;
})(typeof window !== 'undefined' ? window : globalThis);
