import { useState } from "react";
import { motion, useInView, useReducedMotion } from "motion/react";
import { useRef } from "react";
import { Toggle, useWidth } from "./chartKit";

// Diagrams for the Week 8 page. Scoreboard 2 has no notebook and no results yet. Thus, every number drawn
// here comes from an earlier week (passed in by the page from that week's metrics.json, or copied from its
// REPORT.md by the page). The experiment menu is the course plan; it is marked "Schematic".

const EASE = [0.16, 1, 0.3, 1] as const;
const C = { north: "var(--north)", south: "var(--south)", ink: "var(--ink)", ink2: "var(--ink-2)", muted: "var(--muted)", grid: "#1d1a26", gold: "var(--gold)", amber: "var(--amber)", line: "var(--line)" };

const lin = (d0: number, d1: number, r0: number, r1: number) => (v: number) => r0 + ((v - d0) / (d1 - d0)) * (r1 - r0);
const log10 = Math.log10;

function useDraw<T extends Element>() {
  const ref = useRef<T>(null);
  const seen = useInView(ref, { once: true, amount: 0.3 });
  return [ref, seen] as const;
}

/* ── Diagram A: the eight weeks as one road ─────────────────────────────── */

export interface RoadWeek {
  n: number;
  short: string; // a short title for the node
  title: string;
  model: string;
  score: string; // the headline number, as text, in its own unit
  tag: string; // a short form of the headline number, drawn under the node
  scope: string; // what the score was measured on
  done: boolean;
}

export function RoadMap({ weeks }: { weeks: RoadWeek[] }) {
  const reduce = useReducedMotion();
  const [box, W] = useWidth<HTMLDivElement>();
  const [ref, seen] = useDraw<HTMLDivElement>();
  const [sel, setSel] = useState(4);
  const narrow = W < 620;
  const H = narrow ? 150 : 176;
  const M = { left: narrow ? 22 : 40, right: narrow ? 22 : 40 };
  const x = lin(1, weeks.length, M.left, W - M.right);
  const yTrack = narrow ? 64 : 72;
  const lastDone = Math.max(...weeks.filter((w) => w.done).map((w) => w.n));
  const w = weeks.find((k) => k.n === sel) ?? weeks[0];

  return (
    <div className="diagram" ref={box}>
      <div className="chart-controls">
        <span className="chart-hint">
          Select a week. Each score uses the ruler of its own week. Do not compare the numbers across weeks.
        </span>
      </div>
      <div ref={ref}>
        <svg width={W} height={H} role="img" aria-label="The eight weeks of the program as a line of circles. Weeks 1 to 7 have results. Week 8 has no result yet.">
          {/* Phase bands */}
          {[
            { a: 1, b: 4, t: "Phase A · Classical" },
            { a: 5, b: 8, t: "Phase B · AI" },
          ].map((p) => (
            <g key={p.t}>
              <line x1={x(p.a) - 10} x2={x(p.b) + 10} y1={16} y2={16} stroke={C.line} />
              <text className="axis-title" x={(x(p.a) + x(p.b)) / 2} y={11} textAnchor="middle" style={{ fontSize: 11 }}>
                {p.t}
              </text>
            </g>
          ))}
          {/* The track: solid to the last week with results, dashed to Week 8. */}
          <line x1={x(1)} x2={x(weeks.length)} y1={yTrack} y2={yTrack} stroke={C.line} strokeWidth={2} strokeDasharray="4 6" />
          <motion.line
            x1={x(1)}
            y1={yTrack}
            y2={yTrack}
            initial={false}
            animate={{ x2: seen || reduce ? x(lastDone) : x(1) }}
            transition={{ duration: reduce ? 0 : 1.4, ease: EASE }}
            stroke={C.gold}
            strokeWidth={2.4}
          />
          {weeks.map((k) => {
            const on = k.n === sel;
            return (
              <g
                key={k.n}
                className="w8-node"
                role="button"
                tabIndex={0}
                aria-pressed={on}
                aria-label={`Week ${k.n}: ${k.title}`}
                onClick={() => setSel(k.n)}
                onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && (e.preventDefault(), setSel(k.n))}
              >
                <circle cx={x(k.n)} cy={yTrack} r={22} fill="transparent" />
                <circle
                  cx={x(k.n)}
                  cy={yTrack}
                  r={on ? 15 : 12}
                  fill={k.done ? (on ? C.gold : "#15131c") : "#0b0a11"}
                  stroke={k.done ? C.gold : C.muted}
                  strokeWidth={1.6}
                  strokeDasharray={k.done ? undefined : "3 3"}
                />
                <text x={x(k.n)} y={yTrack + 4} textAnchor="middle" style={{ font: "600 12px var(--font-mono)", fill: on && k.done ? "#1a0d03" : k.done ? C.ink : C.muted }}>
                  {k.n}
                </text>
                {!narrow && (
                  <text x={x(k.n)} y={yTrack + 38} textAnchor="middle" className="axis-title" style={{ fontSize: 11, fill: on ? C.gold : C.ink2 }}>
                    {k.short}
                  </text>
                )}
                <text x={x(k.n)} y={yTrack + (narrow ? 38 : 56)} textAnchor="middle" style={{ font: "11px var(--font-mono)", fill: k.done ? C.muted : C.amber }}>
                  {k.done ? (narrow ? "" : k.tag) : "not run"}
                </text>
              </g>
            );
          })}
        </svg>
      </div>
      <dl className="diag-read">
        <div>
          <dt>Week</dt>
          <dd>
            <a href={`#/week/${w.n}`}>
              Week {w.n} · {w.title}
            </a>
          </dd>
        </div>
        <div>
          <dt>Model or result</dt>
          <dd>{w.model}</dd>
        </div>
        <div>
          <dt>Headline number</dt>
          <dd className={w.done ? "hot" : undefined}>{w.score}</dd>
        </div>
        <div>
          <dt>Measured on</dt>
          <dd>{w.scope}</dd>
        </div>
      </dl>
    </div>
  );
}

