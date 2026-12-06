import type { ReactNode } from "react";
import { motion, useReducedMotion } from "motion/react";
import { AmplitudeStrip } from "../components/AmplitudeStrip";
import { Figure, type FigureInfo } from "../components/Figure";
import { Reveal } from "../components/Reveal";
import { SeBars } from "../components/SeBars";
import { SeedBoard } from "../components/SeedBoard";
import { Stat } from "../components/Stat";
import { Term } from "../components/Term";
import { LINKS, WEEKS } from "../content/program";
import { asset, useJson, useMetrics } from "../data/load";
import { CHAMPION, derived5, NEURAL, NEURAL_LABEL, row, seedRuns, seedSummary, type Amplitudes, type Derived5, type Week5Metrics } from "../data/week5";

// Numbers come from metrics.json at run time, formatted once in data/week5.ts (derived5).
// Prose-only numbers are quoted from REPORT.md; `npm run check` audits both.

const week = WEEKS[4];

interface Step {
  n: string;
  title: string;
  what: ReactNode;
  why: ReactNode;
  result: ReactNode;
}

function steps(m: Week5Metrics, d: Derived5): Step[] {
  return [
    {
      n: "44",
      title: "Write the likelihood again, in torch",
      what: <>Write the same point-process loss in the library that trains networks, and compare it with the numpy version on the champion's own field.</>,
      why: <>A network can only be compared with the classical models if both are scored by the same likelihood.</>,
      result: (
        <>
          The two agree to 1.4 × 10⁻¹⁴ nats per hemicycle-year in float64 and 1.5 × 10⁻⁵ in float32. So training is done in float32 and scoring in float64. The check was possible only because the{" "}
          <Term k="gauge">gauge</Term> fixes the emission.
        </>
      ),
    },
    {
      n: "45",
      title: "Build the network",
      what: <>A <Term k="neuralField">neural field</Term>: three layers of 16 tanh units, 609 weights. Its output is log B on a scale set by two round constants.</>,
      why: <>If the output scale came from a fitted field, it could carry a held-out wing into a fold.</>,
      result: <>The untrained network is a flat field at B = 10⁴, far above critical, so the likelihood has a gradient everywhere.</>,
    },
    {
      n: "46",
      title: "Warm-start it from the Week 3 belt",
      what: <>Before any event is used, train the network to copy the Week 3 belts. This is the <Term k="warmStart">warm start</Term>.</>,
      why: <>Training on the likelihood then starts from a field that already works.</>,
      result: <>The error in log B falls from 97.45 to 0.218. One field for four belts cannot do better than 0.112, so the copy is within a factor of two of that limit.</>,
    },
    {
      n: "47–48",
      title: "Train one field for every wing",
      what: <>Train the copy on the likelihood, with no information about which wing it is looking at.</>,
      why: <>To see whether flexibility alone is enough.</>,
      result: (
        <>
          In sample it reaches −30.45: worse than the Week 3 belt (−33.09) and the champion (−41.38). It has 609 weights, but no way to tell the wings apart. The first Adam steps overshoot; a finite-difference
          check confirmed this is the optimizer, not a bug.
        </>
      ),
    },
    {
      n: "49",
      title: "Choose when to stop, and measure the leak",
      what: <>Train on three wings and watch cycle 13 after every epoch. Then, on purpose, stop where the scored cycle 18 likes best.</>,
      why: <>An <Term k="epochBudget">epoch budget</Term> chosen on a scored wing is a <Term k="leak">leak</Term>. A callback pointed at the wrong set does it silently.</>,
      result: <>The honest budget is 4 epochs. Stopping on the scored wing would have reported {d.leak.text} nats per hemicycle-year better, and that is only a lower bound.</>,
    },
    {
      n: "50–51",
      title: "Condition on amplitude, and pick the learning rate",
      what: (
        <>
          Give the network the wing's own log amplitude and hemisphere, in two ways: <Term k="film">concat and FiLM</Term>. Choose the learning rate on cycle 13 by a tie rule written before any run.
        </>
      ),
      why: <>The champion uses amplitude through its fitted stages. A network needs to be told it.</>,
      result: <>The rate 3 × 10⁻³ wins with no tie. The budgets come out as none 4, concat 12 and FiLM 8 epochs.</>,
    },
    {
      n: "52",
      title: "Build the fold runner",
      what: <>For each fold, derive the clock, the conditioning scaler, the warm-start target and the network from the training wings only. Cache each run under a name made from its settings.</>,
      why: <>The alignment coordinate and the scaler are data-derived. Built from all wings, they would leak the held-out wing.</>,
      result: <>A second run from an empty cache reproduced every score, and the one-fold and two-fold runs give identical 18N scores.</>,
    },
    {
      n: "53",
      title: "Score the networks against the champion",
      what: <>Score each variant on the held-out cycles {m.protocol_fingerprint.recipe.folds.join(" and ")}, paired wing by wing against the <Term k="champion">champion</Term>.</>,
      why: <>The question of the week: does the more flexible belt predict better?</>,
      result: (
        <>
          No. The best network, concat, is {d.concatGap.text} ± {d.concatGapSe.text} worse than the champion, and no network is better on any wing.
        </>
      ),
    },
    {
      n: "54",
      title: "Generate a held-out cycle",
      what: <>Use the fold that never saw cycle 18 to simulate a synthetic cycle 18, and compare it with the real one.</>,
      why: <>A model that scores well should also produce a wing that looks real.</>,
      result: <>The network's wing sits about 1° too high and is slightly too wide. Its timing overlaps the champion's (Figure 9).</>,
    },
    {
      n: "55",
      title: "Ask what the network learned",
      what: <>Compare the trained field with its own warm-start copy: belt centre, ridge, and when each wing peaks.</>,
      why: <>Only a feature that appears during training was learned from events. A feature already in the copy came from the regression.</>,
      result: (
        <>
          A timing slope appears during training: from {d.slopeCopy.text} to {d.slopeTrained.text} years per unit log A. The belt centre does not count: it was already in the copy.
        </>
      ),
    },
  ];
}

