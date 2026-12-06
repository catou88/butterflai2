import type { ReactNode } from "react";
import { motion, useReducedMotion } from "motion/react";
import { KsBars } from "../components/KsBars";
import { RateChart } from "../components/RateChart";
import { IntegralDiagram, KsDiagram, ProfileDiagram, RescaleDiagram, ThinningDiagram } from "../components/Week2Diagrams";
import { LimitsGrid, QaList, Steps, stageStarts, type QaGroup, type Step } from "../components/AnalysisKit";
import { Reveal } from "../components/Reveal";
import { SectionRail, type RailStep } from "../components/SectionRail";
import { Stat } from "../components/Stat";
import { Term } from "../components/Term";
import { asset, fmt, useMetrics } from "../data/load";
import { derived2, type Derived2, type Week2Metrics } from "../data/week2";

// Numbers come from metrics.json at run time, formatted once in data/week2.ts (derived2) or inline below.
// Prose-only numbers (for example "about 2062") are quoted from REPORT.md; `npm run check` audits both.

const minus = (t: string) => t.replace("-", "−"); // typographic minus for display
const sign = (v: number, d: number) => (v >= 0 ? "+" : "−") + Math.abs(v).toFixed(d);

// The page follows the stages of the Week 2 notebook: data, likelihood, rate model, validation of the
// fitter, goodness of fit, and identifiability. The side timeline lists them.
const RAIL: RailStep[] = [
  { id: "question", label: "Understanding the problem" },
  { id: "ideas", label: "Key concepts" },
  { id: "data", label: "Data exploration" },
  { id: "likelihood", label: "The likelihood" },
  { id: "model", label: "Rate model and fits" },
  { id: "validate", label: "Method validation" },
  { id: "fit", label: "Goodness of fit" },
  { id: "identify", label: "Identifiability" },
  { id: "analysis", label: "Interpretation" },
  { id: "questions", label: "Questions and answers" },
  { id: "limits", label: "Limitations" },
];

type StageId = "data" | "likelihood" | "model" | "validate" | "fit" | "identify";
const STAGE_ORDER: StageId[] = ["data", "likelihood", "model", "validate", "fit", "identify"];

function chartBox(note: ReactNode, node: ReactNode) {
  return (
    <Reveal className="panel astep-chart">
      <p className="astep-chart-note">{note}</p>
      {node}
    </Reveal>
  );
}