/* ── Diagram B: development folds and the single reveal ─────────────────── */

type CellState = "train" | "held" | "sealed" | "scored" | "unused";
const CELL_FILL: Record<CellState, string> = { train: "rgba(102,198,228,.55)", held: "var(--gold)", sealed: "url(#w8-hatch)", scored: "var(--amber)", unused: "transparent" };
const CELL_LABEL: Record<CellState, string> = { train: "Training wing", held: "Held-out wing (scored in this fold)", sealed: "Withheld wing (sealed)", scored: "Withheld wing (scored once)", unused: "Not used by this profile" };

export function RevealDiagram({ dev, withheld, tasteWings, tasteFolds }: { dev: number[]; withheld: number[]; tasteWings: string[]; tasteFolds: number[] }) {
  const reduce = useReducedMotion();
  const [box, W] = useWidth<HTMLDivElement>();
  const [mode, setMode] = useState<"full" | "taste" | "reveal">("full");
  const [fold, setFold] = useState<Record<"full" | "taste", number>>({ full: dev[0], taste: tasteFolds[0] });
  const cycles = [...dev, ...withheld].sort((a, b) => a - b);
  const narrow = W < 560;
  const M = { top: 22, left: narrow ? 30 : 64, right: 8 };
  const cw = (W - M.left - M.right) / cycles.length;
  const ch = narrow ? 34 : 42;
  const H = M.top + 2 * ch + 30;

  const state = (cycle: number, hemi: "N" | "S"): CellState => {
    if (withheld.includes(cycle)) return mode === "reveal" ? "scored" : "sealed";
    if (mode === "reveal") return "train";
    if (mode === "taste" && !tasteWings.includes(`${cycle}${hemi}`)) return "unused";
    return cycle === fold[mode] ? "held" : "train";
  };
  const counts = { train: 0, held: 0, sealed: 0, scored: 0, unused: 0 } as Record<CellState, number>;
  cycles.forEach((c) => (["N", "S"] as const).forEach((h) => counts[state(c, h)]++));
  const folds = mode === "full" ? dev : mode === "taste" ? tasteFolds : [];

  return (
    <div className="diagram" ref={box}>
      <div className="chart-controls">
        <Toggle
          label="Scoring protocol"
          value={mode}
          onChange={setMode}
          options={[
            { v: "full", label: "Weeks 3–4" },
            { v: "taste", label: "Weeks 5–7 (taste)" },
            { v: "reveal", label: "Week 8 reveal (plan)" },
          ]}
        />
        {folds.length > 0 && (
          <div className="w8-folds" role="group" aria-label="Held-out cycle of the fold">
            <span className="chart-hint">Fold:</span>
            {folds.map((f) => (
              <button key={f} type="button" className="diag-btn" aria-pressed={fold[mode as "full" | "taste"] === f} onClick={() => setFold({ ...fold, [mode]: f })}>
                {f}
              </button>
            ))}
          </div>
        )}
      </div>
      <svg width={W} height={H} role="img" aria-label="Cycles 12 to 23, north and south. Each cell shows how the wing is used under the selected protocol.">
        <defs>
          <pattern id="w8-hatch" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
            <rect width="6" height="6" fill="#120f18" />
            <line x1="0" y1="0" x2="0" y2="6" stroke="#6b3a24" strokeWidth="2.5" />
          </pattern>
        </defs>
        {(["N", "S"] as const).map((h, r) => (
          <text key={h} className="axis-title" x={M.left - 8} y={M.top + r * ch + ch / 2 + 4} textAnchor="end">
            {narrow ? h : h === "N" ? "North" : "South"}
          </text>
        ))}
        {cycles.map((c, i) => (
          <g key={c}>
            {(["N", "S"] as const).map((h, r) => {
              const st = state(c, h);
              return (
                <motion.rect
                  key={h}
                  x={M.left + i * cw + 2}
                  y={M.top + r * ch + 2}
                  width={cw - 4}
                  height={ch - 4}
                  rx={5}
                  initial={false}
                  animate={{ fill: CELL_FILL[st] }}
                  transition={{ duration: reduce ? 0 : 0.35 }}
                  stroke={st === "unused" ? C.grid : st === "sealed" ? "#a0522d" : "transparent"}
                  strokeDasharray={st === "unused" ? "3 3" : undefined}
                >
                  <title>{`${c}${h}: ${CELL_LABEL[st]}`}</title>
                </motion.rect>
              );
            })}
            <text className="axis" x={M.left + i * cw + cw / 2} y={M.top + 2 * ch + 16} textAnchor="middle" style={{ font: "11px var(--font-mono)", fill: withheld.includes(c) ? "#d9774a" : C.muted }}>
              {c}
            </text>
          </g>
        ))}
      </svg>
      <div className="w8-legend">
        {(Object.keys(CELL_LABEL) as CellState[])
          .filter((k) => counts[k] > 0)
          .map((k) => (
            <span key={k}>
              <i className={`w8-sw w8-sw-${k}`} />
              {CELL_LABEL[k]}
            </span>
          ))}
      </div>
      <dl className="diag-read">
        <div>
          <dt>Training wings</dt>
          <dd>{counts.train}</dd>
        </div>
        <div>
          <dt>Scored wings in this view</dt>
          <dd className="hot">{counts.held + counts.scored}</dd>
        </div>
        <div>
          <dt>Sealed wings</dt>
          <dd>{counts.sealed}</dd>
        </div>
        <div>
          <dt>Status</dt>
          <dd>{mode === "reveal" ? "Plan. Not run yet." : "Done. Scores on the week pages."}</dd>
        </div>
      </dl>
    </div>
  );
}

