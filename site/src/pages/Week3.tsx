import type { ReactNode } from "react";
import { motion, useReducedMotion } from "motion/react";
import { BeltMap } from "../components/BeltMap";
import { EmissionCurve } from "../components/EmissionCurve";
import { LimitsGrid, QaList, Steps, stageStarts, type QaGroup, type Step } from "../components/AnalysisKit";
import { Reveal } from "../components/Reveal";
import { SectionRail, type RailStep } from "../components/SectionRail";
import { Stat } from "../components/Stat";
import { Term } from "../components/Term";
import { WidthGains } from "../components/WidthGains";
import { BeltDiagram, GaugeDiagram, LocoDiagram, MeshDiagram } from "../components/Week3Diagrams";
import { asset, fmt, useJson, useMetrics } from "../data/load";
import { derived3, signCounts, VARIANT_LABEL, type Derived3, type Folds, type HeldEvents, type Week3Metrics } from "../data/week3";

// Numbers come from metrics.json at run time. derived3 (data/week3.ts) formats the values that REPORT.md
// quotes; a few others are formatted here from metrics.json fields. Prose-only numbers are quoted from
// REPORT.md or the notebook; `npm run check` audits both.

const minus = (t: string) => t.replace("-", "−"); // typographic minus for display

// The page follows the notebook: build the clock, define the model, fit it, check the fitter, score held-out
// cycles, then compare width rules. The side timeline lists the stages.
const RAIL: RailStep[] = [
  { id: "question", label: "Understanding the problem" },
  { id: "ideas", label: "Key concepts" },
  { id: "clock", label: "The clock" },
  { id: "model", label: "Model definition" },
  { id: "fit", label: "Model fitting" },
  { id: "validate", label: "Method validation" },
  { id: "results", label: "Held-out results" },
  { id: "widths", label: "Model comparison" },
  { id: "analysis", label: "Interpretation" },
  { id: "questions", label: "Questions and answers" },
  { id: "limits", label: "Limitations" },
];

type StageId = "clock" | "model" | "fit" | "validate" | "results" | "widths";
const STAGE_ORDER: StageId[] = ["clock", "model", "fit", "validate", "results", "widths"];

interface Nodes {
  beltMap: ReactNode;
  widthGains: ReactNode;
  loco: ReactNode;
}

const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;

function chartBox(note: ReactNode, node: ReactNode) {
  return (
    <Reveal className="panel astep-chart">
      <p className="astep-chart-note">{note}</p>
      {node}
    </Reveal>
  );
}