function stages(m: Week2Metrics, d: Derived2): Record<StageId, Step[]> {
  const [lo, hi] = m.observation_window_years;
  const T = hi - lo;
  const f19 = m.fits.find((f) => f.hemicycle === "19N")!;
  const r = m.recovery;
  const maxBias = Math.max(...(["n", "k", "theta", "s_onset", "s_peak", "width"] as const).map((q) => Math.abs(r[q].bias) / r[q].sd));
  const ratios = m.mesh_refinement_ratio_last_four;
  const [, , moved] = m.wrong_window_records;
  const sealed = m.withheld_cycles.join(", ");

  return {
    data: [
      {
        title: "Select the development set",
        purpose: (
          <>
            Keep some data sealed for a final test. From this week, no fit, plot or score may use the <Term k="withheld">withheld cycles</Term> {sealed}.
          </>
        ),
        method: (
          <>
            Start from the Week 1 event table: one event for each group, at its <Term k="firstObs">first observation</Term>. It has 22,122 events in 24{" "}
            <Term k="hemicycle">hemicycles</Term>. Remove the three withheld cycles. Remove whole cycles, not single hemispheres. Later models use the other hemisphere and calendar time, so one sealed
            hemisphere would give information about the other.
          </>
        ),
        result: [
          <>
            <strong>{fmt.int(m.events)} events</strong> in <strong>{m.hemicycles} wings</strong> (cycles {m.development_cycles.join(", ")}). Each wing has between{" "}
            {Math.min(...m.fits.map((f) => f.n))} and {Math.max(...m.fits.map((f) => f.n))} events.
          </>,
          <>
            The events are from s = −4.78 to s = +8.48. Thus, the fixed window s = {minus(String(lo))} to +{hi} contains every event, with a margin at each end.
          </>,
          <>
            The withheld cycles are not a blind split. They were selected from the middle of the amplitude range, and Week 1 plotted all 24 wings. The rule is “never fitted, tuned or selected on”.
          </>,
        ],
      },
      {
        title: "Plot the event times of each wing",
        purpose: <>See the data that we will fit, before we choose a model.</>,
        method: (
          <>
            For each wing, make a histogram of the event times <Term k="s">s</Term> in bins of 3 months. Use the full <Term k="obsWindow">observation window</Term> for each panel.
          </>
        ),
        fig: {
          src: asset(2, "fig1_counts_by_wing.png"),
          title: "Figure 1 · Event times for each wing",
          caption: "First observations in s, in bins of 3 months, for the 18 development wings.",
          alt: "Eighteen histograms of first-observation times in s, one for each development hemispheric cycle",
          wide: true,
          read: (
            <>
              <p>Each panel is one wing. The horizontal axis is s, in years. The height of a bar is the number of events in 3 months. The dotted line is s = 0.</p>
              <p>Compare the shapes first, then the heights. Then look at the empty parts at the start and at the end of each panel.</p>
            </>
          ),
        },
        result: [
          <>
            All wings have the same general shape: a slow rise some years before s = 0, one maximum within one or two years of s = 0, and a longer decay. The heights are different by a factor of
            approximately three.
          </>,
          <>
            Most panels are empty for the first two years and the last four years of the window. The model must also explain these empty parts. Step 3 shows how.
          </>,
        ],
      },
    ],
    likelihood: [
      {
        title: "Write the full log-likelihood",
        task: 10,
        purpose: (
          <>
            Give a score to a rate model on the event times. Week 1 scored latitudes only. Thus, its score could not see <em>how many</em> events occur, or <em>when</em>.
          </>
        ),
        method: (
          <>
            Model each wing as an <Term k="inhomPoisson">inhomogeneous Poisson process</Term> with the <Term k="intensity">rate</Term> λ(s). Add log λ at each event. Subtract the integral of λ over
            the <Term k="obsWindow">observation window</Term>. Calculate the integral with <Term k="quadrature">quadrature</Term>: the trapezoid rule on {m.quadrature_nodes} fixed nodes, 1.55 days
            apart. If the rate is zero at an event, return −∞.
          </>
        ),
        math: {
          terms: [
            ["s₁ … sₙ", "Times of the n events of one wing, in years since the 15° crossing."],
            ["[s_a, s_b]", <>The <Term k="obsWindow">observation window</Term>: s_a = {minus(String(lo))}, s_b = +{hi}. The same window for all wings.</>],
            ["λ(s)", <>The <Term k="intensity">rate</Term>, in events per year. λ(s)·ds is the expected number of events in a short interval ds.</>],
            ["log L", <>The <Term k="loglik">log-likelihood</Term>, in <Term k="nats">nats</Term>. Higher is better.</>],
            ["NLL", <>−log L divided by the window length and the number of wings: nats per <Term k="hemicycleYear">hemicycle-year</Term>. Lower is better.</>],
          ],
          lines: [<>log L = Σᵢ log λ(sᵢ) − ∫ from s_a to s_b of λ(s) ds</>, <>NLL = −log L / (s_b − s_a), mean over the wings</>],
        },
        diagram: {
          title: "Diagram A · The integral term is the area under the rate",
          caption: "Real fit of wing 19N. Use the buttons to change the rate model and the window.",
          node: <IntegralDiagram m={m} />,
          read: (
            <>
              <p>
                The curve is the rate λ(s). The shaded area under it, between the two dashed lines, is the integral term. It is the number of events that the model expects in the window. The first
                term of log L rewards a high rate at each event. The integral term charges for the rate at every time, also where no event occurred.
              </p>
              <p>
                Select “Five empty years added”. For the gamma rate, the area almost does not change, because the rate is almost zero after s = +11. Thus, log L almost does not change. But the NLL per
                year of window moves toward zero, because it is divided by more years. For the constant rate, the fitted rate decreases, and log L decreases.
              </p>
            </>
          ),
        },
        result: [
          <>The code agrees with the exact formula for a constant rate. An event where the model gives a zero rate makes the score −∞, as it must.</>,
          <>
            For a Poisson process, the probability of no event in an interval is exp(−∫λ). Thus, the integral term is the log-probability of “no events, except the observed events”. It is the
            only term that sees the empty parts of Figure 1.
          </>,
        ],
      },
      {
        title: "Fit the best constant rate",
        purpose: <>Make the simplest baseline. Every rate model in this program must do better than it.</>,
        method: (
          <>
            Use one constant rate c for each wing. Then log L has an exact form. Set its derivative to zero: the best rate is the number of events divided by the window length.
          </>
        ),
        math: {
          terms: [
            ["c", "A constant rate, in events per year."],
            ["n", "Number of events in the wing."],
            ["T", <>Length of the window: s_b − s_a = {T} years.</>],
            ["ĉ", "The best constant rate."],
          ],
          lines: [<>log L(c) = n · log c − c · T</>, <>ĉ = n / T</>],
        },
        fig: {
          src: asset(2, "fig2_integral_term.png"),
          title: "Figure 2 · Why the integral term is necessary",
          caption: "Wing 19N with a constant rate c, with and without the integral term.",
          alt: "Two curves of log-likelihood against a constant rate: one with a clear maximum, one that keeps increasing",
          wide: true,
          read: (
            <>
              <p>The horizontal axis is the constant rate c. The vertical axis is log L. Left: both terms. Right: the first term only.</p>
              <p>
                On the left, the curve has a maximum at ĉ = n / T, the dashed line. For 19N, ĉ = {(f19.n / T).toFixed(2)} events per year. On the right, the curve increases at every c. Thus, without the
                integral term, a higher rate is always better, and the fit has no answer.
              </p>
            </>
          ),
        },
        result: [
          <>
            The best constant rate scores <strong>{minus(d.nllConstant.text)} nats per hemicycle-year</strong>. This number is negative. That is correct for a continuous-time NLL: λ has units of
            events per year, so log λ has no upper limit.
          </>,
        ],
      },
    ],
    model: [
      {
        title: "Choose a shape for the rate",
        task: 11,
        purpose: (
          <>
            Figure 1 shows what λ(s) must do: stay at zero, start, rise, have one peak and then decay slowly. A <Term k="gamma">gamma-shaped rate</Term> does this with three shape parameters and a scale.
          </>
        ),
        method: (
          <>
            Give the optimizer four <Term k="unconstrained">unconstrained parameters</Term> q₀ … q₃. Change them into allowed values with exponentials and a logistic function. The{" "}
            <Term k="onsetS0">onset</Term> stays between the window start and the first event. Then check the mesh: halve the node spacing several times and look at the change of the integral.
          </>
        ),
        math: {
          terms: [
            ["a", "Scale, in events per year. It changes the height, not the shape."],
            ["θ", "Decay time of the tail, in years."],
            ["k", "Rise parameter. A larger k gives a later, lower and wider peak, for the same onset, θ and count."],
            [<>s₀</>, <>The <Term k="onsetS0">onset</Term>: the rate is zero before s₀.</>],
            ["q₀ … q₃", <><Term k="unconstrained">Unconstrained</Term> numbers that the optimizer changes. Each can have any real value.</>],
            ["σ(x)", "The logistic function 1 / (1 + e^(−x)). Its value is always between 0 and 1."],
            ["s_first", "Time of the first event of the wing."],
          ],
          lines: [
            <>λ(s) = a · (s − s₀)^(k−1) · exp(−(s − s₀) / θ), for s {">"} s₀; else λ(s) = 0</>,
            <>a = exp(q₀),  θ = exp(q₁),  k = 1 + exp(q₂)</>,
            <>s₀ = s_a + (s_first − s_a) · σ(q₃)</>,
            <>peak = s₀ + (k − 1) · θ,  width = √k · θ</>,
          ],
        },
        fig: {
          src: asset(2, "fig3_shape_convergence.png"),
          title: "Figure 3 · The gamma shape and the mesh check",
          caption: "Left: three values of k. Right: the change of the integral at each halving of the mesh.",
          alt: "Left: three gamma rate curves with different k. Right: log-log plot of integral change against mesh spacing with slope 2",
          wide: true,
          read: (
            <>
              <p>Left: each curve has the same onset, θ and expected count. Only k changes. A larger k moves the peak later and makes the curve lower and wider.</p>
              <p>
                Right: both axes are logarithmic. Each dot is one halving of the mesh. The dots are on a line of slope 2. Thus, each halving makes the change approximately four times smaller. The blue
                line is the mesh that the fits use (1.55 days).
              </p>
            </>
          ),
        },
        result: [
          <>
            The ratio between two consecutive changes is {ratios.map((v) => v.toFixed(2)).join(", ")} for the last four halvings. The trapezoid rule predicts 4. Thus, the {m.quadrature_nodes}-node
            mesh is sufficient. This method does not need an exact answer. Thus, it also works for the models of later weeks, which have no exact integral.
          </>,
          <>
            The mesh spacing is 1.55 days, which is <em>coarser</em> than the one-day times of the catalog. On 8001 nodes, the fitted rates change the NLL by at most 7.5e-07 nats.
          </>,
        ],
      },
      {
        title: "Fit each wing separately",
        task: 12,
        purpose: <>Find the gamma rate that gives the highest likelihood for each wing. This week, each wing is fitted alone. Week 3 shares information between wings.</>,
        method: (
          <>
            Find the <Term k="mle">maximum-likelihood fit</Term> of each of the {m.hemicycles} wings. Use the <Term k="nelderMead">Nelder–Mead method</Term> from six{" "}
            <Term k="multiStart">start values</Term>, then a second pass. Then set the scale a to its exact best value for that shape.
          </>
        ),
        math: {
          terms: [
            ["q̂", "The parameter values with the lowest NLL for one wing."],
            ["Λ̂", "The fitted expected count: the integral of the fitted rate over the window."],
          ],
          lines: [<>q̂ = argmin over q of −log L(q)</>, <>at the best scale a: Λ̂ = ∫ λ̂(s) ds = n</>],
        },
        chart: chartBox(
          <>Each line is the fitted rate of one wing, drawn from the values in metrics.json. Select a wing to see its values. Use “Divided by count” to compare the shapes without the height.</>,
          <RateChart m={m} />,
        ),
        fig: {
          src: asset(2, "fig4_fits.png"),
          title: "Figure 4 · The fitted rate on each wing",
          caption: "The red line is the fitted gamma rate over the histogram of Figure 1.",
          alt: "Eighteen histograms with the fitted gamma rate drawn over each",
          wide: true,
          read: (
            <>
              <p>The grey bars are the events of Figure 1. The red line is the fitted rate, in events per 3 months. A blue dashed line shows the onset s₀ if it is inside the plotted range.</p>
              <p>Compare the line with the bars. Most bars are near the line. The difference is similar to the random variation of a count.</p>
            </>
          ),
        },
        result: [
          <>
            In sample, the gamma rate scores <strong>{minus(d.nllGamma.text)}</strong> nats per hemicycle-year. The constant rate scores {minus(d.nllConstant.text)}. The improvement is{" "}
            <strong>{d.nllGain.text}</strong>. These scores measure the fit. They do not measure prediction on a new cycle.
          </>,
          <>
            Over six starts, the final NLLs are different by at most 2.73e-12 nats. The expected count equals the observed count to 6.82e-13 events. These values check the code. They do not prove a
            global optimum, because the scale step makes the count identity true by construction.
          </>,
          <>
            <strong>
              {m.onset_at_lower_bound_count} of {m.hemicycles}
            </strong>{" "}
            fitted onsets are at the start of the window. Step 12 examines this.
          </>,
        ],
      },
    ],
    validate: [
      {
        title: "Write a simulator by thinning",
        task: 13,
        purpose: <>Make artificial data from a known rate. Then we can test if the fitter finds the known answer.</>,
        method: (
          <>
            Use <Term k="thinning">thinning</Term>. Make proposals at a constant rate λ_max. Keep each proposal with probability λ(s) / λ_max. For the gamma rate, λ_max is the exact value of the rate at
            its peak. If the bound is below the rate anywhere, the simulator stops with an error.
          </>
        ),
        math: {
          terms: [
            ["λ_max", "A constant rate that is at least as large as λ(s) at every s in the window."],
            ["u", "A random number, uniform between 0 and 1, for each proposal."],
          ],
          lines: [<>λ_max = λ(s₀ + (k − 1) · θ)</>, <>keep the proposal at s if u {"<"} λ(s) / λ_max</>],
        },
        diagram: {
          title: "Diagram B · Thinning, proposal by proposal",
          caption: "Simulated events from the real 19N fit. Use the buttons to draw again or to change the bound.",
          node: <ThinningDiagram m={m} />,
          read: (
            <>
              <p>
                Each small square is one proposal. Its horizontal position is its time s. Its height is u · λ_max. A proposal below the white rate curve is kept (gold). A proposal above the curve is
                discarded (grey). The gold ticks under the plot are the kept events: one simulated wing.
              </p>
              <p>
                Near the peak, almost all proposals are kept. At the ends of the window, almost all are discarded. Select “Bound below the peak”. In the red area, the rate is above the bound. There,
                every proposal is kept, and the simulated rate is cut off at the bound. Thus, the simulator must stop with an error.
              </p>
            </>
          ),
        },
        result: [
          <>The check of the bound works: an invalid bound raises an error.</>,
          <>Thinning makes new artificial data sets. It does not remove real observations, and it does not choose a rate model.</>,
        ],
      },
      {
        title: "Fit data with a known answer",
        task: 14,
        purpose: <>Measure how large the fitting error is for a wing of this size, when we know the true rate.</>,
        method: (
          <>
            Simulate {m.recovery_trials} data sets from the fitted 19N rate. Give each one its own seed. Fit each one again, without the true values. Compare the fitted values with the true values.
            Use the scatter between data sets as the tolerance, not a number of decimal places.
          </>
        ),
        math: {
          terms: [
            ["x̂ⱼ", <>The fitted value of one quantity in data set j, for j = 1 … {m.recovery_trials}.</>],
            ["x", "The true value of that quantity in the 19N fit."],
            ["SD", "The standard deviation of the x̂ⱼ: the scatter between data sets."],
          ],
          lines: [<>bias = mean(x̂ⱼ) − x</>, <><Term k="rmse">RMSE</Term> = √( mean((x̂ⱼ − x)²) )</>],
        },
        fig: {
          src: asset(2, "fig5_thinning_recovery.png"),
          title: "Figure 5 · Test the fitter on known answers",
          caption: "Left: thinning a constant rate down to the 19N rate. Right: peak and width from the simulate-and-fit trials.",
          alt: "Left: kept and discarded thinning candidates under the 19N rate. Right: recovered peak and width next to the true values",
          wide: true,
          read: (
            <>
              <p>Left: the same method as Diagram B, from the notebook. Red ticks are kept proposals. Grey ticks are discarded proposals. The red curve is the 19N rate. The dashed line is λ_max.</p>
              <p>Right: the stars are the true peak and width. The dots and bars are the mean and SD over the trials. The bars are very short, because the error is small compared with the axis.</p>
            </>
          ),
        },
        result: [
          <>
            Peak time: RMSE <strong>{d.peakRmse.text} years ({d.peakRmseDays.text} days)</strong>. Width: RMSE <strong>{d.widthRmse.text} years ({d.widthRmseDays.text} days)</strong>.
          </>,
          <>
            Mean bias: peak {minus(d.peakBias.text)}, width {d.widthBias.text}, onset {d.onsetBias.text} years. The largest bias is {maxBias.toFixed(2)} times the SD. The true onset is on the lower
            limit, so a fitted onset can only be later.
          </>,
          <>This is one scenario. It does not prove that the fitter is unbiased, or that the fit is unique.</>,
        ],
      },
      {
        title: "Break the fitter on purpose",
        task: 15,
        purpose: <>Learn what two common errors look like from the outside. Then we can find them later, when they are not on purpose.</>,
        method: (
          <>
            Fit 19N in two wrong ways. First, remove the integral term. Second, keep the integral term, but integrate over a window that is not the observed window: stop at s = +6, or start at s = −3.
          </>
        ),
        math: {
          terms: [
            ["log L₁", "The first term only: the sum of log λ at the events."],
            ["[s_a′, s_b′]", "A wrong integration window."],
          ],
          lines: [<>log L₁ = Σᵢ log λ(sᵢ)</>, <>log L′ = Σᵢ log λ(sᵢ) − ∫ from s_a′ to s_b′ of λ(s) ds</>],
        },
        fig: {
          src: asset(2, "fig6_failures.png"),
          title: "Figure 6 · Two failures, made on purpose",
          caption: "Left: log L against the scale, with and without the integral term. Right: three fits of 19N with three integration windows.",
          alt: "Left: log-likelihood against log scale with and without the integral term. Right: 19N histogram with three fits from different windows",
          wide: true,
          read: (
            <>
              <p>Left: the horizontal axis is log a. The other parameters stay at the fit. With both terms (red), the curve has a maximum at the fitted value. With the first term only (blue), it increases.</p>
              <p>
                Right: the bars are the 19N events. The red line uses the correct window. The green dashed line stops the integral at s = +6. The orange line starts the integral at s = −3. The orange
                line puts many events before s = −3, where it pays no cost.
              </p>
            </>
          ),
        },
        result: [
          <>
            Without the integral term, the scale grows by {m.broken_fit.log10_scale_increase.toFixed(1)} orders of magnitude, and the expected count goes to overflow. Only the limits of the computer
            stop it. The result is not a fit.
          </>,
          <>
            With the start moved to s = −3, the fitted rate implies about 2062 events in the true window instead of 1590. The peak moves by about 1.36 years (to s = {minus(moved.s_peak.toFixed(3))}).
            Nothing in the fit gives a warning. The tail stop at s = +6 changes the count less ({m.wrong_window_records[1].count_in_true_window.toFixed(0)} events in the true window).
          </>,
        ],
      },
    ],
    fit: [
      {
        title: "Rescale time with the fitted rate",
        task: 16,
        purpose: (
          <>
            Test the fit without a smoothing width or a bin size. Week 1 showed that a free width can change the answer.
          </>
        ),
        method: (
          <>
            Calculate the <Term k="compensator">compensator</Term> Λ(s) of the fitted rate on the mesh. Replace each event time sᵢ with Λ(sᵢ). This is <Term k="rescaling">time-rescaling</Term>. Then
            calculate the gaps. Before this, apply <Term k="jitter">day jitter</Term>: put each event at a uniform random time inside its recorded day, with a fixed seed.
          </>
        ),
        math: {
          terms: [
            ["Λ(s)", <>The <Term k="compensator">compensator</Term>: the expected number of events from s_a to s.</>],
            ["τᵢ", <>The rescaled gap before event i. Λ(s_a) = 0.</>],
            ["Exp(1)", <>The <Term k="expOne">exponential distribution with mean 1</Term>.</>],
          ],
          lines: [<>Λ(s) = ∫ from s_a to s of λ(u) du</>, <>τᵢ = Λ(sᵢ) − Λ(sᵢ₋₁)</>, <>if λ is correct: τᵢ ~ Exp(1), independent</>],
        },
        diagram: {
          title: "Diagram C · The compensator is a new clock",
          caption: "Simulated events from the real 19N fit. Use the buttons to change the rate that makes the clock.",
          node: <RescaleDiagram m={m} />,
          read: (
            <>
              <p>
                The ticks under the horizontal axis are the event times s. They are close together near the peak and far apart at the ends. The curve is Λ(s). The dotted lines take some events up to
                the curve and then to the vertical axis. The ticks next to the vertical axis are the new times Λ(sᵢ).
              </p>
              <p>
                With the gamma rate, Λ is steep where the rate is high. Thus, it spreads the close events apart, and the new ticks are approximately uniform. Select “Constant rate (wrong)”. Λ is a
                straight line, so the new ticks keep the clusters of the old ticks.
              </p>
            </>
          ),
        },
        result: [
          <>
            The tie problem is large. In the median wing, {(m.tied_gap_fraction_median * 100).toFixed(2)}% of the gaps are exactly zero, because two groups have the same recorded time. A gap of zero has
            probability zero under Exp(1). Thus, without jitter, the test fails for every model.
          </>,
          <>
            Jitter assumes that the catalog has no information about the time inside a day. The page shows the result both with jitter and with the ties kept.
          </>,
        ],
      },
      {
        title: "Measure the match with QQ and KS",
        task: 17,
        purpose: <>Show where the rescaled gaps differ from Exp(1), and give one number for each wing.</>,
        method: (
          <>
            Draw a <Term k="qq">QQ plot</Term> of the rescaled gaps against Exp(1). Calculate the two-sided <Term k="ks">KS distance</Term> against Exp(1), and check the code against SciPy. Do this for
            three cases: gamma rate with jitter, gamma rate with ties kept, and the constant rate with jitter.
          </>
        ),
        math: {
          terms: [
            ["F_n(τ)", "The fraction of the n rescaled gaps that are ≤ τ."],
            ["F(τ)", "The Exp(1) cumulative distribution."],
            ["D", <>The <Term k="ks">KS distance</Term>. 0 means a perfect match. Lower is better.</>],
          ],
          lines: [<>F(τ) = 1 − e^(−τ)</>, <>D = max over τ of |F_n(τ) − F(τ)|</>],
        },
        diagram: {
          title: "Diagram D · The KS distance",
          caption: "Simulated events from the real 19N fit. Use the buttons to change the rate and the time policy.",
          node: <KsDiagram m={m} d={d} />,
          read: (
            <>
              <p>
                The dashed curve is the Exp(1) cumulative distribution. The coloured staircase is the fraction of rescaled gaps up to each value τ. The red bar is the largest vertical distance between
                them: the KS distance D.
              </p>
              <p>
                Select “Gamma, ties kept”. The staircase starts with a vertical step at τ = 0: the zero gaps. Exp(1) has no step there. Select “Constant, day jitter”. The staircase is above the curve
                for small τ: the wrong rate makes too many short gaps. The last value under the plot is the median D of the catalog for the same case.
              </p>
            </>
          ),
        },
        chart: chartBox(<>The median KS distance of the catalog over the {m.hemicycles} wings, for each case. 0 means that the rescaled gaps match Exp(1) exactly. Lower is better.</>, <KsBars d={d} />),
        fig: {
          src: asset(2, "fig7_qq_ks.png"),
          title: "Figure 7 · The time-rescaling check",
          caption: "Left: QQ plot of the rescaled gaps of the 18 wings together. Right: the KS distance of each wing and each case.",
          alt: "Left: QQ plot of rescaled gaps for three policies. Right: per-wing KS distance on a log scale",
          wide: true,
          read: (
            <>
              <p>
                Left: each point is one quantile. The horizontal axis is the Exp(1) quantile. The vertical axis is the rescaled gap. Points on the black diagonal mean a good match. The red gamma points are
                on the diagonal. The blue constant-rate points are below it for most gaps, and above it in the far tail.
              </p>
              <p>Right: one column for each wing. The vertical axis is logarithmic. Red dots (gamma with jitter) are lowest in every wing.</p>
            </>
          ),
        },
        result: [
          <>
            Median KS distance: <strong>{d.ksJitter.text}</strong> with jitter, {d.ksTies.text} with ties kept, and {d.ksConstant.text} for the constant rate. For all wings together, the gamma value
            with jitter is {d.ksPooled.text}.
          </>,
          <>
            The KS p-values are not calibrated after a fit and jitter. Thus, “{m.naive_fitted_ks_p_above_005_count}/{m.hemicycles} above .05” is not a formal test. A check of each gap alone also cannot
            show that the events are independent.
          </>,
        ],
      },
    ],
    identify: [
      {
        title: "Find what the data can fix",
        task: 18,
        purpose: (
          <>
            {m.onset_at_lower_bound_count} of {m.hemicycles} fitted onsets are at the start of the window. A parameter at the limit of its range is a warning. Find out which quantities the data can
            fix.
          </>
        ),
        method: (
          <>
            Make a <Term k="profile">profile likelihood</Term> of the onset for two wings: 19N (onset at the limit) and 13N (onset inside). Hold s₀ at 14 fixed values. Fit the other parameters again at
            each value. Compare the change of each quantity along the profile with its spread over the {m.hemicycles} wings.
          </>
        ),
        math: {
          terms: [
            ["NLL_p(s₀)", "The lowest NLL of the wing when the onset is fixed at s₀."],
            ["ΔNLL", "NLL_p(s₀) minus its minimum, in nats."],
            ["ridge", "The range of a quantity over the onsets with ΔNLL ≤ 4 nats."],
            ["spread", "The range of the same quantity over the 18 fitted wings."],
          ],
          lines: [<>NLL_p(s₀) = min over a, k, θ of NLL(a, k, θ, s₀)</>, <>ratio = spread / ridge</>],
        },
        diagram: {
          title: "Diagram E · Different parameters, almost the same rate",
          caption: "Real profile values from the notebook. Move the slider, or click a point, to fix the onset.",
          node: <ProfileDiagram m={m} />,
          read: (
            <>
              <p>
                Panel 1 is the profile: ΔNLL at each fixed onset. The shaded band is ΔNLL ≤ 4 nats. For 19N, the lowest point is at the window start, s₀ = −6. For 13N, it is inside the window.
              </p>
              <p>
                Panel 2 shows the fitted rate at the selected onset (gold) and at the best onset (dashed). Inside the band, k and θ change much, but the two curves are almost the same. Thus, the data
                cannot separate k, θ and s₀. The peak and the width change much less. This is a problem of <Term k="identifiability">identifiability</Term>.
              </p>
            </>
          ),
        },
        result: [
          <>
            For the raw parameters k and θ, the spread over the wings is {Math.min(...m.profile_comparison.slice(0, 2).flatMap((q) => [q["ratio 19N"], q["ratio 13N"]])).toFixed(1)} to{" "}
            {Math.max(...m.profile_comparison.slice(0, 2).flatMap((q) => [q["ratio 19N"], q["ratio 13N"]])).toFixed(1)} times the ridge. For the peak and the width, it is{" "}
            {Math.min(...m.profile_comparison.slice(2).flatMap((q) => [q["ratio 19N"], q["ratio 13N"]])).toFixed(1)} to{" "}
            {Math.max(...m.profile_comparison.slice(2).flatMap((q) => [q["ratio 19N"], q["ratio 13N"]])).toFixed(1)} times. Thus, the peak and the width are better fixed by the data.
          </>,
          <>
            An onset at the window start is sensitive to the limit of the model. It is not a measured start time of the Sun. The 4-nat band is descriptive. It is not a confidence interval: a usual 95%
            cutoff is approximately 1.92 nats, and fits at a limit do not satisfy its assumptions.
          </>,
        ],
      },
      {
        title: "Compare with the sunspot-area record",
        task: 19,
        purpose: <>Check if the fitted values are physically plausible. Compare them with a different summary of the same wings.</>,
        method: (
          <>
            For each wing, find the <Term k="amplitude">amplitude</Term> A and the time in s of the peak of the 12-month smoothed sunspot area (A ≈ 0.08 to 0.32). Compare A with the event count, and the
            area peak with the fitted rate peak. Calculate a <Term k="pearsonR">correlation r</Term> over the {m.hemicycles} wings.
          </>
        ),
        math: {
          terms: [
            ["s_peak", "Peak of the fitted rate: s₀ + (k − 1) · θ."],
            ["s_area", "Time in s of the peak of the smoothed area of the wing."],
            ["Δ", "The difference between the two peak times, in years."],
          ],
          lines: [<>Δ = s_peak − s_area</>, <>r = correlation over the 18 wings</>],
        },
        fig: {
          src: asset(2, "fig8_identifiability.png"),
          title: "Figure 8 · What the data can fix, and the area record",
          caption: "Top: the onset profiles, and the change of k, θ, peak and width along the 19N profile. Bottom: rate peak against area peak, and event count against amplitude.",
          alt: "Four panels: onset profile likelihoods, parameter changes along the ridge, peak-time comparison, and count against amplitude",
          wide: true,
          read: (
            <>
              <p>Top left: the profiles of step 12, for 19N (red) and 13N (blue). Top right: along the 19N profile, θ and k change much. The width (blue) stays near 1, and the peak changes slowly.</p>
              <p>
                Bottom left: each dot is one wing. The colour is the amplitude A. The solid line is equal times. The dashed line is equal times plus the mean difference. Bottom right: the event count
                against A. The dashed line is a straight-line fit.
              </p>
            </>
          ),
        },
        result: [
          <>
            Event count against area amplitude: r = <strong>{d.rCount.text}</strong>. Rate peak against area peak: r = {d.rPeak.text}. The mean difference is{" "}
            {minus(m.peak_difference_mean_years.toFixed(2))} years, and the SD of the difference is {d.peakDiffSd.text} years. Width against amplitude: r = {minus(d.rWidth.text)}.
          </>,
          <>
            The rate counts groups. The area record also weights each group by its size. Thus, they can agree in general without an exact match. Both come from the <strong>same catalog</strong>, so they
            are not independent measurements.
          </>,
        ],
      },
    ],
  };
}

