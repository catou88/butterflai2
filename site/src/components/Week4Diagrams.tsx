import { useMemo, useState } from "react";
import { motion, useReducedMotion } from "motion/react";
import { Toggle, useWidth } from "./chartKit";
import { knobsOf, variant, variantShort, violations, WINGS, type Kind, type Variant, type Week4Metrics } from "../data/week4";

// Diagrams for the Week 4 steps. All of them read submissions/weeks/week_04/metrics.json at run time.
// One (the quadrature mesh) draws a schematic intensity on the real protocol mesh; it says so in its hint.

const EASE = [0.16, 1, 0.3, 1] as const;
const C = { n: "var(--north)", s: "var(--south)", gold: "var(--gold)", violet: "var(--violet)", red: "var(--halpha)", muted: "var(--muted)", grid: "#1d1a26", line: "var(--line)" };

const lin = (d0: number, d1: number, r0: number, r1: number) => (v: number) => r0 + ((v - d0) / (d1 - d0)) * (r1 - r0);
const minus = (v: number, d: number) => v.toFixed(d).replace("-", "−");
const signed = (v: number, d: number) => `${v >= 0 ? "+" : ""}${minus(v, d)}`;
const gainOf = (r: Variant) => -r.paired_vs_baseline;

/* ── Diagram A: one knob per variant ─────────────────────────────────────── */

const STAGES: { k: string; label: string; base: string; level: string }[] = [
  { k: "shape", label: "Time profile", base: "gamma", level: "L1" },
  { k: "pooling", label: "Pooling", base: "shared", level: "L2" },
  { k: "width", label: "Width rule", base: "constant", level: "L3" },
  { k: "emission", label: "Emission", base: "threshold", level: "L4" },
  { k: "profile", label: "Belt profile", base: "gaussian", level: "L5 · mine" },
  { k: "drift", label: "Drift track", base: "exponential", level: "one value" },
  { k: "gate", label: "Gate", base: "none", level: "one value" },
];

const KIND_TEXT: Record<Kind, string> = {
  reference: "Reference. Every other row is compared with this row, wing by wing.",
  ablation: "Ablation. One knob changed. Thus, the change in score belongs to that knob.",
  candidate: "Candidate. More than one knob changed. The score belongs to the whole model, not to one knob.",
  bound: "Bound. A shape parameter is fitted on the scored wing. The row is shown, but it is not ranked.",
};
const KIND_GROUP: { kind: Kind; label: string }[] = [
  { kind: "reference", label: "Reference" },
  { kind: "ablation", label: "One knob" },
  { kind: "candidate", label: "Candidates" },
  { kind: "bound", label: "Bounds" },
];

