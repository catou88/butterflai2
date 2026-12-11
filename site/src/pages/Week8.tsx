import { type ReactNode } from "react";
import { motion, useReducedMotion } from "motion/react";
import { AnalysisStep, LimitsGrid, QaList, stageStarts, type QaGroup, type Step } from "../components/AnalysisKit";
import { IDEA_ACCENT } from "../components/IdeasFigure";
import { Reveal } from "../components/Reveal";
import { SectionRail, type RailStep } from "../components/SectionRail";
import { Stat } from "../components/Stat";
import { Term } from "../components/Term";
import { LeakLadder, MenuDiagram, MeshDiagram, RevealDiagram, RoadMap, type BoardBar, type LeakBar, type MenuKnob, type RoadWeek } from "../components/Week8Diagrams";
import { type GlossaryKey } from "../content/glossary";
import { derived, type DerivedValues } from "../data/derived";
import { asset, useJson, useMetrics } from "../data/load";
import type { Week1Metrics } from "../data/week1";
import { derived2, type Derived2, type Week2Metrics } from "../data/week2";
import { derived3, signCounts, type Derived3, type Week3Metrics } from "../data/week3";
import { derived4, variantLabel, type Derived4, type Week4Metrics } from "../data/week4";
import { derived5, type Amplitudes, type Derived5, type Week5Metrics } from "../data/week5";
import { derived6, type Derived6, type Week6Metrics } from "../data/week6";
import { W8, W8_BOARD } from "../data/week8";
import "../styles/week8.css";

// Week 8 is Scoreboard 2. Its first notebook (08a_train: the menu, the board, the checks, the frozen candidates)
// is released and executed on the taste profile; its second (08b_evaluate: the single reveal on the withheld
// cycles) is not. So this page has a development board and no reveal.
// Numbers for Weeks 1–6 come from each week's metrics.json at run time, through the formatters in src/data/
// (scripts/check.mjs audits those against each REPORT.md). Weeks 7 and 8 have no loader: their numbers are
// copied exactly from each week's REPORT.md or executed notebook (src/data/week7.ts, src/data/week8.ts), and
// the audit checks them against those files. When 08b is released, replace the remaining "Not run yet.".

const RAIL: RailStep[] = [
  { id: "question", label: "Understanding the problem" },
  { id: "ideas", label: "Key concepts" },
  { id: "road", label: "What Weeks 1–7 found" },
  { id: "menu", label: "The experiment menu" },
  { id: "scoring", label: "Scoring and checks" },
  { id: "analysis", label: "Interpretation" },
  { id: "questions", label: "Questions and answers" },
  { id: "limits", label: "Limitations" },
];

type StageId = "road" | "menu" | "scoring";
const STAGE_ORDER: StageId[] = ["road", "menu", "scoring"];

/* ── Glossary words ─────────────────────────────────────────────────────── */

// Week 8 words are in glossaryWeek8.ts, which glossary.ts merges into GLOSSARY.
function T({ k, children }: { k: GlossaryKey; children?: ReactNode }) {
  return <Term k={k}>{children}</Term>;
}

/* ── Data ───────────────────────────────────────────────────────────────── */

interface All {
  m1: Week1Metrics;
  d1: DerivedValues;
  d2: Derived2;
  m3: Week3Metrics;
  d3: Derived3;
  m4: Week4Metrics;
  d4: Derived4;
  m5: Week5Metrics;
  d5: Derived5;
  m6: Week6Metrics;
  d6: Derived6;
}

function useAll(): { status: "loading" } | { status: "error"; message: string } | { status: "ready"; all: All } {
  const s1 = useMetrics<Week1Metrics>(1);
  const s2 = useMetrics<Week2Metrics>(2);
  const s3 = useMetrics<Week3Metrics>(3);
  const s4 = useMetrics<Week4Metrics>(4);
  const s5 = useMetrics<Week5Metrics>(5);
  const a5 = useJson<Amplitudes>(5, "amplitudes.json");
  const s6 = useMetrics<Week6Metrics>(6);
  const states = [s1, s2, s3, s4, s5, a5, s6];
  const bad = states.find((s) => s.status === "error");
  if (bad && bad.status === "error") return { status: "error", message: bad.message };
  if (s1.status !== "ready" || s2.status !== "ready" || s3.status !== "ready" || s4.status !== "ready" || s5.status !== "ready" || a5.status !== "ready" || s6.status !== "ready")
    return { status: "loading" };
  return {
    status: "ready",
    all: {
      m1: s1.metrics,
      d1: derived(s1.metrics),
      d2: derived2(s2.metrics),
      m3: s3.metrics,
      d3: derived3(s3.metrics),
      m4: s4.metrics,
      d4: derived4(s4.metrics),
      m5: s5.metrics,
      d5: derived5(s5.metrics, a5.metrics),
      m6: s6.metrics,
      d6: derived6(s6.metrics),
    },
  };
}

const NotRun = () => <span className="w8-notrun">Not run yet.</span>;
const notRun = (extra?: ReactNode): ReactNode[] => [
  <>
    <NotRun /> The reveal notebook (08b) is not released. Thus, there is no withheld-cycle score for this step.
  </>,
  ...(extra ? [extra] : []),
];
const WeekLink = ({ n }: { n: number }) => (
  <a className="w8-week-link" href={`#/week/${n}`}>
    Open the Week {n} page →
  </a>
);

/* ── Stages ─────────────────────────────────────────────────────────────── */

