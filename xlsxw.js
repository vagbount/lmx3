// Γράφει αρχείο Excel (.xlsx) χωρίς βιβλιοθήκες: zip + XML.
// book([{ name, rows: [[τιμή | {v, s}]], cols: [πλάτη], freeze: {r, c}, merges: ['A1:C1'] }]) -> Buffer
// Στυλ (s): 'b' έντονο, 'h' κεφαλίδα, 'c' κελί με περίγραμμα, 'cc' κεντραρισμένο, 'we' Σαββατοκύριακο,
//           'wec' Σαββατοκύριακο κεντραρισμένο, 't' τίτλος, 'x' διαγραμμένο κόκκινο, 'cb' έντονο με περίγραμμα,
//           'cbc' έντονο κεντραρισμένο με περίγραμμα, 'miss' γκρι πλάγιο
// Δουλεύει και στον server (Node, με συμπίεση) και στον browser του κινητού (χωρίς συμπίεση, το ίδιο έγκυρο).
(function (root) {
'use strict';
const zlib = typeof module !== 'undefined' && module.exports && typeof require === 'function' ? require('zlib') : null;
const utf8 = s => new TextEncoder().encode(String(s));
function concat(parts) { let n = 0; for (const p of parts) n += p.length; const out = new Uint8Array(n); let o = 0; for (const p of parts) { out.set(p, o); o += p.length; } return out; }

const STYLE = { '': 0, b: 1, h: 2, c: 3, we: 4, cc: 5, wec: 6, t: 7, x: 8, cb: 9, cbc: 10, miss: 11 };

const STYLES_XML = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
<fonts count="5">
<font><sz val="10"/><name val="Calibri"/><family val="2"/></font>
<font><b/><sz val="10"/><name val="Calibri"/><family val="2"/></font>
<font><b/><sz val="14"/><name val="Calibri"/><family val="2"/></font>
<font><strike/><sz val="10"/><color rgb="FFC00000"/><name val="Calibri"/><family val="2"/></font>
<font><i/><sz val="10"/><color rgb="FF808080"/><name val="Calibri"/><family val="2"/></font>
</fonts>
<fills count="4">
<fill><patternFill patternType="none"/></fill>
<fill><patternFill patternType="gray125"/></fill>
<fill><patternFill patternType="solid"><fgColor rgb="FFD9D9D9"/><bgColor indexed="64"/></patternFill></fill>
<fill><patternFill patternType="solid"><fgColor rgb="FFFCE4D6"/><bgColor indexed="64"/></patternFill></fill>
</fills>
<borders count="2">
<border><left/><right/><top/><bottom/><diagonal/></border>
<border><left style="thin"><color rgb="FF969696"/></left><right style="thin"><color rgb="FF969696"/></right><top style="thin"><color rgb="FF969696"/></top><bottom style="thin"><color rgb="FF969696"/></bottom><diagonal/></border>
</borders>
<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>
<cellXfs count="12">
<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>
<xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1"/>
<xf numFmtId="0" fontId="1" fillId="2" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center" wrapText="1"/></xf>
<xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyBorder="1" applyAlignment="1"><alignment vertical="center"/></xf>
<xf numFmtId="0" fontId="0" fillId="3" borderId="1" xfId="0" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>
<xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>
<xf numFmtId="0" fontId="1" fillId="3" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center" wrapText="1"/></xf>
<xf numFmtId="0" fontId="2" fillId="0" borderId="0" xfId="0" applyFont="1"/>
<xf numFmtId="0" fontId="3" fillId="0" borderId="1" xfId="0" applyFont="1" applyBorder="1"/>
<xf numFmtId="0" fontId="1" fillId="0" borderId="1" xfId="0" applyFont="1" applyBorder="1"/>
<xf numFmtId="0" fontId="1" fillId="0" borderId="1" xfId="0" applyFont="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>
<xf numFmtId="0" fontId="4" fillId="0" borderId="1" xfId="0" applyFont="1" applyBorder="1"/>
</cellXfs>
<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles>
</styleSheet>`;

const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
  .replace(/[\x00-\x08\x0b\x0c\x0e-\x1f]/g, '');
function colName(n) { let s = ''; n++; while (n > 0) { const m = (n - 1) % 26; s = String.fromCharCode(65 + m) + s; n = Math.floor((n - 1) / 26); } return s; }

function sheetXml(sh) {
  const rows = sh.rows || [];
  let x = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">';
  if (sh.freeze && (sh.freeze.r || sh.freeze.c)) {
    const r = sh.freeze.r || 0, c = sh.freeze.c || 0;
    x += '<sheetViews><sheetView workbookViewId="0"><pane' + (c ? ' xSplit="' + c + '"' : '') + (r ? ' ySplit="' + r + '"' : '') +
      ' topLeftCell="' + colName(c) + (r + 1) + '" activePane="' + (r && c ? 'bottomRight' : r ? 'bottomLeft' : 'topRight') + '" state="frozen"/></sheetView></sheetViews>';
  }
  x += '<sheetFormatPr defaultRowHeight="15"/>';
  if (sh.cols && sh.cols.length) x += '<cols>' + sh.cols.map((w, i) => w ? '<col min="' + (i + 1) + '" max="' + (i + 1) + '" width="' + w + '" customWidth="1"/>' : '').join('') + '</cols>';
  x += '<sheetData>';
  rows.forEach((row, ri) => {
    if (!row) return;
    let cells = '';
    row.forEach((cell, ci) => {
      if (cell == null) return;
      let v = cell, s = 0;
      if (typeof cell === 'object' && !(cell instanceof Date)) { v = cell.v; s = STYLE[cell.s] || 0; }
      const ref = colName(ci) + (ri + 1), sa = s ? ' s="' + s + '"' : '';
      if (v == null || v === '') { if (s) cells += '<c r="' + ref + '"' + sa + '/>'; return; }
      if (typeof v === 'number' && isFinite(v)) cells += '<c r="' + ref + '"' + sa + '><v>' + v + '</v></c>';
      else cells += '<c r="' + ref + '"' + sa + ' t="inlineStr"><is><t xml:space="preserve">' + esc(v) + '</t></is></c>';
    });
    const ht = sh.heights && sh.heights[ri] ? ' ht="' + sh.heights[ri] + '" customHeight="1"' : '';
    x += '<row r="' + (ri + 1) + '"' + ht + '>' + cells + '</row>';
  });
  x += '</sheetData>';
  if (sh.merges && sh.merges.length) x += '<mergeCells count="' + sh.merges.length + '">' + sh.merges.map(m => '<mergeCell ref="' + m + '"/>').join('') + '</mergeCells>';
  x += '<pageMargins left="0.4" right="0.4" top="0.5" bottom="0.5" header="0.2" footer="0.2"/>';
  if (sh.landscape) x += '<pageSetup paperSize="9" orientation="landscape" fitToWidth="1" fitToHeight="0"/>';
  x += '</worksheet>';
  return x;
}

// ---------------------------------------------------------------- zip
const CRC = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
function crc32(buf) { let c = 0xffffffff; for (let i = 0; i < buf.length; i++) c = CRC[(c ^ buf[i]) & 0xff] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; }
function zip(files) {
  const locals = [], centrals = []; let off = 0;
  const now = new Date();
  const dtime = (now.getHours() << 11) | (now.getMinutes() << 5) | (now.getSeconds() >> 1);
  const ddate = ((now.getFullYear() - 1980) << 9) | ((now.getMonth() + 1) << 5) | now.getDate();
  for (const [name, content] of files) {
    const data = utf8(content), nm = utf8(name), crc = crc32(data);
    const comp = zlib ? new Uint8Array(zlib.deflateRawSync(data)) : data, method = zlib ? 8 : 0;
    const lh = new Uint8Array(30), L = new DataView(lh.buffer);
    L.setUint32(0, 0x04034b50, true); L.setUint16(4, 20, true); L.setUint16(6, 0x0800, true); L.setUint16(8, method, true);
    L.setUint16(10, dtime, true); L.setUint16(12, ddate, true); L.setUint32(14, crc, true); L.setUint32(18, comp.length, true);
    L.setUint32(22, data.length, true); L.setUint16(26, nm.length, true); L.setUint16(28, 0, true);
    locals.push(lh, nm, comp);
    const ch = new Uint8Array(46), C = new DataView(ch.buffer);
    C.setUint32(0, 0x02014b50, true); C.setUint16(4, 20, true); C.setUint16(6, 20, true); C.setUint16(8, 0x0800, true); C.setUint16(10, method, true);
    C.setUint16(12, dtime, true); C.setUint16(14, ddate, true); C.setUint32(16, crc, true); C.setUint32(20, comp.length, true);
    C.setUint32(24, data.length, true); C.setUint16(28, nm.length, true); C.setUint32(42, off, true);
    centrals.push(ch, nm);
    off += 30 + nm.length + comp.length;
  }
  const cd = concat(centrals), end = new Uint8Array(22), E = new DataView(end.buffer);
  E.setUint32(0, 0x06054b50, true); E.setUint16(8, files.length, true); E.setUint16(10, files.length, true);
  E.setUint32(12, cd.length, true); E.setUint32(16, off, true);
  const out = concat([...locals, cd, end]);
  return typeof Buffer !== 'undefined' ? Buffer.from(out.buffer, out.byteOffset, out.length) : out;
}

function book(sheets) {
  if (!sheets || !sheets.length) throw new Error('χωρίς φύλλα');
  const used = new Set();
  const names = sheets.map((s, i) => {
    let n = String(s.name || 'Φύλλο' + (i + 1)).replace(/[\\/?*\[\]:]/g, ' ').slice(0, 31).trim() || 'Φύλλο' + (i + 1);
    let base = n, k = 2; while (used.has(n.toUpperCase())) n = base.slice(0, 28) + ' ' + k++;
    used.add(n.toUpperCase()); return n;
  });
  const files = [
    ['[Content_Types].xml', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>' +
      sheets.map((_, i) => '<Override PartName="/xl/worksheets/sheet' + (i + 1) + '.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>').join('') + '</Types>'],
    ['_rels/.rels', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>'],
    ['xl/workbook.xml', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>' +
      names.map((n, i) => '<sheet name="' + esc(n) + '" sheetId="' + (i + 1) + '" r:id="rId' + (i + 1) + '"/>').join('') + '</sheets></workbook>'],
    ['xl/_rels/workbook.xml.rels', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
      sheets.map((_, i) => '<Relationship Id="rId' + (i + 1) + '" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet' + (i + 1) + '.xml"/>').join('') +
      '<Relationship Id="rId' + (sheets.length + 1) + '" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>'],
    ['xl/styles.xml', STYLES_XML],
    ...sheets.map((s, i) => ['xl/worksheets/sheet' + (i + 1) + '.xml', sheetXml(s)]),
  ];
  return zip(files);
}

const api = { book, colName };
if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.LMXXW = api;
})(typeof window !== 'undefined' ? window : globalThis);
