import { motion, useReducedMotion } from "motion/react";

export interface SeBar {
  key: string;
  label: string;
  value: number;
  text: string; // the formatted value, from the week's data module
  se?: number;
  tone: "warm" | "cool" | "muted" | "bad";
}

// Horizontal bars from zero with an optional ± SE whisker and one dashed reference line.
export function SeBars({ rows, reference, caption, label }: {
  rows: SeBar[];
  reference?: { value: number; label: string };
  caption: string;
  label: string;
}) {
  const reduce = useReducedMotion();
  const max = Math.max(...rows.map((r) => r.value + (r.se ?? 0))) * 1.05;
  const pct = (v: number) => `${(Math.max(0, v) / max) * 100}%`;
  return (
    <figure className="se-bars" aria-label={label}>
      {rows.map((r, i) => (
        <div className="se-row" key={r.key}>
          <span className="se-label">{r.label}</span>
          <div className="se-track">
            {reference && <i className="se-ref" style={{ left: pct(reference.value) }} />}
            <motion.div
              className={`se-fill ${r.tone}`}
              style={{ transformOrigin: "left", width: pct(r.value) }}
              initial={reduce ? false : { scaleX: 0 }}
              whileInView={{ scaleX: 1 }}
              viewport={{ once: true, margin: "-40px" }}
              transition={{ duration: 0.9, delay: i * 0.1, ease: [0.3, 0.7, 0.2, 1] }}
            />
            {r.se !== undefined && (
              <motion.i
                className="se-whisker"
                style={{ left: pct(r.value - r.se), width: `calc(${pct(r.value + r.se)} - ${pct(r.value - r.se)})` }}
                initial={reduce ? false : { opacity: 0 }}
                whileInView={{ opacity: 1 }}
                viewport={{ once: true, margin: "-40px" }}
                transition={{ duration: 0.4, delay: 0.7 + i * 0.1 }}
              />
            )}
          </div>
          <span className="se-val">
            {r.text}
            {r.se !== undefined && <small> ± {r.se.toFixed(3)}</small>}
          </span>
        </div>
      ))}
      {reference && <p className="se-ref-note"><i /> {reference.label}</p>}
      <figcaption>{caption}</figcaption>
    </figure>
  );
}