function stages(a: All): Record<StageId, Step[]> {
  const { m1, d1, d2, m3, d3, m4, d4, m5, d5, m6, d6 } = a;
  const lastDelta = m1.delta_days[m1.delta_days.length - 1];
  const amp3 = signCounts(m3, "amplitude");
  const devWings = m3.development_cycles.length * 2;
  const leak6 = m6.printed.leak_cell91;

  // Diagram A: one node per week. Each number stays in the unit and on the profile of its own week.
  const road: RoadWeek[] = [
    { n: 1, short: "Counting", title: "The butterfly as a counting process", model: "Event table and Fano factor F(Δ)", score: `F = ${d1.f1N.text} at 1 day (north)`, tag: d1.f1N.text, scope: `${m1.hemicycles} hemicycles, no model fit`, done: true },
    { n: 2, short: "Rate in 1D", title: "Fitting the emergence rate in 1D", model: "Gamma rate for each wing", score: `${d2.nllGain.text} gain over a constant rate`, tag: d2.nllGain.text, scope: "In sample, 18 development wings", done: true },
    { n: 3, short: "Latent belt", title: "From rate to magnetic field", model: "Latent belt, constant width", score: `${d3.locoMean.text} held-out NLL`, tag: d3.locoMean.text, scope: "LOCO, 9 development cycles", done: true },
    { n: 4, short: "Scoreboard 1", title: "Scoreboard 1", model: variantLabel(m4.submission.variant), score: `${d4.myNll.text} held-out NLL (${d4.myGain.text} over the baseline)`, tag: d4.myNll.text, scope: `LOCO, ${devWings} wings, fingerprint ${d4.digest.text}`, done: true },
    { n: 5, short: "Neural fields", title: "Neural fields", model: "concat network (seed 42) against the champion", score: `${d5.concatGap.text} worse than the champion`, tag: d5.concatGap.text, scope: `taste profile, 2 scored wings, fingerprint ${d5.digest.text}`, done: true },
    { n: 6, short: "Memory", title: "Does emergence have memory?", model: "Champion with a short history term", score: `${d6.shortGain.text} gain, inside its floor of ${d6.shortFloor.text}`, tag: d6.shortGain.text, scope: `taste profile, 2 scored wings, fingerprint ${d6.digest.text}`, done: true },
    { n: 7, short: "Longitude", title: "Longitude as a mark", model: "Nest mixture on top of the viewing window", score: "+0.0189 ± 0.0029 nats per event", tag: "+0.0189", scope: "taste profile, 2 held-out wings (18N, 19N)", done: true },
    { n: 8, short: "Scoreboard 2", title: "Scoreboard 2, development board (08a)", model: "Hybrid: the frozen champion times a learned correction", score: `${W8_BOARD[1].held} held-out NLL (${W8_BOARD[1].gain} over the neural reference)`, tag: W8_BOARD[1].held, scope: "taste profile, 2 scored wings; the reveal (08b) is not released", done: true },
  ];

  // Diagram C: the experiment menu from weeks/week_08/README.md, with the earlier evidence for each knob.
  const knobs: MenuKnob[] = [
    { key: "groups", label: "Conditioning groups", values: "none · amp · amp_hemi · amp_hemi_prev", question: "Which numbers about a wing help the model predict it?", evidence: "Week 5 used log A and the hemisphere only. The opposite hemisphere stays out: no wing may read the other hemisphere.", result: "none −13.65 (worse) · amp +0.14 (tie) · + previous cycle −16.50 (worse)" },
    { key: "mechanism", label: "Conditioning mechanism", values: "concat · bias · FiLM", question: "Does the way the numbers enter the network change the score?", evidence: `Week 5 (taste): concat was the best neural variant at every seed. It was ${d5.concatGap.text} behind the champion.`, result: "concat −34.96 (worse) · bias −0.19 (tie)" },
    { key: "history", label: "History features", values: "off · short · bank · saturating pool", question: "Do recent emergences improve the held-out score?", evidence: `Week 6 (taste): short ${d6.shortGain.text}, inside its floor. Bank ${d6.bankGain.text}: worse.`, result: "off −3.15 (worse) · short −1.48 (worse) · saturating −0.45 (tie)" },
    { key: "encoding", label: "Coordinate encoding", values: "raw · fourier · fourier_lat", question: "Does a different input encoding let the network make the belt shape more easily?", evidence: "Week 5 used raw latitude and s.", result: "fourier −6.99 (tie) · fourier_lat −17.60 (tie)" },
    { key: "capacity", label: "Capacity", values: "8×2 · 16×3 · 32×3 · 16×4", question: "Is the network too small or too large for the training wings?", evidence: "Week 5 used a 3 × 16 tanh network with 609 weights, on the taste profile.", result: "8×2 −7.00 (worse) · 32×3 −0.71 (tie) · 16×4 +0.42 (tie)" },
    { key: "hybrid", label: "Hybrid", values: "neural correction on the Week 4 model", question: "Does a small network improve the Week 4 model where the data needs it?", evidence: "Week 5 suggests that physical stages extrapolate better than a free network.", result: `+10.96 over the reference (better) · against the champion ${W8.hybVsPar} (tie)` },
    { key: "mesh", label: "Mesh resolution", values: "201 × 241 · 401 × 481 · 801 × 961", question: "Does the score stay the same when the mesh changes?", evidence: `Week 3: a coarse mesh raised the score by ${d3.coarseMesh.text} with no change to the model.`, result: `1x to 4x swings ${W8.swingRef} to ${W8.swingPar}: far inside the floor` },
  ];
  const week4Bars: BoardBar[] = m4.leaderboard
    .filter((r) => r.kind === "ablation")
    .map((r) => ({ label: r.name.replace("-", " = "), gain: -r.paired_vs_baseline, se: r.paired_se, better: `${r.wings_better}/18` }))
    .sort((x, y) => y.gain - x.gain);
  const week8Bars: BoardBar[] = W8_BOARD.slice(1).map((r) => ({
    label: r.name,
    gain: Number(r.gain),
    se: Number(r.se),
    floor: Number(r.floor),
    verdict: r.verdict === "reference" ? "tie" : r.verdict,
    better: "",
  }));

  // Diagram D: what each leak bought, in nats per hemicycle-year.
  const [vAmp, vClock, vRise] = [d4.ampBought, d4.budgetBought, d4.riseBought];
  const leaks: LeakBar[] = [
    { label: "best honest gain (my model)", week: 4, value: d4.myGain.value, text: d4.myGain.text, kind: "honest", note: `The paired gain of my Week 4 model over the Week 3 baseline, ± ${d4.mySe.text}, on ${devWings} wings. This is the size that an honest change can buy.` },
    { label: "clock from the all-data alignment", week: 4, value: vClock.value, text: vClock.text, kind: "leak", note: `The clock includes the held-out cycle. It buys ${vClock.text} ± ${d4.budgetSe.text}, approximately one standard error.` },
    { label: "amplitude fitted on the held-out events", week: 4, value: vAmp.value, text: vAmp.text, kind: "leak", note: `The amplitude comes from the scored events. It buys ${vAmp.text} ± ${d4.ampSe.text}, and it improves every wing.` },
    { label: "stopping at the scored wing's best epoch", week: 5, value: d5.leak.value, text: d5.leak.text, kind: "leak", note: "Taste profile. The value is a lower bound, because the best epoch is at the cap." },
    { label: "per-wing rise fitted on the scored wing", week: 4, value: vRise.value, text: vRise.text, kind: "leak", note: `A bound, not a model. It buys ${vRise.text} ± ${d4.riseSe.text}: three times the best honest gain.` },
    { label: "uniform longitude baseline", week: 7, value: 73.0, text: "73.0", kind: "leak", note: "Copied from the Week 7 report: 1.2236 nats per event × 59.7 events per wing-year. It is a mark score in a different unit, converted. Taste profile." },
    { label: "<= instead of < in the history sum", week: 6, value: leak6.leak, text: d6.leak.text, kind: "leak", note: `One character lets each event be its own parent. Taste profile. The leak is ${d6.timesWeek4.text} the worst Week 4 violation.` },
    { label: "one clock for every fold (Week 8)", week: 8, value: Number(W8.leak), text: W8.leak, kind: "leak", note: `Week 8, Task 97: the alignment fitted on all development wings, reused in every fold. It buys ${W8.leak} ± ${W8.leakSe}. Taste profile, 2 wings: 19N carries it (${W8.leak19}).` },
  ];

  // Diagram E: Week 3, Task 29. One model fitted on each mesh, scored on its own mesh and on a fine reference.
  const meshRows = m3.coarse_mesh_diagnostics.map((r) => {
    const [a2, b2] = r.mesh.split("x").map((t) => Number(t.trim()));
    return { mesh: `${a2} × ${b2}`, nodes: a2 * b2, flattery: r.per_hc_year };
  });

  return {
    road: [
      {
        title: "Week 1 · Is emergence memoryless?",
        purpose: <>Find if sunspot emergence is consistent with a memoryless (<T k="poisson">Poisson</T>) process, and at which timescales.</>,
        method: (
          <>
            Make one event for each <T k="sunspot">sunspot group</T>: its first observation. Count the events in windows from 1 day to {lastDelta} days. Calculate the{" "}
            <T k="fano">Fano factor</T> F: the variance of the counts divided by their mean. Compare F with two <T k="nullModel">null models</T> that have the same slow rate.
            Tasks 1 to 9.
          </>
        ),
        result: [
          <>
            The table has {m1.events.toLocaleString("en-US")} groups in {m1.hemicycles} <T k="hemicycle">hemicycles</T>. F is {d1.f1N.text} at 1 day and {d1.fLastN.text} at{" "}
            {lastDelta} days (north). A changing rate alone can make F this large.
          </>,
          <>
            At 1 day, the Sun varies {d1.exMin.text}% to {d1.exMax.text}% more than both nulls. Shared recorded times can cause this excess. Thus, the counts are consistent with a
            changing-rate Poisson process. They do not prove it.
          </>,
          <>
            The 1.0 model gives {m1.legacy_impossible_events} events zero density. Thus, its full <T k="nll">NLL</T> is infinite. <WeekLink n={1} />
          </>,
        ],
      },
      {
        title: "Week 2 · Fit the rate in time, one wing at a time",
        purpose: <>Write the likelihood that every later model uses, and test it on data with a known answer.</>,
        method: (
          <>
            Fit a gamma-shaped rate to each wing with the <T k="loglik">point-process log-likelihood</T>, including its integral term. Use <T k="thinning">thinning</T> to make
            artificial wings and fit them again. Check the fit with <T k="rescaling">time rescaling</T> and the <T k="ks">KS distance</T>. Tasks 10 to 19.
          </>
        ),
        result: [
          <>
            The gamma rate gives {d2.nllGamma.text} nats per <T k="hemicycleYear">hemicycle-year</T>, against {d2.nllConstant.text} for a constant rate. The gain is{" "}
            {d2.nllGain.text}. These are <T k="inSample">in-sample</T> fits, not held-out scores.
          </>,
          <>
            The median KS distance is {d2.ksJitter.text} with day <T k="jitter">jitter</T>, and {d2.ksTies.text} when the ties stay. Thus, the tie policy changes the KS result. Every
            later KS value uses jitter. <WeekLink n={2} />
          </>,
        ],
      },
      {
        title: "Week 3 · Add latitude: the latent belt and the first LOCO score",
        purpose: <>Explain the butterfly with a physical picture, and give it the first score on cycles that the fit did not see.</>,
        method: (
          <>
            A <T k="latentBelt">latent belt</T> B drifts toward the equator. A fixed <T k="emission">emission</T> rule turns B into the rate Λ. Fit on the nine development
            cycles. Score by <T k="loco">LOCO</T>: each fold fits on eight cycles and scores the ninth. The clock is fitted again inside each fold. Tasks 20 to 31.
          </>
        ),
        result: [
          <>
            The constant-width belt gives a held-out NLL of {d3.locoMean.text}. A width that grows with amplitude gives {d3.ampHeld.text}: a mean gain of {d3.ampGain.text} (SE{" "}
            {d3.ampSe.text}), better on {amp3.wings} wings.
          </>,
          <>
            A coarse mesh raises the score by {d3.coarseMesh.text}, with no change to the model. Thus, the mesh is part of the ruler. Peak amplitudes are {d3.ampMin.text} to{" "}
            {d3.ampMax.text} times critical. Thus, the threshold has almost no effect in this catalog. <WeekLink n={3} />
          </>,
        ],
      },
      {
        title: "Week 4 · Scoreboard 1: the best classical model",
        purpose: <>Find the classical model that best predicts a cycle that it has never seen.</>,
        method: (
          <>
            Change one <T k="knob">knob</T> at a time from the Week 3 model. Score {d4.variants.text} by LOCO with one{" "}
            <T k="fingerprint">protocol fingerprint</T> ({d4.digest.text}). Combine the knobs that win. Then measure three protocol violations, and generate held-out cycle 19.
            Tasks 32 to 43.
          </>
        ),
        result: [
          <>
            My model ({variantLabel(m4.submission.variant)}) gives {d4.myNll.text}, against {d4.baseNll.text} for the Week 3 baseline. The{" "}
            <T k="paired">paired</T> gain is {d4.myGain.text} ± {d4.mySe.text}, better on {d4.myBetter.text} wings. The KS median is {d4.myKs.text}.
          </>,
          <>
            The <T k="bound">bound</T> "per-wing rise fitted on the scored wing" buys {d4.riseBought.text}: three times the best honest gain. On held-out cycle 19, the
            synthetic wing keeps groups to s ≈ +8–9 yr. The real wing stops near s ≈ +5.5 yr. <WeekLink n={4} />
          </>,
        ],
      },
      {
        title: "Week 5 · Neural fields against the champion",
        purpose: <>Find if a more flexible belt predicts emergence better than the Week 4 <T k="champion">champion</T>.</>,
        method: (
          <>
            Replace the belt formula with a <T k="neuralField">neural field</T>. Keep the same likelihood and the same emission. Test three kinds of{" "}
            <T k="conditioning">conditioning</T>: none, concat and <T k="film">FiLM</T>. This run uses the <T k="taste">taste profile</T>: 4 northern wings and 2 scored folds
            (cycles 18 and 19). Tasks 44 to 55.
          </>
        ),
        result: [
          <>
            The champion gives {d5.champNll.text}. The best neural variant (concat, seed 42) gives {d5.concatNll.text}: {d5.concatGap.text} ± {d5.concatGapSe.text} behind. Over three
            seeds, concat is better than the champion on {d5.concatWins.text} wing-seed pairs.
          </>,
          <>
            Wing 19N is an <T k="extrapolation">extrapolation</T>: its log A is {d5.zFar.text} standard deviations from the training wings. The stopping leak buys {d5.leak.text}{" "}
            nats, as a lower bound. <WeekLink n={5} />
          </>,
        ],
      },
      {
        title: "Week 6 · Does emergence have memory?",
        purpose: <>Find if knowing recent emergences improves the held-out likelihood.</>,
        method: (
          <>
            Add a <T k="historyTerm">history term</T> with eight channels to two bases: the champion and the FiLM field. Read the result in three ways: the arrow of time, the two
            bases, and the plain held-out ablation. Taste profile, 2 scored wings. Tasks 56 to 67.
          </>
        ),
        result: [
          <>
            On the champion, the short arm gains {d6.shortGain.text}. This is inside its <T k="floor">floor</T> of {d6.shortFloor.text}: no detection. The bank arm gives{" "}
            {d6.bankGain.text}: history made the held-out score worse, with a <T k="branching">branching ratio</T> of {d6.bankN.text} against a cap of {d6.cap.text}.
          </>,
          <>
            One character (<code>&lt;=</code> instead of <code>&lt;</code>) buys {d6.leak.text} nats per hemicycle-year. Thus, a leak can be much larger than any real effect.{" "}
            <WeekLink n={6} />
          </>,
        ],
      },
      {
        title: "Week 7 · Longitude as a mark",
        purpose: <>Find what longitude adds to the model, and how much of it comes from the telescope and not from the Sun.</>,
        method: (
          <>
            Add longitude as a mark on top of the ground process. Score the mark in nats per event against a baseline that knows only the viewing window. The ground scores of
            Weeks 4–6 do not change. Taste profile, 2 held-out wings (18N and 19N). Tasks 68 to 87.
          </>
        ),
        result: [
          <>
            The viewing window alone is worth +1.2236 nats per event. A model of active <T k="nest">nests</T> adds +0.0189 ± 0.0029. Thus, the instrument is worth 65 times the
            Sun.
          </>,
          <>
            The fraction of nested groups is a bracket, 0.084 to 0.165. One active longitude does not transfer to a new cycle: −0.0028 ± 0.0031. These numbers are copied from
            the Week 7 report. <WeekLink n={7} />
          </>,
        ],
      },
      {
        title: "Put the seven results on one road",
        purpose: <>See the path from Week 1 to Scoreboard 2, and see which numbers can go on one board.</>,
        method: (
          <>
            Take the headline result of each week. Keep each number in its own unit and with its own profile. A score from one fingerprint cannot go on a board with a score from
            another fingerprint.
          </>
        ),
        diagram: {
          title: "Diagram A · The eight weeks as one road",
          caption: "Real headline numbers for Weeks 1–8. Week 8 is the development board; its reveal has no result yet. Select a circle.",
          node: <RoadMap weeks={road} />,
          read: (
            <>
              <p>Each circle is one week. The solid line now reaches Week 8: its development board is done on the taste profile. Its reveal on the withheld cycles is not.</p>
              <p>The row under the circles gives the main number of each week. The numbers use different units and different profiles. Thus, do not compare them with each other.</p>
            </>
          ),
        },
        result: [
          <>
            Only Week 4 has a full board: {devWings} wings and one fingerprint. Weeks 5–7 use the taste profile with 2 scored wings. Thus, their scores cannot go on the Week 4 board.
          </>,
          <>
            Scoreboard 2 scores every model again with one protocol. Week 8 did this for 17 rows on one fingerprint, on the taste profile. The reveal on the withheld cycles
            is still to come, so no week can yet say which model is best overall.
          </>,
        ],
      },
    ],
    menu: [
      {
        title: "Fix one baseline, one loss and one score",
        purpose: (
          <>
            Make every Scoreboard 2 variant comparable. Classical, neural and <T k="hybridModel">hybrid</T> models must use the same loss and the same score.
          </>
        ),
        method: (
          <>
            Every model gives a rate Λ(λ, s). Only the parameterisation changes. Score each held-out wing with the same likelihood as Phase A. Divide by the length of the window.
            Then compare each variant with the baseline, wing by wing. The <T k="experimentMenu">experiment menu</T> lists the knobs. Each variant changes one knob and asks one question.
          </>
        ),
        math: {
          terms: [
            ["λᵢ, sᵢ", <>Latitude and <T k="s">clock time</T> of event i in one wing.</>],
            ["Λ(λ, s)", <>The model rate, in groups per degree per year.</>],
            ["∫∫ Λ dλ ds", <>The expected number of events in the window: |latitude| 0 to 60°, s from −6 to +11 years.</>],
            ["T", <>The length of the window in years (17).</>],
            ["NLL_w", <>The score of wing w, in nats per hemicycle-year. Lower is better.</>],
            ["Δ", <>The paired difference against the baseline, averaged over the held-out wings. Negative is better.</>],
          ],
          lines: [
            <>log L_w = Σᵢ log Λ(λᵢ, sᵢ) − ∫∫ Λ(λ, s) dλ ds</>,
            <>NLL_w = −log L_w / T</>,
            <>Δ = mean over w of [ NLL_w(variant) − NLL_w(baseline) ]</>,
          ],
        },
        diagram: {
          title: "Diagram C · The experiment menu and the real Week 8 board",
          caption: "The 16 one-knob variants of Week 8 against the neural reference, the knobs as a menu, and the Week 4 board for comparison.",
          node: <MenuDiagram knobs={knobs} week4={week4Bars} week8={week8Bars} />,
          read: (
            <>
              <p>
                In the Week 8 view, each bar is one variant. A bar to the right is better than the reference. The grey band is the row's own <T k="floor">floor</T>: a bar that ends
                inside it is a tie. Green is better, red is worse.
              </p>
              <p>In the menu view, each line goes from the baseline to one knob. Select a knob to see its question, the earlier evidence and the Week 8 result. The dashed line is mesh resolution: a knob for the first time in Phase B.</p>
              <p>
                In the Week 4 view, each bar is one real one-knob <T k="ablation">ablation</T>. A bar to the right is better than the baseline. The black line is one standard error.
                A bar whose line does not cross zero is a win by the <T k="seRule">standard-error rule</T>.
              </p>
            </>
          ),
        },
        fig: {
          src: asset(8, "fig9_board.png"),
          title: "Figure 9 · The development leaderboard, each row against its own floor",
          caption: "",
          alt: "Three panels: a bar per variant with its floor, the longitude mark column identical on every row, and the gains grouped by the stage that moved",
          wide: true,
          read: (
            <>
              <p>Panel (a) is the board. Each bar is one variant against the reference. The black bar across it is ± its floor. Green is better, red is worse, grey is a tie.</p>
              <p>
                Panel (b) is the longitude mark, in nats per event. It is the same on every row ({W8.mark}), because no knob here touches longitude. Panel (c) groups the gains by
                the stage that moved.
              </p>
            </>
          ),
        },
        task: 95,
        result: [
          <>
            The reference is Week 6's neural arm: FiLM, the history bank, 16 × 3 on the taste profile. Run through the new runner, it reproduces Week 6's row to every printed
            digit: {W8.refHeld}.
          </>,
          <>
            Of 16 one-knob variants, {W8.clears} clear their own floor: the hybrid is better, and 7 are worse. With 2 scored wings, a verdict means that both wings moved the same
            way. Thus, every verdict is a two-point result.
          </>,
        ],
      },
      {
        title: "Conditioning groups",
        purpose: <>Find which numbers about a wing help the model predict it.</>,
        method: (
          <>
            A <T k="conditioningGroup">conditioning group</T> is the set of numbers that the model gets about a wing. Candidates in the course plan: the amplitude, the hemisphere and
            the opposite hemisphere. Each number must come from training data or from the wing's own <T k="areaRecord">area record</T>, never from its events. Week 8 tests four
            rows: nothing, log A, log A and the hemisphere (the reference), and those two plus the previous cycle's amplitude in the same hemisphere. The opposite hemisphere
            stays out by design.
          </>
        ),
        fig: {
          src: asset(8, "fig3_conditioning.png"),
          title: "Figure 3 · What a held-out wing may be told about itself, and when it could know it",
          caption: "",
          alt: "Left: the wings in the plane of this cycle's amplitude against the previous cycle's amplitude. Right: the area record of wing 19N on its own clock",
          wide: true,
          read: (
            <>
              <p>Panel (a) places each wing by its own amplitude and the previous cycle's amplitude. {W8.prevWings} development wings have a previous cycle.</p>
              <p>
                Panel (b) is the key. The amplitude of 19N peaks at {W8.peakS}, but its groups start near s = −5. Thus, the amplitude is not on the record before the wing starts.
                Only the previous cycle's amplitude is.
              </p>
            </>
          ),
        },
        task: 88,
        result: [
          <>
            Removing the amplitude costs 13.65 nats per hemicycle-year on both wings. Thus, the amplitude carries real information. log A alone ties log A with the hemisphere
            (+0.14). On the taste profile this must happen: every fitted wing is northern, so the hemisphere is a constant.
          </>,
          <>
            Adding the previous cycle's amplitude costs 16.50. With 3 training wings, a third input is an extrapolation risk. Thus, this is not evidence against memory from one
            cycle to the next.
          </>,
        ],
      },
      {
        title: "Conditioning mechanism",
        purpose: <>Find if the way the numbers enter the network changes the score.</>,
        method: (
          <>
            Compare concat, <T k="film">FiLM</T>, and a control: FiLM with its scale fixed at zero (bias), so that only the shift is left. In Week 5 (taste), concat was the best
            neural variant at every seed.
          </>
        ),
        math: {
          terms: [
            ["z", <>The conditioning numbers of the wing, for example its standardised log A and its hemisphere.</>],
            ["f", <>The network. It returns log B at the point (λ, s).</>],
            ["h", <>The output of one hidden layer.</>],
            ["γ(z), β(z)", <>A scale and a shift made from z. At the start, γ = 1 and β = 0.</>],
          ],
          lines: [<>concat:  log B(λ, s) = f(λ, s, z)</>, <>FiLM:    h ← γ(z) · h + β(z)   (in every layer)</>, <>bias:    h ← h + β(z)   (the control)</>],
        },
        fig: {
          src: asset(8, "fig4_encodings.png"),
          title: "Figure 4 · What the first layer is given, and what the conditioning does with it",
          caption: "",
          alt: "Four panels: the features of the three encodings along latitude, and the ridge of the field for each wing, coloured by amplitude",
          wide: true,
          read: (
            <>
              <p>Panels (a) to (c) show the inputs of the three encodings along latitude. The raw coordinates are the first two features of all three.</p>
              <p>Panel (d) draws the ridge of B for each wing. Stronger wings (yellow) put their ridge slightly closer to the equator early in the wing.</p>
            </>
          ),
        },
        task: 89,
        result: [
          <>Bias ties FiLM (−0.19 ± 0.12). Thus, the multiplicative half of FiLM does nothing that this board can detect.</>,
          <>
            Concat loses 34.96 on both wings. This reverses the Week 5 taste result, but under a different budget (45 epochs with the history bank, against 135 without). Thus,
            it is not a contradiction.
          </>,
        ],
      },
      {
        title: "History features",
        purpose: <>Find if recent emergences improve the held-out score when the protocol is full.</>,
        method: (
          <>
            Add the Week 6 <T k="historyTerm">history term</T> to the base. Each past event in the same wing adds a bump that fades with time and with distance in latitude. Only
            strictly earlier events count. Compare each history arm with the same base without history.
          </>
        ),
        math: {
          terms: [
            ["Λ_base", <>The rate of the base model, without history.</>],
            ["c", <>One <T k="channel">channel</T>: a time scale and a latitude scale.</>],
            ["ν_c", <>The weight of channel c. ν_c ≥ 0.</>],
            ["k_c, g_c", <>The time kernel and the latitude kernel of channel c. Each integrates to 1.</>],
            ["n", <>The <T k="branching">branching ratio</T>: the mean number of direct offspring per event.</>],
          ],
          lines: [<>Λ(λ, s) = Λ_base(λ, s) + Σ_c ν_c Σ_(j: sⱼ &lt; s) w_j · k_c(s − sⱼ) · g_c(λ − λⱼ)</>, <>additive: w_j = 1     saturating: w_j = 1 / (1 + crowding_j / ν_sat)</>, <>n = Σ_c ν_c</>],
        },
        fig: {
          src: asset(8, "fig6_pooling.png"),
          title: "Figure 6 · Parents that add up, and the alternative where a busy patch saturates",
          caption: "",
          alt: "Left: parent weight against crowding for the two rules, over the crowding histogram. Right: the parent weights of wing 19N on the butterfly",
          wide: true,
          read: (
            <>
              <p>Panel (a): the additive rule gives every parent weight 1. The saturating rule gives less weight to a parent whose own past was crowded. The grey histogram is the crowding that the data has.</p>
              <p>Panel (b): under the saturating rule, the parents in the middle of the busy wing count for about half. The mean weight is {W8.meanWeight}.</p>
            </>
          ),
        },
        task: 91,
        result: [
          <>
            Removing history costs 3.15 on both wings, and the two short channels alone cost 1.48. But in 45 epochs the neural history weights never leave their starting value.
            Thus, these rows compare a small fixed history term with none. They show an under-fitted base, not triggering.
          </>,
          <>The saturating rule against the additive one: −0.45 ± 0.36, inside the floor. The data cannot choose between the two pictures on the taste profile.</>,
        ],
      },
      {
        title: "Coordinate encoding",
        purpose: <>Find if a different input encoding lets the network make the belt shape more easily.</>,
        method: (
          <>
            The <T k="coordEncoding">coordinate encoding</T> sets how latitude and s go into the network. Week 5 used the raw numbers (2 features). Fourier features add the sine and
            cosine of 4 multiples of each coordinate (18 features), or of latitude only (10 features), because the belt is narrow in latitude and broad in time.
          </>
        ),
        task: 89,
        result: [
          <>
            Both Fourier encodings lose or tie: −6.99 for both coordinates and −17.60 for latitude only, each inside a wide floor. Thus, the belt is not limited by smooth raw
            coordinates at this budget. More inputs cost more than they give.
          </>,
        ],
      },
      {
        title: "Capacity",
        purpose: <>Find if the network is too small or too large for the training wings.</>,
        method: (
          <>
            Change the <T k="modelCapacity">capacity</T>: the number of layers and the width of each layer. Capacity is a path, not a grid: from the reference (16 × 3 on the
            taste profile), one point narrower and shallower (8 × 2), one wider (32 × 3) and one deeper (16 × 4). A grid would be a joint search, and its best point would not
            belong to either coordinate.
          </>
        ),
        fig: {
          src: asset(8, "fig7_catalog.png"),
          title: "Figure 7 · The whole menu, and the capacity path",
          caption: "",
          alt: "Left: every stage and its values, with the reference ringed. Right: fitted weights against network width for the four capacity points",
          wide: true,
          read: (
            <>
              <p>Panel (a) lists every stage. The ringed value is the reference. Red values are controls, expected to lose. Orange is my own knob. Emission is closed: it is the gauge.</p>
              <p>Panel (b): the number of weights grows with about the square of the width.</p>
            </>
          ),
        },
        task: 92,
        result: [
          <>The 8 × 2 network loses 7.00 on both wings. The wider and the deeper networks tie (−0.71 and +0.42). Thus, below 16 × 3 the network is short of capacity; above it, it is short of signal.</>,
        ],
      },
      {
        title: "My own knob: start without the warm start",
        purpose: <>Add one knob that the catalogue does not have, and write down its expected sign before it is scored.</>,
        method: (
          <>
            Every neural fit first copies the fold's Week 3 belt (the warm start), then trains on the likelihood. The new value, <code>init = cold</code>, skips the copy, so the
            field starts nearly flat. Everything else stays the same. Before scoring, I predicted: worse, by several nats per hemicycle-year.
          </>
        ),
        task: 92,
        result: [
          <>
            It is worse by {W8.myKnobGain.replace("−", "")} on both wings. The sign was right; the size was badly wrong. In {W8.budget} steps at a small learning rate, a flat field
            cannot grow the belt.
          </>,
        ],
      },
      {
        title: "Hybrid: a neural correction on the Week 4 model",
        purpose: <>Find if a small network can improve the best classical model where the data needs a change.</>,
        method: (
          <>
            Start from the Week 4 model, frozen. Multiply its belt by a neural correction that is exactly 1 at the start, so the first step gives the Week 4 model again. The
            correction acts on B, so the emission and the <T k="gauge">gauge</T> do not change. There is no warm start: it would teach the correction the Week 3 belt instead of 1.
          </>
        ),
        math: {
          terms: [
            ["B_W4(λ, s)", <>The belt of the Week 4 model.</>],
            ["δ_θ(λ, s)", <>A small network with weights θ. Its output is 0 at the start.</>],
            ["B_crit, c", <>The fixed emission: B_crit = 1, α = 1, one global c.</>],
          ],
          lines: [<>B(λ, s) = B_W4(λ, s) · exp(δ_θ(λ, s))</>, <>Λ(λ, s) = c · softplus(B − B_crit)</>],
        },
        fig: {
          src: asset(8, "fig5_hybrid.png"),
          title: "Figure 5 · The three bases, and where the network thinks the physics is wrong",
          caption: "",
          alt: "Three panels for wing 19N: the champion's belt, the neural field, and the hybrid's correction in red and blue",
          wide: true,
          read: (
            <>
              <p>Panels (a) and (b) show the belt B of the champion and of the free network for wing 19N.</p>
              <p>
                Panel (c) is the hybrid's correction, fitted in sample. Red adds field, blue removes it. It is small: at most about {W8.correctionMax} in ln B, so about 20%. Thus,
                the correction adjusts the belt and does not learn it again.
              </p>
            </>
          ),
        },
        task: 90,
        result: [
          <>
            At step 0 the hybrid is the champion: its first in-sample epoch is {W8.hybridEpoch0} against the champion's {W8.champInSample}. The gap is the history term at its
            starting value.
          </>,
          <>
            Held out, the hybrid gives {W8_BOARD[1].held}: {W8_BOARD[1].gain} better than the free network, on both wings. Against the parametric champion it is a tie (
            {W8.hybVsPar}).
          </>,
          <>
            The parametric row is a fit against the bound. Its history term is at the cap (n = {W8.parN}), and its base carries only {W8.parBaseShare} of the expected count. The
            hybrid's base carries {W8.hybBaseShare}. Thus, the hybrid is the honest best model on this board.
          </>,
        ],
      },
    ],
    scoring: [
      {
        title: "Mesh resolution as a knob, with a stability check",
        purpose: <>Let a variant change the quadrature mesh, but stop a coarse mesh from buying a better score.</>,
        method: (
          <>
            In Scoreboard 1, the mesh was fixed at 201 × 241 for every model. In Scoreboard 2, the mesh becomes a <T k="meshKnob">knob</T>. A coarse mesh can miss narrow peaks
            of the rate between its nodes. Then the integral term is too small and the score looks better. The check: fit each model once, then score it on the frozen mesh and on
            meshes 2 and 4 times finer. Nothing is fitted again. The longitude mark's circular mesh gets the same check at 360, 720 and 1440 nodes.
          </>
        ),
        math: {
          terms: [
            ["wᵢⱼ", <>The trapezoid weight of node (sᵢ, λⱼ) on the mesh.</>],
            ["NLL_mesh, NLL_fine", <>The score of the same fitted model on the chosen mesh and on a fine reference mesh.</>],
            ["Δ_mesh", <>The difference between the two. It must be small against the gains on the board.</>],
          ],
          lines: [<>∫∫ Λ dλ ds ≈ Σᵢ Σⱼ wᵢⱼ Λ(λⱼ, sᵢ)</>, <>Δ_mesh = | NLL_mesh − NLL_fine |</>],
        },
        diagram: {
          title: "Diagram E · How a coarse mesh flatters the score",
          caption: "Week 3, Task 29: one model fitted on each mesh, then scored on its own mesh and on a fine reference mesh.",
          node: <MeshDiagram rows={meshRows} refs={[{ label: "Week 4 best gain", value: d4.myGain.value, text: d4.myGain.text }, { label: "Week 6 short arm", value: m6.board.find((b) => b.base === "champion" && b.arm === "short")?.delta ?? 0, text: d6.shortGain.text }]} />,
          read: (
            <>
              <p>Each bar is one mesh, from coarse to fine. The height is the score that the mesh gives for free, in nats per hemicycle-year. The scale is logarithmic.</p>
              <p>The dashed lines are real gains from the boards. On the coarsest mesh, the free score is a large part of a small gain. Thus, a mesh choice can change a ranking.</p>
            </>
          ),
        },
        fig: {
          src: asset(8, "fig10_meshes.png"),
          title: "Figure 10 · Two meshes, checked: a score that moves with the ruler is measuring the ruler",
          caption: "",
          alt: "Left: the change in held-out score as the latitude–time mesh is refined, inside a grey floor band. Right: the aperture score and the quadrature mass against circular node count",
          wide: true,
          read: (
            <>
              <p>Panel (a): each line is one fitted model, scored on three meshes. The lines are flat to a thousandth of a nat. The grey band is the floor, thousands of times larger.</p>
              <p>Panel (b): on the circle, the score moves a little with the node count, but the mass (the dotted lines, right axis) stays at 1 to within 10⁻¹⁰.</p>
            </>
          ),
        },
        task: 96,
        result: [
          <>
            From the frozen mesh to the finest, the four candidates move by {W8.swingRef} to {W8.swingPar} nats per hemicycle-year. The median floor is {W8.medianFloor}. Thus, the
            mesh is not a leak for any of them. The coarse mesh flatters every model a little, and the sharp-edged champion most.
          </>,
          <>
            On the circle, the mass stays within {W8.massErr} of 1, and within {W8.floorMassErr} even for the 1° floor kernel at 1° spacing. The score moves instead ({W8.circ360}{" "}
            at 360 nodes, {W8.circ1440} at 1440). This contradicts the notebook's expectation: the read at the nearest node breaks first, not the mass.
          </>,
        ],
      },
      {
        title: "Score each variant by LOCO, with two metrics",
        purpose: <>Rank the variants on the development cycles only, and see when the two metrics disagree.</>,
        method: (
          <>
            Use <T k="loco">LOCO</T> by cycle number, never by random row. Fit the clock, the scaler and every other data-derived number again inside each fold. Report the held-out NLL
            and the time-rescaling KS distance against Exp(1) side by side. Never average them.
          </>
        ),
        math: {
          terms: [
            ["Λ(s)", <>The rate integrated over latitude, in groups per year.</>],
            ["τᵢ", <>The expected number of events between event i − 1 and event i.</>],
            ["F_emp, F_Exp(1)", <>The cumulative distribution of the τᵢ, and that of an exponential with mean 1.</>],
          ],
          lines: [<>τᵢ = ∫ from sᵢ₋₁ to sᵢ of Λ(s) ds</>, <>if the model is correct:  τᵢ ~ Exp(1)</>, <>KS = max | F_emp(τ) − F_Exp(1)(τ) |</>],
        },
        fig: {
          src: asset(8, "fig2_panel.png"),
          title: "Figure 2 · The inherited diagnostic panel, on the carried champion with history",
          caption: "",
          alt: "Three panels: a rescaled-gap QQ curve per held-out wing, a residual map in standard deviations, and forward and backward pair counts that are equal",
          wide: true,
          read: (
            <>
              <p>Panel (a) is one time-rescaling curve per held-out wing. Panel (b) shows where the model is wrong, in standard deviations.</p>
              <p>Panel (c): forward and backward pair counts are equal by construction. Thus, a difference there would be an edge effect, never evidence.</p>
            </>
          ),
        },
        task: 93,
        result: [
          <>
            The two metrics agree at the top. The parametric row has the best KS ({W8_BOARD[2].ks}) and the hybrid the second best ({W8_BOARD[1].ks}), against {W8_BOARD[0].ks} for
            the reference.
          </>,
          <>The worst rows on likelihood are also the worst on KS: concat ({W8_BOARD[15].ks}) and the cold start ({W8_BOARD[16].ks}).</>,
        ],
      },
      {
        title: "One reveal on the withheld cycles",
        purpose: <>Test the final choice on data that no fit and no choice has used.</>,
        method: (
          <>
            Cycles {m3.withheld_cycles.join(", ")} stayed sealed from Week 2 to Week 8a. Choose the final models on the development folds only, and write them to disk. Then score them on the{" "}
            <T k="withheld">withheld cycles</T> one time. This is the <T k="singleReveal">single reveal</T>. After it, no model can change.
          </>
        ),
        diagram: {
          title: "Diagram B · Development folds and the single reveal",
          caption: "Real cycle numbers from the Week 3 and Week 5 metrics. The Week 8 view is the plan.",
          node: <RevealDiagram dev={m3.development_cycles} withheld={m3.withheld_cycles} tasteWings={m5.protocol_fingerprint.recipe.wings} tasteFolds={m5.protocol_fingerprint.recipe.folds} />,
          read: (
            <>
              <p>Each cell is one wing: one cycle in one hemisphere. Blue cells train the model. The gold cell is the held-out wing of the selected fold. Hatched cells are sealed.</p>
              <p>
                In Weeks 3–4, each of the nine folds scores two wings. The taste profile of Weeks 5–7 uses only four northern wings and scores two. In the planned reveal, the
                withheld wings turn orange: they are scored one time.
              </p>
            </>
          ),
        },
        fig: {
          src: asset(8, "fig13_candidates.png"),
          title: "Figure 13 · The candidates, frozen: this is all that the reveal may score",
          caption: "",
          alt: "Three intensity surfaces for held-out wing 18N, one per candidate, and the per-wing development scores of each candidate",
          wide: true,
          read: (
            <>
              <p>Each surface is one candidate's conditional rate for held-out wing 18N: the base plus the wing's own past. The title gives the base's share of the expected count.</p>
              <p>The parametric surface is streaks behind each past event: its base carries {W8.parBaseShare}. Panel (d) shows that the per-wing spread is wider than the gaps between candidates.</p>
            </>
          ),
        },
        task: 99,
        result: notRun(
          <>
            Three candidates are frozen, one per base: the hybrid ({W8_BOARD[1].held}), the 16 × 4 network ({W8_BOARD[3].held}) and the parametric champion ({W8_BOARD[2].held}),
            flagged because it presses the bound. The withheld cycles are still sealed.
          </>,
        ),
      },
      {
        title: "Anti-gaming task",
        purpose: <>Measure how much a broken protocol can buy, so that a real gain can be compared with it.</>,
        method: (
          <>
            The <T k="antiGaming">anti-gaming task</T> breaks the protocol on purpose and scores the result. Every scoreboard has one. Earlier weeks measured several{" "}
            <T k="leak">leaks</T>. Week 8 turns the third one into a knob: one clock fitted on all development wings and reused in every fold, so the held-out wing is aligned
            with a drift timescale that saw its own events.
          </>
        ),
        diagram: {
          title: "Diagram D · What a leak buys, against an honest gain",
          caption: "Real values from the Week 4 to 8 reports. The blue bar is an honest gain. The orange bars are leaks.",
          node: <LeakLadder rows={leaks} />,
          read: (
            <>
              <p>Each bar is the score that one change bought, in nats per hemicycle-year, on a logarithmic scale. Select a bar to see where the number comes from.</p>
              <p>Most leaks buy more than the best honest gain. Thus, a large gain is a reason to look for a leak first, before it is a reason to believe the model.</p>
            </>
          ),
        },
        fig: {
          src: asset(8, "fig11_leak.png"),
          title: "Figure 11 · The third leak, and the five measurements that give it a scale",
          caption: "",
          alt: "Left: nats bought against the clock shift in days for the two held-out wings. Right: the leak ladder on a log axis with this week's value",
          wide: true,
          read: (
            <>
              <p>Panel (a): wing 19N got a clock {W8.shift19} days different and bought {W8.leak19}. Wing 18N moved {W8.shift18} days and bought {W8.leak18}.</p>
              <p>Panel (b) places the leak on the ladder of earlier leaks. The hollow circle is the Week 7 search that found nothing: it shows the detector can say no.</p>
            </>
          ),
        },
        task: 97,
        result: [
          <>
            One clock for every fold buys {W8.leak} ± {W8.leakSe} nats per hemicycle-year. It clears its floor on both wings, but 19N carries it. The clocks move {W8.leakDays} days
            on average.
          </>,
          <>
            The notebook expected a leak orders of magnitude below Weeks 5 and 6. On the taste profile each fold trains on 3 wings, so its drift timescale is far from the global
            one, and the leak is about the size of the worst Week 4 violation.
          </>,
        ],
      },
      {
        title: "Physical-plausibility check: a synthetic butterfly",
        purpose: <>Find if the best model makes a Sun that looks like the real one.</>,
        method: (
          <>
            Generate both wings of held-out cycle 18 from the best model by sequential <T k="thinning">thinning</T>: the history term only decays between events, so the bound is
            exact. Draw the synthetic <T k="butterfly">butterfly diagram</T> next to the real one. Then draw 24 independent cycles and measure how far apart the two wings finish.
            This is the <T k="plausibilityCheck">physical-plausibility check</T>.
          </>
        ),
        math: {
          terms: [
            ["Λ_max", <>A rate that is larger than Λ everywhere in the window.</>],
            ["(λ*, s*)", <>A candidate event, drawn at the constant rate Λ_max.</>],
          ],
          lines: [<>keep (λ*, s*) with probability Λ(λ*, s*) / Λ_max</>],
        },
        fig: {
          src: asset(8, "fig12_generated.png"),
          title: "Figure 12 · The model run forwards, and the price of describing one wing at a time",
          caption: "",
          alt: "Left: the real cycle 18 as a two-sided butterfly. Middle: one generated cycle from the hybrid. Right: the north–south finish gap of 24 draws against the Sun's cycles",
          wide: true,
          read: (
            <>
              <p>Panels (a) and (b) show the Sun and one draw, in calendar years, north up. The dashed lines mark when each wing has emitted 95% of its groups.</p>
              <p>Panel (c): the purple histogram is the finish gap of 24 independent draws. Each orange line is one real development cycle.</p>
            </>
          ),
        },
        task: 98,
        result: [
          <>
            The hybrid generates {W8.gen18N} groups for 18N, against {W8.real18N} real, with the drift, the width, the rise and the collapse. The southern wing gives{" "}
            {W8.gen18S} against {W8.real18S}: no southern wing was fitted on the taste profile.
          </>,
          <>
            Independent draws finish {W8.gapModel} apart (median). The real wings of cycle 18 finish {W8.gapCycle18} apart, closer than any draw. But across the development cycles
            the Sun's own gap runs from {W8.gapSunRange}. Thus, the model misses the coupling for this cycle, partly through a biased southern wing.
          </>,
        ],
      },
    ],
  };
}

