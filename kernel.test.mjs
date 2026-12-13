import { test } from 'node:test';
import assert from 'node:assert/strict';
import K, * as N from './kernel.mjs';

const U = { seq: 1, day: '2026-12-01', agent: 'a', idea: 'k', key: 'k', take: 't' };
const add = (j, day, agent, idea, take) => { const r = N.append(j, { day, agent, idea, take }); assert.equal(r.ok, true, r.why); return r.journal; };
const build = () => {
  let j = [];
  j = add(j, '2026-12-01', 'A', 'A rota tool for the village hall', 'Build a rota tool with a weekly grid and a print view');
  j = add(j, '2026-12-01', 'B', 'Invoice reminder bot', 'Send a polite reminder three days before the due date');
  j = add(j, '2026-12-02', 'B', 'village hall rota tool', 'A weekly rota grid, printable, works offline');
  j = add(j, '2026-12-03', 'C', 'Rota tool: village hall!', 'Build a rota tool with a weekly grid and a print view');
  return j;
};

test('constants and exports are pinned', () => {
  assert.deepEqual([N.MAX_IDEA, N.MAX_TAKE, N.MAX_AGENT, N.MAX_RECORDS, N.MAX_GROUP, N.CONVERGED, N.PARTIAL, N.ZERO], [300, 2000, 40, 5000, 60, 0.5, 0.2, '0000000000000000']);
  assert.deepEqual(Object.keys(K), ['MAX_IDEA', 'MAX_TAKE', 'MAX_AGENT', 'MAX_RECORDS', 'MAX_GROUP', 'CONVERGED', 'PARTIAL', 'ZERO', 'ideaKey', 'isDay', 'hash', 'append', 'verify', 'toJsonl', 'fromJsonl', 'byDay', 'overlap', 'verdict', 'crossDay', 'summary']);
});

test('hash: pinned values, 16 hex digits, order matters', () => {
  assert.equal(N.hash(''), '811c9dc59f37782a'); assert.equal(N.hash('abc'), '1a47e90b9f157509'); assert.equal(N.hash('abcd'), 'ce3479bd5e9ae0fa');
  assert.equal(N.hash('ab'), '4d2505ca7a7fc33e'); assert.equal(N.hash('ba'), '3c2ba6ccaad3a8fe'); assert.equal(N.hash('hello world'), 'd58b3fa74b79f839');
  for (const bad of [null, undefined, 5, {}, []]) assert.equal(N.hash(bad), N.hash(''));
});

test('ideaKey: same words, whatever the case, order, filler or punctuation', () => {
  assert.equal(N.ideaKey('A rota tool for the village hall'), 'hall rota tool village');
  assert.equal(N.ideaKey('village hall rota tool'), 'hall rota tool village');
  assert.equal(N.ideaKey('Rota tool: village hall!!'), 'hall rota tool village');
  assert.equal(N.ideaKey('rota rota tool'), 'rota tool');
  assert.equal(N.ideaKey('Café 24h'), '24h café');
  assert.equal(N.ideaKey('the of and to'), '');
  assert.equal(N.ideaKey('an in on with that is it by or as at for'), '');
  assert.equal(N.ideaKey('data a b'), 'b data');
  for (const bad of [null, undefined, 5, {}, []]) assert.equal(N.ideaKey(bad), '');
});

test('isDay: a real calendar date, written YYYY-MM-DD', () => {
  for (const ok of ['2026-12-01', '2024-02-29', '2026-12-31', '2026-01-01']) assert.equal(N.isDay(ok), true, ok);
  for (const bad of ['2026-02-29', '2026-13-01', '2026-00-10', '2026-12-32', '2026-12-00', '2026-1-01', '26-12-01', '2026-12-011', ' 2026-12-01', '2026/12/01', '', null, 20261201, {}, undefined, '2026-04-31']) assert.equal(N.isDay(bad), false, String(bad));
});

