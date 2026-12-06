import type { ReactNode } from "react";
import { motion, useReducedMotion } from "motion/react";
import { ArmInspector } from "../components/ArmInspector";
import { LimitsGrid, QaList, Steps, stageStarts, type QaGroup, type Step } from "../components/AnalysisKit";
import { ReadingsBoard } from "../components/ReadingsBoard";
import { Reveal } from "../components/Reveal";
import { SeBars } from "../components/SeBars";
import { SectionRail, type RailStep } from "../components/SectionRail";
import { Stat } from "../components/Stat";
import { Term } from "../components/Term";
import { CompensatorDiagram, HistoryDiagram, PairDiagram, ReverseDiagram } from "../components/Week6Diagrams";
import { asset, useMetrics } from "../data/load";
import { ARM_LABEL, BASE_LABEL, boardRows, derived6, type Derived6, type Week6Metrics } from "../data/week6";

// Numbers come from metrics.json at run time, formatted once in data/week6.ts (derived6, boardRows).
// Prose-only numbers are quoted from REPORT.md or the notebook; `npm run check` audits both.

// The stages follow the notebook: the data and the two bases, the instrument (the history term), then the
// three readings in the notebook's order, the anti-gaming and plausibility checks, and the results.
const RAIL: RailStep[] = [
  { id: "question", label: "Understanding the problem" },
  { id: "ideas", label: "Key concepts" },
  { id: "data", label: "Data and two bases" },
  { id: "method", label: "Building the history term" },
  { id: "arrow", label: "Reading 1: arrow of time" },
  { id: "bases", label: "Reading 2: two bases" },
  { id: "ablation", label: "Reading 3: ablation" },
  { id: "checks", label: "Leak and plausibility" },
  { id: "results", label: "Results" },
  { id: "analysis", label: "Interpretation" },
  { id: "questions", label: "Questions and answers" },
  { id: "limits", label: "Limitations" },
];

type StageId = "data" | "method" | "arrow" | "bases" | "ablation" | "checks" | "results";
const STAGE_ORDER: StageId[] = ["data", "method", "arrow", "bases", "ablation", "checks", "results"];

// A chart inside a step, with one sentence that says how to use it.
function Chart({ note, children }: { note: ReactNode; children: ReactNode }) {
  return (
    <Reveal className="panel astep-chart">
      <p className="astep-chart-note">{note}</p>
      {children}
    </Reveal>
  );
}

