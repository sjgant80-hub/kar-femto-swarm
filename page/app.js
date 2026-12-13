// app.js — the page. The kernels above it are this build's gated code, inlined byte for byte; the house kit draws.
// Every number in the receipts is worked out here from data/run.json by src/claims.mjs. With no run, it says "sealing now".
// The journal lives in memory in this tab only: it is worked out by KERNEL (kernel.mjs) and sent nowhere.
const $ = (id) => document.getElementById(id);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const getJSON = async (p) => { try { const r = await fetch(p); return r.ok ? await r.json() : null; } catch { return null; } };
const SEALING = '<span class="tag gd">sealing now</span>';
const S = { run: null, verdicts: [], crystal: null, journal: [], broken: null };

// the example: typed by hand to show the shape; no agent wrote it
const EXAMPLE = [
  ['2026-12-01', 'femto agent A', 'A rota tool for the village hall', 'Build a rota tool with a weekly grid and a print view.'],
  ['2026-12-01', 'femto agent B', 'An invoice reminder bot', 'Send a polite reminder three days before the due date.'],
  ['2026-12-01', 'minted model A', 'A pantry stock checker', 'A shelf list with a low-stock alert and a photo per item.'],
  ['2026-12-02', 'femto agent C', 'Village hall rota tool', 'A weekly rota grid, printable, working offline.'],
  ['2026-12-02', 'minted model B', 'Invoice reminder bot!', 'Count days late and send a firm second reminder.'],
  ['2026-12-03', 'femto agent B', 'Rota tool: the village hall', 'Weekly rota grid with a print view, kept offline.'],
  ['2026-12-03', 'minted model A', 'A seed swap map', 'A small map of local seed swaps with a share link.'],
];
function exampleJournal() {
  let j = [];
  for (const [day, agent, idea, take] of EXAMPLE) { const r = KERNEL.append(j, { day, agent, idea, take }); if (r.ok) j = r.journal; }
  return j;
}

function render() {
  S.verdicts = CLAIMS.verdicts(S.run);
  const rc = CLAIMS.receipts(S.run);
  $('receipts').innerHTML = rc.length ? rc.map((r) => `<div class="stat reveal"><div class="n"><span class="was">${esc(r.was)}</span><span class="arrow">→</span><span class="now">${esc(r.now)}</span></div><div class="lab">${esc(r.label)}</div><a class="src" href="data/run.json">receipt: the recorded run ↗</a></div>`).join('') : `<div class="stat reveal"><div class="n"><span class="wait">—</span></div><div class="lab">The first sealed run. ${SEALING}</div></div>`;
  $('claimStack').innerHTML = S.verdicts.map((v) => `<div class="srow ${v.pass === false ? 'red' : v.pass === null ? 'gold' : ''}"><div class="d">${v.id}</div><div class="nm"><b>${esc(v.name)}</b><span>${esc(v.result)}</span>${v.pass === true ? '<span class="tag cy">pass</span>' : v.pass === false ? '<span class="tag rd">fail · kept</span>' : SEALING}</div></div>`).join('');
  const n = (p) => S.verdicts.filter((v) => v.pass === p).length;
  $('facet').innerHTML = S.run ? `${n(true)} claims passed · ${n(false)} failed and kept · point at a face` : 'Sealing now · the gold faces are its claims';
  if (S.crystal) S.crystal.setFaces(Array.from({ length: 32 }, (_, i) => (S.verdicts[i] ? (S.verdicts[i].pass === true ? 1 : S.verdicts[i].pass === false ? 3 : 2) : 0)));
}
function rejudge() {
  const again = CLAIMS.verdicts(S.run);
  $('rejudgeOut').innerHTML = S.run ? `<span class="pass">Judged again here.</span> ${again.map((v) => `${v.id} ${v.pass === true ? 'pass' : v.pass === false ? 'FAIL' : 'pending'}`).join(', ')}` : 'There is no recorded run yet: every claim is pending.';
}