test('append: builds a chain; the old journal is not changed', () => {
  const r0 = N.append([], { day: '2026-12-01', agent: ' A ', idea: ' Rota tool ', take: ' weekly grid ' });
  assert.equal(r0.ok, true);
  assert.deepEqual(r0.record, { seq: 1, day: '2026-12-01', agent: 'A', idea: 'Rota tool', take: 'weekly grid', key: 'rota tool', prev: '0000000000000000', h: r0.record.h });
  assert.equal(r0.record.h, N.hash(['0000000000000000', 1, '2026-12-01', 'A', 'Rota tool', 'weekly grid'].join('\u001f')));
  assert.deepEqual(r0.journal, [r0.record]);
  const empty = [], r1 = N.append(empty, { day: '2026-12-01', agent: 'A', idea: 'x idea', take: 't' });
  assert.equal(empty.length, 0); assert.notEqual(r1.journal, empty);
  const r2 = N.append(r1.journal, { day: '2026-12-02', agent: 'A', idea: 'other idea', take: 't2' });
  assert.equal(r2.record.seq, 2); assert.equal(r2.record.prev, r1.record.h); assert.equal(r2.journal.length, 2); assert.equal(r1.journal.length, 1);
  assert.deepEqual(N.verify(r2.journal), { ok: true, n: 2 });
});

test('append: refuses every bad entry with its reason', () => {
  const good = { day: '2026-12-01', agent: 'A', idea: 'an idea', take: 'a take' };
  const why = (e, j = []) => { const r = N.append(j, e); assert.equal(r.ok, false); return r.why; };
  assert.equal(why(good, null), 'the journal must be a list'); assert.equal(why(good, {}), 'the journal must be a list');
  for (const bad of [null, undefined, 5, 'x', [], [good]]) assert.equal(why(bad), 'the entry must be an object');
  for (const d of ['2026-02-30', '', undefined, 5]) assert.equal(why({ ...good, day: d }), 'the day must be a real date as YYYY-MM-DD');
  for (const a of ['', '   ', undefined, 5, 'x'.repeat(41)]) assert.equal(why({ ...good, agent: a }), 'the agent needs a label of 1 to 40 characters');
  assert.equal(N.append([], { ...good, agent: 'x'.repeat(40) }).ok, true);
  for (const i of ['', '  ', undefined, 5, 'x'.repeat(301), 'the of and']) assert.equal(why({ ...good, idea: i }), 'the idea needs 1 to 300 characters and a real word');
  assert.equal(N.append([], { ...good, idea: 'x'.repeat(300) }).ok, true);
  for (const t of ['', ' ', undefined, 5, 'x'.repeat(2001)]) assert.equal(why({ ...good, take: t }), 'the take needs 1 to 2000 characters');
  assert.equal(N.append([], { ...good, take: 'x'.repeat(2000) }).ok, true);
  const j = N.append([], good).journal;
  assert.equal(why({ ...good, idea: 'Idea an!' }, j), 'this agent has already written on this idea on this day');
  assert.equal(N.append(j, { ...good, agent: 'B' }).ok, true); assert.equal(N.append(j, { ...good, day: '2026-12-02' }).ok, true); assert.equal(N.append(j, { ...good, idea: 'different idea' }).ok, true);
  const full = Array.from({ length: N.MAX_RECORDS }, (_, i) => ({ seq: i + 1, day: '2026-12-01', agent: 'z', key: 'k' + i }));
  assert.equal(why(good, full), 'the journal is full');
  assert.equal(N.append(full.slice(1), good).ok, true);
});

test('append: a journal with junk entries still takes a new record', () => {
  const r = N.append([null, 5, { day: '2026-12-01' }], { day: '2026-12-01', agent: 'A', idea: 'idea here', take: 't' });
  assert.equal(r.ok, true); assert.equal(r.record.seq, 4); assert.equal(r.record.prev, N.ZERO);
  assert.equal(N.append([{ h: 5 }], { day: '2026-12-01', agent: 'A', idea: 'idea here', take: 't' }).record.prev, N.ZERO);
  assert.equal(N.append([{ h: 'abc' }], { day: '2026-12-01', agent: 'A', idea: 'idea here', take: 't' }).record.prev, 'abc');
});

