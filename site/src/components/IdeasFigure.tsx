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

export const IDEA_TITLES = ["An event, not a value", "One clock per wing", "A changing rate also inflates F", "Variance over mean"] as const;
export const IDEA_ACCENT = ["var(--gold)", "var(--north)", "var(--amber)", "var(--violet)"];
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
  const R = wide ? Math.min(190, (W - 2 * BOXW - 60) / 2) : Math.min(W / 2 - 60, 170);
  const cx = wide ? W / 2 : W / 2 - 34; // on phones, shift left to leave room for the labels on the right
  const cy = wide ? R + 60 : R + 40;
  const SH = cy + R + 72; // the rotation row sits below the disk
  const g1 = project(R, GROUPS[0].lat, GROUPS[0].lon);
  const n15 = project(R, 15, -8);
  const s15 = project(R, -15, -8);
  const rays = Array.from({ length: 140 }, (_, k) => {
    const a = (k / 140) * 2 * Math.PI;
    const len = R * (0.06 + 0.22 * Math.pow(Math.abs(Math.sin(k * 12.9898) * 43758.5453) % 1, 2));
    return `M${(Math.cos(a) * R * 1.0).toFixed(1)} ${(Math.sin(a) * R * 1.0).toFixed(1)}L${(Math.cos(a) * (R + len)).toFixed(1)} ${(Math.sin(a) * (R + len)).toFixed(1)}`;
  }).join("");
  const box1 = { left: 0, top: 24 };
  const box2 = { left: W - BOXW, top: 24 };
  const into = parallel(R, GROUPS[0].lat, -88, GROUPS[0].lon - 9);

  // ----- the timelines (real data) -----
  const PW = wide ? W - BOXW - 30 : W; // plot width beside the callout
  let rateSection: ReactNode = <div className="ideas-tl-loading">Loading the event table…</div>;
  let windowSection: ReactNode = null;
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

    // The enlarged stretch: WINDOWS windows of WINDOW_DAYS, starting at the busiest quarter.
    const z0 = t0 + peak * BIN_YEARS;
    const zLen = (WINDOWS * WINDOW_DAYS) / 365.25;
    const inZoom = ts.filter((t) => t >= z0 && t < z0 + zLen);
    const dayOf = (t: number) => Math.floor((t - z0) * 365.25);
    const counts = Array.from({ length: WINDOWS }, (_, k) => inZoom.filter((t) => Math.floor(dayOf(t) / WINDOW_DAYS) === k).length);
    const mean = counts.reduce((a, b) => a + b, 0) / WINDOWS;
    const variance = counts.reduce((a, b) => a + (b - mean) ** 2, 0) / (WINDOWS - 1);
    const start = dateOfYear(z0);

    // Rate plot (idea 3).
    const L = 44;
    const x = scaleLinear().domain([t0, t1]).range([L, PW - 6]);
    const rate = scaleLinear().domain([0, Math.max(...bins)]).range([CURVE_BASE, 16]).nice();
    const curve = area<number>()
      .x((_, k) => x(t0 + (k + 0.5) * BIN_YEARS))
      .y0(CURVE_BASE)
      .y1((c) => rate(c))
      .curve(curveMonotoneX)(bins)!;
    const TAPE = CURVE_BASE + 10;
    const RH = TAPE + 56;
    const years = x.ticks(wide ? 8 : 4).filter((y) => x(y) > L + 12 && x(y) < PW - 20);

    rateSection = (
      <div className="ideas-plot">
        <svg viewBox={`0 0 ${PW} ${RH}`} role="img" aria-label={`Groups first seen per quarter year in the north wing of cycle ${WING_CYCLE}, rising and falling, with one line per group underneath`}>
          <g opacity={dim(2)} style={{ transition: "opacity .25s" }}>
            <g className="ideas-grid">
              {rate.ticks(3).map((v) => (
                <line key={v} x1={L} x2={PW - 6} y1={rate(v)} y2={rate(v)} />
              ))}
            </g>
            <g className="ideas-small">
              {rate.ticks(3).map((v) => (
                <text key={v} x={L - 6} y={rate(v) + 4} textAnchor="end">{v}</text>
              ))}
              <text transform={`translate(11 ${(CURVE_BASE + 16) / 2}) rotate(-90)`} textAnchor="middle">groups</text>
            </g>
            <path d={curve} fill="var(--amber)" fillOpacity={0.22} stroke="var(--amber)" strokeWidth={1.5} />
          </g>
          <g opacity={focus === 0 || focus === 1 ? 0.35 : 1} style={{ transition: "opacity .25s" }}>
            {ts.map((t, k) => (
              <line key={k} x1={x(t)} x2={x(t)} y1={TAPE} y2={TAPE + 16} stroke="var(--north)" strokeOpacity={0.35} />
            ))}
          </g>
          <g opacity={dim(3)} style={{ transition: "opacity .25s" }}>
            <rect x={x(z0) - 1} y={TAPE - 3} width={Math.max(4, x(z0 + zLen) - x(z0) + 2)} height={22} fill="none" stroke="var(--violet)" strokeWidth={1.5} />
          </g>
          <g className="ideas-small">
            {years.map((y) => (
              <text key={y} x={x(y)} y={TAPE + 34} textAnchor="middle">{y}</text>
            ))}
            <text x={PW - 6} y={TAPE + 52} textAnchor="end">year →</text>
          </g>
        </svg>
        <ul className="ideas-legend">
          <li><i className="k-area" />Orange curve: how many groups were first seen in each quarter year.</li>
          <li><i className="k-tick" />Each thin line under the curve is one group, on the day it was first seen. Where lines crowd together, many groups appeared.</li>
          <li><i className="k-bracket" />Purple box: the {WINDOWS * WINDOW_DAYS} days enlarged in diagram 4.</li>
        </ul>
      </div>
    );

    // Window plot (idea 4).
    const zx = scaleLinear().domain([0, WINDOWS * WINDOW_DAYS]).range([L, PW - 6]);
    const perDay = new Map<number, number>();
    const stacks = inZoom.map((t) => {
      const day = dayOf(t);
      const k = perDay.get(day) ?? 0;
      perDay.set(day, k + 1);
      return { day, k };
    });
    const maxStack = Math.max(3, ...perDay.values());
    const dotR = Math.min(3.6, (zx(1) - zx(0)) * 0.42); // neighbouring days must not touch
    const ZY = 66 + maxStack * 10; // baseline of the dots
    const WH = ZY + 44;
    windowSection = (
      <div className="ideas-plot">
        <svg viewBox={`0 0 ${PW} ${WH}`} role="img" aria-label={`${WINDOWS} windows of ${WINDOW_DAYS} days starting ${fmtDay(start)}, with ${counts.join(", ")} groups`}>
          <g opacity={dim(3)} style={{ transition: "opacity .25s" }}>
            {counts.map((c, k) => {
              const a = zx(k * WINDOW_DAYS);
              const b = zx((k + 1) * WINDOW_DAYS);
              return (
                <g key={k}>
                  <rect x={a + 1} y={4} width={b - a - 2} height={ZY - 2} rx={4} fill="var(--violet)" fillOpacity={k % 2 ? 0.06 : 0.12} />
                  <text x={(a + b) / 2} y={26} textAnchor="middle" className="ideas-count">{c}</text>
                  <text x={(a + b) / 2} y={40} textAnchor="middle" className="ideas-small">groups</text>
                </g>
              );
            })}
            {stacks.map((d, k) => (
              <circle key={k} cx={zx(d.day + 0.5)} cy={ZY - 6 - d.k * 10} r={dotR} fill="var(--north)" />
            ))}
            <line x1={L} x2={PW - 6} y1={ZY + 2} y2={ZY + 2} stroke="var(--line)" />
          </g>
          <g className="ideas-small">
            {Array.from({ length: WINDOWS + 1 }, (_, k) => (
              <text key={k} x={zx(k * WINDOW_DAYS)} y={ZY + 18} textAnchor={k === 0 ? "start" : k === WINDOWS ? "end" : "middle"}>{k * WINDOW_DAYS}</text>
            ))}
            <text x={PW - 6} y={ZY + 36} textAnchor="end">days after {fmtDay(start)} →</text>
          </g>
        </svg>
        <ul className="ideas-legend">
          <li><i className="k-dot" />Each dot is one sunspot group, placed on the day it was first seen. Dots stacked in one column were first seen on the same day.</li>
          <li><i className="k-band" />Each shaded column is one window of {WINDOW_DAYS} days. The number at the top counts the groups inside it.</li>
          <li>
            These {WINDOWS} windows: counts {counts.join(", ")}; mean {fixed(mean, 2)}; variance {fixed(variance, 2)}; so F = {fixed(variance, 2)} ÷ {fixed(mean, 2)} = {fixed(variance / mean, 2)}. That is F for this short stretch only.
          </li>
        </ul>
      </div>
    );
  }

  const row = { display: "grid", gridTemplateColumns: wide ? `${BOXW}px 1fr` : "1fr", gap: wide ? 30 : 12, alignItems: "start" } as const;
  const title = (ns: Idea[], text: string) => (
    <h4 className="ideas-title">
      {ns.map((n) => (
        <span key={n} className="idea-n" style={{ background: ACCENT[n] }}>{n + 1}</span>
      ))}
      {text}
    </h4>
  );

  return (
    <div className="ideas-fig" ref={box}>
      {title([0, 1], "On the Sun: what one event is, and the two wings")}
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
            {/* rotation, below the disk: east is on the left, west on the right */}
            <g opacity={focus === null || focus === 0 ? 1 : 0.4} style={{ transition: "opacity .25s" }}>
              <path d={`M${-R * 0.28} ${R + 30}L${R * 0.28} ${R + 30}`} stroke="#fff2d6" strokeWidth={1.5} fill="none" markerEnd="url(#ideas-arrow)" />
              <text className="ideas-on-sun" x={-R * 0.28 - 10} y={R + 34} textAnchor="end">east edge</text>
              <text className="ideas-on-sun" x={R * 0.28 + 12} y={R + 34}>west edge</text>
              <text className="ideas-on-sun" x={0} y={R + 54} textAnchor="middle">the Sun turns this way</text>
            </g>
            {/* labels outside the disk, at the limb */}
            <g className="ideas-on-sun" opacity={focus === null || focus === 1 ? 1 : 0.4} style={{ transition: "opacity .25s" }}>
              {[
                { lat: 27, text: "north wing", fill: "var(--north)" },
                { lat: 15, text: "15°N", fill: "var(--north)" },
                { lat: 0, text: "equator", fill: "#fff2d6" },
                { lat: -15, text: "15°S", fill: "var(--south)" },
                { lat: -27, text: "south wing", fill: "var(--south)" },
              ].map((l) => (
                <text key={l.text} x={R * Math.cos(l.lat * DEG) + 10} y={-R * Math.sin(l.lat * DEG) * Math.cos(B0) + 4} style={{ fill: l.fill }}>
                  {l.text}
                </text>
              ))}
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
          A group is seen on many days as the Sun turns. We keep only the first of those days: that date is the group&apos;s event time. Most groups are first seen on the east half of the disk, often just after they turn into view. So the event time comes after the group really appeared.
        </Box>
        <Box i={1} focus={focus} setFocus={setFocus} style={wide ? { position: "absolute", width: BOXW, ...box2 } : undefined}>
          The north and south bands on the Sun are the two wings. They are separate units. Each wing&apos;s clock s starts when that wing crosses 15°.
        </Box>
      </div>

      <div className="ideas-sec">
        {title([2], `The rate rises and falls across one wing (north wing of cycle ${WING_CYCLE}, real data)`)}
        <div style={row}>
          <div style={{ order: wide ? 0 : 1 }}>
            <Box i={2} focus={focus} setFocus={setFocus}>
              A wing is one half of a solar cycle: the north or the south band on the Sun above. Here it is the north wing of cycle {WING_CYCLE}. Its rate of new groups rises and falls by about ten times. A wide window can span quiet and busy stretches, so its counts vary a lot and F grows. That happens even without clustering. Clustering means groups bunch together in time more than this slow rise and fall explains, for example when one group makes the next more likely.
            </Box>
          </div>
          {rateSection}
        </div>
      </div>

      {windowSection && (
        <div className="ideas-sec">
          {title([3], `Counting groups in equal windows (the ${WINDOWS * WINDOW_DAYS} days in the purple box)`)}
          <div style={row}>
            <div style={{ order: wide ? 0 : 1 }}>
              <Box i={3} focus={focus} setFocus={setFocus}>
                Cut time into equal windows and count the groups in each. F is the variance of those counts divided by their mean. A constant-rate Poisson process gives F ≈ 1.
              </Box>
            </div>
            {windowSection}
          </div>
        </div>
      )}
      <p className="ideas-caption">Diagrams 3 and 4 use real data: every first appearance in the north wing of cycle {WING_CYCLE}, from the Week 1 event table. Diagrams 1 and 2 are an illustration.</p>
    </div>
  );
}

// A decimal year as a calendar day, e.g. "16 Jan 1959".
function dateOfYear(t: number) {
  const y = Math.floor(t);
  return new Date(Date.UTC(y, 0, 1) + (t - y) * (Date.UTC(y + 1, 0, 1) - Date.UTC(y, 0, 1)));
}
const fmtDay = (d: Date) => d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
