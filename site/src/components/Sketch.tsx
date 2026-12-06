import { useId, useMemo, useRef } from "react";
import { motion, useReducedMotion, useScroll, useTransform, type MotionValue } from "motion/react";

// Ink studies beside some section titles, in the manner of a Renaissance notebook page: brown ink on a
// fragment of paper, red-chalk construction lines, fine contours, parallel hatching for shade, and a short
// note in mirror writing. As the section scrolls into view, the paper appears and the pen draws the study
// in the order a draughtsman works: construction, contour, shade, then the note (written right to left).
// As the section leaves, the lines lift off in the same order and the paper fades.
// The drawings are decoration only: they carry no data.

export type SketchKind = "observe" | "butterfly" | "gear" | "hourglass" | "cloud";

type Pt = [number, number];
type Kind = "guide" | "line" | "bold" | "hatch" | "fine";
interface Stroke {
  d: string;
  k: Kind;
  clip?: string;
  mask?: string;
}
interface Shape {
  id: string;
  d: string;
  evenodd?: boolean;
}
interface Note {
  x: number;
  y: number;
  text: string;
}
interface Study {
  strokes: Stroke[];
  clips: Shape[];
  masks: Shape[];
  notes: Note[];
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

function spiral(cx: number, cy: number, r0: number, turns: number, dir = 1, start = 0): string {
  const pts: Pt[] = [];
  const n = Math.round(turns * 18);
  for (let i = 0; i <= n; i++) {
    const t = start + dir * (i / n) * turns * Math.PI * 2;
    const rr = r0 * (1 - (i / n) * 0.85);
    pts.push([cx + Math.cos(t) * rr, cy + Math.sin(t) * rr]);
  }
  return smooth(pts);
}

// ---------- the studies (drawn in a 300 by 210 box) ----------

function observe(): Study {
  const r = rng(3);
  const S: Stroke[] = [];
  const C: Shape[] = [];
  // the Sun: compass construction first
  const sun: Pt = [226, 60];
  const R = 36;
  S.push({ d: seg([sun[0] - 52, sun[1]], [sun[0] + 52, sun[1]]), k: "guide" });
  S.push({ d: seg([sun[0], sun[1] - 50], [sun[0], sun[1] + 50]), k: "guide" });
  S.push({ d: circle(sun[0], sun[1], R + 10), k: "guide" });
  S.push({ d: seg(sun, [sun[0] - 30, sun[1] + 24]), k: "guide" });
  S.push({ d: circle(sun[0], sun[1], R), k: "bold" });
  // a group of spots: umbra, penumbra and its filaments
  const sp: Pt = [sun[0] - 14, sun[1] + 11];
  S.push({ d: oval(sp[0], sp[1], 4.2, 3.2, 0.3), k: "bold" });
  S.push({ d: oval(sp[0], sp[1], 8.5, 6.4, 0.3), k: "line" });
  S.push({ d: radial(sp[0], sp[1], 4.6, 8, 26, r, 1, 0.76), k: "fine" });
  const sq: Pt = [sun[0] + 4, sun[1] + 1];
  S.push({ d: oval(sq[0], sq[1], 2.2, 1.7, 0.2), k: "bold" });
  S.push({ d: oval(sq[0], sq[1], 4.8, 3.6, 0.2), k: "line" });
  S.push({ d: radial(sq[0], sq[1], 2.6, 4.5, 16, r, 1, 0.76), k: "fine" });
  S.push({ d: seg([sun[0] - 4, sun[1] + 6], [sun[0] - 3.4, sun[1] + 6.4]) + seg([sun[0] + 11, sun[1] - 3], [sun[0] + 11.5, sun[1] - 2.7]), k: "bold" });
  // limb shading: a crescent of hatching on the far side
  C.push({ id: "limb", d: circle(sun[0], sun[1], R - 0.6) + circle(sun[0] - 6, sun[1] - 5, R - 3), evenodd: true });
  S.push({ d: hatch(sun[0] - R, sun[1] - R, sun[0] + R, sun[1] + R, 2.1, r), k: "hatch", clip: "limb" });

  // the telescope, as an instrument study
  const E: Pt = [58, 150];
  const O: Pt = [168, 98];
  const len = Math.hypot(O[0] - E[0], O[1] - E[1]);
  const u: Pt = [(O[0] - E[0]) / len, (O[1] - E[1]) / len];
  const n: Pt = [-u[1], u[0]];
  const rot = Math.atan2(n[1], n[0]);
  const at = (t: number, k: number, re = 6.5, ro = 10): Pt => add(add(E, u, len * t), n, k * (re + (ro - re) * t));
  // rays of light from the Sun to the object glass, and on to the focus
  S.push({ d: seg([sun[0] - 33, sun[1] + 15], at(1, -1)), k: "guide" });
  S.push({ d: seg([sun[0] - 26, sun[1] + 25], at(1, 1)), k: "guide" });
  S.push({ d: seg(at(1, -1), at(0.62, 0)) + seg(at(1, 1), at(0.62, 0)), k: "guide" });
  S.push({ d: seg(add(E, u, -26), add(O, u, 18)), k: "guide" });
  S.push({ d: seg(at(0, -1), at(1, -1)), k: "line" });
  S.push({ d: seg(at(0, 1), at(1, 1)), k: "bold" });
  S.push({ d: smooth(ell(O[0], O[1], 10, 3.6, rot)), k: "bold" });
  S.push({ d: smooth(ell(O[0], O[1], 7.6, 2.6, rot)), k: "fine" });
  for (const t of [0.22, 0.5, 0.78]) {
    const c = add(E, u, len * t);
    const rr = 6.5 + 3.5 * t;
    S.push({ d: smooth(ell(c[0], c[1], rr + 0.8, 2.6, rot, -Math.PI / 2, Math.PI / 2, 20)), k: "line" });
    S.push({ d: smooth(ell(c[0] + u[0] * 2.4, c[1] + u[1] * 2.4, rr + 0.8, 2.6, rot, -Math.PI / 2, Math.PI / 2, 20)), k: "fine" });
  }
  // eyepiece
  const e2 = add(E, u, -16);
  S.push({ d: seg(add(E, n, -3.8), add(e2, n, -3)) + seg(add(E, n, 3.8), add(e2, n, 3)), k: "line" });
  S.push({ d: smooth(ell(e2[0], e2[1], 3, 1.2, rot)), k: "line" });
  S.push({ d: smooth(ell(E[0], E[1], 6.5, 2.4, rot, -Math.PI / 2, Math.PI / 2, 20)), k: "line" });
  // shade along the underside of the tube
  C.push({ id: "tube", d: poly([at(0, 0.15), at(1, 0.15), at(1, 1), at(0, 1)], true) });
  S.push({ d: hatch(E[0] - 4, O[1] - 6, O[0] + 6, E[1] + 12, 1.9, r), k: "hatch", clip: "tube" });
  C.push({ id: "tube2", d: poly([at(0, 0.62), at(1, 0.62), at(1, 1), at(0, 1)], true) });
  S.push({ d: hatch(E[0] - 4, O[1] - 6, O[0] + 6, E[1] + 12, 2.4, r, -38), k: "hatch", clip: "tube2" });
  // the mount and the stand
  const M = add(add(E, u, len * 0.46), n, 9);
  S.push({ d: circle(M[0], M[1], 4.2, 28), k: "line" });
  S.push({ d: circle(M[0], M[1], 1.2, 12), k: "bold" });
  const legs: Pt[] = [
    [84, 200],
    [116, 203],
    [150, 199],
  ];
  legs.forEach((L) => {
    const dx = L[0] - M[0];
    const dy = L[1] - M[1];
    const k = Math.hypot(dx, dy);
    const off: Pt = [(-dy / k) * 2.2, (dx / k) * 2.2];
    S.push({ d: seg(add(M, off, -1), add(L, off, -1)), k: "line" });
    S.push({ d: seg(add(M, off, 0.6), add(L, off, 1)), k: "fine" });
  });
  // the ground, a few level strokes
  S.push({ d: hatch(60, 199, 176, 206, 2.6, r, 4), k: "fine" });
  return { strokes: S, clips: C, masks: [], notes: [{ x: 292, y: 118, text: "delle macchie del sole" }] };
}

function butterfly(): Study {
  const r = rng(11);
  const S: Stroke[] = [];
  const C: Shape[] = [];
  const cx = 150;
  const mir = (pts: Pt[]): Pt[] => pts.map(([x, y]) => [2 * cx - x, y]);
  // construction: the axis, the level line through the wings, a circle of proportion, the diagonals
  S.push({ d: seg([cx, 12], [cx, 200]), k: "guide" });
  S.push({ d: seg([40, 96], [260, 96]), k: "guide" });
  S.push({ d: circle(cx, 100, 92), k: "guide" });
  S.push({ d: seg([58, 30], [242, 176]) + seg([242, 30], [58, 176]), k: "guide" });
  const fore: Pt[] = [
    [155, 86],
    [176, 66],
    [204, 46],
    [236, 30],
    [258, 32],
    [264, 46],
    [256, 66],
    [240, 86],
    [214, 98],
    [184, 101],
    [156, 97],
  ];
  const hind: Pt[] = [
    [156, 100],
    [186, 104],
    [216, 114],
    [236, 132],
    [238, 154],
    [224, 172],
    [200, 178],
    [180, 168],
    [166, 146],
    [157, 116],
  ];
  for (const side of [1, -1]) {
    const F = side === 1 ? fore : mir(fore);
    const H = side === 1 ? hind : mir(hind);
    const X = (x: number) => (side === 1 ? x : 2 * cx - x);
    S.push({ d: smooth(F), k: "bold" });
    S.push({ d: smooth(H), k: "bold" });
    // veins from the root of each wing
    const vf: Pt[][] = [
      [[156, 90], [196, 66], [238, 36]],
      [[156, 92], [204, 74], [258, 48]],
      [[156, 94], [206, 84], [248, 76]],
      [[156, 96], [192, 94], [222, 95]],
    ];
    const vh: Pt[][] = [
      [[158, 103], [200, 116], [232, 140]],
      [[158, 105], [196, 132], [222, 168]],
      [[158, 106], [182, 140], [196, 175]],
      [[158, 108], [168, 134], [172, 160]],
    ];
    [...vf, ...vh].forEach((v) => S.push({ d: smooth(v.map(([x, y]) => [X(x), y] as Pt)), k: "fine" }));
    // the eye on each wing, ring within ring
    S.push({ d: circle(X(236), 50, 7, 30) + circle(X(236), 50, 3.4, 20), k: "line" });
    S.push({ d: circle(X(214), 150, 6, 30) + circle(X(214), 150, 2.6, 20), k: "line" });
    // shade near the body and along the lower edge of the hind wing
    C.push({ id: `fw${side}`, d: poly(F, true) });
    C.push({ id: `hw${side}`, d: poly(H, true) });
    S.push({ d: hatch(Math.min(X(155), X(205)), 70, Math.max(X(155), X(205)), 102, 2, r), k: "hatch", clip: `fw${side}` });
    S.push({ d: hatch(Math.min(X(170), X(240)), 148, Math.max(X(170), X(240)), 180, 2, r), k: "hatch", clip: `hw${side}` });
  }
  // the body
  S.push({ d: circle(cx, 77, 4.6, 24), k: "bold" });
  S.push({ d: oval(cx, 92, 5.2, 11), k: "bold" });
  S.push({ d: oval(cx, 124, 4, 21), k: "bold" });
  for (let i = 0; i < 7; i++) S.push({ d: smooth(ell(cx, 110 + i * 5, 4, 1.4, 0, 0.15, Math.PI - 0.15, 10)), k: "fine" });
  C.push({ id: "abd", d: oval(cx, 124, 4, 21) });
  S.push({ d: hatch(cx - 1, 102, cx + 5, 146, 1.5, r), k: "hatch", clip: "abd" });
  // antennae with their clubs
  S.push({ d: smooth([[cx - 2, 73], [cx - 10, 52], [cx - 24, 30]]) + smooth([[cx + 2, 73], [cx + 10, 52], [cx + 24, 30]]), k: "line" });
  S.push({ d: oval(cx - 25, 28.6, 1.6, 2.6, 0.6) + oval(cx + 25, 28.6, 1.6, 2.6, -0.6), k: "bold" });
  return { strokes: S, clips: C, masks: [], notes: [{ x: 110, y: 198, text: "le ali del sole" }] };
}

function gear(): Study {
  const r = rng(7);
  const S: Stroke[] = [];
  const C: Shape[] = [];
  const G: Pt = [112, 110];
  // construction
  S.push({ d: seg([G[0] - 82, G[1]], [G[0] + 82, G[1]]) + seg([G[0], G[1] - 82], [G[0], G[1] + 82]), k: "guide" });
  S.push({ d: circle(G[0], G[1], 60), k: "guide" });
  const teeth = (c: Pt, root: number, tip: number, count: number, phase = 0): string => {
    const pts: Pt[] = [];
    const p = (Math.PI * 2) / count;
    for (let i = 0; i < count; i++) {
      const a = phase + i * p;
      for (const [t, rr] of [
        [0, root],
        [0.18, tip],
        [0.45, tip],
        [0.63, root],
      ] as const)
        pts.push([c[0] + Math.cos(a + t * p) * rr, c[1] + Math.sin(a + t * p) * rr]);
    }
    return poly(pts, true);
  };
  S.push({ d: teeth(G, 56, 64, 28), k: "bold" });
  S.push({ d: circle(G[0], G[1], 46), k: "line" });
  S.push({ d: circle(G[0], G[1], 11), k: "bold" });
  S.push({ d: circle(G[0], G[1], 4, 20), k: "line" });
  // six spokes, each with two edges
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + 0.3;
    const d: Pt = [Math.cos(a), Math.sin(a)];
    const nn: Pt = [-d[1], d[0]];
    S.push({ d: seg(add(add(G, d, 11), nn, 3), add(add(G, d, 46), nn, 4)) + seg(add(add(G, d, 11), nn, -3), add(add(G, d, 46), nn, -4)), k: "line" });
  }
  // shade: the lower right of the rim, and the hub
  C.push({ id: "rim", d: circle(G[0], G[1], 56) + circle(G[0], G[1], 46), evenodd: true });
  S.push({ d: hatch(G[0] - 10, G[1] - 10, G[0] + 64, G[1] + 64, 1.8, r), k: "hatch", clip: "rim" });
  C.push({ id: "hub", d: circle(G[0], G[1], 11) });
  S.push({ d: hatch(G[0] - 11, G[1] - 11, G[0] + 11, G[1] + 11, 1.6, r, -38), k: "hatch", clip: "hub" });
  // the pinion that the wheel drives
  const ang = -0.62;
  const P: Pt = [G[0] + Math.cos(ang) * 80, G[1] + Math.sin(ang) * 80];
  S.push({ d: circle(P[0], P[1], 20), k: "guide" });
  S.push({ d: teeth(P, 15, 23, 9, 0.2), k: "bold" });
  S.push({ d: circle(P[0], P[1], 5, 20), k: "line" });
  C.push({ id: "pin", d: circle(P[0], P[1], 15) });
  S.push({ d: hatch(P[0] - 2, P[1] - 2, P[0] + 16, P[1] + 16, 1.8, r), k: "hatch", clip: "pin" });
  // a box of counted stones, as in a road-measuring cart
  const bx = 226;
  const by = 160;
  S.push({ d: poly([[bx, by], [bx + 56, by], [bx + 56, by + 36], [bx, by + 36]], true), k: "line" });
  S.push({ d: poly([[bx, by], [bx + 10, by - 8], [bx + 66, by - 8], [bx + 56, by]]) + seg([bx + 66, by - 8], [bx + 66, by + 28]) + seg([bx + 66, by + 28], [bx + 56, by + 36]), k: "line" });
  C.push({ id: "box", d: poly([[bx + 56, by], [bx + 66, by - 8], [bx + 66, by + 28], [bx + 56, by + 36]], true) });
  S.push({ d: hatch(bx + 54, by - 10, bx + 68, by + 38, 1.7, r), k: "hatch", clip: "box" });
  const stones: Pt[] = [
    [bx + 12, by + 28],
    [bx + 22, by + 30],
    [bx + 32, by + 28],
    [bx + 42, by + 30],
    [bx + 17, by + 21],
    [bx + 28, by + 21],
    [bx + 38, by + 22],
    [bx + 24, by + 13],
  ];
  stones.forEach(([x, y]) => S.push({ d: oval(x, y, 4.6, 3.4, r() * 1.2), k: "line" }));
  S.push({ d: oval(bx + 30, by - 26, 4.6, 3.4, 0.4), k: "line" });
  S.push({ d: seg([bx + 30, by - 44], [bx + 30, by - 33]) + seg([bx + 27, by - 40], [bx + 30, by - 33]) + seg([bx + 33, by - 40], [bx + 30, by - 33]), k: "guide" });
  return { strokes: S, clips: C, masks: [], notes: [{ x: 292, y: 44, text: "il conto dei giorni" }] };
}

