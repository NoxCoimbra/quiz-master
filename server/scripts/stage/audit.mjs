// Auditoria do realizador da TV: que cena dá cada ronda em cada fase que o
// servidor consegue emitir. Falha se alguma cair na cena 2D de recurso.
// Uso: node scripts/stage/audit.mjs
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const client = path.join(path.dirname(fileURLToPath(import.meta.url)), '../../../client');
const { createServer } = await import(createRequire(path.join(client, 'package.json')).resolve('vite').replace(/index\.cjs$/, 'dist/node/index.js'));
const config = createRequire(import.meta.url)('../../src/config/gameConfig');

// o mínimo de browser que os módulos pedem ao carregar
const nothing = () => new Proxy(function () {}, { get: (_, key) => (key === Symbol.toPrimitive ? () => '' : key === 'then' ? undefined : nothing()), apply: nothing, construct: nothing });
Object.assign(globalThis, {
  window: Object.assign(globalThis, { location: { origin: 'http://localhost', search: '', protocol: 'http:', host: 'localhost', port: '' }, matchMedia: () => ({ matches: false, addEventListener() {}, removeEventListener() {} }), addEventListener() {}, removeEventListener() {} }),
  document: nothing(), localStorage: { getItem: () => null, setItem() {}, removeItem() {} }, sessionStorage: { getItem: () => null, setItem() {} },
});

// Fases próprias de cada ronda, tiradas de server/src/rounds (as comuns juntam-se abaixo).
const PLAY = { question: {}, reveal: { perTeam: [] } };
const OWN = {
  wheel: { wheel: {}, challenge: { step: 'mind', effect: { id: 'mind' } }, ...PLAY }, dart: { ...PLAY, dart: {} }, bomb: { categoryPick: {}, ...PLAY, passPick: {} },
  batoteiro: { ...PLAY, vote: {} }, mentiraColetiva: { question: {}, vote: { options: [] }, reveal: { options: [], perTeam: [] } }, theFloor: { duelPick: { state: 'pick' }, duel: {}, reveal: {} },
  highStakes: { stakePick: {}, ...PLAY }, pointThief: { categoryPick: {}, ...PLAY, stealPick: {} },
  cofre: { ...PLAY, decision: { inside: [] } },
  fastFinger: { categoryPick: {}, ...PLAY }, ordering: { categoryPick: {}, ...PLAY }, reflex: { question: {} },
};

const vite = await createServer({ root: client, server: { middlewareMode: true, hmr: false }, appType: 'custom', logLevel: 'error', optimizeDeps: { noDiscovery: true, include: [] } });
let bad = 0;
try {
  const { direct } = await vite.ssrLoadModule('/src/display3d/useShowDirector.js');
  for (const { type } of config.rounds) {
    const phases = { intro: {}, countdown: { seconds: 3 }, ...(OWN[type] || PLAY), scoreboard: type === 'finalCountdown' ? { isFinale: true } : type === 'reflex' ? { recap: [{}] } : {} };
    const row = Object.entries(phases).map(([phase, phaseData]) => {
      const { scene, stageType } = direct({ game: { phase: 'round' }, round: { roundType: type, phase, phaseData }, gameResult: null, beat: 0 });
      if (scene === 'fallback') bad += 1;
      return `${phase}→${scene}${stageType ? '*' : ''}`;
    });
    console.log(type.padEnd(15), row.join('  '));
  }
} finally {
  await vite.close();
}
console.log(bad ? `❌ ${bad} fases na cena de recurso` : '✅ nenhuma fase na cena de recurso  (* = palco 3D próprio)');
process.exit(bad ? 1 : 0);
