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

async function doSync(data, force) {
  const st = loadState();
  const w = where();
  if (!w.ok) { st.last = { t: new Date().toISOString(), ok: false, msg: 'Δεν βρέθηκε ο φάκελος «ΛΜΧ3 ΚΙΝΗΤΟ» (ΚΩΔΙΚΟΣ.txt και UNIVERSAL).' }; saveState(st); return status(); }
  if (!data || !data.yp) throw new Error('δεν υπάρχουν στοιχεία');
  const p = parts(data);
  const dataH = crypto.createHash('sha256').update(JSON.stringify(Object.fromEntries(Object.entries(p).map(([k, v]) => [k, v.v])))).digest('hex');
  const code = normCode(readPassword(w.pwFile));
  if (code.length < 6) throw new Error('Ο κωδικός στο ΚΩΔΙΚΟΣ.txt είναι πολύ μικρός.');
  const keyH = crypto.createHash('sha256').update(code).digest('hex');
  if (!force && st.dataH === dataH && st.keyH === keyH && st.pushed) { st.last = { t: new Date().toISOString(), ok: true, msg: 'Το κινητό έχει ήδη αυτά τα στοιχεία.' }; saveState(st); return status(); }

  // salt / επαναλήψεις: όπως στο υπάρχον stoixeia.bin, αν ανοίγει με τον ίδιο κωδικό
  let salt = null, it = 600000;
  try {
    const old = fs.readFileSync(w.bin);
    if (old.length > 52 && old.subarray(0, 4).toString('latin1') === 'LMX1') {
      const s0 = old.subarray(4, 20), it0 = old.readUInt32BE(20), iv0 = old.subarray(24, 36), ct0 = old.subarray(36);
      it = it0;
      const k0 = crypto.pbkdf2Sync(code, s0, it0, 32, 'sha256');
      const dc = crypto.createDecipheriv('aes-256-gcm', k0, iv0);
      dc.setAuthTag(ct0.subarray(ct0.length - 16));
      dc.update(ct0.subarray(0, ct0.length - 16)); dc.final();
      salt = Buffer.from(s0);
    }
  } catch (e) { salt = null; }
  if (!salt) salt = crypto.randomBytes(16);
  const key = crypto.pbkdf2Sync(code, salt, it, 32, 'sha256');
  const iv = crypto.randomBytes(12);
  const plain = zlib.gzipSync(Buffer.from(JSON.stringify({ v: 1, t: new Date().toISOString(), apo: 'ΛΜΧ4', parts: p }), 'utf8'));
  const c = crypto.createCipheriv('aes-256-gcm', key, iv);
  const ct = Buffer.concat([c.update(plain), c.final(), c.getAuthTag()]);
  const head = Buffer.alloc(24); head.write('LMX1', 0, 'latin1'); salt.copy(head, 4); head.writeUInt32BE(it, 20);
  fs.writeFileSync(w.bin, Buffer.concat([head, iv, ct]));

  st.dataH = dataH; st.keyH = keyH; st.pushed = false;
  const kb = Math.round((head.length + iv.length + ct.length) / 1024);
  try {
    // όπως το sync.js: στο ιστορικό μένει μόνο η τελευταία αποστολή στοιχείων (amend), push στο main
    await git(w.repo, ['add', '--', 'stoixeia.bin']);
    if ((await git(w.repo, ['diff', '--cached', '--name-only', '--', 'stoixeia.bin'])).trim()) {
      const msg = 'Στοιχεία ΛΜΧ4 (κλειδωμένα) ' + store.stampT().replace(/(\d\d)(\d\d)\d\d$/, '$1:$2');
      const prev = (await git(w.repo, ['log', '-1', '--format=%s'])).trim();
      const only = (await git(w.repo, ['diff-tree', '--no-commit-id', '--name-only', '-r', 'HEAD'])).trim();
      if (/^Στοιχεία ΛΜΧ[34]/.test(prev) && only === 'stoixeia.bin') await git(w.repo, ['commit', '-q', '--amend', '-m', msg, '--', 'stoixeia.bin']);
      else await git(w.repo, ['commit', '-q', '-m', msg, '--', 'stoixeia.bin']);
    }
    try { await git(w.repo, ['push', '-q', '--force-with-lease', 'origin', 'HEAD:main'], 90000); }
    catch (e) {
      // κάτι άλλαξε στο site από αλλού: τα στοιχεία μας μπαίνουν πάνω στο τελευταίο main
      await git(w.repo, ['fetch', '-q', 'origin', 'main'], 90000);
      await git(w.repo, ['rebase', '-X', 'theirs', 'origin/main'], 90000).catch(async x => { await git(w.repo, ['rebase', '--abort']).catch(() => { }); throw x; });
      await git(w.repo, ['push', '-q', '--force-with-lease', 'origin', 'HEAD:main'], 90000);
    }
    st.pushed = true;
    st.last = { t: new Date().toISOString(), ok: true, msg: 'Ανέβηκαν στο site (' + kb + ' KB). Στο κινητό σε 1-2 λεπτά.' };
    log(st, st.last.msg, true);
  } catch (e) {
    st.last = { t: new Date().toISOString(), ok: false, msg: 'Γράφτηκαν τοπικά, αλλά δεν ανέβηκαν (χωρίς ίντερνετ;): ' + e.message };
    log(st, st.last.msg, false);
  }
  saveState(st);
  return status();
}

function status() {
  if (!store) return {};
  const s = loadState(), w = where();
  return { ok: w.ok, dir: w.dir, auto: !!store.settings().autoKinito, pending, last: s.last || null, log: (s.log || []).slice(0, 10) };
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

module.exports = { init, status, changed, syncNow, flush, parts };