/* ── Diagram C: the experiment menu as one-knob variants ────────────────── */

export interface MenuKnob {
  key: string;
  label: string;
  values: string;
  question: string;
  evidence: string;
  result?: string; // the Week 8 development result for this knob (taste profile)
}

export interface BoardBar {
  label: string;
  gain: number; // positive = better than the baseline
  se: number;
  better: string;
  floor?: number; // Week 8: the row's resolution floor. A row whose gain is inside it is a tie.
  verdict?: "better" | "tie" | "worse";
}

export function MenuDiagram({ knobs, week4, week8 }: { knobs: MenuKnob[]; week4: BoardBar[]; week8?: BoardBar[] }) {
  const reduce = useReducedMotion();
  const [box, W] = useWidth<HTMLDivElement>();
  const [ref, seen] = useDraw<HTMLDivElement>();
  const [mode, setMode] = useState<"menu" | "week4" | "week8">(week8 ? "week8" : "menu");
  const [sel, setSel] = useState(0);
  const narrow = W < 620;

  return (
    <div className="diagram" ref={box}>
      <div className="chart-controls">
        <Toggle
          label="Menu or real example"
          value={mode}
          onChange={setMode}
          options={[
            ...(week8 ? [{ v: "week8" as const, label: "Week 8 board (real)" }] : []),
            { v: "menu", label: "Scoreboard 2 menu" },
            { v: "week4", label: "Week 4 board (real)" },
          ]}
        />
        <span className="chart-hint">
          {mode === "menu"
            ? "Schematic. The knobs come from the course plan and the released notebook."
            : mode === "week8"
              ? "Real data: the 16 Week 8 one-knob variants against the neural reference. Taste profile, 2 scored wings. Grey band = the row's floor."
              : "Real data: the Week 4 one-knob ablations, 18 wings, LOCO."}
        </span>
      </div>
      <div ref={ref}>
        {mode === "menu" ? (
          <MenuHub knobs={knobs} W={W} narrow={narrow} sel={sel} setSel={setSel} seen={seen || !!reduce} />
        ) : mode === "week8" && week8 ? (
          <FloorBars rows={week8} W={W} narrow={narrow} />
        ) : (
          <BoardBars rows={week4} W={W} narrow={narrow} />
        )}
      </div>
      {mode === "menu" && (
        <dl className="diag-read">
          <div>
            <dt>Knob</dt>
            <dd>{knobs[sel].label}</dd>
          </div>
          <div>
            <dt>One question</dt>
            <dd>{knobs[sel].question}</dd>
          </div>
          <div>
            <dt>Earlier evidence</dt>
            <dd>{knobs[sel].evidence}</dd>
          </div>
          <div>
            <dt>Scoreboard 2 result</dt>
            <dd className="hot">{knobs[sel].result ?? "Not run yet"}</dd>
          </div>
        </dl>
      )}
    </div>
  );
}

