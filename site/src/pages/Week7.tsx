import type { ReactNode } from "react";
import { motion, useReducedMotion } from "motion/react";
import { AnalysisStep, LimitsGrid, QaList, stageStarts, type QaGroup, type Step } from "../components/AnalysisKit";
import { DriftDiagram, GaugeDiagram, TwoWingsDiagram, WindowDiagram } from "../components/Week7Diagrams";
import { IDEA_ACCENT } from "../components/IdeasFigure";
import { Reveal } from "../components/Reveal";
import { SectionRail, type RailStep } from "../components/SectionRail";
import { Stat } from "../components/Stat";
import { Term } from "../components/Term";
import { asset } from "../data/load";
import { num, W7 } from "../data/week7";

// Week 7 has no metrics.json. Every number on this page is copied as REPORT.md or the executed notebook
// writes it; `npm run check` audits the prose, and src/data/week7.ts holds the values that are drawn.

const RAIL: RailStep[] = [
  { id: "question", label: "Understanding the problem" },
  { id: "ideas", label: "Key concepts" },
  { id: "instrument", label: "The instrument" },
  { id: "colocation", label: "Co-location without a model" },
  { id: "mark", label: "The mark likelihood" },
  { id: "nests", label: "Nests and the bracket" },
  { id: "checks", label: "Anti-gaming and plausibility" },
  { id: "results", label: "Results" },
  { id: "mechanism", label: "Shared cause or triggering" },
  { id: "analysis", label: "Interpretation" },
  { id: "questions", label: "Questions and answers" },
  { id: "limits", label: "Limitations" },
];

type StageId = "instrument" | "colocation" | "mark" | "nests" | "checks" | "results" | "mechanism";
const STAGE_ORDER: StageId[] = ["instrument", "colocation", "mark", "nests", "checks", "results", "mechanism"];


