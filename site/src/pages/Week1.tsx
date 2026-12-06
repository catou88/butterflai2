import { Sketch } from "../components/Sketch";
import { useState, type ReactNode } from "react";
import { motion, useReducedMotion } from "motion/react";
import { DataSnapshot, GroupTrackExample } from "../components/DataSnapshot";
import { RateWindowDiagram, TwoYearFanoDiagram } from "../components/CountWindowDiagrams";
import { FanoChart } from "../components/FanoChart";
import { AmplitudeDiagram, ClockDiagram, NllDiagram, StaircaseDiagram } from "../components/Week1Diagrams";
import { IDEA_ACCENT, IdeasFigure, type Idea } from "../components/IdeasFigure";
import { LimitsGrid, Steps, QaList, type QaGroup, type Step } from "../components/AnalysisKit";
import { Reveal } from "../components/Reveal";
import { SectionRail, type RailStep } from "../components/SectionRail";
import { Stat } from "../components/Stat";
import { Term } from "../components/Term";
import { derived, PEAK_AREA_GROUPS, type DerivedValues } from "../data/derived";
import { asset, fmt, useMetrics } from "../data/load";
import type { Week1Metrics } from "../data/week1";

// Numbers on this page come from metrics.json at run time, formatted once in data/derived.ts.
// A few counts exist only in REPORT.md (for example the 522–1,590 range); `npm run check` audits those.


// The page follows the usual stages of a data analysis (after CRISP-DM: understand the problem, understand
// the data, prepare it, model, evaluate), in the order of the Week 1 notebook. The side timeline lists them.
const RAIL: RailStep[] = [
  { id: "question", label: "Understanding the problem", group: "Overview" },
  { id: "ideas", label: "Key concepts", group: "Overview" },
  { id: "data", label: "Data exploration", group: "ButterflAI 1.0 recap" },
  { id: "baseline", label: "Baseline model", group: "ButterflAI 1.0 recap" },
  { id: "prep", label: "Data preparation", group: "ButterflAI 2.0 analysis" },
  { id: "explore", label: "Exploratory analysis", group: "ButterflAI 2.0 analysis" },
  { id: "validate", label: "Method validation", group: "ButterflAI 2.0 analysis" },
  { id: "results", label: "Results", group: "ButterflAI 2.0 analysis" },
  { id: "analysis", label: "Interpretation", group: "Conclusions" },
  { id: "questions", label: "Q&A", group: "Conclusions" },
  { id: "limits", label: "Limitations", group: "Conclusions" },
];

// The steps of the analysis, grouped by stage, in the order a reader meets them.
type StageId = "data" | "baseline" | "prep" | "explore" | "validate" | "results";