function MenuHub({ knobs, W, narrow, sel, setSel, seen }: { knobs: MenuKnob[]; W: number; narrow: boolean; sel: number; setSel: (i: number) => void; seen: boolean }) {
  const row = narrow ? 34 : 38;
  const H = knobs.length * row + 16;
  const hub = { x: narrow ? 50 : 90, y: H / 2 };
  const xKnob = narrow ? 120 : 220;
  return (
    <svg width={W} height={H} role="img" aria-label="The baseline in the centre, with one line to each knob of the experiment menu.">
      {knobs.map((k, i) => {
        const y = 8 + i * row + row / 2;
        const on = i === sel;
        return (
          <g
            key={k.key}
            className="w8-node"
            role="button"
            tabIndex={0}
            aria-pressed={on}
            aria-label={`${k.label}: ${k.question}`}
            onClick={() => setSel(i)}
            onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && (e.preventDefault(), setSel(i))}
          >
            <motion.path
              d={`M${hub.x + 34},${hub.y} C${(hub.x + xKnob) / 2},${hub.y} ${(hub.x + xKnob) / 2},${y} ${xKnob - 8},${y}`}
              fill="none"
              stroke={on ? C.gold : C.line}
              strokeWidth={on ? 2 : 1.4}
              strokeDasharray={k.key === "mesh" ? "4 4" : undefined}
              initial={false}
              animate={{ pathLength: seen ? 1 : 0 }}
              transition={{ duration: 0.9, delay: i * 0.06, ease: EASE }}
            />
            <rect x={xKnob - 6} y={y - row / 2 + 4} width={W - xKnob} height={row - 8} rx={6} fill={on ? "rgba(255,197,107,.08)" : "transparent"} />
            <circle cx={xKnob} cy={y} r={4} fill={on ? C.gold : C.muted} />
            <text x={xKnob + 12} y={y + 4} className="diag-label" style={{ fill: on ? C.gold : C.ink, fontSize: narrow ? 12 : 13 }}>
              {k.label}
            </text>
            {!narrow && (
              <text x={xKnob + 200} y={y + 4} style={{ font: "11px var(--font-mono)", fill: C.muted }}>
                {k.values}
              </text>
            )}
          </g>
        );
      })}
      <rect x={hub.x - 40} y={hub.y - 22} width={80} height={44} rx={10} fill="#15131c" stroke={C.south} />
      <text x={hub.x} y={hub.y - 3} textAnchor="middle" className="diag-label" style={{ fill: C.south, fontSize: 12 }}>
        baseline
      </text>
      <text x={hub.x} y={hub.y + 12} textAnchor="middle" style={{ font: "10px var(--font-mono)", fill: C.muted }}>
        one knob
      </text>
    </svg>
  );
}

