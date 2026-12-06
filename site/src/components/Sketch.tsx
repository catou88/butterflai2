import { useId, useMemo, useRef } from "react";
import { motion, useReducedMotion, useScroll, useTransform, type MotionValue } from "motion/react";

// Studies of the Sun beside some section titles, each about the content of its section. The line work
// follows a Renaissance notebook (construction lines, fine contours, parallel hatching), drawn in solar
// colours straight on the page, over a soft glowing disk. As the section scrolls into view, the glow rises
// and the pen draws the study in the order a draughtsman works: construction, contour, then shade. As the
// section leaves, the lines lift off in the same order and the glow fades.
// The drawings are decoration only: they carry no data.

export type SketchKind = "position" | "track" | "rotation" | "limb";

type Pt = [number, number];
type Kind = "guide" | "line" | "bold" | "hatch" | "fine" | "umbra" | "glow";
interface Stroke {
  d: string;
  k: Kind;
  // a glowing disk (k "glow"): centre and radius
  g?: [number, number, number];
  clip?: string;
  mask?: string;
}
interface Shape {
  id: string;
  d: string;
  evenodd?: boolean;
}
interface Study {
  strokes: Stroke[];
  clips: Shape[];
  masks: Shape[];
}

// ---------- geometry ----------

function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const f = (v: number) => v.toFixed(1);
const add = (a: Pt, b: Pt, k = 1): Pt => [a[0] + b[0] * k, a[1] + b[1] * k];

