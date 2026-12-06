import type { ReactNode } from "react";
import { motion, useReducedMotion } from "motion/react";
import { AmplitudeStrip } from "../components/AmplitudeStrip";
import { Steps, LimitsGrid, QaList, stageStarts, type QaGroup, type Step } from "../components/AnalysisKit";
import { Reveal } from "../components/Reveal";
import { SeBars } from "../components/SeBars";
import { SectionRail, type RailStep } from "../components/SectionRail";
import { SeedBoard } from "../components/SeedBoard";
import { Stat } from "../components/Stat";
import { Term } from "../components/Term";
import { BeltSwapDiagram, ConditioningDiagram, TimingSlopeDiagram, WhoSeesDiagram } from "../components/Week5Diagrams";
import { asset, useJson, useMetrics } from "../data/load";
import {
  BASELINE,
  budgetRuns,
  CHAMPION,
  chosenCounts,
  derived5,
  MY_WEEK4,
  NEURAL,
  NEURAL_LABEL,
  row,
  seedRuns,
  seedSummary,
  type Amplitudes,
  type Derived5,
  type Week5Metrics,
} from "../data/week5";

// Numbers on this page come from metrics.json at run time, formatted once in data/week5.ts (derived5).
// Numbers that exist only in REPORT.md are quoted as written there; `npm run check` audits both.

// The stages follow the sections of the Week 5 notebook. The side timeline lists them.
const RAIL: RailStep[] = [
  { id: "question", label: "Understanding the problem" },
  { id: "ideas", label: "Key concepts" },
  { id: "baseline", label: "The model to beat" },
  { id: "network", label: "Network and likelihood" },
  { id: "training", label: "Training and stopping" },
  { id: "conditioning", label: "Conditioning on amplitude" },
  { id: "results", label: "Results" },
  { id: "learned", label: "What the network learned" },
  { id: "analysis", label: "Interpretation" },
  { id: "questions", label: "Questions and answers" },
  { id: "limits", label: "Limitations" },
];

type StageId = "baseline" | "network" | "training" | "conditioning" | "results" | "learned";
const STAGE_ORDER: StageId[] = ["baseline", "network", "training", "conditioning", "results", "learned"];

const nll = (v: number, digits = 2) => v.toFixed(digits).replace("-", "−");
const signedNll = (v: number, digits = 2) => `${v >= 0 ? "+" : ""}${nll(v, digits)}`;

function Chart({ note, children }: { note: ReactNode; children: ReactNode }) {
  return (
    <Reveal className="panel astep-chart">
      <p className="astep-chart-note">{note}</p>
      {children}
    </Reveal>
  );
}

