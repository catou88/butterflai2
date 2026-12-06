import { useEffect, useMemo, useRef, useState } from "react";
import { motion, useInView, useReducedMotion } from "motion/react";
import { Toggle, useWidth } from "./chartKit";
import { drift, foldKey, intensity, softplus, thresholdBand, timeShape, type Belt, type Folds, type Shared, type Week3Metrics } from "../data/week3";

// Diagrams for the Week 3 steps. The belt (A), the mesh (C) and the folds (D) use the fitted model, the
// notebook's demonstration surface and folds.json. The gauge diagram (B) is schematic.

const EASE = [0.16, 1, 0.3, 1] as const;
const C = { a: "var(--north)", b: "var(--south)", ink: "var(--ink)", muted: "var(--muted)", grid: "#1d1a26", gold: "var(--gold)", hot: "var(--halpha)" };

const lin = (d0: number, d1: number, r0: number, r1: number) => (v: number) => r0 + ((v - d0) / (d1 - d0)) * (r1 - r0);
const pathOf = (pts: [number, number][]) => pts.map(([x, y], i) => `${i ? "L" : "M"}${x.toFixed(1)},${y.toFixed(1)}`).join("");
const range = (a: number, b: number, n: number) => Array.from({ length: n }, (_, i) => a + ((b - a) * i) / (n - 1));
const num = (v: number, d = 2) => v.toFixed(d).replace("-", "−");
const big = (v: number) => (v >= 1000 ? Math.round(v).toLocaleString("en-US") : v >= 10 ? v.toFixed(0) : v.toFixed(2));
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

function useDraw<T extends Element>() {
  const ref = useRef<T>(null);
  const seen = useInView(ref, { once: true, amount: 0.3 });
  return [ref, seen] as const;
}

const S_A = -6;
const S_B = 11;
const LAT_MAX = 60;

/* ── Diagram A · the latent belt and its emitting region ─────────────────── */

type AmpKey = "two" | "hundred" | "weak" | "strong";