const FIGURES: FigureInfo[] = [
  {
    src: asset(5, "fig1_data_champion.png"),
    title: "Figure 1 · The data, and the model to beat",
    caption: "(a) Every development event on the standard clock, coloured by amplitude. (b, c) The champion's intensity on the strongest wing (19N) and the weakest (13N), with their events.",
    alt: "Butterfly diagram coloured by amplitude, and two heat maps of the champion's intensity with events",
    wide: true,
  },
  {
    src: asset(5, "fig2_torch_likelihood.png"),
    title: "Figure 2 · One likelihood in two libraries",
    caption: "(a) The champion's intensity, computed through the torch emission. (b) Disagreement between torch and numpy on each wing, in float64 and float32. (c) The untrained network is flat, far above critical.",
    alt: "A heat map, a log-scale dot plot of disagreement per wing, and a line plot of B against latitude",
    wide: true,
  },
  {
    src: asset(5, "fig3_warm_start.png"),
    title: "Figure 3 · The warm start",
    caption: "(a) The Week 3 belt on 19N. (b) The network's copy, one field for every wing. (c) What is left over, in natural logs: mostly in the corners where B is below the floor.",
    alt: "Two heat maps of log B that look almost the same, and a residual map",
    wide: true,
  },
  {
    src: asset(5, "fig4_unconditional.png"),
    title: "Figure 4 · One field, trained on the likelihood",
    caption: "(a) The training NLL, epoch by epoch, against the Week 3 belt and the champion. (b) The trained field. (c) What the likelihood changed from the warm start.",
    alt: "A loss curve with two reference lines, a heat map of the field, and a map of changes",
    wide: true,
  },
  {
    src: asset(5, "fig5_stopping.png"),
    title: "Figure 5 · Choosing when to stop, honestly and dishonestly",
    caption: "(a) Trained on three wings and watched on cycle 13. The honest budget is 4 epochs. (b) The scored cycle 18 likes epoch 300 best. Stopping there is the leak.",
    alt: "Two training curves: training and validation NLL by epoch, and cycle 18's NLL with the honest and the cheating stopping points",
    wide: true,
  },
  {
    src: asset(5, "fig6_conditioning.png"),
    title: "Figure 6 · What conditioning bought",
    caption: "(a) Predicted events per wing against amplitude for the three variants. The unconditioned field is flat. (b) Cycle 13's NLL by epoch, and where each variant stops.",
    alt: "Predicted count against amplitude for three variants, and three validation curves",
    wide: true,
  },
  {
    src: asset(5, "fig7_conditional_field.png"),
    title: "Figure 7 · One set of weights, two wings",
    caption: "The concat network asked for the strongest wing (19N) and the weakest (13N). Only the two conditioning numbers change.",
    alt: "Two heat maps of the concat network's intensity with events",
    wide: true,
  },
  {
    src: asset(5, "fig8_board.png"),
    title: "Figure 8 · The networks against the champion, paired by wing",
    caption: "(a) Mean and standard error of the paired difference, against the seed spread (grey). (b) Every scored wing and every model. Lower is better.",
    alt: "Paired differences with error bars for four models, and per-wing scores joined by lines",
    wide: true,
  },
  {
    src: asset(5, "fig9_cycle18.png"),
    title: "Figure 9 · Cycle 18, held out, and generated twice",
    caption: "The real cycle 18, the champion's synthetic cycle, the concat network's, and the three time histograms together.",
    alt: "Three butterfly diagrams of cycle 18 and a histogram of emergence times",
    wide: true,
  },
  {
    src: asset(5, "fig10_fields.png"),
    title: "Figure 10 · Three latent fields compared",
    caption: "(a, b) The network minus the Week 3 belt and minus the champion, on 19N. (c) The ridge of each field over the yearly mean latitudes. (d) When each wing peaks, against its amplitude.",
    alt: "Two difference maps, ridge lines over data points, and peak time against log amplitude with three fitted lines",
    wide: true,
  },
  {
    src: asset(5, "fig11_seeds.png"),
    title: "Figure 11 · Extension: three seeds per variant",
    caption: "Each neural variant at seeds 42, 43 and 44 (dots) and their mean (diamond), and my Week 4 model, against the champion. Every point is right of zero.",
    alt: "Dot plot of held-out difference from the champion per variant and seed",
  },
];

