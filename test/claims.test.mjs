import { test } from 'node:test';
import assert from 'node:assert/strict';
import K from '../src/claims.mjs';

const KEYS = ['appendOnly', 'chainOk', 'tamperCaught', 'noFalseCase', 'noMissedCase', 'repeat'];
const rec = (o = {}) => ({ seed: 1, entries: 200, cases: 9, tried: 200, caught: 200, appendOnly: true, chainOk: true, tamperCaught: true, noFalseCase: true, noMissedCase: true, repeat: true, ...o });
const run = (records, planned) => ({ planned: planned ?? records.length, records });

test('with no run every claim is pending: never passed, never failed, by default', () => {
  for (const bad of [null, undefined, 7, 'x', {}, [], { records: [] }, { planned: 3 }, { planned: 0, records: [] }, { planned: 1.5, records: [rec()] }, { planned: -1, records: [] }, { planned: 1, records: 'x' }]) {
    assert.deepEqual(K.verdicts(bad).map((v) => v.pass), [null, null, null, null, null, null, null], JSON.stringify(bad)); assert.deepEqual(K.receipts(bad), []);
    for (const v of K.verdicts(bad)) assert.equal(v.result, 'the run has not been made');
  }
  assert.deepEqual(K.verdicts(null).map((v) => [v.id, v.name, v.bar]), K.CLAIMS.map((c) => [c.id, c.name, c.bar]));
  assert.deepEqual(K.CLAIMS.map((c) => c.id), ['C1', 'C2', 'C3', 'C4', 'C5', 'C6', 'C7']);
});

test('a whole, good run passes every claim, with the counts in the result', () => {
  assert.deepEqual(K.verdicts(run([rec(), rec(), rec()])).map((v) => [v.id, v.pass, v.result]), [
    ['C1', true, '3 of 3 journals have a record'], ['C2', true, '3 of 3 journals only ever grew'], ['C3', true, '3 of 3 journals verified at every step'],
    ['C4', true, '3 of 3 journals caught every change'], ['C5', true, '3 of 3 journals reported no false case'], ['C6', true, '3 of 3 journals missed no case'], ['C7', true, '3 of 3 journals read the same twice']]);
});

test('each claim fails on its own flag only, and stays failed', () => {
  KEYS.forEach((k, i) => {
    const v = K.verdicts(run([rec(), rec({ [k]: false })]));
    assert.deepEqual(v.map((x) => x.pass), v.map((x, j) => j !== i + 1), k);
    assert.match(v[i + 1].result, /^1 of 2 /);
    for (const odd of ['yes', 1, null, undefined]) assert.equal(K.verdicts(run([rec({ [k]: odd })]))[i + 1].pass, false, `${k}=${odd}`);
  });
  assert.deepEqual(K.verdicts(run([rec(), rec()], 3))[0], { id: 'C1', name: 'The run is whole', bar: 'every journal the seal fixed has a record in the run', pass: false, result: '2 of 3 journals have a record' });
  assert.equal(K.verdicts(run([rec(), rec()], 1))[0].pass, false, 'more records than planned is not whole');
});

test('junk records fail, never throw', () => {
  assert.doesNotThrow(() => K.verdicts(run([null, 7, 'x', {}, []])));
  assert.deepEqual(K.verdicts(run([null, 7])).map((v) => v.pass), [true, false, false, false, false, false, false]);
  assert.doesNotThrow(() => K.receipts(run([null, 7, 'x'])));
  const trap = { get appendOnly() { throw new Error('x'); } };
  assert.doesNotThrow(() => K.verdicts(run([trap]))); assert.equal(K.verdicts(run([trap]))[1].pass, false);
});

test('receipts: the page\'s numbers are counts of the run', () => {
  assert.deepEqual(K.receipts(run([rec({ entries: 100, cases: 4, tried: 100, caught: 100 }), rec({ entries: 50, cases: 2, tried: 50, caught: 49, tamperCaught: false }), rec({ entries: 25, cases: 0, tried: 25, caught: 25 })])), [
    { was: '175', now: '6', label: 'takes written, then cross-day cases found, across 3 seeded journals' },
    { was: '175', now: '174', label: 'single-record changes tried, then changes caught' },
    { was: '3', now: '2', label: 'journals checked, then journals that passed every check' }]);
  assert.deepEqual(K.receipts(run([rec({ entries: 'x', cases: -1, tried: 1.5, caught: null })])).map((r) => [r.was, r.now]), [['0', '0'], ['0', '0'], ['1', '1']]);
  for (const k of KEYS) assert.equal(K.receipts(run([rec({ [k]: false })]))[2].now, '0', k);
});
