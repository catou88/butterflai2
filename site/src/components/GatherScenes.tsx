import { lazy, Suspense, useRef, type ReactNode } from "react";
import { motion, useInView, useReducedMotion, useScroll, useTransform, type MotionValue } from "motion/react";
import type { StageKind } from "./GatherStage";

// three.js loads only when the first scene comes near the screen.
const GatherStage = lazy(() => import("./GatherStage"));

// Week 1, "How the data was gathered": three scenes that play as the reader scrolls past them.
// 1. An observer draws the spots on a projected image of the Sun.
// 2. A photoheliograph exposes a glass plate.
// 3. A glass sheet with a grid of squares measures one spot on the plate.
// Each scene fades in, plays its action while it crosses the middle of the screen, and fades out again.
// The 3D scenes are illustrations; the years and the measured values come from the catalog.


// Scroll progress of one scene through the screen: 0 when it enters at the bottom, 1 when it leaves at the top.
function useScene(still: boolean) {
  const ref = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start end", "end start"] });
  // With reduced motion, every scene shows its finished state.
  const fixed = useTransform(scrollYProgress, () => 0.55);
  return { ref, p: still ? fixed : scrollYProgress };
}

function Stage({ kind, p, still, lat, cmd, children }: { kind: StageKind; p: MotionValue<number>; still: boolean; lat: number; cmd: number; children?: ReactNode }) {
  const box = useRef<HTMLDivElement>(null);
  const near = useInView(box, { margin: "300px 0px", once: true });
  return (
    <div ref={box} className="gs-stage">
      {near && (
        <Suspense fallback={null}>
          <GatherStage kind={kind} p={p} lat={lat} cmd={cmd} still={still} />
        </Suspense>
      )}
      {children}
    </div>
  );
}

function Scene({ p, still, title, years, children, art }: { p: MotionValue<number>; still: boolean; title: string; years: string; children: ReactNode; art: ReactNode }) {
  const opacity = useTransform(p, [0, 0.18, 0.8, 1], [0, 1, 1, 0]);
  const y = useTransform(p, [0, 0.18, 0.8, 1], [48, 0, 0, -32]);
  const blur = useTransform(p, [0, 0.2, 0.8, 1], ["blur(6px)", "blur(0px)", "blur(0px)", "blur(4px)"]);
  return (
    <motion.figure className="gs-scene" style={still ? undefined : { opacity, y, filter: blur }}>
      <div className="gs-art">{art}</div>
      <figcaption>
        <span className="gs-years">{years}</span>
        <h4>{title}</h4>
        <p>{children}</p>
      </figcaption>
    </motion.figure>
  );
}

// The values the measurement gives, over the 3D plate.
function Readout({ p, still, lat, area }: { p: MotionValue<number>; still: boolean; lat: number; area: number }) {
  const opacity = useTransform(p, [0.44, 0.5], [0, 1]);
  return (
    <motion.dl className="gs-readout" style={still ? undefined : { opacity }}>
      <dt>latitude</dt>
      <dd>{lat.toFixed(1)}°</dd>
      <dt>corrected area</dt>
      <dd>{Math.round(area).toLocaleString("en-US")} MSH</dd>
    </motion.dl>
  );
}

export interface GatherProps {
  years: Record<string, [number, number]>;
  group: string;
  day: string;
  lat: number;
  cmd: number;
  area: number;
}

export function GatherScenes({ years, group, day, lat, cmd, area }: GatherProps) {
  const still = useReducedMotion() ?? false;
  const a = useScene(still);
  const b = useScene(still);
  const c = useScene(still);
  const span = (k: string) => (years[k] ? `${years[k][0]}–${years[k][1]}` : "");
  return (
    <div className="gs">
      <div ref={a.ref}>
        <Scene p={a.p} still={still} title="Drawing" years={span("SC")} art={<Stage kind="draw" p={a.p} still={still} lat={lat} cmd={cmd} />}>
          A small telescope made an image of the Sun on a card. The observer drew each spot on that image. The oldest rows in the catalog come from drawings like these.
        </Scene>
      </div>
      <div ref={b.ref}>
        <Scene p={b.p} still={still} title="Photography" years={span("GPR")} art={<Stage kind="photo" p={b.p} still={still} lat={lat} cmd={cmd} />}>
          A photoheliograph is a telescope with a camera. It made a photograph of the Sun on a glass plate. The plate is a negative: the Sun is dark and the spots are light. Stations in Greenwich, at the Cape of Good Hope, in Kodaikanal and in Mauritius
          took plates on almost every day.
        </Scene>
      </div>
      <div ref={c.ref}>
        <Scene p={c.p} still={still} title="Measurement" years={`${span("GPR")} · DPD ${span("DPD")}`} art={<Stage kind="measure" p={c.p} still={still} lat={lat} cmd={cmd}><Readout p={c.p} still={still} lat={lat} area={area} /></Stage>}>
          A person put a glass sheet with small squares on the plate and counted the squares on each spot. A micrometer gave the position of the spot. Near the edge of the
          disk a spot looks narrow, so the area was corrected. Later, the Debrecen catalog used software for these measurements. The values shown are for group {group} on {day}.
        </Scene>
      </div>
    </div>
  );
}
