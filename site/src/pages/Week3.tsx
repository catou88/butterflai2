import type { ReactNode } from "react";
import { motion, useReducedMotion } from "motion/react";
import { BeltMap } from "../components/BeltMap";
import { EmissionCurve } from "../components/EmissionCurve";
import { Figure, type FigureInfo } from "../components/Figure";
import { Reveal } from "../components/Reveal";
import { Stat } from "../components/Stat";
import { Term } from "../components/Term";
import { WidthGains } from "../components/WidthGains";
import { LINKS, WEEKS } from "../content/program";
import { asset, fmt, useJson, useMetrics } from "../data/load";
import { derived3, signCounts, type Derived3, type Folds, type HeldEvents, type Week3Metrics } from "../data/week3";

// Numbers come from metrics.json at run time, formatted once in data/week3.ts (derived3).
// Prose-only numbers are quoted from REPORT.md; `npm run check` audits both.

const week = WEEKS[2];
const minus = (t: string) => t.replace("-", "−"); // typographic minus for display

interface Step {
  n: number;
  title: string;
  what: ReactNode;
  why: ReactNode;
  result: ReactNode;
}

function steps(m: Week3Metrics, d: Derived3): Step[] {
  const [lo, hi] = m.observation_window_years;
  const [latLo, latHi] = m.latitude_domain_degrees;
  const amp = signCounts(m, "amplitude");
  const lat = signCounts(m, "latitude");
  return [
    {
      n: 20,
      title: "Start each clock at the 15° crossing",
      what: <>For each wing, find the date when its mean latitude crosses 15° on the way to the equator. If a wing has no crossing, say so. Do not guess.</>,
      why: (
        <>
          Week 2 used the 1.0 clock. That clock was fitted with all cycles, so a held-out cycle would already have helped set its own clock. This week holds cycles out, so the clock
          must be rebuilt.
        </>
      ),
      result: <>A starting origin for each of the 18 wings.</>,
    },
    {
      n: 21,
      title: "Fit the clock",
      what: <>Fit one exponential drift toward the equator, shared by all wings, with a separate time shift for each wing. Dates shift. They never stretch.</>,
      why: <>Where s = 0 falls is part of the model, not part of the data. It has an uncertainty, like any fitted value.</>,
      result: (
        <>
          Drift timescale <strong>{d.clockTau.text} years</strong> (standard error {d.clockTauSe.text}). A wing's shift has a mean standard error of {d.shiftSe.text} years. These
          errors assume the chosen curve and equal, independent residuals. Later fits do not carry them forward.
        </>
      ),
    },
    {
      n: 22,
      title: "Write the belt",
      what: (
        <>
          Write the <Term k="latentBelt">latent belt</Term> as a Gaussian band: B = a·g(s)·exp(−(|λ| − μ(s))² / 2w²). Here g is Week 2's gamma shape with a peak of 1, and the centre μ(s) drifts toward
          the equator.
        </>
      ),
      why: <>The rate is now a result of a field, not a curve chosen because it looks like the data.</>,
      result: <>One formula gives the field at the event points and on the whole mesh.</>,
    },
    {
      n: 23,
      title: "Write the emission",
      what: <>Turn the field into events with the <Term k="emission">threshold emission</Term> Λ = c·softplus(B − 1). The exponent α is fixed at 1.</>,
      why: <>A threshold can give a sharp cycle start from a smooth field.</>,
      result: (
        <>
          The smooth rule has no hard cutoff. At zero field, softplus(−1) is about 0.313 before it is multiplied by c. In the fitted model this floor gives {d.zeroFloor.text} expected
          groups per wing.
        </>
      ),
    },
    {
      n: 24,
      title: "Write the 2D likelihood",
      what: (
        <>
          Add log Λ at each event. Subtract the integral of the <Term k="surface">intensity surface</Term> over s = {minus(String(lo))} to +{hi} years and |latitude| {latLo}° to {latHi}°. Use a fixed{" "}
          {m.mesh_shape[0]} × {m.mesh_shape[1]} trapezoid mesh.
        </>
      ),
      why: <>This is the Week 2 loss, with latitude added. The same loss is used for the rest of the program.</>,
      result: (
        <>
          For a constant intensity the code agrees with the exact formula to about 4.55 × 10⁻¹³ nats. This 2D score cannot be ranked against Week 2's 1D score. They score different
          quantities in different units.
        </>
      ),
    },
    {
      n: 25,
      title: "Fit one amplitude per wing",
      what: <>Hold the shared shape fixed. Fit each wing's amplitude a, in multiples of the critical field.</>,
      why: <>With <Term k="pooling">partial pooling</Term>, the amplitude is the only value each wing gets for itself.</>,
      result: <>This is one half of the pooled fit in Task 26. The lower bound a &gt; 1 is a convention. The softplus rule does not need it.</>,
    },
    {
      n: 26,
      title: "Pool the shape across all wings",
      what: <>Alternate a fit of the shared shape with fits of the 18 amplitudes. Solve the emission scale c exactly each time. That is six shared values and 18 amplitudes.</>,
      why: <>Week 2 found that one wing alone cannot fix its own rising edge. Sharing the shape uses all wings.</>,
      result: (
        <>
          k = {d.k.text}, θ = {d.theta.text} yr, drift {d.muA.text}° and {d.muB.text} yr, width <strong>{d.width.text}°</strong>, c = {d.c.text}. Amplitudes run from{" "}
          {d.ampMin.text} to {d.ampMax.text} times critical. In-sample NLL: {d.nllInSample.text} nats per hemicycle-year. The total expected count equals {d.events.text} by construction,
          so it is not a validation.
        </>
      ),
    },
    {
      n: 27,
      title: "Make data with a known answer, and fit it",
      what: <>Generate one artificial data set from the fitted model by 2D <Term k="thinning">thinning</Term>. Fit it again from fixed starting values, without the true parameters.</>,
      why: <>The pooled fitter is new. It must find a known answer before its results on the Sun mean anything.</>,
      result: (
        <>
          The data set had {d.simEvents.text} events ({d.events.text} expected). The mean relative error of the recovered intensity was <strong>{d.simL1.text}</strong>, about{" "}
          {d.simL1Pct.text}. This is one trial, not a confidence interval. The raw field strengths stay weakly identified.
        </>
      ),
    },
    {
      n: 28,
      title: "Hold out each cycle in turn",
      what: (
        <>
          Do <Term k="loco">leave-one-cycle-out</Term> on the {m.development_cycles.length} development cycles. Each fold fits the clock, the shape and the area-to-amplitude map on eight
          cycles. Then it scores both wings of the ninth.
        </>
      ),
      why: <>This is the first <Term k="heldOut">held-out score</Term> in the program. Every earlier score was in sample.</>,
      result: (
        <>
          Mean held-out NLL <strong>{d.locoMean.text}</strong> nats per hemicycle-year. Count error {d.countErrMean.text} on average, {d.countErrMax.text} at worst. Latitude centroid RMSE{" "}
          {d.centroidRmse.text}°, spread RMSE {d.spreadRmse.text}°. The spread between wings ({d.locoSd.text}) is not an error bar.
        </>
      ),
    },
    {
      n: 29,
      title: "Change the ruler, not the model",
      what: <>Keep the fitted model and the events fixed. Change only the mesh, the latitude domain or the time window. Score again.</>,
      why: <>A score can change with no change in the predictions. This check shows how much.</>,
      result: (
        <>
          A coarse mesh raises the log-likelihood by {d.coarseMesh.text}. Latitude to 90° changes it by {d.lat90.text}. Time to +15 years changes it by {d.time15.text}. None of these
          is a better prediction.
        </>
      ),
    },
    {
      n: 30,
      title: "Measure how wide each wing is",
      what: <>Measure the latitude spread of each wing two ways: raw, and after subtracting the drift at each event. Fit log spread against log event count.</>,
      why: <>The generated wings start lower and less sharply than the real ones (Figure 4). A belt of fixed width may be the cause.</>,
      result: (
        <>
          Slopes: {d.slopeRaw.text} for raw spread and {d.slopeResid.text} for the residual spread. Wings with more events are wider. These are associations across 18 wings, not physical laws.
        </>
      ),
    },
    {
      n: 31,
      title: "Compare three width rules",
      what: <>Fit a constant width, a width that grows with amplitude, and a width that changes with latitude. Score each on the same held-out events with the same clocks.</>,
      why: <>Two different ideas: stronger cycles have wider belts, or the belt is wider at high latitude. Held-out scores can compare them.</>,
      result: (
        <>
          Amplitude rule: <strong>{d.ampHeld.text}</strong>, a mean gain of {d.ampGain.text} (median {d.ampMedian.text}, SE {d.ampSe.text}). It improves {amp.wings} wings and{" "}
          {amp.cycles} cycles. Latitude rule: {d.latHeld.text}, a gain of {d.latGain.text} (median {d.latMedian.text}, SE {d.latSe.text}); it improves {lat.wings} wings and{" "}
          {lat.cycles} cycles.
        </>
      ),
    },
  ];
}

