import { useMemo, useRef } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import * as THREE from "three";

// A small three.js picture for each week's goal, shown under the About syllabus. Loaded lazily, so
// three.js only downloads when a reader points at a week. Every scene is a sketch, not data.

const AMBER = new THREE.Color("#ff8a1f");
const GOLD = new THREE.Color("#ffc56b");
const NORTH = new THREE.Color("#ff9a3c");
const SOUTH = new THREE.Color("#66c6e4");
const VIOLET = new THREE.Color("#b59cff");
const MUTED = new THREE.Color("#4a4458");

// Fixed pseudo-random numbers, so a scene looks the same every time it opens.
function rand(seed: number) {
  let s = seed;
  return () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
}

function Sun({ r = 1, color = AMBER, spin = 0.15 }: { r?: number; color?: THREE.Color; spin?: number }) {
  const ref = useRef<THREE.Mesh>(null);
  useFrame((_, dt) => {
    if (ref.current) ref.current.rotation.y += dt * spin;
  });
  return (
    <mesh ref={ref}>
      <sphereGeometry args={[r, 48, 32]} />
      <meshStandardMaterial color={color} emissive={color} emissiveIntensity={0.55} roughness={0.8} />
    </mesh>
  );
}

// Point on a sphere of radius r at latitude and longitude in degrees.
function onSphere(r: number, lat: number, lon: number) {
  const a = THREE.MathUtils.degToRad(lat);
  const b = THREE.MathUtils.degToRad(lon);
  return new THREE.Vector3(r * Math.cos(a) * Math.sin(b), r * Math.sin(a), r * Math.cos(a) * Math.cos(b));
}

// Week 1: groups appear one at a time on the Sun; each appearance is one event.
function Events() {
  const group = useRef<THREE.Group>(null);
  const spots = useMemo(() => {
    const rnd = rand(7);
    return Array.from({ length: 18 }, (_, i) => {
      const north = i % 2 === 0;
      const lat = (north ? 1 : -1) * (8 + rnd() * 22);
      return { pos: onSphere(1.01, lat, -70 + rnd() * 140), t0: rnd() * 6, color: north ? NORTH : SOUTH };
    });
  }, []);
  const meshes = useRef<(THREE.Mesh | null)[]>([]);
  useFrame(({ clock }) => {
    const t = clock.elapsedTime % 6;
    spots.forEach((s, i) => {
      const m = meshes.current[i];
      if (!m) return;
      const age = (t - s.t0 + 6) % 6;
      const k = age < 0.25 ? age / 0.25 : Math.max(0, 1 - (age - 0.25) / 2.5);
      m.scale.setScalar(0.001 + k);
    });
    if (group.current) group.current.rotation.y = Math.sin(clock.elapsedTime * 0.2) * 0.25;
  });
  return (
    <group ref={group} rotation={[0.16, 0, 0]}>
      <Sun spin={0} />
      {spots.map((s, i) => (
        <mesh key={i} position={s.pos} ref={(m) => void (meshes.current[i] = m)}>
          <sphereGeometry args={[0.07, 12, 8]} />
          <meshBasicMaterial color={s.color} />
        </mesh>
      ))}
    </group>
  );
}

// Week 2: a rate that rises and falls, with events falling more often where it is high.
function RateCurve() {
  const N = 64;
  const rate = (x: number) => 1.6 * Math.exp(-((x + 0.3) ** 2) / 0.35);
  const curve = useMemo(() => {
    const pts = Array.from({ length: N }, (_, i) => {
      const x = -1.8 + (3.6 * i) / (N - 1);
      return new THREE.Vector3(x, rate(x / 1.8) - 0.8, 0);
    });
    return new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color: AMBER }));
  }, []);
  const ticks = useMemo(() => {
    const rnd = rand(11);
    const out: number[] = [];
    while (out.length < 40) {
      const x = -1 + 2 * rnd();
      if (rnd() * 1.6 < rate(x)) out.push(x * 1.8); // thinning: keep in proportion to the rate
    }
    return out;
  }, []);
  const g = useRef<THREE.Group>(null);
  useFrame(({ clock }) => {
    if (g.current) g.current.rotation.y = Math.sin(clock.elapsedTime * 0.4) * 0.35;
    const sweep = ((clock.elapsedTime * 0.6) % 4.4) - 2.2;
    g.current?.children.forEach((c) => {
      if (c.userData.x !== undefined) c.visible = c.userData.x < sweep;
    });
  });
  return (
    <group ref={g}>
      <primitive object={curve} />
      {ticks.map((x, i) => (
        <mesh key={i} position={[x, -1, 0]} userData={{ x }}>
          <boxGeometry args={[0.025, 0.3, 0.025]} />
          <meshBasicMaterial color={GOLD} />
        </mesh>
      ))}
    </group>
  );
}

