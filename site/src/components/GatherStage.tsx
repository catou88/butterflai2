import { useEffect, useMemo, useRef } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import type { MotionValue } from "motion/react";
import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";

// Three small three.js stages for "How the data was gathered" on Week 1. Each one is driven by the
// scroll progress of its scene (0 → 1) and renders only when that progress changes.
// The objects are illustrations. The Sun images use limb darkening and granulation so that they look
// like the real disk; the glass plates are negatives, as the historical plates were.

export type StageKind = "draw" | "photo" | "measure";

// ---------------------------------------------------------------- textures (made once, kept)

const cache = new Map<string, THREE.Texture>();
function canvasTexture(key: string, size: number, paint: (g: CanvasRenderingContext2D, n: number) => void, srgb = true) {
  const hit = cache.get(key);
  if (hit) return hit;
  const c = document.createElement("canvas");
  c.width = c.height = size;
  const g = c.getContext("2d")!;
  paint(g, size);
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  cache.set(key, t);
  return t;
}

// Fixed pseudo-random numbers, so every visit draws the same Sun.
function rng(seed: number) {
  let s = seed;
  return () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
}

export interface Spot {
  x: number; // unit-disk coordinates, x to the right, y up
  y: number;
  r: number; // radius of the penumbra, in disk radii
  squeeze: number; // foreshortening across the disk (1 at the centre)
}

// Spots on the example day. The first one is the measured group; the others are background groups.
export function spotsFor(lat: number, cmd: number): Spot[] {
  const la = (lat * Math.PI) / 180;
  const lo = (cmd * Math.PI) / 180;
  const main = { x: Math.cos(la) * Math.sin(lo), y: Math.sin(la), r: 0.075, squeeze: Math.max(0.35, Math.cos(la) * Math.cos(lo)) };
  return [
    main,
    { x: main.x + 0.07, y: main.y - 0.04, r: 0.035, squeeze: main.squeeze },
    { x: 0.32, y: -0.26, r: 0.05, squeeze: 0.85 },
    { x: 0.4, y: -0.22, r: 0.028, squeeze: 0.8 },
    { x: -0.12, y: 0.33, r: 0.03, squeeze: 0.9 },
    { x: 0.18, y: 0.2, r: 0.022, squeeze: 0.95 },
  ];
}

