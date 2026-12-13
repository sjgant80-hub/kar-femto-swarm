// kernel.mjs — Femto Swarm Across Sessions. Pure and total: nothing here reads a file, the clock or the network, and
// nothing throws.
//
// A swarm of small models is run once a day. Each member writes its take on the day's build idea. A day later the
// session that wrote yesterday's takes is gone, and today's members cannot know what yesterday's said. This kernel is
// the memory between them: an append-only journal, one record per take, each record chained to the one before it, and
// a reader that finds the ideas answered on more than one day and says whether the answers agree.
//
//   ideaKey(idea)               → the idea's identity: its words, lower-cased, without filler, sorted, joined by a space
//   append(journal, entry)      → { ok, journal, record } | { ok:false, why }   a new journal; the old one is never changed
//   verify(journal)             → { ok, n } | { ok:false, at, why }   every record is whole and chained to the one before
//   toJsonl(journal) / fromJsonl(text)     the journal as lines of JSON, and back (a broken chain is refused)
//   byDay(journal)              → [{ day, n, agents }]
//   overlap(a, b)               → { score, shared }   how much two takes say the same words (0 to 1)
//   crossDay(journal)           → the ideas answered on two or more different days, each with its pairs and a verdict
//   summary(journal)            → { records, days, agents, ideas, crossDay }
// A member is named by a label only (a femto agent, "A", "B"): the kernel never needs to know what it is.
export const MAX_IDEA = 300;
export const MAX_TAKE = 2000;
export const MAX_AGENT = 40;
export const MAX_RECORDS = 5000;
export const MAX_GROUP = 60;
export const CONVERGED = 0.5;
export const PARTIAL = 0.2;
export const ZERO = '0000000000000000';
const STOP = new Set(['the', 'a', 'an', 'of', 'for', 'to', 'and', 'in', 'on', 'with', 'that', 'is', 'it', 'by', 'or', 'as', 'at']);

const isStr = (x) => typeof x === 'string';
const isObj = (x) => x !== null && typeof x === 'object' && !Array.isArray(x);
// a record the readers can use: a real day, a non-empty key, and every field the readout names
const usable = (r) => isObj(r) && isDay(r.day) && isStr(r.key) && r.key !== '' && isStr(r.take) && isStr(r.agent) && isStr(r.idea) && Number.isInteger(r.seq);

const words = (text) => (isStr(text) ? (text.toLowerCase().match(/[\p{L}\p{N}]+/gu) || []) : []).filter((w) => !STOP.has(w));
export const ideaKey = (idea) => [...new Set(words(idea))].sort().join(' ');

