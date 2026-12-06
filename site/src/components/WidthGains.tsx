import { useMemo, useState } from "react";
import { motion, useReducedMotion } from "motion/react";
import { scaleLinear } from "d3-scale";
import { wingGains, type Derived3, type Folds, type Variant, type Week3Metrics } from "../data/week3";
import { Toggle, useWidth } from "./chartKit";

type Alt = Exclude<Variant, "constant">;
const num = (v: number, d = 2) => v.toFixed(d).replace("-", "−");

export function WidthGains({ m, folds, d }: { m: Week3Metrics; folds: Folds; d: Derived3 }) {
  const [variant, setVariant] = useState<Alt>("amplitude");
  const reduce = useReducedMotion();
  const [box, W] = useWidth<HTMLDivElement>();
  const narrow = W < 560;

  const all = useMemo(() => ({ amplitude: wingGains(m, folds, "amplitude"), latitude: wingGains(m, folds, "latitude") }), [m, folds]);
  const rows = [...all[variant]].sort((a, b) => b.gain - a.gain);
  const values = [...all.amplitude, ...all.latitude].map((r) => r.gain);

  const rowH = 20;
  const M = { top: 34, right: narrow ? 46 : 60, bottom: 30, left: 40 };
  const H = M.top + rows.length * rowH + M.bottom;
  // One scale for both rules, so switching shows the real difference in size.
  const x = scaleLinear().domain([Math.min(0, ...values), Math.max(...values)]).nice().range([M.left, W - M.right]);
  const meanText = variant === "amplitude" ? d.ampGain : d.latGain;
  const medianText = variant === "amplitude" ? d.ampMedian : d.latMedian;
  const ticks = x.ticks(narrow ? 4 : 7);
  const spring = reduce ? { duration: 0 } : { type: "spring" as const, stiffness: 260, damping: 30 };

  return (
    <div className="chart-shell">
      <div className="chart-controls">
        <Toggle
          label="Width rule compared"
          value={variant}
          onChange={setVariant}
          options={[
            { v: "amplitude", label: narrow ? "Amplitude" : "Width grows with amplitude" },
            { v: "latitude", label: narrow ? "Latitude" : "Width grows with latitude" },
          ]}
        />
      </div>
      <div className="chart" ref={box}>
        <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Held-out gain of each wing over constant width, ${variant} rule; mean ${meanText.text}, median ${medianText.text} nats per hemicycle-year`}>
          <g className="grid">
            {ticks.map((t) => (
              <line key={t} x1={x(t)} x2={x(t)} y1={M.top - 6} y2={H - M.bottom} />
            ))}
          </g>
          <line x1={x(0)} x2={x(0)} y1={M.top - 10} y2={H - M.bottom} stroke="#f1e9da" strokeOpacity={0.55} />

          {rows.map((r, i) => {
            const better = r.gain > 0;
            const x0 = x(Math.min(0, r.gain));
            const w = Math.max(1, Math.abs(x(r.gain) - x(0)));
            return (
              <motion.g key={r.wing} initial={false} animate={{ y: M.top + i * rowH }} transition={spring}>
                <text x={M.left - 8} y={rowH / 2 + 4} textAnchor="end" className="wg-label" fill={r.wing.endsWith("N") ? "var(--north)" : "var(--south)"}>
                  {r.wing}
                </text>
                <motion.rect
                  y={4}
                  height={rowH - 8}
                  rx={2}
                  initial={false}
                  animate={{ x: x0, width: w }}
                  transition={spring}
                  fill={better ? "var(--gold)" : "var(--violet)"}
                  fillOpacity={better ? 0.9 : 0.75}
                />
                <motion.text initial={false} animate={{ x: Math.max(x(Math.max(0, r.gain)), x(meanText.value), x(medianText.value)) + 6 }} transition={spring} y={rowH / 2 + 4} className="wg-val">
                  {num(r.gain)}
                </motion.text>
              </motion.g>
            );
          })}

          {[
            { label: `mean ${meanText.text}`, v: meanText.value, cls: "wg-mean", dy: -18 },
            { label: `median ${medianText.text}`, v: medianText.value, cls: "wg-median", dy: -6 },
          ].map((l) => (
            <g key={l.cls}>
              <motion.line initial={false} animate={{ x1: x(l.v), x2: x(l.v) }} transition={spring} y1={M.top + l.dy + 4} y2={H - M.bottom} className={l.cls} />
              <motion.text initial={false} animate={{ x: x(l.v) + 4 }} transition={spring} y={M.top + l.dy} className={`${l.cls}-text`}>
                {l.label}
              </motion.text>
            </g>
          ))}

          <g className="axis">
            {ticks.map((t) => (
              <text key={t} x={x(t)} y={H - M.bottom + 16} textAnchor="middle">{num(t, 1)}</text>
            ))}
          </g>
        </svg>
      </div>
      <p className="chart-note">
        Each bar is one wing: constant-width held-out NLL minus this rule's, in nats per hemicycle-year. Gold bars are wings the rule improved. Violet bars are wings it made worse.
      </p>
    </div>
  );
}
