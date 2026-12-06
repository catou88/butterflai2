import { useEffect, useRef } from "react";
import { animate, useInView, useReducedMotion } from "motion/react";

interface Props {
  value: number;
  format: (n: number) => string;
  label: string;
  unit?: string;
  hot?: boolean;
}

// A number that counts up once when it scrolls into view. The final text is always the exact value.
export function Stat({ value, format, label, unit, hot }: Props) {
  const el = useRef<HTMLSpanElement>(null);
  const inView = useInView(el, { once: true });
  const reduce = useReducedMotion();

  useEffect(() => {
    const node = el.current;
    if (!node) return;
    if (reduce || !inView) {
      node.textContent = format(value);
      return;
    }
    const controls = animate(0, value, {
      duration: 1.4,
      ease: [0.16, 1, 0.3, 1],
      onUpdate: (v) => (node.textContent = format(v)),
      onComplete: () => (node.textContent = format(value)),
    });
    return () => controls.stop();
  }, [inView, reduce, value, format]);

  return (
    <div className={`stat${hot ? " hot" : ""}`}>
      <div className="stat-value">
        <span ref={el}>{format(value)}</span>
        {unit && <small>{unit}</small>}
      </div>
      <div className="stat-label">{label}</div>
    </div>
  );
}
