import type { ReactNode } from "react";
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

export function AnalysisStep({ s, n }: { s: Step; n: number }) {
  return (
    <article className="astep">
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
      {s.nextStep && (
        <div className="astep-body">
          <Row k="Next step"><p>{s.nextStep}</p></Row>
        </div>
      )}
    </article>
  );
}


// The steps of one stage. `start` is the number of the first step (steps are numbered through the page).
export function Steps({ steps, start }: { steps: Step[]; start: number }) {
  return (
    <div className="asteps">
      {steps.map((s, i) => (
        <AnalysisStep key={s.title} s={s} n={start + i} />
      ))}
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
