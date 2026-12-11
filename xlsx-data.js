// Διαβάζει τα αρχεία Excel του ΛΜΧ3 (xlsx/xlsm) και βγάζει τα στοιχεία της εφαρμογής κινητού.
// Το ίδιο αρχείο το χρησιμοποιεί και ο browser (window.LMXX) και το export.js (require).
// Χωρίς βιβλιοθήκες: zip + XML. Το ξεζιπάρισμα το δίνει ο καλών (inflate):
//   browser: DecompressionStream('deflate-raw') · node: zlib.inflateRawSync
(function (root) {
'use strict';

const dec = new TextDecoder('utf-8');

// ---------------------------------------------------------------- zip
function entries(u8) {
  const dv = new DataView(u8.buffer, u8.byteOffset, u8.byteLength);
  const u32 = o => dv.getUint32(o, true), u16 = o => dv.getUint16(o, true);
  let eocd = u8.length - 22;
  while (eocd >= 0 && u32(eocd) !== 0x06054b50) eocd--;
  if (eocd < 0) throw new Error('δεν είναι αρχείο Excel (xlsx/xlsm)');
  const n = u16(eocd + 10);
  let p = u32(eocd + 16);
  const files = {};
  for (let i = 0; i < n; i++) {
    const method = u16(p + 10), csize = u32(p + 20);
    const nlen = u16(p + 28), elen = u16(p + 30), clen = u16(p + 32), off = u32(p + 42);
    const name = dec.decode(u8.subarray(p + 46, p + 46 + nlen));
    const lnlen = u16(off + 26), lelen = u16(off + 28);
    const s = off + 30 + lnlen + lelen;
    files[name] = { method, data: u8.subarray(s, s + csize) };
    p += 46 + nlen + elen + clen;
  }
  return files;
}

const ent = s => s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'")
  .replace(/&#(\d+);/g, (_, d) => String.fromCharCode(+d)).replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCharCode(parseInt(h, 16))).replace(/&amp;/g, '&');

function colNum(ref) { let c = 0; for (const ch of ref.match(/^[A-Z]+/)[0]) c = c * 26 + ch.charCodeAt(0) - 64; return c; }

// Βιβλίο Excel -> { sheets: {όνομα: {cells: {γραμμή: {στήλη: τιμή}}, state}}, order: [ονόματα] }
async function readBook(u8, inflate) {
  const f = entries(u8);
  const text = async name => {
    const e = f[name]; if (!e) return null;
    return dec.decode(e.method === 8 ? await inflate(e.data) : e.data);
  };
  const ss = [];
  const sst = await text('xl/sharedStrings.xml');
  if (sst) {
    for (const m of sst.matchAll(/<si>([\s\S]*?)<\/si>/g)) {
      ss.push(ent([...m[1].matchAll(/<t[^>]*>([\s\S]*?)<\/t>/g)].map(t => t[1]).join('')));
    }
  }
  const wb = await text('xl/workbook.xml');
  const rels = await text('xl/_rels/workbook.xml.rels');
  if (!wb || !rels) throw new Error('δεν είναι αρχείο Excel (λείπει το workbook)');
  const relMap = {};
  for (const m of rels.matchAll(/<Relationship [^>]*Id="([^"]+)"[^>]*Target="([^"]+)"/g)) relMap[m[1]] = m[2];
  for (const m of rels.matchAll(/<Relationship [^>]*Target="([^"]+)"[^>]*Id="([^"]+)"/g)) relMap[m[2]] = m[1];
  const sheets = {};
  const order = [];
  for (const m of wb.matchAll(/<sheet [^>]*?name="([^"]+)"[^>]*?r:id="([^"]+)"[^>]*?\/>/g)) {
    const name = ent(m[1]);
    const state = (m[0].match(/state="([^"]+)"/) || [])[1] || 'visible';
    let t = relMap[m[2]]; t = t.startsWith('/') ? t.slice(1) : 'xl/' + t;
    const x = await text(t);
    const cells = {};
    if (x) for (const c of x.matchAll(/<c r="([A-Z]+)(\d+)"([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
      const col = colNum(c[1]), row = +c[2], attrs = c[3], inner = c[4] || '';
      const type = (attrs.match(/t="([^"]+)"/) || [])[1];
      const v = (inner.match(/<v>([\s\S]*?)<\/v>/) || [])[1];
      let val = null;
      if (type === 's') val = ss[+v];
      else if (type === 'inlineStr') val = ent([...inner.matchAll(/<t[^>]*>([\s\S]*?)<\/t>/g)].map(t => t[1]).join(''));
      else if (type === 'str' || type === 'e') val = v == null ? null : ent(v);
      else if (type === 'b') val = v === '1';
      else if (v != null) val = +v;
      if (val === null || val === '') continue;
      (cells[row] = cells[row] || {})[col] = val;
    }
    sheets[name] = { cells, state };
    order.push(name);
  }
  return { sheets, order };
}

// ---------------------------------------------------------------- στοιχεία
const MHNES_ON = ['ΙΑΝΟΥΑΡΙΟΣ','ΦΕΒΡΟΥΑΡΙΟΣ','ΜΑΡΤΙΟΣ','ΑΠΡΙΛΙΟΣ','ΜΑΪΟΣ','ΙΟΥΝΙΟΣ','ΙΟΥΛΙΟΣ','ΑΥΓΟΥΣΤΟΣ','ΣΕΠΤΕΜΒΡΙΟΣ','ΟΚΤΩΒΡΙΟΣ','ΝΟΕΜΒΡΙΟΣ','ΔΕΚΕΜΒΡΙΟΣ'];
const MHNES_GEN = ['ΙΑΝΟΥΑΡΙΟΥ','ΦΕΒΡΟΥΑΡΙΟΥ','ΜΑΡΤΙΟΥ','ΑΠΡΙΛΙΟΥ','ΜΑΪΟΥ','ΙΟΥΝΙΟΥ','ΙΟΥΛΙΟΥ','ΑΥΓΟΥΣΤΟΥ','ΣΕΠΤΕΜΒΡΙΟΥ','ΟΚΤΩΒΡΙΟΥ','ΝΟΕΜΒΡΙΟΥ','ΔΕΚΕΜΒΡΙΟΥ'];
const norm = s => String(s == null ? '' : s).replace(/\s+/g, ' ').trim().toUpperCase();

// Πίνακας με κεφαλίδα: κάθε γραμμή γίνεται {ΤΙΤΛΟΣ: τιμή}. Οι στήλες βρίσκονται από τον τίτλο.
function table(sheet, hdrRow, keyCol) {
  const c = sheet.cells, hdr = c[hdrRow] || {};
  const titles = {};
  for (const k of Object.keys(hdr)) { const t = norm(hdr[k]); if (t && !(t in titles)) titles[k] = t; }
  const rows = [];
  for (const r of Object.keys(c).map(Number).sort((a, b) => a - b)) {
    if (r <= hdrRow) continue;
    const row = c[r];
    if (row[keyCol] == null || String(row[keyCol]).trim() === '') continue;
    const o = { _r: r };
    for (const k of Object.keys(row)) o[titles[k] || ('#' + k)] = row[k];
    rows.push(o);
  }
  return rows;
}

// μήνας ενός tab: από τα B2/B3 (όπως το Resolve-MhnasEtos), όχι από το όνομα
function tabMina(name, sheet) {
  if (/^ΑΝΤΙΓΡΑΦΟ|^ΑΡΧΕΙΟ|^ΛΙΣΤΕΣ/.test(name)) return null;
  const c = sheet.cells;
  const ms = norm((c[2] || {})[2]);
  let m = MHNES_ON.indexOf(ms) + 1; if (!m) m = MHNES_GEN.indexOf(ms) + 1;
  if (!m && /^\d+$/.test(ms)) m = +ms;
  const y = +((c[3] || {})[2]);
  if (!(m >= 1 && m <= 12) || !(y > 2000)) return null;
  return `${y}-${String(m).padStart(2, '0')}`;
}

// Από κάθε αρχείο βγαίνει το δικό του κομμάτι· έτσι ενημερώνεται και ένα-ένα.
const PARTS = {
  dyn(b) {
    if (!b.sheets['ΡΥΘΜΙΣΕΙΣ'] || !b.sheets['ΟΠΛΙΤΕΣ'] || !b.sheets['ΣΤΕΛΕΧΗ']) throw new Error('δεν έχει φύλλα ΡΥΘΜΙΣΕΙΣ / ΟΠΛΙΤΕΣ / ΣΤΕΛΕΧΗ');
    const ryth = {};
    const c = b.sheets['ΡΥΘΜΙΣΕΙΣ'].cells;
    for (let r = 1; r <= 60; r++) {
      const row = c[r]; if (!row || row[1] == null) continue;
      const k = String(row[1]).trim().toUpperCase(); if (!k) continue;
      ryth[k] = row[2] == null ? null : row[2];
    }
    return { ryth, opl: table(b.sheets['ΟΠΛΙΤΕΣ'], 5, 2), ste: table(b.sheets['ΣΤΕΛΕΧΗ'], 5, 2) };
  },
  yp(b) {
    if (!b.sheets['ΥΠΗΡΕΣΙΕΣ']) throw new Error('δεν έχει φύλλο ΥΠΗΡΕΣΙΕΣ');
    return { yp: table(b.sheets['ΥΠΗΡΕΣΙΕΣ'], 5, 1) };
  },
  so(b) {
    const months = {};
    for (const name of b.order) {
      const sh = b.sheets[name], key = tabMina(name, sh); if (!key) continue;
      const c = sh.cells, rows = [];
      let epCol = 34;
      for (const k of Object.keys(c[4] || {})) if (norm(c[4][k]) === 'ΕΠΙΣΤΡΟΦΗ') epCol = +k;
      for (const r of Object.keys(c).map(Number).sort((a, b) => a - b)) {
        if (r < 6) continue;
        const row = c[r], on = String(row[2] == null ? '' : row[2]).trim();
        if (!on) continue;
        const d = [];
        for (let i = 0; i < 31; i++) { const v = row[3 + i]; d.push(v == null ? '' : String(v).trim()); }
        while (d.length && d[d.length - 1] === '') d.pop();
        rows.push({ on, d, ep: row[epCol] == null ? '' : row[epCol] });
      }
      months[key] = rows;
    }
    if (!Object.keys(months).length) throw new Error('δεν βρέθηκε κανένας μήνας (Β2 μήνας, Β3 έτος)');
    return { months };
  },
  ss(b) {
    const months = {};
    for (const name of b.order) {
      const sh = b.sheets[name], key = tabMina(name, sh); if (!key) continue;
      const c = sh.cells, cols = {};
      for (const k of Object.keys(c[4] || {})) { const kod = norm(c[4][k]); if (kod) cols[kod] = +k; }
      const ste = {};
      for (const [kod, col] of Object.entries(cols)) {
        const d = [];
        for (let i = 0; i < 31; i++) { const v = (c[6 + i] || {})[col]; d.push(v == null ? '' : String(v).trim()); }
        while (d.length && d[d.length - 1] === '') d.pop();
        if (d.length) ste[kod] = d;
      }
      months[key] = ste;
    }
    if (!Object.keys(months).length) throw new Error('δεν βρέθηκε κανένας μήνας (Β2 μήνας, Β3 έτος)');
    return { months };
  },
  ob(b) {
    if (!b.sheets['ΟΠΛΑ']) throw new Error('δεν έχει φύλλο ΟΠΛΑ');
    const opla = { sheets: {} };
    for (const n of b.order) if (b.sheets[n].state === 'visible') opla.sheets[n] = b.sheets[n].cells;
    return { opla };
  },
};

// Τι αρχείο είναι: πρώτα από το όνομα, μετά από τα φύλλα του.
const strip = s => norm(s).normalize('NFD').replace(/[̀-ͯ]/g, '');
function eidos(fileName, b) {
  const n = strip(fileName);
  if (/ΟΠΛΙΤ/.test(n) && /ΣΕΝΤΟΝ/.test(n)) return 'so';
  if (/ΣΤΕΛΕΧ/.test(n) && /ΣΕΝΤΟΝ/.test(n)) return 'ss';
  if (/ΔΥΝΑΜ/.test(n)) return 'dyn';
  if (/ΟΠΛΑ/.test(n)) return 'ob';
  if (/ΥΠΗΡΕΣΙΕΣ/.test(n)) return 'yp';
  if (b) {
    const s = b.sheets;
    if (s['ΡΥΘΜΙΣΕΙΣ'] && s['ΟΠΛΙΤΕΣ'] && s['ΣΤΕΛΕΧΗ']) return 'dyn';
    if (s['ΟΠΛΑ']) return 'ob';
    if (s['ΥΠΗΡΕΣΙΕΣ']) return 'yp';
  }
  return null;
}

// Ενώνει τα κομμάτια στα στοιχεία της εφαρμογής (ίδια μορφή με το data.js).
function merge(parts, exported) {
  const p = k => (parts[k] && parts[k].v) || {};
  const months = {};
  for (const [k, rows] of Object.entries(p('so').months || {})) (months[k] = months[k] || {}).opl = rows;
  for (const [k, ste] of Object.entries(p('ss').months || {})) (months[k] = months[k] || {}).ste = ste;
  return {
    exported,
    ryth: p('dyn').ryth || {},
    yp: p('yp').yp || [],
    opl: p('dyn').opl || [],
    ste: p('dyn').ste || [],
    months,
    opla: p('ob').opla || null,
  };
}

const ONOMATA = { dyn: 'ΔΥΝΑΜΗ', yp: 'ΥΠΗΡΕΣΙΕΣ', so: 'ΣΕΝΤΟΝΙ ΟΠΛΙΤΩΝ', ss: 'ΣΕΝΤΟΝΙ ΣΤΕΛΕΧΩΝ', ob: 'ΟΠΛΑ' };
const API = { readBook, PARTS, eidos, merge, ONOMATA };
if (typeof module !== 'undefined' && module.exports) module.exports = API; else root.LMXX = API;
})(typeof window !== 'undefined' ? window : globalThis);
