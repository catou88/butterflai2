import type { ReactNode } from "react";
import { motion, useReducedMotion } from "motion/react";
import { Figure, type FigureInfo } from "../components/Figure";
import { Leaderboard } from "../components/Leaderboard";
import { Reveal } from "../components/Reveal";
import { SeBars } from "../components/SeBars";
import { Stat } from "../components/Stat";
import { SumOfParts } from "../components/SumOfParts";
import { Term } from "../components/Term";
import { LINKS, WEEKS } from "../content/program";
import { asset, useMetrics } from "../data/load";
import { derived4, variant, violations, type Derived4, type Week4Metrics } from "../data/week4";

// Numbers come from metrics.json at run time, formatted once in data/week4.ts (derived4).
// Prose-only numbers are quoted from REPORT.md; `npm run check` audits both.

const week = WEEKS[3];

interface Step {
  n: number;
  title: string;
  what: ReactNode;
  why: ReactNode;
  result: ReactNode;
}

function steps(m: Week4Metrics, d: Derived4): Step[] {
  const r = m.protocol_fingerprint.recipe;
  return [
    {
      n: 32,
      title: "Build a library of time profiles",
      what: <>Write five shapes for the rise and fall of a wing: gamma, Weibull, log-normal, two-sided and symmetric. Scale each one to a peak of 1.</>,
      why: <>The shape <Term k="knob">knob</Term> needs real alternatives on the same scale. The symmetric shape is a control: it should lose.</>,
      result: <>Five shapes, drawn over a real wing in Figure 3a.</>,
    },
    {
      n: 33,
      title: "Write the pooling plans",
      what: <>Four plans: one shape for all wings, one per hemisphere, and two that fit part or all of the shape on each wing. A flag marks the plans that cannot predict.</>,
      why: <>A plan that fits parameters on the wing it scores is a <Term k="bound">bound</Term>, not a prediction.</>,
      result: <>The two per-wing plans are measured but never ranked.</>,
    },
    {
      n: 34,
      title: "Write five width rules",
      what: <>Constant width, width that grows with amplitude, width that grows with latitude, a piecewise rule with a separate arm as in ButterflAI 1.0, and amplitude and latitude together.</>,
      why: <>Week 3 found that the width depends on the cycle. Each rule is a different story about why.</>,
      result: <>Five rules, compared with the spread measured in the data in Figure 3b.</>,
    },
    {
      n: 35,
      title: "Write two emissions",
      what: <>The buoyancy threshold, c·softplus(B − 1), and a direct emission with no threshold. Each has its own exact upper bound for simulation.</>,
      why: <>To test whether the threshold changes held-out prediction at all on this catalog.</>,
      result: <>The two only differ near B<sub>crit</sub> (Figure 3c).</>,
    },
    {
      n: 36,
      title: "Add my own knob",
      what: <>A heavy-tailed (Student-t) belt across latitude, in place of the Gaussian. I wrote down the expected result before it was scored.</>,
      why: <>{m.submission.my_knob.question}</>,
      result: <>Scored like every other knob. The prediction and the outcome are compared below.</>,
    },
    {
      n: 37,
      title: "Build the runner and the cache",
      what: <>Fit each variant on the nine <Term k="loco">leave-one-cycle-out</Term> folds and save it with a <Term k="fingerprint">protocol fingerprint</Term>. Skip a variant that is already saved.</>,
      why: <>Results from different runs can only be compared if they used the same ruler.</>,
      result: (
        <>
          All {d.variants.text} share the fingerprint <code>{d.digest.text}</code>: mesh {r.mesh[0]} × {r.mesh[1]}, |latitude| {r.domain[0]}–{r.domain[1]}°, s{" "}
          {String(r.window[0]).replace("-", "−")} to +{r.window[1]} years.
        </>
      ),
    },
    {
      n: 38,
      title: "Price the menu, then choose it",
      what: <>Time one fitting sweep on this machine and estimate the cost of each variant before running it.</>,
      why: <>A menu that cannot run in the time available is not a plan.</>,
      result: <>The estimate was about 25 to 58 seconds per one-knob variant. Real runs took 44 to 438 seconds, mainly because up to 13 variants ran at once (Figure 5).</>,
    },
    {
      n: 39,
      title: "Rank the board on two metrics",
      what: <>For each variant, give the held-out NLL as a <Term k="paired">paired difference</Term> against the baseline, wing by wing, and the median KS distance.</>,
      why: <>NLL scores time and latitude together. KS sees only the times. They can disagree.</>,
      result: (
        <>
          Width grows with amplitude has the largest mean gain of any <Term k="ablation">one-knob ablation</Term>, {d.ampAlone.text}, but its median is only {d.ampAloneMedian.text}. The
          symmetric control loses by {d.symmetricLoss.text}, as it should.
        </>
      ),
    },
    {
      n: 40,
      title: "Combine the winners",
      what: <>Join every knob that won its ablation. Remove one that only ties, by the <Term k="seRule">standard-error rule</Term>. Then test four other combinations against the result.</>,
      why: <>Knobs that win alone may overlap when used together.</>,
      result: (
        <>
          The direct emission ties ({d.directGain.text} ± {d.directSe.text}), so the threshold stays. No challenger beats the result: <strong>{d.myGain.text} ± {d.mySe.text}</strong> over the
          baseline, better on {d.myBetter.text} wings.
        </>
      ),
    },
    {
      n: 41,
      title: "Break the protocol on purpose",
      what: <>Score the same fitted baseline three wrong ways, each letting the held-out wing help predict itself.</>,
      why: <>A <Term k="leak">leak</Term> can improve the score more than any honest model. Measuring it shows what the protocol protects.</>,
      result: (
        <>
          Fitting a rise on the scored wing buys {d.riseBought.text}, three times the best honest gain. Fitting the amplitude on held-out events buys {d.ampBought.text}. The all-data clock buys{" "}
          {d.budgetBought.text}.
        </>
      ),
    },
    {
      n: 42,
      title: "Generate a held-out cycle",
      what: <>Use the fold that never saw cycle 19 to generate a synthetic cycle 19, and compare it with the real one.</>,
      why: <>Cycle 19 is the strongest development cycle. It is a hard test of physical plausibility.</>,
      result: <>My model fixes about half the spread error but not the centroid. The synthetic cycle keeps emerging for years after the real one has stopped.</>,
    },
    {
      n: 43,
      title: "Write the submission",
      what: <>Write one report file: the model, its scores on every wing, the fingerprint, and a list of what each held-out wing contributed to its own score.</>,
      why: <>The class scoreboard accepts only reports with the same fingerprint.</>,
      result: <>Submitted: one model, chosen from {m.variants_cached} variants, with {m.submission.fitted_parameters} fitted parameters.</>,
    },
  ];
}