// The solar disk: limb darkening I(μ) = 1 − u(1 − μ), granulation and spots. `negative` turns it into a
// photographic plate: dark disk, light spots, clear glass around it.
function sunTexture(key: string, spots: Spot[], negative: boolean, faint = false) {
  return canvasTexture(`sun-${key}-${negative}-${faint}`, 1024, (g, n) => {
    const c = n / 2;
    const R = n * 0.47;
    const img = g.createImageData(n, n);
    const rand = rng(11);
    const grain = new Float32Array(n * n);
    for (let k = 0; k < 9000; k++) {
      // granulation: soft cells of slightly varied brightness
      const a = rand() * Math.PI * 2;
      const d = Math.sqrt(rand()) * R;
      const gx = Math.round(c + d * Math.cos(a));
      const gy = Math.round(c + d * Math.sin(a));
      const v = (rand() - 0.5) * 0.09;
      for (let dx = -3; dx <= 3; dx++)
        for (let dy = -3; dy <= 3; dy++) {
          const px = gx + dx;
          const py = gy + dy;
          if (px >= 0 && py >= 0 && px < n && py < n) grain[py * n + px] += v * Math.exp(-(dx * dx + dy * dy) / 5);
        }
    }
    for (let py = 0; py < n; py++)
      for (let px = 0; px < n; px++) {
        const x = (px - c) / R;
        const y = (c - py) / R;
        const rr = x * x + y * y;
        const i = (py * n + px) * 4;
        if (rr > 1) {
          if (negative) {
            img.data[i] = 210;
            img.data[i + 1] = 226;
            img.data[i + 2] = 232;
            img.data[i + 3] = 34;
          }
          continue;
        }
        const mu = Math.sqrt(1 - rr);
        let I = 1 - 0.62 * (1 - mu) + grain[py * n + px] * mu;
        for (const s of spots) {
          const dx = (x - s.x) / s.squeeze;
          const dy = y - s.y;
          const d = Math.sqrt(dx * dx + dy * dy) / s.r;
          if (d < 1) {
            const pen = 0.55 + 0.1 * Math.cos(Math.atan2(dy, dx) * 9) * (d > 0.5 ? 1 : 0); // radial filaments
            const umbra = 0.14;
            I *= d < 0.45 ? umbra : pen + (1 - pen) * Math.max(0, (d - 0.85) / 0.15);
          }
        }
        I = Math.max(0, Math.min(1.05, I));
        const edge = Math.min(1, Math.max(0, (1 - Math.sqrt(rr)) * 160)); // smooth limb
        if (negative) {
          const v = 1 - I;
          img.data[i] = 40 + 200 * v;
          img.data[i + 1] = 36 + 196 * v;
          img.data[i + 2] = 32 + 180 * v;
          img.data[i + 3] = 235 * edge + 34 * (1 - edge);
        } else {
          img.data[i] = Math.min(255, 255 * I * 1.02);
          img.data[i + 1] = Math.min(255, 255 * I * (0.78 + 0.16 * mu));
          img.data[i + 2] = Math.min(255, 255 * I * (0.42 + 0.3 * mu));
          img.data[i + 3] = 255 * edge * (faint ? 0.92 : 1);
        }
      }
    g.putImageData(img, 0, 0);
  });
}

function paperTexture() {
  return canvasTexture("paper", 512, (g, n) => {
    g.fillStyle = "#efe6d3";
    g.fillRect(0, 0, n, n);
    const r = rng(5);
    for (let k = 0; k < 2600; k++) {
      g.fillStyle = `rgba(${r() < 0.5 ? "120,100,70" : "255,255,245"},${0.03 + r() * 0.05})`;
      g.fillRect(r() * n, r() * n, 1 + r() * 3, 1);
    }
  });
}

function woodTexture() {
  return canvasTexture("wood", 512, (g, n) => {
    const r = rng(9);
    const grad = g.createLinearGradient(0, 0, n, 0);
    grad.addColorStop(0, "#3a2414");
    grad.addColorStop(1, "#2a190e");
    g.fillStyle = grad;
    g.fillRect(0, 0, n, n);
    for (let k = 0; k < 140; k++) {
      const y = r() * n;
      g.strokeStyle = `rgba(${r() < 0.5 ? "90,58,30" : "20,12,6"},${0.25 + r() * 0.3})`;
      g.lineWidth = 0.6 + r() * 1.8;
      g.beginPath();
      g.moveTo(0, y);
      for (let x = 0; x <= n; x += 32) g.lineTo(x, y + Math.sin(x / 60 + k) * 3 + (r() - 0.5) * 2);
      g.stroke();
    }
  });
}

function gridTexture() {
  return canvasTexture("grid", 1024, (g, n) => {
    g.clearRect(0, 0, n, n);
    const step = n / 64;
    for (let i = 0; i <= 64; i++) {
      g.strokeStyle = i % 8 === 0 ? "rgba(190,225,255,.55)" : "rgba(190,225,255,.22)";
      g.lineWidth = i % 8 === 0 ? 1.6 : 0.8;
      g.beginPath();
      g.moveTo(i * step, 0);
      g.lineTo(i * step, n);
      g.moveTo(0, i * step);
      g.lineTo(n, i * step);
      g.stroke();
    }
  });
}

