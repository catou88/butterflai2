import { lazy, Suspense, useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { ButterflyStrip } from "../components/ButterflyStrip";
import { Reveal } from "../components/Reveal";
import { SunDisk } from "../components/SunDisk";
import { createClock, type SunIndex } from "../components/sunClock";
import { asset } from "../data/load";
import { Term } from "../components/Term";
import { LINKS, QUESTIONS, WEEKS } from "../content/program";
import { href } from "../router";

// three.js is only fetched once a reader points at a week.
const WeekScene = lazy(() => import("../components/WeekScene"));

function Hero() {
  const reduce = useReducedMotion();
  const [index, setIndex] = useState<SunIndex | null>(null);
  useEffect(() => {
    let live = true;
    fetch(asset(1, "sun.json"))
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(`HTTP ${r.status}`))))
      .then((d: SunIndex) => live && setIndex(d))
      .catch(() => {});
    return () => {
      live = false;
    };
  }, []);
  // One clock for the Sun and the strip's white line. With reduced motion it stands still until dragged.
  const clock = useMemo(() => (index ? createClock(index, !reduce) : null), [index, reduce]);
  const rise = (delay: number) =>
    reduce ? {} : { initial: { opacity: 0, y: 18 }, animate: { opacity: 1, y: 0 }, transition: { duration: 0.7, delay } };
  return (
    <section className="hero">
      <div className="wrap">
        <div className="hero-grid">
          <div>
            <motion.div className="kicker" {...rise(0)}>
              <span className="label">COFFIES · 8-week student research program</span>
            </motion.div>
            <motion.h1 {...rise(0.08)}>
              Sunspot emergence as a <em>point process</em>
            </motion.h1>
            <motion.p className="lede" style={{ marginTop: "1.3rem" }} {...rise(0.18)}>
              This site shows my homework for ButterflAI 2.0. The program models when and where new{" "}
              <Term k="sunspot">sunspot groups</Term> appear on the Sun, with classical statistics and AI models.
            </motion.p>
            <motion.div style={{ display: "flex", gap: ".6rem", flexWrap: "wrap", marginTop: "1.2rem" }} {...rise(0.28)}>
              <a className="btn" href={href({ page: "week", week: 1 })}>Read Week 1 →</a>
              <a className="btn" href="#credits">Credits</a>
            </motion.div>
          </div>
          <motion.div
            className="sun-wrap"
            initial={reduce ? false : { opacity: 0, scale: 0.92 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 1.2, ease: [0.2, 0.7, 0.2, 1] }}
          >
            <SunDisk clock={clock} />
          </motion.div>
        </div>
        <ButterflyStrip clock={clock} />
      </div>
    </section>
  );
}

