# Week 06 conversation handoff

No tutor session was held for Week 6, so this is **not** a `wrap up` HANDOFF block from the released
`vocal_prompt_week06.md`. It is a short record of what happened in the project conversation, so that next
week's session does not start cold. **The student should replace it with a real HANDOFF after a tutor session.**
That session was meant to happen *before* Tasks 56–67 were implemented. Its one required output was four
written predictions, so running it now cannot recover genuine before-the-fact predictions. It can still settle
the four questions, as the Section 8 directive asks.

What the learner asked for: complete Homework 6. Use a research agent, a written plan, clean commented code,
an independent review, and no push until told. This week covered Tasks 56–67.

Decisions taken in the conversation:

- **Profile:** `taste`, chosen automatically because there is no GPU. That means 4 northern wings and 2 scored
  wings (folds 18 and 19). Recommended next: run `full` on Colab.
- **Integrity:** upstream `*.solution.ipynb` files were not opened. The Week 6 template was taken from the course
  repository unchanged, and only the 12 empty task cells were filled.
- **Independent review:** APPROVE, with 0 high-severity findings. The fixes applied include:
  - the flag for a ν that never left its starting value;
  - per-arm resolution floors;
  - the cache-digest caveat for the leaky arm.

## The four required predictions

The directives in the notebook's tutor blocks (Sections 3, 4 and 6, settled in Section 8) ask for four written
predictions:

1. whether forward and backward pair counts can differ;
2. which cell of the four-way table the result lands in;
3. the history gain on the champion, in nats, with its floor;
4. the size of the `<=` leak.

**These were not written by the student.** Two of them (1 and 4) were written by the AI as `PREDICTION` comments
in the task cells, before those cells ran. The other two (2 and 3) were **never written down before the
results** — there is no prediction comment in the Task 63 cell — so none is recorded here. The measured
values are below so that a tutor session can still argue them.

| # | prediction, as written in the task-cell comment | measured | how it fared |
|---|---|---|---|
| 1 | Task 60 (cell 63): forward and backward pair counts are the same set of pairs with i and j swapped, so they are **equal for any list of numbers**. Their difference must be exactly 0 at every separation; anything else is a bug. | largest \|forward − backward\| over 60 separations: **0** | **right**, for the right reason (relabelling, not the Sun) |
| 2 | *Not recorded.* No cell of the four-way table was chosen in writing before Task 63 ran. | The notebook's own verdict is "cell 4: suspect the fit". It is driven by the FiLM row, whose ν never left its starting value. | — |
| 3 | *Not recorded.* No number was written for the champion's history gain before Task 63 ran. The floor rule (larger of the paired SE and the seed spread 1.0019) was declared beforehand by the given cell 58. | **−7.7614 ± 3.7969**, floor 3.7969: history *hurt* both held-out wings | — |
| 4 | Task 66 (cell 90): "**tens of nats per hemicycle-year**, on the **2 d / 3 deg** channel, better NLL and no better KS". It might press `NU_MAX_LEAK`, because the optimum sits near or past n = 1. | **+127.9168** nats per hemicycle-year, all on 2d/3deg; n̂ = 1.0087, **not** at the cap of 50. KS gets worse: 0.1443 and 0.1433, against 0.0328 and 0.0360 for the strict arm. | **Mechanism, channel and KS direction right. The size was low:** about 128 against "tens", or 28× Week 5's leak rather than the predicted ~10×. The cap did not bind. |

Results the learner should be able to explain (see REPORT.md):

- **No detection of memory survives scrutiny on this profile.**
  - The `short` arm on the champion gains +0.16, inside its 1.00 floor.
  - The `bank` arm on the champion is −7.76: outside the floor, but history made the score worse.
- **The champion `bank` fit is degenerate.**
  - n̂ presses the 0.95 cap, and all the weight is on the 60-day channel.
  - In fold 18 the base shrinks to about 71 of 1,138 events.
  - The generated wing sits at 38° latitude against 15° observed.
  - This is base misspecification, not triggering.
- **The FiLM `bank` row's +1.39 is not a history measurement.** Its ν never left the starting value at the given
  learning rate, so the number is a difference between two separately trained networks.
- **The arrow of time:** 0 of 2 wings outside the memoryless null's band, with weak power (16 null draws, an
  O(n²) signal).
- **What cannot be decided, and why:** second-order statistics are blind to the difference; an asymmetric shared
  cause (a nest) can make an arrow; there are catalog artifacts at 0–2 and ~27 days; longitude is deferred; and
  stochastic latents are out of scope.

In the block below, the levels for the four domains are carried over unchanged from the Week 5 handoff. Every
Week 6 target is listed as introduced, none as deployed, because no probe was run.

```text
HANDOFF
turns: n/a (no Week 6 tutor session)
domain: point processes | level: 2 | milestone: 4 not yet | anchor: held-out log-likelihood
domain: statistical inference | level: 2 | milestone: 3 not yet | anchor: leaderboard
domain: solar cycle physics | level: 1 | milestone: 3 not yet | anchor: belt width
domain: machine learning | level: 1 | milestone: 3 not yet | anchor: none
conditional intensity | claim: no | prior: none | end: introduced | "no quote"
history | claim: no | prior: none | end: introduced | "no quote"
self-exciting process | claim: no | prior: none | end: introduced | "no quote"
Hawkes process | claim: no | prior: none | end: introduced | "no quote"
Cox process | claim: no | prior: none | end: introduced | "no quote"
branching ratio | claim: no | prior: none | end: introduced | "no quote"
triggering kernel | claim: no | prior: none | end: introduced | "no quote"
time reversibility | claim: no | prior: none | end: introduced | "no quote"
nested model | claim: no | prior: none | end: introduced | "no quote"
data leakage | claim: no | prior: none | end: introduced | "no quote"
degeneracy | claim: no | prior: none | end: introduced | "no quote"
active nest | claim: no | prior: none | end: introduced | "no quote"
solar rotation period | claim: no | prior: none | end: introduced | "no quote"
feature engineering | claim: no | prior: none | end: introduced | "no quote"
other deployed: none
other open: neural field, tensor, automatic differentiation, activation function, initialization, gradient descent, Adam optimizer, learning rate, epoch, validation set, conditioning, FiLM, Waldmeier effect
```