// Week 3: a hidden belt in each hemisphere drifts toward the equator.
function Belts() {
  const n = useRef<THREE.Mesh>(null);
  const s = useRef<THREE.Mesh>(null);
  useFrame(({ clock }) => {
    const lat = 32 - ((clock.elapsedTime * 4) % 26);
    const a = THREE.MathUtils.degToRad(lat);
    for (const [m, sign] of [[n.current, 1], [s.current, -1]] as const) {
      if (!m) continue;
      m.position.y = sign * Math.sin(a) * 1.02;
      m.scale.setScalar(Math.cos(a));
    }
  });
  return (
    <group rotation={[0.35, 0, 0.1]}>
      <Sun color={new THREE.Color("#7a3a10")} spin={0.1} />
      <mesh ref={n} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[1.02, 0.045, 12, 64]} />
        <meshBasicMaterial color={NORTH} />
      </mesh>
      <mesh ref={s} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[1.02, 0.045, 12, 64]} />
        <meshBasicMaterial color={SOUTH} />
      </mesh>
    </group>
  );
}

// Weeks 4 and 8: models compete on held-out cycles; the best bar lights up.
function Scoreboard({ accent }: { accent: THREE.Color }) {
  const heights = [0.9, 1.5, 1.15, 1.8, 1.3];
  const best = heights.indexOf(Math.max(...heights));
  const bars = useRef<(THREE.Mesh | null)[]>([]);
  const g = useRef<THREE.Group>(null);
  useFrame(({ clock }) => {
    const k = Math.min(1, clock.elapsedTime / 1.6);
    const e = 1 - (1 - k) ** 3;
    bars.current.forEach((b, i) => {
      if (!b) return;
      const h = Math.max(0.01, heights[i] * e);
      b.scale.y = h;
      b.position.y = -1 + h / 2;
    });
    if (g.current) g.current.rotation.y = -0.5 + Math.sin(clock.elapsedTime * 0.3) * 0.2;
  });
  return (
    <group ref={g}>
      {heights.map((_, i) => (
        <mesh key={i} position={[(i - 2) * 0.55, -1, 0]} ref={(m) => void (bars.current[i] = m)}>
          <boxGeometry args={[0.38, 1, 0.38]} />
          <meshStandardMaterial color={i === best ? accent : MUTED} emissive={i === best ? accent : MUTED} emissiveIntensity={i === best ? 0.6 : 0.15} />
        </mesh>
      ))}
    </group>
  );
}

// Week 5: a small neural network replaces the fixed belt shape.
function Network() {
  const layers = [3, 5, 5, 1];
  const nodes = useMemo(
    () => layers.flatMap((n, l) => Array.from({ length: n }, (_, i) => new THREE.Vector3((l - 1.5) * 0.95, (i - (n - 1) / 2) * 0.44, 0))),
    [],
  );
  const lines = useMemo(() => {
    const pts: THREE.Vector3[] = [];
    let start = 0;
    for (let l = 0; l < layers.length - 1; l++) {
      const next = start + layers[l];
      for (let a = 0; a < layers[l]; a++) for (let b = 0; b < layers[l + 1]; b++) pts.push(nodes[start + a], nodes[next + b]);
      start = next;
    }
    return new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color: VIOLET, transparent: true, opacity: 0.25 }));
  }, [nodes]);
  const meshes = useRef<(THREE.Mesh | null)[]>([]);
  const g = useRef<THREE.Group>(null);
  useFrame(({ clock }) => {
    const wave = (clock.elapsedTime * 1.2) % (layers.length + 1);
    nodes.forEach((p, i) => {
      const l = Math.round(p.x / 0.95 + 1.5);
      const k = Math.max(0, 1 - Math.abs(wave - l));
      meshes.current[i]?.scale.setScalar(1 + 0.6 * k);
    });
    if (g.current) g.current.rotation.y = Math.sin(clock.elapsedTime * 0.3) * 0.4;
  });
  return (
    <group ref={g}>
      <primitive object={lines} />
      {nodes.map((p, i) => (
        <mesh key={i} position={p} ref={(m) => void (meshes.current[i] = m)}>
          <sphereGeometry args={[0.09, 16, 12]} />
          <meshBasicMaterial color={i === nodes.length - 1 ? GOLD : VIOLET} />
        </mesh>
      ))}
    </group>
  );
}

