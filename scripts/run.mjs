// run.mjs — the sealed run. It builds five journals from fixed seeds and puts the kernel through them. The journals are
// SYNTHETIC: ideas and takes drawn by a seeded generator from small word lists, written by no agent. That is the point of
// the run: the kernel's properties are measured on data whose right answer can be worked out another way. Every flag is
// worked out WITHOUT the kernel's own reader: the cross-day cases are found here by brute force.
//   node scripts/run.mjs        (after node scripts/seal.mjs: the run records the seal's hash)
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { append, verify, toJsonl, fromJsonl, crossDay } from '../kernel.mjs';

const sha = (b) => createHash('sha256').update(b).digest('hex');
if (!existsSync('SEAL.json')) { console.error('no SEAL.json: seal first (node scripts/seal.mjs)'); process.exit(1); }
const SEEDS = [1, 2, 3, 4, 5], ENTRIES = 200;
const IDEAS = [['a rota tool for the village hall', 'Village hall rota tool', 'rota tool: the village hall'], ['an invoice reminder bot', 'Invoice reminder bot!', 'bot to remind invoice'], ['a pantry stock checker', 'stock checker for a pantry', 'pantry stock checker'],
  ['a bike repair booking page', 'booking page for bike repair', 'bike repair booking page'], ['a seed swap map', 'map of the seed swap', 'seed swap map'], ['a meeting notes summariser', 'summariser for meeting notes'], ['a shift handover log', 'handover log for shifts'],
  ['a tool library tracker', 'tracker for a tool library', 'tool library tracker'], ['a school run planner', 'planner for the school run'], ['a leaflet round map', 'leaflet round map']];
const WORDS = 'weekly grid print view offline simple form list export remind late polite count shelf low alert photo price slot book fix queue note short action owner date tag share local small fast clear plain sort'.split(' ');
const AGENTS = ['femto agent A', 'femto agent B', 'femto agent C', 'minted model A', 'minted model B', 'minted model C'];
const STOP = new Set(['the', 'a', 'an', 'of', 'for', 'to', 'and', 'in', 'on', 'with', 'that', 'is', 'it', 'by', 'or', 'as', 'at']);
// an independent idea key, written here so that the check does not use the kernel's own
const keyOf = (idea) => [...new Set(idea.toLowerCase().split(/[^\p{L}\p{N}]+/u).filter((w) => w !== '' && !STOP.has(w)))].sort().join(' ');
const rng = (seed) => { let x = seed * 7919 + 13; return () => (x = (Math.imul(x, 1103515245) + 12345) & 0x7fffffff) / 0x7fffffff; };

const records = SEEDS.map((seed) => {
  const r = rng(seed), pick = (a) => a[Math.floor(r() * a.length)];
  let j = [], appendOnly = true, chainOk = true;
  for (let i = 0; i < ENTRIES; i++) {
    const idea = pick(pick(IDEAS)), day = `2026-12-0${1 + Math.floor(r() * 6)}`, take = Array.from({ length: 5 + Math.floor(r() * 6) }, () => pick(WORDS)).join(' ');
    const before = JSON.stringify(j), res = append(j, { day, agent: pick(AGENTS), idea, take });
    if (!res.ok) continue;                                    // the same agent, idea and day twice: refused, as it should be
    if (JSON.stringify(res.journal.slice(0, j.length)) !== before) appendOnly = false;
    j = res.journal;
    if (!verify(j).ok) chainOk = false;
  }
  const back = fromJsonl(toJsonl(j));
  if (!back.ok || JSON.stringify(back.journal) !== JSON.stringify(j)) chainOk = false;
  // any single change, in any field, to any one record
  let tried = 0, caught = 0;
  const change = [(x) => ({ ...x, take: x.take + ' x' }), (x) => ({ ...x, day: x.day === '2026-12-01' ? '2026-12-02' : '2026-12-01' }), (x) => ({ ...x, agent: x.agent + 'x' }), (x) => ({ ...x, idea: x.idea + ' zebra' }), (x) => ({ ...x, seq: x.seq + 1 })];
  j.forEach((rec, i) => { for (const f of [change[0], change[1 + (i % 4)]]) { const c = j.map((x, k) => (k === i ? f(x) : x)); tried++; if (!verify(c).ok) caught++; } });
  // the cases, by brute force
  const days = new Map();
  for (const x of j) { const k = keyOf(x.idea); if (!days.has(k)) days.set(k, new Set()); days.get(k).add(x.day); }
  const brute = new Set([...days].filter(([, d]) => d.size >= 2).map(([k]) => k));
  const got = crossDay(j), gotKeys = new Set(got.map((g) => g.key));
  const noMissedCase = [...brute].every((k) => gotKeys.has(k));
  const noFalseCase = got.every((g) => brute.has(g.key) && g.pairs.every((p) => p.dayA !== p.dayB)) && got.length === brute.size;
  return { seed, entries: j.length, cases: got.length, tried, caught, appendOnly, chainOk, tamperCaught: tried === caught, noFalseCase, noMissedCase, repeat: JSON.stringify(crossDay(j)) === JSON.stringify(crossDay(back.ok ? back.journal : j)) };
});
writeFileSync('data/run.json', JSON.stringify({ v: 'kar-femto-swarm-run/1', seal: sha(readFileSync('SEAL.json')), note: 'five SYNTHETIC journals from fixed seeds; written by no agent', planned: SEEDS.length, records }, null, 1) + '\n');
writeFileSync('data/published.json', JSON.stringify({ v: 'kar-femto-swarm-published/1', run: true }, null, 1) + '\n');
console.log(records.map((r) => `seed ${r.seed}: ${r.entries} takes, ${r.cases} cases, tamper ${r.caught}/${r.tried}, append ${r.appendOnly}, chain ${r.chainOk}, false ${!r.noFalseCase}, missed ${!r.noMissedCase}, repeat ${r.repeat}`).join('\n'));
