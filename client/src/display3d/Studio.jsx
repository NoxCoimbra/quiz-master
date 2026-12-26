import { useCallback, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Sparkles } from '@react-three/drei';
import { AdditiveBlending, BackSide, Color, DoubleSide, MathUtils, Vector2 } from 'three';
import { fitText, useCanvasTexture } from './useCanvasTexture';
import { WALL } from './layout';

// O cenário: chão brilhante, parede LED curva com um pôr-do-sol (edição de
// verão), teia de projetores. Sem sombras dinâmicas nem pós-processamento —
// 6 luzes e feixes falsos (cones aditivos) chegam e correm em qualquer portátil.

// Presets de luz escolhidos pelo realizador (useShowDirector).
const LIGHTING = {
  lobby: { spotA: '#ff7a45', spotB: '#a55eea', wallA: '#3b1670', wallB: '#ff7a45', key: 2.2, fill: 0.9, spots: 60, beams: 0.13, sweep: 0.5, pulse: 0.15 },
  intro: { spotA: '#ffa502', spotB: '#ff6b9d', wallA: '#5a1a6b', wallB: '#ff9a4d', key: 2.6, fill: 1, spots: 80, beams: 0.18, sweep: 0.9, pulse: 0.3 },
  countdown: { spotA: '#ff7a45', spotB: '#ff4757', wallA: '#1a0f3d', wallB: '#ff5a36', key: 1.1, fill: 0.5, spots: 90, beams: 0.24, sweep: 2.2, pulse: 1 },
  tense: { spotA: '#3f5bff', spotB: '#7b3ff2', wallA: '#0d0a33', wallB: '#3b4bd8', key: 1.9, fill: 0.65, spots: 55, beams: 0.12, sweep: 0.25, pulse: 0.5 },
  correct: { spotA: '#22c55e', spotB: '#7dffa8', wallA: '#06341f', wallB: '#22c55e', key: 2.2, fill: 0.8, spots: 95, beams: 0.22, sweep: 1.4, pulse: 0.6 },
  wrong: { spotA: '#ef4444', spotB: '#b3123b', wallA: '#2b0614', wallB: '#ef4444', key: 1.6, fill: 0.6, spots: 80, beams: 0.15, sweep: 0.15, pulse: 0.3 },
  standings: { spotA: '#38bdf8', spotB: '#ff7a45', wallA: '#1c1457', wallB: '#38a0f8', key: 2.3, fill: 0.9, spots: 75, beams: 0.17, sweep: 0.8, pulse: 0.3 },
  celebrate: { spotA: '#f9ca24', spotB: '#ff7a45', wallA: '#6b2110', wallB: '#ffc83d', key: 2.7, fill: 1, spots: 110, beams: 0.26, sweep: 1.8, pulse: 0.8 },
  dim: { spotA: '#7b3ff2', spotB: '#ff7a45', wallA: '#150b33', wallB: '#4b3391', key: 1.6, fill: 0.45, spots: 28, beams: 0.05, sweep: 0.2, pulse: 0.1 },
};

const BEAMS = [-6.4, -3.9, -1.4, 1.4, 3.9, 6.4];

const WALL_VERTEX = `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

// Coordenadas em metros a partir do centro da parede.
const WALL_FRAGMENT = `
  uniform float uTime;
  uniform float uPulse;
  uniform vec3 uA;
  uniform vec3 uB;
  uniform vec2 uSize;
  uniform sampler2D uTitle;
  varying vec2 vUv;
  void main() {
    vec2 p = vec2(0.5 - vUv.x, vUv.y - 0.5) * uSize;
    float h = vUv.y;
    vec3 color = mix(uB * 0.55, uA, smoothstep(0.0, 0.75, h));

    // raios lentos a sair do sol
    vec2 s = p - vec2(0.0, -1.35);
    float r = length(s);
    float rays = smoothstep(0.35, 0.65, sin(atan(s.y, s.x) * 14.0 + uTime * 0.25) * 0.5 + 0.5);
    color += uB * rays * 0.12 * smoothstep(9.0, 2.0, r);

    // sol às fatias
    float sun = smoothstep(2.42, 2.36, r);
    float slats = step(0.0, sin(s.y * 9.0 - uTime * 0.6) + 0.2 + s.y * 0.75);
    color = mix(color, mix(uB, vec3(1.0, 0.9, 0.7), 0.25 + s.y * 0.1) * 0.8, sun * slats);

    // anéis a expandir com a tensão
    float ring = smoothstep(0.92, 1.0, sin(r * 1.6 - uTime * 2.4));
    color += uB * ring * 0.35 * uPulse * step(2.42, r);

    // painéis LED: grelha de pontos + juntas
    vec2 cell = fract(p * 9.0) - 0.5;
    color *= 0.62 + 0.5 * smoothstep(0.5, 0.2, length(cell));
    vec2 seam = abs(fract(p / 1.65 + 0.5) - 0.5);
    color *= 0.7 + 0.3 * smoothstep(0.0, 0.012, min(seam.x, seam.y));

    // título (centro-alto)
    vec2 t = (p - vec2(0.0, 1.95)) / vec2(9.6, 2.4) + 0.5;
    if (t.x > 0.0 && t.x < 1.0 && t.y > 0.0 && t.y < 1.0) {
      vec4 title = texture2D(uTitle, t);
      color = mix(color, title.rgb / max(title.a, 0.001), title.a);
    }
    gl_FragColor = vec4(color, 1.0);
    #include <colorspace_fragment>
  }