export function isDay(s) {
  if (!isStr(s) || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const [y, m, d] = s.split('-').map(Number), t = new Date(Date.UTC(y, m - 1, d));
  return t.getUTCFullYear() === y && t.getUTCMonth() === m - 1 && t.getUTCDate() === d;
}

// a checksum against accident, not a signature: two 32-bit FNV-1a passes with different seeds, as 16 hex digits
export function hash(text) {
  const s = isStr(text) ? text : '';
  let a = 0x811c9dc5, b = (0x01000193 ^ 0x9e3779b9) >>> 0;
  for (let i = 0; i < s.length; i++) {
    const c = s.charCodeAt(i);
    a = Math.imul(a ^ c, 0x01000193) >>> 0;
    b = Math.imul(b ^ (c + i), 0x85ebca6b) >>> 0;
  }
  return a.toString(16).padStart(8, '0') + b.toString(16).padStart(8, '0');
}

const link = (prev, seq, day, agent, idea, take) => hash([prev, seq, day, agent, idea, take].join('\u001f'));

export function append(journal, entry) {
  if (!Array.isArray(journal)) return { ok: false, why: 'the journal must be a list' };
  if (journal.length >= MAX_RECORDS) return { ok: false, why: 'the journal is full' };
  if (!isObj(entry)) return { ok: false, why: 'the entry must be an object' };
  const { day } = entry, agent = isStr(entry.agent) ? entry.agent.trim() : '', idea = isStr(entry.idea) ? entry.idea.trim() : '', take = isStr(entry.take) ? entry.take.trim() : '';
  if (!isDay(day)) return { ok: false, why: 'the day must be a real date as YYYY-MM-DD' };
  if (agent === '' || agent.length > MAX_AGENT) return { ok: false, why: `the agent needs a label of 1 to ${MAX_AGENT} characters` };
  const key = ideaKey(idea);
  if (idea === '' || idea.length > MAX_IDEA || key === '') return { ok: false, why: `the idea needs 1 to ${MAX_IDEA} characters and a real word` };
  if (take === '' || take.length > MAX_TAKE) return { ok: false, why: `the take needs 1 to ${MAX_TAKE} characters` };
  if (journal.some((r) => isObj(r) && r.day === day && r.agent === agent && r.key === key)) return { ok: false, why: 'this agent has already written on this idea on this day' };
  const last = journal.length ? journal[journal.length - 1] : null, prev = isObj(last) && isStr(last.h) ? last.h : ZERO, seq = journal.length + 1;
  const record = { seq, day, agent, idea, take, key, prev, h: link(prev, seq, day, agent, idea, take) };
  return { ok: true, journal: [...journal, record], record };
}

export function verify(journal) {
  if (!Array.isArray(journal)) return { ok: false, at: 0, why: 'the journal must be a list' };
  let prev = ZERO;
  for (let i = 0; i < journal.length; i++) {
    const r = journal[i], at = i + 1;
    if (!isObj(r) || r.seq !== at || !isDay(r.day) || !isStr(r.agent) || !isStr(r.idea) || !isStr(r.take) || !isStr(r.key) || !isStr(r.prev) || !isStr(r.h)) return { ok: false, at, why: 'the record is not whole' };
    if (r.key !== ideaKey(r.idea)) return { ok: false, at, why: 'the record\'s idea key is not its idea\'s' };
    if (r.prev !== prev) return { ok: false, at, why: 'the record is not chained to the one before' };
    if (r.h !== link(r.prev, r.seq, r.day, r.agent, r.idea, r.take)) return { ok: false, at, why: 'the record has been changed' };
    prev = r.h;
  }
  return { ok: true, n: journal.length };
}

export const toJsonl = (journal) => (Array.isArray(journal) ? journal.map((r) => JSON.stringify(r)).join('\n') : '');

export function fromJsonl(text) {
  if (!isStr(text)) return { ok: false, at: 0, why: 'the journal text must be text' };
  const journal = [];
  const lines = text.split(/\r?\n/).filter((l) => l.trim() !== '');
  if (lines.length > MAX_RECORDS) return { ok: false, at: 0, why: 'the journal is too long' };
  for (let i = 0; i < lines.length; i++) {
    let r;
    try { r = JSON.parse(lines[i]); } catch { return { ok: false, at: i + 1, why: 'the line is not JSON' }; }
    if (!isObj(r)) return { ok: false, at: i + 1, why: 'the line is not a record' };
    journal.push(r);
  }
  const v = verify(journal);
  return v.ok ? { ok: true, journal } : v;
}

export function byDay(journal) {
  if (!Array.isArray(journal)) return [];
  const days = new Map();
  for (const r of journal) {
    if (!usable(r)) continue;
    const d = days.get(r.day) || { day: r.day, n: 0, agents: new Set() };
    d.n++; d.agents.add(r.agent); days.set(r.day, d);
  }
  return [...days.keys()].sort().map((day) => ({ day, n: days.get(day).n, agents: [...days.get(day).agents].sort() }));
}

export function overlap(a, b) {
  const x = new Set(words(a).filter((w) => w.length >= 3)), y = new Set(words(b).filter((w) => w.length >= 3));
  const shared = [...x].filter((w) => y.has(w)).sort(), union = x.size + y.size - shared.length;
  return { score: union === 0 ? 0 : Math.round((1000 * shared.length) / union) / 1000, shared };
}

export const verdict = (score) => (typeof score !== 'number' ? 'diverged' : score >= CONVERGED ? 'converged' : score >= PARTIAL ? 'partial' : 'diverged');

export function crossDay(journal) {
  if (!Array.isArray(journal)) return [];
  const groups = new Map();
  for (const r of journal) {
    if (!usable(r)) continue;
    const g = groups.get(r.key) || [];
    g.push(r); groups.set(r.key, g);
  }
  const out = [];
  for (const [key, all] of groups) {
    const days = [...new Set(all.map((r) => r.day))].sort();
    if (days.length < 2) continue;
    const rs = all.slice(0, MAX_GROUP), pairs = [];
    rs.forEach((x, i) => rs.slice(i + 1).filter((y) => y.day !== x.day).forEach((y) => {
      const o = overlap(x.take, y.take);
      pairs.push({ a: x.seq, b: y.seq, dayA: x.day, dayB: y.day, agentA: x.agent, agentB: y.agent, score: o.score, shared: o.shared });
    }));
    pairs.sort((p, q) => q.score - p.score);       // a stable sort: pairs of equal score stay in the order the journal wrote them
    const best = pairs.length ? pairs[0].score : 0;
    out.push({ key, idea: all[0].idea, days, agents: [...new Set(all.map((r) => r.agent))].sort(), records: all.length, truncated: all.length > MAX_GROUP, pairs, best, verdict: verdict(best) });
  }
  return out.sort((p, q) => q.days.length - p.days.length || q.best - p.best);   // stable: equal cases stay in the order their idea first appeared
}

export function summary(journal) {
  if (!Array.isArray(journal)) return { records: 0, days: 0, agents: 0, ideas: 0, crossDay: 0 };
  const ok = journal.filter(usable);
  return {
    records: ok.length, days: new Set(ok.map((r) => r.day)).size, agents: new Set(ok.map((r) => r.agent)).size,
    ideas: new Set(ok.map((r) => r.key)).size, crossDay: crossDay(ok).length,
  };
}

export default { MAX_IDEA, MAX_TAKE, MAX_AGENT, MAX_RECORDS, MAX_GROUP, CONVERGED, PARTIAL, ZERO, ideaKey, isDay, hash, append, verify, toJsonl, fromJsonl, byDay, overlap, verdict, crossDay, summary };
