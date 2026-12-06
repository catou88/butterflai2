import { useEffect, useMemo, useRef, useState } from "react";
import { motion, useInView, useReducedMotion } from "motion/react";
import { Toggle, useWidth } from "./chartKit";
import { useJson } from "../data/load";
import { loadYear, type Track } from "./sunClock";
import { num, W7 } from "../data/week7";

// Diagrams for the Week 7 steps.
// A (the viewing window) uses real catalog rows: the north wing of cycle 19, the wing of Figures 1 and 12.
// B (rotation frames) draws the fitted rotation law of Figure 2(c); the nest that it carries is schematic.
// C (the gauge) and D (two wings) draw numbers from the board in REPORT.md (src/data/week7.ts).

const EASE = [0.16, 1, 0.3, 1] as const;
const C = { a: "var(--north)", b: "var(--south)", ink: "var(--ink)", muted: "var(--muted)", grid: "#1d1a26", gold: "var(--gold)", red: "#ff6b6b" };

const lin = (d0: number, d1: number, r0: number, r1: number) => (v: number) => r0 + ((v - d0) / (d1 - d0)) * (r1 - r0);
const pathOf = (pts: [number, number][]) => pts.map(([x, y], i) => `${i ? "L" : "M"}${x.toFixed(1)},${y.toFixed(1)}`).join("");
const wrap360 = (v: number) => ((v % 360) + 360) % 360;

function useDraw<T extends Element>() {
  const ref = useRef<T>(null);
  const seen = useInView(ref, { once: true, amount: 0.3 });
  return [ref, seen] as const;
}

/* ── Diagram A: the viewing window, on real data ────────────────────────── */

// The replay files count days from 1 Jan 1878, UTC (JD 2406985.5). L0 uses the same mean-period formula as
// scripts/extract.py, which ignores the eccentricity of Earth's orbit (about a degree at most).
const JD_EPOCH = 2406985.5;
const CARRINGTON_EPOCH_JD = 2398167.4;
const SYNODIC_DAYS = num("carringtonPeriod");
const L0 = (day: number) => wrap360(360 - (((JD_EPOCH + day - CARRINGTON_EPOCH_JD) / SYNODIC_DAYS) % 1) * 360);

const WING_CYCLE = 19;
const WIN_START = 1958.6; // decimal year: the window of Figure 1
const WIN_DAYS = 220;

function decYear(day: number) {
  const ms = Date.UTC(1878, 0, 1) + day * 86_400_000;
  const y = new Date(ms).getUTCFullYear();
  return y + (ms - Date.UTC(y, 0, 1)) / (Date.UTC(y + 1, 0, 1) - Date.UTC(y, 0, 1));
}
function dayOfDecYear(t: number) {
  const y = Math.floor(t);
  const ms = Date.UTC(y, 0, 1) + (t - y) * (Date.UTC(y + 1, 0, 1) - Date.UTC(y, 0, 1));
  return (ms - Date.UTC(1878, 0, 1)) / 86_400_000;
}

interface Butterfly {
  t: number[];
  lat: number[];
  cycle: number[];
}
interface WingEvent {
  day: number;
  cmd: number;
  phi: number;
}

