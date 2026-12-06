import { motion, useReducedMotion } from "motion/react";

// A stylized Sun. Sunspots ride across the disk as the Sun rotates; they sit at mid-latitudes
// (the butterfly band), never at the poles. Decorative only — no data is encoded here.
const R = 200;

const SPOTS = [
  { lat: 22, size: 13, delay: 0, dur: 46 },
  { lat: -17, size: 10, delay: 9, dur: 52 },
  { lat: 12, size: 8, delay: 18, dur: 44 },
  { lat: -26, size: 7, delay: 27, dur: 50 },
  { lat: 8, size: 11, delay: 35, dur: 48 },
  { lat: -9, size: 6, delay: 5, dur: 42 },
];

function Spot({ size }: { size: number }) {
  return (
    <g>
      <ellipse rx={size * 1.9} ry={size * 1.5} fill="#7a2a08" opacity={0.55} />
      <ellipse rx={size} ry={size * 0.8} fill="#2a0d04" />
      <ellipse cx={size * 2.4} cy={size * 0.6} rx={size * 0.9} ry={size * 0.7} fill="#7a2a08" opacity={0.5} />
      <ellipse cx={size * 2.4} cy={size * 0.6} rx={size * 0.45} ry={size * 0.35} fill="#2a0d04" />
    </g>
  );
}

export function SunDisk() {
  const reduce = useReducedMotion();
  return (
    <svg viewBox="-260 -260 520 520" role="img" aria-label="Illustration of the Sun with sunspot groups at middle latitudes">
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
        <clipPath id="disk">
          <circle r={R} />
        </clipPath>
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
          const y = -R * Math.sin((lat * Math.PI) / 180);
          const half = R * Math.cos((lat * Math.PI) / 180);
          return <line key={lat} x1={-half} x2={half} y1={y} y2={y} strokeDasharray={lat === 0 ? "none" : "3 6"} />;
        })}
      </g>

      <g clipPath="url(#disk)">
        {SPOTS.map((s, i) => {
          const y = -R * Math.sin((s.lat * Math.PI) / 180);
          const half = R * Math.cos((s.lat * Math.PI) / 180);
          if (reduce) {
            const x = (-0.5 + i / SPOTS.length) * half;
            return (
              <g key={i} transform={`translate(${x} ${y})`}>
                <Spot size={s.size} />
              </g>
            );
          }
          return (
            <motion.g
              key={i}
              initial={{ x: -half - 40, y, opacity: 0 }}
              animate={{ x: [-half - 40, half + 40], opacity: [0, 1, 1, 0] }}
              transition={{ duration: s.dur, delay: s.delay, repeat: Infinity, ease: "linear", times: [0, 0.15, 0.85, 1] }}
            >
              <Spot size={s.size} />
            </motion.g>
          );
        })}
      </g>

      <circle r={R} fill="none" stroke="#ffd9a0" strokeOpacity={0.35} />
      <g fontFamily="IBM Plex Mono, monospace" fontSize="11" fill="#8e8698">
        <text x={R + 14} y={-R * Math.sin(Math.PI / 6) + 4}>+30°</text>
        <text x={R + 14} y={4}>0°</text>
        <text x={R + 14} y={R * Math.sin(Math.PI / 6) + 4}>−30°</text>
      </g>
    </svg>
  );
}