const FIGURES: FigureInfo[] = [
  {
    src: asset(4, "fig1_data.png"),
    title: "Figure 1 · Eighteen wings, and how much data each one is",
    caption: "All development events on the standard clock, coloured by cycle strength. Right: events in each wing. The largest wing has about three times the events of the smallest.",
    alt: "Left: butterfly diagram of development events coloured by area amplitude. Right: bar chart of events per wing",
    wide: true,
  },
  {
    src: asset(4, "fig2_pooling_question.png"),
    title: "Figure 2 · One shape, or eighteen?",
    caption: "Each wing's time histogram divided by its own peak, north and south. If the wings share one shape, these curves should lie on top of each other.",
    alt: "Two panels of normalized time histograms for the nine northern and nine southern wings",
    wide: true,
  },
  {
    src: asset(4, "fig3_knob_catalog.png"),
    title: "Figure 3 · The knobs, before any of them is scored",
    caption: "(a) Five time profiles over the real 19N wing. (b) Five width rules against the spread in the data. (c) The two emissions. (d) The four pooling plans. (e) My knob, the Student-t belt, before fitting.",
    alt: "Six panels: time profiles, width rules, emission curves, a pooling grid, Gaussian and Student-t profiles, and the knob catalog",
    wide: true,
  },
  {
    src: asset(4, "fig4_surface.png"),
    title: "Figure 4 · The intensity surface",
    caption: "The fitted baseline for the strongest wing (19N) and the weakest (12N), with their events, and 19N with the Student-t belt.",
    alt: "Three heat maps of the intensity surface with events",
    wide: true,
  },
  {
    src: asset(4, "fig5_cost.png"),
    title: "Figure 5 · Estimated cost against real cost",
    caption: "Estimated seconds per variant against the seconds the runner took. All points are above the line, mainly because many variants ran at the same time.",
    alt: "Scatter of actual against estimated seconds for each variant, coloured by fitted parameters",
  },
  {
    src: asset(4, "fig6_board.png"),
    title: "Figure 6 · The leaderboard, three ways",
    caption: "(a) Paired held-out difference against the baseline for every wing and variant. Negative is better. (b) Median KS distance. (c) Rank by NLL against rank by KS.",
    alt: "Three panels: per-wing paired differences per variant, median KS bars, and a rank-against-rank scatter",
    wide: true,
  },
  {
    src: asset(4, "fig7_sum_of_knobs.png"),
    title: "Figure 7 · Knobs alone, added up, and together",
    caption: "Paired gain over the baseline for three knobs alone, their sum, and the model that uses all three, with its standard error.",
    alt: "Bar chart of five paired gains with an error bar on the combined model",
  },
  {
    src: asset(4, "fig8_protocol.png"),
    title: "Figure 8 · What the protocol is worth",
    caption: "The score bought by three protocol violations, against the best honest model's gain. The dashed line is half a nat per fitted parameter.",
    alt: "Horizontal bars for three violations and the best honest model, with error bars",
  },
  {
    src: asset(4, "fig9_cycle19.png"),
    title: "Figure 9 · Cycle 19, held out",
    caption: "Top: the real cycle 19. Middle and bottom: cycles generated by my model and by the baseline, both from the fold that never saw cycle 19.",
    alt: "Three butterfly diagrams of cycle 19: observed, generated by my model, generated by the baseline",
    wide: true,
  },
  {
    src: asset(4, "fig10_cycle19_difference.png"),
    title: "Figure 10 · Where my model is wrong about cycle 19",
    caption: "Top: observed minus expected events in each bin. Red means more events than the model expects. Bottom: both wings together, in time and in latitude.",
    alt: "Two residual heat maps for 19N and 19S, and time and latitude histograms with the model curve",
    wide: true,
  },
];