function glowTexture() {
  return canvasTexture("glow", 256, (g, n) => {
    const grad = g.createRadialGradient(n / 2, n / 2, 0, n / 2, n / 2, n / 2);
    grad.addColorStop(0, "rgba(255,240,205,1)");
    grad.addColorStop(0.18, "rgba(255,200,120,.75)");
    grad.addColorStop(0.5, "rgba(255,140,40,.16)");
    grad.addColorStop(1, "rgba(255,120,20,0)");
    g.fillStyle = grad;
    g.fillRect(0, 0, n, n);
  });
}

// ---------------------------------------------------------------- shared materials and parts

const ease = (t: number) => 1 - Math.pow(1 - Math.min(1, Math.max(0, t)), 3);
const span = (p: number, a: number, b: number) => ease((p - a) / (b - a));

function useMaterials() {
  return useMemo(() => {
    const wood = woodTexture();
    wood.wrapS = wood.wrapT = THREE.RepeatWrapping;
    return {
      brass: new THREE.MeshStandardMaterial({ color: "#c39445", metalness: 0.95, roughness: 0.32 }),
      darkBrass: new THREE.MeshStandardMaterial({ color: "#6d5126", metalness: 0.9, roughness: 0.45 }),
      black: new THREE.MeshStandardMaterial({ color: "#151317", metalness: 0.4, roughness: 0.55 }),
      wood: new THREE.MeshStandardMaterial({ map: wood, color: "#d9b48a", roughness: 0.6, metalness: 0.05 }),
      lacquer: new THREE.MeshStandardMaterial({ color: "#3b2416", roughness: 0.4, metalness: 0.1 }),
      table: new THREE.MeshStandardMaterial({ map: wood, color: "#8d7764", roughness: 0.85 }),
      stone: new THREE.MeshStandardMaterial({ color: "#5d5a60", roughness: 0.92 }),
    };
  }, []);
}

// A soft studio room, blurred, for the metal and glass to reflect. Without it brass looks flat and dark.
function Studio({ intensity = 0.35 }: { intensity?: number }) {
  const { gl, scene } = useThree();
  useEffect(() => {
    const pm = new THREE.PMREMGenerator(gl);
    const room = new RoomEnvironment();
    const env = pm.fromScene(room, 0.04).texture;
    scene.environment = env;
    scene.environmentIntensity = intensity;
    return () => {
      scene.environment = null;
      env.dispose();
      room.dispose();
      pm.dispose();
    };
  }, [gl, scene, intensity]);
  return null;
}

// A soft spotlight aimed at one point. The target is not in the scene, so its matrix is set here.
function Lamp({ position, at, intensity = 14 }: { position: [number, number, number]; at: [number, number, number]; intensity?: number }) {
  const ref = useRef<THREE.SpotLight>(null);
  useEffect(() => {
    const l = ref.current;
    if (!l) return;
    l.target.position.set(...at);
    l.target.updateMatrixWorld();
  }, [at]);
  return <spotLight ref={ref} position={position} angle={0.45} penumbra={0.9} intensity={intensity} decay={1.4} color="#ffd9a8" castShadow shadow-bias={-0.0004} />;
}

// Re-render whenever the scroll progress changes.
function Driver({ p }: { p: MotionValue<number> }) {
  const invalidate = useThree((s) => s.invalidate);
  useEffect(() => p.on("change", () => invalidate()), [p, invalidate]);
  return null;
}

function Table({ m }: { m: ReturnType<typeof useMaterials> }) {
  return (
    <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
      <planeGeometry args={[14, 9]} />
      <primitive object={m.table} attach="material" />
    </mesh>
  );
}

