// Αποστολή στοιχείων στην εφαρμογή κινητού (https://vagbount.github.io/lmx3/).
// Ίδια μορφή με το sync.js του «ΛΜΧ3 ΚΙΝΗΤΟ»: stoixeia.bin =
//   "LMX1" · salt(16) · επαναλήψεις(4, big-endian) · iv(12) · AES-256-GCM(gzip(JSON)) με το tag στο τέλος.
// Κλειδί: PBKDF2-SHA256 από τον κωδικό του ΚΩΔΙΚΟΣ.txt. Αν ο κωδικός δεν άλλαξε, κρατιέται το ίδιο salt,
// ώστε τα κινητά να μη χρειαστεί να τον ξαναγράψουν.
// Χωρίς ίντερνετ ή χωρίς τον φάκελο «ΛΜΧ3 ΚΙΝΗΤΟ» (π.χ. σε φλασάκι) απλώς δεν στέλνει.
'use strict';
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const zlib = require('zlib');
const { execFile } = require('child_process');

let store = null, timer = null, running = null, pending = false;
const DELAY = 90 * 1000;   // περιμένει 1,5' μετά την τελευταία αλλαγή

const stateFile = () => path.join(store.DATA_DIR, 'κινητό.json');
function loadState() { try { return JSON.parse(fs.readFileSync(stateFile(), 'utf8')); } catch (e) { return { log: [] }; } }
function saveState(s) { try { fs.writeFileSync(stateFile(), JSON.stringify(s, null, 1)); } catch (e) { } }
function log(s, msg, ok) {
  s.log = s.log || [];
  s.log.unshift({ t: new Date().toISOString(), ok: !!ok, msg });
  s.log = s.log.slice(0, 30);
}

function where() {
  const P = store.paths();
  const pw = path.join(P.kinito, 'ΚΩΔΙΚΟΣ.txt'), repo = path.join(P.kinito, 'UNIVERSAL');
  return { dir: P.kinito, pwFile: pw, repo, bin: path.join(repo, 'stoixeia.bin'),
    ok: fs.existsSync(pw) && fs.existsSync(path.join(repo, '.git')) };
}
function readPassword(f) {
  const line = fs.readFileSync(f, 'utf8').replace(/^\uFEFF/, '').split(/\r?\n/).map(s => s.trim()).find(Boolean) || '';
  return line;
}
const normCode = s => String(s).normalize('NFC').toLowerCase().replace(/[\s\-_.]/g, '');

// τα στοιχεία στη μορφή του κινητού (όπως τα έβγαζε το sync.js από τα Excel)
function parts(data) {
  const date = Date.parse(data.exported) || Date.now();
  const so = {}, ss = {};
  for (const [k, m] of Object.entries(data.months || {})) { if (m.opl) so[k] = m.opl; if (m.ste) ss[k] = m.ste; }
  const P = v => ({ v, date });
  const out = { dyn: P({ ryth: data.ryth || {}, opl: data.opl || [], ste: data.ste || [] }), yp: P({ yp: data.yp || [] }), so: P({ months: so }), ss: P({ months: ss }) };
  const ol = data.opla;
  if (ol && ol.list && ol.list.length) {
    const OPLA = {}, RY = {};
    ol.list.forEach((x, i) => {
      const r = 6 + i, k = ['ΠΑΡΟΝ', 'ΥΠΗΡΕΣΙΑ', 'ΑΟΤ'].indexOf(x.Katastasi);
      OPLA[r] = { 1: i + 1, 2: x.Vathmos || '', 3: x.Onoma || '', 4: x.Typos || '', 5: x.Arithmos || '', 6: x.Oplovast || '', 7: x.Thesi || '', 8: x.Paratir || '' };
      OPLA[r][9 + Math.max(0, k)] = '☑';
    });
    Object.keys(ol.ryth || {}).forEach((key, i) => { RY[i + 1] = { 1: key, 2: ol.ryth[key] }; });
    out.ob = P({ opla: { sheets: { 'ΟΠΛΑ': OPLA, 'ΡΥΘΜΙΣΕΙΣ': RY } } });
  }
  return out;
}

