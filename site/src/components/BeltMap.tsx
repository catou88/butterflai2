import { useEffect, useMemo, useRef, useState, type PointerEvent } from "react";
import { animate, motion, useReducedMotion } from "motion/react";
import { scaleLinear } from "d3-scale";
import { line } from "d3-shape";
import {
  drift,
  field,
  foldKey,
  intensity,
  thresholdBand,
  VARIANTS,
  widthAt,
  type Belt,
  type FoldRow,
  type Folds,
  type HeldEvents,
  type Variant,
  type Week3Metrics,
} from "../data/week3";
import { Toggle, useWidth, WingPicker } from "./chartKit";

const NX = 171; // 0.1-year columns over s = -6..11
const NY = 121; // 0.5-degree rows over |latitude| = 0..60
const num = (v: number, d = 2) => v.toFixed(d).replace("-", "−");
const int = (v: number) => Math.round(v).toLocaleString("en-US");

// Night sky to photosphere: the same palette as the rest of the site.
const STOPS: [number, [number, number, number]][] = [
  [0, [7, 7, 11]],
  [0.12, [40, 10, 30]],
  [0.3, [120, 24, 32]],
  [0.5, [232, 69, 44]],
  [0.7, [255, 138, 31]],
  [0.86, [255, 197, 107]],
  [1, [255, 243, 214]],
];
function colorAt(t: number): [number, number, number] {
  const u = Math.min(1, Math.max(0, t));
  let i = 1;
  while (i < STOPS.length - 1 && STOPS[i][0] < u) i++;
  const [t0, c0] = STOPS[i - 1];
  const [t1, c1] = STOPS[i];
  const f = (u - t0) / (t1 - t0);
  return [0, 1, 2].map((j) => c0[j] + f * (c1[j] - c0[j])) as [number, number, number];
}
const GRADIENT = `linear-gradient(90deg, ${STOPS.map(([t, c]) => `rgb(${c.join(",")}) ${t * 100}%`).join(", ")})`;

const RULES: { v: Variant; label: string; short: string }[] = [
  { v: "constant", label: "Constant width", short: "Constant" },
  { v: "amplitude", label: "Width grows with amplitude", short: "Amplitude" },
  { v: "latitude", label: "Width grows with latitude", short: "Latitude" },
];

interface Held {
  belt: Belt;
  row: FoldRow;
}

// One wing's held-out prediction: the fold that left its cycle out, with the amplitude from the area record.
function heldOut(folds: Folds, variant: Variant, wing: string, onset: number): Held {
  const fold = folds[foldKey(variant, Number(wing.slice(0, -1)))];
  const row = fold.rows.find((r) => r.hemicycle === wing)!;
  return { row, belt: { variant, shared: fold.shared, reference: fold.reference, a: row["a (area record)"], onset } };
}

