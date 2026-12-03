# Homework 6 — Does emergence have memory?

Tasks 56–67 are implemented in [06_memory.ipynb](06_memory.ipynb). The notebook runs top to bottom with **no
errors and no live `raise NotImplementedError`**. On a laptop CPU it takes about 3 minutes with warm caches. From
an empty cache it takes about 2 minutes more for the two bases and about 6.5 minutes more for the history runs.
Every number in the tables below is in [metrics.json](metrics.json). [collect_metrics.py](collect_metrics.py)
rebuilds that file from the caches under `data/derived/week06/taste/` and the executed notebook's printed output,
and it fails if the two sources disagree.

> **Read this first: these are `taste`-profile numbers, two scored wings deep.** This machine has no GPU, so the
> notebook chose its CPU profile automatically. That profile fits 4 northern wings (13N, 14N, 18N, 19N) and
> scores two folds (cycles 18 and 19), so **2 scored wings**.
> - The protocol fingerprint `b3fd0f05fc5b` encodes the profile, so these rows cannot be mixed with `full` rows.
> - **Every standard error below rests on 2 wings.** A t-interval with 1 degree of freedom would be enormous
>   (critical value 12.7 at 95%), so read each SE as a scale, not as a confidence interval.
> - The resolution floors are coarse for the same reason.
> - Cycles 16, 20 and 22 were never fitted or scored. Longitude is deferred, and the latent field is
>   deterministic: stochastic (Cox) latents are out of scope for this program.

Time is `s` throughout: years since a hemicycle's 15° latitude crossing.

## The answer, in one table

The quantity is held-out negative log-likelihood (NLL), in nats per hemicycle-year. **Lower is better.**
Each history arm is compared with the no-history (`nohist`) row **of its own base**. Δ is that gain, and
**positive means history helped**. The floor is the larger of the paired SE and the seed spread (1.0019),
declared before anything was compared. "n̂" is the fitted branching ratio: the mean number of direct offspring
per event (capped at 0.95).

| base | arm | fitted numbers | held-out NLL | Δ (+ = helped) | SE | floor | wings better | KS median | n̂ | ν still at start? |
|---|---|---|---|---|---|---|---|---|---|---|
| champion | nohist | 15 | **−65.9964** | — | — | — | — | 0.0604 | 0 | — |
| champion | short | 19 | −66.1580 | +0.1617 | 0.1490 | 1.0019 | 2 of 2 | 0.0585 | 0.0130 | no |
| champion | bank | 23 | −58.2349 | **−7.7614** | 3.7969 | 3.7969 | 0 of 2 | **0.0344** | **0.8687** | no |
| FiLM | nohist | 898 | −52.7448 | — | — | — | — | 0.0953 | 0 | — |
| FiLM | bank | 906 | −54.1394 | +1.3946 | 1.1855 | 1.1855 | 2 of 2 | 0.0925 | 0.0080 | **yes** |

**There is no column comparing a champion row with a FiLM row, by design.** Each history arm is nested in its own
base: set every coefficient to zero and that base comes back exactly. A champion row and a FiLM row differ in the
base *and* the history term at once, so their difference answers neither question.

**My reading, in one sentence:** on this profile there is **no detection of memory that survives scrutiny**, and
the data cannot separate a shared cause from triggering (see "What the data can — and can't — decide").

## The three readings, in the notebook's order

The notebook reads the same question three ways, starting with the one a wrong base model corrupts least. Each is
read against its own band.

**1. Arrow of time (Section 3).** Fit the history coefficients on the training wings forwards in time and on the
reversed sequence. Then compare how much each direction helps the held-out wing. A memoryless process should give
the same answer both ways, apart from an edge offset that the null measures.

| wing | forward gain | backward gain | statistic | inside the null band (−1.6012 to +1.2564)? |
|---|---|---|---|---|
| 18N | 1.2267 | 0.7025 | +0.5242 | yes |
| 19N | 5.6568 | 6.7727 | −1.1159 | yes |
| memoryless null, 16 draws | | | −0.1724 ± 0.7144 (mean ± SD) | the band is mean ± 2 SD |
| simulated triggering at n = 0.15, 2 wings | | | +0.3774 (mean) | sensitivity only |

