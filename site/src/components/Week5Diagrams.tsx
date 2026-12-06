import { useRef, useState, type ReactNode } from "react";
import { motion, useInView, useReducedMotion } from "motion/react";
import { Toggle, useWidth } from "./chartKit";
import { championSlope, fieldStages, scaler, type Amplitudes, type Week5Metrics } from "../data/week5";

// Diagrams for the Week 5 steps. Diagrams A and C are schematic: the boxes and the drawn networks are
// illustrative, but the counts of fitted numbers come from metrics.json. Diagram B draws the real roles of
// the four wings of the taste profile. Diagram D draws the real fitted timing slopes from metrics.json.

const EASE = [0.16, 1, 0.3, 1] as const;
const C = { ink: "var(--ink)", ink2: "var(--ink-2)", muted: "var(--muted)", line: "var(--line)", grid: "#1d1a26", gold: "var(--gold)", north: "var(--north)", south: "var(--south)", violet: "var(--violet)", bad: "var(--halpha)" };

const lin = (d0: number, d1: number, r0: number, r1: number) => (v: number) => r0 + ((v - d0) / (d1 - d0)) * (r1 - r0);
const pathOf = (pts: [number, number][]) => pts.map(([x, y], i) => `${i ? "L" : "M"}${x.toFixed(1)},${y.toFixed(1)}`).join("");
const range = (a: number, b: number, n: number) => Array.from({ length: n }, (_, i) => a + ((b - a) * i) / (n - 1));
const minus = (v: number, d: number) => v.toFixed(d).replace("-", "−");

function useDraw<T extends Element>() {
  const ref = useRef<T>(null);
  const seen = useInView(ref, { once: true, amount: 0.4 });
  return [ref, seen] as const;
}

/* ── Diagram A (step 3): only the belt changes ─────────────────────────────── */

type BeltMode = "belt" | "net";

interface Box {
  key: string;
  x: number;
  y: number;
  w: number;
  h: number;
}

// A small drawing of a network: input nodes, three hidden layers, one output node.
function NetDrawing({ b, nIn }: { b: Box; nIn: number }) {
  const cols = [nIn, 5, 5, 5, 1];
  const xs = cols.map((_, i) => b.x + 22 + ((b.w - 44) * i) / (cols.length - 1));
  const top = b.y + 40;
  const bot = b.y + b.h - 30;
  const ys = (n: number) => (n === 1 ? [(top + bot) / 2] : range(top, bot, n));
  const lines: ReactNode[] = [];
  cols.slice(0, -1).forEach((n, i) => {
    ys(n).forEach((y0, a) =>
      ys(cols[i + 1]).forEach((y1, c) => lines.push(<line key={`${i}-${a}-${c}`} x1={xs[i]} y1={y0} x2={xs[i + 1]} y2={y1} stroke={C.line} strokeWidth={0.8} />)),
    );
  });
  return (
    <g>
      {lines}
      {cols.map((n, i) =>
        ys(n).map((y, j) => (
          <circle key={`${i}-${j}`} cx={xs[i]} cy={y} r={i === 0 || i === cols.length - 1 ? 4.5 : 3.6} fill={i === 0 ? C.ink2 : i === cols.length - 1 ? C.gold : C.south} />
        )),
      )}
      <text className="axis" x={xs[2]} y={bot + 18} textAnchor="middle" style={{ fill: C.muted, font: "11px var(--font-mono)" }}>
        3 layers × 16 tanh units
      </text>
      <text x={xs[4] + 8} y={(top + bot) / 2 + 4} style={{ fill: C.gold, font: "11px var(--font-mono)" }}>
        log B
      </text>
    </g>
  );
}

// A Gaussian belt across latitude, drawn small: the parametric shape that the network replaces.
function BeltDrawing({ b }: { b: Box }) {
  const x = lin(0, 40, b.x + 20, b.x + b.w - 20);
  const y = lin(0, 1, b.y + b.h - 34, b.y + 46);
  const pts = range(0, 40, 60).map((l) => [x(l), y(Math.exp(-((l - 15) ** 2) / (2 * 6 ** 2)))] as [number, number]);
  return (
    <g>
      <line x1={x(0)} x2={x(40)} y1={y(0)} y2={y(0)} stroke={C.line} />
      <path d={pathOf(pts)} fill="none" stroke={C.north} strokeWidth={2.2} />
      <line x1={x(15)} x2={x(15)} y1={y(0)} y2={y(1)} stroke={C.gold} strokeDasharray="3 4" />
      <text x={x(15) + 5} y={y(1) + 4} style={{ fill: C.gold, font: "11px var(--font-mono)" }}>μ(s)</text>
      <text x={x(15) + 16} y={y(0.55)} style={{ fill: C.muted, font: "11px var(--font-mono)" }}>w(s)</text>
      <text x={(x(0) + x(40)) / 2} y={y(0) + 16} textAnchor="middle" style={{ fill: C.muted, font: "11px var(--font-mono)" }}>
        Gaussian in |λ|
      </text>
    </g>
  );
}

