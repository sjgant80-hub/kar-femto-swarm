// claims.mjs — this build's claims, each a verdict worked out from the recorded run and nothing else. A claim with
// no run behind it is PENDING (pass: null): never passed, never failed, by default. The bars are written here BEFORE
// the run, then sealed (node scripts/seal.mjs): the seal freezes this file and kernel.mjs.
//
//   CLAIMS                the claims, each with its bar in words and the field of a record that rules on it
//   verdicts(run)         → [{ id, name, bar, pass, result }]
//   receipts(run)         → the page's receipts: [{ was, now, label }], or [] while nothing is measured
// A run is { planned, records: [{ seed, entries, cases, tried, caught, appendOnly, chainOk, tamperCaught, noFalseCase,
// noMissedCase, repeat }] }, one record per seeded journal. scripts/run.mjs builds each journal from a fixed seed (it is
// synthetic, and says so) and works every flag out WITHOUT the kernel's own reader: it groups by idea by brute force.
// Pure and total.
const get = (o, k) => { try { return o == null ? undefined : o[k]; } catch { return undefined; } };
const count = (x) => Math.max(0, Number.isInteger(x) ? x : 0);   // a whole number of at least zero, else zero

const flag = (key, noun) => (run) => {
  const n = run.records.filter((r) => get(r, key) === true).length;
  return { pass: n === run.records.length, result: `${n} of ${run.records.length} journals ${noun}` };
};

export const CLAIMS = [
  { id: 'C1', name: 'The run is whole', bar: 'every journal the seal fixed has a record in the run',
    test: (run) => ({ pass: run.records.length === run.planned, result: `${run.records.length} of ${run.planned} journals have a record` }) },
  { id: 'C2', name: 'The journal is append-only', bar: 'in every journal, adding a record never changes any record already there', test: flag('appendOnly', 'only ever grew') },
  { id: 'C3', name: 'The chain holds', bar: 'in every journal, the chain verifies after every append and after a round trip through text', test: flag('chainOk', 'verified at every step') },
  { id: 'C4', name: 'Any single change is caught', bar: 'in every journal, changing any one record, in any field, is refused by the check', test: flag('tamperCaught', 'caught every change') },
  { id: 'C5', name: 'No false case', bar: 'in every journal, every case reported is an idea answered on two or more different days, checked by brute force', test: flag('noFalseCase', 'reported no false case') },
  { id: 'C6', name: 'No missed case', bar: 'in every journal, every idea answered on two or more different days is reported, checked by brute force', test: flag('noMissedCase', 'missed no case') },
  { id: 'C7', name: 'Same journal, same readout', bar: 'in every journal, reading it twice gives the identical result', test: flag('repeat', 'read the same twice') },
];

const whole = (run) => Array.isArray(get(run, 'records')) && count(get(run, 'planned')) > 0;

export function verdicts(run) {
  return CLAIMS.map((c) => {
    const r = whole(run) ? c.test(run) : { pass: null, result: 'the run has not been made' };
    return { id: c.id, name: c.name, bar: c.bar, pass: r.pass, result: r.result };
  });
}

export function receipts(run) {
  if (!whole(run)) return [];
  const sum = (k) => run.records.reduce((a, r) => a + count(get(r, k)), 0);
  return [
    { was: String(sum('entries')), now: String(sum('cases')), label: `takes written, then cross-day cases found, across ${run.records.length} seeded journals` },
    { was: String(sum('tried')), now: String(sum('caught')), label: 'single-record changes tried, then changes caught' },
    { was: String(run.records.length), now: String(run.records.filter((r) => ['appendOnly', 'chainOk', 'tamperCaught', 'noFalseCase', 'noMissedCase', 'repeat'].every((k) => get(r, k) === true)).length), label: 'journals checked, then journals that passed every check' },
  ];
}

export default { CLAIMS, verdicts, receipts };