- **0 of 2 real wings fall outside the band.** The notebook prints "no arrow".
- The power is weak, so this is not evidence of absence. The null has only 16 draws, and the triggering check uses
  2 simulated wings at n = 0.15. The forward/backward difference enters at order n², so at n = 0.15 the arrow
  signal is of order 1% of the triggering signal itself (derivation; see "What the data can — and can't —
  decide").
- The simulated-triggering column is circular, because its generator is the family being fitted. It shows that
  the statistic *can* see triggering of that strength, not that triggering exists.

**2. Two bases (Section 4).** The same eight coefficients are fitted on the Week 4 champion and on the Week 5 FiLM
field.
- On the **champion**, the gain is −7.7614 ± 3.7969: history made the held-out score *worse* on both wings.
- On **FiLM**, it is +1.3946 ± 1.1855, nominally above its floor. Finding c below explains why this is not a
  history measurement.

**3. The plain held-out ablation (Section 5).** The `short` arm keeps only the 2-day and 5-day channels. On the
champion it gains +0.1617, well inside its 1.0019 floor, so this is **no detection**. The share of the `bank`
coefficients on the two shortest timescales is 0.0%. Week 1's one surviving result sat at 1–2 days, so whatever
the bank is doing, it is not that.

## Key findings, in decreasing order of confidence

**a. No detection of memory survives scrutiny on this profile.**
- The champion `short` arm gains +0.16, inside its 1.00 floor.
- The champion `bank` arm is −7.76 ± 3.80. That is outside the floor, but **negative**: history hurt the held-out
  score, on both wings.
- **The notebook disagrees with itself on that row.** Cell 87 prints "NO DETECTION", while Figure 11 colours the
  same row red as "escaped". The text verdict is one-sided (`gain > floor`); the figure tests `|gain| > floor`.
  Both are true. The gain escapes the floor, but in the direction that means the history term damaged the model.
  It is not a detection of memory.

**b. The champion `bank` fit is degenerate: a branching ratio pressing its bound, carrying a collapsed base.**

| champion `bank`, held out | events | predicted total | from the base | from history | fold n̂ | channel carrying it |
|---|---|---|---|---|---|---|
| 18N (fold 18) | 1138 | 1142.73 | **71.17** | 1071.56 | **0.95 (the cap)** | 60d/3deg |
| 19N (fold 19) | 1590 | 1704.57 | 467.14 | 1237.43 | 0.7873 | 60d/3deg |

- **The fit is pinned against the bound.** The mean n̂ is 0.8687, against `N_CAP` = 0.95, and fold 18 sits at the
  cap. Cell 59 flags this row.
- **All the weight is on the 60-day / 3° channel.** In fold 18 the base collapses to about 71 of 1,138 events.
- **What the history term is doing instead:** the 60-day kernel acts as a strictly-past running estimate of the
  local rate. It is standing in for the base, not describing triggering.
- **The literature reads this as misspecification.** A branching ratio pressing its bound signals a misspecified
  or non-stationary base, not triggering: fitting on regime-switching pure-Poisson data gives "spurious apparent
  critical values" (Filimonov & Sornette 2015), and ignoring a time-varying background overestimates endogeneity
  (Omi, Hirata & Aihara 2017).
- **Mass below critical (cell 81).** 48.69% of the champion history term's mass lands where the base's B is below
  B_crit (range 26.28–71.09% over 4 wings), on 52.9% of the plane. On FiLM the figure is 0.85%. The champion's
  large share is consistent with its collapsed base: a base that is small over much of the plane is
  subcritical there, so history mass has nowhere else to land.
- **The generated wing fails physical plausibility (cell 96).** Generating held-out cycle 18 from this fit by
  sequential (Ogata) thinning:

| cycle 18 | count | predicted | latitude centroid | latitude spread | median gap (days) |
|---|---|---|---|---|---|
| observed | 1138 | — | 15.182° | 6.695° | 1.772 |
| champion + `bank` history, generated | 1095 | 1090.437 (71.166 base + 1019.27 history) | **38.068°** | 13.93° | 1.749 |
| champion base alone, generated | 1100 | 1057.929 | 15.365° | 7.184° | — |

  The self-exciting wing sits at **38.1° against 15.2° observed**. The base alone, drawn with the same
  machinery, lands at 15.4°. So the failure traces to the collapsed base, which leaves the history term to
  wander, not to the generator.

**c. The FiLM `bank` row's +1.39 is not a history measurement.**

| FiLM `bank` | fitted n̂ | starting n | ratio | largest possible logit move (50 epochs × 3 × 10⁻⁴) |
|---|---|---|---|---|
| value | 0.0080 | 0.0079 | 1.0107 | 0.015 |

- **The coefficients never moved.** The fitted n̂ equals its starting value (n0 = 8 × `NU_START` / (1 + 8 ×
  `NU_START` / `N_CAP`) ≈ 0.0079), so the board flags `nu_at_init`.
- **Why they could not move (derivation).** The given cell 51 trains the 8 history logits with Adam at
  `BEST_LR` = 3 × 10⁻⁴ for the 50-epoch budget. Training is full batch, so that is 50 steps, and Adam moves each
  logit by about the learning rate per step. The logits can therefore move by at most about 0.015, and ν stays at
  `NU_START`.
- **So the +1.39 is a difference between two separately trained networks** (45 and 50 epochs), not a history
  effect.
- **The floor is too small for that kind of difference.** The given floor uses the single-arm seed spread,
  1.0019. A difference of two independently seeded arms has a spread of about √2 × that, 1.4169, which would put
  +1.39 inside the floor.
- **The four-way verdict inherits the problem.** Cell 87's "cell 4: suspect the fit" (a gain larger on the
  flexible base) is driven by this non-measurement. "Suspect the fit" is the right call for the wrong reason: the
  fit is not suspect, it is absent.

