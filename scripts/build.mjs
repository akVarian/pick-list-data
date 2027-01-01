// Builds data/<game>.json: current-format top-deck data for the OrionTCG26 Pick List.
// Same logic as the Pick List bookmark; runs daily from GitHub Actions.
import fs from 'node:fs';
import { DOMParser } from 'linkedom';

const sleep = ms => new Promise(r => setTimeout(r, ms));
const H = { 'User-Agent': 'Mozilla/5.0 (OrionTCG26 pick-list-data)' };
const numOf = s => { const m = String(s ?? '').match(/\d+/); return m ? parseInt(m[0], 10) : NaN; };
const nrm = s => String(s || '').toLowerCase().replace(/\(.*?\)/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
const log = (...a) => console.log(new Date().toISOString().slice(11, 19), ...a);

// Limitless rate-limits hard: space requests out, honour Retry-After, and stop at a time budget.
const GAP = 2500;
const START = Date.now(), BUDGET = (+process.env.BUDGET_MIN || 100) * 60000;
const outOfTime = () => Date.now() - START > BUDGET;
let lastReq = 0;
async function gj(u) {
  for (let k = 0; k < 12; k++) {
    const wait = lastReq + GAP - Date.now(); if (wait > 0) await sleep(wait);
    lastReq = Date.now();
    const r = await fetch(u, { headers: H });
    if (r.status === 429) {
      const ra = Math.min(600, Math.max(30, +r.headers.get('retry-after') || 60 * (k + 1)));
      log('rate limited, waiting', ra + 's'); await sleep(ra * 1000);
      if (outOfTime()) break; continue;
    }
    const t = await r.text();
    try { return JSON.parse(t); } catch { await sleep(8000); }
  }
  throw new Error('Limitless request failed: ' + u);
}
async function ftext(u) {
  for (let k = 0; k < 4; k++) {
    const r = await fetch(u, { headers: H });
    if (r.ok) return await r.text();
    log('busy', r.status, u); await sleep(10000);
  }
  throw new Error('Could not read ' + u);
}

const GAMES = {
  op: { lim: 'OP', fmt: '', skipFmt: 'EXTRA', mainSet: /^OP\d+$/, lkey: x => x.set + '-' + x.number, nameSecs: null },
  pokemon: { lim: 'PTCG', fmt: 'STANDARD', lkey: x => String(x.set).toUpperCase() + '-' + numOf(x.number), nameSecs: { trainer: 1, energy: 1 } },
  lorcana: { src: 'ink', site: { name: 'InkDecks', base: 'https://inkdecks.com', list: '/lorcana-metagame/core', link: '/lorcana-metagame/core/', trends: (h) => h + '/card-trends', col: 2, ink: 1 } },
  riftbound: { src: 'ink', site: { name: 'RiftDecks', base: 'https://riftdecks.com', list: '/legends', link: '/legends/constructed/', trends: (h, slug) => '/legends/' + slug + '/card-trends', col: 5 } },
};

const MAX_DECKS = 100; // the Pick List can use up to 100 top decks

function slim(out) {
  // keep card lists only for the most-played decks, and names only for cards still referenced
  const T = out.tours[out.use[0]];
  const top = new Set(Object.keys(T.decks).sort((a, b) => T.decks[b] - T.decks[a]).slice(0, MAX_DECKS));
  for (const d of Object.keys(T.agg)) if (!top.has(d)) delete T.agg[d];
  const keep = new Set();
  for (const d of Object.keys(T.agg)) for (const k of Object.keys(T.agg[d].c)) keep.add(k);
  for (const m of ['names', 'nm', 'slug']) if (out[m]) for (const k of Object.keys(out[m])) if (!keep.has(k)) delete out[m][k];
  return out;
}

async function readTour(t, G, cache) {
  const T = { date: t.date, decks: {}, dn: {}, agg: {}, nl: 0, sets: {} };
  try {
    const s = await gj('https://play.limitlesstcg.com/api/tournaments/' + t.id + '/standings');
    s.forEach(p => {
      if (!p.deck || !p.deck.id) return;
      const d = p.deck.id;
      T.decks[d] = (T.decks[d] || 0) + 1; T.dn[d] = p.deck.name || d;
      if (p.decklist && typeof p.decklist === 'object') {
        T.nl++;
        const A = T.agg[d] || (T.agg[d] = { n: 0, c: {} }); A.n++;
        const seen = {};
        Object.keys(p.decklist).forEach(sec => {
          let arr = p.decklist[sec]; if (!Array.isArray(arr)) arr = arr ? [arr] : [];
          arr.forEach(c => {
            if (!c || c.set == null || c.number == null) return;
            const k = G.lkey(c); if (seen[k]) return; seen[k] = 1;
            A.c[k] = (A.c[k] || 0) + 1; T.sets[String(k).split('-')[0]] = 1;
            if (c.name) cache.names[k] = c.name;
            if (G.nameSecs && (G.nameSecs === 'all' || G.nameSecs[sec])) cache.nm[k] = 1;
          });
        });
      }
    });
  } catch { T.err = 1; }
  return T;
}

// Sets that can mark the start of the format. One Piece uses only the newest main booster (OPnn):
// starter decks, reprints and rarely played sets come and go and would cut the format short.
function formatSets(sets, G) {
  if (!G.mainSet) return sets;
  const main = sets.filter(c => G.mainSet.test(c)).sort((a, b) => numOf(b) - numOf(a));
  return main.length ? main.slice(0, 1) : sets;
}

async function buildLim(g) {
  const G = GAMES[g];
  const cfile = `cache/${g}.json`;
  let cache = { tours: {}, names: {}, nm: {} };
  try { cache = JSON.parse(fs.readFileSync(cfile, 'utf8')); } catch {}
  const now = new Date().toISOString();
  let used = [], walked = {}, nL = 0, C = null, cnt = {}, miss = {}, last = {}, newest = null, bound = null, done = false, fetched = 0;
  let partial = false;
  const saveCache = () => { fs.mkdirSync('cache', { recursive: true }); fs.writeFileSync(cfile, JSON.stringify(cache)); };
  for (let pg = 1; pg <= 200 && !done; pg++) {
    if (outOfTime()) { partial = true; log(g, 'time budget reached — will continue next run'); break; }
    const r = await gj('https://play.limitlesstcg.com/api/tournaments?game=' + G.lim + '&limit=50&page=' + pg);
    if (!r || !r.length) break;
    for (let i = 0; i < r.length && !done; i++) {
      const t = r[i];
      if (t.date > now) continue;
      if (G.fmt && t.format && String(t.format).toUpperCase() !== G.fmt) continue;
      if (G.skipFmt && String(t.format || '').toUpperCase() === G.skipFmt) continue;
      let T = cache.tours[t.id];
      if (!T || T.err || !T.sets) {
        if (outOfTime()) { partial = true; done = true; break; }
        T = await readTour(t, G, cache); cache.tours[t.id] = T; fetched++;
        if (fetched % 20 === 0) saveCache();
      } else if (G.mainSet && Date.now() - Date.parse(t.date) < 2 * 864e5 && !outOfTime()) {
        // recent event: it may have been read mid-event. Organizers can hide lists later, so never trade lists for none.
        const N = await readTour(t, G, cache); fetched++;
        if (!N.err && N.nl >= (T.nl || 0) && Object.keys(N.decks).length) { T = N; cache.tours[t.id] = T; }
      }
      walked[t.id] = 1; used.push(t.id);
      if (T.nl) {
        nL++;
        const cs = Object.keys(T.sets);
        cs.forEach(c => { last[c] = used.length - 1; });
        if (!C) {
          cs.forEach(c => { cnt[c] = (cnt[c] || 0) + 1; });
          if (nL >= 10) { C = formatSets(Object.keys(cnt).filter(c => cnt[c] >= 3), G); C.forEach(c => { miss[c] = 0; }); }
        } else {
          for (const c of C) {
            if (T.sets[c]) miss[c] = 0;
            else if (++miss[c] >= 10) { newest = c; used = used.slice(0, last[c] + 1); bound = cache.tours[used[used.length - 1]].date; done = true; break; }
          }
        }
      }
    }
    log(g, 'page', pg, '·', used.length, 'tournaments', fetched ? `(${fetched} new)` : '');
  }
  if (!partial) for (const id of Object.keys(cache.tours)) if (!walked[id]) delete cache.tours[id];
  saveCache();
  // merge the current-format tournaments into one block (same totals the Pick List computes)
  const M = { date: now, decks: {}, dn: {}, agg: {}, nl: 0 };
  for (const id of used) {
    const T = cache.tours[id]; if (!T) continue;
    M.nl += T.nl || 0;
    for (const d of Object.keys(T.decks)) { M.decks[d] = (M.decks[d] || 0) + T.decks[d]; if (T.dn && T.dn[d]) M.dn[d] = T.dn[d]; }
    for (const d of Object.keys(T.agg || {})) {
      const A = M.agg[d] || (M.agg[d] = { n: 0, c: {} }); A.n += T.agg[d].n;
      for (const k of Object.keys(T.agg[d].c)) A.c[k] = (A.c[k] || 0) + T.agg[d].c[k];
    }
  }
  return slim({ v2: 1, hosted: 1, at: Date.now(), newest, bound: bound ? String(bound).slice(0, 10) : null, ntours: used.filter(id => cache.tours[id] && Object.keys(cache.tours[id].decks).length).length, partial: partial ? 1 : undefined, tours: { all: M }, use: ['all'], names: cache.names, nm: cache.nm });
}

const INKS = ['amber', 'amethyst', 'emerald', 'ruby', 'sapphire', 'steel'];
async function buildInk(g) {
  const S = GAMES[g].site;
  const d = new DOMParser().parseFromString(await ftext(S.base + S.list), 'text/html');
  const sel = d.querySelector('select[name=metagame_id]');
  const opts = sel ? [...sel.querySelectorAll('option')] : [];
  const so = opts.find(x => x.hasAttribute('selected')) || opts[0];
  const era = so ? so.textContent.trim() : 'current meta';
  const tb = [...d.querySelectorAll('table')].find(t => /Metashare/.test(t.textContent));
  if (!tb) throw new Error(S.name + ' page layout changed');
  const hd = [...tb.querySelectorAll('thead th')].map(x => x.textContent.replace(/\s+/g, ''));
  let di = hd.findIndex(x => /TotalDecks/i.test(x)); if (di < 0) di = 7;
  let arch = [];
  tb.querySelectorAll('tbody tr').forEach(tr => {
    const a = tr.querySelector('a[href*="' + S.link + '"]'); if (!a) return;
    const h = a.getAttribute('href').split('?')[0]; const slug = h.split('/').pop();
    const cells = [...tr.children];
    const n = +String(cells[di] ? cells[di].textContent : '').replace(/[^0-9]/g, '') || 0;
    const w = slug.split('-'); const ik = [];
    while (S.ink && w.length && INKS.includes(w[0])) ik.push(w.shift());
    let nm = S.ink ? ((cells[1] ? cells[1].textContent.trim() : w.join(' ')) || w.join(' ')) : w.map(x => x ? x[0].toUpperCase() + x.slice(1) : x).join(' ');
    if (S.ink && ik.length) nm += ' (' + ik.map(x => x[0].toUpperCase() + x.slice(1)).join('/') + ')';
    arch.push({ h, slug, n, name: nm });
  });
  arch.sort((x, y) => y.n - x.n); arch = arch.filter(x => x.n >= 3).slice(0, 40);
  const T = { date: new Date().toISOString(), decks: {}, dn: {}, agg: {}, nl: 0 };
  const out = { v2: 1, hosted: 1, src: 'ink', site: S.name, slug: {}, info: {}, era, at: 0, tours: { meta: T }, use: ['meta'], names: {}, nm: {}, ntours: 1 };
  for (const A of arch) {
    const h = await ftext(S.base + S.trends(A.h, A.slug));
    const m = /DATA\s*=\s*(\{[\s\S]*?\});\s*\n/.exec(h);
    if (m) {
      try {
        const D = JSON.parse(m[1]); let tot = 0; (D.dates || []).forEach(x => { tot += x.n || 0; });
        const G2 = { n: tot, c: {} };
        (D.rows || []).forEach(r => {
          const k = 'n:' + nrm(r[1]); G2.c[k] = (G2.c[k] || 0) + (+r[S.col] || 0);
          out.names[k] = r[1]; out.nm[k] = 1; if (D.cards && D.cards[r[1]]) out.slug[k] = D.cards[r[1]];
        });
        T.decks[A.slug] = Math.max(A.n, tot); T.dn[A.slug] = A.name; T.agg[A.slug] = G2; T.nl += tot;
      } catch {}
    }
    await sleep(300);
  }
  log(g, era, arch.length, 'deck types', T.nl, 'decks');
  out.at = Date.now();
  return slim(out);
}

const only = process.argv.slice(2);
let failed = 0;
fs.mkdirSync('data', { recursive: true });
for (const g of ['op', 'lorcana', 'riftbound', 'pokemon']) {
  if (only.length && !only.includes(g)) continue;
  try {
    const out = GAMES[g].src === 'ink' ? await buildInk(g) : await buildLim(g);
    const decks = Object.keys(out.tours[out.use[0]].decks).length;
    if (!decks) throw new Error('no decks found');
    fs.writeFileSync(`data/${g}.json`, JSON.stringify(out));
    log(g, 'saved', decks, 'decks');
  } catch (e) { failed++; console.error(g, 'FAILED:', e.message); }
}
if (failed === Object.keys(GAMES).length) process.exit(1);
