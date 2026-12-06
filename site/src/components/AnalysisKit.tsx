import { useEffect, type MouseEvent, type ReactNode } from "react";
import { motion, useAnimate, useInView, useReducedMotion } from "motion/react";
import { Figure, type FigureInfo } from "./Figure";
import { Reveal } from "./Reveal";

// The shared layout of an analysis page (Week 1 is the reference). Each step has the rows Purpose,
// Method, Variables and Formula, then a diagram, a chart or a notebook figure, then a Result box.
// Steps are numbered continuously through the page: give each stage's first number to <Steps>.

// A formula. `terms` explains each symbol and comes first; each line uses only symbols defined above it.
export interface EqSpec {
  lines: ReactNode[];
  terms: [ReactNode, ReactNode][];
}

export interface Fig extends FigureInfo {
  read: ReactNode;
}

// A diagram drawn on the page (not a notebook figure), with the same caption and reading guide.
export interface Diagram {
  title: string;
  caption: string;
  node: ReactNode;
  read: ReactNode;
}

export function DiagramBox({ d }: { d: Diagram }) {
  return (
    <Reveal className="rfig wide">
      <figure className="diag-fig">
        {d.node}
        <figcaption>
          <b>{d.title}</b>
          {d.caption}
        </figcaption>
      </figure>
      <div className="rfig-read">
        <h4>How to read it</h4>
        {d.read}
      </div>
    </Reveal>
  );
}

// One step of the analysis. The purpose, the method and the formula are reading text on the page. Only
// the figure (or chart) sits in a glass box. The result closes the step.
export interface Step {
  title: string;
  task?: number;
  purpose: ReactNode;
  method: ReactNode;
  math?: EqSpec;
  fig?: Fig;
  diagram?: Diagram;
  chart?: ReactNode;
  result: ReactNode[];
  // What the result leaves open, and thus why the next step exists. Shown after the result, and again
  // at the top of the next step as "From step N".
  nextStep?: ReactNode;
}

// One labelled row of a step. All rows share one label column, so the text of every row starts at the
// same edge.
export function Row({ k, children }: { k: string; children: ReactNode }) {
  return (
    <div className="astep-row">
      <span className="astep-k">{k}</span>
      <div className="astep-v">{children}</div>
    </div>
  );
}

export function FigureBox({ fig }: { fig: Fig }) {
  return (
    <Reveal className={`rfig${fig.wide ? " wide" : ""}`}>
      <Figure fig={fig} />
      <div className="rfig-read">
        <h4>How to read it</h4>
        {fig.read}
      </div>
    </Reveal>
  );
}

// The link from one step to the next: where the reader goes, and the question carried over.
export interface StepLink {
  n: number;
  title: string;
  next?: ReactNode;
}

const pad = (n: number) => String(n).padStart(2, "0");

export function AnalysisStep({ s, n, prev, follow }: { s: Step; n: number; prev?: StepLink; follow?: StepLink | { href: string; label: string } }) {
  return (
    <article className="astep" id={`step-${n}`}>
      <Reveal className="astep-head">
        <span className="astep-n" aria-hidden="true">{String(n).padStart(2, "0")}</span>
        <div>
          <h3>
            <span className="sr-only">Step {n}: </span>
            {s.title}
          </h3>
          {s.task && <span className="astep-task">Notebook task {s.task}</span>}
        </div>
      </Reveal>
      <Reveal className="astep-body">
        {prev?.next && (
          <FromStep n={n} prev={prev.n}>
            {prev.next}
          </FromStep>
        )}
        <Row k="Purpose">
          <p>{s.purpose}</p>
        </Row>
        <Row k="Method">
          <p>{s.method}</p>
        </Row>
        {s.math && (
          <Row k="Variables">
            <dl className="eq-terms">
              {s.math.terms.map(([sym, mean], i) => (
                <div key={i}>
                  <dt>{sym}</dt>
                  <dd>{mean}</dd>
                </div>
              ))}
            </dl>
          </Row>
        )}
        {s.math && (
          <Row k="Formula">
            <div className="eq" role="math">
              {s.math.lines.map((l, i) => (
                <div key={i}>{l}</div>
              ))}
            </div>
          </Row>
        )}
      </Reveal>
      {s.diagram && <DiagramBox d={s.diagram} />}
      {s.chart}
      {s.fig && <FigureBox fig={s.fig} />}
      <Reveal className="astep-result">
        <span className="astep-k">Result</span>
        {s.result.map((r, i) => (
          <p key={i}>{r}</p>
        ))}
      </Reveal>
      {s.nextStep && <NextStep text={s.nextStep} follow={follow} />}
    </article>
  );
}


// Smooth scroll to a step without changing the hash route of the page.
const jump = (id: string) => (e: MouseEvent) => {
  const el = document.getElementById(id);
  if (!el) return;
  e.preventDefault();
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY - 120, behavior: reduce ? "auto" : "smooth" });
};

// A slow gold glow, once, when the element scrolls into view: the Next-step box, and the "From step"
// row that picks up its question in the next step. The link replays the glow on the row it goes to.
const GLOW_OFF = "0 0 0 0 #ffc56b00";
const GLOW_ON = "0 0 0 1px #ffc56b8c, 0 0 32px 2px #ffaa3c59";
const glowIn = { boxShadow: [GLOW_OFF, GLOW_ON, GLOW_ON, GLOW_OFF] };
const glowTime = { duration: 5.5, times: [0, 0.15, 0.75, 1], ease: "easeInOut" as const, delay: 0.35 };