export function BeltDiagram({ m }: { m: Week3Metrics }) {
  const reduce = useReducedMotion();
  const [box, W] = useWidth<HTMLDivElement>();
  const [ref, seen] = useDraw<HTMLDivElement>();
  const sh = m.pooled.shared;
  const amps = Object.entries(m.pooled.amplitudes).sort((p, q) => p[1] - q[1]);
  const [weakName, weakA] = amps[0];
  const [strongName, strongA] = amps[amps.length - 1];
  const A: Record<AmpKey, number> = { two: 2, hundred: 100, weak: weakA, strong: strongA };
  const peakS = S_A + (sh.k - 1) * sh.theta;
  const [amp, setAmp] = useState<AmpKey>("strong");
  const [s, setS] = useState(Math.round(peakS * 10) / 10);

  const belt: Belt = { variant: "constant", shared: sh, reference: 1, a: A[amp], onset: S_A };
  const w = sh.width_params[0];
  const mu = drift(s, sh);
  const As = A[amp] * timeShape(s, sh.k, sh.theta, S_A);
  const band = thresholdBand(belt, s);

  // The latitude profile at time s: B / A(s), and the emission above the softplus floor, both scaled to peak 1.
  const lats = range(0, LAT_MAX, 241);
  const floor = sh.c * softplus(-1);
  const gauss = lats.map((l) => Math.exp(-0.5 * ((l - mu) / w) ** 2));
  const excess = lats.map((l) => intensity(belt, l, s) - floor);
  const top = Math.max(...excess);
  const live = top > sh.c * 1e-9;
  const emit = excess.map((v) => (live ? Math.max(0, v) / top : 0));
  const sum = emit.reduce((p, q) => p + q, 0);
  const mean = live ? emit.reduce((p, q, i) => p + q * lats[i], 0) / sum : NaN;
  const sd = live ? Math.sqrt(emit.reduce((p, q, i) => p + q * (lats[i] - mean) ** 2, 0) / sum) : NaN;

  const wide = W >= 760;
  const gap = 32;
  const W1 = wide ? Math.round((W - gap) * 0.56) : W;
  const W2 = wide ? W - gap - W1 : W;
  const H = wide ? 300 : 250;
  const M = { top: 16, right: 12, bottom: 40, left: 44 };

  // Panel 1: the belt over s and |latitude|.
  const x1 = lin(S_A, S_B, M.left, W1 - M.right);
  const y1 = lin(0, LAT_MAX, H - M.bottom, M.top);
  const ss = range(S_A, S_B, 171);
  const bandPts = ss.map((t) => [t, thresholdBand(belt, t)] as const).filter((p): p is readonly [number, [number, number]] => p[1] !== null);
  const bandPath =
    bandPts.length > 1
      ? pathOf([
          ...bandPts.map(([t, b]) => [x1(t), y1(clamp(b[1], 0, LAT_MAX))] as [number, number]),
          ...[...bandPts].reverse().map(([t, b]) => [x1(t), y1(clamp(b[0], 0, LAT_MAX))] as [number, number]),
        ]) + "Z"
      : "";
  const track = pathOf(ss.map((t) => [x1(t), y1(drift(t, sh))]));
  const upper = pathOf(ss.map((t) => [x1(t), y1(drift(t, sh) + w)]));
  const lower = pathOf(ss.map((t) => [x1(t), y1(Math.max(0, drift(t, sh) - w))]));

  // Panel 2: the profile at s.
  const x2 = lin(0, LAT_MAX, M.left, W2 - M.right);
  const y2 = lin(0, 1.08, H - M.bottom, M.top);
  const gPath = pathOf(lats.map((l, i) => [x2(l), y2(gauss[i])]));
  const ePath = pathOf(lats.map((l, i) => [x2(l), y2(emit[i])]));

  const label: Record<AmpKey, string> = { two: "2 × critical", hundred: "100 × critical", weak: `${weakName} (weakest fit)`, strong: `${strongName} (strongest fit)` };

  return (
    <div className="diagram" ref={box}>
      <div className="chart-controls">
        <Toggle label="Peak field of the wing" value={amp} onChange={setAmp} options={(Object.keys(label) as AmpKey[]).map((v) => ({ v, label: label[v] }))} />
        <input
          className="diag-range"
          type="range"
          min={S_A}
          max={S_B}
          step={0.1}
          value={s}
          aria-label="Time s in years"
          aria-valuetext={`s = ${num(s, 1)} years`}
          onChange={(e) => setS(Number(e.target.value))}
        />
        <span className="chart-hint">Fitted shared shape. The 2× and 100× amplitudes are hypothetical.</span>
      </div>
      <div ref={ref} style={{ display: "flex", flexDirection: wide ? "row" : "column", gap }}>
        <svg width={W1} height={H} role="img" aria-label="The belt over time and latitude: the drift track, one belt width on each side, and the region where the field is above critical">
          {[0, 15, 30, 45, 60].map((v) => (
            <g key={v} className="axis">
              <line x1={M.left} x2={W1 - M.right} y1={y1(v)} y2={y1(v)} stroke={C.grid} />
              <text x={M.left - 8} y={y1(v) + 4} textAnchor="end">
                {v}°
              </text>
            </g>
          ))}
          <g className="axis">
            {[-6, -3, 0, 3, 6, 9].map((v) => (
              <text key={v} x={x1(v)} y={H - M.bottom + 16} textAnchor="middle">
                {v === 0 ? "s = 0" : num(v, 0)}
              </text>
            ))}
          </g>
          <text className="axis-title" x={W1 - M.right} y={H - 6} textAnchor="end">
            s (years) →
          </text>
          <text className="axis-title" x={M.left} y={M.top - 4}>
            |λ|
          </text>
          <motion.path d={bandPath} fill="rgba(255,197,107,.16)" stroke="rgba(255,197,107,.5)" strokeWidth={1} initial={false} animate={{ opacity: seen || reduce ? 1 : 0 }} transition={{ duration: 0.6 }} />
          <path d={upper} fill="none" stroke={C.a} strokeWidth={1} strokeDasharray="4 4" opacity={0.8} />
          <path d={lower} fill="none" stroke={C.a} strokeWidth={1} strokeDasharray="4 4" opacity={0.8} />
          <motion.path
            d={track}
            fill="none"
            stroke={C.a}
            strokeWidth={2.4}
            initial={false}
            animate={{ pathLength: seen || reduce ? 1 : 0 }}
            transition={{ duration: 1.2, ease: EASE }}
          />
          <line x1={x1(s)} x2={x1(s)} y1={M.top} y2={H - M.bottom} stroke={C.gold} strokeWidth={1.5} />
          <circle cx={x1(s)} cy={y1(mu)} r={4.5} fill={C.gold} stroke="#07070b" strokeWidth={2} />
          <text className="diag-label" x={x1(S_B) - 4} y={y1(drift(S_B, sh) + w) - 6} textAnchor="end" style={{ fill: C.a }}>
            μ(s) ± w
          </text>
        </svg>

        <svg width={W2} height={H} role="img" aria-label="The latitude profile at the selected time: the Gaussian shape of the field and the emission above the softplus floor">
          {[0, 0.5, 1].map((v) => (
            <g key={v} className="axis">
              <line x1={M.left} x2={W2 - M.right} y1={y2(v)} y2={y2(v)} stroke={C.grid} />
              <text x={M.left - 8} y={y2(v) + 4} textAnchor="end">
                {v}
              </text>
            </g>
          ))}
          <g className="axis">
            {[0, 15, 30, 45, 60].map((v) => (
              <text key={v} x={x2(v)} y={H - M.bottom + 16} textAnchor="middle">
                {v}°
              </text>
            ))}
          </g>
          <text className="axis-title" x={W2 - M.right} y={H - 6} textAnchor="end">
            |λ| →
          </text>
          {band && (
            <rect
              x={x2(clamp(band[0], 0, LAT_MAX))}
              width={Math.max(0, x2(clamp(band[1], 0, LAT_MAX)) - x2(clamp(band[0], 0, LAT_MAX)))}
              y={M.top}
              height={H - M.bottom - M.top}
              fill="rgba(255,197,107,.12)"
            />
          )}
          <path d={gPath} fill="none" stroke={C.a} strokeWidth={1.6} strokeDasharray="5 4" />
          <path d={ePath} fill="none" stroke={C.gold} strokeWidth={2.4} />
          <text className="diag-label" x={W2 - M.right} y={M.top + 12} textAnchor="end" style={{ fill: C.gold }}>
            emission above the floor
          </text>
          <text className="diag-label" x={W2 - M.right} y={M.top + 30} textAnchor="end" style={{ fill: C.a }}>
            B / A(s)
          </text>
        </svg>
      </div>
      <dl className="diag-read">
        <div>
          <dt>Time s</dt>
          <dd>{num(s, 1)} yr</dd>
        </div>
        <div>
          <dt>Amplitude A(s) = a·g(s)</dt>
          <dd>{big(As)} × critical</dd>
        </div>
        <div>
          <dt>Centre μ(s)</dt>
          <dd>{num(mu, 1)}°</dd>
        </div>
        <div>
          <dt>Belt width w</dt>
          <dd>{num(w, 2)}°</dd>
        </div>
        <div>
          <dt>Half-width where B ≥ B_crit</dt>
          <dd className="hot">{band ? `${num((band[1] - band[0]) / 2, 1)}°` : "B < B_crit"}</dd>
        </div>
        <div>
          <dt>Spread of the emission</dt>
          <dd>{live ? `${num(sd, 2)}°` : "none above the floor"}</dd>
        </div>
      </dl>
    </div>
  );
}