function stages(m: Week3Metrics, d: Derived3, n: Nodes): Record<StageId, Step[]> {
  const [lo, hi] = m.observation_window_years;
  const [latLo, latHi] = m.latitude_domain_degrees;
  const amp = signCounts(m, "amplitude");
  const lat = signCounts(m, "latitude");
  const lag = m.origins.map((o) => o["crossing - legacy"]);
  const coarse = m.coarse_mesh_diagnostics;
  const mesh = `${m.mesh_shape[0]} × ${m.mesh_shape[1]}`;
  const ampRow = m.width_comparison.find((r) => r.model === VARIANT_LABEL.amplitude);
  const conRow = m.width_comparison.find((r) => r.model === VARIANT_LABEL.constant);

  return {
    clock: [
      {
        title: "Find a starting clock for each wing",
        task: 20,
        purpose: (
          <>
            Week 2 used the clock of ButterflAI 1.0. 1.0 fitted that clock on all cycles together. Thus, a held-out cycle would help to set its own clock. This week holds
            cycles out, so we must make the clock again.
          </>
        ),
        method: (
          <>
            Use only the events of one wing. Calculate the mean |latitude| in each calendar year, and drop years with fewer than 10 events. Smooth the yearly means over 3
            years. Find where the curve goes down through 15°. If a wing has no crossing, the function says so. It does not guess.
          </>
        ),
        math: {
          terms: [
            ["y", "One calendar year."],
            ["|λᵢ|", "Unsigned latitude of event i, in degrees."],
            ["λ̄(y)", "Mean |λ| of the events of the wing in year y."],
            ["smooth₃", <><Term k="smoothing">Running mean</Term> over 3 years.</>],
            ["t₀,start", "Calendar time where the smoothed curve falls through 15°. One value for each wing."],
          ],
          lines: [<>λ̄(y) = mean of |λᵢ| for the events in year y</>, <>t₀,start = time where smooth₃(λ̄) falls through 15°</>],
        },
        result: [
          <>
            All {m.origins.length} <Term k="hemicycle">wings</Term> cross 15°. On average, the crossing is <strong>{minus(mean(lag).toFixed(3))} years</strong> later than the
            1.0 epoch (range {minus(Math.min(...lag).toFixed(3))} to {minus(Math.max(...lag).toFixed(3))} years).
          </>,
          <>The 1.0 epoch includes corrections from a fit on all wings. Thus, we cannot use it when we hold cycles out.</>,
        ],
      },
      {
        title: "Fit the clock with a shared drift track",
        task: 21,
        purpose: <>The crossing uses one mean for each year and ignores most events. A fit to all events gives a better origin. It also gives an error for each origin.</>,
        method: (
          <>
            Fit one <Term k="w3Drift">drift track</Term> to the events of all 18 wings. The timescale μ_b is shared. Each wing gets its own <Term k="w3Shift">time shift</Term> δ.
            The track is fixed at 15° at s = 0. If the height of the track were free, a common shift of all wings and a new height would give the same curve. This is a{" "}
            <Term k="gauge">gauge</Term>, and the fixed 15° removes it. The fit shifts each clock. It never stretches it.
          </>
        ),
        math: {
          terms: [
            ["t₀,start", "Starting origin of the wing, from step 1."],
            ["δ", <><Term k="w3Shift">Time shift</Term> of the wing, in years. One value for each wing.</>],
            ["t₀", "Fitted origin of the wing, in calendar years."],
            ["t", "Calendar time of an event."],
            [<Term k="s">s</Term>, "Years since the fitted origin."],
            ["μ_b", "Decay timescale of the track, in years. One value for all wings."],
            ["μ(s)", <><Term k="w3Drift">Drift track</Term>: the latitude of the centre of the wing at time s.</>],
          ],
          lines: [<>t₀ = t₀,start + δ</>, <>s = t − t₀</>, <>μ(s) = 15° · exp(−s / μ_b)</>, <>minimize Σᵢ (μ(sᵢ) − |λᵢ|)² over μ_b and all δ</>],
        },
        fig: {
          src: asset(3, "fig1_aligned_butterfly.png"),
          title: "Figure 1 · The butterfly on the fitted clock",
          caption: "All development events against s, with the fitted drift track. Right: how far the fit moved the origin of each wing from its 15° crossing.",
          alt: "Left: events in latitude against s for both hemispheres with the drift curve. Right: fitted time shift for each of 18 wings with error bars",
          wide: true,
          read: (
            <>
              <p>Left: each dot is one event, on the fitted clock s. North is up and south is down. The red line is the drift track. All wings now cross 15° near s = 0.</p>
              <p>Right: each point is the time shift δ of one wing, with its conditional error bar. A shift of zero means that the fit kept the starting origin.</p>
            </>
          ),
        },
        result: [
          <>
            Drift timescale <strong>{d.clockTau.text} years</strong> (standard error {d.clockTauSe.text}). The mean standard error of the shift of a wing is {d.shiftSe.text}{" "}
            years.
          </>,
          <>
            These are <Term k="w3CondSe">conditional standard errors</Term>. They assume the chosen curve and independent residuals of equal size. Later fits do not carry them
            forward.
          </>,
          <>The origin uses all events of the wing. Thus, the later held-out scores test the shape on a clock that the held-out wing helped to set.</>,
        ],
      },
    ],
    model: [
      {
        title: "Test the belt in one dimension",
        purpose: <>Before we add latitude, compare a field with a threshold against the direct rate of Week 2. Also test the gauge and the threshold on one wing.</>,
        method: (
          <>
            Write the field in time only. Fit it to the events of wing 19N with the threshold emission. Fit the Week 2 <Term k="gamma">gamma rate</Term> to the same events, on
            the same window and mesh. Both scores are 1D likelihoods, so they can be compared. Then fit the field again with B_crit free, from two starts that differ by a
            factor of 100. Last, put two weak wings 11 years apart, with peaks at 0.95, 0.80 and 0.60 times critical.
          </>
        ),
        math: {
          terms: [
            ["g(s)", <>Shared <Term k="timeProfile">time profile</Term>: the gamma shape of Week 2, with its peak scaled to 1.</>],
            ["a", <>Peak field of the wing, in multiples of the <Term k="w3BCrit">critical field</Term>.</>],
            ["B(s)", "Field of the wing at time s. It has no latitude yet."],
            ["B_crit", "Critical field."],
            ["c", <><Term k="w3EmissionScale">Emission scale</Term>.</>],
            ["λ(s)", <><Term k="intensity">Rate</Term>, in groups per year.</>],
          ],
          lines: [<>B(s) = a · g(s)</>, <>λ(s) = c · softplus(B(s) − B_crit)</>],
        },
        fig: {
          src: asset(3, "fig2_field_emission.png"),
          title: "Figure 2 · Field, threshold and gauge",
          caption: "Left: a 1D field B(s) on a log scale and the rate that it gives. Centre: on 19N, the 1D belt and the gamma rate of Week 2. Right: with B_crit free, two starts give the same field curve.",
          alt: "Three panels: a field and its rate against s, a 19N histogram with two fitted curves, and two identical field curves from different starts",
          wide: true,
          read: (
            <>
              <p>Left: the orange line is the field. The dashed line is B_crit = 1. The rate increases quickly where the field passes B_crit.</p>
              <p>Centre: the bars are the events of 19N. The two curves are the belt and the gamma rate. They are almost the same.</p>
              <p>Right: the two starts end with different a and B_crit. The curves of B / B_crit are on top of each other.</p>
            </>
          ),
        },
        result: [
          <>On 19N, the belt and the gamma rate give almost the same log-likelihood, with four parameters each. In this run, the belt is a little better, in sample.</>,
          <>
            With B_crit free, the two starts reach the same score with different a and B_crit, but the same ratio a / B_crit. Thus, the data fixes the ratio, not the raw
            field. This is a <Term k="w3Flat">flat direction</Term>.
          </>,
          <>Below the critical field, the softplus rule still emits. Thus, two weak wings still give events, and most of them come from the floor of the rule.</>,
        ],
      },
      {
        title: "Write the belt as a surface",
        task: 22,
        purpose: <>Add latitude. The rate becomes a result of a field. It is no longer a curve that we choose because it looks like the data.</>,
        method: (
          <>
            Write the <Term k="latentBelt">latent belt</Term> as a Gaussian band in latitude. Its centre follows a <Term k="w3Drift">drift track</Term>. Its strength rises and
            falls with the shared time profile g(s). Its <Term k="w3Width">width</Term> w is constant for now. One formula gives the field at the events and on the whole mesh.
          </>
        ),
        math: {
          terms: [
            ["|λ|, s", "Unsigned latitude in degrees, and time in years."],
            ["a_hc", <>Peak field of one wing, in multiples of the critical field. One value for each wing.</>],
            ["g(s)", "Shared time profile, peak 1."],
            ["A(s)", "Amplitude of the belt at time s."],
            ["μ_a, μ_b", "Height of the track at s = 0, in degrees, and its decay timescale, in years. Shared by all wings."],
            ["μ(s)", <><Term k="w3Drift">Drift track</Term>.</>],
            ["w", <><Term k="w3Width">Belt width</Term>, in degrees.</>],
            ["B(|λ|, s)", <><Term k="latentBelt">Latent belt</Term>. No instrument measures it.</>],
          ],
          lines: [<>A(s) = a_hc · g(s)</>, <>μ(s) = μ_a · exp(−s / μ_b)</>, <>B(|λ|, s) = A(s) · exp(−(|λ| − μ(s))² / 2w²)</>],
        },
        diagram: {
          title: "Diagram A · The belt and the region above the threshold",
          caption: "Fitted shared shape of the constant-width model. Use the buttons to change the peak field. Drag the slider to change the time s.",
          node: <BeltDiagram m={m} />,
          read: (
            <>
              <p>
                Left: the solid line is the drift track μ(s). The dashed lines are one belt width w above and below it. The gold area is where the field is above B_crit. The
                vertical line is the selected time.
              </p>
              <p>
                Right: the dashed curve is the shape of the field across latitude at that time. The gold curve is the emission above the softplus floor. The gold band is
                where B ≥ B_crit.
              </p>
              <p>
                Select “2 × critical”. The threshold cuts near the centre, and the emission is narrower than the field. Select a fitted wing. The region above B_crit is much
                wider than w, but the emission is almost proportional to B. Thus, the spread of the emission is close to w.
              </p>
            </>
          ),
        },
        result: [
          <>
            B is a <Term k="w3Latent">latent variable</Term>. No instrument in this program measures it. We learn about B only through the events that it causes.
          </>,
          <>At the fitted amplitudes, the emission is almost proportional to B. Thus, with a fixed width, the spread of the emission changes little from wing to wing.</>,
        ],
      },
      {
        title: "Write the emission, with the gauge fixed",
        task: 23,
        purpose: <>Turn the field into events. A threshold can give a sharp start of the cycle from a smooth field.</>,
        method: (
          <>
            Subtract B_crit from the field. Apply <Term k="w3Softplus">softplus</Term>, raise to the power α and multiply by c. Use the fixed values B_crit = 1 and α = 1, and one
            global c. These values are conventions of the program, not parameters of the model. Without them, B has no fixed units: this is a <Term k="gauge">gauge</Term>.
          </>
        ),
        math: {
          terms: [
            ["x", "Any real number."],
            ["softplus(x)", <><Term k="w3Softplus">Softplus</Term>: smooth, always positive, almost x for large x.</>],
            ["B_crit", <><Term k="w3BCrit">Critical field</Term>, fixed at 1.</>],
            ["α", "Exponent of the emission, fixed at 1."],
            ["c", <><Term k="w3EmissionScale">Emission scale</Term>. One value for all wings.</>],
            ["Λ(|λ|, s)", <><Term k="surface">Intensity surface</Term>, in groups per degree per year.</>],
          ],
          lines: [<>softplus(x) = log(1 + eˣ)</>, <>Λ(|λ|, s) = c · softplus(B(|λ|, s) − B_crit)^α</>],
        },
        diagram: {
          title: "Diagram B · What survives a change of units",
          caption: "Schematic. Drag the slider to multiply B and B_crit by κ and to divide c by κ. Use the buttons to change the rule and the peak field.",
          node: <GaugeDiagram />,
          read: (
            <>
              <p>The dashed line is the emission before the change. The gold line is the emission after the change. The vertical scale is the same for both.</p>
              <p>
                With the hard threshold, the two lines are the same for every κ. Thus, the data cannot tell κ. Only the ratio of the peak to B_crit stays fixed. With softplus,
                the lines differ, because softplus has a fixed transition scale. Select “30 × B_crit”: the difference becomes small. Thus, far above B_crit, the field and c
                can trade off.
              </p>
            </>
          ),
        },
        chart: chartBox(
          <>The emission rule Λ / c against B, with B_crit = 1. The dashed line is a hard threshold. The smooth line is softplus.</>,
          <EmissionCurve />,
        ),
        result: [
          <>
            The smooth rule has no hard cutoff. At zero field, softplus(−1) is about 0.313 before multiplication by c. In the fitted model, this floor gives{" "}
            <strong>{d.zeroFloor.text}</strong> expected groups per wing.
          </>,
          <>
            B_crit = 1 fixes the units of B. It does not fix every trade-off. Far above B_crit, the field amplitude and c can trade off. Thus, the raw field values are weakly
            identified (<Term k="identifiability">identifiability</Term>).
          </>,
        ],
      },
      {
        title: "Write the 2D likelihood",
        task: 24,
        purpose: <>Score the surface on the events. This is the Week 2 loss, with latitude added. The program uses the same loss until the end.</>,
        method: (
          <>
            Add log Λ at each event. Subtract the double integral of Λ over the fixed domain: s from {minus(String(lo))} to +{hi} years and |λ| from {latLo}° to {latHi}°. Use the{" "}
            <Term k="quadrature">trapezoid rule</Term> on a fixed {mesh} mesh, first along latitude and then along time. Check the code on a constant intensity, where the exact
            answer is known.
          </>
        ),
        math: {
          terms: [
            ["(|λᵢ|, sᵢ)", "Latitude and time of event i."],
            ["D", `The domain: s from ${lo} to ${hi} years, |λ| from ${latLo}° to ${latHi}°.`],
            ["n", "Number of events."],
            ["Λ₀", "A constant intensity, for the test."],
            ["area(D)", "Area of the domain, in degree-years."],
            ["log L", <><Term k="loglik">Log-likelihood</Term>. Higher is better.</>],
          ],
          lines: [<>log L = Σᵢ log Λ(|λᵢ|, sᵢ) − ∫∫_D Λ(|λ|, s) d|λ| ds</>, <>test: log L = n · log Λ₀ − Λ₀ · area(D)</>],
        },
        result: [
          <>For a constant intensity, the code agrees with the exact formula to approximately 4.55 × 10⁻¹³ nats.</>,
          <>
            Λ is in groups per degree per year. The rate of Week 2 was in groups per year. Thus, this 2D score cannot be ranked against the 1D score of Week 2.
          </>,
          <>Λ is an intensity, not a probability density. Thus, a domain that stops at the equator needs no renormalization.</>,
        ],
      },
      {
        title: "Choose and freeze the quadrature mesh",
        purpose: <>The code estimates the integral on a grid. The grid error changes the score. Thus, we measure the error before we fix the grid.</>,
        method: (
          <>
            Use a demonstration surface. Make each direction of the <Term k="w3Mesh">mesh</Term> finer, one direction at a time. Compare each integral with a reference mesh of
            1601 × 641 nodes. The feature scale of the surface is the belt width of about 6°, not the precision of one latitude measurement.
          </>
        ),
        math: {
          terms: [
            ["N_s, N_λ", "Number of nodes in time and in latitude."],
            ["Δs, Δλ", "Spacing between nodes, in years and in degrees."],
            ["I_mesh", "Integral of Λ on the test mesh: the expected count."],
            ["I_ref", "Integral of Λ on the reference mesh."],
          ],
          lines: [<>Δs = 17 yr / (N_s − 1)</>, <>Δλ = 60° / (N_λ − 1)</>, <>error = I_mesh − I_ref</>],
        },
        diagram: {
          title: "Diagram C · The mesh and its error",
          caption: "Real calculation in the browser, with the parameters of the notebook's demonstration. Use the buttons to change the number of nodes in each direction.",
          node: <MeshDiagram />,
          read: (
            <>
              <p>Left: the colour is the demonstration intensity surface. The white lines are the mesh. Each crossing of two lines is one node.</p>
              <p>
                Right: the error in the expected count, on log axes. The blue line changes only the time nodes. The gold line changes only the latitude nodes. The large dots
                are the selected mesh.
              </p>
              <p>
                Every error is negative: the mesh gives too small an integral. The integral is subtracted in log L. Thus, a coarse mesh makes log L too high, with no change
                in the predictions.
              </p>
            </>
          ),
        },
        fig: {
          src: asset(3, "fig2b_mesh_refinement.png"),
          title: "Figure 2b · Where the mesh error comes from",
          caption: "Error in the expected count as each direction of the mesh gets finer.",
          alt: "Log-log plot of count error against node spacing, for time refinement and latitude refinement",
          read: (
            <>
              <p>The horizontal axis is the node spacing. The vertical axis is the size of the error. Both axes are logarithmic.</p>
              <p>The latitude line falls with slope 2: half the spacing gives a quarter of the error. The time line is almost flat.</p>
            </>
          ),
        },
        result: [
          <>The latitude direction controls the error. The time direction changes almost nothing.</>,
          <>
            The program mesh is <strong>{mesh}</strong>: 31 days in time and 0.25° in latitude. It stays fixed until Scoreboard 1. Resolution is a <Term k="knob">knob</Term>{" "}
            only in Phase B.
          </>,
        ],
      },
    ],
    fit: [
      {
        title: "Fit one amplitude per wing",
        task: 25,
        purpose: <>With <Term k="pooling">partial pooling</Term>, the amplitude is the only value that each wing gets for itself.</>,
        method: (
          <>
            Hold the shared shape and c fixed. Find the a_hc of one wing that gives the highest 2D log-likelihood of its events. Search over log a_hc inside bounds, because
            a_hc ranges over orders of magnitude. The lower bound a_hc {">"} 1 is a convention. Softplus also emits below the critical field.
          </>
        ),
        math: {
          terms: [
            ["θ", "The shared values: k and θ of g(s), μ_a, μ_b, w and c."],
            ["a_hc", "Peak field of one wing."],
            ["log L_hc", "2D log-likelihood of the events of that wing."],
          ],
          lines: [<>â_hc = argmax over a_hc of log L_hc(a_hc | θ)</>, <>1 {"<"} a_hc {"<"} 10⁸</>],
        },
        result: [<>This is one half of the pooled fit in the next step. When the shared values are fixed, the 18 amplitudes are 18 separate one-dimensional problems.</>],
      },
      {
        title: "Pool the shape across all wings",
        task: 26,
        purpose: <>Week 2 found that one wing alone cannot fix its own rising edge. When the wings share the shape, the shape uses the data of all wings.</>,
        method: (
          <>
            Alternate three moves: fit the shared shape with the amplitudes fixed, fit each amplitude alone, and solve c exactly. The exact c makes the total expected count
            equal to the observed total. Then compare the count of each wing, and compare a_hc with the amplitude A from the <Term k="areaRecord">area record</Term>.
          </>
        ),
        math: {
          terms: [
            ["n_total", "Observed events in all 18 wings."],
            ["I_hc", "Integral of Λ for wing hc, calculated with c = 1."],
            ["A", <><Term k="amplitude">Amplitude</Term> of the wing from the area record (Week 1).</>],
            ["b₀, b₁", "Intercept and slope of a straight line in log-log space."],
          ],
          lines: [<>c = n_total / Σ_hc I_hc</>, <>log a_hc ≈ b₀ + b₁ · log A</>],
        },
        fig: {
          src: asset(3, "fig3_intensity_surface.png"),
          title: "Figure 3 · The fitted intensity surface",
          caption: "Left: Λ for 19N and 14S with their events and the drift track. Top right: fitted amplitude against the area amplitude. Bottom right: predicted minus observed count for each wing.",
          alt: "Two heat maps of intensity with events, a scatter of fitted amplitude against area amplitude, and a bar chart of count errors",
          wide: true,
          read: (
            <>
              <p>Left: a bright colour is a high intensity. The dots are the real events. 19N is a strong wing and 14S is a weaker wing.</p>
              <p>Top right: each dot is one wing. The line is the log-log map from A to a_hc. Bottom right: each bar is the count error of one wing.</p>
            </>
          ),
        },
        result: [
          <>
            k = {d.k.text}, θ = {d.theta.text} yr, drift μ_a = {d.muA.text}° and μ_b = {d.muB.text} yr, width <strong>{d.width.text}°</strong>, c = {d.c.text}. Amplitudes
            range from {d.ampMin.text} to {d.ampMax.text} times critical.
          </>,
          <>
            In-sample NLL: <strong>{d.nllInSample.text}</strong> nats per <Term k="hemicycleYear">hemicycle-year</Term>. Negative values are valid with these units. Lower is
            better.
          </>,
          <>
            The total expected count equals {d.events.text}. This is a <Term k="w3CountIdentity">count identity</Term>, not a validation. The counts of single wings are not
            fixed by it.
          </>,
          <>
            The map from A to a_hc has slope {m.amplitude_map[1].toFixed(3)} in log-log space. A held-out wing gets its amplitude from this map. The map connects two summaries
            from the same catalog. They are not independent measurements.
          </>,
        ],
      },
      {
        title: "Measure what a coarse mesh gives to the fit",
        purpose: <>A coarse mesh can make the integral too small. Then the score becomes better with no better prediction. This step measures that gain on the real fit.</>,
        method: (
          <>
            Fit the pooled model again on each of three meshes. Then score each fit on the fine reference mesh. The difference is the gain that comes only from the
            quadrature error.
          </>
        ),
        math: {
          terms: [
            ["log L_own", "Score of a fit on the mesh that the fit used."],
            ["log L_ref", "Score of the same fit on the reference mesh."],
          ],
          lines: [<>gain = log L_own − log L_ref</>],
        },
        chart: chartBox(
          <>Each row is one fit. The last column divides the gain by 18 wings × 17 years.</>,
          <table className="ruler">
            <thead>
              <tr>
                <th scope="col">Mesh used for the fit</th>
                <th scope="col">Nodes</th>
                <th scope="col">Gain (nats)</th>
                <th scope="col">Gain per hemicycle-year</th>
              </tr>
            </thead>
            <tbody>
              {coarse.map((r) => (
                <tr key={r.mesh} className={r.mesh.replace(/\s+/g, " ") === `${m.mesh_shape[0]} x ${m.mesh_shape[1]}` ? "base-row" : undefined}>
                  <td>{r.mesh.replace(/\s+/g, " ").replace("x", "×")}</td>
                  <td className="num">{fmt.int(r.nodes)}</td>
                  <td className="num up">+{r.flattery.toFixed(2)}</td>
                  <td className="num">{r.per_hc_year.toFixed(4)}</td>
                </tr>
              ))}
            </tbody>
          </table>,
        ),
        result: [
          <>
            On the coarsest mesh, the fit gains {coarse[0].flattery.toFixed(2)} nats from quadrature error alone. On the fixed {mesh} mesh, the fitted model differs from the
            reference by approximately {d.frozenMesh.text} nats per hemicycle-year.
          </>,
          <>
            The intensity fit puts the centre of the track at μ_a = {d.muA.text}° at s = 0. The clock in step 2 fixes 15°. The two curves answer different questions. Each
            convention has a measured cost in log-likelihood.
          </>,
        ],
      },
    ],
    validate: [
      {
        title: "Make data with a known answer, and fit it",
        task: 27,
        purpose: <>The pooled fitter is new. It must find a known answer before its results on the Sun mean anything.</>,
        method: (
          <>
            Use the fitted model as the truth. Make events by <Term k="thinning">thinning</Term>: propose points uniformly over the domain at a constant rate Λ_max, and keep each
            point with probability Λ / Λ_max. Λ_max needs no search: B is largest on the track at the peak of g. Then fit the artificial data from fixed starting values. Do not
            give the fitter the true values.
          </>
        ),
        math: {
          terms: [
            ["Λ_max", "Upper bound of Λ for one wing."],
            ["area(D)", "Area of the domain, in degree-years."],
            ["N_prop", "Number of proposed points."],
            ["uⱼ", "A random number between 0 and 1 for proposal j."],
            ["Λ̂", "Intensity of the fit to the artificial data."],
            ["e", "Mean relative error of the recovered intensity."],
          ],
          lines: [
            <>Λ_max = c · softplus(a_hc − B_crit)^α</>,
            <>N_prop ~ Poisson(Λ_max · area(D))</>,
            <>keep proposal j if uⱼ {"<"} Λ(|λⱼ|, sⱼ) / Λ_max</>,
            <>e = mean over wings of ∫∫ |Λ̂ − Λ| / ∫∫ Λ</>,
          ],
        },
        result: [
          <>
            The artificial data had <strong>{d.simEvents.text}</strong> events ({d.events.text} expected). The mean relative error of the recovered intensity was{" "}
            <strong>{d.simL1.text}</strong>, approximately {d.simL1Pct.text}. This is a <Term k="w3Recovery">recovery test</Term>.
          </>,
          <>This is an error of the intensity, not “96.69% accuracy”. It is one trial, not a confidence interval. The raw field strengths stay weakly identified.</>,
        ],
      },
      {
        title: "Compare real wings with generated wings",
        purpose: <>An intensity can generate a butterfly diagram. ButterflAI 1.0 could not, because it gave only a density of latitude, not a number of groups.</>,
        method: <>Generate the wings of cycles 17, 18, 19 and 21 by thinning. Draw them under the observed wings, on the same axes.</>,
        fig: {
          src: asset(3, "fig4_real_vs_simulated.png"),
          title: "Figure 4 · Real wings and generated wings",
          caption: "Top: the observed wings of cycles 17, 18, 19 and 21. Bottom: wings that the fitted model generated by thinning.",
          alt: "Two butterfly diagrams, observed above and model-generated below, with drift tracks",
          wide: true,
          read: (
            <>
              <p>Each dot is one event. North is up and south is down. The cycles are placed 11 years apart. The lines are the drift tracks.</p>
              <p>Compare the start of each wing: its latitude, and how quickly the events start.</p>
            </>
          ),
        },
        result: [
          <>The real wings start at higher latitude and more sharply than the generated wings. A belt of fixed width may be the cause. Steps 17 and 18 test this.</>,
          <>This check is in sample. It is a check of physical plausibility, not held-out evidence.</>,
        ],
      },
    ],
    results: [
      {
        title: "Hold out each cycle in turn",
        task: 28,
        purpose: <>This is the first <Term k="heldOut">held-out score</Term> in the program. All earlier scores were in sample.</>,
        method: (
          <>
            Do <Term k="loco">leave-one-cycle-out</Term> on the {m.development_cycles.length} development cycles. For each fold, remove both wings of one cycle. On the other
            eight cycles, fit the clock timescale, the pooled shape and the map from A to a_hc again. Then fit the shift of each held-out wing from its own events, with the
            timescale fixed. Give the wing its amplitude from the area record. Score both wings.
          </>
        ),
        math: {
          terms: [
            ["j", "The held-out cycle."],
            ["μ_b⁽⁻ʲ⁾, θ⁽⁻ʲ⁾", "Clock timescale and shared shape, fitted without cycle j."],
            ["A_hc", "Area amplitude of the held-out wing."],
            ["b₀⁽⁻ʲ⁾, b₁⁽⁻ʲ⁾", "Amplitude map, fitted without cycle j."],
            ["T", `Length of the window: ${hi - lo} years.`],
            ["NLL_hc", <>Held-out <Term k="nll">NLL</Term> of one wing, in nats per hemicycle-year.</>],
          ],
          lines: [<>a_hc = exp(b₀⁽⁻ʲ⁾ + b₁⁽⁻ʲ⁾ · log A_hc)</>, <>NLL_hc = −log L_hc(a_hc | θ⁽⁻ʲ⁾) / T</>],
        },
        diagram: {
          title: "Diagram D · One fold, and the clock of the held-out wings",
          caption: "Real data from the nine folds of the constant-width model. Use the buttons to select the held-out cycle.",
          node: n.loco,
          read: (
            <>
              <p>
                Top: each box is one wing. Gold boxes are held out. Blue boxes train the fold. The dashed boxes are cycles {m.withheld_cycles.join(", ")}: they stay sealed and no
                fold uses them.
              </p>
              <p>
                Bottom: each row is one held-out wing. The open gold circle is the origin that the fold derived. The other dots are other possible origins, in days from it.
                The red dot is the 1.0 epoch. It is far from the fold origin, and the 1.0 fit used the held-out cycle. The blue dot is the origin from the fit on all 18 wings.
                It is close to the fold origin. Thus, in these folds, a fit on all wings would move the clock only a little.
              </p>
            </>
          ),
        },
        chart: chartBox(
          <>
            Each map is the held-out prediction for one wing, from the fold that left its cycle out, with the amplitude from the area record. The dots are the real events of
            the wing. Change the width rule to see the belt change shape.
          </>,
          n.beltMap,
        ),
        result: [
          <>
            Mean held-out NLL <strong>{d.locoMean.text}</strong> nats per hemicycle-year. The spread between wings ({d.locoSd.text}) is not an error bar on a model difference.
          </>,
          <>
            Count error {d.countErrMean.text} on average and {d.countErrMax.text} at worst. Root-mean-square error of the <Term k="w3Centroid">latitude centroid</Term>:{" "}
            {d.centroidRmse.text}°. Of the spread: {d.spreadRmse.text}°.
          </>,
          <>
            The held-out wing still sets its own time shift and gives its full-cycle area summary. Thus, this is a retrospective conditional test of the shape. It is not a
            forecast of a future cycle.
          </>,
        ],
      },
      {
        title: "Measure the cost of the amplitude from the area record",
        purpose: <>The held-out amplitude must come from somewhere. Compare two sources on the same wings.</>,
        method: (
          <>
            Score each held-out wing two times: with the amplitude from the area record, and with the amplitude fitted to the events of the wing. The second score is
            optimistic, because it uses the events that it scores. Subtract the two scores wing by wing: a <Term k="paired">paired difference</Term>.
          </>
        ),
        math: {
          terms: [
            ["NLL_area", "Held-out NLL with the amplitude from the area record."],
            ["NLL_own", "Held-out NLL with the amplitude fitted to the wing's own events."],
            ["D_hc", "Paired difference for one wing. Positive means that the area record is worse."],
          ],
          lines: [<>D_hc = NLL_area,hc − NLL_own,hc</>],
        },
        fig: {
          src: asset(3, "fig5_heldout.png"),
          title: "Figure 5 · The held-out scores",
          caption: "Left: held-out NLL of each wing, with the amplitude from the area record and from the wing itself. Centre: the score follows the event count. Right: the paired cost of the area record.",
          alt: "Three panels: held-out NLL per wing, held-out log-likelihood against event count, and paired differences",
          wide: true,
          read: (
            <>
              <p>Left: each pair of points is one wing. The dashed line is the in-sample score. Centre: each dot is one wing. Wings with more events have larger scores.</p>
              <p>Right: each bar is D_hc for one wing. A positive bar means that the area record gives a worse score.</p>
            </>
          ),
        },
        result: [
          <>
            The area record costs <strong>{d.areaCost.text}</strong> nats per hemicycle-year on average (standard error over 9 cycle averages: {d.areaCostSe.text}).
          </>,
          <>
            Without pairing, this difference would be invisible. The scores of single wings differ by approximately {d.locoSd.text}, because they depend mostly on the number
            of events.
          </>,
        ],
      },
      {
        title: "Compare the timing with a statistic without units",
        purpose: <>A 1D and a 2D log-likelihood cannot be ranked. The time-rescaling KS distance has no units. Thus, it can compare the belt with the gamma rates of Week 2.</>,
        method: (
          <>
            Integrate Λ over latitude to get the rate of the belt in time. <Term k="rescaling">Rescale</Term> the event times and calculate the <Term k="ks">KS distance</Term>{" "}
            against Exp(1) for each wing. Do the same for the gamma rates of Week 2, fitted to each wing alone.
          </>
        ),
        math: {
          terms: [
            ["λ_belt(s)", "Rate of the belt in time, in groups per year."],
            ["τᵢ", "Rescaled time of event i: the expected count up to sᵢ."],
            ["KS", "Largest difference between the distribution of the rescaled gaps and Exp(1)."],
          ],
          lines: [<>λ_belt(s) = ∫ Λ(|λ|, s) d|λ| over 0° to 60°</>, <>τᵢ = ∫ λ_belt(s) ds from −6 to sᵢ</>],
        },
        result: [
          <>
            Median KS distance: <strong>{d.ksBelt.text}</strong> for the pooled belt and {d.ksGamma.text} for the separate gamma rates. Each gamma rate has its own shape
            parameters for each wing.
          </>,
          <>These are in-sample descriptive distances. KS p-values on fitted data are not calibrated tests.</>,
        ],
      },
      {
        title: "Change the ruler, not the model",
        task: 29,
        purpose: <>A score can change with no change in the predictions. This anti-gaming check shows how much.</>,
        method: (
          <>
            Keep the fitted model and the observed events fixed. Change only the mesh, the latitude domain or the time window. Score again, in nats per hemicycle-year.
          </>
        ),
        math: {
          terms: [
            ["N_hc", "Number of wings: 18."],
            ["T", "Length of the time window, in years."],
            ["score", "Log-likelihood per hemicycle-year."],
          ],
          lines: [<>score = Σ_hc log L_hc / (N_hc · T)</>],
        },
        chart: chartBox(
          <>Each row keeps the fitted model and the events fixed. Only the calculation of the score changes.</>,
          <table className="ruler">
            <thead>
              <tr>
                <th scope="col">Scoring change</th>
                <th scope="col">Change in log-likelihood (nats per hemicycle-year)</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>Coarse 101 × 31 mesh instead of {mesh}</td>
                <td className="num up">+{d.coarseMesh.text}</td>
              </tr>
              <tr>
                <td>Latitude domain extended to 90°</td>
                <td className="num">{d.lat90.text}</td>
              </tr>
              <tr>
                <td>Time window extended to +15 years (the per-year divisor also changes)</td>
                <td className="num">{d.time15.text}</td>
              </tr>
            </tbody>
          </table>,
        ),
        result: [
          <>
            A coarse mesh raises the log-likelihood by <strong>{d.coarseMesh.text}</strong>. Latitude to 90° changes it by {d.lat90.text}. Time to +15 years changes it by{" "}
            {d.time15.text}. None of these is a better prediction.
          </>,
          <>Thus, every comparison must state its mesh, window, latitude domain and units.</>,
        ],
      },
    ],
    widths: [
      {
        title: "Measure how wide each wing is",
        task: 30,
        purpose: <>The generated wings start lower and less sharply than the real wings (Figure 4). A belt of fixed width may be the cause.</>,
        method: (
          <>
            Measure the latitude spread of each wing in two ways: the <Term k="w3RawSpread">raw spread</Term>, and the <Term k="w3ResidSpread">residual spread</Term> after the
            drift track at each event is subtracted. Fit a straight line to log spread against log event count, across the 18 wings.
          </>
        ),
        math: {
          terms: [
            ["N", "Number of events in the wing."],
            ["σ_raw", <><Term k="w3RawSpread">Raw spread</Term>, in degrees.</>],
            ["σ_resid", <><Term k="w3ResidSpread">Residual spread</Term>, in degrees.</>],
            ["β", "Slope of the line in log-log space."],
          ],
          lines: [<>σ_raw = SD of |λᵢ|</>, <>σ_resid = SD of (|λᵢ| − μ(sᵢ))</>, <>log σ ≈ β · log N + constant</>],
        },
        result: [
          <>
            Slopes: <strong>{d.slopeRaw.text}</strong> for the raw spread and <strong>{d.slopeResid.text}</strong> for the residual spread. Wings with more events are wider.
          </>,
          <>These are associations across 18 wings, not physical laws. Neither spread is a direct measurement of the belt width.</>,
        ],
      },
      {
        title: "Compare three width rules",
        task: 31,
        purpose: (
          <>
            There are two different ideas: stronger cycles have wider belts, or the belt is wider at high latitude. Held-out scores can compare them. Each new{" "}
            <Term k="widthRule">width rule</Term> adds one parameter.
          </>
        ),
        method: (
          <>
            Fit three width rules. Score each on the same held-out events, with the same clocks and folds. Compare each new rule with the constant width, wing by wing. Each fold
            calculates its own reference amplitude from its training wings.
          </>
        ),
        math: {
          terms: [
            ["w₀, w₁", "Parameters of the width rule. Shared by all wings."],
            ["a_ref", "Reference amplitude: the geometric mean of the training amplitudes of the fold."],
            ["gain", "NLL of the constant width minus NLL of the new rule, on the same wing. Positive is better for the new rule."],
          ],
          lines: [<>constant: w = w₀</>, <>amplitude: w = w₀ · (a_hc / a_ref)^w₁</>, <>latitude: w = w₀ + w₁ · μ(s)</>],
        },
        chart: chartBox(
          <>Each bar is the held-out gain of one wing against the constant width. Use the buttons to change the width rule. Both rules use the same scale.</>,
          n.widthGains,
        ),
        fig: {
          src: asset(3, "fig6_width_scaling.png"),
          title: "Figure 6 · Does the belt width vary?",
          caption: "Left: spread against event count, raw and residual. Centre: the three width rules, with the 1.0 rule. Right: paired held-out differences for each wing.",
          alt: "Three panels: spread against count on log axes, three width rules against belt latitude, and per-wing paired differences",
          wide: true,
          read: (
            <>
              <p>Left: each point is one wing, on log axes. The lines are the fitted slopes from step 17.</p>
              <p>Centre: the width of each rule against the latitude of the belt centre. Right: each bar is one wing. Negative is better than the constant width.</p>
            </>
          ),
        },
        result: [
          <>
            Amplitude rule: held-out NLL <strong>{d.ampHeld.text}</strong>, a mean gain of {d.ampGain.text} (median {d.ampMedian.text}, SE {d.ampSe.text}). It improves{" "}
            {amp.wings} wings and {amp.cycles} cycle averages. The largest gain of one wing is {d.ampBest.text}. Thus, the mean alone overstates the typical gain. Fitted
            exponent: {d.ampExponent.text}.
          </>,
          <>
            Latitude rule: held-out NLL {d.latHeld.text}, a mean gain of {d.latGain.text} (median {d.latMedian.text}, SE {d.latSe.text}). It improves {lat.wings} wings and{" "}
            {lat.cycles} cycle averages. Fitted rule: w ≈ {d.latW0.text} + {d.latW1.text} · μ degrees.
          </>,
          <>
            In sample, the amplitude rule scores {ampRow && conRow ? (ampRow["in sample logL/yr"] - conRow["in sample logL/yr"]).toFixed(4) : "…"} nats per hemicycle-year
            better than the constant width. None of the amplitude-width or latitude-width folds met the alternating stopping rule. The standard errors are descriptive.
          </>,
        ],
      },
    ],
  };
}

