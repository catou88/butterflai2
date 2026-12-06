import { useState, type ReactNode } from "react";
import { motion, useReducedMotion } from "motion/react";
import { DataSnapshot } from "../components/DataSnapshot";
import { FanoChart } from "../components/FanoChart";
import { IDEA_ACCENT, IdeasFigure, type Idea } from "../components/IdeasFigure";
import { Figure, type FigureInfo } from "../components/Figure";
import { Reveal } from "../components/Reveal";
import { SectionRail, type RailStep } from "../components/SectionRail";
import { Stat } from "../components/Stat";
import { Term } from "../components/Term";
import { LINKS } from "../content/program";
import { derived, PEAK_AREA_GROUPS, type DerivedValues } from "../data/derived";
import { asset, fmt, useMetrics } from "../data/load";
import type { Week1Metrics } from "../data/week1";

// Numbers on this page come from metrics.json at run time, formatted once in data/derived.ts.
// A few counts exist only in REPORT.md (for example the 522–1,590 range); `npm run check` audits those.


// The page as a sequence of analysis steps, for the timeline under the header.
const RAIL: RailStep[] = [
  { id: "data", label: "Look at the data" },
  { id: "ideas", label: "Learn four ideas" },
  { id: "steps", label: "Do the nine tasks" },
  { id: "fano", label: "Measure F" },
  { id: "analysis", label: "Read the result" },
  { id: "figures", label: "See the figures" },
  { id: "limits", label: "Know the limits" },
];

interface Step {
  n: number;
  title: string;
  what: ReactNode;
  why: ReactNode;
  result: ReactNode;
}

function steps(m: Week1Metrics, d: DerivedValues): Step[] {
  return [
    {
      n: 1,
      title: "Score the old latitude model",
      what: (
        <>Calculate the <Term k="nll" /> of the ButterflAI 1.0 model for the latitude of each group at peak area. Do not remove the events that the model calls impossible.</>
      ),
      why: <>A score without the worst events is not a fair score. Thus, we give the full score and the partial score.</>,
      result: (
        <>
          <strong>{m.legacy_impossible_events} of {fmt.int(PEAK_AREA_GROUPS)}</strong> groups ({d.impossiblePct.text}%) are where the hard gate of the model is closed. Thus, the full NLL is{" "}
          <strong>infinite</strong>. The mean for the finite events only is <strong>{m.legacy_finite_nll.toFixed(4)} <Term k="nats">nats</Term>/event</strong>. This value is not the score of the full model.
        </>
      ),
    },
    {
      n: 2,
      title: "Compare latitude distributions",
      what: <>Calculate the <Term k="emd" /> between the observed latitudes and samples from the model, in windows of 1 year of <Term k="s">s</Term>.</>,
      why: <>The EMD is always finite, and its unit is degrees. It does not use the time gate. Thus, it gives different information from the gated NLL.</>,
      result: <>Twenty repetitions with different seeds show the Monte Carlo variation. They are not confidence intervals for the Sun.</>,
    },
    {
      n: 3,
      title: "Build the event table",
      what: <>Keep one row for each group: its <strong>first observation</strong>. Use the largest area of the group for the selection.</>,
      why: (
        <>A <Term k="pointProcess" /> needs one event time for each group. The row with the peak area gives a good position, but a bad time.</>
      ),
      result: <>One event for each group. The part “From many rows to one event” above shows one example.</>,
    },
    {
      n: 4,
      title: "Select the analysis set and shift each clock",
      what: (
        <>Keep cycles 12–23 and groups larger than 30 <Term k="msh" />. Give each <Term k="hemicycle" /> its own clock <Term k="s">s</Term>.</>
      ),
      why: <>The number of small groups depends on the observatory and the period. The clock shifts, but it does not stretch. Thus, a long wing stays long.</>,
      result: (
        <>
          <strong>{fmt.int(m.events)} groups</strong> in <strong>{m.hemicycles} hemicycles</strong>, over {m.hemicycle_years.toFixed(2)} <Term k="hemicycleYear">hemicycle-years</Term>. Mean:{" "}
          <strong>{m.mean_events_per_hemicycle_year.toFixed(2)}</strong> first appearances per hemicycle-year.
        </>
      ),
    },
    {
      n: 5,
      title: "Draw the counting staircases",
      what: <>Plot the <Term k="countingProcess" /> of each wing.</>,
      why: <>The slope of the staircase is the local emergence rate. A steep part shows many new groups.</>,
      result: <>Each wing has between 522 and 1,590 groups. The shape changes less than the height.</>,
    },
    {
      n: 6,
      title: "Measure the gaps between events",
      what: <>Calculate each <Term k="gap" /> in one wing. Do not calculate a gap between two wings.</>,
      why: <>The gaps show local behaviour. They also show properties of the catalog, not only of the Sun.</>,
      result: (
        <>
          {fmt.int(m.gaps)} gaps: median 2.01 days, mean 4.19 days. <strong>{fmt.int(m.tied_gaps)} gaps ({fmt.pct(m.tied_gap_fraction)}) are exactly zero</strong>, because two groups have the same recorded time.
        </>
      ),
    },
    {
      n: 7,
      title: "Write the Fano factor estimator",
      what: <>Count the events in equal windows of width Δ. Divide the variance of the counts by their mean. The result is the <Term k="fano" />.</>,
      why: <>Two errors give wrong values at wide windows. Remove the last partial window. Use the unbiased variance: divide by K−1, not by K.</>,
      result: <>Test counts that we made by hand check empty windows, window edges, short intervals and the variance formula.</>,
    },
    {
      n: 8,
      title: "Check the ruler on artificial data",
      what: <>Simulate a constant-rate <Term k="poisson" />: 20 runs of 24 wings, with the rate and the spans of the data.</>,
      why: <>Here, the estimator must give F ≈ 1. If it does not, its results for the Sun are not correct.</>,
      result: (
        <>
          Mean F is between <strong>{d.poissonMin.text}</strong> and <strong>{d.poissonMax.text}</strong> at all widths. Thus, the check passes for this configuration. It is not a general proof.
        </>
      ),
    },
    {
      n: 9,
      title: "Compare with a changing-rate null",
      what: (
        <>Smooth the daily counts of each wing over 365 days or 91 days. Make new Poisson counts from this rate. These are two <Term k="nullModel">null models</Term>.</>
      ),
      why: <>A changing rate also makes F large. The null keeps the slow rate and removes clustering. Thus, only the excess above the null is important.</>,
      result: <>These are simulations from estimated rates. They are not new observations, and they do not identify the true rate.</>,
    },
  ];
}