export function BeltMap({ m, folds, events }: { m: Week3Metrics; folds: Folds; events: HeldEvents }) {
  const [lo, hi] = m.observation_window_years;
  const [latLo, latHi] = m.latitude_domain_degrees;
  const wings = m.origins.map((o) => o.index);
  const [variant, setVariant] = useState<Variant>("constant");
  const [wing, setWing] = useState("19N");
  const [dots, setDots] = useState<"on" | "off">("on");
  const [pointer, setPointer] = useState<{ s: number; lat: number } | null>(null);
  const reduce = useReducedMotion();
  const [box, W] = useWidth<HTMLDivElement>();
  const narrow = W < 560;
  const H = narrow ? 300 : 400;
  const M = narrow ? { top: 12, right: 12, bottom: 44, left: 44 } : { top: 16, right: 20, bottom: 50, left: 58 };
  const pw = W - M.left - M.right;
  const ph = H - M.top - M.bottom;
  const x = scaleLinear().domain([lo, hi]).range([M.left, W - M.right]);
  const y = scaleLinear().domain([latLo, latHi]).range([H - M.bottom, M.top]);

  const { belt, row } = heldOut(folds, variant, wing, lo);

  // The intensity of all three width rules for this wing, on one colour scale so a switch shows real change.
  const grids = useMemo(() => {
    const out = {} as Record<Variant, Float32Array>;
    let max = 0;
    for (const v of VARIANTS) {
      const b = heldOut(folds, v, wing, lo).belt;
      const g = new Float32Array(NX * NY);
      for (let j = 0; j < NY; j++) {
        const lat = latHi - (j * (latHi - latLo)) / (NY - 1); // row 0 is the top of the map
        for (let i = 0; i < NX; i++) {
          const val = intensity(b, lat, lo + (i * (hi - lo)) / (NX - 1));
          g[j * NX + i] = val;
          if (val > max) max = val;
        }
      }
      out[v] = g;
    }
    return { out, max };
  }, [folds, wing, lo, hi, latLo, latHi]);

  // Paint the field into a small bitmap, then scale it onto the plot area. Switching wing or rule
  // blends from the field on screen to the new one.
  const canvas = useRef<HTMLCanvasElement>(null);
  const shown = useRef<Float32Array | null>(null);
  useEffect(() => {
    const el = canvas.current;
    if (!el) return;
    const dpr = window.devicePixelRatio || 1;
    el.width = Math.round(pw * dpr);
    el.height = Math.round(ph * dpr);
    const ctx = el.getContext("2d");
    if (!ctx) return;
    const bitmap = document.createElement("canvas");
    bitmap.width = NX;
    bitmap.height = NY;
    const bctx = bitmap.getContext("2d")!;
    const image = bctx.createImageData(NX, NY);
    const paint = (g: Float32Array) => {
      for (let p = 0; p < g.length; p++) {
        const [r, gg, b] = colorAt(g[p] / grids.max);
        image.data[4 * p] = r;
        image.data[4 * p + 1] = gg;
        image.data[4 * p + 2] = b;
        image.data[4 * p + 3] = 255;
      }
      bctx.putImageData(image, 0, 0);
      ctx.imageSmoothingEnabled = true;
      ctx.drawImage(bitmap, 0, 0, el.width, el.height);
    };
    const target = grids.out[variant];
    const from = shown.current;
    if (reduce || !from || from === target) {
      paint(target);
      shown.current = target;
      return;
    }
    const mix = from.slice();
    let done = false;
    const controls = animate(0, 1, {
      duration: 0.55,
      ease: [0.3, 0.7, 0.2, 1],
      onUpdate: (t) => {
        for (let p = 0; p < mix.length; p++) mix[p] = from[p] + t * (target[p] - from[p]);
        paint(mix);
      },
      onComplete: () => {
        done = true;
        paint(target);
        shown.current = target;
      },
    });
    return () => {
      controls.stop();
      if (!done) shown.current = mix; // an interrupted blend continues from what is on screen
    };
  }, [grids, variant, pw, ph, reduce]);

  const sGrid = useMemo(() => Array.from({ length: 171 }, (_, i) => lo + (i * (hi - lo)) / 170), [lo, hi]);
  const clampLat = (v: number) => Math.min(latHi, Math.max(latLo, v));
  const track = line<number>().x((s) => x(s)).y((s) => y(drift(s, belt.shared)))(sGrid) ?? "";
  // Where the whole column is below B_crit, both edges meet at the centre. Every path keeps the same
  // number of points, so it can morph between wings and rules.
  const band = sGrid.map((s) => thresholdBand(belt, s) ?? [drift(s, belt.shared), drift(s, belt.shared)]);
  const edge = (side: 0 | 1) =>
    line<number>()
      .x((s) => x(s))
      .y((_, i) => y(clampLat(band[i][side])))(sGrid) ?? "";

  const held = events[wing];
  const dotLayer = useMemo(
    () =>
      held[0].map((lat, i) => <circle key={i} cx={x(held[1][i])} cy={y(lat)} r={narrow ? 1.1 : 1.35} />),
    // x and y are rebuilt each render from W and H; the dots only move when those or the wing change.
    [held, W, H],
  );

  const onMove = (e: PointerEvent<SVGSVGElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const px = ((e.clientX - rect.left) / rect.width) * W;
    const py = ((e.clientY - rect.top) / rect.height) * H;
    if (px < M.left || px > W - M.right || py < M.top || py > H - M.bottom) return setPointer(null);
    setPointer({ s: x.invert(px), lat: y.invert(py) });
  };

  const peakS = lo + (belt.shared.k - 1) * belt.shared.theta;
  const peakWidth = widthAt(variant, belt.shared, belt.reference, drift(peakS, belt.shared), belt.a);
  const B = pointer ? field(belt, pointer.lat, pointer.s) : 0;
  const L = pointer ? intensity(belt, pointer.lat, pointer.s) : 0;
  const bText = B >= 1000 ? int(B) : B >= 0.01 ? B.toPrecision(3) : B.toExponential(1);
  const xTicks = narrow ? [-6, -3, 0, 3, 6, 9] : [-6, -4, -2, 0, 2, 4, 6, 8, 10];
  const yTicks = [0, 10, 20, 30, 40, 50, 60];
  const color = wing.endsWith("N") ? "var(--north)" : "var(--south)";

  return (
    <div className="chart-shell">
      <div className="chart-controls">
        <Toggle label="Width rule" value={variant} onChange={setVariant} options={RULES.map((r) => ({ v: r.v, label: narrow ? r.short : r.label }))} />
        <Toggle label="Events" value={dots} onChange={setDots} options={[{ v: "on", label: "Events shown" }, { v: "off", label: "Hidden" }]} />
      </div>

      <div className="chart belt-chart" ref={box}>
        <canvas ref={canvas} aria-hidden="true" style={{ left: M.left, top: M.top, width: pw, height: ph }} />
        <svg
          viewBox={`0 0 ${W} ${H}`}
          role="img"
          aria-label={`Held-out belt intensity for ${wing}, ${RULES.find((r) => r.v === variant)!.label.toLowerCase()}, with the wing's ${row.n} first observations`}
          onPointerMove={onMove}
          onPointerLeave={() => setPointer(null)}
        >
          <g className="grid belt-grid">
            {yTicks.map((t) => (
              <line key={`y${t}`} x1={M.left} x2={W - M.right} y1={y(t)} y2={y(t)} />
            ))}
          </g>
          <line x1={x(0)} x2={x(0)} y1={M.top} y2={H - M.bottom} stroke="#f1e9da" strokeOpacity={0.35} strokeDasharray="2 4" />

          <motion.g className="belt-dots" initial={false} animate={{ opacity: dots === "on" ? 1 : 0 }} transition={{ duration: 0.3 }}>
            {dotLayer}
          </motion.g>

          <motion.path d={edge(0)} className="belt-edge" initial={false} animate={{ d: edge(0) }} transition={{ duration: reduce ? 0 : 0.5 }} />
          <motion.path d={edge(1)} className="belt-edge" initial={false} animate={{ d: edge(1) }} transition={{ duration: reduce ? 0 : 0.5 }} />
          <motion.path d={track} className="belt-track" initial={false} animate={{ d: track }} transition={{ duration: reduce ? 0 : 0.5 }} />
          {!narrow && (
            <text x={x(hi) - 4} y={y(drift(hi, belt.shared)) - 8} textAnchor="end" className="belt-label">
              belt centre μ(s)
            </text>
          )}

          {pointer && (
            <g pointerEvents="none">
              <line x1={x(pointer.s)} x2={x(pointer.s)} y1={M.top} y2={H - M.bottom} className="belt-cross" />
              <line x1={M.left} x2={W - M.right} y1={y(pointer.lat)} y2={y(pointer.lat)} className="belt-cross" />
            </g>
          )}

          <g className="axis">
            {xTicks.map((t) => (
              <text key={t} x={x(t)} y={H - M.bottom + 18} textAnchor="middle">{num(t, 0)}</text>
            ))}
            {yTicks.map((t) => (
              <text key={t} x={M.left - 10} y={y(t) + 4} textAnchor="end">{t}°</text>
            ))}
          </g>
          <text className="axis-title" x={(M.left + W - M.right) / 2} y={H - 8} textAnchor="middle">
            {narrow ? "s (years)" : "s: years since the wing crossed 15°"}
          </text>
          <text className="axis-title" transform={`translate(${narrow ? 11 : 16} ${(M.top + H - M.bottom) / 2}) rotate(-90)`} textAnchor="middle">
            {narrow ? "|latitude|" : "|latitude| (degrees)"}
          </text>
        </svg>
      </div>

      <div className="belt-legend">
        <span>0</span>
        <i style={{ background: GRADIENT }} />
        <span>{num(grids.max, 1)}</span>
        <em>Λ, groups per degree per year</em>
        <span className="belt-key"><b className="k-track" />belt centre</span>
        <span className="belt-key"><b className="k-edge" />B = B<sub>crit</sub></span>
        <span className="belt-key"><b className="k-dot" />held-out events</span>
      </div>

      <p className="belt-probe" aria-live="polite">
        {pointer ? (
          <>
            At s = {num(pointer.s)} yr, |latitude| {num(pointer.lat, 1)}°: B = <strong>{bText}</strong> × critical, Λ = <strong>{L < 0.01 ? L.toExponential(1) : num(L)}</strong> groups per
            degree per year.
          </>
        ) : (
          <>Point at the map to read the field B and the intensity Λ there.</>
        )}
      </p>

      <div className="rate-readout" aria-live="polite">
        <div className="rr-name" style={{ color }}>
          {wing}
          <small>{wing.endsWith("N") ? "north" : "south"}, cycle {wing.slice(0, -1)}</small>
        </div>
        <dl>
          <div><dt>Trained on cycles</dt><dd>{row.train_cycles.split(",").join(", ")}</dd></div>
          <div><dt>Observed events</dt><dd>{int(row.n)}</dd></div>
          <div><dt>Predicted events</dt><dd>{row["predicted (area record)"].toLocaleString("en-US", { minimumFractionDigits: 1, maximumFractionDigits: 1 })}</dd></div>
          <div><dt>Held-out NLL</dt><dd>{num(row["nll/yr (area record)"])} <small>nats/hc-yr</small></dd></div>
          <div><dt>Amplitude a (area record)</dt><dd>{int(belt.a)} <small>× crit.</small></dd></div>
          <div><dt>Belt width at the peak</dt><dd>{num(peakWidth)}°</dd></div>
        </dl>
      </div>

      <WingPicker wings={wings} selected={wing} onSelect={setWing} />
    </div>
  );
}
