# Homework 8 — Scoreboard 2, part a: build the menu, run it, keep the ruler honest

Tasks 88–99 of `08a_train.ipynb`, run top to bottom on the CPU-class **`taste` profile** (Apple GPU via
Lightning's `auto` accelerator, as in Week 7): 103 of 103 code cells executed, 0 errors, in 361 s with
every fold run replayed from the `data/derived/week08/taste/` cache. The first cold run of the menu took
827.6 s † for 16 rows, plus 57 s † for the reference and 57 s † for the leak row. Every number below is printed by
the executed notebook. A few come from the same cached objects in a follow-up query with identical code;
those are marked †.

`08b_evaluate` (the single reveal on cycles 16, 20 and 22) is **not released**, so no withheld cycle has been
fitted, scored or plotted. This homework ends where `08a` ends: three candidates frozen on disk.

## How to read the numbers

- **Profile.** `taste` fits 4 northern wings (13N, 14N, 18N, 19N), scores 2 held-out wings (18N, 19N) over
  folds 18 and 19, and uses a 16-wide network. The neural epoch budget, re-read on cycle 13 (never scored),
  is **45 epochs** for both arms.
- **Units.** The headline is held-out NLL in nats per hemicycle-year; lower is better. A board `gain` is
  reference minus variant, so **positive is better**. The mark is nats per *event* and has its own column.
- **The floor is a sign test here.** The floor is max(paired SE, seed spread 1.0019). With 2 wings,
  |mean| > SE holds exactly when both wings move the same way. So on `taste`, "better" or "worse" means
  *2 of 2 wings agree and the mean clears 1 nat*. Treat every verdict as a two-point result.
- **Capacity names are full-profile names.** On `taste` every width is scaled by 16/48: w24d2 = 8×2,
  w48d3 = 16×3 (the reference, exactly Week 6's network), w96d3 = 32×3, w48d4 = 16×4.

## The development board (cell 106)

| variant | held NLL | gain | ± se | floor | verdict | KS | n | params |
|---|---|---|---|---|---|---|---|---|
| reference (neural, FiLM, bank) | −55.8947 | — | — | 1.0019 | reference | 0.0916 | 0.074 | 906 |
| base-hybrid | **−66.8497** | **+10.9551** | 7.8713 | 7.8713 | better | 0.0412 | 0.074 | 906 |
| base-parametric | −65.8530 | +9.9583 | 11.1053 | 11.1053 | tie | 0.0306 | **0.950** | 23 |
| capacity-w48d4 | −56.3178 | +0.4232 | 0.2917 | 1.0019 | tie | 0.0960 | 0.074 | 1,274 |
| cond-amp | −56.0385 | +0.1438 | 0.5012 | 1.0019 | tie | 0.0646 | 0.074 | 810 |
| mech-bias | −55.7058 | −0.1889 | 0.1242 | 1.0019 | tie | 0.0787 | 0.074 | 762 |
| pool-saturating | −55.4455 | −0.4492 | 0.3607 | 1.0019 | tie | 0.0957 | 0.074 | 906 |
| capacity-w96d3 | −55.1810 | −0.7137 | 0.8404 | 1.0019 | tie | 0.1555 | 0.074 | 2,826 |
| hist-short | −54.4141 | −1.4806 | 1.1014 | 1.1014 | worse | 0.0931 | 0.038 | 902 |
| hist-off | −52.7448 | −3.1498 | 2.7020 | 2.7020 | worse | 0.0953 | 0.000 | 898 |
| encode-fourier | −48.9065 | −6.9882 | 7.4038 | 7.4038 | tie | 0.0856 | 0.074 | 1,162 |
| capacity-w24d2 | −48.8962 | −6.9984 | 4.7625 | 4.7625 | worse | 0.0909 | 0.074 | 210 |
| cond-none | −42.2413 | −13.6533 | 12.1894 | 12.1894 | worse | 0.1927 | 0.074 | 618 |
| cond-amp_hemi_prev | −39.3947 | −16.5000 | 13.3563 | 13.3563 | worse | 0.1259 | 0.074 | 1,002 |
| encode-fourier_lat | −38.2898 | −17.6049 | 18.3662 | 18.3662 | tie | 0.2287 | 0.074 | 1,034 |
| mech-concat | −20.9317 | −34.9629 | 29.1575 | 29.1575 | worse | 0.3358 | 0.074 | 650 |
| init-cold | 25.9762 | −81.8708 | 0.6597 | 1.0019 | worse | 0.3852 | 0.075 | 906 |

- **The mark column is +0.02617 ± 0.00414 nats/event on every row** (spread 0.00e+00). No knob here touches
  the longitude mark, so the equality is an identity, not a tie.
- **8 of 16 variants clear their own floor**: 1 better (the hybrid), 7 worse.
- **Hybrid against parametric, paired directly:** −1.00 ± 3.23 † (18N favours the hybrid by 4.23, 19N
  favours the champion by 2.24). A tie.

## Findings, section by section

**§1 — the carry.** Section 1 is Week 7's code. On `taste` its four checks print taste values against
full-profile references, so the deviations are expected and are not a drift:
- champion held-out NLL −65.85296 (full: −38.5666);
- history on the champion −0.14339 (full: +2.5895);
- aperture +1.22358 nats/event (full: +1.23906; Week 7's own taste run: +1.2236);
- nest mark +0.02617 (full: +0.03420). The carried `MARK_SPEC` uses κ_φ = 100, not Week 7's κ_φ = 200, so
  it is not Week 7's +0.0189.

**§3 — the catalogue (Tasks 88–92).**
- **L2.** 16 of 18 development wings carry a previous same-hemisphere cycle. Six (17N/S, 21N/S, 23N/S) reach
  back past a sealed cycle. Row widths are 0, 1, 2, 3, and `amp_hemi` reproduces Week 5's conditioning.
- **Figure 3(b) shows a problem with the program's own rule.** 19N's area-record amplitude peaks at
  **s = −0.4 yr**, while its emergences start near s = −5. So `A` is *not* on the record before the wing
  begins: only `A_prev` is. The "conditioning uses only what a held-out wing could supply before any of its
  groups emerged" rule is met by `A_prev` and by the hemisphere, and not by `A`. That makes every
  amplitude-conditioned score in Weeks 5–8 conditional on the wing's own size, as earlier reports said.
- **L3/L4.** `MenuNet(raw, film)` reproduces `FiLMBeltNet` output for output on identical weights. The
  encodings hand the first layer 2, 18 and 10 features.
- **L1, the hybrid.** At step 0 the hybrid is the champion exactly. Its first in-sample epoch is −41.2361
  against the champion's −41.4051; the gap is the history term starting at `NU_START`. The in-sample
  correction (Figure 5c) is gentle: |ln correction| ≤ 0.21 (read off the Figure 5c colour bar), red (more field) at low latitude early in the
  wing, blue at high latitude late. It corrects the belt; it does not re-learn it.
- **L6.** Crowding is measured on 60d/3deg, the one channel Week 6 gave weight to. `nu_sat` = 24.007
  effective neighbours, declared as 4× the median crowding of cycle 13 (never scored). Over the fitted wings
  the median crowding is 7.84 and the 99th percentile 20.27, and the mean saturating parent weight is
  **0.756**. Weights of 1 reproduce Week 6's bank to machine zero.
- **L7 and the brought knob.** Capacity is a path (8×2, 16×3, 32×3, 16×4). The brought knob is
  `init=cold`: skip the warm start onto the fold's Week 3 belt.

**§4 — the runner and the price (Tasks 93–94).**
- The reference spec reproduces Section 1's `film / bank` row **to every printed digit** (−55.8947; 18N
  −51.6497, 19N −60.1396 †) with identical ν, in 57 s. The second call costs 0 s.
- On the cold run the menu was priced at 17.5 min † before it ran and took 827.6 s † (13.8 min). On the
  recorded run every row is cached and the price collapses to 0.0 min, as Task 94 asks.

**§5 — the board.** See the table. The readings, one question per row:
- **base.** The hybrid is the only row that beats the reference (+10.96, 2/2 wings). The parametric
  champion is +9.96 but a tie, because its two wings disagree in sign (18N −1.15 †, 19N +21.06 †).
- **The parametric row is a fit against the bound.** Its history term sits at the cap (n = 0.950, all of it
  on 60d/3deg), and its base carries only **6%** of the expected count (Figure 13). The base collapsed
  (drift timescale 83 yr, c = 1.7×10⁻⁵ †). Section 1 already warned that this arm presses the bound. Its
  score measures history used as a rate booster, not a belt. The hybrid's base carries 93%.
- **cond.** `none` loses 13.65 (2/2): the amplitude carries real information. `amp` ties `amp_hemi`
  (+0.14), which is forced on `taste`: every fitted wing is northern, so the hemisphere column is a constant.
  `amp_hemi_prev` loses 16.50 (2/2). On 3 training wings, a third input is an extrapolation risk, so this
  is not evidence against cycle-to-cycle memory.
- **mech.** `bias` ties FiLM (−0.19 ± 0.12): FiLM's multiplicative half does nothing detectable.
  `concat` loses 34.96 (2/2). This reverses Week 5's taste result (concat best), but under a different budget
  (45 epochs with the bank, against 135 without), so it is not a contradiction.
- **encode.** Both Fourier encodings lose or tie (−6.99, −17.60). The belt is not limited by smooth raw
  coordinates at this budget; more features cost more than they give.
- **hist.** `off` loses 3.15 (2/2) and `short` loses 1.48 (2/2). **But on this budget the neural history
  coefficients never leave their start**: every ν is 0.0091–0.0094 † against a starting 0.0092 per channel.
  So these rows measure "a small fixed self-exciting term" against none. The gain says the 45-epoch neural
  base is under-fitted near events, not that the Sun triggers.
- **pool.** Saturating against additive: −0.45 ± 0.36, inside the floor. The data cannot choose on `taste`.
- **capacity.** w24d2 loses 7.00 (2/2); w96d3 and w48d4 tie. Below 16×3 the network is short of capacity;
  above it, it is short of signal.
- **init (my knob).** −81.87 ± 0.66, worse on both wings. My prediction (written before scoring, see
  `MY_KNOB`) had the sign right and the size badly wrong: "several nats", not 82. A cold field cannot grow
  the belt in 45 steps at lr 3×10⁻⁴.

**§6 — the ruler, both meshes (Task 96).** Fit once, scored three times, nothing refitted:

| model | 1x (201×241) | 4x (801×961) | swing |
|---|---|---|---|
| reference | −55.8947 | −55.8943 | 0.0004 |
| base-hybrid | −66.8497 | −66.8491 | 0.0006 |
| base-parametric | −65.8530 | −65.8524 | 0.0010 |
| hist-short | −54.4141 | −54.4137 | 0.0004 |

- Every swing is at least 2,700× smaller than the median floor (2.702). Refining always makes the score slightly
  worse, so the coarse mesh flatters every model, and it flatters the sharpest one (the champion, with its
  hard gate) most.
- **The circular mesh.** The aperture gain is +1.2227 † at 360 nodes (1.00°), +1.2236 at 720 (0.50°) and
  +1.2239 † at 1440 (0.25°). The quadrature mass stays within 3.2×10⁻¹⁴ of 1, and within 1.1×10⁻¹⁰ † even for
  the 1° floor kernel on the 1° mesh. **The score breaks first, not the mass**: the plain sum on a circle is
  spectrally accurate for a smooth periodic density, while the nearest-node read of each event's density
  moves by 0.0008 † between 360 and 720 nodes.

**§7 — the third leak (Task 97).**
- A clock fitted on all development wings buys **+1.4137 ± 1.2832** nats per hemicycle-year (floor
  1.2832). It clears the floor 2 of 2, but 19N carries it: +2.70 † against +0.13 † for 18N.
- The held-out clock moves 7.1 † days (18N) and 45.4 † days (19N), 26.3 days on average.
- On `taste` each fold trains on 3 wings, so its drift timescale (8.267 † and 8.615 † yr, also printed on
  Figure 11a) sits far from the global 8.027 yr. The leak is therefore about the size of Week 4's worst violation (1.94), not orders of
  magnitude below Weeks 5–6 (4.57 and 82.91). On the full profile, with 16 training wings per fold, the
  shifts should be much smaller.
- The leaky row also retrains the network on shifted training clocks, so part of the +1.41 is optimizer path.

**§8 — the generator (Task 98).**
- Ogata thinning with the exact decaying majorant draws cycle 18 from the hybrid: **1,117** events for 18N
  against the real 1,138, mean latitude 15.8° against 15.2° †. Figure 12(b) has the drift, the width, the
  rise and the collapse.
- **The southern wing is out of distribution.** On `taste` no southern wing was ever fitted, so 18S is the
  fold model told `hemisphere = −1`. It draws 1,362 events against the real 1,133 † and finishes 0.4 yr †
  early.
- **The independence cost, read honestly.** 24 independent cycles finish **0.77 yr** apart (median; 90th
  percentile 0.97; range 0.26–1.11 †). Cycle 18's two real wings finish 0.07 yr † apart, closer than any
  draw. But across the 9 development cycles the Sun's own gap runs from 0.07 to 1.63 yr †, with median
  **0.49 yr**. So the model is clearly wrong for cycle 18, and part of that is the out-of-distribution
  southern wing (a bias, not independence noise). It is not "much broader than the Sun" across cycles.

**§9 — the candidates (Task 99).** Frozen in `candidates.json` with their development numbers, run digests and
cache paths:

| base | candidate | development NLL | n | note |
|---|---|---|---|---|
| hybrid | base-hybrid | −66.8497 | 0.074 | base carries 93% |
| neural | capacity-w48d4 | −56.3178 | 0.074 | a tie with the reference (+0.42) |
| parametric | base-parametric | −65.8530 | 0.950 | `pressing_bound: true`; base carries 6% |

The submission (`scoreboard2_report_catou88.json`) has 17 rows of 30 fields, including the mark in its own
fields and the protocol digest.

## What the best model says about the Sun

Read with the caveats above (4 wings, 2 scored, one seed).

1. **The physics carries most of the belt.** The hybrid wins by correcting the champion's field by at most
   about 20% (|ln| ≤ 0.21). The free network with 906 weights does 11 nats per hemicycle-year worse on the
   same wings. A drifting, amplitude-scaled belt with a soft late cutoff is close to what this catalogue
   supports.
2. **Amplitude matters; the previous cycle did not help here.** Removing the amplitude costs 13.65.
   Adding the previous cycle's amplitude, the one input that is truly known before a wing starts, costs
   16.50 on 3 training wings.
3. **No evidence of triggering.** The neural history coefficients never moved from their start. The
   parametric fit that did move them pressed the stability cap and turned the history into the rate. The
   saturating rule ties the additive one. None of this separates a shared cause from triggering, and
   longitude stays deferred.
4. **One wing at a time misses the coupling.** The two wings of cycle 18 finish within 0.07 yr of each
   other. Independent draws never do. A coupled sampler would need a quantity shared by both wings, which
   is deferred in this program.

## Where the given prose and the measurements disagree

These sentences are in given cells and were left untouched. On `taste` they say something the numbers do not:

1. **Cell 103 / Task 95, "most variants inside their own floor … `hist=off` as the one unambiguous loss":**
   8 of 16 clear their floor, and 7 are losses.
2. **Task 96, "a circular mass that departs from 1 as the spacing approaches the kernel width":** the mass
   stays at 1 to 10⁻¹⁰ even at 1° spacing with a 1° kernel. The nearest-node score moves instead.
3. **Task 97, "shifts of a few days at most … several orders of magnitude below the leaks Weeks 5 and 6
   measured":** 45.4 days on 19N, and +1.41 is 0.3× Week 5's anchor, not orders of magnitude below it.
4. **Task 98, "a gap distribution much broader than the one the Sun shows":** true against cycle 18
   (0.07 yr), not against the Sun's spread across cycles (0.07–1.63 yr).
5. **Section 10, "nine development folds":** `taste` scores 2.
6. **Cell 64's four carried checks** compare taste values with full-profile references, so they cannot match.

## Choices I made (declared before scoring)

- **Capacity on `taste`:** widths scaled by 16/48 so that w48d3 is Week 6's network exactly. The names stay
  the full profile's.
- **Fourier features:** π·{1, 2, 4, 8} on the [−1, 1] coordinates; the finest period is 7.5° of latitude.
- **`nu_sat` = 4 × the median crowding of cycle 13**, so a typical parent is discounted 20%. Cycle 13 is the
  validation cycle and is never scored.
- **The hybrid's frozen base** is each fold's own champion, with every wing's amplitude from that fold's
  area-record map. No warm start: a warm start would teach the correction log B_baseline instead of 0.
- **Wing end** = the 95th percentile of event times. The last event is one straggler.
- **The cheap ensemble sampler:** 1D Ogata thinning of the latitude-integrated rate with per-channel
  running sums. Each accepted event's latitude is drawn from the base profile on the nearest `S_MESH`
  column, or from a truncated Gaussian around the parent that triggered it.
- **Candidates:** one per base, the best development gain, chosen here. The parametric candidate is kept,
  as the rule says, but flagged.

## Bugs found and fixed during the work

- **An Apple-GPU (MPS) bug.** `nn.Linear` on a broadcast-expanded tensor whose last dimension is 1 returns
  NaN on MPS (checked: CPU fine; contiguous copy fine; 2 columns fine). It made `cond=amp` diverge to NaN in
  its first warm-start step and score `inf`. `MenuNet.forward` now makes a 1-column row contiguous. Only that
  row takes the new path, and it was rerun from scratch.
- **Figure 13 first drew each candidate's base surface alone.** For the parametric candidate that showed
  a band at s ≈ 6 yr with no events under it, because the base carries 6% of the rate. The figure now draws
  the conditional intensity (base + the wing's own past) and prints the base's share.

## What the data can and cannot decide

- **Can:** that the hybrid beats the free network on both scored wings; that removing the amplitude, a
  cold start, concat, and an 8×2 network all lose on both; that the latitude–time mesh is not a leak at
  any resolution tried; that the mark is untouched by every ground knob.
- **Cannot, on `taste`:** hybrid against parametric (a tie); saturating against additive; any capacity
  above 16×3; whether history helps once its coefficients are actually fitted; anything about southern
  wings. All of it needs the full profile, and the ranking is provisional until `08b`'s single reveal.