// The board of the notebook (cell 114), as REPORT.md writes it.
function Board() {
  const rows: [string, string, string, string][] = [
    ["Ground process only (Weeks 4–6)", "—", "—", "—"],
    ["+ viewing window only (the instrument)", "+1.2236", "0", "—"],
    ["+ one active longitude, rigid frame", "−0.0028", "0.139", "0.0031"],
    ["+ nest mixture, every pair (reference)", "+0.0189", "0.165", "0.0029"],
    ["+ nest mixture, far-side returns removed", "+0.0071", "0.084", "0.0004"],
    ["Zero-information control", "−0.0007", "0.010", "0.0007"],
  ];
  return (
    <Reveal className="panel astep-chart">
      <p className="astep-chart-note">
        The board of the notebook. The mark column is in nats per event, against the viewing window. It is never added to the ground score.
      </p>
      <div className="table-scroll">
        <table className="ruler">
          <thead>
            <tr>
              <th>Model</th>
              <th>Mark gain [nats/event]</th>
              <th>w</th>
              <th>Paired se</th>
            </tr>
          </thead>
          <tbody>
            {rows.map(([m, g, w, se]) => (
              <tr key={m}>
                <td>{m}</td>
                <td className={`num${g.startsWith("+") ? " up" : ""}`}>{g}</td>
                <td className="num">{w}</td>
                <td className="num">{se}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Reveal>
  );
}

function stages(): Record<StageId, Step[]> {
  return {
    instrument: [
      {
        title: "Find where on the disk each group was first seen",
        task: 68,
        purpose: (
          <>
            Measure the geometry of the <Term k="aperture">viewing window</Term> before we use any model. A group can enter the catalog only while its longitude faces Earth.
          </>
        ),
        method: (
          <>
            Each event has a <Term k="carrington">Carrington longitude</Term> φ. Subtract the longitude <Term k="subEarth">L0</Term> that faced Earth at the time of the{" "}
            <Term k="firstObs">first observation</Term>. Fold the result into (−180°, +180°]. This is the <Term k="cmd">central meridian distance</Term> (CMD). Then calculate two
            numbers: the median |CMD| and the fraction of events east of centre.
          </>
        ),
        math: {
          terms: [
            ["t", "Time of the first observation, in days."],
            ["φ", <>Carrington longitude of the group, in degrees. It turns with the Sun.</>],
            ["L0(t)", <>Carrington longitude that faces Earth at time t. It moves by 13.1992° each day.</>],
            ["wrap(x)", "Fold an angle into (−180°, +180°]."],
            ["CMD", <>Central meridian distance, in degrees. Negative values are east, on the side that turns into view.</>],
          ],
          lines: [<>CMD = wrap(φ − L0(t))</>],
        },
        diagram: {
          title: "Diagram A · The same events in two coordinates",
          caption: "Real catalog rows: the north wing of cycle 19, the wing of Figures 1 and 12. Use the buttons to change the vertical axis.",
          node: <WindowDiagram />,
          read: (
            <>
              <p>
                Each dot is the first observation of one group. On the Carrington longitude axis, the dots lie along the red lines. Each red line is L0, the longitude that faces Earth.
                The shaded band is the visible half of the Sun. Thus, the dots follow our line of sight, not a place on the Sun.
              </p>
              <p>
                Select the CMD axis. Each dot moves to its distance from the centre of the disk. The band becomes horizontal, and most dots fall in a strip near −75°. The bars on the
                right count the whole wing. In longitude, they are almost even. In CMD, they make one sharp peak on the east side.
              </p>
              <p>The page calculates L0 from a mean rotation period. Thus, its values can differ a little from the notebook values in the last box.</p>
            </>
          ),
        },
        fig: {
          src: asset(7, "fig1_strobe.png"),
          title: "Figure 1 · The longitudes of one wing, seen through a turning window",
          caption: "",
          alt: "Three panels for wing 19N: longitude against days with the central meridian lines, CMD against s, and latitude against s coloured by longitude",
          wide: true,
          read: (
            <>
              <p>Panel (a) is the same view as Diagram A. Panel (b) shows the CMD of each event against the wing clock <Term k="s">s</Term>. Most dots are in the lower half: east of centre.</p>
              <p>Panel (c) is the butterfly diagram of the wing, with colour for longitude. The colours have no pattern. Thus, longitude does not make a wing of its own.</p>
            </>
          ),
        },
        result: [
          <>
            The median |CMD| is <strong>64.3°</strong>, and <strong>83.0%</strong> of first observations are east of centre, over 16,611 events. Across the 18 wings, the values
            are 63.8 ± 2.8° and 0.828 ± 0.019.
          </>,
          <>Thus, the window changes very little over a century. One window for each fold is sufficient.</>,
        ],
      },
      {
        title: "Check the rotating frame against the groups",
        task: 69,
        purpose: (
          <>
            The Carrington frame assumes one rotation rate. Test this rate on the daily positions of the groups. A frame that turns at the wrong rate makes all later results wrong.
          </>
        ),
        method: (
          <>
            Keep groups with at least five daily rows over at least five days. Unwrap the CMD of each track and fit a straight line. The slope is the drift rate. Add the motion of Earth
            (0.9852°/day) to get a <Term k="siderealRate">sidereal rate</Term>. Then fit the standard law of <Term k="diffRotation">differential rotation</Term> in sin²λ.
          </>
        ),
        math: {
          terms: [
            ["λ", "Mean latitude of the track, in degrees."],
            ["Ω(λ)", "Sidereal rotation rate at latitude λ, in degrees per day."],
            ["14.1844", "Sidereal rate of the rigid Carrington frame, in degrees per day."],
            ["P", "Synodic rotation period of the frame: 27.2753 days."],
            ["drift(λ)", "Change in Carrington longitude of a feature at latitude λ after one rotation, in degrees."],
          ],
          lines: [<>Ω(λ) = 14.508 − 2.991 · sin²λ</>, <>drift(λ) = (Ω(λ) − 14.1844) · P</>],
        },
        diagram: {
          title: "Diagram B · A rigid frame against differential rotation",
          caption: "The drift uses the fitted law above. The parent and the child are schematic. Use the buttons to change the frame. Use the slider to change the latitude.",
          node: <DriftDiagram />,
          read: (
            <>
              <p>
                The orange dot is a parent: a group that emerged at one longitude. A <Term k="nest">nest</Term> sits in plasma that turns at the rate of its own latitude. The gold line shows
                where the nest is after each rotation. The dotted lines show the same drift at 5°, 15° and 25°.
              </p>
              <p>
                The shaded band is the kernel of the mark, approximately ±4° wide. In the rigid frame, the band stays at the old longitude of the parent. At 5°, the nest moves
                approximately 8° in one rotation. Thus, the child falls outside the band. Select the tracking frame: the band moves with the nest, and the child is inside it.
              </p>
            </>
          ),
        },
        fig: {
          src: asset(7, "fig2_rotation.png"),
          title: "Figure 2 · The rotating frame, measured from the groups",
          caption: "",
          alt: "Histogram of CMD drift rates, one group's unwrapped track, and sidereal rate against latitude with the fitted profile",
          wide: true,
          read: (
            <>
              <p>Panel (a): the drift rates of all tracked groups. The red line is the rate of the frame, and the dashed line is the measured median. The orange line is the sidereal rate, which is the wrong frame here.</p>
              <p>Panel (b): one track and the slope that the frame predicts. Panel (c): the rate against latitude. A rigid frame is the horizontal red line. The fitted curve crosses it near 18°.</p>
            </>
          ),
        },
        result: [
          <>
            The median drift is <strong>13.26°/day</strong> on 10,916 groups, against 13.1992 for the frame. Thus, the frame is correct to a small fraction of a degree per day.
          </>,
          <>
            A feature drifts <strong>+8.2°</strong> per rotation at 5° of latitude and <strong>−5.7°</strong> at 25°. This is comparable to the width of the kernel. Thus, step 10
            scores both a rigid frame and a tracking frame.
          </>,
        ],
      },
      {
        title: "Measure the viewing window and choose its width",
        task: 70,
        purpose: (
          <>
            The window g is a <Term k="selectionFunction">selection function</Term>: a probability of detection that depends on CMD. We measure it and put it in the model. A cut cannot
            remove it.
          </>
        ),
        method: (
          <>
            Put one <Term k="vonMises">von Mises</Term> kernel on each observed CMD and take the mean. The <Term k="concentration">concentration</Term> κ sets the width. Choose κ by{" "}
            <Term k="bandwidthCv">leave-one-out score</Term>. Do not choose it by eye, because each width gives a different score.
          </>
        ),
        math: {
          terms: [
            ["n", "Number of events in the training wings."],
            ["CMDⱼ", "CMD of event j, in radians."],
            ["κ", "Concentration of the kernel. The width is approximately 1/√κ radians."],
            ["vM(x; κ)", <><Term k="circularDensity">Circular density</Term> of the von Mises kernel, centred on 0.</>],
            ["g(x)", "Viewing window: the density of first observations at CMD x."],
            ["g₋ᵢ", "The same mean without the kernel of event i."],
            ["LOO(κ)", "Mean leave-one-out log density, in nats per event. Higher is better."],
          ],
          lines: [<>g(x) = (1/n) · Σⱼ vM(x − CMDⱼ; κ)</>, <>LOO(κ) = (1/n) · Σᵢ log g₋ᵢ(CMDᵢ)</>],
        },
        fig: {
          src: asset(7, "fig3_aperture.png"),
          title: "Figure 3 · The viewing window, how little it changes, and its geometry",
          caption: "",
          alt: "CMD histogram with the fitted window, every wing's histogram overlaid, and a top view of the disk",
          wide: true,
          read: (
            <>
              <p>Panel (a): the grey bars are first observations, and the blue curve is g. The peak is east of centre. A long tail runs west. The dotted line is a uniform density.</p>
              <p>Panel (b): one curve for each of the 18 wings, coloured by amplitude. The curves lie almost on top of each other. Panel (c) draws the same geometry on the disk, seen from above.</p>
            </>
          ),
        },
        result: [
          <>
            The window has its peak at <strong>−76°</strong> CMD. Cross-validation chose κ = 512, the sharpest kernel on offer, on the whole set and on both folds.
          </>,
          <>Thus, the value of the window (+1.22 nats per event, step 8) is limited by the κ grid and the 1° floor of the mesh, not by the data.</>,
        ],
      },
    ],
    colocation: [
      {
        title: "Count the pairs that are close in longitude",
        task: 71,
        purpose: <>Read the raw signal in the way that published work reads it, with no model of longitude.</>,
        method: (
          <>
            For each pair of events in one wing, calculate the time lag and the longitude separation. In each <Term k="lagBin">lag bin</Term>, find the fraction of pairs within 20°. Divide by the
            fraction for a uniform longitude. Average the ratio over wings, because the <Term k="hemicycle">hemicycle</Term> is the unit of replication.
          </>
        ),
        math: {
          terms: [
            ["Δt", "Time lag between the two events of a pair, in days."],
            ["Δφ", "Longitude separation of the pair, on the circle, in degrees."],
            ["f_obs", "Fraction of pairs in one lag bin with |Δφ| ≤ 20°."],
            ["0.111", "The same fraction for uniform longitudes: 2 × 20 / 360."],
            ["ratio", <><Term k="coLocation">Co-location ratio</Term>. A value of 1 is chance.</>],
          ],
          lines: [<>ratio = f_obs / 0.111</>],
        },
        result: [
          <>
            The raw ratio is <strong>3.28</strong> at 0–1 days and 2.77 at 1–2 days. It falls to 0.25 at 8–13 days. It rises again to 2.04 at 20–34 days and 1.84 at 47–61 days.
          </>,
          <>The ratio goes up and down with a period of approximately one solar rotation. A process on the Sun has no reason to know the period at which we see it.</>,
        ],
      },
      {
        title: "Compare with a null that keeps the viewing window",
        task: 72,
        purpose: (
          <>
            A uniform null removes the window, but the data were taken through it. Thus, that comparison measures our telescope. A <Term k="nullModel">null</Term> must keep every selection
            effect that we do not test.
          </>
        ),
        method: (
          <>
            Build a <Term k="windowNull">window-preserving null</Term>. Keep the time of each event. Draw a new CMD from the CMD values of the same wing, with replacement. Add it to L0 at the
            time of the event. Repeat for many seeds. Divide the observed fraction by the null fraction, wing by wing.
          </>
        ),
        math: {
          terms: [
            ["tᵢ", "Time of event i. The null does not change it."],
            ["CMD*ᵢ", "A CMD drawn at random from the same wing."],
            ["φ*ᵢ", "Longitude of event i in the null."],
            ["f_null", "Fraction of null pairs within 20°, mean over the replicates."],
            ["R", "Ratio of the data to the null in one lag bin. R = 1 is no coupling."],
          ],
          lines: [<>φ*ᵢ = L0(tᵢ) + CMD*ᵢ</>, <>R = f_obs / f_null</>],
        },
        fig: {
          src: asset(7, "fig4_colocation_null.png"),
          title: "Figure 4 · Co-location before and after the window is kept",
          caption: "",
          alt: "Co-location ratio against lag for two nulls, every wing's ratio, and a top view of two consecutive days",
          wide: true,
          read: (
            <>
              <p>Panel (a): red is the ratio against uniform chance. Blue is the ratio against the window-preserving null. The dotted lines mark one and two rotations.</p>
              <p>
                Panel (b): one line for each wing. The small numbers give how many wings are above 1. Panel (c): two groups first seen on two days in a row are both near the east
                limb. Thus, they are approximately 13° apart, with no link on the Sun.
              </p>
            </>
          ),
        },
        result: [
          <>
            At 0–1 days, 3.28 times chance becomes <strong>0.952 ± 0.018</strong> against the window-preserving null: slightly <em>below</em> chance.
          </>,
          <>
            What remains is at the rotation lags: 1.351 ± 0.045 at 13–20 days, 1.192 ± 0.015 at 20–34 days and 1.088 ± 0.007 at 47–61 days. In each of these bins, 18 of 18 wings are
            above 1. The 1–2 day bin (1.066) and the bins from 61 to 115 days are also more than 2 standard errors above 1.
          </>,
        ],
      },
      {
        title: "Find where the surviving excess is",
        task: 73,
        purpose: <>Split what remains after the null, by latitude separation and by distance in longitude.</>,
        method: (
          <>
            Split each lag bin by the latitude separation Δ|λ|, with edges at 0, 2, 5, 10, 20 and 90°. For the three rotation bins, find the share of the excess pairs in each band. Then
            split the 20° window into a core (0–8°) and a ring (8–20°).
          </>
        ),
        math: {
          terms: [
            ["Δ|λ|", "Difference in unsigned latitude of the pair, in degrees."],
            ["excess", "Observed pair count minus null pair count, in one bin."],
            ["share", "Excess in one Δ|λ| band divided by the total excess of the 13–61 day bins."],
          ],
          lines: [<>share(band) = excess(band) / Σ excess</>],
        },
        fig: {
          src: asset(7, "fig5_residual.png"),
          title: "Figure 5 · The residual, by latitude separation and by distance in longitude",
          caption: "",
          alt: "Map of observed over null by lag and latitude separation, share of excess by latitude band, and core against ring",
          wide: true,
          read: (
            <>
              <p>Panel (a): red cells have more pairs than the null, and blue cells have fewer. Grey cells have fewer than 200 pairs. Panel (b): the share of the excess in each latitude band.</p>
              <p>Panel (c): purple is the core (0–8°), and green is the ring (8–20°). At 0–1 days, the core is below 1 and the ring is above 1.</p>
            </>
          ),
        },
        result: [
          <>
            Of the 13–61 day excess, <strong>71%</strong> is at Δ|λ| &lt; 2° and 27% is at 2–5°. Thus, the excess is tight in latitude and in longitude.
          </>,
          <>
            At 0–1 days, the core gives 0.815 ± 0.036 (1 of 12 wings above 1). The ring gives 1.077 ± 0.030 (10 of 12). One number for the whole window mixes two parts that do not agree.
          </>,
          <>A tight excess at one rotation is what a nest predicts. It is also what one region with two catalog numbers predicts. Step 12 returns to this.</>,
        ],
      },
    ],
    mark: [
      {
        title: "Write the mark likelihood",
        task: 74,
        purpose: (
          <>
            Add longitude to the model and keep the <Term k="groundProcess">ground process</Term> unchanged. Longitude becomes a <Term k="mark">mark</Term>: a second value that each event
            carries.
          </>
        ),
        method: (
          <>
            In a <Term k="markedProcess">marked point process</Term>, the <Term k="loglik">log-likelihood</Term> is the ground term plus one mark term for each event. The ground intensity does not
            use past longitudes (<Term k="unpredictableMarks">unpredictable marks</Term>). Thus, every held-out ground score of Weeks 4–6 stays the same. For each event, the code
            calculates four numbers: two for the window and two for the nest term. The window g is measured once in each fold and then frozen.
          </>
        ),
        math: {
          terms: [
            ["Λ(λ, s)", <>Ground <Term k="intensity">intensity</Term> of Weeks 3–6, at latitude λ and time s.</>],
            ["φᵢ", "Longitude of event i, in radians."],
            ["Hᵢ", "All earlier events of the same hemisphere."],
            ["g", "Viewing window, as a function of CMD. It never falls to exactly zero."],
            ["q(φ | H)", "What the Sun does: the density of emergence in longitude, given the past."],
            ["w", <><Term k="nestedFraction">Nested fraction</Term>, between 0 and 0.95.</>],
            ["aᵢ, cᵢ", "Window term and its normalizer for the uniform part of q."],
            ["bᵢ, dᵢ", "Window term and its normalizer for the nest part of q."],
            ["f(φᵢ)", "Mark density of event i, in 1/radian. It integrates to 1 over the circle."],
          ],
          lines: [
            <>log L = [Σᵢ log Λ(λᵢ, sᵢ) − ∫∫ Λ dλ ds] + Σᵢ log f(φᵢ | λᵢ, sᵢ, Hᵢ)</>,
            <>f(φ | t, H) = g(φ − L0(t)) · q(φ | H) / ∫ g(φ′ − L0(t)) · q(φ′ | H) dφ′</>,
            <>f(φᵢ) = [(1 − w) · aᵢ + w · bᵢ] / [(1 − w) · cᵢ + w · dᵢ]</>,
          ],
        },
        result: [
          <>
            In both folds, g integrates to 1 within 1e-6 on the mesh. Fold 18 measures g from 2,920 training events, and fold 19 from 2,468. Both choose κ = 512 (σ ≈ 2.5°).
          </>,
          <>
            The whole likelihood is in radians. A mix of degrees and radians would move every score by −4.0482 nats per event. This is larger than anything this week measures about the Sun.
          </>,
          <>
            At one time, g and q only multiply. Only the rotation of the Sun separates them, over spans much longer than 27 days. Thus, freezing g in each fold is the main{" "}
            <Term k="identifiability">identifiability</Term> decision of the week.
          </>,
        ],
      },
      {
        title: "Measure what the instrument is worth",
        task: 75,
        purpose: (
          <>
            A density has no meaning without a baseline. This is the same idea as the <Term k="gauge">gauge</Term> B_crit = 1 of Week 3. Here the baseline is the viewing window, never a
            uniform density.
          </>
        ),
        method: (
          <>
            Score the held-out wings with the window only, and with a uniform density. The difference is the value of the instrument. Compare it with the value of the Sun's own
            structure, which step 10 measures. The two terms have different units. Thus, the mark gain is never added to a ground score.
          </>
        ),
        math: {
          terms: [
            ["log(1/2π)", "Log density of a uniform longitude: −1.8379 nats per event."],
            ["f_window(φᵢ)", "Mark density with w = 0: the window only."],
            ["gain_window", "Mean held-out gain of the window over uniform, in nats per event."],
            ["gain_Sun", "Held-out gain of the nest mixture over the window, in nats per event (step 10)."],
          ],
          lines: [<>gain_window = mean over i of [log f_window(φᵢ) − log(1/2π)]</>, <>ratio = gain_window / gain_Sun</>],
        },
        diagram: {
          title: "Diagram C · Two units, and the choice of baseline",
          caption: "Values from the board of the notebook. Use the buttons to change the baseline of the mark score.",
          node: <GaugeDiagram />,
          read: (
            <>
              <p>
                The left column is the held-out ground score, in nats per hemicycle-year. It is the same in every row, because the mark never changes it. The bars on the right are the
                mark gains, in nats per event. The two columns are never added.
              </p>
              <p>
                Against the viewing window, the Sun rows are small, and some are below zero. Select the uniform baseline. Each row now starts with the orange instrument bar. The gold part,
                which is the Sun, becomes a thin line at its end.
              </p>
            </>
          ),
        },
        fig: {
          src: asset(7, "fig6_gauge.png"),
          title: "Figure 6 · What the instrument is worth, and what its width would buy",
          caption: "Panel (c) uses 0.0187 as a placeholder for the Sun. The measured value is 0.0189.",
          alt: "Histogram of per-event log mark density, cross-validation curve against concentration, and two gauge bars on a log scale",
          wide: true,
          read: (
            <>
              <p>Panel (a): the score of each held-out event under the window only. The dotted line is the uniform value, and the red line is the mean. Some events score below uniform: the long left tail.</p>
              <p>Panel (b): the leave-one-out score against κ, for each fold. The curve still rises at the sharpest κ on offer. Panel (c): the two gains on a log scale.</p>
            </>
          ),
        },
        result: [
          <>
            Held out, the window scores −0.6065 (cycle 18) and −0.6221 (cycle 19) against uniform −1.8379. Thus, the instrument alone is worth <strong>+1.2236 nats per event</strong>.
          </>,
          <>
            The Sun is worth <strong>+0.0189</strong>. The ratio is <strong>65 to 1</strong>. Against a uniform baseline, the result would be +1.2425, and 98.5% of that is the telescope.
          </>,
        ],
      },
      {
        title: "Test one active longitude on a held-out cycle",
        task: 76,
        purpose: (
          <>
            A 2003 study claimed persistent <Term k="activeLongitude">active longitudes</Term>. A 2006 study could not repeat it. Nobody has reported a <Term k="heldOut">held-out score</Term>{" "}
            for this claim. We calculate one.
          </>
        ),
        method: (
          <>
            Calculate the <Term k="rayleigh">Rayleigh statistic</Term> on all development events. Then, in each <Term k="loco">LOCO</Term> fold, take the mean direction μ from the training
            wings, scan κ and fit w. The frame stays rigid. Score the held-out wings against the window only. The <Term k="floor">resolution floor</Term> is the{" "}
            <Term k="pairedSeTwo">paired standard error</Term> over the two scored wings.
          </>
        ),
        math: {
          terms: [
            ["n", "Number of events."],
            ["R", "Rayleigh statistic: the length of the mean unit vector of the longitudes."],
            ["p", "Large-sample p-value of R."],
            ["μ, κ", "Mean direction and concentration of one von Mises density, fitted on the training wings."],
            ["w", "Weight of the active longitude in q."],
          ],
          lines: [<>R = |(1/n) · Σⱼ exp(i·φⱼ)|</>, <>p ≈ exp(−n · R²)</>, <>q(φ) = (1 − w)/2π + w · vM(φ − μ; κ)</>],
        },
        diagram: {
          title: "Diagram D · A standard error from two wings",
          caption: "Measured per-wing values from the board. Use the buttons to choose a comparison. The slider moves the second wing to a value that was not measured.",
          node: <TwoWingsDiagram />,
          read: (
            <>
              <p>
                Each dot is the held-out gain of one scored wing. The gold diamond is their mean. With two wings, the paired standard error is half the distance between the two dots. The
                dark band is ±1 se, and the light band is ±2 se.
              </p>
              <p>
                Move the slider. The standard error changes with the position of one wing only. Thus, a value of 6.5 standard errors from two wings is a size, not a significance test.
              </p>
            </>
          ),
        },
        fig: {
          src: asset(7, "fig7_active_longitude.png"),
          title: "Figure 7 · One active longitude, tested out of sample",
          caption: "",
          alt: "Histogram of longitudes with the fitted von Mises density, and the held-out gain of each fold against its floor",
          wide: true,
          read: (
            <>
              <p>Panel (a): the grey bars are all development events. The blue curve is the fitted q of fold 18. It is almost flat.</p>
              <p>Panel (b): one dot for each fold. The grey band is the paired standard error. The dashed line is the mean.</p>
            </>
          ),
        },
        result: [
          <>
            The Rayleigh R is 0.0228 (p = 1.8e-4). Thus, by a p-value, the pooled preference is real.
          </>,
          <>
            Held out, it is worth <strong>−0.0028 ± 0.0031</strong> nats per event: fold 18 gives +0.0003 and fold 19 gives −0.0058. The two training sets chose different directions
            (μ = 231° and 206°). With 3 training wings, a persistent active longitude does not transfer to a new cycle.
          </>,
          <>The notebook prints “formally positive” for this gain. The measured mean is negative.</>,
        ],
      },
    ],
    nests: [
      {
        title: "Fit the nest mixture, one knob at a time",
        task: 77,
        purpose: (
          <>
            A <Term k="nest">nest</Term> is a patch of the Sun that keeps making groups. Write it as a mark density, and put an error bar on the nested fraction w.
          </>
        ),
        method: (
          <>
            Each event is a child. Its <Term k="parentChild">parents</Term> are strictly earlier events of the same wing, within 120 days. Each parent gets a weight that fades with the
            time gap and the latitude gap. The weights of each child add up to 1. In the tracking frame, <Term k="advection">advection</Term> moves each parent forward first. Fit w in each
            fold. Change one <Term k="knob">knob</Term> at a time from a reference that we declared before scoring.
          </>
        ),
        math: {
          terms: [
            ["φₚ", "Longitude of parent p, advected to the time of the child in the tracking frame."],
            ["Δt, Δ|λ|", "Time gap and latitude gap between child and parent."],
            ["k(·; κ_φ)", "Kernel in longitude. Reference: von Mises, κ_φ = 200 (approximately 4°)."],
            ["a(Δt; τ)", "Time weight exp(−Δt / τ). Reference: τ = 30 days."],
            ["b(Δ|λ|; ℓ)", "Latitude weight, a Gaussian of width ℓ. Reference: ℓ = 3°."],
            ["wₚ", "Weight of parent p: a · b, divided by the sum over the parents of the child."],
          ],
          lines: [<>q(φ | H) = (1 − w)/2π + w · Σₚ wₚ · k(φ − φₚ; κ_φ)</>],
        },
        fig: {
          src: asset(7, "fig8_variants.png"),
          title: "Figure 8 · The variants of the mark, and the two scored wings",
          caption: "",
          alt: "Dot plot of held-out gain for each variant with the reference floor, and the reference gain of each scored wing",
          wide: true,
          read: (
            <>
              <p>Panel (a): one row for each variant, sorted by gain. Red is the reference. The grey band is the reference ± its paired standard error. The label gives the fitted w.</p>
              <p>Panel (b): the reference gain on each of the two scored wings. Both come from the RGO era. No Debrecen wing is scored on this profile.</p>
            </>
          ),
        },
        result: [
          <>
            The pair index has 758,614 pairs. The reference mark has <strong>w = 0.165</strong> and gains <strong>+0.0189 ± 0.0029</strong> nats per event: approximately 6.5 of its own paired
            standard errors. Every fitted w is strictly inside (0, 0.95).
          </>,
          <>
            Tracking (+0.0189) is better than rigid (+0.0112). The best variant is the wider kernel, κ_φ = 50: +0.0317 at w = 0.30. A kernel wider than the scatter of first positions that
            still wins suggests that it absorbs position error. It does not resolve a nest.
          </>,
          <>The <Term k="wrappedCauchy">wrapped Cauchy</Term> kernel collapses to w = 0.009 and +0.0010. Its core is approximately 0.14° wide, and positions are not that precise.</>,
        ],
      },
      {
        title: "Draw the fitted mark on the Carrington map",
        task: 78,
        purpose: <>See what the fitted model says, on the coordinates of the Sun.</>,
        method: (
          <>
            For wing 19N, calculate the mark density at each time on a grid, over Carrington longitude. Use the window of a fold that does not contain this cycle. Draw the real emergences on
            top. Then draw three slices through the same field.
          </>
        ),
        fig: {
          src: asset(7, "fig9_mark_map.png"),
          title: "Figure 9 · What the fitted mark says, on wing 19N",
          caption: "",
          alt: "Map of the mark density over days and Carrington longitude with real emergences, and three slices",
          wide: true,
          read: (
            <>
              <p>Panel (a): bright colour is high density. The bright diagonal stripe is the viewing window. It crosses the map once in 27.3 days. The small bumps on it are the nest term.</p>
              <p>Panel (b): three times. Each curve has one large hump, which is the window, and small peaks at the longitudes of recent parents (thin vertical lines).</p>
            </>
          ),
        },
        result: [
          <>The window is most of the picture. The nest adds small bumps on top. This is consistent with the ratio of 65 to 1 in step 8.</>,
        ],
      },
      {
        title: "Bracket the nested fraction",
        task: 79,
        purpose: (
          <>
            A nest and one region seen twice give the same table. A region that survives a pass round the far side can return with a new catalog number. Measure how much of w these{" "}
            <Term k="farSideReturn">far-side returns</Term> could explain.
          </>
        ),
        method: (
          <>
            Flag the pairs within ±3 days of 1, 2 or 3 rotations and within 2° of latitude. Do not use longitude in this rule, or the test answers itself. Refit w without the flagged
            pairs. Then compare the flagged count with the most returns that the events could supply. Last, split the 8–20° ring by group size, at 160 <Term k="msh">MSH</Term>.
          </>
        ),
        math: {
          terms: [
            ["N_events", "Number of development events: 16,611."],
            ["3", "Each event can have at most three earlier passes inside the reach of the mark."],
            ["ceiling", "The largest number of true return pairs that the catalog could hold."],
          ],
          lines: [<>ceiling = 3 · N_events</>],
        },
        fig: {
          src: asset(7, "fig10_bracket.png"),
          title: "Figure 10 · Nesting, or the same region counted twice?",
          caption: "",
          alt: "Era contrast, the bracket on w, the ring by size, two schematic stories, and the event ceiling",
          wide: true,
          read: (
            <>
              <p>Panel (a): the gain of each RGO wing at the reference w. Panel (b): the bracket on w, with the published cluster counts for scale. Those counts are not corrected for chance.</p>
              <p>
                Panel (c): the ring by size. Panel (d) is a schematic: the same dots from a nest and from one region with three numbers. Panel (e): flagged pairs, the ceiling and all
                pairs, on a log scale.
              </p>
            </>
          ),
        },
        result: [
          <>
            Without the flagged pairs, w falls from <strong>0.165 to 0.084</strong>. This is the <Term k="bracket">bracket</Term>. The identity policy of the catalog, not our statistics,
            sets its width.
          </>,
          <>
            The mask flags 24,701 of 758,614 pairs (3.3%). This is 50% of the ceiling of 3 × 16,611. Thus, most flagged pairs are timing coincidences. The refit removes a lag band, not a
            set of identified returns. The flagged pairs alone are worth +0.0106 at w = 0.052.
          </>,
          <>
            Large pairs in the ring give 1.16 at 0–1 days and 1.47 at 1–2 days, then 0.86 at 4–8 days: an excess followed by a deficit. This is the shape of one object counted twice. Small
            pairs give 1.12 at 2–4 days.
          </>,
          <>
            The era contrast needs a Debrecen wing, and this profile has none. The 8 RGO wings average +0.0284 ± 0.0051 at the reference w. The notebook prints that the drop is “inside its
            own standard error”. It is approximately 4 reference standard errors.
          </>,
        ],
      },
    ],
    checks: [
      {
        title: "Measure two ways to fool yourself",
        task: 80,
        purpose: (
          <>
            Put a number on two <Term k="leak">leaks</Term> from the published work. A leak here makes a result look stronger than the data, with no false number written down.
          </>
        ),
        method: (
          <>
            Leak (a): report the mark against a uniform density. Convert its size to nats per hemicycle-year, only to compare it with the leaks of other weeks. Then refit the reference on a{" "}
            <Term k="surrogate">zero-information surrogate</Term> with uniform longitudes. Leak (b): a <Term k="frameSearch">frame search</Term>. Shift every longitude by a trial rotation rate,
            calculate R, and report the maximum over a grid of rates. Run it on the data, on uniform longitudes and on a record with every longitude set to zero.
          </>
        ),
        math: {
          terms: [
            ["gain", "Mark gain, in nats per event."],
            ["rate_events", "Mean number of events per wing-year: 59.7 here."],
            ["size", "Size of a leak, in nats per hemicycle-year. Use it to compare leaks, never as a headline score."],
            ["Ω_trial", "Trial rotation rate, in degrees per day."],
            ["R(Ω_trial)", "Rayleigh R of the longitudes in the frame that turns at Ω_trial."],
          ],
          lines: [<>size = gain · rate_events</>, <>search result = max over Ω_trial of R(Ω_trial)</>],
        },
        fig: {
          src: asset(7, "fig11_leaks.png"),
          title: "Figure 11 · Two ways to get this subject wrong",
          caption: "",
          alt: "Bar chart of leak sizes on a log scale, and Rayleigh R against trial rotation rate for three records",
          wide: true,
          read: (
            <>
              <p>Panel (a): the size of each leak of the program, in nats per hemicycle-year, on a log scale. The green bar is the Sun itself. The orange bar is the leak of this week.</p>
              <p>Panel (b): R against the trial rate. Blue is the data, grey is uniform longitudes, and red is every longitude set to zero. The red curve has a tall peak near the Carrington rate.</p>
            </>
          ),
        },
        result: [
          <>
            The uniform-baseline leak is <strong>73.0 nats per hemicycle-year</strong> (1.2236 × 59.7). It is second only to the leaky inequality of Week 6 (82.9), and 65 times the Sun's own
            1.13.
          </>,
          <>On uniform longitudes, the mark collapses: w = 0.010 and −0.0007. Thus, the nest fit does not read its own answer.</>,
          <>
            The frame search finds R = 0.0355 at 13.168°/day in the data and 0.0206 in uniform longitudes. A record with <strong>every longitude set to zero reaches R = 0.987</strong> at
            13.198. Thus, a frame search makes structure.
          </>,
        ],
      },
      {
        title: "Generate longitudes from the fitted mark",
        task: 81,
        purpose: <>Check that the model can make data like the Sun. Then find how strong a nest must be before the co-location statistic can see it.</>,
        method: (
          <>
            Keep the real time and latitude of each event. Draw only its longitude from the fitted mark, in time order, from the longitudes already drawn for its parents. Compare the map
            with the real one. Then repeat at several values of w, and calculate the 20–34 day co-location ratio against the window-preserving null.
          </>
        ),
        fig: {
          src: asset(7, "fig12_generated.png"),
          title: "Figure 12 · Wing 19N from the mark, and the detection floor",
          caption: "",
          alt: "Two Carrington maps, real and generated, and the co-location ratio against generating w",
          wide: true,
          read: (
            <>
              <p>Panels (a) and (b): the real map and a generated map. Both show the dots along the central meridian lines. Thus, the generator carries the window.</p>
              <p>Panel (c): the ratio against the generating w. The grey band is the null of the generator. The blue line is the data.</p>
            </>
          ),
        },
        result: [
          <>
            The generated wing has median |CMD| 61.4° and 80.9% east, against 66.0° and 82.8% for the Sun.
          </>,
          <>
            The 20–34 day statistic leaves its null band at approximately <strong>w = 0.10</strong>. The notebook expected a threshold far above the fitted w. Here it is below the fitted
            0.165.
          </>,
          <>
            The data give 1.192. This is above what the mark makes even at w = 0.20 (1.062). Thus, a normalized density and a pair ratio do not agree on the amount of nesting.
          </>,
        ],
      },
    ],
    results: [
      {
        title: "Put the week on one board",
        purpose: <>Show every measured value in one place, in its own unit.</>,
        method: (
          <>
            The board lists each mark model against the window only. The floor of each row is its own paired standard error over the 2 scored wings. The ground process is not part of
            the column, because its unit is nats per hemicycle-year.
          </>
        ),
        chart: <Board />,
        fig: {
          src: asset(7, "fig13_week.png"),
          title: "Figure 13 · The week on one axis",
          caption: "",
          alt: "Held-out gains on a log scale with the floor, and the co-location story in five bars",
          wide: true,
          read: (
            <>
              <p>Panel (a): each gain on one log axis. The red dashed line is the floor of the reference. The instrument bar is far longer than any Sun bar.</p>
              <p>Panel (b): the strongest signal in three steps. Raw against uniform, the same data against the window-preserving null, then the size channels.</p>
            </>
          ),
        },
        result: [
          <>
            The ground process is unchanged: the champion held-out NLL is −65.8530 nats per hemicycle-year, as Week 6 left it.
          </>,
          <>The instrument is worth +1.2236 nats per event. The Sun is worth +0.0189. The zero-information control is −0.0007, inside its own floor.</>,
        ],
      },
    ],
    mechanism: [
      {
        title: "Find the lags at which the mark knows something",
        task: 82,
        purpose: (
          <>
            A <Term k="sharedCause">shared cause</Term> and <Term k="triggering">triggering</Term> predict different shapes in lag. Find where in lag the mark gains anything.
          </>
        ),
        method: (
          <>
            For each lag bin, keep only the parent pairs in that bin. Fit w in each fold and score held out. Switch the time decay off inside a bin, so that all bins use the same
            weights. Repeat for pairs of two small groups and of two large groups, split at the median area.
          </>
        ),
        fig: {
          src: asset(7, "fig14_lag_profile.png"),
          title: "Figure 14 · At which time separations does the mark know anything?",
          caption: "",
          alt: "Held-out gain against parent-child lag bin for all, both-small and both-large pairs, and the share of the gain by bin",
          wide: true,
          read: (
            <>
              <p>Panel (a): the held-out gain for one lag bin at a time. Blue is all pairs, green is two small groups, and red is two large groups. The dotted lines mark whole rotations.</p>
              <p>Panel (b): the share of the positive gain in each bin, with the fitted w of each bin.</p>
            </>
          ),
        },
        result: [
          <>Every bin under 13 days fits <strong>w → 0</strong>.</>,
          <>
            The information is at one rotation: 20–34 days gains <strong>+0.0282 ± 0.0048</strong> at w = 0.093. Next are 13–20 days (+0.0052) and 47–61 days (+0.0030).
          </>,
          <>
            Pairs of two small groups at 2–4 days give +0.0004 ± 0.0005. This was the clean candidate for triggering. Its co-location ratio of 1.12 did not survive as a likelihood.
          </>,
        ],
      },
      {
        title: "Run the mark backwards",
        task: 83,
        purpose: (
          <>
            Test the <Term k="arrow">arrow of time</Term>. Triggering needs the past to predict better than the future. A shared window gives the same value in both directions.
          </>
        ),
        method: (
          <>
            Score the mark with past partners, then with future partners, in the same lag window. Subtract per wing. Match the lag window and not the number of partners, because the
            rate changes through the wing. Check the statistic on 20 window-preserving replicates. Add two controls: the rigid frame, and the returns removed.
          </>
        ),
        math: {
          terms: [
            ["gain_past", "Held-out gain when the partners are earlier events in the lag window."],
            ["gain_future", "The same gain when the partners are later events in the same window."],
            ["A", "Asymmetry, paired per wing. Triggering requires A > 0."],
          ],
          lines: [<>A = gain_past − gain_future</>],
        },
        fig: {
          src: asset(7, "fig15_arrow.png"),
          title: "Figure 15 · Is there an arrow of time in longitude?",
          caption: "",
          alt: "Past and future gains by lag window, and A with paired error bars against the null band",
          wide: true,
          read: (
            <>
              <p>Panel (a): blue is past partners, orange is future partners, in four lag windows. At 20–34 days, the orange bar is taller.</p>
              <p>Panel (b): A for each window, with paired error bars. The grey band is the null. Purple rows are the two controls at 20–34 days.</p>
            </>
          ),
        },
        result: [
          <>The null A is +0.00010 ± 0.00027. Thus, the statistic has no edge effect.</>,
          <>
            At 20–34 days, A = <strong>−0.0072 ± 0.0028</strong> (0 of 2 wings favour the past). The rigid frame gives the same value. At the one lag with information, the future predicts
            better. This points to re-numbered recurrence, not triggering.
          </>,
          <>
            With returns removed, A = +0.0015 ± 0.0008. At 34–61 days, A = +0.0021 ± 0.0002, and 2 of 2 wings favour the past. The notebook prints “no lag window delivers” A &gt; 0. On this
            profile, that sentence is not supported. With 2 wings, it is also not evidence of triggering.
          </>,
        ],
      },
      {
        title: "Do the parents add up, or saturate?",
        task: 84,
        purpose: (
          <>
            <Term k="additivity">Additivity</Term> is the definition of a self-exciting process. A shared window saturates: five groups in one window do not make the sixth five times more probable.
          </>
        ),
        method: (
          <>
            Change only the last division of the parent weights. Score three rules with the same fold loop. With the sum rule, w is a mixing coefficient and not a nested fraction.
          </>
        ),
        math: {
          terms: [
            ["rₚ", "Raw weight of parent p: a(Δt; τ) · b(Δ|λ|; ℓ)."],
            ["S", "Sum of rₚ over the parents of one child."],
            ["wₚ", "Final weight of parent p, under one of three rules."],
          ],
          lines: [<>normalized: wₚ = rₚ / S</>, <>capped: wₚ = rₚ / max(S, 1)</>, <>sum: wₚ = rₚ</>],
        },
        fig: {
          src: asset(7, "fig16_pooling.png"),
          title: "Figure 16 · Additivity against saturation",
          caption: "",
          alt: "Held-out gain for three pooling rules with fitted w, and the lag profile of the two size classes",
          wide: true,
          read: (
            <>
              <p>Panel (a): one bar for each rule, with its paired error bar and its fitted w. The grey band is the shipped rule ± its floor.</p>
              <p>Panel (b) repeats the lag profile of the two size classes from Figure 14.</p>
            </>
          ),
        },
        result: [
          <>Normalized: +0.0189 ± 0.0029 at w = 0.165. Capped: +0.0189 ± 0.0039 at w = 0.180. Sum: +0.0091 ± 0.0045 at w = 0.053.</>,
          <>The additive rule, which defines self-excitation, scores worst. Capped equals normalized. Thus, the normalization for each child did not make w larger.</>,
        ],
      },
      {
        title: "One pattern rate, or the rate of each latitude?",
        task: 85,
        purpose: <>A large convection pattern turns as one rigid body. Structure fixed at its own latitude turns at the rate of that latitude. Test which one the data prefer.</>,
        method: (
          <>
            Score three frames: rigid (no advection), the rate at the latitude of each event, and one pattern rate for each wing. The pattern rate uses the median |latitude| of the wing.
            All three use the rotation law from the training cycles of the fold. None of them searches for a rate.
          </>
        ),
        result: [
          <>
            The rate of each event's own latitude wins: <strong>+0.0189</strong>, against +0.0118 for one pattern rate and +0.0112 for rigid. Figure 17(a) in the next step shows these three
            bars.
          </>,
          <>The pattern rate uses the median |latitude| of the whole wing, held-out events included. This is one known leak, but it is one number and contains no longitude.</>,
        ],
      },
      {
        title: "Does the mark care which group of the pair was large?",
        task: 86,
        purpose: <>A trigger is not symmetric in size: a large region can seed a small one, but not the reverse. Test the direction in size.</>,
        method: (
          <>
            Keep only mixed pairs: one group above the median area and one below it. Score large→small and small→large separately. Do this for all lags, for under 4 days and for 13–34 days.
          </>
        ),
        result: [
          <>
            At 13–34 days, large→small gains +0.0061 ± 0.0024, against +0.0029 ± 0.0008 for small→large. Figure 17(b) shows these bars.
          </>,
          <>At 0–4 days, both directions fit w = 0. Thus, the asymmetry is at one rotation, where a re-numbered survivor is possible, and not at short lags.</>,
        ],
      },
      {
        title: "Write the shared-cause model and score it",
        task: 87,
        purpose: (
          <>
            Write the shared cause as a model and compare it with the nest. A <Term k="sharedEnvelope">shared-envelope mark</Term> has m windows, not one kernel for each parent.
          </>
        ),
        method: (
          <>
            Smooth the past longitudes of the wing on the circle. Take the m tallest modes as window centres. Keep them for a coherence time and turn them at one pattern rate. Use only
            the grid time strictly before each event. The centres are a fixed function of the past. Thus, this is not a stochastic latent.
          </>
        ),
        math: {
          terms: [
            ["m", "Number of windows. Declared value: 4."],
            ["σ_w", "Smoothing width of the past-longitude density: 10°."],
            ["T_c", "Coherence time: 60 days."],
            ["φₖ(s)", "Centre of window k at time s, turned at one pattern rate Ω."],
            ["Aₖ(s)", "Weight of window k at time s."],
          ],
          lines: [<>q(φ | H) = (1 − w)/2π + w · Σₖ Aₖ(s) · k(φ − φₖ(s); σ_w)</>, <>φₖ(s) = φₖ(s₀) + Ω · (s − s₀)</>],
        },
        fig: {
          src: asset(7, "fig17_mechanism.png"),
          title: "Figure 17 · What rotates, what the size says, and the shared-cause model",
          caption: "",
          alt: "Three frames, size direction by lag range, the shared-envelope field with emergences, and four verdicts",
          wide: true,
          read: (
            <>
              <p>Panel (a): the three frames of step 19. Panel (b): the two size directions of step 20, in three lag ranges.</p>
              <p>
                Panel (c): the shared-envelope density q for wing 19N. It has no window stripe, because it is q and not f. Panel (d): four tests, one value each. A value above 0 would
                favour self-excitation.
              </p>
            </>
          ),
        },
        result: [
          <>
            Four windows alone give +0.0034. Nest and windows at equal weights give +0.0124. This is worse than the nest alone, because the combination halves the weight of the nest.
          </>,
          <>The scan over m saturates at m = 8 to 16 (+0.0051). The data want many centres, not a few windows.</>,
        ],
      },
    ],
  };
}

function Stage({ id, all, starts }: { id: StageId; all: Record<StageId, Step[]>; starts: Record<StageId, number> }) {
  return (
    <div className="asteps">
      {all[id].map((s, i) => (
        <AnalysisStep key={s.title} s={s} n={starts[id] + i} />
      ))}
    </div>
  );
}

// One group for each discussion cell of the notebook (Sections 2, 3, 4, 7, 8, 10, 11, 12 and 13).
function qaGroups(): QaGroup[] {
  return [
    {
      title: "The instrument (steps 1 to 3)",
      items: [
        [
          "In “the visibility window rotates”, which body turns?",
          <>
            <p>The Earth-facing longitude L0 moves. A group keeps its Carrington longitude, because the coordinate turns with the Sun. Thus, the window moves across the Sun, and the Sun does not move under a fixed window.</p>
          </>,
        ],
        [
          "If the Sun made groups evenly in longitude, would the CMD histogram be flat?",
          <>
            <p>No. A group is first seen only while it faces Earth. Many groups turn into view from the far side. Thus, they are first seen near the east limb.</p>
            <p>The histogram has a sharp peak near −76° even with even longitudes. Diagram A shows this: in longitude the bars are almost even, and in CMD they are not.</p>
          </>,
        ],
        [
          "Why use CMD and not longitude to see the window?",
          <>
            <p>At one time, CMD and longitude differ by a constant. Over a century, L0 takes every value many times. Thus, the window averages away in longitude, but not in CMD.</p>
          </>,
        ],
        [
          "Why can we not choose the width of the window by eye?",
          <>
            <p>
              Each width gives a different score. A choice by eye can select the width that makes the result look best. Leave-one-out selection uses a fixed rule. Here it chose κ = 512, the
              sharpest value on offer. Thus, we report that the score is limited by the grid.
            </p>
          </>,
        ],
      ],
    },
    {
      title: "The null that keeps the window (steps 4 to 6)",
      items: [
        [
          "Why does the window alone make groups seen on the same day close in longitude?",
          <>
            <p>
              Two groups first seen within one day are both near the east limb of almost the same visible half. L0 moves only approximately 13° in one day. Thus, the two groups are near each other
              in longitude, with no link on the Sun.
            </p>
          </>,
        ],
        [
          "What hypothesis does a uniform-longitude null test?",
          <>
            <p>
              It tests that longitude carries no information at all. This includes the information that we see only half of the Sun. Nobody wanted to test that. Thus, 3.28 times chance mostly
              measures the telescope.
            </p>
          </>,
        ],
        [
          "What does the period of the raw ratio tell us?",
          <>
            <p>The raw ratio goes up and down with a period of approximately 27 days. A process on the Sun has no reason to know the synodic period. Our telescope does.</p>
          </>,
        ],
        [
          "Does 0.952 at 0–1 days mean that there is nothing there?",
          <>
            <p>
              No. Figure 5(c) splits the window. The core (0–8°) is 0.815, below chance, and the ring (8–20°) is 1.077, above chance. One number averages the two. Step 12 asks which part is real.
            </p>
            <p>The resampling also has a limit. It keeps the window and the rate. It does not keep the real structure of observer coverage or time of year.</p>
          </>,
        ],
      ],
    },
    {
      title: "The gauge (steps 7 and 8)",
      items: [
        [
          "Why does a mark density need a baseline?",
          <>
            <p>A density has no fixed meaning alone, in the same way that B has no meaning without B_crit = 1. We report the mark against a stated baseline: the viewing window.</p>
          </>,
        ],
        [
          "Why is a report against a uniform density not honest, when the arithmetic is correct?",
          <>
            <p>
              Against uniform, the reference gives +1.2425 nats per event, and 98.5% of that is the instrument. The number is correct, but it credits the telescope to the Sun. Diagram C shows the
              two baselines.
            </p>
          </>,
        ],
        [
          "What would it mean to add the mark gain to the ground score?",
          <>
            <p>
              Nothing. The ground term is in nats per hemicycle-year, over a continuous domain. The mark term is in nats per event, over a density. Two different units cannot be added. Thus, the
              board keeps them in separate columns.
            </p>
          </>,
        ],
        [
          "The width of g buys nats. What stops us choosing it to flatter the result?",
          <>
            <p>The width is chosen by cross-validation inside each fold, from training cycles only. Figure 6(b) shows the curve for each fold.</p>
          </>,
        ],
      ],
    },
    {
      title: "Nesting or bookkeeping? (steps 10 to 12)",
      items: [
        [
          "How can the identity policy of a catalog act like a physical assumption?",
          <>
            <p>
              “One group” is a decision. The catalogs give a group that returns from the far side a new number. Thus, a return enters the table as a second emergence. This erases the difference
              that we want to measure. Figure 10(d) draws the two stories with the same dots.
            </p>
          </>,
        ],
        [
          "What would an era contrast show, and what is the problem with it?",
          <>
            <p>
              A different gain in the RGO and Debrecen eras could mean a changed Sun or a changed catalog. Only data that we do not have can separate the two. On this profile, no Debrecen wing is
              scored, so the contrast is not available.
            </p>
          </>,
        ],
        [
          "Why is a bracket stronger than a single nested fraction?",
          <>
            <p>
              The bracket 0.084–0.165 states the reason for each end. A single number would hide an assumption about the catalog. Thus, the bracket says what we know and why we cannot say more.
            </p>
          </>,
        ],
        [
          "The mask flags a few per cent of pairs. What fraction of events could be returns?",
          <>
            <p>
              There are many more pairs than events. The mask flags 24,701 pairs, which is 50% of the ceiling of 49,833. Thus, the flagged set is mostly timing coincidences, and the refit removes a
              lag band.
            </p>
          </>,
        ],
      ],
    },
    {
      title: "Two leaks (step 13)",
      items: [
        [
          "How are the two leaks different?",
          <>
            <p>Leak (a) is a reporting choice: the number is correct, but the baseline is wrong. Leak (b) is a search over a parameter that nobody counted.</p>
          </>,
        ],
        [
          "What does a frame search do to a p-value?",
          <>
            <p>
              Each trial rate is one more test. The maximum over many rates is larger than the value at one fixed rate. A record with every longitude set to zero reaches R = 0.987. Thus, the
              p-value of a search is too small, by an amount that nobody knows.
            </p>
          </>,
        ],
        [
          "When is a conversion to nats per hemicycle-year correct?",
          <>
            <p>Multiply by the events per wing-year to compare the sizes of two leaks. Never use the result as a headline score.</p>
          </>,
        ],
        [
          "Step 10 changed the frame and the score improved. Why is that not leak (b)?",
          <>
            <p>
              The tracking frame uses a rate measured from the daily positions inside each group. The mark never reads this value. The fold measures it from training cycles, and the score is held
              out. A frame search tries many frames against the statistic and reports the maximum, with no held-out score.
            </p>
          </>,
        ],
      ],
    },
    {
      title: "What the week brackets (steps 1 to 15)",
      items: [
        [
          "Can a signal pass a correct null and still come from the catalog?",
          <>
            <p>Yes. A null tests a hypothesis about the process. It cannot test a hypothesis about how the catalog was made. The rotation-scale excess passes the null and still has two explanations.</p>
          </>,
        ],
        [
          "What would close the bracket?",
          <>
            <p>A catalog whose recurrence policy can be recovered. Magnetogram continuity across a far-side pass, or far-side helioseismology, could also show if two numbers are one region.</p>
          </>,
        ],
        [
          "What is deferred, and what is ruled out?",
          <>
            <p>
              The global cycle, active longitudes across hemispheres and a stochastic latent are deferred. Longitude inside the ground intensity is ruled out. It would void every number that Weeks
              4–6 reported.
            </p>
          </>,
        ],
      ],
    },
    {
      title: "Two processes, one table (step 16)",
      items: [
        [
          "What does each mechanism predict about the data?",
          <>
            <p>
              Triggering predicts a decay in lag, an arrow of time and parents that add up. A shared cause predicts a plateau over a coherence time, no arrow of time, saturation, and a small number
              of windows.
            </p>
          </>,
        ],
        [
          "Why can co-location ratios not decide this?",
          <>
            <p>
              A 1971 result shows that a self-exciting process and a doubly stochastic process can have the same second-order statistics. Every co-location ratio is second order. Thus, we need a
              likelihood.
            </p>
          </>,
        ],
        [
          "Why is additivity the definition, and not a detail?",
          <>
            <p>
              In a self-exciting process, each parent adds its own rate. If additivity were true for a shared window, the sixth group from one window would be five times more probable than the
              first. A window that is open does not work like that.
            </p>
          </>,
        ],
      ],
    },
    {
      title: "The arrow of time (steps 17 and 18)",
      items: [
        [
          "Why can pair counts not show direction, when a likelihood can?",
          <>
            <p>Each pair is counted one time from either end. Thus, the totals forwards and backwards are equal. In the likelihood, the log is outside the sum over parents. That makes it not symmetric.</p>
          </>,
        ],
        [
          "Why match the lag window and not the number of partners?",
          <>
            <p>
              Sixteen neighbours span different amounts of time forwards and backwards when the rate rises or falls. All the information is at one lag. Thus, the comparison must use the same lag
              window on each side.
            </p>
          </>,
        ],
        [
          "What does each sign of A rule out?",
          <>
            <p>
              Triggering requires A &gt; 0. A ≤ 0 rules triggering out at that lag. No sign can rule a shared cause in. At 20–34 days, A is negative. With returns removed, it is slightly positive,
              but 2 wings are not sufficient evidence.
            </p>
          </>,
        ],
        [
          "Which pooling rule did the reference model assume?",
          <>
            <p>The normalized rule. It saturates. The additive rule scores worst, and the capped rule gives the same result as the normalized rule.</p>
          </>,
        ],
      ],
    },
    {
      title: "What a window has that a kernel does not (steps 19 to 21)",
      items: [
        [
          "What can the envelope model not do when m is small?",
          <>
            <p>It cannot put a bump at every past event. It has only m centres. This is the test: a few windows must explain the data, or the model loses.</p>
          </>,
        ],
        [
          "Why is the shared envelope not a stochastic latent?",
          <>
            <p>Its centres come from the past of the wing, by a fixed rule, inside each fold. Nothing is integrated over a random field.</p>
          </>,
        ],
        [
          "What does the rotation test say about giant cells?",
          <>
            <p>
              The rate at each event's own latitude wins. A rigid pattern that spans latitudes predicts the opposite. The scan over m also wants many centres, not a few. Thus, the data do not
              favour a small number of long-lived cells.
            </p>
          </>,
        ],
      ],
    },
    {
      title: "What was settled, and what was not (steps 16 to 21)",
      items: [
        [
          "Does no arrow of time prove a shared cause?",
          <>
            <p>No. It removes one prediction of self-excitation. It does not show that a shared cause is present. The envelope model also loses.</p>
          </>,
        ],
        [
          "Why did a co-location ratio of 1.12 become a gain of almost zero?",
          <>
            <p>
              A ratio measures pairs relative to a null. A density must also put probability where no events are, and it is scored out of sample. Small pairs at 2–4 days give +0.0004 ± 0.0005.
              A physical claim needs the density.
            </p>
          </>,
        ],
        [
          "What is left after the four tests?",
          <>
            <p>
              Many short-lived patches at one rotation of separation. A patch seen twice and a region numbered twice give the same table. The likelihood removes triggering. It cannot separate the
              other two.
            </p>
          </>,
        ],
      ],
    },
  ];
}

function Concepts() {
  const cards: { t: string; b: ReactNode }[] = [
    {
      t: "Longitude is a mark",
      b: (
        <>
          Each event carries its longitude as a <Term k="mark">mark</Term>. The mark has its own density. The ground model of time and latitude does not change.
        </>
      ),
    },
    {
      t: "Two units, never added",
      b: (
        <>
          The ground score is in <Term k="nats">nats</Term> per hemicycle-year. The mark score is in nats per event. We report them in separate columns.
        </>
      ),
    },
    {
      t: "The window is part of the data",
      b: (
        <>
          A group is first seen only while it faces Earth. This <Term k="aperture">viewing window</Term> shapes every longitude in the catalog. Thus, it is the baseline of every score.
        </>
      ),
    },
    {
      t: "A bracket, not a number",
      b: (
        <>
          A <Term k="nest">nest</Term> and one region with two catalog numbers give the same table. Thus, the nested fraction is a <Term k="bracket">bracket</Term> with a reason for each end.
        </>
      ),
    },
  ];
  return (
    <div className="takeaways">
      {cards.map((c, i) => (
        <Reveal key={c.t} delay={i * 0.06} className="panel">
          <div className="idea-card">
            <h3 style={{ marginBottom: ".6rem" }}>
              <span className="idea-n" style={{ background: IDEA_ACCENT[i % IDEA_ACCENT.length] }}>{i + 1}</span>
              {c.t}
            </h3>
            <p style={{ marginBottom: 0 }}>{c.b}</p>
          </div>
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
            <span className="label">Week 7 · Phase B · Where on the Sun?</span>
          </div>
          <h1 className="one-line">
            Longitude as a <em>mark</em>
          </h1>
          <p className="lede" style={{ marginTop: "1.2rem" }}>
            <strong>The question:</strong> do sunspot groups prefer particular longitudes? Can we tell, when we see only the half of the Sun that faces Earth?
          </p>
          <p>
            This week adds longitude to the model as a mark, and does not change the ground model. It measures the viewing window first. Then it scores every claim about longitude against
            that window, on held-out wings.
          </p>
        </motion.div>
      </div>
    </section>
  );
}

export function Week7() {
  const A = stages();
  const starts = stageStarts(STAGE_ORDER, A);
  const ap = num("aperture");
  const sun = num("nest");

  return (
    <>
      <Header />

      <section style={{ paddingTop: "1rem", paddingBottom: "2rem" }}>
        <div className="wrap">
          <Reveal>
            <div className="stats">
              <Stat value={ap} format={(v) => `+${v.toFixed(4)}`} label="Nats per event: what the viewing window alone is worth, held out" hot />
              <Stat value={sun} format={(v) => `+${v.toFixed(4)}`} label="Nats per event: what the Sun's own longitude structure is worth (nest mixture)" />
              <Stat value={num("ratio")} format={(v) => `${Math.round(v)} : 1`} label="Ratio of the instrument to the Sun" hot />
              <Stat value={num("nestW")} format={(v) => v.toFixed(3)} label={`Nested fraction w with every pair. With possible returns removed: ${W7.noReturnsW}`} />
              <Stat value={num("nullSameDay")} format={(v) => v.toFixed(3)} label={`Same-day co-location against the window-preserving null (against uniform chance: ${W7.rawSameDay})`} />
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
            <p className="lede">
              Weeks 1 to 6 used only time and latitude. Longitude was deferred, because the catalog sees it through a window that moves. This week adds it, with four ideas.
            </p>
          </Reveal>
          <Concepts />
        </div>
      </section>

      <section id="instrument">
        <div className="wrap">
          <Reveal className="section-head">
            <span className="label">The instrument</span>
            <h2>Measure the window before the Sun</h2>
            <p className="lede">
              The catalog is a sample taken through a window that turns. We measure where groups are first seen, check the rotating frame, and fit the window.
            </p>
          </Reveal>
          <Stage id="instrument" all={A} starts={starts} />
        </div>
      </section>

      <section id="colocation">
        <div className="wrap">
          <Reveal className="section-head">
            <span className="label">Co-location without a model</span>
            <h2>The strongest signal was the telescope</h2>
            <p className="lede">
              These steps use no model of longitude. Thus, nothing that they find can come from a model that we chose. They are the most robust results of the week.
            </p>
          </Reveal>
          <Stage id="colocation" all={A} starts={starts} />
        </div>
      </section>

      <section id="mark">
        <div className="wrap">
          <Reveal className="section-head">
            <span className="label">The mark likelihood</span>
            <h2>A held-out score for longitude</h2>
            <p className="lede">
              We write the mark density, measure what the window is worth, and give the first held-out score to a persistent active longitude. The mark is fitted with{" "}
              <Term k="loco">LOCO</Term> on the <Term k="tasteW7">taste profile</Term>: 2 held-out wings.
            </p>
          </Reveal>
          <Stage id="mark" all={A} starts={starts} />
        </div>
      </section>

      <section id="nests">
        <div className="wrap">
          <Reveal className="section-head">
            <span className="label">Nests and the bracket</span>
            <h2>Nesting, or the same region counted twice?</h2>
            <p className="lede">We fit a nest term, draw it on the Sun, and then find how much of it the catalog's numbering policy could explain.</p>
          </Reveal>
          <Stage id="nests" all={A} starts={starts} />
        </div>
      </section>

      <section id="checks">
        <div className="wrap">
          <Reveal className="section-head">
            <span className="label">Anti-gaming and plausibility</span>
            <h2>Two leaks, and a model that makes data</h2>
            <p className="lede">We measure two ways to make the result look stronger than it is. Then we check that the fitted mark can make a Sun like the real one.</p>
          </Reveal>
          <Stage id="checks" all={A} starts={starts} />
        </div>
      </section>

      <section id="results">
        <div className="wrap">
          <Reveal className="section-head">
            <span className="label">Results</span>
            <h2>The week on one board</h2>
            <p className="lede">One table and one figure hold the measured values. Each value keeps its own unit and its own floor.</p>
          </Reveal>
          <Stage id="results" all={A} starts={starts} />
        </div>
      </section>

      <section id="mechanism">
        <div className="wrap">
          <Reveal className="section-head">
            <span className="label">Shared cause or triggering</span>
            <h2>What kind of process makes a nest?</h2>
            <p className="lede">
              The nest term is a sum over past events: a self-exciting form. These steps test four properties that separate triggering from a shared cause. They depend most on the mark model,
              so they come last.
            </p>
          </Reveal>
          <Stage id="mechanism" all={A} starts={starts} />
        </div>
      </section>

      <section id="analysis">
        <div className="wrap">
          <Reveal className="section-head">
            <span className="label">Interpretation</span>
            <h2>What the mark shows, and what it does not show</h2>
          </Reveal>
          <div className="grid-2">
            <Reveal className="panel">
              <h3 style={{ marginBottom: "1rem" }}>The results show</h3>
              <ul className="checklist">
                <li>The instrument is most of what there is to know about longitude: +1.2236 against +0.0189 nats per event, 65 to 1.</li>
                <li>The “three times chance” signal at 0–1 days is consistent with the viewing window alone. Against a null that keeps the window, it is 0.952.</li>
                <li>The information about longitude is at one rotation of lag. Every lag bin under 13 days fits w → 0.</li>
                <li>Structure turns at the rate of its own latitude. Additive pooling scores worst.</li>
                <li>The nested fraction is a bracket, 0.084–0.165. The catalog's numbering policy sets its width.</li>
              </ul>
            </Reveal>
            <Reveal className="panel" delay={0.08}>
              <h3 style={{ marginBottom: "1rem" }}>The results do not show</h3>
              <ul className="checklist no">
                <li>That a persistent active longitude transfers to a new cycle. Held out, it is −0.0028 ± 0.0031.</li>
                <li>That the rotation-scale excess is a nest and not one region with two numbers. The two stories give the same table.</li>
                <li>A firm “no arrow of time”. Two wings give A &gt; 0 at 34–61 days on this profile.</li>
                <li>That one group triggers the next. The both-small 2–4 day channel gives +0.0004 ± 0.0005.</li>
                <li>A significance level. Each floor is a paired standard error over 2 wings: a size, not a test.</li>
              </ul>
            </Reveal>
          </div>
        </div>
      </section>

      <section id="questions">
        <div className="wrap">
          <Reveal className="section-head">
            <span className="label">Questions and answers</span>
            <h2>The discussion questions in the notebook</h2>
            <p className="lede">The notebook asks these questions before each analysis. The answers come from the measured results.</p>
          </Reveal>
          <QaList groups={qaGroups()} />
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
                "Only two held-out wings",
                "The mark is scored on 18N and 19N only. Each floor is the paired standard error of two numbers. Treat it as an order of magnitude, not as a significance test. The full profile has 18 wings.",
              ],
              [
                "The window is frozen in each fold",
                "At one time, the window g and the Sun q only multiply. Only the rotation of the Sun separates them. Thus, g is measured from training cycles and frozen. A different choice can move the Sun's share.",
              ],
              [
                "The catalog erased the recurrence identity",
                "The catalogs give a returning region a new number. Thus, a nest and a far-side return give the same table. The recurrence rule (±3 days, 2° of latitude) is a declared choice, and the 3.3% and 50% depend on it.",
              ],
              [
                "First seen is not emerged",
                "Most groups are first seen far east of centre. Positions also have errors. The wider kernel wins, which suggests that it absorbs position error. Thus, the nest width is not a measured size.",
              ],
              [
                "No era contrast on this profile",
                "No Debrecen wing is scored. Thus, we cannot test if the RGO and Debrecen catalogs differ. We also treat exposure as complete for cycles 12–23. Do not use this assumption for other catalogs.",
              ],
              [
                "One known scalar leak",
                "One pattern rate per wing uses the median latitude of the whole wing, held-out events included. It is one number and has no longitude. The era gains also reuse a w fitted on folds where 18N and 19N trained.",
              ],
            ]}
          />
        </div>
      </section>
    </>
  );
}
