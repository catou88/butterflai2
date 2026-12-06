import { useState } from "react";
import { LayoutGroup, motion, useReducedMotion } from "motion/react";
import { variantLabel, variantShort, WINGS, type Kind, type Variant, type Week4Metrics } from "../data/week4";
import { Toggle, useWidth } from "./chartKit";

type Metric = "mean" | "median" | "ks";
type Filter = "all" | "one" | "combined";

const num = (v: number, d: number) => v.toFixed(d).replace("-", "−");
const signed = (v: number, d: number) => `${v >= 0 ? "+" : ""}${num(v, d)}`;
const KIND: Record<Kind, string> = { reference: "Week 3 model", ablation: "one knob", candidate: "combination", bound: "bound · not ranked" };

// The value each metric ranks by. Gains are flipped so that positive = better than the baseline; KS stays
// as it is (lower = better).
const score = (r: Variant, metric: Metric) => (metric === "mean" ? -r.paired_vs_baseline : metric === "median" ? -r.paired_median : r.ks_median);

export function Leaderboard({ m }: { m: Week4Metrics }) {
  const mine = m.submission.variant;
  const [metric, setMetric] = useState<Metric>("mean");
  const [filter, setFilter] = useState<Filter>("all");
  const [selected, setSelected] = useState(mine);
  const reduce = useReducedMotion();
  const [box, W] = useWidth<HTMLDivElement>();
  const narrow = W < 640;

  const keep = (r: Variant) =>
    filter === "all" || r.kind === "reference" || (filter === "one" ? r.kind === "ablation" || r.kind === "bound" : r.kind === "candidate");
  const lower = metric === "ks";
  const ranked = m.leaderboard.filter((r) => r.kind !== "bound" && keep(r)).sort((a, b) => (lower ? 1 : -1) * (score(a, metric) - score(b, metric)));
  const bounds = m.leaderboard.filter((r) => r.kind === "bound" && keep(r));
  const rows = [...ranked, ...bounds];

  // The scale covers the ranked rows only. Bounds are far off it, so their bars are cut at the edge.
  const ends = ranked.flatMap((r) => (metric === "mean" ? [score(r, metric) - r.paired_se, score(r, metric) + r.paired_se] : [score(r, metric)]));
  const lo = lower ? 0 : Math.min(0, ...ends);
  const hi = Math.max(...ends) * 1.04;
  const pct = (v: number) => ((Math.min(hi, Math.max(lo, v)) - lo) / (hi - lo)) * 100;
  const zero = pct(0);
  const baseKs = m.leaderboard.find((r) => r.kind === "reference")!.ks_median;

  const sel = m.leaderboard.find((r) => r.name === selected) ?? m.leaderboard[0];
  const spring = reduce ? { duration: 0 } : { type: "spring" as const, stiffness: 300, damping: 34 };

  return (
    <div className="chart-shell" ref={box}>
      <div className="chart-controls">
        <Toggle
          label="Ranked by"
          value={metric}
          onChange={setMetric}
          options={[
            { v: "mean", label: narrow ? "Mean" : "Mean gain" },
            { v: "median", label: narrow ? "Median" : "Median gain" },
            { v: "ks", label: narrow ? "KS" : "KS distance" },
          ]}
        />
        <Toggle
          label="Variants shown"
          value={filter}
          onChange={setFilter}
          options={[
            { v: "all", label: "All" },
            { v: "one", label: "One knob" },
            { v: "combined", label: "Combined" },
          ]}
        />
      </div>
      <p className="chart-note" style={{ marginTop: 0 }}>
        {metric === "ks"
          ? "Median KS distance of the rescaled times against Exp(1). Lower is better. The dashed line is the baseline."
          : `Held-out ${metric} gain over the baseline, in nats per hemicycle-year. Positive is better.${metric === "mean" ? " Whiskers: ± one paired standard error." : ""}`}
      </p>

      <LayoutGroup>
        <ol className="lb">
          {rows.map((r) => {
            const value = score(r, metric);
            const bound = r.kind === "bound";
            const left = lower ? 0 : Math.min(zero, pct(value));
            const width = lower ? pct(value) : Math.abs(pct(value) - zero);
            const clipped = value > hi || value < lo;
            const rank = bound ? null : ranked.indexOf(r) + 1;
            return (
              <motion.li key={r.name} layout={reduce ? false : "position"} transition={spring} className={`lb-row k-${r.kind}${r.name === mine ? " mine" : ""}`}>
                <button type="button" aria-pressed={selected === r.name} onClick={() => setSelected(r.name)}>
                  <span className="lb-rank">{rank ?? "—"}</span>
                  <span className="lb-name">
                    {narrow ? variantShort(r.name) : variantLabel(r.name)}
                    {r.name === mine && <em>mine</em>}
                  </span>
                  <span className="lb-track" aria-hidden="true">
                    {!lower && <i className="lb-zero" style={{ left: `${zero}%` }} />}
                    {lower && <i className="lb-zero dashed" style={{ left: `${pct(baseKs)}%` }} />}
                    <motion.i className="lb-bar" initial={false} animate={{ left: `${left}%`, width: `${width}%` }} transition={spring} />
                    {metric === "mean" && !bound && (
                      <motion.i
                        className="lb-whisker"
                        initial={false}
                        animate={{ left: `${pct(value - r.paired_se)}%`, width: `${pct(value + r.paired_se) - pct(value - r.paired_se)}%` }}
                        transition={spring}
                      />
                    )}
                    {clipped && <i className="lb-cut" />}
                  </span>
                  <span className="lb-val">{lower ? num(value, 4) : signed(value, 3)}</span>
                </button>
              </motion.li>
            );
          })}
        </ol>
      </LayoutGroup>
      <p className="lb-legend" aria-hidden="true">
        <span><b className="k-ablation" />one knob</span>
        <span><b className="k-candidate" />combination</span>
        <span><b className="mine" />my submission</span>
        <span><b className="k-bound" />bound, not ranked (cut at the edge)</span>
      </p>

      <div className="rate-readout lb-readout" aria-live="polite">
        <div className="rr-name">
          {variantLabel(sel.name)}
          <small>
            {KIND[sel.kind]}
            {sel.name === mine ? " · my submission" : ""}
          </small>
        </div>
        <p className="lb-question">{sel.name === mine ? m.submission.question : sel.question}</p>
        <dl>
          <div><dt>Held-out NLL</dt><dd>{num(sel.held_out_nll, 4)}</dd></div>
          <div><dt>Mean gain ± SE</dt><dd>{sel.kind === "reference" ? "—" : `${signed(-sel.paired_vs_baseline, 3)} ± ${num(sel.paired_se, 3)}`}</dd></div>
          <div><dt>Median gain</dt><dd>{sel.kind === "reference" ? "—" : signed(-sel.paired_median, 3)}</dd></div>
          <div><dt>Wings better</dt><dd>{sel.kind === "reference" ? "—" : `${sel.wings_better}/${WINGS}`}</dd></div>
          <div><dt>KS median</dt><dd>{num(sel.ks_median, 4)}</dd></div>
          <div><dt>KS not rejected at 5%</dt><dd>{sel.ks_not_rejected_5pct}/{WINGS}</dd></div>
          <div><dt>Fitted parameters</dt><dd>{sel.fitted_parameters}</dd></div>
          <div><dt>In-sample NLL</dt><dd>{num(sel.in_sample_nll, 4)}</dd></div>
        </dl>
      </div>
    </div>
  );
}