// A tube along +Y with a dew shield at the top and an eyepiece at the bottom; its origin is the eyepiece.
function Refractor({ m, length, radius }: { m: ReturnType<typeof useMaterials>; length: number; radius: number }) {
  return (
    <group>
      <mesh position={[0, length / 2, 0]} castShadow material={m.brass}>
        <cylinderGeometry args={[radius, radius, length, 48]} />
      </mesh>
      <mesh position={[0, length + 0.12, 0]} castShadow material={m.darkBrass}>
        <cylinderGeometry args={[radius * 1.28, radius * 1.18, 0.3, 48, 1, true]} />
      </mesh>
      <mesh position={[0, length * 0.3, 0]} material={m.darkBrass}>
        <torusGeometry args={[radius * 1.04, radius * 0.12, 12, 48]} />
      </mesh>
      <mesh position={[0, length * 0.7, 0]} material={m.darkBrass}>
        <torusGeometry args={[radius * 1.04, radius * 0.12, 12, 48]} />
      </mesh>
      <mesh position={[0, -0.04, 0]} castShadow material={m.black}>
        <cylinderGeometry args={[radius * 0.42, radius * 0.5, 0.16, 32]} />
      </mesh>
    </group>
  );
}

function SunInSky({ position }: { position: [number, number, number] }) {
  const glow = glowTexture();
  return (
    <group position={position}>
      <sprite scale={[3.6, 3.6, 1]}>
        <spriteMaterial map={glow} blending={THREE.AdditiveBlending} depthWrite={false} transparent />
      </sprite>
      <mesh>
        <sphereGeometry args={[0.32, 32, 16]} />
        <meshBasicMaterial color="#fff1d0" toneMapped={false} />
      </mesh>
    </group>
  );
}

// Orient an object so that its +Y axis points along `dir`.
function quatTo(dir: THREE.Vector3) {
  return new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().normalize());
}

// ---------------------------------------------------------------- 1. drawing

