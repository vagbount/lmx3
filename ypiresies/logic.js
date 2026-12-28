// logic.js - η λογική των υπηρεσιών στελεχών, χωρίς οθόνη (δοκιμάζεται με: node ypiresies/test.js).
// Μήνας = 'YYYY-MM', ημερομηνία = 'YYYY-MM-DD'.
// Σημάδια ημερών (ένα γράμμα ανά μέρα): y προτιμά υπηρεσία · n θέλει ελεύθερος · r ζητά ρεπό · a άδεια/απουσία · . τίποτα
(function (root) {
'use strict';
const pad = n => String(n).padStart(2, '0');
const ym = k => k.split('-').map(Number);
const daysIn = k => { const [y, m] = ym(k); return new Date(Date.UTC(y, m, 0)).getUTCDate(); };
const addK = (k, n) => { const [y, m] = ym(k), t = y * 12 + m - 1 + n; return Math.floor(t / 12) + '-' + pad(t % 12 + 1); };
const iso = (k, d) => k + '-' + pad(d);
const isoAdd = (s, n) => { const [y, m, d] = s.split('-').map(Number); return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10); };
const dowI = s => { const [y, m, d] = s.split('-').map(Number); return new Date(Date.UTC(y, m - 1, d)).getUTCDay(); };
const fold = s => String(s == null ? '' : s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase().replace(/\s+/g, ' ').trim();

// ------------------------------------------------------------ αργίες
function pasxa(y) {   // Ορθόδοξο Πάσχα (1900-2099)
  const a = y % 4, b = y % 7, c = y % 19, d = (19 * c + 15) % 30, e = (2 * a + 4 * b - d + 34) % 7, f = d + e + 114;
  return isoAdd(y + '-' + pad(Math.floor(f / 31)) + '-' + pad(f % 31 + 1), 13);
}
const argCache = {};
function argies(y) {
  if (argCache[y]) return argCache[y];
  const p = pasxa(y), o = {};
  const fix = { '01-01': 'Πρωτοχρονιά', '01-06': 'Θεοφάνεια', '03-25': '25η Μαρτίου', '05-01': 'Πρωτομαγιά', '08-15': 'Δεκαπενταύγουστος', '10-28': '28η Οκτωβρίου', '12-25': 'Χριστούγεννα', '12-26': '2η Χριστουγέννων' };
  for (const k in fix) o[y + '-' + k] = fix[k];
  o[isoAdd(p, -48)] = 'Καθαρά Δευτέρα'; o[isoAdd(p, -2)] = 'Μεγάλη Παρασκευή'; o[p] = 'Πάσχα'; o[isoAdd(p, 1)] = 'Δευτέρα του Πάσχα'; o[isoAdd(p, 50)] = 'Αγίου Πνεύματος';
  return (argCache[y] = o);
}
// μη εργάσιμη: Σάββατο, Κυριακή, αργία. S.hol[ημερομηνία] = 1 (επιπλέον αργία) ή 0 (δεν είναι αργία)
function isOff(S, s) {
  const w = dowI(s);
  if (w === 0 || w === 6) return true;
  const h = (S.hol || {})[s];
  if (h === 1) return true;
  if (h === 0) return false;
  return !!argies(+s.slice(0, 4))[s];
}
const holName = (S, s) => (S.hol || {})[s] === 0 ? '' : argies(+s.slice(0, 4))[s] || ((S.hol || {})[s] === 1 ? 'Αργία' : '');
// w: ΣΚ/αργία · p: Παρασκευή ή παραμονή αργίας · k: καθημερινή
const cat = (S, s) => isOff(S, s) ? 'w' : isOff(S, isoAdd(s, 1)) ? 'p' : 'k';

// ------------------------------------------------------------ στοιχεία
const newId = have => { let id; do { id = Math.random().toString(36).slice(2, 6); } while (id.length < 4 || (have || []).some(p => p.id === id)); return id; };
const empty = () => ({ v: 1, set: { unit: '', gap: 2, lim: 0, posts: [{ id: 'p1', n: 'Υπηρεσία', k: '', w: 'all' }] }, ppl: [], hol: {}, mon: {} });
const active = S => S.ppl.filter(p => p.on !== 0);
const can = (p, post) => !(p.no || []).includes(post.id);
const mkOf = (mon, id, N) => String(((mon || {}).mk || {})[id] || '').padEnd(N, '.').slice(0, N);
function markAt(S, id, s) { const k = s.slice(0, 7); return mkOf(S.mon[k], id, daysIn(k))[+s.slice(8) - 1]; }
function setMark(S, id, s, c) {
  const k = s.slice(0, 7), mon = month(S, k), N = daysIn(k), a = mkOf(mon, id, N).split('');
  a[+s.slice(8) - 1] = c || '.';
  const v = a.join('');
  if (/[^.]/.test(v)) mon.mk[id] = v; else delete mon.mk[id];
}
function month(S, k) { return S.mon[k] || (S.mon[k] = { d: {}, pin: {}, mk: {}, c: {}, t: {}, kp: {}, ppl: {} }); }
const at = (mon, post, d) => ((mon || {}).d || {})[post] ? mon.d[post][d] || '' : '';
function put(mon, post, d, id, pin) {
  const a = mon.d[post] = mon.d[post] || {}, q = mon.pin[post] = mon.pin[post] || {};
  if (id) a[d] = id; else delete a[d];
  if (pin && id) q[d] = 1; else delete q[d];
}
const postOn = (S, post, s) => !post.w || post.w === 'all' || (post.w === 'off') === isOff(S, s);
function slots(S, k) {
  const N = daysIn(k), out = [];
  for (let d = 1; d <= N; d++) for (const p of S.set.posts) if (postOn(S, p, iso(k, d))) out.push({ d, p: p.id });
  return out;
}
// οι υπηρεσίες ενός στελέχους μέσα στον μήνα: [{d, p}] με τη σειρά
function dutiesOf(S, k, id) {
  const mon = S.mon[k], out = [];
  if (!mon) return out;
  for (const p in mon.d) for (const d in mon.d[p]) if (mon.d[p][d] === id) out.push({ d: +d, p });
  return out.sort((a, b) => a.d - b.d);
}
const hasDuties = mon => !!mon && Object.values(mon.d || {}).some(a => Object.keys(a).length);
// Ποιοι μετείχαν στον μήνα, με τι φόρτο (w) και αν κρατούν τα ρεπό τους (k: από τη δήλωση του μήνα, αλλιώς από τα Στελέχη). Μένει γραμμένο, για να μην αλλάζουν τα παλιά όταν αλλάζει η δύναμη.
function snap(S, k, nowK) {
  const mon = month(S, k);
  if (mon.lock || mon.imp || (nowK && k < nowK && Object.keys(mon.ppl).length)) return;
  const o = {};
  for (const p of S.ppl) if (p.on !== 0 || dutiesOf(S, k, p.id).length) o[p.id] = { w: p.w == null ? 100 : p.w, k: ((mon.kd || {})[p.id] != null ? mon.kd[p.id] : p.keep) ? 1 : 0 };
  mon.ppl = o;
}

// ------------------------------------------------------------ ισορροπία
// Για κάθε στέλεχος: πόσες έκανε (k, p, w, t) και πόσες του αναλογούν (gp, gw, gt), ανάλογα με τον φόρτο και τις μέρες που ήταν παρών.
function stats(S, k) {
  const mon = S.mon[k], N = daysIn(k), out = {};
  if (!mon) return out;
  const ids = Object.keys(mon.ppl), avail = {};
  for (const id of ids) {
    out[id] = { k: 0, p: 0, w: 0, t: 0, gp: 0, gw: 0, gt: 0 };
    avail[id] = (N - [...mkOf(mon, id, N)].filter(c => c === 'a').length) / N * (mon.ppl[id].w == null ? 100 : mon.ppl[id].w);
  }
  const list = mon.imp ? Object.entries(mon.d).flatMap(([p, a]) => Object.keys(a).map(d => ({ d: +d, p }))) : slots(S, k);
  const person = {}; for (const p of S.ppl) person[p.id] = p;
  for (const s of list) {
    const c = cat(S, iso(k, s.d)), who = at(mon, s.p, s.d);
    if (who && out[who]) { out[who][c]++; out[who].t++; }
    const el = ids.filter(id => avail[id] > 0 && (mon.imp || !person[id] || can(person[id], { id: s.p }))), sum = el.reduce((a, id) => a + avail[id], 0);
    if (sum) for (const id of el) { const x = avail[id] / sum; out[id].gt += x; if (c === 'w') out[id].gw += x; if (c === 'p') out[id].gp += x; }
  }
  return out;
}
// Τι κουβαλά ο καθένας από τους προηγούμενους μήνες: + έκανε παραπάνω, - χρωστάει
function carry(S, k) {
  const out = {}, cl = (x, m) => Math.max(-m, Math.min(m, x));
  for (const m of Object.keys(S.mon)) {
    if (m >= k || !hasDuties(S.mon[m])) continue;
    const st = stats(S, m);
    for (const id in st) { const o = out[id] = out[id] || { t: 0, w: 0, p: 0 }, x = st[id]; o.t += x.t - x.gt; o.w += x.w - x.gw; o.p += x.p - x.gp; }
  }
  for (const id in out) { out[id].t = cl(out[id].t, 3); out[id].w = cl(out[id].w, 2); out[id].p = cl(out[id].p, 2); }
  return out;
}

// ------------------------------------------------------------ κόστος ενός στελέχους (όσο μικρότερο τόσο καλύτερο πρόγραμμα)
const W = { t: 100, w: 70, p: 25, pref: 80, free: 3000, away: 1e6, gap: 1500, same: 1e5, empty: 2e4, near: 40, wk: 45, nextFree: 40, nextAway: 400 };
function problem(S, k) {
  const N = daysIn(k), mon = month(S, k), ids = Object.keys(mon.ppl).filter(id => S.ppl.some(p => p.id === id));
  const st = stats(S, k), ca = carry(S, k), pk = addK(k, -1), nk = addK(k, 1), pN = daysIn(pk);
  const cats = [], block = [];
  for (let d = 1; d <= N; d++) { const s = iso(k, d); cats[d] = cat(S, s); block[d] = cats[d] === 'w' ? Math.floor((Date.parse(s) / 864e5 + 3) / 7) : -1; }
  const P = ids.map(id => {
    const x = st[id], c = ca[id] || { t: 0, w: 0, p: 0 }, prev = dutiesOf(S, pk, id).pop(), next = dutiesOf(S, nk, id)[0];
    return { id, p: S.ppl.find(p => p.id === id), mk: '.' + mkOf(mon, id, N) + mkOf(S.mon[nk], id, 1),
      tt: x.gt - c.t, tw: x.gw - c.w, tp: x.gp - c.p, prev: prev ? prev.d - pN : null, next: next ? next.d + N : null };
  });
  const gap = Math.max(0, +S.set.gap || 0);
  function cost(i, days) {
    const q = P[i], a = days.slice().sort((x, y) => x - y);
    let t = a.length, w = 0, p = 0, c = 0, hit = 0;
    const ideal = Math.max(2, N / Math.max(1, q.tt));
    let last = q.prev, lb = -9;
    for (const d of a) {
      const ct = cats[d], m = q.mk[d];
      if (ct === 'w') { w++; if (block[d] - lb <= 1) c += W.wk; lb = block[d]; } else if (ct === 'p') p++;
      if (m === 'a') c += W.away; else if (m === 'n' || m === 'r') hit++; else if (m === 'y') c -= W.pref;
      const nx = q.mk[d + 1]; if (nx === 'a') c += W.nextAway; else if (nx === 'n') c += W.nextFree;
      if (last != null) c += dist(d - last, ideal);
      last = d;
    }
    if (q.next != null && last != null && last > 0) c += dist(q.next - last, ideal);
    c += W.free * hit + 500 * hit * hit;
    const dt = t - q.tt, dw = w - q.tw, dp = p - q.tp;
    return c + W.t * dt * dt + W.w * dw * dw + W.p * dp * dp;
  }
  function dist(g, ideal) {
    if (g === 0) return W.same;
    if (g <= gap) return W.gap * (gap - g + 1);
    return g < ideal ? W.near * (1 - g / ideal) : 0;
  }
  return { N, mon, P, cost, idx: Object.fromEntries(P.map((q, i) => [q.id, i])) };
}

// ------------------------------------------------------------ το αυτόματο πρόγραμμα
// opt: seed · fill (μόνο τα κενά, ό,τι υπάρχει μένει) · today (οι μέρες που πέρασαν δεν αλλάζουν) · iters
function rng(a) { return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
function solve(S, k, opt) {
  opt = opt || {};
  const pr = problem(S, k), { mon, P, cost, idx } = pr, posts = Object.fromEntries(S.set.posts.map(p => [p.id, p]));
  const sl = slots(S, k).map(s => {
    const cur = at(mon, s.p, s.d), i = cur in idx ? idx[cur] : -1;
    const past = opt.today && iso(k, s.d) < opt.today, away = i >= 0 && P[i].mk[s.d] === 'a';
    const fixed = i >= 0 && (!!(mon.pin[s.p] || {})[s.d] || past || (opt.fill && !away));
    return { d: s.d, p: s.p, fixed, i: fixed ? i : -1, el: P.map((q, j) => j).filter(j => can(P[j].p, posts[s.p]) && P[j].mk[s.d] !== 'a') };
  });
  const free = sl.filter(s => !s.fixed && s.el.length);
  const run = seed => {
    const R = rng(seed), days = P.map(() => []), asg = sl.map(s => s.i);
    sl.forEach(s => { if (s.i >= 0) days[s.i].push(s.d); });
    const ix = free.map(s => sl.indexOf(s));
    const add = (i, d) => days[i].concat(d), rem = (i, d) => { const a = days[i].slice(); a.splice(a.indexOf(d), 1); return a; };
    const C = P.map((_, i) => cost(i, days[i]));
    // ξεκίνημα: πρώτα οι δύσκολες μέρες, στον φθηνότερο
    for (const j of ix.slice().sort((a, b) => sl[a].el.filter(e => '.y'.includes(P[e].mk[sl[a].d])).length - sl[b].el.filter(e => '.y'.includes(P[e].mk[sl[b].d])).length || R() - .5)) {
      let best = -1, bv = Infinity;
      for (const i of sl[j].el) { const v = cost(i, add(i, sl[j].d)) - C[i] + R(); if (v < bv) { bv = v; best = i; } }
      asg[j] = best; days[best].push(sl[j].d); C[best] = cost(best, days[best]);
    }
    // βελτίωση με μικρές αλλαγές και ανταλλαγές (simulated annealing)
    let tot = C.reduce((a, b) => a + b, 0), best = tot, keep = asg.slice();
    const n = ix.length, IT = n ? opt.iters || 45000 : 0;
    for (let it = 0; it < IT; it++) {
      const T = 220 * Math.pow(.004, it / IT), j = ix[R() * n | 0], a = asg[j], s = sl[j];
      let na, nb, b, l = -1;
      if (R() < .5) {
        b = s.el[R() * s.el.length | 0]; if (b === a) continue;
        na = rem(a, s.d); nb = add(b, s.d);
      } else {
        l = ix[R() * n | 0]; b = asg[l]; const q = sl[l];
        if (b === a || !s.el.includes(b) || !q.el.includes(a)) continue;
        na = rem(a, s.d); na.push(q.d); nb = rem(b, q.d); nb.push(s.d);
      }
      const ca = cost(a, na), cb = cost(b, nb), df = ca + cb - C[a] - C[b];
      if (df <= 0 || R() < Math.exp(-df / T)) {
        asg[j] = b; if (l >= 0) asg[l] = a;
        days[a] = na; days[b] = nb; C[a] = ca; C[b] = cb; tot += df;
        if (tot < best - 1e-6) { best = tot; keep = asg.slice(); }
      }
    }
    return { best, keep };
  };
  let top = null;
  for (let r = 0; r < 4; r++) { const x = run((opt.seed || 1) * 7919 + r * 104729); if (!top || x.best < top.best - 1e-6) top = x; }
  const d = {};
  sl.forEach((s, j) => { const i = top.keep[j]; if (i >= 0) (d[s.p] = d[s.p] || {})[s.d] = P[i].id; });
  return { d, cost: top.best };
}
// Πόσο ταιριάζει ο καθένας σε μια μέρα (για την αλλαγή με το χέρι): μικρότερο = καλύτερα
function rank(S, k, post, d) {
  const pr = problem(S, k), cur = at(pr.mon, post.id, d);
  return pr.P.map((q, i) => {
    const days = dutiesOf(S, k, q.id).filter(x => !(x.d === d && x.p === post.id)).map(x => x.d);
    return { id: q.id, v: pr.cost(i, days.concat(d)) - pr.cost(i, days), can: can(q.p, post), mark: q.mk[d], days, cur: q.id === cur };
  }).filter(x => x.can).sort((a, b) => a.v - b.v);
}

// ------------------------------------------------------------ ρεπό (απαλλαγές)
// Κάθε υπηρεσία δίνει ένα ρεπό. Παίρνεται την επόμενη μέρα, αν είναι εργάσιμη και δεν έχει ζητηθεί να κρατηθεί. Αλλιώς μένει
// χρωστούμενο, και ξοδεύεται όπου υπάρχει σημάδι r (πρώτα το παλιότερο).
// Επιστρέφει: rest {ημερομηνία: υπηρεσία από την οποία βγαίνει}, open [υπηρεσίες που χρωστιούνται], bad [r χωρίς υπόλοιπο]
function repo(S, id, upto) {
  const p = S.ppl.find(x => x.id === id) || {}, duty = {}, ev = [], rest = {}, bad = [], ded = {};
  const keys = Object.keys(S.mon).sort().filter(k => !upto || k <= upto);
  for (const k of keys) for (const x of dutiesOf(S, k, id)) duty[iso(k, x.d)] = k;
  for (const s in duty) {
    const k = duty[s], mon = S.mon[k], n = isoAdd(s, 1), ov = (mon.kp || {})[id + ':' + +s.slice(8)];
    const keep = ov != null ? ov : ((mon.ppl || {})[id] || {}).k || 0;
    const ok = !isOff(S, n) && !duty[n] && markAt(S, id, n) !== 'a';
    if (ok && !keep) { rest[n] = s; ded[s] = n; } else if (!mon.imp) ev.push({ s, c: 1 });
  }
  for (const k of keys) { const N = daysIn(k), m = mkOf(S.mon[k], id, N); for (let d = 1; d <= N; d++) { const s = iso(k, d); if (m[d - 1] === 'r' && !rest[s] && !duty[s] && !isOff(S, s)) ev.push({ s, c: -1 }); } }
  ev.sort((a, b) => a.s < b.s ? -1 : a.s > b.s ? 1 : a.c - b.c);
  const open = Array.from({ length: Math.max(0, +p.b0 || 0) }, () => 'παλιό');
  for (const e of ev) if (e.c > 0) open.push(e.s); else if (open.length) rest[e.s] = open.shift(); else bad.push(e.s);
  return { rest, open, bad, auto: ded };
}

// ------------------------------------------------------------ τι θέλει προσοχή σε έναν μήνα
function check(S, k) {
  const mon = S.mon[k], out = [], N = daysIn(k), pr = { free: [0, 0], pref: [0, 0] };
  if (!hasDuties(mon)) return { list: out, pr };
  const name = Object.fromEntries(S.ppl.map(p => [p.id, p])), gap = Math.max(0, +S.set.gap || 0);
  for (const s of slots(S, k)) {
    const id = at(mon, s.p, s.d);
    if (!id) { out.push({ d: s.d, t: 'keno', p: s.p }); continue; }
    const m = mkOf(mon, id, N)[s.d - 1];
    if (!name[id]) out.push({ d: s.d, t: 'agn', p: s.p });
    if (m === 'a') out.push({ d: s.d, t: 'adeia', id }); else if (m === 'n') out.push({ d: s.d, t: 'free', id }); else if (m === 'r') out.push({ d: s.d, t: 'repo', id });
  }
  for (const p of S.ppl) {
    const dd = dutiesOf(S, k, p.id), set = new Set(dd.map(x => x.d)), m = mkOf(mon, p.id, N);
    for (let d = 1; d <= N; d++) { if (m[d - 1] === 'n') { pr.free[1]++; if (!set.has(d)) pr.free[0]++; } if (m[d - 1] === 'y') { pr.pref[1]++; if (set.has(d)) pr.pref[0]++; } }
    const pk = addK(k, -1), last = dutiesOf(S, pk, p.id).pop();
    let prev = last ? last.d - daysIn(pk) : null;
    for (const x of dd) { if (prev != null && x.d - prev <= gap) out.push({ d: x.d, t: x.d === prev ? 'dipli' : 'konta', id: p.id, g: x.d - prev - 1 }); prev = x.d; }
    for (const s of repo(S, p.id, k).bad) if (s.startsWith(k)) out.push({ d: +s.slice(8), t: 'xoris', id: p.id });
  }
  return { list: out.sort((a, b) => a.d - b.d), pr };
}

// ------------------------------------------------------------ κωδικοί στα links
// Κείμενο -> bytes (ένα byte ανά ελληνικό γράμμα) -> base64 με - και . (όχι _ * ~: το Viber τα παίρνει για έντονα/πλάγια) + έλεγχος + z
const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-.';
function sum(b) { let h = 7; for (const x of b) h = (h * 31 + x) % 4093; return B64[h >> 6] + B64[h & 63]; }
function enc(str) {
  const b = [];
  for (const ch of String(str)) for (let i = 0; i < ch.length; i++) { const c = ch.charCodeAt(i); if (c < 128) b.push(c); else if (c >= 0x384 && c <= 0x3CE) b.push(c - 0x384 + 128); else b.push(255, c >> 8, c & 255); }
  let o = '';
  for (let i = 0; i < b.length; i += 3) { const n = b[i] << 16 | (b[i + 1] || 0) << 8 | (b[i + 2] || 0); o += B64[n >> 18] + B64[n >> 12 & 63] + (i + 1 < b.length ? B64[n >> 6 & 63] : '') + (i + 2 < b.length ? B64[n & 63] : ''); }
  return o + sum(b) + 'z';
}
function dec(t) {
  if (!/^[A-Za-z0-9\-.]+z$/.test(t) || t.length < 5) return null;
  const s = t.slice(0, -3), b = [];
  for (let i = 0; i < s.length; i += 4) { const g = [...s.slice(i, i + 4)].map(c => B64.indexOf(c)), n = (g[0] || 0) << 18 | (g[1] || 0) << 12 | (g[2] || 0) << 6 | (g[3] || 0); b.push(n >> 16 & 255); if (g.length > 2) b.push(n >> 8 & 255); if (g.length > 3) b.push(n & 255); }
  if (sum(b) !== t.slice(-3, -1)) return null;
  let o = '';
  for (let i = 0; i < b.length; i++) o += b[i] < 128 ? String.fromCharCode(b[i]) : b[i] === 255 ? String.fromCharCode(b[++i] << 8 | b[++i]) : String.fromCharCode(b[i] - 128 + 0x384);
  return o;
}
const cl = s => String(s == null ? '' : s).replace(/[|;:\n\r]+/g, ' ').trim();
const rle = s => s.replace(/(.)\1{2,}/g, (m, c) => c + m.length);
const unrle = s => s.replace(/([.ynra])(\d+)/g, (m, c, n) => c.repeat(Math.min(31, +n)));
// η πρόσκληση ενός μήνα: μήνας, μονάδα, προθεσμία, όριο ελεύθερων, αργίες, στελέχη με τα ρεπό που τους χρωστάμε
function encAsk(S, k) {
  const N = daysIn(k), hol = [];
  for (let d = 1; d <= N; d++) { const w = dowI(iso(k, d)); if (w % 6 && isOff(S, iso(k, d))) hol.push(d); }
  // μικρό link και όχι περιττά στοιχεία: «Λγός ΠΑΠΑΔΟΠΟΥΛΟΣ Γ.», ολόκληρο το όνομα μόνο αν αλλιώς μπερδεύονται δύο
  const A = active(S), sh = p => { const w = p.n.split(' '); return w[0] + (w[1] ? ' ' + [...w[1]][0] + '.' : ''); };
  const nm = p => String(p.r || '').replace(/\(.*?\)/g, '').trim() + ' ' + (A.some(q => q !== p && fold(sh(q)) === fold(sh(p))) ? p.n : sh(p));
  const ppl = A.map(p => [p.id, cl(nm(p)), repo(S, p.id, addK(k, -1)).open.length, p.keep ? 1 : 0].join(':'));
  return enc(['1', k, cl(S.set.unit), (S.mon[k] || {}).dl || '', +S.set.lim || 0, hol.join(','), ppl.join(';')].join('|'));
}
function decAsk(t) {
  const s = dec(t); if (!s) return null;
  const a = s.split('|'); if (a[0] !== '1' || !/^\d{4}-\d\d$/.test(a[1]) || a.length < 7) return null;
  return { k: a[1], unit: a[2], dl: a[3], lim: +a[4] || 0, hol: a[5] ? a[5].split(',').map(Number) : [], ppl: a[6].split(';').map(x => x.split(':')).map(x => ({ id: x[0], n: x[1], b: +x[2] || 0, k: +x[3] || 0 })) };
}
// η απάντηση ενός στελέχους
const encAns = a => enc(['1', a.k, a.id, rle(a.mk), a.t.toString(36), cl(a.c).slice(0, 300), a.kd ? 1 : 0].join('|'));
function decAns(t) {
  const s = dec(t); if (!s) return null;
  const a = s.split('|'); if (a[0] !== '1' || !/^\d{4}-(0\d|1[0-2])$/.test(a[1]) || a.length < 6) return null;
  const mk = unrle(a[3]); if (mk.length !== daysIn(a[1]) || /[^.ynra]/.test(mk)) return null;
  return { k: a[1], id: a[2], mk, t: parseInt(a[4], 36) || 0, c: a[5], kd: a[6] === '1' ? 1 : 0 };
}
// Βρίσκει όλες τις απαντήσεις μέσα σε ό,τι επικολλήθηκε (ένα ή πολλά μηνύματα μαζί) και τις περνά.
function readAnswers(S, text) {
  const res = { ok: [], old: [], unknown: [], broken: 0, locked: [] }, all = [];
  for (const m of String(text).matchAll(/#?a=([A-Za-z0-9\-.]+z)(?![A-Za-z0-9\-.])|a=([A-Za-z0-9\-.]+)/g)) { const a = m[1] && decAns(m[1]); if (a) all.push(a); else res.broken++; }
  for (const a of all.sort((x, y) => x.t - y.t)) {
    const p = S.ppl.find(x => x.id === a.id);
    if (!p) { res.unknown.push(a); continue; }
    const mon = month(S, a.k);
    if (mon.lock) { res.locked.push({ p, a }); continue; }
    if ((mon.t[a.id] || 0) > a.t) { res.old.push({ p, a }); continue; }
    if (/[^.]/.test(a.mk)) mon.mk[a.id] = a.mk; else delete mon.mk[a.id];
    if (a.c) mon.c[a.id] = a.c; else delete mon.c[a.id];
    (mon.kd = mon.kd || {})[a.id] = a.kd; if (mon.ppl[a.id]) mon.ppl[a.id].k = a.kd;
    mon.t[a.id] = a.t; res.ok.push({ p, a });
  }
  return res;
}

// ------------------------------------------------------------ από και προς τον ΛΜΧ4
const RANKS = /^(ΣΥΝΤΑΓΜΑΤΑΡΧΗΣ|ΑΝΤΙΣΥΝΤΑΓΜΑΤΑΡΧΗΣ|ΤΑΓΜΑΤΑΡΧΗΣ|ΛΟΧΑΓΟΣ|ΥΠΟΛΟΧΑΓΟΣ|ΑΝΘΥΠΟΛΟΧΑΓΟΣ|ΑΝΘΥΠΑΣΠΙΣΤΗΣ|ΑΡΧΙΛΟΧΙΑΣ|ΕΠΙΛΟΧΙΑΣ|ΛΟΧΙΑΣ|ΔΕΚΑΝΕΑΣ|ΣΧΗΣ|ΑΝΧΗΣ|ΤΧΗΣ|ΛΓΟΣ|ΥΠΛΓΟΣ|ΑΝΘΛΓΟΣ|ΑΝΘΣΤΗΣ|ΑΛΧΙΑΣ|ΕΠΧΙΑΣ|ΛΧΙΑΣ|ΔΝΕΑΣ|ΔΕΑ|ΕΠΟΠ|ΕΜΘ|ΟΒΑ)\.?$/;
// μία γραμμή ανά στέλεχος: «Λγός (ΜΧ) ΠΑΠΑΔΟΠΟΥΛΟΣ ΓΕΩΡΓΙΟΣ», ή δύο στήλες από Excel
function parseNames(text) {
  const out = [];
  for (const line of String(text).split(/\r?\n/)) {
    const l = line.replace(/^\s*\d+[.)]\s*/, '').trim(); if (!l) continue;
    const c = l.split('\t').map(x => x.trim()).filter(Boolean);
    if (c.length > 1) { out.push({ r: c[0], n: c.slice(1, 3).join(' ') }); continue; }
    const w = l.split(/\s+/), r = [];
    while (w.length > 1 && (RANKS.test(fold(w[0])) || (r.length && /^\(.*\)$/.test(w[0])))) r.push(w.shift());
    out.push({ r: r.join(' '), n: w.join(' ') });
  }
  return out;
}
function addPeople(S, list) {
  let n = 0;
  for (const x of list) {
    const nm = String(x.n || '').replace(/\s+/g, ' ').trim(); if (!nm) continue;
    const p = S.ppl.find(q => fold(q.n) === fold(nm));
    if (p) { if (x.r) p.r = x.r; continue; }
    S.ppl.push({ id: newId(S.ppl), r: x.r || '', n: nm, w: 100, keep: 0, b0: 0, on: 1 }); n++;
  }
  return n;
}
const txt = v => String(v == null ? '' : v).trim();
function lmx4Info(D) {
  if (!D || !Array.isArray(D.ste) || !Array.isArray(D.yp)) return null;
  const cnt = {}; for (const m of Object.values(D.months || {})) for (const kod in m.ste || {}) if (kod[0] !== '#') cnt[kod] = (cnt[kod] || 0) + m.ste[kod].filter(Boolean).length;
  const posts = D.yp.filter(r => fold(r['ΠΟΙΟΣ']) === 'ΣΤΕΛΕΧΟΣ' && txt(r['ΚΩΔΙΚΟΣ'])).map(r => ({ k: txt(r['ΚΩΔΙΚΟΣ']), n: txt(r['ΘΕΣΗ']) || txt(r['ΕΝΟΤΗΤΑ']), c: cnt[txt(r['ΚΩΔΙΚΟΣ'])] || 0, apon: fold(r['ΜΕΤΡΑΕΙ ΩΣ']) === 'ΑΠΩΝ' }));
  return { posts, ste: D.ste.filter(r => txt(r['ΟΝΟΜΑΤΕΠΩΝΥΜΟ'])).length, months: Object.keys(D.months || {}).sort() };
}
// Φέρνει στελέχη, τις υπηρεσίες που διάλεξε ο χρήστης και το ιστορικό τους (οι παλιοί μήνες μετράνε στην ισορροπία, όχι στα ρεπό).
function lmx4Import(S, D, kods, nowK) {
  const added = addPeople(S, D.ste.map(r => ({ r: txt(r['ΒΑΘΜΟΣ']), n: txt(r['ΟΝΟΜΑΤΕΠΩΝΥΜΟ']) })));
  const info = lmx4Info(D), have = S.set.posts;
  // υπηρεσία που υπάρχει ήδη εδώ χωρίς κωδικό παίρνει τον κωδικό του ΛΜΧ4 και κρατά το πρόγραμμά της
  const used = p => Object.values(S.mon).some(m => Object.keys(m.d[p.id] || {}).length), bare = have.filter(p => !p.k);
  const list = kods.map(k => { const p = have.find(q => q.k === k) || bare.shift(); return p ? Object.assign(p, p.k ? {} : { n: k, k }) : { id: 'p' + Math.random().toString(36).slice(2, 6), n: k, k, w: 'all' }; });
  S.set.posts = list.concat(have.filter(p => !list.includes(p) && used(p)));
  const byName = Object.fromEntries(S.ppl.map(p => [fold(p.n), p.id]));
  let mines = 0;
  for (const k of info.months) {
    if (k > nowK || (S.mon[k] && !S.mon[k].imp && hasDuties(S.mon[k]))) continue;
    const old = S.mon[k], mon = { d: {}, pin: {}, mk: (old || {}).mk || {}, c: (old || {}).c || {}, t: (old || {}).t || {}, kp: {}, ppl: {}, imp: 1 };
    for (const post of S.set.posts) (((D.months[k] || {}).ste || {})[post.k] || []).forEach((nm, i) => { const id = byName[fold(nm)]; if (id && i < daysIn(k)) { put(mon, post.id, i + 1, id); mon.ppl[id] = { w: 100, k: 0 }; } });
    if (hasDuties(mon)) { S.mon[k] = mon; mines++; }
  }
  return { added, mines };
}
// μία στήλη του «Σεντονιού στελεχών» (μία γραμμή ανά μέρα)
function lmx4Column(S, k, post) {
  const mon = S.mon[k], nm = Object.fromEntries(S.ppl.map(p => [p.id, p.n]));
  return Array.from({ length: daysIn(k) }, (_, i) => nm[at(mon, post.id, i + 1)] || '').join('\r\n');
}

root.YP = { pad, ym, daysIn, addK, iso, isoAdd, dowI, fold, pasxa, argies, isOff, holName, cat, newId, empty, active, can, mkOf, markAt, setMark, month, at, put, postOn, slots, dutiesOf, hasDuties, snap, stats, carry, problem, solve, rank, repo, check, enc, dec, encAsk, decAsk, encAns, decAns, readAnswers, parseNames, addPeople, lmx4Info, lmx4Import, lmx4Column };
})(typeof window !== 'undefined' ? window : globalThis);