export function KnobDiagram({ m }: { m: Week4Metrics }) {
  const reduce = useReducedMotion();
  const [name, setName] = useState("width-amplitude");
  const row = variant(m, name);
  const moved = Object.fromEntries(knobsOf(name));
  const n = Object.keys(moved).length;
  const ordered = (kind: Kind) => m.leaderboard.filter((r) => r.kind === kind).sort((a, b) => gainOf(b) - gainOf(a));

  return (
    <div className="diagram">
      <div className="w4-chipset" role="group" aria-label="Variant">
        {KIND_GROUP.map((g) => (
          <div className="w4-chiprow" key={g.kind}>
            <span>{g.label}</span>
            {ordered(g.kind).map((r) => (
              <button key={r.name} type="button" className={`w4-chip${r.kind === "bound" ? " bound" : ""}`} aria-pressed={r.name === name} onClick={() => setName(r.name)}>
                {variantShort(r.name)}
              </button>
            ))}
          </div>
        ))}
      </div>
      <div className="w4-stages">
        {STAGES.map((st) => {
          const on = st.k in moved;
          return (
            <div key={st.k} className="w4-stage">
              <span className="w4-stage-lvl">{st.level}</span>
              <span className="w4-stage-k">{st.label}</span>
              <motion.span key={on ? moved[st.k] : st.base} className="w4-stage-v" initial={reduce ? false : { opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.35, ease: EASE }} style={on ? { color: row.kind === "bound" ? "#ffb3a6" : "var(--gold)" } : undefined}>
                {on ? moved[st.k] : st.base}
              </motion.span>
              {on && <span className="w4-stage-was">{st.base}</span>}
              {on && <motion.span layoutId={reduce ? undefined : `w4-ring-${st.k}`} className={`w4-stage-ring${row.kind === "bound" ? " bound" : ""}`} />}
            </div>
          );
        })}
      </div>
      <p className="w4-verdict">{KIND_TEXT[row.kind]}</p>
      <dl className="diag-read">
        <div>
          <dt>Knobs changed</dt>
          <dd className="hot">{n}</dd>
        </div>
        <div>
          <dt>Fitted parameters</dt>
          <dd>{row.fitted_parameters}</dd>
        </div>
        <div>
          <dt>Gain over the baseline</dt>
          <dd>{row.kind === "reference" ? "–" : `${signed(gainOf(row), 3)} ± ${row.paired_se.toFixed(3)}`}</dd>
        </div>
        <div>
          <dt>Ranked</dt>
          <dd className={row.kind === "bound" ? "inf" : undefined}>{row.kind === "bound" ? "no" : "yes"}</dd>
        </div>
      </dl>
    </div>
  );
}

/* ── Diagram B: pooling plans ────────────────────────────────────────────── */

type Plan = "shared" | "hemi" | "wing_rise" | "wing_all";
const PLAN_VARIANT: Record<Plan, string> = { shared: "baseline", hemi: "pooling-hemi", wing_rise: "pooling-wing_rise", wing_all: "pooling-wing_all" };
// The gamma profile of the baseline has two shape parameters. The rise parameter is k.
const PARAMS = [
  { label: "k (rise)", rise: true },
  { label: "θ (scale)", rise: false },
];
const scope = (plan: Plan, rise: boolean) => (plan === "shared" ? "shared" : plan === "hemi" ? "hemi" : plan === "wing_all" || rise ? "wing" : "shared");