test('verify: catches every way a record can be broken', () => {
  const j = build();
  assert.deepEqual(N.verify(j), { ok: true, n: 4 }); assert.deepEqual(N.verify([]), { ok: true, n: 0 });
  const clone = () => JSON.parse(JSON.stringify(j));
  const cut = (f) => { const c = clone(); f(c); return N.verify(c); };
  assert.deepEqual(cut((c) => { c[2].take = 'changed'; }), { ok: false, at: 3, why: 'the record has been changed' });
  for (const f of ['day', 'agent', 'idea', 'seq']) assert.equal(cut((c) => { c[1][f] = f === 'seq' ? 9 : f === 'day' ? '2026-12-09' : 'zz idea'; }).ok, false, f);
  assert.deepEqual(cut((c) => { c[1].prev = '1111111111111111'; }), { ok: false, at: 2, why: 'the record is not chained to the one before' });
  assert.deepEqual(cut((c) => { c.splice(1, 1); }), { ok: false, at: 2, why: 'the record is not whole' });
  assert.deepEqual(cut((c) => { c[0].key = 'other'; }), { ok: false, at: 1, why: 'the record\'s idea key is not its idea\'s' });
  assert.deepEqual(cut((c) => { c[3] = null; }), { ok: false, at: 4, why: 'the record is not whole' });
  assert.deepEqual(cut((c) => { c[0].day = '2026-02-30'; }), { ok: false, at: 1, why: 'the record is not whole' });
  for (const f of ['agent', 'idea', 'take', 'key', 'prev', 'h']) assert.equal(cut((c) => { c[0][f] = 5; }).why, 'the record is not whole', f);
  for (const bad of [null, undefined, {}, 'x', 5]) assert.deepEqual(N.verify(bad), { ok: false, at: 0, why: 'the journal must be a list' });
  assert.deepEqual(N.verify([[]]), { ok: false, at: 1, why: 'the record is not whole' });
});

test('jsonl: round trips, and refuses broken or tampered text', () => {
  const j = build(), text = N.toJsonl(j);
  assert.equal(text.split('\n').length, 4); assert.deepEqual(N.fromJsonl(text), { ok: true, journal: j });
  assert.deepEqual(N.fromJsonl('\n' + text.split('\n').join('\r\n') + '\n\n  \n'), { ok: true, journal: j });
  assert.deepEqual(N.fromJsonl(''), { ok: true, journal: [] });
  assert.deepEqual(N.fromJsonl(text + '\nnot json'), { ok: false, at: 5, why: 'the line is not JSON' });
  assert.deepEqual(N.fromJsonl(text.replace('weekly grid and a print view', 'weekly grid and a print VIEW')), { ok: false, at: 1, why: 'the record has been changed' });
  assert.deepEqual(N.fromJsonl('[1]'), { ok: false, at: 1, why: 'the line is not a record' });
  assert.deepEqual(N.fromJsonl('null'), { ok: false, at: 1, why: 'the line is not a record' });
  assert.deepEqual(N.fromJsonl('5'), { ok: false, at: 1, why: 'the line is not a record' });
  assert.deepEqual(N.fromJsonl('{}'), { ok: false, at: 1, why: 'the record is not whole' });
  assert.deepEqual(N.fromJsonl(text.split('\n').reverse().join('\n')).ok, false);
  for (const bad of [null, undefined, 5, {}, []]) assert.deepEqual(N.fromJsonl(bad), { ok: false, at: 0, why: 'the journal text must be text' });
  assert.deepEqual(N.fromJsonl('{}\n'.repeat(N.MAX_RECORDS + 1)), { ok: false, at: 0, why: 'the journal is too long' });
  assert.equal(N.fromJsonl('{}\n'.repeat(N.MAX_RECORDS)).why, 'the record is not whole');
  for (const bad of [null, undefined, 5, {}, 'x']) assert.equal(N.toJsonl(bad), '');
  assert.equal(N.toJsonl([]), '');
});

test('byDay: counts and agents per day, in date order', () => {
  assert.deepEqual(N.byDay(build()), [{ day: '2026-12-01', n: 2, agents: ['A', 'B'] }, { day: '2026-12-02', n: 1, agents: ['B'] }, { day: '2026-12-03', n: 1, agents: ['C'] }]);
  assert.deepEqual(N.byDay([{ ...U, day: '2026-12-09', agent: 'z' }, { ...U, day: '2026-12-01', agent: 'y' }, { ...U, day: '2026-12-05', agent: 'x' }, { ...U, day: '2026-12-01', agent: 'a' }, { ...U, day: 'x' }, { ...U, agent: undefined }, { ...U, seq: undefined }, null]),
    [{ day: '2026-12-01', n: 2, agents: ['a', 'y'] }, { day: '2026-12-05', n: 1, agents: ['x'] }, { day: '2026-12-09', n: 1, agents: ['z'] }]);
  for (const bad of [null, undefined, {}, 'x', 5]) assert.deepEqual(N.byDay(bad), []);
});

