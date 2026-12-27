// Εισαγωγή από τα Excel του ΛΜΧ3 (μόνο ΔΙΑΒΑΖΕΙ - δεν γράφει τίποτα στον ΛΜΧ3).
// Η ανάγνωση είναι η ίδια με του ΛΜΧ3 κινητό (app/xlsx-data.js).
'use strict';
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');
const X = require('../app/xlsx-data.js');

const inflate = d => new Uint8Array(zlib.inflateRawSync(d));
const ARXEIA = {
  dyn: [['ΥΠΗΡΕΣΙΕΣ', 'ΣΥΜΠΛΗΡΩΝΩ', 'ΔΥΝΑΜΗ.xlsm'], ['ΥΠΗΡΕΣΙΕΣ', 'ΣΥΜΠΛΗΡΩΝΩ', 'ΔΥΝΑΜΗ.xlsx']],
  yp: [['ΥΠΗΡΕΣΙΕΣ', 'ΣΥΜΠΛΗΡΩΝΩ', 'ΥΠΗΡΕΣΙΕΣ.xlsx'], ['ΥΠΗΡΕΣΙΕΣ', 'ΣΥΜΠΛΗΡΩΝΩ', 'ΥΠΗΡΕΣΙΕΣ.xlsm']],
  so: [['ΥΠΗΡΕΣΙΕΣ', 'ΣΥΜΠΛΗΡΩΝΩ', 'ΣΕΝΤΟΝΙ ΟΠΛΙΤΩΝ.xlsm'], ['ΥΠΗΡΕΣΙΕΣ', 'ΣΥΜΠΛΗΡΩΝΩ', 'ΣΕΝΤΟΝΙ ΟΠΛΙΤΩΝ.xlsx']],
  ss: [['ΥΠΗΡΕΣΙΕΣ', 'ΣΥΜΠΛΗΡΩΝΩ', 'ΣΕΝΤΟΝΙ ΣΤΕΛΕΧΩΝ.xlsm'], ['ΥΠΗΡΕΣΙΕΣ', 'ΣΥΜΠΛΗΡΩΝΩ', 'ΣΕΝΤΟΝΙ ΣΤΕΛΕΧΩΝ.xlsx']],
  ob: [['ΟΠΛΙΣΜΟΣ', 'ΣΥΜΠΛΗΡΩΝΩ', 'ΟΠΛΑ.xlsm'], ['ΟΠΛΙΣΜΟΣ', 'ΣΥΜΠΛΗΡΩΝΩ', 'ΟΠΛΑ.xlsx']],
};
const OPL_KAT = ['ΠΑΡΟΝ', 'ΥΠΗΡΕΣΙΑ', 'ΑΟΤ'];
const txt = v => v == null ? '' : typeof v === 'number' && !Number.isInteger(v) && v > 0 && v < 1
  ? String(Math.floor(Math.round(v * 1440) / 60)).padStart(2, '0') + ':' + String(Math.round(v * 1440) % 60).padStart(2, '0') : String(v).trim();
const up = s => String(s == null ? '' : s).trim().toUpperCase();

function find(dir, k) {
  for (const parts of ARXEIA[k]) { const p = path.join(dir, ...parts); if (fs.existsSync(p)) return p; }
  return null;
}
function scan(dir) {
  const out = { dir, exists: fs.existsSync(dir), files: {} };
  for (const k of Object.keys(ARXEIA)) {
    const p = find(dir, k);
    out.files[k] = p ? { name: path.basename(p), path: p, t: fs.statSync(p).mtime.toISOString() } : null;
  }
  return out;
}

// λίστα από ένα φύλλο (ΒΑΘΜΟΙ, ΩΡΑΡΙΑ ...): οι τιμές της πρώτης στήλης που έχει κείμενο, χωρίς τίτλους
function listFrom(sheet, skip) {
  if (!sheet) return [];
  const out = [];
  const rows = Object.keys(sheet.cells).map(Number).sort((a, b) => a - b);
  for (const r of rows) {
    const row = sheet.cells[r]; const cols = Object.keys(row).map(Number).sort((a, b) => a - b);
    if (!cols.length) continue;
    const v = txt(row[cols[0]]);
    if (!v || skip.test(up(v))) continue;
    if (/[a-zά-ώ]/.test(v) || v.length > 40) continue;   // σημειώσεις του φύλλου, όχι τιμές
    if (!out.includes(v)) out.push(v);
  }
  return out;
}