// A smooth line through the points (Catmull-Rom as cubic Béziers).
function smooth(pts: Pt[]): string {
  let d = `M${f(pts[0][0])} ${f(pts[0][1])}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[Math.max(0, i - 1)];
    const p1 = pts[i];
    const p2 = pts[i + 1];
    const p3 = pts[Math.min(pts.length - 1, i + 2)];
    d += `C${f(p1[0] + (p2[0] - p0[0]) / 6)} ${f(p1[1] + (p2[1] - p0[1]) / 6)} ${f(p2[0] - (p3[0] - p1[0]) / 6)} ${f(p2[1] - (p3[1] - p1[1]) / 6)} ${f(p2[0])} ${f(p2[1])}`;
  }
  return d;
}

function poly(pts: Pt[], close = false): string {
  return pts.map((p, i) => `${i ? "L" : "M"}${f(p[0])} ${f(p[1])}`).join("") + (close ? "Z" : "");
}

function seg(a: Pt, b: Pt): string {
  return poly([a, b]);
}

// Points on an ellipse with semi-axes a and b, turned by rot.
function ell(cx: number, cy: number, a: number, b: number, rot = 0, t0 = 0, t1 = Math.PI * 2, n = 48): Pt[] {
  const c = Math.cos(rot);
  const s = Math.sin(rot);
  const out: Pt[] = [];
  for (let i = 0; i <= n; i++) {
    const t = t0 + ((t1 - t0) * i) / n;
    const x = a * Math.cos(t);
    const y = b * Math.sin(t);
    out.push([cx + x * c - y * s, cy + x * s + y * c]);
  }
  return out;
}

const circle = (cx: number, cy: number, r: number, n = 56) => smooth(ell(cx, cy, r, r, 0, -2.4, -2.4 + Math.PI * 2 + 0.06, n));
const oval = (cx: number, cy: number, a: number, b: number, rot = 0) => smooth(ell(cx, cy, a, b, rot, -2.4, -2.4 + Math.PI * 2 + 0.06));

// Parallel hatching over a box. The default slope runs from upper left to lower right, as a
// left-handed draughtsman shades. A clip shape limits it to the area in shadow.
function hatch(x0: number, y0: number, x1: number, y1: number, gap: number, r: () => number, deg = 52): string {
  const a = (deg * Math.PI) / 180;
  const d: Pt = [Math.cos(a), Math.sin(a)];
  const n: Pt = [-d[1], d[0]];
  const c: Pt = [(x0 + x1) / 2, (y0 + y1) / 2];
  const R = Math.hypot(x1 - x0, y1 - y0) / 2;
  let out = "";
  for (let t = -R; t <= R; t += gap * (0.85 + r() * 0.3)) {
    const m = add(c, n, t);
    // keep the part of the line inside the box (Liang-Barsky)
    let lo = -R;
    let hi = R;
    for (const [dd, pp, a0, a1] of [
      [d[0], m[0], x0, x1],
      [d[1], m[1], y0, y1],
    ] as const) {
      if (Math.abs(dd) < 1e-9) {
        if (pp < a0 || pp > a1) lo = hi;
        continue;
      }
      const ta = (a0 - pp) / dd;
      const tb = (a1 - pp) / dd;
      lo = Math.max(lo, Math.min(ta, tb));
      hi = Math.min(hi, Math.max(ta, tb));
    }
    if (hi - lo < 0.5) continue;
    const trim = (hi - lo) * 0.04 * r();
    out += seg(add(m, d, lo + trim), add(m, d, hi - trim));
  }
  return out;
}

// Short strokes that radiate between two radii: the filaments of a penumbra, or the rays of the Sun.
function radial(cx: number, cy: number, r0: number, r1: number, n: number, r: () => number, sx = 1, sy = 1): string {
  let out = "";
  for (let i = 0; i < n; i++) {
    const t = (i / n) * Math.PI * 2 + r() * 0.2;
    const a = r0 * (0.95 + r() * 0.1);
    const b = r1 * (0.9 + r() * 0.15);
    out += seg([cx + Math.cos(t) * a * sx, cy + Math.sin(t) * a * sy], [cx + Math.cos(t) * b * sx, cy + Math.sin(t) * b * sy]);
  }
  return out;
}

// ---------- the Sun as a sphere ----------

const RAD = Math.PI / 180;

// The Sun seen from the Earth: centre c, radius R, and the solar north pole turned toward the viewer by
// `tilt`. Latitude and longitude are in degrees; negative longitude is east (left), as on a solar image.
function sphere(c: Pt, R: number, tilt: number) {
  const ct = Math.cos(tilt);
  const st = Math.sin(tilt);
  const at = (lat: number, lon: number) => {
    const p = lat * RAD;
    const l = lon * RAD;
    const x = R * Math.cos(p) * Math.sin(l);
    const y = R * Math.sin(p);
    const z = R * Math.cos(p) * Math.cos(l);
    return { p: [c[0] + x, c[1] - (y * ct - z * st)] as Pt, z: y * st + z * ct };
  };
  // The parts of a curve on the sphere that face the viewer, as smooth lines.
  const front = (pts: [number, number][]): string => {
    let out = "";
    let run: Pt[] = [];
    const flush = () => {
      if (run.length > 1) out += smooth(run);
      run = [];
    };
    pts.forEach(([la, lo]) => {
      const q = at(la, lo);
      if (q.z > 0) run.push(q.p);
      else flush();
    });
    flush();
    return out;
  };
  const parallel = (lat: number, l0 = -180, l1 = 180) => front(Array.from({ length: 73 }, (_, i) => [lat, l0 + ((l1 - l0) * i) / 72] as [number, number]));
  const meridian = (lon: number, p0 = -90, p1 = 90) => front(Array.from({ length: 37 }, (_, i) => [p0 + ((p1 - p0) * i) / 36, lon] as [number, number]));
  // A small round feature on the surface, drawn as the ellipse it makes in projection.
  const spot = (lat: number, lon: number, r: number) => {
    const q = at(lat, lon);
    const d: Pt = [q.p[0] - c[0], q.p[1] - c[1]];
    const rot = Math.atan2(d[1], d[0]);
    return smooth(ell(q.p[0], q.p[1], Math.max(0.35, (r * q.z) / R), r, rot, -2.4, -2.4 + Math.PI * 2 + 0.06, 24));
  };
  return { at, front, parallel, meridian, spot };
}

// The outline of the disk, a darker band of hatching at the limb, and a faint compass construction.
function disk(S: Stroke[], C: Shape[], c: Pt, R: number, r: () => number, id: string) {
  S.push({ d: "", k: "glow", g: [c[0], c[1], R] });
  S.push({ d: seg([c[0] - R - 14, c[1]], [c[0] + R + 14, c[1]]) + seg([c[0], c[1] - R - 14], [c[0], c[1] + R + 14]), k: "guide" });
  S.push({ d: circle(c[0], c[1], R + 7), k: "guide" });
  S.push({ d: circle(c[0], c[1], R), k: "bold" });
  C.push({ id, d: circle(c[0], c[1], R - 0.5) + circle(c[0] - R * 0.08, c[1] - R * 0.07, R * 0.9), evenodd: true });
  S.push({ d: hatch(c[0] - R, c[1] - R, c[0] + R, c[1] + R, 2, r), k: "hatch", clip: id });
}

// A sunspot group: a leader spot with its penumbra and filaments, and smaller followers.
function group(S: Stroke[], sph: ReturnType<typeof sphere>, lat: number, lon: number, size: number, r: () => number) {
  S.push({ d: sph.spot(lat, lon, size * 0.45), k: "umbra" });
  S.push({ d: sph.spot(lat, lon, size), k: "line" });
  const q = sph.at(lat, lon);
  const squash = Math.max(0.15, q.z / 90);
  S.push({ d: radial(q.p[0], q.p[1], size * 0.5, size * 0.95, 18, r, squash, 1), k: "fine" });
  S.push({ d: sph.spot(lat - 1, lon + size * 0.55, size * 0.4), k: "line" });
  S.push({ d: sph.spot(lat + 0.8, lon + size * 0.9, size * 0.28), k: "bold" });
}

// ---------- the studies (drawn in a 300 by 210 box) ----------

// Data exploration: what one row records. The disk with its grid of latitude and longitude, and the example
// group of the table (19.6° N, 36° east of the central meridian, on 8 October 1957), with the lines that
// fix its position.
function position(): Study {
  const r = rng(3);
  const S: Stroke[] = [];
  const C: Shape[] = [];
  const c: Pt = [132, 106];
  const R = 88;
  const sph = sphere(c, R, 0.12);
  disk(S, C, c, R, r, "limb");
  for (const la of [-60, -30, 30, 60]) S.push({ d: sph.parallel(la), k: "fine" });
  for (const lo of [-60, -30, 30, 60]) S.push({ d: sph.meridian(lo), k: "fine" });
  S.push({ d: sph.parallel(0), k: "line" });
  S.push({ d: sph.meridian(0), k: "line" });
  group(S, sph, 19.6, -36, 7, r);
  // the measurement: along the meridian of the group from the equator, and along the equator from the centre
  S.push({ d: sph.front(Array.from({ length: 12 }, (_, i) => [(19.6 * i) / 11, -36] as [number, number])), k: "bold" });
  S.push({ d: sph.front(Array.from({ length: 12 }, (_, i) => [0, (-36 * i) / 11] as [number, number])), k: "bold" });
  const g = sph.at(19.6, -36).p;
  S.push({ d: seg(g, [236, 40]), k: "guide" });
  // a reticle of small squares, as for the measurement of the area
  const box = (x: number, y: number, w: number, n: number) => {
    let d = "";
    for (let i = 0; i <= n; i++) d += seg([x + (w * i) / n, y], [x + (w * i) / n, y + w]) + seg([x, y + (w * i) / n], [x + w, y + (w * i) / n]);
    return d;
  };
  S.push({ d: box(236, 22, 44, 6), k: "fine" });
  S.push({ d: oval(258, 44, 13, 10, 0.3) + oval(258, 44, 6, 4.6, 0.3), k: "line" });
  C.push({ id: "um", d: oval(258, 44, 6, 4.6, 0.3) });
  S.push({ d: hatch(250, 38, 266, 50, 1.3, r), k: "hatch", clip: "um" });
  return { strokes: S, clips: C, masks: [] };
}

// Data preparation: many rows become one event. The rotation carries one group across the disk, one day
// at a time. The first sighting, near the east limb, is the event; the others are later rows.
function track(): Study {
  const r = rng(7);
  const S: Stroke[] = [];
  const C: Shape[] = [];
  const c: Pt = [150, 106];
  const R = 88;
  const sph = sphere(c, R, 0.12);
  disk(S, C, c, R, r, "limb");
  for (const lo of [-60, -30, 30, 60]) S.push({ d: sph.meridian(lo), k: "fine" });
  S.push({ d: sph.parallel(0), k: "fine" });
  S.push({ d: sph.meridian(0), k: "line" });
  const lat = 19;
  // the path of the group, and an arrow for the direction of rotation
  S.push({ d: sph.front(Array.from({ length: 30 }, (_, i) => [lat, -86 + (150 * i) / 29] as [number, number])), k: "guide" });
  const days = [-76, -63, -50, -37, -24, -11, 2];
  const sizes = [3.2, 4.4, 5.6, 6.8, 7, 6.4, 5.4];
  days.forEach((lo, i) => group(S, sph, lat, lo, sizes[i], r));
  // the first sighting, circled and marked
  const f = sph.at(lat, days[0]).p;
  S.push({ d: circle(f[0], f[1], 11, 30), k: "line" });
  S.push({ d: seg([f[0] - 6, f[1] - 13], [f[0] - 26, f[1] - 46]), k: "line" });
  S.push({ d: seg([f[0] - 6, f[1] - 13], [f[0] - 12, f[1] - 18]) + seg([f[0] - 6, f[1] - 13], [f[0] - 4, f[1] - 21]), k: "line" });
  const e = sph.at(lat, 66).p;
  const e2 = sph.at(lat, 74).p;
  S.push({ d: seg(e, e2), k: "line" });
  S.push({ d: seg(e2, add(e2, [-5, -4])) + seg(e2, add(e2, [-5, 4])), k: "line" });
  return { strokes: S, clips: C, masks: [] };
}

// Results: the rotation of the Sun, about 27 days as seen from the Earth. The equator turns faster than
// high latitudes, so a straight line of points on the surface becomes a curve.
function rotation(): Study {
  const r = rng(5);
  const S: Stroke[] = [];
  const C: Shape[] = [];
  const c: Pt = [140, 110];
  const R = 80;
  const sph = sphere(c, R, 0.34);
  const n = sph.at(90, 0).p;
  const s = sph.at(-90, 0).p;
  S.push({ d: seg(add(n, [n[0] - s[0], n[1] - s[1]], 0.2), add(s, [s[0] - n[0], s[1] - n[1]], 0.14)), k: "guide" });
  disk(S, C, c, R, r, "limb");
  for (const la of [-60, -30, 30, 60]) S.push({ d: sph.parallel(la), k: "fine" });
  S.push({ d: sph.parallel(0), k: "line" });
  // straight meridians at the start, and the same lines later, bent by faster rotation at the equator
  for (const lo of [-40, 0, 40]) {
    S.push({ d: sph.meridian(lo, -75, 75), k: "guide" });
    S.push({ d: sph.front(Array.from({ length: 31 }, (_, i) => {
      const la = -75 + (150 * i) / 30;
      const cs = Math.cos(la * RAD);
      return [la, lo + 34 * cs * cs - 6] as [number, number];
    })), k: "line" });
  }
  // the turning arrow round the north pole
  const top = sph.at(90, 0).p;
  const ring = ell(top[0], top[1] - 18, 30, 7, 0, 0.3, Math.PI * 1.75, 30);
  S.push({ d: smooth(ring), k: "line" });
  const tip = ring[ring.length - 1];
  S.push({ d: seg(tip, add(tip, [-1, 6])) + seg(tip, add(tip, [7, 2])), k: "line" });
  // a second, smaller construction: the same line of points as seen from above the pole
  const o: Pt = [258, 150];
  S.push({ d: circle(o[0], o[1], 30), k: "line" });
  S.push({ d: seg(o, [o[0], o[1] - 30]), k: "guide" });
  S.push({ d: smooth([[o[0], o[1]], [o[0] + 8, o[1] - 14], [o[0] + 20, o[1] - 23]]), k: "bold" });
  S.push({ d: smooth(ell(o[0], o[1], 12, 12, 0, -Math.PI / 2, -0.6, 10)), k: "fine" });
  return { strokes: S, clips: C, masks: [] };
}

// Limitations: the first observation is not the emergence. Seen from above the north pole, the Earth is
// below. A group that emerges behind the east limb is first seen only when the rotation brings it into
// view, often far from the central meridian.
function limb(): Study {
  const r = rng(2);
  const S: Stroke[] = [];
  const C: Shape[] = [];
  // the disk as seen from the Earth, with a group just inside the east limb
  const c: Pt = [86, 102];
  const R = 68;
  const sph = sphere(c, R, 0.1);
  disk(S, C, c, R, r, "limb");
  for (const lo of [-60, -30, 30, 60]) S.push({ d: sph.meridian(lo), k: "fine" });
  S.push({ d: sph.meridian(0), k: "line" });
  S.push({ d: sph.parallel(0), k: "fine" });
  group(S, sph, 14, -66, 6, r);
  // the same Sun from above the north pole
  const o: Pt = [224, 92];
  const Q = 52;
  S.push({ d: seg([o[0], o[1] - Q - 12], [o[0], 194]), k: "guide" });
  S.push({ d: seg([o[0] - Q - 12, o[1]], [o[0] + Q + 12, o[1]]), k: "guide" });
  S.push({ d: "", k: "glow", g: [o[0], o[1], Q] });
  S.push({ d: circle(o[0], o[1], Q), k: "bold" });
  // the half of the Sun that cannot be seen from the Earth
  C.push({ id: "backDisk", d: circle(o[0], o[1], Q - 0.5) });
  S.push({ d: hatch(o[0] - Q, o[1] - Q, o[0] + Q, o[1], 2.2, r), k: "hatch", clip: "backDisk" });
  // the line of sight from the Earth, the central meridian, and the group at about 65° east
  S.push({ d: seg([o[0], 190], [o[0], o[1] + Q]), k: "line" });
  S.push({ d: seg([o[0] - 4, 183], [o[0], 190]) + seg([o[0] + 4, 183], [o[0], 190]), k: "line" });
  const ang = (deg: number): Pt => [o[0] - Math.sin(deg * RAD) * Q, o[1] + Math.cos(deg * RAD) * Q];
  S.push({ d: seg(o, ang(65)), k: "line" });
  S.push({ d: circle(ang(65)[0], ang(65)[1], 3.4, 16), k: "bold" });
  S.push({ d: smooth(Array.from({ length: 14 }, (_, i) => {
    const t = (65 * i) / 13;
    return [o[0] - Math.sin(t * RAD) * 20, o[1] + Math.cos(t * RAD) * 20] as Pt;
  })), k: "line" });
  // where it emerged, behind the limb, and the arc the rotation carried it along
  S.push({ d: seg(o, ang(115)), k: "guide" });
  S.push({ d: circle(ang(115)[0], ang(115)[1], 3, 16), k: "line" });
  S.push({ d: smooth(Array.from({ length: 14 }, (_, i) => {
    const t = 115 - (50 * i) / 13;
    return [o[0] - Math.sin(t * RAD) * (Q + 7), o[1] + Math.cos(t * RAD) * (Q + 7)] as Pt;
  })), k: "line" });
  const tip = ang(68);
  const tt = add(o, [tip[0] - o[0], tip[1] - o[1]], (Q + 7) / Q);
  S.push({ d: seg(tt, add(tt, [-2, -6])) + seg(tt, add(tt, [-6, 2])), k: "line" });
  return { strokes: S, clips: C, masks: [] };
}

const BUILD: Record<SketchKind, () => Study> = { position, track, rotation, limb };

// ---------- drawing on scroll ----------

// Windows on the scroll progress of the drawing (0: it enters at the bottom, 1: it leaves at the top).
const IN: [number, number] = [0.05, 0.32];
const OUT: [number, number] = [0.72, 0.94];

function Line({ s, p, i, n, uid, still }: { s: Stroke; p: MotionValue<number>; i: number; n: number; uid: string; still: boolean }) {
  // Each stroke has its own part of the window; the parts overlap, so the pen keeps moving.
  const part = (w: [number, number]): [number, number] => {
    const span = w[1] - w[0];
    const len = Math.max(span / n, span * 0.12);
    const a = w[0] + ((span - len) * i) / Math.max(1, n - 1);
    return [a, a + len];
  };
  const [a0, a1] = part(IN);
  const [b0, b1] = part(OUT);
  const drawn = useTransform(p, [a0, a1], [0, 1], { clamp: true });
  const erased = useTransform(p, [b0, b1], [0, 1], { clamp: true });
  const pathLength = useTransform(() => Math.max(0, drawn.get() - erased.get()));
  const opacity = useTransform(pathLength, [0, 0.01], [0, 1]);
  const props = {
    d: s.d,
    className: `sk-${s.k}`,
    clipPath: s.clip ? `url(#${uid}${s.clip})` : undefined,
    mask: s.mask ? `url(#${uid}${s.mask})` : undefined,
  };
  if (still) return <path {...props} />;
  const style = s.k === "umbra" ? { pathLength, pathOffset: erased, opacity, fillOpacity: pathLength } : { pathLength, pathOffset: erased, opacity };
  return <motion.path {...props} style={style} />;
}

