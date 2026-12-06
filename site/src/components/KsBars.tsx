import { motion, useReducedMotion } from "motion/react";
import type { Derived2 } from "../data/week2";

// Median KS distance over the 18 wings, one bar per observation-time policy. Lower is better.
export function KsBars({ d }: { d: Derived2 }) {
  const reduce = useReducedMotion();
  const rows = [
    { key: "jitter", label: "Gamma rate, with day jitter", value: d.ksJitter, color: "var(--gold)" },
    { key: "ties", label: "Gamma rate, ties kept", value: d.ksTies, color: "var(--north)" },
    { key: "constant", label: "Constant rate, with day jitter", value: d.ksConstant, color: "var(--south)" },
  ];
  const max = Math.max(...rows.map((r) => r.value.value)) * 1.08;
  return (
    <figure className="ks-bars" aria-label="Median Kolmogorov–Smirnov distance for three policies; lower is better">
      {rows.map((r, i) => (
        <div className="ks-row" key={r.key}>
          <span className="ks-label">{r.label}</span>
          <div className="ks-track">
            <motion.div
              className="ks-fill"
              style={{ background: r.color, transformOrigin: "left" }}
              initial={reduce ? false : { scaleX: 0 }}
              whileInView={{ scaleX: r.value.value / max }}
              viewport={{ once: true, margin: "-40px" }}
              transition={{ duration: 0.9, delay: i * 0.12, ease: [0.3, 0.7, 0.2, 1] }}
            />
          </div>
          <span className="ks-val">{r.value.text}</span>
        </div>
      ))}
      <figcaption>Median KS distance over the 18 wings. 0 means the rescaled gaps match Exp(1) exactly. Lower is better.</figcaption>
    </figure>
  );
}
