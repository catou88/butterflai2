import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { motion, useReducedMotion } from "motion/react";

// The stages of the page as a line of circles, like the syllabus timeline on the About page.
// Wide screens: the line runs down the full height of the window, at the left of the page, and every
// stage shows its label. Narrow screens: a bar under the site header that scrolls sideways.
// The line fills as the reader scrolls. A click on a circle or a label goes to that stage.

export interface RailStep {
  id: string;
  label: string;
}

export function SectionRail({ steps }: { steps: RailStep[] }) {
  const reduce = useReducedMotion();
  const [active, setActive] = useState(0);
  const [prog, setProg] = useState(0);
  const [top, setTop] = useState(64);
  const track = useRef<HTMLOListElement>(null);
  const dots = useRef<(HTMLSpanElement | null)[]>([]);
  const [ring, setRing] = useState<{ x: number; y: number } | null>(null);
  // While a click scrolls the page to a stage, the scroll handler does not change the active stage.
  // Otherwise the ring would visit every stage in between.
  const lock = useRef<{ k: number; timer: number } | null>(null);

  // The page makes room for the rail on wide screens.
  useEffect(() => {
    document.body.classList.add("has-rail");
    return () => document.body.classList.remove("has-rail");
  }, []);

  // Start just under the site header, whatever its height on this screen.
  useEffect(() => {
    const head = document.querySelector<HTMLElement>(".site-header");
    if (!head) return;
    const set = () => setTop(head.offsetHeight);
    set();
    const ro = new ResizeObserver(set);
    ro.observe(head);
    return () => ro.disconnect();
  }, []);

  // The active stage is the last one whose top has passed a line a third of the way down the window.
  // The fill moves smoothly between two stages, in proportion to the distance between them.
  useEffect(() => {
    const els = steps.map((s) => document.getElementById(s.id));
    const n = steps.length;
    const onScroll = () => {
      if (lock.current) {
        // Keep the lock until the scroll stops for a moment.
        window.clearTimeout(lock.current.timer);
        lock.current.timer = window.setTimeout(release, 140);
        return;
      }
      const line = window.innerHeight * 0.33;
      const tops = els.map((el) => (el ? el.getBoundingClientRect().top : Infinity));
      let k = 0;
      tops.forEach((t, i) => {
        if (t <= line) k = i;
      });
      let frac = k < n - 1 ? (line - tops[k]) / Math.max(1, tops[k + 1] - tops[k]) : 0;
      frac = Math.min(1, Math.max(0, frac));
      const atEnd = window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 40;
      if (atEnd) {
        k = n - 1;
        frac = 0;
      }
      setActive(k);
      setProg(n > 1 ? (k + frac) / (n - 1) : 0);
    };
    // When the scroll stops: keep the clicked stage if the page could not bring its top to the line (the
    // last stages are short), else read the stage from the position as usual.
    const release = () => {
      const k = lock.current?.k;
      lock.current = null;
      onScroll();
      const el = k === undefined ? null : els[k];
      if (k !== undefined && el) {
        const t = el.getBoundingClientRect().top;
        if (t >= 0 && t < window.innerHeight * 0.6) setActive(k);
      }
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, [steps]);

  // On the narrow bar, keep the active stage in view.
  useEffect(() => {
    const ol = track.current;
    const li = ol?.children[active] as HTMLElement | undefined;
    if (!ol || !li || ol.scrollWidth <= ol.clientWidth) return;
    ol.scrollTo({ left: li.offsetLeft - ol.clientWidth / 2 + li.offsetWidth / 2, behavior: reduce ? "auto" : "smooth" });
  }, [active, reduce]);

  // The ring moves to the centre of the active dot. Positions are measured inside the track, so they do
  // not depend on the page scroll (the rail is fixed) and the ring does not lag or jump.
  useLayoutEffect(() => {
    const place = () => {
      const ol = track.current;
      const dot = dots.current[active];
      if (!ol || !dot) return;
      const o = ol.getBoundingClientRect();
      const d = dot.getBoundingClientRect();
      setRing({ x: d.left - o.left + ol.scrollLeft + d.width / 2, y: d.top - o.top + ol.scrollTop + d.height / 2 });
    };
    place();
    window.addEventListener("resize", place);
    return () => window.removeEventListener("resize", place);
  }, [active, top]);

  const go = (id: string) => {
    const el = document.getElementById(id);
    if (!el) return;
    const k = steps.findIndex((s) => s.id === id);
    if (k >= 0) {
      if (lock.current) window.clearTimeout(lock.current.timer);
      lock.current = { k, timer: window.setTimeout(() => (lock.current = null), 1200) };
      setActive(k);
      setProg(steps.length > 1 ? k / (steps.length - 1) : 0);
    }
    const bar = window.matchMedia("(min-width: 1100px)").matches ? 0 : 84;
    window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY - top - bar - 24, behavior: reduce ? "auto" : "smooth" });
  };

  return (
    <nav className="rail" style={{ top }} aria-label="Stages of the analysis">
      <div className="rail-inner" style={{ ["--rail-p" as string]: prog }}>
        <span className="rail-line" aria-hidden="true">
          <span className="rail-fill" />
        </span>
        <ol className="rail-track" ref={track}>
          {ring && (
            <motion.span
              className="rail-pulse"
              aria-hidden="true"
              initial={false}
              animate={{ x: ring.x, y: ring.y }}
              transition={reduce ? { duration: 0 } : { type: "spring", stiffness: 520, damping: 42, mass: 0.6 }}
            />
          )}
          {steps.map((s, i) => (
            <li key={s.id}>
              <button
                type="button"
                className={`rail-step${i < active ? " done" : ""}${i === active ? " on" : ""}`}
                aria-current={i === active ? "step" : undefined}
                onClick={() => go(s.id)}
              >
                <span className="rail-dot" aria-hidden="true" ref={(el) => void (dots.current[i] = el)} />
                <span className="rail-label">
                  <span className="rail-n">{String(i + 1).padStart(2, "0")}</span>
                  {s.label}
                </span>
              </button>
            </li>
          ))}
        </ol>
      </div>
    </nav>
  );
}
