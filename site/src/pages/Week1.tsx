import { useState, type ReactNode } from "react";
import { motion, useReducedMotion } from "motion/react";
import { FanoChart } from "../components/FanoChart";
import { IDEA_ACCENT, IdeasFigure, type Idea } from "../components/IdeasFigure";
import { Figure, type FigureInfo } from "../components/Figure";
import { Reveal } from "../components/Reveal";
import { Stat } from "../components/Stat";
import { Term } from "../components/Term";
import { LINKS, WEEKS } from "../content/program";
import { derived, PEAK_AREA_GROUPS, type DerivedValues } from "../data/derived";
import { asset, fmt, useMetrics } from "../data/load";
import type { Week1Metrics } from "../data/week1";

// Numbers on this page come from metrics.json at run time, formatted once in data/derived.ts.
// A few counts exist only in REPORT.md (for example the 522–1,590 range); `npm run check` audits those.

const week = WEEKS[0];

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
        <>Calculate the <Term k="nll" /> of the ButterflAI 1.0 model for each group's latitude at peak area. Keep the events that the model calls impossible.</>
      ),
      why: <>A score that drops the worst events is not honest. We must show the full score and the partial score.</>,
      result: (
        <>
          <strong>{m.legacy_impossible_events} of {fmt.int(PEAK_AREA_GROUPS)}</strong> groups ({d.impossiblePct.text}%) fall where the model's hard gate is shut. The full NLL is therefore{" "}
          <strong>infinite</strong>. The finite-only subset averages <strong>{m.legacy_finite_nll.toFixed(4)} nats/event</strong>. This is not the full model score.
        </>
      ),
    },
    {
      n: 2,
      title: "Compare latitude distributions",
      what: <>Calculate the <Term k="emd" /> between observed latitudes and model samples, in 1-year windows of <Term k="s">s</Term>.</>,
      why: <>EMD stays finite and is in degrees, so it is easy to read. It answers a different question from the gated NLL, because it samples the model shape without the time gate.</>,
      result: <>Twenty seeded repetitions show the Monte Carlo variation. They are not confidence intervals for the Sun.</>,
    },
    {
      n: 3,
      title: "Build the event table",
      what: <>Keep one row per group: its <strong>first observation</strong>. Use its lifetime maximum area for selection.</>,
      why: (
        <>A <Term k="pointProcess" /> needs one event time per group. Peak area is a good guide to <em>where</em> a group is, but a bad guide to <em>when</em> it appeared.</>
      ),
      result: <>The selection uses future observations (the peak area). It is a retrospective table, not an online detector.</>,
    },
    {
      n: 4,
      title: "Select the analysis set and shift each clock",
      what: (
        <>Keep cycles 12–23 and groups larger than 30 <Term k="msh" />. Give each <Term k="hemicycle" /> its own clock <Term k="s">s</Term>.</>
      ),
      why: <>Small groups depend on the observatory and era. The clock is shifted, never stretched, so a long wing stays long.</>,
      result: (
        <>
          <strong>{fmt.int(m.events)} groups</strong> in <strong>{m.hemicycles} hemicycles</strong>, over {m.hemicycle_years.toFixed(2)} hemicycle-years. Average:{" "}
          <strong>{m.mean_events_per_hemicycle_year.toFixed(2)}</strong> first appearances per hemicycle-year.
        </>
      ),
    },
    {
      n: 5,
      title: "Draw the counting staircases",
      what: <>Plot the <Term k="countingProcess" /> for each wing.</>,
      why: <>The slope of the staircase is the local emergence rate. A steep part means many new groups.</>,
      result: <>Each wing has between 522 and 1,590 groups. The shape changes less than the height.</>,
    },
    {
      n: 6,
      title: "Measure the gaps between events",
      what: <>Calculate each <Term k="gap" /> inside one wing. Never calculate a gap across two wings.</>,
      why: <>Gaps show local behaviour. They also show properties of the catalog, not of the Sun.</>,
      result: (
        <>
          {fmt.int(m.gaps)} gaps: median 2.01 days, mean 4.19 days. <strong>{fmt.int(m.tied_gaps)} gaps ({fmt.pct(m.tied_gap_fraction)}) are exactly zero</strong>, because two groups share one recorded time.
        </>
      ),
    },
    {
      n: 7,
      title: "Write the Fano factor estimator",
      what: <>Count events in equal windows of width Δ. Divide the count variance by the count mean. This is the <Term k="fano" />.</>,
      why: <>Two details give wrong answers at wide windows. Drop the last partial window. Use the unbiased variance (divide by K−1, not K).</>,
      result: <>Hand-made test counts check empty windows, window edges, short intervals and the variance formula.</>,
    },
    {
      n: 8,
      title: "Check the ruler on artificial data",
      what: <>Simulate a constant-rate <Term k="poisson" />: 20 runs of 24 wings, with the data's rate and spans.</>,
      why: <>If the estimator does not give F ≈ 1 here, its results on the Sun mean nothing.</>,
      result: (
        <>
          Mean F is between <strong>{d.poissonMin.text}</strong> and <strong>{d.poissonMax.text}</strong> at all widths. The check passes for this configuration. It is not a universal proof.
        </>
      ),
    },
    {
      n: 9,
      title: "Compare with a changing-rate null",
      what: (
        <>Smooth each wing's daily counts over 365 or 91 days. Draw new Poisson counts from that rate. This makes two <Term k="nullModel">null models</Term>.</>
      ),
      why: <>A changing rate also makes F large. The null keeps the slow rate and removes clustering, so only the excess over the null is interesting.</>,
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
    caption: "The red line is the model's mean latitude. The shaded strip on the left is where the gate is shut. Real groups appear inside it.",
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
    caption: "About one gap in six is exactly zero: two groups share one recorded time.",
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
        <>A <Term k="pointProcess" /> is a list of event times. A <Term k="sunspot" /> is seen on many days, but we keep only one date for it: the day it was first seen. That date is the event. It is our best estimate of <Term k="emergence" />.</>
      ),
    },
    {
      t: "One clock per wing",
      b: (
        <>The north and the south of each cycle are separate units. Each <Term k="hemicycle" /> has its own clock <Term k="s">s</Term>: years since the wing crossed 15°.</>
      ),
    },
    {
      t: "A changing rate also inflates F",
      b: (
        <>The emergence rate changes by about ten times inside each wing. That alone makes F large at wide windows. So we compare with a <Term k="nullModel" /> that has the same slow rate.</>
      ),
    },
    {
      t: "Variance over mean",
      b: (
        <>For a constant-rate Poisson process, count variance equals count mean. So the <Term k="fano" /> is near 1. F above 1 is <Term k="overdispersion" />.</>
      ),
    },
  ];
  return (
    <>
      <IdeasFigure focus={focus} setFocus={setFocus} />
      <div className="takeaways-head">
        <span className="label">Summary</span>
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
    <section className="hero" style={{ paddingBottom: "1rem" }}>
      <div className="wrap">
        <motion.div initial={reduce ? false : { opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6 }}>
          <div className="kicker">
            <span className="label">Week 1 · Phase A · Classical</span>
            <span className="chip"><i />Homework 1 · {week.homework} · complete</span>
          </div>
          <h1>The butterfly as a <em>counting process</em></h1>
          <p className="lede" style={{ marginTop: "1.2rem" }}>
            <strong>The question:</strong> is sunspot emergence consistent with a memoryless (<Term k="poisson">Poisson</Term>) process, and at what timescales?
          </p>
          <p>
            This week turns the catalog into a list of event times. Then it measures how much the counts vary, from 1-day to 730-day windows, and compares the result with artificial data.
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

      <hr className="rule" />

      <section>
        <div className="wrap">
          <Reveal className="section-head">
            <span className="label">Concepts</span>
            <h2>Four ideas to know first</h2>
          </Reveal>
          <Concepts />
        </div>
      </section>

      <hr className="rule" />

      <section>
        <div className="wrap">
          <Reveal className="section-head">
            <span className="label">Procedure</span>
            <h2>What I did, step by step</h2>
            <p className="lede">Nine tasks. Each step gives the action, the reason, and the measured result.</p>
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
              Move the pointer over the chart to read the values. Use the buttons to change the hemisphere, or to show the Sun divided by each null.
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
                <strong>At 27 days</strong> (about one solar rotation), the ratio to the 1-year null is {d.r27_1yN.text} / {d.r27_1yS.text}. The ratio to the 3-month null is{" "}
                {d.r27_3mN.text} / {d.r27_3mS.text}. The sign of the difference depends on the null.
              </p>
            </Reveal>
          </div>
        </div>
      </section>

      <hr className="rule" />

      <section>
        <div className="wrap">
          <Reveal className="section-head">
            <span className="label">Analysis</span>
            <h2>What the Fano curves show, and what they do not show</h2>
          </Reveal>
          <div className="grid-2">
            <Reveal className="panel">
              <h3 style={{ marginBottom: "1rem" }}>The results show</h3>
              <ul className="checklist">
                <li>The estimator passes its check: on constant-rate Poisson data it gives F ≈ 1 at all widths.</li>
                <li>F rises from {d.f1N.text} at 1 day to {d.fLastN.text} (north) at {lastDelta} days. A changing rate alone can make F this large.</li>
                <li>At 1 day the Sun varies a little more than both nulls: {d.exMin.text}% to {d.exMax.text}% more.</li>
                <li>Near 27 days, the result depends on the null. Shorter smoothing keeps some noise in the rate, then adds new Poisson noise. That makes the 3-month null more variable than the Sun.</li>
              </ul>
            </Reveal>
            <Reveal className="panel" delay={0.08}>
              <h3 style={{ marginBottom: "1rem" }}>The results do not show</h3>
              <ul className="checklist no">
                <li>That one group physically triggers the next one.</li>
                <li>That sunspot emergence is a Poisson process. F ≈ 1 is <em>consistent with</em> Poisson. It does not prove it.</li>
                <li>That waiting times are memoryless. With a changing rate, calendar-time waiting times need not be exponential.</li>
                <li>That the daily excess comes from the Sun. Shared recorded times and visibility effects can cause it.</li>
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
              ["First observation is not emergence", "The median group is first seen about 65° from the central meridian. Recorded times lag true emergence by up to several days. This matters most at timescales of days to one rotation."],
              ["Exposure is assumed complete", "The catalog has no observing-day record. Rebuilt logs give a mean coverage of about 0.99 for cycles 12–23. Do not use this assumption for other catalogs."],
              ["Reference times come from 1.0", "The 15° crossing times come from the legacy fit. This is a description, not a held-out test."],
              ["Only 20 simulations", "The null bands use 20 runs. They do not include uncertainty in the rate estimate or in observation selection."],
              ["Longitude is deferred", "Nests of emergence are compact in longitude. Latitude-and-time analysis has limited power to separate clustering mechanisms."],
              ["Retrospective selection", "The 30 MSH cut uses each group's lifetime peak area. That information is not available on the first day."],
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