// The questions of the three discussion cells of the notebook (Sections 3, 5 to 7, and 8), with answers that
// the report and the notebook outputs support.
function qaGroups(m: Week3Metrics, d: Derived3): QaGroup[] {
  return [
    {
      title: "A field that nobody observes (steps 3 to 7)",
      items: [
        [
          "What makes B a latent variable, and not one more parameter?",
          <>
            <p>
              B would be an observable if an instrument measured the field below the surface at each latitude and time. Then we could fit the emission rule to pairs of field
              values and events.
            </p>
            <p>
              No instrument in this program measures B. The catalog gives only the times and latitudes of first observations. Thus, we learn about B only through Λ. Several
              combinations of field and emission give similar Λ. Thus, the fitted B is a model quantity in multiples of B_crit, not a field in gauss.
            </p>
          </>,
        ],
        [
          "Which change to B leaves every prediction the same, and what stays fixed?",
          <>
            <p>
              Take a hard threshold, Λ = c · max(B − B_crit, 0). Multiply B and B_crit by the same factor κ, and divide c by κ. Then Λ does not change. Thus, only the ratio
              B / B_crit has a meaning.
            </p>
            <p>
              In step 3, two starts reach the same score with different a and B_crit, and with the same ratio a / B_crit. Softplus has a fixed transition scale, so the change
              is not exact for it. Diagram B shows the difference.
            </p>
          </>,
        ],
        [
          "A flat direction can come from a model with too many parameters, or from weak data. What do we do about each?",
          <>
            <p>
              Too many parameters: two sets of values give exactly the same predictions. In step 2, a free track height and a common shift give the same curve. The gauge of B
              is another example. More data cannot fix this. We fix it by a choice: μ = 15° at s = 0, and B_crit = 1.
            </p>
            <p>
              Weak data: the data says little about one parameter. In Week 2, the onset of most wings was on the edge of the window. A choice cannot fix this. More data, or{" "}
              <Term k="pooling">pooling</Term> across wings, can help. Here, the pooled shape uses all 18 wings.
            </p>
          </>,
        ],
        [
          "Two consecutive wings both peak just below the critical field. What does each model predict?",
          <>
            <p>
              A hard threshold predicts no groups. The softplus rule of this notebook still emits below B_crit. At zero field, the fitted model gives {d.zeroFloor.text} expected
              groups per wing.
            </p>
            <p>
              The notebook tests peaks at 0.95, 0.80 and 0.60 times critical. In each case, the belt expects more events than a direct rate scaled down by the same factor.
              Most of the events of the belt come from the softplus floor, which is a property of the chosen rule. A record of very weak, overlapping cycles could separate the
              two models.
            </p>
          </>,
        ],
        [
          "What changes in the likelihood when the intensity gets a second dimension?",
          <>
            <p>The integral term becomes a double integral over latitude and time. The code estimates it on a fixed 2D mesh.</p>
            <p>
              Λ is in groups per degree per year. The rate of Week 2 was in groups per year. Thus, log Λ at an event has other units than log λ, and the two scores cannot be
              ranked. The KS distance in step 15 has no units. Thus, it can compare the two models.
            </p>
          </>,
        ],
      ],
    },
    {
      title: "Pooling, and what held out must mean (steps 8 to 16)",
      items: [
        [
          "Which parameters are shared, which stay with each wing, and what would show that pooling is wrong?",
          <>
            <p>
              Shared: k and θ of the time profile, μ_a and μ_b of the drift, the width w, and c. Each wing keeps only its amplitude a_hc. The rule: a parameter of shape is
              shared, and a parameter of size stays with the wing.
            </p>
            <p>
              Pooling gives each parameter more data: {d.events.text} events for six shared values. Errors that follow a property of the wing would show that one shared shape
              is wrong. Figure 4 shows one sign: the real wings start higher and more sharply. Steps 17 and 18 test if the width must change.
            </p>
          </>,
        ],
        [
          "Why hold out a whole cycle, and not one wing?",
          <>
            <p>
              The two wings of a cycle share the strength of the same global cycle. If the model trains on the north wing, it learns about the size of the south wing. Thus, to
              hold out only one wing withholds almost nothing.
            </p>
            <p>From Week 5, the models use the opposite hemisphere directly. Thus, the unit of validation must be the whole cycle.</p>
          </>,
        ],
        [
          "Is it a leak to take the held-out clock from ButterflAI 1.0? And from the wing's own events?",
          <>
            <p>
              1.0 fitted its epochs on all wings together. Thus, the held-out data already helped to set its own clock. That is a <Term k="leak">leak</Term>. Each fold now fits
              the shared timescale on the training cycles only (Diagram D).
            </p>
            <p>
              Then the held-out wing fits its own shift from its own events. The score is therefore conditional on that clock. It supports a claim about the shape of a wing
              whose start we know. It does not support a forecast of when a future cycle starts: a cycle that has not happened has no events to set its clock.
            </p>
          </>,
        ],
        [
          "Where should the amplitude of a held-out wing come from?",
          <>
            <p>
              From the events of the wing: this gives the best score that the shape can get, but it uses the events that it scores. From the area record: this summary comes
              from the same catalog and the full cycle, so it is also retrospective, but it does not use the scored events.
            </p>
            <p>
              The headline uses the area record. A small gap would mean that the area record predicts the amplitude well. A large gap would mean that the amplitude, not the
              shape, limits the score. The measured gap is {d.areaCost.text} nats per hemicycle-year.
            </p>
          </>,
        ],
        [
          "What can we check about a model that generates data?",
          <>
            <p>
              A generating model can make artificial data with a known answer, and the fitter must find that answer again (step 11). It can also draw a butterfly diagram to
              compare with the real one (step 12). A curve fitted through data can do neither.
            </p>
            <p>Close agreement shows that the fitter works and that the wings are plausible. It does not show that the Sun has this belt, or that the model predicts new cycles.</p>
          </>,
        ],
        [
          "The scores of single wings differ much more than the models do. How do we compare two models?",
          <>
            <p>
              The score of one wing depends mostly on its number of events and its intensity scale (Figure 5, centre). Thus, the spread between wings is large: {d.locoSd.text}.
            </p>
            <p>
              Score both models on the same wing, with the same events and clocks, and subtract. Then report the mean, the median, the count of wings that improve, and the
              standard error over the {m.development_cycles.length} cycle averages.
            </p>
          </>,
        ],
      ],
    },
    {
      title: "A width that changes, and why (steps 17 and 18)",
      items: [
        [
          "What sign do we expect for d log σ / d log N, and what does “spread” mean?",
          <>
            <p>
              A positive sign: strong wings have more events, and they look wider. There are two definitions. The raw spread includes the drift of the belt over the whole
              wing. The residual spread removes that drift.
            </p>
            <p>
              The belt width w is closer to the residual spread. But the residual spread also contains emission, truncation, observation effects and errors of the drift model.
              The measured slopes are {d.slopeRaw.text} (raw) and {d.slopeResid.text} (residual).
            </p>
          </>,
        ],
        [
          "With a fixed width, what does a higher amplitude do to the region that emits?",
          <>
            <p>
              The field is above B_crit where the Gaussian is above 1 / A. The half-width of that region is w · √(2 ln A). Thus, it grows only slowly with A. Diagram A shows
              the region at 2 and 100 times critical.
            </p>
            <p>
              Near the threshold, the threshold cuts near the centre, and the emission is narrower than w. Far above it, Λ is almost proportional to B, and the spread of the
              emission is close to w for every fitted wing. Thus, a fixed width cannot give a spread that grows with the wing.
            </p>
          </>,
        ],
        [
          "Wider in stronger cycles, or wider at higher latitude: how can we tell them apart?",
          <>
            <p>
              Both ideas give a positive correlation between spread and event count. The belt drifts toward the equator, and the spread of a wing is a mean over all the
              latitudes that it passes. A strong wing starts higher, so it covers more latitudes, also with the same width at each time.
            </p>
            <p>
              A test that can separate them: compare the spread at the same belt latitude in weak and strong wings. If the width follows the amplitude, strong wings are wider
              at the same latitude. If the width follows the latitude, they are not.
            </p>
          </>,
        ],
        [
          "How can a model that fits better in sample predict worse on held-out wings?",
          <>
            <p>
              A held-out wing gets its amplitude from the area record. In the amplitude rule, the amplitude sets the width as well as the size. Thus, an error in the
              predicted amplitude also gives an error in the width. The latitude rule depends only on the shared track.
            </p>
            <p>
              Thus, the amplitude rule is more exposed. In this run it still gains held out: mean {d.ampGain.text}, but median only {d.ampMedian.text}. A few wings give most of
              the mean. The latitude rule gains less, but more evenly.
            </p>
          </>,
        ],
        [
          "How do we decide between two rules, and what is the uncertainty?",
          <>
            <p>
              Use paired differences on the same wings. Calculate the standard error over the {m.development_cycles.length} cycle averages, because the north and south wings of
              a cycle are related. The folds share training data. Thus, this standard error is descriptive, not a significance test.
            </p>
            <p>
              Amplitude rule: mean gain {d.ampGain.text}, SE {d.ampSe.text}. Latitude rule: {d.latGain.text}, SE {d.latSe.text}. No fold of either rule met the alternating
              stopping rule. Thus, the ranking is a measured result for approximate fits, not a certified best rule.
            </p>
          </>,
        ],
      ],
    },
  ];
}