function hourglass(): Study {
  const r = rng(5);
  const S: Stroke[] = [];
  const C: Shape[] = [];
  const cx = 150;
  const top = 30;
  const bot = 182;
  const neck = (top + bot) / 2;
  // construction: axis, levels, and the compass arcs that set each bulb
  S.push({ d: seg([cx, 8], [cx, 204]), k: "guide" });
  S.push({ d: seg([70, top], [230, top]) + seg([70, bot], [230, bot]) + seg([96, neck], [204, neck]), k: "guide" });
  S.push({ d: circle(cx, neck - 38, 40) + circle(cx, neck + 38, 40), k: "guide" });
  // the plates, as ellipses in perspective, with their thickness
  for (const y of [top, bot]) {
    const up = y === top;
    S.push({ d: oval(cx, y, 56, 9), k: "bold" });
    S.push({ d: smooth(ell(cx, y + (up ? -7 : 7), 56, 9, 0, up ? Math.PI : 0, up ? Math.PI * 2 : Math.PI, 30)), k: "line" });
    S.push({ d: seg([cx - 56, y], [cx - 56, y + (up ? -7 : 7)]) + seg([cx + 56, y], [cx + 56, y + (up ? -7 : 7)]), k: "line" });
  }
  // turned posts with beads
  for (const x of [cx - 46, cx + 46]) {
    S.push({ d: seg([x - 2.6, top + 6], [x - 2.6, bot - 6]) + seg([x + 2.6, top + 6], [x + 2.6, bot - 6]), k: "line" });
    for (const y of [top + 12, neck, bot - 12]) S.push({ d: oval(x, y, 4.6, 3.4), k: "line" });
    C.push({ id: `post${x}`, d: poly([[x, top + 6], [x + 2.6, top + 6], [x + 2.6, bot - 6], [x, bot - 6]], true) });
    S.push({ d: hatch(x - 1, top, x + 4, bot, 1.8, r), k: "hatch", clip: `post${x}` });
  }
  S.push({ d: seg([cx, top + 9], [cx, bot - 9]), k: "fine" });
  // the glass
  const right: Pt[] = [
    [cx + 30, top + 6],
    [cx + 34, top + 22],
    [cx + 28, top + 44],
    [cx + 12, neck - 10],
    [cx + 3, neck],
    [cx + 12, neck + 10],
    [cx + 28, bot - 44],
    [cx + 34, bot - 22],
    [cx + 30, bot - 6],
  ];
  const left = right.map(([x, y]) => [2 * cx - x, y] as Pt);
  S.push({ d: smooth(right), k: "bold" });
  S.push({ d: smooth(left), k: "bold" });
  S.push({ d: smooth(left.slice(1, 4).map(([x, y]) => [x + 6, y + 2] as Pt)), k: "fine" });
  const glass = poly([...right, ...[...left].reverse()], true);
  // sand above, the falling thread, the cone below
  const sandTop = top + 40;
  S.push({ d: smooth(ell(cx, sandTop, 26, 4, 0, 0, Math.PI * 2, 30)), k: "line" });
  C.push({ id: "upper", d: poly([[cx - 40, sandTop], [cx + 40, sandTop], [cx + 6, neck], [cx - 6, neck]], true) });
  S.push({ d: hatch(cx - 30, sandTop, cx + 30, neck, 1.7, r), k: "hatch", clip: "upper" });
  S.push({ d: seg([cx, neck], [cx, bot - 30]), k: "fine" });
  const cone: Pt[] = [
    [cx - 32, bot - 8],
    [cx - 14, bot - 20],
    [cx, bot - 30],
    [cx + 14, bot - 20],
    [cx + 32, bot - 8],
  ];
  S.push({ d: smooth(cone), k: "line" });
  C.push({ id: "pile", d: poly([...cone, [cx + 32, bot], [cx - 32, bot]], true) });
  S.push({ d: hatch(cx - 34, bot - 32, cx + 34, bot, 1.6, r), k: "hatch", clip: "pile" });
  // the shadow side of the glass
  C.push({ id: "glass", d: glass });
  S.push({ d: hatch(cx + 16, top, cx + 36, bot, 2.2, r, -38), k: "hatch", clip: "glass" });
  return { strokes: S, clips: C, masks: [], notes: [{ x: 90, y: 112, text: "la misura del tempo" }] };
}

