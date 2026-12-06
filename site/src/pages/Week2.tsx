import type { ReactNode } from "react";
import { motion, useReducedMotion } from "motion/react";
import { Figure, type FigureInfo } from "../components/Figure";
import { KsBars } from "../components/KsBars";
import { RateChart } from "../components/RateChart";
import { Reveal } from "../components/Reveal";
import { Stat } from "../components/Stat";
import { Term } from "../components/Term";
import { LINKS, WEEKS } from "../content/program";
import { asset, fmt, useMetrics } from "../data/load";
import { derived2, type Derived2, type Week2Metrics } from "../data/week2";

// Numbers come from metrics.json at run time, formatted once in data/week2.ts (derived2).
// Prose-only numbers (for example "about 2062") are quoted from REPORT.md; `npm run check` audits both.

const week = WEEKS[1];
const minus = (t: string) => t.replace("-", "−"); // typographic minus for display

interface Step {
  n: number;
  title: string;
  what: ReactNode;
  why: ReactNode;
  result: ReactNode;
}

function steps(m: Week2Metrics, d: Derived2): Step[] {
  return [
    {
      n: 10,
      title: "Write the full log-likelihood",
      what: <>Add log λ at each event. Subtract the integral of λ over the observed window. This is the <Term k="loglik" />.</>,
      why: <>Without the integral term, a larger rate always gets a better score. The fit then has no answer (Figure 2).</>,
      result: <>The code agrees with the exact constant-rate formula. An event where the model gives zero rate makes the score infinite, as it must.</>,
    },
    {
      n: 11,
      title: "Choose a shape for the rate",
      what: (
        <>Use a <Term k="gamma" />. All its parameters stay positive. The onset s₀ stays in the range the assignment allows, so it cannot be before the window start.</>
      ),
      why: <>The shape has a start, one peak and a long tail. Its peak and width have simple formulas.</>,
      result: (
        <>The integral uses {m.quadrature_nodes} fixed nodes, 1.55 days apart. Each halving of the mesh changes the integral about four times less, as expected for the trapezoidal rule.</>
      ),
    },
    {
      n: 12,
      title: "Fit each wing separately",
      what: <>Find the <Term k="mle" /> for each of the 18 wings. Use Nelder–Mead from six starts, then a second pass. Then set the scale to its exact best value for that shape.</>,
      why: <>Several starts reduce the risk of a local optimum. This week each wing is independent. Pooling comes later.</>,
      result: (
        <>
          Across six starts, the final NLLs differ by at most 2.73e-12 nats. The expected count equals the observed count to 6.82e-13 events. These check the code. They do not prove a global optimum.
        </>
      ),
    },
    {
      n: 13,
      title: "Write a simulator by thinning",
      what: <>Make data from a known rate by <Term k="thinning" />. The upper rate comes from the exact maximum of the gamma rate.</>,
      why: <>A fitter can only be trusted if it finds a known answer. An upper rate that is too low raises an error.</>,
      result: <>Thinning makes separate artificial data sets. It does not remove real observations, and it does not choose a rate model.</>,
    },
    {
      n: 14,
      title: "Fit data with a known answer",
      what: <>Simulate {m.recovery_trials} data sets from the fitted 19N rate. Fit each one again. Compare the fitted peak and width with the true values.</>,
      why: <>This shows how large the fitting error is for a wing of this size.</>,
      result: (
        <>
          Peak-time RMSE: <strong>{d.peakRmse.text} years ({d.peakRmseDays.text} days)</strong>. Width RMSE: <strong>{d.widthRmse.text} years ({d.widthRmseDays.text} days)</strong>. Mean bias:
          peak {minus(d.peakBias.text)}, width {d.widthBias.text}, onset {d.onsetBias.text} years. The true onset is on the lower boundary, so a fitted onset can only be later. This is one
          scenario. It does not prove unbiased recovery.
        </>
      ),
    },
    {
      n: 15,
      title: "Break the fitter on purpose",
      what: <>Fit 19N two wrong ways. First, drop the integral term. Second, integrate over the wrong window.</>,
      why: <>A known failure shows why each part of the method is necessary.</>,
      result: (
        <>Without the integral, the expected count goes to overflow. With the start moved to s = −3, the implied count is about 2062 instead of 1590, and the peak moves by about 1.36 years. Nothing in the fit warns you.</>
      ),
    },
    {
      n: 16,
      title: "Rescale time with the fitted rate",
      what: <>Apply <Term k="rescaling" />: replace each event time with the expected count up to that time. Add reproducible <Term k="jitter">day jitter</Term>.</>,
      why: <>If the rate is correct, the rescaled gaps follow Exp(1). Many events share one recorded day, and zero gaps are not possible under Exp(1).</>,
      result: <>The check uses each wing's own fit. It tests the gaps one at a time, so it cannot show that events are independent.</>,
    },
    {
      n: 17,
      title: "Measure the match with QQ and KS",
      what: <>Draw a <Term k="qq" /> of the rescaled gaps. Calculate the two-sided <Term k="ks" /> against Exp(1). Check the code against SciPy.</>,
      why: <>The QQ plot shows where the fit fails. The KS distance gives one number per wing.</>,
      result: (
        <>
          Median KS: <strong>{d.ksJitter.text}</strong> with jitter, {d.ksTies.text} with ties kept, {d.ksConstant.text} for a constant rate. The KS p-values are not calibrated after fitting and
          jitter. So "{m.naive_fitted_ks_p_above_005_count}/18 above .05" is not a formal test.
        </>
      ),
    },
    {
      n: 18,
      title: "Find what the data can fix",
      what: <>Hold the onset s₀ at fixed values. Refit the other parameters each time. This is a <Term k="profile" />.</>,
      why: <>Some parameters can change together with almost no change in the score. That is a problem of <Term k="identifiability" />.</>,
      result: (
        <>
          <strong>{m.onset_at_lower_bound_count} of 18</strong> fitted onsets sit within 0.001 years of −6. Along the profile, k and θ change a lot. The peak and width change less. The profile
          bands are descriptive, not confidence intervals.
        </>
      ),
    },
    {
      n: 19,
      title: "Compare with the sunspot-area record",
      what: <>Compare the fitted values with the catalog's smoothed-area record for the same wings.</>,
      why: <>The area record is a second summary of each cycle. Agreement is a plausibility check, not a test.</>,
      result: (
        <>
          Count against area amplitude: r = <strong>{d.rCount.text}</strong>. Fitted peak against area peak: r = {d.rPeak.text}, with a difference SD of {d.peakDiffSd.text} years. Width against
          amplitude: r = {minus(d.rWidth.text)}. Both come from the <strong>same catalog</strong>, so they are not independent measurements.
        </>
      ),
    },
  ];
}