**d. The leak: one character, `<=` instead of `<`.**

| | held-out NLL | the leak | fitted n̂ | channel carrying it | cap |
|---|---|---|---|---|---|
| strictly past (`<`) | −58.2349 | — | 0.8687 | 60d/3deg | 0.95 |
| leaky (`<=`) | −186.1518 | **+127.9168** | **1.0087** | 2d/3deg | 50 |
| Week 5's stopping leak | | +4.5716 | | | |
| Week 4's worst protocol violation | | +1.94 | | | |

- **Size.** The leak is 28× Week 5's stopping leak and 66× Week 4's worst violation.
- **Where it goes.** All of it is on the shortest, narrowest channel, as the mechanism predicts: every event
  becomes its own parent, which raises its own intensity while the integral term stays the same.
- **The leaky fit is nominally explosive (n̂ = 1.0087), but it is not at `NU_MAX_LEAK` = 50**, so the cap did not
  bind. The number is what the data supports, not what the cap allowed.
- **One caveat on the given Figure 12.** Panel (c) and cell 91's "interior optimum at n = 0.88" read the
  objective along the strict `bank` arm's direction (the 60-day channel), not along the leaky fit's own direction
  (the 2-day channel). The turnover it shows is the strict fit's, so it does not, by itself, show where the leaky
  optimum is.

**e. Mesh versus closed form (cell 46).** The history term's integral is computed exactly. To check whether the
exact form matters, the notebook also integrates each channel on the frozen quadrature mesh:

| channel | 2d/3deg | 2d/10deg | 5d/3deg | 5d/10deg | 15d/3deg | 15d/10deg | 60d/3deg | 60d/10deg |
|---|---|---|---|---|---|---|---|---|
| mesh / exact | 0.998 | 1.012 | **0.973** | 0.976 | 1.0 | 0.999 | 1.002 | 1.002 |

The worst channel is 5d/3deg at 0.973. On 19N's 1590 events at n = 0.16 that is about 1.1 events of compensator,
or 0.067 nats per hemicycle-year. The `short` gain is +0.16, so a mesh error of that size would matter. The
closed form is needed at the size of the effects being resolved.

**f. KS disagrees with NLL, and ties are common on the scored wings.**
- **The two metrics rank differently.** The champion `bank` arm has the best median KS distance (0.0344, median
  p = 0.1001) and is better than `nohist` (0.0604), while its held-out NLL is worse by 7.76 nats.
- **Why they can disagree.** The time-rescaling KS test sees only the latitude-integrated compensator between
  events. It is blind to latitude and to how sharply the rate peaks at each event, and a 60-day running rate
  estimate is good at matching the time marginal. The two are never averaged.
- **Ties (cell 77).** On the scored wings, 20.5% (18N) and 25.3% (19N) of inter-arrival gaps are half a day or
  less. The notebook's catalog-wide figure is 16.4% of gaps *exactly* zero. The two are different measures, but
  the tie problem on the scored wings is at least as large as the catalog figure suggests. Untreated, ties of
  that size would put a floor of order 0.16 under the KS distance even for a correct model *(derivation, research
  report)*, which is why every KS value here uses times jittered inside their day.