// The eight weeks on one line. Pointing at a week (or focusing it with the keyboard) opens its goal below.
function Syllabus() {
  const reduce = useReducedMotion() ?? false;
  const [open, setOpen] = useState<number | null>(null);
  const week = WEEKS.find((w) => w.number === open);
  return (
    <div className="syl" onMouseLeave={() => setOpen(null)}>
      <div className="syl-line" aria-hidden="true" />
      <div className="syl-scroll">
        <div className="syl-phases" aria-hidden="true">
          <span>Phase A · classical</span>
          <span>Phase B · neural</span>
        </div>
        <ol className="syl-track">
          {WEEKS.map((w) => (
            <li key={w.number}>
              <a
                className={`syl-week ${w.status}${open === w.number ? " open" : ""}`}
                href={href({ page: "week", week: w.number })}
                aria-describedby={open === w.number ? "syl-goal" : undefined}
                onMouseEnter={() => setOpen(w.number)}
                onFocus={() => setOpen(w.number)}
              >
                <span className="syl-dot" aria-hidden="true" />
                <span className="label">Week {w.number}</span>
                <strong>{w.title}</strong>
              </a>
            </li>
          ))}
        </ol>
      </div>
      <p className="syl-hint">Swipe sideways to see all {WEEKS.length} weeks →</p>
      <p className="syl-hint syl-hint-hover">Point to a week to see its goal.</p>
      {/* The space under the timeline opens only while a week is open, and closes again after. */}
      <AnimatePresence initial={false}>
        {week && (
          <motion.div
            key="slot"
            className="syl-goal-slot"
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: reduce ? 0 : 0.35, ease: [0.2, 0.7, 0.2, 1] }}
          >
            <AnimatePresence mode="wait" initial={false}>
                <motion.div
                  key={week.number}
                  id="syl-goal"
                  className={`syl-goal phase-${week.phase}`}
                  role="status"
                  initial={reduce ? { opacity: 0 } : { opacity: 0, y: -12, scale: 0.98 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={reduce ? { opacity: 0 } : { opacity: 0, y: 8 }}
                  transition={{ duration: reduce ? 0.15 : 0.35, ease: [0.2, 0.7, 0.2, 1] }}
                >
                  <div className="syl-goal-scene">
                    <Suspense fallback={null}>
                      <WeekScene week={week.number} still={reduce} />
                    </Suspense>
                  </div>
                  <div className="syl-goal-text">
                    <motion.span className="label" initial={reduce ? false : { opacity: 0, x: -8 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.08 }}>
                      Week {week.number} · Phase {week.phase} · goal
                    </motion.span>
                    <motion.h3 initial={reduce ? false : { opacity: 0, x: -8 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.14 }}>
                      {week.deliverable}
                    </motion.h3>
                    <motion.p initial={reduce ? false : { opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.22 }}>
                      <span className="syl-goal-k">Key ideas</span> {week.topic}
                    </motion.p>
                  </div>
                </motion.div>
            </AnimatePresence>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export function About() {
  return (
    <>
      <Hero />

      <section>
        <div className="wrap">
          <Reveal className="section-head">
            <span className="label">The program</span>
            <h2>What ButterflAI 2.0 studies</h2>
          </Reveal>
          <div className="grid-2">
            <Reveal>
              <p>
                Sunspot groups appear in two bands, north and south of the equator. Each solar cycle, the bands start near 30° latitude and move toward the equator. A plot of
                latitude against time looks like butterfly wings. This is the <Term k="butterfly" />.
              </p>
              <p>
                ButterflAI 1.0 modeled <em>where</em> groups appear: the latitude distribution. It did not model <em>how many</em> appear. ButterflAI 2.0 models both. It
                treats each new group as one event in a <Term k="pointProcess" /> over latitude and time.
              </p>
              <p>
                Every model in the program, classical or neural, uses the same likelihood and the same scoreboard. Only the model shape changes.
              </p>
            </Reveal>
            <Reveal delay={0.08}>
              <div className="eq" aria-label="Core model equations">
                <span className="c"># latent toroidal belt (deterministic, learned)</span>{"\n"}
                B(λ, s) = A(s) · exp(−(λ − μ(s))² / 2w(s)²){"\n\n"}
                <span className="c"># buoyancy-threshold emission</span>{"\n"}
                Λ(λ, s) = c · softplus(B − B_crit)^α{"\n\n"}
                <span className="c"># point-process log-likelihood</span>{"\n"}
                log L = Σᵢ log Λ(λᵢ, sᵢ) − ∫∫ Λ dλ ds
              </div>
              <p style={{ marginTop: ".8rem", fontSize: ".92rem" }}>
                λ is latitude. <Term k="s">s</Term> is years since the wing crossed 15°. B_crit = 1 fixes the units of B. The integral term is the probability of no emergence where none happened.
              </p>
            </Reveal>
          </div>
        </div>
      </section>

      <hr className="rule" />

      <section>
        <div className="wrap">
          <Reveal className="section-head">
            <span className="label">Three questions</span>
            <h2>The program asks</h2>
          </Reveal>
          <div className="grid-3">
            {QUESTIONS.map((q, i) => (
              <Reveal key={q.n} delay={i * 0.08} className="panel">
                <div className="label" style={{ marginBottom: ".8rem" }}>Question {q.n}</div>
                <h3 style={{ marginBottom: ".6rem" }}>{q.text}</h3>
                <p style={{ marginBottom: 0 }}>{q.detail}</p>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      <hr className="rule" />

      <section>
        <div className="wrap">
          <Reveal className="section-head">
            <span className="label">Syllabus</span>
            <h2>Eight weeks, two phases</h2>
            <p className="lede">
              <strong>Phase A</strong> (weeks 1–4) builds a classical model. <strong>Phase B</strong> (weeks 5–8) replaces the belt with a neural network and tests for memory. Each phase ends with a scoreboard on held-out solar cycles.
            </p>
          </Reveal>
          <Reveal>
            <Syllabus />
          </Reveal>
        </div>
      </section>

      <hr className="rule" />

      <section id="credits">
        <div className="wrap">
          <Reveal className="section-head">
            <span className="label">Credits</span>
            <h2>Authors and acknowledgements</h2>
            <p className="lede">The course design, notebooks, model and data belong to their authors. My part is the completed homework and this site.</p>
          </Reveal>
          <div className="grid-2">
            <Reveal className="panel">
              <ul className="credit-list">
                <li>
                  <span className="credit-role">Course materials and notebooks</span>
                  <span className="credit-name">Andrés Muñoz-Jaramillo and the SwRI IDEA Lab</span>
                  <span>
                    <a href={LINKS.course}>SwRI-IDEA-Lab/butterflai2</a> · MIT License, © 2026 SwRI-IDEA-Lab
                  </span>
                </li>
                <li>
                  <span className="credit-role">Prior work</span>
                  <span className="credit-name">ButterflAI 1.0</span>
                  <span>
                    An 11-week program on the latitude distribution of emergence. Its classical model is used, unchanged, in Week 1. <a href={LINKS.legacy}>SwRI-IDEA-Lab/butterflai</a>
                  </span>
                </li>
                <li>
                  <span className="credit-role">Homework solutions and this website</span>
                  <span className="credit-name">Catherine Zheng (catou88)</span>
                </li>
              </ul>
            </Reveal>
            <Reveal className="panel" delay={0.08}>
              <ul className="credit-list">
                <li>
                  <span className="credit-role">Funding</span>
                  <span className="credit-name">NASA COFFIES DRIVE Science Center</span>
                  <span>
                    ButterflAI is part of NASA's Consequences Of Fields and Flows in the Interior and Exterior of the Sun (COFFIES) DRIVE Science Center, supported by Cooperative Agreement 80NSSC22M0162.
                  </span>
                </li>
                <li>
                  <span className="credit-role">Data</span>
                  <span className="credit-name">Composite sunspot group catalog</span>
                  <span>
                    Daily group measurements from historical and modern catalogs: RGO/GPR through cycle 20, and Debrecen DPD for cycles 21–23. Copied unchanged from ButterflAI 1.0.
                  </span>
                </li>
              </ul>
            </Reveal>
          </div>
        </div>
      </section>
    </>
  );
}