/* ── Diagram B · the gauge (schematic) ──────────────────────────────────── */

type Rule = "hard" | "soft";
type Peak = "low" | "high";

export function GaugeDiagram() {
  const [box, W] = useWidth<HTMLDivElement>();
  const [rule, setRule] = useState<Rule>("hard");
  const [peak, setPeak] = useState<Peak>("low");
  const [logK, setLogK] = useState(1); // κ = 10^logK

  const kappa = 10 ** logK;
  const a = peak === "low" ? 3 : 30;
  const f = (x: number) => (rule === "hard" ? Math.max(x, 0) : softplus(x));
  const lats = range(0, 40, 321);
  const B = (l: number) => a * Math.exp(-0.5 * ((l - 15) / 6) ** 2);
  const ref0 = lats.map((l) => f(B(l) - 1)); // c = 1, B_crit = 1
  const moved = lats.map((l) => f(kappa * B(l) - kappa) / kappa); // B → κB, B_crit → κ, c → c/κ
  const top = Math.max(...ref0);
  const diff = Math.max(...ref0.map((v, i) => Math.abs(v - moved[i]))) / top;

  const narrow = W < 560;
  const H = narrow ? 250 : 290;
  const M = { top: 18, right: 16, bottom: 40, left: narrow ? 40 : 48 };
  const x = lin(0, 40, M.left, W - M.right);
  const y = lin(0, 1.12, H - M.bottom, M.top);
  const p0 = pathOf(lats.map((l, i) => [x(l), y(ref0[i] / top)]));
  const p1 = pathOf(lats.map((l, i) => [x(l), y(moved[i] / top)]));

  return (
    <div className="diagram" ref={box}>
      <div className="chart-controls">
        <Toggle
          label="Emission rule"
          value={rule}
          onChange={setRule}
          options={[
            { v: "hard", label: "Hard threshold" },
            { v: "soft", label: "Softplus" },
          ]}
        />
        <Toggle
          label="Peak field"
          value={peak}
          onChange={setPeak}
          options={[
            { v: "low", label: "3 × B_crit" },
            { v: "high", label: "30 × B_crit" },
          ]}
        />
        <input
          className="diag-range"
          type="range"
          min={0}
          max={2}
          step={0.05}
          value={logK}
          aria-label="Scale factor kappa"
          aria-valuetext={`kappa = ${big(kappa)}`}
          onChange={(e) => setLogK(Number(e.target.value))}
        />
        <span className="chart-hint">Schematic. One belt profile at one time, centre 15°, width 6°.</span>
      </div>
      <svg width={W} height={H} role="img" aria-label="Emission against latitude before and after the field, the critical field and the emission scale are rescaled together">
        {[0, 0.5, 1].map((v) => (
          <g key={v} className="axis">
            <line x1={M.left} x2={W - M.right} y1={y(v)} y2={y(v)} stroke={C.grid} />
            <text x={M.left - 8} y={y(v) + 4} textAnchor="end">
              {v}
            </text>
          </g>
        ))}
        <g className="axis">
          {[0, 10, 20, 30, 40].map((v) => (
            <text key={v} x={x(v)} y={H - M.bottom + 16} textAnchor="middle">
              {v}°
            </text>
          ))}
        </g>
        <text className="axis-title" x={W - M.right} y={H - 6} textAnchor="end">
          |λ| →
        </text>
        <text className="axis-title" x={M.left} y={M.top - 4}>
          Λ / peak of the original Λ
        </text>
        <path d={p0} fill="none" stroke={C.a} strokeWidth={2} strokeDasharray="6 5" />
        <motion.path d={p1} initial={false} animate={{ d: p1 }} transition={{ duration: 0.25 }} fill="none" stroke={C.gold} strokeWidth={2.4} />
        <text className="diag-label" x={narrow ? W - M.right : x(27)} textAnchor={narrow ? "end" : "start"} y={y(0.9)} style={{ fill: C.a }}>
          original: B, B_crit = 1, c
        </text>
        <text className="diag-label" x={narrow ? W - M.right : x(27)} textAnchor={narrow ? "end" : "start"} y={y(0.9) + 18} style={{ fill: C.gold }}>
          rescaled: κB, κ·B_crit, c / κ
        </text>
      </svg>
      <dl className="diag-read">
        <div>
          <dt>Scale factor κ</dt>
          <dd>{big(kappa)}</dd>
        </div>
        <div>
          <dt>Peak field after the change</dt>
          <dd>{big(kappa * a)}</dd>
        </div>
        <div>
          <dt>Critical field after the change</dt>
          <dd>{big(kappa)}</dd>
        </div>
        <div>
          <dt>Ratio peak / B_crit</dt>
          <dd className="hot">{a}</dd>
        </div>
        <div>
          <dt>Largest change in Λ</dt>
          <dd className={diff > 0.001 ? "inf" : undefined}>{diff < 1e-9 ? "0 (exact)" : `${(diff * 100).toFixed(1)}% of the peak`}</dd>
        </div>
      </dl>
    </div>
  );
}