function DrawStage({ p, spots }: { p: MotionValue<number>; spots: Spot[] }) {
  const m = useMaterials();
  const paper = paperTexture();
  const disk = sunTexture("draw", [], false, true);
  const pencil = useRef<THREE.Group>(null);
  const marks = useRef<(THREE.Mesh | null)[]>([]);
  const beam = useRef<THREE.MeshBasicMaterial>(null);
  const diskMat = useRef<THREE.MeshBasicMaterial>(null);
  const { camera } = useThree();

  const eye = new THREE.Vector3(-0.55, 1.0, 0.25);
  const dir = new THREE.Vector3(-0.72, 0.55, -0.42).normalize();
  const card = new THREE.Vector3(0.95, 1.05, 0);
  const cardRot = new THREE.Euler(0, -0.45, 0);
  const cardQ = new THREE.Quaternion().setFromEuler(cardRot);
  const diskR = 0.36;
  const toBeam = card.clone().sub(eye);
  const beamLen = toBeam.length();
  const order = [0, 1, 2, 3, 4, 5].filter((i) => i < spots.length);

  useFrame(() => {
    const v = p.get();
    camera.position.set(0.55 - 0.25 * v, 1.55, 3.6 - 0.35 * v);
    camera.lookAt(0.25, 0.98, 0);
    const on = span(v, 0.1, 0.22);
    if (beam.current) beam.current.opacity = 0.05 * on;
    if (diskMat.current) diskMat.current.opacity = on;
    // the pencil visits each spot in turn and draws it
    const t = span(v, 0.22, 0.5) * order.length;
    const k = Math.min(order.length - 1, Math.floor(t));
    const f = t - k;
    order.forEach((i, j) => {
      const mk = marks.current[i];
      if (mk) mk.scale.setScalar(j < k || (j === k && f > 0.55) || t >= order.length ? 1 : j === k ? Math.max(0.001, (f - 0.2) / 0.35) : 0.001);
    });
    const s = spots[order[k]];
    const lift = Math.sin(Math.PI * Math.min(1, f * 1.6)) * 0.05 * (f < 0.6 ? 1 : 0);
    if (pencil.current) {
      pencil.current.position.set(s.x * diskR + 0.01, s.y * diskR - 0.01, 0.012 + lift);
      pencil.current.visible = v > 0.16;
    }
  });

  return (
    <>
      <Driver p={p} />
      <Studio />
      <color attach="background" args={["#0a090d"]} />
      <fog attach="fog" args={["#0a090d", 5, 11]} />
      <hemisphereLight args={["#ffe9c9", "#1a1410", 0.5]} />
      {/* a warm lamp in the room, in front of the card */}
      <Lamp position={[1.6, 2.6, 2.4]} at={[0.95, 1.05, 0]} />
      <directionalLight position={[-4, 5, -2]} intensity={2.4} color="#ffe2b0" castShadow shadow-mapSize={[1024, 1024]} shadow-bias={-0.0004} />
      <pointLight position={[2.5, 2.2, 2.5]} intensity={6} color="#9fb6ff" distance={8} />
      <SunInSky position={eye.clone().addScaledVector(dir, 6.5).toArray() as [number, number, number]} />
      <Table m={m} />

      {/* tripod and mount */}
      {[0, 2.1, 4.2].map((a) => (
        <mesh key={a} position={[-0.75 + 0.22 * Math.cos(a), 0.42, 0.25 + 0.22 * Math.sin(a)]} rotation={[0.24 * Math.sin(a), 0, -0.24 * Math.cos(a)]} castShadow material={m.wood}>
          <cylinderGeometry args={[0.025, 0.03, 0.92, 10]} />
        </mesh>
      ))}
      <mesh position={[-0.75, 0.9, 0.25]} castShadow material={m.darkBrass}>
        <cylinderGeometry args={[0.07, 0.09, 0.14, 24]} />
      </mesh>
      <group position={eye} quaternion={quatTo(dir)}>
        <Refractor m={m} length={1.35} radius={0.075} />
      </group>

      {/* the projected light, from the eyepiece to the card */}
      <mesh position={eye.clone().addScaledVector(toBeam, 0.5)} quaternion={quatTo(toBeam.clone().negate())}>
        <coneGeometry args={[diskR, beamLen, 48, 1, true]} />
        <meshBasicMaterial ref={beam} color="#ffcf8a" transparent opacity={0} blending={THREE.AdditiveBlending} depthWrite={false} side={THREE.DoubleSide} />
      </mesh>

      {/* easel and card */}
      <mesh position={[card.x + 0.05, 0.5, card.z - 0.18]} rotation={[0.18, -0.45, 0]} castShadow material={m.wood}>
        <boxGeometry args={[0.06, 1.05, 0.05]} />
      </mesh>
      <group position={card} quaternion={cardQ}>
        <mesh castShadow receiveShadow>
          <boxGeometry args={[1.0, 1.25, 0.012]} />
          <meshStandardMaterial map={paper} roughness={0.95} />
        </mesh>
        <mesh position={[0, 0, 0.0075]}>
          <circleGeometry args={[diskR, 96]} />
          <meshBasicMaterial ref={diskMat} map={disk} transparent opacity={0} toneMapped={false} />
        </mesh>
        {/* a pencil circle around the image, and faint guide lines */}
        <mesh position={[0, 0, 0.008]}>
          <ringGeometry args={[diskR, diskR + 0.003, 128]} />
          <meshBasicMaterial color="#5b5048" transparent opacity={0.6} />
        </mesh>
        {spots.map((s, i) => (
          <mesh key={i} position={[s.x * diskR, s.y * diskR, 0.009]} scale={0.001} ref={(el) => void (marks.current[i] = el)}>
            <circleGeometry args={[Math.max(0.008, s.r * diskR), 24]} />
            <meshBasicMaterial color="#2a2522" />
          </mesh>
        ))}
        {/* the pencil: graphite tip at the origin, leaning toward the viewer */}
        <group ref={pencil} visible={false}>
          <group quaternion={quatTo(new THREE.Vector3(0.42, 0.38, 0.82))}>
            <mesh position={[0, 0.012, 0]} material={m.black}>
              <coneGeometry args={[0.005, 0.024, 12]} />
            </mesh>
            <mesh position={[0, 0.045, 0]}>
              <coneGeometry args={[0.016, 0.045, 6]} />
              <meshStandardMaterial color="#e3c39a" roughness={0.8} />
            </mesh>
            <mesh position={[0, 0.27, 0]} castShadow>
              <cylinderGeometry args={[0.017, 0.017, 0.42, 6]} />
              <meshStandardMaterial color="#e6a92e" roughness={0.35} metalness={0.05} />
            </mesh>
            <mesh position={[0, 0.5, 0]} material={m.brass}>
              <cylinderGeometry args={[0.018, 0.018, 0.04, 16]} />
            </mesh>
            <mesh position={[0, 0.535, 0]}>
              <cylinderGeometry args={[0.017, 0.017, 0.035, 16]} />
              <meshStandardMaterial color="#c97a78" roughness={0.9} />
            </mesh>
          </group>
        </group>
      </group>
    </>
  );
}

