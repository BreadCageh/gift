import { useMemo, useRef, useEffect } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { RoundedBox } from "@react-three/drei";
import * as T from "three";
import { bananaShape, bowParts, sparkleShape, studio } from "./models";
import { burstTime, flight, small, smooth } from "./runtime";

type Vec = [number, number, number];
type Props = { ready: () => void; failed: () => void };

function Block({
  size,
  at,
  mat,
  radius = 0.04,
}: {
  size: Vec;
  at: Vec;
  mat: T.Material;
  radius?: number;
}) {
  return (
    <RoundedBox
      args={size}
      radius={radius}
      smoothness={3}
      position={at}
      material={mat}
    />
  );
}

function makeMaterials() {
  const standard = (color: string, metalness: number, roughness: number) =>
    new T.MeshStandardMaterial({ color, metalness, roughness });
  const gold = standard("#ffa912", 0.96, 0.204);
  gold.side = T.DoubleSide;
  const velvet = standard("#460e9c", 0.48, 0.46),
    top = standard("#6021bf", 0.52, 0.41);
  velvet.envMapIntensity = 0.44;
  top.envMapIntensity = 0.58;
  // Soft occlusion beneath the lid and toward the base.
  const tex = document.createElement("canvas");
  tex.width = tex.height = 256;
  const ctx = tex.getContext("2d")!,
    gradient = ctx.createLinearGradient(0, 0, 0, 256);
  gradient.addColorStop(0, "#5a3d70");
  gradient.addColorStop(0.21, "#fff");
  gradient.addColorStop(0.61, "#f1f0ff");
  gradient.addColorStop(1, "#a788e0");
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 256, 256);
  velvet.map = new T.CanvasTexture(tex);
  const banana = new T.MeshPhysicalMaterial({
    vertexColors: true,
    metalness: 0.87,
    roughness: 0.246,
    clearcoat: 0.22,
    clearcoatRoughness: 0.13,
    envMapIntensity: 1.12,
  });
  banana.side = T.DoubleSide;
  return {
    gold,
    banana,
    trim: standard("#ffcd52", 0.93, 0.19),
    cut: standard("#703314", 0.68, 0.38),
    velvet,
    top,
    edge: standard("#2a0754", 0.36, 0.42),
    lining: new T.MeshBasicMaterial({ color: "#fff094", toneMapped: false }),
  };
}

// Anchor the flashes to ridges on the peel so they turn with the model.
function Glints() {
  const group = useRef<T.Group>(null!);
  useFrame(({ clock }) => {
    if (!group.current.parent?.visible) return;
    group.current.children.forEach((star, i) => {
      const t = clock.elapsedTime * 2.35 + i * 2.1;
      const pulse = flight.reduced ? 0.46 : Math.max(0, Math.cos(t)) ** 8;
      star.scale.setScalar(0.012 + 0.159 * pulse);
      star.rotation.z = 0.13 + 0.22 * pulse;
    });
  });
  const shape = useMemo(sparkleShape, []);
  return (
    <group ref={group}>
      {(
        [
          [-0.87, -0.27, 0.45],
          [1.23, 0.36, 0.28],
          [0.39, -0.44, 0.43],
        ] as Vec[]
      ).map((position, i) => (
        <mesh key={i} position={position} geometry={shape}>
          <meshBasicMaterial color="#fffdeb" toneMapped={false} />
        </mesh>
      ))}
    </group>
  );
}

