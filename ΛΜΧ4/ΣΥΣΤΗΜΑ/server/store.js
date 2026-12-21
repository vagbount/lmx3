// Τα στοιχεία του ΛΜΧ4: ένα αρχείο JSON στον φάκελο ΔΕΔΟΜΕΝΑ, με αντίγραφα ασφαλείας.
// Μορφή στοιχείων: ίδια με του ΛΜΧ3 κινητό (ryth, yp, opl, ste, months, opla) + λίστες (vathmoi, wraria).
'use strict';
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..', '..');          // ο φάκελος ΛΜΧ4
const DATA_DIR = path.join(ROOT, 'ΔΕΔΟΜΕΝΑ');
const FILE = path.join(DATA_DIR, 'ΛΜΧ4.json');
const BACKUPS = path.join(DATA_DIR, 'ΑΝΤΙΓΡΑΦΑ ΑΣΦΑΛΕΙΑΣ');
const SETTINGS = path.join(DATA_DIR, 'ρυθμίσεις εφαρμογής.json');
const KEEP_DAILY = 120;

const DEF_SETTINGS = {
  lmx3: '..\\ΛΜΧ3',                 // από πού γίνεται η εισαγωγή (σχετικά με τον φάκελο ΛΜΧ4)
  kinito: '..\\ΛΜΧ3 ΚΙΝΗΤΟ',        // ο φάκελος της εφαρμογής κινητού (ΚΩΔΙΚΟΣ.txt και UNIVERSAL)
  print: 'ΠΡΟΣ ΕΚΤΥΠΩΣΗ',
  archive: 'ΑΡΧΕΙΟ',
  autoKinito: true,                 // στέλνει μόνο του στο κινητό μετά από αλλαγές
  flashaki: 'ΥΠΗΡΕΣΙΕΣ',            // αν βρεθεί φλασάκι με αυτό το όνομα, αντιγράφει εκεί τα PDF
};

let cache = null;   // { data, ver, saved }

const pad2 = n => String(n).padStart(2, '0');
const stamp = (d = new Date()) => d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate());
const stampT = (d = new Date()) => stamp(d) + ' ' + pad2(d.getHours()) + pad2(d.getMinutes()) + pad2(d.getSeconds());

function writeAtomic(p, text) {
  const tmp = p + '.tmp';
  fs.writeFileSync(tmp, text);
  try { fs.renameSync(tmp, p); }
  catch (e) { fs.copyFileSync(tmp, p); fs.unlinkSync(tmp); }   // π.χ. φλασάκι FAT
}

function emptyData() {
  return { lmx4: 1, exported: null, ryth: {}, yp: [], opl: [], ste: [], months: {}, opla: { list: [], ryth: {} }, vathmoi: [], wraria: [] };
}