export function WindowDiagram() {
  const reduce = useReducedMotion();
  const [box, W] = useWidth<HTMLDivElement>();
  const near = useInView(box, { once: true, margin: "600px" });
  const bf = useJson<Butterfly>(1, "butterfly.json");
  const [tracks, setTracks] = useState<Track[] | null>(null);
  const [mode, setMode] = useState<"phi" | "cmd">("phi");
  const touched = useRef(false);
  const seen = useInView(box, { once: true, amount: 0.3 });

  // The years of the wing, loaded once the diagram is near the screen.
  const years = useMemo(() => {
    if (bf.status !== "ready") return null;
    const { t, lat, cycle } = bf.metrics;
    let lo = Infinity;
    let hi = -Infinity;
    for (let i = 0; i < t.length; i++)
      if (cycle[i] === WING_CYCLE && lat[i] > 0) {
        lo = Math.min(lo, t[i]);
        hi = Math.max(hi, t[i]);
      }
    return [Math.floor(lo), Math.floor(hi)] as const;
  }, [bf]);

  useEffect(() => {
    if (!near || !years) return;
    let live = true;
    const ys = Array.from({ length: years[1] - years[0] + 1 }, (_, i) => years[0] + i);
    Promise.all(ys.map(loadYear)).then(
      (all) => live && setTracks(all.flat()),
      () => live && setTracks([]),
    );
    return () => {
      live = false;
    };
  }, [near, years]);

  // Show the change of axis once, a short time after the diagram comes into view.
  useEffect(() => {
    if (!seen || reduce || !tracks) return;
    const id = window.setTimeout(() => !touched.current && setMode("cmd"), 2600);
    return () => window.clearTimeout(id);
  }, [seen, reduce, tracks]);

  // Each event of the wing, matched to the first daily row of its group (same time, same latitude).
  const wing = useMemo(() => {
    if (bf.status !== "ready" || !tracks) return null;
    const first = new Map<string, { t: number; day: number; cmd: number }[]>();
    const seenId = new Set<string>();
    for (const [id, rows] of tracks) {
      if (seenId.has(id) || !rows.length) continue;
      seenId.add(id);
      const [day, la, cmd] = rows[0];
      const k = la.toFixed(1);
      const list = first.get(k) ?? [];
      list.push({ t: decYear(day), day, cmd });
      first.set(k, list);
    }
    const { t, lat, cycle } = bf.metrics;
    const out: WingEvent[] = [];
    for (let i = 0; i < t.length; i++) {
      if (cycle[i] !== WING_CYCLE || lat[i] <= 0) continue;
      const m = (first.get(lat[i].toFixed(1)) ?? []).find((f) => Math.abs(f.t - t[i]) < 3e-4);
      if (m) out.push({ day: m.day, cmd: m.cmd, phi: wrap360(m.cmd + L0(m.day)) });
    }
    return out;
  }, [bf, tracks]);

  if (!wing) {
    return (
      <div className="diagram" ref={box}>
        <p className="chart-hint">{bf.status === "error" ? "The event table did not load." : "Loading the catalog rows of the wing…"}</p>
      </div>
    );
  }

  const day0 = dayOfDecYear(WIN_START);
  const win = wing.filter((e) => e.day >= day0 && e.day < day0 + WIN_DAYS);
  const cmdMode = mode === "cmd";

  const narrow = W < 640;
  const H = narrow ? 280 : 330;
  const histW = narrow ? 90 : Math.min(220, W * 0.24);
  const M = { top: 24, right: histW + 26, bottom: 40, left: narrow ? 44 : 52 };
  const x = lin(0, WIN_DAYS, M.left, W - M.right);
  const yPhi = lin(0, 360, H - M.bottom, M.top);
  const yCmd = lin(-180, 180, H - M.bottom, M.top);
  const yOf = (e: WingEvent) => (cmdMode ? yCmd(e.cmd) : yPhi(e.phi));

  // The visible half (|CMD| ≤ 90°), one thin strip per day, and the central meridian L0(t).
  const strips: { d: number; y0: number; y1: number }[] = [];
  for (let d = 0; d < WIN_DAYS; d++) {
    const c = L0(day0 + d + 0.5);
    const lo = c - 90;
    const hi = c + 90;
    const parts: [number, number][] = lo < 0 ? [[0, hi], [lo + 360, 360]] : hi > 360 ? [[lo, 360], [0, hi - 360]] : [[lo, hi]];
    for (const [a, b] of parts) strips.push({ d, y0: yPhi(b), y1: yPhi(a) });
  }
  const meridian: string[] = [];
  let seg: [number, number][] = [];
  let prev = L0(day0);
  for (let d = 0; d <= WIN_DAYS; d += 0.25) {
    const c = L0(day0 + d);
    if (Math.abs(c - prev) > 180) {
      meridian.push(pathOf(seg));
      seg = [];
    }
    seg.push([x(d), yPhi(c)]);
    prev = c;
  }
  meridian.push(pathOf(seg));

  // Sideways histogram of the whole wing, 10° bins, on the same vertical axis.
  const bins = new Array(36).fill(0);
  for (const e of wing) {
    const v = cmdMode ? e.cmd + 180 : e.phi;
    bins[Math.min(35, Math.max(0, Math.floor(v / 10)))]++;
  }
  const maxBin = Math.max(...bins, 1);
  const hx0 = W - M.right + 18;
  const hx = lin(0, maxBin, hx0, W - 8);
  const uniform = wing.length / 36;
  const binY = (i: number) => (cmdMode ? yCmd(-180 + i * 10 + 10) : yPhi(i * 10 + 10));
  const binH = Math.abs(yPhi(10) - yPhi(0));

  const abs = wing.map((e) => Math.abs(e.cmd)).sort((a, b) => a - b);
  const median = abs.length ? (abs[(abs.length - 1) >> 1] + abs[abs.length >> 1]) / 2 : 0;
  const east = wing.filter((e) => e.cmd < 0).length / Math.max(1, wing.length);
  const T = { duration: reduce ? 0 : 1.1, ease: EASE };

  return (
    <div className="diagram" ref={box}>
      <div className="chart-controls">
        <Toggle
          label="Vertical axis"
          value={mode}
          onChange={(v) => {
            touched.current = true;
            setMode(v);
          }}
          options={[
            { v: "phi", label: "Carrington longitude φ" },
            { v: "cmd", label: "Distance from centre (CMD)" },
          ]}
        />
        <span className="chart-hint">Real data: the north wing of cycle 19, first observations.</span>
      </div>
      <div>
        <svg width={W} height={H} role="img" aria-label="First observations of one wing against time, in Carrington longitude or in central meridian distance, with a histogram of the whole wing">
          <defs>
            <clipPath id="w7-win">
              <rect x={M.left} y={M.top} width={W - M.right - M.left} height={H - M.bottom - M.top} />
            </clipPath>
          </defs>
          <text className="axis-title" x={M.left} y={14}>
            {cmdMode ? "CMD at first observation [°], negative = east" : "Carrington longitude φ [°]"}
          </text>

          <g clipPath="url(#w7-win)">
            <motion.g initial={false} animate={{ opacity: cmdMode ? 0 : 1 }} transition={{ duration: reduce ? 0 : 0.6 }}>
              {strips.map((s, i) => (
                <rect key={i} x={x(s.d)} width={x(1) - x(0) + 0.4} y={s.y0} height={s.y1 - s.y0} fill="rgba(255,197,107,.07)" />
              ))}
              {meridian.map((d, i) => (
                <path key={i} d={d} fill="none" stroke={C.red} strokeWidth={1.3} opacity={0.8} />
              ))}
            </motion.g>
            <motion.g initial={false} animate={{ opacity: cmdMode ? 1 : 0 }} transition={{ duration: reduce ? 0 : 0.6 }}>
              <rect x={M.left} width={W - M.right - M.left} y={yCmd(90)} height={yCmd(-90) - yCmd(90)} fill="rgba(255,197,107,.07)" />
              <line x1={M.left} x2={W - M.right} y1={yCmd(0)} y2={yCmd(0)} stroke={C.red} strokeWidth={1.3} opacity={0.8} />
            </motion.g>
            {win.map((e, i) => (
              <motion.circle
                key={i}
                cx={x(e.day - day0)}
                initial={false}
                animate={{ cy: yOf(e) }}
                transition={{ ...T, delay: reduce ? 0 : (i % 40) * 0.006 }}
                r={2.6}
                fill={C.b}
                opacity={0.9}
              />
            ))}
          </g>

          {(cmdMode ? [-180, -90, 0, 90, 180] : [0, 90, 180, 270, 360]).map((v) => {
            const yy = cmdMode ? yCmd(v) : yPhi(v);
            return (
              <g key={`${mode}${v}`} className="axis">
                <line x1={M.left - 4} x2={M.left} y1={yy} y2={yy} stroke="var(--line)" />
                <text x={M.left - 8} y={yy + 4} textAnchor="end">
                  {v}
                </text>
              </g>
            );
          })}
          <line x1={M.left} x2={W - M.right} y1={H - M.bottom} y2={H - M.bottom} stroke="var(--line)" />
          {[0, 50, 100, 150, 200].map((v) => (
            <g key={v} className="axis">
              <line x1={x(v)} x2={x(v)} y1={H - M.bottom} y2={H - M.bottom + 4} stroke="var(--line)" />
              <text x={x(v)} y={H - M.bottom + 16} textAnchor="middle">
                {v}
              </text>
            </g>
          ))}
          <text className="axis-title" x={W - M.right} y={H - 6} textAnchor="end">
            {`days from ${WIN_START} →`}
          </text>
          <motion.text className="diag-label" initial={false} animate={{ opacity: cmdMode ? 0 : 1 }} x={W - M.right - 4} y={M.top + 14} textAnchor="end" style={{ fill: C.red, fontSize: 11 }}>
            red: L0, the longitude that faces Earth
          </motion.text>

          {/* The whole wing as a sideways histogram. */}
          <text className="axis-title" x={hx0} y={14}>
            whole wing
          </text>
          {bins.map((n, i) => (
            <motion.rect
              key={i}
              x={hx0}
              initial={false}
              animate={{ width: Math.max(0, hx(n) - hx0), y: binY(i) }}
              transition={T}
              height={Math.max(1, binH - 1)}
              fill={C.b}
              opacity={0.75}
            />
          ))}
          <line x1={hx(uniform)} x2={hx(uniform)} y1={M.top} y2={H - M.bottom} stroke={C.muted} strokeDasharray="3 4" />
          <text className="axis" x={hx(uniform) + 4} y={H - M.bottom + 16} style={{ fill: C.muted, font: "11px var(--font-mono)" }}>
            even
          </text>
        </svg>
      </div>
      <dl className="diag-read">
        <div>
          <dt>Events in the wing</dt>
          <dd>{wing.length.toLocaleString("en-US")}</dd>
        </div>
        <div>
          <dt>Events in the window</dt>
          <dd>{win.length}</dd>
        </div>
        <div>
          <dt>Median |CMD|</dt>
          <dd className="hot">{median.toFixed(1)}°</dd>
        </div>
        <div>
          <dt>First seen east of centre</dt>
          <dd className="hot">{(east * 100).toFixed(1)}%</dd>
        </div>
        <div>
          <dt>Notebook, this wing</dt>
          <dd>
            {W7.wing19Median}° and {W7.wing19East}
          </dd>
        </div>
      </dl>
    </div>
  );
}

