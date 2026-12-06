import type { CSSProperties, ReactNode } from "react";
import { motion, useReducedMotion } from "motion/react";
import { scaleLinear } from "d3-scale";
import { area, curveMonotoneX } from "d3-shape";
import { useJson } from "../data/load";
import { useWidth } from "./chartKit";

// Week 1's four ideas on one picture. Top: an illustrated Sun (ideas 1 and 2 are about places on it).
// Bottom: real first appearances from one wing on a timeline (ideas 3 and 4 are about counting in time).
// `focus` links each callout to its concept card: hovering either one highlights both.

export type Idea = 0 | 1 | 2 | 3;

interface Points {
  n: number;
  t: number[];
  lat: number[];
  cycle: number[];
}

export const IDEA_TITLES = ["An event, not a value", "One clock per wing", "Variance over mean", "A changing rate also inflates F"] as const;
export const IDEA_ACCENT = ["var(--gold)", "var(--north)", "var(--violet)", "var(--amber)"];
const ACCENT = IDEA_ACCENT;

const WING_CYCLE = 19; // the timeline's wing: the north wing of this cycle
const BIN_YEARS = 0.25;
const CURVE_BASE = 128; // baseline of the rate curve, in the timeline's px // rate curve: events per quarter year
const WINDOW_DAYS = 10; // the zoomed stretch: six windows of this width
const WINDOWS = 6;

// ---------- the Sun's geometry: orthographic, north pole tipped toward us by B0 ----------

const DEG = Math.PI / 180;
const B0 = 9 * DEG;
const project = (R: number, lat: number, lon: number) => {
  const p = lat * DEG;
  const l = lon * DEG;
  return {
    x: R * Math.cos(p) * Math.sin(l),
    y: -R * (Math.sin(p) * Math.cos(B0) - Math.cos(p) * Math.cos(l) * Math.sin(B0)),
    front: Math.sin(p) * Math.sin(B0) + Math.cos(p) * Math.cos(l) * Math.cos(B0) > 0,
  };
};
// A path along the visible part of a parallel (fixed latitude) or a meridian (fixed longitude).
const parallel = (R: number, lat: number, from = -90, to = 90) => {
  const pts: string[] = [];
  for (let l = from; l <= to; l += 2) {
    const q = project(R, lat, l);
    if (q.front) pts.push(`${pts.length ? "L" : "M"}${q.x.toFixed(1)} ${q.y.toFixed(1)}`);
  }
  return pts.join("");
};
const meridian = (R: number, lon: number) => {
  const pts: string[] = [];
  for (let p = -90; p <= 90; p += 2) {
    const q = project(R, p, lon);
    if (q.front) pts.push(`${pts.length ? "L" : "M"}${q.x.toFixed(1)} ${q.y.toFixed(1)}`);
  }
  return pts.join("");
};
// A band between two latitudes, as a closed shape over the visible hemisphere.
const band = (R: number, lo: number, hi: number) => {
  const a = parallel(R, hi, -89, 89);
  const b = parallel(R, lo, -89, 89).slice(1).split("L").reverse().join("L");
  return `${a}L${b}Z`;
};
// The tangent plane at (lat, lon), for drawing a spot foreshortened: x west, y south.
const tangent = (R: number, lat: number, lon: number) => {
  const p = lat * DEG;
  const l = lon * DEG;
  const q = project(R, lat, lon);
  const a = Math.cos(l);
  const b = -Math.sin(l) * Math.sin(B0);
  const c = Math.sin(p) * Math.sin(l);
  const d = Math.cos(p) * Math.cos(B0) + Math.sin(p) * Math.cos(l) * Math.sin(B0);
  return `matrix(${a} ${b} ${c} ${d} ${q.x} ${q.y})`;
};

// Illustrative groups (not data): mid-cycle wings, both hemispheres. The first is idea 1's group.
const GROUPS = [
  { lat: 21, lon: -64, size: 1.05 },
  { lat: 13, lon: -12, size: 1.3 },
  { lat: 18, lon: 26, size: 0.8 },
  { lat: 9, lon: 50, size: 0.65 },
  { lat: -16, lon: -34, size: 1.1 },
  { lat: -10, lon: 12, size: 0.9 },
  { lat: -23, lon: 47, size: 0.6 },
];

