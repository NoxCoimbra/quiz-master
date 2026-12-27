import { useCallback, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Sparkles } from '@react-three/drei';
import { AdditiveBlending, BackSide, Color, DoubleSide, MathUtils, Vector2 } from 'three';
import { fitText, useCanvasTexture } from './useCanvasTexture';
import { WALL } from './layout';
import { THEME } from './theme';

// O cenário: estúdio de TV dos anos 70 — sol com arcos e raios emoldurados num
// televisor gigante, chão às riscas, teia de projetores. Cores em theme.js. Sem sombras dinâmicas nem pós-processamento —
// 6 luzes e feixes falsos (cones aditivos) chegam e correm em qualquer portátil.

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
  uniform vec3 uSun;
  uniform vec3 uStripe[3];
  uniform vec3 uFrame;
  uniform vec2 uSize;
  uniform sampler2D uTitle;
  varying vec2 vUv;

  float roundedBox(vec2 p, vec2 half_, float r) {
    vec2 q = abs(p) - half_ + r;
    return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
  }

  void main() {
    vec2 p = vec2(0.5 - vUv.x, vUv.y - 0.5) * uSize;
    vec2 s = p - vec2(0.0, -1.05);
    float r = length(s);
    float px = fwidth(r) + 0.002;

    // raios em cunha, a rodar devagar
    float wave = sin(atan(s.y, s.x) * 14.0 + uTime * 0.12);
    float edge = 14.0 * fwidth(s.x) / max(r, 0.5);
    vec3 color = mix(uA, uB, smoothstep(-edge, edge, wave));
    color *= 1.12 - 0.045 * r;

    // sol + arcos às riscas atrás do apresentador
    float beat = 1.0 + 0.02 * uPulse * sin(uTime * 5.0);
    float d = r / beat;
    for (int i = 0; i < 3; i++) {
      float outer = 2.75 - float(i) * 0.24;
      color = mix(color, mix(uStripe[i], uSun, 0.25), smoothstep(outer + px, outer - px, d));
    }
    color = mix(color, uSun * (0.82 + 0.10 * (2.03 - d)), smoothstep(2.03 + px, 2.03 - px, d));

    // anéis a expandir com a tensão (fora do sol, para não distrair)
    float ring = smoothstep(0.94, 1.0, sin(r * 1.6 - uTime * 2.4));
    color += uB * ring * 0.4 * uPulse * step(2.8, r);

    // moldura de televisor: retângulos arredondados, madeira por fora
    vec2 q = p - vec2(0.0, 0.1);
    float tv = roundedBox(q, vec2(uSize.x * 0.5 - 2.6, uSize.y * 0.5 - 0.32), 1.5);
    float e = fwidth(tv) + 0.002;
    float grain = 0.88 + 0.12 * sin(p.x * 26.0 + sin(p.y * 2.0) * 1.6);
    color = mix(color, uFrame * grain, smoothstep(-e, e, tv - 0.26));
    color = mix(color, uStripe[1] * 0.95, smoothstep(e, -e, abs(tv - 0.20) - 0.07));
    color = mix(color, uStripe[2] * 0.95, smoothstep(e, -e, abs(tv - 0.06) - 0.07));
    color *= mix(1.0, 0.72, smoothstep(-0.9, 0.0, tv) * step(tv, 0.0));

    // linhas de varrimento de um ecrã de tubo
    color *= 0.94 + 0.06 * sin(p.y * 90.0) * step(tv, 0.0);

    // título (centro-alto)
    vec2 t = (p - vec2(0.0, 2.05)) / vec2(9.6, 2.4) + 0.5;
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
      ctx.shadowColor = THEME.title.shadow;
      ctx.shadowBlur = 26;
      ctx.fillStyle = THEME.title.fill;
      fitText(ctx, title, { x: w / 2, y: h / 2, maxWidth: w - 80, size: 170 });
    },
    [title]
  );
  const texture = useCanvasTexture(1024, 256, draw);
  const uniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uPulse: { value: 0 },
      uA: { value: new Color(THEME.lighting.lobby.wallA) },
      uB: { value: new Color(THEME.lighting.lobby.wallB) },
      uSun: { value: new Color(THEME.lighting.lobby.sun) },
      uStripe: { value: THEME.stripes.map((hex) => new Color(hex)) },
      uFrame: { value: new Color(THEME.truss) },
      uSize: { value: new Vector2(WALL.radius * WALL.arc, WALL.height) },
      uTitle: { value: texture },
    }),
    [texture]
  );
  const goal = useMemo(() => ({ a: new Color(preset.wallA), b: new Color(preset.wallB), sun: new Color(preset.sun) }), [preset]);

  useFrame((_, rawDelta) => {
    const u = material.current?.uniforms;
    if (!u) return;
    const delta = Math.min(rawDelta, 0.1);
    const k = 1 - Math.exp(-4 * delta);
    u.uTime.value += delta * (reducedMotion ? 0.2 : 1);
    u.uPulse.value = MathUtils.lerp(u.uPulse.value, reducedMotion ? 0 : preset.pulse, k);
    u.uA.value.lerp(goal.a, k);
    u.uB.value.lerp(goal.b, k);
    u.uSun.value.lerp(goal.sun, k);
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

function Floor({ preset, dais }) {
  const ring = useRef(null);
  const goal = useMemo(() => new Color(preset.spotA), [preset]);
  // poça de luz + reflexo falso da parede pintados na textura do chão
  const draw = useCallback((ctx, w, h) => {
    const glow = ctx.createRadialGradient(w / 2, h * 0.47, 0, w / 2, h * 0.47, w * 0.5);
    glow.addColorStop(0, THEME.floor.centre);
    glow.addColorStop(0.35, THEME.floor.mid);
    glow.addColorStop(1, THEME.floor.edge);
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = THEME.floor.line;
    ctx.lineWidth = 2;
    for (let i = 0; i < 28; i++) {
      const a = (i / 28) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(w / 2 + Math.cos(a) * w * 0.09, h / 2 + Math.sin(a) * h * 0.09);
      ctx.lineTo(w / 2 + Math.cos(a) * w * 0.5, h / 2 + Math.sin(a) * h * 0.5);
      ctx.stroke();
    }
    // arcos às riscas em volta do estrado, a repetir o cenário
    THEME.stripes.forEach((color, i) => {
      ctx.strokeStyle = color;
      ctx.globalAlpha = 0.8;
      ctx.lineWidth = w * 0.007;
      ctx.beginPath();
      ctx.arc(w / 2, h * 0.478, w * (0.064 - i * 0.0085), 0, Math.PI * 2);
      ctx.stroke();
    });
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
      {/* estrado do apresentador com aro luminoso (os palcos das rondas dispensam-no) */}
      {dais && (
        <>
        <mesh position={[0, 0.15, -0.7]}>
          <cylinderGeometry args={[1.12, 1.22, 0.3, 48]} />
          <meshStandardMaterial attach="material-0" color={THEME.dais.side} roughness={0.5} />
          <meshStandardMaterial attach="material-1" color={THEME.dais.top} roughness={0.45} />
          <meshStandardMaterial attach="material-2" color={THEME.dais.side} />
        </mesh>
        <mesh position={[0, 0.29, -0.7]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[1.12, 0.035, 8, 64]} />
          <meshBasicMaterial ref={ring} toneMapped={false} />
        </mesh>
        </>
      )}
      {/* aros incrustados no chão */}
      {[8.4, 10.4].map((radius) => (
        <mesh key={radius} position={[0, 0.012, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[radius, radius + 0.07, 96]} />
          <meshBasicMaterial color={THEME.floor.ring} transparent opacity={0.6} toneMapped={false} />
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
      <hemisphereLight ref={fill} args={[THEME.sky, THEME.ground, 0.9]} />
      <directionalLight ref={key} position={[2.5, 6, 9]} intensity={2} color={THEME.key} />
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
        <meshStandardMaterial color={THEME.truss} metalness={0.3} roughness={0.4} />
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
            <meshStandardMaterial color={THEME.lamp} metalness={0.3} roughness={0.5} />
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

export function Studio({ lighting, title, reducedMotion, dais = true }) {
  const preset = THEME.lighting[lighting] || THEME.lighting.lobby;
  return (
    <>
      <color attach="background" args={[THEME.background]} />
      <fog attach="fog" args={[THEME.background, 24, 60]} />
      <LightRig preset={preset} reducedMotion={reducedMotion} />
      <LedWall title={title} preset={preset} reducedMotion={reducedMotion} />
      <Floor preset={preset} dais={dais} />
      {!reducedMotion && (
        <Sparkles count={50} scale={[16, 6, 7]} position={[0, 3.4, 0]} size={3} speed={0.25} opacity={0.45} color={THEME.sparkles} />
      )}
    </>
  );
}