/* ── Diagram B: a rigid frame against differential rotation ─────────────── */

const OMEGA_A = num("omegaA");
const OMEGA_B = num("omegaB");
const CARR_SIDEREAL = num("carringtonSidereal");
const KERNEL_HALF = (180 / Math.PI) / Math.sqrt(200); // κ_φ = 200: approximately 4°
const driftPerRotation = (lat: number) => (OMEGA_A - OMEGA_B * Math.sin((lat * Math.PI) / 180) ** 2 - CARR_SIDEREAL) * SYNODIC_DAYS;

export function DriftDiagram() {
  const reduce = useReducedMotion();
  const [box, W] = useWidth<HTMLDivElement>();
  const [ref, seen] = useDraw<HTMLDivElement>();
  const [lat, setLat] = useState(5);
  const [frame, setFrame] = useState<"rigid" | "tracking">("rigid");

  const narrow = W < 560;
  const H = narrow ? 260 : 300;
  const M = { top: 22, right: narrow ? 56 : 90, bottom: 40, left: narrow ? 44 : 52 };
  const NROT = 3;
  const x = lin(0, NROT, M.left, W - M.right);
  const y = lin(-22, 30, H - M.bottom, M.top);
  const drift = driftPerRotation(lat);
  const child = drift; // the nest moves with the plasma: one rotation later it is here
  const centre = frame === "rigid" ? 0 : child;
  const inside = Math.abs(child - centre) <= KERNEL_HALF;
  const T = { duration: reduce ? 0 : 0.7, ease: EASE };

  const line = (la: number) => pathOf([0, NROT].map((n) => [x(n), y(n * driftPerRotation(la))] as [number, number]));
  const bandTop = (c: (n: number) => number) =>
    pathOf([
      ...[0, NROT].map((n) => [x(n), y(c(n) + KERNEL_HALF)] as [number, number]),
      ...[NROT, 0].map((n) => [x(n), y(c(n) - KERNEL_HALF)] as [number, number]),
    ]) + "Z";
  const band = frame === "rigid" ? bandTop(() => 0) : bandTop((n) => n * drift);

  return (
    <div className="diagram" ref={box}>
      <div className="chart-controls">
        <Toggle
          label="Frame of the kernel"
          value={frame}
          onChange={setFrame}
          options={[
            { v: "rigid", label: "Rigid Carrington frame" },
            { v: "tracking", label: "Tracking (advected)" },
          ]}
        />
        <input
          className="diag-range"
          type="range"
          min={0}
          max={35}
          step={1}
          value={lat}
          aria-label="Latitude of the nest"
          aria-valuetext={`${lat} degrees`}
          onChange={(e) => setLat(Number(e.target.value))}
        />
        <span className="chart-hint">Fitted rotation law. The nest is schematic.</span>
      </div>
      <div ref={ref}>
        <svg width={W} height={H} role="img" aria-label="Longitude drift of a nest against rotations, for three latitudes, with the kernel band of a rigid or a tracking frame">
          <text className="axis-title" x={M.left} y={14}>
            change in Carrington longitude since the parent [°]
          </text>
          {[-20, -10, 0, 10, 20, 30].map((v) => (
            <g key={v} className="axis">
              <line x1={M.left} x2={W - M.right} y1={y(v)} y2={y(v)} stroke={v === 0 ? "rgba(255,255,255,.25)" : C.grid} />
              <text x={M.left - 8} y={y(v) + 4} textAnchor="end">
                {v > 0 ? `+${v}` : v}
              </text>
            </g>
          ))}
          {[0, 1, 2, 3].map((n) => (
            <g key={n} className="axis">
              <text x={x(n)} y={H - M.bottom + 17} textAnchor="middle">
                {n}
              </text>
            </g>
          ))}
          <text className="axis-title" x={W - M.right} y={H - 6} textAnchor="end">
            rotations after the parent emerged →
          </text>

          {/* The kernel of the mark: ±4° around where the model looks for the child. */}
          <motion.path d={band} initial={false} animate={{ d: band }} transition={T} fill="rgba(255,197,107,.14)" stroke="rgba(255,197,107,.5)" strokeDasharray="4 4" />

          {[5, 15, 25].map((la) => (
            <g key={la}>
              <path d={line(la)} fill="none" stroke={C.muted} strokeWidth={1} strokeDasharray="2 4" opacity={seen || reduce ? 0.8 : 0} />
              <text className="axis" x={x(NROT) + 6} y={y(NROT * driftPerRotation(la)) + 4} style={{ fill: C.muted, font: "11px var(--font-mono)" }}>
                {la}°
              </text>
            </g>
          ))}
          <motion.path d={line(lat)} initial={false} animate={{ d: line(lat) }} transition={T} fill="none" stroke={C.gold} strokeWidth={2.6} />

          <circle cx={x(0)} cy={y(0)} r={6} fill={C.a} stroke="#07070b" strokeWidth={2} />
          <text className="diag-label" x={x(0) + 10} y={y(0) - 10} style={{ fill: C.a }}>
            parent
          </text>
          <motion.circle cx={x(1)} initial={false} animate={{ cy: y(child) }} transition={T} r={6} fill={inside ? C.b : C.red} stroke="#07070b" strokeWidth={2} />
          <motion.text className="diag-label" x={x(1) + 10} initial={false} animate={{ y: y(child) + (child >= 0 ? -10 : 20) }} transition={T} style={{ fill: inside ? C.b : C.red }}>
            {inside ? "child: inside the kernel" : "child: outside the kernel"}
          </motion.text>
        </svg>
      </div>
      <dl className="diag-read">
        <div>
          <dt>Latitude of the nest</dt>
          <dd>{lat}°</dd>
        </div>
        <div>
          <dt>Ω(λ), sidereal</dt>
          <dd>{(OMEGA_A - OMEGA_B * Math.sin((lat * Math.PI) / 180) ** 2).toFixed(3)} °/day</dd>
        </div>
        <div>
          <dt>Drift per rotation</dt>
          <dd className="hot">
            {drift >= 0 ? "+" : "−"}
            {Math.abs(drift).toFixed(1)}°
          </dd>
        </div>
        <div>
          <dt>Kernel half-width</dt>
          <dd>≈ {KERNEL_HALF.toFixed(0)}°</dd>
        </div>
        <div>
          <dt>Child after one rotation</dt>
          <dd className={inside ? "hot" : "inf"}>{inside ? "inside" : "outside"}</dd>
        </div>
      </dl>
    </div>
  );
}