function stages(m: Week5Metrics, amps: Amplitudes, d: Derived5): Record<StageId, Step[]> {
  const r = m.protocol_fingerprint.recipe;
  const champ = row(m, CHAMPION);
  const base = row(m, BASELINE);
  const [concat, film, none] = NEURAL.map((n) => seedRuns(m, n)[0]);
  const budgets = budgetRuns(m);
  const counts = chosenCounts(m);
  const [near, far] = r.folds;

  return {
    baseline: [
      {
        title: "Plot the data and the model to beat",
        purpose: (
          <>
            See the events and the best classical model before we change the model. The <Term k="champion">champion</Term> from Week 4 is the model to beat.
          </>
        ),
        method: (
          <>
            Section 1 of the notebook runs Weeks 1 to 4 again as given code. It makes one event for each group and gives each event its clock <Term k="s">s</Term>. It
            also fits the Week 3 belt and the champion on the wings of the <Term k="taste">taste profile</Term>. Plot the events, and the{" "}
            <Term k="surface">intensity surface</Term> of the champion on the strongest wing and the weakest wing.
          </>
        ),
        math: {
          terms: [
            ["|λᵢ|, sᵢ", <>Unsigned latitude and clock time of event i of one wing.</>],
            ["Λ(|λ|, s)", <><Term k="surface">Intensity</Term>: expected new groups per degree per year.</>],
            ["∫∫ Λ", "Integral of Λ over the fixed mesh of latitude and time: the expected number of events."],
            ["T", <>Length of the time window of the wing, in years.</>],
            ["NLL", <><Term k="nll">Negative log-likelihood</Term> per <Term k="hemicycleYear">hemicycle-year</Term>. Lower is better.</>],
          ],
          lines: [<>log L = Σᵢ log Λ(|λᵢ|, sᵢ) − ∫∫ Λ d|λ| ds</>, <>NLL = −log L / T</>],
        },
        fig: {
          src: asset(5, "fig1_data_champion.png"),
          title: "Figure 1 · The data, and the model to beat",
          caption: "(a) All events of the fitted wings on the clock s, coloured by amplitude. (b, c) The champion's intensity on 19N and on 13N, with their events.",
          alt: "Butterfly diagram coloured by amplitude, and two heat maps of the champion's intensity with events",
          wide: true,
          read: (
            <>
              <p>Panel (a) shows each event as a dot. Yellow dots come from strong wings, and dark dots come from weak wings.</p>
              <p>
                Panels (b) and (c) show the champion. Bright colour means a high rate. The white dots are the real events. On the strong wing 19N, the bright area is
                larger and starts earlier than on the weak wing 13N.
              </p>
            </>
          ),
        },
        result: [
          <>
            Held out, the champion scores <strong>{d.champNll.text}</strong> and the Week 3 belt scores <strong>{d.baseNll.text}</strong> nats per hemicycle-year. Thus,
            a new model must close a gap of approximately {Math.round(base.held_out_nll - champ.held_out_nll)} nats just to reach the champion.
          </>,
          <>
            The profile fits {r.wings.length} northern wings ({r.wings.join(", ")}) and scores cycles {near} and {far}. Cycles {r.withheld.join(", ")} are{" "}
            <Term k="withheld">withheld</Term>.
          </>,
        ],
      },
    ],
    network: [
      {
        title: "Write the likelihood again, in torch",
        task: 44,
        purpose: <>A network is trained with the PyTorch library. The network must use the same likelihood as the classical models. Otherwise, the scores cannot be compared.</>,
        method: (
          <>
            Write the same loss with <Term k="w5Tensor">tensors</Term>. Then <Term k="w5Autodiff">automatic differentiation</Term> can give its gradients. Test the new
            loss on a field that we trust: the champion's field. The <Term k="emission">emission</Term> is fixed by the <Term k="gauge">gauge</Term>. Thus, it can be
            inverted, and the champion's field B comes back exactly from its intensity.
          </>
        ),
        math: {
          terms: [
            ["B", <>The <Term k="latentBelt">latent belt</Term> field at one point of the mesh.</>],
            ["B_crit", "Critical value of B. It is fixed at 1 by the gauge."],
            ["c", "One global scale of the emission, in events per degree per year."],
            ["softplus(x)", "log(1 + eˣ). It is smooth and always positive."],
            ["softplus⁻¹", "The inverse of softplus."],
          ],
          lines: [<>Λ = c · softplus(B − B_crit)</>, <>B = softplus⁻¹(Λ / c) + 1</>],
        },
        fig: {
          src: asset(5, "fig2_torch_likelihood.png"),
          title: "Figure 2 · One likelihood in two libraries",
          caption: "(a) The champion's intensity through the torch emission. (b) The difference between torch and numpy for each wing. (c) The untrained network at s = 0.",
          alt: "A heat map, a log-scale dot plot of disagreement per wing, and a line plot of B against latitude",
          wide: true,
          read: (
            <>
              <p>Panel (b) has a log scale. The blue dots are float64 and the orange squares are float32. Lower means a smaller difference between the two libraries.</p>
              <p>Panel (c) shows B across latitude at s = 0. The blue curve is the champion. The orange line is the untrained network: flat, far above the dashed line B = 1.</p>
            </>
          ),
        },
        result: [
          <>
            The two libraries agree to <strong>1.4 × 10⁻¹⁴</strong> nats per hemicycle-year in <Term k="w5Precision">float64</Term>, and to 1.5 × 10⁻⁵ in float32.
          </>,
          <>The effects this week are tenths of a nat. Thus, training uses float32, and scoring uses float64 with the numpy likelihood.</>,
        ],
      },
      {
        title: "Build the network",
        task: 45,
        purpose: <>Replace the belt formula with a <Term k="neuralField">neural field</Term>. Keep the emission, the likelihood, the mesh and the folds the same.</>,
        method: (
          <>
            Use a <Term k="w5Mlp">multilayer perceptron</Term>: three layers of 16 units, with tanh as the <Term k="w5Activation">activation function</Term>. tanh is
            smooth, and the belt is smooth. The output is log B on a fixed scale. Two round constants set that scale, B_start = 10⁴ and B_floor = 10⁻³. No fitted field
            sets it. Thus, the scale cannot carry a held-out wing into a fold. The <Term k="w5Init">initialization</Term> makes a flat field at B = 10⁴.
          </>
        ),
        math: {
          terms: [
            ["x", "The input point (|λ|, s)."],
            ["W₁ … W₄, b₁ … b₄", "Weights and offsets of the four linear maps. Training fits them."],
            ["h₁, h₂, h₃", "The three hidden layers, 16 numbers each."],
            ["o", "The output of the network: one number of order one."],
          ],
          lines: [
            <>h₁ = tanh(W₁ x + b₁),  h₂ = tanh(W₂ h₁ + b₂),  h₃ = tanh(W₃ h₂ + b₃)</>,
            <>o = W₄ h₃ + b₄</>,
            <>log B = 1.151 + 8.059 × o</>,
          ],
        },
        diagram: {
          title: "Diagram A · Only the belt changes",
          caption: "Use the buttons to change the belt. The other three boxes do not change.",
          node: <BeltSwapDiagram beltParams={base.fitted_parameters} netParams={none.fitted_parameters} />,
          read: (
            <>
              <p>Each box is one part of the model. The arrows show the order of the calculation: from a point (|λ|, s) to B, then to Λ, then to the likelihood.</p>
              <p>
                Select “Neural field”. Only the gold box changes: the Gaussian belt becomes a network. The emission and the likelihood stay the same. Thus, a change in the
                score comes from the belt only. The count of fitted numbers in the box includes the global log c.
              </p>
            </>
          ),
        },
        result: [
          <>The network has <strong>609 weights</strong>, plus one global log c. The Week 3 belt has {base.fitted_parameters} fitted numbers.</>,
          <>The untrained network is flat and far above critical (Figure 2c). Thus, the likelihood has a gradient at every point of the mesh.</>,
        ],
      },
      {
        title: "Warm-start the network from the Week 3 belt",
        task: 46,
        purpose: <>A flat field is far from a belt. The likelihood is a poor teacher at that distance. Thus, we start the network from a field that already works.</>,
        method: (
          <>
            Before the network sees any event, teach it to copy the Week 3 belt on the mesh. This is the <Term k="warmStart">warm start</Term>. Use the{" "}
            <Term k="w5Mse">mean squared error</Term> of log B. Copy the Week 3 belt, not the champion. The champion has a stage that moves the time of a wing with its
            amplitude. A copy of it would give the network that physics before training.
          </>
        ),
        math: {
          terms: [
            ["N", "Number of mesh nodes, over all fitted wings."],
            ["B_net", "Field of the network at one node."],
            ["B_belt", "Field of the Week 3 belt at the same node, with values below B_floor raised to B_floor."],
          ],
          lines: [<>MSE = (1/N) · Σ (log B_net − log B_belt)²</>],
        },
        fig: {
          src: asset(5, "fig3_warm_start.png"),
          title: "Figure 3 · The warm start",
          caption: "(a) The Week 3 belt on 19N. (b) The network's copy: one field for every wing. (c) The difference, in natural logs.",
          alt: "Two heat maps of log B that look almost the same, and a residual map",
          wide: true,
          read: (
            <>
              <p>Panels (a) and (b) use the same colour scale. They look almost the same.</p>
              <p>Panel (c) shows the network minus the belt. White means no difference. The red and blue lines are mostly in the corners, where B is below the floor and has no events.</p>
            </>
          ),
        },
        result: [
          <>The error in log B falls from 97.45 to <strong>0.218</strong>.</>,
          <>One field for four belts cannot do better than 0.112, because the four belts are different. Thus, the copy is within a factor of two of that limit.</>,
        ],
      },
    ],
    training: [
      {
        title: "Write the training step",
        task: 47,
        purpose: <>Now the likelihood trains the network. We write what one step does. The Lightning library runs the loop.</>,
        method: (
          <>
            One training step calculates the NLL of all training wings on the full mesh. Then the <Term k="w5Adam">Adam optimizer</Term> moves each weight one step. This
            is <Term k="w5GradDescent">gradient descent</Term>. The loss has an integral over the whole mesh. Thus, each step must use the full mesh, and one{" "}
            <Term k="w5Epoch">epoch</Term> is one step.
          </>
        ),
        math: {
          terms: [
            ["θ", "All weights of the network, and the global log c."],
            ["loss(θ)", "NLL of the training wings, in nats per hemicycle-year."],
            ["∇loss", <>Gradient of the loss for each weight, from <Term k="w5Autodiff">automatic differentiation</Term>.</>],
            ["η", <><Term k="w5LearningRate">Learning rate</Term>: the size of one step. Here 3 × 10⁻³.</>],
          ],
          lines: [<>θ ← θ − η · Adam(∇loss(θ))</>],
        },
        result: [
          <>The first steps overshoot: the loss goes from −27.9 to −19.9 in two steps, and then decreases with oscillations.</>,
          <>
            Three checks show that this comes from the optimizer, not from an error. A finite difference agrees with automatic differentiation (−4.70 × 10⁻³ against
            −4.74 × 10⁻³). The gradient for log c is zero at the c that matches the count. At 3 × 10⁻⁴, the loss decreases at every step.
          </>,
        ],
      },
      {
        title: "Train one field for every wing",
        task: 48,
        purpose: <>Find out if flexibility alone is sufficient. This field gets no information about which wing it is.</>,
        method: <>Start from the warm start. Train the field on the likelihood for 300 epochs on all four wings. Compare its <Term k="inSample">in-sample</Term> score with the two classical models.</>,
        fig: {
          src: asset(5, "fig4_unconditional.png"),
          title: "Figure 4 · One field, trained on the likelihood",
          caption: "(a) The training NLL at each epoch, with the Week 3 belt and the champion. (b) The trained field. (c) What the likelihood changed from the warm start.",
          alt: "A loss curve with two reference lines, a heat map of the field, and a map of changes",
          wide: true,
          read: (
            <>
              <p>In panel (a), lower is better. The blue curve jumps at the start and then decreases slowly. It stays above both dashed lines.</p>
              <p>Panel (c) shows the trained field minus the warm start. Red means that training made B larger. Blue means that training made B smaller.</p>
            </>
          ),
        },
        result: [
          <>
            In sample, the field reaches <strong>−30.45</strong>. That is worse than the Week 3 belt (−33.09) and the champion (−41.38).
          </>,
          <>The field has 609 weights, but no input that tells the wings apart. Thus, it is not short of flexibility. It is short of one input.</>,
        ],
      },
      {
        title: "Choose when to stop, and measure the leak",
        task: 49,
        purpose: (
          <>
            Training does not stop by itself. The <Term k="epochBudget">epoch budget</Term> is a setting, and we must choose it somewhere. A choice on a scored wing is a{" "}
            <Term k="leak">leak</Term>.
          </>
        ),
        method: (
          <>
            Train the field on three wings, and watch cycle 13 after each epoch. Cycle 13 is the <Term k="w5Validation">validation set</Term>: it does not train and it is
            not scored. Its best epoch is the honest budget. Then, on purpose, do it the wrong way: stop where the scored cycle {near} is best. The difference is the leak.
          </>
        ),
        math: {
          terms: [
            ["e", "Epoch number, from 0 (the warm start) to 300."],
            ["V(e)", "NLL of cycle 13 after e epochs."],
            ["S(e)", `NLL of the scored cycle ${near} after e epochs.`],
            ["e*", "Honest budget: the best epoch for cycle 13."],
            ["e_leak", `Dishonest budget: the best epoch for cycle ${near}.`],
          ],
          lines: [<>e* = argminₑ V(e),  e_leak = argminₑ S(e)</>, <>leak = S(e_leak) − S(e*)</>],
        },
        diagram: {
          title: "Diagram B · Which wing does what",
          caption: "Real roles of the four wings. Use the buttons to change the run.",
          node: <WhoSeesDiagram m={m} leakText={d.leak.text} />,
          read: (
            <>
              <p>Each box is one wing. Blue wings train the network. The violet wing is watched to choose the stop. The gold wing is scored.</p>
              <p>
                In “Choose the budget”, cycle 13 is watched and is never scored. In each fold, nothing is watched: the budget is already fixed. In “The leak run”, one wing
                is watched and scored. Thus, the scored wing helps to choose its own model.
              </p>
            </>
          ),
        },
        fig: {
          src: asset(5, "fig5_stopping.png"),
          title: "Figure 5 · Choosing when to stop, honestly and dishonestly",
          caption: "(a) Trained on three wings and watched on cycle 13. (b) The NLL of the scored cycle 18, with the honest stop and the dishonest stop.",
          alt: "Two training curves: training and validation NLL by epoch, and cycle 18's NLL with the honest and the dishonest stopping points",
          wide: true,
          read: (
            <>
              <p>In panel (a), the blue curve (training) decreases. The orange curve (cycle 13) is lowest near the dotted line at 4 epochs, and then increases.</p>
              <p>In panel (b), the black dot is the honest stop. The red star is the best epoch for the scored wing, at the end of training.</p>
            </>
          ),
        },
        result: [
          <>The honest budget is <strong>4 epochs</strong>. After that, training on strong wings over-predicts the weak 13N.</>,
          <>
            A stop on the scored wing would report <strong>{d.leak.text}</strong> nats per hemicycle-year better. The best epoch is at the cap of 300. Thus, this value is a
            lower bound.
          </>,
          <>For comparison, the Week 4 amplitude leak was 0.279, and its fitted-shape bound was 1.94.</>,
        ],
      },
    ],
    conditioning: [
      {
        title: "Tell the network which wing it is",
        task: 50,
        purpose: (
          <>
            A network has no amplitude parameter for each wing. Thus, we must tell it which wing it is. This is <Term k="conditioning">conditioning</Term>.
          </>
        ),
        method: (
          <>
            Give the network two numbers for each wing: its own standardized log <Term k="amplitude">amplitude</Term> from the <Term k="areaRecord">area record</Term>, and its
            hemisphere. On this profile all wings are northern. Thus, the hemisphere is always +1. Deliver the numbers in two ways: <Term k="film">concat and FiLM</Term>. A
            fold calculates its own <Term k="w5Scaler">conditioning scaler</Term> from its training wings only.
          </>
        ),
        math: {
          terms: [
            ["Aₕ", <>Area-record amplitude of wing h.</>],
            ["μ_A, σ_A", "Mean and standard deviation of log A over the training wings."],
            ["zₕ", "Standardized log amplitude of wing h."],
            ["H", "Hemisphere of the wing: +1 north, −1 south."],
          ],
          lines: [<>zₕ = (log Aₕ − μ_A) / σ_A</>, <>input = (|λ|, s, zₕ, H)</>],
        },
        diagram: {
          title: "Diagram C · Three ways to give the amplitude",
          caption: "Use the buttons to change the variant. The counts of fitted numbers are real.",
          node: <ConditioningDiagram params={{ none: none.fitted_parameters, concat: concat.fitted_parameters, film: film.fitted_parameters }} />,
          read: (
            <>
              <p>Gold dots are the two conditioning numbers. In “none”, there are no gold dots: one field serves every wing.</p>
              <p>
                In “concat”, the two numbers are two more inputs of the first layer. In “FiLM”, a side network makes a scale γ and a shift β for each hidden layer. Thus,
                FiLM says that amplitude changes the whole calculation. It also has more weights to fit noise.
              </p>
            </>
          ),
        },
        chart: (
          <Chart note={<>Real amplitudes. Use the buttons to select the held-out cycle. The rounded band is the range of the training wings. A is on a log scale.</>}>
            <AmplitudeStrip m={m} amps={amps} zFarText={d.zFar.text} />
          </Chart>
        ),
        result: [
          <>
            The network is never told the event times of the wing that it predicts. That would be fitting, not conditioning. It is also not told the other hemisphere's
            amplitude. The program forbids that input, although it is worth about 0.4 nats.
          </>,
          <>
            Hold out cycle {far}, and the scaler comes from amplitudes {d.trainLo.text} to {d.trainHi.text}. {d.farWing.text} has A = {d.farA.text}. It is{" "}
            <strong>{d.zFar.text} standard deviations</strong> of log A from the training mean. Thus, the score on {d.farWing.text} is an{" "}
            <Term k="extrapolation">extrapolation</Term>.
          </>,
        ],
      },
      {
        title: "Choose the learning rate and a budget for each variant",
        task: 51,
        purpose: <>A model that can use amplitude overfits on a different schedule. Thus, each variant gets its own budget. The learning rate is chosen here too.</>,
        method: (
          <>
            Train the concat network at three learning rates, and watch cycle 13. Write a tie rule before any run. Then train the three variants at the chosen rate, and read
            each budget from cycle 13. No scored wing is watched.
          </>
        ),
        math: {
          terms: [
            ["Vᵣ", "Best NLL of cycle 13 for learning rate r."],
            ["V_min", "The lowest Vᵣ of the three rates."],
          ],
          lines: [<>rate r is tied if Vᵣ − V_min ≤ 0.05 nats</>, <>among the tied rates, choose the cheapest</>],
        },
        chart: (
          <Chart note={<>Learning rates and budgets, all chosen on cycle 13. Lower NLL is better. The training NLL uses three wings and is not comparable with held-out scores.</>}>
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
                    <td>
                      <strong>3 × 10⁻³</strong> <small className="muted">chosen, no tie</small>
                    </td>
                    <td className="num up">−9.56</td>
                    <td className="num up">12</td>
                  </tr>
                  <tr>
                    <td>
                      3 × 10⁻² <small className="muted">then diverged</small>
                    </td>
                    <td className="num">−6.24</td>
                    <td className="num">
                      0 <small className="muted">(warm start)</small>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
            <div className="table-scroll" style={{ marginTop: "1.25rem" }}>
              <table className="ruler">
                <thead>
                  <tr>
                    <th scope="col">Variant</th>
                    <th scope="col">Training NLL</th>
                    <th scope="col">Best on cycle 13</th>
                    <th scope="col">Budget (epochs)</th>
                  </tr>
                </thead>
                <tbody>
                  {budgets.map((b) => (
                    <tr key={b.variant}>
                      <td>{NEURAL_LABEL[b.variant]}</td>
                      <td className="num">{nll(b.training)}</td>
                      <td className="num">{nll(b.watched)}</td>
                      <td className="num">{b.epochs}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Chart>
        ),
        fig: {
          src: asset(5, "fig6_conditioning.png"),
          title: "Figure 6 · What conditioning gives",
          caption: "(a) Predicted events per wing against amplitude, for the three variants. (b) The NLL of cycle 13 at each epoch, and where each variant stops.",
          alt: "Predicted count against amplitude for three variants, and three validation curves",
          wide: true,
          read: (
            <>
              <p>In panel (a), the grey band is the observed range of A. The black dots are the training wings, and the open red circle is cycle 13. The grey line (none) is flat: it predicts the same count for every wing.</p>
              <p>In panel (b), lower is better. Each arrow marks the budget of one variant. All three budgets are in the first oscillations of the curves.</p>
            </>
          ),
        },
        result: [
          <>The rate 3 × 10⁻³ wins with no tie. The budgets are <strong>none 4, concat 12 and FiLM 8</strong> epochs.</>,
          <>The predicted count of concat increases smoothly with A through the observed range.</>,
          <>
            The given rate makes Adam oscillate for approximately the first 30 epochs. All three budgets are in that range. Thus, each network is a warm-start copy of the Week 3
            belt plus a few steps.
          </>,
        ],
      },
      {
        title: "Ask one network about two wings",
        purpose: <>See what the two conditioning numbers change, with one set of weights.</>,
        method: <>Take the trained concat network. Ask it for the strongest wing (19N) and for the weakest wing (13N). Only the conditioning numbers change.</>,
        fig: {
          src: asset(5, "fig7_conditional_field.png"),
          title: "Figure 7 · One set of weights, two wings",
          caption: "The concat network, asked for 19N and for 13N. The white dots are the real events.",
          alt: "Two heat maps of the concat network's intensity with events",
          wide: true,
          read: (
            <>
              <p>Bright colour means a high rate. The colour scales are different: the peak on 19N is more than two times the peak on 13N.</p>
              <p>The bright area of 19N is also earlier in s than the bright area of 13N.</p>
            </>
          ),
        },
        result: counts.map((c) => (
          <>
            {c.wing}: observed <strong>{c.observed}</strong> events, the network expects <strong>{c.expected.toFixed(1)}</strong>.
          </>
        )),
      },
    ],
    results: [
      {
        title: "Build the fold runner",
        task: 52,
        purpose: (
          <>
            Score each network on wings that it did not see. The clock, the scaler and the warm-start target come from the data. Thus, each one can cause a{" "}
            <Term k="leak">leak</Term> if a fold makes it from all wings.
          </>
        ),
        method: (
          <>
            For each <Term k="loco">fold</Term>, calculate the clock, the conditioning scaler, the warm-start target (that fold's own Week 3 belt) and the network from the
            training wings only. Use the budget from cycle 13. Save each run under a name made from its settings. Diagram B, “Fold {near}” and “Fold {far}”, shows the roles.
          </>
        ),
        result: [
          <>
            An example of a run name: <code>{concat.name}</code>. It contains the variant, the <Term k="w5Seed">seed</Term>, the folds, the budget, the rate, the size and a
            code of the warm-start settings.
          </>,
          <>A second run from an empty cache gave every score again. The one-fold run and the two-fold run give identical {near}N scores.</>,
        ],
      },
      {
        title: "Score the networks against the champion",
        task: 53,
        purpose: <>Answer the question of the week: does the more flexible belt predict held-out wings better?</>,
        method: (
          <>
            Score each variant on the held-out cycles {near} and {far}. Compare it with the champion wing by wing: this is the <Term k="paired">paired difference</Term>. Run
            concat again at three seeds on cycle {near}, to measure the <Term k="seedSpread">seed spread</Term>.
          </>
        ),
        math: {
          terms: [
            ["NLL_model(w)", <><Term k="heldOut">Held-out</Term> NLL of a model on wing w.</>],
            ["Δ(w)", "Model minus champion on wing w. Positive means that the model is worse."],
            ["n", "Number of scored wings: two."],
          ],
          lines: [<>Δ(w) = NLL_model(w) − NLL_champion(w)</>, <>Δ̄ = (1/n) · Σ_w Δ(w)</>],
        },
        chart: (
          <Chart note={<>Three sizes on one scale, in nats per hemicycle-year. The seed spread is measured on cycle {near} only. A difference below it is a tie.</>}>
            <SeBars
              label="The stopping leak, the seed spread and the distance of concat behind the champion"
              rows={[
                { key: "w4leak", label: "Week 4 amplitude leak", value: 0.279, text: "0.279", tone: "muted" },
                { key: "leak", label: "Stop on the scored wing (at least)", value: -d.leak.value, text: d.leak.text.replace("−", ""), tone: "bad" },
                { key: "spread", label: `Seed spread, concat on ${near}N`, value: d.seedSpread.value, text: d.seedSpread.text, tone: "muted" },
                { key: "gap", label: "concat behind the champion", value: d.concatGap.value, text: d.concatGap.text.replace("+", ""), se: concat.paired_se ?? undefined, tone: "cool" },
              ]}
              caption="Nats per hemicycle-year. The whisker on the last bar is ± one paired standard error."
            />
          </Chart>
        ),
        fig: {
          src: asset(5, "fig8_board.png"),
          title: "Figure 8 · The networks against the champion, paired by wing",
          caption: "(a) Mean and standard error of the paired difference, with the seed spread (grey band). (b) Each scored wing and each model. Lower is better.",
          alt: "Paired differences with error bars for four models, and per-wing scores joined by lines",
          wide: true,
          read: (
            <>
              <p>In panel (a), the red line at zero is the champion. Every diamond is to the right of the grey band. Thus, every model is worse than the champion by more than the seed spread.</p>
              <p>In panel (b), each line joins the two wings of one model. The red line (champion) is lowest on both wings.</p>
            </>
          ),
        },
        result: [
          <>
            The best network is concat, at <strong>{d.concatGap.text} ± {d.concatGapSe.text}</strong> nats per hemicycle-year behind the champion. No network is better on any
            wing.
          </>,
          <>
            Seed spread: <strong>{d.seedSpread.text}</strong> (concat at seeds 42, 43 and 44 on {near}N). The <Term k="ks">KS test</Term> rejects every model on both wings at
            5%, except two runs of none on {near}N.
          </>,
          <>
            On {d.farWing.text} the networks scatter. concat alone gives −57.7, −63.2 and +2.6 at seeds 42 to 44. On {near}N, inside the training range, the champion scores
            −54.8 and concat scores −48.9, −36.9 and −45.0.
          </>,
        ],
      },
      {
        title: "Repeat every network at three seeds",
        purpose: <>The seed check above uses one variant on the easier fold only. Find out if the order of the variants depends on the seed.</>,
        method: (
          <>
            Extension, not a course task. Run each variant again, without changes, at seeds 43 and 44 on both folds. Also score my Week 4 model with the same fold runner.
          </>
        ),
        chart: (
          <Chart note={<>Use the buttons to select the scored wing. Select a row to read its numbers. Dots are seeds 42, 43 and 44, and the diamond is their mean.</>}>
            <SeedBoard m={m} spread={d.seedSpread.value} />
            <div className="table-scroll" style={{ marginTop: "1.25rem" }}>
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
                        <td className="num">
                          {s.mean.text} ± {s.sd.text}
                        </td>
                        <td className="num">{s.vsChampion.text}</td>
                        <td className="num">{s.wins.text}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </Chart>
        ),
        fig: {
          src: asset(5, "fig11_seeds.png"),
          title: "Figure 11 · Extension: three seeds for each variant",
          caption: "Each variant at seeds 42, 43 and 44 (dots) and their mean (diamond), and my Week 4 model, against the champion.",
          alt: "Dot plot of held-out difference from the champion per variant and seed",
          read: (
            <>
              <p>The red line at zero is the champion. Further right is worse.</p>
              <p>Every point is to the right of zero. The dots of one variant spread over many nats.</p>
            </>
          ),
        },
        result: [
          <>
            The champion is better than every network on all <strong>{d.concatWins.text.split("/")[1]}</strong> wing-seed pairs. concat is the best network at every seed.
            FiLM against none is not stable: none is better than FiLM at seed 44.
          </>,
          <>
            Over seeds, concat ({d.concatMean.text}) only ties the Week 3 belt ({d.baseShort.text}). My Week 4 model ({d.mineShort.text}) is better than both.
          </>,
        ],
      },
      {
        title: "Generate a held-out cycle",
        task: 54,
        purpose: <>A good score can come from reasons that are not about the Sun. A model that predicts well must also make a wing that looks real.</>,
        method: (
          <>
            Use the fold that never saw cycle {near}. Simulate a cycle {near} from the concat network with <Term k="thinning">thinning</Term>, and compare it with the real
            cycle and with the champion's cycle. A network has no formula for its maximum. Thus, the bound for thinning is the maximum on the mesh × 1.05.
          </>
        ),
        math: {
          terms: [
            ["Λ_max", "Upper bound of the intensity: 1.05 × the largest Λ on the mesh."],
            ["p_keep", "Probability to keep one candidate event at (|λ|, s)."],
          ],
          lines: [<>p_keep = Λ(|λ|, s) / Λ_max</>],
        },
        chart: (
          <Chart note={<>Cycle {near}, held out. Count, latitude centroid and latitude spread of the real cycle and of the two simulated cycles.</>}>
            <div className="table-scroll">
              <table className="ruler">
                <thead>
                  <tr>
                    <th scope="col">Cycle {near}</th>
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
          </Chart>
        ),
        fig: {
          src: asset(5, "fig9_cycle18.png"),
          title: "Figure 9 · Cycle 18, held out, and generated two times",
          caption: "(a) The real cycle 18. (b) The champion's simulated cycle. (c) The concat network's simulated cycle. (d) The three time histograms together.",
          alt: "Three butterfly diagrams of cycle 18 and a histogram of emergence times",
          wide: true,
          read: (
            <>
              <p>Panels (a) to (c) use the same axes. Compare the height and the width of the three clouds of dots.</p>
              <p>Panel (d) counts events in half-year bins of s. The three histograms rise and fall at almost the same times.</p>
            </>
          ),
        },
        result: [
          <>The simulated wing of the network is approximately 1° too high, and it is a little too wide. Its time histogram overlaps the champion's.</>,
          <>No candidate event was above the bound. The simulator would stop with an error if one were.</>,
        ],
      },
    ],
    learned: [
      {
        title: "Measure where the network and the belt differ",
        task: 55,
        purpose: <>The board gives one number for each model. It does not show where the models differ. A network has no parameter to read. Thus, we measure the field itself.</>,
        method: (
          <>
            Measure three things for each field: the <Term k="w5Ridge">ridge</Term>, the time when the <Term k="w5Envelope">envelope</Term> peaks, and the belt centre at s =
            0. Then fit the peak time of each wing against its log A. The slope of that fit is the timing slope.
          </>
        ),
        math: {
          terms: [
            ["ridge(s)", "The latitude where B is largest, at time s."],
            ["E(s)", "The envelope: B added over latitude, at time s."],
            ["s_peak", "The time when E(s) is largest, for one wing."],
            ["a, b", "Intercept and slope of a straight line fitted over the four wings. b is the timing slope, in years per unit log A."],
          ],
          lines: [<>ridge(s) = argmax over |λ| of B(|λ|, s)</>, <>E(s) = ∫ B(|λ|, s) d|λ|,  s_peak = argmaxₛ E(s)</>, <>s_peak ≈ a + b · log A</>],
        },
        diagram: {
          title: "Diagram D · How much earlier do strong wings peak?",
          caption: "Real fitted slopes from the notebook. Use the buttons to change the field.",
          node: <TimingSlopeDiagram m={m} amps={amps} />,
          read: (
            <>
              <p>
                The horizontal axis is log A, with the four wings marked. The vertical axis is the peak time, relative to a wing of mean amplitude. A line that goes down to the
                right means that strong wings peak earlier.
              </p>
              <p>
                The Week 3 belt line is flat. The warm-start copy is almost flat. After the likelihood steps, the line tilts down. The champion tilts more. Only the slopes are
                real: all lines pass through one centre point, so the diagram does not compare the mean peak times.
              </p>
            </>
          ),
        },
        fig: {
          src: asset(5, "fig10_fields.png"),
          title: "Figure 10 · Three latent fields compared",
          caption: "(a, b) The network minus the Week 3 belt, and minus the champion, on 19N. (c) The ridge of each field over the yearly mean latitudes. (d) Peak time against log A.",
          alt: "Two difference maps, ridge lines over data points, and peak time against log amplitude with three fitted lines",
          wide: true,
          read: (
            <>
              <p>In panels (a) and (b), red means that the network has more B, and blue means less. The largest differences are at the edges, away from the events.</p>
              <p>In panel (c), the cross marks 15° at s = 0. In panel (d), each dot is one wing, and each line is the fit for one field.</p>
            </>
          ),
        },
        result: [
          <>
            Timing slope: Week 3 belt 0.000 (by construction), champion <strong>{d.slopeChampion.text}</strong>, network <strong>{d.slopeTrained.text}</strong> years per unit
            log A. Strong wings peak earlier after their 15° crossing.
          </>,
          <>
            That is the sign of the <Term k="waldmeier">Waldmeier effect</Term>. The size is not reliable: an earlier run with a 20-epoch budget gave −1.42.
          </>,
        ],
      },
      {
        title: "Separate what was learned from what was copied",
        purpose: <>A feature that is already in the warm-start copy came from the regression, not from the events. Only a feature that appears during training was learned.</>,
        method: <>Extension, not a course task. Measure the same three things on the warm-start copy, before any likelihood step. Compare it with the trained network and with its target, the Week 3 belt.</>,
        chart: (
          <Chart note={<>The warm-start copy is the control. Bars show how much earlier strong wings peak (minus the timing slope), in years per unit log A.</>}>
            <SeBars
              label="How much earlier stronger wings peak, for four fields"
              rows={[
                { key: "target", label: "Week 3 belt (the warm-start target)", value: 0, text: "0.000", tone: "muted" },
                { key: "copy", label: "Network, warm-start copy, 0 steps", value: -d.slopeCopy.value, text: d.slopeCopy.text, tone: "muted" },
                { key: "trained", label: "Network, after 12 likelihood steps", value: -d.slopeTrained.value, text: d.slopeTrained.text, tone: "cool" },
                { key: "champ", label: "Champion", value: -d.slopeChampion.value, text: d.slopeChampion.text, tone: "warm" },
              ]}
              caption="Fitted slope of the peak time of each wing against log A, over the four wings. Negative: stronger wings peak earlier after their 15° crossing."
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
          </Chart>
        ),
        result: [
          <>
            <strong>The timing slope is learned.</strong> The copy has almost none ({d.slopeCopy.text}). Twelve likelihood steps give {d.slopeTrained.text}.
          </>,
          <>
            <strong>The belt centre is copied.</strong> The network's {d.centreTrained.text}° on 19N was already {d.centreCopy.text}° in the copy. Thus, it is not evidence
            about the champion's 12.8°. The ridge that ends near s ≈ 6 is also in the copy.
          </>,
        ],
      },
    ],
  };
}

// One group for each discussion cell of the notebook (Sections 2, 3, 4 and 6). Answers come from
// REPORT.md and the notebook outputs.
function qaGroups(m: Week5Metrics, d: Derived5): QaGroup[] {
  const [near, far] = m.protocol_fingerprint.recipe.folds;
  const budgets = budgetRuns(m);
  const by = (v: string) => budgets.find((b) => b.variant === v)!;
  return [
    {
      title: "A change of one knob (steps 2 to 4)",
      items: [
        [
          "What does the neural field replace, and what stays the same?",
          <>
            <p>It replaces only the belt B(|λ|, s). The emission, the likelihood, the mesh and the folds stay the same.</p>
            <p>This is a <Term k="ablation">one-knob change</Term>. Thus, a change in the score comes from the belt and not from another part of the model.</p>
          </>,
        ],
        [
          "Why can we read the champion's field B from its intensity?",
          <>
            <p>The emission has no fitted parameters of its own: B_crit = 1 and one global c. Thus, the emission can be inverted, and each Λ gives exactly one B.</p>
            <p>If the emission had its own fitted parameters, B could change together with them, and Λ would not change. Then B would have no fixed meaning. This is the <Term k="gauge">gauge</Term>.</p>
          </>,
        ],
        [
          "What were the four predictions before the runs, and were they correct?",
          <>
            <p>
              (1) In sample, the unconditioned network is worse than the champion: correct (−30.45 against −41.38). (2) Held out, the conditioned network is worse than the
              champion: correct ({d.concatGap.text}, and 0/6 wing-seed pairs better). (3) concat is the best variant held out: correct at every seed.
            </p>
            <p>(4) The stopping leak is a few hundredths to approximately 0.3 nats: wrong. The measured leak is {d.leak.text}, a lower bound. On three training wings, the scored wing and the validation cycle disagree completely.</p>
          </>,
        ],
        [
          "Why is a warm start not cheating?",
          <>
            <p>In each fold, the warm-start target is the Week 3 belt of that fold. Its training wings make it. Thus, the target never sees the held-out wing.</p>
            <p>
              If the likelihood moved the field far from the belt, the events taught the network something new. If it moved the field very little, the network is the belt
              plus small steps. The budgets are 4 to 12 epochs. Thus, these networks are close to the second case.
            </p>
          </>,
        ],
        [
          "Which commitment of the parametric belt could be wrong?",
          <>
            <p>The belt says three things: B is Gaussian across latitude, its centre follows an exponential drift track, and its width follows a rule with two numbers.</p>
            <p>
              In Figure 10c, the ridge of the network falls more steeply than the belt after s ≈ 2.5, and it ends near s ≈ 6. But the warm-start copy already does this. Thus,
              on this profile the data cannot show which commitment is wrong.
            </p>
          </>,
        ],
      ],
    },
    {
      title: "What a loss curve can tell (steps 5 to 7)",
      items: [
        [
          "What is one epoch here, and why is it one step?",
          <>
            <p>The loss has a term with an integral over the whole mesh. A part of the events alone does not give this integral.</p>
            <p>Thus, each step uses all training wings and the full mesh. One pass over the data is one step, so one <Term k="w5Epoch">epoch</Term> is one step.</p>
          </>,
        ],
        [
          "Why is a lower training loss not a better model?",
          <>
            <p>
              Training can learn details that occur only in the training events. This is <Term k="w5Overfit">overfitting</Term>. On three training wings, the score of cycle 13
              goes from −9.6 to +7.1 by epoch 300, while the training loss decreases.
            </p>
            <p>For a network, the number of epochs has the role of an extra fitted parameter. More epochs give the model more freedom to fit the training wings.</p>
          </>,
        ],
        [
          "How much does a stop on the scored wing buy, and which leak is easiest to make by accident?",
          <>
            <p>It buys at least {d.leak.text.replace("−", "")} nats per hemicycle-year. The Week 4 amplitude leak was 0.279, and a fitted shape parameter was 1.94.</p>
            <p>The stopping leak is the easiest to make by accident. An early-stopping callback that watches the wrong set makes it with one line of code, and the report shows no sign of it.</p>
          </>,
        ],
        [
          `Why choose the budget on cycle 13, and not on cycle ${far}?`,
          <>
            <p>
              A <Term k="w5Validation">validation set</Term> is watched to choose settings. A test wing is scored. They must be different. Cycle 13 is a development cycle that
              is never one of this week's folds.
            </p>
            <p>Cycle {far} is scored later. A budget chosen on it would use the test wing to choose its own model. That is a <Term k="leak">leak</Term>.</p>
          </>,
        ],
        [
          "Why does Section 3 not choose the learning rate?",
          <>
            <p>A setting can only be chosen on a model that responds to it. The unconditioned field does not respond to training: its cycle-13 score is best after only 4 epochs.</p>
            <p>Thus, the learning rate is chosen in step 9, on the concat network, which can use training.</p>
          </>,
        ],
      ],
    },
    {
      title: "What a held-out wing may be told (steps 8 to 10)",
      items: [
        [
          "Why may the network get the area record, but not the event times of the wing?",
          <>
            <p>The held-out score must measure how well the model predicts events that it did not see. The event times are those events. An input of them would be fitting, not prediction.</p>
            <p>
              The <Term k="areaRecord">area record</Term> is a different observable: it comes from sunspot areas, not from emergence times. But it comes from the same catalog.
              Thus, a count that increases with A is partly mechanical.
            </p>
          </>,
        ],
        [
          "Can the amplitude input carry information from later data?",
          <>
            <p>
              Yes, in two ways. The area record summarises the whole wing. Thus, the held-out score assumes that we know the strength of the wing in advance. It is not a
              forecast of when or how strongly a cycle will occur.
            </p>
            <p>
              Also, the 365-day centred area smoothing can carry the area of a withheld cycle into the amplitude of a neighbour. The section 4 scaler includes 13N: 13N is at
              −1.11, not at the ≈ −1.65 that a scaler from training wings only gives. No scored information enters, but these are second-order routes.
            </p>
          </>,
        ],
        [
          "Why is the other hemisphere's amplitude not allowed?",
          <>
            <p>It is observable, and the parametric search measured it as worth about 0.4 nats. The program forbids it anyway. Its convention is that the two hemispheres of a cycle are independent.</p>
            <p>The convention protects the claim that each wing is predicted from its own record only. On this profile all wings are northern, so the question does not occur.</p>
          </>,
        ],
        [
          "Which wins, concat or FiLM, and why?",
          <>
            <p>
              concat wins at every seed. FiLM has {seedRuns(m, "film")[0].fitted_parameters} fitted numbers against {seedRuns(m, "concat")[0].fitted_parameters} for concat. Thus,
              FiLM has more ways to fit the noise of three training wings.
            </p>
            <p>
              In training, the order is different: FiLM {nll(by("film").training)}, concat {nll(by("concat").training)}, none {nll(by("none").training)}. A better training
              score did not give a better held-out score.
            </p>
          </>,
        ],
        [
          "What is the tie rule for?",
          <>
            <p>The best of three noisy curves can win by chance. The rule says: anything within 0.05 nats of the best is tied, and among tied rates the cheapest wins.</p>
            <p>The rule was written before any run. Thus, the result cannot change the rule. Here 3 × 10⁻³ won with no tie.</p>
          </>,
        ],
        [
          "What must the amplitude response look like, inside and outside the observed range?",
          <>
            <p>Between two observed wings, the predicted count must lie between their counts. Figure 6a shows a smooth increase through the observed range.</p>
            <p>
              Outside the range, nothing constrains the curve. Hold out cycle {far}, and {d.farWing.text} is {d.zFar.text} standard deviations above the training wings. There the
              networks scatter by tens of nats between seeds.
            </p>
          </>,
        ],
      ],
    },
    {
      title: "Physics or freedom of the model? (steps 15 and 16)",
      items: [
        [
          "Where in the (|λ|, s) plane do the network and the belt differ most?",
          <>
            <p>Figure 10a shows the largest differences at the edges: at high latitude, at early s and in the corners. There are almost no events there.</p>
            <p>Against the champion (Figure 10b), the differences are larger. They are also mostly outside the band of events.</p>
          </>,
        ],
        [
          "Is a timing that depends on amplitude a property of the Sun, or of the clock?",
          <>
            <p>The clock puts s = 0 at the 15° crossing of each wing. Thus, the peak time measures the interval from the crossing to the peak of the wing.</p>
            <p>
              A shorter interval for strong wings is the sign of the <Term k="waldmeier">Waldmeier effect</Term>. But A comes from the same catalog. Thus, the slope is partly a
              property of how A is made.
            </p>
          </>,
        ],
        [
          "What does it mean that the network found the slope with no stage for it?",
          <>
            <p>The copy has almost no slope ({d.slopeCopy.text}). Twelve steps, told only log A, give {d.slopeTrained.text}. Thus, the events produced the slope. Its sign agrees with the literature.</p>
            <p>
              A flexible field that finds an effect could also find an effect that is not there. A held-out fold separates the two cases, and this profile has only two. If the
              network had found no slope, that would also say something about the data: the effect is reported to be weak in area-based amplitudes.
            </p>
          </>,
        ],
        [
          "Is the belt centre at s = 0 nearer 15° or nearer 13°?",
          <>
            <p>
              The Week 3 belt gives {d.centreTarget.text}°, the champion 12.8°, and the network {d.centreTrained.text}°. But the copy already had {d.centreCopy.text}°. Thus, the
              network's value came from the regression, not from the events.
            </p>
            <p>The question stays open. The champion's 12.8° can come from its drift and width shapes. That is a hypothesis, not a result.</p>
          </>,
        ],
        [
          "What can this model not answer?",
          <>
            <p>Longitude: it is deferred. A random (stochastic) field: the field is deterministic.</p>
            <p>When a cycle will occur: the model describes the shape of a wing whose strength is given. It does not forecast the cycle.</p>
          </>,
        ],
        [
          "What should run next?",
          <>
            <p>The same notebook with a learning-rate warm-up, or at 3 × 10⁻⁴. Prediction: the budgets move out of the first oscillations, and the seed spread on {near}N falls below about 3 nats.</p>
            <p>Then the full profile on a GPU, with 16 training wings. Prediction: concat comes within the seed spread of the champion, and the timing slope stays negative.</p>
          </>,
        ],
      ],
    },
  ];
}

function Concepts() {
  const cards: { t: string; b: ReactNode }[] = [
    { t: "Only the belt changes", b: <>A <Term k="neuralField">neural field</Term> replaces the formula for B. The emission, the likelihood and the folds stay the same. Thus, a change in score comes from the belt.</> },
    { t: "The gauge still holds", b: <>B has a meaning only because the emission is fixed: B<sub>crit</sub> = 1 and one global c. The network cannot change that scale.</> },
    { t: "Start from a working field", b: <>The <Term k="warmStart">warm start</Term> copies the Week 3 belt into the network before training. Thus, training starts from a field that works.</> },
    { t: "Tell the network which wing", b: <>Without <Term k="conditioning">conditioning</Term>, one field must serve strong and weak wings. With it, the amplitude of the wing is an input.</> },
    { t: "The stop is a choice", b: <>The <Term k="epochBudget">epoch budget</Term> is chosen on cycle 13. A choice on a scored cycle is a <Term k="leak">leak</Term>.</> },
    { t: "Seeds change the score", b: <>A network's score changes with its random start. A difference smaller than the <Term k="seedSpread">seed spread</Term> is a tie.</> },
  ];
  return (
    <div className="grid-3">
      {cards.map((c, i) => (
        <Reveal key={c.t} delay={(i % 3) * 0.06} className="panel">
          <h3 style={{ marginBottom: ".6rem" }}>
            <span className="idea-n" style={{ background: "var(--amber)" }}>{i + 1}</span>
            {c.t}
          </h3>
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
            <span className="label">Week 5 · Phase B · AI</span>
          </div>
          <h1>
            Neural fields: <em>does a more flexible belt predict better?</em>
          </h1>
          <p className="lede" style={{ marginTop: "1.2rem" }}>
            <strong>The question:</strong> a neural network replaces the belt formula. The likelihood and the emission stay the same. Does the network predict held-out wings
            better?
          </p>
          <p>
            This week the parametric belt becomes a <Term k="neuralField">neural field</Term>. The same likelihood trains it, and the same folds score it. We compare it with
            the <Term k="champion">champion</Term>, the best classical model from Week 4.
          </p>
        </motion.div>
      </div>
    </section>
  );
}

function Stage({ id, all, starts }: { id: StageId; all: Record<StageId, Step[]>; starts: Record<StageId, number> }) {
  return <Steps steps={all[id]} start={starts[id]} />;
}

export function Week5() {
  const state = useMetrics<Week5Metrics>(5);
  const ampState = useJson<Amplitudes>(5, "amplitudes.json");

  if (state.status === "loading" || ampState.status === "loading") return <div className="wrap loading">Loading Week 5 results…</div>;
  if (state.status === "error" || ampState.status === "error")
    return (
      <div className="wrap loading">
        Could not load the Week 5 data ({state.status === "error" ? state.message : ampState.status === "error" ? ampState.message : ""}). Run <code>npm run extract</code> in
        site/.
      </div>
    );

  const m = state.metrics;
  const amps = ampState.metrics;
  const d = derived5(m, amps);
  const r = m.protocol_fingerprint.recipe;
  const champ = row(m, CHAMPION);
  const mine = row(m, MY_WEEK4);
  const concat = seedRuns(m, "concat")[0]; // seed 42, the notebook's own run
  const all = stages(m, amps, d);
  const starts = stageStarts(STAGE_ORDER, all);

  return (
    <>
      <Header />

      <section style={{ paddingTop: "1rem", paddingBottom: "2rem" }}>
        <div className="wrap">
          <Reveal>
            <div className="stats">
              <Stat value={champ.held_out_nll} format={(v) => nll(v, 3)} label="Champion, held-out NLL (nats per hemicycle-year, lower is better)" />
              <Stat value={concat.held_out_nll} format={(v) => nll(v, 3)} label="Best network (concat, seed 42), held-out NLL" />
              <Stat value={d.concatGap.value} format={(v) => signedNll(v)} label={`concat behind the champion (± ${d.concatGapSe.text})`} hot />
              <Stat value={d.concatWins.value} format={() => d.concatWins.text} label="Wing-seed pairs where concat is better than the champion" />
              <Stat value={d.concatParams.value} format={(v) => String(Math.round(v))} label={`Fitted numbers in concat, against ${d.champParams.text} in the champion`} />
            </div>
          </Reveal>
          <Reveal className="callout taste-note" delay={0.06}>
            <p>
              <strong>Read this first: these numbers come from the <Term k="taste">taste profile</Term>, with two scored wings.</strong> The computer had no GPU. Thus, the
              notebook used its CPU setting: {r.wings.length} northern wings ({r.wings.join(", ")}), a network of width 16, 300 epochs, and two scored folds (cycles{" "}
              {r.folds.join(" and ")}).
            </p>
            <p>
              The <Term k="fingerprint">protocol fingerprint</Term> <code>{d.digest.text}</code> includes the profile. Thus, these rows cannot be mixed with rows of the full
              profile. The closing text of the notebook describes the GPU run, not these numbers. Read each result here as a direction.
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
          <Concepts />
        </div>
      </section>

      <section id="baseline">
        <div className="wrap">
          <Reveal className="section-head">
            <span className="label">The model to beat</span>
            <h2>The data, and the champion</h2>
            <p className="lede">Section 1 of the notebook repeats Weeks 1 to 4 as given code. It gives the events, the clock, the loss and the two classical models.</p>
          </Reveal>
          <Stage id="baseline" all={all} starts={starts} />
        </div>
      </section>

      <section id="network">
        <div className="wrap">
          <Reveal className="section-head">
            <span className="label">Network and likelihood</span>
            <h2>Replace the belt with a network</h2>
            <p className="lede">We write the loss again in a library that trains networks. Then we build the network and copy the Week 3 belt into it.</p>
          </Reveal>
          <Stage id="network" all={all} starts={starts} />
        </div>
      </section>

      <section id="training">
        <div className="wrap">
          <Reveal className="section-head">
            <span className="label">Training and stopping</span>
            <h2>Train on the likelihood, and choose when to stop</h2>
            <p className="lede">The likelihood now trains the network. Training has no natural end. Thus, the stop is a setting, and the wrong choice is a leak.</p>
          </Reveal>
          <Stage id="training" all={all} starts={starts} />
        </div>
      </section>

      <section id="conditioning">
        <div className="wrap">
          <Reveal className="section-head">
            <span className="label">Conditioning on amplitude</span>
            <h2>Tell the network which wing it is</h2>
            <p className="lede">One field cannot serve strong and weak wings. We give the network the amplitude of each wing, and choose the learning rate and the budgets on cycle 13.</p>
          </Reveal>
          <Stage id="conditioning" all={all} starts={starts} />
        </div>
      </section>

      <section id="results">
        <div className="wrap">
          <Reveal className="section-head">
            <span className="label">Results</span>
            <h2>No network is better than the champion</h2>
            <p className="lede">
              Each fold builds its network from its training wings only. Then we score the networks on cycles {r.folds.join(" and ")}, repeat them at three seeds, and generate
              a held-out cycle.
            </p>
          </Reveal>
          <Stage id="results" all={all} starts={starts} />
        </div>
      </section>

      <section id="learned">
        <div className="wrap">
          <Reveal className="section-head">
            <span className="label">What the network learned</span>
            <h2>One feature is learned. One is copied.</h2>
            <p className="lede">The board gives one number for each model. Here we measure the fields, and use the warm-start copy as the control.</p>
          </Reveal>
          <Stage id="learned" all={all} starts={starts} />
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
                <li>On this profile, the champion is better than every network, on all {d.concatWins.text.split("/")[1]} wing-seed pairs.</li>
                <li>Conditioning on amplitude helps: concat is the best network at every seed.</li>
                <li>A network asked about a wing outside its training amplitudes is not reliable. On {d.farWing.text}, its scores change by tens of nats between seeds.</li>
                <li>A stop on the scored wing would give at least {d.leak.text.replace("−", "")} nats, and the report would show no sign of it.</li>
                <li>Twelve likelihood steps make a timing slope with the sign of the Waldmeier effect.</li>
                <li>My Week 4 model ({nll(mine.held_out_nll, 1)}) is between the champion and the Week 3 belt.</li>
              </ul>
            </Reveal>
            <Reveal className="panel" delay={0.08}>
              <h3 style={{ marginBottom: "1rem" }}>The results do not show</h3>
              <ul className="checklist no">
                <li>Anything about neural fields in general. This is three training wings and one protocol. The full profile trains on 16 wings, and 19N is inside its amplitude range.</li>
                <li>A well-trained network. Each budget is in the first oscillations of Adam.</li>
                <li>The size of the timing slope. Only its sign agrees with the literature.</li>
                <li>Where the belt is at s = 0. The network's centre came from its warm start.</li>
                <li>Anything about cycles {r.withheld.join(", ")}. No fit or score used them.</li>
              </ul>
            </Reveal>
          </div>
        </div>
      </section>

      <section id="questions">
        <div className="wrap">
          <Reveal className="section-head">
            <span className="label">Questions and answers</span>
            <h2>The questions before each section</h2>
            <p className="lede">The notebook asks these questions before Sections 2, 3, 4 and 6. Here each question has an answer from the results.</p>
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
              ["Two scored wings", "The taste profile scores cycles 18 and 19 in the north only. Each comparison uses two numbers for each run. Thus, read the results as directions."],
              [
                "The settings saw scored wings",
                "Models trained on 14N, 18N and 19N chose the learning rate and the budgets. These wings include both scored wings. No score was watched, but the choice of setting has seen scored events.",
              ],
              [
                "Indirect routes, from the task design",
                "The section 4 scaler includes the area record of 13N. The given parametric folds warm-start from the fit on all wings. The 365-day centred area smoothing can carry a withheld cycle's area into the amplitude of a neighbour.",
              ],
              [
                "Amplitude is not independent",
                "A comes from the group areas of the same catalog. Thus, a count that increases with A is partly mechanical. Four wings cannot show if strong cycles are at higher latitude, or only peak earlier.",
              ],
              [
                "The in-sample column differs",
                "For networks, it is the mean over folds of the NLL of the training wings. For parametric models, it is the fit on all wings. The two cannot be compared.",
              ],
              [
                "Data assumptions",
                "Exposure is complete for this catalog (mean coverage approximately 0.99). The first observation is the emergence time, an error of days, not years. Longitude is deferred, and the field is deterministic.",
              ],
            ]}
          />
        </div>
      </section>
    </>
  );
}