function cloud(): Study {
  const r = rng(2);
  const S: Stroke[] = [];
  const C: Shape[] = [];
  const M: Shape[] = [];
  const sun: Pt = [196, 74];
  // the cloud: a row of billows over a flat base, each with a curl inside
  const billows: [number, number, number][] = [
    [62, 140, 24],
    [98, 118, 30],
    [142, 108, 30],
    [184, 116, 28],
    [222, 128, 24],
    [252, 144, 18],
  ];
  const edge: Pt[] = [[36, 160]];
  billows.forEach(([x, y, rad]) => {
    ell(x, y, rad, rad * 0.92, 0, Math.PI * 1.05, Math.PI * 1.95, 10).forEach((p) => edge.push(p));
  });
  edge.push([272, 160]);
  const outline = smooth(edge);
  const body = poly([...edge, [272, 172], [36, 172]], true);
  M.push({ id: "front", d: body });
  // the Sun behind it: construction, disk and long rays, all hidden behind the cloud
  S.push({ d: seg([sun[0] - 60, sun[1]], [sun[0] + 60, sun[1]]) + seg([sun[0], sun[1] - 60], [sun[0], sun[1] + 40]), k: "guide", mask: "front" });
  S.push({ d: circle(sun[0], sun[1], 34), k: "bold", mask: "front" });
  S.push({ d: radial(sun[0], sun[1], 40, 70, 36, r), k: "fine", mask: "front" });
  C.push({ id: "limb", d: circle(sun[0], sun[1], 33.4) + circle(sun[0] - 5, sun[1] - 5, 31), evenodd: true });
  S.push({ d: hatch(sun[0] - 34, sun[1] - 34, sun[0] + 34, sun[1] + 34, 2.1, r), k: "hatch", clip: "limb", mask: "front" });
  S.push({ d: outline, k: "bold" });
  billows.forEach(([x, y, rad], i) => {
    S.push({ d: spiral(x + rad * 0.15, y + rad * 0.25, rad * 0.55, 1.4, i % 2 ? 1 : -1, -Math.PI / 2), k: "line" });
    S.push({ d: smooth(ell(x, y + rad * 0.45, rad * 0.85, rad * 0.35, 0, 0.2, Math.PI - 0.2, 14)), k: "fine" });
  });
  S.push({ d: seg([36, 160], [272, 160]), k: "line" });
  // shade on the underside of the billows, crossed where it is darkest
  C.push({ id: "cloud", d: body });
  S.push({ d: hatch(36, 118, 272, 166, 2, r), k: "hatch", clip: "cloud" });
  C.push({ id: "base", d: poly([[36, 148], [272, 148], [272, 166], [36, 166]], true) });
  S.push({ d: hatch(36, 146, 272, 166, 2.4, r, -38), k: "hatch", clip: "base" });
  // rain below, in long fine strokes
  S.push({ d: hatch(60, 168, 250, 206, 7, r, 104), k: "fine" });
  return { strokes: S, clips: C, masks: M, notes: [{ x: 118, y: 40, text: "il sole velato" }] };
}