// The questions from the four discussion cells of the notebook (Sections 2, 5, 6 and 7), with answers
// from REPORT.md and the notebook outputs.
function qaGroups(m: Week2Metrics, d: Derived2): QaGroup[] {
  const r = m.recovery;
  const pc = (q: string) => m.profile_comparison.find((p) => p.quantity === q)!;
  return [
    {
      title: "The two terms, and what they are worth (steps 3 and 4)",
      items: [
        [
          "What does each term of the log-likelihood reward, and what model has the best first term only?",
          <>
            <p>The first term, Σ log λ(sᵢ), rewards a high rate at the times of the events. The integral term charges for the expected number of events in the whole window.</p>
            <p>
              The first term alone has no maximum. The best model for it has an infinitely high rate at each event, or a scale that increases without limit. Step 9 shows this: the scale grows by{" "}
              {m.broken_fit.log10_scale_increase.toFixed(1)} orders of magnitude.
            </p>
          </>,
        ],
        [
          "The integral term is the log-probability of which event?",
          <>
            <p>
              In a <Term k="poisson">Poisson process</Term>, the probability of no event in an interval is exp(−∫λ). Thus, −∫λ over the window is the log-probability of no events in the window.
            </p>
            <p>With the first term, log L says: no events in the window, except the observed events, each at its local rate.</p>
          </>,
        ],
        [
          "What happens to the score if we add five years in which no event can occur?",
          <>
            <p>
              If the rate is zero in those years, the integral term does not change, and log L does not change. But a mean per year is divided by more years. Thus, the NLL per hemicycle-year moves
              toward zero. Diagram A shows this for the 19N fit.
            </p>
            <p>A constant rate puts rate in the new years. Its integral increases, or its fitted rate decreases. Thus, a score is comparable only with the same window. This week, all wings use s = −6 to +11.</p>
          </>,
        ],
        [
          "What can a score per year reward that a score per event cannot? Why is this week's number negative?",
          <>
            <p>
              The Week 1 score was a density over latitude. It did not change with the number of events. The integral term adds the count: at the best scale, the expected count equals the observed count
              (step 6). The division by time only makes wings with different exposure comparable.
            </p>
            <p>
              λ has units of events per year. Near the peak of a wing, λ is more than 100 events per year, so log λ is large and positive. Thus, log L is positive and the NLL is negative. In days, each
              log λ changes by log 365.25. The value depends on the unit, so we always state the unit and the window.
            </p>
          </>,
        ],
      ],
    },
    {
      title: "Verifying a tool, and what verification is worth (steps 7 to 9)",
      items: [
        [
          "What does the fitter do when the integral term is removed?",
          <>
            <p>
              Each log λ(sᵢ) contains log a. Thus, the first term increases with the scale a, and nothing charges for it. The scale increases until the computer cannot represent the numbers. The rise
              parameter k also moves far from its value.
            </p>
            <p>In the notebook, the scale grows by {m.broken_fit.log10_scale_increase.toFixed(1)} orders of magnitude, and the expected count overflows. The stop is a numerical limit, not an optimum.</p>
          </>,
        ],
        [
          "What should “the fitter recovered the parameters” mean in numbers?",
          <>
            <p>
              Each simulated data set is a new random sample. Its count and its times change from one set to the next. Thus, the fitted values scatter, also for a perfect fitter. The tolerance is this
              scatter (the SD), not a number of decimal places.
            </p>
            <p>
              In the notebook, the fitted count has an SD of {r.n.sd.toFixed(2)} events over the {m.recovery_trials} data sets. The largest bias is less than one SD for every quantity.
            </p>
          </>,
        ],
        [
          "Which parameters does the fitter recover well, and which less well?",
          <>
            <p>
              The peak and the width are recovered well: RMSE {d.peakRmseDays.text} days and {d.widthRmseDays.text} days. The raw parameters move more. k has a bias of {minus(r.k.bias.toFixed(2))}, with
              an SD of {r.k.sd.toFixed(2)}. θ has a bias of {sign(r.theta.bias, 3)}.
            </p>
            <p>The true onset is on the limit of its range, so every error in the onset is positive (bias {d.onsetBias.text} years). Step 12 explains why k, θ and s₀ move together.</p>
          </>,
        ],
        [
          "What does a successful recovery show, and what does it not show?",
          <>
            <p>It shows that the code finds a known answer, when the data come from the same family of gamma shapes as the model. This verifies the implementation.</p>
            <p>It does not test the model. The test assumes that the true rate is a gamma shape. Thus, it cannot show that the Sun follows this shape. It is also one scenario only.</p>
          </>,
        ],
        [
          "How do we know that the mesh is fine enough, without an exact answer?",
          <>
            <p>
              Halve the node spacing several times, and watch the change of the integral. For the trapezoid rule, each halving makes the change approximately four times smaller. The measured ratios are{" "}
              {m.mesh_refinement_ratio_last_four.map((v) => v.toFixed(2)).join(", ")}.
            </p>
            <p>This method does not need an exact answer. Thus, it also works from Week 5, where the model has no exact integral.</p>
          </>,
        ],
      ],
    },
    {
      title: "Reading a QQ plot (steps 10 and 11)",
      items: [
        [
          "What does the time-rescaling theorem claim, and why does a correct rate give a rate of one?",
          <>
            <p>If λ is the true rate, the new times Λ(sᵢ) are a Poisson process with rate 1. Thus, the gaps between them are independent and follow Exp(1).</p>
            <p>
              Λ increases quickly where λ is high. Thus, short gaps near the peak become longer. Where λ is low, Λ increases slowly, and long gaps become shorter. A correct rate removes its own variation
              from the data. Diagram C shows this.
            </p>
          </>,
        ],
        [
          "Which departure does the constant rate make, and where in the QQ plot?",
          <>
            <p>
              A constant rate puts the same expected count in the quiet years at the ends of the window as near the peak. But all events occur near the peak. There, the events are close together, so most
              rescaled gaps are too short. In Figure 7, most blue points are below the diagonal.
            </p>
            <p>
              The few gaps in the quiet years are very long. They make the far tail go above the diagonal. The mean rescaled gap for all wings together is {m.pooled_gap_mean["constant + jitter"].toFixed(2)}{" "}
              for the constant rate and {m.pooled_gap_mean["gamma + jitter"].toFixed(2)} for the gamma rate.
            </p>
          </>,
        ],
        [
          "What do shared times and whole-day times do to the test, and which policy do we use?",
          <>
            <p>
              A shared time gives a gap of zero, and Exp(1) gives zero probability to it. Whole-day times put the gaps on a grid, not on a continuous range. Both make the test fail for every model, for a
              reason that is not the model. With ties kept, the median KS distance is {d.ksTies.text}. With jitter, it is {d.ksJitter.text}.
            </p>
            <p>
              The policy is <Term k="jitter">day jitter</Term>. It assumes that the recorded hour gives no information about the time of the first observation inside the day. Jitter would hide a real
              effect if groups really appeared together within one day, for example as one connected event.
            </p>
          </>,
        ],
        [
          "What does a good KS distance not show?",
          <>
            <p>
              It cannot show that emergence is a Poisson process. A statistic can reject a model, but a good value cannot confirm it. Also, the p-values are not calibrated, because the rate is fitted on the
              same data.
            </p>
            <p>
              The test looks at the distribution of the gaps one at a time. It does not see their order. Thus, it cannot see if a short gap is often followed by another short gap. That is a test of
              independence, which this check does not make.
            </p>
          </>,
        ],
      ],
    },
    {
      title: "What varies, and what can the data fix (steps 12 and 13)",
      items: [
        [
          "Which fitted quantities vary much from wing to wing, and which vary little?",
          <>
            <p>
              Over the {m.hemicycles} wings, the peak time has a range of {pc("s_peak").across_hemicycles.toFixed(2)} years. The width has a range of only {pc("width").across_hemicycles.toFixed(2)} years.
              k has a range of {pc("k").across_hemicycles.toFixed(2)}.
            </p>
            <p>A large range for k does not mean that the shape varies much. Much of it is the ridge of step 12, where k changes with almost no change in the fit.</p>
          </>,
        ],
        [
          "A fitted onset is at the limit of its range. What does this mean, and how do we check it?",
          <>
            <p>The likelihood could possibly improve past the limit. Thus, the fitted value can be a result of the limit, not of the data. Until we know, the other parameters cannot be interpreted either.</p>
            <p>The check is the profile likelihood: fix the onset at many values, fit the rest again each time, and look at the change of the NLL. Diagram E shows the two profiles.</p>
          </>,
        ],
        [
          "How can a quantity made from poorly fixed parameters be well fixed?",
          <>
            <p>
              Along the ridge, k, θ and s₀ change together, so that the rate curve stays almost the same. The peak s₀ + (k − 1)·θ and the width √k·θ describe the curve. Thus, they change much less than k and
              θ.
            </p>
            <p>
              For 19N, the spread over the wings is {pc("s_peak")["ratio 19N"].toFixed(1)} times the ridge for the peak, but only {pc("k")["ratio 19N"].toFixed(1)} times for k. “Varies between wings” and
              “poorly fixed in one wing” look the same in a scatter plot. They have opposite meanings for pooling.
            </p>
          </>,
        ],
        [
          "Must the rate peak and the area peak occur at the same time?",
          <>
            <p>
              No. The rate counts new groups. The area record weights each group by its size and its time on the disk. Many small groups and fewer large groups need not peak together. The SD of the
              difference is {d.peakDiffSd.text} years, and r = {d.rPeak.text}.
            </p>
            <p>
              A difference of five years would show an error in the fit or in the clock s. Agreement to within one week would also be surprising, because the two summaries measure different things. Both
              come from the same catalog, so agreement is a plausibility check, not a test.
            </p>
          </>,
        ],
        [
          "What would one shared shape for all wings give, and what would it cost?",
          <>
            <p>A shared shape uses many wings to fix the ridge. Thus, it can fix k, θ and s₀ better than one wing can. It also needs fewer parameters.</p>
            <p>
              But the peak and the width vary between wings more than the ridge allows. A shared shape can force a wrong shape on some wings. The answer needs held-out development cycles. Week 3 tests this.
            </p>
          </>,
        ],
      ],
    },
  ];
}

