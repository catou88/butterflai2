import { useEffect, useMemo, useRef, useState } from "react";
import { motion, useReducedMotion } from "motion/react";
import { asset } from "../data/load";

// The Sun as the catalog records it: four real weeks (scripts/extract.py, sun_window), every group at its
// measured latitude, central-meridian distance and area, drawn in orthographic projection so groups
// foreshorten toward the limb. Spot sizes are to scale. Each group's internal layout (a leading and a
// following spot, pores between, tilted by Joy's law) is illustrative: the catalog gives one position and
// one area per group. Longitude is used here only to draw; the program's models do not use it.

const R = 200;
const DEG = Math.PI / 180;
const SYNODIC = 360 / 27.2753; // degrees of CMD per day, for the half day before and after a group's record
const MS_PER_DAY = 1100;
const FADE_DAYS = 0.5;
const PX2_PER_MSH = 1e-6 * 2 * Math.PI * R * R; // one millionth of a solar hemisphere, in px² at disk centre

type Obs = [day: number, lat: number, cmd: number, area: number];
interface Group {
  id: string;
  cycle: number | null;
  obs: Obs[];
}
export interface SunWindow {
  start: string; // ISO date, UTC midnight
  days: number;
  groups: Group[];
}

export function useSunWindow() {
  const [data, setData] = useState<SunWindow | null>(null);
  useEffect(() => {
    let live = true;
    fetch(asset(1, "sun.json"))
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(`HTTP ${r.status}`))))
      .then((d: SunWindow) => live && setData(d))
      .catch(() => {});
    return () => {
      live = false;
    };
  }, []);
  return data;
}

export const windowDate = (w: SunWindow, day: number) => new Date(Date.parse(`${w.start}T00:00:00Z`) + Math.floor(day) * 86_400_000);
export const fmtDate = (d: Date, year = true) =>
  d.toLocaleDateString("en-GB", { day: "numeric", month: "short", ...(year ? { year: "numeric" } : {}), timeZone: "UTC" });

// ---------- spot shapes (unit penumbra radius), generated once from a fixed seed ----------