/* ── Diagram C · the quadrature mesh ────────────────────────────────────── */

// The notebook's demonstration surface (cells 38 and 43): a parameter set before any fit, with a = 2 × 10⁴.
const DEMO: Shared = { k: 7.7, theta: 0.82, mu_a: 14.6, mu_b: 7.2, width_params: [6.5], c: 0.0005 };
const DEMO_BELT: Belt = { variant: "constant", shared: DEMO, reference: 1, a: 2e4, onset: S_A };
const T_NODES = [51, 101, 201, 401, 801];
const L_NODES = [31, 61, 121, 241, 481];

// Trapezoid rule along latitude, then along time, as in the notebook (Task 24).
function integrate(ns: number, nl: number): number {
  const dl = LAT_MAX / (nl - 1);
  const ds = (S_B - S_A) / (ns - 1);
  let total = 0;
  for (let i = 0; i < ns; i++) {
    const s = S_A + i * ds;
    let col = 0;
    for (let j = 0; j < nl; j++) col += (j === 0 || j === nl - 1 ? 0.5 : 1) * intensity(DEMO_BELT, j * dl, s);
    total += (i === 0 || i === ns - 1 ? 0.5 : 1) * col * dl;
  }
  return total * ds;
}

interface MeshData {
  ref: number;
  time: number[]; // error with latitude at 241 nodes
  lat: number[]; // error with time at 201 nodes
  img: string;
}