export function BeltSwapDiagram({ beltParams, netParams }: { beltParams: number; netParams: number }) {
  const reduce = useReducedMotion();
  const [box, W] = useWidth<HTMLDivElement>();
  const [mode, setMode] = useState<BeltMode>("belt");
  const narrow = W < 640;

  // Four boxes in a row on wide screens, in a column on narrow screens.
  const boxes: Box[] = [];
  const gap = 30;
  if (!narrow) {
    const avail = W - 3 * gap;
    const fr = [0.14, 0.36, 0.24, 0.26];
    let x = 0;
    ["in", "belt", "emit", "lik"].forEach((k, i) => {
      boxes.push({ key: k, x, y: 26, w: avail * fr[i], h: 196 });
      x += avail * fr[i] + gap;
    });
  } else {
    const hs = [56, 190, 76, 76];
    let y = 26;
    ["in", "belt", "emit", "lik"].forEach((k, i) => {
      boxes.push({ key: k, x: 0, y, w: W, h: hs[i] });
      y += hs[i] + gap;
    });
  }
  const H = narrow ? boxes[3].y + boxes[3].h + 8 : 236;
  const [bIn, bBelt, bEmit, bLik] = boxes;
  const net = mode === "net";
  const fade = { duration: reduce ? 0 : 0.45, ease: EASE };

  const arrow = (a: Box, b: Box, k: string) =>
    narrow ? (
      <path key={k} d={`M${a.x + a.w / 2},${a.y + a.h + 4} L${b.x + b.w / 2},${b.y - 6}`} stroke={C.muted} strokeWidth={1.5} markerEnd="url(#w5-arrow)" />
    ) : (
      <path key={k} d={`M${a.x + a.w + 4},${a.y + a.h / 2} L${b.x - 6},${b.y + b.h / 2}`} stroke={C.muted} strokeWidth={1.5} markerEnd="url(#w5-arrow)" />
    );

  const title = (b: Box, t: string, tag: string, hot = false) => (
    <g>
      <text x={b.x + 12} y={b.y + 20} className="diag-label" style={{ fill: hot ? C.gold : C.ink }}>{t}</text>
      <text x={b.x + b.w - 10} y={b.y + 20} textAnchor="end" style={{ fill: hot ? C.gold : C.muted, font: "10px var(--font-mono)", letterSpacing: ".08em" }}>{tag}</text>
    </g>
  );

  return (
    <div className="diagram" ref={box}>
      <div className="chart-controls">
        <Toggle
          label="Belt of the model"
          value={mode}
          onChange={setMode}
          options={[
            { v: "belt", label: "Week 3 belt" },
            { v: "net", label: "Neural field" },
          ]}
        />
        <span className="chart-hint">Schematic. The counts of fitted numbers are real.</span>
      </div>
      <svg width={W} height={H} role="img" aria-label="Four boxes: inputs, belt, emission and likelihood. Only the belt box changes between the Week 3 belt and the neural field.">
        <defs>
          <marker id="w5-arrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
            <path d="M0,0 L10,5 L0,10 z" fill={C.muted} />
          </marker>
        </defs>
        {boxes.map((b) => (
          <motion.rect
            key={b.key}
            x={b.x}
            y={b.y}
            width={b.w}
            height={b.h}
            rx={12}
            fill="rgba(255,255,255,.02)"
            initial={false}
            animate={{ stroke: b.key === "belt" ? "var(--gold)" : "var(--line)", strokeWidth: b.key === "belt" ? 1.8 : 1 }}
          />
        ))}
        {arrow(bIn, bBelt, "a1")}
        {arrow(bBelt, bEmit, "a2")}
        {arrow(bEmit, bLik, "a3")}

        {title(bIn, "Inputs", "")}
        <text x={bIn.x + 12} y={bIn.y + (narrow ? 42 : 60)} style={{ fill: C.ink2, font: "12px var(--font-mono)" }}>|λ|, s</text>

        {title(bBelt, "Belt B(|λ|, s)", "CHANGES", true)}
        <motion.g initial={false} animate={{ opacity: net ? 0 : 1 }} transition={fade} aria-hidden={net}>
          <BeltDrawing b={bBelt} />
          <text x={bBelt.x + bBelt.w - 10} y={bBelt.y + bBelt.h - 10} textAnchor="end" style={{ fill: C.ink2, font: "11px var(--font-mono)" }}>
            {beltParams} fitted numbers
          </text>
        </motion.g>
        <motion.g initial={false} animate={{ opacity: net ? 1 : 0 }} transition={fade} aria-hidden={!net}>
          <NetDrawing b={bBelt} nIn={2} />
          <text x={bBelt.x + bBelt.w - 10} y={bBelt.y + bBelt.h - 10} textAnchor="end" style={{ fill: C.ink2, font: "11px var(--font-mono)" }}>
            {netParams} fitted numbers
          </text>
        </motion.g>

        {title(bEmit, "Emission", "FIXED")}
        <text x={bEmit.x + 12} y={bEmit.y + (narrow ? 46 : 70)} style={{ fill: C.ink2, font: "12px var(--font-mono)" }}>Λ = c · softplus(B − 1)</text>
        {!narrow && <text x={bEmit.x + 12} y={bEmit.y + 92} style={{ fill: C.muted, font: "11px var(--font-body)" }}>B_crit = 1, one global c</text>}

        {title(bLik, "Likelihood", "FIXED")}
        <text x={bLik.x + 12} y={bLik.y + (narrow ? 46 : 70)} style={{ fill: C.ink2, font: "12px var(--font-mono)" }}>Σ log Λ − ∫∫ Λ</text>
        {!narrow && <text x={bLik.x + 12} y={bLik.y + 92} style={{ fill: C.muted, font: "11px var(--font-body)" }}>same mesh, same folds</text>}
      </svg>
    </div>
  );
}

