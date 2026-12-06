import { useState } from "react";
import { motion, useReducedMotion } from "motion/react";
import { scaleLinear } from "d3-scale";
import { BASELINE, CHAMPION, MY_WEEK4, NEURAL, NEURAL_LABEL, NEURAL_QUESTION, row, seedRuns, type Neural, type Row, type Week5Metrics } from "../data/week5";
import { Toggle, useWidth } from "./chartKit";

type Scope = "both" | string; // "both" or one scored wing, e.g. "18N"
type Key = Neural | "mine" | "baseline";

const COLOR: Record<Key, string> = { concat: "var(--south)", film: "var(--violet)", none: "var(--north)", mine: "var(--gold)", baseline: "var(--muted)" };
const LABEL: Record<Key, string> = { ...NEURAL_LABEL, mine: "my Week 4 model", baseline: "Week 3 belt" };
const num = (v: number, d = 2) => v.toFixed(d).replace("-", "−");
const signed = (v: number, d = 2) => `${v >= 0 ? "+" : ""}${num(v, d)}`;
const score = (v: number) => (v > 0 ? signed(v) : num(v)); // an NLL; positive ones are rare, so mark them

// Held-out NLL minus the champion's, on one wing or averaged over both. Positive = worse than the champion.
const gap = (r: Row, champ: Row, scope: Scope) => (scope === "both" ? r.held_out_nll - champ.held_out_nll : r.per_wing_nll[scope] - champ.per_wing_nll[scope]);
const nll = (r: Row, scope: Scope) => (scope === "both" ? r.held_out_nll : r.per_wing_nll[scope]);