function BoardBars({ rows, W, narrow }: { rows: BoardBar[]; W: number; narrow: boolean }) {
  const row = 24;
  const M = { top: 10, bottom: 34, left: narrow ? 120 : 190, right: 16 };
  const H = M.top + rows.length * row + M.bottom;
  const lo = Math.min(-1.3, ...rows.map((r) => r.gain - r.se));
  const hi = Math.max(1, ...rows.map((r) => r.gain + r.se));
  const x = lin(lo, hi, M.left, W - M.right);
  const ticks = [-1, -0.5, 0, 0.5, 1];
  return (
    <svg width={W} height={H} role="img" aria-label="Bar chart of the gain of each Week 4 one-knob ablation over the baseline, with one standard error.">
      {ticks.map((t) => (
        <g key={t} className="axis">
          <line x1={x(t)} x2={x(t)} y1={M.top} y2={H - M.bottom} stroke={t === 0 ? C.muted : C.grid} />
          <text x={x(t)} y={H - M.bottom + 14} textAnchor="middle">
            {t > 0 ? `+${t}` : t}
          </text>
        </g>
      ))}
      <text className="axis-title" x={(M.left + W - M.right) / 2} y={H - 4} textAnchor="middle">
        gain over the baseline (nats per hemicycle-year, + = better)
      </text>
      {rows.map((r, i) => {
        const y = M.top + i * row + row / 2;
        const good = r.gain - r.se > 0;
        return (
          <g key={r.label}>
            <text x={M.left - 8} y={y + 4} textAnchor="end" style={{ font: "11px var(--font-mono)", fill: good ? C.ink : C.muted }}>
              {r.label}
            </text>
            <rect x={Math.min(x(0), x(r.gain))} y={y - 6} width={Math.abs(x(r.gain) - x(0))} height={12} rx={2} fill={good ? C.south : r.gain < 0 ? C.north : C.muted} opacity={0.85}>
              <title>{`${r.label}: ${r.gain >= 0 ? "+" : ""}${r.gain.toFixed(3)} ± ${r.se.toFixed(3)}, better on ${r.better} wings`}</title>
            </rect>
            <line x1={x(r.gain - r.se)} x2={x(r.gain + r.se)} y1={y} y2={y} stroke={C.ink} strokeWidth={1.2} />
          </g>
        );
      })}
    </svg>
  );
}

// The Week 8 board: gains run from about −82 to +11, so the axis is a signed square root. Each row draws its
// own floor as a grey band around zero; a bar that ends inside its band is a tie.
function FloorBars({ rows, W, narrow }: { rows: BoardBar[]; W: number; narrow: boolean }) {
  const row = 24;
  const M = { top: 10, bottom: 34, left: narrow ? 128 : 190, right: 16 };
  const H = M.top + rows.length * row + M.bottom;
  const f = (v: number) => Math.sign(v) * Math.sqrt(Math.abs(v));
  const lo = Math.min(...rows.map((r) => f(Math.min(r.gain, -(r.floor ?? 0))))) - 0.3;
  const hi = Math.max(...rows.map((r) => f(Math.max(r.gain, r.floor ?? 0)))) + 0.3;
  const x0 = lin(lo, hi, M.left, W - M.right);
  const x = (v: number) => x0(f(v));
  const ticks = [-64, -16, -4, -1, 0, 1, 4, 16].filter((t) => f(t) >= lo && f(t) <= hi);
  const colour = (r: BoardBar) => (r.verdict === "better" ? C.south : r.verdict === "worse" ? C.north : C.muted);
  return (
    <svg width={W} height={H} role="img" aria-label="Bar chart of the gain of each Week 8 one-knob variant over the neural reference, each with its own resolution floor.">
      {ticks.map((t) => (
        <g key={t} className="axis">
          <line x1={x(t)} x2={x(t)} y1={M.top} y2={H - M.bottom} stroke={t === 0 ? C.muted : C.grid} />
          <text x={x(t)} y={H - M.bottom + 14} textAnchor="middle">
            {t > 0 ? `+${t}` : t}
          </text>
        </g>
      ))}
      <text className="axis-title" x={(M.left + W - M.right) / 2} y={H - 4} textAnchor="middle">
        gain over the reference (nats per hemicycle-year, + = better, square-root axis)
      </text>
      {rows.map((r, i) => {
        const y = M.top + i * row + row / 2;
        const fl = r.floor ?? 0;
        return (
          <g key={r.label}>
            <rect x={x(-fl)} y={y - 9} width={x(fl) - x(-fl)} height={18} fill={C.grid} opacity={0.55} rx={2} />
            <text x={M.left - 8} y={y + 4} textAnchor="end" style={{ font: "11px var(--font-mono)", fill: r.verdict === "tie" ? C.muted : C.ink }}>
              {r.label}
            </text>
            <rect x={Math.min(x(0), x(r.gain))} y={y - 5} width={Math.abs(x(r.gain) - x(0))} height={10} rx={2} fill={colour(r)} opacity={0.9}>
              <title>{`${r.label}: ${r.gain >= 0 ? "+" : ""}${r.gain.toFixed(4)} ± ${r.se.toFixed(4)}, floor ${fl.toFixed(4)}, ${r.verdict}`}</title>
            </rect>
          </g>
        );
      })}
    </svg>
  );
}

