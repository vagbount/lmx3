// ΛΜΧ4 - ο τοπικός server της εφαρμογής.
// Τρέχει μόνο στον υπολογιστή (127.0.0.1), χωρίς ίντερνετ. Φυλάει τα στοιχεία στον φάκελο ΔΕΔΟΜΕΝΑ,
// γράφει τα PDF στο ΠΡΟΣ ΕΚΤΥΠΩΣΗ και τα Excel στο ΑΡΧΕΙΟ, και ανοίγει το παράθυρο της εφαρμογής.
// Κλείνει μόνος του όταν κλείσει το παράθυρο.
// Χρήση: node server.js            (ανοίγει και το παράθυρο)
//        node server.js --χωρίς-παράθυρο [--θύρα 47844]
'use strict';
const http = require('http');
const fs = require('fs');
const path = require('path');
const os = require('os');
const { spawn, exec } = require('child_process');

const store = require('./server/store');
const xlsxw = require('./server/xlsxw');
const importer = require('./server/importer');
const kinito = require('./server/kinito');

const ARGS = process.argv.slice(2);
const NO_WINDOW = ARGS.includes('--χωρίς-παράθυρο') || ARGS.includes('--no-window') || !!process.env.LMX4_NOBROWSER;
const PORT0 = +(ARGS[ARGS.indexOf('--θύρα') + 1] || ARGS[ARGS.indexOf('--port') + 1]) || 47844;
const APP = path.join(__dirname, 'app');
const ROOT = store.ROOT;

const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8', '.pdf': 'application/pdf', '.svg': 'image/svg+xml', '.png': 'image/png', '.ico': 'image/x-icon' };