// the tool: the journal, checked, read and written back
function show() {
  const j = S.journal, v = KERNEL.verify(j), sum = KERNEL.summary(j);
  S.broken = v.ok ? null : v.at;
  $('status').textContent = j.length === 0 ? 'The journal is empty. Add a take, or load the example.' : `${sum.records} takes · ${sum.days} days · ${sum.agents} agents · ${sum.ideas} ideas · ${sum.crossDay} answered on different days`;
  $('chain').innerHTML = j.length === 0 ? '' : v.ok ? `<span class="pass">Chain verified: all ${v.n} records match the record before them.</span>` : `<span class="fail">Chain broken at record ${v.at}: ${esc(v.why)}. Treat everything after it as untrusted.</span>`;
  const days = KERNEL.byDay(j);
  $('journal').innerHTML = days.length ? days.map((d) => `<div class="day">${esc(d.day)} · ${d.n} ${d.n === 1 ? 'take' : 'takes'}</div>` + j.filter((r) => r && r.day === d.day).map((r) => `<div class="rec${r.seq === S.broken ? ' bad' : ''}"><b>#${esc(r.seq)} ${esc(r.agent)}</b> <span class="idea">${esc(r.idea)}</span><br>${esc(r.take)} <span class="h">· ${esc(String(r.h).slice(0, 8))}</span></div>`).join('')).join('') : '<p class="empty">Nothing here yet.</p>';
  const cases = KERNEL.crossDay(j);
  $('cases').innerHTML = cases.length ? cases.map((c) => {
    const p = c.pairs[0];
    return `<div class="case"><div class="t">${esc(c.idea)}<span class="v ${esc(c.verdict)}">${esc(c.verdict)}</span></div><div class="m">${c.days.length} days (${c.days.map(esc).join(', ')}) · ${c.records} takes · ${c.agents.map(esc).join(', ')}</div>${p ? `<div class="m">closest pair: #${p.a} (${esc(p.dayA)}) and #${p.b} (${esc(p.dayB)}), overlap ${p.score}${p.shared.length ? ` on: ${p.shared.map(esc).join(', ')}` : ''}</div>` : ''}</div>`;
  }).join('') : '<p class="empty">No idea has been answered on two different days yet. Add a take with the same idea on another day.</p>';
}
function add() {
  const v = KERNEL.verify(S.journal);
  if (!v.ok) { $('status').textContent = `The journal is broken at record ${v.at}, so nothing can be added to it. Load the example to repair, or start an empty journal.`; return; }
  const r = KERNEL.append(S.journal, { day: $('fDay').value, agent: $('fAgent').value, idea: $('fIdea').value, take: $('fTake').value });
  if (!r.ok) { $('status').textContent = `Not added: ${r.why}.`; return; }
  S.journal = r.journal; show();
  $('status').textContent = 'Added as record ' + r.record.seq + '. ' + $('status').textContent;
}
function loadExample() { S.journal = exampleJournal(); show(); }
function clearAll() { S.journal = []; show(); $('fIdea').focus(); }
function tamper() {
  if (S.journal.length < 2) { $('status').textContent = 'Load the example first: there is nothing to break.'; return; }
  const i = Math.floor(S.journal.length / 2);
  S.journal = S.journal.map((r, k) => (k === i ? { ...r, take: r.take + ' (edited)' } : r));
  show();
}
async function copyJournal() {
  const text = KERNEL.toJsonl(S.journal);
  if (text === '') { $('status').textContent = 'The journal is empty: nothing to copy.'; return; }
  try { await navigator.clipboard.writeText(text); $('status').textContent = `Copied ${S.journal.length} records, one per line.`; }
  catch { $('paste').value = text; $('status').textContent = 'This browser would not let the page copy, so the journal is in the paste box below: select it and copy by hand.'; }
}
async function openFile() {
  const f = $('file').files && $('file').files[0];
  if (!f) return;
  if (f.size > 4000000) { $('status').textContent = 'That file is too large to be a journal.'; return; }
  const r = KERNEL.fromJsonl(await f.text());
  if (!r.ok) { $('status').textContent = `Not read: ${r.why}${r.at ? ` (record ${r.at})` : ''}.`; return; }
  S.journal = r.journal; show();
  $('status').textContent = `Opened ${f.name} (read here, sent nowhere). ` + $('status').textContent;
}
function loadPasted() {
  const r = KERNEL.fromJsonl($('paste').value);
  if (!r.ok) { $('status').textContent = `Not read: ${r.why}${r.at ? ` (record ${r.at})` : ''}.`; return; }
  S.journal = r.journal; show();
}

