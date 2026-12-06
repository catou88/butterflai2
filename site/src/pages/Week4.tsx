import type { ReactNode } from "react";
import { motion, useReducedMotion } from "motion/react";
import { LimitsGrid, QaList, Steps, stageStarts, type QaGroup, type Step } from "../components/AnalysisKit";
import { Leaderboard } from "../components/Leaderboard";
import { Reveal } from "../components/Reveal";
import { SeBars } from "../components/SeBars";
import { SectionRail, type RailStep } from "../components/SectionRail";
import { Stat } from "../components/Stat";
import { SumOfParts } from "../components/SumOfParts";
import { Term } from "../components/Term";
import { KnobDiagram, MeshDiagram, PairedDiagram, PoolingDiagram, ProtocolDiagram } from "../components/Week4Diagrams";
import { asset, useMetrics } from "../data/load";
import { challengers, derived4, variant, violations, WINGS, type Derived4, type Week4Metrics } from "../data/week4";
import "../styles/week4.css";

// Numbers come from metrics.json at run time, formatted once in data/week4.ts (derived4).
// Numbers that exist only in REPORT.md are quoted from it exactly; `npm run check` audits both.

// The stages of the page, in the order of the Week 4 notebook. The side timeline lists them.
const RAIL: RailStep[] = [
  { id: "question", label: "Understanding the problem" },
  { id: "ideas", label: "Key concepts" },
  { id: "data", label: "Data and baseline" },
  { id: "catalog", label: "Knob catalog" },
  { id: "method", label: "Scoring method" },
  { id: "results", label: "Results" },
  { id: "checks", label: "Checks" },
  { id: "analysis", label: "Interpretation" },
  { id: "questions", label: "Questions and answers" },
  { id: "limits", label: "Limitations" },
];

type StageId = "data" | "catalog" | "method" | "results" | "checks";
const STAGE_ORDER: StageId[] = ["data", "catalog", "method", "results", "checks"];

const fixed = (v: number, d: number) => v.toFixed(d).replace("-", "−");