const CONCEPTS: { t: string; b: (sealed: string) => ReactNode }[] = [
  {
    t: "A field that nobody observes",
    b: () => (
      <>
        The <Term k="latentBelt">latent belt</Term> is a band of field below the surface. Its centre drifts toward the equator. No instrument in the data measures it. Only the
        events tell us about it.
      </>
    ),
  },
  {
    t: "A threshold makes events",
    b: () => (
      <>
        The <Term k="emission">threshold emission</Term> turns field into events. Above B<sub>crit</sub>, many groups come up. Below it, almost none. The smooth rule never gives
        exactly zero.
      </>
    ),
  },
  {
    t: "B needs fixed units",
    b: () => (
      <>
        Without a convention, B can grow while c becomes smaller, and the predictions almost do not change. That is a <Term k="gauge">gauge</Term>. B<sub>crit</sub> = 1 fixes
        the units, but it does not fix every trade-off.
      </>
    ),
  },
  {
    t: "A surface, not a curve",
    b: () => (
      <>
        The model is now an <Term k="surface">intensity surface</Term>: groups per degree per year. The units changed. Thus, the scores of this week cannot be compared with the
        scores of Week 2.
      </>
    ),
  },
  {
    t: "One shape, 18 sizes",
    b: () => (
      <>
        With <Term k="pooling">partial pooling</Term>, all wings share six shape values. Each wing adds one amplitude. Week 2 had a separate fit for each wing.
      </>
    ),
  },
  {
    t: "Hold out a whole cycle",
    b: (sealed) => (
      <>
        <Term k="loco">Leave-one-cycle-out</Term> removes both wings of a cycle. Each fold fits everything that comes from data again, the clock included. Cycles {sealed} stay
        sealed.
      </>
    ),
  },
];

