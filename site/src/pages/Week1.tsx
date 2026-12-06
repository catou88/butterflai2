import { Sketch } from "../components/Sketch";
import { useState, type ReactNode } from "react";
import { motion, useReducedMotion } from "motion/react";
import { DataSnapshot, GroupTrackExample } from "../components/DataSnapshot";
import { FanoChart } from "../components/FanoChart";
import { AmplitudeDiagram, ClockDiagram, NllDiagram } from "../components/Week1Diagrams";
import { IDEA_ACCENT, IdeasFigure, type Idea } from "../components/IdeasFigure";
import { Figure, type FigureInfo } from "../components/Figure";
import { Reveal } from "../components/Reveal";
import { SectionRail, type RailStep } from "../components/SectionRail";
import { Stat } from "../components/Stat";
import { Term } from "../components/Term";
import { LINKS } from "../content/program";
import { derived, PEAK_AREA_GROUPS, type DerivedValues } from "../data/derived";
import { asset, fmt, useMetrics } from "../data/load";
import type { Week1Metrics } from "../data/week1";

// Numbers on this page come from metrics.json at run time, formatted once in data/derived.ts.
// A few counts exist only in REPORT.md (for example the 522–1,590 range); `npm run check` audits those.


// The page follows the usual stages of a data analysis (after CRISP-DM: understand the problem, understand
// the data, prepare it, model, evaluate), in the order of the Week 1 notebook. The side timeline lists them.
const RAIL: RailStep[] = [
  { id: "question", label: "Understanding the problem" },
  { id: "ideas", label: "Key concepts" },
  { id: "data", label: "Data exploration" },
  { id: "baseline", label: "Baseline model" },
  { id: "prep", label: "Data preparation" },
  { id: "explore", label: "Exploratory analysis" },
  { id: "validate", label: "Method validation" },
  { id: "results", label: "Results" },
  { id: "analysis", label: "Interpretation" },
  { id: "limits", label: "Limitations" },
];

// A formula. `terms` explains each symbol and comes first; each line uses only symbols defined above it.
interface EqSpec {
  lines: ReactNode[];
  terms: [ReactNode, ReactNode][];
}

interface Fig extends FigureInfo {
  read: ReactNode;
}

// A diagram drawn on the page (not a notebook figure), with the same caption and reading guide.
interface Diagram {
  title: string;
  caption: string;
  node: ReactNode;
  read: ReactNode;
}

function DiagramBox({ d }: { d: Diagram }) {
  return (
    <Reveal className="rfig wide">
      <figure className="diag-fig">
        {d.node}
        <figcaption>
          <b>{d.title}</b>
          {d.caption}
        </figcaption>
      </figure>
      <div className="rfig-read">
        <h4>How to read it</h4>
        {d.read}
      </div>
    </Reveal>
  );
}

// One step of the analysis. The purpose, the method and the formula are reading text on the page. Only
// the figure (or chart) sits in a glass box. The result closes the step.
interface Step {
  title: string;
  task?: number;
  purpose: ReactNode;
  method: ReactNode;
  math?: EqSpec;
  fig?: Fig;
  diagram?: Diagram;
  chart?: ReactNode;
  result: ReactNode[];
}

// One labelled row of a step. All rows share one label column, so the text of every row starts at the
// same edge.
function Row({ k, children }: { k: string; children: ReactNode }) {
  return (
    <div className="astep-row">
      <span className="astep-k">{k}</span>
      <div className="astep-v">{children}</div>
    </div>
  );
}

function FigureBox({ fig }: { fig: Fig }) {
  return (
    <Reveal className={`rfig${fig.wide ? " wide" : ""}`}>
      <Figure fig={fig} />
      <div className="rfig-read">
        <h4>How to read it</h4>
        {fig.read}
      </div>
    </Reveal>
  );
}

function AnalysisStep({ s, n }: { s: Step; n: number }) {
  return (
    <article className="astep">
      <Reveal className="astep-head">
        <span className="astep-n" aria-hidden="true">{String(n).padStart(2, "0")}</span>
        <div>
          <h3>
            <span className="sr-only">Step {n}: </span>
            {s.title}
          </h3>
          {s.task && <span className="astep-task">Notebook task {s.task}</span>}
        </div>
      </Reveal>
      <Reveal className="astep-body">
        <Row k="Purpose">
          <p>{s.purpose}</p>
        </Row>
        <Row k="Method">
          <p>{s.method}</p>
        </Row>
        {s.math && (
          <Row k="Variables">
            <dl className="eq-terms">
              {s.math.terms.map(([sym, mean], i) => (
                <div key={i}>
                  <dt>{sym}</dt>
                  <dd>{mean}</dd>
                </div>
              ))}
            </dl>
          </Row>
        )}
        {s.math && (
          <Row k="Formula">
            <div className="eq" role="math">
              {s.math.lines.map((l, i) => (
                <div key={i}>{l}</div>
              ))}
            </div>
          </Row>
        )}
      </Reveal>
      {s.diagram && <DiagramBox d={s.diagram} />}
      {s.chart}
      {s.fig && <FigureBox fig={s.fig} />}
      <Reveal className="astep-result">
        <span className="astep-k">Result</span>
        {s.result.map((r, i) => (
          <p key={i}>{r}</p>
        ))}
      </Reveal>
    </article>
  );
}