/* ── Page parts ─────────────────────────────────────────────────────────── */

function Stage({ id, all, starts }: { id: StageId; all: Record<StageId, Step[]>; starts: Record<StageId, number> }) {
  return (
    <div className="asteps">
      {all[id].map((s, i) => (
        <AnalysisStep key={s.title} s={s} n={starts[id] + i} />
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
            <span className="label">Week 8 · Phase B · AI · Scoreboard 2</span>
          </div>
          <h1 className="one-line">
            Scoreboard 2: <em>the final reveal</em>
          </h1>
          <p className="lede" style={{ marginTop: "1.2rem" }}>
            <strong>The question:</strong> which model (classical, neural, or hybrid) best predicts emergence on <T k="withheld">withheld cycles</T>?
          </p>
          <div className="w8-status" role="status">
            <span className="w8-status-k">Status</span>
            <div>
              <p>
                The first notebook (08a) is done on the taste profile: 16 one-knob variants, the resolution and leak checks, a synthetic cycle, and three frozen candidates.
              </p>
              <p>The reveal notebook (08b) is not released. Thus, this page has a development board and no winner on the withheld cycles.</p>
            </div>
          </div>
          <p>
            Scoreboard 2 compares the models of the whole program with one likelihood and one protocol. Then it scores the final models one time on the three cycles that stayed
            sealed. On the development board, the hybrid (the Week 4 belt times a small learned correction) is the best honest model.
          </p>
        </motion.div>
      </div>
    </section>
  );
}

function Concepts() {
  const cards: { t: string; b: ReactNode }[] = [
    {
      t: "One loss for every model",
      b: (
        <>
          Classical, neural and hybrid models all use the same <T k="loglik">point-process log-likelihood</T>. Only the way that the model makes the rate changes.
        </>
      ),
    },
    {
      t: "Score on cycles the fit did not see",
      b: (
        <>
          <T k="loco">LOCO</T> removes one whole cycle, fits on the others and scores the removed cycle. The clock comes from the data. Thus, each fold calculates it again.
        </>
      ),
    },
    {
      t: "One knob per variant",
      b: (
        <>
          Each variant changes one <T k="knob">knob</T> from a baseline and asks one question. Then the change in the score belongs to that knob.
        </>
      ),
    },
    {
      t: "One reveal only",
      b: (
        <>
          The withheld cycles are scored one time, at the end. This <T k="singleReveal">single reveal</T> is the only test that model selection has not seen.
        </>
      ),
    },
  ];
  return (
    <div className="takeaways">
      {cards.map((c, i) => (
        <Reveal key={c.t} delay={i * 0.06} className="panel">
          <h3 style={{ marginBottom: ".6rem" }}>
            <span className="idea-n" style={{ background: IDEA_ACCENT[i] }}>
              {i + 1}
            </span>
            {c.t}
          </h3>
          <p style={{ marginBottom: 0 }}>{c.b}</p>
        </Reveal>
      ))}
    </div>
  );
}

function qaGroups(a: All): QaGroup[] {
  const { d3, d4, d5, d6 } = a;
  return [
    {
      title: "The final comparison",
      items: [
        [
          "Which model will win Scoreboard 2?",
          <>
            <p>
              We do not know yet. On the development board, the hybrid leads ({W8_BOARD[1].held}) and the parametric champion is close ({W8_BOARD[2].held}). Paired, the two are a tie
              ({W8.hybVsPar}). The reveal must decide, and it is not released.
            </p>
            <p>
              The champion's number is weaker than it looks: its history term is at the cap and supplies most of its rate. Thus, if the two stay close on the withheld cycles, the
              hybrid is the model to trust.
            </p>
          </>,
        ],
        [
          "Can the scores of Weeks 4, 5 and 6 go on one board?",
          <>
            <p>
              No. Each board has its own <T k="fingerprint">protocol fingerprint</T>: {d4.digest.text} for Week 4, {d5.digest.text} for Week 5 and {d6.digest.text} for Week 6. Week 4
              scores 18 wings. Weeks 5 and 6 score 2 wings on the <T k="taste">taste profile</T>.
            </p>
            <p>Thus, Scoreboard 2 scores every model again under one fingerprint. Week 8 put 17 rows on one board, still on the taste profile.</p>
          </>,
        ],
        [
          "Why is there only one reveal?",
          <>
            <p>
              Model selection makes a margin look too large. In Week 4, my model was chosen from {d4.variants.text} on the same nine folds that scored it. Thus, its margin is too
              optimistic.
            </p>
            <p>Each look at the withheld cycles would make them development data. Then no clean test would remain.</p>
          </>,
        ],
        [
          "Does a hybrid model start with an advantage?",
          <>
            <p>
              Yes, by construction: at step 0 it is the champion exactly. Week 8 measured what the correction adds: it beats the free network by {W8_BOARD[1].gain} and ties the
              champion. Its correction is small, at most about 20% of B.
            </p>
            <p>The risk is that a correction free enough to fix the belt could learn it again. Figure 5 shows that it did not.</p>
          </>,
        ],
      ],
    },
    {
      title: "Scoring and integrity",
      items: [
        [
          "Why can a change of mesh change the winner?",
          <>
            <p>
              The integral term charges the model for rate everywhere. A coarse mesh can miss narrow peaks. Then the charge is too small and the score looks better. In Week 3, a
              coarse mesh moved the score by {d3.coarseMesh.text} with no change to the model.
            </p>
            <p>
              In Week 6, a mesh error of {d6.meshNats.text} was large against a gain of {d6.shortGain.text}. In Week 8, the four candidates moved by at most {W8.swingPar} between
              meshes. Thus, on this board the mesh did not change the winner.
            </p>
          </>,
        ],
        [
          "What if the likelihood and the KS distance disagree?",
          <>
            <p>
              Report both. The README calls the disagreement a finding, not noise. In Week 6, the bank arm had the best KS median ({d6.bankKs.text}), but its held-out NLL was worse. A
              60-day running rate matches the time marginal well. KS does not see latitude.
            </p>
          </>,
        ],
        [
          "What must the anti-gaming task show?",
          <>
            <p>
              The size of a leak against the size of an honest gain. In Week 4, the best honest gain was {d4.myGain.text}. The per-wing rise bound bought {d4.riseBought.text}. In Week
              6, one character bought {d6.leak.text}.
            </p>
            <p>Week 8 added the third leak: one clock for every fold buys {W8.leak}. Thus, a large gain is a reason to look for a leak first.</p>
          </>,
        ],
        [
          "What did the plausibility check find?",
          <>
            <p>
              The count, the latitude centroid, the latitude spread and the time when emergence stops. Earlier models failed in specific ways. The Week 4 model kept emerging to s ≈ +8–9
              yr on cycle 19. The Week 6 history model put cycle 18 at {d6.genCentroidShort.text}°.
            </p>
            <p>
              Week 8: the hybrid generates a believable northern wing ({W8.gen18N} groups against {W8.real18N}). But two wings drawn independently finish {W8.gapModel} apart, while
              the real wings of cycle 18 finish {W8.gapCycle18} apart. A model of one wing at a time cannot couple them.
            </p>
          </>,
        ],
      ],
    },
    {
      title: "What the best model can say about the Sun",
      items: [
        [
          "What do the earlier models already say about the Sun?",
          <>
            <p>
              From Week 4: the emerging band is wider in stronger cycles. The fitted width is {d4.width0.text}° · (a/a_ref)^{d4.widthExp.text}. The time profile is lopsided: 1.45 yr on
              the early side and 2.89 yr on the late side. The belt has heavier tails in latitude than a Gaussian.
            </p>
            <p>
              From Week 5: the trained network learned a timing slope of {d5.slopeTrained.text} yr per unit log A. Stronger wings peak earlier. This is the sign of the{" "}
              <T k="waldmeier">Waldmeier effect</T>, but the size is not reliable at this depth.
            </p>
          </>,
        ],
        [
          "Can Scoreboard 2 decide between a shared cause and triggering?",
          <>
            <p>
              Probably not. Week 6 found no detection of memory that survives scrutiny. It also showed why the design cannot separate a <T k="sharedCause">shared cause</T> from{" "}
              <T k="triggering">triggering</T>: second-order statistics are the same for both, and longitude is deferred.
            </p>
            <p>Week 7 showed that the viewing window is worth 65 times the signal from the Sun. Thus, longitude cannot settle the question on this catalog either.</p>
          </>,
        ],
        [
          "Will the final model forecast the next cycle?",
          <>
            <p>
              No. The score is conditional. Each held-out wing gives its own clock and its own area-record amplitude. Thus, the model predicts the shape of a wing, given its clock and
              its amplitude. It does not predict when a cycle starts or how large it will be.
            </p>
          </>,
        ],
      ],
    },
  ];
}

export function Week8() {
  const state = useAll();
  if (state.status === "loading") return <div className="wrap loading">Loading the results of Weeks 1–7…</div>;
  if (state.status === "error")
    return (
      <div className="wrap loading">
        Could not load the earlier results ({state.message}). Run <code>npm run extract</code> in site/.
      </div>
    );

  const a = state.all;
  const { m1, m3 } = a;
  const A = stages(a);
  const starts = stageStarts(STAGE_ORDER, A);

  return (
    <>
      <Header />

      <section style={{ paddingTop: "1rem", paddingBottom: "2rem" }}>
        <div className="wrap">
          <Reveal>
            <div className="stats">
              <Stat value={m1.events} format={(v) => Math.round(v).toLocaleString("en-US")} label="Sunspot groups in the Week 1 event table" />
              <Stat value={m3.development_cycles.length * 2} format={(v) => String(Math.round(v))} label="Development wings for the LOCO folds" />
              <Stat value={m3.withheld_cycles.length} format={(v) => String(Math.round(v))} label={`Withheld cycles, still sealed (${m3.withheld_cycles.join(", ")})`} />
              <Stat value={Number(W8_BOARD[1].gain)} format={(v) => `+${v.toFixed(2)}`} label="Hybrid gain over the neural reference, Week 8 (nats per hemicycle-year, taste)" hot />
              <Stat value={W8_BOARD.length - 1} format={(v) => String(Math.round(v))} label="One-knob variants on the Week 8 development board" />
            </div>
          </Reveal>
        </div>
      </section>

      <SectionRail steps={RAIL} />

      <section id="ideas">
        <div className="wrap">
          <Reveal className="section-head">
            <span className="label">Key concepts</span>
            <h2>Four rules for the final board</h2>
            <p className="lede">Scoreboard 2 uses the same rules as Scoreboard 1. Each step below refers to them.</p>
          </Reveal>
          <Concepts />
        </div>
      </section>

      <section id="road">
        <div className="wrap">
          <Reveal className="section-head">
            <span className="label">What Weeks 1–7 found</span>
            <h2>The results that lead to the final board</h2>
            <p className="lede">
              Each week asked one question and gave one main result. Each step gives the purpose, the method and the real result of one week. The last step puts them on one road.
            </p>
          </Reveal>
          <Stage id="road" all={A} starts={starts} />
        </div>
      </section>

      <section id="menu">
        <div className="wrap">
          <Reveal className="section-head">
            <span className="label">The experiment menu</span>
            <h2>The Scoreboard 2 plan: one knob at a time</h2>
            <p className="lede">
              The released notebook lists the knobs that Scoreboard 2 can change. Each step gives the purpose, the method and the measured development result of one knob. Taste
              profile, 2 scored wings.
            </p>
          </Reveal>
          <Stage id="menu" all={A} starts={starts} />
        </div>
      </section>

      <section id="scoring">
        <div className="wrap">
          <Reveal className="section-head">
            <span className="label">Scoring and checks</span>
            <h2>How the board is scored, and the checks that guard it</h2>
            <p className="lede">The variants are ranked on the development folds. The final models then get one score on the withheld cycles, which is still to come. Three checks guard the result.</p>
          </Reveal>
          <Stage id="scoring" all={A} starts={starts} />
        </div>
      </section>

      <section id="analysis">
        <div className="wrap">
          <Reveal className="section-head">
            <span className="label">Interpretation</span>
            <h2>What the development board shows, and what it does not show</h2>
          </Reveal>
          <div className="grid-2">
            <Reveal className="panel">
              <h3 style={{ marginBottom: "1rem" }}>The results show</h3>
              <ul className="checklist">
                <li>The hybrid beats the free network by {W8_BOARD[1].gain} on both scored wings. Its correction changes the Week 4 belt by at most about 20%.</li>
                <li>The amplitude carries real information: removing it costs 13.65. A cold start, concat and an 8 × 2 network all lose on both wings.</li>
                <li>The latitude–time mesh is not a leak: no candidate moves by more than {W8.swingPar} between the frozen mesh and a mesh 4 times finer.</li>
                <li>The parametric row's score is a fit against the bound: its history term supplies the rate. A good number is not always a model.</li>
              </ul>
            </Reveal>
            <Reveal className="panel" delay={0.08}>
              <h3 style={{ marginBottom: "1rem" }}>The results do not show</h3>
              <ul className="checklist no">
                <li>Which model wins Scoreboard 2. The reveal on the withheld cycles is not run, and the hybrid ties the champion ({W8.hybVsPar}).</li>
                <li>That the Sun triggers emergence. The neural history weights never moved from their start, and the saturating rule ties the additive one.</li>
                <li>Anything about southern wings, or any capacity above 16 × 3. The taste profile fits 4 northern wings and scores 2.</li>
                <li>That any model forecasts when a cycle starts or how large it will be. Each score uses the wing's own clock and amplitude.</li>
              </ul>
            </Reveal>
          </div>
        </div>
      </section>

      <section id="questions">
        <div className="wrap">
          <Reveal className="section-head">
            <span className="label">Questions and answers</span>
            <h2>Questions about the final comparison</h2>
            <p className="lede">
              A careful reader asks these questions about the final comparison. The answers use the Week 8 development board and the earlier weeks. Some answers must wait for the
              reveal, and they say so.
            </p>
          </Reveal>
          <QaList groups={qaGroups(a)} />
        </div>
      </section>

      <section id="limits">
        <div className="wrap">
          <Reveal className="section-head">
            <span className="label">Limitations</span>
            <h2>Assumptions and limits</h2>
            <p className="lede">The assumptions behind this plan and the earlier results, and where they may not be correct.</p>
          </Reveal>
          <LimitsGrid
            items={[
              [
                "A development board, not a reveal",
                "The 08a board ranks 17 rows on the development folds. The reveal notebook (08b) is not released. Thus, the order is provisional: it is a selection over many models on the same folds.",
              ],
              [
                "Two wings make a sign test",
                "With 2 scored wings, a variant clears its floor exactly when both wings move the same way. Thus, “better” and “worse” here are two-point results, not significance tests.",
              ],
              [
                "Two profiles, two rulers",
                "Week 4 scores 18 wings on the full protocol. Weeks 5–7 score 2 wings on the taste profile. A standard error on 2 wings is a scale, not a confidence interval. Thus, the earlier neural and history results are weak evidence.",
              ],
              [
                "Only three withheld cycles",
                "The reveal scores six wings, one time. One unusual wing can change the order of two close models. The result will be one test, not a proof that one model is better on all cycles.",
              ],
              [
                "Conditional, not a forecast",
                "Each held-out wing gives its own clock and its own area-record amplitude. The area record comes from the same groups. Thus, the score tests the shape of a wing, not a prediction of its time or size.",
              ],
              [
                "First seen is not emerged",
                "Most groups are first seen approximately 65° from the central meridian. Exposure is treated as complete, with a mean coverage of approximately 0.99 for cycles 12–23. Do not use this assumption for other catalogs.",
              ],
              [
                "Identifiability and scope",
                "B has meaning only because the emission is fixed: B_crit = 1, α fixed, one global c. Amplitudes far above critical make the threshold untestable on this catalog. Longitude is deferred, and the latent belt is deterministic.",
              ],
            ]}
          />
        </div>
      </section>
    </>
  );
}