function stages(m: Week1Metrics, d: DerivedValues, chart: ReactNode): Record<StageId, Step[]> {
  return {
    data: [
      {
        title: "Plot the butterfly diagram",
        purpose: <>The catalog contains many observations of the same group. Plot each group once to see how its latitude relates to the time of observation.</>,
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
        nextStep: "The wings overlap in calendar time. Use the belt’s crossing of 15° to align the wings for comparison.",
        result: [
          <>
            The wings of two cycles overlap in time. One cycle ends near the equator while the next cycle starts at high latitude. Thus, calendar time is not a good clock
            for comparing the motion of those wings.
          </>,
        ],
      },
    ],
    baseline: [
      {
        title: "Give each wing its own clock",
        purpose: <>The butterfly diagram shows two wings at different latitudes in the same calendar year. A common reference latitude lets us compare their motion.</>,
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
        nextStep: "The clock tells us when a group appeared relative to the crossing. Measure the strength of its wing to obtain the other input for the latitude model.",
        result: [
          <>
            24 wings (cycles 12–23, north and south), each with its own clock <Term k="s">s</Term>. These wings are the <Term k="replication">units of replication</Term> for the whole program.
          </>,
          <>t₀ comes from the data. Thus, it can cause <Term k="leakage">leakage</Term> between training and test data. From Week 3, each validation fold calculates t₀ again from its training data only.</>,
        ],
      },
      {
        title: "Measure the strength of each wing",
        purpose: <>Wings can differ in width at the same time on the wing clock. The model uses the <Term k="amplitude">amplitude</Term> of each wing to predict its spread.</>,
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
        nextStep: "Use the measured amplitude and the wing clock to draw the predicted belt over the observed groups. Check where the two agree.",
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
        purpose: <>The wing clock and amplitude give the inputs for a prediction. The plot shows where observed groups fall relative to the predicted belt.</>,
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
        nextStep: "Some groups appear before the model opens its gate. Score each observed group to see what zero density does to the full score.",
        result: [
          <>Real groups occur in the shaded strip. There, the <Term k="hardGate">hard gate</Term> is closed, and the model says that no group can appear.</>,
          <>
            While the gate is open, the Gaussian describes the latitude of a group. It gives no count of the groups that appear.
          </>,
        ],
      },
      {
        title: "Score the model with the negative log-likelihood",
        task: 1,
        purpose: <>The plot shows groups before the modeled start of a wing. The <Term k="nll">negative log-likelihood</Term> measures the cost of each prediction, including those early groups.</>,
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
                time s. At each time, the model is a normal distribution of latitude. The gold curve on each slice shows it, turned on its side. The orange dot marks the mean μ(s) on the slice, and the dashed line goes from the dot to the peak of the curve. The curve extends to the right by density, not by time. Thus, its peak is not on the mean line to its right. Later in the wing, the curve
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
        nextStep: "One impossible event makes the full score infinite. Compare latitude distributions in degrees to find where their shapes differ.",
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
        purpose: <>The infinite likelihood score identifies a failure at the gate. Earth Mover’s Distance measures how far the predicted latitude distribution lies from the observations.</>,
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
        nextStep: "Both scores describe latitude given an event. To study how often groups appear, first choose one event time for each group.",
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
        purpose: <>Both scores used the latitude at peak area. To study timing with a <Term k="pointProcess">point process</Term>, we need one recorded arrival time per group.</>,
        method: (
          <>
            Keep the <Term k="firstObs">first observation</Term> of each group. The row with the peak area gives a good position, but a bad time: a group reaches its largest area
            some days after it is first seen, and large groups take longer. Thus, peak-area times would make large groups late.
          </>
        ),
        nextStep: "The event table still includes groups from periods with different observation quality. Select the groups and cycles that can support a common count.",
        chart: <GroupTrackExample />,
        result: [<>Each group contributes one event at its first recorded appearance. Later sightings of the same group add no events.</>],
      },
      {
        title: "Select the analysis set",
        task: 4,
        purpose: <>Each group now has one event time. Small groups were easier to detect in some periods than in others. A common selection rule makes counts more comparable.</>,
        method: (
          <>
            Keep cycles 12–23 and groups larger than 30 <Term k="msh" />. Apply the size cut to the largest area of each group. Give each event the clock{" "}
            <Term k="s">s</Term> of its wing.
          </>
        ),
        nextStep: "The overall mean hides changes within a wing. Plot the running count to find busy and quiet periods.",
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
        purpose: <>The selected catalog gives a mean rate for the full observation period. A running count shows when groups appeared faster or slower within each wing.</>,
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
        diagram: {
          title: "Diagram D · Groups appear, the staircase steps up",
          caption: "Real data. Press play, or drag the slider through the window.",
          node: <StaircaseDiagram />,
          read: (
            <>
              <p>
                The disk shows each new group of one wing at the place where it was first seen. A new group is gold for a short time. At the same time, the staircase in
                panel 1 steps up by one, and a tick appears under its axis. Thus, the dots, the ticks and the steps are the same events, shown in three ways.
              </p>
              <p>
                Most groups are first seen near the east limb (left), because a group often emerges on the far side and rotates into view. The flat part before each step
                is a <Term k="gap">gap</Term>: step 10 measures these. When two groups have the same recorded time, the staircase steps up by two, and the gap is zero.
              </p>
              <p>Panel 2 shows the whole wing. At this scale, the steps are too small to see, and the staircase looks like a curve. Its slope is the rate.</p>
            </>
          ),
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
        nextStep: "A steep staircase shows many arrivals. Measure the gaps between successive arrivals to see what the catalog can resolve.",
        result: [<>Each wing has between 522 and 1,590 groups. All wings are shallow before s = 0, steep near s = 0 to 2, and then flat. The shape changes less than the height.</>],
      },
      {
        title: "Measure the gaps between events",
        task: 6,
        purpose: <>The staircase shows busy and quiet periods. The time between adjacent steps shows how closely two successive first observations occurred.</>,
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
        nextStep: "The catalog cannot resolve the order of groups with the same timestamp. Count arrivals in equal windows and compare how much those counts vary.",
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
        purpose: <>The gap plot shows that several groups can have the same recorded time. Counting groups in whole days lets us include each group without guessing its order within the day.</>,
        method: (
          <>
            Use {m.delta_days.length} window widths Δ: {m.delta_days.join(", ")} days. For each width, cut each wing into K equal windows, from its first event to its last
            event, and count the events in each window. Divide the <Term k="variance">variance</Term> of the counts by their mean: this gives one{" "}
            <Term k="fano">Fano factor</Term> for the wing. Then combine the wings of one hemisphere: a mean of the wing values, weighted by their numbers of windows. Thus,
            F(Δ) is not a mean of window counts. It is the variance-to-mean ratio of the counts inside each wing, averaged over the wings. Two errors give wrong values at
            wide windows: a last partial window, and a variance that divides by K instead of K−1. Our <Term k="estimator">estimator</Term> prevents both.
          </>
        ),
        math: {
          lines: [
            <>Mean(n) = (1/K) · Σₖ nₖ</>,
            <>Var(n) = (1/(K−1)) · Σₖ (nₖ − Mean(n))²</>,
            <>F_w(Δ) = Var(n) / Mean(n)</>,
            <>F(Δ) = Σ_w K_w · F_w(Δ) / Σ_w K_w</>,
          ],
          terms: [
            ["Δ", <>Window width, in days: {m.delta_days[0]} to {m.delta_days[m.delta_days.length - 1]} days, {m.delta_days.length} widths.</>],
            ["w", "One wing (hemispheric cycle) of the hemisphere."],
            ["K, K_w", "Number of full windows in a wing. At the widest width, a wing has only a few windows. A wing with fewer than 2 windows is not used. A division by K, not K−1, makes F too low by (K−1)/K."],
            ["nₖ", "Number of events in window k of one wing."],
            ["F_w(Δ)", "Fano factor of one wing at width Δ."],
            ["F(Δ)", <>Fano factor of the hemisphere at width Δ: the mean of the wing values, weighted by K_w. F = 1 for a Poisson process. F {">"} 1 is <Term k="overdispersion">overdispersion</Term>. F &lt; 1: the counts vary less.</>],
          ],
        },
        diagram: {
          title: "From group counts to the two-year Fano factor",
          caption: "Each complete window covers 730 days. The example uses three complete windows.",
          node: <TwoYearFanoDiagram north={d.fLastN.text} south={d.fLastS.text} />,
          read: <><p>Start at the first observation in one wing. Count the groups in each complete window. Keep windows with zero groups.</p>
            <p>Calculate one Fano factor per wing. The calculation requires at least two complete windows and a positive mean count.</p>
            <p>Combine the observed wings separately for each hemisphere. Multiply each wing’s Fano factor by its number of complete windows. Divide the sum by the total number of windows from those wings.</p></>,
        },
        nextStep: "The estimator handles empty and incomplete windows in the hand checks. Test it across window widths on simulated events with a known Fano factor.",
        result: [<>Test counts that we made by hand check empty windows, window edges, short intervals and the variance formula.</>],
      },
      {
        title: "Check the Fano factor with simulated counts",
        task: 8,
        purpose: <>The hand calculations check a few sets of counts. A constant-rate <Term k="poisson">Poisson process</Term> gives a further test across window widths. Its expected Fano factor is 1.</>,
        method: <>Each simulation run represents 24 hemispheric cycles. All 20 runs use the same constant event rate. The event times change at random in each run.</>,
        fig: {
          src: asset(1, "fig6_poisson_check.png"),
          title: "Figure 6 · Fano factor at different window widths",
          caption: "The horizontal axis shows the window width in days. The vertical axis shows the variance of the counts divided by the mean count.",
          alt: "The black dots stay near the red dashed line at 1. The gray band generally gets wider as the window width increases.",
          read: (
            <>
              <p>At 10 days on the horizontal axis, each window covers 10 days. The simulation counts the events in each window. It uses these counts to calculate one Fano factor per run.</p>
              <p>The black dot shows the mean Fano factor for the 20 runs. The gray band shows the estimated middle 95% of their Fano factors. At 10 days, its lower edge is 0.983 and its upper edge is 1.026. Both values are close to the expected Fano factor of 1, shown by the red dashed line.</p>
              <p>For example, 20 days of observations give 20 one-day windows or two 10-day windows. The events stay the same. Each window gives one count, so the wider windows give only two counts in this example.</p>
              <p>One extra event in a one-day window increases the daily rate by one event per day. In a 10-day window, it increases the average daily rate by only one tenth of an event per day.</p>
              <p>With fewer windows, one unusually busy window has more effect on the result. The Fano factor can therefore vary more from run to run, even with a constant event rate.</p>
            </>
          ),
        },
        nextStep: "Apply the checked calculation to the observed groups. Compare it with simulations that follow the changing solar rate.",
        result: [
          <>
            The gray band includes 1 at every window width. The mean Fano factor ranges from <strong>{d.poissonMin.text}</strong> to <strong>{d.poissonMax.text}</strong>.
            The calculation gives values close to the expected value for these simulated events.
          </>,
        ],
      },
    ],
    results: [
      {
        title: "Compare the Sun with a changing-rate null",
        task: 9,
        purpose: <>The estimator gave values near 1 with a constant rate. The observed staircases have busy and quiet periods. Can independent events with a changing rate explain the observed variation?</>,
        method: (
          <>
            <Term k="smoothing">Smooth</Term> the daily counts of each wing over W days to get a rate. Make new Poisson counts from that rate. Use two widths, 365 days and 91 days. Calculate F(Δ)
            of each null with the same windows and the same estimator as the Sun (step 11): the variance-to-mean ratio inside each wing, then the weighted mean over the
            wings. Compare F(Δ) of the Sun with F(Δ) of each null.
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
        diagram: {
          title: "From observed groups to a simulated day",
          caption: "This example uses a three-day smoothing window so all the counts are visible.",
          node: <RateWindowDiagram />,
          read: <><p>Select a day. The highlighted window moves with it. The mean count in that window gives the expected count for the selected day.</p>
            <p>The notebook uses 365 or 91 days and accounts for the observed time at the ends of the wing. It draws a new Poisson count independently for each day.</p>
            <p>After simulation, count the events in separate windows of width Δ to calculate the Fano factor. The smoothing width and the counting width serve different purposes.</p></>,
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
        nextStep: "The daily counts exceed both simulation means, but the comparison near one solar rotation depends on the simulation. Identify which conclusions hold under both rate estimates.",
        result: [
          <>
            <strong>At 1 day</strong>, F is {d.f1N.text} (north) and {d.f1S.text} (south). That is {d.ex1yN.text}% / {d.ex1yS.text}% above the 1-year null, and{" "}
            {d.ex3mN.text}% / {d.ex3mS.text}% above the 3-month null.
          </>,
          <>
            The observations and both simulations use the same window width. The observed daily counts vary more relative to their mean than either simulation predicts on average.
            The window width alone cannot explain this difference.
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

// The questions from the two discussion cells of the notebook (sections 2 and 6), with answers that the
// results support. Numbers come from metrics.json.
function qaGroups(d: DerivedValues, lastDelta: number): QaGroup[] {
  return [
    {
      title: "Scoring the 1.0 model (steps 5 and 6)",
      items: [
        [
          "What do the groups in the closed gate do to each score?",
          <>
            <p>
              The model gives these groups the density p = 0. Each of them adds −log 0 = ∞ to the <Term k="nll">NLL</Term>. Thus, one group is sufficient to make the
              NLL infinite.
            </p>
            <p>The <Term k="emd">EMD</Term> does not use the gate. It compares two sets of finite latitudes, so it is always finite. Only the NLL can be infinite.</p>
          </>,
        ],
        [
          "Can one change to the model make one score better and the other score worse?",
          <>
            <p>
              Yes. Make the model wider. Then the tails get more density, and the rare groups far from the mean cost less. The NLL can decrease. But the model now puts
              latitudes where there are no groups, and the EMD can increase.
            </p>
            <p>
              The opposite change is a model with the correct shape but a tail that stops at a hard limit. The EMD is small. But one group past the limit makes the NLL
              infinite.
            </p>
          </>,
        ],
        [
          "What must we report with each score?",
          <>
            <p>
              For the NLL: the number of impossible events, and the rule that we use for them. On this page, we give the mean for the finite events only, and we say
              this each time.
            </p>
            <p>For the EMD: the seed and the number of repetitions. The EMD changes with the random draw from the model.</p>
          </>,
        ],
        [
          "What can neither score see?",
          <>
            <p>
              Both scores are means over the latitudes of the groups that occurred. If the groups occurred in a different order, the scores do not change. If half of
              the groups did not occur, the scores do not change either.
            </p>
            <p>
              Thus, neither score shows if the model predicts <em>when</em> groups appear, or <em>how many</em>. From Week 2, the likelihood also scores the times of the
              events, in nats per <Term k="hemicycleYear">hemicycle-year</Term>.
            </p>
          </>,
        ],
      ],
    },
    {
      title: "Dispersion and the null models (steps 11 to 13)",
      items: [
        [
          "What is F for a process without memory, and what does a changing rate do to it?",
          <>
            <p>
              For a <Term k="poisson">Poisson process</Term> with a constant rate, the variance of a count is equal to its mean. Thus, F = 1 at all widths.
            </p>
            <p>
              In a wing, the rate is high near the maximum and low at the start and at the end. Thus, some windows are much busier than others. This difference
              increases with the width, so F increases with Δ. On the Sun, F is {d.f1N.text} at 1 day and {d.fLastN.text} at {lastDelta} days (north).
            </p>
          </>,
        ],
        [
          "Why do the two nulls disagree with the Sun in opposite directions?",
          <>
            <p>
              At 27 days, the Sun is above the 1-year null (ratio {d.r27_1yN.text}, north) and below the 3-month null (ratio {d.r27_3mN.text}). The only difference
              between the two nulls is the <Term k="smoothing">smoothing</Term> width.
            </p>
            <p>Thus, the sign of the difference depends on a choice of the analyst. We cannot report this sign alone as a property of the Sun.</p>
          </>,
        ],
        [
          "Why is the 3-month null more variable than the Sun, and not smoother?",
          <>
            <p>
              The null gets its rate from the observed daily counts. These counts contain the true rate and also random Poisson noise. A 3-month window is too short to
              remove all of this noise. Thus, the estimated rate keeps some noise.
            </p>
            <p>Then the null adds new Poisson noise to this rate. Thus, the null contains the noise two times, but the Sun contains it one time.</p>
          </>,
        ],
        [
          "At which widths do both nulls disagree with the Sun in the same direction?",
          <>
            <p>
              At the shortest widths, near 1 day. There, the Sun varies more than both nulls, by {d.exMin.text}% to {d.exMax.text}%.
            </p>
            <p>
              This is consistent with the shared recorded times in Figure 5: many <Term k="gap">gaps</Term> are exactly zero. The nulls put each event at a random time
              in its day, so they do not make shared times. Thus, the excess can come from how the catalog records groups, and not from the Sun.
            </p>
          </>,
        ],
        [
          "What does the 1-year null assume about the Sun?",
          <>
            <p>
              It assumes that the true rate changes slowly, over one year or more. All shorter changes become random noise in the null.
            </p>
            <p>This is not the property that we test. We test if the events are independent when the rate is known.</p>
          </>,
        ],
        [
          "What does the rotation of the Sun do to a count in a 27-day window?",
          <>
            <p>
              The Sun turns one time in approximately 27 days. A group that emerges on the far side is first seen only when it turns into view. Thus, its recorded
              time is later than its emergence, by up to several days.
            </p>
            <p>Near 27 days, the counts mix the behaviour of the Sun with what we can see from Earth. Thus, a result at this width cannot show either answer clearly.</p>
          </>,
        ],
        [
          "If F = 1 at every width and against every null, is emergence a Poisson process?",
          <>
            <p>No. F uses only the mean and the variance of the counts. A process that is not Poisson can have the same mean and variance.</p>
            <p>
              Example: cut time into days. On each day, put no event or two events, at random times, with equal probability. For k days, the count has mean k and
              variance k. Thus, F = 1 for windows of whole days. But the events always come in pairs, so the process is not Poisson.
            </p>
          </>,
        ],
      ],
    },
  ];
}

const STAGE_ORDER: StageId[] = ["data", "baseline", "prep", "explore", "validate", "results"];

// Step numbers run through the whole page, so the reader can follow the sequence.
function Stage({ id, all }: { id: StageId; all: Record<StageId, Step[]> }) {
  let n = 0;
  for (const k of STAGE_ORDER) {
    if (k === id) break;
    n += all[k].length;
  }
  const flat = STAGE_ORDER.flatMap((k) => all[k]);
  // The page does not show the notebook task numbers.
  const plain = (list: Step[]) => list.map((s) => ({ ...s, task: undefined }));
  return <Steps steps={plain(all[id])} start={n + 1} all={plain(flat)} end={{ href: "#analysis", label: "Interpretation · The answer to the question" }} />;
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
        <h3>The four ideas in short</h3>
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

function Header({ children }: { children?: ReactNode }) {
  const reduce = useReducedMotion();
  return (
    <section id="question" className="hero week-hero" style={{ paddingBottom: "1rem" }}>
      <div className="wrap">
        <motion.div initial={reduce ? false : { opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6 }}>
          <div className="kicker">
            <span className="label">Week 1 · Phase A · Classical</span>
          </div>
          <h1 className="one-line">The butterfly as a <em>counting process</em></h1>
          <p style={{ marginTop: "1.2rem" }}>
            This week makes a list of event times from the catalog. Then it measures the variation of the counts in windows from 1 day to 730 days. It compares the result with artificial data.
          </p>
        </motion.div>
        {children}
      </div>
    </section>
  );
}

// The question of the week on the front of a card, and the short answer on the back. A click turns it.
// The card uses the same glass panel as the rest of the page, with a warm tint.
function QuestionCard({ d }: { d: DerivedValues }) {
  const reduce = useReducedMotion();
  const [back, setBack] = useState(false);
  const face = (isBack: boolean) => ({
    initial: false as const,
    animate: reduce ? { opacity: back === isBack ? 1 : 0 } : { rotateY: (back ? 180 : 0) + (isBack ? 180 : 0) },
    transition: reduce ? { duration: 0.2 } : { duration: 0.6, ease: [0.4, 0, 0.2, 1] as const },
  });
  return (
    <div className="w1-flip">
      <motion.div className="panel w1-face" aria-hidden={back} {...face(false)}>
        <span className="label">The question</span>
        <p className="w1-q">
          Is sunspot emergence consistent with a memoryless{" "}
          <span style={{ whiteSpace: "nowrap" }}>
            (<Term k="poisson">Poisson</Term>)
          </span>{" "}
          process? At which timescales?
        </p>
        <button type="button" className="w1-turn" onClick={() => setBack(true)} tabIndex={back ? -1 : 0}>
          Show the short answer <span aria-hidden="true">↻</span>
        </button>
      </motion.div>
      <motion.div className="panel w1-face w1-back" aria-hidden={!back} {...face(true)}>
        <span className="label">The short answer</span>
        <p>
          <strong>Partly.</strong> At 1-day windows, the counts are close to Poisson, but the Sun varies {d.exMin.text}% to {d.exMax.text}% more than simulations with the same changing
          rate. At wide windows, F becomes large, but a changing rate alone can explain it. Near one solar rotation (about 27 days), the answer depends on how we estimate the rate.
        </p>
        <p>
          <strong>Why Week 2.</strong> This week estimated the changing rate by smoothing, and the answer changed with the smoothing width. Week 2 fits the rate directly to the event
          times. Then it tests the fit with a method that has no smoothing width.
        </p>
        <button type="button" className="w1-turn" onClick={() => setBack(false)} tabIndex={back ? 0 : -1}>
          <span aria-hidden="true">↺</span> Show the question
        </button>
      </motion.div>
    </div>
  );
}

// The end of the 1.0 recap: the answer to "How good is the old model?", and why it leads to the 2.0 analysis.
function Verdict10({ m, d }: { m: Week1Metrics; d: DerivedValues }) {
  return (
    <Reveal className="w1-verdict">
      <h3 className="w1-verdict-title">How good is the old model? It describes latitude, but not timing</h3>
      <div className="w1-bridge">
        <div className="panel">
          <span className="label">What the 1.0 model does</span>
          <h4>It predicts where groups appear</h4>
          <p>
            The 1.0 model gives the probability of each latitude at a time, if a group appears. Steps 4 to 6 drew it on the data and scored it on latitude only.
          </p>
          <p style={{ marginBottom: 0 }}>
            Its <Term k="hardGate">hard gate</Term> gives zero probability to {m.legacy_impossible_events} observed groups ({d.impossiblePct.text}%). Thus, its full score is infinite.
            For the other groups, the mean score is {m.legacy_finite_nll.toFixed(4)} nats per event. The EMD gives the distance between its latitudes and the observed latitudes.
          </p>
        </div>
        <div className="w1-bridge-arrow" aria-hidden="true">
          →
        </div>
        <div className="panel w1-bridge-new">
          <span className="label">What it cannot do</span>
          <h4>It cannot say when, or how many</h4>
          <p>
            The model does not give how many groups appear, or when they appear. Thus, it cannot make a solar cycle by itself. ButterflAI 2.0 models emergence as a{" "}
            <Term k="pointProcess">point process</Term>: a list of arrival times and latitudes, with a rate.
          </p>
          <p style={{ marginBottom: 0 }}>
            Before we fit a rate, we must know the type of random process. Thus, the 2.0 analysis below asks if the arrival times are memoryless, and at which timescales.
          </p>
        </div>
      </div>
    </Reveal>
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
      <Header>
        <QuestionCard d={d} />
      </Header>

      <section style={{ paddingTop: "1rem", paddingBottom: "2rem" }}>
        <div className="wrap">
          <Reveal>
            <div className="stats">
              <Stat value={m.events} format={(v) => fmt.int(Math.round(v))} label="Sunspot groups in the event table" />
              <Stat value={m.hemicycles} format={(v) => String(Math.round(v))} label="Hemispheric cycles (cycles 12–23, north and south)" />
              <Stat value={m.mean_events_per_hemicycle_year} format={(v) => v.toFixed(2)} label="First appearances per hemicycle-year" />
              <Stat value={d.f1N.value} format={(v) => v.toFixed(3)} label={`Fano factor at 1-day windows, north (south: ${d.f1S.text}). Weighted mean over the wings`} hot />
              <Stat value={d.fLastN.value} format={(v) => v.toFixed(2)} label={`Fano factor at ${lastDelta}-day windows, north (south: ${d.fLastS.text}). Weighted mean over the wings`} hot />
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
              The butterfly diagram showed wings that overlap in calendar time. To test the latitude predictions for each wing, first give each wing its own clock.
            </p>
          </Reveal>
          <Stage id="baseline" all={A} />
          <Verdict10 m={m} d={d} />
        </div>
      </section>

      <section id="prep">
        <div className="wrap">
          <Reveal className="section-head has-sketch">
            <span className="label">Data preparation</span>
            <h2>From catalog rows to events</h2>
            <p className="lede">The two latitude scores leave the arrival rate unknown. To measure that rate, we need a date for each group’s first recorded appearance.</p>
            <Sketch kind="track" />
          </Reveal>
          <Stage id="prep" all={A} />
        </div>
      </section>

      <section id="explore">
        <div className="wrap">
          <Reveal className="section-head">
            <span className="label">Exploratory analysis</span>
            <h2>Look at the events in two ways</h2>
            <p className="lede">The selected events give one mean rate for the catalog. How does that rate change within a wing? The staircase shows the change. The gaps show the time between arrivals.</p>
          </Reveal>
          <Stage id="explore" all={A} />
        </div>
      </section>

      <section id="validate">
        <div className="wrap">
          <Reveal className="section-head">
            <span className="label">Method validation</span>
            <h2>Test the method on data with a known answer</h2>
            <p className="lede">The gap plot exposed the daily limit of the records. We can still count every group in a full day. We test how well the Fano factor measures variation in those counts.</p>
          </Reveal>
          <Stage id="validate" all={A} />
        </div>
      </section>

      <section id="results">
        <div className="wrap">
          <Reveal className="section-head has-sketch">
            <span className="label">Results</span>
            <h2>How the counts vary with window width</h2>
            <p className="lede">The constant-rate simulation checked the calculation. Now we count groups in windows from 1 day to {lastDelta} days. Two simulations test how much variation a changing rate can explain.</p>
            <Sketch kind="rotation" />
          </Reveal>
          <Stage id="results" all={A} />
        </div>
      </section>

      <section id="analysis">
        <div className="wrap">
          <Reveal className="section-head">
            <span className="label">Interpretation</span>
            <h2>The answer to the question</h2>
            <p className="lede">
              Is sunspot emergence consistent with a memoryless (Poisson) process? At which timescales?
            </p>
          </Reveal>
          <Reveal className="panel w1-answer">
            <p>
              <strong>Partly, and the answer depends on the timescale.</strong>
            </p>
            <ul>
              <li>
                <strong>Days.</strong> The daily counts are close to Poisson, but not equal. The Sun varies {d.exMin.text}% to {d.exMax.text}% more than a Poisson process with the same changing
                rate. Shared recorded times and visibility effects can also cause this excess. Thus, this week cannot assign it to the Sun.
              </li>
              <li>
                <strong>Near one solar rotation (about 27 days).</strong> The 1-year null and the 3-month null give different answers. Thus, the result depends on how we estimate the
                rate, and this week cannot decide.
              </li>
              <li>
                <strong>Months to {lastDelta} days.</strong> F becomes large ({d.fLastN.text} in the north). A rate that changes during the cycle can make F this large. Thus, a large F at these
                widths is not evidence against a Poisson process with a changing rate.
              </li>
            </ul>
            <p style={{ marginBottom: 0 }}>
              Thus, the counts are <em>consistent with</em> a Poisson process whose rate changes slowly, except for a small daily excess. To test this better, we must fit the changing rate
              directly, not estimate it by smoothing.
            </p>
          </Reveal>
          <h3 className="w1-answer-sub">What the results show, and what they do not show</h3>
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

      <section id="questions">
        <div className="wrap">
          <Reveal className="section-head">
            <span className="label">Q&amp;A</span>
            <h2>Common questions about the analysis</h2>
          </Reveal>
          <QaList groups={qaGroups(d, lastDelta)} />
        </div>
      </section>

      <section id="limits">
        <div className="wrap">
          <Reveal className="section-head has-sketch">
            <span className="label">Scope</span>
            <h2>Assumptions and limitations</h2>
            <p className="lede">Where the data or the method may not be correct, and how much this can change the results.</p>
            <Sketch kind="limb" />
          </Reveal>
          <LimitsGrid
            items={[
              [
                "First seen is not the same as emerged",
                "Most groups are first seen approximately 65° from the central meridian. Thus, a group often emerges some days before the catalog records it. This error is largest for patterns that last from some days to one solar rotation.",
              ],
              [
                "We assume that all days were observed",
                "The catalog does not record the days when nobody observed the Sun. Observing logs, rebuilt by the course, give a mean coverage of approximately 0.99 for cycles 12–23. Thus, we use all days as observed. Do not use this assumption for other catalogs.",
              ],
              [
                "The reference times come from 1.0",
                "The time when each wing crosses 15° comes from the 1.0 model fit. Thus, these results describe the data. They are not a test on data that the model did not see.",
              ],
              [
                "Only 20 simulations",
                "The null bands use 20 simulated catalogs. The bands do not include the error in the estimated rate. They also do not include the error in the selection of groups.",
              ],
              [
                "Longitude is not used yet",
                "Groups often appear together in a small range of longitude. This analysis uses only latitude and time. Thus, it cannot easily find the cause when groups appear together.",
              ],
              [
                "The selection uses future data",
                "We keep a group only if its largest area is more than 30 MSH. On the first day of a group, its largest area is not known. Thus, the event table uses data from later days.",
              ],
            ]}
          />
        </div>
      </section>
    </>
  );
}