- **The tie check itself.** With ties jittered, the frozen-base fit on fold 18 keeps its weight on 60d/3deg (n
  0.4399 → 0.4887, 111.1% survives). The share on the two shortest timescales is 0.0% before jittering and 0.9%
  after.

## What the data can — and can't — decide

The week's deliverable allows "the data cannot decide, and here is why" as a complete answer. On this profile
that is the answer. Each reason below is sourced from the project's research report (`.omc/research/reports/`,
authors cited as it cites them). Steps the report marks as its own derivations are marked *(derivation)*.

1. **Second-order statistics cannot carry the distinction.** A shared-cause (Cox) process can reproduce the pair
   counts and spectrum of a self-exciting (Hawkes) process exactly. Bartlett (1964) already recognised a
   shot-noise Cox process as a cluster process, and a covariance-based estimator returns the same kernel forward
   and backward (Cordi, Challet & Muni Toke 2018). Task 60 shows the finite-sample version. Forward and backward
   pair counts are identical for *any* list of times, because they are the same set of pairs with the labels
   swapped. The notebook measured a difference of exactly 0.
2. **The arrow test is weak, and an arrow would not single out triggering.**
   - True forward and backward likelihoods differ by only about 0.2% away from criticality (Cordi et al. 2018).
   - Forward, each event has Poisson(n) children; backward, each has its parent or none. The means match, so the
     asymmetry enters at O(n²) *(derivation)*.
   - An arrow can also come from an **asymmetric shared cause**: an active nest that switches on sharply and fades
     slowly, with no group causing any other *(derivation)*.
   - It can also come from catalog bookkeeping, which is always forward in time (item 4).
   - So "no arrow on 0 of 2 wings" is weak evidence against triggering, and a detected arrow would not have been
     proof of it.
3. **Active nests are a shared cause by the physics literature's reading.**
   - Roughly a third to about 61% of sunspot groups emerge in longitude-compact nests (Brouwer & Zwaan 1990;
     Karapınar et al.). In cycle 21, at least 44% of large bipoles emerged inside existing regions (Harvey &
     Zwaan 1993).
   - The mechanisms on offer are all shared subsurface sources: a long-lived toroidal field emitting a series of
     loops (Weber et al. 2023).
   - The research found no proposal that one emergence triggers the next.
4. **The catalog adds structure at both ends of the kernel bank.**
   - *The short end.* A group's first observation is not its emergence: the median distance from central meridian
     at first observation is ~65°. Two far-side groups in one nest rotate into view within about 2 days of each
     other, whatever their emergence times *(derivation)*.
   - *The long end.* The Greenwich record gives a group that survives a rotation a new number when it reappears
     about 27 days later (Henwood, Chapman & Willis 2010). That is a forward-only dependence near the 15- and
     60-day channels. Whether the composite's `uniqueID` links these recurrences is unverified.
5. **Longitude is deferred.** A nest is compact in longitude, so separating "a nest emitting a burst" from "one
   group triggering the next" starts there. Integrating longitude away puts every nest in the same latitude band
   as the rest of the belt. Even with longitude, both mechanisms predict compactness, so only ordering and
   offspring scaling would remain as discriminants *(derivation)*. This program defers longitude, so this data
   cannot make the separation.
6. **Stochastic latents are out of scope.**
   - The bases are deterministic. A positive Δ on a deterministic base would therefore mean "triggering **or** a
     stochastic shared cause", never triggering alone.
   - The two-base comparison rules out deterministic base misfit only *(derivation)*.
   - Near n = 1 the two become observationally equivalent: a nearly unstable Hawkes process converges to a
     wandering random rate (Jaisson & Rosenbaum 2015).
7. **A misspecified base inflates the history term.** "A poor background fit tends to bias the model to consider
   background events as triggered events" (Harte 2012, via Reinhart). That is what happened to the champion
   `bank` arm (finding b). Its n̂ pressed the cap, the weight went to the longest channel, and the base collapsed.

**The honest ceiling for any positive result on this design:** "realization-specific clustering, consistent with
triggering or with a nest-scale shared cause". On this profile even that was not reached.

## Claims in the notebook I would soften

The given cells were not edited. These are caveats, from the research report's table.

- **Cell 61** ("a smooth error in the base cannot manufacture an arrow of time"): a *time-reversible* rate cannot.
  An irreversible shared cause, the window edges and catalog ordering can.