/* ── Diagram D: what a leak buys, against an honest gain ────────────────── */

export interface LeakBar {
  label: string;
  week: number;
  value: number; // nats per hemicycle-year, positive
  text: string;
  kind: "leak" | "honest";
  note: string;
}

export function LeakLadder({ rows }: { rows: LeakBar[] }) {
  const [box, W] = useWidth<HTMLDivElement>();
  const [sel, setSel] = useState(0);
  const narrow = W < 620;
  const row = 30;
  const M = { top: 8, bottom: 36, left: narrow ? 128 : 250, right: narrow ? 56 : 80 };
  const H = M.top + rows.length * row + M.bottom;
  const x = (v: number) => lin(-2, log10(300), M.left, W - M.right)(log10(Math.max(v, 0.01)));
  const ticks = [0.01, 0.1, 1, 10, 100];
  const r = rows[sel];
  return (
    <div className="diagram" ref={box}>
      <div className="chart-controls">
        <span className="chart-hint">Real values from the week reports. Log scale. Select a bar. The profiles differ (see the notes), so read the order of size, not the exact ratio.</span>
      </div>
      <svg width={W} height={H} role="img" aria-label="Bars on a log scale: the score that each protocol violation bought, and the best honest gain of Week 4.">
        {ticks.map((t) => (
          <g key={t} className="axis">
            <line x1={x(t)} x2={x(t)} y1={M.top} y2={H - M.bottom} stroke={C.grid} />
            <text x={x(t)} y={H - M.bottom + 14} textAnchor="middle">
              {t}
            </text>
          </g>
        ))}
        <text className="axis-title" x={(M.left + W - M.right) / 2} y={H - 4} textAnchor="middle">
          score bought (nats per hemicycle-year, log scale)
        </text>
        {rows.map((b, i) => {
          const y = M.top + i * row + row / 2;
          const on = i === sel;
          return (
            <g
              key={b.label}
              className="w8-node"
              role="button"
              tabIndex={0}
              aria-pressed={on}
              aria-label={`${b.label}: ${b.text}`}
              onClick={() => setSel(i)}
              onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && (e.preventDefault(), setSel(i))}
            >
              <rect x={0} y={y - row / 2} width={W} height={row} fill={on ? "rgba(255,197,107,.06)" : "transparent"} />
              <text x={M.left - 8} y={y + 4} textAnchor="end" style={{ font: `${narrow ? 10.5 : 11.5}px var(--font-body)`, fill: on ? C.gold : C.ink2 }}>
                {narrow ? `W${b.week} · ${b.label.split(" ")[0]}` : `Week ${b.week} · ${b.label}`}
              </text>
              <rect x={M.left} y={y - 7} width={Math.max(2, x(b.value) - M.left)} height={14} rx={2} fill={b.kind === "honest" ? C.south : C.north} opacity={on ? 1 : 0.75} />
              <text x={x(b.value) + 6} y={y + 4} style={{ font: "11px var(--font-mono)", fill: C.ink }}>
                {b.text}
              </text>
            </g>
          );
        })}
      </svg>
      <dl className="diag-read">
        <div>
          <dt>Selected</dt>
          <dd>
            Week {r.week} · {r.label}
          </dd>
        </div>
        <div>
          <dt>{r.kind === "honest" ? "Honest gain" : "Score bought by the leak"}</dt>
          <dd className="hot">{r.text}</dd>
        </div>
        <div style={{ flexBasis: "100%" }}>
          <dt>Note</dt>
          <dd style={{ fontSize: ".95rem" }}>{r.note}</dd>
        </div>
      </dl>
    </div>
  );
}