// how it works: the kernel is run on three takes and each step is written down
function trace() {
  let j = [];
  const rows = [['2026-12-01', 'A', 'A rota tool for the hall', 'weekly grid, print view'], ['2026-12-02', 'B', 'hall rota tool', 'weekly grid and a print view'], ['2026-12-02', 'C', 'Invoice bot', 'remind late payers']];
  for (const [day, agent, idea, take] of rows) { const r = KERNEL.append(j, { day, agent, idea, take }); if (r.ok) j = r.journal; }
  const c = KERNEL.crossDay(j)[0];
  $('trace').innerHTML = `<table><tr><th>Step</th><th>What the kernel did with three takes</th></tr>
<tr><td>1 Append</td><td>${j.map((r) => `#${r.seq} <code>${esc(r.h.slice(0, 8))}</code> (after <code>${esc(r.prev.slice(0, 8))}</code>)`).join(' → ')}</td></tr>
<tr><td>2 Key</td><td>${j.map((r) => `“${esc(r.idea)}” → <code>${esc(r.key)}</code>`).join('<br>')}</td></tr>
<tr><td>3 Group</td><td>${c ? `<code>${esc(c.key)}</code> was answered on ${c.days.length} days (${c.days.map(esc).join(', ')}): a case. “Invoice bot” was answered once: not a case.` : 'no case'}</td></tr>
<tr><td>4 Compare</td><td>${c && c.pairs[0] ? `#${c.pairs[0].a} and #${c.pairs[0].b}: overlap ${c.pairs[0].score} on ${c.pairs[0].shared.map(esc).join(', ')} → <b>${esc(c.verdict)}</b>` : 'nothing to compare'}</td></tr></table>`;
}

const ready = (async () => {
  const embedded = typeof RUN_EMBED === 'undefined' ? null : RUN_EMBED;   // used only when the page cannot fetch its own files (opened from disk)
  const published = (await getJSON('data/published.json')) || (embedded && embedded.published);
  S.run = published && published.run ? (await getJSON('data/run.json')) || (embedded && embedded.run) || null : null;   // asked for only when it is on file
  render();
  $('rejudge').addEventListener('click', rejudge);
  $('add').addEventListener('click', add);
  $('example').addEventListener('click', loadExample);
  $('tamper').addEventListener('click', tamper);
  $('copy').addEventListener('click', copyJournal);
  $('clear').addEventListener('click', clearAll);
  $('load').addEventListener('click', loadPasted);
  $('openFile').addEventListener('click', () => $('file').click());
  $('file').addEventListener('change', openFile);
  const live = typeof window !== 'undefined' && typeof window.LIVE_JOURNAL === 'string' ? KERNEL.fromJsonl(window.LIVE_JOURNAL) : null;   // a page made on the machine that holds the journal carries it; the public page never does
  if (live && live.ok) { S.journal = live.journal; show(); $('status').textContent = 'Your own journal, loaded with this page. ' + $('status').textContent; } else loadExample();
  trace();
  S.crystal = CRYSTAL.mount($('crystal'), { energy: 0.9 });
  if (S.crystal) { render(); S.crystal.onHover((i) => { const v = S.verdicts[i]; if (v) $('facet').innerHTML = `<b>${v.id} ${esc(v.name)}</b> · ${v.pass === true ? 'pass' : v.pass === false ? 'FAIL, kept' : 'sealing now'} · ${esc(v.result)}`; }); HOUSE.bindScroll(S.crystal, 0.9); }
  HOUSE.reveal(document); HOUSE.light(document);
  if (typeof navigator !== 'undefined' && navigator.serviceWorker && typeof location !== 'undefined' && /^https?:$/.test(location.protocol)) navigator.serviceWorker.register('sw.js').catch(() => {});
})();
window.__build = { ready, S, render, rejudge, loadExample, add };
