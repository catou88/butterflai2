import { motion, useReducedMotion } from "motion/react";
import { scaleLinear } from "d3-scale";
import { line } from "d3-shape";
import { softplus } from "../data/week3";

const W = 420;
const H = 250;
const M = { top: 16, right: 16, bottom: 42, left: 44 };
const B = Array.from({ length: 141 }, (_, i) => -2 + (i * 7) / 140);

// The emission rule Λ / c = softplus(B − B_crit), with B_crit = 1, against a hard cutoff max(B − 1, 0).
export function EmissionCurve() {
  const reduce = useReducedMotion();
  const x = scaleLinear().domain([-2, 5]).range([M.left, W - M.right]);
  const y = scaleLinear().domain([0, 4.2]).range([H - M.bottom, M.top]);
  const smooth = line<number>().x((b) => x(b)).y((b) => y(softplus(b - 1)))(B) ?? "";
  const hard = line<number>().x((b) => x(b)).y((b) => y(Math.max(b - 1, 0)))(B) ?? "";
  const floor = softplus(-1);
  const draw = (delay: number) => ({
    initial: reduce ? false : { pathLength: 0 },
    whileInView: { pathLength: 1 },
    viewport: { once: true, margin: "-40px" },
    transition: { duration: 1.1, delay, ease: [0.3, 0.7, 0.2, 1] as const },
  });

  return (
    <figure className="emission">
      <div className="chart">
        <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label="The smooth emission rule against a hard threshold. The smooth rule stays above zero below the threshold.">
          <g className="grid">
            {[0, 1, 2, 3, 4].map((t) => (
              <line key={t} x1={M.left} x2={W - M.right} y1={y(t)} y2={y(t)} />
            ))}
          </g>
          <line x1={x(1)} x2={x(1)} y1={M.top} y2={H - M.bottom} stroke="#f1e9da" strokeOpacity={0.4} strokeDasharray="3 4" />
          <text x={x(1) + 6} y={M.top + 10} className="em-note">B = B<tspan baselineShift="sub" fontSize="8">crit</tspan> = 1</text>
          {/* Faded in, not drawn: a pathLength animation would replace the dash pattern. */}
          <motion.path
            d={hard}
            fill="none"
            stroke="var(--muted)"
            strokeWidth={1.6}
            strokeDasharray="5 5"
            initial={reduce ? false : { opacity: 0 }}
            whileInView={{ opacity: 1 }}
            viewport={{ once: true, margin: "-40px" }}
            transition={{ duration: 0.8 }}
          />
          <motion.path d={smooth} fill="none" stroke="var(--gold)" strokeWidth={2.6} strokeLinecap="round" {...draw(0.15)} />
          <circle cx={x(0)} cy={y(floor)} r={4.5} fill="var(--amber)" stroke="#07070b" strokeWidth={2} />
          <text x={x(0) - 8} y={y(floor) - 12} textAnchor="end" className="em-note">0.313 at B = 0</text>
          <text x={x(3.6)} y={y(1.4)} textAnchor="start" className="em-note em-muted">hard cutoff</text>
          <g className="axis">
            {[-2, -1, 0, 1, 2, 3, 4, 5].map((t) => (
              <text key={t} x={x(t)} y={H - M.bottom + 18} textAnchor="middle">{String(t).replace("-", "−")}</text>
            ))}
            {[0, 1, 2, 3, 4].map((t) => (
              <text key={t} x={M.left - 8} y={y(t) + 4} textAnchor="end">{t}</text>
            ))}
          </g>
          <text className="axis-title" x={(M.left + W - M.right) / 2} y={H - 6} textAnchor="middle">Field B, in multiples of critical</text>
          <text className="axis-title" transform={`translate(13 ${(M.top + H - M.bottom) / 2}) rotate(-90)`} textAnchor="middle">Λ ÷ c</text>
        </svg>
      </div>
      <figcaption>
        The smooth rule (gold) against a hard cutoff (dashed). The smooth rule is never zero. Far above B<sub>crit</sub> it is a straight line. The fitted belts peak more than ten thousand times
        above B<sub>crit</sub>, far to the right of this plot.
      </figcaption>
    </figure>
  );
}