// The steps of the analysis, grouped by stage, in the order a reader meets them.
type StageId = "data" | "baseline" | "prep" | "explore" | "validate" | "results";

function stages(m: Week1Metrics, d: DerivedValues, chart: ReactNode): Record<StageId, Step[]> {
  return {
    data: [
      {
        title: "Plot the butterfly diagram",
        purpose: <>See where and when sunspot groups appear, before we build a model. This plot is the standard summary of the solar cycle.</>,
        method: (
          <>
            Give each group one position: its latitude on the day of its largest area. On that day the group is large and easy to measure, and it is usually near the
            centre of the disk. Plot one point for each group: latitude against calendar year.
          </>
        ),
        math: {
          lines: [<>tᵢ = day of the largest area of group i</>, <>point of group i = (tᵢ, λᵢ)</>],
          terms: [
            ["tᵢ", "Calendar time of the observation, in years."],
            ["λᵢ", "Heliographic latitude on that day, in degrees. North is positive."],
          ],
        },
        fig: {
          src: asset(1, "fig1_butterfly.png"),
          title: "Figure 1 · The butterfly diagram",
          caption: "Cycles 12–23, one dot per group at peak area (22,089 groups).",
          alt: "Butterfly diagram: sunspot latitude against year for cycles 12–23, coloured by cycle",
          wide: true,
          read: (
            <>
              <p>Each dot is one group, at the day of its largest area. The vertical axis is latitude. Each colour is one cycle.</p>
              <p>Each wing starts near ±30° and moves toward the equator. The upper half of the plot is the north, and the lower half is the south.</p>
            </>
          ),
        },
        result: [
          <>
            The wings of two cycles overlap in time. One cycle ends near the equator while the next cycle starts at high latitude. Thus, calendar time is not a good clock
            for one wing. Each wing needs its own clock.
          </>,
        ],
      },
    ],
    baseline: [
      {
        title: "Give each wing its own clock",
        purpose: <>Compare all wings on one time axis. Calendar time cannot do this, because the wings overlap.</>,
        method: (
          <>
            Treat the north half and the south half of each cycle as two separate wings. Each wing is one <Term k="hemicycle">hemispheric cycle</Term> (hemicycle). For each wing, find the time t₀ at which
            its mean latitude crossed 15°. Measure time from that point. The clock shifts, but it does not stretch. Thus, a long wing stays long.
          </>
        ),
        math: {
          lines: [<>s = t − t₀(cycle, hemisphere)</>],
          terms: [
            ["t", "Calendar time, in years."],
            ["t₀", "Time at which the mean latitude of this wing crossed 15°. One value for each wing."],
            ["s", "Years since that crossing. Negative before the crossing. Never a fraction of the cycle length."],
          ],
        },
        diagram: {
          title: "Diagram A · One clock per wing",
          caption: "Schematic of two wings. Use the buttons to change the time axis.",
          node: <ClockDiagram />,
          read: (
            <>
              <p>Each line is the mean latitude of one wing. The dot is the point where the line crosses 15°. On calendar time, the two wings overlap, and each dot is at a different time t₀.</p>
              <p>On the wing clock s, each wing moves left by its own t₀. Thus, both dots are at s = 0. The bars below the axis show the length of each wing. The bars move, but they do not change length.</p>
            </>
          ),
        },
        result: [
          <>
            24 wings (cycles 12–23, north and south), each with its own clock <Term k="s">s</Term>. These wings are the <Term k="replication">units of replication</Term> for the whole program.
          </>,
          <>t₀ comes from the data. Thus, it can cause <Term k="leakage">leakage</Term> between training and test data. From Week 3, each validation fold calculates t₀ again from its training data only.</>,
        ],
      },
      {
        title: "Measure the strength of each wing",
        purpose: <>A strong cycle starts at higher latitude and spreads wider than a weak cycle. The 1.0 model uses one number for the strength of a wing: the <Term k="amplitude">amplitude</Term> A.</>,
        method: (
          <>
            The catalog gives sunspot area in <Term k="msh">MSH</Term>: millionths of the area of one solar hemisphere. For one hemisphere, add the area of each group at
            its largest area. <Term k="smoothing">Smooth</Term> the total over 12 months and find the peak. Then divide the peak by the reference area{" "}
            <Term k="aRef">A_REF</Term> = 1000 MSH. ButterflAI 1.0 fitted its rules on this scale. Thus, A must use the same scale.
          </>
        ),
        math: {
          lines: [<>A_REF = 1000 MSH</>, <>a(t) = Σ peak area of each group</>, <>A = max over t of smooth₁₂ₘ(a(t)) / A_REF</>],
          terms: [
            ["A_REF", <>Reference area: 1000 MSH. 1 MSH is one millionth of the area of one solar hemisphere. Thus, 1000 MSH is one thousandth of a hemisphere.</>],
            ["a(t)", <>Total corrected area at time t in one hemisphere, in <Term k="msh">MSH</Term>. Each group is counted once, at its largest area.</>],
            ["smooth₁₂ₘ", <><Term k="smoothing">Running mean</Term> over 12 months.</>],
            ["A", <><Term k="amplitude">Amplitude</Term> of the wing. It has no unit, because it is an area divided by an area.</>],
          ],
        },
        diagram: {
          title: "Diagram B · From total area to amplitude",
          caption: "Schematic of a weak wing and a strong wing. Use the buttons to change the rows that are added.",
          node: <AmplitudeDiagram />,
          read: (
            <>
              <p>The thin line is the total area a(t) of all groups in the hemisphere. It changes much from day to day. The thick line is the same total after a 12-month running mean.</p>
              <p>The dot is the peak of the thick line. The peak divided by A_REF gives A. The left axis shows this value of A. Select “Every daily row” to see the error: each group is added on many days, and the peak becomes approximately five times too large. The dashed lines show the correct curves on the same scale.</p>
            </>
          ),
        },
        result: [
          <>Real wings have A ≈ 0.08 to 0.32.</>,
          <>
            Two errors are easy to make. If you use every daily row, A becomes approximately five times too large, because a mean group is observed on five days. If you
            use raw MSH, the <Term k="cap">cap</Term> μ₀(A) of the model moves above every mean latitude, and the <Term k="hardGate">gate</Term> never closes.
          </>,
        ],
      },
      {
        title: "Draw the 1.0 model on the data",
        purpose: <>See what the old model predicts and where it fails, before we change it.</>,
        method: (
          <>
            At each time s, ButterflAI 1.0 gives a <Term k="normal">normal distribution</Term> for the latitude. The mean μ(s) decreases toward the equator in the same
            way for all wings. The width σ depends on μ and on A. A <Term k="hardGate">hard gate</Term> gives a probability of zero while μ(s) is above the{" "}
            <Term k="cap">cap</Term> μ₀(A). Draw the model on three wings.
          </>
        ),
        math: {
          lines: [
            <>μ(s) = a · exp(−s / b)</>,
            <>μ₀(A) = a₀ · A + b₀</>,
            <>p(|λ| | A, s) = N(|λ|; μ(s), σ(μ(s), A)),  if μ(s) ≤ μ₀(A)</>,
            <>p(|λ| | A, s) = 0,  if μ(s) {">"} μ₀(A)</>,
          ],
          terms: [
            ["a, b, a₀, b₀", "Global constants. ButterflAI 1.0 fitted them once, for all wings."],
            ["μ(s)", "Mean latitude of the wing at time s, in degrees. One curve for all wings."],
            ["μ₀(A)", <><Term k="cap">Cap latitude</Term> of the <Term k="hardGate">gate</Term>. A stronger wing has a higher cap.</>],
            ["σ(μ, A)", "Width, in degrees. Two straight lines in μ. The slope of the poleward line depends on A."],
            ["|λ|", "Unsigned latitude, in degrees. The model is the same for north and south."],
            ["N(x; μ, σ)", <><Term k="normal">Normal</Term> density with mean μ and standard deviation σ.</>],
            ["p(|λ| | A, s)", <><Term k="density">Probability density</Term> of the latitude, for a wing of amplitude A at time s.</>],
          ],
        },
        fig: {
          src: asset(1, "fig2_legacy_model.png"),
          title: "Figure 2 · The 1.0 model on three wings",
          caption: "",
          alt: "Three panels of latitude against s with the ButterflAI 1.0 mean curve and a gate-shut region",
          wide: true,
          read: (
            <>
              <p>The red line is the mean latitude that the model predicts. The pink band shows the spread of the model. The grey dots are the real groups.</p>
              <p>In the shaded strip on the left, the gate is closed and the model gives a probability of zero.</p>
            </>
          ),
        },
        result: [
          <>Real groups occur in the shaded strip. There, the <Term k="hardGate">hard gate</Term> is closed, and the model says that no group can appear.</>,
          <>
            The distribution is normalized at each s. Thus, the model tells us <em>where</em> a group appears, but not <em>how many</em> groups appear. ButterflAI 2.0
            adds the missing part.
          </>,
        ],
      },
      {
        title: "Score the model with the negative log-likelihood",
        task: 1,
        purpose: <>Give the old model a number, so that a new model can be compared with it. A probability model is fitted with this rule. Thus, the score and the fit agree.</>,
        method: (
          <>
            Calculate the <Term k="nll">negative log-likelihood</Term> (NLL) of the 1.0 model at the latitude of each group at peak area. Do not remove the events that the model calls impossible. A score
            without the worst events is not a fair score. Thus, we give the full score and the partial score.
          </>
        ),
        math: {
          lines: [<>NLL = −(1/n) · Σᵢ log p(|λᵢ| | Aᵢ, sᵢ)</>],
          terms: [
            ["n", "Number of events."],
            ["p(|λᵢ| | Aᵢ, sᵢ)", <><Term k="density">Density</Term> that the 1.0 model gives to event i, at its latitude, amplitude and time.</>],
            ["log", <>Natural logarithm. Thus, the unit is <Term k="nats">nats</Term> per event. Lower is better.</>],
            ["p = 0", "One impossible event gives −log 0 = ∞. Thus, the NLL can be infinite."],
          ],
        },
        diagram: {
          title: "Diagram C · The cost of each event",
          caption: "Schematic. Click a slice in panel 1. Drag the event along the curve in panel 2.",
          node: <NllDiagram />,
          read: (
            <>
              <p>
                Panel 1 is the 1.0 model from step 4. The orange line is the mean μ(s), and the band is μ ± σ. The small dots are groups. Each vertical line is a slice at one
                time s. At each time, the model is a normal distribution of latitude. The gold curve on each slice shows it, turned on its side. Later in the wing, the curve
                moves toward the equator and becomes narrower. Click a slice to select it.
              </p>
              <p>
                Panel 2 shows the selected curve, upright. This curve is the density p. The large gold dot is one event. The dashed line joins it to the same event on the
                curve in panel 1. Drag the dot along the curve. Where the curve is high, p is large and the cost −log p is small. In the tail, the cost is large. The NLL is
                the mean cost over all real groups.
              </p>
              <p>
                Select the slice in the blue strip. There, the gate is closed, and p = 0 at every latitude. The red dots are real groups in this strip. Each has the cost −log 0
                = ∞. Thus, the full NLL is infinite.
              </p>
            </>
          ),
        },
        result: [
          <>
            <strong>{m.legacy_impossible_events} of {fmt.int(PEAK_AREA_GROUPS)}</strong> groups ({d.impossiblePct.text}%) are where the gate of the model is closed. Thus,
            the full NLL is <strong>infinite</strong>.
          </>,
          <>
            The mean for the finite events only is <strong>{m.legacy_finite_nll.toFixed(4)} nats/event</strong>. This value is not the score of the full model, and we
            always state this when we quote it.
          </>,
        ],
      },
      {
        title: "Score the model with the Earth Mover's Distance",
        task: 2,
        purpose: <>The NLL can be infinite, and it can hide where the model is wrong. A second score that is always finite shows different errors.</>,
        method: (
          <>
            Calculate the <Term k="emd">Earth Mover's Distance</Term> (EMD) between the observed latitudes and samples from the model, in windows of 1 year of <Term k="s">s</Term>. The EMD is the area
            between the two <Term k="cdf">cumulative distributions</Term>. It does not use the gate.
          </>
        ),
        math: {
          lines: [<>EMD = ∫ |F_obs(x) − F_model(x)| dx</>],
          terms: [
            ["F_obs, F_model", "Cumulative distribution of |λ|: observed, and sampled from the model."],
            ["x", "Latitude, in degrees. Thus, the unit of the EMD is degrees. Lower is better."],
          ],
        },
        fig: {
          src: asset(1, "fig3_metrics_by_window.png"),
          title: "Figure 3 · One model, two scores",
          caption: "",
          alt: "Two line charts: NLL and Earth Mover's Distance against window centre in s",
          read: (
            <>
              <p>Left: the NLL, for the finite events only. Right: the EMD, in degrees. Both are calculated in windows of 1 year of s.</p>
              <p>Compare where each score is highest.</p>
            </>
          ),
        },
        result: [
          <>Each score measures a different property of the model. Thus, we report both and do not use one score alone.</>,
          <>Twenty repetitions with different seeds show the <Term k="monteCarlo">Monte Carlo variation</Term> of the EMD. They are not confidence intervals for the Sun.</>,
        ],
      },
    ],
    prep: [
      {
        title: "Make one event for each group",
        task: 3,
        purpose: (
          <>A <Term k="pointProcess">point process</Term> needs one event time for each group. The catalog has many rows for each group, one for each day that an observer saw it.</>
        ),
        method: (
          <>
            Keep the <Term k="firstObs">first observation</Term> of each group. The row with the peak area gives a good position, but a bad time: a group reaches its largest area
            some days after it is first seen, and large groups take longer. Thus, peak-area times would make large groups late.
          </>
        ),
        result: [<>One event for each group. The example below follows one group from its rows to its event.</>],
      },
      {
        title: "Select the analysis set",
        task: 4,
        purpose: <>Compare like with like. The number of small groups that were recorded depends on the observatory and the period.</>,
        method: (
          <>
            Keep cycles 12–23 and groups larger than 30 <Term k="msh" />. Apply the size cut to the largest area of each group. Give each event the clock{" "}
            <Term k="s">s</Term> of its wing.
          </>
        ),
        result: [
          <>
            <strong>{fmt.int(m.events)} groups</strong> in <strong>{m.hemicycles} hemicycles</strong>, over {m.hemicycle_years.toFixed(2)}{" "}
            <Term k="hemicycleYear">hemicycle-years</Term>. Mean: <strong>{m.mean_events_per_hemicycle_year.toFixed(2)}</strong> first appearances per hemicycle-year.
          </>,
        ],
      },
    ],
    explore: [
      {
        title: "Draw the counting staircases",
        task: 5,
        purpose: <>See the long-term behaviour: how fast new groups appear through each wing.</>,
        method: (
          <>
            Plot the <Term k="countingProcess">counting process</Term> N(s) of each wing: the number of events up to time s. It is a staircase that steps up by one at each event. Its slope is
            the local emergence rate.
          </>
        ),
        math: {
          lines: [<>N(s) = number of events i with sᵢ ≤ s</>, <>rate(s) ≈ ΔN / Δs</>],
          terms: [
            ["sᵢ", "Time of event i on the clock of its wing, in years."],
            ["ΔN / Δs", "Steps per year over a short interval: the slope."],
          ],
        },
        fig: {
          src: asset(1, "fig4_staircases.png"),
          title: "Figure 4 · Counting staircases",
          caption: "",
          alt: "Cumulative count staircases for each hemispheric cycle, north and south panels",
          read: (
            <>
              <p>Each line is one wing. A steep part shows many new groups in a short time.</p>
              <p>The lines start and stop at different values of s, because each wing has its own observed span.</p>
            </>
          ),
        },
        result: [<>Each wing has between 522 and 1,590 groups. All wings are shallow before s = 0, steep near s = 0 to 2, and then flat. The shape changes less than the height.</>],
      },
      {
        title: "Measure the gaps between events",
        task: 6,
        purpose: <>See the short-term behaviour, and find properties of the catalog that can change later results.</>,
        method: (
          <>
            Calculate each <Term k="gap">gap</Term> between two consecutive events in one wing. Do not calculate a gap between two wings. This is the same data as the staircase,
            differenced instead of summed.
          </>
        ),
        math: {
          lines: [<>gᵢ = sᵢ₊₁ − sᵢ</>],
          terms: [
            ["sᵢ, sᵢ₊₁", "Times of two consecutive events in one wing, sorted."],
            ["gᵢ", "Gap, in days. A gap of zero means that two groups have the same recorded time."],
          ],
        },
        fig: {
          src: asset(1, "fig5_gaps.png"),
          title: "Figure 5 · Gaps between first observations",
          caption: "",
          alt: "Histogram of inter-arrival times between first observations",
          read: (
            <>
              <p>The left panel shows the short gaps, in days. The right panel shows all gaps that are not zero, on a log scale.</p>
              <p>The gaps are whole days, because the catalog records one observation for each observatory on each day.</p>
            </>
          ),
        },
        result: [
          <>
            {fmt.int(m.gaps)} gaps: median 2.01 days, mean 4.19 days. <strong>{fmt.int(m.tied_gaps)} gaps ({fmt.pct(m.tied_gap_fraction)}) are exactly zero</strong>,
            because two groups have the same recorded time.
          </>,
          <>This is a property of the catalog, not of the Sun. Thus, we do not use structure that is shorter than one day.</>,
        ],
      },
    ],
    validate: [
      {
        title: "Write the Fano factor estimator",
        task: 7,
        purpose: (
          <>
            Test the question directly. For a <Term k="poisson">Poisson process</Term>, the variance of the counts equals their mean at every window width. Thus, the ratio of the two is 1.
          </>
        ),
        method: (
          <>
            Cut each wing into K equal windows of width Δ and count the events in each window. Divide the <Term k="variance">variance</Term> of the counts by their mean:
            this is the{" "}
            <Term k="fano">Fano factor</Term> F(Δ). Two errors give wrong values at wide windows: a last partial window, and a variance that divides by K instead of K−1. Our <Term k="estimator">estimator</Term> prevents both.
          </>
        ),
        math: {
          lines: [<>Mean(n) = (1/K) · Σₖ nₖ</>, <>Var(n) = (1/(K−1)) · Σₖ (nₖ − Mean(n))²</>, <>F(Δ) = Var(n) / Mean(n)</>],
          terms: [
            ["Δ", "Window width, in days."],
            ["K", "Number of full windows. A division by K, not K−1, makes F too low by (K−1)/K."],
            ["nₖ", "Number of events in window k."],
            ["F(Δ)", <>Fano factor at width Δ. F = 1 for a Poisson process. F {">"} 1 is <Term k="overdispersion">overdispersion</Term>. F &lt; 1: the counts vary less.</>],
          ],
        },
        result: [<>Test counts that we made by hand check empty windows, window edges, short intervals and the variance formula.</>],
      },
      {
        title: "Check the estimator on artificial data",
        task: 8,
        purpose: <>If the estimator does not give the known answer on artificial data, its results for the Sun are not correct.</>,
        method: <>Simulate a constant-rate Poisson process: 20 runs of 24 wings, with the rate and the spans of the data. Calculate F(Δ) for each run.</>,
        fig: {
          src: asset(1, "fig6_poisson_check.png"),
          title: "Figure 6 · The ruler check",
          caption: "",
          alt: "Fano factor of simulated homogeneous Poisson data, close to 1 at all window widths",
          read: (
            <>
              <p>The black line is the mean F of the simulations. The dashed line is F = 1. The grey band shows the spread of the runs.</p>
              <p>The black line stays near 1 at all widths.</p>
            </>
          ),
        },
        result: [
          <>
            Mean F is between <strong>{d.poissonMin.text}</strong> and <strong>{d.poissonMax.text}</strong> at all widths. Thus, the check passes for this configuration.
            It is not a general proof.
          </>,
        ],
      },
    ],
    results: [
      {
        title: "Compare the Sun with a changing-rate null",
        task: 9,
        purpose: (
          <>
            A rate that changes through the wing also makes F large, without clustering. Thus, F alone cannot answer the question. We need a <Term k="nullModel">null model</Term> with
            the same slow rate as the Sun, but no memory.
          </>
        ),
        method: (
          <>
            <Term k="smoothing">Smooth</Term> the daily counts of each wing over W days to get a rate. Make new Poisson counts from that rate. Use two widths, 365 days and 91 days. Compare F(Δ) of
            the Sun with F(Δ) of each null.
          </>
        ),
        math: {
          lines: [<>r̂(d) = (1/W) · Σ counts in the W days around day d</>, <>n*(d) ~ Poisson(r̂(d))</>, <>R(Δ) = F_Sun(Δ) / F_null(Δ)</>],
          terms: [
            ["d", "One day of the wing."],
            ["W", "Smoothing width: 365 days (1-year null) or 91 days (3-month null)."],
            ["r̂(d)", "Estimated rate on day d, in events per day."],
            ["n*(d)", "New simulated count for day d."],
            ["F_Sun, F_null", "Fano factor of the Sun, and of the null, at width Δ."],
            ["R(Δ)", "R = 1: the Sun is like the null at width Δ. R > 1: the Sun varies more."],
          ],
        },
        chart,
        fig: {
          src: asset(1, "fig7_fano_vs_nulls.png"),
          title: "Figure 7 · The Sun against two nulls",
          caption: "",
          alt: "Four panels comparing the Sun's Fano factor with the 1-year and 3-month null models, north and south",
          wide: true,
          read: (
            <>
              <p>Left: F(Δ) for the Sun and for the two null models. Right: the ratio of the Sun to each null, with the 95% band of the null.</p>
              <p>Where the ratio is in the band, the Sun is consistent with the null. The interactive chart above shows the same values.</p>
            </>
          ),
        },
        result: [
          <>
            <strong>At 1 day</strong>, F is {d.f1N.text} (north) and {d.f1S.text} (south). That is {d.ex1yN.text}% / {d.ex1yS.text}% above the 1-year null, and{" "}
            {d.ex3mN.text}% / {d.ex3mS.text}% above the 3-month null.
          </>,
          <>
            <strong>At 27 days</strong> (approximately one solar rotation), the ratio to the 1-year null is {d.r27_1yN.text} / {d.r27_1yS.text}. The ratio to the 3-month
            null is {d.r27_3mN.text} / {d.r27_3mS.text}. The sign of the difference depends on the null.
          </>,
        ],
      },
    ],
  };
}