function stages(m: Week4Metrics, d: Derived4): Record<StageId, Step[]> {
  const r = m.protocol_fingerprint.recipe;
  const sealed = r.withheld.join(", ");
  const mine = variant(m, m.submission.variant);
  const knob = variant(m, `${m.submission.my_knob.stage}-${m.submission.my_knob.values[0]}`);
  const plan = (n: string) => variant(m, n).fitted_parameters;
  const [amp, clock, rise] = violations(m);
  const plaus = m.submission.plausibility;
  const vs = challengers(m);

  return {
    data: [
      {
        title: "Select the development cycles",
        purpose: <>Keep the sealed cycles away from every fit and every score. Then a later test on them is still fair.</>,
        method: (
          <>
            Use the Week 1 event table: the <Term k="firstObs">first observation</Term> of each group, cycles 12–23, peak area above 30 <Term k="msh">MSH</Term>. This gives 22,122 events.
            Remove the <Term k="withheld">withheld cycles</Term> {sealed}. Nine development cycles remain. Each cycle has a north wing and a south wing.
          </>
        ),
        math: {
          lines: [<>development set = cycles 12–23 without {sealed}</>, <>units = 9 cycles × 2 hemispheres = {WINGS} wings</>],
          terms: [
            ["cycle", "One solar cycle, by its number."],
            ["wing", <>One <Term k="hemicycle">hemicycle</Term>: the north half or the south half of one cycle. It is the <Term k="replication">unit of replication</Term>.</>],
          ],
        },
        fig: {
          src: asset(4, "fig1_data.png"),
          title: "Figure 1 · Eighteen wings, and how much data each one is",
          caption: "All development events on the wing clock s, coloured by the amplitude from the area record. Right: the number of events in each wing.",
          alt: "Left: butterfly diagram of development events coloured by area amplitude. Right: bar chart of events per wing",
          wide: true,
          read: (
            <>
              <p>Left: each dot is one event. The horizontal axis is s, in years since the wing crossed 15°. North is up and south is down. The colour is the amplitude of the wing.</p>
              <p>Right: one bar for each wing. The longest bar is 19N. The shortest bar is 12N. The largest wing has approximately three times the events of the smallest wing.</p>
            </>
          ),
        },
        result: [
          <>
            <strong>16,611 events</strong> in {WINGS} wings. A wing has between 525 and 1,590 events. Cycles {sealed} are not fitted, not scored and not plotted.
          </>,
          <>
            One indirect path to the sealed cycles stays. The amplitude of a wing comes from a 365-day centred mean of the sunspot area. Near the edge of a cycle, this mean can include area
            from a sealed neighbour.
          </>,
        ],
      },
      {
        title: "Rebuild the clock and the baseline",
        purpose: <>Every variant this week is compared with the Week 3 model. Thus, the baseline must give the same score as in Week 3.</>,
        method: (
          <>
            Fit one shared drift track for all wings, and one time shift for each wing from its own events. This gives the clock <Term k="s">s</Term>. Then refit the Week 3 model with
            the new general fitter. The loss is the same <Term k="loglik">log-likelihood</Term> as in Weeks 2 and 3.
          </>
        ),
        math: {
          lines: [<>μ(s) = 15° · exp(−s / μ_b)</>, <>log L = Σᵢ log Λ(|λᵢ|, sᵢ) − ∫∫ Λ(|λ|, s) d|λ| ds</>],
          terms: [
            ["s", <>Years since the wing crossed 15°. A shift only. Never a fraction of the cycle length.</>],
            ["μ_b", "Drift timescale, in years. One value, shared by all wings."],
            ["μ(s)", "Mean latitude of the events at time s. It sets the clock."],
            ["|λᵢ|, sᵢ", "Unsigned latitude and time of event i."],
            ["Λ(|λ|, s)", <><Term k="surface">Intensity surface</Term>, in events per degree per year.</>],
            ["log L", "Log-likelihood of one wing. Higher is better."],
          ],
        },
        result: [
          <>
            The refit baseline scores <strong>{d.baseInSample.text}</strong> in sample (Week 3: −26.598) and <strong>{d.baseNll.text}</strong> held out (Week 3: −25.422) nats per{" "}
            <Term k="hemicycleYear">hemicycle-year</Term>.
          </>,
          <>The small held-out difference comes from a_ref. This reference amplitude is now calculated inside each fold, from the training wings only.</>,
        ],
      },
    ],
    catalog: [
      {
        title: "Write a library of time profiles",
        task: 32,
        purpose: (
          <>
            The <Term k="timeProfile">time profile</Term> is the first <Term k="knob">knob</Term> (level L1). It needs real alternatives on the same scale. One of them is a control that
            should lose.
          </>
        ),
        method: (
          <>
            Write five families: gamma (Week 3), Weibull, log-normal, <Term k="twoSided">two-sided</Term> and symmetric. The symmetric family is the control. Scale each family so that its
            peak is exactly 1. Do this analytically, from the position of the peak. Thus, the amplitude of a wing is its peak field, and the bound for <Term k="thinning">thinning</Term>{" "}
            stays exact.
          </>
        ),
        math: {
          lines: [<>x* = (k − 1) · θ</>, <>g(x) = (x / x*)^(k−1) · exp(−(x − x*) / θ),  x {">"} 0</>],
          terms: [
            ["x", "Years since the start of the window, x = s − s_A."],
            ["k, θ", "Shape and scale of the gamma. k is the rise parameter."],
            ["x*", "Position of the peak of the gamma."],
            ["g(x)", <>Gamma <Term k="timeProfile">time profile</Term>. g(x*) = 1 exactly. The other families use the same rule.</>],
          ],
        },
        result: [<>A check finds a peak of 1 for all five families, within 10⁻⁶. The two-sided family has 3 parameters. The other four have 2.</>],
      },
      {
        title: "Write the pooling plans",
        task: 33,
        purpose: (
          <>
            The second knob (L2) asks which shape parameters all wings share. Week 3 shared all of them. A wing has few events on its rising edge. Thus, one wing alone cannot fix its shape.
          </>
        ),
        method: (
          <>
            Write four plans. <em>shared</em>: one value for all {WINGS} wings. <em>hemi</em>: one value for the north and one for the south. <em>wing_rise</em>: the rise parameter for each
            wing. <em>wing_all</em>: every shape parameter for each wing. Write one flag that marks a plan with any per-wing parameter as conditional.
          </>
        ),
        diagram: {
          title: "Diagram A · Which wings share each parameter",
          caption: "Real plans and parameter counts from metrics.json. Use the buttons to change the plan. Click a cycle number to hold that cycle out.",
          node: <PoolingDiagram m={m} />,
          read: (
            <>
              <p>Each column is one wing. Each row is one parameter of the gamma profile. Cells with the same colour share one value. The dashed cells are the held-out cycle.</p>
              <p>
                In <em>shared</em> and <em>hemi</em>, the held-out wings take their values from the training wings. In <em>wing_rise</em> and <em>wing_all</em>, the red cells have no
                training value. They can only come from the events of the held-out wing. Thus, these two plans are <Term k="bound">bounds</Term>, not predictions.
              </p>
            </>
          ),
        },
        fig: {
          src: asset(4, "fig2_pooling_question.png"),
          title: "Figure 2 · One shape, or eighteen?",
          caption: "The time histogram of each wing, divided by its own peak.",
          alt: "Two panels of normalized time histograms for the nine northern and nine southern wings",
          wide: true,
          read: (
            <>
              <p>Left: the nine north wings. Right: the nine south wings. Each line is one wing, scaled so that its peak is 1.</p>
              <p>If all wings have one shape, the lines lie on top of each other. If the lines differ much, a shared shape loses information.</p>
            </>
          ),
        },
        result: [
          <>
            Fitted parameters: {plan("baseline")} (shared), {plan("pooling-hemi")} (hemi), {plan("pooling-wing_rise")} (wing_rise) and {plan("pooling-wing_all")} (wing_all).
          </>,
          <>The two per-wing plans are scored, but they are never ranked.</>,
        ],
      },
      {
        title: "Write five width rules",
        task: 34,
        purpose: (
          <>
            The third knob (L3) is the <Term k="widthRule">width rule</Term> of the belt. Week 3 found that the width grows with amplitude and with latitude. It could not say which
            rule to believe.
          </>
        ),
        method: (
          <>
            Write five rules with one signature. A rule that gives a width of zero or less returns “not a number”. Thus, the likelihood rejects those parameters. The piecewise rule joins
            two lines at 15°, and it stays continuous there.
          </>
        ),
        math: {
          lines: [
            <>constant: w = w₀</>,
            <>amplitude: w = w₀ · (a_hc / a_ref)^p</>,
            <>latitude: w = w₀ + w₁ · μ</>,
            <>combo: w = w₀ · (a_hc / a_ref)^p + w₁ · μ</>,
            <>piecewise: two lines in μ, joined at 15°</>,
          ],
          terms: [
            ["w", "Width of the belt across latitude, in degrees."],
            ["μ", "Latitude of the belt centre (the drift track) at time s, in degrees."],
            ["a_hc", <><Term k="amplitude">Amplitude</Term> of the wing.</>],
            ["a_ref", "Reference amplitude: the geometric mean of the training amplitudes. Calculated inside each fold."],
            ["w₀, w₁, p", "Fitted constants. w₀ is the width of a typical wing."],
          ],
        },
        result: [<>Five rules. The constant rule is the Week 3 model, with one width of 6.45°. The other four add one or two parameters.</>],
      },
      {
        title: "Write two emissions",
        task: 35,
        purpose: <>The fourth knob (L4) asks if the buoyancy threshold improves prediction. It is the only knob here that can change a statement about the Sun.</>,
        method: (
          <>
            Keep the Week 3 <Term k="emission">threshold emission</Term>. Add a direct emission with no threshold. Give each emission its exact maximum, for thinning. At the peak of g(s), on the
            drift track, the field is exactly a_hc. Thus, the maximum is the emission of a_hc.
          </>
        ),
        math: {
          lines: [<>threshold: Λ = c · softplus(B − B_crit)^α</>, <>direct: Λ = c · max(B, 0)</>, <>Λ_max = emission(a_hc)</>],
          terms: [
            ["B", <>Field of the <Term k="latentBelt">latent belt</Term>, in multiples of the critical field.</>],
            ["B_crit, α", <>Fixed conventions: B_crit = 1 and α = 1. They fix the <Term k="gauge">gauge</Term>. They are not knobs.</>],
            ["c", "One global scale, in events per degree per year."],
            ["Λ_max", "Largest value of Λ for one wing. Thinning uses it."],
          ],
        },
        result: [
          <>
            Week 3 fitted belts between 1.2 × 10⁴ and 3.6 × 10⁴ times critical. There, softplus(B − 1) ≈ B. Thus, the two emissions are almost the same on this catalog. They differ only near
            B = 1.
          </>,
          <>
            The direct emission has a <Term k="gauge">gauge</Term> freedom: c and all amplitudes can change together with no change in Λ. Only the ratios between amplitudes are{" "}
            <Term k="identifiability">identifiable</Term>.
          </>,
        ],
      },
      {
        title: "Add my own knob: a Student-t belt",
        task: 36,
        purpose: (
          <>
            Ask a question that no shipped knob asks: {m.submission.my_knob.question.split("?")[0]}? The <Term k="beltProfile">belt profile</Term> stage had one value. A second value
            makes it a knob (level L5).
          </>
        ),
        method: (
          <>
            Add a <Term k="studentT">Student-t belt</Term> as a second value of the profile stage. It has the same peak, 1 at the track, but heavier tails. It adds one parameter, ν. The
            default value stays the Gaussian. Thus, the baseline model does not change. I wrote the expected result before the knob was scored.
          </>
        ),
        math: {
          lines: [<>Gaussian: P(δ) = exp(−δ² / 2w²)</>, <>Student-t: P(δ) = (1 + δ² / (ν · w²))^(−(ν + 1)/2)</>],
          terms: [
            ["δ", "Distance from the belt centre in latitude, δ = |λ| − μ(s), in degrees."],
            ["w", "Width (Gaussian) or scale (Student-t) of the belt, in degrees."],
            ["ν", "Tail parameter. A small ν gives heavy tails. As ν becomes very large, the Student-t becomes the Gaussian."],
            ["P(δ)", "Belt profile. P(0) = 1 for both."],
          ],
        },
        fig: {
          src: asset(4, "fig3_knob_catalog.png"),
          title: "Figure 3 · The knobs, before any of them is scored",
          caption: "(a) Five time profiles over the real 19N wing. (b) Five width rules against the spread in the data. (c) The two emissions. (d) The four pooling plans. (e) My knob before fitting. Last panel: the catalog.",
          alt: "Six panels: time profiles, width rules, emission curves, a pooling grid, Gaussian and Student-t profiles, and the knob catalog",
          wide: true,
          read: (
            <>
              <p>(a) The grey steps are the real 19N wing. The coloured lines are the five profiles at their start values. (b) The black dots are the spread in the data at each latitude.</p>
              <p>(c) The two emissions agree above B ≈ 10 and differ near B = 1. (e) The two belt profiles are almost the same near the centre. The Student-t is higher in the tails.</p>
            </>
          ),
        },
        result: [
          <>The default spec gives the baseline intensity exactly, at every mesh node. Thus, a change in score belongs to the knob.</>,
          <>
            Expected before scoring: “{m.submission.my_knob.expected}”
          </>,
        ],
      },
      {
        title: "Look at the intensity surface",
        purpose: <>Every number this week describes this surface. Thus, look at it before any score.</>,
        method: (
          <>
            Draw the fitted baseline <Term k="surface">intensity surface</Term> for the strongest wing and for the weakest wing, with their events on top. Then draw the strongest wing with the{" "}
            <Term k="studentT">Student-t belt</Term>.
          </>
        ),
        fig: {
          src: asset(4, "fig4_surface.png"),
          title: "Figure 4 · The intensity surface",
          caption: "The fitted baseline for the strongest wing (19N) and the weakest wing (12N), with their events, and 19N with the Student-t belt.",
          alt: "Three heat maps of the intensity surface with events",
          wide: true,
          read: (
            <>
              <p>The colour is Λ, in events per degree per year. The dots are the real events. The horizontal axis is s and the vertical axis is |λ|.</p>
              <p>The colour scales differ: the 19N peak is approximately three times the 12N peak. The shape is the same, because the baseline shares one shape and one width.</p>
            </>
          ),
        },
        result: [<>The belt starts near 25° to 30° before s = 0 and moves toward the equator. Some events lie far from the bright core. The Student-t belt gives these events more intensity.</>],
      },
    ],
    method: [
      {
        title: "Build the runner, the folds and the fingerprint",
        task: 37,
        purpose: (
          <>
            Score every variant in the same way. Results from different runs can be compared only if they use the same ruler. The <Term k="fingerprint">protocol fingerprint</Term> proves
            this.
          </>
        ),
        method: (
          <>
            Fit each variant in sample on all {WINGS} wings. Then score it by <Term k="loco">leave-one-cycle-out</Term> on the nine folds. Inside each fold, calculate three things again from
            the training wings only: the clock, the shape and a_ref. Keep the fitted parameters of each fold. Save the result under the variant name, and skip a variant that is already saved.
            Each fold starts from the in-sample fit (a <Term k="foldWarmStart">fold warm start</Term>).
          </>
        ),
        math: {
          lines: [
            <>∫∫ Λ ≈ Σⱼ Σₖ uⱼ · vₖ · Λ(|λ|ₖ, sⱼ)</>,
            <>NLL_h = −log L_h / T</>,
          ],
          terms: [
            ["sⱼ, |λ|ₖ", <>Nodes of the fixed <Term k="quadrature">quadrature</Term> mesh: {r.mesh[0]} times in s and {r.mesh[1]} latitudes in |λ|.</>],
            ["uⱼ, vₖ", "Trapezoid weights of the nodes."],
            ["log L_h", "Log-likelihood of held-out wing h, with this mesh."],
            ["T", <>Length of the time window: {r.window[1] - r.window[0]} years.</>],
            ["NLL_h", <>Held-out <Term k="nll">NLL</Term> of wing h, in nats per <Term k="hemicycleYear">hemicycle-year</Term>. Lower is better.</>],
          ],
        },
        diagram: {
          title: "Diagram B · The fixed global quadrature mesh",
          caption: "Schematic intensity on the real protocol mesh. Use the buttons to change the mesh or the window.",
          node: <MeshDiagram m={m} />,
          read: (
            <>
              <p>The light lines show every few nodes of the mesh. The orange cells are a schematic intensity on the fitted baseline drift track. The dashed box is the protocol window.</p>
              <p>
                Select “Coarser mesh” or “Wider window”. The model stays the same, but the integral ∫∫Λ changes. Thus, the score changes. The fingerprint also changes, and the class
                scoreboard refuses the row. Mesh resolution becomes a knob only in Phase B.
              </p>
            </>
          ),
        },
        result: [
          <>
            All {d.variants.text} share the fingerprint <code>{d.digest.text}</code>: mesh {r.mesh[0]} × {r.mesh[1]}, |λ| {r.domain[0]}–{r.domain[1]}°, s {fixed(r.window[0], 0)} to +
            {r.window[1]} years, folds {r.folds.join(", ")}.
          </>,
          <>
            The <Term k="ks">KS</Term> metric uses the <Term k="marginalIntensity">marginal intensity</Term> on a 4001-node time axis. Each event gets the same random position inside its day in
            every variant. Thus, two variants never differ only by a random draw.
          </>,
        ],
      },
      {
        title: "Price the menu, then choose it",
        task: 38,
        purpose: <>A menu that cannot run in the time available is not a plan. Thus, estimate the cost of each variant before it runs.</>,
        method: (
          <>
            Time one <Term k="sweep">sweep</Term> of the pooled fit for three variants on this machine. Scale the others by their number of shared parameters. Multiply by the number of sweeps that
            the runner does. Then choose the menu: every <Term k="ablation">one-knob ablation</Term> in the catalog, my knob included.
          </>
        ),
        math: {
          lines: [<>sweeps per variant = 3 + 9 · 2 · 16/18 = 19</>, <>cost ≈ (time of one sweep) × 19</>],
          terms: [
            ["3", "In-sample sweeps on 18 wings."],
            ["9 · 2 · 16/18", "Nine folds, two sweeps each, on 16 of the 18 wings."],
          ],
        },
        diagram: {
          title: "Diagram C · One knob per variant",
          caption: "Real variants from metrics.json. Click a variant to see which stages it changes.",
          node: <KnobDiagram m={m} />,
          read: (
            <>
              <p>
                Each card is one stage of the model. A gold card is a stage that the variant changes. The struck-through text is the baseline value. A red card is a stage fitted on the scored
                wing.
              </p>
              <p>
                With one gold card, the variant is an <Term k="ablation">ablation</Term>. With two or more, it is a <Term k="candidate">candidate</Term>. The drift track and the gate have only
                one value. Thus, they are not knobs, and they never change.
              </p>
            </>
          ),
        },
        fig: {
          src: asset(4, "fig5_cost.png"),
          title: "Figure 5 · Estimated cost against real cost",
          caption: "Estimated seconds for each variant against the seconds the runner took. The colour is the number of fitted parameters.",
          alt: "Scatter of actual against estimated seconds for each variant, coloured by fitted parameters",
          read: (
            <>
              <p>Each dot is one variant. The dashed line is a perfect estimate. A dot above the line took longer than the estimate.</p>
              <p>All dots are above the line. Many variants ran at the same time on one machine, and each run was slower.</p>
            </>
          ),
        },
        result: [
          <>The menu has 14 variants: the baseline, ten shipped one-knob ablations, my knob and the two bounds. The cache holds {m.variants_cached} variants in all.</>,
          <>The estimate was about 25–58 s for each one-knob variant. Real runs took 44–438 s, mainly because up to 13 variants ran at the same time (Figure 5).</>,
        ],
      },
    ],
    results: [
      {
        title: "Rank the variants by paired difference",
        task: 39,
        purpose: (
          <>
            Find which knobs improve held-out prediction. The scores of two wings differ much more than the scores of two models. Thus, a simple mean over wings cannot show the small
            differences.
          </>
        ),
        method: (
          <>
            For each variant, subtract the baseline score from the variant score on each wing. This is the <Term k="paired">paired difference</Term>. Give its mean, its{" "}
            <Term k="pairedSe">paired standard error</Term>, its median and the number of wings that improve. Read them together. Under the <Term k="seRule">standard-error rule</Term>, a gain
            smaller than its standard error is a tie. Put the bounds under the ranked rows, with no rank.
          </>
        ),
        math: {
          lines: [<>Δ_h = NLL_h(variant) − NLL_h(baseline)</>, <>gain = −mean(Δ_h)</>, <>SE = sd(Δ_h) / √{WINGS}</>, <>tie if |gain| ≤ SE</>],
          terms: [
            ["h", <>One of the {WINGS} held-out wings.</>],
            ["Δ_h", "Paired difference on wing h. Negative means the variant is better."],
            ["gain", "Mean improvement over the baseline, in nats per hemicycle-year. Positive is better."],
            ["SE", "Standard error of the mean paired difference."],
          ],
        },
        diagram: {
          title: "Diagram D · Why we pair, and when a gain is a tie",
          caption: "Real values from metrics.json. Click a row to move panel 2.",
          node: <PairedDiagram m={m} />,
          read: (
            <>
              <p>
                Panel 1: each dot is the held-out score of one wing for my model. The dots spread over tens of nats, because a wing with more events has a larger log-likelihood. The gold bar has
                the length of my mean gain. It is very short at this scale.
              </p>
              <p>
                Panel 2: the dot is the mean gain of the selected row and the line is ± one SE. The grey band is the tie zone. A dot inside the band is a tie. A dot to the right of the band is a
                win, and a dot to the left is a loss.
              </p>
            </>
          ),
        },
        chart: (
          <Reveal className="panel astep-chart">
            <p className="astep-chart-note">The leaderboard. Rank by mean gain, median gain or KS distance, and select a row to read its details. The two bounds are at the bottom, with no rank.</p>
            <Leaderboard m={m} />
          </Reveal>
        ),
        result: [
          <>
            The width that grows with amplitude has the largest mean gain alone, <strong>{d.ampAlone.text}</strong>, but its median is only {d.ampAloneMedian.text}. A few strong wings carry it.
            The piecewise width gains {d.piecewiseAlone.text}, with about half the standard error ({d.piecewiseSe.text}).
          </>,
          <>
            My knob gains {d.knobGain.text} ± {d.knobSe.text} ({d.knobZ.text} standard errors), better on {d.knobBetter.text} wings. It is the most consistent ablation.
          </>,
          <>
            The symmetric control loses by {d.symmetricLoss.text}, as a control should. The direct emission is a tie. The bounds gain 3.054 (wing_rise) and 3.685 (wing_all), but they are not
            ranked.
          </>,
        ],
      },
      {
        title: "Compare the two metrics",
        purpose: (
          <>
            The held-out NLL scores where and when groups appear. The <Term k="ks">KS</Term> statistic uses only the <Term k="marginalIntensity">marginal intensity</Term>. Thus, it sees only
            the times. A knob that moves one metric and not the other shows where it acts.
          </>
        ),
        method: <>Rank the ranked rows by held-out NLL and by median KS. Put the two ranks side by side. Never average the two metrics.</>,
        fig: {
          src: asset(4, "fig6_board.png"),
          title: "Figure 6 · The leaderboard, three ways",
          caption: "(a) Paired held-out difference against the baseline for every wing and variant. Negative is better. (b) Median KS distance. (c) Rank by NLL against rank by KS.",
          alt: "Three panels: per-wing paired differences per variant, median KS bars, and a rank-against-rank scatter",
          wide: true,
          read: (
            <>
              <p>(a) Each small dot is one wing. The black diamond is the mean. A row with its dots spread wide has a large standard error.</p>
              <p>(b) Shorter bars are better. The dashed line is the baseline. (c) A dot on the dashed line has the same rank on both metrics. A dot far from the line is a knob that acts on one metric only.</p>
            </>
          ),
        },
        result: [
          <>Knobs that act on latitude (the width rules and my knob) improve the NLL with little change in KS. The two-sided time profile gives the best KS of the honest ablations: {d.twoSidedKs.text}.</>,
          <>
            My model has a median KS of {d.myKs.text} against {d.baseKs.text} for the baseline. Every honest model passes KS at 5% in only 7 to 9 of the {WINGS} wings. Thus, the time profile is
            the weak part.
          </>,
        ],
      },
      {
        title: "Combine the winners",
        task: 40,
        purpose: <>One-knob rows show which knob did what. They are almost never the best model. Thus, combine the knobs that won, and fit them together.</>,
        method: (
          <>
            For each stage, keep the ablation value with the best mean gain, if that gain is positive. Remove a knob that only ties, by the <Term k="seRule">standard-error rule</Term>. Then
            test four other <Term k="candidate">candidates</Term> against the result. Adopt a candidate only if it beats the current model by more than the SE of their paired difference.
          </>
        ),
        math: {
          lines: [<>adopt a value if gain {">"} SE</>, <>sum of parts = Σ (gain of each knob alone)</>, <>shortfall = sum of parts − gain together</>],
          terms: [
            ["gain", "Mean paired gain over the baseline, from the ablation table."],
            ["SE", "Its paired standard error."],
          ],
        },
        chart: (
          <Reveal className="panel astep-chart">
            <p className="astep-chart-note">The three knobs alone, their sum, and the model that uses all three. Gains are in nats per hemicycle-year. The whisker is ± one paired standard error.</p>
            <SumOfParts m={m} d={d} />
          </Reveal>
        ),
        fig: {
          src: asset(4, "fig7_sum_of_knobs.png"),
          title: "Figure 7 · Knobs alone, added up, and together",
          caption: "Paired gain over the baseline for three knobs alone, their sum, and the model that uses all three, with its standard error.",
          alt: "Bar chart of five paired gains with an error bar on the combined model",
          read: (
            <>
              <p>The first three bars are the knobs alone. The fourth bar is their sum. The last bar is the combined model.</p>
              <p>The last bar is shorter than the fourth. Thus, the knobs overlap when they are used together.</p>
            </>
          ),
        },
        result: [
          <>
            The direct emission ties ({d.directGain.text} ± {d.directSe.text}), so the threshold stays. No candidate beats the result. My model gains <strong>{d.myGain.text} ± {d.mySe.text}</strong>{" "}
            over the baseline, median {d.myMedian.text}, better on {d.myBetter.text} wings.
          </>,
          <>
            The three knobs alone add up to {d.sumOfParts.text}. Together they gain {d.myGain.text.replace("+", "")}: {d.shortfall.text} less. Inside the combination, my knob is still worth{" "}
            {d.knobInside.text} ± {d.knobInsideSe.text} ({d.knobInsideZ.text} SE).
          </>,
          <>
            The four challengers: {vs.map((c, i) => (
              <span key={c.name}>
                {i > 0 && "; "}
                {c.name.split("__").map((p) => p.split("-")[1]).join(" + ")} is worse by {c.diff.toFixed(3)} ± {c.se.toFixed(3)}
              </span>
            ))}
            .
          </>,
        ],
      },
      {
        title: "Check my knob against its prediction",
        task: 36,
        purpose: <>A prediction written before the score shows if I understood what I built. Thus, compare each part of the prediction with the outcome.</>,
        method: <>Take the expected result from Task 36. Compare it with the paired gain, the KS and the fitted parameters of the one-knob row.</>,
        result: [
          <>
            <strong>Gain:</strong> {d.knobGain.text} ± {d.knobSe.text}, better on {d.knobBetter.text} wings. That is about ten times the prediction. More of the likelihood is in groups several
            degrees from the track than I expected.
          </>,
          <>
            <strong>KS:</strong> no change ({d.knobKs.text} against {d.baseKs.text}), as predicted. The knob changes only latitude, and KS sees only times.
          </>,
          <>
            <strong>Width:</strong> w fell from {d.baseWidth.text}° to {knob.fitted_stage_params.width[0].toFixed(2)}°, with ν = {d.nuAlone.text}. For a Student-t, w is a scale, not a standard
            deviation. The effective spread is about 6.6°, a little wider. Thus, the belt has a narrower core and heavier tails, not a narrower spread.
          </>,
        ],
      },
    ],
    checks: [
      {
        title: "Break the protocol on purpose",
        task: 41,
        purpose: (
          <>
            Measure what the protocol protects. A <Term k="leak">leak</Term> can improve the score without any better prediction. This is <Term k="metricGaming">metric gaming</Term>.
          </>
        ),
        method: (
          <>
            Score the same fitted model three wrong ways. Each way lets the held-out wing give something to its own prediction. (1) Fit its amplitude on its own events. (2) Take its clock from
            the all-data alignment. (3) Fit its rise on its own events (<em>wing_rise</em>). Compare each gain with the <Term k="halfNat">half-nat rule</Term>.
          </>
        ),
        math: {
          lines: [<>bought = NLL(honest) − NLL(violation)</>, <>half-nat rule = 0.5 / T = {d.halfNat.text}</>],
          terms: [
            ["NLL", "Mean held-out NLL over the 18 wings, in nats per hemicycle-year."],
            ["T", <>Window length, {r.window[1] - r.window[0]} years.</>],
            ["0.5", <>Expected gain from one parameter fitted on the scored data, in nats (the <Term k="halfNat">half-nat rule</Term>).</>],
          ],
        },
        diagram: {
          title: "Diagram E · What the held-out wing may give to its own score",
          caption: "Real values from the Task 41 table. Use the buttons to apply one violation.",
          node: <ProtocolDiagram m={m} halfNat={d.halfNat.value} best={d.myGain.value} />,
          read: (
            <>
              <p>Each row is one thing that a held-out wing needs. The blue pill is the honest source. A violation replaces one source with the red pill.</p>
              <p>The values under the rows show the score that the violation buys, and its size relative to the half-nat rule and to my honest gain.</p>
            </>
          ),
        },
        chart: (
          <Reveal className="panel astep-chart">
            <p className="astep-chart-note">The score bought by each violation (red) and earned by my model (gold), with ± one standard error. The dashed line is the half-nat rule.</p>
            <SeBars
              label="Score bought by three protocol violations and earned by the best honest model"
              rows={[
                { key: "rise", label: "Rise fitted on the scored wing", value: rise.bought, text: d.riseBought.text, se: rise.se, tone: "bad" },
                { key: "amp", label: "Amplitude fitted on held-out events", value: amp.bought, text: d.ampBought.text, se: amp.se, tone: "bad" },
                { key: "clock", label: "Clock from all the data", value: clock.bought, text: d.budgetBought.text, se: clock.se, tone: "bad" },
                { key: "honest", label: "Best honest model (mine)", value: d.myGain.value, text: d.myGain.text.replace("+", ""), se: mine.paired_se, tone: "warm" },
              ]}
              reference={{ value: d.halfNat.value, label: `Half a nat per fitted parameter: ${d.halfNat.text} per hemicycle-year` }}
              caption="Nats per hemicycle-year bought (red) or earned (gold), with ± one standard error."
            />
          </Reveal>
        ),
        fig: {
          src: asset(4, "fig8_protocol.png"),
          title: "Figure 8 · What the protocol is worth",
          caption: "The score bought by three protocol violations, against the gain of the best honest model. The dashed line is half a nat per fitted parameter.",
          alt: "Horizontal bars for three violations and the best honest model, with error bars",
          read: (
            <>
              <p>Red bars: score bought by a violation. Green bar: score earned by my model. The whiskers are ± one standard error.</p>
              <p>Violation 3 is longer than the green bar. Violation 1 is far to the right of the dashed line. Violation 2 is near zero.</p>
            </>
          ),
        },
        result: [
          <>
            Fitting the rise on the scored wing buys <strong>{d.riseBought.text} ± {d.riseSe.text}</strong>, about three times my honest gain. Fitting the amplitude on held-out events buys{" "}
            {d.ampBought.text}, better on {amp.better}/{WINGS} wings: about ten times the half-nat rule. The all-data clock buys {d.budgetBought.text}, about one SE.
          </>,
          <>
            The notebook text quotes 1.94 for violation 3. I measured 3.05. The cause is not known. The conclusion does not change: this violation buys more than any honest model.
          </>,
        ],
      },
      {
        title: "Generate a held-out cycle",
        task: 42,
        purpose: (
          <>
            The leaderboard does not know what a butterfly diagram looks like. Thus, generate a cycle that the model never saw, and compare it with the real cycle. Cycle {plaus.cycle} is the
            strongest development cycle.
          </>
        ),
        method: (
          <>
            Take the fold that never saw cycle {plaus.cycle}. Build its intensity with that fold's own parameters. Simulate each wing by <Term k="thinning">thinning</Term>. Compare three
            quantities that are not the likelihood: the count, the latitude centroid and the latitude spread.
          </>
        ),
        math: {
          lines: [<>keep a proposal with probability Λ(|λ|, s) / Λ_max</>, <>count = ∫∫ Λ d|λ| ds</>],
          terms: [
            ["Λ_max", "Exact maximum of the intensity, from Task 35."],
            ["centroid", "Mean |λ| under the model, in degrees."],
            ["spread", "Standard deviation of |λ| under the model, in degrees."],
          ],
        },
        chart: (
          <Reveal className="panel astep-chart">
            <p className="astep-chart-note">Cycle {plaus.cycle}, held out. Each cell gives the model value, then the observed value.</p>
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
                  {plaus.table.map((t) => (
                    <tr key={t.hemicycle}>
                      <td>{t.hemicycle}</td>
                      <td className="num">
                        {Math.round(t.predicted)} / {Math.round(t.observed)}
                      </td>
                      <td className="num">
                        {t.centroid_model.toFixed(1)}° / {t.centroid_obs.toFixed(1)}°
                      </td>
                      <td className="num">
                        {t.spread_model.toFixed(1)}° / {t.spread_obs.toFixed(1)}°
                      </td>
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
        ),
        fig: {
          src: asset(4, "fig9_cycle19.png"),
          title: "Figure 9 · Cycle 19, held out",
          caption: "Top: the real cycle 19. Middle and bottom: cycles generated by my model and by the baseline, both from the fold that never saw cycle 19.",
          alt: "Three butterfly diagrams of cycle 19: observed, generated by my model, generated by the baseline",
          wide: true,
          read: (
            <>
              <p>Each panel is one butterfly diagram on the clock s. North is up. Compare where the dots start, how wide the band is, and where the dots stop.</p>
              <p>The real cycle stops at about s = +5.5 yr. Both generated cycles continue to about s = +8 to +9 yr.</p>
            </>
          ),
        },
        result: [
          <>My model fixes about half the spread error. The baseline gives the same 7.0° for every wing. My model gives 7.6° for cycle 19.</>,
          <>Neither model fixes the centroid. Cycle 19 emerges about 1.6° further from the equator than either model predicts.</>,
          <>The real cycle 19 stops emerging by s ≈ +5.5 yr. Both generated cycles continue to s ≈ +8–9 yr.</>,
        ],
      },
      {
        title: "Map where the model is wrong",
        purpose: <>Two butterfly diagrams side by side look similar to the eye. A difference map shows where the model is wrong.</>,
        method: <>Integrate the intensity over each bin of a coarse grid. Subtract this expected count from the observed count in the same bin. Add the bins over latitude and over time.</>,
        math: {
          lines: [<>residual(bin) = observed(bin) − ∫∫_bin Λ d|λ| ds</>],
          terms: [["bin", "One cell of a coarse grid in s and |λ|."]],
        },
        fig: {
          src: asset(4, "fig10_cycle19_difference.png"),
          title: "Figure 10 · Where my model is wrong about cycle 19",
          caption: "Top: observed minus expected events in each bin, for 19N and 19S. Bottom: both wings together, in time and in latitude.",
          alt: "Two residual heat maps for 19N and 19S, and time and latitude histograms with the model curve",
          wide: true,
          read: (
            <>
              <p>Top: red means more events than the model expects. Blue means fewer. Bottom: the grey bars are observed and the red line is the model.</p>
              <p>The red cells are early (s below 0) and at high latitude. The blue cells are later. Thus, the real cycle is earlier and further from the equator than the model.</p>
            </>
          ),
        },
        result: [
          <>
            The time profile and the drift track are the same for every cycle strength. A strong cycle is known to start at higher latitude and to evolve faster. No knob in the catalog lets the
            model say this. The next knob to try is a time scale or a drift that depends on amplitude.
          </>,
          <>The count errors are −9% north and +12% south. The amplitude map from the area record is one possible cause. This was not tested.</>,
        ],
      },
      {
        title: "Write the submission",
        task: 43,
        purpose: <>The class <Term k="leaderboard">leaderboard</Term> must decide if a row belongs in the same table. Thus, each submission carries its own evidence.</>,
        method: (
          <>
            Write one report file with four parts: what the model is, what it scored, what the held-out wing gave to its own score, and the fingerprint. Refuse to write a report if the
            fingerprint differs from the protocol. Merge the reports of the class, and refuse any row with another fingerprint.
          </>
        ),
        result: [
          <>
            Submitted: one model, chosen from {m.variants_cached} variants, with {m.submission.fitted_parameters} fitted parameters, fingerprint <code>{d.digest.text}</code>.
          </>,
          <>A test row scored with a wider window is refused, not ranked. It would have won by five nats.</>,
        ],
      },
    ],
  };
}

// The questions from the four discussion cells of the notebook (sections 3, 6, 7 and 8), with answers
// that the results support.
function qaGroups(m: Week4Metrics, d: Derived4): QaGroup[] {
  const base = variant(m, "baseline");
  const hemi = variant(m, "pooling-hemi");
  const sealed = m.protocol_fingerprint.recipe.withheld.join(", ");
  return [
    {
      title: "Choosing the experiments, and my own knob (steps 3 to 10)",
      items: [
        [
          "What can we conclude from two models that differ in one knob, and from two that differ in three?",
          <>
            <p>With one knob, the difference in score belongs to that knob. This is an <Term k="ablation">ablation</Term>. It answers “which knob did it?”.</p>
            <p>
              With three knobs, we can say which model is better, but we cannot say which knob caused the gain. This is a <Term k="candidate">candidate</Term>. It answers “which model is
              best?”. Thus, the board keeps the two kinds of row and labels them.
            </p>
          </>,
        ],
        [
          "Which variants did I run, and why not fewer?",
          <>
            <p>
              Every one-knob ablation in the catalog, my knob included, plus the baseline and later the candidates of step 13. The cache holds {m.variants_cached} variants. The cost of each
              variant was a few minutes on one machine. Thus, nothing on the one-knob list was left out.
            </p>
            <p>The whole grid is too large to run. The ablations are the part of the grid that we can interpret.</p>
          </>,
        ],
        [
          "What is my own knob, and what did I expect?",
          <>
            <p>
              A <Term k="studentT">Student-t belt</Term> across latitude. It asks if more groups appear far from the belt centre than a Gaussian allows. Its default value is the Gaussian, so the
              baseline does not change.
            </p>
            <p>
              I expected a small gain, a few hundredths of a nat, and no change in KS. The gain was {d.knobGain.text} ± {d.knobSe.text}, and KS did not change. Step 14 gives the details.
            </p>
          </>,
        ],
        [
          "What can each metric see, and which variant moves one metric but not the other?",
          <>
            <p>
              The held-out NLL scores the whole intensity surface: how many groups, when, and at what latitude. The <Term k="ks">KS</Term> statistic uses the{" "}
              <Term k="marginalIntensity">marginal intensity</Term>. Thus, it sees only the times.
            </p>
            <p>
              My knob changes only latitude. It improves the NLL by {d.knobGain.text}, but KS stays at {d.knobKs.text}. The two-sided time profile acts on time and gives the best KS of the
              ablations, {d.twoSidedKs.text}.
            </p>
          </>,
        ],
        [
          "How can a variant fit the development data better and predict a held-out wing worse?",
          <>
            <p>
              A held-out wing gives only its clock and its amplitude. Every other value must come from the training wings. A variant with more free parameters can fit details of the training
              wings that a new wing does not share. This is <Term k="overfitting">overfitting</Term>.
            </p>
            <p>
              The per-hemisphere plan is an example. In sample it scores {fixed(hemi.in_sample_nll, 4)} against {fixed(base.in_sample_nll, 4)} for the baseline, a little better. Held out it is
              worse by +0.299 on the mean (1.1 SE). Thus, its extra parameters do not <Term k="generalization">generalize</Term>.
            </p>
          </>,
        ],
      ],
    },
    {
      title: "From knobs to one model (steps 13 and 18)",
      items: [
        [
          "Is the combined gain larger, smaller or equal to the sum of the separate gains?",
          <>
            <p>
              Smaller. The three knobs alone add up to {d.sumOfParts.text}. Together they gain {d.myGain.text.replace("+", "")}: {d.shortfall.text} short. Two knobs that describe the same feature
              of the data overlap. A knob can also make another knob stronger, if it removes an error that held the other knob back.
            </p>
            <p>
              A possible reason, not tested: alone, the Student-t belt fits ν = {d.nuAlone.text}. In the combination, ν = {d.nuCombined.text}, closer to Gaussian. Wings of different widths,
              pooled together, can look heavy-tailed. Thus, the amplitude width and my knob may partly do the same work.
            </p>
          </>,
        ],
        [
          "What can we say about one knob inside the combined model?",
          <>
            <p>Only what a drop-one test shows. The combined row alone gives no gain to any single knob. The ablations still answer their own question.</p>
            <p>
              Without my knob, the model is worse by {d.knobInside.text} ± {d.knobInsideSe.text} ({d.knobInsideZ.text} SE). Thus, my knob still earns its place, but it is worth less than
              the {d.knobGain.text} it gains alone.
            </p>
          </>,
        ],
        [
          "How do we choose between two candidates that differ by less than one standard error, and what does a tie cost?",
          <>
            <p>
              We keep the model with fewer parameters. A knob that only ties spends a parameter and gives nothing. With many people choosing on nine folds, such a parameter can rank a model above a
              better one by chance.
            </p>
            <p>
              Example: the direct emission gained {d.directGain.text} ± {d.directSe.text}. This is a tie. Thus, it was removed and the threshold stays.
            </p>
          </>,
        ],
        [
          "What does choosing on the same nine folds do to the winning number?",
          <>
            <p>
              It makes the margin of the winner too optimistic. This is <Term k="selection">model selection</Term>. Part of what wins is luck on these nine cycles.
            </p>
            <p>
              My model beats the next candidates by 0.104 ± 0.042 and 0.188 ± 0.125. These margins come from the same folds that chose it. Only data that nobody used in the choice can test the
              order: the sealed cycles {sealed}.
            </p>
          </>,
        ],
        [
          "What must a submission carry, and which part is hardest to check?",
          <>
            <p>
              The spec, the scores on every wing, both metrics, the plausibility numbers, a statement of what the held-out wing gave to its own score, and the{" "}
              <Term k="fingerprint">protocol fingerprint</Term>.
            </p>
            <p>
              The statement in words is the hardest part to check. The fingerprint makes the mesh, the window, the folds and the amplitude source checkable by a machine. A detail such as the{" "}
              <Term k="foldWarmStart">fold warm start</Term> is not in the fingerprint.
            </p>
          </>,
        ],
      ],
    },
    {
      title: "Buying a better number (step 15)",
      items: [
        [
          "How can the headline score improve without a better prediction?",
          <>
            <p>
              Keep the fitted training model the same. Then let the held-out wing give something to its own prediction: its amplitude, its clock or a shape parameter. The score is a function of
              the model and of these inputs.
            </p>
            <p>The per-wing rise is the hardest to see. It looks like a normal modelling choice, and the code raises no error.</p>
          </>,
        ],
        [
          "What is the difference between a bound and a leak, and what do we do with a bound?",
          <>
            <p>
              A <Term k="bound">bound</Term> openly fits part of the model on the scored wing. It answers “how well can this shape describe a wing, given that wing?”. A{" "}
              <Term k="leak">leak</Term> is the same thing reported as a prediction.
            </p>
            <p>
              An amplitude fitted on the events of the wing makes the score a bound. Do not delete it: report it with no rank. It shows the ceiling of the shape. My amplitude bound buys{" "}
              {d.ampBought.text}.
            </p>
          </>,
        ],
        [
          "What must a score be quoted with?",
          <>
            <p>
              The mesh, the latitude domain, the time window, the folds, the withheld cycles, the analysis set, the gauge and the amplitude source. A machine can check all of these with the
              fingerprint.
            </p>
            <p>A machine cannot check what the held-out wing gave to its own score. Thus, the report states it in words, and the reader must check the code.</p>
          </>,
        ],
        [
          "How much is one parameter fitted on the scored data worth?",
          <>
            <p>
              About half a nat. This is the AIC penalty for one parameter. Over a {m.protocol_fingerprint.recipe.window[1] - m.protocol_fingerprint.recipe.window[0]}-year window, it is{" "}
              {d.halfNat.text} nats per hemicycle-year.
            </p>
            <p>
              The amplitude violation buys {d.ampBought.text}, about ten times this rule. Thus, most of it is not optimism from one parameter. It is the wing giving its own answer. The clock
              violation buys {d.budgetBought.text}, about one SE: the clock of each wing already comes from its own events.
            </p>
          </>,
        ],
      ],
    },
    {
      title: "What the winning knobs say about the Sun (steps 3 to 17)",
      items: [
        [
          "What does each winning knob suggest about the Sun?",
          <>
            <p>
              Width with amplitude: a strong cycle spreads its emergence over a wider band of latitude at the same time. The fitted rule is w = {d.width0.text}° · (a/a_ref)^{d.widthExp.text},
              approximately the square root of the amplitude. Week 3 found 0.49.
            </p>
            <p>
              My knob: more groups emerge far from the belt centre than a Gaussian allows. The two-sided profile: emergence decays twice as slowly as it rises (1.45 yr early side, 2.89 yr late
              side). These are statements about the emerging band, not measurements of a field below the surface. An independent observation is necessary to confirm them.
            </p>
          </>,
        ],
        [
          "What does a tie between the two emissions show?",
          <>
            <p>
              The fitted amplitudes are 1.5 × 10⁴ to 3.3 × 10⁴ times critical. There, softplus(B − 1) ≈ B, and the two emissions are almost the same.
            </p>
            <p>
              The emissions differ only for a cycle near critical, a cycle that almost fails to emerge. Cycles 12–23 contain none. Thus, the tie does not reject the threshold. It shows that this
              catalog cannot test it.
            </p>
          </>,
        ],
        [
          "Why can a model win on the likelihood and not on KS?",
          <>
            <p>
              The likelihood scores latitude and time. KS scores only time. A knob that improves latitude, such as a width rule or my knob, improves the likelihood but not KS.
            </p>
            <p>
              Every honest model passes KS at 5% in only 7 to 9 of the {WINGS} wings. Figure 9 shows the same weakness: the generated cycle 19 continues years after the real one stops.
            </p>
          </>,
        ],
        [
          "Is a difference in the shape of the two hemispheres the same claim as a difference in size?",
          <>
            <p>
              No. A difference in size is a difference in amplitude. A difference in shape is a different time profile. This is <Term k="hemiAsymmetry">hemispheric asymmetry</Term> of two
              kinds.
            </p>
            <p>
              The per-hemisphere plan fits almost the same k (7.80 and 7.73), and it is worse held out. Thus, within this model, the hemispheres differ in size and timing, not in shape. The plan
              cannot test differences in amplitude or timing, because the amplitude and the clock already belong to each wing.
            </p>
          </>,
        ],
        [
          "What would the generated cycle have to show, and which quantity does the model get worst?",
          <>
            <p>
              A count, a centroid and a spread near the real values, from a fold that never saw the cycle. Close agreement still does not show that the model is correct. It shows only that
              these three summaries agree.
            </p>
            <p>
              The centroid is the worst: cycle 19 emerges about 1.6° further from the equator than predicted. The spread is better: my model fixes about half of the spread error.
            </p>
          </>,
        ],
        [
          "Which variant comes next?",
          <>
            <p>A time scale or a drift track that depends on amplitude. A strong cycle is known to start at higher latitude and to evolve faster, and no knob in this catalog can show it.</p>
            <p>This knob could fix both failures of cycle 19: the centroid and the late end of emergence.</p>
          </>,
        ],
      ],
    },
  ];
}

function Header() {
  const reduce = useReducedMotion();
  return (
    <section id="question" className="hero week-hero" style={{ paddingBottom: "1rem" }}>
      <div className="wrap">
        <motion.div initial={reduce ? false : { opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6 }}>
          <div className="kicker">
            <span className="label">Week 4 · Phase A · Classical</span>
          </div>
          <h1>
            Scoreboard 1: <em>which classical model wins?</em>
          </h1>
          <p className="lede" style={{ marginTop: "1.2rem" }}>
            <strong>The question:</strong> which classical model best predicts emergence on held-out cycles?
          </p>
          <p>
            This week makes the Week 3 model into a menu of <Term k="knob">knobs</Term>. Each knob is tested alone. Then the winners are combined. Every variant is scored on cycles that it
            did not see. One knob is my own.
          </p>
        </motion.div>
      </div>
    </section>
  );
}

function Concepts() {
  const cards: { t: string; b: ReactNode }[] = [
    {
      t: "One knob at a time",
      b: <>An <Term k="ablation">ablation</Term> changes one choice and keeps the rest of the Week 3 model. Thus, the change in score belongs to that knob.</>,
    },
    {
      t: "Compare wing by wing",
      b: <>Scores differ much more between wings than between models. Thus, each model is compared with the baseline as a <Term k="paired">paired difference</Term>, with its standard error.</>,
    },
    {
      t: "Ties are ties",
      b: <>Under the <Term k="seRule">standard-error rule</Term>, a gain smaller than its standard error is a tie. A knob that only ties is removed.</>,
    },
    {
      t: "Two metrics",
      b: <>The held-out <Term k="nll">NLL</Term> scores where and when groups appear. The <Term k="ks">KS</Term> statistic scores only when. A knob can help one metric and not the other.</>,
    },
    {
      t: "Bounds are not predictions",
      b: <>A <Term k="bound">bound</Term> fits part of the model on the wing that it scores. It shows a ceiling, and it is never ranked.</>,
    },
    {
      t: "One ruler for all",
      b: <>The mesh, the window and the folds are fixed. The <Term k="fingerprint">protocol fingerprint</Term> proves it. A score with another fingerprint is refused.</>,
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
  const A = stages(m, d);
  const start = stageStarts(STAGE_ORDER, A);

  return (
    <>
      <Header />

      <section style={{ paddingTop: "1rem", paddingBottom: "2rem" }}>
        <div className="wrap">
          <Reveal>
            <div className="stats">
              <Stat value={m.variants_cached} format={(v) => String(Math.round(v))} label={`Variants scored on the same folds (cycles ${sealed} stay sealed)`} />
              <Stat value={d.myNll.value} format={(v) => v.toFixed(4).replace("-", "−")} label="Held-out NLL of my model (nats per hemicycle-year)" />
              <Stat value={d.myGain.value} format={(v) => `+${v.toFixed(3)}`} label={`Mean gain over the Week 3 baseline (± ${d.mySe.text})`} hot />
              <Stat value={variant(m, m.submission.variant).wings_better} format={(v) => `${Math.round(v)}/${WINGS}`} label="Wings where my model beats the baseline" />
              <Stat value={d.knobGain.value} format={(v) => `+${v.toFixed(3)}`} label={`Gain from my own knob alone (${d.knobZ.text} standard errors)`} hot />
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
            <p className="lede">A scoreboard is easy to run and easy to misread. These six ideas tell us how to read it.</p>
          </Reveal>
          <Concepts />
        </div>
      </section>

      <section id="data">
        <div className="wrap">
          <Reveal className="section-head">
            <span className="label">Data and baseline</span>
            <h2>The data, the clock and the reference model</h2>
            <p className="lede">First, we keep the sealed cycles out. Then we rebuild the Week 3 model. Every variant is compared with this model.</p>
          </Reveal>
          <Steps steps={A.data} start={start.data} />
        </div>
      </section>

      <section id="catalog">
        <div className="wrap">
          <Reveal className="section-head">
            <span className="label">Knob catalog</span>
            <h2>Take the model apart into stages</h2>
            <p className="lede">
              The model is a product of stages: time profile, pooling, drift track, belt profile, width rule, gate and emission. Each stage is a library of named values. A{" "}
              <Term k="variantSpec">spec</Term> chooses one value for each stage.
            </p>
          </Reveal>
          <Steps steps={A.catalog} start={start.catalog} />
        </div>
      </section>

      <section id="method">
        <div className="wrap">
          <Reveal className="section-head">
            <span className="label">Scoring method</span>
            <h2>One runner, one ruler</h2>
            <p className="lede">Each variant goes through the same runner, on the same folds and the same mesh. Before we run the menu, we estimate its cost.</p>
          </Reveal>
          <Steps steps={A.method} start={start.method} />
        </div>
      </section>

      <section id="results">
        <div className="wrap">
          <Reveal className="section-head">
            <span className="label">Results</span>
            <h2>The leaderboard, and the best model</h2>
            <p className="lede">
              All {d.variants.text}, scored on the same nine held-out folds. We rank the knobs one at a time, then we combine the winners.
            </p>
          </Reveal>
          <Steps steps={A.results} start={start.results} />
        </div>
      </section>

      <section id="checks">
        <div className="wrap">
          <Reveal className="section-head">
            <span className="label">Checks</span>
            <h2>Is the number honest, and is the model plausible?</h2>
            <p className="lede">Two checks before the submission. First, we measure how much the score can be bought. Then, we generate a cycle that the model never saw.</p>
          </Reveal>
          <Steps steps={A.checks} start={start.checks} />
        </div>
      </section>

      <section id="analysis">
        <div className="wrap">
          <Reveal className="section-head">
            <span className="label">Interpretation</span>
            <h2>What the results show, and what they do not show</h2>
            <p className="lede">
              These statements describe the <em>emerging</em> band, from where and when groups are first seen. They are not measurements of a field below the surface.
            </p>
          </Reveal>
          <div className="grid-2">
            <Reveal className="panel">
              <h3 style={{ marginBottom: "1rem" }}>The results show</h3>
              <ul className="checklist">
                <li>
                  On held-out development cycles, my model beats the Week 3 baseline by {d.myGain.text} ± {d.mySe.text} nats per hemicycle-year, on {d.myBetter.text} wings.
                </li>
                <li>
                  A belt that widens with amplitude gives the largest single gain: w = {d.width0.text}° · (a/a_ref)^{d.widthExp.text}. A heavy-tailed belt gives the most consistent gain.
                </li>
                <li>With amplitude and latitude terms fitted together, the latitude slope falls to −0.007 degrees per degree. Thus, the latitude dependence is mostly amplitude.</li>
                <li>The time profile is lopsided. It peaks at s ≈ −0.87 yr, with a width of 1.45 yr before the peak and 2.89 yr after it.</li>
                <li>Removing the buoyancy threshold is a tie on this catalog.</li>
                <li>A protocol leak can buy more score than any honest model earns.</li>
              </ul>
            </Reveal>
            <Reveal className="panel" delay={0.08}>
              <h3 style={{ marginBottom: "1rem" }}>The results do not show</h3>
              <ul className="checklist no">
                <li>
                  An unbiased margin. My model was chosen among {d.variants.text} on the same folds that score it. This is <Term k="selection">model selection</Term>.
                </li>
                <li>A forecast. Each held-out wing gives its own clock and its own amplitude from the area record.</li>
                <li>That the threshold is wrong. The fitted belts are far above critical, where the data cannot test it.</li>
                <li>That the hemispheres have the same shape in general. The result holds within this model only.</li>
                <li>Anything about cycles {sealed}. Only they can test the ranking.</li>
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
                "The margin is optimistic",
                `My model was chosen among ${m.variants_cached} variants on the same nine folds. Thus, its margins over the next candidates are too large. Only the sealed cycles can test the order.`,
              ],
              [
                "Conditional, not a forecast",
                "Each held-out wing gives its own clock and its own amplitude from the area record. Thus, the score is about the shape of a wing, when its size and timing are known.",
              ],
              [
                "A soft warm-start path",
                "Each fold starts its optimizer from the in-sample fit over all 18 wings, and runs 2 sweeps. A fold that does not converge can keep some memory of that start. This was not measured.",
              ],
              [
                "Some parameters trade off",
                "ν trades off against the belt width. Far above critical, c and the amplitudes change together with no change in the likelihood. Only the ratios between amplitudes are identifiable.",
              ],
              [
                "One indirect path to the sealed cycles",
                "The 365-day centred area mean can let the area of a sealed cycle enter the amplitude of a neighbouring development cycle, near the boundary.",
              ],
              [
                "Data assumptions",
                "First observations come some days after emergence. Exposure is treated as complete (about 99% coverage). Thus, every rate is about 1% low. Longitude is deferred.",
              ],
            ]}
          />
        </div>
      </section>
    </>
  );
}