// Week 6: does one emergence make the next more likely? Each event sends out a ripple.
function Memory() {
  const xs = [-1.6, -0.9, -0.55, 0.4, 0.7, 1.5];
  const rings = useRef<(THREE.Mesh | null)[]>([]);
  useFrame(({ clock }) => {
    const t = clock.elapsedTime % 4;
    xs.forEach((_, i) => {
      const r = rings.current[i];
      if (!r) return;
      const age = (t - i * 0.55 + 4) % 4;
      r.scale.setScalar(0.2 + age * 0.6);
      (r.material as THREE.MeshBasicMaterial).opacity = Math.max(0, 0.7 - age * 0.35);
    });
  });
  return (
    <group rotation={[-0.9, 0, 0]}>
      {xs.map((x, i) => (
        <group key={i} position={[x, 0, 0]}>
          <mesh>
            <sphereGeometry args={[0.08, 16, 12]} />
            <meshBasicMaterial color={GOLD} />
          </mesh>
          <mesh ref={(m) => void (rings.current[i] = m)}>
            <ringGeometry args={[0.28, 0.31, 48]} />
            <meshBasicMaterial color={VIOLET} transparent side={THREE.DoubleSide} />
          </mesh>
        </group>
      ))}
    </group>
  );
}

// Week 7: a lens sweeps the model, looking for a win that comes from the wrong place.
function Diagnostics() {
  const lens = useRef<THREE.Group>(null);
  useFrame(({ clock }) => {
    const t = clock.elapsedTime * 0.7;
    if (lens.current) lens.current.position.set(Math.sin(t) * 0.7, Math.sin(t * 1.7) * 0.45, 1.2);
  });
  return (
    <group>
      <mesh rotation={[0.3, 0, 0]}>
        <sphereGeometry args={[1, 18, 12]} />
        <meshBasicMaterial color={VIOLET} wireframe transparent opacity={0.35} />
      </mesh>
      <group ref={lens}>
        <mesh>
          <torusGeometry args={[0.32, 0.035, 12, 48]} />
          <meshBasicMaterial color={GOLD} />
        </mesh>
        <mesh position={[0.3, -0.3, 0]} rotation={[0, 0, Math.PI / 4]}>
          <cylinderGeometry args={[0.03, 0.03, 0.35, 8]} />
          <meshBasicMaterial color={GOLD} />
        </mesh>
      </group>
    </group>
  );
}

function SceneFor({ week }: { week: number }) {
  switch (week) {
    case 1: return <Events />;
    case 2: return <RateCurve />;
    case 3: return <Belts />;
    case 4: return <Scoreboard accent={GOLD} />;
    case 5: return <Network />;
    case 6: return <Memory />;
    case 7: return <Diagnostics />;
    default: return <Scoreboard accent={VIOLET} />;
  }
}

export default function WeekScene({ week, still }: { week: number; still: boolean }) {
  return (
    <Canvas
      // A new key remounts the scene, so each week's animation starts from its beginning.
      key={week}
      dpr={[1, 2]}
      frameloop={still ? "demand" : "always"}
      camera={{ position: [0, 0, 4.2], fov: 42 }}
      gl={{ antialias: true, alpha: true }}
      aria-hidden="true"
    >
      <ambientLight intensity={0.6} />
      <pointLight position={[3, 3, 4]} intensity={30} />
      <SceneFor week={week} />
    </Canvas>
  );
}