/* ── Diagram C: two units, and the baseline ─────────────────────────────── */

interface BoardRow {
  key: string;
  name: string;
  gain: number;
}

const BOARD: BoardRow[] = [
  { key: "active", name: "One active longitude", gain: num("active") },
  { key: "nest", name: "Nest mixture, every pair", gain: num("nest") },
  { key: "noret", name: "Nest, returns removed", gain: num("noReturns") },
  { key: "control", name: "Zero-information control", gain: num("control") },
];

export function GaugeDiagram() {
  const reduce = useReducedMotion();
  const [box, W] = useWidth<HTMLDivElement>();
  const [base, setBase] = useState<"window" | "uniform">("window");
  const uniform = base === "uniform";
  const ap = num("aperture");

  const narrow = W < 620;
  const groundW = narrow ? 0 : 170;
  const rowH = 46;
  const H = 40 + (BOARD.length + 1) * rowH + 34;
  const M = { top: 40, right: narrow ? 66 : 90, bottom: 34, left: narrow ? 130 : 190 + groundW };
  const dom: [number, number] = uniform ? [-0.05, 1.35] : [-0.008, 0.024];
  const x = lin(dom[0], dom[1], M.left, W - M.right);
  const x0 = x(0);
  const T = { duration: reduce ? 0 : 0.9, ease: EASE };
  const rows = [{ key: "window", name: "Viewing window only", gain: 0 }, ...BOARD];
  const ticks = uniform ? [0, 0.5, 1] : [0, 0.01, 0.02];
  const nest = num("nest");
  const share = ap / (ap + nest);

  return (
    <div className="diagram" ref={box}>
      <div className="chart-controls">
        <Toggle
          label="Baseline of the mark score"
          value={base}
          onChange={setBase}
          options={[
            { v: "window", label: "Against the viewing window" },
            { v: "uniform", label: "Against a uniform density" },
          ]}
        />
        <span className="chart-hint">Values from the board of the notebook.</span>
      </div>
      <svg width={W} height={H} role="img" aria-label="The ground term in nats per hemicycle-year beside the mark term in nats per event, for each row of the board">
        {!narrow && (
          <>
            <text className="axis-title" x={8} y={16}>
              Ground term
            </text>
            <text className="axis" x={8} y={30} style={{ fill: C.muted, font: "11px var(--font-mono)" }}>
              nats per hemicycle-year
            </text>
            <line x1={groundW + 4} x2={groundW + 4} y1={M.top - 6} y2={H - M.bottom + 6} stroke="var(--line)" strokeDasharray="2 4" />
          </>
        )}
        <text className="axis-title" x={M.left} y={16}>
          Mark term, held out
        </text>
        <text className="axis" x={M.left} y={30} style={{ fill: C.muted, font: "11px var(--font-mono)" }}>
          {narrow ? "nats per event · not added" : "nats per event · never added to the left column"}
        </text>
        {ticks.map((v) => (
          <g key={`${base}${v}`} className="axis">
            <line x1={x(v)} x2={x(v)} y1={M.top} y2={H - M.bottom} stroke={v === 0 ? "rgba(255,255,255,.25)" : C.grid} />
            <text x={x(v)} y={H - M.bottom + 16} textAnchor="middle">
              {v === 0 ? "0" : `+${v}`}
            </text>
          </g>
        ))}
        {rows.map((r, i) => {
          const yy = M.top + i * rowH + 8;
          const inst = uniform ? ap : 0;
          const total = inst + r.gain;
          return (
            <g key={r.key}>
              {!narrow && (
                <text className="axis" x={8} y={yy + 18} style={{ fill: "var(--ink-2)", font: "12px var(--font-mono)" }}>
                  {W7.groundNll}
                </text>
              )}
              <text className="axis-title" x={M.left - 10} y={yy + 18} textAnchor="end">
                {r.name}
              </text>
              {/* The instrument: what the window is worth against a uniform density. */}
              <motion.rect
                y={yy + 4}
                height={22}
                initial={false}
                animate={{ x: x0, width: Math.max(0, x(inst) - x0) }}
                transition={T}
                fill={C.a}
                opacity={0.8}
              />
              {/* The Sun: the gain of this row over the window. */}
              <motion.rect
                y={yy + 4}
                height={22}
                initial={false}
                animate={{ x: Math.min(x(inst), x(total)), width: Math.max(r.key === "window" ? 0 : 1.5, Math.abs(x(total) - x(inst))) }}
                transition={T}
                fill={r.gain >= 0 ? C.gold : C.b}
              />
              <motion.text
                className="axis"
                initial={false}
                animate={{ x: Math.max(x(total), x(inst), x0) + 6 }}
                transition={T}
                y={yy + 19}
                style={{ fill: C.ink, font: "11px var(--font-mono)" }}
              >
                {r.key === "window" ? (uniform ? W7.aperture : "0 (the baseline)") : (total >= 0 ? "+" : "−") + Math.abs(total).toFixed(4)}
              </motion.text>
            </g>
          );
        })}
      </svg>
      <dl className="diag-read">
        <div>
          <dt>Window against uniform</dt>
          <dd>{W7.aperture} nats/event</dd>
        </div>
        <div>
          <dt>Nest against the window</dt>
          <dd>{W7.nest} nats/event</dd>
        </div>
        <div>
          <dt>Instrument : Sun</dt>
          <dd className="hot">{Math.round(ap / nest)} : 1</dd>
        </div>
        <div>
          <dt>Nest row, reported against uniform</dt>
          <dd className={uniform ? "hot" : undefined}>
            {(ap + nest).toFixed(4)}, of which {(share * 100).toFixed(1)}% is the instrument
          </dd>
        </div>
      </dl>
    </div>
  );
}