function Spot({ r }: { r: number }) {
  const ru = r * 0.42;
  return (
    <>
      <circle r={r} fill="url(#ideas-pen)" />
      {/* radial filaments: a dashed ring as wide as the penumbra */}
      <circle r={(r + ru) / 2} fill="none" stroke="#3d1405" strokeOpacity={0.45} strokeWidth={r - ru} strokeDasharray={`${(r * 0.09).toFixed(2)} ${(r * 0.13).toFixed(2)}`} />
      <circle r={ru} fill="url(#ideas-umb)" />
    </>
  );
}

function Group({ R, lat, lon, size }: { R: number; lat: number; lon: number; size: number }) {
  const s = (R / 190) * size;
  return (
    <g transform={tangent(R, lat, lon)}>
      <g transform={`rotate(${lat > 0 ? 8 : -8})`}>
        <Spot r={9 * s} />
        <g transform={`translate(${-20 * s} ${2 * s})`}>
          <Spot r={6 * s} />
        </g>
        <circle cx={-9 * s} cy={-3 * s} r={1.6 * s} fill="#2a0c03" />
        <circle cx={-12 * s} cy={4 * s} r={1.2 * s} fill="#2a0c03" />
        <circle cx={-5 * s} cy={5 * s} r={1.1 * s} fill="#2a0c03" />
      </g>
    </g>
  );
}

// ---------- a callout box ----------

function Box({ i, focus, setFocus, style, children }: { i: Idea; focus: Idea | null; setFocus: (i: Idea | null) => void; style?: CSSProperties; children: ReactNode }) {
  return (
    <div
      className={`idea-box${focus === i ? " on" : focus !== null ? " dim" : ""}`}
      style={{ ...style, borderColor: focus === i ? ACCENT[i] : undefined }}
      onMouseEnter={() => setFocus(i)}
      onMouseLeave={() => setFocus(null)}
    >
      <span className="idea-n" style={{ background: ACCENT[i] }}>{i + 1}</span>
      <b>{IDEA_TITLES[i]}</b>
      <p>{children}</p>
    </div>
  );
}

const fixed = (v: number, d: number) => v.toFixed(d);

