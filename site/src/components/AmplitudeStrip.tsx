import { useState } from "react";
import { motion, useReducedMotion } from "motion/react";
import { scaleLog } from "d3-scale";
import { CHAMPION, NEURAL, row, scaler, seedRuns, trainingWings, type Amplitudes, type Week5Metrics } from "../data/week5";
import { Toggle, useWidth } from "./chartKit";

const num = (v: number) => `${v > 0 ? "+" : ""}${v.toFixed(2).replace("-", "−")}`;
const A_TICKS = [0.1, 0.15, 0.2, 0.3];

// Each fold's training wings on the amplitude axis, and where the held-out wing falls (Tasks 50 and 52).
// The conditioning scaler is fitted on the training wings only, so the held-out wing's position on it is
// what the network is asked to extrapolate from.
export function AmplitudeStrip({ m, amps, zFarText }: { m: Week5Metrics; amps: Amplitudes; zFarText: string }) {
  const reduce = useReducedMotion();
  const [box, W] = useWidth<HTMLDivElement>();
  const folds = m.protocol_fingerprint.recipe.folds;
  const [held, setHeld] = useState(folds[folds.length - 1]);
  const narrow = W < 560;

  const train = trainingWings(m, held);
  const wing = `${held}N`;
  const s = scaler(amps, train);
  const lo = Math.min(...train.map((w) => amps[w][0]));
  const hi = Math.max(...train.map((w) => amps[w][0]));
  const inside = amps[wing][0] >= lo && amps[wing][0] <= hi;
  const outside = !inside && amps[wing][0] > hi;

  const M = { left: 24, right: 24 };
  const H = 116;
  const axisY = 62;
  const x = scaleLog().domain([0.085, 0.36]).range([M.left, W - M.right]);
  const spring = reduce ? { duration: 0 } : { type: "spring" as const, stiffness: 200, damping: 26 };

  const champ = row(m, CHAMPION);
  const nets = NEURAL.flatMap((n) => seedRuns(m, n)).map((r) => r.per_wing_nll[wing]);
  const concat = seedRuns(m, "concat").map((r) => r.per_wing_nll[wing]);

  return (
    <div className="chart-shell" ref={box}>
      <div className="chart-controls">
        <Toggle label="Held-out cycle" value={String(held)} onChange={(v) => setHeld(Number(v))} options={folds.map((f) => ({ v: String(f), label: narrow ? `Cycle ${f}` : `Hold out cycle ${f}` }))} />
      </div>
      <div className="chart">
        <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Training wings ${train.join(", ")} and held-out wing ${wing} on the amplitude axis. ${wing} is ${inside ? "inside" : "outside"} the training range.`}>
          <motion.rect className="as-range" initial={false} animate={{ x: x(lo) - 10, width: x(hi) - x(lo) + 20 }} transition={spring} y={axisY - 28} height={40} rx={10} />
          <motion.text className="as-range-text" initial={false} animate={{ x: x(lo) - 6 }} transition={spring} y={axisY - 34}>
            training range
          </motion.text>
          <line className="as-axis" x1={M.left} x2={W - M.right} y1={axisY} y2={axisY} />
          <g className="axis">
            {A_TICKS.map((t) => (
              <g key={t}>
                <line x1={x(t)} x2={x(t)} y1={axisY + 12} y2={axisY + 16} stroke="var(--muted)" />
                <text x={x(t)} y={axisY + 26} textAnchor="middle">{t}</text>
              </g>
            ))}
            <text className="axis-title" x={(M.left + W - M.right) / 2} y={H - 6} textAnchor="middle">area-record amplitude A (log scale)</text>
          </g>
          {outside && (
            <motion.line
              className="as-gap"
              initial={reduce ? false : { pathLength: 0 }}
              animate={{ pathLength: 1 }}
              transition={{ duration: 0.6 }}
              x1={x(hi) + 12}
              x2={x(amps[wing][0]) - 12}
              y1={axisY - 9}
              y2={axisY - 9}
            />
          )}
          {outside && (
            <text className="as-gap-text" x={(x(hi) + x(amps[wing][0])) / 2} y={axisY - 16} textAnchor="middle">
              {zFarText} SD{narrow ? "" : " of log A"}
            </text>
          )}
          {Object.entries(amps).map(([w, [a]]) => {
            const isHeld = w === wing;
            return (
              <g key={w}>
                <motion.circle
                  cx={x(a)}
                  cy={axisY}
                  initial={false}
                  animate={{ r: isHeld ? 9 : 6, fill: isHeld ? "rgba(0,0,0,0)" : "var(--north)", stroke: isHeld ? "var(--gold)" : "var(--north)" }}
                  transition={spring}
                  strokeWidth={2.5}
                />
                <text className={`as-label${isHeld ? " held" : ""}`} x={x(a)} y={axisY - (isHeld ? 20 : 15) - (outside && isHeld ? 14 : 0)} textAnchor="middle">
                  {w}
                </text>
              </g>
            );
          })}
        </svg>
      </div>
      <div className="rate-readout lb-readout as-readout" aria-live="polite">
        <div className="rr-name">
          {wing} held out
          <small>
            trains on {train.join(", ")} · A = {amps[wing][0]}
          </small>
        </div>
        <p className="lb-question">
          {inside
            ? `${wing} sits inside the amplitudes the network was trained on. This is interpolation.`
            : `${wing} sits ${zFarText} standard deviations of log A above the training wings' mean, outside anything the network saw.`}
        </p>
        <dl>
          <div>
            <dt>Champion on {wing}</dt>
            <dd>{num(champ.per_wing_nll[wing])}</dd>
          </div>
          <div>
            <dt>concat, seeds 42 / 43 / 44</dt>
            <dd>{concat.map(num).join(" / ")}</dd>
          </div>
          <div>
            <dt>All nine networks</dt>
            <dd>
              {num(Math.min(...nets))} to {num(Math.max(...nets))}
            </dd>
          </div>
          <div>
            <dt>Scaler (training wings)</dt>
            <dd>
              log A {num(s.mu)} ± {s.sigma.toFixed(2)}
            </dd>
          </div>
        </dl>
      </div>
    </div>
  );
}