const BUILD: Record<SketchKind, () => Study> = { observe, butterfly, gear, hourglass, cloud };

// ---------- drawing on scroll ----------

// Windows on the scroll progress of the drawing (0: it enters at the bottom, 1: it leaves at the top).
const IN: [number, number] = [0.08, 0.4];
const OUT: [number, number] = [0.64, 0.88];
const NOTE_IN: [number, number] = [0.38, 0.46];
const NOTE_OUT: [number, number] = [0.6, 0.66];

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
  return <motion.path {...props} style={{ pathLength, pathOffset: erased, opacity }} />;
}

// A note in mirror writing. It appears from right to left, the way it was written.
function MirrorNote({ note, p, uid, k, still }: { note: Note; p: MotionValue<number>; uid: string; k: number; still: boolean }) {
  const W = 130;
  const drawn = useTransform(p, NOTE_IN, [0, 1], { clamp: true });
  const erased = useTransform(p, NOTE_OUT, [0, 1], { clamp: true });
  const x = useTransform(() => note.x - W * drawn.get());
  const width = useTransform(() => Math.max(0, W * (drawn.get() - erased.get())));
  const id = `${uid}note${k}`;
  return (
    <>
      <clipPath id={id}>{still ? <rect x={note.x - W} y={note.y - 12} width={W} height={16} /> : <motion.rect x={x} y={note.y - 12} width={width} height={16} />}</clipPath>
      <g clipPath={`url(#${id})`}>
        <text className="sk-note" transform={`translate(${note.x} ${note.y}) scale(-1 1)`}>
          {note.text}
        </text>
      </g>
    </>
  );
}

