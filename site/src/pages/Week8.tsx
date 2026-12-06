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
import { useJson, useMetrics } from "../data/load";
import type { Week1Metrics } from "../data/week1";
import { derived2, type Derived2, type Week2Metrics } from "../data/week2";
import { derived3, signCounts, type Derived3, type Week3Metrics } from "../data/week3";
import { derived4, variantLabel, type Derived4, type Week4Metrics } from "../data/week4";
import { derived5, type Amplitudes, type Derived5, type Week5Metrics } from "../data/week5";
import { derived6, type Derived6, type Week6Metrics } from "../data/week6";
import "../styles/week8.css";

// Week 8 is Scoreboard 2. Its notebook is not released, so this page has NO Scoreboard 2 result. It shows the
// plan (weeks/week_08/README.md and the course README) and the results of Weeks 1–7 that lead to it.
// Numbers for Weeks 1–6 come from each week's metrics.json at run time, through the formatters in src/data/
// (scripts/check.mjs audits those against each REPORT.md). Week 7 has no loader yet: its numbers are copied
// exactly from submissions/weeks/week_07/REPORT.md, and the prose audit checks them against that file.
// When the Scoreboard 2 notebook is released, replace every "Not run yet." with the measured result.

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
    <NotRun /> The Scoreboard 2 notebook is not released. Thus, there is no score for this step.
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
    { n: 8, short: "Scoreboard 2", title: "Scoreboard 2", model: "Not chosen yet", score: "Not run yet", tag: "", scope: "Withheld cycles 16, 20 and 22, one reveal", done: false },
  ];

  // Diagram C: the experiment menu from weeks/week_08/README.md, with the earlier evidence for each knob.
  const knobs: MenuKnob[] = [
    { key: "groups", label: "Conditioning groups", values: "amplitude · hemisphere · opposite hemisphere", question: "Which numbers about a wing help the model predict it?", evidence: "Week 5 used log A and the hemisphere only. The opposite hemisphere is not tested yet." },
    { key: "mechanism", label: "Conditioning mechanism", values: "none · concat · FiLM", question: "Does the way the numbers enter the network change the score?", evidence: `Week 5 (taste): concat was the best neural variant at every seed. It was ${d5.concatGap.text} behind the champion.` },
    { key: "history", label: "History features", values: "none · short · bank", question: "Do recent emergences improve the held-out score?", evidence: `Week 6 (taste): short ${d6.shortGain.text}, inside its floor. Bank ${d6.bankGain.text}: worse.` },
    { key: "encoding", label: "Coordinate encoding", values: "set by the notebook", question: "Does a different input encoding let the network make the belt shape more easily?", evidence: "Week 5 used raw latitude and s. No other encoding is tested yet." },
    { key: "capacity", label: "Capacity", values: "width · depth", question: "Is the network too small or too large for the training wings?", evidence: "Week 5 used a 3 × 16 tanh network with 609 weights, on the taste profile." },
    { key: "hybrid", label: "Hybrid", values: "neural correction on the Week 4 model", question: "Does a small network improve the Week 4 model where the data needs it?", evidence: "Not tested yet. Week 5 suggests that physical stages extrapolate better than a free network." },
    { key: "mesh", label: "Mesh resolution", values: "201 × 241 · other meshes", question: "Does the score stay the same when the mesh changes?", evidence: `Week 3: a coarse mesh raised the score by ${d3.coarseMesh.text} with no change to the model.` },
  ];
  const week4Bars: BoardBar[] = m4.leaderboard
    .filter((r) => r.kind === "ablation")
    .map((r) => ({ label: r.name.replace("-", " = "), gain: -r.paired_vs_baseline, se: r.paired_se, better: `${r.wings_better}/18` }))
    .sort((x, y) => y.gain - x.gain);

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
          caption: "Real headline numbers for Weeks 1–7. Week 8 has no result yet. Select a circle.",
          node: <RoadMap weeks={road} />,
          read: (
            <>
              <p>Each circle is one week. The solid line ends at Week 7, the last week with results. The dashed circle is Scoreboard 2. It has no result.</p>
              <p>The row under the circles gives the main number of each week. The numbers use different units and different profiles. Thus, do not compare them with each other.</p>
            </>
          ),
        },
        result: [
          <>
            Only Week 4 has a full board: {devWings} wings and one fingerprint. Weeks 5–7 use the taste profile with 2 scored wings. Thus, their scores cannot go on the Week 4 board.
          </>,
          <>Scoreboard 2 must score every model again with one protocol. Until then, no week can say which model is best overall.</>,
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
          title: "Diagram C · The experiment menu as one-knob variants",
          caption: "The knobs of Scoreboard 2 around one baseline, and the real Week 4 board as an example of how such a board reads.",
          node: <MenuDiagram knobs={knobs} week4={week4Bars} />,
          read: (
            <>
              <p>In the menu view, each line goes from the baseline to one knob. Select a knob to see its question and the earlier evidence. The dashed line is mesh resolution: a knob for the first time in Phase B.</p>
              <p>
                In the Week 4 view, each bar is one real one-knob <T k="ablation">ablation</T>. A bar to the right is better than the baseline. The black line is one standard error.
                A bar whose line does not cross zero is a win by the <T k="seRule">standard-error rule</T>.
              </p>
            </>
          ),
        },
        result: notRun(<>The Week 4 board shows how the result will read: {week4Bars.filter((b) => b.gain - b.se > 0).length} of {week4Bars.length} Week 4 ablations won by more than one standard error.</>),
      },
      {
        title: "Conditioning groups",
        purpose: <>Find which numbers about a wing help the model predict it.</>,
        method: (
          <>
            A <T k="conditioningGroup">conditioning group</T> is the set of numbers that the model gets about a wing. Candidates in the course plan: the amplitude, the hemisphere and
            the opposite hemisphere. Each number must come from training data or from the wing's own <T k="areaRecord">area record</T>, never from its events. Week 5 used only log A
            and the hemisphere.
          </>
        ),
        result: notRun(),
      },
      {
        title: "Conditioning mechanism",
        purpose: <>Find if the way the numbers enter the network changes the score.</>,
        method: (
          <>
            Compare none, concat and <T k="film">FiLM</T>. In Week 5 (taste), concat was the best neural variant at every seed. FiLM against none was not stable: none won at seed 44.
            Scoreboard 2 scores them again on the full protocol.
          </>
        ),
        math: {
          terms: [
            ["z", <>The conditioning numbers of the wing, for example its standardised log A and its hemisphere.</>],
            ["f", <>The network. It returns log B at the point (λ, s).</>],
            ["h", <>The output of one hidden layer.</>],
            ["γ(z), β(z)", <>A scale and a shift made from z. At the start, γ = 1 and β = 0.</>],
          ],
          lines: [<>concat:  log B(λ, s) = f(λ, s, z)</>, <>FiLM:    h ← γ(z) · h + β(z)   (in every layer)</>],
        },
        result: notRun(),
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
          lines: [<>Λ(λ, s) = Λ_base(λ, s) + Σ_c ν_c Σ_(j: sⱼ &lt; s) k_c(s − sⱼ) · g_c(λ − λⱼ)</>, <>n = Σ_c ν_c</>],
        },
        result: notRun(<>Earlier evidence (Week 6, taste): no detection of memory survives scrutiny. A branching ratio at its cap points to a wrong base, not to triggering.</>),
      },
      {
        title: "Coordinate encoding",
        purpose: <>Find if a different input encoding lets the network make the belt shape more easily.</>,
        method: (
          <>
            The <T k="coordEncoding">coordinate encoding</T> sets how latitude and s go into the network. Week 5 used the raw numbers. The course plan lists the encoding as a knob,
            but it does not give the values. The released notebook will set them.
          </>
        ),
        result: notRun(),
      },
      {
        title: "Capacity",
        purpose: <>Find if the network is too small or too large for the training wings.</>,
        method: (
          <>
            Change the <T k="modelCapacity">capacity</T>: the number of layers and the width of each layer. Week 5 used a 3 × 16 tanh network with 609 weights. On three training
            wings, longer training mostly overfitted. More wings in the full protocol can change this.
          </>
        ),
        result: notRun(),
      },
      {
        title: "Hybrid: a neural correction on the Week 4 model",
        purpose: <>Find if a small network can improve the best classical model where the data needs a change.</>,
        method: (
          <>
            Start from the Week 4 model. Add a neural correction that is zero at the start, so the first fit gives the Week 4 model again. The correction acts on B, so the
            emission and the <T k="gauge">gauge</T> do not change. The formula below is one possible form. The released notebook will set the exact form.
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
        result: notRun(<>Earlier evidence: in Week 5, the champion carried amplitude through physical stages and extrapolated to 19N. The network did not. A hybrid keeps those stages.</>),
      },
    ],
    scoring: [
      {
        title: "Mesh resolution as a knob, with a stability check",
        purpose: <>Let a variant change the quadrature mesh, but stop a coarse mesh from buying a better score.</>,
        method: (
          <>
            In Scoreboard 1, the mesh was fixed at 201 × 241 for every model. In Scoreboard 2, the mesh becomes a <T k="meshKnob">knob</T>. A coarse mesh can miss narrow peaks
            of the rate between its nodes. Then the integral term is too small and the score looks better. The course plan scores each mesh with the Week 7 stability check. The
            Week 7 notebook on this site studies longitude. Thus, the evidence here comes from Week 3 and Week 6.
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
        result: notRun(
          <>
            Earlier evidence: in Week 6, the worst history channel on the mesh had {d6.meshWorst.text} of its exact integral. That is {d6.meshNats.text} nats per hemicycle-year,
            against a short-arm gain of {d6.shortGain.text}.
          </>,
        ),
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
        result: notRun(
          <>
            Earlier evidence: in Week 6 the bank arm had the best KS median ({d6.bankKs.text}) and a held-out NLL worse by {d6.bankGain.text.replace("−", "")}. The README calls such a
            disagreement a finding, not noise.
          </>,
        ),
      },
      {
        title: "One reveal on the withheld cycles",
        purpose: <>Test the final choice on data that no fit and no choice has used.</>,
        method: (
          <>
            Cycles {m3.withheld_cycles.join(", ")} stayed sealed from Week 2 to Week 7. Choose the final models on the development folds only. Then score them on the{" "}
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
        result: notRun(<>The withheld cycles are still sealed. No fit or score on this site used them.</>),
      },
      {
        title: "Anti-gaming task",
        purpose: <>Measure how much a broken protocol can buy, so that a real gain can be compared with it.</>,
        method: (
          <>
            The <T k="antiGaming">anti-gaming task</T> breaks the protocol on purpose and scores the result. Every scoreboard has one. Earlier weeks measured several{" "}
            <T k="leak">leaks</T>: data from the held-out wing, a clock from all data, a stop at the best epoch of the scored wing, and an inequality that lets an event be its own
            parent.
          </>
        ),
        diagram: {
          title: "Diagram D · What a leak buys, against an honest gain",
          caption: "Real values from the Week 4, 5, 6 and 7 reports. The blue bar is an honest gain. The orange bars are leaks.",
          node: <LeakLadder rows={leaks} />,
          read: (
            <>
              <p>Each bar is the score that one change bought, in nats per hemicycle-year, on a logarithmic scale. Select a bar to see where the number comes from.</p>
              <p>Most leaks buy more than the best honest gain. Thus, a large gain is a reason to look for a leak first, before it is a reason to believe the model.</p>
            </>
          ),
        },
        result: notRun(),
      },
      {
        title: "Physical-plausibility check: a synthetic butterfly",
        purpose: <>Find if the best model makes a Sun that looks like the real one.</>,
        method: (
          <>
            Generate each held-out wing from the model by <T k="thinning">thinning</T>. Draw the synthetic <T k="butterfly">butterfly diagram</T> next to the real one. Compare the
            count, the latitude centroid, the latitude spread and the time when emergence stops. This is the <T k="plausibilityCheck">physical-plausibility check</T>.
          </>
        ),
        math: {
          terms: [
            ["Λ_max", <>A rate that is larger than Λ everywhere in the window.</>],
            ["(λ*, s*)", <>A candidate event, drawn at the constant rate Λ_max.</>],
          ],
          lines: [<>keep (λ*, s*) with probability Λ(λ*, s*) / Λ_max</>],
        },
        result: notRun(
          <>
            Earlier evidence: the Week 4 model predicted 1441 groups for 19N, against 1590 observed, and kept emerging too late. The Week 6 history model put held-out cycle 18 at{" "}
            {d6.genCentroidShort.text}°, against {d6.obsCentroidShort.text}° observed.
          </>,
        ),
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
            <strong>The question:</strong> which model — classical, neural, or hybrid — best predicts emergence on <T k="withheld">withheld cycles</T>?
          </p>
          <div className="w8-status" role="status">
            <span className="w8-status-k">Status</span>
            <div>
              <p>The Scoreboard 2 notebook is not released yet. Thus, this page shows the plan and the results that lead to it.</p>
              <p>This page gives no Scoreboard 2 score and no winner. We will update it when the notebook is released.</p>
            </div>
          </div>
          <p>
            Scoreboard 2 compares the models of the whole program with one likelihood and one protocol. Then it scores the final models one time on the three cycles that stayed
            sealed.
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
            <p>We do not know. The notebook is not released, and no Scoreboard 2 variant is run. The answer must wait for the reveal.</p>
            <p>
              The earlier results point in two directions. On the taste profile, the parametric champion beat every neural variant ({d5.concatWins.text} wing-seed pairs for concat).
              But the Week 5 report says that the notebook's own text for the GPU profile describes "a tie". The taste profile trained on three wings only.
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
            <p>Thus, Scoreboard 2 must score every model again under one fingerprint.</p>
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
              Possibly, but this is not tested. In Week 5, the champion carried amplitude through fitted physical stages and extrapolated to 19N. The network scattered on 19N, because
              its log A was {d5.zFar.text} standard deviations from the training wings.
            </p>
            <p>A hybrid keeps the physical stages and adds a correction. Whether this wins must wait for the reveal.</p>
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
              In Week 6, a mesh error of {d6.meshNats.text} was large against a gain of {d6.shortGain.text}. Thus, every mesh choice must pass a stability check.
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
            <p>Thus, a large gain is a reason to look for a leak first.</p>
          </>,
        ],
        [
          "What will the plausibility check look for?",
          <>
            <p>
              The count, the latitude centroid, the latitude spread and the time when emergence stops. Earlier models failed in specific ways. The Week 4 model kept emerging to s ≈ +8–9
              yr on cycle 19. The Week 6 history model put cycle 18 at {d6.genCentroidShort.text}°.
            </p>
            <p>A good score does not guarantee a plausible Sun. The check must be done on the final model.</p>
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
  const { m1, m3, d4 } = a;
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
              <Stat value={d4.myGain.value} format={(v) => `+${v.toFixed(3)}`} label="Best classical gain over the baseline, Week 4 (nats per hemicycle-year)" hot />
              <Stat value={0} format={() => "0"} label="Scoreboard 2 scores so far: the notebook is not released" />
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
              The course plan lists the knobs that Scoreboard 2 can change. Each step gives the purpose and the method of one knob. No variant is run yet.
            </p>
          </Reveal>
          <Stage id="menu" all={A} starts={starts} />
        </div>
      </section>

      <section id="scoring">
        <div className="wrap">
          <Reveal className="section-head">
            <span className="label">Scoring and checks</span>
            <h2>How the final board will be scored</h2>
            <p className="lede">The variants are ranked on the development folds. Then the final models get one score on the withheld cycles. Two checks guard the result.</p>
          </Reveal>
          <Stage id="scoring" all={A} starts={starts} />
        </div>
      </section>

      <section id="analysis">
        <div className="wrap">
          <Reveal className="section-head">
            <span className="label">Interpretation</span>
            <h2>What the earlier results show for the final question, and what they do not show</h2>
          </Reveal>
          <div className="grid-2">
            <Reveal className="panel">
              <h3 style={{ marginBottom: "1rem" }}>The results show</h3>
              <ul className="checklist">
                <li>
                  On one full board, the best classical model beats the Week 3 baseline by {d4.myGain.text} ± {d4.mySe.text}, on {d4.myBetter.text} wings.
                </li>
                <li>On the taste profile, no neural variant beats the champion on any wing-seed pair.</li>
                <li>On the taste profile, no detection of memory survives scrutiny.</li>
                <li>A leak can buy much more than an honest knob. Thus, the anti-gaming task and the stability check are necessary.</li>
              </ul>
            </Reveal>
            <Reveal className="panel" delay={0.08}>
              <h3 style={{ marginBottom: "1rem" }}>The results do not show</h3>
              <ul className="checklist no">
                <li>Which model wins Scoreboard 2. It is not run yet.</li>
                <li>That neural fields are worse in general. The taste profile trained on three wings, and 19N was an extrapolation.</li>
                <li>That the Week 4 margin holds on new cycles. The model was chosen on the same folds that scored it.</li>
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
              The Scoreboard 2 notebook is not released, so it has no discussion cells yet. These are the questions that a careful reader asks. The answers come from the earlier
              reports and the course README. Some answers must wait for the reveal, and they say so.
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
                "No Scoreboard 2 result exists",
                "The notebook is not released. Thus, this page shows a plan and earlier results only. Every step that says “Not run yet.” must be updated when the notebook is released.",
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