/* ── Diagram E: how a coarse mesh flatters the score ────────────────────── */

export interface MeshRow {
  mesh: string;
  nodes: number;
  flattery: number; // nats per hemicycle-year
}

export interface MeshRef {
  label: string;
  value: number;
  text: string;
}

export function MeshDiagram({ rows, refs }: { rows: MeshRow[]; refs: MeshRef[] }) {
  const [box, W] = useWidth<HTMLDivElement>();
  const [ref, seen] = useDraw<HTMLDivElement>();
  const reduce = useReducedMotion();
  const [sel, setSel] = useState(0);
  const narrow = W < 560;
  const H = narrow ? 260 : 300;
  const M = { top: 16, bottom: 46, left: narrow ? 46 : 58, right: narrow ? 120 : 220 };
  const y = (v: number) => lin(-4, 0, H - M.bottom, M.top)(log10(v));
  const band = (W - M.left - M.right) / rows.length;
  const r = rows[sel];
  return (
    <div className="diagram" ref={box}>
      <div className="chart-controls">
        <span className="chart-hint">Real data: Week 3, Task 29 (the same fitted model scored on three meshes). Log scale. Select a bar.</span>
      </div>
      <div ref={ref}>
        <svg width={W} height={H} role="img" aria-label="Bars on a log scale: how much each mesh flatters the score of one fitted model, with reference lines for real model gains.">
          {[1e-4, 1e-3, 1e-2, 1e-1, 1].map((t) => (
            <g key={t} className="axis">
              <line x1={M.left} x2={W - M.right} y1={y(t)} y2={y(t)} stroke={C.grid} />
              <text x={M.left - 8} y={y(t) + 4} textAnchor="end">
                {t >= 0.01 ? t : t.toExponential(0)}
              </text>
            </g>
          ))}
          <text className="axis-title" transform={`translate(12,${(M.top + H - M.bottom) / 2}) rotate(-90)`} textAnchor="middle">
            score flattery (nats / hemicycle-year)
          </text>
          {rows.map((b, i) => {
            const cx = M.left + i * band + band / 2;
            const on = i === sel;
            return (
              <g
                key={b.mesh}
                className="w8-node"
                role="button"
                tabIndex={0}
                aria-pressed={on}
                aria-label={`Mesh ${b.mesh}: ${b.flattery.toPrecision(3)}`}
                onClick={() => setSel(i)}
                onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && (e.preventDefault(), setSel(i))}
              >
                <motion.rect
                  x={cx - band * 0.28}
                  width={band * 0.56}
                  initial={false}
                  animate={{ y: seen || reduce ? y(b.flattery) : H - M.bottom, height: seen || reduce ? H - M.bottom - y(b.flattery) : 0 }}
                  transition={{ duration: reduce ? 0 : 0.9, delay: i * 0.1, ease: EASE }}
                  rx={3}
                  fill={on ? C.gold : C.north}
                  opacity={on ? 1 : 0.7}
                />
                <text x={cx} y={H - M.bottom + 16} textAnchor="middle" style={{ font: "11px var(--font-mono)", fill: on ? C.gold : C.muted }}>
                  {b.mesh}
                </text>
              </g>
            );
          })}
          {refs.map((g) => (
            <g key={g.label}>
              <line x1={M.left} x2={W - M.right} y1={y(g.value)} y2={y(g.value)} stroke={C.south} strokeDasharray="5 4" />
              <text x={W - M.right + 6} y={y(g.value) + 4} style={{ font: "11px var(--font-body)", fill: C.south }}>
                {narrow ? g.text : `${g.label} ${g.text}`}
              </text>
            </g>
          ))}
        </svg>
      </div>
      <dl className="diag-read">
        <div>
          <dt>Mesh (time × latitude)</dt>
          <dd>{r.mesh}</dd>
        </div>
        <div>
          <dt>Nodes</dt>
          <dd>{r.nodes.toLocaleString("en-US")}</dd>
        </div>
        <div>
          <dt>Score flattery</dt>
          <dd className="hot">{r.flattery.toPrecision(3)} nats / hemicycle-year</dd>
        </div>
      </dl>
    </div>
  );
}