// Every neural run (three seeds per variant) and the two parametric models, measured against the champion.
export function SeedBoard({ m, spread }: { m: Week5Metrics; spread: number }) {
  const reduce = useReducedMotion();
  const [box, W] = useWidth<HTMLDivElement>();
  const narrow = W < 560;
  const champ = row(m, CHAMPION);
  const wings = champ.scored_wings;
  const [scope, setScope] = useState<Scope>("both");
  const [sel, setSel] = useState<Key>("concat");

  const groups: { key: Key; runs: Row[] }[] = [
    ...NEURAL.map((n) => ({ key: n as Key, runs: seedRuns(m, n) })),
    { key: "mine", runs: [row(m, MY_WEEK4)] },
    { key: "baseline", runs: [row(m, BASELINE)] },
  ];
  const all = groups.flatMap((g) => g.runs.map((r) => gap(r, champ, scope)));
  const M = { top: 30, right: narrow ? 16 : 70, bottom: 44, left: narrow ? 92 : 136 };
  const rowH = narrow ? 40 : 46;
  const H = M.top + rowH * groups.length + 14 + M.bottom;
  const x = scaleLinear().domain([0, Math.max(...all) * 1.06]).range([M.left, W - M.right]).nice();
  const yOf = (i: number) => M.top + rowH * (i + 0.5) + (i >= NEURAL.length ? 14 : 0);
  const spring = reduce ? { duration: 0 } : { type: "spring" as const, stiffness: 170, damping: 24 };
  const ticks = x.ticks(narrow ? 4 : 7);

  const chosen = groups.find((g) => g.key === sel)!;
  const scoped = (r: Row) => (scope === "both" ? r.scored_wings : [scope]);
  const neural = chosen.runs[0].kind === "neural";

  return (
    <div className="chart-shell" ref={box}>
      <div className="chart-controls">
        <Toggle
          label="Scored on"
          value={scope}
          onChange={setScope}
          options={[{ v: "both", label: narrow ? "Both" : "Both wings (mean)" }, ...wings.map((w) => ({ v: w, label: narrow ? w : `${w} only` }))]}
        />
      </div>
      <p className="chart-note" style={{ marginTop: 0 }}>
        Held-out NLL minus the champion's, in nats per hemicycle-year. Zero is the champion. Further right is worse. Dots are seeds 42, 43 and 44; the diamond is their mean.
      </p>
      <div className="chart">
        <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Every model's held-out score minus the champion's, ${scope === "both" ? "averaged over both wings" : `on ${scope}`}. No model is better than the champion.`}>
          <rect className="sb-tie" x={x(0)} width={Math.max(0, x(spread) - x(0))} y={M.top - 8} height={H - M.top - M.bottom + 8} />
          <text className="sb-tie-text" x={x(spread) + 4} y={M.top - 12}>seed spread</text>
          <g className="grid">
            {ticks.map((t) => (
              <line key={t} x1={x(t)} x2={x(t)} y1={M.top - 8} y2={H - M.bottom} />
            ))}
          </g>
          <g className="axis">
            {ticks.map((t) => (
              <text key={t} x={x(t)} y={H - M.bottom + 18} textAnchor="middle">{t === 0 ? "0" : `+${t}`}</text>
            ))}
            <text className="axis-title" x={narrow ? W - 8 : (M.left + W - M.right) / 2} y={H - 6} textAnchor={narrow ? "end" : "middle"}>
              {narrow ? "behind the champion (nats)" : "worse than the champion by (nats per hemicycle-year)"}
            </text>
          </g>
          <line className="sb-champ" x1={x(0)} x2={x(0)} y1={M.top - 18} y2={H - M.bottom} />
          <text className="sb-champ-text" x={x(0) - 6} y={M.top - 12} textAnchor="end">champion</text>
          <line className="sb-divider" x1={8} x2={W - 8} y1={M.top + rowH * NEURAL.length + 7} y2={M.top + rowH * NEURAL.length + 7} />

          {groups.map((g, i) => {
            const y = yOf(i);
            const vals = g.runs.map((r) => gap(r, champ, scope));
            const mean = vals.reduce((a, b) => a + b, 0) / vals.length;
            const active = sel === g.key;
            return (
              <g
                key={g.key}
                className={`sb-row${active ? " on" : ""}`}
                role="button"
                tabIndex={0}
                aria-pressed={active}
                aria-label={`${LABEL[g.key]}: ${vals.length > 1 ? `seeds ${vals.map((v) => signed(v)).join(", ")}, mean ${signed(mean)}` : signed(mean)} against the champion`}
                onClick={() => setSel(g.key)}
                onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && (e.preventDefault(), setSel(g.key))}
              >
                <rect className="sb-hit" x={0} y={y - rowH / 2} width={W} height={rowH} rx={8} />
                <text className="sb-label" x={M.left - 12} y={y + 4} textAnchor="end" style={{ fill: active ? COLOR[g.key] : undefined }}>
                  {narrow && g.key === "mine" ? "my Week 4" : LABEL[g.key]}
                </text>
                {vals.length > 1 && (
                  <motion.line
                    className="sb-range"
                    initial={false}
                    animate={{ x1: x(Math.min(...vals)), x2: x(Math.max(...vals)) }}
                    transition={spring}
                    y1={y}
                    y2={y}
                    style={{ stroke: COLOR[g.key] }}
                  />
                )}
                {vals.map((v, j) => (
                  <motion.circle key={j} initial={false} animate={{ cx: x(v) }} transition={spring} cy={y} r={vals.length > 1 ? 5 : 7} fill={COLOR[g.key]} fillOpacity={vals.length > 1 ? 0.75 : 1}>
                    <title>{`${LABEL[g.key]}${g.runs[j].seed ? `, seed ${g.runs[j].seed}` : ""}: ${signed(v)}`}</title>
                  </motion.circle>
                ))}
                {vals.length > 1 && (
                  <motion.g initial={false} animate={{ x: x(mean) }} transition={spring}>
                    <path d={`M0 ${y - 8} L8 ${y} L0 ${y + 8} L-8 ${y} Z`} fill={COLOR[g.key]} stroke="var(--bg)" strokeWidth={1.5} />
                  </motion.g>
                )}
                {!narrow && (
                  <motion.text className="sb-val" initial={false} animate={{ x: x(Math.max(...vals)) + 12 }} transition={spring} y={y + 4}>
                    {signed(mean, 1)}
                  </motion.text>
                )}
              </g>
            );
          })}
        </svg>
      </div>

      <div className="rate-readout lb-readout" aria-live="polite">
        <div className="rr-name" style={{ color: COLOR[sel] }}>
          {LABEL[sel]}
          <small>{neural ? `neural field · ${chosen.runs[0].fitted_parameters} fitted numbers · ${chosen.runs[0].epochs} epochs` : `parametric · ${chosen.runs[0].fitted_parameters} fitted numbers`}</small>
        </div>
        {neural && <p className="lb-question">{NEURAL_QUESTION[sel as Neural]}</p>}
        <dl>
          {chosen.runs.map((r) => (
            <div key={r.name}>
              <dt>{neural ? `Seed ${r.seed}` : scope === "both" ? "Held-out NLL" : `Held-out NLL, ${scope}`}</dt>
              <dd>
                {score(nll(r, scope))} <small>{signed(gap(r, champ, scope))} vs champion</small>
              </dd>
            </div>
          ))}
          <div>
            <dt>Champion</dt>
            <dd>{num(nll(champ, scope))}</dd>
          </div>
          <div>
            <dt>Better than the champion</dt>
            <dd>
              {chosen.runs.reduce((a, r) => a + scoped(r).filter((w) => r.per_wing_nll[w] < champ.per_wing_nll[w]).length, 0)}/
              {chosen.runs.reduce((a, r) => a + scoped(r).length, 0)} {neural ? (scope === "both" ? "wing-seed pairs" : "seeds") : scope === "both" ? "wings" : "wing"}
            </dd>
          </div>
        </dl>
      </div>
    </div>
  );
}
