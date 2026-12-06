import { useEffect, useRef, useState } from "react";
import { useReducedMotion } from "motion/react";
import { asset } from "../data/load";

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
// `mark` points at the weeks the Sun above shows, once the sweep has passed them.
export function ButterflyStrip({ mark }: { mark?: { t: number; label: string } }) {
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
    const drawMark = () => {
      if (!mark) return;
      const mx = Math.round(x(mark.t)) + 0.5;
      ctx.strokeStyle = "rgba(241,233,218,0.85)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(mx, 4);
      ctx.lineTo(mx, h - 4);
      ctx.stroke();
      ctx.font = "10px 'IBM Plex Mono', monospace";
      ctx.fillStyle = "rgba(241,233,218,0.85)";
      // The full label on whichever side has room; on narrow screens, only the part before " · ".
      const fits = (s: string) => mx + 6 + ctx.measureText(s).width < w || mx - 6 - ctx.measureText(s).width > 0;
      const text = fits(mark.label) ? mark.label : mark.label.split(" · ")[0];
      const right = mx + 6 + ctx.measureText(text).width < w;
      ctx.textAlign = right ? "left" : "right";
      ctx.fillText(text, right ? mx + 6 : mx - 6, h - 8);
      ctx.textAlign = "left";
    };

    drawBase();
    if (reduce || swept.current) {
      drawRange(0, data.n);
      drawMark();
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
      else {
        swept.current = true;
        drawMark();
      }
    };
    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      if (drawn > 0) swept.current = true; // interrupted by a resize: do not restart the sweep
    };
  }, [data, reduce, width, mark]);

  const span = data ? `, ${Math.floor(data.t[0])} to ${Math.floor(data.t[data.n - 1])}` : "";
  return (
    <div className="strip" role="img" aria-label={`Butterfly diagram: latitude of each sunspot group at first observation, cycles 12 to 23${span}`}>
      <span className="axis-note">
        FIRST OBSERVATIONS · CYCLES 12–23{span.toUpperCase().replace(", ", " · ").replace(" TO ", "–")} · {data ? data.n.toLocaleString("en-US") : "…"} GROUPS, ONE DOT EACH
        {year !== null && <> · <span style={{ color: "var(--gold)" }}>{year}</span></>}
      </span>
      <canvas ref={canvas} style={{ display: "block", width: "100%", height: 150 }} />
    </div>
  );
}