const STAGE_ORDER: StageId[] = ["data", "baseline", "prep", "explore", "validate", "results"];

// Step numbers run through the whole page, so the reader can follow the sequence.
function Stage({ id, all }: { id: StageId; all: Record<StageId, Step[]> }) {
  let n = 0;
  for (const k of STAGE_ORDER) {
    if (k === id) break;
    n += all[k].length;
  }
  return (
    <div className="asteps">
      {all[id].map((s, i) => (
        <AnalysisStep key={s.title} s={s} n={n + i + 1} />
      ))}
    </div>
  );
}

// The four ideas: a picture that shows them, and the cards that state them. Hovering a card or a callout
// highlights the matching part of the picture.
function Concepts() {
  const [focus, setFocus] = useState<Idea | null>(null);
  const cards: { t: string; b: ReactNode }[] = [
    {
      t: "An event, not a value",
      b: (
        <>Each <Term k="sunspot">sunspot group</Term> gives one event: the first day that an observer saw it. A <Term k="pointProcess">point process</Term> is a list of these event times.</>
      ),
    },
    {
      t: "One clock per wing",
      b: (
        <>The north half and the south half of each cycle are separate units. Each <Term k="hemicycle">hemicycle</Term> has its own clock <Term k="s">s</Term>, in years since the wing crossed 15°.</>
      ),
    },
    {
      t: "A changing rate also inflates F",
      b: (
        <>A rate that changes makes F large at wide windows, also without clustering. Thus, we compare the Sun with a <Term k="nullModel">null model</Term> that has the same slow rate.</>
      ),
    },
    {
      t: "Variance over mean",
      b: (
        <>The <Term k="fano">Fano factor</Term> F is the variance of the counts divided by their mean. For a constant-rate Poisson process, F ≈ 1. F above 1 is <Term k="overdispersion">overdispersion</Term>.</>
      ),
    },
  ];
  return (
    <>
      <IdeasFigure focus={focus} setFocus={setFocus} />
      <div className="takeaways-head">
        <h3>Main takeaways</h3>
      </div>
      <div className="takeaways">
        {cards.map((c, i) => (
          <Reveal key={c.t} delay={i * 0.06} className="panel">
            <div
              className={`idea-card${focus === i ? " on" : ""}`}
              onMouseEnter={() => setFocus(i as Idea)}
              onMouseLeave={() => setFocus(null)}
              onFocus={() => setFocus(i as Idea)}
              onBlur={() => setFocus(null)}
            >
              <h3 style={{ marginBottom: ".6rem" }}>
                <span className="idea-n" style={{ background: IDEA_ACCENT[i] }}>{i + 1}</span>
                {c.t}
              </h3>
              <p style={{ marginBottom: 0 }}>{c.b}</p>
            </div>
          </Reveal>
        ))}
      </div>
    </>
  );
}

