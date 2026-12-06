import { motion, useReducedMotion } from "motion/react";
import type { WeekInfo } from "../content/program";
import { href } from "../router";

// A small orbit: one spot circling a sun. Static under reduced motion.
function Orbit({ dim }: { dim?: boolean }) {
  const reduce = useReducedMotion();
  return (
    <svg className="orbit" viewBox="-75 -75 150 150" aria-hidden="true">
      <circle r={60} fill="none" stroke="#2a2634" strokeDasharray="2 5" />
      <circle r={20} fill={dim ? "#2a2634" : "url(#orbitSun)"} />
      <defs>
        <radialGradient id="orbitSun">
          <stop offset="0" stopColor="#fff1c9" />
          <stop offset="0.6" stopColor="#ffb347" />
          <stop offset="1" stopColor="#e8590c" />
        </radialGradient>
      </defs>
      {!dim && (
        <motion.g animate={reduce ? undefined : { rotate: 360 }} transition={{ duration: 14, repeat: Infinity, ease: "linear" }}>
          <circle cx={60} cy={0} r={4} fill="#ffc56b" />
        </motion.g>
      )}
    </svg>
  );
}

export function WeekPlaceholder({ week }: { week: WeekInfo }) {
  const blank = week.status === "blank";
  return (
    <section className="stub">
      <div className="wrap">
        <div className="stub-inner">
          <Orbit dim={blank} />
          <span className="label" style={blank ? { color: "var(--muted)" } : undefined}>
            Week {week.number} · Phase {week.phase}
            {week.homework ? ` · ${week.homework}` : ""}
          </span>
          <h2>{week.title}</h2>
          {blank ? (
            <p>This week has no content yet. It stays empty on purpose until the work is done.</p>
          ) : (
            <>
              <p>
                <strong>Deliverable:</strong> {week.deliverable}.
              </p>
              <p style={{ fontSize: ".92rem" }}>Key ideas: {week.topic}</p>
              <p className="chip" style={{ margin: "0 auto" }}>
                <i />
                Homework submitted · write-up coming soon
              </p>
            </>
          )}
          <a className="btn" href={href({ page: "week", week: 1 })} style={{ marginTop: "1rem" }}>
            Go to Week 1 →
          </a>
        </div>
      </div>
    </section>
  );
}