function Concepts() {
  const cards: { t: string; b: ReactNode }[] = [
    {
      t: "A rate, not a count",
      b: (
        <>
          The <Term k="intensity">rate</Term> λ(s) gives the expected number of new groups per year at each time <Term k="s">s</Term>. Week 1 showed that the rate changes. This week fits it.
        </>
      ),
    },
    {
      t: "Two terms in the score",
      b: (
        <>
          The <Term k="loglik">log-likelihood</Term> rewards a high rate at the events. It charges for the rate everywhere in the window. Thus, it also scores the number of events.
        </>
      ),
    },
    {
      t: "One bump for each wing",
      b: (
        <>
          A <Term k="gamma">gamma-shaped rate</Term> has an onset, one peak and a long tail. Its peak is s₀ + (k−1)θ. Its width is √k·θ.
        </>
      ),
    },
    {
      t: "Test the fitter first",
      b: (
        <>
          Make artificial data from a known rate by <Term k="thinning">thinning</Term>. Fit it. If the fitter does not find the known answer, its results on the Sun have no value.
        </>
      ),
    },
    {
      t: "Rescale time, then check the gaps",
      b: (
        <>
          With <Term k="rescaling">time-rescaling</Term>, a correct rate changes the gaps into <Term k="expOne">Exp(1)</Term>. A <Term k="qq">QQ plot</Term> and the <Term k="ks">KS distance</Term>{" "}
          measure how close they are.
        </>
      ),
    },
    {
      t: "Three cycles stay sealed",
      b: (
        <>
          The <Term k="withheld">withheld cycles</Term> are not used. All scores here are <Term k="inSample">in-sample</Term>: they measure the fit, not a prediction.
        </>
      ),
    },
  ];
  return (
    <div className="grid-3">
      {cards.map((c, i) => (
        <Reveal key={c.t} delay={(i % 3) * 0.06} className="panel">
          <h3 style={{ marginBottom: ".6rem" }}>{c.t}</h3>
          <p style={{ marginBottom: 0 }}>{c.b}</p>
        </Reveal>
      ))}
    </div>
  );
}