export function PoolingDiagram({ m }: { m: Week4Metrics }) {
  const reduce = useReducedMotion();
  const [box, W] = useWidth<HTMLDivElement>();
  const [plan, setPlan] = useState<Plan>("shared");
  const cycles = m.protocol_fingerprint.recipe.folds;
  const [held, setHeld] = useState(19);
  const wings = cycles.flatMap((c) => [`${c}N`, `${c}S`]);

  const narrow = W < 560;
  const M = { top: 8, right: 8, bottom: 44, left: narrow ? 64 : 84 };
  const cw = (W - M.left - M.right) / wings.length;
  const ch = 38;
  const H = M.top + PARAMS.length * (ch + 8) + M.bottom;
  const row = variant(m, PLAN_VARIANT[plan]);
  const conditional = plan === "wing_rise" || plan === "wing_all";
  const free = PARAMS.reduce((a, p) => a + ({ shared: 1, hemi: 2, wing: WINGS }[scope(plan, p.rise)] ?? 0), 0);

  const fill = (wing: string, rise: boolean) => {
    const sc = scope(plan, rise);
    const out = wing.startsWith(String(held));
    if (sc === "wing") return out ? C.red : C.violet;
    if (sc === "hemi") return wing.endsWith("N") ? C.n : C.s;
    return C.gold;
  };
  const opacity = (wing: string, rise: boolean, j: number) => {
    const sc = scope(plan, rise);
    if (sc === "wing" && !wing.startsWith(String(held))) return 0.35 + 0.5 * ((j * 7) % 18) / 18;
    return wing.startsWith(String(held)) ? 0.95 : 0.6;
  };

  return (
    <div className="diagram" ref={box}>
      <div className="chart-controls">
        <Toggle
          label="Pooling plan"
          value={plan}
          onChange={setPlan}
          options={[
            { v: "shared", label: "shared" },
            { v: "hemi", label: "hemi" },
            { v: "wing_rise", label: "wing_rise" },
            { v: "wing_all", label: "wing_all" },
          ]}
        />
        <span className="chart-hint">Real plans and parameter counts. Click a cycle to hold it out.</span>
      </div>
      <svg width={W} height={H} role="img" aria-label={`Pooling plan ${plan}: which gamma parameters each of the ${WINGS} wings shares`}>
        {PARAMS.map((p, i) => {
          const y = M.top + i * (ch + 8);
          return (
            <g key={p.label}>
              <text className="axis-title" x={M.left - 8} y={y + ch / 2 + 4} textAnchor="end">
                {p.label}
              </text>
              {wings.map((w, j) => {
                const out = w.startsWith(String(held));
                return (
                  <motion.rect
                    key={w}
                    x={M.left + j * cw + 1.5}
                    y={y}
                    width={Math.max(2, cw - 3)}
                    height={ch}
                    rx={4}
                    initial={false}
                    animate={{ fill: fill(w, p.rise), opacity: opacity(w, p.rise, j) }}
                    transition={{ duration: reduce ? 0 : 0.45, delay: reduce ? 0 : j * 0.015, ease: EASE }}
                    stroke={out ? "var(--ink)" : "none"}
                    strokeWidth={out ? 1.5 : 0}
                    strokeDasharray={out ? "4 3" : undefined}
                  />
                );
              })}
            </g>
          );
        })}
        {cycles.map((c, k) => {
          const x = M.left + (2 * k + 1) * cw;
          const on = c === held;
          return (
            <g key={c} className="diag-handle" role="button" tabIndex={0} aria-pressed={on} aria-label={`Hold out cycle ${c}`} onClick={() => setHeld(c)} onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && setHeld(c)} style={{ cursor: "pointer" }}>
              <rect x={x - cw} y={H - M.bottom + 4} width={2 * cw} height={34} fill="transparent" />
              <text className="axis" x={x - cw / 2} y={H - M.bottom + 16} textAnchor="middle" style={{ fill: C.n, font: "10px var(--font-mono)" }}>
                N
              </text>
              <text className="axis" x={x + cw / 2} y={H - M.bottom + 16} textAnchor="middle" style={{ fill: C.s, font: "10px var(--font-mono)" }}>
                S
              </text>
              <text x={x} y={H - M.bottom + 32} textAnchor="middle" className="diag-label" style={{ fill: on ? "var(--gold)" : "var(--muted)", fontSize: 12 }}>
                {c}
              </text>
            </g>
          );
        })}
      </svg>
      <dl className="diag-read">
        <div>
          <dt>Free values of k and θ</dt>
          <dd className="hot">{free}</dd>
        </div>
        <div>
          <dt>Fitted parameters in all</dt>
          <dd>{row.fitted_parameters}</dd>
        </div>
        <div>
          <dt>Held-out cycle {held}</dt>
          <dd className={conditional ? "inf" : undefined}>{conditional ? "needs its own events" : "uses training values"}</dd>
        </div>
        <div>
          <dt>Gain over the baseline</dt>
          <dd>{plan === "shared" ? "reference" : `${signed(gainOf(row), 3)} ± ${row.paired_se.toFixed(3)}${conditional ? " (bound)" : ""}`}</dd>
        </div>
      </dl>
    </div>
  );
}

/* ── Diagram C: the fixed global quadrature mesh ─────────────────────────── */

type MeshMode = "protocol" | "coarse" | "wide";

// Trapezoid integral of f over [s0, s1] × [0, lMax] with ns × nl nodes.
function trapz2(f: (lat: number, s: number) => number, s0: number, s1: number, ns: number, lMax: number, nl: number) {
  const hs = (s1 - s0) / (ns - 1);
  const hl = lMax / (nl - 1);
  let total = 0;
  for (let i = 0; i < ns; i++) {
    const ws = i === 0 || i === ns - 1 ? 0.5 : 1;
    const s = s0 + i * hs;
    let col = 0;
    for (let j = 0; j < nl; j++) col += (j === 0 || j === nl - 1 ? 0.5 : 1) * f(j * hl, s);
    total += ws * col;
  }
  return total * hs * hl;
}

