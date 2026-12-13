# Femto Swarm Across Sessions: the claims, registered before the sealed run

This file is committed, with the seal (`SEAL.json`), before the run is made. The verdicts are worked out by
`src/claims.mjs` from the recorded run, and the bars in that file are the bars below. A claim that fails stays on the
page, failed, in red. No bar is moved after the run.

The run builds five journals of 200 takes each from fixed seeds (`scripts/run.mjs`). **The journals are synthetic:** the
ideas and takes are drawn by a seeded generator from small word lists, and no agent wrote them. The run measures the
kernel, not the swarm. Every flag is worked out by brute force, not by the kernel's own reader.

## The claims

**C1 · The run is whole.** Every journal the seal fixed has a record in the run.

**C2 · The journal is append-only.** In every journal, adding a record never changes any record already there.

**C3 · The chain holds.** In every journal, the chain verifies after every append and after a round trip through text.

**C4 · Any single change is caught.** In every journal, changing any one record, in any field, is refused by the check.

**C5 · No false case.** In every journal, every case reported is an idea answered on two or more different days.

**C6 · No missed case.** In every journal, every idea answered on two or more different days is reported.

**C7 · Same journal, same readout.** In every journal, reading it twice gives the identical result.

## What is not claimed

One sealed run is one sealed run. It says nothing about what any agent wrote. "The same idea" means the same words,
ignoring case, order, punctuation and filler: two ideas worded differently are two ideas. The checksum in the chain
guards against accident and tampering by editing, not against a determined forger who recomputes it.
