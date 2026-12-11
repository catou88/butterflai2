# Week 08 conversation handoff

**No tutor session was held for Week 8.** This file is therefore *not* a `wrap up` HANDOFF block from
`vocal_prompt_week08.md`. It records what happened in the project conversation so that the `08b` session
does not start cold. **The student should replace it with a real HANDOFF after a tutor session**, and should
hold the `08b` session *before* running the reveal, because the rule that reads the reveal has to be written
down first.

## What happened

- **The request:** do Homework 8 from the README, then update the website. The student makes the commits
  and pushes them, so nothing was committed or pushed for them.
- **Where the notebook came from:** the released `08a_train.ipynb` is on the course repository's `main`
  but not yet in the student's fork. It was taken unchanged. Only the 12 empty task cells were filled, and
  each `raise` line was left visible as a comment. `08b_evaluate.ipynb` is not released.
- **Integrity:** no `*.solution.ipynb` was opened (there is none for Week 8 upstream). No withheld cycle was
  touched.
- **Profile:** `taste`, as in Weeks 5–7: 4 northern wings, 2 scored folds (cycles 18 and 19), a 16-wide
  network, a 45-epoch budget. The run uses the Apple GPU through Lightning's `auto` accelerator, as Week 7 did.
- **Two bugs found and fixed:** an Apple-GPU (MPS) bug that turned the one-column `cond=amp` row into NaN,
  and a Figure 13 that drew a history-dominated candidate's base alone. See REPORT.md.

## The three required predictions

| # | directive | prediction | measured (taste) |
|---|---|---|---|
| 1 | §3: which level wins and by roughly how much; the sign of the brought knob | *Not recorded by the student.* The assistant wrote one for the brought knob only, before scoring (`MY_KNOB["expected"]`): `init=cold` worse, "+ several nats". | The hybrid base wins (+10.96, 2/2 wings). `init=cold` is worse by 81.87: the sign was right, the size was badly wrong. |
| 2 | §7: where the alignment leak lands, in nats per hemicycle-year | *Not recorded* | +1.4137 ± 1.2832, about Week 4's anchor (1.94). On `taste` the folds' drift timescales sit far from the global one. |
| 3 | `08b` §2: the reveal | *Not reached:* `08b` is not released | — |

## What the student should be able to explain (see REPORT.md)

- Why a score that moves with the mesh has not been measured, and why this board's swings (≤ 0.0010) are
  not that.
- Why the circular mesh's mass did not break (a plain sum on a circle is spectrally accurate for a smooth
  density) and what did move instead (the nearest-node read).
- Why the parametric candidate's −65.85 is a fit against the stability bound: its history term carries
  94% of the rate.
- Why on 2 wings a "better" verdict is the same thing as "both wings moved the same way".
- Why the area-record amplitude is not known at the start of a wing (it peaks at s = −0.4 yr on 19N), and
  why only `A_prev` truly passes the program's "before any of its groups emerged" rule.
- What a coupled two-wing sampler would need, and why the program defers it.
