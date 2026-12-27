// render.js - στήνει τις σελίδες (πρόγραμμα, σημειώματα, οπλισμός) όπως τις
// στήνει το Excel του ΛΜΧ3, σε μια λίστα από "κινήσεις" (κείμενο, γραμμή,
// γέμισμα) σε points Α4. Η ίδια λίστα ζωγραφίζεται στο PDF (jsPDF) και σε
// canvas για την προεπισκόπηση.
(function (root) {
'use strict';
const L = root.LMX;
const PW = 595.28, PH = 841.89;
const JSPDF = ['lib/jspdf.umd.min.js'];   // ΛΜΧ4: τοπικά, χωρίς ίντερνετ
const VFS = ['lib/vfs_fonts.js'];
const FONTFILES = { R: 'Roboto-Regular.ttf', B: 'Roboto-Medium.ttf', I: 'Roboto-Italic.ttf', BI: 'Roboto-MediumItalic.ttf' };
const HS_CALIBRI = 0.88;   // η Roboto είναι πιο φαρδιά από την Calibri: στενεύει οριζόντια
const THIN = { w: 0.6, c: '#969696' }, MED = { w: 1.5, c: '#606060' }, MEDGRAY = { w: 1.5, c: '#969696' };

let B64 = null, mdoc = null;

function loadScript(srcs) {
  return srcs.reduce((p, src) => p.catch(() => new Promise((res, rej) => {
    const s = document.createElement('script'); s.src = src; s.async = true;
    s.onload = () => res(); s.onerror = () => { s.remove(); rej(new Error('Δεν φορτώθηκε: ' + src)); };
    document.head.appendChild(s);
  })), Promise.reject());
}
function b64buf(b64) { const bin = atob(b64); const u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); return u.buffer; }

async function init() {
  if (B64) return;
  if (!(root.jspdf && root.jspdf.jsPDF)) await loadScript(JSPDF);
  const pm = root.pdfMake = root.pdfMake || {};
  if (!pm.addVirtualFileSystem) pm.addVirtualFileSystem = v => { pm.vfs = Object.assign(pm.vfs || {}, v); };
  if (!(pm.vfs && pm.vfs[FONTFILES.R])) await loadScript(VFS);
  // τα έντονα: η Roboto Bold (bold.js, αρχείο της σελίδας) - η Medium του pdfmake είναι πολύ αχνή
  if (!root.LMX_BOLD) await loadScript(['bold.js']);
  const vfs = pm.vfs || {};
  const b = {};
  for (const k in FONTFILES) { b[k] = vfs[FONTFILES[k]]; if (!b[k]) throw new Error('Λείπει η γραμματοσειρά ' + FONTFILES[k]); }
  if (root.LMX_BOLD) b.B = root.LMX_BOLD;
  B64 = b;
  mdoc = newDoc();
  if (root.FontFace && document.fonts) {
    for (const k in B64) { try { const ff = new FontFace('LMX' + k, b64buf(B64[k])); await ff.load(); document.fonts.add(ff); } catch (e) { /* η προεπισκόπηση θα βγει με άλλη γραμματοσειρά */ } }
  }
}
function newDoc() {
  const d = new root.jspdf.jsPDF({ unit: 'pt', format: 'a4', orientation: 'portrait', compress: true });
  for (const k in B64) { d.addFileToVFS('lmx' + k + '.ttf', B64[k]); d.addFont('lmx' + k + '.ttf', 'LMX' + k, 'normal'); }
  return d;
}
function fkey(b, i) { return b && i ? 'BI' : b ? 'B' : i ? 'I' : 'R'; }
function tw(s, f, sz) { if (!s) return 0; mdoc.setFont('LMX' + f, 'normal'); return mdoc.getStringUnitWidth(s) * sz; }

// ============================================================ ΦΥΛΛΟ (Excel)
function Sheet(colsPx, base, hs) {
  this.w = colsPx.map(p => p * 0.75);
  this.X = [0]; for (const w of this.w) this.X.push(this.X[this.X.length - 1] + w);
  this.base = base; this.hs = hs; this.rows = []; this.edges = new Map(); this.breaks = new Set(); this.bottoms = new Set();
}
Sheet.prototype.row = function (h) { this.rows.push({ h, cells: [], fills: [] }); return this.rows.length; };
Sheet.prototype.put = function (r, c1, c2, t, st) {
  const row = this.rows[r - 1]; st = st || {};
  row.cells.push(Object.assign({ c1, c2, t: t == null ? '' : String(t) }, st));
  if (st.fill) row.fills.push({ c1, c2, c: st.fill });
};
Sheet.prototype.fill = function (r, c1, c2, c) { this.rows[r - 1].fills.push({ c1, c2, c }); };
Sheet.prototype._edge = function (k, st) { const o = this.edges.get(k); if (!o || o.w <= st.w) this.edges.set(k, st); };
Sheet.prototype.borders = function (r1, c1, r2, c2, st) {
  st = st || THIN;
  for (let r = r1; r <= r2; r++) for (let c = c1; c <= c2; c++) {
    this._edge('h' + r + ',' + c, st); this._edge('h' + (r + 1) + ',' + c, st); this.bottoms.add((r + 1) + ',' + c);
    this._edge('v' + r + ',' + c, st); this._edge('v' + r + ',' + (c + 1), st);
  }
};
Sheet.prototype.box = function (r1, c1, r2, c2, st) {
  st = st || MED;
  for (let c = c1; c <= c2; c++) { this.edges.set('h' + r1 + ',' + c, st); this.edges.set('h' + (r2 + 1) + ',' + c, st); this.bottoms.add((r2 + 1) + ',' + c); }
  for (let r = r1; r <= r2; r++) { this.edges.set('v' + r + ',' + c1, st); this.edges.set('v' + r + ',' + (c2 + 1), st); }
};
Sheet.prototype.topEdge = function (r, c1, c2, st) { for (let c = c1; c <= c2; c++) this.edges.set('h' + r + ',' + c, st); };

// Γράφει ένα κελί: συρρίκνωση (ShrinkToFit), ξεχείλισμα σε κενά κελιά δεξιά, αλλιώς κόψιμο
function cellText(ops, sh, row, cell, x0, y0, s) {
  const X = sh.X, hs = sh.hs;
  const f = fkey(cell.b, cell.i);
  let sz = cell.sz || sh.base;
  const pad = 1.6;
  const x1 = X[cell.c1 - 1], x2 = X[cell.c2];
  // ΛΜΧ4: το κουτί του κελιού, για τις χειροκίνητες αλλαγές πάνω στο έντυπο
  const bx = { x1: x0 + x1 * s, x2: x0 + x2 * s, al: cell.al || 'L', y: y0 + (row.h / 2 + sz * 0.355) * s, f, sz: sz * s, hs, pad: pad * s, top: y0, bot: y0 + row.h * s };
  if (!cell.t) { ops.push({ t: 'S', bx }); return; }
  let avail = x2 - x1 - 2 * pad;
  let w = tw(cell.t, f, sz) * hs;
  const al = cell.al || 'L';
  let t = cell.t;
  if (cell.wrap) {
    // αναδίπλωση (κεφαλίδες οπλισμού): λέξεις σε γραμμές, κεντραρισμένες
    const words = t.split(/\s+/); const lines = []; let cur = '';
    for (const wd of words) { const tryS = cur ? cur + ' ' + wd : wd; if (cur && tw(tryS, f, sz) * hs > avail) { lines.push(cur); cur = wd; } else cur = tryS; }
    if (cur) lines.push(cur);
    const lh = sz * 1.18, top = (row.h - lines.length * lh) / 2;
    lines.forEach((ln, i) => {
      const lw = tw(ln, f, sz) * hs;
      const xx = al === 'C' ? x1 + (x2 - x1 - lw) / 2 : x1 + pad;
      const yb = y0 + (top + i * lh + sz * 0.93) * s;
      ops.push({ t: 'T', s: ln, x: x0 + xx * s, y: yb, f, sz: sz * s, hs, bx: Object.assign({}, bx, { y: yb, top: yb - sz * 0.9 * s, bot: yb + sz * 0.25 * s }) });
    });
    return;
  }
  if (w > avail) {
    if (cell.shrink) { sz *= avail / w; w = avail; }
    else {
      if (al === 'L' && cell.c1 === cell.c2 && row.occ) {
        let c = cell.c2 + 1; let ext = avail;
        while (c < sh.X.length && !row.occ[c] && ext < w) { ext += sh.w[c - 1]; c++; }
        avail = ext;
      }
      if (w > avail) {
        const k = Math.max(avail / w, 0.85); sz *= k; w *= k;
        while (w > avail && t.length > 1) { t = t.slice(0, -1); w = tw(t, f, sz) * hs; }
      }
    }
  }
  let x = al === 'C' ? x1 + (x2 - x1 - w) / 2 : al === 'R' ? x2 - pad - w : x1 + pad;
  const base = row.h / 2 + sz * 0.355;
  ops.push({ t: 'T', s: t, x: x0 + x * s, y: y0 + base * s, f, sz: sz * s, hs, bx });
}

// Σελίδες από ένα φύλλο: όπως το PageSetup (Α4, κεντραρισμένο οριζόντια)
function sheetPages(sh, opt) {
  const ML = 21.6, MT = opt.mt || 25.2;
  const prW = PW - 2 * ML, prH = PH - 2 * MT;
  const totW = sh.X[sh.X.length - 1];
  const totH = sh.rows.reduce((a, r) => a + r.h, 0);
  let z = Math.min(100, Math.floor(prW / totW * 100));
  if (opt.fitTall) z = Math.min(z, Math.floor(prH / totH * 100));
  z = Math.max(10, z);
  const s = z / 100;
  const x0 = ML + (prW - totW * s) / 2;
  // κατειλημμένα κελιά, για το ξεχείλισμα
  for (const row of sh.rows) { row.occ = []; for (const c of row.cells) if (c.t || c.c2 > c.c1) for (let k = c.c1; k <= c.c2; k++) row.occ[k] = true; }
  // χωρισμός σε σελίδες
  const pages = []; let cur = null, h = 0;
  sh.rows.forEach((row, i) => {
    const r = i + 1;
    if (!cur || sh.breaks.has(r) || (h + row.h) * s > prH + 0.01) { cur = { rows: [] }; pages.push(cur); h = 0; }
    cur.rows.push({ r, row, y: h }); h += row.h;
  });
  return pages.map(pg => {
    const ops = [];
    for (const { row, y } of pg.rows) for (const fl of row.fills) {
      ops.push({ t: 'R', x: x0 + sh.X[fl.c1 - 1] * s, y: MT + y * s, w: (sh.X[fl.c2] - sh.X[fl.c1 - 1]) * s, h: row.h * s, c: fl.c });
    }
    for (const { row, y } of pg.rows) for (const cell of row.cells) cellText(ops, sh, row, cell, x0, MT + y * s, s);
    // περιγράμματα (όχι μέσα σε συγχωνευμένα)
    const first = pg.rows[0].r, last = pg.rows[pg.rows.length - 1].r;
    const yOf = {}; for (const { r, y } of pg.rows) yOf[r] = y; yOf[last + 1] = yOf[last] + sh.rows[last - 1].h;
    for (const [k, st] of sh.edges) {
      const m = k.match(/^([hv])(\d+),(\d+)$/); const r = +m[2], c = +m[3];
      if (m[1] === 'h') {
        if (r < first || r > last + 1) continue;
        if (r === last + 1 && !sh.bottoms.has(r + ',' + c)) continue;   // η πάνω γραμμή της επόμενης σελίδας
        const yy = MT + yOf[r] * s;
        ops.push({ t: 'L', x1: x0 + sh.X[c - 1] * s, y1: yy, x2: x0 + sh.X[c] * s, y2: yy, w: st.w, c: st.c });
      } else {
        if (r < first || r > last) continue;
        const row = sh.rows[r - 1];
        if (row.cells.some(cl => cl.c1 < c && c <= cl.c2)) continue;
        const xx = x0 + sh.X[c - 1] * s;
        ops.push({ t: 'L', x1: xx, y1: MT + yOf[r] * s, x2: xx, y2: MT + (yOf[r] + row.h) * s, w: st.w, c: st.c });
      }
    }
    return { ops, zoom: z };
  });
}

// ======================================================== ΠΡΟΓΡΑΜΜΑ ΗΜΕΡΑΣ
const C_SEC = '#CFCFCF', C_HDR = '#D9D9D9', C_SOFT = '#F2F2F2';
function programPage(m) {
  // ΣΤΗΛΕΣ: 1.5, 8, 20, 30, 16, 18, 18, 22 χαρακτήρες / 1.2 -> pixel
  const sh = new Sheet([14, 52, 122, 180, 98, 110, 110, 133], 11, HS_CALIBRI);
  let r;
  r = sh.row(19.5); sh.put(r, 2, 8, m.monada, { b: 1, sz: 15, al: 'C' });
  r = sh.row(23.25); sh.put(r, 2, 8, m.titlosEggrafou, { b: 1, sz: 18, al: 'C' });
  r = sh.row(18.75); sh.put(r, 2, 8, m.titlos, { b: 1, sz: 14, al: 'C', fill: C_SOFT }); sh.box(r, 2, r, 8);
  sh.row(15);
  if (m.kefalida.length) {
    const top = sh.rows.length + 1;
    for (const k of m.kefalida) {
      r = sh.row(20);
      sh.put(r, 2, 3, k.Thesi, { b: 1, shrink: 1 });
      sh.put(r, 4, 4, k.Wres, { al: 'C', sz: 10, shrink: 1 });
      sh.put(r, 5, 5, k.Vathmos, { al: 'C', shrink: 1 });
      sh.put(r, 6, 7, k.Onoma);
      sh.put(r, 8, 8, k.Kinito, { al: 'C' });
    }
    sh.borders(top, 2, r, 8); sh.row(15);
  }
  const rh = sh.row(15), rv = sh.row(18.75);
  sh.fill(rh, 2, 8, C_SEC);
  for (const [lab, val, c1, c2] of m.counters) {
    sh.put(rh, c1, c2, lab, { b: 1, sz: 10, al: 'C', shrink: 1 });
    sh.put(rv, c1, c2, String(val), { b: 1, sz: 14, al: 'C' });
  }
  sh.borders(rh, 2, rv, 8); sh.row(15);
  for (const t of m.tomeis) {
    r = sh.row(15); sh.put(r, 2, 8, t.Enotita, { b: 1, fill: C_SEC }); sh.borders(r, 2, r, 8);
    const ex = k => t.Rows.some(x => String(x[k] || ''));
    const H = { b: 1, sz: 10, al: 'C' };
    r = sh.row(15); sh.fill(r, 2, 8, C_HDR);
    if (ex('Apo')) { sh.put(r, 3, 3, 'ΑΠΟ', H); sh.put(r, 4, 4, 'ΕΩΣ', H); }
    else { if (ex('Thesi')) sh.put(r, 2, 2, 'ΘΕΣΗ', H); if (ex('Wres')) sh.put(r, 3, 4, 'ΩΡΕΣ ΥΠΗΡΕΣΙΑΣ', H); }
    sh.put(r, 5, 5, 'ΒΑΘΜΟΣ', H); sh.put(r, 6, 7, 'ΟΝΟΜΑΤΕΠΩΝΥΜΟ', H);
    if (ex('Paratir')) sh.put(r, 8, 8, 'ΠΑΡΑΤΗΡΗΣΕΙΣ', H);
    sh.borders(r, 2, r, 8);
    const top = sh.rows.length + 1;
    for (const x of t.Rows) {
      r = sh.row(19);
      if (String(x.Apo || '')) { sh.put(r, 3, 3, x.Apo, { al: 'C', sz: 10 }); sh.put(r, 4, 4, x.Eos, { al: 'C', sz: 10 }); }
      else { sh.put(r, 2, 2, x.Thesi, { al: 'C' }); sh.put(r, 3, 4, x.Wres, { sz: 10 }); }
      sh.put(r, 5, 5, x.Vathmos, { al: 'C', shrink: 1 });
      sh.put(r, 6, 7, x.Onoma);
      sh.put(r, 8, 8, x.Paratir);
    }
    if (t.Rows.length) sh.borders(top, 2, r, 8);
    sh.row(15);
  }
  function lista(titlos, items, heads, fill, kinito) {
    if (!items.length) return;
    r = sh.row(15); sh.put(r, 2, 8, titlos, { b: 1, fill: C_SEC }); sh.borders(r, 2, r, 8);
    const H = { b: 1, sz: 10, al: 'C' };
    r = sh.row(15); sh.fill(r, 2, 8, C_HDR);
    sh.put(r, 2, 2, heads[0], H); sh.put(r, 3, 3, heads[1], H);
    if (kinito) { sh.put(r, 4, 4, heads[2], H); sh.put(r, 5, 5, 'ΚΙΝΗΤΟ', H); } else sh.put(r, 4, 5, heads[2], H);
    if (heads[3] && !heads[4] && !heads[5]) sh.put(r, 6, 8, heads[3], H);
    else {
      sh.put(r, 6, 6, heads[3], H);
      if (heads[4] && !heads[5]) sh.put(r, 7, 8, heads[4], H);
      else { sh.put(r, 7, 7, heads[4], H); sh.put(r, 8, 8, heads[5], H); }
    }
    sh.borders(r, 2, r, 8);
    const top = sh.rows.length + 1;
    items.forEach((x, i) => { r = sh.row(19); sh.put(r, 2, 2, String(i + 1), { al: 'C' }); fill(r, x); });
    sh.borders(top, 2, r, 8); sh.row(15);
  }
  const onKin = (r, x) => { sh.put(r, 4, 4, x.Onoma, { shrink: 1 }); sh.put(r, 5, 5, x.Kinito, { al: 'C' }); };
  lista('ΚΑΤΑΣΤΑΣΗ ΘΑΛΑΜΙΖΟΜΕΝΩΝ', m.thalam, ['Α/Α', 'ΒΑΘΜΟΣ', 'ΟΝΟΜΑΤΕΠΩΝΥΜΟ', 'ΚΙΝΗΤΟ', 'ΘΑΛΑΜΙΖΕΤΑΙ ΣΤΟ', ''], (r, x) => {
    sh.put(r, 3, 3, x.Vathmos); sh.put(r, 4, 5, x.Onoma, { shrink: 1 }); sh.put(r, 6, 6, x.Kinito, { al: 'C' }); sh.put(r, 7, 8, x.Pou, { shrink: 1 });
  });
  lista('ΥΠΗΡΕΣΙΑΚΟ ΣΗΜΕΙΩΜΑ', m.ypSim, ['Α/Α', 'ΒΑΘΜΟΣ', 'ΟΝΟΜΑΤΕΠΩΝΥΜΟ', 'ΑΠΟ', 'ΕΩΣ', 'ΠΑΡ/ΣΕΙΣ'], (r, x) => {
    sh.put(r, 3, 3, x.Vathmos); sh.put(r, 4, 5, x.Onoma); sh.put(r, 6, 6, x.Apo); sh.put(r, 7, 7, x.Eos); sh.put(r, 8, 8, x.Paratir);
  });
  const apoEos = (r, x) => { sh.put(r, 3, 3, x.Vathmos); onKin(r, x); sh.put(r, 6, 6, x.Apo); sh.put(r, 7, 7, x.Eos); sh.put(r, 8, 8, x.Paratir); };
  lista('ΚΑΤΑΣΤΑΣΗ ΕΞΟΔΟΥΧΩΝ - 24ΩΡΗ ΑΔΕΙΑ', m.ex24, ['Α/Α', 'ΒΑΘΜΟΣ', 'ΟΝΟΜΑΤΕΠΩΝΥΜΟ', 'ΑΠΟ', 'ΕΩΣ', 'ΠΑΡ/ΣΕΙΣ'], apoEos, true);
  lista('ΑΔΕΙΟΥΧΟΙ', m.adeies, ['Α/Α', 'ΒΑΘΜΟΣ', 'ΟΝΟΜΑΤΕΠΩΝΥΜΟ', 'ΑΠΟ', 'ΕΩΣ', 'ΠΑΡ/ΣΕΙΣ'], apoEos, true);
  lista('ΑΠΕΣΠΑΣΜΕΝΟΙ - ΔΙΑΤΙΘΕΜΕΝΟΙ', m.apospas, ['Α/Α', 'ΒΑΘΜΟΣ', 'ΟΝΟΜΑΤΕΠΩΝΥΜΟ', 'ΜΟΝΑΔΑ', '', 'ΗΜ/ΝΙΑ ΛΗΞΗΣ'], (r, x) => {
    sh.put(r, 3, 3, x.Vathmos); sh.put(r, 4, 5, x.Onoma); sh.put(r, 6, 6, x.Monada); sh.put(r, 8, 8, x.Liksi);
  });
  lista('ΕΛΕΥΘΕΡΟΣ ΥΠΗΡΕΣΙΑΣ', m.elef, ['Α/Α', 'ΒΑΘΜΟΣ', 'ΟΝΟΜΑΤΕΠΩΝΥΜΟ', '', '', 'ΠΑΡΑΤΗΡΗΣΕΙΣ'], (r, x) => {
    sh.put(r, 3, 3, x.Vathmos); sh.put(r, 4, 5, x.Onoma); sh.put(r, 8, 8, x.Paratir);
  });
  // υπογραφές
  const y = m.ypografi, C = { al: 'C' };
  sh.row(15);
  r = sh.row(15); sh.put(r, 2, 4, y.topos, C);
  r = sh.row(15); sh.put(r, 2, 4, 'Ο', C); sh.put(r, 6, 8, 'Ο', C);
  r = sh.row(15); sh.put(r, 2, 4, 'ΔΙΟΙΚΗΤΗΣ', C); sh.put(r, 6, 8, 'ΑΧΙΑΣ ΛΟΧΟΥ', C);
  sh.row(15); sh.row(15); sh.row(15);
  r = sh.row(15); sh.put(r, 2, 4, y.dkt, C); sh.put(r, 6, 8, y.ax, C);
  r = sh.row(15); sh.put(r, 2, 4, y.dktV, C); sh.put(r, 6, 8, y.axV, C);
  if (y.anapl) { r = sh.row(15); sh.put(r, 2, 4, y.frasi, { al: 'C', i: 1, sz: 9 }); }
  return sheetPages(sh, { fitTall: true });
}

// ========================================================= ΟΠΛΙΣΜΟΣ
const OPL_KAT = ['ΠΑΡΟΝ', 'ΥΠΗΡΕΣΙΑ', 'ΑΟΤ'];
function readOpla(eng) {
  // ΛΜΧ4: τα όπλα ως λίστα (opla.list) και οι ρυθμίσεις τους (opla.ryth)
  const ol = eng.data.opla;
  if (ol && Array.isArray(ol.list)) {
    const opla = ol.list.filter(x => L.txt(x.Onoma)).map(x => ({
      Vathmos: L.txt(x.Vathmos), Onoma: L.txt(x.Onoma), Typos: L.txt(x.Typos), Arithmos: L.txt(x.Arithmos),
      Oplovast: L.txt(x.Oplovast) || 'ΧΩΡΙΣ ΟΠΛΟΒΑΣΤΟ', Thesi: L.txt(x.Thesi), Paratir: L.txt(x.Paratir),
      Katastasi: OPL_KAT.includes(x.Katastasi) ? x.Katastasi : OPL_KAT[0] }));
    const ry = {}; for (const k in (ol.ryth || {})) ry[L.up(k)] = ol.ryth[k];
    const R = (k, d) => { const v = ry[k]; return v != null && String(v).trim() ? String(v).trim() : d; };
    return { opla, R };
  }
  const sheets = (ol && ol.sheets) || {};
  const ws = sheets['ΟΠΛΑ'], wr = sheets['ΡΥΘΜΙΣΕΙΣ'];
  const g = (r, c) => L.txt(((ws && ws[r]) || {})[c]);
  const opla = [];
  if (ws) {
    const rows = Object.keys(ws).map(Number).filter(r => r > 5).sort((a, b) => a - b);
    for (const r of rows) {
      const on = g(r, 3); if (!on) continue;
      let kat = OPL_KAT[0];
      for (let k = 0; k < 3; k++) { const v = g(r, 9 + k); if (v && v !== '☐') { kat = OPL_KAT[k]; break; } }
      opla.push({ Vathmos: g(r, 2), Onoma: on, Typos: g(r, 4), Arithmos: g(r, 5), Oplovast: g(r, 6) || 'ΧΩΡΙΣ ΟΠΛΟΒΑΣΤΟ', Thesi: g(r, 7), Paratir: g(r, 8), Katastasi: kat });
    }
  }
  const ryth = {};
  if (wr) for (const r of Object.keys(wr)) { const k = L.up(L.txt(wr[r][1])); if (k) ryth[k] = wr[r][2]; }
  const R = (k, d) => { const v = ryth[k]; return v != null && String(v).trim() ? String(v).trim() : d; };
  return { opla, R };
}
function oplismosPages(eng, y, m, d) {
  const { opla, R } = readOpla(eng);
  const MONADA = R('ΜΟΝΑΔΑ', 'ΛΟΧΟΣ ΜΗΧΑΝΙΚΟΥ');
  const MGEN = 'ΤΟΥ ' + MONADA.replace(/ΛΟΧΟΣ/g, 'ΛΟΧΟΥ').replace(/ΤΑΓΜΑ/g, 'ΤΑΓΜΑΤΟΣ');
  let AO = R('ΔΙΟΙΚΗΤΗΣ', ''); const DO = R('ΑΞΚΟΣ ΟΠΛΙΣΜΟΥ', '');
  if (!AO) AO = eng.dioikitisXrewn();
  const MON = eng.dioikitisMonimos();
  let anapl = !!(MON && AO && L.up(AO) !== L.up(MON));
  const ov = L.up(R('ΦΡΑΣΗ ΓΙΑ ΤΟΝ ΑΠΟΥΣΙΑΖΟΝΤΑ', 'ΑΥΤΟΜΑΤΑ'));
  if (ov === 'ΝΑΙ') anapl = true; else if (ov === 'ΟΧΙ') anapl = false;
  const FRASI = String(eng.rythmisi('ΦΡΑΣΗ ΑΝΑΠΛΗΡΩΤΗ', '(Για τον απουσιάζοντα Διοικητή)'));
  const ao = AO ? eng.ypografon(AO) : { on: '', v: '' }, dO = DO ? eng.ypografon(DO) : { on: '', v: '' };
  const dt = L.mkDate(y, m, d), mera = L.MERES_GR[dt.getDay()];
  const aponta = opla.filter(x => x.Katastasi !== OPL_KAT[0]);
  const nYp = aponta.filter(x => x.Katastasi === OPL_KAT[1]).length, nAot = aponta.filter(x => x.Katastasi === OPL_KAT[2]).length;

  const sh = new Sheet([16, 40, 124, 222, 82, 82, 110, 68, 201], 10, HS_CALIBRI);
  const CT = 9, RH = 12.75;
  let r;
  function pinakas(titlos, grammes, keno) {
    const top0 = sh.rows.length + 1;
    r = sh.row(15.75); sh.put(r, 2, CT, titlos, { b: 1, sz: 12, al: 'C' });
    r = sh.row(15); sh.put(r, 2, CT, mera + '  ' + L.pad2(d) + ' ' + L.MHNES_GEN[m - 1] + ' ' + y, { b: 1, sz: 11, al: 'C' });
    r = sh.row(26); sh.fill(r, 2, CT, C_HDR);
    ['Α/Α', 'ΒΑΘΜΟΣ', 'ΟΝΟΜΑΤΕΠΩΝΥΜΟ', 'ΤΥΠΟΣ ΟΠΛΟΥ', 'ΑΡΙΘΜΟΣ ΟΠΛΟΥ', 'ΟΠΛΟΒΑΣΤΟΣ', 'ΑΡΙΘΜΟΣ ΘΕΣΗΣ', 'ΠΑΡΑΤΗΡΗΣΕΙΣ']
      .forEach((h, k) => sh.put(r, k + 2, k + 2, h, { b: 1, sz: 8.5, al: 'C', wrap: 1 }));
    const C = { al: 'C' };
    grammes.forEach((g, i) => {
      const x = g.X; r = sh.row(17);
      sh.put(r, 2, 2, String(i + 1), C); sh.put(r, 3, 3, x.Vathmos, C); sh.put(r, 4, 4, x.Onoma, C); sh.put(r, 5, 5, x.Typos, C);
      sh.put(r, 6, 6, x.Arithmos, C); sh.put(r, 7, 7, x.Oplovast, C); sh.put(r, 8, 8, x.Thesi, C); sh.put(r, 9, 9, g.Par, { shrink: 1 });
    });
    if (!grammes.length) { r = sh.row(17); sh.put(r, 2, CT, keno, { al: 'C', i: 1 }); }
    sh.borders(top0, 2, r, CT);
  }
  function ypografes() {
    sh.row(RH);
    const C = { al: 'C' };
    r = sh.row(RH); sh.put(r, 2, 4, '-Ο-', C); sh.put(r, 7, 9, '-Ο-', C);
    r = sh.row(RH); sh.put(r, 2, 4, 'ΔΙΟΙΚΗΤΗΣ', C); sh.put(r, 7, 9, 'ΑΞΚΟΣ ΟΠΛΙΣΜΟΥ', C);
    sh.row(RH); sh.row(RH); sh.row(RH);
    r = sh.row(RH); sh.put(r, 2, 4, ao.on, C); sh.put(r, 7, 9, dO.on, C);
    r = sh.row(RH); sh.put(r, 2, 4, ao.v, C); sh.put(r, 7, 9, dO.v, C);
    if (anapl) { r = sh.row(RH); sh.put(r, 2, 4, FRASI, { al: 'C', i: 1, sz: 9 }); }
  }
  pinakas('ΟΝΟΜΑΣΤΙΚΗ ΚΑΤΑΣΤΑΣΗ ΟΠΛΙΣΜΟΥ ' + MGEN, opla.map(x => ({ X: x, Par: x.Paratir })), 'Δεν υπάρχουν όπλα.');
  sh.row(RH);
  // σύνολα ανά τύπο
  const sCol = [[2, 4], [5, 6], [7, 7], [8, 8], [9, 9]];
  const syn = (rr, vals, st) => vals.forEach((v, k) => sh.put(rr, sCol[k][0], sCol[k][1], String(v), Object.assign({ al: 'C' }, st || {})));
  const sTop = sh.rows.length + 1;
  r = sh.row(18); sh.fill(r, 2, CT, C_HDR); syn(r, ['ΤΥΠΟΣ ΟΠΛΟΥ', 'ΠΑΡΟΝΤΑ', 'ΑΟΤ', 'ΑΠΟΝΤΑ', 'ΣΥΝΟΛΟ'], { b: 1, sz: 9 });
  const typoi = [...new Set(opla.map(x => x.Typos))].sort((a, b) => a.localeCompare(b, 'el'));
  for (const ty of typoi) {
    const tou = opla.filter(x => x.Typos === ty);
    const tA = tou.filter(x => x.Katastasi === OPL_KAT[2]).length, tY = tou.filter(x => x.Katastasi === OPL_KAT[1]).length;
    r = sh.row(18); syn(r, ['ΤΥΦΕΚΙΑ ' + ty, tou.length - tA - tY, tA, tY, tou.length]);
    sh.rows[r - 1].cells[0].b = 1;
  }
  r = sh.row(18); syn(r, ['ΣΥΝΟΛΙΚΑ', opla.length - nAot - nYp, nAot, nYp, opla.length], { b: 1, sz: 11 });
  sh.borders(sTop, 2, r, CT); sh.topEdge(r, 2, CT, MEDGRAY);
  sh.row(RH);
  ypografes();
  sh.row(RH);
  sh.breaks.add(sh.rows.length + 1);
  pinakas('ΟΝΟΜΑΣΤΙΚΗ ΚΑΤΑΣΤΑΣΗ ΑΠΟΝΤΩΝ ΟΠΛΩΝ ' + MGEN,
    aponta.map(x => ({ X: x, Par: x.Paratir ? x.Katastasi + ' - ' + x.Paratir : x.Katastasi })), 'ΚΑΝΕΝΑ ΑΠΟΝ ΟΠΛΟ');
  ypografes();
  return sheetPages(sh, { fitTall: false });
}

// ======================================================= ΣΗΜΕΙΩΜΑΤΑ
const SZ_KEIM = 13, SZ_TITL = 14, SZ_KEF = 12, SZ_ONOMA = 12.5, SZ_VATHM = 11, SZ_FRASI = 10.5;
const SIM_PLATOS = 510, SIM_STILES = 24, LEPTI = SIM_PLATOS / SIM_STILES;
const B = s => '\x01' + s + '\x02', BI = s => '\x03' + s + '\x04';
const ektheti = s => String(s).replace(/(\d)(ος|ης|ου|ο|η)(?=\s|$)/g, (_, a, b) => a + '\x05' + b + '\x06');
function splitMorfi(t) {
  const runs = []; let cur = '', st = '';
  for (const ch of String(t)) {
    const k = ch.charCodeAt(0);
    if (k >= 1 && k <= 6) {
      if (cur) runs.push({ s: cur, st }); cur = '';
      st = k === 1 ? 'B' : k === 3 ? 'BI' : k === 5 ? 'SUP' : '';
    } else cur += ch;
  }
  if (cur) runs.push({ s: cur, st });
  return runs;
}
const plain = t => String(t).replace(/[\x01-\x06]/g, '');
function platos(t, sz, b) {
  let w = 0;
  for (const ch of t) {
    if (/\s/.test(ch)) w += 0.28;
    else if (/\d/.test(ch)) w += 0.56;
    else if (ch !== ch.toLowerCase()) w += 0.70;
    else if (ch !== ch.toUpperCase()) w += 0.54;
    else w += 0.34;
  }
  if (b) w *= 1.08;
  return w * sz * 1.04;
}
function stilesDexia(gr) {
  let max = 0;
  for (const x of gr) { if (!x.T) continue; const w = platos(plain(x.T), x.Sz, x.B); if (w > max) max = w; }
  return Math.max(1, Math.min(SIM_STILES, Math.ceil((max + 2) / LEPTI)));
}
const grammi = (h, parts) => ({ H: h, P: parts });
const keno = h => ({ H: h, P: [] });
const kom = (c1, c2, t, al, sz, o) => Object.assign({ C1: c1, C2: c2, T: t, Al: al || 'L', Sz: sz || 11 }, o || {});
const KEFALAIA = /[ΆΈ-ΏΑ-ΫA-Z0-9][ΆΈ-ΏΑ-ΫA-Z0-9\/.\-]+(?:\s+[ΆΈ-ΏΑ-ΫA-Z0-9][ΆΈ-ΏΑ-ΫA-Z0-9\/.\-]+)*/g;
function formatTopos(s) { if (!s || !String(s).trim()) return L.TELEIES; return String(s).trim().replace(KEFALAIA, m => B(m)); }
function paragrafos(t, sz) {
  const ana = Math.floor(SIM_PLATOS / (sz * 0.6));
  const n = Math.max(1, Math.ceil(t.length / ana));
  return grammi(n * (sz + 2.5) + 2, [kom(1, 6, t, 'J', sz, { W: 1 })]);
}
function kefalida(ctx) {
  const k = stilesDexia([{ T: ctx.Monada, Sz: SZ_KEF }, { T: ctx.Grafeio, Sz: SZ_KEF }]);
  const c1 = SIM_STILES - k + 1;
  return [keno(2),
    grammi(SZ_KEF + 4, [kom(c1, SIM_STILES, ctx.Monada, 'L', SZ_KEF, { F: 1 })]),
    grammi(SZ_KEF + 4, [kom(c1, SIM_STILES, ektheti(ctx.Grafeio), 'L', SZ_KEF, { F: 1 })])];
}
function ypografi(titlos, dt, ctx) {
  const topos = ctx.Topos + ', ' + L.hmerSynt(L.hmerYpografis(dt));
  const mesa = [{ T: topos, Sz: SZ_KEIM }, { T: '-Ο-', Sz: SZ_KEIM }, { T: titlos, Sz: SZ_KEIM }, { T: ctx.Dkt, Sz: SZ_ONOMA }, { T: ctx.DktV, Sz: SZ_VATHM }];
  if (ctx.Anapl) mesa.push({ T: ctx.Frasi, Sz: SZ_FRASI });
  const c1 = SIM_STILES - stilesDexia(mesa) + 1, c2 = SIM_STILES, h = SZ_KEIM + 3, F = { F: 1 };
  const g = [grammi(h, [kom(c1, c2, topos, 'C', SZ_KEIM, F)]), grammi(h, [kom(c1, c2, '-Ο-', 'C', SZ_KEIM, F)]),
    grammi(h, [kom(c1, c2, titlos, 'C', SZ_KEIM, F)]), keno(16),
    grammi(SZ_ONOMA + 3, [kom(c1, c2, ctx.Dkt, 'C', SZ_ONOMA, F)]), grammi(SZ_VATHM + 3, [kom(c1, c2, ctx.DktV, 'C', SZ_VATHM, F)])];
  if (ctx.Anapl) g.push(grammi(SZ_FRASI + 3, [kom(c1, c2, ctx.Frasi, 'C', SZ_FRASI, { F: 1, I: 1 })]));
  return g;
}
function adeioxarto(x, ctx) {
  const poios = B(L.aitiatiki(x.Vathmos + ' ' + x.Onoma));
  const topos = formatTopos(x.Topos);
  const epist = x.WraEpist != null ? ' (' + L.fmtWra(x.WraEpist) + ')' : '';
  let ypotitlos, meres, diarkeia, apo, eos;
  if (x.Eidos === 'ΕΞΟΔΟΣ') {
    ypotitlos = x.Titlos; meres = ''; diarkeia = B('24 ΩΡΩΝ');
    apo = L.hmerLexi(x.Apo); if (x.WraApo != null) apo += ' (' + L.fmtWra(x.WraApo) + ')';
    apo = BI(apo); eos = BI(L.hmerLexi(x.Eos) + epist);
  } else {
    ypotitlos = x.Titlos || L.TELEIES; apo = BI(L.hmerLexi(x.Apo));
    if (x.Anoixti) { meres = L.TELEIES + ' (…) ΗΜΕΡΩΝ'; diarkeia = meres; eos = L.TELEIES + epist; }
    else { meres = L.meresLexi(x.Meres); diarkeia = B(meres); eos = BI(L.hmerLexi(x.Eos) + epist); }
  }
  const h = SZ_KEIM + 4;
  let g = kefalida(ctx).concat([keno(4),
    grammi(SZ_TITL + 5, [kom(1, 6, 'ΦΥΛΛΟ ΑΔΕΙΑΣ ΑΠΟΥΣΙΑΣ', 'C', SZ_TITL, { B: 1, U: 1 })]),
    grammi(h, [kom(1, 6, ypotitlos, 'C', SZ_KEIM, { B: 1, U: 1 })])]);
  if (meres) g.push(grammi(h, [kom(1, 6, meres, 'C', SZ_KEIM, { B: 1 })]));
  g.push(keno(4));
  g.push(grammi(h, [kom(1, 6, '      Χορηγούμε στον ' + poios, 'L', SZ_KEIM)]));
  g.push(paragrafos('Άδεια απουσίας ' + diarkeia + ' για ' + topos, SZ_KEIM));
  g.push(paragrafos('Η διάρκεια της αδείας αυτής αρχομένης από ' + apo + ' λήγει την ' + eos + ', οπότε ο ανωτέρω μνημονευόμενος, οφείλει να ευρεθεί στη θέση του.', SZ_KEIM - 0.5));
  g.push(keno(5));
  return g.concat(ypografi('ΔΚΤΗΣ', x.Hmera, ctx));
}
function ypiresiako(x, ctx) {
  const poios = B(L.aitiatiki(x.Vathmos + ' ' + x.Onoma));
  let apo = L.TELEIES, eos = L.TELEIES;
  if (x.Wres) {
    apo = BI(L.fmtWra(x.Wres.Apo));
    eos = L.fmtWra(x.Wres.Eos);
    if (x.Wres.Eos < x.Wres.Apo) eos += ' της ' + L.hmerLexi(L.addDays(x.Hmera, 1));
    eos = BI(eos);
  }
  const hmera = BI(L.hmerLexi(x.Hmera));
  const keim = 'Επιτρέπουμε στον ' + poios + ' να εξέλθει του Στρ/δου «' + ctx.Stratopedo + '» την ' + hmera + ' από ' + apo + ' έως ' + eos + ' για ' + formatTopos(ctx.Proorismos) + '.';
  return kefalida(ctx).concat([keno(8), grammi(SZ_TITL + 5, [kom(1, 6, 'ΥΠΗΡΕΣΙΑΚΟ ΣΗΜΕΙΩΜΑ', 'C', SZ_TITL, { B: 1, U: 1 })]),
    keno(10), paragrafos(keim, SZ_KEIM), keno(12)]).concat(ypografi('ΔΚΤΗΣ', x.Hmera, ctx));
}
// λέξεις με μορφοποίηση, για αναδίπλωση με πλήρη στοίχιση
function lexeis(p) {
  const out = []; let word = null;
  for (const run of splitMorfi(p.T)) {
    const b = !!p.B || run.st === 'B' || run.st === 'BI', it = !!p.I || run.st === 'BI', sup = run.st === 'SUP';
    for (const piece of run.s.split(/(\s+)/)) {
      if (!piece) continue;
      if (/^\s+$/.test(piece)) { if (word) { out.push(word); word = null; } out.push({ sp: true, w: tw(' ', fkey(b, it), p.Sz) * piece.length }); continue; }
      const sz = sup ? p.Sz * 0.62 : p.Sz;
      const seg = { s: piece, f: fkey(b, it), sz, sup, w: tw(piece, fkey(b, it), sz) };
      if (!word) word = { segs: [], w: 0 };
      word.segs.push(seg); word.w += seg.w;
    }
  }
  if (word) out.push(word);
  return out;
}
let UID = 0;
function drawSegs(ops, segs, x, base, s, tag) {
  for (const g of segs) {
    ops.push(Object.assign({ t: 'T', s: g.s, x: x, y: base - (g.sup ? g.sz * 0.62 * s : 0), f: g.f, sz: g.sz * s, hs: 1 }, tag || {}));
    x += g.w * s;
  }
  return x;
}
function noteOps(ops, lines, x0, y0, s) {
  let y = 0;
  const colX = c => (c - 1) * LEPTI;
  for (const ln of lines) {
    for (const p of ln.P) {
      if (!p.T) continue;
      let c1 = p.C1, c2 = p.C2;
      if (!p.F) { c1 = (p.C1 - 1) * 4 + 1; c2 = p.C2 * 4; }
      const xa = colX(c1), xb = colX(c2 + 1), pad = 1.6;
      const toks = lexeis(p);
      if (p.Al === 'J') {
        const avail = xb - xa - 2 * pad;
        const rows = []; let cur = [], w = 0;
        for (const t of toks) {
          if (t.sp) { if (cur.length) cur.push(t); continue; }
          let add = t.w, spW = 0;
          if (cur.length && cur[cur.length - 1].sp) spW = cur[cur.length - 1].w;
          if (cur.length && w + spW + add > avail) {
            while (cur.length && cur[cur.length - 1].sp) cur.pop();
            rows.push(cur); cur = [t]; w = t.w;
          } else { w += spW + add; cur.push(t); }
        }
        while (cur.length && cur[cur.length - 1].sp) cur.pop();
        if (cur.length) rows.push(cur);
        const lh = p.Sz * 1.15;
        rows.forEach((row, i) => {
          const words = row.filter(t => !t.sp), gaps = row.filter(t => t.sp);
          const natural = row.reduce((a, t) => a + t.w, 0);
          const extra = i < rows.length - 1 && gaps.length ? (avail - natural) / gaps.length : 0;
          let x = x0 + (xa + pad) * s;
          const base = y0 + (y + 1.5 + p.Sz * 0.93 + i * lh) * s;
          const u = ++UID, bx = { x1: x0 + (xa + pad) * s, x2: x0 + (xa + pad + avail) * s, al: 'L', y: base, f: fkey(!!p.B, !!p.I), sz: p.Sz * s, hs: 1, pad: 0, top: base - p.Sz * 0.9 * s, bot: base + p.Sz * 0.25 * s };
          let wd = 0;
          for (const t of row) { if (t.sp) { x += (t.w + extra) * s; continue; } x = drawSegs(ops, t.segs, x, base, s, { u, wd: wd++, bx }); }
          void words;
        });
        const need = rows.length * lh + 3;
        if (need > ln.H) ln.H = need;
        continue;
      }
      const total = toks.reduce((a, t) => a + (t.sp ? t.w : t.w), 0);
      let x;
      if (p.Al === 'C') x = xa + (xb - xa - total) / 2; else if (p.Al === 'R') x = xb - pad - total; else x = xa + pad;
      const base = y0 + (y + ln.H / 2 + p.Sz * 0.36) * s;
      let xx = x0 + x * s;
      const u = ++UID, bx = { x1: x0 + xa * s, x2: x0 + xb * s, al: p.Al || 'L', y: base, f: fkey(!!p.B, !!p.I), sz: p.Sz * s, hs: 1, pad: pad * s, top: y0 + y * s, bot: y0 + (y + ln.H) * s, U: !!p.U };
      let wd = 0;
      for (const t of toks) { if (t.sp) { xx += t.w * s; continue; } xx = drawSegs(ops, t.segs, xx, base, s, { u, wd: wd++, bx }); }
      if (p.U) ops.push({ t: 'L', x1: x0 + x * s, y1: base + p.Sz * 0.12 * s, x2: x0 + (x + total) * s, y2: base + p.Sz * 0.12 * s, w: Math.max(0.5, p.Sz * 0.06 * s), c: '#000', uu: u });
    }
    y += ln.H;
  }
}
function simeiomataPages(items, ctx0) {
  if (!items.length) return [];
  const ctx = Object.assign({}, ctx0);
  const koutia = items.map(x => {
    if (x.Dkt != null) ctx.Dkt = x.Dkt; if (x.DktV != null) ctx.DktV = x.DktV; if (x.Anapl != null) ctx.Anapl = x.Anapl;
    const lines = x.Eidos === 'ΥΠΗΡΕΣΙΑΚΟ' ? ypiresiako(x, ctx) : adeioxarto(x, ctx);
    // πρώτο πέρασμα: μετράει τις παραγράφους για να ξέρει το πραγματικό ύψος
    noteOps([], lines, 0, 0, 1);
    return { lines, H: lines.reduce((a, l) => a + l.H, 0) };
  });
  const maxH = Math.max(...koutia.map(k => k.H));
  const D = PH - 2 * 21.6 - 6, ANASA = 18;
  const kouti = (n, z) => Math.floor(D * 100 / z / n / 0.75) * 0.75;
  let n = 0, z = 100;
  for (let zz = 100; zz >= 80; zz--) if (maxH + ANASA <= kouti(3, zz)) { n = 3; z = zz; break; }
  if (!n) { z = 100; n = 2; if (maxH + ANASA > kouti(2, 100)) n = 1; }
  const s = z / 100, M = 21.6;
  const slot = (PH - 2 * M) / n, cw = SIM_PLATOS * s, x0 = (PW - cw) / 2;
  const pages = [];
  koutia.forEach((k, i) => {
    const pi = Math.floor(i / n), ki = i % n;
    if (!pages[pi]) pages[pi] = { ops: [], zoom: z, anaSelida: n, gorig: {} };
    const top = M + ki * slot;
    const y0 = n > 1 ? top + Math.max(0, (slot - k.H * s) / 2) : top + 0.75;
    const it = items[i], hm = it.Hmera instanceof Date ? it.Hmera : new Date(it.Hmera);
    let g = 'sim|' + hm.getFullYear() + '-' + L.pad2(hm.getMonth() + 1) + '-' + L.pad2(hm.getDate()) + '|' + (it.Eidos || '') + '|' + (it.Onoma || '');
    while (pages.some(pg => pg.gorig[g])) g += '+';
    const from = pages[pi].ops.length;
    noteOps(pages[pi].ops, k.lines, x0, y0, s);
    for (let q = from; q < pages[pi].ops.length; q++) pages[pi].ops[q].g = g;
    pages[pi].gorig[g] = { x: x0, y: y0, s };
    const teleutaio = i === koutia.length - 1 || (i + 1) % n === 0;
    if (!teleutaio) { const yy = top + slot; pages[pi].ops.push({ t: 'L', x1: x0, y1: yy, x2: x0 + cw, y2: yy, w: 0.75, c: '#A6A6A6', dash: 1 }); }
  });
  return pages;
}

// ================================================ ΧΕΙΡΟΚΙΝΗΤΕΣ ΑΛΛΑΓΕΣ (ΛΜΧ4)
// E = { ομάδα: { 'αρχικό κείμενο#ν': { s, b, k }, _add: [{ x, y, s, b, sz }] } }
// Ομάδα: μία σελίδα προγράμματος/οπλισμού μιας ημέρας ή ένα αδειόχαρτο. Το «#ν» ξεχωρίζει
// το ίδιο κείμενο που εμφανίζεται πολλές φορές στην ίδια ομάδα (π.χ. «Ο» στις υπογραφές).
// Κάθε σελίδα παίρνει και τη λίστα pg.units (θέση και κείμενο κάθε κομματιού) για την επεξεργασία.
function opW(o) { return tw(o.s, o.f, o.sz) * (o.hs || 1); }
function boxOf(list, bx) {
  let x1 = 1e9, x2 = -1e9, y1 = 1e9, y2 = -1e9;
  for (const o of list) { x1 = Math.min(x1, o.x); x2 = Math.max(x2, o.x + opW(o)); y1 = Math.min(y1, o.y - o.sz * 0.82); y2 = Math.max(y2, o.y + o.sz * 0.24); }
  if (bx) { x1 = Math.min(x1, bx.x1); x2 = Math.max(x2, bx.x2); if (bx.top != null) { y1 = Math.min(y1, bx.top); y2 = Math.max(y2, bx.bot); } }
  if (!list.length && bx) { y1 = bx.top != null ? bx.top : bx.y - bx.sz * 0.82; y2 = bx.bot != null ? bx.bot : bx.y + bx.sz * 0.24; }
  return { x1, y1, x2, y2 };
}
function fontWith(f, b) { const it = f === 'I' || f === 'BI'; return b ? (it ? 'BI' : 'B') : (it ? 'I' : 'R'); }
function editOps(ed, bx) {
  const t = String(ed.s == null ? '' : ed.s);
  if (!t) return [];
  const f = ed.b != null ? fontWith(bx.f, ed.b) : bx.f;
  const hs = bx.hs || 1, pad = bx.pad || 0;
  let sz = bx.sz * (ed.k || 1), w = tw(t, f, sz) * hs;
  const avail = bx.x2 - bx.x1 - 2 * pad;
  if (avail > 4 && w > avail) { sz *= avail / w; w = avail; }
  const x = bx.al === 'C' ? bx.x1 + (bx.x2 - bx.x1 - w) / 2 : bx.al === 'R' ? bx.x2 - pad - w : bx.x1 + pad;
  const out = [{ t: 'T', s: t, x, y: bx.y, f, sz, hs, ed: 1 }];
  if (bx.U) out.push({ t: 'L', x1: x, y1: bx.y + sz * 0.12, x2: x + w, y2: bx.y + sz * 0.12, w: Math.max(0.5, sz * 0.06), c: '#000' });
  return out;
}
function applyEdits(pages, E) {
  E = E || {};
  for (const pg of pages) {
    const ops = pg.ops, cnt = {}, units = [];
    for (let i = 0; i < ops.length;) {
      const o = ops[i];
      if (o.t !== 'T' && o.t !== 'S') { i++; continue; }
      let j = i + 1;
      if (o.u) while (j < ops.length && ops[j].u === o.u && ops[j].t === 'T') j++;
      const idx = []; for (let k = i; k < j; k++) idx.push(k);
      let text = '';
      if (o.t === 'T') { let wd = null; for (const k of idx) { const q = ops[k]; if (text && (q.wd == null || q.wd !== wd)) text += ' '; text += q.s; wd = q.wd; } }
      const g = o.g || pg.g || '', base = o.t === 'S' ? '∅' : text;
      const c = cnt[g] = cnt[g] || {}; c[base] = (c[base] || 0) + 1;
      units.push({ g, key: base + '#' + c[base], text, idx, u: o.u, bx: o.bx || null, slot: o.t === 'S' });
      i = j;
    }
    const drop = new Set(), at = {};
    for (const un of units) {
      const ed = (E[un.g] || {})[un.key];
      const list = un.idx.map(k => ops[k]).filter(o => o.t === 'T');
      if (!ed) { un.cur = un.text; un.box = boxOf(list, un.bx); continue; }
      const ref = ops[un.idx[0]];
      const bx = un.bx || { x1: ref.x, x2: ref.x + opW(ref), al: 'L', y: ref.y, f: ref.f, sz: ref.sz, hs: ref.hs || 1, pad: 0 };
      un.idx.forEach(k => drop.add(k));
      if (un.u) ops.forEach((q, k) => { if (q.uu === un.u) drop.add(k); });
      const nw = editOps(ed, bx);
      at[un.idx[0]] = nw;
      un.edited = true; un.ed = ed; un.cur = String(ed.s == null ? '' : ed.s);
      un.box = boxOf(nw.filter(o => o.t === 'T'), bx);
    }
    const out = [];
    ops.forEach((o, k) => { if (at[k]) out.push(...at[k]); if (!drop.has(k)) out.push(o); });
    // πρόσθετα κείμενα (κλικ σε κενό σημείο)
    const groups = new Set(units.map(u => u.g)); if (pg.g) groups.add(pg.g);
    for (const g of groups) {
      const adds = (E[g] || {})._add; if (!adds || !adds.length) continue;
      const o0 = (pg.gorig || {})[g] || { x: 0, y: 0 };
      adds.forEach((a, ai) => {
        if (!a || !String(a.s || '')) return;
        const op = { t: 'T', s: String(a.s), x: o0.x + a.x, y: o0.y + a.y, f: fontWith('R', a.b), sz: a.sz || 11, hs: 1, ed: 1 };
        out.push(op);
        units.push({ g, key: '+' + ai, text: op.s, cur: op.s, add: true, ai, ed: a, edited: true, box: boxOf([op]) });
      });
    }
    pg.ops = out; pg.units = units;
  }
  return pages;
}

// ================================================ ΖΩΓΡΑΦΙΚΗ: PDF / CANVAS
function toPdf(pages) {
  const d = newDoc();
  pages.forEach((pg, i) => {
    if (i) d.addPage('a4', 'portrait');
    for (const o of pg.ops) {
      if (o.t === 'R') { d.setFillColor(o.c); d.rect(o.x, o.y, o.w, o.h, 'F'); }
      else if (o.t === 'L') {
        d.setDrawColor(o.c); d.setLineWidth(o.w);
        d.setLineDashPattern(o.dash ? [3, 2] : [], 0);
        d.line(o.x1, o.y1, o.x2, o.y2);
      } else if (o.t === 'T') {
        d.setFont('LMX' + o.f, 'normal'); d.setFontSize(o.sz); d.setTextColor(0, 0, 0);
        const opt = { baseline: 'alphabetic' }; if (o.hs && o.hs !== 1) opt.horizontalScale = o.hs;
        d.text(o.s, o.x, o.y, opt);
      }
    }
    d.setLineDashPattern([], 0);
  });
  return d.output('blob');
}
function toCanvas(cv, pg, cssW) {
  const dpr = Math.min(root.devicePixelRatio || 1, 2.5);
  const W = Math.round(cssW * dpr), H = Math.round(W * PH / PW);
  cv.width = W; cv.height = H; cv.style.width = cssW + 'px'; cv.style.height = Math.round(cssW * PH / PW) + 'px';
  const c = cv.getContext('2d'), k = W / PW;
  c.fillStyle = '#fff'; c.fillRect(0, 0, W, H);
  for (const o of pg.ops) {
    if (o.t === 'R') { c.fillStyle = o.c; c.fillRect(o.x * k, o.y * k, o.w * k, o.h * k); }
    else if (o.t === 'L') {
      c.strokeStyle = o.c; c.lineWidth = Math.max(0.6, o.w * k); c.setLineDash(o.dash ? [3 * k, 2 * k] : []);
      c.beginPath(); c.moveTo(o.x1 * k, o.y1 * k); c.lineTo(o.x2 * k, o.y2 * k); c.stroke();
    } else if (o.t === 'T') {
      c.fillStyle = '#000'; c.font = (o.sz * k).toFixed(2) + 'px LMX' + o.f + ', Roboto, Arial, sans-serif';
      if (o.hs && o.hs !== 1) { c.save(); c.translate(o.x * k, o.y * k); c.scale(o.hs, 1); c.fillText(o.s, 0, 0); c.restore(); }
      else c.fillText(o.s, o.x * k, o.y * k);
    }
  }
  c.setLineDash([]);
}

root.LMXR = { init, programPage, oplismosPages, simeiomataPages, toPdf, toCanvas, readOpla, OPL_KAT, PW, PH, applyEdits, textWidth: tw };
})(window);