// ---------------------------------------------------------------- 2. photography

function PhotoStage({ p, spots }: { p: MotionValue<number>; spots: Spot[] }) {
  const m = useMaterials();
  const neg = sunTexture("photo", spots, true);
  const plate = useRef<THREE.Group>(null);
  const image = useRef<THREE.MeshBasicMaterial>(null);
  const flash = useRef<THREE.PointLight>(null);
  const flashGlow = useRef<THREE.SpriteMaterial>(null);
  const { camera } = useThree();
  const glow = glowTexture();

  const back = new THREE.Vector3(0.15, 1.05, 0);
  const dir = new THREE.Vector3(-0.78, 0.5, -0.38).normalize();

  useFrame(() => {
    const v = p.get();
    camera.position.set(1.1 - 0.3 * v, 1.6, 4.0 - 0.4 * v);
    camera.lookAt(0.2, 1.0, 0);
    // shutter flash
    const fl = v > 0.2 && v < 0.32 ? Math.sin(((v - 0.2) / 0.12) * Math.PI) : 0;
    if (flash.current) flash.current.intensity = 14 * fl;
    if (flashGlow.current) flashGlow.current.opacity = fl;
    // the plate slides out of the camera, then turns to face the reader
    const out = span(v, 0.28, 0.4);
    const turn = span(v, 0.38, 0.5);
    if (plate.current) {
      plate.current.position.set(0.45 + 0.75 * out, 1.0 + 0.12 * turn, 0.05 + 0.45 * turn);
      plate.current.rotation.set(0, -0.9 + 0.75 * turn, 0);
      plate.current.visible = v > 0.27;
    }
    if (image.current) image.current.opacity = span(v, 0.36, 0.5);
  });

  return (
    <>
      <Driver p={p} />
      <Studio />
      <color attach="background" args={["#0a090d"]} />
      <fog attach="fog" args={["#0a090d", 5, 12]} />
      <hemisphereLight args={["#ffe9c9", "#16120f", 0.45]} />
      <directionalLight position={[-4, 5, -2]} intensity={2.2} color="#ffe2b0" castShadow shadow-mapSize={[1024, 1024]} shadow-bias={-0.0004} />
      <pointLight position={[2.4, 2.4, 2.6]} intensity={7} color="#9fb6ff" distance={9} />
      <SunInSky position={back.clone().addScaledVector(dir, 7).toArray() as [number, number, number]} />
      <Table m={m} />

      {/* stone pier and mount */}
      <mesh position={[-0.35, 0.42, -0.1]} castShadow receiveShadow material={m.stone}>
        <cylinderGeometry args={[0.2, 0.26, 0.84, 32]} />
      </mesh>
      <mesh position={[-0.35, 0.9, -0.1]} rotation={[0, 0, 0.5]} castShadow material={m.darkBrass}>
        <boxGeometry args={[0.18, 0.18, 0.26]} />
      </mesh>
      {/* the long tube, with the camera box at its lower end */}
      <group position={back} quaternion={quatTo(dir)}>
        <Refractor m={m} length={2.1} radius={0.09} />
      </group>
      <group position={back} quaternion={quatTo(dir)}>
        <mesh position={[0, -0.17, 0]} castShadow material={m.lacquer}>
          <boxGeometry args={[0.36, 0.3, 0.36]} />
        </mesh>
        <mesh position={[0, -0.17, 0.181]} material={m.brass}>
          <boxGeometry args={[0.2, 0.05, 0.004]} />
        </mesh>
      </group>
      <pointLight ref={flash} position={[0.3, 0.95, 0.3]} color="#fff6e0" intensity={0} distance={3} />
      <sprite position={[0.3, 0.98, 0.3]} scale={[1.4, 1.4, 1]}>
        <spriteMaterial ref={flashGlow} map={glow} blending={THREE.AdditiveBlending} depthWrite={false} transparent opacity={0} />
      </sprite>

      {/* the glass plate */}
      <group ref={plate} visible={false}>
        <mesh castShadow>
          <boxGeometry args={[0.62, 0.62, 0.008]} />
          <meshPhysicalMaterial color="#cfe2ea" roughness={0.08} metalness={0} transmission={0.85} thickness={0.01} ior={1.5} transparent opacity={0.55} />
        </mesh>
        <mesh position={[0, 0, 0.0045]}>
          <planeGeometry args={[0.58, 0.58]} />
          <meshBasicMaterial ref={image} map={neg} transparent opacity={0} />
        </mesh>
        {/* a dark holder frame */}
        <mesh position={[0, -0.33, 0]} material={m.lacquer}>
          <boxGeometry args={[0.66, 0.05, 0.02]} />
        </mesh>
      </group>
    </>
  );
}

