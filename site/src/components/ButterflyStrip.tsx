import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { useReducedMotion } from "motion/react";
import { asset } from "../data/load";
import { dateOf, dayOfDecimalYear, decimalYear, fmtDate, type SunClock } from "./sunClock";

interface Points {
  n: number;
  t: number[];
  lat: number[];
  cycle: number[];
}

const T0 = 1876;
const T1 = 2010;
const LAT = 50;
const SWEEP_MS = 9000;

// The real butterfly diagram: every first observation in the Week 1 event table, drawn in
// time order like a sweep through the catalog. Canvas, because 22k SVG nodes would be slow.
// The white line is the date the Sun above shows: it follows the Sun's clock, and dragging it (or the
// arrow keys) moves the Sun to another day.
export function ButterflyStrip({ clock }: { clock: SunClock | null }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [data, setData] = useState<Points | null>(null);
  const [year, setYear] = useState<number | null>(null);
  const [width, setWidth] = useState(0);
  const swept = useRef(false); // the sweep plays once; later redraws (resize) draw everything
  const reduce = useReducedMotion();

  useEffect(() => {
    const el = canvas.current;
    if (!el) return;
    const ro = new ResizeObserver(([entry]) => setWidth(Math.round(entry.contentRect.width)));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    let live = true;
    fetch(asset(1, "butterfly.json"))
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(`HTTP ${r.status}`))))
      .then((d: Points) => live && setData(d))
      .catch(() => {});
    return () => {
      live = false;
    };
  }, []);

  useEffect(() => {
    const el = canvas.current;
    if (!el || !data || !width) return;
    const ctx = el.getContext("2d");
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = width;
    const h = el.clientHeight;
    el.width = Math.round(w * dpr);
    el.height = Math.round(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const x = (t: number) => ((t - T0) / (T1 - T0)) * w;
    const y = (lat: number) => h / 2 - (lat / LAT) * (h / 2 - 6);

    const drawBase = () => {
      ctx.clearRect(0, 0, w, h);
      ctx.strokeStyle = "rgba(241,233,218,0.14)";
      ctx.setLineDash([2, 5]);
      ctx.beginPath();
      ctx.moveTo(0, h / 2);
      ctx.lineTo(w, h / 2);
      ctx.stroke();
      ctx.setLineDash([]);
    };
    const drawRange = (from: number, to: number) => {
      for (let i = from; i < to; i++) {
        ctx.fillStyle = data.cycle[i] % 2 ? "rgba(255,154,60,0.55)" : "rgba(255,197,107,0.45)";
        ctx.fillRect(x(data.t[i]), y(data.lat[i]), 1.4, 1.4);
      }
    };
    drawBase();
    if (reduce || swept.current) {
      drawRange(0, data.n);
      setYear(null);
      return;
    }

    let raf = 0;
    let drawn = 0;
    let start = 0;
    const tick = (now: number) => {
      if (!start) start = now;
      const p = Math.min(1, (now - start) / SWEEP_MS);
      const target = Math.floor(p * data.n);
      drawRange(drawn, target);
      drawn = target;
      setYear(p < 1 ? Math.round(data.t[Math.max(0, target - 1)]) : null);
      if (p < 1) raf = requestAnimationFrame(tick);
      else swept.current = true;
    };
    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      if (drawn > 0) swept.current = true; // interrupted by a resize: do not restart the sweep
    };
  }, [data, reduce, width]);

  // ---------- the white line ----------
  const line = useRef<HTMLDivElement>(null);
  const [shown, setShown] = useState<number | null>(null); // the line's day, refreshed once per day
  const dragging = useRef(false);

  useEffect(() => {
    if (!clock) return;
    let raf = 0;
    let last = NaN;
    const tick = () => {
      const day = clock.day();
      const el = line.current;
      if (el && width) {
        const px = ((decimalYear(clock.index, day) - T0) / (T1 - T0)) * width;
        el.style.transform = `translateX(${px.toFixed(1)}px)`;
        el.classList.toggle("flip", px > width - 110);
      }
      if (Math.floor(day) !== last) setShown((last = Math.floor(day)));
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [clock, width]);

  const dayAt = (clientX: number) => {
    const box = canvas.current!.getBoundingClientRect();
    const f = Math.min(1, Math.max(0, (clientX - box.left) / box.width));
    return dayOfDecimalYear(clock!.index, T0 + f * (T1 - T0));
  };
  const grab = (e: PointerEvent<HTMLDivElement>) => {
    if (!clock || e.button !== 0) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    dragging.current = true;
    clock.hold(true);
    clock.set(dayAt(e.clientX));
  };
  const move = (e: PointerEvent<HTMLDivElement>) => dragging.current && clock?.set(dayAt(e.clientX));
  const release = () => {
    if (!dragging.current) return;
    dragging.current = false;
    clock?.hold(false);
  };
  const key = (e: KeyboardEvent<HTMLDivElement>) => {
    if (!clock) return;
    const step = { ArrowLeft: -27, ArrowRight: 27, ArrowDown: -27, ArrowUp: 27, PageDown: -365, PageUp: 365 }[e.key];
    const to = e.key === "Home" ? 0 : e.key === "End" ? clock.index.days - 1 : step !== undefined ? clock.day() + (e.shiftKey ? Math.sign(step) * 365 : step) : null;
    if (to === null) return;
    e.preventDefault();
    clock.set(to);
  };

  const span = data ? `, ${Math.floor(data.t[0])} to ${Math.floor(data.t[data.n - 1])}` : "";
  const date = clock && shown !== null ? fmtDate(dateOf(clock.index, shown)) : "";
  return (
    <>
      <div className="strip" onPointerDown={grab} onPointerMove={move} onPointerUp={release} onPointerCancel={release}>
        <span className="axis-note">
          FIRST OBSERVATIONS · CYCLES 12–23{span.toUpperCase().replace(", ", " · ").replace(" TO ", "–")} · {data ? data.n.toLocaleString("en-US") : "…"} GROUPS, ONE DOT EACH
          {year !== null && <> · <span style={{ color: "var(--gold)" }}>{year}</span></>}
        </span>
        <canvas
          ref={canvas}
          role="img"
          aria-label={`Butterfly diagram: latitude of each sunspot group at first observation, cycles 12 to 23${span}`}
          style={{ display: "block", width: "100%", height: 150 }}
        />
        {clock && (
          <div
            ref={line}
            className="strip-line"
            role="slider"
            tabIndex={0}
            aria-label="Date shown on the Sun"
            aria-valuemin={0}
            aria-valuemax={Math.round(clock.index.days - 1)}
            aria-valuenow={shown ?? 0}
            aria-valuetext={date}
            onKeyDown={key}
          >
            <span className="strip-date">{date}</span>
          </div>
        )}
      </div>
      {clock && <p className="strip-hint">Drag the white line to choose a date. The Sun above jumps to that day and keeps turning.</p>}
    </>
  );
}