/* ── Diagram D: a standard error from two wings ─────────────────────────── */

interface Pair {
  key: string;
  label: string;
  names: [string, string];
  mean: number;
  se: number;
  exact?: [number, number];
}

const PAIRS: Pair[] = [
  { key: "active", label: "Active longitude", names: ["fold 18", "fold 19"], mean: num("active"), se: num("activeSe"), exact: [num("activeFold18"), num("activeFold19")] },
  { key: "nest", label: "Nest mixture", names: ["18N", "19N"], mean: num("nest"), se: num("nestSe") },
  { key: "noret", label: "Returns removed", names: ["wing a", "wing b"], mean: num("noReturns"), se: num("noReturnsSe") },
  { key: "arrow", label: "Arrow A, 20–34 d", names: ["wing a", "wing b"], mean: num("arrowA"), se: num("arrowSe") },
];

const sgn = (v: number, d = 4) => `${v >= 0 ? "+" : "−"}${Math.abs(v).toFixed(d)}`;

export function TwoWingsDiagram() {
  const reduce = useReducedMotion();
  const [box, W] = useWidth<HTMLDivElement>();
  const [key, setKey] = useState("nest");
  const p = PAIRS.find((q) => q.key === key) ?? PAIRS[1];
  const measured: [number, number] = p.exact ?? [p.mean - p.se, p.mean + p.se];
  const [moved, setMoved] = useState<number | null>(null);
  const g1 = measured[0];
  const g2 = moved ?? measured[1];
  const mean = (g1 + g2) / 2;
  const se = Math.abs(g1 - g2) / 2; // sd(ddof = 1) / √2 for two values
  const covers2 = Math.abs(mean) <= 2 * se;

  const narrow = W < 560;
  const H = narrow ? 190 : 210;
  const M = { top: 34, right: 20, bottom: 40, left: 20 };
  const dom: [number, number] = [-0.016, 0.034];
  const x = lin(dom[0], dom[1], M.left, W - M.right);
  const yAxis = H - M.bottom;
  const yDots = 104;
  const T = { duration: reduce ? 0 : 0.6, ease: EASE };

  return (
    <div className="diagram" ref={box}>
      <div className="chart-controls">
        <Toggle
          label="Comparison"
          value={key}
          onChange={(v) => {
            setKey(v);
            setMoved(null);
          }}
          options={PAIRS.map((q) => ({ v: q.key, label: q.label }))}
        />
        <input
          className="diag-range"
          type="range"
          min={dom[0]}
          max={dom[1]}
          step={0.0001}
          value={g2}
          aria-label="Move the second wing"
          aria-valuetext={sgn(g2)}
          onChange={(e) => setMoved(Number(e.target.value))}
        />
        <button type="button" className="diag-btn" onClick={() => setMoved(null)} disabled={moved === null}>
          ↺ Measured values
        </button>
        <span className="chart-hint">Measured per-wing gains. The slider moves the second wing to a value that was not measured.</span>
      </div>
      <svg width={W} height={H} role="img" aria-label="Two per-wing gains on a line, their mean, and bands of one and two paired standard errors">
        <text className="axis-title" x={M.left} y={14}>
          held-out difference [nats per event], one dot per scored wing
        </text>
        <motion.rect initial={false} animate={{ x: x(mean - 2 * se), width: Math.max(0, x(mean + 2 * se) - x(mean - 2 * se)) }} transition={T} y={yDots - 30} height={60} fill="rgba(255,197,107,.08)" />
        <motion.rect initial={false} animate={{ x: x(mean - se), width: Math.max(0, x(mean + se) - x(mean - se)) }} transition={T} y={yDots - 30} height={60} fill="rgba(255,197,107,.18)" />
        <line x1={x(0)} x2={x(0)} y1={M.top} y2={yAxis} stroke="rgba(255,255,255,.45)" />
        <text className="axis" x={x(0) + 4} y={M.top + 8} style={{ fill: C.muted, font: "11px var(--font-mono)" }}>
          0: no gain
        </text>
        <line x1={M.left} x2={W - M.right} y1={yAxis} y2={yAxis} stroke="var(--line)" />
        {[-0.01, 0, 0.01, 0.02, 0.03].map((v) => (
          <g key={v} className="axis">
            <line x1={x(v)} x2={x(v)} y1={yAxis} y2={yAxis + 4} stroke="var(--line)" />
            <text x={x(v)} y={yAxis + 16} textAnchor="middle">
              {v === 0 ? "0" : sgn(v, 2)}
            </text>
          </g>
        ))}
        {[g1, g2].map((g, i) => (
          <g key={i}>
            <motion.circle initial={false} animate={{ cx: x(g) }} transition={moved !== null && i === 1 ? { duration: 0 } : T} cy={yDots} r={7} fill={i ? C.b : C.a} stroke="#07070b" strokeWidth={2} />
            <motion.text className="diag-label" initial={false} animate={{ x: x(g) }} transition={moved !== null && i === 1 ? { duration: 0 } : T} y={yDots + (i ? 26 : -16)} textAnchor="middle" style={{ fill: i ? C.b : C.a, fontSize: 12 }}>
              {p.names[i]}
            </motion.text>
          </g>
        ))}
        <motion.path initial={false} animate={{ d: `M${x(mean)},${yDots - 9}l7,9l-7,9l-7,-9Z` }} transition={T} fill={C.gold} stroke="#07070b" strokeWidth={1.5} />
      </svg>
      <dl className="diag-read">
        <div>
          <dt>Mean of the two wings</dt>
          <dd className="hot">{sgn(mean)}</dd>
        </div>
        <div>
          <dt>Paired se = half the distance</dt>
          <dd>{se.toFixed(4)}</dd>
        </div>
        <div>
          <dt>Mean / se</dt>
          <dd>{se > 0 ? (mean / se).toFixed(1) : "—"}</dd>
        </div>
        <div>
          <dt>Is 0 inside ±2 se?</dt>
          <dd className={covers2 ? undefined : "hot"}>{covers2 ? "yes" : "no"}</dd>
        </div>
      </dl>
    </div>
  );
}