function Header() {
  const reduce = useReducedMotion();
  return (
    <section className="hero" style={{ paddingBottom: "1rem" }}>
      <div className="wrap">
        <motion.div initial={reduce ? false : { opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6 }}>
          <div className="kicker">
            <span className="label">Week 4 · Phase A · Classical</span>
            <span className="chip"><i />Homework 4 · {week.homework} · complete</span>
          </div>
          <h1>Scoreboard 1: <em>which classical model wins?</em></h1>
          <p className="lede" style={{ marginTop: "1.2rem" }}>
            <strong>The question:</strong> which classical model best predicts emergence on held-out cycles?
          </p>
          <p>
            This week turns the Week 3 model into a menu. Each <Term k="knob">knob</Term> is tested alone, the winners are combined, and every variant is scored on cycles it never saw.
            One knob is my own.
          </p>
        </motion.div>
      </div>
    </section>
  );
}

export function Week4() {
  const state = useMetrics<Week4Metrics>(4);

  if (state.status === "loading") return <div className="wrap loading">Loading Week 4 results…</div>;
  if (state.status === "error")
    return (
      <div className="wrap loading">
        Could not load metrics.json ({state.message}). Run <code>npm run extract</code> in site/.
      </div>
    );

  const m = state.metrics;
  const d = derived4(m);
  const sealed = m.protocol_fingerprint.recipe.withheld.join(", ");
  const knob = variant(m, `${m.submission.my_knob.stage}-${m.submission.my_knob.values[0]}`);
  const [amp, clock, rise] = violations(m);
  const plaus = m.submission.plausibility;

  return (
    <>
      <Header />

      <section style={{ paddingTop: "1rem" }}>
        <div className="wrap">
          <Reveal>
            <div className="stats">
              <Stat value={m.variants_cached} format={(v) => String(Math.round(v))} label={`Variants scored on the same folds (cycles ${sealed} stay sealed)`} />
              <Stat value={d.myNll.value} format={(v) => v.toFixed(4).replace("-", "−")} label="Held-out NLL of my model (nats per hemicycle-year)" />
              <Stat value={d.myGain.value} format={(v) => `+${v.toFixed(3)}`} label={`Mean gain over the Week 3 baseline (± ${d.mySe.text})`} hot />
              <Stat value={variant(m, m.submission.variant).wings_better} format={(v) => `${Math.round(v)}/18`} label="Wings where my model beats the baseline" />
              <Stat value={d.knobGain.value} format={(v) => `+${v.toFixed(3)}`} label={`Gain from my own knob alone (${d.knobZ.text} standard errors)`} hot />
            </div>
          </Reveal>
        </div>
      </section>

      <hr className="rule" />

      <section>
        <div className="wrap">
          <Reveal className="section-head">
            <span className="label">Concepts</span>
            <h2>Six ideas to know first</h2>
          </Reveal>
          <div className="grid-3">
            {[
              {
                t: "One knob at a time",
                b: <>A <Term k="ablation">one-knob ablation</Term> changes one choice and keeps the rest of the Week 3 model. Then the change in score belongs to that knob.</>,
              },
              {
                t: "Compare wing by wing",
                b: <>Scores differ much more between wings than between models. So each model is compared with the baseline as a <Term k="paired">paired difference</Term>, with its standard error.</>,
              },
              {
                t: "Ties are ties",
                b: <>Under the <Term k="seRule">standard-error rule</Term>, a gain smaller than its standard error is a tie. A knob that only ties is left out.</>,
              },
              {
                t: "Two metrics",
                b: <>Held-out NLL scores where and when groups emerge. The KS distance scores only when. A knob can help one and not the other.</>,
              },
              {
                t: "Bounds are not predictions",
                b: <>A <Term k="bound">bound</Term> fits part of the model on the wing it scores. It shows a ceiling, and it is never ranked.</>,
              },
              {
                t: "One ruler for everyone",
                b: <>The mesh, window and folds are fixed. The <Term k="fingerprint">protocol fingerprint</Term> proves it. A score with another fingerprint is refused.</>,
              },
            ].map((c, i) => (
              <Reveal key={c.t} delay={(i % 3) * 0.06} className="panel">
                <h3 style={{ marginBottom: ".6rem" }}>{c.t}</h3>
                <p style={{ marginBottom: 0 }}>{c.b}</p>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      <hr className="rule" />

      <section>
        <div className="wrap">
          <Reveal className="section-head">
            <span className="label">Procedure</span>
            <h2>What I did, step by step</h2>
            <p className="lede">Twelve tasks. Each step gives the action, the reason, and the measured result.</p>
          </Reveal>
          <div className="steps">
            {steps(m, d).map((s) => (
              <Reveal key={s.n} className="panel step">
                <div className="step-num" aria-hidden="true">{s.n}</div>
                <div>
                  <h3><span className="sr-only">Task {s.n}: </span>{s.title}</h3>
                  <dl>
                    <dt>Action</dt>
                    <dd>{s.what}</dd>
                    <dt>Reason</dt>
                    <dd>{s.why}</dd>
                    <dt>Result</dt>
                    <dd className="result">{s.result}</dd>
                  </dl>
                </div>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      <hr className="rule" />

      <section id="board">
        <div className="wrap">
          <Reveal className="section-head">
            <span className="label">Main result · interactive</span>
            <h2>The leaderboard</h2>
            <p className="lede">
              All {d.variants.text}, scored on the same nine held-out folds. Rank them by mean gain, median gain or KS distance, and select a row to read its details. The two bounds sit at the
              bottom, unranked.
            </p>
          </Reveal>
          <Reveal className="panel">
            <Leaderboard m={m} />
          </Reveal>
          <div className="grid-2" style={{ marginTop: "1.25rem" }}>
            <Reveal className="callout">
              <p>
                <strong>Read the mean and the median together.</strong> Width grows with amplitude has the largest mean gain alone ({d.ampAlone.text}), but its median is only{" "}
                {d.ampAloneMedian.text}: a few strong wings carry it. The piecewise width gains less ({d.piecewiseAlone.text}) with about half the standard error ({d.piecewiseSe.text}).
              </p>
            </Reveal>
            <Reveal className="callout cool" delay={0.08}>
              <p>
                <strong>The metrics disagree in a readable way.</strong> Knobs that act on latitude improve the NLL with little change in KS. The two-sided time profile gives the best KS of any
                honest one-knob ablation, {d.twoSidedKs.text}. Every honest model passes KS at 5% in only 7 to 9 of the 18 wings.
              </p>
            </Reveal>
          </div>
        </div>
      </section>

      <hr className="rule" />

      <section id="combine">
        <div className="wrap">
          <Reveal className="section-head">
            <span className="label">Task 40 · combining knobs</span>
            <h2>The whole is less than the sum of its parts</h2>
            <p className="lede">
              My model uses three knobs that each won alone. Their gains add up to {d.sumOfParts.text}. Used together they gain {d.myGain.text.replace("+", "")}, which is {d.shortfall.text} less.
            </p>
          </Reveal>
          <div className="grid-2 wide-left">
            <Reveal className="panel">
              <SumOfParts m={m} d={d} />
              <p className="chart-note">Paired held-out gain over the baseline, in nats per hemicycle-year. Positive is better. The whisker is ± one paired standard error.</p>
            </Reveal>
            <div className="stack">
              <Reveal className="callout">
                <p>
                  <strong>My knob still earns its place.</strong> Inside the combined model, removing the Student-t belt costs {d.knobInside.text} ± {d.knobInsideSe.text} ({d.knobInsideZ.text}{" "}
                  standard errors). That is less than the {d.knobGain.text} it gains alone.
                </p>
              </Reveal>
              <Reveal className="callout cool" delay={0.08}>
                <p>
                  <strong>A possible reason, not tested.</strong> Alone, the Student-t belt fits ν = {d.nuAlone.text}. In the combination it relaxes to ν = {d.nuCombined.text}, closer to
                  Gaussian. Wings of different widths, pooled together, can look heavy-tailed. So the two knobs may partly do the same work.
                </p>
              </Reveal>
            </div>
          </div>
        </div>
      </section>

      <hr className="rule" />

      <section id="knob">
        <div className="wrap">
          <Reveal className="section-head">
            <span className="label">My knob</span>
            <h2>Prediction against outcome</h2>
            <p className="lede">I wrote the expected result down before the knob was scored. Then the knob was scored like every other.</p>
          </Reveal>
          <div className="grid-2">
            <Reveal className="panel">
              <h3 style={{ marginBottom: "1rem" }}>Expected, before scoring</h3>
              <p className="quote">{m.submission.my_knob.expected}</p>
            </Reveal>
            <Reveal className="panel" delay={0.08}>
              <h3 style={{ marginBottom: "1rem" }}>Outcome</h3>
              <ul className="checklist">
                <li>
                  A gain of <strong>{d.knobGain.text} ± {d.knobSe.text}</strong>, better on {d.knobBetter.text} wings. That is about ten times the prediction. More of the likelihood sits in groups
                  several degrees from the track than I expected.
                </li>
                <li>KS did not change ({d.knobKs.text} against {d.baseKs.text}), as predicted. The knob only reshapes latitude, and KS sees only times.</li>
                <li>
                  The width parameter fell from {d.baseWidth.text}° to {knob.fitted_stage_params.width[0].toFixed(2)}°, but for a Student-t it is a scale, not a standard deviation. The effective spread is
                  about 6.6°, slightly wider: a narrower core with heavier tails.
                </li>
              </ul>
            </Reveal>
          </div>
        </div>
      </section>

      <hr className="rule" />

      <section id="sun">
        <div className="wrap">
          <Reveal className="section-head">
            <span className="label">Interpretation</span>
            <h2>What the winning knobs suggest about the Sun</h2>
            <p className="lede">
              These describe the <em>emerging</em> band, inferred from where and when first observations land. They are not measurements of a field below the surface.
            </p>
          </Reveal>
          <div className="grid-3">
            {[
              ["The belt is wider in stronger cycles", <>The fitted rule is w = {d.width0.text}° · (a/a<sub>ref</sub>)<sup>{d.widthExp.text}</sup>, roughly the square root of the amplitude. Week 3 found almost the same exponent.</>],
              ["Latitude dependence is mostly amplitude", <>With amplitude and latitude terms fitted together, the latitude slope falls to −0.007 degrees per degree.</>],
              ["The belt has heavy tails", <>More groups emerge far from the belt centre than a Gaussian allows ({d.knobZ.text} standard errors for my knob).</>],
              ["The time profile is lopsided", <>It peaks at s ≈ −0.87 yr. It is 1.45 yr wide on the early side and 2.89 yr on the late side. The symmetric control loses by {d.symmetricLoss.text}.</>],
              ["The hemispheres share a shape", <>Separate north and south profiles fit almost the same k (7.80 and 7.73), and held out they are worse on the mean and tied on the median. Within this model, the hemispheres differ in size and timing, not shape.</>],
              ["The threshold is untested, not rejected", <>Fitted amplitudes are 1.5 × 10⁴ to 3.3 × 10⁴ times critical. There the two emissions are almost the same, and no cycle from 12 to 23 is near critical.</>],
            ].map(([t, b], i) => (
              <Reveal key={String(t)} delay={(i % 3) * 0.05} className="panel">
                <h3 style={{ fontSize: "1.08rem", marginBottom: ".5rem" }}>{t}</h3>
                <p style={{ marginBottom: 0, fontSize: ".95rem" }}>{b}</p>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      <hr className="rule" />

      <section id="protocol">
        <div className="wrap">
          <Reveal className="section-head">
            <span className="label">Task 41 · anti-gaming check</span>
            <h2>The score can be bought for more than it can be earned</h2>
            <p className="lede">
              Each violation uses the same fitted model. Only what the held-out wing may contribute to its own score changes. The gain it buys is a <Term k="leak">leak</Term>, not a better model.
            </p>
          </Reveal>
          <div className="grid-2 wide-left">
            <Reveal className="panel">
              <SeBars
                label="Score bought by three protocol violations and earned by the best honest model"
                rows={[
                  { key: "rise", label: "Rise fitted on the scored wing", value: rise.bought, text: d.riseBought.text, se: rise.se, tone: "bad" },
                  { key: "amp", label: "Amplitude fitted on held-out events", value: amp.bought, text: d.ampBought.text, se: amp.se, tone: "bad" },
                  { key: "clock", label: "Clock from all the data", value: clock.bought, text: d.budgetBought.text, se: clock.se, tone: "bad" },
                  { key: "honest", label: "Best honest model (mine)", value: d.myGain.value, text: d.myGain.text.replace("+", ""), se: variant(m, m.submission.variant).paired_se, tone: "warm" },
                ]}
                reference={{ value: d.halfNat.value, label: `Half a nat per fitted parameter: ${d.halfNat.text} per hemicycle-year` }}
                caption="Nats per hemicycle-year bought (red) or earned (gold), with ± one standard error."
              />
            </Reveal>
            <div className="stack">
              <Reveal className="callout">
                <p>
                  <strong>The worst leak is the largest number on the page.</strong> Fitting each wing's rise on the wing being scored buys {d.riseBought.text} ± {d.riseSe.text}, about three times my
                  model's honest gain. That is why bounds are reported but not ranked.
                </p>
              </Reveal>
              <Reveal className="callout cool" delay={0.08}>
                <p>
                  <strong>Not a blind prediction.</strong> I wrote the order of the three (rise ≫ amplitude ≫ clock) before running them, but the notebook's text already gave rough sizes.
                </p>
              </Reveal>
            </div>
          </div>
        </div>
      </section>

      <hr className="rule" />

      <section id="cycle19">
        <div className="wrap">
          <Reveal className="section-head">
            <span className="label">Task 42 · physical plausibility</span>
            <h2>Cycle {plaus.cycle}, predicted by a fold that never saw it</h2>
          </Reveal>
          <div className="grid-2 wide-left">
            <Reveal className="panel">
              <div className="table-scroll">
              <table className="ruler">
                <thead>
                  <tr>
                    <th scope="col">My model</th>
                    <th scope="col">Count (predicted / observed)</th>
                    <th scope="col">Centroid (model / observed)</th>
                    <th scope="col">Spread (model / observed)</th>
                  </tr>
                </thead>
                <tbody>
                  {plaus.table.map((r) => (
                    <tr key={r.hemicycle}>
                      <td>{r.hemicycle}</td>
                      <td className="num">{Math.round(r.predicted)} / {Math.round(r.observed)}</td>
                      <td className="num">{r.centroid_model.toFixed(1)}° / {r.centroid_obs.toFixed(1)}°</td>
                      <td className="num">{r.spread_model.toFixed(1)}° / {r.spread_obs.toFixed(1)}°</td>
                    </tr>
                  ))}
                  <tr>
                    <td>Baseline, both wings</td>
                    <td className="num">count error {d.countError.text}</td>
                    <td className="num">14.8° / 16.8°</td>
                    <td className="num">7.0° / 8.1°</td>
                  </tr>
                </tbody>
              </table>
              </div>
            </Reveal>
            <div className="stack">
              <Reveal className="callout">
                <p>
                  <strong>Better spread, same centroid.</strong> My model fixes about half the spread error. Neither model fixes the centroid: cycle 19 emerges about 1.6° further from the equator than
                  predicted.
                </p>
              </Reveal>
              <Reveal className="callout cool" delay={0.08}>
                <p>
                  <strong>A larger failure in time.</strong> The real cycle 19 has stopped emerging by s ≈ +5.5 yr. Both synthetic cycles continue to s ≈ +8–9 yr (Figure 9). The time profile and
                  drift are the same for every cycle strength, so a strength-dependent time scale or drift is the next knob to try.
                </p>
              </Reveal>
            </div>
          </div>
        </div>
      </section>

      <hr className="rule" />

      <section>
        <div className="wrap">
          <Reveal className="section-head">
            <span className="label">Analysis</span>
            <h2>What the results show, and what they do not show</h2>
          </Reveal>
          <div className="grid-2">
            <Reveal className="panel">
              <h3 style={{ marginBottom: "1rem" }}>The results show</h3>
              <ul className="checklist">
                <li>On held-out development cycles, my model beats the Week 3 baseline by {d.myGain.text} ± {d.mySe.text} nats per hemicycle-year, on {d.myBetter.text} wings.</li>
                <li>A belt that widens with amplitude gives the largest single gain. A heavy-tailed belt gives the most consistent one.</li>
                <li>A lopsided time profile scores better than a symmetric one, and gives the best KS of the one-knob ablations.</li>
                <li>Removing the buoyancy threshold is a tie on this catalog.</li>
                <li>Protocol leaks can buy more score than any honest model earns.</li>
              </ul>
            </Reveal>
            <Reveal className="panel" delay={0.08}>
              <h3 style={{ marginBottom: "1rem" }}>The results do not show</h3>
              <ul className="checklist no">
                <li>An unbiased margin. My model was chosen among {d.variants.text} on the same folds that score it. This is <Term k="selection">model selection</Term>.</li>
                <li>A forecast. Each held-out wing gives its own clock and its own area-record amplitude.</li>
                <li>That the threshold is wrong. The fitted belts are far above critical, where the data cannot test it.</li>
                <li>Measurements of a magnetic field below the surface.</li>
                <li>Anything about cycles {sealed}. Only they can test the ranking.</li>
              </ul>
            </Reveal>
          </div>
        </div>
      </section>

      <hr className="rule" />

      <section>
        <div className="wrap">
          <Reveal className="section-head">
            <span className="label">Figures from the executed notebook</span>
            <h2>The notebook's figures</h2>
            <p className="lede">Select a figure to see it larger. In the larger view, select the image to zoom.</p>
          </Reveal>
          <div className="figs">
            {FIGURES.map((f, i) => (
              <Reveal key={f.src} delay={(i % 2) * 0.06} className={f.wide ? "fig-wide-wrap" : undefined}>
                <Figure fig={f} />
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      <hr className="rule" />

      <section>
        <div className="wrap">
          <Reveal className="section-head">
            <span className="label">Limitations</span>
            <h2>Assumptions and limits</h2>
          </Reveal>
          <div className="grid-3">
            {[
              ["The margin is optimistic", "My model was chosen among 20 variants on the same nine folds. Its margins over the next candidates are inflated by that choice. Only the sealed cycles can test the order."],
              ["Conditional, not a forecast", "Each held-out wing supplies its own clock and its own area-record amplitude. The score is about a wing's shape, given its size and timing."],
              ["A soft warm-start channel", "Each fold starts its optimizer from the in-sample fit over all 18 wings, as the reference workflow prescribes. A fold that has not converged may keep some memory of it. This was not measured."],
              ["Some parameters trade off", "ν trades off against the belt width. With amplitudes far above critical, c and the amplitudes are degenerate as a group; only amplitude ratios between wings are identified."],
              ["One indirect route to the sealed cycles", "The 365-day centred area smoothing can let a withheld cycle's area enter a neighbouring development cycle's amplitude near the boundary."],
              ["Data assumptions", "First observations lag emergence by days. Exposure is treated as complete for this catalog. Longitude is deferred."],
            ].map(([t, b], i) => (
              <Reveal key={t} delay={(i % 3) * 0.05} className="panel">
                <h3 style={{ fontSize: "1.08rem", marginBottom: ".5rem" }}>{t}</h3>
                <p style={{ marginBottom: 0, fontSize: ".95rem" }}>{b}</p>
              </Reveal>
            ))}
          </div>
          <Reveal>
            <p style={{ marginTop: "2rem", fontSize: ".92rem" }}>
              Week 5 replaces the parametric belt with a neural field, scored with the same likelihood against this week's best classical model.
            </p>
            <p style={{ fontSize: ".92rem" }}>
              Sources: <a href={LINKS.forkWeek4}>submissions/weeks/week_04</a> (notebook, REPORT.md, metrics.json, submission report). The notebook ran {d.codeCells.text} with no errors.
              Protocol fingerprint <code className="hash">{d.digest.text}</code>.
            </p>
          </Reveal>
        </div>
      </section>
    </>
  );
}
