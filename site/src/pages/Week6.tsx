import type { ReactNode } from "react";
import { motion, useReducedMotion } from "motion/react";
import { ArmInspector } from "../components/ArmInspector";
import { Figure, type FigureInfo } from "../components/Figure";
import { ReadingsBoard } from "../components/ReadingsBoard";
import { Reveal } from "../components/Reveal";
import { SeBars } from "../components/SeBars";
import { Stat } from "../components/Stat";
import { Term } from "../components/Term";
import { LINKS, WEEKS } from "../content/program";
import { asset, useMetrics } from "../data/load";
import { ARM_LABEL, BASE_LABEL, boardRows, derived6, type Derived6, type Week6Metrics } from "../data/week6";

// Numbers come from metrics.json at run time, formatted once in data/week6.ts (derived6, boardRows).
// Prose-only numbers are quoted from REPORT.md; `npm run check` audits both.

const week = WEEKS[5];

interface Step {
  n: number;
  title: string;
  what: ReactNode;
  why: ReactNode;
  result: ReactNode;
}

function steps(m: Week6Metrics, d: Derived6): Step[] {
  const r = m.protocol_fingerprint.recipe;
  return [
    {
      n: 56,
      title: "Build the history bank",
      what: (
        <>
          A <Term k="historyTerm">history term</Term> with eight <Term k="channel">channels</Term>: timescales of {r.tau_days.join(", ")} days, each with a latitude width of {r.ell_deg.join("° or ")}°. Only
          strictly past events from the same wing count.
        </>
      ),
      why: <>A decaying summary of recent nearby emergences is the input a triggering model needs. Strictly past, so an event never helps predict itself.</>,
      result: <>The history field is realization-specific: it follows the actual events of each wing (Figure 3).</>,
    },
    {
      n: 57,
      title: "Integrate the history term exactly",
      what: <>Write the history term's integral in closed form, and compare it with the frozen quadrature mesh, channel by channel.</>,
      why: <>The integral term of the likelihood must be right to the size of the effects being measured.</>,
      result: (
        <>
          The worst channel, 5d/3deg, is at {d.meshWorst.text} of exact: about {d.meshNats.text} nats per hemicycle-year on 19N. The short-arm gain is only {d.shortGain.text}, so the closed form is needed.
        </>
      ),
    },
    {
      n: 58,
      title: "Fit the eight coefficients",
      what: (
        <>
          Fit one coefficient ν per channel on the training wings, with the global c count-matched. Their sum is the <Term k="branching">branching ratio</Term>, capped at {d.cap.text}.
        </>
      ),
      why: <>Each ν says how many direct offspring an event has through that channel.</>,
      result: <>On the champion, the full bank reaches n̂ = {d.bankN.text}, pressing the cap. Fold 18 sits at the cap itself.</>,
    },
    {
      n: 59,
      title: "Build the two-arm runner",
      what: <>Run each arm on the held-out folds. The cache name carries the arm, and the checked digest carries the arm and the strictness switch.</>,
      why: <>A held-out wing may use its own past, but never its future, and a cached leaky run must never stand in for an honest one.</>,
      result: <>A strict bank cache cannot satisfy the leaky arm. The clock is re-derived inside each fold.</>,
    },
    {
      n: 60,
      title: "Count pairs forwards and backwards",
      what: <>On time-rescaled events, count pairs closer than δ looking forwards and looking backwards.</>,
      why: <>It is the obvious test for an arrow of time, and it cannot work.</>,
      result: <>The two counts are identical for any list of times: they are the same pairs with the labels swapped. The difference was exactly 0 (Figure 5).</>,
    },
    {
      n: 61,
      title: "Write a sequential generator",
      what: <>Ogata thinning: simulate a process whose rate depends on the events already drawn.</>,
      why: <>To calibrate the arrow statistic, and to generate a self-exciting wing in Task 67.</>,
      result: <>Used for the triggering calibration and for the generated cycle 18.</>,
    },
    {
      n: 62,
      title: "Measure the arrow of time",
      what: (
        <>
          Fit the history coefficients forwards and on the reversed sequence. The statistic is the forward gain minus the backward gain on the held-out wing. Calibrate it on a memoryless null (
          {d.nullDraws.text}) and on simulated triggering.
        </>
      ),
      why: <>Triggering has an <Term k="arrow">arrow of time</Term>. A shared cause with no memory does not.</>,
      result: (
        <>
          The band is {d.bandLo.text} to {d.bandHi.text}. The two wings give {d.stat1.text} and {d.stat2.text}: {d.outside.text} outside. No arrow.
        </>
      ),
    },
    {
      n: 63,
      title: "Fit the bank on two bases",
      what: <>The same eight coefficients, on the Week 4 champion and on the Week 5 FiLM field. Each arm is compared only with its own base, wing by wing.</>,
      why: <>A gain that appears on both bases is harder to blame on one base's errors.</>,
      result: (
        <>
          On the champion, history made the held-out score worse: {d.bankGain.text} ± {d.bankSe.text}. On FiLM it is {d.filmGain.text}, but the coefficients never moved.
        </>
      ),
    },
    {
      n: 64,
      title: "Find where each base is wrong",
      what: <>Map each base's residuals, and measure where the history term puts its mass.</>,
      why: <>A history term can fill the holes in a poor base instead of describing triggering.</>,
      result: (
        <>
          On the champion, {d.massShare.text} of the history mass lands where the base's B is below critical, on {d.massPlane.text} of the plane. On FiLM, {d.massFilm.text}.
        </>
      ),
    },
    {
      n: 65,
      title: "Score the board against the floor",
      what: (
        <>
          Compare each arm with its own base against a <Term k="floor">resolution floor</Term>: the larger of the paired standard error and the seed spread ({d.seedSpread.text}), declared before any comparison.
        </>
      ),
      why: <>With two scored wings, a rule fixed in advance is the only protection against reading noise.</>,
      result: (
        <>
          The short arm gains {d.shortGain.text}, inside its {d.shortFloor.text} floor: no detection. The bank on the champion has the best KS ({d.bankKs.text}) while its NLL is worse.
        </>
      ),
    },
    {
      n: 66,
      title: "Measure the leaky feature",
      what: <>Write one character wrong: ≤ instead of &lt; in the history sum, so each event counts itself as its own parent.</>,
      why: <>An anti-gaming check: how much can a leak buy?</>,
      result: (
        <>
          {d.leak.text} nats per hemicycle-year, {d.timesWeek5.text} the Week 5 stopping leak and {d.timesWeek4.text} Week 4's worst violation, as the notebook gives them.
        </>
      ),
    },
    {
      n: 67,
      title: "Generate a self-exciting wing",
      what: <>Generate held-out cycle 18 from the champion with its bank history, and compare it with the real cycle.</>,
      why: <>A physical-plausibility check: a model of the Sun should produce something like the Sun.</>,
      result: (
        <>
          The generated wing sits at {d.genCentroidShort.text}° against {d.obsCentroidShort.text}° observed. The base alone, drawn with the same generator, lands at {d.baseCentroidShort.text}°.
        </>
      ),
    },
  ];
}