function Header() {
  const reduce = useReducedMotion();
  return (
    <section id="question" className="hero week-hero" style={{ paddingBottom: "1rem" }}>
      <div className="wrap">
        <motion.div initial={reduce ? false : { opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6 }}>
          <div className="kicker">
            <span className="label">Week 3 · Phase A · Classical</span>
          </div>
          <h1>
            From rate to magnetic field, <em>and from 1D to 2D</em>
          </h1>
          <p className="lede" style={{ marginTop: "1.2rem" }}>
            <strong>The question:</strong> can a <Term k="latentBelt">latent magnetic belt</Term> with a buoyancy threshold explain the emergence rate and the butterfly wing?
          </p>
          <p>
            This week adds latitude. One drifting magnetic band, with a shared shape for all wings, becomes the model. Then, for the first time, whole cycles are held out, and
            the model is scored on events that it did not see.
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
  const failed = [folds, events].find((s) => s.status === "error");
  const failNote = failed?.status === "error" ? <p className="chart-note">Could not load the fold data ({failed.message}). Run <code>npm run extract</code> in site/.</p> : null;

  const nodes: Nodes = {
    beltMap:
      folds.status === "ready" && events.status === "ready" ? <BeltMap m={m} folds={folds.metrics} events={events.metrics} /> : failNote ?? <Pending what="the held-out belts" />,
    widthGains: folds.status === "ready" ? <WidthGains m={m} folds={folds.metrics} d={d} /> : failNote ?? <Pending what="the paired scores" />,
    loco: folds.status === "ready" ? <LocoDiagram m={m} folds={folds.metrics} /> : failNote ?? <Pending what="the folds" />,
  };
  const A = stages(m, d, nodes);
  const start = stageStarts(STAGE_ORDER, A);

  return (
    <>
      <Header />

      <section style={{ paddingTop: "1rem", paddingBottom: "2rem" }}>
        <div className="wrap">
          <Reveal>
            <div className="stats">
              <Stat value={m.events} format={(v) => fmt.int(Math.round(v))} label={`First observations in 18 development wings (cycles ${sealed} stay sealed)`} />
              <Stat value={d.locoMean.value} format={(v) => minus(v.toFixed(4))} label="Held-out NLL, constant width (nats per hemicycle-year)" />
              <Stat value={d.ampGain.value} format={(v) => v.toFixed(4)} label="Mean held-out gain when the width grows with amplitude" hot />
              <Stat value={Number.parseFloat(d.countErrMean.text)} format={(v) => v.toFixed(2)} unit="%" label="Mean error in the event count of a held-out wing" />
              <Stat value={Number.parseFloat(d.simL1Pct.text)} format={(v) => v.toFixed(2)} unit="%" label="Intensity error on data with a known answer (one trial)" hot />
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
          <div className="grid-3">
            {CONCEPTS.map((c, i) => (
              <Reveal key={c.t} delay={(i % 3) * 0.06} className="panel">
                <h3 style={{ marginBottom: ".6rem" }}>{c.t}</h3>
                <p style={{ marginBottom: 0 }}>{c.b(sealed)}</p>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      <section id="clock">
        <div className="wrap">
          <Reveal className="section-head">
            <span className="label">The clock</span>
            <h2>Fit the clock of each wing</h2>
            <p className="lede">
              The clock s starts when a wing crosses 15°. Nobody measured that date. Thus, the clock is part of the model, and we fit it with an error, before anything else.
            </p>
          </Reveal>
          <Steps steps={A.clock} start={start.clock} />
        </div>
      </section>

      <section id="model">
        <div className="wrap">
          <Reveal className="section-head">
            <span className="label">Model definition</span>
            <h2>From a rate to a belt, and from 1D to 2D</h2>
            <p className="lede">
              First, we test the belt idea in time only. Then we write the belt, the emission and the 2D likelihood, and we choose the mesh that calculates the integral.
            </p>
          </Reveal>
          <Steps steps={A.model} start={start.model} />
        </div>
      </section>

      <section id="fit">
        <div className="wrap">
          <Reveal className="section-head">
            <span className="label">Model fitting</span>
            <h2>One shape, eighteen amplitudes</h2>
            <p className="lede">All 18 development wings share six values. Each wing adds one amplitude. Then we measure what the mesh gives to the fit.</p>
          </Reveal>
          <Steps steps={A.fit} start={start.fit} />
        </div>
      </section>

      <section id="validate">
        <div className="wrap">
          <Reveal className="section-head">
            <span className="label">Method validation</span>
            <h2>Test the fitter on data with a known answer</h2>
            <p className="lede">The pooled fitter is new. We generate data from the fitted model, fit it again, and compare generated wings with real wings.</p>
          </Reveal>
          <Steps steps={A.validate} start={start.validate} />
        </div>
      </section>

      <section id="results">
        <div className="wrap">
          <Reveal className="section-head">
            <span className="label">Held-out results</span>
            <h2>The belt, scored on cycles that it did not see</h2>
            <p className="lede">
              Each of the {m.development_cycles.length} development cycles is held out in turn. Everything that comes from data is fitted again without it. Cycles {sealed} stay
              sealed.
            </p>
          </Reveal>
          <Steps steps={A.results} start={start.results} />
        </div>
      </section>

      <section id="widths">
        <div className="wrap">
          <Reveal className="section-head">
            <span className="label">Model comparison</span>
            <h2>Does the width of the belt change, and with what?</h2>
            <p className="lede">
              The scores differ much more between wings than between models. Thus, each comparison is a <Term k="paired">paired difference</Term> on each wing: the same events,
              the same clocks, three width rules.
            </p>
          </Reveal>
          <Steps steps={A.widths} start={start.widths} />
        </div>
      </section>

      <section id="analysis">
        <div className="wrap">
          <Reveal className="section-head">
            <span className="label">Interpretation</span>
            <h2>What the results show, and what they do not show</h2>
          </Reveal>
          <div className="grid-2">
            <Reveal className="panel">
              <h3 style={{ marginBottom: "1rem" }}>The results show</h3>
              <ul className="checklist">
                <li>In sample, one pooled belt with six shared values and one amplitude for each wing describes when and where the groups emerge.</li>
                <li>
                  On held-out cycles, the constant-width belt predicts the event count of a wing with a mean error of {d.countErrMean.text}. It predicts the latitude centroid
                  with a root-mean-square error of {d.centroidRmse.text}°.
                </li>
                <li>The pooled fitter recovers a known intensity surface with a mean error of {d.simL1Pct.text}, in one trial.</li>
                <li>Of the three width rules, the amplitude rule has the best mean held-out score. A few wings give most of its mean gain.</li>
                <li>A coarser mesh or a different domain changes the score with no change in the predictions.</li>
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

      <section id="questions">
        <div className="wrap">
          <Reveal className="section-head">
            <span className="label">Questions and answers</span>
            <h2>The questions before each analysis</h2>
            <p className="lede">The notebook asks these questions before each part of the analysis. The answers use the results on this page.</p>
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
                "Many fits did not converge",
                "Of 34 pooled fits, 25 did not meet the alternating stopping rule. This includes every amplitude-width and latitude-width fold. Longer runs of selected constant-width folds changed their scores by less than 0.0005. For the amplitude-width fold of cycle 12, the largest change was 0.00931.",
              ],
              [
                "Clock errors are not carried forward",
                "The time shift of each wing has an error of approximately a tenth of a year. The later fits use the clock as exact. The held-out wing also sets its own shift from its own events.",
              ],
              [
                "The amplitude comes from the same catalog",
                "The amplitude of a held-out wing comes from its full-cycle area record. That record is from the same catalog and uses the whole cycle. Thus, the test is retrospective.",
              ],
              [
                "Field units are a convention",
                "B_crit = 1 and α = 1 are fixed. Far above the threshold, the field amplitude and the emission scale can trade off. Thus, the raw field values are weakly identified.",
              ],
              [
                "First observation is not emergence",
                "First observations can be days later than the true emergence. Exposure is assumed complete for cycles 12–23 of this catalog. Records with the same time are ordered by a fixed rule.",
              ],
              [
                "A deterministic belt, and no longitude",
                "The belt has no random part. Stochastic fields are out of scope. Longitude is deferred to a later week. Selection of a width rule on these folds reuses the development set.",
              ],
            ]}
          />
        </div>
      </section>
    </>
  );
}