export function IdeasFigure({ focus, setFocus }: { focus: Idea | null; setFocus: (i: Idea | null) => void }) {
  const reduce = useReducedMotion();
  const [box, W] = useWidth<HTMLDivElement>();
  const wide = W >= 760;
  const state = useJson<Points>(1, "butterfly.json");
  const dim = (i: Idea) => (focus !== null && focus !== i ? 0.25 : 1);
  const draw = reduce ? {} : { initial: { pathLength: 0 }, whileInView: { pathLength: 1 }, viewport: { once: true }, transition: { duration: 1.1, ease: "easeInOut" as const } };

  // ----- the Sun -----
  const BOXW = 250;
  const R = wide ? Math.min(190, (W - 2 * BOXW - 60) / 2) : Math.min(W / 2 - 34, 170);
  const SH = wide ? 2 * R + 110 : 2 * R + 70;
  const cx = W / 2;
  const cy = wide ? R + 60 : R + 36;
  const g1 = project(R, GROUPS[0].lat, GROUPS[0].lon);
  const n15 = project(R, 15, 18);
  const s15 = project(R, -15, 18);
  const rays = Array.from({ length: 140 }, (_, k) => {
    const a = (k / 140) * 2 * Math.PI;
    const len = R * (0.06 + 0.22 * Math.pow(Math.abs(Math.sin(k * 12.9898) * 43758.5453) % 1, 2));
    return `M${(Math.cos(a) * R * 1.0).toFixed(1)} ${(Math.sin(a) * R * 1.0).toFixed(1)}L${(Math.cos(a) * (R + len)).toFixed(1)} ${(Math.sin(a) * (R + len)).toFixed(1)}`;
  }).join("");
  const box1 = { left: 0, top: 24 };
  const box2 = { left: W - BOXW, top: 24 };
  const into = parallel(R, GROUPS[0].lat, -88, GROUPS[0].lon - 9);

  // ----- the timeline (real data) -----
  let timeline: ReactNode = <div className="ideas-tl-loading">Loading the event table…</div>;
  if (state.status === "ready") {
    const pts = state.metrics;
    const ts: number[] = [];
    for (let k = 0; k < pts.n; k++) if (pts.cycle[k] === WING_CYCLE && pts.lat[k] > 0) ts.push(pts.t[k]);
    ts.sort((a, b) => a - b);
    const t0 = Math.floor(ts[0] / BIN_YEARS) * BIN_YEARS;
    const t1 = Math.ceil(ts[ts.length - 1] / BIN_YEARS) * BIN_YEARS;
    const bins = Array.from({ length: Math.round((t1 - t0) / BIN_YEARS) }, () => 0);
    for (const t of ts) bins[Math.min(bins.length - 1, Math.floor((t - t0) / BIN_YEARS))]++;
    const peak = bins.indexOf(Math.max(...bins));

    // The zoomed stretch: WINDOWS windows of WINDOW_DAYS, starting at the busiest quarter.
    const z0 = t0 + peak * BIN_YEARS;
    const zLen = (WINDOWS * WINDOW_DAYS) / 365.25;
    const inZoom = ts.filter((t) => t >= z0 && t < z0 + zLen);
    const counts = Array.from({ length: WINDOWS }, (_, k) => inZoom.filter((t) => Math.floor(((t - z0) * 365.25) / WINDOW_DAYS) === k).length);
    const mean = counts.reduce((a, b) => a + b, 0) / WINDOWS;
    const variance = counts.reduce((a, b) => a + (b - mean) ** 2, 0) / (WINDOWS - 1);

    const left = wide ? BOXW + 30 : 0;
    const x = scaleLinear().domain([t0, t1]).range([left, W - 4]);
    const rate = scaleLinear().domain([0, Math.max(...bins)]).range([CURVE_BASE, 22]);
    const curve = area<number>()
      .x((_, k) => x(t0 + (k + 0.5) * BIN_YEARS))
      .y0(CURVE_BASE)
      .y1((c) => rate(c))
      .curve(curveMonotoneX)(bins)!;
    const TAPE = CURVE_BASE + 6; // top of the tape
    const TOP_H = wide ? 196 : 176; // the zoom starts here
    const zx = scaleLinear().domain([z0, z0 + zLen]).range([left, W - 4]);
    const maxStack = Math.max(1, ...[...inZoom.reduce((m, t) => m.set(Math.floor((t - z0) * 365.25), (m.get(Math.floor((t - z0) * 365.25)) ?? 0) + 1), new Map<number, number>()).values()]);
    const ZY = TOP_H + Math.max(34 + maxStack * 9, wide ? 118 : 60); // baseline of the beads; tall enough for callout 3 beside it
    // Stack events that share a day, so ties stay visible.
    const perDay = new Map<number, number>();
    const beads = inZoom.map((t) => {
      const day = Math.floor((t - z0) * 365.25);
      const k = perDay.get(day) ?? 0;
      perDay.set(day, k + 1);
      return { x: zx(z0 + (day + 0.5) / 365.25), y: ZY - 5 - k * 9 };
    });
    const H = ZY + (wide ? 52 : 88);
    const years = x.ticks(wide ? 8 : 4).filter((y) => x(y) > left + 16 && x(y) < W - 20);

    timeline = (
      <div className="ideas-tl" style={{ position: "relative" }}>
        <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Real first appearances in the north wing of cycle ${WING_CYCLE}: the rate rises and falls, and a zoomed stretch is cut into equal windows and counted.`}>
          {/* idea 4: the rate rises and falls */}
          <g opacity={dim(3)} style={{ transition: "opacity .25s" }}>
            <path d={curve} fill="var(--amber)" fillOpacity={0.22} stroke="var(--amber)" strokeWidth={1.5} />
            <text className="ideas-small" x={left + 4} y={12}>events per quarter year, north wing of cycle {WING_CYCLE}</text>
          </g>
          {/* the tape: one tick per event */}
          <g opacity={focus === 1 || focus === 0 ? 0.35 : 1} style={{ transition: "opacity .25s" }}>
            {ts.map((t, k) => (
              <line key={k} x1={x(t)} x2={x(t)} y1={TAPE} y2={TAPE + 16} stroke="var(--north)" strokeOpacity={0.35} />
            ))}
          </g>
          <g className="ideas-small">
            {years.map((y) => (
              <text key={y} x={x(y)} y={TAPE + 32} textAnchor="middle">{y}</text>
            ))}
          </g>
          {/* idea 3: zoom into one stretch and count in windows */}
          <g opacity={dim(2)} style={{ transition: "opacity .25s" }}>
            <rect x={x(z0) - 1} y={TAPE - 3} width={Math.max(4, x(z0 + zLen) - x(z0) + 2)} height={22} fill="none" stroke="var(--violet)" strokeWidth={1.5} />
            <path d={`M${x(z0)} ${TAPE + 19}L${left} ${TOP_H + 2}M${x(z0 + zLen)} ${TAPE + 19}L${W - 4} ${TOP_H + 2}`} stroke="var(--violet)" strokeOpacity={0.5} strokeDasharray="3 4" />
            {counts.map((c, k) => {
              const a = zx(z0 + (k * WINDOW_DAYS) / 365.25);
              const b = zx(z0 + ((k + 1) * WINDOW_DAYS) / 365.25);
              return (
                <g key={k}>
                  <rect x={a + 1} y={TOP_H + 4} width={b - a - 2} height={ZY - TOP_H + 2} rx={4} fill="var(--violet)" fillOpacity={k % 2 ? 0.05 : 0.1} />
                  <text x={(a + b) / 2} y={TOP_H + 20} textAnchor="middle" className="ideas-count">{c}</text>
                </g>
              );
            })}
            {beads.map((b, k) => (
              <circle key={k} cx={b.x} cy={b.y} r={3.4} fill="var(--north)" />
            ))}
            <line x1={left} x2={W - 4} y1={ZY + 2} y2={ZY + 2} stroke="var(--line)" />
            {(wide
              ? [
                  `${WINDOWS} windows of ${WINDOW_DAYS} days · counts ${counts.join(", ")} · mean ${fixed(mean, 2)} · variance ${fixed(variance, 2)} · F = ${fixed(variance / mean, 2)} in this stretch alone`,
                  "one dot per group; dots stacked on the same day are ties",
                ]
              : [
                  `${WINDOWS} windows of ${WINDOW_DAYS} days · counts ${counts.join(", ")}`,
                  `mean ${fixed(mean, 2)} · variance ${fixed(variance, 2)} · F = ${fixed(variance / mean, 2)}`,
                  "F for this stretch alone",
                  "one dot per group; stacked dots are ties",
                ]
            ).map((line, k) => (
              <text key={k} className="ideas-small" x={left} y={ZY + 22 + k * 18}>
                {line}
              </text>
            ))}
          </g>
        </svg>
        {wide && (
          <>
            <Box i={3} focus={focus} setFocus={setFocus} style={{ position: "absolute", left: 0, top: 0, width: BOXW }}>
              Across one wing the rate rises and falls by about ten times. A wide window covers quiet and busy stretches alike, so F grows even with no clustering.
            </Box>
            <Box i={2} focus={focus} setFocus={setFocus} style={{ position: "absolute", left: 0, top: TOP_H + 4, width: BOXW }}>
              Cut time into equal windows and count the events in each. F is the variance of the counts divided by their mean. A constant-rate Poisson process gives F ≈ 1.
            </Box>
          </>
        )}
      </div>
    );
  }

  return (
    <div className="ideas-fig" ref={box}>
      <div style={{ position: "relative" }}>
        <svg viewBox={`0 0 ${W} ${SH}`} role="img" aria-label="Illustrated Sun: a sunspot group first seen near the east edge, and the north and south wings with their 15 degree lines">
          <defs>
            <radialGradient id="ideas-limb" cx="0.42" cy="0.38" r="0.66">
              <stop offset="0" stopColor="#fff6dc" />
              <stop offset="0.35" stopColor="#ffd98a" />
              <stop offset="0.7" stopColor="#ff9f3d" />
              <stop offset="0.9" stopColor="#e2601c" />
              <stop offset="1" stopColor="#8f260a" />
            </radialGradient>
            <radialGradient id="ideas-glow" r="0.5">
              <stop offset="0.6" stopColor="#ff8a1f" stopOpacity="0.4" />
              <stop offset="1" stopColor="#e8452c" stopOpacity="0" />
            </radialGradient>
            <linearGradient id="ideas-ray" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2={R * 1.3} y2="0">
              <stop offset="0" stopColor="#ffc56b" />
              <stop offset="1" stopColor="#ffc56b" stopOpacity="0" />
            </linearGradient>
            <filter id="ideas-paint" x="-5%" y="-5%" width="110%" height="110%">
              <feTurbulence type="fractalNoise" baseFrequency="0.024" numOctaves="4" seed="19" />
              <feColorMatrix values="0 0 0 0 0.55  0 0 0 0 0.2  0 0 0 0 0.02  0 0 0 -1.1 0.9" />
              <feComposite in2="SourceGraphic" operator="in" />
            </filter>
            <filter id="ideas-blur">
              <feGaussianBlur stdDeviation="3" />
            </filter>
            <clipPath id="ideas-disk">
              <circle r={R} />
            </clipPath>
            <radialGradient id="ideas-pen">
              <stop offset="0.4" stopColor="#4a1906" />
              <stop offset="0.85" stopColor="#8a3c12" />
              <stop offset="1" stopColor="#b3561f" stopOpacity="0.7" />
            </radialGradient>
            <radialGradient id="ideas-umb">
              <stop offset="0" stopColor="#050100" />
              <stop offset="1" stopColor="#2a0c03" />
            </radialGradient>
            <marker id="ideas-arrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
              <path d="M0 0L10 5L0 10Z" fill="#fff2d6" />
            </marker>
          </defs>

          <g transform={`translate(${cx} ${cy})`}>
            {/* corona: soft glow and fine rays */}
            <circle r={R * 1.45} fill="url(#ideas-glow)" />
            <path d={rays} stroke="#ffc56b" strokeOpacity={0.28} strokeWidth={1} filter="url(#ideas-blur)" />
            <path d={rays} stroke="#ffe1a8" strokeOpacity={0.16} strokeWidth={0.6} />
            {/* the disk, painted */}
            <circle r={R} fill="url(#ideas-limb)" />
            <circle r={R} fill="#000" filter="url(#ideas-paint)" opacity={0.55} />

            <g clipPath="url(#ideas-disk)">
              {/* a globe grid, tipped so the north pole leans toward us */}
              <g stroke="#fff2d6" strokeOpacity={0.16} fill="none" strokeWidth={0.8}>
                {[-60, -45, -30, 30, 45, 60].map((l) => (
                  <path key={l} d={parallel(R, l)} />
                ))}
                {[-60, -30, 0, 30, 60].map((l) => (
                  <path key={l} d={meridian(R, l)} />
                ))}
              </g>
              {/* idea 2: the two wings, and the 15° line each one's clock starts from */}
              <g opacity={focus === null || focus === 1 ? 1 : 0.35} style={{ transition: "opacity .25s" }}>
                <path d={band(R, 5, 35)} fill="var(--north)" fillOpacity={focus === 1 ? 0.3 : 0.07} style={{ transition: "fill-opacity .25s" }} />
                <path d={band(R, -35, -5)} fill="var(--south)" fillOpacity={focus === 1 ? 0.3 : 0.07} style={{ transition: "fill-opacity .25s" }} />
                <path d={parallel(R, 15)} stroke="var(--north)" strokeWidth={1.8} strokeDasharray="7 5" fill="none" />
                <path d={parallel(R, -15)} stroke="var(--south)" strokeWidth={1.8} strokeDasharray="7 5" fill="none" />
                <path d={parallel(R, 0)} stroke="#fff2d6" strokeOpacity={0.45} strokeWidth={1} fill="none" />
              </g>
              {GROUPS.map((g, k) => (
                <g key={k} opacity={k === 0 ? dim(0) : focus === 0 ? 0.45 : 1} style={{ transition: "opacity .25s" }}>
                  <Group R={R} {...g} />
                </g>
              ))}
            </g>
            <circle r={R} fill="none" stroke="#ffd9a0" strokeOpacity={0.4} />

            {/* idea 1: the group rotates into view and is logged on its first day */}
            <g opacity={dim(0)} style={{ transition: "opacity .25s" }}>
              <motion.path d={into} stroke="#fff2d6" strokeWidth={1.4} strokeDasharray="2 4" fill="none" markerEnd="url(#ideas-arrow)" {...draw} />
              <circle cx={g1.x} cy={g1.y} r={R * 0.13} fill="none" stroke="var(--gold)" strokeWidth={1.6} />
            </g>
            {/* rotation */}
            <g opacity={focus === null || focus === 0 ? 0.85 : 0.3} style={{ transition: "opacity .25s" }}>
              <motion.path d={parallel(R * 1.0, -48, -38, 38)} stroke="#fff2d6" strokeWidth={1.4} fill="none" markerEnd="url(#ideas-arrow)" {...draw} />
              <text className="ideas-on-sun" x={0} y={project(R, -48, 0).y + 18} textAnchor="middle">the Sun turns this way</text>
            </g>
            <g className="ideas-on-sun">
              <text x={project(R, 15, 70).x + 6} y={project(R, 15, 70).y - 6} style={{ fill: "var(--north)" }}>15°N</text>
              <text x={project(R, -15, 70).x + 6} y={project(R, -15, 70).y + 16} style={{ fill: "var(--south)" }}>15°S</text>
            </g>
            {!wide && (
              <g className="ideas-marker">
                <circle cx={g1.x - R * 0.17} cy={g1.y - R * 0.17} r={11} fill="var(--gold)" />
                <text x={g1.x - R * 0.17} y={g1.y - R * 0.17 + 4} textAnchor="middle">1</text>
                <circle cx={n15.x + 26} cy={n15.y - 20} r={11} fill="var(--north)" />
                <text x={n15.x + 26} y={n15.y - 16} textAnchor="middle">2</text>
              </g>
            )}
          </g>

          {/* leader lines from the callouts */}
          {wide && (
            <g fill="none" strokeWidth={1.2}>
              <path d={`M${box1.left + BOXW} ${box1.top + 22}L${BOXW + 30} ${box1.top + 22}L${cx + g1.x - R * 0.13} ${cy + g1.y}`} stroke="var(--gold)" opacity={dim(0)} />
              <path d={`M${box2.left} ${box2.top + 22}L${box2.left - 30} ${box2.top + 22}L${cx + n15.x} ${cy + n15.y}`} stroke="var(--north)" opacity={dim(1)} />
              <path d={`M${box2.left} ${box2.top + 22}L${box2.left - 30} ${box2.top + 22}L${cx + s15.x} ${cy + s15.y}`} stroke="var(--south)" opacity={dim(1)} />
              <circle cx={cx + n15.x} cy={cy + n15.y} r={3.5} fill="var(--north)" opacity={dim(1)} />
              <circle cx={cx + s15.x} cy={cy + s15.y} r={3.5} fill="var(--south)" opacity={dim(1)} />
            </g>
          )}
        </svg>
        <Box i={0} focus={focus} setFocus={setFocus} style={wide ? { position: "absolute", width: BOXW, ...box1 } : undefined}>
          A group is seen on many days as the Sun turns. We keep only the first of those days: that date is the group's event time. Most groups are first seen on the east half of the disk, often just after they turn into view. So the event time comes after the group really appeared.
        </Box>
        <Box i={1} focus={focus} setFocus={setFocus} style={wide ? { position: "absolute", width: BOXW, ...box2 } : undefined}>
          The north and south bands are separate units. Each wing&apos;s clock s starts when that wing crosses 15°.
        </Box>
      </div>
      <div className="ideas-gap" aria-hidden="true" />

      {timeline}
      {state.status === "ready" && !wide && (
        <>
          <Box i={3} focus={focus} setFocus={setFocus}>
            Across one wing the rate rises and falls by about ten times. A wide window covers quiet and busy stretches alike, so F grows even with no clustering.
          </Box>
          <Box i={2} focus={focus} setFocus={setFocus}>
            Cut time into equal windows and count the events in each. F is the variance of the counts divided by their mean. A constant-rate Poisson process gives F ≈ 1.
          </Box>
        </>
      )}
      <p className="ideas-caption">Real data: every first appearance in the north wing of cycle {WING_CYCLE}, from the Week 1 event table.</p>
    </div>
  );
}