function Header() {
  const reduce = useReducedMotion();
  return (
    <section id="question" className="hero week-hero" style={{ paddingBottom: "1rem" }}>
      <div className="wrap">
        <motion.div initial={reduce ? false : { opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6 }}>
          <div className="kicker">
            <span className="label">Week 1 · Phase A · Classical</span>
          </div>
          <h1 className="one-line">The butterfly as a <em>counting process</em></h1>
          <p className="lede" style={{ marginTop: "1.2rem" }}>
            <strong>The question:</strong> is sunspot emergence consistent with a memoryless (<Term k="poisson">Poisson</Term>) process? At which timescales?
          </p>
          <p>
            This week makes a list of event times from the catalog. Then it measures the variation of the counts in windows from 1 day to 730 days. It compares the result with artificial data.
          </p>
        </motion.div>
      </div>
    </section>
  );
}

export function Week1() {
  const state = useMetrics<Week1Metrics>(1);

  if (state.status === "loading") return <div className="wrap loading">Loading Week 1 results…</div>;
  if (state.status === "error")
    return (
      <div className="wrap loading">
        Could not load metrics.json ({state.message}). Run <code>npm run extract</code> in site/.
      </div>
    );

  const m = state.metrics;
  const d = derived(m);
  const lastDelta = m.delta_days[m.delta_days.length - 1];
  const chart = (
    <Reveal className="panel astep-chart">
      <p className="astep-chart-note">
        Move the pointer over the chart to see the values. Use the buttons to change the hemisphere, or to show the ratio of the Sun to each null. Δ is in days. F has no
        unit.
      </p>
      <FanoChart m={m} />
    </Reveal>
  );
  const A = stages(m, d, chart);

  return (
    <>
      <Header />

      <section style={{ paddingTop: "1rem" }}>
        <div className="wrap">
          <Reveal>
            <div className="stats">
              <Stat value={m.events} format={(v) => fmt.int(Math.round(v))} label="Sunspot groups in the event table" />
              <Stat value={m.hemicycles} format={(v) => String(Math.round(v))} label="Hemispheric cycles (cycles 12–23, north and south)" />
              <Stat value={m.mean_events_per_hemicycle_year} format={(v) => v.toFixed(2)} label="First appearances per hemicycle-year" />
              <Stat value={d.f1N.value} format={(v) => v.toFixed(3)} label={`Fano factor at 1 day, north (south: ${d.f1S.text})`} hot />
              <Stat value={d.fLastN.value} format={(v) => v.toFixed(2)} label={`Fano factor at ${lastDelta} days, north (south: ${d.fLastS.text})`} hot />
            </div>
          </Reveal>
        </div>
      </section>

      <SectionRail steps={RAIL} />

      <section id="ideas">
        <div className="wrap">
          <Reveal className="section-head">
            <span className="label">Key concepts</span>
            <h2>Four ideas to know first</h2>
            <p className="lede">The analysis uses four ideas. Each step below refers to them.</p>
          </Reveal>
          <Concepts />
        </div>
      </section>

      <section id="data">
        <div className="wrap">
          <Reveal className="section-head has-sketch">
            <span className="label">Data exploration</span>
            <h2>A snapshot of the dataset</h2>
            <p className="lede">First, we learn what the catalog records and what one row means. Then we plot all groups to see the structure of the data.</p>
            <Sketch kind="position" />
          </Reveal>
          <DataSnapshot />
          <Stage id="data" all={A} />
        </div>
      </section>

      <section id="baseline">
        <div className="wrap">
          <Reveal className="section-head">
            <span className="label">Baseline model</span>
            <h2>How good is the old model?</h2>
            <p className="lede">
              ButterflAI 1.0 predicts the latitude of a group. Before we build a new model, we define its two inputs, draw it on the data and give it two scores. A new model
              must do better than this baseline.
            </p>
          </Reveal>
          <Stage id="baseline" all={A} />
        </div>
      </section>

      <section id="prep">
        <div className="wrap">
          <Reveal className="section-head has-sketch">
            <span className="label">Data preparation</span>
            <h2>From catalog rows to events</h2>
            <p className="lede">The baseline used one row for each group at its largest area. The new question is about time. Thus, we make a new event table and select the events that we analyse.</p>
            <Sketch kind="track" />
          </Reveal>
          <Stage id="prep" all={A} />
          <GroupTrackExample />
        </div>
      </section>

      <section id="explore">
        <div className="wrap">
          <Reveal className="section-head">
            <span className="label">Exploratory analysis</span>
            <h2>Look at the events in two ways</h2>
            <p className="lede">Now each wing is a list of event times. We look at them as a running count and as gaps. The two views use the same data, but they show different behaviour.</p>
          </Reveal>
          <Stage id="explore" all={A} />
        </div>
      </section>

      <section id="validate">
        <div className="wrap">
          <Reveal className="section-head">
            <span className="label">Method validation</span>
            <h2>Test the method on data with a known answer</h2>
            <p className="lede">The Fano factor measures how much the counts vary. We write the estimator, then we test it on artificial data before we use it on the Sun.</p>
          </Reveal>
          <Stage id="validate" all={A} />
        </div>
      </section>

      <section id="results">
        <div className="wrap">
          <Reveal className="section-head has-sketch">
            <span className="label">Results</span>
            <h2>How the counts vary with window width</h2>
            <p className="lede">We measure F(Δ) on the Sun from 1 day to {lastDelta} days, and compare it with two null models that have the same slow rate.</p>
            <Sketch kind="rotation" />
          </Reveal>
          <Stage id="results" all={A} />
        </div>
      </section>

      <section id="analysis">
        <div className="wrap">
          <Reveal className="section-head">
            <span className="label">Interpretation</span>
            <h2>What the Fano curves show, and what they do not show</h2>
          </Reveal>
          <div className="grid-2">
            <Reveal className="panel">
              <h3 style={{ marginBottom: "1rem" }}>The results show</h3>
              <ul className="checklist">
                <li>The estimator passes its check. On constant-rate Poisson data, it gives F ≈ 1 at all widths.</li>
                <li>F increases from {d.f1N.text} at 1 day to {d.fLastN.text} (north) at {lastDelta} days. A changing rate alone can make F this large.</li>
                <li>At 1 day, the Sun varies a little more than both nulls: {d.exMin.text}% to {d.exMax.text}% more.</li>
                <li>Near 27 days, the result depends on the null. The 3-month null keeps some noise in its rate. Then it adds new Poisson noise. Thus, it varies more than the Sun.</li>
              </ul>
            </Reveal>
            <Reveal className="panel" delay={0.08}>
              <h3 style={{ marginBottom: "1rem" }}>The results do not show</h3>
              <ul className="checklist no">
                <li>That one group physically causes the next group.</li>
                <li>That sunspot emergence is a Poisson process. F ≈ 1 is <em>consistent with</em> Poisson, but it is not a proof.</li>
                <li>That the waiting times are memoryless. When the rate changes, the waiting times in calendar time are not necessarily exponential.</li>
                <li>That the excess at 1 day comes from the Sun. Shared recorded times and visibility effects can also cause it.</li>
              </ul>
            </Reveal>
          </div>
        </div>
      </section>

      <section id="limits">
        <div className="wrap">
          <Reveal className="section-head has-sketch">
            <span className="label">Limitations</span>
            <h2>Assumptions and limits</h2>
            <p className="lede">The assumptions in this analysis, and where they may not be correct.</p>
            <Sketch kind="limb" />
          </Reveal>
          <div className="grid-3">
            {[
              ["First observation is not emergence", "The median group is first seen approximately 65° from the central meridian. Thus, the recorded times are later than the true emergence, by up to several days. This is most important at timescales from days to one rotation."],
              ["Exposure is assumed complete", "The catalog has no record of the observing days. Logs that the course rebuilt give a mean coverage of approximately 0.99 for cycles 12–23. Do not use this assumption for other catalogs."],
              ["Reference times come from 1.0", "The 15° crossing times come from the 1.0 fit. Thus, this is a description, not a held-out test."],
              ["Only 20 simulations", "The null bands use 20 runs. They do not include the uncertainty of the estimated rate or of the selection."],
              ["Longitude is deferred", "Nests of emergence are small in longitude. An analysis of latitude and time only has limited power to separate the causes of clustering."],
              ["Retrospective selection", "The 30 MSH cut uses the largest area of each group. This value is not known on the first day. Thus, the event table uses future data."],
            ].map(([t, b], i) => (
              <Reveal key={t} delay={(i % 3) * 0.05} className="panel">
                <h3 style={{ fontSize: "1.08rem", marginBottom: ".5rem" }}>{t}</h3>
                <p style={{ marginBottom: 0, fontSize: ".95rem" }}>{b}</p>
              </Reveal>
            ))}
          </div>
          <Reveal>
            <p style={{ marginTop: "2rem", fontSize: ".92rem" }}>
              Sources: <a href={LINKS.forkWeek1}>submissions/weeks/week_01</a> (notebook, REPORT.md, metrics.json). Seed {m.seed}; {m.null_realizations} null realizations; catalog{" "}
              {fmt.int(m.catalog_rows)} rows, {fmt.int(m.distinct_catalog_groups)} distinct groups.
            </p>
          </Reveal>
        </div>
      </section>
    </>
  );
}
