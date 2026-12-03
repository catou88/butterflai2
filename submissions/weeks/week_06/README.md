# Week 06 — Does emergence have memory?

**Phase B — AI**

> When emergences cluster, is it a shared underlying cause or one emergence triggering the next?

## Concepts

- Shared cause (Cox-like): a latent field that favors some places and times
- Direct triggering (Hawkes-like): each emergence raises the rate nearby for a while
- History features: decaying summaries of recent nearby emergences, added as inputs
- Causality and leakage: features may only use the past, and must not reach across a held-out fold
- Time symmetry as a signature: shared causes have no arrow of time; triggering does

## Deliverable

An ablation: does knowing recent emergences improve held-out likelihood, and what can — and can't — this data decide?

## Notes

- Without longitude, the two mechanisms are hard to separate. A clearly argued 'the data cannot decide, and here is why' is a valid outcome.

## Notebook

_Released at the start of the week._ Task numbering continues from the previous week.

## Submission

- [06_memory.ipynb](06_memory.ipynb): the executed notebook, with Tasks 56–67 filled in and each `raise` line left visible as a comment.
- [REPORT.md](REPORT.md): the results, the three readings against their floors, and what the data can and can't decide.
- [metrics.json](metrics.json): every number in the report, from the Week 6 caches and the notebook's printed output.
- [collect_metrics.py](collect_metrics.py): rebuilds `metrics.json`; a Week 6 helper that no notebook imports.
- [vocal_handoff.md](vocal_handoff.md): an honest record of the conversation and the four predictions. It is not a tutor HANDOFF.
