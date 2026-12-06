import { useEffect, useState } from "react";
import { motion, useReducedMotion } from "motion/react";

// A line with one circle per section, like the syllabus timeline on the About page. On wide screens it
// runs down the left side of the page; on narrower screens it is a bar under the site header. The circle
// of the section on screen fills in, the line fills up to it, and a click on a circle scrolls to that section.

export interface RailStep {
  id: string;
  label: string;
}

export function SectionRail({ steps }: { steps: RailStep[] }) {
  const reduce = useReducedMotion();
  const [active, setActive] = useState(0);
  const [top, setTop] = useState(64);

  // Sit just under the site header, whatever its height on this screen.
  useEffect(() => {
    const head = document.querySelector<HTMLElement>(".site-header");
    if (!head) return;
    const set = () => setTop(head.offsetHeight);
    set();
    const ro = new ResizeObserver(set);
    ro.observe(head);
    return () => ro.disconnect();
  }, []);

  // The active section is the last one whose top has passed a line a third of the way down the screen.
  useEffect(() => {
    const els = steps.map((s) => document.getElementById(s.id));
    const onScroll = () => {
      const line = window.innerHeight * 0.33;
      let k = 0;
      els.forEach((el, i) => {
        if (el && el.getBoundingClientRect().top <= line) k = i;
      });
      setActive(k);
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, [steps]);

  const go = (id: string) => {
    const el = document.getElementById(id);
    if (!el) return;
    window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY - top - 70, behavior: reduce ? "auto" : "smooth" });
  };

  const n = steps.length;
  return (
    <nav className="rail" style={{ top }} aria-label="Sections of this page">
      <div className="wrap">
        <div className="rail-inner" style={{ ["--rail-n" as string]: n }}>
          <span className="rail-line" aria-hidden="true">
            <span className="rail-fill" style={{ ["--rail-p" as string]: n > 1 ? active / (n - 1) : 0 }} />
          </span>
          <ol className="rail-track">
          {steps.map((s, i) => (
            <li key={s.id}>
              <button
                type="button"
                className={`rail-step${i < active ? " done" : ""}${i === active ? " on" : ""}`}
                aria-current={i === active ? "step" : undefined}
                onClick={() => go(s.id)}
              >
                <span className="rail-dot" aria-hidden="true">
                  {i === active && !reduce && <motion.span className="rail-pulse" layoutId="rail-pulse" transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }} />}
                </span>
                <span className="rail-label">{s.label}</span>
              </button>
            </li>
          ))}
          </ol>
        </div>
      </div>
    </nav>
  );
}