const FIGURES: FigureInfo[] = [
  {
    src: asset(3, "fig1_aligned_butterfly.png"),
    title: "Figure 1 · The butterfly on the fitted clock",
    caption: "All development events against s, with the fitted drift track. Right: how far the fit moved each wing's origin from its 15° crossing, with conditional error bars.",
    alt: "Left: events in latitude against s for both hemispheres with the drift curve. Right: fitted time shift for each of 18 wings with error bars",
    wide: true,
  },
  {
    src: asset(3, "fig2_field_emission.png"),
    title: "Figure 2 · Field, threshold and gauge",
    caption:
      "Left: a 1D belt B(s) on a log scale and the rate it gives. The rate starts sharply where B passes B_crit. Centre: on 19N, the 1D belt and Week 2's gamma rate give almost the same curve. Right: with B_crit free, two starts reach the same score with different values of a and B_crit, but the same ratio B/B_crit.",
    alt: "Three panels: a field and its rate against s, a 19N histogram with two fitted curves, and two identical field curves from different starts",
    wide: true,
  },
  {
    src: asset(3, "fig2b_mesh_refinement.png"),
    title: "Figure 2b · Where the mesh error comes from",
    caption: "Error in the expected count as each direction of the mesh gets finer. In this demonstration a finer latitude mesh reduces it with slope 2. A finer time mesh changes almost nothing.",
    alt: "Log-log plot of count error against node spacing, for time refinement and latitude refinement",
  },
  {
    src: asset(3, "fig3_intensity_surface.png"),
    title: "Figure 3 · The fitted intensity surface",
    caption:
      "Left: Λ for 19N and 14S with their events and the drift track. Top right: fitted amplitude against the area-record amplitude. Bottom right: predicted minus observed count for each wing. The total matches exactly. Single wings do not.",
    alt: "Two heat maps of intensity with events, a scatter of fitted amplitude against area amplitude, and a bar chart of count errors",
    wide: true,
  },
  {
    src: asset(3, "fig4_real_vs_simulated.png"),
    title: "Figure 4 · Real wings and generated wings",
    caption: "Top: the observed wings of cycles 17, 18, 19 and 21. Bottom: wings generated from the fitted model by thinning. This is in sample: a plausibility check only.",
    alt: "Two butterfly diagrams, observed above and model-generated below, with drift tracks",
    wide: true,
  },
  {
    src: asset(3, "fig5_heldout.png"),
    title: "Figure 5 · The held-out scores",
    caption: "Left: held-out NLL for each wing, with the amplitude from the area record and from the wing itself. Centre: the score scale follows the event count. Right: the paired cost of using the area record.",
    alt: "Three panels: held-out NLL per wing, held-out log-likelihood against event count, and paired differences",
    wide: true,
  },
  {
    src: asset(3, "fig6_width_scaling.png"),
    title: "Figure 6 · Does the belt width vary?",
    caption: "Left: spread against event count, raw and residual. Centre: the three width rules, with the 1.0 rule for comparison. Right: paired held-out differences for each wing. Negative is better than constant width.",
    alt: "Three panels: spread against count on log axes, three width rules against belt latitude, and per-wing paired differences",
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
            <span className="label">Week 3 · Phase A · Classical</span>
            <span className="chip"><i />Homework 3 · {week.homework} · complete</span>
          </div>
          <h1>From rate to magnetic field, <em>and from 1D to 2D</em></h1>
          <p className="lede" style={{ marginTop: "1.2rem" }}>
            <strong>The question:</strong> can a <Term k="latentBelt">latent magnetic belt</Term> with a buoyancy threshold explain the emergence rate and the butterfly wing?
          </p>
          <p>
            This week adds latitude. One drifting magnetic band, shared by all wings, becomes the model. Then, for the first time, whole cycles are held out and the model is scored on events it
            did not see.
          </p>
        </motion.div>
      </div>
    </section>
  );
}