`;

function LedWall({ title, preset, reducedMotion }) {
  const material = useRef(null);
  const draw = useCallback(
    (ctx, w, h) => {
      ctx.shadowColor = 'rgba(18,8,43,0.95)';
      ctx.shadowBlur = 26;
      ctx.fillStyle = '#ffffff';
      fitText(ctx, title, { x: w / 2, y: h / 2, maxWidth: w - 80, size: 170 });
    },
    [title]
  );
  const texture = useCanvasTexture(1024, 256, draw);
  const uniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uPulse: { value: 0 },
      uA: { value: new Color(LIGHTING.lobby.wallA) },
      uB: { value: new Color(LIGHTING.lobby.wallB) },
      uSize: { value: new Vector2(WALL.radius * WALL.arc, WALL.height) },
      uTitle: { value: texture },
    }),
    [texture]
  );
  const goal = useMemo(() => ({ a: new Color(preset.wallA), b: new Color(preset.wallB) }), [preset]);

  useFrame((_, rawDelta) => {
    const u = material.current?.uniforms;
    if (!u) return;
    const delta = Math.min(rawDelta, 0.1);
    const k = 1 - Math.exp(-4 * delta);
    u.uTime.value += delta * (reducedMotion ? 0.2 : 1);
    u.uPulse.value = MathUtils.lerp(u.uPulse.value, reducedMotion ? 0 : preset.pulse, k);
    u.uA.value.lerp(goal.a, k);
    u.uB.value.lerp(goal.b, k);
  });

  return (
    <mesh position={[0, WALL.height / 2 + 0.2, WALL.centerZ]}>
      <cylinderGeometry args={[WALL.radius, WALL.radius, WALL.height, 48, 1, true, Math.PI - WALL.arc / 2, WALL.arc]} />
      <shaderMaterial
        ref={material}
        vertexShader={WALL_VERTEX}
        fragmentShader={WALL_FRAGMENT}
        uniforms={uniforms}
        side={BackSide}
        toneMapped={false}
      />
    </mesh>
  );
}

function Floor({ preset }) {
  const ring = useRef(null);
  const goal = useMemo(() => new Color(preset.spotA), [preset]);
  // poça de luz + reflexo falso da parede pintados na textura do chão
  const draw = useCallback((ctx, w, h) => {
    const glow = ctx.createRadialGradient(w / 2, h * 0.47, 0, w / 2, h * 0.47, w * 0.5);
    glow.addColorStop(0, '#6a4bb8');
    glow.addColorStop(0.35, '#3a2570');
    glow.addColorStop(1, '#0d0620');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = 'rgba(255,255,255,0.09)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 28; i++) {
      const a = (i / 28) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(w / 2 + Math.cos(a) * w * 0.09, h / 2 + Math.sin(a) * h * 0.09);
      ctx.lineTo(w / 2 + Math.cos(a) * w * 0.5, h / 2 + Math.sin(a) * h * 0.5);
      ctx.stroke();
    }
  }, []);
  const texture = useCanvasTexture(1024, 1024, draw);

  useFrame((_, delta) => {
    ring.current?.color.lerp(goal, 1 - Math.exp(-4 * Math.min(delta, 0.1)));
  });

  return (
    <group>
      <mesh rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[16, 64]} />
        <meshStandardMaterial map={texture} roughness={0.32} metalness={0.25} />
      </mesh>
      {/* estrado do apresentador com aro luminoso */}
      <mesh position={[0, 0.15, -0.7]}>
        <cylinderGeometry args={[1.12, 1.22, 0.3, 48]} />
        <meshStandardMaterial color="#2a1a57" roughness={0.4} metalness={0.3} />
      </mesh>
      <mesh position={[0, 0.29, -0.7]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[1.12, 0.035, 8, 64]} />
        <meshBasicMaterial ref={ring} toneMapped={false} />
      </mesh>
      {/* aros incrustados no chão */}
      {[8.4, 10.4].map((radius) => (
        <mesh key={radius} position={[0, 0.012, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[radius, radius + 0.07, 96]} />
          <meshBasicMaterial color="#ff7a45" transparent opacity={0.5} toneMapped={false} />
        </mesh>
      ))}
    </group>
  );
}

// Teia + projetores: feixes falsos que varrem o palco, e 4 spots reais coloridos.
function LightRig({ preset, reducedMotion }) {
  const key = useRef(null);
  const fill = useRef(null);
  const spots = useRef([]);
  const beams = useRef([]);
  const phase = useRef(0);
  const goal = useMemo(() => [new Color(preset.spotA), new Color(preset.spotB)], [preset]);

  const drawBeam = useCallback((ctx, w, h) => {
    const gradient = ctx.createLinearGradient(0, 0, 0, h);
    gradient.addColorStop(0, 'rgba(255,255,255,1)');
    gradient.addColorStop(0.5, 'rgba(255,255,255,0.3)');
    gradient.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, w, h);
  }, []);
  const beamTexture = useCanvasTexture(4, 128, drawBeam);

  useFrame((_, rawDelta) => {
    const delta = Math.min(rawDelta, 0.1);
    const k = 1 - Math.exp(-4 * delta);
    phase.current += delta * (reducedMotion ? 0 : preset.sweep);
    if (key.current) key.current.intensity = MathUtils.lerp(key.current.intensity, preset.key, k);
    if (fill.current) fill.current.intensity = MathUtils.lerp(fill.current.intensity, preset.fill, k);
    spots.current.forEach((light, i) => {
      if (!light) return;
      light.intensity = MathUtils.lerp(light.intensity, preset.spots, k);
      light.color.lerp(goal[i % 2], k);
    });
    beams.current.forEach((beam, i) => {
      if (!beam) return;
      beam.rotation.z = Math.sin(phase.current + i * 1.1) * 0.3 - BEAMS[i] * 0.025;
      const { material } = beam.children[1];
      material.opacity = MathUtils.lerp(material.opacity, preset.beams, k);
      material.color.lerp(goal[i % 2], k);
    });
  });

  return (
    <group>
      <hemisphereLight ref={fill} args={['#cbb8ff', '#2a1a57', 0.9]} />
      <directionalLight ref={key} position={[2.5, 6, 9]} intensity={2} color="#fff1e0" />
      {[-6, -2.2, 2.2, 6].map((x, i) => (
        <spotLight
          key={x}
          ref={(light) => {
            spots.current[i] = light;
          }}
          position={[x, 6.4, i % 3 === 0 ? 3 : -4]}
          angle={0.75}
          penumbra={0.8}
          decay={1.6}
          intensity={50}
        />
      ))}

      {/* teia */}
      <mesh position={[0, 6.75, -2.2]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.07, 0.07, 17, 8]} />
        <meshStandardMaterial color="#4b3391" metalness={0.6} roughness={0.4} />
      </mesh>
      {BEAMS.map((x, i) => (
        <group
          key={x}
          position={[x, 6.6, -2.2]}
          ref={(group) => {
            beams.current[i] = group;
          }}
        >
          <mesh position={[0, -0.12, 0]}>
            <cylinderGeometry args={[0.16, 0.22, 0.42, 14]} />
            <meshStandardMaterial color="#1a0f3d" metalness={0.5} roughness={0.5} />
          </mesh>
          <mesh position={[0, -3.4, 0]}>
            <coneGeometry args={[1.15, 6.4, 24, 1, true]} />
            <meshBasicMaterial map={beamTexture} transparent opacity={0.1} blending={AdditiveBlending} depthWrite={false} side={DoubleSide} toneMapped={false} />
          </mesh>
        </group>
      ))}
    </group>
  );
}

export function Studio({ lighting, title, reducedMotion }) {
  const preset = LIGHTING[lighting] || LIGHTING.lobby;
  return (
    <group>
      <color attach="background" args={['#12082b']} />
      <fog attach="fog" args={['#12082b', 24, 60]} />
      <LightRig preset={preset} reducedMotion={reducedMotion} />
      <LedWall title={title} preset={preset} reducedMotion={reducedMotion} />
      <Floor preset={preset} />
      {!reducedMotion && (
        <Sparkles count={50} scale={[16, 6, 7]} position={[0, 3.4, 0]} size={3} speed={0.25} opacity={0.45} color="#ffd9a8" />
      )}
    </group>
  );
}