function surfaceImage(): string {
  const nx = 170;
  const ny = 120;
  const cv = document.createElement("canvas");
  cv.width = nx;
  cv.height = ny;
  const ctx = cv.getContext("2d");
  if (!ctx) return "";
  const img = ctx.createImageData(nx, ny);
  const vals: number[] = [];
  let top = 0;
  for (let r = 0; r < ny; r++)
    for (let c = 0; c < nx; c++) {
      const v = intensity(DEMO_BELT, LAT_MAX * (1 - (r + 0.5) / ny), S_A + ((S_B - S_A) * (c + 0.5)) / nx);
      vals.push(v);
      top = Math.max(top, v);
    }
  vals.forEach((v, i) => {
    const t = Math.sqrt(v / top);
    img.data[i * 4] = Math.round(20 + 235 * t);
    img.data[i * 4 + 1] = Math.round(12 + 150 * t * t);
    img.data[i * 4 + 2] = Math.round(30 + 60 * t * t * t);
    img.data[i * 4 + 3] = 255;
  });
  ctx.putImageData(img, 0, 0);
  return cv.toDataURL();
}

export function MeshDiagram() {
  const [box, W] = useWidth<HTMLDivElement>();
  const [ref, seen] = useDraw<HTMLDivElement>();
  const [nt, setNt] = useState("201");
  const [nl, setNl] = useState("241");
  const [data, setData] = useState<MeshData | null>(null);

  // About a million evaluations for the reference mesh: compute once, after the diagram comes into view.
  useEffect(() => {
    if (!seen || data) return;
    const id = window.setTimeout(() => {
      const refI = integrate(1601, 641);
      setData({
        ref: refI,
        time: T_NODES.map((n) => integrate(n, 241) - refI),
        lat: L_NODES.map((n) => integrate(201, n) - refI),
        img: surfaceImage(),
      });
    }, 30);
    return () => window.clearTimeout(id);
  }, [seen, data]);

  const NT = Number(nt);
  const NL = Number(nl);
  const err = useMemo(() => (data ? integrate(NT, NL) - data.ref : NaN), [data, NT, NL]);

  const wide = W >= 760;
  const gap = 32;
  const W1 = wide ? Math.round((W - gap) * 0.55) : W;
  const W2 = wide ? W - gap - W1 : W;
  const H = wide ? 290 : 250;
  const M = { top: 16, right: 12, bottom: 40, left: 46 };

  const x1 = lin(S_A, S_B, M.left, W1 - M.right);
  const y1 = lin(0, LAT_MAX, H - M.bottom, M.top);
  const pxT = (W1 - M.left - M.right) / (NT - 1);
  const pxL = (H - M.top - M.bottom) / (NL - 1);
  const everyT = Math.max(1, Math.ceil(4 / pxT));
  const everyL = Math.max(1, Math.ceil(4 / pxL));

  // Panel 2: |error| against the number of nodes in the refined direction, both on log axes.
  const x2 = lin(Math.log10(25), Math.log10(1000), M.left, W2 - M.right);
  const y2 = lin(-3.2, 0.2, H - M.bottom, M.top);
  const series = data
    ? [
        { key: "time", color: C.a, nodes: T_NODES, err: data.time, pick: NT, label: "refine time (latitude at 241)" },
        { key: "lat", color: C.gold, nodes: L_NODES, err: data.lat, pick: NL, label: "refine latitude (time at 201)" },
      ]
    : [];

  return (
    <div className="diagram" ref={box}>
      <div className="chart-controls">
        <Toggle label="Nodes in time" value={nt} onChange={setNt} options={T_NODES.map((n) => ({ v: String(n), label: String(n) }))} />
        <Toggle label="Nodes in latitude" value={nl} onChange={setNl} options={L_NODES.map((n) => ({ v: String(n), label: String(n) }))} />
        <span className="chart-hint">Real calculation on the notebook's demonstration surface. Left buttons: time nodes. Right buttons: latitude nodes.</span>
      </div>
      <div ref={ref} style={{ display: "flex", flexDirection: wide ? "row" : "column", gap }}>
        <svg width={W1} height={H} role="img" aria-label="The demonstration intensity surface with the selected quadrature mesh drawn over it">
          {data && <image href={data.img} x={M.left} y={M.top} width={W1 - M.left - M.right} height={H - M.top - M.bottom} preserveAspectRatio="none" />}
          <g stroke="rgba(255,255,255,.22)" strokeWidth={0.6}>
            {Array.from({ length: NT }, (_, i) => i)
              .filter((i) => i % everyT === 0)
              .map((i) => (
                <line key={`t${i}`} x1={x1(S_A + (i * (S_B - S_A)) / (NT - 1))} x2={x1(S_A + (i * (S_B - S_A)) / (NT - 1))} y1={M.top} y2={H - M.bottom} />
              ))}
            {Array.from({ length: NL }, (_, j) => j)
              .filter((j) => j % everyL === 0)
              .map((j) => (
                <line key={`l${j}`} x1={M.left} x2={W1 - M.right} y1={y1((j * LAT_MAX) / (NL - 1))} y2={y1((j * LAT_MAX) / (NL - 1))} />
              ))}
          </g>
          <g className="axis">
            {[0, 20, 40, 60].map((v) => (
              <text key={v} x={M.left - 8} y={y1(v) + 4} textAnchor="end">
                {v}°
              </text>
            ))}
            {[-6, -3, 0, 3, 6, 9].map((v) => (
              <text key={v} x={x1(v)} y={H - M.bottom + 16} textAnchor="middle">
                {v}
              </text>
            ))}
          </g>
          <text className="axis-title" x={W1 - M.right} y={H - 6} textAnchor="end">
            s (years) →
          </text>
          {(everyT > 1 || everyL > 1) && (
            <text className="axis-title" x={M.left + 6} y={M.top + 14} style={{ fill: C.ink }}>
              Lines drawn: every {everyT > 1 ? `${everyT}th in time` : "one in time"}, every {everyL > 1 ? `${everyL}th in latitude` : "one in latitude"}
            </text>
          )}
        </svg>

        <svg width={W2} height={H} role="img" aria-label="Error in the expected count against the number of mesh nodes, for time refinement and latitude refinement">
          {[-3, -2, -1, 0].map((v) => (
            <g key={v} className="axis">
              <line x1={M.left} x2={W2 - M.right} y1={y2(v)} y2={y2(v)} stroke={C.grid} />
              <text x={M.left - 8} y={y2(v) + 4} textAnchor="end">
                {v === 0 ? "1" : `10${["⁻³", "⁻²", "⁻¹"][v + 3]}`}
              </text>
            </g>
          ))}
          <g className="axis">
            {[30, 100, 300, 1000].map((v) => (
              <text key={v} x={x2(Math.log10(v))} y={H - M.bottom + 16} textAnchor="middle">
                {v}
              </text>
            ))}
          </g>
          <text className="axis-title" x={W2 - M.right} y={H - 6} textAnchor="end">
            nodes in the refined direction →
          </text>
          <text className="axis-title" x={M.left} y={M.top - 4}>
            |error| in events
          </text>
          {series.map((sr, k) => (
            <g key={sr.key}>
              <path d={pathOf(sr.nodes.map((n, i) => [x2(Math.log10(n)), y2(Math.log10(Math.abs(sr.err[i])))]))} fill="none" stroke={sr.color} strokeWidth={2} />
              {sr.nodes.map((n, i) => (
                <circle key={n} cx={x2(Math.log10(n))} cy={y2(Math.log10(Math.abs(sr.err[i])))} r={n === sr.pick ? 6 : 3.5} fill={n === sr.pick ? sr.color : "#07070b"} stroke={sr.color} strokeWidth={2} />
              ))}
              <text className="diag-label" x={W2 - M.right} y={M.top + 14 + k * 18} textAnchor="end" style={{ fill: sr.color }}>
                {sr.label}
              </text>
            </g>
          ))}
          {!data && (
            <text className="axis-title" x={M.left + 10} y={H / 2}>
              Calculating…
            </text>
          )}
        </svg>
      </div>
      <dl className="diag-read">
        <div>
          <dt>Mesh</dt>
          <dd>
            {NT} × {NL} = {(NT * NL).toLocaleString("en-US")} nodes
          </dd>
        </div>
        <div>
          <dt>Spacing</dt>
          <dd>
            {num(((S_B - S_A) * 365.25) / (NT - 1), 1)} d · {num(LAT_MAX / (NL - 1), 3)}°
          </dd>
        </div>
        <div>
          <dt>Reference count (1601 × 641)</dt>
          <dd>{data ? num(data.ref, 2) : "…"}</dd>
        </div>
        <div>
          <dt>Error in the expected count</dt>
          <dd className="hot">{data ? `${num(err, 4)} events` : "…"}</dd>
        </div>
        <div>
          <dt>Effect on log L of this wing</dt>
          <dd>{data ? `${err < 0 ? "+" : "−"}${num(Math.abs(err), 4)} nats` : "…"}</dd>
        </div>
      </dl>
    </div>
  );
}

