import { useCallback, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Color } from 'three';
import { THEME } from '../../theme';
import { useCanvasTexture } from '../../useCanvasTexture';

// Um poço incandescente com um mostrador de relógio ao fundo. O ponteiro só
// anda enquanto os pontos escoam (na revelação a contagem para).
const C = THEME.rounds.finalCountdown;
const WALL = 58; // m de lado
const DIAL = 8.3 / WALL; // raio do mostrador, em fração da parede

const SURFACE_VERTEX = `
  varying vec2 vPos;
  void main() {
    vPos = position.xy;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;
const SURFACE_FRAGMENT = `
  uniform float uTime;
  uniform vec3 uDark;
  uniform vec3 uMid;
  uniform vec3 uHot;
  varying vec2 vPos;
  void main() {
    vec2 p = vPos * vec2(0.55, 0.9);
    p += 0.45 * vec2(sin(p.y * 1.7 + uTime * 0.5), cos(p.x * 1.5 - uTime * 0.4));
    float wave = sin(p.x * 2.1 + uTime * 0.35) + sin(p.y * 2.6 - uTime * 0.55) + sin((p.x + p.y) * 1.6 + uTime * 0.25);
    // três tons lisos, como tinta: ilhas escuras, corpo laranja, veios quentes
    float e = fwidth(wave) + 0.02;
    vec3 color = mix(uDark, uMid, smoothstep(-0.75 - e, -0.75 + e, wave));
    color = mix(color, uHot, smoothstep(e, -e, abs(wave - 0.75) - 0.16));
    color *= 1.0 - 0.6 * smoothstep(7.0, 15.0, vPos.y);
    gl_FragColor = vec4(color, 1.0);
    #include <colorspace_fragment>
  }
`;

function Surface({ reducedMotion }) {
  const material = useRef(null);
  const uniforms = useMemo(
    () => ({ uTime: { value: 0 }, uDark: { value: new Color(C.surfaceDark) }, uMid: { value: new Color(C.surface) }, uHot: { value: new Color(C.surfaceHot) } }),
    []
  );
  useFrame((_, delta) => {
    material.current.uniforms.uTime.value += Math.min(delta, 0.1) * (reducedMotion ? 0.3 : 1.4);
  });
  return (
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 6]}>
      <planeGeometry args={[70, 30]} />
      <shaderMaterial ref={material} vertexShader={SURFACE_VERTEX} fragmentShader={SURFACE_FRAGMENT} uniforms={uniforms} toneMapped={false} />
    </mesh>
  );
}

function Dial({ running, reducedMotion }) {
  const hand = useRef(null);
  const angle = useRef(0);
  const elapsed = useRef(0);
  const draw = useCallback((ctx, w, h) => {
    ctx.fillStyle = C.wallDark;
    ctx.fillRect(0, 0, w, h);
    ctx.translate(w / 2, h / 2);
    ctx.fillStyle = C.wallLight;
    for (let i = 0; i < 20; i++) {
      const a = (i / 20) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.arc(0, 0, w, a, a + Math.PI / 20);
      ctx.fill();
    }
    ctx.fillStyle = C.background;
    ctx.beginPath();
    ctx.arc(0, 0, w * DIAL, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = C.dial;
    ctx.lineWidth = w * 0.0052;
    ctx.stroke();
    for (let i = 0; i < 60; i++) {
      ctx.save();
      ctx.rotate((i / 60) * Math.PI * 2);
      ctx.globalAlpha = i % 5 ? 0.45 : 1;
      ctx.fillStyle = C.dial;
      const thick = i % 5 ? 0.0022 : 0.006;
      ctx.fillRect((-w * thick) / 2, -w * DIAL * 0.955, w * thick, w * DIAL * (i % 5 ? 0.065 : 0.147));
      ctx.restore();
    }
  }, []);
  const texture = useCanvasTexture(2048, 2048, draw);
  useFrame((_, delta) => {
    if (running) elapsed.current += Math.min(delta, 0.1);
    // tique seco, de segundo a segundo
    const goal = -Math.floor(elapsed.current) * (Math.PI / 30);
    angle.current += (goal - angle.current) * (reducedMotion ? 1 : 1 - Math.exp(-18 * Math.min(delta, 0.1)));
    hand.current.rotation.z = angle.current;
  });
  return (
    <group position={[0, 3.4, -8.5]}>
      <mesh>
        <planeGeometry args={[WALL, WALL]} />
        <meshBasicMaterial map={texture} toneMapped={false} />
      </mesh>
      <group ref={hand} position={[0, 0, 0.05]}>
        <mesh position={[0, 3.3, 0]}>
          <planeGeometry args={[0.2, 7.6]} />
          <meshBasicMaterial color={C.hand} toneMapped={false} />
        </mesh>
      </group>
      <mesh position={[0, 0, 0.06]}>
        <circleGeometry args={[0.45, 24]} />
        <meshBasicMaterial color={C.dial} toneMapped={false} />
      </mesh>
    </group>
  );
}

export function Pit({ running, reducedMotion }) {
  return (
    <>
      <hemisphereLight args={[C.sky, C.ground, 1.5]} />
      <directionalLight position={[2, 7, 9]} intensity={1.5} color={THEME.key} />
      {/* brilho da lava a subir pelas colunas */}
      <pointLight position={[0, 0.7, 3.4]} color={C.surface} intensity={26} distance={14} decay={1.6} />
      <Dial running={running} reducedMotion={reducedMotion} />
      <Surface reducedMotion={reducedMotion} />
    </>
  );
}