const FIGURES: FigureInfo[] = [
  {
    src: asset(2, "fig1_counts_by_wing.png"),
    title: "Figure 1 · Emergence times for each wing",
    caption: "First observations in s, in 3-month bins, for the 18 development wings. Each wing has one main peak.",
    alt: "Eighteen histograms of first-observation times in s, one for each development hemispheric cycle",
    wide: true,
  },
  {
    src: asset(2, "fig2_integral_term.png"),
    title: "Figure 2 · Why the integral term is necessary",
    caption: "19N with a constant rate c. With the integral term the score has a maximum at c = n/T. Without it the score increases with c and has no maximum.",
    alt: "Two curves of log-likelihood against a constant rate: one with a clear maximum, one that keeps increasing",
  },
  {
    src: asset(2, "fig3_shape_convergence.png"),
    title: "Figure 3 · The gamma shape and the mesh check",
    caption: "Left: a larger k moves the peak later and makes the curve lower and wider. Right: each halving of the mesh changes the integral about four times less. The mesh spacing is 1.55 days.",
    alt: "Left: three gamma rate curves with different k. Right: log-log plot of integral change against mesh spacing with slope 2",
  },
  {
    src: asset(2, "fig4_fits.png"),
    title: "Figure 4 · The fitted rate on each wing",
    caption: "The red line is the maximum-likelihood gamma rate over the 3-month histogram. A blue dashed line marks the onset when it is inside the window.",
    alt: "Eighteen histograms with the fitted gamma rate drawn over each",
    wide: true,
  },
  {
    src: asset(2, "fig5_thinning_recovery.png"),
    title: "Figure 5 · Test the fitter on known answers",
    caption: "Left: thinning a constant rate down to the 19N fitted rate. Right: the peak and width from 20 simulate-and-refit trials, against the true values.",
    alt: "Left: kept and discarded thinning candidates under the 19N rate. Right: recovered peak and width next to the true values",
  },
  {
    src: asset(2, "fig6_failures.png"),
    title: "Figure 6 · Two failures, made on purpose",
    caption: "Left: without the integral term, the score keeps increasing with the scale. Right: with the wrong integration window, the fitted curve moves and nothing warns you.",
    alt: "Left: log-likelihood against log scale with and without the integral term. Right: 19N histogram with three fits from different windows",
  },
  {
    src: asset(2, "fig7_qq_ks.png"),
    title: "Figure 7 · The time-rescaling check",
    caption: "Left: QQ plot of rescaled gaps, pooled over 18 wings, against Exp(1). Right: KS distance for each wing and each policy. Lower is better.",
    alt: "Left: QQ plot of rescaled gaps for three policies. Right: per-wing KS distance on a log scale",
    wide: true,
  },
  {
    src: asset(2, "fig8_identifiability.png"),
    title: "Figure 8 · What the data can fix",
    caption: "Top: onset profiles for 19N and 13N, and how k, θ, peak and width move along the 19N ridge. Bottom: fitted peak against area peak, and event count against area amplitude.",
    alt: "Four panels: onset profile likelihoods, parameter changes along the ridge, peak-time comparison, and count against amplitude",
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
            <span className="label">Week 2 · Phase A · Classical</span>
            <span className="chip"><i />Homework 2 · {week.homework} · complete</span>
          </div>
          <h1>Fitting the emergence rate <em>in 1D</em></h1>
          <p className="lede" style={{ marginTop: "1.2rem" }}>
            <strong>The question:</strong> can we recover the sunspot-number bell curve as the <Term k="intensity">rate</Term> of a Poisson process?
          </p>
          <p>
            This week fits one smooth rate curve to each wing. Then it tests the fitter on artificial data with a known answer, and it checks each fit by rescaling time.
          </p>
        </motion.div>
      </div>
    </section>
  );
}