/* ── Diagram D · one fold of leave-one-cycle-out ────────────────────────── */

export function LocoDiagram({ m, folds }: { m: Week3Metrics; folds: Folds }) {
  const reduce = useReducedMotion();
  const [box, W] = useWidth<HTMLDivElement>();
  const dev = m.development_cycles;
  const [held, setHeld] = useState(String(dev[dev.length - 3] ?? dev[0]));
  const cyc = Number(held);
  const fold = folds[foldKey("constant", cyc)];
  const origin = Object.fromEntries(m.origins.map((o) => [o.index, o]));
  const all = Array.from({ length: 12 }, (_, i) => 12 + i);
  const YEAR = 365.25;

  // Clock offsets of each held-out wing, in days, relative to the clock that the fold derived.
  const rows = fold.rows.map((r) => {
    const o = origin[r.hemicycle];
    return {
      wing: r.hemicycle,
      row: r,
      marks: [
        { key: "fold", label: "re-derived in the fold", d: 0, color: C.gold },
        { key: "full", label: "fitted on all 18 wings", d: (o.t0_fitted - r.t0) * YEAR, color: C.a },
        { key: "cross", label: "own 15° crossing (start)", d: (o.t0_crossing - r.t0) * YEAR, color: C.muted },
        { key: "legacy", label: "ButterflAI 1.0 epoch", d: (o.t0_legacy - r.t0) * YEAR, color: C.hot },
      ],
    };
  });
  const span = Math.max(
    100,
    ...Object.values(folds)
      .flatMap((f) => f.rows)
      .flatMap((r) => [origin[r.hemicycle].t0_legacy, origin[r.hemicycle].t0_crossing].map((t) => Math.abs(t - r.t0) * YEAR)),
  );
  const lim = Math.ceil(span / 100) * 100;

  const narrow = W < 560;
  const M = { top: 10, right: 16, bottom: 34, left: narrow ? 44 : 56 };
  const cell = Math.min(54, (W - M.left - M.right) / 12);
  const stripH = 2 * 22 + 26;
  const plotTop = stripH + 30;
  const rowH = 34;
  const H = plotTop + rows.length * rowH + M.bottom + 10;
  const x = lin(-lim, lim, M.left, W - M.right);
  const sx = (i: number) => M.left + i * cell;

  const status = (c: number) => (c === cyc ? "held" : m.withheld_cycles.includes(c) ? "sealed" : "train");
  const fill = { held: "rgba(255,197,107,.85)", train: "rgba(125,170,255,.45)", sealed: "rgba(255,255,255,.06)" };
  const full = m.pooled.shared;

  return (
    <div className="diagram" ref={box}>
      <div className="chart-controls">
        <Toggle label="Held-out cycle" value={held} onChange={setHeld} options={dev.map((c) => ({ v: String(c), label: String(c) }))} />
        <span className="chart-hint">Real data: folds.json and the clock table of the notebook. Constant-width model.</span>
      </div>
      <svg width={W} height={H} role="img" aria-label={`Fold for cycle ${cyc}: which wings train, which are held out, and how far each clock origin is from the fold's own clock`}>
        {all.map((c, i) => {
          const st = status(c);
          return (
            <g key={c}>
              {["N", "S"].map((h, j) => (
                <motion.rect
                  key={h}
                  x={sx(i) + 2}
                  y={M.top + j * 22}
                  width={cell - 4}
                  height={18}
                  rx={3}
                  initial={false}
                  animate={{ fill: fill[st] }}
                  transition={{ duration: reduce ? 0 : 0.35 }}
                  stroke={st === "sealed" ? "rgba(255,255,255,.18)" : "none"}
                  strokeDasharray={st === "sealed" ? "3 3" : undefined}
                />
              ))}
              <text className="axis-title" x={sx(i) + cell / 2} y={M.top + 2 * 22 + 14} textAnchor="middle" style={{ fill: st === "held" ? "var(--gold)" : st === "sealed" ? "var(--muted)" : undefined }}>
                {c}
              </text>
            </g>
          );
        })}
        <g className="axis">
          <text x={M.left - 8} y={M.top + 13} textAnchor="end">
            N
          </text>
          <text x={M.left - 8} y={M.top + 35} textAnchor="end">
            S
          </text>
        </g>

        {[-lim, -lim / 2, 0, lim / 2, lim].map((v) => (
          <g key={v} className="axis">
            <line x1={x(v)} x2={x(v)} y1={plotTop - 6} y2={H - M.bottom} stroke={v === 0 ? "rgba(255,197,107,.4)" : C.grid} />
            <text x={x(v)} y={H - M.bottom + 16} textAnchor="middle">
              {v > 0 ? `+${v}` : num(v, 0)}
            </text>
          </g>
        ))}
        <text className="axis-title" x={W - M.right} y={H - 4} textAnchor="end">
          clock origin minus the fold's origin (days) →
        </text>
        {rows.map((r, i) => {
          const yy = plotTop + i * rowH + rowH / 2;
          return (
            <g key={r.wing}>
              <text className="axis-title" x={M.left - 8} y={yy + 4} textAnchor="end">
                {r.wing}
              </text>
              <line x1={M.left} x2={W - M.right} y1={yy} y2={yy} stroke={C.grid} />
              {r.marks.map((mk) => (
                <motion.circle
                  key={mk.key}
                  initial={false}
                  animate={{ cx: x(clamp(mk.d, -lim, lim)) }}
                  transition={{ duration: reduce ? 0 : 0.5, ease: EASE }}
                  cy={yy}
                  r={mk.key === "fold" ? 7 : 5}
                  fill={mk.key === "fold" ? "none" : mk.color}
                  stroke={mk.color}
                  strokeWidth={2}
                >
                  <title>
                    {r.wing}: {mk.label}, {num(mk.d, 1)} days
                  </title>
                </motion.circle>
              ))}
            </g>
          );
        })}
      </svg>
      <div className="chart-controls" style={{ marginTop: ".4rem" }}>
        {rows[0].marks.map((mk) => (
          <span key={mk.key} className="chart-hint" style={{ display: "inline-flex", alignItems: "center", gap: ".4rem" }}>
            <svg width={14} height={14} aria-hidden="true">
              <circle cx={7} cy={7} r={5} fill={mk.key === "fold" ? "none" : mk.color} stroke={mk.color} strokeWidth={2} />
            </svg>
            {mk.label}
          </span>
        ))}
      </div>
      <dl className="diag-read">
        <div>
          <dt>Training events (8 cycles)</dt>
          <dd>{fold.rows[0].train_events.toLocaleString("en-US")}</dd>
        </div>
        <div>
          <dt>Fold μ_b (all wings: {num(full.mu_b, 3)})</dt>
          <dd>{num(fold.shared.mu_b, 3)} yr</dd>
        </div>
        <div>
          <dt>Fold w (all wings: {num(full.width_params[0], 3)})</dt>
          <dd>{num(fold.shared.width_params[0], 3)}°</dd>
        </div>
        {rows.map((r) => (
          <div key={r.wing}>
            <dt>
              {r.wing}: held-out NLL, count
            </dt>
            <dd className="hot">
              {num(r.row["nll/yr (area record)"], 2)} · {Math.round(r.row["predicted (area record)"])} / {r.row.n}
            </dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