function git(repo, args, timeout = 60000) {
  return new Promise((resolve, reject) => {
    execFile('git', ['-C', repo, ...args], { timeout, windowsHide: true, env: Object.assign({}, process.env, { GIT_TERMINAL_PROMPT: '0', GCM_INTERACTIVE: 'never' }) },
      (e, so, se) => e ? reject(new Error((se || so || e.message).toString().trim().split('\n').slice(-2).join(' '))) : resolve(String(so)));
  });
}

// stoixeia.bin: τα κομμάτια της παλιάς εφαρμογής κινητού (parts) και όλα τα στοιχεία του ΛΜΧ4 (lmx4)
function makeBin(w, code, data) {
  // salt / επαναλήψεις: όπως στο υπάρχον stoixeia.bin, αν ανοίγει με τον ίδιο κωδικό (τα κινητά κρατούν το κλειδί)
  let salt = null, it = 600000;
  try {
    const old = fs.readFileSync(w.bin);
    if (old.length > 52 && old.subarray(0, 4).toString('latin1') === 'LMX1') {
      const s0 = old.subarray(4, 20), it0 = old.readUInt32BE(20), iv0 = old.subarray(24, 36), ct0 = old.subarray(36);
      const k0 = crypto.pbkdf2Sync(code, s0, it0, 32, 'sha256');
      const dc = crypto.createDecipheriv('aes-256-gcm', k0, iv0);
      dc.setAuthTag(ct0.subarray(ct0.length - 16));
      dc.update(ct0.subarray(0, ct0.length - 16)); dc.final();
      salt = Buffer.from(s0); it = it0;
    }
  } catch (e) { salt = null; it = 600000; }
  if (!salt) salt = crypto.randomBytes(16);
  const key = crypto.pbkdf2Sync(code, salt, it, 32, 'sha256');
  const iv = crypto.randomBytes(12);
  const plain = zlib.gzipSync(Buffer.from(JSON.stringify({ v: 1, t: new Date().toISOString(), apo: 'ΛΜΧ4', parts: parts(data), lmx4: data }), 'utf8'), { level: 9 });
  const c = crypto.createCipheriv('aes-256-gcm', key, iv);
  const ct = Buffer.concat([c.update(plain), c.final(), c.getAuthTag()]);
  const head = Buffer.alloc(24); head.write('LMX1', 0, 'latin1'); salt.copy(head, 4); head.writeUInt32BE(it, 20);
  return Buffer.concat([head, iv, ct]);
}
// commit και αποστολή στο site (main). Μόνο-στοιχεία: όπως το sync.js, κρατιέται μία αποστολή στο ιστορικό (amend).
async function pushRepo(w, msg, files, dataOnly) {
  await git(w.repo, ['add', '--', ...files]);
  if ((await git(w.repo, ['diff', '--cached', '--name-only', '--', ...files])).trim()) {
    const prev = (await git(w.repo, ['log', '-1', '--format=%s'])).trim();
    const only = (await git(w.repo, ['diff-tree', '--no-commit-id', '--name-only', '-r', 'HEAD'])).trim();
    if (dataOnly && /^Στοιχεία ΛΜΧ[34]/.test(prev) && only === 'stoixeia.bin') await git(w.repo, ['commit', '-q', '--amend', '-m', msg, '--', ...files]);
    else await git(w.repo, ['commit', '-q', '-m', msg, '--', ...files]);
  }
  try { await git(w.repo, ['push', '-q', '--force-with-lease', 'origin', 'HEAD:main'], 120000); }
  catch (e) {
    // κάτι άλλαξε στο site από αλλού: τα δικά μας μπαίνουν πάνω στο τελευταίο main
    await git(w.repo, ['fetch', '-q', 'origin', 'main'], 120000);
    await git(w.repo, ['rebase', '-X', 'theirs', 'origin/main'], 120000).catch(async x => { await git(w.repo, ['rebase', '--abort']).catch(() => { }); throw x; });
    await git(w.repo, ['push', '-q', '--force-with-lease', 'origin', 'HEAD:main'], 120000);
  }
}
const stampMin = () => store.stampT().replace(/(\d\d)(\d\d)\d\d$/, '$1:$2');