function Header() {
  const reduce = useReducedMotion();
  return (
    <section id="question" className="hero week-hero" style={{ paddingBottom: "1rem" }}>
      <div className="wrap">
        <motion.div initial={reduce ? false : { opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6 }}>
          <div className="kicker">
            <span className="label">Week 2 · Phase A · Classical</span>
          </div>
          <h1>
            Fitting the emergence rate <em>in 1D</em>
          </h1>
          <p className="lede" style={{ marginTop: "1.2rem" }}>
            <strong>The question:</strong> can we recover the sunspot-number bell curve as the <Term k="intensity">rate</Term> of a Poisson process?
          </p>
          <p>
            This week fits one smooth rate curve to each wing, with a likelihood on the event times. Then it tests the fitter on artificial data with a known answer, checks each fit by rescaling time,
            and finds which quantities the data can fix.
          </p>
        </motion.div>
      </div>
    </section>
  );
}

function StageSection({ id, label, title, lede, steps, start }: { id: StageId; label: string; title: string; lede: ReactNode; steps: Step[]; start: number }) {
  return (
    <section id={id}>
      <div className="wrap">
        <Reveal className="section-head">
          <span className="label">{label}</span>
          <h2>{title}</h2>
          <p className="lede">{lede}</p>
        </Reveal>
        <Steps steps={steps} start={start} />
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
  const A = stages(m, d);
  const start = stageStarts(STAGE_ORDER, A);
  const sealed = m.withheld_cycles.join(", ");

  return (
    <>
      <Header />

      <section style={{ paddingTop: "1rem", paddingBottom: "2rem" }}>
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

      <SectionRail steps={RAIL} />

      <section id="ideas">
        <div className="wrap">
          <Reveal className="section-head">
            <span className="label">Key concepts</span>
            <h2>Six ideas to know first</h2>
            <p className="lede">The analysis uses six ideas. Each step below refers to them.</p>
          </Reveal>
          <Concepts />
        </div>
      </section>

      <StageSection
        id="data"
        label="Data exploration"
        title="The development set"
        lede={<>Week 1 made the event table. This week first removes three sealed cycles, then looks at the event times that the model must explain.</>}
        steps={A.data}
        start={start.data}
      />
      <StageSection
        id="likelihood"
        label="The likelihood"
        title="A score on the event times"
        lede={<>The score of this week uses <em>when</em> the events occur. The same score trains every model of the program. Only λ changes.</>}
        steps={A.likelihood}
        start={start.likelihood}
      />
      <StageSection
        id="model"
        label="Rate model and fits"
        title="One gamma-shaped rate for each wing"
        lede={<>We choose a shape for λ(s), check the numerical integral, and fit each wing alone.</>}
        steps={A.model}
        start={start.model}
      />
      <StageSection
        id="validate"
        label="Method validation"
        title="Test the fitter, then break it"
        lede={<>A fit gives a confident answer also when it is wrong. Thus, we test the fitter on data with a known answer, and we make two errors on purpose.</>}
        steps={A.validate}
        start={start.validate}
      />
      <StageSection
        id="fit"
        label="Goodness of fit"
        title="Does the fitted rate explain the gaps?"
        lede={<>Time-rescaling gives a test without a bin size or a smoothing width. The policy for shared recorded times changes the answer.</>}
        steps={A.fit}
        start={start.fit}
      />
      <StageSection
        id="identify"
        label="Identifiability"
        title="What the data can fix"
        lede={<>Before we compare the shapes of the wings, we find which quantities the data can fix in one wing. Then we compare the fits with the area record.</>}
        steps={A.identify}
        start={start.identify}
      />

      <section id="analysis">
        <div className="wrap">
          <Reveal className="section-head">
            <span className="label">Interpretation</span>
            <h2>What the fits show, and what they do not show</h2>
          </Reveal>
          <div className="grid-2">
            <Reveal className="panel">
              <h3 style={{ marginBottom: "1rem" }}>The results show</h3>
              <ul className="checklist">
                <li>One gamma-shaped rate for each wing fits better than a constant rate: {d.nllGain.text} nats per hemicycle-year, in sample.</li>
                <li>
                  On data from the 19N rate, the fitter finds the peak to {d.peakRmseDays.text} days and the width to {d.widthRmseDays.text} days (RMSE, {m.recovery_trials} trials).
                </li>
                <li>With day jitter, the gamma rate brings the rescaled gaps near Exp(1): median KS {d.ksJitter.text}, against {d.ksConstant.text} for a constant rate.</li>
                <li>The data fix the peak and the width better than the raw parameters k, θ and s₀.</li>
                <li>The event count has a strong correlation with the area amplitude (r = {d.rCount.text}).</li>
                <li>Without the integral term, or with the wrong window, the fit fails. The second failure gives no warning.</li>
              </ul>
            </Reveal>
            <Reveal className="panel" delay={0.08}>
              <h3 style={{ marginBottom: "1rem" }}>The results do not show</h3>
              <ul className="checklist no">
                <li>How well the model predicts a new cycle. No cycle was held out, and cycles {sealed} stay sealed.</li>
                <li>That the events are independent. A check of each gap alone cannot show independence.</li>
                <li>That the fitter is unbiased, or that the fit is unique. The known-answer test is one scenario, with the onset on the limit.</li>
                <li>That the onset is a measured start time of the Sun. In {m.onset_at_lower_bound_count} wings, it is at the limit of the model.</li>
                <li>That the gamma shape is the physical shape of a wing, or that the area record confirms it. Both come from the same catalog.</li>
                <li>A formal pass of the KS test. The p-values are not calibrated after the fit and the jitter.</li>
              </ul>
            </Reveal>
          </div>
        </div>
      </section>

      <section id="questions">
        <div className="wrap">
          <Reveal className="section-head">
            <span className="label">Questions and answers</span>
            <h2>The questions before each analysis</h2>
            <p className="lede">A careful reader asks these questions about each analysis. Each answer uses the results on this page.</p>
          </Reveal>
          <QaList groups={qaGroups(m, d)} />
        </div>
      </section>

      <section id="limits">
        <div className="wrap">
          <Reveal className="section-head">
            <span className="label">Limitations</span>
            <h2>Assumptions and limits</h2>
            <p className="lede">The assumptions in this analysis, and where they may not be correct.</p>
          </Reveal>
          <LimitsGrid
            items={[
              [
                "The onset limit comes from the assignment",
                `A general point-process model allows an onset before the window. The assignment does not allow it, and ${m.onset_at_lower_bound_count} of ${m.hemicycles} fits are at that limit.`,
              ],
              ["Day jitter is an assumption", "Jitter puts each event at a uniform random time inside its recorded day. This is an explicit assumption about the observation times."],
              [
                "The mesh is coarser than one day",
                "The 4001 nodes are 1.55 days apart. On 8001 nodes, the fitted rates change the NLL by at most 7.5e-07 nats and the KS distance by at most 3.54e-05. The fits keep 4001 nodes.",
              ],
              ["First observation is not emergence", "A first observation can be some days after the true emergence. This is most important at short timescales."],
              [
                "Exposure is assumed complete",
                "The catalog does not record the days without observations. For cycles 12–23, the mean coverage is approximately 0.99. Thus, each rate is approximately 1% low. Do not use this assumption for other catalogs.",
              ],
              [
                "Tie rule for duplicate records",
                "A stable time sort keeps the first catalog row among equal times, as in Week 1. It is reproducible. It does not solve conflicting duplicate records.",
              ],
            ]}
          />
        </div>
      </section>
    </>
  );
}
