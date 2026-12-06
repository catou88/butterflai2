import { useEffect, useRef, useState } from "react";
import { motion, useReducedMotion } from "motion/react";
import { Term } from "./Term";
import { dateOf, fmtDate, loadYear, yearOf, type Row, type SunClock } from "./sunClock";

// The Sun as the catalog records it, replayed day by day from 1878 to 2008 (scripts/extract.py, sun_years):
// every group at its measured latitude, central-meridian distance and area, in orthographic projection so
// groups foreshorten toward the limb. Spot sizes are to scale. Each group's internal layout (a leading and a
// following spot, pores between, tilted by Joy's law) is illustrative: the catalog gives one position and
// one area per group per day. Longitude is used here only to draw; the program's models do not use it.

const R = 200;
const DEG = Math.PI / 180;
const SYNODIC = 360 / 27.2753; // degrees of CMD per day, for the half day before and after a group's record
const FADE_DAYS = 0.5;
const PREFETCH_DAYS = 20; // load the neighbouring year this close to a year boundary
const PX2_PER_MSH = 1e-6 * 2 * Math.PI * R * R; // one millionth of a solar hemisphere, in px² at disk centre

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

function layout(id: string, obs: Row[]): { pieces: Piece[]; extent: number } {
  const rand = prng(hash(id));
  const aMax = Math.max(...obs.map((o) => o[3]));
  const lat = obs[0][1];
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
function stateAt(obs: Row[], t: number) {
  const first = obs[0];
  const last = obs[obs.length - 1];
  if (t < first[0] - FADE_DAYS || t > last[0] + FADE_DAYS) return null;
  if (t <= first[0]) return { lat: first[1], cmd: first[2] - SYNODIC * (first[0] - t), area: first[3], fade: 1 - (first[0] - t) / FADE_DAYS };
  if (t >= last[0]) return { lat: last[1], cmd: last[2] + SYNODIC * (t - last[0]), area: last[3], fade: 1 - (t - last[0]) / FADE_DAYS };
  let i = 0;
  while (obs[i + 1][0] < t) i++;
  const [d0, lat0, cmd0, a0] = obs[i];
  const [d1, lat1, cmd1, a1] = obs[i + 1];
  const f = (t - d0) / (d1 - d0);
  return { lat: lat0 + (lat1 - lat0) * f, cmd: cmd0 + (cmd1 - cmd0) * f, area: a0 + (a1 - a0) * f, fade: 1 };
}

interface Group {
  id: string;
  obs: Row[];
  pieces: Piece[];
  extent: number;
}
const groupCache = new Map<string, Group>();
const groupOf = (id: string, obs: Row[]) => {
  let g = groupCache.get(id);
  if (!g) groupCache.set(id, (g = { id, obs, ...layout(id, obs) }));
  return g;
};

interface Nodes {
  g: SVGGElement | null;
  fac: SVGEllipseElement | null;
  uses: (SVGUseElement | null)[];
}

export function SunDisk({ clock }: { clock: SunClock | null }) {
  const reduce = useReducedMotion();
  const svg = useRef<SVGSVGElement>(null);
  const nodes = useRef(new Map<string, Nodes>());
  const [active, setActive] = useState<Group[]>([]);
  const [caption, setCaption] = useState<{ day: number; count: number } | null>(null);
  const node = (id: string) => {
    let n = nodes.current.get(id);
    if (!n) nodes.current.set(id, (n = { g: null, fac: null, uses: [] }));
    return n;
  };

  useEffect(() => {
    const el = svg.current;
    if (!clock || !el) return;
    const { index } = clock;
    const loaded = new Map<number, Group[]>();
    const pending = new Set<number>();
    let current: Group[] = [];
    let key = "";
    let shownDay = NaN;
    let shownCount = -1;
    let visible = true;
    let raf = 0;

    const request = (year: number) => {
      if (year < index.first_year || year > index.last_year || loaded.has(year) || pending.has(year)) return;
      pending.add(year);
      loadYear(year)
        .then((tracks) => {
          loaded.set(year, tracks.map(([id, obs]) => groupOf(id, obs)));
          shownDay = NaN; // recompute the groups on the disk
        })
        .catch(() => {})
        .finally(() => pending.delete(year));
    };

    // The groups that may be on the disk within a day of `t`, from the year file that holds `t`.
    const refresh = (t: number) => {
      const year = yearOf(index, t);
      request(year);
      const startOfYear = t - (dateOf(index, t).getTime() - Date.UTC(year, 0, 1)) / 86_400_000;
      if (t - startOfYear < PREFETCH_DAYS) request(year - 1);
      if (startOfYear + 366 - t < PREFETCH_DAYS + 1) request(year + 1);
      const list = (loaded.get(year) ?? []).filter((g) => g.obs[0][0] - FADE_DAYS - 1 <= t && g.obs[g.obs.length - 1][0] + FADE_DAYS + 1 >= t);
      const next = list.map((g) => g.id).join(" ");
      if (next !== key) {
        key = next;
        current = list;
        setActive(list);
      }
    };

    const draw = (t: number) => {
      let count = 0;
      for (const g of current) {
        const n = nodes.current.get(g.id);
        if (!n?.g) continue;
        const s = stateAt(g.obs, t);
        const lat = s ? s.lat * DEG : 0;
        const cmd = s ? s.cmd * DEG : 0;
        const mu = Math.cos(lat) * Math.cos(cmd); // cosine of the angle from disk centre
        if (!s || mu <= 0.02) {
          n.g.setAttribute("display", "none");
          continue;
        }
        if (s.fade >= 1) count++;
        n.g.removeAttribute("display");
        // Orthographic projection of the group's tangent plane: west → (cos L, 0), south → (sin φ sin L, cos φ).
        const x = R * Math.cos(lat) * Math.sin(cmd);
        const y = -R * Math.sin(lat);
        n.g.setAttribute("transform", `matrix(${Math.cos(cmd)} 0 ${Math.sin(lat) * Math.sin(cmd)} ${Math.cos(lat)} ${x} ${y})`);
        n.g.setAttribute("opacity", String(s.fade));
        // Faculae: bright plage around a group, visible only toward the limb.
        n.fac?.setAttribute("opacity", String(0.85 * Math.pow(1 - mu, 1.4) * Math.min(1, 0.35 + s.area / 300)));
        n.fac?.setAttribute("rx", String(g.extent * 1.5));
        n.fac?.setAttribute("ry", String(g.extent * 1.2));
        g.pieces.forEach((p, j) => {
          const r = Math.sqrt((p.share * s.area * PX2_PER_MSH) / Math.PI);
          n.uses[j]?.setAttribute("transform", `translate(${p.x} ${p.y}) rotate(${p.rot}) scale(${Math.max(r, 0.35)})`);
        });
      }
      return count;
    };

    const io = new IntersectionObserver(([e]) => (visible = e.isIntersecting));
    io.observe(el);
    const tick = () => {
      if (visible) {
        const t = clock.day();
        if (Math.floor(t) !== shownDay) refresh(t);
        const count = draw(t);
        if (Math.floor(t) !== shownDay || count !== shownCount) {
          shownDay = Math.floor(t);
          shownCount = count;
          setCaption({ day: shownDay, count });
        }
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      io.disconnect();
    };
  }, [clock]);

  return (
    <>
      <svg ref={svg} viewBox="-260 -260 520 520" role="img" aria-label={clock ? `The Sun as the sunspot catalog records it, replayed day by day from ${clock.index.first_year} to ${clock.index.last_year}` : "Illustration of the Sun"}>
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
          {active.map((g) => (
            <g key={g.id} ref={(el) => void (node(g.id).g = el)} display="none">
              <ellipse ref={(el) => void (node(g.id).fac = el)} fill="url(#sun-fac)" opacity={0} />
              {g.pieces.map((p, j) => (
                <use key={j} href={p.href} ref={(el) => void (node(g.id).uses[j] = el)} />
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
      </g>
      </svg>
      {clock && caption && (
        <p className="sun-caption" aria-live="off">
          <span className="sun-date">{fmtDate(dateOf(clock.index, caption.day))}</span> · {caption.count} {caption.count === 1 ? "group" : "groups"} on the disk ·{" "}
          <Term k="catalogPositions">catalog positions</Term>
        </p>
      )}
    </>
  );
}