- **Cells 61 and 97** ("the reading a wrong base cannot fake", "the most robust reading"): it is the most robust
  to base error and the least powerful. A null arrow does not exclude triggering.
- **Cell 73** ("triggering survives the harder bar — a real result"): only realization-specific clustering
  survives. Triggering and a nest-scale shared cause stay unseparated.
- **Cells 38 and 46** (mesh error "a few percent per channel"): small on the long channels, and large and
  dataset-specific on the 2-day channel. The realized worst case here was 0.973, on 5d/3deg.
- **Cell 68** ("the base … cancels exactly"): the base-only term cancels. The base–history interaction does not,
  because the count-matched `c` differs by direction, and the null absorbs it.
- **Cells 78 and 87** ("above the floor" read as detection): the floor is about 1 SE, a one-sided ~1σ rule. On
  this profile the FiLM row also needs the √2 seed spread, and the champion row needs a two-sided reading.

## Leakage and identifiability

**Checked:**
- withheld cycles never fitted or scored;
- history sums are strictly past, same wing and same hemisphere;
- the clock is re-derived inside each fold;
- coefficients are fitted on training wings and read on held-out wings;
- the cache name carries the arm, and the checked digest carries the arm and the strictness switch, so a `bank`
  cache cannot satisfy `bankleak`;
- the leaky arm exists only in Section 6 and is not a board row.

**Identifiability:**
- **ν against the base.** Both add expected count, and they separate only by shape. The champion `bank` arm shows
  what happens when they trade: the base collapses and n̂ presses the cap.
- **ν on FiLM** is not identified at all under the given learning rate (finding c).
- **The gauge.** B_crit = 1, α = 1 and one global `c` hold throughout. The history term is added to the intensity,
  not to B, so it does not touch the gauge.

**Assumptions:**
- Exposure is treated as complete (mean coverage ~0.99 for cycles 12–23).
- First observation is treated as emergence, and finding 4 above is where that assumption bites.
- Event times are whole days. The tie policy (jitter inside the day, stated seed) is stated wherever KS is
  computed.

## Integrity and process

- **The template is unchanged.** It was taken from `SwRI-IDEA-Lab/butterflai2` `weeks/week_06`. Only the 12 task
  cells were filled, and only the 12 `raise NotImplementedError` lines were commented out (`metrics.json` →
  `execution`: 12 commented, 0 live, 0 errors, 0 unexecuted cells).
- **The solution notebook was never opened.**
- **Independent code review: APPROVE, 0 high-severity findings.** Fixes applied from it:
  - the ν-not-identified flag;
  - per-arm floors in the board;
  - the cache-digest caveat (the `bankleak` digest does not include the frozen `bank` base it was fitted on,
    so that cache must be deleted by hand after refitting `bank`);
  - among others.
- Each task group was unit-tested against artificial inputs before integration (e.g. the erf-pair latitude mass,
  strict-past masking, count matching, the Ogata generator). The tests were kept outside the submission.
- **Time is `s` throughout.**

## Recommended next steps

1. **Run the `full` profile on a GPU or Colab** (18 wings, 3 folds). Two scored wings cannot resolve effects
   below a few nats.
2. **Give the neural history parameters their own learning rate.** This changes the given cell 51, so it is a
   protocol change and must be reported as one. Without it the FiLM row cannot measure history at all.
3. **Refit `bank` on the champion with the base frozen at `nohist` as a control.** Cell 77 already does this on
   fold 18 and gets n ≈ 0.44 (0.4399), instead of the cap, with no base collapse. Scoring it held out separates
   "history" from "history replacing the base".
4. **Check `uniqueID` re-numbering at 25–30 days.** Count pairs with Δs ≈ 25–30 d and |Δλ| < 3° against a
   rotation-scrambled control. This decides how much of the 15- and 60-day channels is bookkeeping.

## Files

- [06_memory.ipynb](06_memory.ipynb): the executed notebook. Task code sits in the cell under each spec, with
  each `raise` line left visible as a comment.
- [metrics.json](metrics.json) and [collect_metrics.py](collect_metrics.py): every cached run, the recomputed
  board, and the parsed printed outputs.
- [vocal_handoff.md](vocal_handoff.md): an honest record. It is not a tutor HANDOFF.

Code and this report were prepared with AI assistance at the student's request. A research agent checked the
point-process methods and the heliophysics. An independent review agent checked leakage, signs and numbers.
