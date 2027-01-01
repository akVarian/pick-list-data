// Saves One Piece deck totals sent by the Pick List's "Import Top Decks" (see save-import.yml).
// The input is untrusted text: check every field and write only what passes.
import fs from 'node:fs';
const bad = m => { console.error('Rejected:', m); process.exit(1); };
const CARD = /^[A-Z]{1,4}\d{0,2}-\d{3}$/;
const int = (x, max) => Number.isInteger(x) && x > 0 && x <= max;
let d; try { d = JSON.parse(process.env.DATA || ''); } catch { bad('not JSON'); }
if (!d || d.v !== 1) bad('wrong version');
if (!/^OP\d{2}$/.test(d.newest)) bad('newest set');
if (!/^\d{4}-\d\d-\d\d$/.test(d.since)) bad('start date');
if (!int(d.at, Date.now() + 6e5)) bad('time');
const out = { v: 1, newest: d.newest, since: d.since, at: d.at, n: 0, d: {} };
const leaders = Object.entries(d.d || {});
if (!leaders.length || leaders.length > 300) bad('leader count');
for (const [id, L] of leaders) {
  if (!CARD.test(id) || !L || !int(L.n, 5000)) bad('leader ' + id.slice(0, 20));
  const c = {};
  const cards = Object.entries(L.c || {});
  if (!cards.length || cards.length > 1000) bad('card count');
  for (const [k, n] of cards) { if (!CARD.test(k) || !int(n, L.n)) bad('card ' + k.slice(0, 20)); c[k] = n; }
  out.d[id] = { n: L.n, m: String(L.m || id).replace(/[^\p{L}\p{N} .,&'()\/-]/gu, '').slice(0, 40), c };
  out.n += L.n;
}
fs.writeFileSync('data/op-import.json', JSON.stringify(out));
console.log('Saved', out.n, 'decks,', leaders.length, 'leaders,', out.newest);