function Header() {
  const reduce = useReducedMotion();
  return (
    <section className="hero" style={{ paddingBottom: "1rem" }}>
      <div className="wrap">
        <motion.div initial={reduce ? false : { opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6 }}>
          <div className="kicker">
            <span className="label">Week 5 · Phase B · AI</span>
            <span className="chip"><i />Homework 5 · {week.homework} · complete</span>
          </div>
          <h1>Neural fields: <em>does a more flexible belt predict better?</em></h1>
          <p className="lede" style={{ marginTop: "1.2rem" }}>
            <strong>The question:</strong> if a neural network replaces the belt formula, with the same likelihood and the same emission, does it predict held-out cycles better?
          </p>
          <p>
            This week the parametric belt becomes a <Term k="neuralField">neural field</Term>. It is trained on the same likelihood, scored on the same folds, and compared with the{" "}
            <Term k="champion">champion</Term>, the course's best classical model from Week 4.
          </p>
        </motion.div>
      </div>
    </section>
  );
}

export function Week5() {
  const state = useMetrics<Week5Metrics>(5);
  const ampState = useJson<Amplitudes>(5, "amplitudes.json");

  if (state.status === "loading" || ampState.status === "loading") return <div className="wrap loading">Loading Week 5 results…</div>;
  if (state.status === "error" || ampState.status === "error")
    return (
      <div className="wrap loading">
        Could not load the Week 5 data ({state.status === "error" ? state.message : ampState.status === "error" ? ampState.message : ""}). Run <code>npm run extract</code> in site/.
      </div>
    );

  const m = state.metrics;
  const amps = ampState.metrics;
  const d = derived5(m, amps);
  const r = m.protocol_fingerprint.recipe;
  const champ = row(m, CHAMPION);
  const sealed = r.withheld.join(", ");
  const concat = seedRuns(m, "concat")[0]; // seed 42, the notebook's own run

  return (
    <>
      <Header />

      <section style={{ paddingTop: "1rem" }}>
        <div className="wrap">
          <Reveal className="callout taste-note">
            <p>
              <strong>Read this first: these numbers come from the <Term k="taste">taste profile</Term>, two scored wings deep.</strong> The laptop has no GPU, so the notebook chose its CPU setting:{" "}
              {r.wings.length} northern wings ({r.wings.join(", ")}), a width-16 network, 300 epochs, and two scored folds (cycles {r.folds.join(" and ")}).
            </p>
            <p>
              The <Term k="fingerprint">protocol fingerprint</Term> <code>{d.digest.text}</code> includes the profile, so these rows cannot be mixed with full-profile rows. The full profile would take about 6
              hours on this CPU, against about 8 minutes on a GPU. The notebook's own closing text describes the GPU run, not these numbers. Read every result here as a direction.
            </p>
          </Reveal>
        </div>
      </section>

      <section style={{ paddingTop: "1.5rem" }}>
        <div className="wrap">
          <Reveal>
            <div className="stats">
              <Stat value={champ.held_out_nll} format={(v) => v.toFixed(3).replace("-", "−")} label="Champion, held-out NLL (nats per hemicycle-year, lower is better)" />
              <Stat value={concat.held_out_nll} format={(v) => v.toFixed(3).replace("-", "−")} label="Best network (concat, seed 42), held-out NLL" />
              <Stat value={d.concatGap.value} format={(v) => `+${v.toFixed(2)}`} label={`concat behind the champion (± ${d.concatGapSe.text})`} hot />
              <Stat value={d.concatWins.value} format={() => d.concatWins.text} label="Wing-seed pairs where concat beats the champion" />
              <Stat value={d.concatParams.value} format={(v) => String(Math.round(v))} label={`Fitted numbers in concat, against the champion's ${d.champParams.text}`} />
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
                t: "Only the belt changes",
                b: <>A <Term k="neuralField">neural field</Term> replaces the formula for B. The emission, the likelihood and the folds stay the same, so any change in score belongs to the belt.</>,
              },
              {
                t: "The gauge still holds",
                b: <>B means something only because the emission is fixed: B<sub>crit</sub> = 1, one global c. The network may not rescale that away.</>,
              },
              {
                t: "Start from what works",
                b: <>The <Term k="warmStart">warm start</Term> copies the Week 3 belt into the network before training. Training then starts from a working field, not from noise.</>,
              },
              {
                t: "Tell it which wing",
                b: <>Without <Term k="conditioning">conditioning</Term>, one field must serve strong and weak wings alike. With it, the wing's amplitude is an input.</>,
              },
              {
                t: "When to stop is a choice",
                b: <>The <Term k="epochBudget">epoch budget</Term> is chosen on cycle 13. Choosing it on a scored cycle is a <Term k="leak">leak</Term>.</>,
              },
              {
                t: "Seeds matter",
                b: <>A network's score changes with its random start. A difference smaller than the <Term k="seedSpread">seed spread</Term> is a tie.</>,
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
                <div className={`step-num${s.n.length > 2 ? " pair" : ""}`} aria-hidden="true">{s.n}</div>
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
            <h2>No network beats the champion</h2>
            <p className="lede">
              Every network, at three seeds, and two parametric models, measured against the champion on the held-out cycles. Switch between the two wings to see where the networks fail. Select a row
              to read its numbers.
            </p>
          </Reveal>
          <Reveal className="panel">
            <SeedBoard m={m} spread={d.seedSpread.value} />
          </Reveal>
          <div className="grid-3" style={{ marginTop: "1.25rem" }}>
            <Reveal className="callout">
              <p>
                <strong>The champion wins everywhere.</strong> It is better than every network on all {d.concatWins.text.split("/")[1]} wing-seed pairs. At seed 42 the best network, concat, is{" "}
                {d.concatGapShort.text} nats per hemicycle-year behind.
              </p>
            </Reveal>
            <Reveal className="callout cool" delay={0.06}>
              <p>
                <strong>Amplitude helps.</strong> concat is the best network at every seed. FiLM against none is not stable: none beats FiLM at seed 44.
              </p>
            </Reveal>
            <Reveal className="callout cool" delay={0.12}>
              <p>
                <strong>Averaged over seeds, the best network only ties the Week 3 belt</strong> ({d.concatMean.text} against {d.baseShort.text}). My Week 4 model ({d.mineShort.text}) beats both.
              </p>
            </Reveal>
          </div>
          <Reveal className="panel board-seeds">
            <div className="table-scroll">
              <table className="ruler">
                <thead>
                  <tr>
                    <th scope="col">Variant (3 seeds × 2 wings)</th>
                    <th scope="col">Held-out NLL, mean ± seed SD</th>
                    <th scope="col">Behind the champion, mean</th>
                    <th scope="col">Pairs better than the champion</th>
                  </tr>
                </thead>
                <tbody>
                  {NEURAL.map((n) => {
                    const s = seedSummary(m, n);
                    return (
                      <tr key={n}>
                        <td>{NEURAL_LABEL[n]}</td>
                        <td className="num">{s.mean.text} ± {s.sd.text}</td>
                        <td className="num">{s.vsChampion.text}</td>
                        <td className="num">{s.wins.text}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <p className="chart-note">
              The KS test on rescaled times rejects every model on both wings at 5%, except two runs of none on 18N. On the KS side, every model fails. Median KS: champion {d.champKs.text}, concat{" "}
              {d.concatKs.text}.
            </p>
          </Reveal>
        </div>
      </section>

      <hr className="rule" />

      <section id="why">
        <div className="wrap">
          <Reveal className="section-head">
            <span className="label">Why · interactive</span>
            <h2>Cycle 19 is an <Term k="extrapolation">extrapolation</Term></h2>
            <p className="lede">
              Each fold fits its conditioning scaler on its training wings only. Hold out cycle 19, and the network trains on amplitudes {d.trainLo.text} to {d.trainHi.text}. Then it is asked about a wing
              with A = {d.farA.text}.
            </p>
          </Reveal>
          <div className="grid-2 wide-left">
            <Reveal className="panel">
              <AmplitudeStrip m={m} amps={amps} zFarText={d.zFar.text} />
            </Reveal>
            <div className="stack">
              <Reveal className="callout">
                <p>
                  <strong>On 19N the networks scatter.</strong> concat alone gives −57.7, −63.2 and +2.6 at seeds 42 to 44. The champion carries amplitude through fitted physical stages (a time shift, a
                  width and a late gate), and these extrapolate gracefully.
                </p>
              </Reveal>
              <Reveal className="callout cool" delay={0.08}>
                <p>
                  <strong>On 18N there is no extrapolation, and the network still loses.</strong> The champion scores −54.8, my Week 4 model −52.0 and the Week 3 belt −50.8. concat scores −48.9, −36.9 and
                  −45.0.
                </p>
              </Reveal>
            </div>
          </div>
        </div>
      </section>

      <hr className="rule" />

      <section id="budgets">
        <div className="wrap">
          <Reveal className="section-head">
            <span className="label">Tasks 49–51 · training</span>
            <h2>The budgets are tiny</h2>
            <p className="lede">
              The given learning rate makes Adam oscillate for about the first 30 epochs (Figure 5). The honest budgets, 4, 12 and 8 epochs, sit inside that start-up wobble. So each network is a warm-start copy
              of the Week 3 belt plus a handful of steps.
            </p>
          </Reveal>
          <div className="grid-2 wide-left">
            <Reveal className="panel">
              <h3 style={{ marginBottom: "1rem" }}>Sizes on one ruler</h3>
              <SeBars
                label="The stopping leak, the seed spread and concat's distance behind the champion"
                rows={[
                  { key: "w4leak", label: "Week 4 amplitude leak", value: 0.279, text: "0.279", tone: "muted" },
                  { key: "leak", label: "Stopping on the scored wing (at least)", value: -d.leak.value, text: d.leak.text.replace("−", ""), tone: "bad" },
                  { key: "spread", label: "Seed spread, concat on 18N", value: d.seedSpread.value, text: d.seedSpread.text, tone: "muted" },
                  { key: "gap", label: "concat behind the champion", value: d.concatGap.value, text: d.concatGap.text.replace("+", ""), se: concat.paired_se ?? undefined, tone: "cool" },
                ]}
                caption="Nats per hemicycle-year. The seed spread is measured on the easier fold only. A difference below it is a tie, whatever the standard error says."
              />
              <p className="chart-note">
                For comparison, Week 4's amplitude leak was 0.279 and its fitted-shape bound 1.94. The stopping leak is the easiest of the three to commit by accident: an early-stopping callback pointed
                at the wrong set does it silently.
              </p>
            </Reveal>
            <Reveal className="panel" delay={0.08}>
              <h3 style={{ marginBottom: "1rem" }}>The learning rate, chosen on cycle 13</h3>
              <div className="table-scroll">
                <table className="ruler">
                  <thead>
                    <tr>
                      <th scope="col">Learning rate</th>
                      <th scope="col">Best on cycle 13</th>
                      <th scope="col">At epoch</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr>
                      <td>3 × 10⁻⁴</td>
                      <td className="num">−7.64</td>
                      <td className="num">97</td>
                    </tr>
                    <tr>
                      <td><strong>3 × 10⁻³</strong> <small className="muted">chosen</small></td>
                      <td className="num up">−9.56</td>
                      <td className="num up">12</td>
                    </tr>
                    <tr>
                      <td>3 × 10⁻² <small className="muted">then diverged</small></td>
                      <td className="num">−6.24</td>
                      <td className="num">0 <small className="muted">(warm start)</small></td>
                    </tr>
                  </tbody>
                </table>
              </div>
              <p className="chart-note">
                Tie rule, fixed before any run: lowest cycle-13 score wins, anything within 0.05 nats is tied, and among tied rates the cheapest wins. A budget picked at the minimum of an oscillating curve
                is itself noisy.
              </p>
            </Reveal>
          </div>
        </div>
      </section>

      <hr className="rule" />

      <section id="learned">
        <div className="wrap">
          <Reveal className="section-head">
            <span className="label">Task 55 · what the network learned</span>
            <h2>One feature is learned. One is inherited.</h2>
            <p className="lede">
              The control is the network's own warm-start copy, before any likelihood step. A feature already in the copy came from the regression, not from the events.
            </p>
          </Reveal>
          <div className="grid-2 wide-left">
            <Reveal className="panel">
              <SeBars
                label="How much earlier stronger wings peak, for four fields"
                rows={[
                  { key: "target", label: "Week 3 belt (the warm-start target)", value: 0, text: "0.000", tone: "muted" },
                  { key: "copy", label: "Network, warm-start copy, 0 steps", value: -d.slopeCopy.value, text: d.slopeCopy.text, tone: "muted" },
                  { key: "trained", label: "Network, after 12 likelihood steps", value: -d.slopeTrained.value, text: d.slopeTrained.text, tone: "cool" },
                  { key: "champ", label: "Champion", value: -d.slopeChampion.value, text: d.slopeChampion.text, tone: "warm" },
                ]}
                caption="Fitted slope of each wing's peak time against log A, in years per unit log A, over the four wings. Negative: stronger wings peak earlier after their 15° crossing."
              />
              <div className="table-scroll" style={{ marginTop: "1.5rem" }}>
                <table className="ruler">
                  <thead>
                    <tr>
                      <th scope="col">On 19N</th>
                      <th scope="col">Belt centre at s = 0</th>
                      <th scope="col">Last s with a ridge</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr>
                      <td>Week 3 belt</td>
                      <td className="num">{d.centreTarget.text}°</td>
                      <td className="num">{d.ridgeTarget.text}</td>
                    </tr>
                    <tr>
                      <td>Warm-start copy, 0 steps</td>
                      <td className="num up">{d.centreCopy.text}°</td>
                      <td className="num">{d.ridgeCopy.text}</td>
                    </tr>
                    <tr>
                      <td>After 12 steps</td>
                      <td className="num up">{d.centreTrained.text}°</td>
                      <td className="num">{d.ridgeTrained.text}</td>
                    </tr>
                    <tr>
                      <td>Champion</td>
                      <td className="num">12.8°</td>
                      <td className="num">—</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </Reveal>
            <div className="stack">
              <Reveal className="callout">
                <p>
                  <strong>The timing slope is learned.</strong> The copy has almost none. Twelve steps, told only log A, give {d.slopeTrained.text} years per unit log A: stronger wings peak earlier. That is
                  the sign of the <Term k="waldmeier">Waldmeier effect</Term>. Hathaway (2015) gives about −0.75 to −1.5 yr per e-fold.
                </p>
              </Reveal>
              <Reveal className="callout cool" delay={0.06}>
                <p>
                  <strong>The sign agrees with the literature; the size should not be trusted.</strong> It is an in-sample fit on four wings, two of them close in amplitude. A 20-epoch budget gave −1.42
                  instead. The effect is reported to be weak in area-based amplitudes.
                </p>
              </Reveal>
              <Reveal className="callout cool" delay={0.12}>
                <p>
                  <strong>The belt centre is not evidence.</strong> The network's {d.centreTrained.text}° on 19N was already {d.centreCopy.text}° in the copy. It cannot settle whether the champion's 12.8° is
                  physical or a side effect of its drift and width shapes. The ridge ending near s ≈ 6, where the field peaks on the equator boundary, is inherited from the copy too.
                </p>
              </Reveal>
            </div>
          </div>
        </div>
      </section>

      <hr className="rule" />

      <section id="cycle18">
        <div className="wrap">
          <Reveal className="section-head">
            <span className="label">Task 54 · physical plausibility</span>
            <h2>Cycle 18, generated by a fold that never saw it</h2>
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
                    </tr>
                  </thead>
                  <tbody>
                    <tr>
                      <td>Observed</td>
                      <td className="num">1138</td>
                      <td className="num">15.18°</td>
                      <td className="num">6.70°</td>
                    </tr>
                    <tr>
                      <td>Network (concat)</td>
                      <td className="num">predicted 1195, simulated 1212</td>
                      <td className="num up">16.20°</td>
                      <td className="num up">7.85°</td>
                    </tr>
                    <tr>
                      <td>Champion</td>
                      <td className="num">predicted 1058, simulated 1129</td>
                      <td className="num">15.37°</td>
                      <td className="num">7.19°</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </Reveal>
            <div className="stack">
              <Reveal className="callout">
                <p>
                  <strong>About 1° too high, and slightly too wide.</strong> The network's synthetic wing sits further from the equator than the real one. Its timing overlaps the champion's (Figure 9d).
                </p>
              </Reveal>
              <Reveal className="callout cool" delay={0.08}>
                <p>
                  <strong>No analytic ceiling.</strong> A network has no formula for its maximum, so thinning used the mesh maximum × 1.05. The simulator would have stopped if any proposal exceeded it; none
                  did.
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
                <li>On this profile, the champion is better than every network, on all {d.concatWins.text.split("/")[1]} wing-seed pairs.</li>
                <li>Conditioning on amplitude helps: concat is the best network at every seed.</li>
                <li>A network asked about a wing outside its training amplitudes is unreliable. On 19N its scores swing by tens of nats between seeds.</li>
                <li>Stopping on the scored wing would have bought at least {d.leak.text.replace("−", "")} nats, silently.</li>
                <li>Twelve likelihood steps produce a timing slope with the sign of the Waldmeier effect.</li>
              </ul>
            </Reveal>
            <Reveal className="panel" delay={0.08}>
              <h3 style={{ marginBottom: "1rem" }}>The results do not show</h3>
              <ul className="checklist no">
                <li>Anything about neural fields in general. This is three training wings and one protocol. The full profile trains on 16 wings, and 19N sits inside its amplitude range.</li>
                <li>A well-trained network. Every budget sits in Adam's start-up transient.</li>
                <li>The size of the timing slope. Only its sign agrees with the literature.</li>
                <li>Where the belt really sits at s = 0. The network's centre came from its warm start.</li>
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
              ["Two scored wings", "The taste profile scores cycles 18 and 19 in the north only. Every comparison rests on two numbers per run, so read results as directions."],
              ["Settings saw scored wings", "The learning rate and budgets were chosen by models trained on 14N, 18N and 19N, which include both scored wings. No score was watched, but the choice of setting has seen scored events."],
              ["Indirect routes, by design of the task", "Section 4's scaler includes 13N's area record, though no scored information enters it. The given parametric folds warm-start from the all-wing fit. The 365-day centred area smoothing can carry a withheld cycle's area into a neighbour's amplitude."],
              ["Amplitude is not independent", "A comes from the same catalog's group areas, so a count that rises with A is partly mechanical. Whether strong cycles sit higher, or only peak earlier, cannot be separated on four wings."],
              ["The in-sample column differs", "For networks it is the mean over folds of the training-wing NLL. For parametric models it is the all-wing fit. The two cannot be compared."],
              ["Data assumptions", "Exposure is treated as complete for this catalog. First observation is treated as emergence, which matters at day scales, not at these year scales. Longitude is deferred, and the field is deterministic."],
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
              <li>
                The same notebook with a learning-rate warm-up, or at 3 × 10⁻⁴. Expected: budgets move out of the transient, the seed spread on 18N shrinks below about 3 nats, and the timing slope settles.
              </li>
              <li>The full profile on a GPU, with 16 training wings and 19N inside the amplitude range. Expected: concat lands within the seed spread of the champion, and the timing slope stays negative.</li>
            </ul>
            <p style={{ marginTop: "2rem", fontSize: ".92rem" }}>
              Sources: <a href={LINKS.forkWeek5}>submissions/weeks/week_05</a> (notebook, REPORT.md, metrics.json). The notebook ran {m.execution.code_cells} code cells with no errors. Protocol
              fingerprint <code className="hash">{d.digest.text}</code>.
            </p>
          </Reveal>
        </div>
      </section>
    </>
  );
}
