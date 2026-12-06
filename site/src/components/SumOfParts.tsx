import { motion, useReducedMotion } from "motion/react";
import { scaleLinear } from "d3-scale";
import { variant, type Derived4, type Week4Metrics } from "../data/week4";
import { useWidth } from "./chartKit";

const PARTS = [
  { name: "shape-two_sided", label: "shape = two_sided", color: "var(--south)" },
  { name: "profile-student_t", label: "profile = student_t", color: "var(--violet)" },
  { name: "width-amplitude", label: "width = amplitude", color: "var(--north)" },
];
const num = (v: number) => `+${v.toFixed(3)}`;

// The three knobs alone, their sum stacked, and the model that uses all three (Task 40).
export function SumOfParts({ m, d }: { m: Week4Metrics; d: Derived4 }) {
  const reduce = useReducedMotion();
  const [box, W] = useWidth<HTMLDivElement>();
  const narrow = W < 560;
  const H = narrow ? 280 : 320;
  const M = { top: 24, right: narrow ? 12 : 92, bottom: 64, left: 40 };
  const mine = variant(m, m.submission.variant);
  const parts = PARTS.map((p) => ({ ...p, gain: -variant(m, p.name).paired_vs_baseline }));
  const together = -mine.paired_vs_baseline;
  const top = Math.max(d.sumOfParts.value, together + mine.paired_se) * 1.08;
  const y = scaleLinear().domain([0, top]).range([H - M.bottom, M.top]);
  const slot = (W - M.left - M.right) / 5;
  const bw = Math.min(70, slot * 0.62);
  const cx = (i: number) => M.left + slot * (i + 0.5);
  const grow = (i: number) => ({
    initial: reduce ? false : { scaleY: 0 },
    whileInView: { scaleY: 1 },
    viewport: { once: true, margin: "-40px" },
    transition: { duration: 0.8, delay: i * 0.12, ease: [0.3, 0.7, 0.2, 1] as const },
    style: { transformBox: "fill-box" as const, transformOrigin: "bottom" },
  });
  let stack = 0;
  // Two lines when the columns are tight: "width =" over "amplitude".
  const tight = slot < 150;
  const label = (i: number, lines: string[]) => (
    <text x={cx(i)} y={H - M.bottom + 18} textAnchor="middle" className="sp-label">
      {lines.map((l, j) => (
        <tspan key={j} x={cx(i)} dy={j ? 13 : 0}>{l}</tspan>
      ))}
    </text>
  );

  return (
    <div className="chart" ref={box}>
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Three knobs alone sum to ${d.sumOfParts.text}; used together they gain ${d.myGain.text}`}>
        <g className="grid">
          {y.ticks(5).map((t) => (
            <line key={t} x1={M.left} x2={W - M.right} y1={y(t)} y2={y(t)} />
          ))}
        </g>
        <g className="axis">
          {y.ticks(5).map((t) => (
            <text key={t} x={M.left - 8} y={y(t) + 4} textAnchor="end">{t.toFixed(1)}</text>
          ))}
        </g>

        {parts.map((p, i) => (
          <g key={p.name}>
            <motion.rect x={cx(i) - bw / 2} y={y(p.gain)} width={bw} height={y(0) - y(p.gain)} rx={3} fill={p.color} {...grow(i)} />
            <text x={cx(i)} y={y(p.gain) - 6} textAnchor="middle" className="sp-val">{num(p.gain)}</text>
            {label(i, tight ? p.label.replace(" = ", " =\n").split("\n") : [p.label])}
          </g>
        ))}

        {parts.map((p, i) => {
          const y0 = y(stack);
          stack += p.gain;
          return <motion.rect key={p.name} x={cx(3) - bw / 2} y={y(stack)} width={bw} height={y0 - y(stack)} fill={p.color} fillOpacity={0.85} {...grow(3 + i * 0.4)} />;
        })}
        <text x={cx(3)} y={y(d.sumOfParts.value) - 6} textAnchor="middle" className="sp-val">+{d.sumOfParts.text}</text>
        {label(3, tight ? ["sum of", "the parts"] : ["sum of the parts"])}

        <motion.rect x={cx(4) - bw / 2} y={y(together)} width={bw} height={y(0) - y(together)} rx={3} fill="var(--gold)" {...grow(5)} />
        <line x1={cx(4)} x2={cx(4)} y1={y(together + mine.paired_se)} y2={y(together - mine.paired_se)} className="sp-whisker" />
        <line x1={cx(4) - 7} x2={cx(4) + 7} y1={y(together + mine.paired_se)} y2={y(together + mine.paired_se)} className="sp-whisker" />
        <line x1={cx(4) - 7} x2={cx(4) + 7} y1={y(together - mine.paired_se)} y2={y(together - mine.paired_se)} className="sp-whisker" />
        <text x={cx(4) + bw / 2 + 4} y={y(together) + 14} className="sp-val">{d.myGain.text}</text>
        {label(4, tight ? ["all three", "together"] : ["all three together"])}

        <line x1={cx(3) + bw / 2} x2={cx(4) + bw / 2} y1={y(d.sumOfParts.value)} y2={y(d.sumOfParts.value)} className="sp-gap" />
        {!narrow && (
          <text x={cx(4) + bw / 2 + 4} y={y(d.sumOfParts.value) + 4} className="sp-gap-text">
            {d.shortfall.text} short
          </text>
        )}
      </svg>
    </div>
  );
}