function prng(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const hash = (s: string) => [...s].reduce((h, c) => Math.imul(h ^ c.charCodeAt(0), 16777619), 2166136261) >>> 0;

// An irregular closed outline: a circle with a few low harmonics.
function outline(rand: () => number, base: number, wobble: number) {
  const harmonics = [2, 3, 4, 5, 7].map((k) => ({ k, a: (wobble * (rand() * 0.8 + 0.2)) / k, p: rand() * 2 * Math.PI }));
  return (theta: number) => base * (1 + harmonics.reduce((s, h) => s + h.a * Math.cos(h.k * theta + h.p), 0));
}
const ring = (r: (t: number) => number, n = 72) =>
  Array.from({ length: n }, (_, i) => {
    const t = (2 * Math.PI * i) / n;
    return `${i ? "L" : "M"}${(r(t) * Math.cos(t)).toFixed(3)} ${(r(t) * Math.sin(t)).toFixed(3)}`;
  }).join("") + "Z";

const VARIANTS = [
  { wobble: 0.1, umbra: 0.42 }, // round leader
  { wobble: 0.22, umbra: 0.38 },
  { wobble: 0.34, umbra: 0.33 }, // ragged follower
].map(({ wobble, umbra }, v) => {
  const rand = prng(1957 + v * 101);
  const pen = outline(rand, 1, wobble);
  const umb = outline(rand, umbra, wobble * 1.4);
  // Penumbral filaments: radial strokes from the umbra's edge to the penumbra's.
  const light: string[] = [];
  const dark: string[] = [];
  for (let i = 0; i < 56; i++) {
    const t = (2 * Math.PI * (i + rand() * 0.6)) / 56;
    const r0 = umb(t) * (0.92 + rand() * 0.1);
    const r1 = pen(t) * (0.78 + rand() * 0.2);
    const bend = (rand() - 0.5) * 0.08;
    const seg = `M${(r0 * Math.cos(t)).toFixed(3)} ${(r0 * Math.sin(t)).toFixed(3)}L${(r1 * Math.cos(t + bend)).toFixed(3)} ${(r1 * Math.sin(t + bend)).toFixed(3)}`;
    (i % 2 ? dark : light).push(seg);
  }
  return { penumbra: ring(pen), umbra: ring(umb), light: light.join(""), dark: dark.join("") };
});

// ---------- one group's layout, in its own tangent plane (x west, y south; px at disk centre) ----------

interface Piece {
  x: number;
  y: number;
  share: number; // of the group's area
  href: string;
  rot: number;
}

function layout(g: Group): { pieces: Piece[]; extent: number } {
  const rand = prng(hash(g.id));
  const aMax = Math.max(...g.obs.map((o) => o[3]));
  const lat = g.obs[0][1];
  const sep = (2.5 + 0.28 * Math.sqrt(aMax)) * DEG * R; // leader–follower distance grows with group size
  const tilt = 0.5 * Math.abs(lat) * DEG; // Joy's law: the leader sits nearer the equator
  const dir = { x: Math.cos(tilt), y: Math.sign(lat) * Math.sin(tilt) };
  const at = (f: number, jitter: number) => ({ x: dir.x * sep * f + (rand() - 0.5) * jitter, y: dir.y * sep * f + (rand() - 0.5) * jitter });
  const spin = () => rand() * 360;
  const pieces: Piece[] = [];
  const pores = (n: number, share: number, from: number, to: number) => {
    for (let i = 0; i < n; i++) pieces.push({ ...at(from + (to - from) * rand(), sep * 0.35), share: share / n, href: "#sun-pore", rot: 0 });
  };

  if (aMax < 20) {
    pores(1 + Math.floor(rand() * 3), 1, -0.2, 0.2);
  } else if (aMax < 60) {
    pieces.push({ ...at(0.25, 0), share: 0.7, href: "#sun-spot-1", rot: spin() });
    pores(2 + Math.floor(rand() * 2), 0.3, -0.6, 0.1);
  } else {
    pieces.push({ ...at(0.32, 0), share: 0.55, href: "#sun-spot-0", rot: spin() });
    if (aMax >= 300) {
      pieces.push({ ...at(-0.55, sep * 0.15), share: 0.18, href: "#sun-spot-2", rot: spin() });
      pieces.push({ ...at(-0.75, sep * 0.2), share: 0.12, href: "#sun-spot-1", rot: spin() });
    } else {
      pieces.push({ ...at(-0.6, sep * 0.1), share: 0.3, href: "#sun-spot-2", rot: spin() });
    }
    pores(3 + Math.floor(rand() * 3), 0.15, -0.5, 0.2);
  }
  // Centre the group on its area-weighted position: that is what the catalog measures.
  const cx = pieces.reduce((s, p) => s + p.x * p.share, 0);
  const cy = pieces.reduce((s, p) => s + p.y * p.share, 0);
  for (const p of pieces) {
    p.x -= cx;
    p.y -= cy;
  }
  const rMax = Math.sqrt((aMax * PX2_PER_MSH) / Math.PI);
  return { pieces, extent: Math.max(...pieces.map((p) => Math.hypot(p.x, p.y))) + rMax };
}

// Where a group is on day `t` (fractional), or null if the catalog has no record of it then.
function stateAt(g: Group, t: number) {
  const first = g.obs[0];
  const last = g.obs[g.obs.length - 1];
  if (t < first[0] - FADE_DAYS || t > last[0] + FADE_DAYS) return null;
  if (t <= first[0]) return { lat: first[1], cmd: first[2] - SYNODIC * (first[0] - t), area: first[3], fade: 1 - (first[0] - t) / FADE_DAYS };
  if (t >= last[0]) return { lat: last[1], cmd: last[2] + SYNODIC * (t - last[0]), area: last[3], fade: 1 - (t - last[0]) / FADE_DAYS };
  let i = 0;
  while (g.obs[i + 1][0] < t) i++;
  const [d0, lat0, cmd0, a0] = g.obs[i];
  const [d1, lat1, cmd1, a1] = g.obs[i + 1];
  const f = (t - d0) / (d1 - d0);
  return { lat: lat0 + (lat1 - lat0) * f, cmd: cmd0 + (cmd1 - cmd0) * f, area: a0 + (a1 - a0) * f, fade: 1 };
}

export function SunDisk({ data }: { data: SunWindow | null }) {
  const reduce = useReducedMotion();
  const svg = useRef<SVGSVGElement>(null);
  const groupEls = useRef<(SVGGElement | null)[]>([]);
  const faculaEls = useRef<(SVGEllipseElement | null)[]>([]);
  const pieceEls = useRef<(SVGUseElement | null)[][]>([]);
  const [day, setDay] = useState(0);

  const groups = useMemo(() => (data ? data.groups.map((g) => ({ g, ...layout(g) })) : []), [data]);
  const onDisk = useMemo(() => (data ? data.groups.filter((g) => g.obs.some((o) => o[0] >= 0 && o[0] < data.days)).length : 0), [data]);

  useEffect(() => {
    if (!data || !svg.current) return;
    const el = svg.current;
    const draw = (t: number) => {
      const envelope = Math.max(0, Math.min(1, t / FADE_DAYS, (data.days - t) / FADE_DAYS));
      groups.forEach(({ g, pieces, extent }, i) => {
        const node = groupEls.current[i];
        if (!node) return;
        const s = stateAt(g, t);
        const lat = s ? s.lat * DEG : 0;
        const cmd = s ? s.cmd * DEG : 0;
        const mu = Math.cos(lat) * Math.cos(cmd); // cosine of the angle from disk centre
        if (!s || mu <= 0.02) {
          node.setAttribute("display", "none");
          return;
        }
        node.removeAttribute("display");
        // Orthographic projection of the group's tangent plane: west → (cos L, 0), south → (sin φ sin L, cos φ).
        const x = R * Math.cos(lat) * Math.sin(cmd);
        const y = -R * Math.sin(lat);
        node.setAttribute("transform", `matrix(${Math.cos(cmd)} 0 ${Math.sin(lat) * Math.sin(cmd)} ${Math.cos(lat)} ${x} ${y})`);
        node.setAttribute("opacity", String(s.fade * envelope));
        // Faculae: bright plage around a group, visible only toward the limb.
        faculaEls.current[i]?.setAttribute("opacity", String(0.85 * Math.pow(1 - mu, 1.4) * Math.min(1, 0.35 + s.area / 300)));
        faculaEls.current[i]?.setAttribute("rx", String(extent * 1.5));
        faculaEls.current[i]?.setAttribute("ry", String(extent * 1.2));
        pieces.forEach((p, j) => {
          const r = Math.sqrt((p.share * s.area * PX2_PER_MSH) / Math.PI);
          pieceEls.current[i]?.[j]?.setAttribute("transform", `translate(${p.x} ${p.y}) rotate(${p.rot}) scale(${Math.max(r, 0.35)})`);
        });
      });
    };

    if (reduce) {
      const t = data.days / 2;
      draw(t);
      setDay(Math.floor(t));
      return;
    }
    let raf = 0;
    let visible = true;
    let shown = -1;
    const io = new IntersectionObserver(([e]) => (visible = e.isIntersecting));
    io.observe(el);
    const t0 = performance.now();
    const tick = (now: number) => {
      if (visible) {
        const t = ((now - t0) / MS_PER_DAY) % data.days;
        draw(t);
        if (Math.floor(t) !== shown) setDay((shown = Math.floor(t)));
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      io.disconnect();
    };
  }, [data, groups, reduce]);

  const first = data ? windowDate(data, 0) : null;
  const last = data ? windowDate(data, data.days - 1) : null;
  const label = data
    ? `The Sun from ${fmtDate(first!)} to ${fmtDate(last!)}, as the sunspot catalog records it: ${onDisk} groups, each at its measured latitude, position on the disk and area`
    : "Illustration of the Sun";

  return (
    <svg ref={svg} viewBox="-260 -260 520 520" role="img" aria-label={label}>
      <defs>
        <radialGradient id="corona" r="0.5">
          <stop offset="0.72" stopColor="#ff8a1f" stopOpacity="0.35" />
          <stop offset="0.82" stopColor="#e8452c" stopOpacity="0.12" />
          <stop offset="1" stopColor="#e8452c" stopOpacity="0" />
        </radialGradient>
        <radialGradient id="limb" cx="0.45" cy="0.42" r="0.6">
          <stop offset="0" stopColor="#fff3cf" />
          <stop offset="0.45" stopColor="#ffc56b" />
          <stop offset="0.78" stopColor="#f2781c" />
          <stop offset="1" stopColor="#9c2a07" />
        </radialGradient>
        <filter id="granules" x="-10%" y="-10%" width="120%" height="120%">
          <feTurbulence type="fractalNoise" baseFrequency="0.055" numOctaves="2" seed="7" />
          <feColorMatrix values="0 0 0 0 0.45  0 0 0 0 0.15  0 0 0 0 0  0 0 0 0.35 0" />
          <feComposite in2="SourceGraphic" operator="in" />
        </filter>
        <filter id="sun-soft" x="-5%" y="-5%" width="110%" height="110%">
          <feGaussianBlur stdDeviation="0.3" />
        </filter>
        <clipPath id="disk">
          <circle r={R} />
        </clipPath>
        <radialGradient id="sun-pen">
          <stop offset="0.35" stopColor="#4f1c07" />
          <stop offset="0.8" stopColor="#7e3512" />
          <stop offset="1" stopColor="#a24d1c" stopOpacity="0.85" />
        </radialGradient>
        <radialGradient id="sun-umb">
          <stop offset="0" stopColor="#060100" />
          <stop offset="1" stopColor="#2b0d04" />
        </radialGradient>
        <radialGradient id="sun-pore-g">
          <stop offset="0" stopColor="#1e0802" />
          <stop offset="0.7" stopColor="#4a1a06" stopOpacity="0.9" />
          <stop offset="1" stopColor="#7e3512" stopOpacity="0" />
        </radialGradient>
        <radialGradient id="sun-fac">
          <stop offset="0" stopColor="#fff6dc" stopOpacity="0.9" />
          <stop offset="1" stopColor="#fff6dc" stopOpacity="0" />
        </radialGradient>
        {VARIANTS.map((v, i) => (
          <g id={`sun-spot-${i}`} key={i}>
            <path d={v.penumbra} fill="url(#sun-pen)" />
            <path d={v.light} stroke="#c2662a" strokeOpacity={0.55} strokeWidth={0.05} strokeLinecap="round" fill="none" />
            <path d={v.dark} stroke="#3c1405" strokeOpacity={0.5} strokeWidth={0.045} strokeLinecap="round" fill="none" />
            <path d={v.umbra} fill="url(#sun-umb)" />
          </g>
        ))}
        <circle id="sun-pore" r={1} fill="url(#sun-pore-g)" />
      </defs>

      <motion.circle
        r={258}
        fill="url(#corona)"
        animate={reduce ? undefined : { scale: [1, 1.04, 1], opacity: [0.9, 1, 0.9] }}
        transition={{ duration: 9, repeat: Infinity, ease: "easeInOut" }}
      />
      <circle r={R} fill="url(#limb)" />
      <circle r={R} fill="#000" filter="url(#granules)" opacity={0.9} />

      {/* latitude guides: the butterfly band */}
      <g clipPath="url(#disk)" stroke="#fff2d6" strokeOpacity={0.16} fill="none">
        {[30, 15, 0, -15, -30].map((lat) => {
          const y = -R * Math.sin(lat * DEG);
          const half = R * Math.cos(lat * DEG);
          return <line key={lat} x1={-half} x2={half} y1={y} y2={y} strokeDasharray={lat === 0 ? "none" : "3 6"} />;
        })}
      </g>

      <g clipPath="url(#disk)">
        <g filter="url(#sun-soft)">
          {groups.map(({ g, pieces }, i) => (
            <g key={g.id} ref={(n) => void (groupEls.current[i] = n)} display="none">
              <ellipse ref={(n) => void (faculaEls.current[i] = n)} fill="url(#sun-fac)" opacity={0} />
              {pieces.map((p, j) => (
                <use
                  key={j}
                  href={p.href}
                  ref={(n) => {
                    (pieceEls.current[i] ??= [])[j] = n;
                  }}
                />
              ))}
            </g>
          ))}
        </g>
      </g>

      <circle r={R} fill="none" stroke="#ffd9a0" strokeOpacity={0.35} />
      <g fontFamily="IBM Plex Mono, monospace" fontSize="11" fill="#8e8698">
        <text x={R + 14} y={-R * Math.sin(30 * DEG) + 4}>+30°</text>
        <text x={R + 14} y={4}>0°</text>
        <text x={R + 14} y={R * Math.sin(30 * DEG) + 4}>−30°</text>
        {data && (
          <text x={0} y={R + 42} textAnchor="middle" letterSpacing="0.06em">
            <tspan fill="#ffc56b">{fmtDate(windowDate(data, day)).toUpperCase()}</tspan>
            <tspan> · {onDisk} GROUPS IN {data.days} DAYS · CATALOG POSITIONS</tspan>
          </text>
        )}
      </g>
    </svg>
  );
}
