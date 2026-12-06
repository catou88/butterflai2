import { useState, type ReactNode } from "react";
import { motion, useReducedMotion } from "motion/react";
import { scaleLinear } from "d3-scale";
import { boardRow, scoredWings, type Week6Metrics } from "../data/week6";
import { Toggle, useWidth } from "./chartKit";

type Key = "arrow" | "champion" | "film" | "short";
type FloorRule = "given" | "pair";
type Tone = "inside" | "hurt" | "absent";

const num = (v: number, d = 4) => v.toFixed(d).replace("-", "−");
const signed = (v: number, d = 4) => `${v >= 0 ? "+" : ""}${num(v, d)}`;
const TONE: Record<Tone, string> = { inside: "var(--ink-2)", hurt: "var(--halpha)", absent: "var(--violet)" };

interface Reading {
  key: Key;
  n: string;
  label: string;
  band: [number, number];
  wings: { wing: string; value: number }[];
  mean?: number;
  tone: Tone;
  verdict: string;
  detail: ReactNode;
}

// The week's three readings on one axis (Figure 11), each against the band it has to escape.
export function ReadingsBoard({ m }: { m: Week6Metrics }) {
  const reduce = useReducedMotion();
  const [box, W] = useWidth<HTMLDivElement>();
  const narrow = W < 560;
  const [sel, setSel] = useState<Key>("champion");
  const [rule, setRule] = useState<FloorRule>("given");

  const wings = scoredWings(m);
  const a = m.printed.arrow_of_time_cell71;
  const cb = boardRow(m, "champion", "bank");
  const fb = boardRow(m, "film", "bank");
  const cs = boardRow(m, "champion", "short");
  const filmFloor = rule === "pair" ? m.derived.seed_spread_difference_of_two_arms : (fb.floor ?? 0);
  const perWing = (r: typeof cb) => wings.map((w) => ({ wing: w, value: r.per_wing_gain?.[w] ?? NaN }));

  const readings: Reading[] = [
    {
      key: "arrow",
      n: "1",
      label: "Arrow of time",
      band: m.derived.arrow_band,
      wings: wings.map((w) => ({ wing: w, value: a.per_wing[w].statistic })),
      tone: "inside",
      verdict: `${a.real_outside_2sd} of ${wings.length} wings outside the memoryless band: no arrow.`,
      detail: (
        <>
          Forward gain minus backward gain on each held-out wing. The band is the memoryless null, mean ± 2 SD over {a.null_draws} draws ({num(a.null_mean)} ± {num(a.null_sd)}). The power is weak: a
          null arrow is not evidence of absence.
        </>
      ),
    },
    {
      key: "champion",
      n: "2",
      label: narrow ? "History, champion" : "History on the champion",
      band: [-(cb.floor ?? 0), cb.floor ?? 0],
      wings: perWing(cb),
      mean: cb.delta,
      tone: "hurt",
      verdict: "Outside the floor, but negative: history made the held-out score worse on both wings. Not a detection of memory.",
      detail: (
        <>
          The bank of eight channels on the Week 4 champion: {signed(cb.delta)} ± {num(cb.se ?? NaN)}. The branching ratio presses its cap and the base collapses (see the arm inspector below).
        </>
      ),
    },
    {
      key: "film",
      n: "2",
      label: narrow ? "History, FiLM" : "History on FiLM",
      band: [-filmFloor, filmFloor],
      wings: perWing(fb),
      mean: fb.delta,
      tone: rule === "pair" ? "inside" : "absent",
      verdict:
        rule === "pair"
          ? `Inside the two-arm floor (${num(filmFloor)}): no detection.`
          : "Nominally above its floor, but the history coefficients never moved from their start. Not a history measurement.",
      detail: (
        <>
          {signed(fb.delta)} ± {num(fb.se ?? NaN)}. With the given learning rate the eight history logits can move by at most about {m.derived.film_bank_max_logit_move}, so this is the difference
          between two separately trained networks. Two independently seeded arms differ by about √2 × the seed spread.
        </>
      ),
    },
    {
      key: "short",
      n: "3",
      label: narrow ? "Short τ only" : "Short timescales only",
      band: [-(cs.floor ?? 0), cs.floor ?? 0],
      wings: perWing(cs),
      mean: cs.delta,
      tone: "inside",
      verdict: "Inside its floor: no detection.",
      detail: (
        <>
          Only the 2-day and 5-day channels, on the champion: {signed(cs.delta)}, inside the {num(cs.floor ?? NaN)} floor. Week 1's one surviving result sat at 1–2 days.
        </>
      ),
    },
  ];

  const M = { top: 18, right: 18, bottom: 46, left: narrow ? 108 : 190 };
  const rowH = narrow ? 50 : 56;
  const H = M.top + rowH * readings.length + M.bottom;
  const x = scaleLinear().domain([-12.5, 4.5]).range([M.left, W - M.right]);
  const spring = reduce ? { duration: 0 } : { type: "spring" as const, stiffness: 170, damping: 24 };
  const chosen = readings.find((r) => r.key === sel)!;

  return (
    <div className="chart-shell" ref={box}>
      <div className="chart-controls">
        <Toggle
          label="Floor for the FiLM row"
          value={rule}
          onChange={setRule}
          options={[
            { v: "given", label: narrow ? "Given floor" : "Given floor (one arm)" },
            { v: "pair", label: narrow ? "Two-arm floor" : "Two-arm floor (√2 × seed spread)" },
          ]}
        />
      </div>
      <p className="chart-note" style={{ marginTop: 0 }}>
        Nats per hemicycle-year. Positive means history helped. Grey: the band each reading must escape. Dots: the two scored wings. Diamond: their mean.
      </p>
      <div className="chart">
        <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Three readings of memory, each against its own band. None is a detection of memory.">
          <g className="grid">
            {x.ticks(narrow ? 5 : 9).map((t) => (
              <line key={t} x1={x(t)} x2={x(t)} y1={M.top} y2={H - M.bottom} />
            ))}
          </g>
          <g className="axis">
            {x.ticks(narrow ? 5 : 9).map((t) => (
              <text key={t} x={x(t)} y={H - M.bottom + 18} textAnchor="middle">{t > 0 ? `+${t}` : String(t).replace("-", "−")}</text>
            ))}
            <text className="axis-title" x={(M.left + W - M.right) / 2} y={H - 6} textAnchor="middle">
              {narrow ? "← history hurt · helped →" : "← history hurt the held-out score · history helped →"}
            </text>
          </g>
          <line className="rb-zero" x1={x(0)} x2={x(0)} y1={M.top} y2={H - M.bottom} />
          {readings.map((r, i) => {
            const y = M.top + rowH * (i + 0.5);
            const active = r.key === sel;
            return (
              <g
                key={r.key}
                className={`sb-row${active ? " on" : ""}`}
                role="button"
                tabIndex={0}
                aria-pressed={active}
                aria-label={`${r.label}: ${r.verdict}`}
                onClick={() => setSel(r.key)}
                onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && (e.preventDefault(), setSel(r.key))}
              >
                <rect className="sb-hit" x={0} y={y - rowH / 2} width={W} height={rowH} rx={8} />
                <text className="sb-label" x={M.left - 14} y={y + 4} textAnchor="end" style={{ fill: active ? TONE[r.tone] : undefined }}>
                  <tspan className="rb-num">{r.n} · </tspan>
                  {r.label}
                </text>
                <motion.rect className="rb-band" initial={false} animate={{ x: x(r.band[0]), width: x(r.band[1]) - x(r.band[0]) }} transition={spring} y={y - 11} height={22} rx={4} />
                {r.key === "film" && rule === "given" && (
                  <rect className="rb-band-alt" x={x(-m.derived.seed_spread_difference_of_two_arms)} width={x(m.derived.seed_spread_difference_of_two_arms) - x(-m.derived.seed_spread_difference_of_two_arms)} y={y - 11} height={22} rx={4} />
                )}
                {r.mean !== undefined && <line className="rb-span" x1={x(Math.min(...r.wings.map((w) => w.value)))} x2={x(Math.max(...r.wings.map((w) => w.value)))} y1={y} y2={y} style={{ stroke: TONE[r.tone] }} />}
                {r.wings.map((w) => (
                  <g key={w.wing}>
                    <circle cx={x(w.value)} cy={y} r={4.5} fill={TONE[r.tone]} fillOpacity={0.7}>
                      <title>{`${w.wing}: ${signed(w.value)}`}</title>
                    </circle>
                    {r.mean === undefined && (
                      <text className="rb-wing" x={x(w.value)} y={y - 9} textAnchor="middle">{w.wing}</text>
                    )}
                  </g>
                ))}
                {r.mean !== undefined && (
                  <path className="rb-mean" d={`M${x(r.mean)} ${y - 8} l8 8 l-8 8 l-8 -8 Z`} style={{ fill: TONE[r.tone] }} />
                )}
              </g>
            );
          })}
        </svg>
      </div>
      <div className="rate-readout lb-readout" aria-live="polite">
        <div className="rr-name" style={{ color: TONE[chosen.tone] }}>
          Reading {chosen.n} · {chosen.label}
        </div>
        <p className="lb-question"><strong>{chosen.verdict}</strong> {chosen.detail}</p>
        <dl>
          {chosen.wings.map((w) => (
            <div key={w.wing}>
              <dt>{w.wing}</dt>
              <dd>{signed(w.value)}</dd>
            </div>
          ))}
          {chosen.mean !== undefined && (
            <div>
              <dt>Mean gain</dt>
              <dd>{signed(chosen.mean)}</dd>
            </div>
          )}
          <div>
            <dt>Band</dt>
            <dd>
              {num(chosen.band[0])} to {signed(chosen.band[1])}
            </dd>
          </div>
        </dl>
      </div>
    </div>
  );
}