export function Sketch({ kind, className }: { kind: SketchKind; className?: string }) {
  const still = useReducedMotion() ?? false;
  const ref = useRef<HTMLDivElement>(null);
  const uid = `sk${useId().replace(/[^a-zA-Z0-9]/g, "")}`;
  const study = useMemo(() => BUILD[kind](), [kind]);
  const { scrollYProgress: p } = useScroll({ target: ref, offset: ["start end", "end start"] });
  const glow = useTransform(p, [0.03, 0.18, 0.84, 0.98], [0, 1, 1, 0]);
  const glows = study.strokes.filter((s) => s.k === "glow");
  const lines = study.strokes.filter((s) => s.k !== "glow");
  return (
    <div ref={ref} className={`sketch${className ? ` ${className}` : ""}`} aria-hidden="true">
      <svg viewBox="0 0 300 210">
        <defs>
          {/* the disk: bright at the centre and darker toward the limb, as the real Sun */}
          <radialGradient id={`${uid}sun`}>
            <stop offset="0" stopColor="#ffe2a0" stopOpacity="0.34" />
            <stop offset="0.65" stopColor="#ff9a3c" stopOpacity="0.2" />
            <stop offset="0.95" stopColor="#d9531a" stopOpacity="0.14" />
            <stop offset="1" stopColor="#d9531a" stopOpacity="0" />
          </radialGradient>
          {/* a faint halo just outside the limb */}
          <radialGradient id={`${uid}halo`}>
            <stop offset="0.6" stopColor="#ff8a1f" stopOpacity="0" />
            <stop offset="0.67" stopColor="#ffa04a" stopOpacity="0.2" />
            <stop offset="1" stopColor="#ff8a1f" stopOpacity="0" />
          </radialGradient>
          <filter id={`${uid}ink`} x="-2%" y="-2%" width="104%" height="104%">
            <feTurbulence type="fractalNoise" baseFrequency={0.7} numOctaves={1} seed={2} result="n" />
            <feDisplacementMap in="SourceGraphic" in2="n" scale={0.9} />
          </filter>
          {study.clips.map((c) => (
            <clipPath key={c.id} id={`${uid}${c.id}`}>
              <path d={c.d} clipRule={c.evenodd ? "evenodd" : undefined} />
            </clipPath>
          ))}
          {study.masks.map((m) => (
            <mask key={m.id} id={`${uid}${m.id}`} maskUnits="userSpaceOnUse" x="0" y="0" width="300" height="210">
              <rect width="300" height="210" fill="#fff" />
              <path d={m.d} fill="#000" />
            </mask>
          ))}
        </defs>
        <motion.g style={still ? undefined : { opacity: glow }}>
          {glows.map((s, i) => (
            <g key={i}>
              <circle cx={s.g![0]} cy={s.g![1]} r={s.g![2] * 1.5} fill={`url(#${uid}halo)`} />
              <circle cx={s.g![0]} cy={s.g![1]} r={s.g![2]} fill={`url(#${uid}sun)`} />
            </g>
          ))}
        </motion.g>
        <g filter={`url(#${uid}ink)`}>
          {lines.map((s, i) => (
            <Line key={i} s={s} p={p} i={i} n={lines.length} uid={uid} still={still} />
          ))}
        </g>
      </svg>
    </div>
  );
}