test('overlap: shared words and a score from 0 to 1', () => {
  assert.deepEqual(N.overlap('weekly rota grid', 'a weekly grid, printable'), { score: 0.5, shared: ['grid', 'weekly'] });
  assert.deepEqual(N.overlap('rota tool', 'rota tool'), { score: 1, shared: ['rota', 'tool'] });
  assert.deepEqual(N.overlap('alpha beta', 'gamma delta'), { score: 0, shared: [] });
  assert.deepEqual(N.overlap('', ''), { score: 0, shared: [] });
  assert.deepEqual(N.overlap('go to it', 'go to it'), { score: 0, shared: [] });     // under three letters or filler: no words
  assert.deepEqual(N.overlap('one two six', 'two six ten'), { score: 0.5, shared: ['six', 'two'] });
  assert.deepEqual(N.overlap('aaa bbb ccc', 'aaa'), { score: 0.333, shared: ['aaa'] });
  assert.deepEqual(N.overlap('aaa bbb', 'aaa bbb ccc ddd ' + 'eee'.repeat(1)), { score: 0.4, shared: ['aaa', 'bbb'] });
  assert.deepEqual(N.overlap(null, 5), { score: 0, shared: [] });
  assert.equal(N.overlap('aaa aaa aaa', 'aaa').score, 1);
});

test('verdict: converged from 0.5, partial from 0.2, else diverged', () => {
  assert.deepEqual([1, 0.5, 0.499, 0.2, 0.199, 0].map(N.verdict), ['converged', 'converged', 'partial', 'partial', 'diverged', 'diverged']);
  for (const bad of ['0.9', null, undefined, {}, [0.9], true, NaN]) assert.equal(N.verdict(bad), 'diverged');
});

test('crossDay: the ideas answered on different days, with the pairs and a verdict', () => {
  const g = N.crossDay(build());
  assert.equal(g.length, 1);
  assert.deepEqual(g[0], {
    key: 'hall rota tool village', idea: 'A rota tool for the village hall', days: ['2026-12-01', '2026-12-02', '2026-12-03'], agents: ['A', 'B', 'C'], records: 3, truncated: false, best: 1, verdict: 'converged',
    pairs: [
      { a: 1, b: 4, dayA: '2026-12-01', dayB: '2026-12-03', agentA: 'A', agentB: 'C', score: 1, shared: ['build', 'grid', 'print', 'rota', 'tool', 'view', 'weekly'].filter((w) => w.length >= 3) },
      { a: 1, b: 3, dayA: '2026-12-01', dayB: '2026-12-02', agentA: 'A', agentB: 'B', score: 0.3, shared: ['grid', 'rota', 'weekly'] },
      { a: 3, b: 4, dayA: '2026-12-02', dayB: '2026-12-03', agentA: 'B', agentB: 'C', score: 0.3, shared: ['grid', 'rota', 'weekly'] }] });
  assert.equal(N.crossDay(build().slice(0, 2)).length, 0, 'one day is not across days');
});

test('crossDay: same-day pairs are not compared; one idea on one day is not a case', () => {
  let j = add([], '2026-12-01', 'A', 'same idea', 'alpha beta gamma');
  j = add(j, '2026-12-01', 'B', 'same idea', 'alpha beta gamma');
  assert.deepEqual(N.crossDay(j), []);
  j = add(j, '2026-12-02', 'C', 'idea same', 'alpha beta delta');
  const g = N.crossDay(j)[0];
  assert.equal(g.pairs.length, 2); assert.deepEqual(g.pairs.map((p) => [p.a, p.b]), [[1, 3], [2, 3]]); assert.equal(g.records, 3); assert.deepEqual(g.agents, ['A', 'B', 'C']);
  assert.equal(g.best, 0.5); assert.equal(g.verdict, 'converged');
});

