// Δοκιμές της λογικής: node ypiresies/test.js
'use strict';
require('./logic.js');
const Y = globalThis.YP, assert = require('assert');
let n = 0; const T = (name, f) => { f(); n++; console.log('ok  ' + name); };
const mk = (names, extra) => { const S = Y.empty(); Y.addPeople(S, names.map(x => ({ n: x }))); S.ppl.forEach((p, i) => { p.id = 'id' + i; }); return Object.assign(S, extra || {}); };
const ten = ['Α Α', 'Β Β', 'Γ Γ', 'Δ Δ', 'Ε Ε', 'Ζ Ζ', 'Η Η', 'Θ Θ', 'Ι Ι', 'Κ Κ'];
const go = (S, k, o) => { Y.snap(S, k); const r = Y.solve(S, k, o); S.mon[k].d = r.d; return r; };

T('Πάσχα και αργίες', () => {
  assert.deepEqual([2024, 2025, 2026, 2027, 2028].map(Y.pasxa), ['2024-05-05', '2025-04-20', '2026-04-12', '2027-05-02', '2028-04-16']);
  const S = Y.empty();
  assert(Y.isOff(S, '2027-03-15') && Y.isOff(S, '2027-04-30') && Y.isOff(S, '2027-05-03') && !Y.isOff(S, '2027-02-01'));
  S.hol['2027-02-01'] = 1; S.hol['2027-03-25'] = 0; assert(Y.isOff(S, '2027-02-01') && !Y.isOff(S, '2027-03-25'));
  assert.equal(Y.cat(S, '2027-02-05'), 'p'); assert.equal(Y.cat(S, '2027-02-06'), 'w'); assert.equal(Y.cat(S, '2027-02-03'), 'k');
});
T('Ρεπό: επόμενη μέρα, αλλιώς χρωστούμενο', () => {
  const S = mk(['Α Α']), k = '2027-02'; Y.snap(S, k); const m = S.mon[k];   // 1/2/2027 = Δευτέρα
  for (const d of [1, 5, 13, 21]) Y.put(m, 'p1', d, 'id0');                 // Δευ, Παρ, Σαβ, Κυρ
  let r = Y.repo(S, 'id0');
  assert.deepEqual(r.rest, { '2027-02-02': '2027-02-01', '2027-02-22': '2027-02-21' }); assert.deepEqual(r.open, ['2027-02-05', '2027-02-13']);
  Y.setMark(S, 'id0', '2027-02-10', 'r');                                    // Τετ 10: ξοδεύει το ρεπό της Παρ 5
  r = Y.repo(S, 'id0'); assert.equal(r.rest['2027-02-10'], '2027-02-05'); assert.deepEqual(r.open, ['2027-02-13']);
  m.kp['id0:1'] = 1;                                                         // κρατά το ρεπό της Δευτέρας
  r = Y.repo(S, 'id0'); assert(!r.rest['2027-02-02']); assert.equal(r.rest['2027-02-10'], '2027-02-01'); assert.equal(r.open.length, 2);
  Y.setMark(S, 'id0', '2027-02-03', 'r'); Y.setMark(S, 'id0', '2027-02-04', 'r');
  r = Y.repo(S, 'id0'); assert.deepEqual(r.bad, ['2027-02-04']);             // μόνο ένα είχε μέχρι τότε
  S.ppl[0].b0 = 1; assert.deepEqual(Y.repo(S, 'id0').bad, []);
});
T('Ρεπό που πέφτει στον επόμενο μήνα και σε αργία', () => {
  const S = mk(['Α Α']); Y.snap(S, '2027-03'); Y.put(S.mon['2027-03'], 'p1', 31, 'id0'); Y.put(S.mon['2027-03'], 'p1', 24, 'id0');
  const r = Y.repo(S, 'id0'); assert.equal(r.rest['2027-04-01'], '2027-03-31'); assert.deepEqual(r.open, ['2027-03-24']);
});
T('Πρόγραμμα: όλες οι μέρες, ίσα, με αποστάσεις', () => {
  const S = mk(ten), r = go(S, '2027-02'), st = Object.values(Y.stats(S, '2027-02')).map(x => x.t), we = Object.values(Y.stats(S, '2027-02')).map(x => x.w);
  assert.equal(Object.keys(r.d.p1).length, 28); assert(Math.max(...st) - Math.min(...st) <= 1, st.join()); assert(Math.max(...we) - Math.min(...we) <= 1, we.join());
  assert.deepEqual(Y.check(S, '2027-02').list, []);
});
T('Σέβεται ελεύθερα, άδειες, ρεπό, κλειδωμένες μέρες', () => {
  const S = mk(ten), k = '2027-02'; Y.snap(S, k); const m = S.mon[k];
  m.mk.id0 = 'n'.repeat(14); m.mk.id1 = 'a'.repeat(28); m.mk.id2 = '.'.repeat(14) + 'nnnnnnn'; Y.setMark(S, 'id3', '2027-02-10', 'r'); Y.setMark(S, 'id4', '2027-02-09', 'y');
  Y.put(m, 'p1', 20, 'id5', true); go(S, k);
  assert.equal(Y.dutiesOf(S, k, 'id1').length, 0); assert(Y.dutiesOf(S, k, 'id0').every(x => x.d > 14)); assert.equal(m.d.p1[20], 'id5'); assert.equal(m.d.p1[9], 'id4'); assert.notEqual(m.d.p1[10], 'id3');
  const c = Y.check(S, k); assert.deepEqual(c.pr.free, [21, 21]); assert.deepEqual(c.list.filter(x => x.t !== 'xoris'), []);
});
T('Όταν όλοι ζητούν την ίδια μέρα, κάποιος μπαίνει και φαίνεται', () => {
  const S = mk(ten), k = '2027-02'; Y.snap(S, k); for (const p of S.ppl) Y.setMark(S, p.id, '2027-02-14', 'n'); go(S, k);
  const c = Y.check(S, k); assert.equal(c.list.length, 1); assert.equal(c.list[0].t, 'free'); assert.equal(c.list[0].d, 14);
  for (const p of S.ppl) Y.setMark(S, p.id, '2027-02-14', 'a'); go(S, k); assert.equal(Y.check(S, k).list[0].t, 'keno');
});
T('Ό,τι έγινε παραπάνω ισορροπεί τον επόμενο μήνα', () => {
  const S = mk(ten); Y.snap(S, '2027-01'); const m = S.mon['2027-01'];
  for (let d = 1; d <= 31; d++) Y.put(m, 'p1', d, 'id' + (d <= 5 ? 0 : (d % 9) + 1));
  go(S, '2027-02'); const st = Y.stats(S, '2027-02');
  assert(st.id0.t <= 2, 'id0 ' + st.id0.t); 
  const tot = {}; for (const k of ['2027-01', '2027-02', ]) { const s = Y.stats(S, k); for (const id in s) tot[id] = (tot[id] || 0) + s[id].t; }
  assert(Math.max(...Object.values(tot)) - Math.min(...Object.values(tot)) <= 2, JSON.stringify(tot));
});
T('Μισός φόρτος, θέσεις που δεν κάνει, δύο θέσεις την ημέρα', () => {
  const S = mk(ten), k = '2027-02'; S.set.posts.push({ id: 'p2', n: 'Β', w: 'off' }); S.ppl[0].w = 50; S.ppl[1].no = ['p1']; go(S, k);
  const st = Y.stats(S, k); assert(st.id0.t < st.id2.t); assert(Y.dutiesOf(S, k, 'id1').every(x => x.p === 'p2'));
  for (const p of S.ppl) { const d = Y.dutiesOf(S, k, p.id).map(x => x.d); assert.equal(new Set(d).size, d.length); }
  assert.equal(Object.keys(S.mon[k].d.p2).length, 8);
});
T('Συμπλήρωση κενών: τα υπόλοιπα δεν πειράζονται', () => {
  const S = mk(ten), k = '2027-02'; go(S, k); const m = S.mon[k], b = JSON.parse(JSON.stringify(m.d.p1)), who = b[12];
  Y.setMark(S, who, '2027-02-12', 'a'); delete m.d.p1[20]; const r = Y.solve(S, k, { fill: 1 });
  for (let d = 1; d <= 28; d++) if (d !== 12 && d !== 20) assert.equal(r.d.p1[d], b[d]); assert.notEqual(r.d.p1[12], who); assert(r.d.p1[20]);
  const r2 = Y.solve(S, k, { today: '2027-02-15', seed: 9 }); for (let d = 1; d < 15; d++) if (d !== 12) assert.equal(r2.d.p1[d], b[d]);
});
T('Απόσταση και με τον προηγούμενο μήνα', () => {
  const S = mk(ten); Y.snap(S, '2027-01'); Y.put(S.mon['2027-01'], 'p1', 31, 'id3'); Y.put(S.mon['2027-01'], 'p1', 30, 'id4'); go(S, '2027-02');
  assert(!['id3', 'id4'].includes(S.mon['2027-02'].d.p1[1])); assert.notEqual(S.mon['2027-02'].d.p1[2], 'id3');
});
T('Η λύση φτάνει το πραγματικά καλύτερο (εξαντλητικός έλεγχος σε μικρά προβλήματα)', () => {
  const k = '2027-02'; let seed = 5; const R = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  for (let t = 0; t < 12; t++) {
    const S = mk(ten.slice(0, 4)); Y.snap(S, k); const m = S.mon[k];
    for (const p of S.ppl) m.mk[p.id] = Array.from({ length: 28 }, () => R() < .15 ? 'n' : R() < .1 ? 'y' : R() < .05 ? 'a' : '.').join('');
    go(S, k); const free = []; for (let d = 1; d <= 28; d++) if (d > 20) free.push(d); else m.pin.p1 = Object.assign(m.pin.p1 || {}, { [d]: 1 });   // 8 ελεύθερες μέρες = 4^8
    for (const d of free) delete m.d.p1[d];
    const got = Y.solve(S, k).cost, pr = Y.problem(S, k), base = pr.P.map(q => Y.dutiesOf(S, k, q.id).map(x => x.d)); let best = Infinity;
    const memo = pr.P.map(() => ({}));
    for (let c = 0; c < 65536; c++) { let v = 0; for (let i = 0; i < 4 && v < best + 2e4; i++) { let mask = 0; for (let j = 0; j < 8; j++) if ((c >> 2 * j & 3) === i) mask |= 1 << j; if (memo[i][mask] == null) memo[i][mask] = pr.cost(i, base[i].concat(free.filter((_, j) => mask >> j & 1))); v += memo[i][mask]; } if (v < best) best = v; }
    assert(got <= best + 1e-6, 'βρήκε ' + got + ', υπάρχει ' + best);
  }
});
T('Κωδικοί: πρόσκληση και απάντηση', () => {
  const S = mk(['ΠΑΠΑΔΟΠΟΥΛΟΣ ΓΕΩΡΓΙΟΣ', 'Ώριμος-Ζαΐμης O\'Neil 😀']); S.ppl[0].r = 'Λγός (ΜΧ)'; S.set.unit = 'ΛΜΧ'; S.set.lim = 6; S.ppl[0].b0 = 2; S.ppl[1].keep = 1; Y.month(S, '2027-03').dl = '2027-02-20';
  const t = Y.encAsk(S, '2027-03'), a = Y.decAsk(t);
  assert.deepEqual(a, { k: '2027-03', unit: 'ΛΜΧ', dl: '2027-02-20', lim: 6, hol: [15, 25], ppl: [{ id: 'id0', n: 'Λγός ΠΑΠΑΔΟΠΟΥΛΟΣ Γ.', b: 2, k: 0 }, { id: 'id1', n: 'Ώριμος-Ζαΐμης O.', b: 0, k: 1 }] });
  const S2 = mk(['ΝΙΚΟΥ ΑΝΝΑ', 'ΝΙΚΟΥ ΑΡΗΣ']); assert.deepEqual(Y.decAsk(Y.encAsk(S2, '2027-03')).ppl.map(p => p.n), ['ΝΙΚΟΥ ΑΝΝΑ', 'ΝΙΚΟΥ ΑΡΗΣ']);
  assert.equal(Y.dec(Y.enc('Ϊδια «εισαγωγικά» 😀 €')), 'Ϊδια «εισαγωγικά» 😀 €');
  assert(!/[_*~]/.test(t)); assert.equal(Y.decAsk(t.slice(0, 20) + 'z'), null);
  const m = 'yynn' + '.'.repeat(20) + 'raaaaaa', A = { k: '2027-03', id: 'id0', mk: m, t: 1700000000000, c: 'Γάμος στις 3 | μέχρι αργά', kd: 1 };
  const x = Y.encAns(A), msg = u => 'Δήλωση\nhttps://x.gr/y/#a=' + u + '\n';
  assert.deepEqual(Y.decAns(x), Object.assign({}, A, { c: 'Γάμος στις 3   μέχρι αργά' }));
  const B = Y.encAns({ k: '2027-03', id: 'id1', mk: '.'.repeat(31), t: 5, c: '' }), old = Y.encAns(Object.assign({}, A, { mk: '.'.repeat(31), t: 3 })), U = Y.encAns(Object.assign({}, A, { id: 'zz' }));
  const r = Y.readAnswers(S, msg(x) + msg(B) + msg(U) + msg(x.slice(0, -6)));
  assert.equal(r.ok.length, 2); assert.equal(r.unknown.length, 1); assert.equal(r.broken, 1); assert.equal(S.mon['2027-03'].mk.id0, m);
  Y.snap(S, '2027-03'); assert.deepEqual([S.mon['2027-03'].ppl.id0.k, S.mon['2027-03'].ppl.id1.k], [1, 0]);   // η δήλωση του μήνα μετράει πάνω από τα Στελέχη
  assert.equal(Y.readAnswers(S, msg(old)).old.length, 1); assert.equal(S.mon['2027-03'].mk.id0, m);
});
T('Ονόματα από κείμενο και Excel', () => {
  assert.deepEqual(Y.parseNames('1. Λγός (ΜΧ) ΠΑΠΑΣ ΝΙΚΟΣ\nΕπχίας\tΔΗΜΟΥ\tΑΝΝΑ\nΚΩΣΤΑ ΜΑΡΙΑ\n\n'), [{ r: 'Λγός (ΜΧ)', n: 'ΠΑΠΑΣ ΝΙΚΟΣ' }, { r: 'Επχίας', n: 'ΔΗΜΟΥ ΑΝΝΑ' }, { r: '', n: 'ΚΩΣΤΑ ΜΑΡΙΑ' }]);
});
T('ΛΜΧ4: εισαγωγή και στήλη για το σεντόνι', () => {
  const D = { ste: [{ 'ΒΑΘΜΟΣ': 'ΛΓΟΣ', 'ΟΝΟΜΑΤΕΠΩΝΥΜΟ': 'ΠΑΠΑΣ ΝΙΚΟΣ' }, { 'ΒΑΘΜΟΣ': 'ΛΧΙΑΣ', 'ΟΝΟΜΑΤΕΠΩΝΥΜΟ': 'ΔΗΜΟΥ ΑΝΝΑ' }], yp: [{ 'ΚΩΔΙΚΟΣ': 'ΑΥ', 'ΠΟΙΟΣ': 'ΣΤΕΛΕΧΟΣ', 'ΘΕΣΗ': 'Αξ. Υπηρεσίας' }, { 'ΚΩΔΙΚΟΣ': 'Θ1', 'ΠΟΙΟΣ': 'ΟΠΛΙΤΗΣ' }], months: { '2027-01': { ste: { 'ΑΥ': ['ΠΑΠΑΣ ΝΙΚΟΣ', 'ΔΗΜΟΥ ΑΝΝΑ', '', 'ΑΛΛΟΣ'], '#ΦΡΑΣΗ': ['ΝΑΙ'] } }, '2027-03': { ste: { 'ΑΥ': ['ΠΑΠΑΣ ΝΙΚΟΣ'] } } } };
  const S = Y.empty(); assert.deepEqual(Y.lmx4Info(D).posts, [{ k: 'ΑΥ', n: 'Αξ. Υπηρεσίας', c: 4, apon: false }]);
  assert.deepEqual(Y.lmx4Import(S, D, ['ΑΥ'], '2027-02'), { added: 2, mines: 1 }); assert.deepEqual(Y.lmx4Import(S, D, ['ΑΥ'], '2027-02'), { added: 0, mines: 1 }); assert.equal(S.ppl.length, 2);
  assert.equal(Y.repo(S, S.ppl[0].id).open.length, 0);
  const Z = mk(['ΠΑΠΑΣ ΝΙΚΟΣ', 'ΔΗΜΟΥ ΑΝΝΑ']); go(Z, '2027-02'); const b4 = JSON.stringify(Z.mon['2027-02'].d); Y.lmx4Import(Z, D, ['ΑΥ'], '2027-02');
  assert.equal(JSON.stringify(Z.mon['2027-02'].d), b4); assert.deepEqual(Z.set.posts, [{ id: 'p1', n: 'ΑΥ', k: 'ΑΥ', w: 'all' }]);
  const c = Y.lmx4Column(S, '2027-01', S.set.posts[0]).split('\r\n'); assert.equal(c.length, 31); assert.deepEqual(c.slice(0, 4), ['ΠΑΠΑΣ ΝΙΚΟΣ', 'ΔΗΜΟΥ ΑΝΝΑ', '', '']);
});
T('Χρόνος: 25 στελέχη, 2 θέσεις', () => {
  const S = mk(Array.from({ length: 25 }, (_, i) => 'Σ' + i + ' Χ')); S.set.posts.push({ id: 'p2', n: 'Β' }); const t = Date.now(); go(S, '2027-01'); const ms = Date.now() - t; console.log('    ' + ms + ' ms'); assert(ms < 4000); assert.deepEqual(Y.check(S, '2027-01').list, []);
});
console.log('\n' + n + ' δοκιμές πέρασαν');