const FIGURES: FigureInfo[] = [
  {
    src: asset(1, "fig1_butterfly.png"),
    title: "Figure 1 · The butterfly diagram",
    caption: "Cycles 12–23, one dot per group at peak area (22,089 groups). Each wing starts near ±30° and moves toward the equator.",
    alt: "Butterfly diagram: sunspot latitude against year for cycles 12–23, coloured by cycle",
    wide: true,
  },
  {
    src: asset(1, "fig2_legacy_model.png"),
    title: "Figure 2 · The 1.0 model on three wings",
    caption: "The red line is the mean latitude of the model. In the shaded strip on the left, the gate is closed. Real groups occur in this strip.",
    alt: "Three panels of latitude against s with the ButterflAI 1.0 mean curve and a gate-shut region",
    wide: true,
  },
  {
    src: asset(1, "fig3_metrics_by_window.png"),
    title: "Figure 3 · One model, two scores",
    caption: "NLL (finite events only) and EMD in 1-year windows of s. Compare where each score is highest.",
    alt: "Two line charts: NLL and Earth Mover's Distance against window centre in s",
  },
  {
    src: asset(1, "fig4_staircases.png"),
    title: "Figure 4 · Counting staircases",
    caption: "N(s) for every wing. Each is shallow, then steep near s = 0 to 2, then flat.",
    alt: "Cumulative count staircases for each hemispheric cycle, north and south panels",
  },
  {
    src: asset(1, "fig5_gaps.png"),
    title: "Figure 5 · Gaps between first observations",
    caption: "Approximately one gap in six is exactly zero: two groups have the same recorded time.",
    alt: "Histogram of inter-arrival times between first observations",
  },
  {
    src: asset(1, "fig6_poisson_check.png"),
    title: "Figure 6 · The ruler check",
    caption: "On constant-rate Poisson data the estimator gives F ≈ 1 at all widths.",
    alt: "Fano factor of simulated homogeneous Poisson data, close to 1 at all window widths",
  },
  {
    src: asset(1, "fig7_fano_vs_nulls.png"),
    title: "Figure 7 · The Sun against two nulls",
    caption: "Left: F(Δ) for data and nulls. Right: the ratio, with the null's 95% band.",
    alt: "Four panels comparing the Sun's Fano factor with the 1-year and 3-month null models, north and south",
    wide: true,
  },
];

