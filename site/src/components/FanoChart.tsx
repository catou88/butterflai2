import { useRef, useState, type PointerEvent } from "react";
import { motion, useReducedMotion } from "motion/react";
import { scaleLinear, scaleLog } from "d3-scale";
import { area, line } from "d3-shape";
import type { Week1Metrics } from "../data/week1";
import { Toggle, useWidth } from "./chartKit";

type Hemi = "north" | "south";
type Mode = "value" | "ratio";

const COLORS = {
  data: "var(--north)",
  null1: "var(--south)",
  null3: "var(--violet)",
  poisson: "#c9c2b6",
};

interface Series {
  key: string;
  label: string;
  color: string;
  values: number[];
  width?: number;
}

export function FanoChart({ m }: { m: Week1Metrics }) {
  const [hemi, setHemi] = useState<Hemi>("north");
  const [mode, setMode] = useState<Mode>("value");
  const [hover, setHover] = useState<number | null>(null);
  const svg = useRef<SVGSVGElement>(null);
  const reduce = useReducedMotion();
  const [box, W] = useWidth<HTMLDivElement>();
  const narrow = W < 560;
  const H = narrow ? 320 : 440;
  const M = narrow ? { top: 16, right: 12, bottom: 46, left: 46 } : { top: 20, right: 24, bottom: 52, left: 64 };

  const deltas = m.delta_days;
  const data = m.fano[hemi];
  const null1 = m.null_mean_fano[`1-year null / ${hemi}`];
  const null3 = m.null_mean_fano[`3-month null / ${hemi}`];

  const series: Series[] =
    mode === "value"
      ? [
          { key: "data", label: `Sun, ${hemi}`, color: COLORS.data, values: data, width: 3 },
          { key: "null1", label: "1-year null (mean of 20)", color: COLORS.null1, values: null1 },
          { key: "null3", label: "3-month null (mean of 20)", color: COLORS.null3, values: null3 },
          { key: "poisson", label: "Constant-rate Poisson (mean of 20)", color: COLORS.poisson, values: m.poisson_mean_fano },
        ]
      : [
          { key: "r1", label: "Sun ÷ 1-year null", color: COLORS.null1, values: data.map((v, i) => v / null1[i]), width: 2.5 },
          { key: "r3", label: "Sun ÷ 3-month null", color: COLORS.null3, values: data.map((v, i) => v / null3[i]), width: 2.5 },
        ];

  const x = scaleLog().domain([0.8, 900]).range([M.left, W - M.right]);
  const all = series.flatMap((s) => s.values);
  const y =
    mode === "value"
      ? scaleLog().domain([0.8, 100]).range([H - M.bottom, M.top])
      : scaleLinear()
          .domain([Math.min(0.88, ...all) - 0.01, Math.max(1.08, ...all) + 0.01])
          .range([H - M.bottom, M.top]);

  const path = line<number>()
    .x((_, i) => x(deltas[i]))
    .y((v) => y(v));
  const band =
    mode === "value"
      ? area<number>()
          .x((_, i) => x(deltas[i]))
          .y0((_, i) => y(m.poisson_band_low[i]))
          .y1((_, i) => y(m.poisson_band_high[i]))(deltas)
      : null;

  const xTicks = narrow ? [1, 10, 27, 100, 730] : [1, 3, 10, 27, 100, 365, 730];
  const yTicks = mode === "value" ? [1, 2, 5, 10, 20, 50, 100] : y.ticks(6);

  const onMove = (e: PointerEvent<SVGSVGElement>) => {
    const rect = svg.current?.getBoundingClientRect();
    if (!rect) return;
    const px = ((e.clientX - rect.left) / rect.width) * W;
    let best = 0;
    deltas.forEach((d, i) => {
      if (Math.abs(x(d) - px) < Math.abs(x(deltas[best]) - px)) best = i;
    });
    setHover(best);
  };

  const drawKey = `${hemi}-${mode}`;
  const tipLeft = hover === null ? 0 : (x(deltas[hover]) / W) * 100;

  return (
    <div className="chart-shell">
      <div className="chart-controls">
        <Toggle label="Hemisphere" value={hemi} onChange={setHemi} options={[{ v: "north", label: "North" }, { v: "south", label: "South" }]} />
        <Toggle label="View" value={mode} onChange={setMode} options={[{ v: "value", label: "F(Δ) values" }, { v: "ratio", label: "Sun ÷ null" }]} />
      </div>

      <div className="chart" ref={box} style={{ position: "relative" }}>
        <svg
          ref={svg}
          viewBox={`0 0 ${W} ${H}`}
          role="img"
          aria-label={
            mode === "value"
              ? `Fano factor against window width for the ${hemi} hemisphere, with null models`
              : `Ratio of the Sun's Fano factor to each null model, ${hemi} hemisphere`
          }
          onPointerMove={onMove}
          onPointerLeave={() => setHover(null)}
        >
          <g className="grid">
            {yTicks.map((t) => (
              <line key={`y${t}`} x1={M.left} x2={W - M.right} y1={y(t)} y2={y(t)} />
            ))}
            {xTicks.map((t) => (
              <line key={`x${t}`} y1={M.top} y2={H - M.bottom} x1={x(t)} x2={x(t)} />
            ))}
          </g>

          {/* reference: F = 1 (Poisson) or ratio = 1 (no difference from the null) */}
          <line x1={M.left} x2={W - M.right} y1={y(1)} y2={y(1)} stroke="#f1e9da" strokeOpacity={0.45} />
          <text x={W - M.right - 4} y={y(1) - 6} textAnchor="end" fill="#c4baa9" fontSize={11} fontFamily="IBM Plex Mono, monospace">
            {mode === "value" ? "F = 1 (Poisson)" : narrow ? "ratio = 1" : "ratio = 1 (same as null)"}
          </text>
          {mode === "ratio" && (
            <g>
              <line x1={x(27)} x2={x(27)} y1={M.top} y2={H - M.bottom} stroke="#ffc56b" strokeOpacity={0.5} strokeDasharray="2 4" />
              <text x={x(27) + 5} y={H - M.bottom - 8} fill="#ffc56b" fontSize={11} fontFamily="IBM Plex Mono, monospace">{narrow ? "27 d" : "27 d ≈ one solar rotation"}</text>
            </g>
          )}

          {band && (
            <motion.path
              key={`band-${drawKey}`}
              d={band}
              fill="#c9c2b6"
              fillOpacity={0.14}
              initial={reduce ? false : { opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.6 }}
            />
          )}

          {series.map((s, si) => (
            <motion.path
              key={`${s.key}-${drawKey}`}
              d={path(s.values) ?? undefined}
              fill="none"
              stroke={s.color}
              strokeWidth={s.width ?? 2}
              strokeLinecap="round"
              initial={reduce ? false : { pathLength: 0, opacity: 0 }}
              animate={{ pathLength: 1, opacity: 1 }}
              transition={{ duration: 1.1, delay: si * 0.15, ease: [0.3, 0.7, 0.2, 1] }}
            />
          ))}
          {series[0].values.map((v, i) => (
            <motion.circle
              key={`pt-${drawKey}-${i}`}
              cx={x(deltas[i])}
              cy={y(v)}
              r={hover === i ? 5.5 : 3.2}
              fill={series[0].color}
              initial={reduce ? false : { opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: reduce ? 0 : 0.6 + i * 0.03 }}
            />
          ))}

          {hover !== null && (
            <line x1={x(deltas[hover])} x2={x(deltas[hover])} y1={M.top} y2={H - M.bottom} stroke="#ffc56b" strokeOpacity={0.6} />
          )}

          <g className="axis">
            {xTicks.map((t) => (
              <text key={t} x={x(t)} y={H - M.bottom + 18} textAnchor="middle">{t}</text>
            ))}
            {yTicks.map((t) => (
              <text key={t} x={M.left - 10} y={y(t) + 4} textAnchor="end">{mode === "value" ? t : t.toFixed(2)}</text>
            ))}
          </g>
          <text className="axis-title" x={(M.left + W - M.right) / 2} y={H - 10} textAnchor="middle">
            {narrow ? "Window Δ (days, log)" : "Window width Δ (days, log scale)"}
          </text>
          <text className="axis-title" transform={`translate(${narrow ? 11 : 16} ${(M.top + H - M.bottom) / 2}) rotate(-90)`} textAnchor="middle">
            {mode === "value" ? (narrow ? "F(Δ), log" : "Fano factor F(Δ) (log scale)") : "F(Sun) ÷ F(null)"}
          </text>
        </svg>

        {hover !== null && (
          <div className="tooltip" style={{ left: `clamp(0px, calc(${tipLeft}% - 95px), calc(100% - 200px))`, top: 8 }}>
            <div className="t-head">Δ = {deltas[hover]} day{deltas[hover] === 1 ? "" : "s"}</div>
            {series.map((s) => (
              <div className="row" key={s.key}>
                <span><i style={{ background: s.color }} />{s.label}</span>
                <span>{s.values[hover].toFixed(3)}</span>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="legend" aria-hidden="true">
        {series.map((s) => (
          <span key={s.key}>
            <i style={{ background: s.color }} />
            {s.label}
          </span>
        ))}
        {mode === "value" && (
          <span><i style={{ background: "rgba(201,194,182,.3)", height: 10 }} />Poisson 20-run band</span>
        )}
      </div>
    </div>
  );
}
