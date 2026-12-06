import { useState } from "react";
import { motion, useReducedMotion } from "motion/react";
import { scaleLinear } from "d3-scale";
import { ARM_LABEL, BASE_LABEL, boardRow, run, scoredWings, type Arm, type Base, type Week6Metrics } from "../data/week6";
import { useWidth } from "./chartKit";

const ARMS: { base: Base; arms: Arm[] }[] = [
  { base: "champion", arms: ["nohist", "short", "bank", "bankleak"] },
  { base: "film", arms: ["nohist", "bank"] },
];
const num = (v: number, d = 4) => v.toFixed(d).replace("-", "−");
const signed = (v: number, d = 4) => `${v >= 0 ? "+" : ""}${num(v, d)}`;
const count = (v: number) => Math.round(v).toLocaleString("en-US");

// One history arm at a time: its eight coefficients by channel, and how each scored wing's expected count
// splits between the base and the history term (Sections 4 and 6).
export function ArmInspector({ m }: { m: Week6Metrics }) {
  const reduce = useReducedMotion();
  const [box, W] = useWidth<HTMLDivElement>();
  const [pick, setPick] = useState<{ base: Base; arm: Arm }>({ base: "champion", arm: "bank" });
  const r = run(m, pick.base, pick.arm);
  const channels = m.constants.channels;
  const taus = m.protocol_fingerprint.recipe.tau_days;
  const ells = m.protocol_fingerprint.recipe.ell_deg;
  const wings = scoredWings(m);
  const spring = reduce ? { duration: 0 } : { type: "spring" as const, stiffness: 160, damping: 24 };
  const two = W >= 760;

  // Coefficients. The scale follows the arm, so a tiny but uniform set (FiLM) is still readable.
  const CW = two ? (W - 24) / 2 : W;
  const CH = 230;
  const C = { top: 22, right: 10, bottom: 42, left: 46 };
  const nuMax = Math.max(...r.nu);
  const yMax = nuMax > 0 ? nuMax * 1.18 : 1;
  const y = scaleLinear().domain([0, yMax]).range([CH - C.bottom, C.top]).nice();
  const group = (CW - C.left - C.right) / taus.length;
  const bw = Math.min(26, group * 0.32);
  const bx = (i: number) => C.left + group * (Math.floor(i / ells.length) + 0.5) + (i % ells.length === 0 ? -bw - 2 : 2);
  const inArm = (c: string) => r.channels.includes(c);
  const showStart = nuMax > 0 && nuMax < 0.02;

  // Expected counts, on one fixed scale for every arm so that switching arms shows the base shrink or grow.
  const SH = 230;
  const S = { top: 22, right: 16, bottom: 42, left: 44 };
  const all = Object.values(m.history_runs).flatMap((h) => wings.map((w) => Math.max(h.wings[w].predicted, h.wings[w].events)));
  const sx = scaleLinear().domain([0, Math.max(...all) * 1.05]).range([S.left, CW - S.right]).nice();
  const laneH = (SH - S.top - S.bottom) / wings.length;

  const board = pick.arm === "bankleak" ? null : boardRow(m, pick.base, pick.arm);
  const leak = m.printed.leak_cell91;

  return (
    <div className="chart-shell" ref={box}>
      <div className="arm-picker">
        {ARMS.map((g) => (
          <div key={g.base} className="chips" role="group" aria-label={`${BASE_LABEL[g.base]} arms`}>
            <span className="chips-label">{g.base === "champion" ? "Champion" : "FiLM"}</span>
            {g.arms.map((a) => (
              <button
                key={a}
                type="button"
                className={`chip-btn arm${a === "bankleak" ? " leak" : ""}`}
                aria-pressed={pick.base === g.base && pick.arm === a}
                onClick={() => setPick({ base: g.base, arm: a })}
              >
                {ARM_LABEL[a]}
              </button>
            ))}
          </div>
        ))}
      </div>

      <div className="arm-panels" style={{ gridTemplateColumns: two ? "1fr 1fr" : "1fr" }}>
        <div className="chart">
          <svg viewBox={`0 0 ${CW} ${CH}`} role="img" aria-label={`History coefficients for ${BASE_LABEL[pick.base]} ${ARM_LABEL[pick.arm]}, by channel`}>
            <text className="arm-title" x={C.left} y={12}>ν per channel (offspring per event)</text>
            <g className="grid">
              {y.ticks(4).map((t) => (
                <line key={t} x1={C.left} x2={CW - C.right} y1={y(t)} y2={y(t)} />
              ))}
            </g>
            <g className="axis">
              {y.ticks(4).map((t) => (
                <text key={t} x={C.left - 6} y={y(t) + 4} textAnchor="end">{t}</text>
              ))}
              {taus.map((t, i) => (
                <text key={t} x={C.left + group * (i + 0.5)} y={CH - C.bottom + 16} textAnchor="middle">{t} d</text>
              ))}
              <text className="axis-title" x={(C.left + CW - C.right) / 2} y={CH - 6} textAnchor="middle">timescale · left bar 3°, right bar 10°</text>
            </g>
            {showStart && <line className="arm-start" x1={C.left} x2={CW - C.right} y1={y(m.constants.NU_START)} y2={y(m.constants.NU_START)} />}
            {showStart && (
              <text className="arm-start-text" x={CW - C.right} y={y(m.constants.NU_START) - 5} textAnchor="end">starting value</text>
            )}
            {channels.map((c, i) => {
              const v = r.nu[i];
              return (
                <g key={c}>
                  {inArm(c) ? (
                    <motion.rect
                      x={bx(i)}
                      width={bw}
                      initial={false}
                      animate={{ y: y(v), height: Math.max(0, y(0) - y(v)) }}
                      transition={spring}
                      rx={2}
                      className={`arm-bar${i % ells.length ? " wide" : ""}${pick.arm === "bankleak" ? " leak" : ""}`}
                    >
                      <title>{`${c}: ν = ${v.toPrecision(3)}`}</title>
                    </motion.rect>
                  ) : (
                    <rect x={bx(i)} width={bw} y={y(0) - 3} height={3} className="arm-off">
                      <title>{`${c}: not in this arm`}</title>
                    </rect>
                  )}
                </g>
              );
            })}
            {nuMax === 0 && (
              <text className="arm-empty" x={(C.left + CW - C.right) / 2} y={(C.top + CH - C.bottom) / 2} textAnchor="middle">no history term: the base alone</text>
            )}
          </svg>
        </div>

        <div className="chart">
          <svg viewBox={`0 0 ${CW} ${SH}`} role="img" aria-label={`Expected events on each scored wing, from the base and from history, for ${BASE_LABEL[pick.base]} ${ARM_LABEL[pick.arm]}`}>
            <text className="arm-title" x={S.left} y={12}>expected events on each held-out wing</text>
            <g className="grid">
              {sx.ticks(4).map((t) => (
                <line key={t} x1={sx(t)} x2={sx(t)} y1={S.top} y2={SH - S.bottom} />
              ))}
            </g>
            <g className="axis">
              {sx.ticks(4).map((t) => (
                <text key={t} x={sx(t)} y={SH - S.bottom + 16} textAnchor="middle">{t.toLocaleString("en-US")}</text>
              ))}
              <text className="axis-title" x={(S.left + CW - S.right) / 2} y={SH - 6} textAnchor="middle">
                <tspan className="k-base">■</tspan> from the base <tspan className="k-hist">■</tspan> from history <tspan>┆</tspan> observed
              </text>
            </g>
            {wings.map((w, i) => {
              const s = r.wings[w];
              const yc = S.top + laneH * (i + 0.5);
              return (
                <g key={w}>
                  <text className="sb-label" x={S.left - 8} y={yc + 4} textAnchor="end">{w}</text>
                  <motion.rect className="arm-base" y={yc - 14} height={28} x={sx(0)} initial={false} animate={{ width: sx(s.from_base) - sx(0) }} transition={spring} />
                  <motion.rect
                    className={`arm-hist${pick.arm === "bankleak" ? " leak" : ""}`}
                    y={yc - 14}
                    height={28}
                    initial={false}
                    animate={{ x: sx(s.from_base), width: sx(s.from_base + s.from_history) - sx(s.from_base) }}
                    transition={spring}
                  />
                  <line className="arm-obs" x1={sx(s.events)} x2={sx(s.events)} y1={yc - 20} y2={yc + 20} />
                  <text className="arm-val" x={sx(0) + 6} y={yc - 18}>
                    base {count(s.from_base)} · history {count(s.from_history)} · observed {count(s.events)}
                  </text>
                </g>
              );
            })}
          </svg>
        </div>
      </div>

      <div className="rate-readout lb-readout" aria-live="polite">
        <div className="rr-name">
          {BASE_LABEL[pick.base]} · {ARM_LABEL[pick.arm]}
          <small>{r.fitted_parameters} fitted numbers{r.epochs ? ` · ${r.epochs} epochs` : ""}</small>
        </div>
        <p className="lb-question">{r.question.charAt(0).toUpperCase() + r.question.slice(1)}</p>
        <dl>
          <div>
            <dt>Held-out NLL</dt>
            <dd>{num(r.held_out_nll)}</dd>
          </div>
          <div>
            <dt>{pick.arm === "bankleak" ? "Bought by <=" : "Gain over its own base"}</dt>
            <dd>{pick.arm === "bankleak" ? signed(leak.leak) : pick.arm === "nohist" ? "—" : signed(board!.delta)}</dd>
          </div>
          <div>
            <dt>Branching ratio n̂</dt>
            <dd>{r.n_hat === 0 ? "0" : num(r.n_hat)}</dd>
          </div>
          {pick.arm !== "nohist" &&
            m.protocol_fingerprint.recipe.folds.map((f) => {
              const fold = r.folds[String(f)];
              return (
                <div key={f}>
                  <dt>Fold {f}</dt>
                  <dd>
                    n = {num(fold.n)} <small>{fold.at_cap ? "at the cap" : fold.top_channel}</small>
                  </dd>
                </div>
              );
            })}
          {board?.nu_at_init && (
            <div>
              <dt>Flag</dt>
              <dd>ν still at its start</dd>
            </div>
          )}
        </dl>
      </div>
    </div>
  );
}