// τα όπλα: από τα φύλλα του ΟΠΛΑ.xlsm σε λίστα (όπως τα διαβάζει ο οπλισμός)
function oplaList(opla) {
  const sheets = (opla && opla.sheets) || {};
  const ws = sheets['ΟΠΛΑ'], wr = sheets['ΡΥΘΜΙΣΕΙΣ'];
  const g = (r, c) => txt(((ws && ws[r]) || {})[c]);
  const list = [];
  if (ws) {
    for (const r of Object.keys(ws).map(Number).filter(r => r > 5).sort((a, b) => a - b)) {
      const on = g(r, 3); if (!on) continue;
      let kat = OPL_KAT[0];
      for (let k = 0; k < 3; k++) { const v = g(r, 9 + k); if (v && v !== '☐') { kat = OPL_KAT[k]; break; } }
      list.push({ Vathmos: g(r, 2), Onoma: on, Typos: g(r, 4), Arithmos: g(r, 5), Oplovast: g(r, 6), Thesi: g(r, 7), Paratir: g(r, 8), Katastasi: kat });
    }
  }
  const ryth = {};
  if (wr) for (const r of Object.keys(wr)) { const k = up(txt(wr[r][1])); if (k) ryth[k] = wr[r][2] == null ? '' : wr[r][2]; }
  return { list, ryth };
}

async function readParts(items) {
  const parts = {}, books = {}, found = [], bad = [];
  for (const it of items) {
    try {
      const book = await X.readBook(new Uint8Array(it.buf), inflate);
      const k = it.k || X.eidos(it.name, book);
      if (!k) throw new Error('δεν το αναγνωρίζω ως αρχείο του ΛΜΧ3');
      parts[k] = { v: X.PARTS[k](book) }; books[k] = book;
      found.push({ k, name: it.name, t: it.t || null });
    } catch (e) { bad.push(it.name + ': ' + (e && e.message || e)); }
  }
  return { parts, books, found, bad };
}

function build(r) {
  const { parts, books } = r;
  const missing = ['dyn', 'yp', 'so', 'ss', 'ob'].filter(k => !parts[k]).map(k => X.ONOMATA[k]);
  const d = X.merge(parts, new Date().toISOString());
  const data = {
    lmx4: 1, exported: d.exported, ryth: d.ryth, yp: d.yp, opl: d.opl, ste: d.ste, months: d.months,
    opla: oplaList(d.opla),
    vathmoi: books.dyn ? listFrom(books.dyn.sheets['ΒΑΘΜΟΙ'], /^ΒΑΘΜΟ/) : [],
    wraria: books.yp ? listFrom(books.yp.sheets['ΩΡΑΡΙΑ'], /^ΩΡΑΡΙ/) : [],
    eisagogi: { t: d.exported, arxeia: r.found },
  };
  // κανένας βαθμός στη λίστα: από όσους υπάρχουν
  if (!data.vathmoi.length) data.vathmoi = [...new Set([...data.opl, ...data.ste].map(x => txt(x['ΒΑΘΜΟΣ'])).filter(Boolean))];
  return {
    data, found: r.found, bad: r.bad, missing,
    counts: { oplites: data.opl.length, stelexi: data.ste.length, ypiresies: data.yp.length, mines: Object.keys(data.months).sort(), opla: data.opla.list.length },
  };
}

async function importDir(dir) {
  const items = [];
  for (const k of Object.keys(ARXEIA)) {
    const p = find(dir, k); if (!p) continue;
    items.push({ k, name: path.basename(p), buf: fs.readFileSync(p), t: fs.statSync(p).mtime.toISOString() });
  }
  if (!items.length) throw new Error('Δεν βρέθηκαν τα Excel του ΛΜΧ3 στο «' + dir + '». Διάλεξε τον φάκελο ΛΜΧ3 στις Ρυθμίσεις ή τα αρχεία ένα-ένα.');
  return build(await readParts(items));
}
async function importBuffers(files) { return build(await readParts(files)); }

module.exports = { scan, importDir, importBuffers, oplaList };
