import { useEffect, useMemo, useState } from "react";
import { motion, useReducedMotion } from "motion/react";
import { ButterflyStrip } from "../components/ButterflyStrip";
import { Reveal } from "../components/Reveal";
import { SunDisk } from "../components/SunDisk";
import { createClock, type SunIndex } from "../components/sunClock";
import { asset } from "../data/load";
import { Term } from "../components/Term";
import { LINKS, QUESTIONS, WEEKS } from "../content/program";
import { href } from "../router";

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
            <div className="syl">
              <div className="syl-line" aria-hidden="true" />
              <div className="syl-scroll">
                <div className="syl-phases" aria-hidden="true">
                  <span>Phase A · classical</span>
                  <span>Phase B · neural</span>
                </div>
                <ol className="syl-track">
                  <span className="syl-progress" aria-hidden="true" style={{ left: `${50 / WEEKS.length}%`, width: `${(100 * Math.max(0, WEEKS.map((w) => w.status).lastIndexOf("full"))) / WEEKS.length}%` }} />
                  {WEEKS.map((w) => (
                    <li key={w.number}>
                      <a className={`syl-week ${w.status}`} href={href({ page: "week", week: w.number })} title={w.deliverable}>
                        <span className="syl-dot" aria-hidden="true" />
                        <span className="label">Week {w.number}</span>
                        <strong>{w.title}</strong>
                        <span className={`status status-${w.status}`}>{w.status === "full" ? "Ready" : w.status === "stub" ? "Soon" : "Empty"}</span>
                      </a>
                    </li>
                  ))}
                </ol>
              </div>
              <p className="syl-hint">Swipe sideways to see all {WEEKS.length} weeks →</p>
            </div>
          </Reveal>
        </div>
      </section>

      <hr className="rule" />

      <section>
        <div className="wrap">
          <div className="grid-2">
            <Reveal className="panel">
              <div className="label" style={{ marginBottom: ".8rem" }}>My participation</div>
              <h2 style={{ fontSize: "1.8rem", marginBottom: "1rem" }}>Catherine Zheng</h2>
              <p>
                I am a participant in ButterflAI 2.0. I completed Homework 1–6 (Tasks 1–67) in my fork of the course repository. Each homework has an executed notebook, a results report and a metrics file.
              </p>
              <p>This site explains that work in plain language. Weeks 1 to 6 are complete. Weeks 7 and 8 will follow.</p>
              <p style={{ marginBottom: 0 }}>
                GitHub: <a href={LINKS.profile}>catou88</a> · Fork: <a href={LINKS.fork}>catou88/butterflai2</a>
              </p>
            </Reveal>
            <Reveal className="panel" delay={0.08}>
              <div className="label" style={{ marginBottom: ".8rem" }}>How to read this site</div>
              <ul className="checklist" style={{ marginTop: ".4rem" }}>
                <li>Each tab is one week. Weeks 1 to 6 are complete. Weeks 7 and 8 are still to come.</li>
                <li>Words with a dashed underline have a definition. Point to them or select them.</li>
                <li>Numbers come from the files I submitted, at the precision those files report.</li>
                <li>Each week says what the results show, and also what they do not show.</li>
              </ul>
            </Reveal>
          </div>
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
