import { useEffect, useRef, useState } from "react";
import { motion } from "motion/react";

// The SVG is drawn at its real pixel width (measured), so text stays legible on phones.
export function useWidth<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [width, setWidth] = useState(960);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(([entry]) => setWidth(Math.max(280, Math.round(entry.contentRect.width))));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return [ref, width] as const;
}

// Segmented control. `label` names the group for screen readers and keys the sliding pill.
export function Toggle<T extends string>({ value, options, onChange, label }: {
  value: T;
  options: { v: T; label: string }[];
  onChange: (v: T) => void;
  label: string;
}) {
  const group = `seg-${label}`;
  return (
    <div className="seg" role="group" aria-label={label}>
      {options.map((o) => (
        <button key={o.v} type="button" aria-pressed={value === o.v} onClick={() => onChange(o.v)}>
          {value === o.v && <motion.span layoutId={group} className="seg-pill" transition={{ type: "spring", stiffness: 420, damping: 34 }} />}
          <span>{o.label}</span>
        </button>
      ))}
    </div>
  );
}

// North and south wing buttons, one per hemicycle label such as "19N".
export function WingPicker({ wings, selected, onSelect, onFocus }: {
  wings: string[];
  selected: string;
  onSelect: (wing: string) => void;
  onFocus?: () => void;
}) {
  return (
    <div className="wing-picker">
      {(["N", "S"] as const).map((side) => (
        <div key={side} className="chips" role="group" aria-label={side === "N" ? "North wings" : "South wings"}>
          <span className="chips-label">{side === "N" ? "North" : "South"}</span>
          {wings
            .filter((w) => w.endsWith(side))
            .map((w) => (
              <button
                key={w}
                type="button"
                className={`chip-btn ${side === "N" ? "n" : "s"}`}
                aria-pressed={selected === w}
                onClick={() => onSelect(w)}
                onFocus={onFocus}
              >
                {w.slice(0, -1)}
              </button>
            ))}
        </div>
      ))}
    </div>
  );
}