test('crossDay: verdict bands and the order of cases', () => {
  let j = [];
  j = add(j, '2026-12-01', 'A', 'one idea', 'alpha beta gamma delta epsilon'); j = add(j, '2026-12-02', 'B', 'one idea', 'zeta eta theta iota kappa');          // diverged
  j = add(j, '2026-12-01', 'A', 'two idea', 'alpha beta gamma delta epsilon'); j = add(j, '2026-12-02', 'B', 'two idea', 'alpha zeta eta theta iota');          // 1/9 diverged
  j = add(j, '2026-12-01', 'A', 'three idea', 'alpha beta gamma'); j = add(j, '2026-12-02', 'B', 'three idea', 'alpha beta delta');                           // 0.5 converged
  j = add(j, '2026-12-01', 'A', 'four idea', 'alpha beta gamma delta epsilon'); j = add(j, '2026-12-02', 'B', 'four idea', 'alpha beta zeta eta theta');         // 2/8 = 0.25 partial
  j = add(j, '2026-12-03', 'C', 'four idea', 'unrelated words only');                                                                                          // 3 days: first
  const g = N.crossDay(j);
  assert.deepEqual(g.map((x) => [x.key, x.days.length, x.best, x.verdict]), [['four idea', 3, 0.25, 'partial'], ['idea three', 2, 0.5, 'converged'], ['idea two', 2, 0.111, 'diverged'], ['idea one', 2, 0, 'diverged']]);
  // ties on days and best keep the order the ideas first appeared in the journal
  let t = [];
  for (const k of ['yak', 'ant', 'bee']) { t = add(t, '2026-12-01', 'A', k + ' idea', 'same words here'); t = add(t, '2026-12-02', 'B', k + ' idea', 'same words here'); }
  assert.deepEqual(N.crossDay(t).map((x) => x.key), ['idea yak', 'ant idea', 'bee idea']);
  // pairs of equal score keep the order the journal wrote them
  let u = add([], '2026-12-01', 'A', 'tie idea', 'same words here'); u = add(u, '2026-12-02', 'B', 'tie idea', 'same words here'); u = add(u, '2026-12-03', 'C', 'tie idea', 'same words here');
  assert.deepEqual(N.crossDay(u)[0].pairs.map((p) => [p.a, p.b]), [[1, 2], [1, 3], [2, 3]]);
  // a better pair comes first, wherever it sits
  let w = add([], '2026-12-01', 'A', 'mix idea', 'alpha beta gamma'); w = add(w, '2026-12-02', 'B', 'mix idea', 'delta epsilon zeta'); w = add(w, '2026-12-03', 'C', 'mix idea', 'delta epsilon zeta');
  assert.deepEqual(N.crossDay(w)[0].pairs.map((p) => [p.a, p.b, p.score]), [[2, 3, 1], [1, 2, 0], [1, 3, 0]]);
});

test('crossDay: a very large group is cut at MAX_GROUP and says so', () => {
  const recs = [];
  for (let i = 0; i < N.MAX_GROUP + 5; i++) recs.push({ seq: i + 1, day: `2026-11-${String((i % 28) + 1).padStart(2, '0')}`, agent: 'a' + i, idea: 'big idea', take: 'alpha beta', key: 'big idea' });
  const g = N.crossDay(recs)[0];
  assert.equal(g.truncated, true); assert.equal(g.records, N.MAX_GROUP + 5);
  assert.ok(g.pairs.every((p) => p.a <= N.MAX_GROUP && p.b <= N.MAX_GROUP));
  assert.equal(N.crossDay(recs.slice(0, N.MAX_GROUP))[0].truncated, false);
  assert.equal(N.crossDay(recs.slice(0, N.MAX_GROUP))[0].pairs.length > 0, true);
});