export function Sketch({ kind, className }: { kind: SketchKind; className?: string }) {
  const still = useReducedMotion() ?? false;
  const ref = useRef<HTMLDivElement>(null);
  const uid = `sk${useId().replace(/[^a-zA-Z0-9]/g, "")}`;
  const study = useMemo(() => BUILD[kind](), [kind]);
  const { scrollYProgress: p } = useScroll({ target: ref, offset: ["start end", "end start"] });
  const paper = useTransform(p, [0.02, 0.1, 0.9, 0.98], [0, 1, 1, 0]);
  return (
    <div ref={ref} className={`sketch${className ? ` ${className}` : ""}`} aria-hidden="true">
      <svg viewBox="0 0 300 210">
        <defs>
          <radialGradient id={`${uid}paper`} cx="45%" cy="40%" r="75%">
            <stop offset="0" stopColor="#f1e6cc" />
            <stop offset="0.6" stopColor="#e6d5b2" />
            <stop offset="1" stopColor="#cdb488" />
          </radialGradient>
          <radialGradient id={`${uid}fox`}>
            <stop offset="0" stopColor="#a07a48" stopOpacity="0.16" />
            <stop offset="1" stopColor="#a07a48" stopOpacity="0" />
          </radialGradient>
          <filter id={`${uid}deckle`} x="-4%" y="-4%" width="108%" height="108%">
            <feTurbulence type="fractalNoise" baseFrequency={0.05} numOctaves={3} seed={4} result="n" />
            <feDisplacementMap in="SourceGraphic" in2="n" scale={7} />
          </filter>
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
        <motion.g style={still ? undefined : { opacity: paper }}>
          <rect x="6" y="6" width="288" height="198" rx="2" fill={`url(#${uid}paper)`} filter={`url(#${uid}deckle)`} />
          <ellipse cx="62" cy="168" rx="34" ry="24" fill={`url(#${uid}fox)`} />
          <ellipse cx="258" cy="34" rx="26" ry="18" fill={`url(#${uid}fox)`} />
        </motion.g>
        <g filter={`url(#${uid}ink)`}>
          {study.strokes.map((s, i) => (
            <Line key={i} s={s} p={p} i={i} n={study.strokes.length} uid={uid} still={still} />
          ))}
          {study.notes.map((note, k) => (
            <MirrorNote key={k} note={note} p={p} uid={uid} k={k} still={still} />
          ))}
        </g>
      </svg>
    </div>
  );
}