export function MeshDiagram({ m }: { m: Week4Metrics }) {
  const [box, W] = useWidth<HTMLDivElement>();
  const reduce = useReducedMotion();
  const [mode, setMode] = useState<MeshMode>("protocol");
  const r = m.protocol_fingerprint.recipe;
  const [nS, nL] = r.mesh;
  const [lat0, latMax] = r.domain;
  const [sA, sB] = r.window;
  const base = variant(m, "baseline").fitted_stage_params;
  const [muA, muB] = base.drift;
  const w = base.width[0];

  // Schematic intensity: a gamma-like rise and decay (illustrative), on the fitted baseline drift track and width.
  const lam = useMemo(() => {
    const g = (s: number) => {
      const x = s - sA;
      return x <= 0 ? 0 : Math.pow(x / 5.5, 3) * Math.exp(3 - (3 * x) / 5.5);
    };
    return (lat: number, s: number) => g(s) * Math.exp(-((lat - muA * Math.exp(-s / muB)) ** 2) / (2 * w * w));
  }, [sA, muA, muB, w]);

  const cfg = {
    protocol: { ns: nS, nl: nL, s0: sA, s1: sB },
    coarse: { ns: Math.round((nS - 1) / 8) + 1, nl: Math.round((nL - 1) / 8) + 1, s0: sA, s1: sB },
    wide: { ns: nS, nl: nL, s0: sA - 2, s1: sB + 2 },
  }[mode];
  const ref = useMemo(() => trapz2(lam, sA, sB, nS, latMax, nL), [lam, sA, sB, nS, latMax, nL]);
  const now = useMemo(() => trapz2(lam, cfg.s0, cfg.s1, cfg.ns, latMax, cfg.nl), [lam, cfg.s0, cfg.s1, cfg.ns, latMax, cfg.nl]);

  const narrow = W < 560;
  const H = narrow ? 260 : 320;
  const M = { top: 14, right: 14, bottom: 40, left: narrow ? 40 : 48 };
  const x = lin(sA - 2.5, sB + 2.5, M.left, W - M.right);
  const y = lin(lat0, latMax, H - M.bottom, M.top);

  // Heat cells (drawn coarse, for the eye), then every k-th mesh line.
  const cells = useMemo(() => {
    const out: { s: number; l: number; v: number }[] = [];
    for (let s = sA - 2.5; s < sB + 2.5; s += 0.5) for (let l = 0; l < latMax; l += 2) out.push({ s, l, v: lam(l + 1, s + 0.25) });
    return out;
  }, [lam, sA, sB, latMax]);
  const spaced = (a: number, b: number, n: number) => Array.from({ length: n }, (_, i) => a + ((b - a) * i) / (n - 1));
  const sLines = spaced(cfg.s0, cfg.s1, Math.min(cfg.ns, 41));
  const lLines = spaced(0, latMax, Math.min(cfg.nl, 31));
  const same = mode === "protocol";

  return (
    <div className="diagram" ref={box}>
      <div className="chart-controls">
        <Toggle
          label="Mesh"
          value={mode}
          onChange={setMode}
          options={[
            { v: "protocol", label: "Protocol mesh" },
            { v: "coarse", label: "Coarser mesh" },
            { v: "wide", label: "Wider window" },
          ]}
        />
        <span className="chart-hint">Schematic intensity. The mesh size, the window and the domain are the real protocol values.</span>
      </div>
      <svg width={W} height={H} role="img" aria-label="The quadrature mesh over latitude and time, with a schematic intensity">
        {cells.map((c, i) => (
          <rect key={i} x={x(c.s)} y={y(c.l + 2)} width={x(c.s + 0.5) - x(c.s) + 0.5} height={y(c.l) - y(c.l + 2) + 0.5} fill="var(--amber)" opacity={0.75 * c.v} />
        ))}
        <motion.g initial={false} animate={{ opacity: 1 }} key={mode} transition={{ duration: reduce ? 0 : 0.4 }}>
          {sLines.map((s, i) => (
            <line key={`s${i}`} x1={x(s)} x2={x(s)} y1={y(0)} y2={y(latMax)} stroke={same ? "rgba(255,197,107,.22)" : "rgba(232,69,44,.35)"} strokeWidth={0.8} />
          ))}
          {lLines.map((l, i) => (
            <line key={`l${i}`} x1={x(cfg.s0)} x2={x(cfg.s1)} y1={y(l)} y2={y(l)} stroke={same ? "rgba(255,197,107,.22)" : "rgba(232,69,44,.35)"} strokeWidth={0.8} />
          ))}
        </motion.g>
        <rect x={x(sA)} y={y(latMax)} width={x(sB) - x(sA)} height={y(0) - y(latMax)} fill="none" stroke="var(--gold)" strokeWidth={1.6} strokeDasharray="6 4" />
        <text className="axis-title" x={x(sA) + 6} y={y(latMax) + 16}>
          protocol window
        </text>
        <g className="axis">
          {[0, 15, 30, 45, 60].map((v) => (
            <text key={v} x={M.left - 8} y={y(v) + 4} textAnchor="end">
              {v}°
            </text>
          ))}
          {[-6, 0, 5, 11].map((v) => (
            <text key={v} x={x(v)} y={H - M.bottom + 16} textAnchor="middle">
              {minus(v, 0)}
            </text>
          ))}
        </g>
        <text className="axis-title" x={W - M.right} y={H - 6} textAnchor="end">
          s (yr) →
        </text>
      </svg>
      <dl className="diag-read">
        <div>
          <dt>Nodes (s × |λ|)</dt>
          <dd>
            {cfg.ns} × {cfg.nl}
          </dd>
        </div>
        <div>
          <dt>Window in s</dt>
          <dd>
            {minus(cfg.s0, 0)} to +{cfg.s1} yr
          </dd>
        </div>
        <div>
          <dt>∫∫Λ, relative to the protocol</dt>
          <dd className={same ? undefined : "inf"}>{(now / ref).toFixed(4)}</dd>
        </div>
        <div>
          <dt>Fingerprint</dt>
          <dd className={same ? "hot" : "inf"}>{same ? m.protocol_fingerprint.digest : "differs: refused"}</dd>
        </div>
      </dl>
    </div>
  );
}