test('crossDay: junk records are skipped, never trusted', () => {
  const j = [null, 5, {}, { day: 'x', key: 'k', take: 't' }, { day: '2026-12-01', key: '', take: 't' }, { day: '2026-12-01', key: 'k', take: 5 }, { day: '2026-12-01', key: 5, take: 't' }, { day: '2026-12-01', key: 'k', take: 't' },
    { seq: 1, day: '2026-12-01', agent: 'a', idea: 'k', key: 'k', take: 'alpha beta' }, { seq: 2, day: '2026-12-02', agent: 'b', idea: 'k', key: 'k', take: 'alpha beta' }];
  assert.equal(N.crossDay(j).length, 1); assert.equal(N.crossDay(j)[0].records, 2);
  const two = (a, b) => [{ ...a, day: '2026-12-01' }, { ...b, day: '2026-12-02' }];
  const ok = { seq: 1, agent: 'a', idea: 'k', key: 'k', take: 'alpha' };
  for (const bad of [null, 5, { ...ok, day: 'x' }, { ...ok, key: '' }, { ...ok, take: 5 }, { ...ok, key: 5 }, { ...ok, agent: undefined }, { ...ok, idea: undefined }, { ...ok, seq: undefined }, { ...ok, seq: 1.5 }, { ...ok, seq: '1' }, { ...ok, take: undefined }, { ...ok, key: undefined }, []]) {
    const pair = bad === null || bad === 5 || Array.isArray(bad) || bad.day === 'x' ? [bad, bad] : two(bad, bad);
    assert.deepEqual(N.crossDay(pair), [], JSON.stringify(bad));
    assert.equal(N.crossDay([...two(ok, { ...ok, seq: 2 }), ...pair]).length, 1, 'the good pair is still found: ' + JSON.stringify(bad));
  }
  assert.deepEqual(N.crossDay(two({ ...ok, day: 'nope' }, { ...ok, day: 'nope' }).map((r) => ({ ...r, day: 'nope' }))), []);
  for (const bad of [null, undefined, {}, 'x', 5]) assert.deepEqual(N.crossDay(bad), []);
});

test('summary: counts what the journal holds', () => {
  assert.deepEqual(N.summary(build()), { records: 4, days: 3, agents: 3, ideas: 2, crossDay: 1 });
  assert.deepEqual(N.summary([]), { records: 0, days: 0, agents: 0, ideas: 0, crossDay: 0 });
  assert.deepEqual(N.summary([null, { ...U, day: 'x' }, { ...U, key: '' }, { ...U, agent: undefined }, U]), { records: 1, days: 1, agents: 1, ideas: 1, crossDay: 0 });
  for (const bad of [null, undefined, {}, 'x', 5]) assert.deepEqual(N.summary(bad), { records: 0, days: 0, agents: 0, ideas: 0, crossDay: 0 });
});

test('fuzz: nothing throws, and a journal built from random entries always verifies', () => {
  const junk = [null, undefined, 0, -1, NaN, 1e999, '', ' ', '\u0000', '\ud800', '😀', 'a'.repeat(5000), {}, [], [[]], () => 1, true, new Map(), { toString() { throw new Error('x'); } },
    { day: '2026-12-01', agent: 'a', idea: 'idea', take: 't' }, { day: { toString() { throw new Error('x'); } } }];
  for (const f of [N.ideaKey, N.isDay, N.hash, N.append, N.verify, N.toJsonl, N.fromJsonl, N.byDay, N.overlap, N.verdict, N.crossDay, N.summary]) for (const a of junk) for (const b of junk) assert.doesNotThrow(() => f(a, b), f.name);
  let x = 99; const rnd = () => (x = (x * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
  const ws = ['alpha', 'beta', 'gamma', 'rota', 'tool', 'hall', 'the', 'a', 'Grid!', 'café'];
  const pick = (n) => Array.from({ length: n }, () => ws[Math.floor(rnd() * ws.length)]).join(' ');
  let j = [];
  for (let i = 0; i < 200; i++) {
    const r = N.append(j, { day: `2026-12-${String(1 + Math.floor(rnd() * 5)).padStart(2, '0')}`, agent: 'm' + Math.floor(rnd() * 4), idea: pick(1 + Math.floor(rnd() * 3)), take: pick(1 + Math.floor(rnd() * 8)) });
    if (r.ok) j = r.journal;
  }
  assert.equal(N.verify(j).ok, true); assert.deepEqual(N.fromJsonl(N.toJsonl(j)), { ok: true, journal: j });
  for (const g of N.crossDay(j)) { assert.ok(g.days.length >= 2); assert.ok(g.pairs.every((p) => p.dayA !== p.dayB && p.score >= 0 && p.score <= 1)); }
  assert.equal(N.summary(j).records, j.length);
});