function BoardTable({ m }: { m: Week6Metrics }) {
  return (
    <>
      <div className="table-scroll">
        <table className="ruler board6">
          <thead>
            <tr>
              <th scope="col">Base</th>
              <th scope="col">Arm</th>
              <th scope="col">Fitted numbers</th>
              <th scope="col">Held-out NLL</th>
              <th scope="col">Δ (+ = helped)</th>
              <th scope="col">SE</th>
              <th scope="col">Floor</th>
              <th scope="col">Wings better</th>
              <th scope="col">KS median</th>
              <th scope="col">n̂</th>
            </tr>
          </thead>
          <tbody>
            {boardRows(m).map((row) => (
              <tr key={`${row.base}/${row.arm}`} className={row.arm === "nohist" ? "base-row" : undefined}>
                <td>{BASE_LABEL[row.base]}</td>
                <td>
                  {ARM_LABEL[row.arm]}
                  {row.flagged && <small className="muted"> · ν still at start</small>}
                </td>
                <td className="num">{row.cells.params}</td>
                <td className="num">{row.cells.nll}</td>
                <td className={`num${row.cells.delta.startsWith("−") ? " down" : ""}`}>{row.cells.delta}</td>
                <td className="num">{row.cells.se}</td>
                <td className="num">{row.cells.floor}</td>
                <td className="num">{row.cells.better}</td>
                <td className="num">{row.cells.ks}</td>
                <td className="num">{row.cells.nHat}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="chart-note">
        Held-out NLL is in nats per hemicycle-year. Lower is better. Δ compares each arm with the no-history row of its own base. The table has no column that compares a champion row
        with a FiLM row. Such a difference changes the base and the history term together. Thus, it answers neither question.
      </p>
    </>
  );
}

function PlausibilityTable({ m, d }: { m: Week6Metrics; d: Derived6 }) {
  const p = m.printed.plausibility_cell96;
  return (
    <>
      <div className="table-scroll">
        <table className="ruler">
          <thead>
            <tr>
              <th scope="col">Cycle 18</th>
              <th scope="col">Count</th>
              <th scope="col">Latitude centroid</th>
              <th scope="col">Latitude spread</th>
              <th scope="col">Median gap (days)</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td>Observed</td>
              <td className="num">{p.history.observed}</td>
              <td className="num">{p.history.centroid_obs.toFixed(3)}°</td>
              <td className="num">{p.history.spread_obs.toFixed(3)}°</td>
              <td className="num">{p.history.gap_obs_days.toFixed(3)}</td>
            </tr>
            <tr>
              <td>Champion + bank history</td>
              <td className="num">{p.history.generated}</td>
              <td className="num up">{d.genCentroid.text}°</td>
              <td className="num up">{p.history.spread_gen.toFixed(2)}°</td>
              <td className="num">{p.history.gap_gen_days.toFixed(3)}</td>
            </tr>
            <tr>
              <td>Champion base alone</td>
              <td className="num">{p.champion_base.simulated}</td>
              <td className="num">{p.champion_base.centroid_model.toFixed(3)}°</td>
              <td className="num">{p.champion_base.spread_model.toFixed(3)}°</td>
              <td className="num">—</td>
            </tr>
          </tbody>
        </table>
      </div>
      <p className="chart-note">The history row uses sequential thinning. The base row uses the fixed-bound thinning of earlier weeks. Both use the fold that did not see cycle 18.</p>
    </>
  );
}

function stages(m: Week6Metrics, d: Derived6): Record<StageId, Step[]> {
  const r = m.protocol_fingerprint.recipe;
  const a = m.printed.arrow_of_time_cell71;
  const leak = m.printed.leak_cell91;
  const mesh = m.printed.mesh_vs_exact_cell46;
  const ties = m.printed.ties_cell77;
  const p = m.printed.plausibility_cell96;
  const [w1, w2] = r.folds.map((f) => `${f}N`);
  const fwd = (w: string) => a.per_wing[w].forward.toFixed(4);
  const bwd = (w: string) => a.per_wing[w].backward.toFixed(4);
  const budgets = m.constants.neural_budgets;

  return {
    data: [
      {
        title: "Look at the wings and the two bases",
        purpose: (
          <>
            The question is asked inside a model. Thus, we must first see the data and the two base models that the <Term k="historyTerm">history term</Term> is added to.
          </>
        ),
        method: (
          <>
            The notebook runs the given code of Weeks 1 to 5 again: the event table, the amplitude A, the clock <Term k="s">s</Term>, the loss and the fold loop. Then it fits the two
            bases. The first base is the Week 4 <Term k="champion">champion</Term>. The second base is the Week 5 <Term k="film">FiLM</Term> <Term k="neuralField">neural field</Term>. Both
            bases are smooth in (|λ|, s). Both bases use only two numbers for each wing.
          </>
        ),
        fig: {
          src: asset(6, "fig1_data_bases.png"),
          title: "Figure 1 · The wings, and the two bases",
          caption: "",
          alt: "Butterfly diagram coloured by amplitude, and two heat maps of intensity with events",
          wide: true,
          read: (
            <>
              <p>Panel (a) shows each event on the clock s. The colour gives the amplitude of its wing.</p>
              <p>Panels (b) and (c) show the intensity of each base on the wing 19N. The dots are the real events. A bright colour means a high rate.</p>
            </>
          ),
        },
        result: [
          <>
            The <Term k="taste">taste profile</Term> fits {r.wings.length} north wings ({r.wings.join(", ")}). It scores cycles {r.folds.join(" and ")}. The champion has{" "}
            {boardRows(m)[0].cells.params} fitted numbers, and FiLM has {boardRows(m)[3].cells.params}.
          </>,
          <>
            Neither base can put a bump at one place in one wing, unless the bump is common to many wings. Thus, the two bases can only explain the part of the clustering that
            repeats from wing to wing.
          </>,
        ],
      },
    ],
    method: [
      {
        title: "Name the two mechanisms",
        purpose: (
          <>
            Clustering has two different explanations. The amount of clustering does not show which one is true. Thus, we write both explanations as models before we fit anything.
          </>
        ),
        method: (
          <>
            A <Term k="sharedCause">shared cause</Term> is a rate that is higher at some places and times. The events there are siblings, and no event changes another. With{" "}
            <Term k="triggering">triggering</Term>, each event increases the rate near it for some time. The events are parent and child. The second model needs a{" "}
            <Term k="conditionalIntensity">conditional intensity</Term>: the rate given the events before s.
          </>
        ),
        math: {
          lines: [<>Λ(|λ|, s | H_s) = Λ_base(|λ|, s) + Σⱼₖ βⱼₖ · hⱼₖ(|λ|, s)</>],
          terms: [
            ["|λ|, s", <>Unsigned latitude, in degrees, and the clock <Term k="s">s</Term>, in years since the 15° crossing.</>],
            ["H_s", "The history: all events of this wing with a time strictly less than s."],
            ["Λ_base", <>The base intensity: the champion or the FiLM field. It does not use H_s.</>],
            ["hⱼₖ", <>One history feature, or <Term k="channel">channel</Term>. It is built from H_s. Step 3 gives its formula.</>],
            ["βⱼₖ", "The coefficient of channel jk. It is zero or positive."],
          ],
        },
        diagram: {
          title: "Diagram A · A history term on real events",
          caption: "Real event times of 18N in a 90-day window. Use the buttons to add the history term and to change its timescale. Move the slider to move the window.",
          node: <HistoryDiagram mode="mechanism" />,
          read: (
            <>
              <p>
                The gold ticks under the axis are the real events. With “Smooth base only”, the orange line is a smooth rate. It knows the shape of the wing, but not where each
                event is. This is the shared-cause picture.
              </p>
              <p>
                With “Base + history”, each event makes the rate jump. Then the jump decreases with the timescale τ. The dashed blue line is the base part. A gold dot shows the rate
                that each event sees just before it occurs. With a short τ, the jumps are tall and narrow. With τ = 60 d, they become a slow running mean of the recent rate.
              </p>
            </>
          ),
        },
        fig: {
          src: asset(6, "fig2_mechanisms.png"),
          title: "Figure 2 · Two mechanisms, before either is fitted",
          caption: "",
          alt: "Two simulated butterfly patches, one with clustered nests and one with linked events, and four kernel curves",
          wide: true,
          read: (
            <>
              <p>Panel (a) is a shared cause: events cluster in bright patches, but no event causes another. Panel (b) is triggering: a line joins each parent to its children.</p>
              <p>Panel (c) shows the four timescales of the bank, with the solar rotation period and the spacing of the mesh. The clusters in (a) and (b) are drawn wider than real ones, so that you can see them.</p>
            </>
          ),
        },
        result: [
          <>The notebook draws 320 events from a bumpy rate and 283 events from a smooth rate with 0.6 offspring for each event. No count of separations shows the difference.</>,
          <>Thus, the amount of clustering cannot choose between the two mechanisms. The week must find a different property.</>,
        ],
      },
      {
        title: "Build the history bank",
        task: 56,
        purpose: <>Make the input that a triggering model needs: a summary of recent events near each point, from the past of the same wing only.</>,
        method: (
          <>
            Use eight channels: {r.tau_days.length} timescales ({r.tau_days.join(", ")} days) and {r.ell_deg.length} latitude widths ({r.ell_deg.join("° and ")}°). Each channel is a{" "}
            <Term k="triggerKernel">triggering kernel</Term>, added up over the past events. Only events of the same wing and the same hemisphere, with sᵢ &lt; s, count. The grid is
            fixed before any fit. This is a modelling choice, not a free gain.
          </>
        ),
        math: {
          lines: [<>hⱼₖ(|λ|, s) = Σ over i with sᵢ &lt; s of exp(−(s − sᵢ)/τⱼ) · exp(−(|λ| − |λᵢ|)² / 2ℓₖ²)</>],
          terms: [
            ["sᵢ, |λᵢ|", "Time and unsigned latitude of a past event i of the same wing."],
            ["τⱼ", <>Timescale of channel j: {r.tau_days.join(", ")} days.</>],
            ["ℓₖ", <>Latitude width of channel k: {r.ell_deg.join("° or ")}°.</>],
          ],
        },
        fig: {
          src: asset(6, "fig3_history_field.png"),
          title: "Figure 3 · The history field over a wing",
          caption: "The coefficients are prescribed, not fitted: n = 0.16.",
          alt: "A history-term heat map, a combined intensity map, and two rate curves",
          wide: true,
          read: (
            <>
              <p>Panel (a) is the history term on 19N, built from the events of that wing. Panel (b) is the base plus the history term.</p>
              <p>Panel (c) shows the rate over time from each. The history curve has sharp peaks after groups of events. The base curve is smooth.</p>
            </>
          ),
        },
        result: [
          <>
            The history field is <Term k="realizationSpecific">realization-specific</Term>. It follows the real events of each wing. A smooth base cannot do this.
          </>,
        ],
      },
      {
        title: "Integrate the history term exactly",
        task: 57,
        purpose: (
          <>
            The likelihood subtracts the integral of the rate, the <Term k="compensator">compensator</Term>. An error in this integral changes every score. It must be smaller than the
            effects that we measure.
          </>
        ),
        method: (
          <>
            Each kernel is an exponential in s times a Gaussian in latitude. Thus, its integral is a product of two closed forms. The time factor stops at the end of the window. The latitude
            factor stops at 0° and 60°, with a pair of error functions. Then compare the closed form with the frozen quadrature mesh, channel by channel.
          </>
        ),
        math: {
          lines: [
            <>Tⱼ(sᵢ) = τⱼ · (1 − exp(−(S_B − sᵢ)/τⱼ))</>,
            <>Lₖ(λᵢ) = ℓₖ · √(π/2) · [erf((λ_max − λᵢ)/(ℓₖ√2)) + erf(λᵢ/(ℓₖ√2))]</>,
            <>∫∫ hⱼₖ dλ ds = Σᵢ Tⱼ(sᵢ) · Lₖ(λᵢ)</>,
          ],
          terms: [
            ["S_B", "The end of the time window of the wing."],
            ["λ_max", "The edge of the latitude domain: 60°. The other edge is the equator, 0°."],
            ["erf", "The error function. A pair of them gives the part of a Gaussian that is inside the domain."],
            ["Tⱼ, Lₖ", "The time factor and the latitude factor of one parent event."],
          ],
        },
        diagram: {
          title: "Diagram B · The kernel at the edge of the domain",
          caption: "Exact Gaussian from the formula. Drag the slider to move the parent event. Use the buttons to change the width and the latitude factor.",
          node: <CompensatorDiagram />,
          read: (
            <>
              <p>
                The gold curve is the latitude part of one kernel. The domain stops at the equator, at the red dashed line. The gold area is inside the domain. The red area is outside.
              </p>
              <p>
                Put the parent at 3° with ℓ = 10°. Only 62% of the mass is inside. Select “full √(2π)”. Then the compensator also counts the red area, and it is too large. This error
                does not cancel between parents. Each parent near the equator adds it.
              </p>
            </>
          ),
        },
        fig: {
          src: asset(6, "fig4_compensator.png"),
          title: "Figure 4 · The integral term in closed form, against the frozen mesh",
          caption: "",
          alt: "Bar chart of mesh-to-exact ratios per channel, and two curves of kernel fraction against latitude",
          wide: true,
          read: (
            <>
              <p>Panel (a) shows the mesh integral divided by the exact integral, for each channel. A bar at 1 means that the mesh is correct.</p>
              <p>Panel (b) shows the part of each kernel inside the latitude domain, near the equator.</p>
            </>
          ),
        },
        result: [
          <>
            The worst channel is {mesh.worst_channel}, at <strong>{d.meshWorst.text}</strong> of the exact value. On 19N at n = 0.16, that is about 1.1 events of compensator, or{" "}
            <strong>{d.meshNats.text}</strong> nats per <Term k="hemicycleYear">hemicycle-year</Term>.
          </>,
          <>The short arm gains only {d.shortGain.text} (step 14). Thus, a mesh error of this size is important. The page uses the closed form.</>,
        ],
      },
      {
        title: "Fit the eight coefficients",
        task: 58,
        purpose: <>Find how much rate each channel adds. Then read the sum as the number of offspring of each event.</>,
        method: (
          <>
            Fit one number ν for each channel on the training wings. The global constant c is solved again at each step, so that the expected count equals the observed count. The sum of
            the ν is the <Term k="branching">branching ratio</Term> n. For n ≥ 1, each generation is at least as large as the one before it, and the process explodes. Thus, the fit
            keeps n below a cap of {d.cap.text}.
          </>
        ),
        math: {
          lines: [<>βⱼₖ = νⱼₖ / (τⱼ · ℓₖ · √(2π))</>, <>n = Σⱼₖ νⱼₖ ≤ {d.cap.text}</>],
          terms: [
            ["νⱼₖ", "Expected number of direct offspring of one event through channel jk. It has no unit."],
            ["τⱼ ℓₖ √(2π)", "The full mass of one kernel of channel jk, before the edges cut it."],
            ["n", <>The <Term k="branching">branching ratio</Term>: the mean number of direct offspring of each event.</>],
          ],
        },
        result: [
          <>
            On the champion, the full bank reaches <strong>n̂ = {d.bankN.text}</strong>. In fold {r.folds[0]}, n is at the cap ({d.fold1N.text}). In fold {r.folds[1]}, it is{" "}
            {d.fold2N.text}. All the weight is on the 60d/3deg channel.
          </>,
          <>A fit at the cap gives the cap, not a measurement. Steps 11 and 13 show what the history term does there.</>,
        ],
      },
      {
        title: "Build the two-arm runner",
        task: 59,
        purpose: <>Run each arm on the held-out folds without <Term k="leakage">leakage</Term>.</>,
        method: (
          <>
            A held-out wing can use its own past events. A forecaster at time s has them. Its future events and the events of other wings are leakage. The name of each saved result
            contains the arm. The checked digest contains the arm and the strictly-past switch. The clock is calculated again inside each fold.
          </>
        ),
        result: [
          <>A saved result of the strict bank cannot stand in for the leaky arm.</>,
          <>
            The <Term k="epochBudget">epoch budget</Term> of each neural arm is read again on cycle 13: {budgets.nohist} epochs without history and {budgets.bank} epochs with the bank.
          </>,
        ],
      },
    ],
    arrow: [
      {
        title: "Count pairs forwards and backwards",
        task: 60,
        purpose: (
          <>
            Test the obvious idea for an <Term k="arrow">arrow of time</Term>: count near pairs forwards, count them backwards, and compare. The notebook shows that this test cannot work.
          </>
        ),
        method: (
          <>
            Rescale the times of one wing with the base model (<Term k="rescaling">time-rescaling</Term>). Then calculate the <Term k="pairCount">pair count</Term> for separations δ in
            both directions.
          </>
        ),
        math: {
          lines: [<>P_fwd(δ) = number of pairs (i, j) with 0 &lt; tⱼ − tᵢ &lt; δ</>, <>P_bwd(δ) = number of pairs (i, j) with 0 &lt; tᵢ − tⱼ &lt; δ</>],
          terms: [
            ["tᵢ", "The rescaled time of event i."],
            ["δ", "The largest separation that counts as a near pair."],
          ],
        },
        diagram: {
          title: "Diagram C · The same pairs, with the labels changed",
          caption: "Real event times of 18N in a 30-day window. Change the direction and the largest separation δ.",
          node: <PairDiagram />,
          read: (
            <>
              <p>Each arc joins two events that are closer than δ. Forwards, the arrow points to the later event. Backwards, it points to the earlier event.</p>
              <p>
                When you change the direction, only the arrows change. The arcs stay the same. Thus, the two counts are equal, and the difference is always 0. Two events with the same
                recorded time are not a pair in either direction.
              </p>
            </>
          ),
        },
        fig: {
          src: asset(6, "fig5_pair_counts.png"),
          title: "Figure 5 · The test that cannot work",
          caption: "",
          alt: "Two overlapping pair-count curves with a flat difference line, and a histogram of rescaled gaps",
          wide: true,
          read: (
            <>
              <p>Panel (a) shows the forward and backward counts on the rescaled times of 18N. The two curves are on top of each other. The difference line is flat at zero.</p>
              <p>Panel (b) shows the rescaled gaps that the base leaves, against Exp(1).</p>
            </>
          ),
        },
        result: [
          <>
            The largest difference over 60 separations is <strong>exactly 0</strong>. This is true for any list of times. The two counts use the same pairs, with i and j exchanged.
          </>,
          <>Thus, a pair statistic cannot show an arrow of time. Any difference in it comes from the edges of the window.</>,
        ],
      },
      {
        title: "Write a sequential generator",
        task: 61,
        purpose: <>Simulate a process with memory. The arrow statistic needs this for its calibration, and step 16 needs it to make a wing.</>,
        method: (
          <>
            The <Term k="thinning">thinning</Term> of earlier weeks draws all candidates at one time, in random order. Thus, a candidate has no past to use. Use{" "}
            <Term k="seqThinning">sequential thinning</Term>: move forward in s, keep a bound that is valid for the next step, and add each accepted event to the history before the next
            candidate. The bound is valid because the history term can only decrease between two candidates.
          </>
        ),
        math: {
          lines: [<>Δs ~ Exp(Λ̄)</>, <>accept the candidate at s + Δs with probability Λ(s + Δs | H) / Λ̄</>],
          terms: [
            ["Λ̄", "A bound on the rate over the next step. It is larger than or equal to the rate everywhere in that step."],
            ["Δs", "The time to the next candidate."],
            ["H", "The history, which includes every event accepted before this candidate."],
          ],
        },
        result: [<>The generator makes the simulated triggering wings for step 9 and the self-exciting cycle 18 of step 16.</>],
      },
      {
        title: "Measure the arrow of time",
        task: 62,
        purpose: (
          <>
            A smooth error in the base has no arrow of time. Triggering has one: a parent comes before its children. This is a test of <Term k="reversibility">time reversibility</Term>.
          </>
        ),
        method: (
          <>
            Fit the coefficients on the training wings forwards (ν⁺) and on the reversed sequence (ν⁻). Read both on the held-out wing. Reflect the data and the base together, so the base
            part of the score cancels. Calibrate the statistic on a memoryless null ({d.nullDraws.text}). This null is not circular. Also calibrate on simulated triggering at n = 0.15.
            That check is circular, so it only shows sensitivity.
          </>
        ),
        math: {
          lines: [<>s → S_A + S_B − s</>, <>𝒜 = G(ν⁺, forwards) − G(ν⁻, backwards)</>, <>band = null mean ± 2 SD</>],
          terms: [
            ["S_A, S_B", "The start and the end of the window. The reflection maps one to the other."],
            ["ν⁺, ν⁻", "The coefficients fitted on the training wings forwards, and backwards."],
            ["G", "The held-out gain of the history term over the base, in nats per hemicycle-year."],
            ["𝒜", "The asymmetry statistic. Positive means that the past predicts the future better than the future predicts the past."],
          ],
        },
        diagram: {
          title: "Diagram D · Read the clock backwards",
          caption: "Schematic: one parent and three children. Use the buttons to change the direction of the clock.",
          node: <ReverseDiagram />,
          read: (
            <>
              <p>
                The orange line is the history rate. It jumps at each event and then decreases. The dots show the rate that each event sees. Forwards, the children see the jump of the
                parent.
              </p>
              <p>
                Backwards, the children come first. Then the parent sees the jumps of the children. The set of separations between events is the same in both directions. Only the way
                they are grouped changes. Thus, the two totals are almost equal. This is why the arrow is a weak signal.
              </p>
            </>
          ),
        },
        fig: {
          src: asset(6, "fig6_arrow.png"),
          title: "Figure 6 · The arrow of time",
          caption: "",
          alt: "Dot plot of the arrow statistic against a grey band, and paired bars of forward and backward gain",
          wide: true,
          read: (
            <>
              <p>Panel (a) shows the statistic for the memoryless null, for simulated triggering and for the two real wings. The grey band is the null mean ± 2 SD.</p>
              <p>Panel (b) shows the held-out gain forwards and backwards, for each real wing.</p>
            </>
          ),
        },
        result: [
          <>
            The band is <strong>{d.bandLo.text} to {d.bandHi.text}</strong> (null mean {d.nullMean.text}, SD {d.nullSd.text}). The wings give {d.stat1.text} ({w1}: forwards {fwd(w1)},
            backwards {bwd(w1)}) and {d.stat2.text} ({w2}: forwards {fwd(w2)}, backwards {bwd(w2)}).
          </>,
          <>
            <strong>{d.outside.text} wings are outside the band.</strong> The notebook prints “no arrow”. Simulated triggering gives a mean of {d.simMean.text}. Thus, the statistic can see
            triggering of that strength.
          </>,
          <>The test is weak. Thus, “no arrow” is weak evidence against triggering. It is not evidence that triggering is absent.</>,
        ],
      },
    ],
    bases: [
      {
        title: "Fix the floor and the four readings first",
        purpose: <>Fix the rule for a detection before any comparison. With two scored wings, this is the only protection against reading noise as a result.</>,
        method: (
          <>
            Declare the <Term k="floor">resolution floor</Term>. It is the larger of the paired standard error and the <Term k="seedSpread">seed spread</Term> ({d.seedSpread.text}). Then
            write the four possible outcomes of the two-base test, before any coefficient is fitted. A gain inside the floor is no detection. It is not a small effect.
          </>
        ),
        math: {
          lines: [<>Δ = NLL(no history) − NLL(arm)</>, <>floor = max(paired SE, seed spread)</>],
          terms: [
            ["NLL", <>Held-out <Term k="nll">negative log-likelihood</Term>, in nats per hemicycle-year. Lower is better.</>],
            ["Δ", "The gain of a history arm over the no-history row of its own base. Positive means that history helped."],
            ["paired SE", <>The standard error of the <Term k="paired">paired differences</Term>, wing by wing.</>],
          ],
        },
        fig: {
          src: asset(6, "fig7_four_readings.png"),
          title: "Figure 7 · Four outcomes, before the result",
          caption: "",
          alt: "A plane divided into four labelled regions by grey floor bands, with two reference leak lines",
          read: (
            <>
              <p>The horizontal axis is Δ on the champion. The vertical axis is Δ on the neural field. The grey cross is the floor.</p>
              <p>
                Each labelled region is one outcome: champion error, a result on both bases, no memory, or “suspect the fit”. The regions were fixed before the fit.
              </p>
            </>
          ),
        },
        result: [<>The floor is {d.seedSpread.text} nats per hemicycle-year on 2 fold cycles, or the paired SE if that is larger.</>],
      },
      {
        title: "Fit the bank on two bases",
        task: 63,
        purpose: (
          <>
            “Does history matter” is a question inside one base. Ask it on two bases. The difference between the two answers measures how much clustering the two explanations can
            exchange: their <Term k="degeneracy">degeneracy</Term>.
          </>
        ),
        method: (
          <>
            Fit the same eight coefficients on the champion and on the FiLM field. Each history arm is a <Term k="nested">nested arm</Term>. Thus, compare it only with its own base,
            wing by wing.
          </>
        ),
        math: {
          lines: [<>Δ_champion = NLL(champion) − NLL(champion + bank)</>, <>Δ_FiLM = NLL(FiLM) − NLL(FiLM + bank)</>, <>degeneracy = Δ_champion − Δ_FiLM</>],
          terms: [
            ["champion + bank", "The champion base with the eight history channels."],
            ["FiLM + bank", "The FiLM base with the same eight channels."],
          ],
        },
        chart: (
          <Chart note="Select an arm. The left part shows its coefficients by channel. The right part shows how the expected count of each held-out wing divides between the base and the history term.">
            <ArmInspector m={m} />
          </Chart>
        ),
        fig: {
          src: asset(6, "fig8_two_bases.png"),
          title: "Figure 8 · Eight coefficients on two bases",
          caption: "",
          alt: "Bar chart of coefficients by channel, paired gains with floors, and a measured point on the four-region plane",
          wide: true,
          read: (
            <>
              <p>Panel (a) shows the coefficients on each base. All the weight of the champion is on 60d/3deg.</p>
              <p>Panel (b) shows the bank against the no-history row of its own base, wing by wing. Panel (c) puts the result on the plane of Figure 7.</p>
            </>
          ),
        },
        result: [
          <>
            On the champion, the gain is <strong>{d.bankGain.text} ± {d.bankSe.text}</strong>. History made the held-out score worse, on both wings.
          </>,
          <>
            On FiLM, the gain is {d.filmGain.text}. But its coefficients did not move: n̂ = {d.filmN.text} against a start of {d.filmStart.text}. With 50 steps at the given learning rate,
            each logit can move by at most about {d.filmMove.text}. Thus, this gain is a difference between two separately trained networks. It is not a history measurement.
          </>,
          <>
            On fold {r.folds[0]}, the champion bank leaves {d.base1.text} expected events to the base and {d.hist1.text} to history. The base has collapsed.
          </>,
        ],
      },
      {
        title: "Check the ties",
        purpose: (
          <>
            Many events have the same recorded time. A <Term k="sameTimeTie">tie</Term> can put false weight on the shortest channels. Check this before any interpretation.
          </>
        ),
        method: (
          <>
            Measure the gaps of half a day or less on the scored wings. Then fit the coefficients again on fold {r.folds[0]}, with the base fixed, before and after{" "}
            <Term k="jitter">jitter</Term> of each time inside its day.
          </>
        ),
        result: [
          <>
            {d.ties1.text} ({w1}) and {d.ties2.text} ({w2}) of the gaps are half a day or less. In the whole catalog, {d.tiesCatalog.text} of the gaps are exactly zero.
          </>,
          <>
            With the base fixed, n is {ties.total_n.as_recorded.toFixed(4)} as recorded and {ties.total_n.ties_jittered.toFixed(4)} with jitter ({ties.total_n.survives_pct}% survives).
            The weight stays on 60d/3deg. The share on the two shortest timescales is {ties.short_share_pct.as_recorded.toFixed(1)}% before jitter and{" "}
            {ties.short_share_pct.ties_jittered.toFixed(1)}% after.
          </>,
          <>Thus, the ties do not carry the result. The weight is on a slow channel. This is a slow correction to the rate, not triggering.</>,
        ],
      },
      {
        title: "Find where each base is wrong",
        task: 64,
        purpose: <>A history term can fill the errors of a poor base, instead of describing triggering. Find where the history term puts its mass.</>,
        method: (
          <>
            Map the residuals of each base on a grid. Then measure the part of the history mass that lands in the <Term k="subcritical">subcritical region</Term>, where B is below
            B_crit. There, adding history to the intensity and adding it to the field B are different models.
          </>
        ),
        math: {
          lines: [<>Λ &lt; c · (log 2)^α</>, <>share = history mass in that region / all history mass</>],
          terms: [
            ["c, α", <>The global constants of the <Term k="emission">emission</Term>. Here α = 1.</>],
            ["log 2", "softplus(0) = log 2. Thus, B < B_crit is the same as Λ below c · (log 2)^α."],
          ],
        },
        fig: {
          src: asset(6, "fig9_residuals.png"),
          title: "Figure 9 · Where each base is wrong, and where the history term lives",
          caption: "",
          alt: "Two residual maps, a history-term map, and a bar chart of mass below critical",
          wide: true,
          read: (
            <>
              <p>Panels (a) and (b) show the residuals of each base on 18N. Panel (c) shows the fitted history term on 18N.</p>
              <p>Panel (d) compares the share of history mass below B_crit with the share of the plane that is below B_crit.</p>
            </>
          ),
        },
        result: [
          <>
            On the champion, <strong>{d.massShare.text}</strong> of the history mass lands where B is below B_crit, on {d.massPlane.text} of the plane. On FiLM, the share is{" "}
            {d.massFilm.text}.
          </>,
          <>The large champion share is consistent with its collapsed base. A base that is small over much of the plane gives the history term no other place to go.</>,
        ],
      },
    ],
    ablation: [
      {
        title: "Score the board against the floor",
        task: 65,
        purpose: (
          <>
            Give the plain held-out <Term k="ablation">ablation</Term> on one base. This is the reading that most people quote. It is also the reading that a wrong base changes most
            easily.
          </>
        ),
        method: (
          <>
            Compare three arms on the champion: no history, the short arm (2-day and 5-day channels only) and the full bank. Compare each arm with its own floor. Also give the{" "}
            <Term k="ks">KS distance</Term> of the time-rescaled gaps. Do not average the two metrics.
          </>
        ),
        chart: (
          <Chart note="The full board, in the order of REPORT.md. A red Δ means that history made the held-out score worse.">
            <BoardTable m={m} />
          </Chart>
        ),
        fig: {
          src: asset(6, "fig10_board.png"),
          title: "Figure 10 · Three models, two metrics, and the floor",
          caption: "",
          alt: "Bars of held-out NLL with floor bands, and KS distances per model",
          wide: true,
          read: (
            <>
              <p>Panel (a) shows the three champion arms against the no-history row, with the floor of each arm.</p>
              <p>Panel (b) shows the KS distance of each wing. The bank arm has the best KS, but its NLL is worse.</p>
            </>
          ),
        },
        result: [
          <>
            The short arm gains <strong>{d.shortGain.text}</strong>, inside its {d.shortFloor.text} floor. This is no detection.
          </>,
          <>
            The bank has the best median KS ({d.bankKs.text}, against {d.nohistKs.text} without history), but its NLL is worse. KS sees only the time marginal. A 60-day running rate
            matches the time marginal well. Thus, the two metrics can rank the same models in opposite orders.
          </>,
        ],
      },
    ],
    checks: [
      {
        title: "Measure the leaky feature",
        task: 66,
        purpose: <>Find how much one wrong character can buy. This is the anti-gaming check of the week.</>,
        method: (
          <>
            Change sᵢ &lt; s to sᵢ ≤ s in the history sum. Then each event is its own parent. Its own kernel adds Σβ to its own rate. The compensator does not change, because one point
            has no width. Fit the leaky arm with a very high cap ({leak.cap}), and report whether the cap was necessary.
          </>
        ),
        math: {
          lines: [<>leak = NLL(strict) − NLL(leaky)</>],
          terms: [
            ["strict", "The bank arm with sᵢ < s."],
            ["leaky", "The same arm with sᵢ ≤ s."],
          ],
        },
        diagram: {
          title: "Diagram E · What one inequality sign buys",
          caption: "Real event times of 18N. Use the buttons to change the rule. The history strength is prescribed, not fitted.",
          node: <HistoryDiagram mode="leak" />,
          read: (
            <>
              <p>
                The orange line is the same for both rules. Thus, the expected count ∫Λ ds does not change. Only the dots change. Each dot is the rate that enters Σ log Λ for one event.
              </p>
              <p>
                With “sᵢ ≤ s”, each dot moves to the top of its own jump. Events with the same recorded time also count each other. Thus, the event sum increases while the cost stays the
                same. The gain is largest with τ = 2 d, where the jumps are tallest.
              </p>
            </>
          ),
        },
        chart: (
          <Chart note="Each bar is the gain in nats per hemicycle-year that one leak buys. The Week 4 and Week 5 values are the reference values that the notebook gives.">
            <SeBars
              label="Every leak the program has measured"
              rows={[
                { key: "w4", label: "Week 4: worst protocol violation", value: leak.week4, text: d.week4Leak.text, tone: "muted" },
                { key: "w5", label: "Week 5: stopping on the scored wing", value: leak.week5, text: d.week5Leak.text, tone: "muted" },
                { key: "w6", label: "Week 6: one character, < → ≤", value: leak.leak, text: d.leak.text, tone: "bad" },
              ]}
              caption="Nats per hemicycle-year bought by each leak."
            />
          </Chart>
        ),
        fig: {
          src: asset(6, "fig12_leak.png"),
          title: "Figure 12 · What one inequality sign buys",
          caption: "",
          alt: "Paired scores for strict and leaky arms, bars of three leaks, and objective curves against branching ratio",
          wide: true,
          read: (
            <>
              <p>Panel (a) shows the same wings, scored with &lt; and with ≤. Panel (b) shows every leak that the program measured.</p>
              <p>
                Panel (c) shows the objective along the direction of the strict arm, the 60-day channel. The leaky fit uses the 2-day channel. Thus, panel (c) does not show where the
                leaky optimum is.
              </p>
            </>
          ),
        },
        result: [
          <>
            NLL is {d.leakStrict.text} strictly past and {d.leakLeaky.text} leaky. The leak is <strong>{d.leak.text}</strong> nats per hemicycle-year: {d.timesWeek5.text} the Week 5
            stopping leak and {d.timesWeek4.text} the worst Week 4 violation.
          </>,
          <>
            All of it goes to the shortest, narrowest channel, 2d/3deg. The leaky n̂ = {d.leakN.text} is above 1, but it is not at the cap of {leak.cap}. Thus, the leak is what the data
            supports, not what the cap allowed.
          </>,
        ],
      },
      {
        title: "Generate a self-exciting wing",
        task: 67,
        purpose: <>A model of the Sun must make something that looks like the Sun. This is the physical-plausibility check of the week.</>,
        method: (
          <>
            Generate the held-out cycle 18 from the champion with its bank history, with sequential thinning (step 8). Compare it with the real cycle. Generate the base alone with the
            fixed-bound thinning of earlier weeks.
          </>
        ),
        chart: (
          <Chart note="The real cycle 18 and two generated versions. The orange cells are far from the observed values.">
            <PlausibilityTable m={m} d={d} />
          </Chart>
        ),
        fig: {
          src: asset(6, "fig13_generated.png"),
          title: "Figure 13 · A self-exciting wing, generated",
          caption: "",
          alt: "Butterfly diagram of three versions of cycle 18, time histograms, and log-log gap distributions",
          wide: true,
          read: (
            <>
              <p>Panel (a) shows cycle 18 in latitude: observed, generated with the bank history, and generated from the base alone.</p>
              <p>Panel (b) shows the events over time. Panel (c) shows the gaps between events on log-log axes.</p>
            </>
          ),
        },
        result: [
          <>
            The self-exciting wing has its centroid at <strong>{d.genCentroidShort.text}°</strong>. The observed centroid is {d.obsCentroidShort.text}°. The base alone gives{" "}
            {d.baseCentroidShort.text}°.
          </>,
          <>
            The predicted count is {p.history.predicted.toFixed(3)}, but only {p.history.from_base.toFixed(3)} comes from the base. Thus, the failure comes from the collapsed base, which
            lets the history term move away from the belt. It does not come from the generator.
          </>,
        ],
      },
    ],
    results: [
      {
        title: "Put the three readings on one axis",
        purpose: <>Read the three tests together, from the test that a wrong base changes least to the test that it changes most.</>,
        method: (
          <>
            Put each reading on one axis with the band that it must escape: the arrow of time against the null band, each base against its floor, and the short channels against their
            floor.
          </>
        ),
        chart: (
          <Chart note="Select a reading to see its numbers. For the FiLM row, change to the floor that two separately trained arms need.">
            <ReadingsBoard m={m} />
          </Chart>
        ),
        fig: {
          src: asset(6, "fig11_readings.png"),
          title: "Figure 11 · The three readings, most robust first",
          caption: "",
          alt: "Four rows of diamonds against grey bands",
          read: (
            <>
              <p>Each row is one reading. The grey band is what it must escape. A red mark escapes, in either direction.</p>
              <p>The champion row escapes in the direction that means history made the score worse.</p>
            </>
          ),
        },
        result: [
          <>
            <strong>No detection of memory survives.</strong> The champion row escapes its floor, but it is negative. The notebook text says “no detection”, and Figure 11 colours the row
            red. Both are true.
          </>,
          <>
            The FiLM row escapes its given floor. With the floor for two separate arms ({d.seedSpread2.text}), it is inside. The share of the bank on the two shortest timescales is{" "}
            {d.shortShare.text}. Thus, the bank does not use the 1 to 2 day scale where Week 1 found its one result.
          </>,
        ],
      },
      {
        title: "Draw what longitude would show",
        purpose: <>Show why this data cannot separate a nest from triggering.</>,
        method: (
          <>
            Draw two sets of events with an illustrative longitude, which this program does not use. One set is an <Term k="nest">active nest</Term>. The other set is a shared-cause
            increase. Then remove the longitude.
          </>
        ),
        fig: {
          src: asset(6, "fig14_longitude.png"),
          title: "Figure 14 · What longitude would show",
          caption: "An illustration with a longitude that this program does not use.",
          alt: "Two scatter plots: latitude against an illustrative longitude, and latitude against time",
          wide: true,
          read: (
            <>
              <p>Panel (a) shows the two sets in latitude and longitude. They look different: the nest is compact in longitude.</p>
              <p>Panel (b) shows the same events in latitude and time. Without longitude, the two sets give the same picture.</p>
            </>
          ),
        },
        result: [
          <>Every statistic in this notebook reads panel (b). Longitude is deferred in this program. Thus, this data cannot make the separation.</>,
        ],
      },
    ],
  };
}

function qaGroups(m: Week6Metrics, d: Derived6): QaGroup[] {
  const r = m.protocol_fingerprint.recipe;
  const leak = m.printed.leak_cell91;
  const ties = m.printed.ties_cell77;
  return [
    {
      title: "Two mechanisms and one instrument (steps 2 to 6)",
      items: [
        [
          "What must be true of the Sun for each mechanism, and what does each predict that the other does not?",
          <>
            <p>
              For a <Term k="sharedCause">shared cause</Term>, a hidden source below the surface makes some places and times more active. The events do not affect each other. For{" "}
              <Term k="triggering">triggering</Term>, one emergence must make the next emergence nearby more probable.
            </p>
            <p>Both give clusters. Only triggering gives an order: the parent comes first. A smooth shared cause gives no difference between forwards and backwards (step 9).</p>
          </>,
        ],
        [
          "Which events can the history sum use?",
          <>
            <p>The earlier events of the held-out wing: yes. A forecaster at time s has them. This is what a conditional intensity means. It is not leakage.</p>
            <p>The later events of the held-out wing: no. This is <Term k="leakage">leakage</Term>. The events of other wings: no, also leakage. Step 15 measures the cost of one case.</p>
          </>,
        ],
        [
          "Why does the sum use only one hemisphere?",
          <>
            <p>The hemispheres are separate units in the whole program. Also, the window of a wing is s = −6 to +11 years. Thus, adjacent cycles overlap in calendar time.</p>
            <p>A 60-day kernel could then reach into a withheld cycle. The restriction prevents this. A version across both hemispheres is deferred, like longitude.</p>
          </>,
        ],
        [
          "Why is the history term added to the intensity and not to the field B?",
          <>
            <p>
              Inside the softplus, the integral does not separate into a time part and a latitude part. Thus, it needs the frozen mesh. The mesh is not exact for these kernels
              (step 4). Added to the intensity, the integral has a closed form.
            </p>
            <p>
              Where B is far above B_crit, the two choices give the same model. They differ only where B &lt; B_crit. Step 13 measures this: {d.massShare.text} of the champion's
              history mass, but only {d.massFilm.text} on FiLM.
            </p>
          </>,
        ],
        [
          "What makes a coefficient have no unit, and which value is alarming?",
          <>
            <p>ν counts the expected direct offspring of one event. Thus, it has no unit. The sum n is the <Term k="branching">branching ratio</Term>.</p>
            <p>
              At n ≥ 1, each event has one or more offspring on average. Each generation is then at least as large as the one before, and the process explodes. A fit that presses the
              cap ({d.cap.text}) is a warning.
            </p>
          </>,
        ],
        [
          "Which timescale does the catalog change most, and how can we test it?",
          <>
            <p>
              The 2-day channel. Times are whole days, and many gaps are zero. Also, a group is first seen days after it emerges. Thus, a weight at 2 days can measure the observing
              routine. The jitter check in step 12 tests this: the short share is {ties.short_share_pct.as_recorded.toFixed(1)}% before jitter and{" "}
              {ties.short_share_pct.ties_jittered.toFixed(1)}% after.
            </p>
            <p>
              The 15-day and 60-day channels are near the <Term k="rotationPeriod">solar rotation period</Term>. A region that turns out of view and comes back can look like a child.
              A count of pairs at 25–30 days against a rotation-scrambled control can test this.
            </p>
          </>,
        ],
      ],
    },
    {
      title: "The arrow of time (steps 7 to 9)",
      items: [
        [
          "Can a forward pair count differ from a backward pair count?",
          <>
            <p>No. Write the two sets of pairs. Each forward pair (i, j) is a backward pair (j, i). The two sets are the same pairs with the labels exchanged.</p>
            <p>The notebook measured a difference of exactly 0. Diagram C shows the same thing on real events.</p>
          </>,
        ],
        [
          "What does a smooth error in the base do to a held-out score, and to the arrow?",
          <>
            <p>Events collect where the base predicts too little. A history term fills that space and gets a positive coefficient. A held-out score cannot see that this is not triggering.</p>
            <p>A smooth rate read backwards is still a smooth rate with no order. Thus, it does not make an arrow of time.</p>
          </>,
        ],
        [
          "The arrow test still needs a fitted base. Why is it robust?",
          <>
            <p>The base is needed as the reference. But the data and the base are reflected together. Thus, the base part of the score is the same in both directions, and it cancels.</p>
            <p>
              The two directions do not have the same compensator at the edges of the window. The memoryless null measures this offset: its mean is {d.nullMean.text}, not 0.
            </p>
          </>,
        ],
        [
          "Which calibration can show that triggering exists?",
          <>
            <p>
              Neither. The memoryless null shows what the statistic gives with no memory. It is not circular. The simulated triggering uses the same family that we fit. Thus, it only
              shows that the statistic can see triggering of that strength.
            </p>
            <p>A real result needs the real wings outside the null band. Here, {d.outside.text} wings are outside.</p>
          </>,
        ],
        [
          "Why is the old thinning wrong for a process with memory?",
          <>
            <p>It draws all candidates at one time, in random order. Thus, a candidate has no past to condition on, and the bound itself depends on the events that are drawn.</p>
            <p>
              Sequential thinning moves forward one candidate at a time. Between two candidates, the history term can only decrease. Thus, the rate at the start of a step is a valid bound.
            </p>
          </>,
        ],
      ],
    },
    {
      title: "The same question on two bases (steps 10 to 13)",
      items: [
        [
          "Which of the four outcomes did the result give?",
          <>
            <p>
              None cleanly. On the champion, Δ is {d.bankGain.text}: outside the floor, but negative. On FiLM, Δ is {d.filmGain.text}, above its given floor. The notebook therefore
              prints “cell 4: suspect the fit”.
            </p>
            <p>That is the correct call for the wrong reason. The FiLM coefficients did not move. Thus, the fit is not suspect: it is absent.</p>
          </>,
        ],
        [
          "Why are the two nested comparisons different quantities?",
          <>
            <p>
              A <Term k="nested">nested arm</Term> is its base plus coefficients. Set the coefficients to zero and the base comes back. Thus, each Δ measures history given what that base
              already explains.
            </p>
            <p>
              The difference between the two Δ values is the <Term k="degeneracy">degeneracy</Term>: how much clustering the two explanations can exchange. The notebook gives {(d.bankGain.value - d.filmGain.value).toFixed(4).replace("-", "−")} ±
              4.9824 nats per hemicycle-year over 2 wings. Here it mostly shows the collapse of the champion base.
            </p>
          </>,
        ],
        [
          "What can each base absorb?",
          <>
            <p>Both bases are smooth, and both use two numbers for each wing. Thus, both can absorb only the clustering that repeats from wing to wing.</p>
            <p>The history features are realization-specific. The neural field has many more parameters. Thus, it should absorb more of the repeated part than the champion can.</p>
          </>,
        ],
        [
          "What is the difference between a small effect and no detection?",
          <>
            <p>A gain inside the floor cannot be told apart from noise of the seed or of the wings. Thus, it is no detection. We cannot give it a size or a sign.</p>
            <p>The short arm, at {d.shortGain.text} against a floor of {d.shortFloor.text}, is no detection. It is not a small positive effect.</p>
          </>,
        ],
        [
          "How much of the shortest channel survives the tie check?",
          <>
            <p>
              The fitted weight on the shortest channels was already zero as recorded. After jitter, the short share is {ties.short_share_pct.ties_jittered.toFixed(1)}%. The total n
              changes from {ties.total_n.as_recorded.toFixed(4)} to {ties.total_n.ties_jittered.toFixed(4)}, on 60d/3deg.
            </p>
            <p>Thus, the ties do not carry the result. A short weight that vanished after jitter would have measured the observing routine.</p>
          </>,
        ],
        [
          "What happens if the coefficients are not bounded?",
          <>
            <p>
              The fit finds n just above 1. It gives the whole observed count to the history term and drives c to zero. The held-out score improves while the base vanishes. Then the model is
              no longer self-exciting around a base.
            </p>
            <p>The bound has a cost: a fit can press it. The champion bank does, with n̂ = {d.bankN.text} and fold {r.folds[0]} at the cap.</p>
          </>,
        ],
      ],
    },
    {
      title: "What one inequality sign buys (step 15)",
      items: [
        [
          "How large is the leak, and why?",
          <>
            <p>
              The leak is {d.leak.text} nats per hemicycle-year, {d.timesWeek5.text} the Week 5 leak of {d.week5Leak.text} and {d.timesWeek4.text} the Week 4 violation of{" "}
              {d.week4Leak.text}.
            </p>
            <p>
              With ≤, the own kernel of each event adds to its own rate, so the event sum increases. The compensator integrates over the window, and one point has no width. Thus, the cost
              does not change. The two effects are not symmetric, and this is the whole mechanism.
            </p>
          </>,
        ],
        [
          "Why is this leak different in kind from the Week 5 leak?",
          <>
            <p>The Week 5 leak used the likelihood of the scored wing to choose when to stop training.</p>
            <p>This leak puts the event of the scored wing into its own rate at the same instant. Thus, it uses the event before the event exists.</p>
          </>,
        ],
        [
          "What does a tie do under ≤?",
          <>
            <p>Two events with the same time each count the other as a parent, as well as themselves. Thus, ties make the leak larger.</p>
            <p>In the whole catalog, {d.tiesCatalog.text} of the gaps are exactly zero.</p>
          </>,
        ],
        [
          "Do the coefficients run away without a bound?",
          <>
            <p>
              No. The compensator increases linearly with β. The event sum increases only logarithmically. Thus, there is an optimum inside, and the leak is finite.
            </p>
            <p>
              The fit used a cap of {leak.cap} and ended at n̂ = {d.leakN.text}. Thus, the cap was not necessary, and the number is what the data supports.
            </p>
          </>,
        ],
        [
          "Which events can a held-out wing use?",
          <>
            <p>Its own earlier events: yes. Its own events at the same instant or later: no. The events of any other wing: no.</p>
          </>,
        ],
      ],
    },
    {
      title: "What this data cannot decide (steps 17 and 18)",
      items: [
        [
          "Why do the readings come in this order?",
          <>
            <p>
              A wrong base cannot make an arrow of time, because the base cancels. Thus, the arrow comes first. The two-base test changes the base on purpose, so it shows how much the
              base matters. The single-base ablation cannot separate memory from base error. Thus, it comes last.
            </p>
          </>,
        ],
        [
          "What is the honest summary?",
          <>
            <p>
              No detection of memory survives on this profile. The short channels gain {d.shortGain.text}, inside a floor of {d.shortFloor.text}. The full bank on the champion makes the
              score worse by {d.bankGain.text.replace("−", "")}.
            </p>
            <p>
              The data cannot separate a shared cause from triggering. The reason is a missing coordinate, longitude, and not only the sample size.
            </p>
          </>,
        ],
        [
          "Why does longitude matter?",
          <>
            <p>
              An <Term k="nest">active nest</Term> is compact in longitude. When we add up over longitude, each nest falls in the same latitude band as the rest of the belt (Figure 14).
            </p>
            <p>Even with longitude, both mechanisms predict compact groups. Only the order of events and the scaling of offspring would remain. Longitude is deferred in this program.</p>
          </>,
        ],
        [
          "Which data caveat threatens the result most: rotation, the first-observation lag, or the ties?",
          <>
            <p>
              Our ranking: the rotation period first. All the fitted weight is on the 60-day channel, and the rotation period of about 27 days is between the 15-day and 60-day
              channels. A region that comes back into view can look like a child.
            </p>
            <p>
              The lag and the ties act mostly at the short end. The fitted bank puts {d.shortShare.text} there. Thus, they threaten this result less. They would matter more for a
              detection at 2 days.
            </p>
          </>,
        ],
        [
          "Which one measurement would change the answer, and not only make it sharper?",
          <>
            <p>
              Longitude. The catalog has it, and this program defers it. A magnetogram emergence time would remove the lag. A catalog with times better than one day would remove the ties.
              These two would make the answer sharper. Only longitude can separate a nest from triggering.
            </p>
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
            <span className="label">Week 6 · Phase B · AI</span>
          </div>
          <h1 className="one-line">
            Does emergence have <em>memory</em>?
          </h1>
          <p className="lede" style={{ marginTop: "1.2rem" }}>
            <strong>The question:</strong> when groups emerge in clusters, is the cause a <Term k="sharedCause">shared cause</Term>, or does one emergence{" "}
            <Term k="triggering">trigger</Term> the next?
          </p>
          <p>
            This week adds a <Term k="historyTerm">history term</Term> to two models: the rate increases for some time after each nearby emergence. If the past improves the held-out
            prediction, the process has memory. The course accepts “the data cannot decide, and here is why” as a complete answer. On this profile, that is the answer.
          </p>
        </motion.div>
      </div>
    </section>
  );
}

export function Week6() {
  const state = useMetrics<Week6Metrics>(6);

  if (state.status === "loading") return <div className="wrap loading">Loading Week 6 results…</div>;
  if (state.status === "error")
    return (
      <div className="wrap loading">
        Could not load metrics.json ({state.message}). Run <code>npm run extract</code> in site/.
      </div>
    );

  const m = state.metrics;
  const d = derived6(m);
  const r = m.protocol_fingerprint.recipe;
  const sealed = r.withheld.join(", ");
  const leak = m.printed.leak_cell91;
  const A = stages(m, d);
  const start = stageStarts(STAGE_ORDER, A);

  return (
    <>
      <Header />

      <section style={{ paddingTop: "1rem", paddingBottom: "2rem" }}>
        <div className="wrap">
          <Reveal>
            <div className="stats">
              <Stat value={m.printed.arrow_of_time_cell71.real_outside_2sd} format={() => d.outside.text} label="Wings outside the memoryless band: no arrow of time" />
              <Stat value={d.shortGain.value} format={(v) => `+${v.toFixed(2)}`} label={`Short timescales on the champion, inside the ${d.shortFloor.text} floor`} />
              <Stat value={d.bankGain.value} format={(v) => v.toFixed(2).replace("-", "−")} label={`Full bank on the champion: history made it worse (± ${d.bankSe.text})`} />
              <Stat value={d.bankN.value} format={(v) => v.toFixed(4)} label={`Branching ratio of that bank, against a cap of ${d.cap.text}`} />
              <Stat value={leak.leak} format={(v) => `+${v.toFixed(4)}`} label="Bought by one wrong character (≤ for <)" hot />
            </div>
          </Reveal>
          <div style={{ marginTop: "1.5rem" }} />
          <Reveal className="callout taste-note">
            <p>
              <strong>Read this first: these numbers come from the <Term k="taste">taste profile</Term>, with two scored wings.</strong> The notebook fits {r.wings.length} north wings (
              {r.wings.join(", ")}) and scores cycles {r.folds.join(" and ")}. <Term k="fingerprint">Fingerprint</Term> <code>{d.digest.text}</code>.
            </p>
            <p>
              Each standard error uses 2 wings. A t-interval with 1 degree of freedom would be very wide (critical value 12.7 at 95%). Thus, read each SE as a scale, not as a confidence
              interval. Cycles {sealed} were never fitted or scored.
            </p>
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
            {[
              {
                t: "Two ways to cluster",
                b: (
                  <>
                    With a <Term k="sharedCause">shared cause</Term>, some places and times have a higher rate, and no group affects another. With <Term k="triggering">triggering</Term>,
                    each emergence makes the next one more probable.
                  </>
                ),
              },
              {
                t: "Memory as a model input",
                b: (
                  <>
                    The <Term k="historyTerm">history term</Term> adds rate after each past event. It uses eight <Term k="channel">channels</Term> with different timescales and widths.
                  </>
                ),
              },
              {
                t: "Compare an arm with its own base",
                b: (
                  <>
                    Each history arm is a <Term k="nested">nested arm</Term>. Set its coefficients to zero, and its base comes back. Thus, compare it only with that base.
                  </>
                ),
              },
              {
                t: "How much the past explains",
                b: (
                  <>
                    The <Term k="branching">branching ratio</Term> n is the mean number of direct offspring of each event. A ratio at its cap is a warning, not a discovery.
                  </>
                ),
              },
              {
                t: "Triggering has a direction",
                b: (
                  <>
                    A parent comes before its children. Thus, triggering gives an <Term k="arrow">arrow of time</Term>. But other causes can also give an arrow.
                  </>
                ),
              },
              {
                t: "A floor fixed before the result",
                b: (
                  <>
                    A gain counts only if it is outside the <Term k="floor">resolution floor</Term>. The floor is fixed before any comparison. With two wings, this is necessary.
                  </>
                ),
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

      <section id="data">
        <div className="wrap">
          <Reveal className="section-head">
            <span className="label">Data and two bases</span>
            <h2>The wings and the models that history is added to</h2>
            <p className="lede">The notebook first runs the earlier weeks again. Then it fits the two bases that the history term is tested on.</p>
          </Reveal>
          <Steps steps={A.data} start={start.data} />
        </div>
      </section>

      <section id="method">
        <div className="wrap">
          <Reveal className="section-head">
            <span className="label">Building the history term</span>
            <h2>One instrument for both mechanisms</h2>
            <p className="lede">
              We write the two mechanisms as models. Then we build the history term, integrate it exactly, fit its coefficients and run it on the held-out folds without leakage.
            </p>
          </Reveal>
          <Steps steps={A.method} start={start.method} />
        </div>
      </section>

      <section id="arrow">
        <div className="wrap">
          <Reveal className="section-head">
            <span className="label">Reading 1: arrow of time</span>
            <h2>Does the clustering have a direction in time?</h2>
            <p className="lede">This is the most robust reading. A smooth error in the base cannot make an arrow of time. Thus, it comes first.</p>
          </Reveal>
          <Steps steps={A.arrow} start={start.arrow} />
        </div>
      </section>

      <section id="bases">
        <div className="wrap">
          <Reveal className="section-head">
            <span className="label">Reading 2: two bases</span>
            <h2>The same question on two different bases</h2>
            <p className="lede">“Does history matter” has one answer for each base. We fix the floor first, then compare the two answers.</p>
          </Reveal>
          <Steps steps={A.bases} start={start.bases} />
        </div>
      </section>

      <section id="ablation">
        <div className="wrap">
          <Reveal className="section-head">
            <span className="label">Reading 3: ablation</span>
            <h2>The plain held-out score on one base</h2>
            <p className="lede">This is the weakest reading. A wrong base changes it most easily. We report it with its floor.</p>
          </Reveal>
          <Steps steps={A.ablation} start={start.ablation} />
        </div>
      </section>

      <section id="checks">
        <div className="wrap">
          <Reveal className="section-head">
            <span className="label">Leak and plausibility</span>
            <h2>One wrong character, and one generated wing</h2>
            <p className="lede">Two checks that every week makes: how much a leak can buy, and whether the model can make something like the Sun.</p>
          </Reveal>
          <Steps steps={A.checks} start={start.checks} />
        </div>
      </section>

      <section id="results">
        <div className="wrap">
          <Reveal className="section-head">
            <span className="label">Results</span>
            <h2>Three readings, and no detection of memory</h2>
            <p className="lede">We read the three tests together. Then we show the coordinate that this data does not have.</p>
          </Reveal>
          <Steps steps={A.results} start={start.results} />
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
                <li>No detection of memory survives on any of the three readings.</li>
                <li>The two shortest timescales show nothing. The short arm stays inside its floor, and the bank puts {d.shortShare.text} of its weight there.</li>
                <li>A flexible history term on a parametric base can replace the base. The branching ratio presses its cap, and the generated wing fails.</li>
                <li>One wrong character buys {d.leak.text} nats per hemicycle-year.</li>
                <li>KS and NLL can rank the same models in opposite orders.</li>
              </ul>
            </Reveal>
            <Reveal className="panel" delay={0.08}>
              <h3 style={{ marginBottom: "1rem" }}>The results do not show</h3>
              <ul className="checklist no">
                <li>That emergence has no memory. The arrow test is weak, and two scored wings cannot resolve effects below a few nats.</li>
                <li>Anything about history on FiLM. With the given learning rate, its coefficients could not move.</li>
                <li>A separation of triggering from a nest-scale shared cause. That needs longitude, which is deferred.</li>
                <li>Anything about cycles {sealed}. They were never fitted or scored.</li>
              </ul>
            </Reveal>
          </div>

          <div style={{ marginTop: "3rem" }} />
          <Reveal className="section-head">
            <h3>What the data can and cannot decide</h3>
            <p className="lede">
              The strongest positive result that this design could give is “realization-specific clustering, consistent with triggering or with a nest-scale shared cause”. On this profile,
              even that was not reached.
            </p>
          </Reveal>
          <LimitsGrid
            items={[
              [
                "Pair statistics cannot separate them",
                "A shared-cause process can give exactly the same pair counts as a self-exciting process. Forward and backward pair counts are the same pairs with the labels exchanged (step 7).",
              ],
              [
                "An arrow would not prove triggering",
                "The asymmetry enters only at second order in n. A nest that starts quickly and fades slowly gives an arrow with no triggering. The order of the catalog can also give one.",
              ],
              [
                "Nests are a shared cause",
                "Approximately a third to 61% of groups emerge in nests that are compact in longitude. The proposed mechanisms are shared sources below the surface. No proposal says that one emergence triggers the next.",
              ],
              [
                "The catalog adds structure at both ends",
                "Far-side groups of one nest turn into view within about 2 days of each other. A group that lives through one rotation can get a new number about 27 days later. It is not verified whether this catalog links them.",
              ],
              [
                "Longitude is deferred",
                "A nest is compact in longitude. When we add up over longitude, every nest falls in the same latitude band as the rest of the belt (Figure 14). Thus, this data cannot make the separation.",
              ],
              [
                "A deterministic base limits the reading",
                "A positive gain on a deterministic base means triggering or a random shared cause, never triggering alone. A wrong base also makes the history term larger, as the champion bank shows.",
              ],
            ]}
          />
        </div>
      </section>

      <section id="questions">
        <div className="wrap">
          <Reveal className="section-head">
            <span className="label">Questions and answers</span>
            <h2>The questions before each analysis</h2>
            <p className="lede">
              The notebook asks these questions before each analysis. We answer them before we see the results, and then we compare the answers with the results.
            </p>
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
              ["Two scored wings", "Each standard error uses cycles 18 and 19 in the north. Read each one as a scale, and read each result as a direction."],
              ["ν against the base", "The history coefficients and the base both add expected count. Only their shapes separate them. When they exchange count, the base collapses and n̂ presses the cap."],
              ["The gauge still holds", "B_crit = 1, α = 1 and one global c stay fixed. The history term is added to the intensity, not to B. Thus, it does not change the gauge."],
              ["First observation is not emergence", "Groups are first seen at a median of about 65° from the central meridian. Thus, event times are late by up to several days. At the 2-day channel, this lag is important."],
              ["Whole-day times", "Event times are whole days. Each KS value uses times with jitter inside their day, with a stated seed."],
              ["Data assumptions", "Exposure is treated as complete for this catalog. Longitude is deferred. The latent field is deterministic: random (Cox) latents are out of scope."],
            ]}
          />
          <Reveal>
            <h3 style={{ marginTop: "2.5rem", marginBottom: ".8rem" }}>What to run next</h3>
            <ul className="checklist">
              <li>Run the full profile on a GPU. Two scored wings cannot resolve effects below a few nats.</li>
              <li>Give the neural history coefficients their own learning rate. This changes a given cell. Thus, it is a change to the protocol and must be reported as one.</li>
              <li>Fit the bank on the champion again with the base fixed, as a control. On fold {r.folds[0]}, this already gives n ≈ 0.44 instead of the cap, with no collapse.</li>
              <li>Check if the catalog gives a new number to a group that lives through a rotation, at 25–30 days, against a rotation-scrambled control.</li>
            </ul>
          </Reveal>
        </div>
      </section>
    </>
  );
}