// ------------------------------------------------------------------ βοηθητικά
function send(res, code, body, type) {
  const b = Buffer.isBuffer(body) ? body : Buffer.from(typeof body === 'string' ? body : JSON.stringify(body));
  res.writeHead(code, { 'Content-Type': type || 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'Content-Length': b.length });
  res.end(b);
}
function readBody(req, limit = 64 * 1024 * 1024) {
  return new Promise((resolve, reject) => {
    const chunks = []; let n = 0;
    req.on('data', c => { n += c.length; if (n > limit) { reject(new Error('πολύ μεγάλο')); req.destroy(); } else chunks.push(c); });
    req.on('end', () => resolve(Buffer.concat(chunks)));
    req.on('error', reject);
  });
}
async function readJson(req) { const b = await readBody(req); return b.length ? JSON.parse(b.toString('utf8')) : {}; }
// όνομα αρχείου ασφαλές για Windows
const safeName = s => String(s || '').replace(/[\\/:*?"<>|\x00-\x1f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 150) || 'ΑΡΧΕΙΟ';
const inside = (base, p) => { const r = path.relative(base, p); return !!r && !r.startsWith('..') && !path.isAbsolute(r); };

function openPath(p) {
  if (process.platform === 'win32') spawn('explorer.exe', [p], { detached: true, stdio: 'ignore' }).unref();
  else if (process.platform === 'darwin') spawn('open', [p], { detached: true, stdio: 'ignore' }).unref();
  else spawn('xdg-open', [p], { detached: true, stdio: 'ignore' }).on('error', () => { }).unref();
}

// ------------------------------------------------------------------ το παράθυρο
function findBrowser() {
  if (process.platform !== 'win32') return null;
  const bases = [process.env['ProgramFiles(x86)'], process.env.ProgramFiles, process.env.LOCALAPPDATA].filter(Boolean);
  const rel = ['Microsoft\\Edge\\Application\\msedge.exe', 'Google\\Chrome\\Application\\chrome.exe', 'BraveSoftware\\Brave-Browser\\Application\\brave.exe'];
  for (const r of rel) for (const b of bases) { const p = path.join(b, r); if (fs.existsSync(p)) return p; }
  // αλλιώς ό,τι έχουν δηλώσει στα Windows (App Paths)
  for (const exe of ['msedge.exe', 'chrome.exe', 'brave.exe']) for (const h of ['HKLM', 'HKCU']) {
    try {
      const r = require('child_process').spawnSync('reg', ['query', h + '\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\App Paths\\' + exe, '/ve'], { encoding: 'utf8', windowsHide: true, timeout: 5000 });
      const m = /REG_(?:EXPAND_)?SZ\s+(.+)/.exec(r.stdout || '');
      if (m) { const p = m[1].trim().replace(/^"|"$/g, '').replace(/%([^%]+)%/g, (x, v) => process.env[v] || x); if (fs.existsSync(p)) return p; }
    } catch (e) { }
  }
  return null;
}
function openWindow(url) {
  if (NO_WINDOW) { console.log('ΛΜΧ4: ' + url); return; }
  const br = findBrowser();
  if (br) {
    const prof = path.join(process.env.LOCALAPPDATA || os.tmpdir(), 'ΛΜΧ4', 'παράθυρο');
    try { fs.mkdirSync(prof, { recursive: true }); } catch (e) { }
    spawn(br, ['--app=' + url, '--user-data-dir=' + prof, '--window-size=1440,920', '--no-first-run', '--no-default-browser-check', '--disable-features=Translate'],
      { detached: true, stdio: 'ignore' }).unref();
  } else openPath(url);
}

// ------------------------------------------------------------------ ζωή του server
// Η σελίδα στέλνει "είμαι εδώ" κάθε 15". Χωρίς σήμα για 3' (ή 8" μετά το κλείσιμο) ο server κλείνει.
let lastPing = Date.now(), byeAt = 0, everPinged = false;
setInterval(async () => {
  const now = Date.now();
  const gone = (byeAt && now - byeAt > 8000 && lastPing < byeAt) || (now - lastPing > 180000);
  if (!gone) return;
  if (!everPinged && now - lastPing < 120000) return;   // το παράθυρο ακόμα ανοίγει
  await kinito.flush().catch(() => { });
  console.log('ΛΜΧ4: έκλεισε το παράθυρο - τέλος.');
  process.exit(0);
}, 2000).unref();

// ------------------------------------------------------------------ API
const routes = {
  'GET /api/ping': () => ({ app: 'ΛΜΧ4', pid: process.pid }),
  'POST /api/alive': () => { lastPing = Date.now(); everPinged = true; byeAt = 0; return { ok: 1 }; },
  'POST /api/bye': () => { byeAt = Date.now(); return { ok: 1 }; },

  'GET /api/data': () => {
    const r = store.load();
    return { data: r.data, ver: r.ver, saved: r.saved, settings: store.settings(), paths: store.paths(), kinito: kinito.status(), host: os.hostname() };
  },
  'PUT /api/data': async req => {
    const { data, ver, reason } = await readJson(req);
    const r = store.save(data, ver, reason);
    if (r.conflict) return [409, { error: 'Τα στοιχεία άλλαξαν από άλλο παράθυρο. Ξαναφορτώνω.', ver: r.ver }];
    kinito.changed(store.load().data);
    return { ver: r.ver, saved: r.saved };
  },
  'PUT /api/settings': async req => { const s = await readJson(req); return { settings: store.setSettings(s), paths: store.paths(), kinito: kinito.status() }; },

  'GET /api/backups': () => ({ list: store.backups() }),
  'POST /api/backup': async req => { const { label } = await readJson(req); return { name: store.backupNow(label || 'ΧΕΙΡΟΚΙΝΗΤΟ') }; },
  'POST /api/restore': async req => { const { name } = await readJson(req); const r = store.restore(name); kinito.changed(store.load().data); return r; },

  // Εισαγωγή από τα Excel του ΛΜΧ3: γυρίζει τα στοιχεία, δεν τα σώζει (τα σώζει η σελίδα μετά από επιβεβαίωση)
  'GET /api/import/scan': () => importer.scan(store.paths().lmx3),
  'POST /api/import/excel': async req => {
    const { dir } = await readJson(req);
    const r = await importer.importDir(dir || store.paths().lmx3);
    return r;
  },
  'POST /api/import/files': async req => {
    // αρχεία που διάλεξε ο χρήστης: [{ name, b64 }]
    const { files } = await readJson(req);
    return importer.importBuffers(files.map(f => ({ name: f.name, buf: Buffer.from(f.b64, 'base64') })));
  },

  // PDF: η σελίδα το φτιάχνει, ο server το γράφει στο ΠΡΟΣ ΕΚΤΥΠΩΣΗ
  'POST /api/pdf': async (req, url) => {
    const name = safeName(url.searchParams.get('name')).replace(/\.pdf$/i, '') + '.pdf';
    const sub = safeName(url.searchParams.get('sub') || '');
    const dir = sub && sub !== 'ΑΡΧΕΙΟ' ? path.join(store.paths().print, sub) : store.paths().print;
    fs.mkdirSync(dir, { recursive: true });
    const p = path.join(dir, name);
    const buf = await readBody(req);
    try { fs.writeFileSync(p, buf); }
    catch (e) { if (e.code === 'EBUSY' || e.code === 'EPERM') return [423, { error: 'Το «' + name + '» είναι ανοιχτό σε άλλο πρόγραμμα. Κλείσ\' το και ξαναπάτα.' }]; throw e; }
    if (url.searchParams.get('open') === '1') openPath(p);
    return { path: p, name, size: buf.length };
  },
  'POST /api/xlsx': async req => {
    const { name, folder, sheets, open } = await readJson(req);
    const dir = path.join(store.paths().archive, ...String(folder || '').split(/[\\/]/).map(safeName).filter(Boolean));
    fs.mkdirSync(dir, { recursive: true });
    const p = path.join(dir, safeName(name).replace(/\.xlsx$/i, '') + '.xlsx');
    try { fs.writeFileSync(p, xlsxw.book(sheets)); }
    catch (e) { if (e.code === 'EBUSY' || e.code === 'EPERM') return [423, { error: 'Το αρχείο είναι ανοιχτό στο Excel. Κλείσ\' το και ξαναπάτα.' }]; throw e; }
    if (open) openPath(p);
    return { path: p };
  },
  'POST /api/open': async req => {
    const { what, file } = await readJson(req);
    const P = store.paths();
    const base = { print: P.print, archive: P.archive, data: P.dataDir, root: ROOT, backups: P.backups }[what];
    if (!base) return [400, { error: 'άγνωστο' }];
    fs.mkdirSync(base, { recursive: true });
    let p = base;
    if (file) { p = path.resolve(base, file); if (!inside(base, p) || !fs.existsSync(p)) return [404, { error: 'δεν βρέθηκε' }]; }
    openPath(p); return { ok: 1 };
  },
  'GET /api/files': (req, url) => {
    // τα PDF του ΠΡΟΣ ΕΚΤΥΠΩΣΗ (τα πιο πρόσφατα πρώτα)
    const base = store.paths().print, out = [];
    const walk = (d, rel) => { let es = []; try { es = fs.readdirSync(d, { withFileTypes: true }); } catch (e) { return; }
      for (const e of es) { const p = path.join(d, e.name), r = rel ? rel + '/' + e.name : e.name;
        if (e.isDirectory()) walk(p, r); else if (/\.pdf$/i.test(e.name)) { const st = fs.statSync(p); out.push({ file: r, size: st.size, t: st.mtimeMs }); } } };
    walk(base, '');
    out.sort((a, b) => b.t - a.t);
    return { list: out.slice(0, +url.searchParams.get('n') || 200) };
  },

  // Κινητό: κλειδωμένα στοιχεία στο site
  'GET /api/kinito': () => kinito.status(),
  'POST /api/kinito/now': async () => kinito.syncNow(store.load().data),
  // «Φτιάξε νέο αρχείο κινητού»: ο ΛΜΧ4 για κινητό, με τα τωρινά στοιχεία, στο site
  'POST /api/kinito/app': async () => kinito.publishApp(store.load().data),
};

async function handle(req, res) {
  const url = new URL(req.url, 'http://127.0.0.1');
  // μόνο από αυτόν τον υπολογιστή
  const host = (req.headers.host || '').split(':')[0];
  if (!['127.0.0.1', 'localhost'].includes(host)) return send(res, 403, { error: 'όχι' });
  if (url.pathname.startsWith('/api/')) {
    if (req.method !== 'GET' && req.headers['x-lmx4'] !== '1' && url.pathname !== '/api/bye') return send(res, 403, { error: 'όχι' });
    const fn = routes[req.method + ' ' + url.pathname];
    if (!fn) return send(res, 404, { error: 'άγνωστο αίτημα' });
    try {
      let r = await fn(req, url);
      if (Array.isArray(r)) return send(res, r[0], r[1]);
      return send(res, 200, r === undefined ? { ok: 1 } : r);
    } catch (e) {
      console.error(e);
      return send(res, 500, { error: e && e.message || String(e) });
    }
  }
  // προεπισκόπηση της εφαρμογής κινητού (ό,τι θα ανέβει με «Φτιάξε νέο αρχείο κινητού»), με τα τωρινά στοιχεία
  if (url.pathname === '/kinito-preview') { res.writeHead(302, { Location: '/kinito-preview/' }); return res.end(); }
  if (url.pathname.startsWith('/kinito-preview/')) {
    let f = decodeURIComponent(url.pathname.slice('/kinito-preview/'.length)) || 'index.html';
    if (f === 'data.json') return send(res, 200, JSON.stringify(store.load().data || null), TYPES['.json']);
    const b = kinito.appBuild(true).files[f];
    if (!b) return send(res, 404, '404', 'text/plain; charset=utf-8');
    return send(res, 200, b, TYPES[path.extname(f).toLowerCase()] || (f.endsWith('.webmanifest') ? 'application/manifest+json' : 'application/octet-stream'));
  }
  // στατικά αρχεία της σελίδας
  let p = decodeURIComponent(url.pathname); if (p === '/') p = '/index.html';
  const f = path.resolve(APP, '.' + p);
  if (!inside(APP, f)) return send(res, 403, 'όχι', 'text/plain');
  fs.readFile(f, (e, b) => {
    if (e) return send(res, 404, '404', 'text/plain; charset=utf-8');
    send(res, 200, b, TYPES[path.extname(f).toLowerCase()] || 'application/octet-stream');
  });
}

// ------------------------------------------------------------------ ξεκίνημα (ένα παράθυρο τη φορά)
function ping(port) {
  return new Promise(resolve => {
    const rq = http.get({ host: '127.0.0.1', port, path: '/api/ping', timeout: 1500 }, r => {
      let s = ''; r.on('data', c => s += c); r.on('end', () => { try { resolve(JSON.parse(s).app === 'ΛΜΧ4'); } catch (e) { resolve(false); } });
    });
    rq.on('error', () => resolve(false)); rq.on('timeout', () => { rq.destroy(); resolve(false); });
  });
}
function listen(port) {
  return new Promise((resolve, reject) => {
    const srv = http.createServer((q, s) => handle(q, s).catch(e => { try { send(s, 500, { error: e.message }); } catch (x) { } }));
    srv.once('error', reject);
    srv.listen(port, '127.0.0.1', () => resolve(srv));
  });
}
(async () => {
  for (let port = PORT0; port < PORT0 + 10; port++) {
    try {
      await listen(port);
      const url = 'http://127.0.0.1:' + port + '/';
      console.log('ΛΜΧ4 στο ' + url + '  (φάκελος: ' + ROOT + ')');
      store.init();
      kinito.init(store);
      openWindow(url);
      return;
    } catch (e) {
      if (e.code !== 'EADDRINUSE') throw e;
      if (await ping(port)) {   // τρέχει ήδη ο ΛΜΧ4: απλώς ανοίγει ακόμα ένα παράθυρο
        openWindow('http://127.0.0.1:' + port + '/');
        setTimeout(() => process.exit(0), 500);
        return;
      }
    }
  }
  console.error('ΛΜΧ4: δεν βρέθηκε ελεύθερη θύρα.');
  process.exit(1);
})();