// Glow each time the element comes into view, scrolling down or up. `replayOn` names a step id: a
// Next-step link to that id replays the glow at once.
function useGlow<T extends HTMLElement>(replayOn?: string) {
  const reduce = useReducedMotion();
  const [scope, animate] = useAnimate<T>();
  const inView = useInView(scope, { margin: "-12% 0px -12% 0px" });
  useEffect(() => {
    if (reduce || !scope.current) return;
    // In view: the full glow. Out of view: fade any glow that is still on, so the next entry starts dark.
    if (inView) animate(scope.current, glowIn, glowTime);
    else animate(scope.current, { boxShadow: GLOW_OFF }, { duration: 0.4 });
  }, [inView, reduce, animate, scope]);
  useEffect(() => {
    if (reduce || !replayOn) return;
    const on = (e: Event) => {
      if ((e as CustomEvent<string>).detail === replayOn && scope.current) animate(scope.current, glowIn, { ...glowTime, delay: 0.6 });
    };
    window.addEventListener("astep-glow", on);
    return () => window.removeEventListener("astep-glow", on);
  }, [replayOn, reduce, animate, scope]);
  return scope;
}

function NextStep({ text, follow }: { text: ReactNode; follow?: StepLink | { href: string; label: string } }) {
  const reduce = useReducedMotion();
  const link =
    follow && "n" in follow
      ? { href: `#step-${follow.n}`, id: `step-${follow.n}`, label: `Step ${pad(follow.n)} · ${follow.title}` }
      : follow
        ? { href: follow.href, id: follow.href.replace(/^#/, ""), label: follow.label }
        : null;
  const glow = useGlow<HTMLDivElement>();
  return (
    <motion.div
      ref={glow}
      className="astep-next"
      style={{ boxShadow: GLOW_OFF }}
      initial={reduce ? false : { opacity: 0, y: 24 }}
      whileInView={reduce ? undefined : { opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "0px 0px -80px 0px" }}
      transition={{ duration: 0.6, ease: [0.2, 0.7, 0.2, 1] }}
    >
      <span className="astep-k">Next step</span>
      <div className="astep-v">
        <p>{text}</p>
        {link && (
          <a
            className="astep-next-link"
            href={link.href}
            onClick={(e) => {
              jump(link.id)(e);
              window.dispatchEvent(new CustomEvent("astep-glow", { detail: link.id }));
            }}
          >
            <span>{link.label}</span>
            <span className="astep-next-arrow" aria-hidden="true">↓</span>
          </a>
        )}
      </div>
    </motion.div>
  );
}

// The "From step N" row. It glows when it comes into view, and again when a Next-step link points to it.
function FromStep({ n, prev, children }: { n: number; prev: number; children: ReactNode }) {
  const glow = useGlow<HTMLDivElement>(`step-${n}`);
  return (
    <div ref={glow} className="astep-row astep-from" style={{ boxShadow: GLOW_OFF }}>
      <span className="astep-k">
        <a href={`#step-${prev}`} onClick={jump(`step-${prev}`)} aria-label={`Back to step ${prev}`}>
          ↑ From step {pad(prev)}
        </a>
      </span>
      <div className="astep-v">
        <p>{children}</p>
      </div>
    </div>
  );
}

// The steps of one stage. `start` is the number of the first step (steps are numbered through the page).
// `all` is every step of the page in order (for the links across stages); `end` is where the last step leads.
export function Steps({ steps, start, all, end }: { steps: Step[]; start: number; all?: Step[]; end?: { href: string; label: string } }) {
  const flat = all ?? steps;
  const offset = all ? 0 : start - 1;
  const link = (k: number): StepLink | undefined => {
    const i = k - 1 - offset;
    return i >= 0 && i < flat.length ? { n: k, title: flat[i].title, next: flat[i].nextStep } : undefined;
  };
  return (
    <div className="asteps">
      {steps.map((s, i) => {
        const n = start + i;
        return <AnalysisStep key={s.title} s={s} n={n} prev={link(n - 1)} follow={link(n + 1) ?? end} />;
      })}
    </div>
  );
}

// The first step number of each stage, from the stage order and the step lists.
export function stageStarts<K extends string>(order: K[], all: Record<K, Step[]>): Record<K, number> {
  const out = {} as Record<K, number>;
  let n = 1;
  for (const k of order) {
    out[k] = n;
    n += all[k].length;
  }
  return out;
}

// Questions and answers: one group for each discussion cell of the notebook.
export interface QaGroup {
  title: string;
  items: [string, ReactNode][];
}

export function QaList({ groups }: { groups: QaGroup[] }) {
  return (
    <>
      {groups.map((g) => (
        <Reveal key={g.title} className="qa-group">
          <h3 className="qa-title">{g.title}</h3>
          <div className="qa-list">
            {g.items.map(([q, a]) => (
              <details key={q} className="qa">
                <summary>{q}</summary>
                <div className="qa-a">{a}</div>
              </details>
            ))}
          </div>
        </Reveal>
      ))}
    </>
  );
}

// Assumptions and limits: cards in rows of three on wide screens. Give a multiple of three if possible.
export function LimitsGrid({ items }: { items: [string, ReactNode][] }) {
  return (
    <div className="limits-grid">
      {items.map(([t, b], i) => (
        <Reveal key={t} delay={(i % 3) * 0.05} className="panel">
          <h3 style={{ fontSize: "1.08rem", marginBottom: ".5rem" }}>{t}</h3>
          <p style={{ marginBottom: 0, fontSize: ".95rem" }}>{b}</p>
        </Reveal>
      ))}
    </div>
  );
}