function init() {
  fs.mkdirSync(BACKUPS, { recursive: true });
  load();
}
function load() {
  if (cache) return cache;
  let data = null, saved = null;
  if (fs.existsSync(FILE)) {
    try { data = JSON.parse(fs.readFileSync(FILE, 'utf8')); saved = fs.statSync(FILE).mtime.toISOString(); }
    catch (e) {
      // χαλασμένο αρχείο: κρατιέται στην άκρη, φορτώνει το τελευταίο αντίγραφο
      const bad = path.join(BACKUPS, 'ΧΑΛΑΣΜΕΝΟ ' + stampT() + '.json');
      try { fs.copyFileSync(FILE, bad); } catch (x) { }
      const last = backups()[0];
      if (last) { data = JSON.parse(fs.readFileSync(path.join(BACKUPS, last.name), 'utf8')); saved = last.t; }
    }
  }
  cache = { data: data || null, ver: data ? 1 : 0, saved };
  return cache;
}
function save(data, ver, reason) {
  load();
  if (cache.ver && ver !== cache.ver) return { conflict: true, ver: cache.ver };
  if (!data || typeof data !== 'object' || !Array.isArray(data.yp)) throw new Error('άκυρα στοιχεία');
  fs.mkdirSync(BACKUPS, { recursive: true });
  // ένα αντίγραφο την ημέρα (το πρώτο σώσιμο της ημέρας κρατάει ό,τι υπήρχε πριν)
  const daily = path.join(BACKUPS, 'ΛΜΧ4 ' + stamp() + '.json');
  if (fs.existsSync(FILE) && !fs.existsSync(daily)) { try { fs.copyFileSync(FILE, daily); } catch (e) { } prune(); }
  if (reason && fs.existsSync(FILE)) { try { fs.copyFileSync(FILE, path.join(BACKUPS, 'ΠΡΙΝ ' + reasonName(reason) + ' ' + stampT() + '.json')); } catch (e) { } }
  data.lmx4 = 1;
  data.exported = new Date().toISOString();
  writeAtomic(FILE, JSON.stringify(data));
  cache = { data, ver: (cache.ver || 0) + 1, saved: data.exported };
  return { ver: cache.ver, saved: cache.saved };
}
const reasonName = r => String(r).replace(/[\\/:*?"<>|]/g, ' ').trim().slice(0, 40).toUpperCase();
function prune() {
  const daily = backups().filter(b => /^ΛΜΧ4 \d{4}-\d{2}-\d{2}\.json$/.test(b.name));
  for (const b of daily.slice(KEEP_DAILY)) { try { fs.unlinkSync(path.join(BACKUPS, b.name)); } catch (e) { } }
  const prin = backups().filter(b => /^ΠΡΙΝ /.test(b.name));
  for (const b of prin.slice(40)) { try { fs.unlinkSync(path.join(BACKUPS, b.name)); } catch (e) { } }
}
function backups() {
  let es = []; try { es = fs.readdirSync(BACKUPS); } catch (e) { return []; }
  return es.filter(n => n.endsWith('.json')).map(n => { const st = fs.statSync(path.join(BACKUPS, n)); return { name: n, size: st.size, t: st.mtime.toISOString() }; })
    .sort((a, b) => b.t.localeCompare(a.t));
}
function backupNow(label) {
  if (!fs.existsSync(FILE)) throw new Error('δεν υπάρχουν ακόμα στοιχεία');
  fs.mkdirSync(BACKUPS, { recursive: true });
  const name = reasonName(label) + ' ' + stampT() + '.json';
  fs.copyFileSync(FILE, path.join(BACKUPS, name));
  return name;
}
function restore(name) {
  const p = path.join(BACKUPS, path.basename(String(name || '')));
  if (!fs.existsSync(p)) throw new Error('δεν βρέθηκε το αντίγραφο');
  const data = JSON.parse(fs.readFileSync(p, 'utf8'));
  load();
  const r = save(data, cache.ver, 'ΕΠΑΝΑΦΟΡΑ');
  return { ok: 1, ver: r.ver };
}

function settings() {
  let s = {};
  try { s = JSON.parse(fs.readFileSync(SETTINGS, 'utf8')); } catch (e) { }
  return Object.assign({}, DEF_SETTINGS, s);
}
function setSettings(s) {
  const cur = settings();
  for (const k of Object.keys(DEF_SETTINGS)) if (k in s) cur[k] = s[k];
  fs.mkdirSync(DATA_DIR, { recursive: true });
  writeAtomic(SETTINGS, JSON.stringify(cur, null, 1));
  return cur;
}
// σχετικές διαδρομές: ως προς τον φάκελο ΛΜΧ4 (και με \ και με /)
const resolve = p => path.resolve(ROOT, String(p || '').replace(/\\/g, path.sep));
function paths() {
  const s = settings();
  return { root: ROOT, dataDir: DATA_DIR, file: FILE, backups: BACKUPS, lmx3: resolve(s.lmx3), kinito: resolve(s.kinito),
    print: resolve(s.print), archive: resolve(s.archive) };
}

module.exports = { ROOT, DATA_DIR, init, load, save, backups, backupNow, restore, settings, setSettings, paths, emptyData, stampT };
