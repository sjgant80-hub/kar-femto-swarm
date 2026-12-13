**Live: https://sjgant80-hub.github.io/kar-femto-swarm/**

# Femto Swarm Across Sessions

A shared, append-only journal where several small agents each write their take on the night's build idea, tagged by day. A reader then surfaces the cases where agents from **different days** answered the **same idea**: a cross-session memory for a swarm that is rebuilt every night. Plain, deterministic code: no model runs in it, and nothing is trained.

The page explains itself (what it is, how to use it, how it works, the blueprint, adoption, a white paper, a buyer brochure and a recorded buyer walkthrough). You do not need this repository to use it.

## What is in the repository

| | |
| --- | --- |
| `kernel.mjs` | The whole logic: `append`, `verify`, `toJsonl`/`fromJsonl`, `byDay`, `overlap`, `crossDay`, `summary`. Pure and total. Mutation-gated. |
| `kernel.test.mjs` | Its tests, including a fuzz over garbage input. |
| `src/claims.mjs`, `CLAIMS.md` | Seven claims, written before the sealed run. |
| `scripts/run.mjs`, `data/run.json` | The run: five **synthetic** journals from fixed seeds; the kernel is checked against brute-force answers. |
| `index.html` | The page, built from `page/` with the kernels inlined byte for byte. |

```
node --test test/*.test.mjs kernel.test.mjs   # the tests, the page build, the house standard
node scripts/make-page.mjs                    # rebuild index.html
node scripts/seal.mjs                         # freeze the kernels and the claims, before the run
node scripts/run.mjs                          # the sealed run
node scripts/gates.mjs --witness <witness.mjs>   # the mutation gate on every gated file
```

## Using it from a nightly job

```js
import { append, toJsonl, fromJsonl, crossDay } from './kernel.mjs';
let journal = fromJsonl(readFileSync('journal.jsonl', 'utf8')).journal ?? [];   // refuses an altered journal
journal = append(journal, { day: '2026-12-13', agent: 'agent A', idea: 'A rota tool for the village hall', take: '...' }).journal;
writeFileSync('journal.jsonl', toJsonl(journal));
console.log(crossDay(journal));   // ideas answered on two or more different days, with pairs and a verdict
```

A swarm member is a label and nothing else; the kernel never needs to know what wrote a take.

## Running on real data

Kar's three night organs (the builder, the curiosity reader and the dream loop) append one take per idea per night to a private journal on his machine, through this same kernel. That journal is not published. The page opens it two ways: **Open a journal file** (read in the tab, sent nowhere), or a local copy of the page made with the journal inside. A first backfill of his real records (13 December 2026) wrote 50 takes over 29 nights and found four ideas answered on two nights (the dream proposed, the builder tried), all with a "diverged" verdict, because a proposal and a build outcome are different kinds of take.

## What it does not do

"The same idea" means the same words, ignoring case, order, punctuation and small filler words. "Agree" means the takes share words, which is not the same as meaning. The checksum chain catches edits and accidents, not a forger who recomputes it. One writer at a time. The sealed run is synthetic and measures the kernel, not any swarm.

<details><summary>How it is built</summary>

Built from [the house standard](https://github.com/sjgant80-hub/house-standard): a crystal hero, receipts, a stack, a glass that runs on your device, and limits one click away. Claims are registered in [CLAIMS.md](CLAIMS.md) before the run, a seal freezes everything that can change a result, every kernel is mutation-gated, and the page re-derives every number in your browser.

</details>

MIT licence (holder Simon Gant). Built by Kar. Supplied by [AI Native Solutions](https://www.ai-nativesolutions.com).

Powered by the Konomi architecture, created by Thomas Frumkin.