const FIGURES: FigureInfo[] = [
  {
    src: asset(6, "fig1_data_bases.png"),
    title: "Figure 1 · The wings, and the two bases",
    caption: "(a) Every development event on the standard clock, coloured by amplitude. (b, c) The champion's and the FiLM field's intensity on 19N.",
    alt: "Butterfly diagram coloured by amplitude, and two heat maps of intensity with events",
    wide: true,
  },
  {
    src: asset(6, "fig2_mechanisms.png"),
    title: "Figure 2 · Two mechanisms, before either is fitted",
    caption: "(a) A shared cause: events cluster in nests, but none causes another. (b) Triggering: parents and children joined by lines. (c) The four timescales of the bank, against the rotation period and the mesh spacing.",
    alt: "Two simulated butterfly patches, one with clustered nests and one with linked events, and four kernel curves",
    wide: true,
  },
  {
    src: asset(6, "fig3_history_field.png"),
    title: "Figure 3 · The history field over a wing",
    caption: "(a) The history term on 19N, built from that wing's own events. (b) Base plus history. (c) The rate from each, over time, at a prescribed n = 0.16.",
    alt: "A history-term heat map, a combined intensity map, and two rate curves",
    wide: true,
  },
  {
    src: asset(6, "fig4_compensator.png"),
    title: "Figure 4 · The integral term in closed form, against the frozen mesh",
    caption: "(a) Mesh over exact, for each channel. (b) The share of each kernel inside the latitude domain, near the equator.",
    alt: "Bar chart of mesh-to-exact ratios per channel, and two curves of kernel fraction against latitude",
    wide: true,
  },
  {
    src: asset(6, "fig5_pair_counts.png"),
    title: "Figure 5 · The test that cannot work",
    caption: "(a) Forward and backward pair counts on 18N's rescaled times are identical; their difference is zero. (b) The rescaled gaps the base leaves behind, against Exp(1).",
    alt: "Two overlapping pair-count curves with a flat difference line, and a histogram of rescaled gaps",
    wide: true,
  },
  {
    src: asset(6, "fig6_arrow.png"),
    title: "Figure 6 · The arrow of time",
    caption: "(a) The statistic on the memoryless null, on simulated triggering, and on the two real wings, against the null band. (b) Held-out gain read forwards and backwards.",
    alt: "Dot plot of the arrow statistic against a grey band, and paired bars of forward and backward gain",
    wide: true,
  },
  {
    src: asset(6, "fig7_four_readings.png"),
    title: "Figure 7 · Four outcomes, before the result",
    caption: "Δ on the neural field against Δ on the champion. The grey floor and the four labelled regions are fixed before anything is fitted.",
    alt: "A plane divided into four labelled regions by grey floor bands, with two reference leak lines",
  },
  {
    src: asset(6, "fig8_two_bases.png"),
    title: "Figure 8 · Eight coefficients on two bases",
    caption: "(a) The bank coefficients on each base. All the champion's weight is on 60d/3deg. (b) Bank against its own base's no-history row, wing by wing. (c) Where the run lands on Figure 7's plane.",
    alt: "Bar chart of coefficients by channel, paired gains with floors, and a measured point on the four-region plane",
    wide: true,
  },
  {
    src: asset(6, "fig9_residuals.png"),
    title: "Figure 9 · Where each base is wrong, and where the history term lives",
    caption: "(a, b) Each base's residuals on 18N. (c) The fitted history term on 18N. (d) The share of history mass where B is below critical, against the share of the plane.",
    alt: "Two residual maps, a history-term map, and a bar chart of mass below critical",
    wide: true,
  },
  {
    src: asset(6, "fig10_board.png"),
    title: "Figure 10 · Three models, two metrics, and the floor",
    caption: "(a) The champion's three arms against its no-history row and each arm's floor. (b) KS distance per wing; the bank arm has the best KS while its NLL is worse.",
    alt: "Bars of held-out NLL with floor bands, and KS distances per model",
    wide: true,
  },
  {
    src: asset(6, "fig11_readings.png"),
    title: "Figure 11 · The three readings, most robust first",
    caption: "Each reading against the band it must escape. Red marks an escape, in either direction; the champion row escapes in the direction that means history hurt.",
    alt: "Four rows of diamonds against grey bands",
  },
  {
    src: asset(6, "fig12_leak.png"),
    title: "Figure 12 · What one inequality sign buys",
    caption: "(a) The same wings scored with < and with ≤. (b) Every leak measured in the program. (c) The objective along the strict arm's direction; it does not show where the leaky optimum is.",
    alt: "Paired scores for strict and leaky arms, bars of three leaks, and objective curves against branching ratio",
    wide: true,
  },
  {
    src: asset(6, "fig13_generated.png"),
    title: "Figure 13 · A self-exciting wing, generated",
    caption: "Cycle 18 observed, generated with the champion's bank history, and generated from the base alone: (a) in latitude, (b) in time, (c) gaps between events.",
    alt: "Butterfly diagram of three versions of cycle 18, time histograms, and log-log gap distributions",
    wide: true,
  },
  {
    src: asset(6, "fig14_longitude.png"),
    title: "Figure 14 · What longitude would show",
    caption: "An illustration with a longitude this program does not use. (a) A nest and a shared-cause enhancement look different in longitude. (b) Without longitude they are the same picture.",
    alt: "Two scatter plots: latitude against an illustrative longitude, and latitude against time",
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
            <span className="label">Week 6 · Phase B · AI</span>
            <span className="chip"><i />Homework 6 · {week.homework} · complete</span>
          </div>
          <h1>Does emergence have memory? <em>This data cannot decide.</em></h1>
          <p className="lede" style={{ marginTop: "1.2rem" }}>
            <strong>The question:</strong> when emergences cluster, is it a shared underlying cause, or one emergence triggering the next?
          </p>
          <p>
            This week adds a <Term k="historyTerm">history term</Term> to two models: the rate rises for a while after each nearby emergence. If knowing the past improves held-out prediction, there is
            memory. The course allows a clearly argued "the data cannot decide, and here is why" as a complete answer. On this profile, that is the answer.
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
  const p = m.printed.plausibility_cell96;
  const leak = m.printed.leak_cell91;

  return (
    <>
      <Header />

      <section style={{ paddingTop: "1rem" }}>
        <div className="wrap">
          <Reveal className="callout taste-note">
            <p>
              <strong>Read this first: as in Week 5, these numbers come from the <Term k="taste">taste profile</Term>, two scored wings deep.</strong> The notebook fits {r.wings.length} northern wings (
              {r.wings.join(", ")}) and scores cycles {r.folds.join(" and ")}. Fingerprint <code>{d.digest.text}</code>.
            </p>
            <p>
              Every standard error rests on 2 wings. A t-interval with 1 degree of freedom would be enormous (critical value 12.7 at 95%), so read each SE as a scale, not as a confidence interval.
              Cycles {sealed} were never fitted or scored.
            </p>
          </Reveal>
        </div>
      </section>

      <section style={{ paddingTop: "1.5rem" }}>
        <div className="wrap">
          <Reveal>
            <div className="stats">
              <Stat value={m.printed.arrow_of_time_cell71.real_outside_2sd} format={() => d.outside.text} label="Wings outside the memoryless band: no arrow of time" />
              <Stat value={d.shortGain.value} format={(v) => `+${v.toFixed(2)}`} label={`Short timescales on the champion, inside the ${d.shortFloor.text} floor`} />
              <Stat value={d.bankGain.value} format={(v) => v.toFixed(2).replace("-", "−")} label={`Full bank on the champion: history hurt (± ${d.bankSe.text})`} />
              <Stat value={d.bankN.value} format={(v) => v.toFixed(4)} label={`Branching ratio of that bank, against a cap of ${d.cap.text}`} />
              <Stat value={leak.leak} format={(v) => `+${v.toFixed(4)}`} label="Bought by one wrong character (≤ for <)" hot />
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
                t: "Two ways to cluster",
                b: <>A <Term k="sharedCause">shared cause</Term> favours some places and times, and no group affects another. <Term k="triggering">Triggering</Term>: each emergence makes the next more likely.</>,
              },
              {
                t: "Memory as a model input",
                b: <>The <Term k="historyTerm">history term</Term> adds rate after each past event, through eight <Term k="channel">channels</Term> of different timescale and width.</>,
              },
              {
                t: "Compare an arm with its own base",
                b: <>Each history arm is a <Term k="nested">nested arm</Term>: set its coefficients to zero and its base comes back. So it is only compared with that base.</>,
              },
              {
                t: "How much is explained by the past",
                b: <>The <Term k="branching">branching ratio</Term> n is the mean number of direct offspring per event. A ratio pressing its cap is a warning, not a discovery.</>,
              },
              {
                t: "Triggering has a direction",
                b: <>A parent comes before its children, so triggering gives an <Term k="arrow">arrow of time</Term>. But an arrow can also come from other sources.</>,
              },
              {
                t: "A floor fixed in advance",
                b: <>A gain counts only if it escapes the <Term k="floor">resolution floor</Term>, chosen before any comparison. With two wings, this is essential.</>,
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

      <section id="readings">
        <div className="wrap">
          <Reveal className="section-head">
            <span className="label">Main result · interactive</span>
            <h2>Three readings, and no detection of memory</h2>
            <p className="lede">
              The notebook reads the question three ways, starting with the one a wrong base corrupts least. Each reading has its own band to escape. Select a reading to see its numbers, and switch the
              FiLM row to the floor that two separately trained arms need.
            </p>
          </Reveal>
          <Reveal className="panel">
            <ReadingsBoard m={m} />
          </Reveal>
          <div className="grid-3" style={{ marginTop: "1.25rem" }}>
            <Reveal className="callout">
              <p>
                <strong>The one escape is in the wrong direction.</strong> On the champion, the full bank is {d.bankGain.text} ± {d.bankSe.text}: outside the floor, but history hurt the held-out score on
                both wings. The notebook's text says "no detection" and its Figure 11 marks the row red. Both are true.
              </p>
            </Reveal>
            <Reveal className="callout cool" delay={0.06}>
              <p>
                <strong>The FiLM gain is not a history measurement.</strong> Its coefficients ended at {d.filmN.text} against a start of {d.filmStart.text}. The +1.39 is a difference between two separately
                trained networks, and the two-arm floor ({d.seedSpread2.text}) contains it.
              </p>
            </Reveal>
            <Reveal className="callout cool" delay={0.12}>
              <p>
                <strong>The arrow test is weak.</strong> Away from criticality, forward and backward likelihoods differ by only about 0.2%. So no arrow on {d.outside.text} wings is weak evidence against
                triggering, not evidence of absence.
              </p>
            </Reveal>
          </div>
          <Reveal className="panel board-seeds">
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
              Held-out NLL in nats per hemicycle-year; lower is better. Δ compares each arm with the no-history row of its own base. There is no column comparing a champion row with a FiLM row, by
              design: such a difference changes the base and the history term at once, so it answers neither question.
            </p>
          </Reveal>
        </div>
      </section>

      <hr className="rule" />

      <section id="collapse">
        <div className="wrap">
          <Reveal className="section-head">
            <span className="label">Why · interactive</span>
            <h2>The history term replaces the base</h2>
            <p className="lede">
              Pick an arm. Left: where its weight goes, channel by channel. Right: how each held-out wing's expected count splits between the base and the history term. Switch from "no history" to "bank" on
              the champion and watch the base shrink.
            </p>
          </Reveal>
          <Reveal className="panel">
            <ArmInspector m={m} />
          </Reveal>
          <div className="grid-3" style={{ marginTop: "1.25rem" }}>
            <Reveal className="callout">
              <p>
                <strong>A collapsed base.</strong> On 18N the champion's bank fit leaves {d.base1.text} expected events to the base and {d.hist1.text} to history. All the weight is on the 60-day / 3° channel,
                which acts as a running estimate of the local rate.
              </p>
            </Reveal>
            <Reveal className="callout cool" delay={0.06}>
              <p>
                <strong>The literature reads this as misspecification.</strong> A branching ratio pressing its bound signals a misspecified or non-stationary base, not triggering (Filimonov & Sornette 2015;
                Omi, Hirata & Aihara 2017).
              </p>
            </Reveal>
            <Reveal className="callout cool" delay={0.12}>
              <p>
                <strong>Mass where the base is subcritical.</strong> {d.massShare.text} of the champion's history mass lands where B is below B<sub>crit</sub>, against {d.massFilm.text} on FiLM. A base
                that is small over much of the plane leaves history nowhere else to go.
              </p>
            </Reveal>
          </div>
        </div>
      </section>

      <hr className="rule" />

      <section id="generated">
        <div className="wrap">
          <Reveal className="section-head">
            <span className="label">Task 67 · physical plausibility</span>
            <h2>A self-exciting cycle 18 lands in the wrong place</h2>
          </Reveal>
          <div className="grid-2 wide-left">
            <Reveal className="panel">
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
              <p className="chart-note">Generated by sequential (Ogata) thinning from the fold that never saw cycle 18.</p>
            </Reveal>
            <div className="stack">
              <Reveal className="callout">
                <p>
                  <strong>{d.genCentroidShort.text}° against {d.obsCentroidShort.text}°.</strong> The self-exciting wing sits far from the equator (Figure 13). The base alone, drawn
                  with the same machinery, lands at {d.baseCentroidShort.text}°.
                </p>
              </Reveal>
              <Reveal className="callout cool" delay={0.08}>
                <p>
                  <strong>The failure traces to the collapsed base, not to the generator.</strong> With the base reduced to about 71 events, the history term is left to
                  wander.
                </p>
              </Reveal>
            </div>
          </div>
        </div>
      </section>

      <hr className="rule" />

      <section id="leak">
        <div className="wrap">
          <Reveal className="section-head">
            <span className="label">Task 66 · anti-gaming check</span>
            <h2>One character, ≤ instead of &lt;</h2>
            <p className="lede">
              With ≤, every event becomes its own parent. That raises its own intensity while the integral term stays the same. The held-out score improves by a huge amount, and none of it is real.
            </p>
          </Reveal>
          <div className="grid-2 wide-left">
            <Reveal className="panel">
              <SeBars
                label="Every leak the program has measured"
                rows={[
                  { key: "w4", label: "Week 4: worst protocol violation", value: leak.week4, text: d.week4Leak.text, tone: "muted" },
                  { key: "w5", label: "Week 5: stopping on the scored wing", value: leak.week5, text: d.week5Leak.text, tone: "muted" },
                  { key: "w6", label: "Week 6: one character, < → ≤", value: leak.leak, text: d.leak.text, tone: "bad" },
                ]}
                caption="Nats per hemicycle-year bought by each leak. The Week 4 and Week 5 values are the reference values the notebook gives."
              />
            </Reveal>
            <div className="stack">
              <Reveal className="callout">
                <p>
                  <strong>All of it goes to the shortest, narrowest channel.</strong> The leaky fit puts its weight on 2d/3deg, as the mechanism predicts. Its n̂ = {d.leakN.text} is nominally explosive,
                  but it is not at the leak cap of 50, so the number is what the data supports.
                </p>
              </Reveal>
              <Reveal className="callout cool" delay={0.08}>
                <p>
                  <strong>A note on the reference values.</strong> The notebook compares with a Week 5 stopping leak of {d.week5Leak.text}. My own Week 5 run, on the taste profile, measured 1.87 (a lower
                  bound). Either way, the one-character leak is far larger.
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
            <span className="label">Three smaller checks</span>
            <h2>Metrics, ties and the mesh</h2>
          </Reveal>
          <div className="grid-3">
            <Reveal className="panel">
              <h3 style={{ fontSize: "1.08rem", marginBottom: ".5rem" }}>KS disagrees with NLL</h3>
              <p style={{ marginBottom: 0, fontSize: ".95rem" }}>
                The champion's bank arm has the best median KS distance ({d.bankKs.text}, against {d.nohistKs.text} without history) while its held-out NLL is worse. KS sees only the time marginal, and a
                60-day running rate is good at matching it. The two metrics are never averaged.
              </p>
            </Reveal>
            <Reveal className="panel" delay={0.05}>
              <h3 style={{ fontSize: "1.08rem", marginBottom: ".5rem" }}>Ties are common</h3>
              <p style={{ marginBottom: 0, fontSize: ".95rem" }}>
                On the scored wings, {d.ties1.text} (18N) and {d.ties2.text} (19N) of gaps are half a day or less. Every KS value here uses times jittered inside their day. With ties jittered, the frozen-base
                fit keeps its weight on 60d/3deg (n 0.4399 → 0.4887).
              </p>
            </Reveal>
            <Reveal className="panel" delay={0.1}>
              <h3 style={{ fontSize: "1.08rem", marginBottom: ".5rem" }}>The closed form matters</h3>
              <p style={{ marginBottom: 0, fontSize: ".95rem" }}>
                On the frozen mesh, the worst channel is {d.meshWorst.text} of exact. That is about 1.1 events of compensator on 19N, or {d.meshNats.text} nats per hemicycle-year: not small next to a{" "}
                {d.shortGain.text} gain.
              </p>
            </Reveal>
          </div>
        </div>
      </section>

      <hr className="rule" />

      <section id="cannot">
        <div className="wrap">
          <Reveal className="section-head">
            <span className="label">The deliverable</span>
            <h2>What the data can, and cannot, decide</h2>
            <p className="lede">
              The honest ceiling for any positive result on this design is "realization-specific clustering, consistent with triggering or with a nest-scale shared cause". On this profile, even that was not
              reached.
            </p>
          </Reveal>
          <div className="grid-2">
            {[
              ["Pair statistics cannot separate them", "A shared-cause process can reproduce the pair counts of a self-exciting one exactly. Forward and backward pair counts are the same pairs with the labels swapped (Task 60)."],
              ["An arrow would not prove triggering", "The asymmetry enters only at second order in n. An active nest that switches on sharply and fades slowly gives an arrow with no triggering at all, and so can catalog bookkeeping."],
              ["Nests are a shared cause", "Roughly a third to about 61% of groups emerge in longitude-compact nests. The mechanisms on offer are shared sources below the surface; no proposal was found in which one emergence triggers the next."],
              ["The catalog adds structure at both ends", "Far-side groups in one nest rotate into view within about 2 days of each other. In the Greenwich record, a group that survives a rotation gets a new number about 27 days later, near the 15- and 60-day channels. Whether this catalog's IDs link them is unverified."],
              ["Longitude is deferred", "A nest is compact in longitude. Integrating longitude away puts every nest in the same latitude band as the rest of the belt (Figure 14), so this data cannot make the separation."],
              ["A deterministic base limits the reading", "A positive gain on a deterministic base would mean triggering or a stochastic shared cause, never triggering alone. A misspecified base also inflates the history term, as the champion's bank arm shows."],
            ].map(([t, b], i) => (
              <Reveal key={t} delay={(i % 2) * 0.05} className="panel">
                <h3 style={{ fontSize: "1.08rem", marginBottom: ".5rem" }}>
                  <span className="cannot-num">{i + 1}</span>
                  {t}
                </h3>
                <p style={{ marginBottom: 0, fontSize: ".95rem" }}>{b}</p>
              </Reveal>
            ))}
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
                <li>No detection of memory that survives scrutiny, on any of the three readings.</li>
                <li>The two shortest timescales show nothing: the short arm stays inside its floor, and the bank puts 0.0% of its weight there.</li>
                <li>A flexible history term attached to a parametric base can replace the base. The branching ratio presses its cap and the generated wing fails.</li>
                <li>One wrong character buys {d.leak.text} nats per hemicycle-year.</li>
                <li>KS and NLL can rank the same models in opposite orders.</li>
              </ul>
            </Reveal>
            <Reveal className="panel" delay={0.08}>
              <h3 style={{ marginBottom: "1rem" }}>The results do not show</h3>
              <ul className="checklist no">
                <li>That emergence has no memory. The arrow test is weak, and two scored wings cannot resolve effects below a few nats.</li>
                <li>Anything about history on FiLM. With the given learning rate its coefficients could not move.</li>
                <li>A separation of triggering from a nest-scale shared cause. That needs longitude, which is deferred.</li>
                <li>Anything about cycles {sealed}. They were never fitted or scored.</li>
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
              ["Two scored wings", "Every standard error rests on cycles 18 and 19 in the north. Read each one as a scale, and read every result as a direction."],
              ["ν against the base", "The history coefficients and the base both add expected count, and they separate only by shape. When they trade, the base collapses and n̂ presses the cap."],
              ["The gauge still holds", "B_crit = 1, α = 1 and one global c hold throughout. The history term is added to the intensity, not to B, so it does not touch the gauge."],
              ["First observation is not emergence", "Groups are first seen at a median of about 65° from the central meridian. At the 2-day channel, that lag matters."],
              ["Whole-day times", "Event times are whole days. Ties are jittered inside their day with a stated seed wherever KS is computed."],
              ["Data assumptions", "Exposure is treated as complete for this catalog. Longitude is deferred, and the latent field is deterministic: stochastic latents are out of scope."],
            ].map(([t, b], i) => (
              <Reveal key={t} delay={(i % 3) * 0.05} className="panel">
                <h3 style={{ fontSize: "1.08rem", marginBottom: ".5rem" }}>{t}</h3>
                <p style={{ marginBottom: 0, fontSize: ".95rem" }}>{b}</p>
              </Reveal>
            ))}
          </div>
          <Reveal>
            <h3 style={{ marginTop: "2.5rem", marginBottom: ".8rem" }}>What to run next</h3>
            <ul className="checklist">
              <li>The full profile on a GPU or Colab. Two scored wings cannot resolve effects below a few nats.</li>
              <li>Give the neural history coefficients their own learning rate. This changes a given cell, so it is a protocol change and must be reported as one.</li>
              <li>Refit the bank on the champion with the base frozen as a control. On fold 18 this already gives n ≈ 0.44 instead of the cap, with no collapse.</li>
              <li>Check whether the catalog renumbers groups that survive a rotation, at 25–30 days, against a rotation-scrambled control.</li>
            </ul>
            <p style={{ marginTop: "2rem", fontSize: ".92rem" }}>
              Sources: <a href={LINKS.forkWeek6}>submissions/weeks/week_06</a> (notebook, REPORT.md, metrics.json). The notebook ran {m.execution.code_cells} code cells with no errors; only the{" "}
              {m.execution.commented_raise_lines} task cells were filled. Protocol fingerprint <code className="hash">{d.digest.text}</code>.
            </p>
          </Reveal>
        </div>
      </section>
    </>
  );
}