async function doSync(data, force) {
  const st = loadState();
  const w = where();
  if (!w.ok) { st.last = { t: new Date().toISOString(), ok: false, msg: 'Δεν βρέθηκε ο φάκελος «ΛΜΧ3 ΚΙΝΗΤΟ» (ΚΩΔΙΚΟΣ.txt και UNIVERSAL).' }; saveState(st); return status(); }
  if (!data || !data.yp) throw new Error('δεν υπάρχουν στοιχεία');
  const dataH = crypto.createHash('sha256').update(JSON.stringify(data)).digest('hex');
  const code = normCode(readPassword(w.pwFile));
  if (code.length < 6) throw new Error('Ο κωδικός στο ΚΩΔΙΚΟΣ.txt είναι πολύ μικρός.');
  const keyH = crypto.createHash('sha256').update(code).digest('hex');
  if (!force && st.dataH === dataH && st.keyH === keyH && st.pushed) { st.last = { t: new Date().toISOString(), ok: true, msg: 'Το κινητό έχει ήδη αυτά τα στοιχεία.' }; saveState(st); return status(); }
  const bin = makeBin(w, code, data);
  fs.writeFileSync(w.bin, bin);
  st.dataH = dataH; st.keyH = keyH; st.pushed = false;
  try {
    await pushRepo(w, 'Στοιχεία ΛΜΧ4 (κλειδωμένα) ' + stampMin(), ['stoixeia.bin'], true);
    st.pushed = true;
    st.last = { t: new Date().toISOString(), ok: true, msg: 'Ανέβηκαν στο site (' + Math.round(bin.length / 1024) + ' KB). Στο κινητό σε 1-2 λεπτά.' };
    log(st, st.last.msg, true);
  } catch (e) {
    st.last = { t: new Date().toISOString(), ok: false, msg: 'Γράφτηκαν τοπικά, αλλά δεν ανέβηκαν (χωρίς ίντερνετ;): ' + e.message };
    log(st, st.last.msg, false);
  }
  saveState(st);
  return status();
}