function Pending({ what }: { what: string }) {
  return <p className="chart-note">Loading {what}…</p>;
}

export function Week3() {
  const state = useMetrics<Week3Metrics>(3);
  const folds = useJson<Folds>(3, "folds.json");
  const events = useJson<HeldEvents>(3, "events.json");

  if (state.status === "loading") return <div className="wrap loading">Loading Week 3 results…</div>;
  if (state.status === "error")
    return (
      <div className="wrap loading">
        Could not load metrics.json ({state.message}). Run <code>npm run extract</code> in site/.
      </div>
    );

  const m = state.metrics;
  const d = derived3(m);
  const sealed = m.withheld_cycles.join(", ");
  const amp = signCounts(m, "amplitude");
  const lat = signCounts(m, "latitude");
  const failed = [folds, events].find((s) => s.status === "error");

  return (
    <>
      <Header />

      <section style={{ paddingTop: "1rem" }}>
        <div className="wrap">
          <Reveal>
            <div className="stats">
              <Stat value={m.events} format={(v) => fmt.int(Math.round(v))} label={`First observations in 18 development wings (cycles ${sealed} stay sealed)`} />
              <Stat value={d.locoMean.value} format={(v) => minus(v.toFixed(4))} label="Held-out NLL, constant width (nats per hemicycle-year)" />
              <Stat value={d.ampGain.value} format={(v) => v.toFixed(4)} label="Mean held-out gain when the width grows with amplitude" hot />
              <Stat value={Number.parseFloat(d.countErrMean.text)} format={(v) => v.toFixed(2)} unit="%" label="Mean error in a held-out wing's event count" />
              <Stat value={Number.parseFloat(d.simL1Pct.text)} format={(v) => v.toFixed(2)} unit="%" label="Intensity error on known-answer data (one trial)" hot />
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
                t: "A field you never observe",
                b: <>The <Term k="latentBelt">latent belt</Term> is a band of field below the surface. Its centre drifts toward the equator. The data never measures it. Only the events do.</>,
              },
              {
                t: "A threshold makes events",
                b: <>The <Term k="emission">threshold emission</Term> turns field into events. Above B<sub>crit</sub> many groups come up. Below it, almost none, but the smooth rule never gives exactly zero.</>,
              },
              {
                t: "B needs fixed units",
                b: <>Without a convention, B can grow while c shrinks, and the predictions barely change. That is a <Term k="gauge">gauge</Term> freedom. Setting B<sub>crit</sub> = 1 fixes the units, but does not fix every trade-off.</>,
              },
              {
                t: "A surface, not a curve",
                b: <>The model is now an <Term k="surface">intensity surface</Term>: groups per degree per year. The units changed, so this week's scores cannot be compared with Week 2's.</>,
              },
              {
                t: "One shape, 18 sizes",
                b: <>With <Term k="pooling">partial pooling</Term>, all wings share six shape values. Each wing adds one amplitude. Week 2 had a separate fit for each wing.</>,
              },
              {
                t: "Hold out a whole cycle",
                b: <>
                  <Term k="loco">Leave-one-cycle-out</Term> removes both wings of a cycle. Everything learned from data, the clock included, is fitted again without it. Cycles {sealed} stay
                  sealed.
                </>,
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

      <section id="belt">
        <div className="wrap">
          <Reveal className="section-head">
            <span className="label">Main result · interactive</span>
            <h2>The belt, predicted for a cycle it did not see</h2>
            <p className="lede">
              Each map is the held-out prediction for one wing. It comes from the fold that left that cycle out, with the amplitude from the area record. The dots are the wing's real first
              observations. Change the width rule to see the belt change shape.
            </p>
          </Reveal>
          <Reveal className="panel">
            {folds.status === "ready" && events.status === "ready" ? (
              <BeltMap m={m} folds={folds.metrics} events={events.metrics} />
            ) : failed?.status === "error" ? (
              <p className="chart-note">Could not load the fold data ({failed.message}). Run <code>npm run extract</code> in site/.</p>
            ) : (
              <Pending what="the held-out belts" />
            )}
          </Reveal>
          <div className="grid-2" style={{ marginTop: "1.25rem" }}>
            <Reveal className="callout">
              <p>
                <strong>What “held out” means here.</strong> The fold never fits on the removed cycle. But the held-out wing still sets its own time shift and gives its full-cycle area
                summary. So this is a retrospective test of the shape, not a forecast of a future cycle's start, size or field.
              </p>
            </Reveal>
            <Reveal className="callout cool" delay={0.08}>
              <p>
                <strong>Read B with care.</strong> Fitted peak amplitudes run from {d.ampMin.text} to {d.ampMax.text} times critical. That far above B<sub>crit</sub>, the emission is almost a
                straight line, so the field and c can trade off. B is a model quantity, not a field in gauss.
              </p>
            </Reveal>
          </div>
        </div>
      </section>

      <hr className="rule" />

      <section id="threshold">
        <div className="wrap">
          <div className="grid-2 align-center">
            <Reveal className="panel">
              <EmissionCurve />
            </Reveal>
            <Reveal>
              <span className="label">The emission rule</span>
              <h2 style={{ margin: ".4rem 0 1rem" }}>A soft threshold</h2>
              <p>
                A hard threshold gives no events at all below B<sub>crit</sub>. The softplus rule used here bends smoothly instead. It gives a small rate even at zero field: in the fitted
                model, {d.zeroFloor.text} expected groups per wing.
              </p>
              <p style={{ marginBottom: 0 }}>
                B<sub>crit</sub> = 1 and α = 1 are fixed conventions. They choose the units of B and the sharpness of the response. They do not make B a measured magnetic field.
              </p>
            </Reveal>
          </div>
        </div>
      </section>

      <hr className="rule" />

      <section id="widths">
        <div className="wrap">
          <Reveal className="section-head">
            <span className="label">Model comparison · held out</span>
            <h2>Which width rule scores better?</h2>
            <p className="lede">
              Scores differ much more between wings than between models. So the comparison is a <Term k="paired">paired difference</Term> on each wing: the same events, the same clocks, three width rules.
            </p>
          </Reveal>
          <div className="grid-2 wide-left">
            <Reveal className="panel">
              {folds.status === "ready" ? <WidthGains m={m} folds={folds.metrics} d={d} /> : <Pending what="the paired scores" />}
            </Reveal>
            <div className="stack">
              <Reveal className="callout">
                <p>
                  <strong>Width grows with amplitude.</strong> Mean gain {d.ampGain.text}, but median only {d.ampMedian.text}. One wing gains {d.ampBest.text}, so the mean alone overstates
                  the typical gain. It improves {amp.wings} wings and {amp.cycles} cycle averages. Fitted exponent: {d.ampExponent.text}.
                </p>
              </Reveal>
              <Reveal className="callout cool" delay={0.08}>
                <p>
                  <strong>Width changes with latitude.</strong> A smaller gain, {d.latGain.text} (median {d.latMedian.text}), but more even: {lat.wings} wings and {lat.cycles} cycle
                  averages. Fitted rule: w ≈ {d.latW0.text} + {d.latW1.text}·μ degrees.
                </p>
              </Reveal>
              <Reveal className="callout" delay={0.12}>
                <p>
                  <strong>Not a certified ranking.</strong> None of the amplitude-width or latitude-width folds met the alternating stopping rule. The standard errors are descriptive: the folds
                  share training data.
                </p>
              </Reveal>
            </div>
          </div>
        </div>
      </section>

      <hr className="rule" />

      <section id="ruler">
        <div className="wrap">
          <Reveal className="section-head">
            <span className="label">Anti-gaming check</span>
            <h2>Same model, same events, different ruler</h2>
            <p className="lede">
              Each row keeps the fitted model and the observed events fixed. Only the way the score is calculated changes. Any movement is a change in the ruler, not in the predictions.
            </p>
          </Reveal>
          <Reveal className="panel">
            <table className="ruler">
              <thead>
                <tr>
                  <th scope="col">Scoring change</th>
                  <th scope="col">Change in log-likelihood (nats per hemicycle-year)</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td>Coarse 101 × 31 mesh instead of {m.mesh_shape[0]} × {m.mesh_shape[1]}</td>
                  <td className="num up">+{d.coarseMesh.text}</td>
                </tr>
                <tr>
                  <td>Latitude domain extended to 90°</td>
                  <td className="num">{d.lat90.text}</td>
                </tr>
                <tr>
                  <td>Time window extended to +15 years (the per-year denominator changes too)</td>
                  <td className="num">{d.time15.text}</td>
                </tr>
              </tbody>
            </table>
            <p className="chart-note">
              A coarse mesh makes the fitted model look better. That is why every comparison must state its mesh, window, latitude domain and units. On the fixed mesh, the fitted model differs
              from a fine reference mesh by about {d.frozenMesh.text} nats per hemicycle-year.
            </p>
          </Reveal>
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
                <li>One pooled belt, with six shared values and one amplitude per wing, describes when and where the groups emerge, in sample.</li>
                <li>
                  On cycles held out from the fit, the constant-width belt predicts a wing's event count with a mean error of {d.countErrMean.text}, and its latitude centre to{" "}
                  {d.centroidRmse.text}° (RMSE).
                </li>
                <li>The pooled fitter recovers a known intensity surface with a mean error of {d.simL1Pct.text}, in one trial.</li>
                <li>
                  Of the three width rules, the amplitude rule has the best mean held-out score. Most of its mean gain comes from a few wings.
                </li>
                <li>A coarser mesh or a different domain moves the score with no change in the predictions.</li>
              </ul>
            </Reveal>
            <Reveal className="panel" delay={0.08}>
              <h3 style={{ marginBottom: "1rem" }}>The results do not show</h3>
              <ul className="checklist no">
                <li>That the Sun has this belt or follows this emission rule. B is not a measured magnetic field.</li>
                <li>A forecast. Each held-out wing uses its own time shift and its full-cycle area summary.</li>
                <li>A certified best width rule. Many fits did not meet the stopping rule, and the standard errors are descriptive.</li>
                <li>Anything about cycles {sealed}. They stay sealed and unscored.</li>
                <li>A comparison with Week 2. A 2D and a 1D likelihood score different quantities.</li>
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
              [
                "Many fits did not converge",
                "Of 34 pooled fits, 25 did not meet the alternating stopping rule, including every amplitude-width and latitude-width fold. Longer runs of selected constant-width folds moved their scores by less than 0.0005. For the amplitude-width cycle 12 fold, the largest change was 0.00931.",
              ],
              ["Clock errors are not carried forward", "Each wing's time shift has an uncertainty of about a tenth of a year. The later fits treat the clock as exact."],
              ["The amplitude comes from the same catalog", "A held-out wing's amplitude comes from its full-cycle area record. That record is from the same catalog and uses the whole cycle, so it is retrospective."],
              ["Field units are a convention", "B_crit = 1 and α = 1 are fixed. Far above threshold, the field amplitude and the emission scale can trade off, so raw field values are weakly identified."],
              ["First observation is not emergence", "First observations can lag true emergence by days. Exposure is assumed complete for this catalog's recommended span, and same-time records are ordered by a fixed rule."],
              ["A deterministic belt, no longitude", "The belt has no random part; stochastic fields are out of scope. Longitude is deferred."],
            ].map(([t, b], i) => (
              <Reveal key={t} delay={(i % 3) * 0.05} className="panel">
                <h3 style={{ fontSize: "1.08rem", marginBottom: ".5rem" }}>{t}</h3>
                <p style={{ marginBottom: 0, fontSize: ".95rem" }}>{b}</p>
              </Reveal>
            ))}
          </div>
          <Reveal>
            <p style={{ marginTop: "2rem", fontSize: ".92rem" }}>
              Week 4 is Scoreboard 1: the best classical model on held-out cycles. Selecting a width rule on these folds reuses the development set; it is not a new independent test.
            </p>
            <p style={{ fontSize: ".92rem" }}>
              Sources: <a href={LINKS.forkWeek3}>submissions/weeks/week_03</a> (notebook, REPORT.md, metrics.json). Seed {m.seed}; development cycles {m.development_cycles.join(", ")}; the
              notebook ran top to bottom in {d.runSeconds.text} seconds. Catalog SHA256 <code className="hash">{m.catalog_sha256.slice(0, 12)}…</code>
            </p>
          </Reveal>
        </div>
      </section>
    </>
  );
}