/* ── Diagram D: paired differences and the standard-error rule ───────────── */

export function PairedDiagram({ m }: { m: Week4Metrics }) {
  const reduce = useReducedMotion();
  const [box, W] = useWidth<HTMLDivElement>();
  const honest = m.leaderboard.filter((r) => r.kind === "ablation" || r.name === m.submission.variant).sort((a, b) => gainOf(b) - gainOf(a));
  const [name, setName] = useState("width-amplitude");
  const row = variant(m, name);
  const per = Object.entries(m.submission.per_hemicycle);
  const mine = variant(m, m.submission.variant);

  const narrow = W < 560;
  const M = { top: 24, right: 18, bottom: 30, left: 18 };
  const H1 = 104;
  const lo1 = Math.floor(Math.min(...per.map(([, v]) => v)) / 10) * 10;
  const x1 = lin(lo1, 0, M.left, W - M.right);

  const H2 = 120;
  const ends = honest.flatMap((r) => [gainOf(r) - r.paired_se, gainOf(r) + r.paired_se]);
  const lo2 = Math.min(...ends) * 1.08;
  const hi2 = Math.max(...ends) * 1.08;
  const x2 = lin(lo2, hi2, M.left, W - M.right);
  const g = gainOf(row);
  const se = row.paired_se;
  const verdict = g > se ? "win" : g < -se ? "loss" : "tie";
  const tone = verdict === "win" ? C.gold : verdict === "loss" ? C.red : C.muted;
  const z = g / se;

  return (
    <div className="diagram" ref={box}>
      <div className="w4-chipset" role="group" aria-label="Variant">
        <div className="w4-chiprow">
          <span>Honest rows</span>
          {honest.map((r) => (
            <button key={r.name} type="button" className="w4-chip" aria-pressed={r.name === name} onClick={() => setName(r.name)}>
              {r.name === m.submission.variant ? "my model" : variantShort(r.name)}
            </button>
          ))}
        </div>
      </div>

      <svg width={W} height={H1} role="img" aria-label="Held-out score of each of the 18 wings for my model">
        <text className="axis-title" x={M.left} y={14}>
          {narrow ? "Panel 1 · held-out score of each wing" : "Panel 1 · held-out score of each wing, my model (nats per hemicycle-year)"}
        </text>
        <line x1={x1(lo1)} x2={x1(0)} y1={60} y2={60} stroke="var(--line)" />
        {per.map(([wing, v], i) => (
          <motion.circle
            key={wing}
            cx={x1(v)}
            cy={60}
            r={6}
            fill={wing.endsWith("N") ? C.n : C.s}
            stroke="#07070b"
            strokeWidth={1.5}
            initial={reduce ? false : { opacity: 0, cy: 40 }}
            whileInView={{ opacity: 0.9, cy: 60 }}
            viewport={{ once: true }}
            transition={{ duration: 0.5, delay: i * 0.03, ease: EASE }}
          >
            <title>{`${wing}: ${minus(v, 2)}`}</title>
          </motion.circle>
        ))}
        {/* The mean gain of my model, drawn at the same scale. */}
        <line x1={x1(-10)} x2={x1(-10 - gainOf(mine))} y1={36} y2={36} stroke={C.gold} strokeWidth={4} />
        <text className="diag-label" x={x1(-10) + 8} y={40} style={{ fill: C.gold, fontSize: 12 }}>
          {narrow ? "my gain" : `size of my mean gain: ${gainOf(mine).toFixed(3)}`}
        </text>
        <g className="axis">
          {[lo1, lo1 / 2, 0].map((v) => (
            <text key={v} x={x1(v)} y={84} textAnchor="middle">
              {minus(v, 0)}
            </text>
          ))}
        </g>
      </svg>

      <svg width={W} height={H2} role="img" aria-label="Mean paired gain with one standard error, against zero">
        <text className="axis-title" x={M.left} y={14}>
          {narrow ? "Panel 2 · mean paired gain ± one SE" : "Panel 2 · mean paired gain ± one standard error (positive = better)"}
        </text>
        <rect x={x2(-se)} y={36} width={x2(se) - x2(-se)} height={50} fill="rgba(142,134,152,.14)" />
        <text className="axis-title" x={x2(0)} y={100} textAnchor="middle" style={{ fill: "var(--muted)", fontSize: 11 }}>
          tie zone: |gain| ≤ SE
        </text>
        <line x1={x2(0)} x2={x2(0)} y1={30} y2={92} stroke="var(--ink-2)" strokeDasharray="4 4" />
        <motion.line initial={false} animate={{ x1: x2(g - se), x2: x2(g + se) }} transition={{ duration: reduce ? 0 : 0.6, ease: EASE }} y1={61} y2={61} stroke={tone} strokeWidth={3} strokeLinecap="round" />
        <motion.circle initial={false} animate={{ cx: x2(g) }} transition={{ duration: reduce ? 0 : 0.6, ease: EASE }} cy={61} r={8} fill={tone} stroke="#07070b" strokeWidth={2} />
        <g className="axis">
          {[-1, 0, 1].map((v) => (
            <text key={v} x={x2(v)} y={H2 - 4} textAnchor="middle">
              {signed(v, 0)}
            </text>
          ))}
        </g>
      </svg>

      <dl className="diag-read">
        <div>
          <dt>Mean gain ± SE</dt>
          <dd className="hot">
            {signed(g, 3)} ± {se.toFixed(3)}
          </dd>
        </div>
        <div>
          <dt>Gain ÷ SE</dt>
          <dd>{minus(z, 1)}</dd>
        </div>
        <div>
          <dt>Median gain</dt>
          <dd>{signed(-row.paired_median, 3)}</dd>
        </div>
        <div>
          <dt>Wings better</dt>
          <dd>
            {row.wings_better}/{WINGS}
          </dd>
        </div>
        <div>
          <dt>Reading</dt>
          <dd className={verdict === "loss" ? "inf" : verdict === "win" ? "hot" : undefined}>{verdict}</dd>
        </div>
      </dl>
    </div>
  );
}