/* ── Diagram B (step 7): which wing has which role ───────────────────────── */

type RoleMode = "budget" | "fold0" | "fold1" | "leak";
type Role = "train" | "watch" | "score" | "both";

const ROLE_COLOR: Record<Role, string> = { train: C.south, watch: C.violet, score: C.gold, both: C.bad };
const ROLE_LABEL: Record<Role, string> = { train: "trains the network", watch: "watched to choose the stop", score: "scored (held out)", both: "watched and scored: a leak" };

// The validation wing is cycle 13 in the north. It is never one of the scored folds.
const VALID = "13N";

export function WhoSeesDiagram({ m, leakText }: { m: Week5Metrics; leakText: string }) {
  const reduce = useReducedMotion();
  const [box, W] = useWidth<HTMLDivElement>();
  const [mode, setMode] = useState<RoleMode>("budget");
  const narrow = W < 560;
  const { wings, folds } = m.protocol_fingerprint.recipe;
  const heldOf = (k: RoleMode) => (k === "fold0" || k === "leak" ? folds[0] : folds[1]);

  const roleOf = (w: string): Role => {
    const cyc = parseInt(w, 10);
    if (mode === "budget") return w === VALID ? "watch" : "train";
    if (mode === "leak") return cyc === folds[0] ? "both" : "train";
    return cyc === heldOf(mode) ? "score" : "train";
  };

  const rows: [string, string][] =
    mode === "budget"
      ? [
          ["Training wings", wings.filter((w) => w !== VALID).join(", ")],
          ["Stop chosen on", `${VALID} (validation, never scored)`],
          ["Clock and warm-start target", "the standard clock and the belt fitted on all four wings"],
        ]
      : mode === "leak"
        ? [
            ["Training wings", wings.filter((w) => parseInt(w, 10) !== folds[0]).join(", ")],
            ["Stop chosen on", `${folds[0]}N, the wing that is scored`],
            ["What it buys", `${leakText} nats per hemicycle-year, at least`],
          ]
        : [
            ["Training wings", wings.filter((w) => parseInt(w, 10) !== heldOf(mode)).join(", ")],
            ["Stop chosen on", `nothing in this fold: the budget is fixed before, on ${VALID}`],
            ["Clock, scaler and warm-start target", "the training wings of this fold only"],
          ];

  const cellW = Math.min(150, (W - 12 * (wings.length - 1)) / wings.length);
  const total = cellW * wings.length + 12 * (wings.length - 1);
  const x0 = (W - total) / 2;
  const H = 120;
  const spring = reduce ? { duration: 0 } : { type: "spring" as const, stiffness: 220, damping: 26 };
  const used = new Set(wings.map(roleOf));

  return (
    <div className="diagram" ref={box}>
      <div className="chart-controls">
        <Toggle
          label="Run"
          value={mode}
          onChange={setMode}
          options={[
            { v: "budget", label: narrow ? "Budget" : "Choose the budget" },
            { v: "fold0", label: `Fold ${folds[0]}` },
            { v: "fold1", label: `Fold ${folds[1]}` },
            { v: "leak", label: narrow ? "Leak" : "The leak run" },
          ]}
        />
        <span className="chart-hint">Real roles of the four wings of the taste profile.</span>
      </div>
      <svg width={W} height={H} role="img" aria-label={`Roles of the wings ${wings.join(", ")} in this run`}>
        {wings.map((w, i) => {
          const r = roleOf(w);
          const x = x0 + i * (cellW + 12);
          return (
            <g key={w}>
              <motion.rect x={x} y={16} width={cellW} height={70} rx={12} initial={false} animate={{ fill: ROLE_COLOR[r], fillOpacity: r === "train" ? 0.16 : 0.3, stroke: ROLE_COLOR[r] }} transition={spring} strokeWidth={1.6} />
              <text x={x + cellW / 2} y={50} textAnchor="middle" className="diag-label" style={{ fill: C.ink, fontSize: 17 }}>{w}</text>
              <motion.text x={x + cellW / 2} y={72} textAnchor="middle" initial={false} animate={{ fill: ROLE_COLOR[r] }} style={{ font: "10px var(--font-mono)", letterSpacing: ".06em" }}>
                {r === "both" ? "WATCH + SCORE" : r.toUpperCase()}
              </motion.text>
            </g>
          );
        })}
        <g>
          {(["train", "watch", "score", "both"] as Role[])
            .filter((r) => used.has(r))
            .map((r, i) => (
              <g key={r} transform={`translate(${x0 + i * (narrow ? 120 : 200)}, ${H - 10})`}>
                <rect width={10} height={10} y={-9} rx={2} fill={ROLE_COLOR[r]} />
                <text x={16} y={0} style={{ fill: C.ink2, font: "11px var(--font-body)" }}>{narrow ? r : ROLE_LABEL[r]}</text>
              </g>
            ))}
        </g>
      </svg>
      <dl className="diag-read">
        {rows.map(([k, v]) => (
          <div key={k}>
            <dt>{k}</dt>
            <dd className={mode === "leak" && k === "What it buys" ? "inf" : undefined}>{v}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

/* ── Diagram C (step 8): three ways to tell the network which wing ───────── */

type Variant = "none" | "concat" | "film";

export function ConditioningDiagram({ params }: { params: Record<Variant, number> }) {
  const reduce = useReducedMotion();
  const [box, W] = useWidth<HTMLDivElement>();
  const [v, setV] = useState<Variant>("concat");
  const narrow = W < 560;
  const H = narrow ? 270 : 300;
  const M = { top: 28, bottom: 44, left: narrow ? 60 : 110, right: narrow ? 40 : 70 };
  const cond = v !== "none";

  // Columns: inputs, three hidden layers, output.
  const inputs = v === "concat" ? ["|λ|", "s", "log A", "hem."] : ["|λ|", "s"];
  const cols = [inputs.length, 5, 5, 5, 1];
  const netRight = v === "film" ? W - M.right - (narrow ? 70 : 130) : W - M.right;
  const xs = cols.map((_, i) => M.left + ((netRight - M.left) * i) / (cols.length - 1));
  const top = M.top + 10;
  const bot = H - M.bottom;
  const ys = (n: number) => (n === 1 ? [(top + bot) / 2] : range(top + (n < 5 ? 30 : 0), bot - (n < 5 ? 30 : 0), n));
  const t = { duration: reduce ? 0 : 0.5, ease: EASE };
  const condX = W - M.right - (narrow ? 20 : 50);
  const condY = [top + 40, top + 80];

  return (
    <div className="diagram" ref={box}>
      <div className="chart-controls">
        <Toggle
          label="Conditioning variant"
          value={v}
          onChange={setV}
          options={[
            { v: "none", label: "none" },
            { v: "concat", label: "concat" },
            { v: "film", label: "FiLM" },
          ]}
        />
        <span className="chart-hint">Schematic: 5 dots stand for 16 units. The counts are real.</span>
      </div>
      <svg width={W} height={H} role="img" aria-label={`The ${v} network: where log A and the hemisphere enter`}>
        {cols.slice(0, -1).map((n, i) =>
          ys(n).map((y0, a) =>
            ys(cols[i + 1]).map((y1, c) => (
              <motion.line key={`${v}-${i}-${a}-${c}`} initial={false} animate={{ x1: xs[i], y1: y0, x2: xs[i + 1], y2: y1 }} transition={t} stroke={C.line} strokeWidth={0.8} />
            )),
          ),
        )}
        {cols.map((n, i) =>
          ys(n).map((y, j) => {
            const isCond = i === 0 && j >= 2;
            return (
              <motion.circle key={`${v}-n${i}-${j}`} initial={false} animate={{ cx: xs[i], cy: y }} transition={t} r={i === 0 || i === cols.length - 1 ? 5 : 4} fill={isCond ? C.gold : i === 0 ? C.ink2 : i === cols.length - 1 ? C.gold : C.south} />
            );
          }),
        )}
        {inputs.map((lab, j) => (
          <motion.text key={`${v}-l${j}`} initial={false} animate={{ x: xs[0] - 12, y: ys(inputs.length)[j] + 4 }} transition={t} textAnchor="end" style={{ fill: j >= 2 ? C.gold : C.ink2, font: "11px var(--font-mono)" }}>
            {lab}
          </motion.text>
        ))}
        <text x={xs[4] + 10} y={(top + bot) / 2 + 4} style={{ fill: C.gold, font: "11px var(--font-mono)" }}>log B</text>
        {[1, 2, 3].map((i) => (
          <text key={i} x={xs[i]} y={bot + 18} textAnchor="middle" style={{ fill: C.muted, font: "10px var(--font-mono)" }}>16 tanh</text>
        ))}

        {/* FiLM: a side network turns log A and the hemisphere into a scale γ and a shift β for each hidden layer. */}
        <motion.g initial={false} animate={{ opacity: v === "film" ? 1 : 0 }} transition={t} aria-hidden={v !== "film"}>
          {condY.map((y, j) => (
            <g key={j}>
              <circle cx={condX} cy={y} r={5} fill={C.gold} />
              <text x={condX + 10} y={y + 4} style={{ fill: C.gold, font: "11px var(--font-mono)" }}>{j === 0 ? "log A" : "hem."}</text>
            </g>
          ))}
          {[1, 2, 3].map((i) => (
            <path key={i} d={`M${condX - 6},${(condY[0] + condY[1]) / 2} Q${(condX + xs[i]) / 2},${top - 14} ${xs[i] + 6},${top + 2}`} fill="none" stroke={C.violet} strokeWidth={1.4} strokeDasharray="4 4" />
          ))}
          <text x={(condX + xs[2]) / 2} y={top - 12} textAnchor="middle" style={{ fill: C.violet, font: "11px var(--font-mono)" }}>× γ + β, each layer</text>
        </motion.g>
      </svg>
      <dl className="diag-read">
        <div>
          <dt>Inputs to the first layer</dt>
          <dd>{inputs.join(", ")}</dd>
        </div>
        <div>
          <dt>Where amplitude acts</dt>
          <dd>{v === "none" ? "nowhere: one field for every wing" : v === "concat" ? "first layer only, as two more inputs" : "every hidden layer, as a scale and a shift"}</dd>
        </div>
        <div>
          <dt>Fitted numbers</dt>
          <dd className={cond ? "hot" : undefined}>{params[v]}</dd>
        </div>
      </dl>
    </div>
  );
}

/* ── Diagram D (step 15): the timing slope, from copy to trained ──────────── */

type Stage = "target" | "copy" | "trained" | "champion";

export function TimingSlopeDiagram({ m, amps }: { m: Week5Metrics; amps: Amplitudes }) {
  const reduce = useReducedMotion();
  const [box, W] = useWidth<HTMLDivElement>();
  const [ref, seen] = useDraw<HTMLDivElement>();
  const [stage, setStage] = useState<Stage>("trained");
  const narrow = W < 560;

  const [target, copy, trained] = fieldStages(m);
  const slope: Record<Stage, number> = { target: target.slope, copy: copy.slope, trained: trained.slope, champion: championSlope(m) };
  const color: Record<Stage, string> = { target: C.muted, copy: C.violet, trained: C.south, champion: C.north };
  const label: Record<Stage, string> = { target: "Week 3 belt", copy: "warm-start copy", trained: "after the likelihood steps", champion: "champion" };
  const wings = m.protocol_fingerprint.recipe.wings;
  const mu = scaler(amps, wings).mu;
  const logs = wings.map((w) => Math.log(amps[w][0]));

  const H = narrow ? 280 : 320;
  const M = { top: 20, right: narrow ? 14 : 150, bottom: 46, left: narrow ? 44 : 56 };
  const x = lin(-2.45, -1.05, M.left, W - M.right);
  const y = lin(-1.4, 1.4, H - M.bottom, M.top);
  const line = (b: number) => pathOf([-2.45, -1.05].map((l) => [x(l), y(b * (l - mu))] as [number, number]));
  const sel = slope[stage];
  const [loW, hiW] = [wings[logs.indexOf(Math.min(...logs))], wings[logs.indexOf(Math.max(...logs))]];
  const shift = sel * (Math.max(...logs) - Math.min(...logs));
  const t = { duration: reduce ? 0 : 0.7, ease: EASE };

  return (
    <div className="diagram" ref={box}>
      <div className="chart-controls">
        <Toggle
          label="Field"
          value={stage}
          onChange={setStage}
          options={[
            { v: "target", label: narrow ? "Belt" : "Week 3 belt" },
            { v: "copy", label: narrow ? "Copy" : "Warm-start copy" },
            { v: "trained", label: narrow ? "Trained" : "After training" },
            { v: "champion", label: "Champion" },
          ]}
        />
        <span className="chart-hint">Real fitted slopes. All lines pass through one centre point, at the mean log A.</span>
      </div>
      <div ref={ref}>
        <svg width={W} height={H} role="img" aria-label={`Envelope peak time against log A. The ${label[stage]} has a slope of ${minus(sel, 3)} years per unit log A.`}>
          <g className="axis">
            {[-1, 0, 1].map((v) => (
              <g key={v}>
                <line x1={M.left} x2={W - M.right} y1={y(v)} y2={y(v)} stroke={v === 0 ? "rgba(255,197,107,.35)" : C.grid} strokeDasharray={v === 0 ? "5 5" : undefined} />
                <text x={M.left - 8} y={y(v) + 4} textAnchor="end">{v > 0 ? `+${v}` : minus(v, 0)}</text>
              </g>
            ))}
            {logs.map((l, i) => (
              <g key={wings[i]}>
                <line x1={x(l)} x2={x(l)} y1={M.top} y2={H - M.bottom} stroke={C.grid} />
                <text x={x(l)} y={H - M.bottom + 16} textAnchor="middle" style={{ fill: C.ink2 }}>{wings[i]}</text>
              </g>
            ))}
            <text className="axis-title" x={(M.left + W - M.right) / 2} y={H - 6} textAnchor="middle">{narrow ? "log A (weak left, strong right)" : "log A of the wing (weak wings left, strong wings right)"}</text>
            <text className="axis-title" transform={`translate(${12}, ${(M.top + H - M.bottom) / 2}) rotate(-90)`} textAnchor="middle">
              peak time, relative (years)
            </text>
          </g>
          {(Object.keys(slope) as Stage[]).map((k) => (
            <motion.path
              key={k}
              d={line(slope[k])}
              fill="none"
              stroke={color[k]}
              strokeLinecap="round"
              initial={false}
              animate={{ opacity: !seen && !reduce ? 0 : k === stage ? 1 : 0.22, strokeWidth: k === stage ? 3 : 1.4 }}
              transition={t}
            />
          ))}
          {logs.map((l, i) => (
            <motion.circle key={wings[i]} cx={x(l)} initial={false} animate={{ cy: y(sel * (l - mu)) }} transition={t} r={5.5} fill={color[stage]} stroke="#07070b" strokeWidth={2} />
          ))}
          {!narrow &&
            (Object.keys(slope) as Stage[]).map((k) => (
              <motion.text key={k} x={W - M.right + 8} initial={false} animate={{ y: y(slope[k] * (-1.05 - mu)) + 4, opacity: k === stage ? 1 : 0.5 }} transition={t} style={{ fill: color[k], font: "11px var(--font-body)" }}>
                {label[k]}
              </motion.text>
            ))}
        </svg>
      </div>
      <dl className="diag-read">
        <div>
          <dt>Timing slope, {label[stage]}</dt>
          <dd className="hot">{minus(sel, 3)} yr per unit log A</dd>
        </div>
        <div>
          <dt>{hiW} peaks earlier than {loW} by</dt>
          <dd>{minus(-shift, 2)} yr</dd>
        </div>
      </dl>
    </div>
  );
}