// The four ideas: a picture that shows them, and the cards that state them. Hovering a card or a callout
// highlights the matching part of the picture.
function Concepts() {
  const [focus, setFocus] = useState<Idea | null>(null);
  const cards: { t: string; b: ReactNode }[] = [
    {
      t: "An event, not a value",
      b: (
        <>Each <Term k="sunspot" /> gives one event: the first day that an observer saw it. A <Term k="pointProcess" /> is a list of these event times.</>
      ),
    },
    {
      t: "One clock per wing",
      b: (
        <>The north half and the south half of each cycle are separate units. Each <Term k="hemicycle" /> has its own clock <Term k="s">s</Term>, in years since the wing crossed 15°.</>
      ),
    },
    {
      t: "A changing rate also inflates F",
      b: (
        <>A rate that changes makes F large at wide windows, also without clustering. Thus, we compare the Sun with a <Term k="nullModel" /> that has the same slow rate.</>
      ),
    },
    {
      t: "Variance over mean",
      b: (
        <>The <Term k="fano" /> F is the variance of the counts divided by their mean. For a constant-rate Poisson process, F ≈ 1. F above 1 is <Term k="overdispersion" />.</>
      ),
    },
  ];
  return (
    <>
      <IdeasFigure focus={focus} setFocus={setFocus} />
      <div className="takeaways-head">
        <h3>Main takeaways</h3>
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

function Header() {
  const reduce = useReducedMotion();
  return (
    <section className="hero week-hero" style={{ paddingBottom: "1rem" }}>
      <div className="wrap">
        <motion.div initial={reduce ? false : { opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6 }}>
          <div className="kicker">
            <span className="label">Week 1 · Phase A · Classical</span>
          </div>
          <h1 className="one-line">The butterfly as a <em>counting process</em></h1>
          <p className="lede" style={{ marginTop: "1.2rem" }}>
            <strong>The question:</strong> is sunspot emergence consistent with a memoryless (<Term k="poisson">Poisson</Term>) process? At which timescales?
          </p>
          <p>
            This week makes a list of event times from the catalog. Then it measures the variation of the counts in windows from 1 day to 730 days. It compares the result with artificial data.
          </p>
        </motion.div>
      </div>
    </section>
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

  return (
    <>
      <Header />

      <section style={{ paddingTop: "1rem" }}>
        <div className="wrap">
          <Reveal>
            <div className="stats">
              <Stat value={m.events} format={(v) => fmt.int(Math.round(v))} label="Sunspot groups in the event table" />
              <Stat value={m.hemicycles} format={(v) => String(Math.round(v))} label="Hemispheric cycles (cycles 12–23, north and south)" />
              <Stat value={m.mean_events_per_hemicycle_year} format={(v) => v.toFixed(2)} label="First appearances per hemicycle-year" />
              <Stat value={d.f1N.value} format={(v) => v.toFixed(3)} label={`Fano factor at 1 day, north (south: ${d.f1S.text})`} hot />
              <Stat value={d.fLastN.value} format={(v) => v.toFixed(2)} label={`Fano factor at ${lastDelta} days, north (south: ${d.fLastS.text})`} hot />
            </div>
          </Reveal>
        </div>
      </section>

      <SectionRail steps={RAIL} />

      <section id="data">
        <div className="wrap">
          <Reveal className="section-head">
            <span className="label">The data</span>
            <h2>A snapshot of the dataset</h2>
          </Reveal>
          <DataSnapshot />
        </div>
      </section>

      <hr className="rule" />

      <section id="ideas">
        <div className="wrap">
          <Reveal className="section-head">
            <span className="label">Concepts</span>
            <h2>Four ideas to know first</h2>
          </Reveal>
          <Concepts />
        </div>
      </section>


      <hr className="rule" />

      <section id="steps">
        <div className="wrap">
          <Reveal className="section-head">
            <span className="label">Procedure</span>
            <h2>What I did, step by step</h2>
            <p className="lede">Nine tasks. Each task gives the action, the reason and the measured result.</p>
          </Reveal>
          <div className="steps">
            {steps(m, d).map((s) => (
              <Reveal key={s.n} className="panel step">
                <div className="step-num" aria-hidden="true">{String(s.n).padStart(2, "0")}</div>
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

      <section id="fano">
        <div className="wrap">
          <Reveal className="section-head">
            <span className="label">Main result · interactive</span>
            <h2>How the counts vary with window width</h2>
            <p className="lede">
              The window width Δ is in days. F is a ratio of two numbers from the same counts, so it has no unit. Move the pointer over the chart to see the values. Use the
              buttons to change the hemisphere, or to show the ratio of the Sun to each null.
            </p>
          </Reveal>
          <Reveal className="panel">
            <FanoChart m={m} />
          </Reveal>
          <div className="grid-2" style={{ marginTop: "1.25rem" }}>
            <Reveal className="callout">
              <p>
                <strong>At 1 day</strong>, F is {d.f1N.text} (north) and {d.f1S.text} (south). That is {d.ex1yN.text}% / {d.ex1yS.text}% above the 1-year null, and{" "}
                {d.ex3mN.text}% / {d.ex3mS.text}% above the 3-month null.
              </p>
            </Reveal>
            <Reveal className="callout cool" delay={0.08}>
              <p>
                <strong>At 27 days</strong> (approximately one solar rotation), the ratio to the 1-year null is {d.r27_1yN.text} / {d.r27_1yS.text}. The ratio to the 3-month null is{" "}
                {d.r27_3mN.text} / {d.r27_3mS.text}. The sign of the difference depends on the null.
              </p>
            </Reveal>
          </div>
        </div>
      </section>

      <hr className="rule" />

      <section id="analysis">
        <div className="wrap">
          <Reveal className="section-head">
            <span className="label">Analysis</span>
            <h2>What the Fano curves show, and what they do not show</h2>
          </Reveal>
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

      <hr className="rule" />

      <section id="figures">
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

      <section id="limits">
        <div className="wrap">
          <Reveal className="section-head">
            <span className="label">Limitations</span>
            <h2>Assumptions and limits</h2>
          </Reveal>
          <div className="grid-3">
            {[
              ["First observation is not emergence", "The median group is first seen approximately 65° from the central meridian. Thus, the recorded times are later than the true emergence, by up to several days. This is most important at timescales from days to one rotation."],
              ["Exposure is assumed complete", "The catalog has no record of the observing days. Logs that the course rebuilt give a mean coverage of approximately 0.99 for cycles 12–23. Do not use this assumption for other catalogs."],
              ["Reference times come from 1.0", "The 15° crossing times come from the 1.0 fit. Thus, this is a description, not a held-out test."],
              ["Only 20 simulations", "The null bands use 20 runs. They do not include the uncertainty of the estimated rate or of the selection."],
              ["Longitude is deferred", "Nests of emergence are small in longitude. An analysis of latitude and time only has limited power to separate the causes of clustering."],
              ["Retrospective selection", "The 30 MSH cut uses the largest area of each group. This value is not known on the first day. Thus, the event table uses future data."],
            ].map(([t, b], i) => (
              <Reveal key={t} delay={(i % 3) * 0.05} className="panel">
                <h3 style={{ fontSize: "1.08rem", marginBottom: ".5rem" }}>{t}</h3>
                <p style={{ marginBottom: 0, fontSize: ".95rem" }}>{b}</p>
              </Reveal>
            ))}
          </div>
          <Reveal>
            <p style={{ marginTop: "2rem", fontSize: ".92rem" }}>
              Sources: <a href={LINKS.forkWeek1}>submissions/weeks/week_01</a> (notebook, REPORT.md, metrics.json). Seed {m.seed}; {m.null_realizations} null realizations; catalog{" "}
              {fmt.int(m.catalog_rows)} rows, {fmt.int(m.distinct_catalog_groups)} distinct groups.
            </p>
          </Reveal>
        </div>
      </section>
    </>
  );
}