// ---------------------------------------------------------------- 3. measurement

function MeasureStage({ p, spots }: { p: MotionValue<number>; spots: Spot[] }) {
  const m = useMaterials();
  const neg = sunTexture("measure", spots, true);
  const grid = gridTexture();
  const sheet = useRef<THREE.Mesh>(null);
  const wireX = useRef<THREE.Mesh>(null);
  const wireY = useRef<THREE.Mesh>(null);
  const cells = useRef<THREE.InstancedMesh>(null);
  const cellMat = useRef<THREE.MeshBasicMaterial>(null);
  const { camera } = useThree();

  const P = 1.3; // plate size
  const R = (P * 0.47 * 0.58) / 0.62; // disk radius on the plate image
  const main = spots[0];
  const sx = main.x * R;
  const sz = -main.y * R;
  const cell = P / 64;

  // The squares that the measured spot covers.
  const covered = useMemo(() => {
    const out: [number, number][] = [];
    const rx = main.r * R * main.squeeze;
    const rz = main.r * R;
    for (let i = -12; i <= 12; i++)
      for (let j = -12; j <= 12; j++) {
        const x = Math.round(sx / cell + i) * cell + cell / 2;
        const z = Math.round(sz / cell + j) * cell + cell / 2;
        if (((x - sx) / rx) ** 2 + ((z - sz) / rz) ** 2 <= 1) out.push([x, z]);
      }
    return out;
  }, [main, sx, sz, cell, R]);

  useEffect(() => {
    const o = new THREE.Object3D();
    covered.forEach(([x, z], i) => {
      o.position.set(x, 0.0115, z);
      o.rotation.set(-Math.PI / 2, 0, 0);
      o.updateMatrix();
      cells.current?.setMatrixAt(i, o.matrix);
    });
    if (cells.current) cells.current.instanceMatrix.needsUpdate = true;
  }, [covered]);

  useFrame(() => {
    const v = p.get();
    camera.position.set(0.25 - 0.15 * v, 1.75 - 0.35 * v, 1.55 - 0.25 * v);
    camera.lookAt(sx * 0.35 * v, 0.1, sz * 0.35 * v);
    const slide = span(v, 0.16, 0.3);
    if (sheet.current) sheet.current.position.x = (1 - slide) * 1.6;
    const aim = span(v, 0.28, 0.4);
    if (wireX.current) wireX.current.position.z = -P / 2 + (sz + P / 2) * aim;
    if (wireY.current) wireY.current.position.x = P / 2 + (sx - P / 2) * aim;
    if (cellMat.current) cellMat.current.opacity = 0.8 * span(v, 0.36, 0.46);
  });

  return (
    <>
      <Driver p={p} />
      <Studio />
      <color attach="background" args={["#0a090d"]} />
      <hemisphereLight args={["#ffe9c9", "#16120f", 0.4]} />
      <directionalLight position={[-2, 4, 1]} intensity={1.6} color="#ffe2b0" castShadow shadow-mapSize={[1024, 1024]} shadow-bias={-0.0004} />
      <group position={[0, -0.12, 0]}>
        <Table m={m} />
      </group>
      {/* the lightbox under the plate */}
      <mesh position={[0, -0.06, 0]} castShadow receiveShadow material={m.lacquer}>
        <boxGeometry args={[P + 0.3, 0.12, P + 0.3]} />
      </mesh>
      <mesh position={[0, 0.001, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[P + 0.1, P + 0.1]} />
        <meshBasicMaterial color="#fff6e6" toneMapped={false} />
      </mesh>
      <pointLight position={[0, 0.6, 0.2]} intensity={1.4} color="#fff3df" distance={3} />
      {/* the plate: a negative, the Sun dark and the spots light */}
      <mesh position={[0, 0.006, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[P, P]} />
        <meshBasicMaterial map={neg} transparent />
      </mesh>
      {/* the glass sheet with the grid of squares */}
      <mesh ref={sheet} position={[1.6, 0.011, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[P, P]} />
        <meshBasicMaterial map={grid} transparent depthWrite={false} />
      </mesh>
      <instancedMesh ref={cells} args={[undefined, undefined, covered.length]}>
        <planeGeometry args={[cell * 0.9, cell * 0.9]} />
        <meshBasicMaterial ref={cellMat} color="#ff9a3c" transparent opacity={0} depthWrite={false} toneMapped={false} />
      </instancedMesh>
      {/* the micrometer: two brass wires on rails */}
      <mesh position={[0, 0.02, -P / 2 - 0.1]} material={m.brass} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.018, 0.018, P + 0.3, 16]} />
      </mesh>
      <mesh position={[P / 2 + 0.1, 0.02, 0]} material={m.brass} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.018, 0.018, P + 0.3, 16]} />
      </mesh>
      <mesh ref={wireX} position={[0, 0.03, -P / 2]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.0025, 0.0025, P + 0.2, 8]} />
        <meshBasicMaterial color="#ffc56b" toneMapped={false} />
      </mesh>
      <mesh ref={wireY} position={[P / 2, 0.03, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.0025, 0.0025, P + 0.2, 8]} />
        <meshBasicMaterial color="#ffc56b" toneMapped={false} />
      </mesh>
    </>
  );
}

// ---------------------------------------------------------------- the canvas

export default function GatherStage({ kind, p, lat, cmd, still }: { kind: StageKind; p: MotionValue<number>; lat: number; cmd: number; still: boolean }) {
  const spots = useMemo(() => spotsFor(lat, cmd), [lat, cmd]);
  return (
    <Canvas
      frameloop="demand"
      shadows
      dpr={[1, 2]}
      camera={{ fov: 34, near: 0.05, far: 40, position: [0.5, 1.5, 3.6] }}
      gl={{ antialias: true, toneMapping: THREE.ACESFilmicToneMapping, toneMappingExposure: still ? 1.05 : 1.1 }}
      aria-hidden="true"
    >
      {kind === "draw" && <DrawStage p={p} spots={spots} />}
      {kind === "photo" && <PhotoStage p={p} spots={spots} />}
      {kind === "measure" && <MeasureStage p={p} spots={spots} />}
    </Canvas>
  );
}