/* ── Diagram E: what the held-out wing may give to its own score ─────────── */

type Breach = 0 | 1 | 2 | 3;

const ROWS: { k: string; honest: string; breach: Breach; bad: string }[] = [
  { k: "Amplitude", honest: "area record, map fitted on the training wings", breach: 1, bad: "fitted on the held-out events" },
  { k: "Clock s", honest: "its own events, drift timescale from the training fold", breach: 2, bad: "all-data alignment, all 18 wings together" },
  { k: "Shape parameters", honest: "training wings only", breach: 3, bad: "rise fitted on the scored wing (wing_rise)" },
];

export function ProtocolDiagram({ m, halfNat, best }: { m: Week4Metrics; halfNat: number; best: number }) {
  const reduce = useReducedMotion();
  const [b, setB] = useState<Breach>(0);
  const v = violations(m);
  const pick = b === 0 ? null : v[b - 1];
  // The last column of the Task 41 table: parameters that come from the held-out wing.
  const fromHeld = m.printed.gaming_table
    .split("\n")
    .map((l) => /^(\d) · .*\s(\d+)$/.exec(l.trim()))
    .filter((h): h is RegExpExecArray => h !== null)
    .map((h) => Number(h[2]));

  return (
    <div className="diagram">
      <div className="chart-controls">
        <Toggle
          label="Protocol"
          value={String(b) as "0" | "1" | "2" | "3"}
          onChange={(s) => setB(Number(s) as Breach)}
          options={[
            { v: "0", label: "Honest" },
            { v: "1", label: "Violation 1" },
            { v: "2", label: "Violation 2" },
            { v: "3", label: "Violation 3" },
          ]}
        />
        <span className="chart-hint">Real values from the Task 41 table.</span>
      </div>
      <div className="w4-proto">
        {ROWS.map((r) => {
          const on = r.breach === b;
          return (
            <motion.div key={r.k} className={`w4-proto-row${on ? " on" : ""}`} layout={!reduce}>
              <span className="w4-proto-k">{r.k}</span>
              <span className="w4-proto-v">
                <span className={`w4-src ${on ? "off" : "ok"}`}>{r.honest}</span>
                {on && (
                  <motion.span className="w4-src bad" initial={reduce ? false : { opacity: 0, x: -12 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.4, ease: EASE }}>
                    → {r.bad}
                  </motion.span>
                )}
              </span>
            </motion.div>
          );
        })}
      </div>
      <dl className="diag-read">
        <div>
          <dt>Score bought</dt>
          <dd className={pick ? "inf" : undefined}>{pick ? `${pick.bought.toFixed(3)} ± ${pick.se.toFixed(3)}` : "0 (reference)"}</dd>
        </div>
        <div>
          <dt>Wings improved</dt>
          <dd>{pick ? `${pick.better}/${WINGS}` : "–"}</dd>
        </div>
        <div>
          <dt>Parameters from the held-out wing</dt>
          <dd>{pick ? fromHeld[b - 1] ?? "–" : 0}</dd>
        </div>
        <div>
          <dt>÷ half-nat rule</dt>
          <dd>{pick ? `× ${(pick.bought / halfNat).toFixed(1)}` : "–"}</dd>
        </div>
        <div>
          <dt>÷ best honest gain</dt>
          <dd>{pick ? `× ${(pick.bought / best).toFixed(2)}` : "–"}</dd>
        </div>
      </dl>
    </div>
  );
}