export function Week2() {
  const state = useMetrics<Week2Metrics>(2);

  if (state.status === "loading") return <div className="wrap loading">Loading Week 2 results…</div>;
  if (state.status === "error")
    return (
      <div className="wrap loading">
        Could not load metrics.json ({state.message}). Run <code>npm run extract</code> in site/.
      </div>
    );

  const m = state.metrics;
  const d = derived2(m);
  const [lo, hi] = m.observation_window_years;
  const sealed = m.withheld_cycles.join(", ");

  return (
    <>
      <Header />

      <section style={{ paddingTop: "1rem" }}>
        <div className="wrap">
          <Reveal>
            <div className="stats">
              <Stat value={m.events} format={(v) => fmt.int(Math.round(v))} label="First observations used in the fits" />
              <Stat value={m.hemicycles} format={(v) => String(Math.round(v))} label={`Development wings (cycles ${sealed} stay sealed)`} />
              <Stat value={d.nllGain.value} format={(v) => v.toFixed(4)} label="Nats per hemicycle-year better than a constant rate (in sample)" hot />
              <Stat value={d.peakRmseDays.value} format={(v) => v.toFixed(2)} label="Days of peak-time error (RMSE) on known-answer data" />
              <Stat value={d.ksJitter.value} format={(v) => v.toFixed(5)} label="Median KS distance after time-rescaling (0 = perfect)" hot />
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
                t: "A rate, not a count",
                b: <>The <Term k="intensity" /> tells how many new groups to expect per year at each time <Term k="s">s</Term>. Week 1 showed the rate changes. This week we fit it.</>,
              },
              {
                t: "Two terms in the score",
                b: <>The <Term k="loglik" /> rewards rate where events happened. It charges for rate everywhere in the window. Both terms are necessary.</>,
              },
              {
                t: "One bump per wing",
                b: <>A <Term k="gamma" /> has an onset, one peak and a long tail. Its peak is s₀ + (k−1)θ. Its width is √k·θ.</>,
              },
              {
                t: "Test the fitter first",
                b: <>Make artificial data from a known rate by <Term k="thinning" />. Fit it. If the fitter misses the known answer, its results on the Sun mean nothing.</>,
              },
              {
                t: "Rescale time, then check gaps",
                b: <>With <Term k="rescaling" />, a correct rate turns the gaps into Exp(1). A <Term k="qq" /> and the <Term k="ks" /> measure how close they are.</>,
              },
              {
                t: "Three cycles stay sealed",
                b: <>The <Term k="withheld" /> are not used. All scores here are <Term k="inSample">in-sample</Term>: they measure fit, not prediction.</>,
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
            <p className="lede">Ten tasks. Each step gives the action, the reason, and the measured result.</p>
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

      <section id="rates">
        <div className="wrap">
          <Reveal className="section-head">
            <span className="label">Main result · interactive</span>
            <h2>The fitted rate for each wing</h2>
            <p className="lede">
              Each line is one wing's fitted gamma rate, drawn from its fitted parameters over the window s = {minus(String(lo))} to +{hi}. Select a wing to read its values. Use “Divided by
              count” to compare shapes without the height.
            </p>
          </Reveal>
          <Reveal className="panel">
            <RateChart m={m} />
          </Reveal>
          <div className="grid-2" style={{ marginTop: "1.25rem" }}>
            <Reveal className="callout">
              <p>
                <strong>Gamma against constant.</strong> The gamma rate scores {minus(d.nllGamma.text)} nats per hemicycle-year. The best constant rate scores {minus(d.nllConstant.text)}. The
                difference is {d.nllGain.text}. These are in-sample fits, not predictions. Negative values are correct for a continuous-time NLL.
              </p>
            </Reveal>
            <Reveal className="callout cool" delay={0.08}>
              <p>
                <strong>Onsets at the edge.</strong> {m.onset_at_lower_bound_count} of 18 fitted onsets sit at s = {minus(String(lo))}, the start of the window. The assignment restricts the
                onset to the window, so these fits touch that limit. Peak and width depend less on the onset than k and θ do.
              </p>
            </Reveal>
          </div>
        </div>
      </section>

      <hr className="rule" />

      <section id="rescaling">
        <div className="wrap">
          <Reveal className="section-head">
            <span className="label">Goodness of fit</span>
            <h2>Does the fitted rate explain the gaps?</h2>
            <p className="lede">
              After time-rescaling, a correct rate gives gaps that follow Exp(1). The KS distance measures the difference. How we treat events on the same day changes the answer.
            </p>
          </Reveal>
          <div className="grid-2">
            <Reveal className="panel">
              <KsBars d={d} />
            </Reveal>
            <div className="stack">
              <Reveal className="callout">
                <p>
                  <strong>The rate shape matters.</strong> With the same jitter, the constant rate gives a median KS of {d.ksConstant.text}. The gamma rate gives {d.ksJitter.text}. Pooled over
                  all wings, the gamma value is {d.ksPooled.text}.
                </p>
              </Reveal>
              <Reveal className="callout cool" delay={0.08}>
                <p>
                  <strong>The time policy matters too.</strong> Keep the shared days and the gamma KS rises to {d.ksTies.text}. Zero gaps are not possible under Exp(1), so tied times
                  look like a bad fit.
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
            <h2>What the fits show, and what they do not show</h2>
          </Reveal>
          <div className="grid-2">
            <Reveal className="panel">
              <h3 style={{ marginBottom: "1rem" }}>The results show</h3>
              <ul className="checklist">
                <li>One gamma-shaped rate per wing fits better than a constant rate: {d.nllGain.text} nats per hemicycle-year, in sample.</li>
                <li>On data from the 19N rate, the fitter finds the peak to {d.peakRmseDays.text} days and the width to {d.widthRmseDays.text} days (RMSE, {m.recovery_trials} trials).</li>
                <li>With day jitter, the gamma rate brings the rescaled gaps nearer to Exp(1): median KS {d.ksJitter.text}, against {d.ksConstant.text} for a constant rate.</li>
                <li>The event count has a strong correlation with the area amplitude (r = {d.rCount.text}).</li>
                <li>Without the integral term, or with the wrong window, the fit fails. The second failure gives no warning.</li>
              </ul>
            </Reveal>
            <Reveal className="panel" delay={0.08}>
              <h3 style={{ marginBottom: "1rem" }}>The results do not show</h3>
              <ul className="checklist no">
                <li>How well the model predicts a new cycle. No cycle was held out, and cycles {sealed} stay sealed.</li>
                <li>That events are independent. A check of the gaps one at a time cannot show independence.</li>
                <li>That the fitter is unbiased or the fit is unique. The known-answer test is one scenario, with the onset on the boundary.</li>
                <li>That the gamma shape is the physical shape of a cycle, or that the area record confirms it. Both come from the same catalog.</li>
                <li>A formal pass of the KS test. The p-values are not calibrated after fitting and jitter.</li>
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
              ["The onset limit comes from the assignment", "An onset before the window is allowed in a general point-process model. The released assignment restricts it, and 11 of 18 fits touch that limit."],
              ["Day jitter is an assumption", "Jitter places each event at a uniform random time inside its recorded day. That is an explicit assumption about observation times."],
              ["The mesh is coarser than one day", "The 4001 nodes are 1.55 days apart. Evaluated on 8001 nodes, the fitted rates change the NLL by at most 7.5e-07 nats and the KS by at most 3.54e-05. The fits keep 4001."],
              ["First observation is not emergence", "First observations can lag true emergence by days. This matters most at short timescales."],
              ["Exposure is assumed complete", "This is assumed for this composite catalog's recommended span. Do not use the assumption for other catalogs."],
              ["Tie rule for duplicate records", "A stable time sort keeps the first catalog row among equal times, as in Week 1. It is reproducible. It does not resolve conflicting duplicate records."],
            ].map(([t, b], i) => (
              <Reveal key={t} delay={(i % 3) * 0.05} className="panel">
                <h3 style={{ fontSize: "1.08rem", marginBottom: ".5rem" }}>{t}</h3>
                <p style={{ marginBottom: 0, fontSize: ".95rem" }}>{b}</p>
              </Reveal>
            ))}
          </div>
          <Reveal>
            <p style={{ marginTop: "2rem", fontSize: ".92rem" }}>
              Longitude and stochastic magnetic fields are not part of this week. Week 3 must test pooling on development-cycle folds before any claim about prediction.
            </p>
            <p style={{ fontSize: ".92rem" }}>
              Sources: <a href={LINKS.forkWeek2}>submissions/weeks/week_02</a> (notebook, REPORT.md, metrics.json). Seed {m.seed}; development cycles {m.development_cycles.join(", ")}; the
              notebook ran top to bottom in {d.runSeconds.text} seconds. Catalog SHA256 <code className="hash">{m.catalog_sha256.slice(0, 12)}…</code>
            </p>
          </Reveal>
        </div>
      </section>
    </>
  );
}