// ------------------------------------------------------------ η εφαρμογή κινητού (ο ΛΜΧ4 για κινητό)
// «Φτιάξε νέο αρχείο κινητού»: παίρνει τις σελίδες του ΛΜΧ4 (app) και τον σκελετό του κινητού (kinito),
// και τα γράφει στο site μαζί με τα στοιχεία. Κάθε φορά που ο ΛΜΧ4 αποκτά κάτι νέο, έτσι το παίρνει και το κινητό.
const APP_DIR = path.join(__dirname, '..', 'app'), KIN_DIR = path.join(__dirname, '..', 'kinito');
const APP_FILES = ['engine.js', 'render.js', 'xlsxw.js', 'core.js', 'grid.js', 'pages.js', 'pages3.js', 'pages2.js', 'app.css', 'bold.js', 'lib/jspdf.umd.min.js', 'lib/vfs_fonts.js'];
const KIN_FILES = ['phone.js', 'phone.css', 'manifest.webmanifest', 'icon.svg'];
function appBuild(preview) {
  const files = {};
  for (const f of APP_FILES) files[f] = fs.readFileSync(path.join(APP_DIR, f));
  for (const f of KIN_FILES) files[f] = fs.readFileSync(path.join(KIN_DIR, f));
  const h = crypto.createHash('sha256');
  for (const k of Object.keys(files).sort()) h.update(k).update(files[k]);
  h.update(fs.readFileSync(path.join(KIN_DIR, 'index.html'))).update(fs.readFileSync(path.join(KIN_DIR, 'sw.js')));
  const V = h.digest('hex').slice(0, 10);
  files['index.html'] = Buffer.from(fs.readFileSync(path.join(KIN_DIR, 'index.html'), 'utf8')
    .replace(/__V__/g, V).replace('__PREVIEW__', preview ? '<script>window.LMX4_PREVIEW = 1;</script>\n' : ''), 'utf8');
  const cached = ['./', 'index.html', 'manifest.webmanifest', 'icon.svg', 'bold.js', 'lib/jspdf.umd.min.js', 'lib/vfs_fonts.js']
    .concat(['app.css', 'phone.css', 'phone.js', 'engine.js', 'render.js', 'xlsxw.js', 'core.js', 'grid.js', 'pages.js', 'pages3.js', 'pages2.js'].map(f => f + '?v=' + V));
  files['sw.js'] = Buffer.from(fs.readFileSync(path.join(KIN_DIR, 'sw.js'), 'utf8').replace(/__V__/g, V).replace('__FILES__', JSON.stringify(cached)), 'utf8');
  return { V, files };
}
async function publishApp(data) {
  const st = loadState(), w = where();
  if (!w.ok) throw new Error('Δεν βρέθηκε ο φάκελος «ΛΜΧ3 ΚΙΝΗΤΟ» (ΚΩΔΙΚΟΣ.txt και UNIVERSAL).');
  if (!data || !data.yp) throw new Error('δεν υπάρχουν στοιχεία');
  const code = normCode(readPassword(w.pwFile));
  if (code.length < 6) throw new Error('Ο κωδικός στο ΚΩΔΙΚΟΣ.txt είναι πολύ μικρός.');
  if (running) await running.catch(() => { });
  clearTimeout(timer); timer = null; pending = false;
  const { V, files } = appBuild(false);
  for (const [f, b] of Object.entries(files)) { const p = path.join(w.repo, f); fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, b); }
  fs.writeFileSync(w.bin, makeBin(w, code, data));
  const list = Object.keys(files).concat(['stoixeia.bin']);
  try {
    await pushRepo(w, 'Εφαρμογή κινητού από τον ΛΜΧ4 (έκδοση ' + V + ') ' + stampMin(), list, false);
  } catch (e) {
    st.app = { t: new Date().toISOString(), ok: false, V, msg: 'Γράφτηκε στο laptop, αλλά δεν ανέβηκε (χωρίς ίντερνετ;): ' + e.message };
    log(st, st.app.msg, false); saveState(st);
    throw new Error(st.app.msg);
  }
  st.dataH = crypto.createHash('sha256').update(JSON.stringify(data)).digest('hex'); st.keyH = crypto.createHash('sha256').update(code).digest('hex'); st.pushed = true;
  st.app = { t: new Date().toISOString(), ok: true, V, msg: 'Νέα εφαρμογή κινητού στο site (έκδοση ' + V + '). Τα κινητά την παίρνουν μόνα τους μόλις ανοίξουν τη σελίδα (με ίντερνετ).' };
  st.last = { t: st.app.t, ok: true, msg: 'Ανέβηκαν στο site μαζί με τη νέα εφαρμογή.' };
  log(st, st.app.msg, true); saveState(st);
  return status();
}

function status() {
  if (!store) return {};
  const s = loadState(), w = where();
  return { ok: w.ok, dir: w.dir, auto: !!store.settings().autoKinito, pending, last: s.last || null, app: s.app || null, appV: appBuild(false).V, log: (s.log || []).slice(0, 10) };
}
function init(st) { store = st; }
function changed(data) {
  if (!store || !store.settings().autoKinito || !where().ok) return;
  pending = true;
  clearTimeout(timer);
  timer = setTimeout(() => { syncNow(data).catch(() => { }); }, DELAY);
}
async function syncNow(data) {
  clearTimeout(timer); timer = null;
  if (running) await running.catch(() => { });
  pending = false;
  running = doSync(data || store.load().data, false);
  try { return await running; } finally { running = null; }
}
// πριν κλείσει ο server: ό,τι περιμένει, φεύγει τώρα (με όριο χρόνου)
async function flush() {
  if (!pending) return;
  await Promise.race([syncNow(store.load().data), new Promise(r => setTimeout(r, 45000))]);
}

module.exports = { init, status, changed, syncNow, flush, parts, appBuild, publishApp };