function Scene({ ready }: Pick<Props, "ready">) {
  const root = useRef<T.Group>(null!),
    pack = useRef<T.Group>(null!),
    lid = useRef<T.Group>(null!);
  const bow = useRef<T.Group>(null!),
    prize = useRef<T.Group>(null!),
    light = useRef<T.PointLight>(null!);
  const mat = useMemo(makeMaterials, []);
  const parts = useMemo(bowParts, []),
    banana = useMemo(bananaShape, []),
    star = useMemo(sparkleShape, []);
  const env = useMemo(studio, []);
  const { scene, gl, viewport, setDpr } = useThree();
  const state = useRef({
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
    hover: 0,
    age: 0,
    frames: 0,
    secs: 0,
  });
  useEffect(() => {
    scene.environment = env;
    let id = requestAnimationFrame(() => {
      id = requestAnimationFrame(ready);
    });
    return () => {
      cancelAnimationFrame(id);
      scene.environment = null;
      env.dispose();
      mat.velvet.map?.dispose();
      Object.values(mat).forEach((m) => m.dispose());
    };
  }, [scene, env, ready, mat]);

  useFrame(({ camera }, dt) => {
    const s = state.current;
    if (s.frames < 90 && dt < 0.2) {
      s.secs += dt;
      if (++s.frames === 90 && s.secs > 2.9 && gl.getPixelRatio() > 1)
        setDpr(1);
    }
    const step = Math.min(0.04, dt),
      { time: t, reduced } = flight;
    if (!reduced) s.age += step;
    const a = s.age,
      heat = smooth(t / 2.1),
      pop = t - burstTime,
      out = smooth(pop / 1.26);
    const rise = 1 - (1 - smooth(pop / 1.87)) ** 2;
    const rumble = reduced ? 0 : Math.pow(heat, 2) * (1 - smooth(pop / 0.35));
    const tick = reduced
      ? 0
      : Math.exp(-(((a % 6.8) - 5.8) ** 2) / 0.044) * (1 - heat);
    const lift = smooth((t - 1.17) / 1.02);
    s.vx += ((flight.x - s.x) * 95 - s.vx * 15) * step;
    s.vy += ((flight.y - s.y) * 95 - s.vy * 15) * step;
    s.x += s.vx * step;
    s.y += s.vy * step;
    s.hover += (flight.hover - s.hover) * step * 6;
    const x = reduced ? 0 : s.x,
      y = reduced ? 0 : s.y;
    const float = Math.sin(a * 1.6) * 0.055;
    root.current.scale.setScalar(
      Math.min(viewport.height / 6.18, viewport.width / 4.95),
    );
    camera.position.z = 9 - (reduced ? 0 : heat * (1 - out) * 1.12);
    camera.position.x = reduced
      ? 0
      : Math.sin(t * 90) * Math.exp(-((pop - 0.06) ** 2) / 0.014) * 0.084;
    pack.current.visible = out < 1;
    pack.current.rotation.set(
      0.29 + 0.054 * y + 0.024 * Math.cos(a * 1.2),
      -0.535 + 0.13 * Math.sin(a * 0.84) + 0.245 * x,
      -0.08 +
        0.022 * Math.sin(a * 1.5) +
        0.047 * tick * Math.cos(a * 42) +
        0.074 * rumble * Math.sin(t * 51) +
        out * 0.25,
      "ZXY",
    );
    pack.current.position.set(
      rumble * 0.056 * Math.sin(t * 63),
      -0.044 + float - 3.7 * out * out + 0.036 * s.hover,
      0,
    );
    pack.current.scale.setScalar(1 + s.hover * 0.024 - 0.47 * out);
    lid.current.position.set(
      -out * 2.7,
      0.4 + lift * 0.085 + Math.max(0, pop) * 6.5,
      out * -1.2,
    );
    lid.current.rotation.set(
      -out * 2,
      0,
      0.015 * rumble * Math.sin(80 * t) + out * 1.9,
    );
    bow.current.scale.set(1 + 0.14 * lift, 1 + 0.32 * lift, 1 + 0.1 * lift);
    bow.current.rotation.y = lift * 0.18;
    light.current.intensity =
      0.88 + 0.14 * Math.sin(a * 2) + heat * 6 + rumble * 17;
    prize.current.visible = pop > 0;
    prize.current.position.set(
      0,
      -0.96 + 0.81 * rise + float,
      1.56 * (1 - rise),
    );
    prize.current.scale.setScalar(0.04 + rise * 1.075 + flight.kick * 0.09);
    prize.current.rotation.set(
      0.14 + 0.24 * y,
      -0.18 +
        0.34 * Math.sin(a * 0.94) +
        x * 0.38 +
        (reduced ? 0 : 6.28 * (1 - rise)),
      0.17 + 0.05 * Math.sin(a) + flight.kick * 0.15,
    );
  });
  return (
    <>
      <ambientLight intensity={0.36} />
      <directionalLight position={[-3, 5, 4]} intensity={1.5} color="#fff4e1" />
      <directionalLight
        position={[4, 3, -4]}
        intensity={1.25}
        color="#b571ff"
      />
      <pointLight position={[-3, 1, -1.7]} color="#aa66ff" intensity={15} />
      <pointLight position={[2, -2, 2]} color="#ff9e38" intensity={0.48} />
      <group ref={root}>
        <group ref={pack}>
          <Block
            size={[2.64, 1.71, 2.4]}
            at={[0, -0.49, 0]}
            mat={mat.velvet}
            radius={0.095}
          />
          <Block size={[2.66, 0.08, 2.41]} at={[0, 0.314, 0]} mat={mat.edge} />
          <Block
            size={[2.65, 0.024, 2.41]}
            at={[0, -1.21, 0]}
            mat={mat.trim}
            radius={0.011}
          />
          <Block
            size={[2.65, 0.016, 2.41]}
            at={[0, -1.155, 0]}
            mat={mat.trim}
            radius={0.007}
          />
          <Block
            size={[2.652, 0.077, 2.412]}
            at={[0, 0.373, 0]}
            mat={mat.lining}
            radius={0.037}
          />
          <Block
            size={[0.43, 1.747, 2.435]}
            at={[0, -0.49, 0]}
            mat={mat.gold}
          />
          <Block
            size={[2.675, 1.747, 0.43]}
            at={[0, -0.49, 0]}
            mat={mat.gold}
          />
          {[0, 1].map((side) => (
            <group
              key={side}
              rotation-y={(side * Math.PI) / 2}
              position={side ? [1.322, 0, 0] : [0, 0, 1.202]}
            >
              {[
                [0.81, -0.29, 0.127],
                [-0.81, -0.8, 0.105],
                [0.52, -0.96, 0.044],
                [-0.49, -0.18, 0.06],
                [1, -0.56, 0.055],
                [-1, -0.44, 0.047],
              ].map(([x, y, r], i) => (
                <mesh
                  key={i}
                  position={[x, y, 0.002]}
                  scale={r}
                  geometry={star}
                  material={mat.trim}
                />
              ))}
            </group>
          ))}
          <pointLight
            ref={light}
            position={[0.57, 0.38, 1.53]}
            color="#ffac29"
            distance={3}
          />
          <group ref={lid}>
            <Block
              size={[2.82, 0.535, 2.58]}
              at={[0, 0.271, 0]}
              mat={mat.top}
              radius={0.084}
            />
            <Block
              size={[2.83, 0.038, 2.59]}
              at={[0, 0.072, 0]}
              mat={mat.trim}
              radius={0.018}
            />
            <Block
              size={[2.83, 0.014, 2.59]}
              at={[0, 0.43, 0]}
              mat={mat.trim}
              radius={0.006}
            />
            <Block
              size={[0.47, 0.56, 2.618]}
              at={[0, 0.271, 0]}
              mat={mat.gold}
            />
            <Block
              size={[2.855, 0.58, 0.47]}
              at={[0, 0.271, 0]}
              mat={mat.gold}
            />
            <group ref={bow} position={[0, 0.565, 0]}>
              {parts.map((p, i) => (
                <mesh key={i} geometry={p} material={mat.gold} />
              ))}
              <Block
                size={[0.46, 0.47, 0.59]}
                at={[0, 0.23, 0.095]}
                mat={mat.gold}
                radius={0.209}
              />
            </group>
          </group>
        </group>
        <group ref={prize} visible={false}>
          <Glints />
          <mesh geometry={banana} material={mat.banana} />
          <mesh
            position={[-1.851, 0.33, 0]}
            scale={[0.094, 0.069, 0.089]}
            rotation-z={0.79}
            material={mat.cut}
          >
            <sphereGeometry args={[1, 14, 12]} />
          </mesh>
          <mesh
            position={[1.33, 1.302, 0.073]}
            rotation-z={0.41}
            material={mat.cut}
          >
            <cylinderGeometry args={[0.118, 0.141, 0.04, 24]} />
          </mesh>
        </group>
      </group>
    </>
  );
}

export default function Stage({ ready, failed }: Props) {
  return (
    <Canvas
      aria-hidden
      dpr={[1, small ? 1.5 : 1.9]}
      gl={{ alpha: true, antialias: true, powerPreference: "high-performance" }}
      camera={{ position: [0, 0, 9], fov: 32 }}
      onCreated={({ gl }) => {
        gl.domElement.addEventListener("webglcontextlost", failed, {
          once: true,
        });
      }}
    >
      <Scene ready={ready} />
    </Canvas>
  );
}
