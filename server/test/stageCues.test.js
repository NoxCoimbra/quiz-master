const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { pathToFileURL } = require('url');

const CLIENT = path.join(__dirname, '../../client/src');
const load = () => import(pathToFileURL(path.join(CLIENT, 'sound/stageCues.js')).href);
const stage = (file) => fs.readFileSync(path.join(CLIENT, 'display3d/rounds', file), 'utf8');
// lê `NOME = 123`, `NOME: 1.5` … do código do palco
const num = (src, name) => {
  const found = src.match(new RegExp(`\\b${name}\\s*[:=]\\s*([\\d.]+)`));
  assert.ok(found, `não encontrei ${name} no palco`);
  return Number(found[1]);
};

test('os tempos do som são os dos palcos 3D', async () => {
  const { T } = await load();
  const chao = stage('chaoCai/layout.js');
  const s = (name) => Math.round(num(chao, name) * 1000);
  assert.deepEqual(
    [T.chaoCai.run, T.chaoCai.rumble, T.chaoCai.drop, T.chaoCai.cheer, T.chaoCai.launch, T.chaoCai.air],
    [s('first'), s('RUMBLE'), s('DROP'), s('CHEER'), s('wait'), s('air')]
  );
  const cadeia = stage('cadeia/layout.js');
  assert.deepEqual(Object.values(T.cadeia), ['LET_GO', 'LAND', 'SNAP', 'FALL', 'TIMEOUT_FALL', 'CLOSE'].map((n) => num(cadeia, n)));
  const dart = stage('dart/layout.js');
  assert.deepEqual(Object.values(T.dart), ['THROW_MS', 'HIT_MS', 'LEAVE_MS'].map((n) => num(dart, n)));
  const floor = stage('theFloor/Stage.jsx');
  assert.deepEqual(Object.values(T.theFloor), ['SINK_AT', 'FLIP_AT', 'FLIP_EVERY'].map((n) => num(floor, n)));
  const bat = stage('batoteiro/layout.js');
  assert.deepEqual(Object.values(T.batoteiro), ['ARROW_EVERY', 'ARROW_MS', 'HUNT_MS'].map((n) => num(bat, n)));
  const ord = stage('ordering/layout.js');
  const first = num(ord, 'EXIT_MS') + 200 + num(ord, 'TRAVEL_MS');
  assert.deepEqual(T.ordering.landings, [0, 1, 2, 3].map((i) => first + i * num(ord, 'EVERY_MS')));
  assert.equal(T.interprete.verdict, num(stage('interprete/layout.js'), 'VERDICT'));
  const wheel = stage('wheel/Stage.jsx');
  assert.deepEqual([T.wheel.base, T.wheel.effect], [num(wheel, 'BASE_MS'), num(wheel, 'EFFECT_MS')]);
  const cofre = stage('cofre/layout.js');
  assert.deepEqual(
    Object.values(T.cofre),
    ['VERDICT_MS', 'GAIN_MS', 'ALARM_MS', 'CAGE_MS', 'CAGE_FALL_MS', 'TOSS_MS', 'FLIGHT_MS', 'FINAL_EXIT_MS', 'SHOW_MS', 'EXIT_MS', 'SHARE_MS'].map((n) => num(cofre, n))
  );
  // o servidor não corta a animação: cada fase dura mais do que o que a TV encena
  const vault = require('../src/config/gameConfig').rounds.find((round) => round.type === 'cofre');
  const banked = T.cofre.share + T.cofre.flight;
  assert.ok(vault.revealMs > T.cofre.toss + T.cofre.flight + 1000);
  assert.ok(vault.decisionRevealMs > banked + 1000);
  assert.ok(vault.heistEndMs > T.cofre.finalExit - T.cofre.exit + banked + 2000);
  const bomb = stage('bomb/throw.js');
  assert.deepEqual([T.bomb.release, T.bomb.caught], [Math.round(num(bomb, 'RELEASE') * 1000), Math.round(num(bomb, 'CATCH') * 1000)]);
  assert.equal(T.bomb.landed, Math.round(num(stage('bomb/Stage.jsx'), 'seconds') * 1000));
  // o servidor não rebenta a bomba no ar, e o passe acaba antes da pergunta seguinte
  const config = require('../src/config/gameConfig').rounds.find((round) => round.type === 'bomb');
  assert.equal(config.passCatchMs, T.bomb.caught);
  assert.ok(num(bomb, 'STEADY') * 1000 < config.passRevealMs);
});

test('todos os efeitos pedidos existem no SoundManager', async () => {
  const { stageCues } = await load();
  const src = fs.readFileSync(path.join(CLIENT, 'sound/SoundManager.js'), 'utf8');
  const perTeam = [{ teamId: 'a', answered: true, correct: true, inWave: true, guess: 5 }, { teamId: 'b', answered: true, fell: true, inWave: true, over: true, guess: 9 }];
  const phases = [
    ...['chaoCai', 'ordering', 'interprete', 'bomb', 'fastFinger'].map((roundType) => ({ phase: 'reveal', roundType, phaseData: { perTeam } })),
    { phase: 'reveal', roundType: 'salto', phaseData: { perTeam, revealMs: 9000, answer: 6, min: 0, max: 10 } },
    { phase: 'reveal', roundType: 'wheel', phaseData: { perTeam, effectLog: [{ effect: 'swapRandom' }] } },
    { phase: 'reveal', roundType: 'dart', phaseData: { dartResult: { eliminated: true } } },
    { phase: 'reveal', roundType: 'theFloor', phaseData: { result: { tilesWon: 4, betWinners: ['a'] } } },
    { phase: 'question', roundType: 'chaoCai', phaseData: { wave: 2, questionInWave: 1 } },
    ...['certa', 'intruso', 'tempo'].map((kind) => ({ phase: 'question', roundType: 'cadeia', phaseData: { lastMove: { kind } } })),
    { phase: 'vote', roundType: 'batoteiro', phaseData: { done: { votes: [1, 2], caughtBy: ['a'] } } },
    { phase: 'reveal', roundType: 'cofre', phaseData: { perTeam: [{ teamId: 'a', gained: 20 }, { teamId: 'b', caught: true, dropped: 45 }], leavers: [{ teamId: 'a', share: 45 }] } },
    { phase: 'decision', roundType: 'cofre', phaseData: { done: { leavers: [{ teamId: 'a', share: 10 }], stayers: ['b'] } } },
    { phase: 'decision', roundType: 'cofre', phaseData: { done: { leavers: [], stayers: ['a', 'b'] } } },
    { phase: 'passPick', roundType: 'bomb' },
    { phase: 'wheel', roundType: 'wheel', phaseData: { spun: true } },
    ...['rival', 'bet', 'taps', 'dare', 'judge'].map((step) => ({ phase: 'challenge', roundType: 'wheel', phaseData: { step } })),
  ];
  for (const p of phases) {
    const cues = stageCues(p);
    assert.ok(cues.length, `${p.roundType}/${p.phase} mudo`);
    for (const [ms, cue] of cues) {
      assert.ok(Number.isFinite(ms) && ms >= 0, `${p.roundType}: ${cue} em ${ms}`);
      assert.ok(src.includes(`case '${cue}':`), `falta o som ${cue}`);
    }
  }
});

test('nada denuncia o resultado antes da animação', async () => {
  const { stageCues, isStagedScore, T } = await load();
  const at = (p, cue) => stageCues(p).find(([, c]) => c === cue)?.[0];
  const perTeam = [{ teamId: 'a', answered: true, inWave: true, fell: true, over: true, guess: 9 }];
  assert.ok(at({ phase: 'reveal', roundType: 'chaoCai', phaseData: { perTeam } }, 'fall') >= T.chaoCai.drop);
  assert.ok(at({ phase: 'reveal', roundType: 'salto', phaseData: { perTeam, revealMs: 9000, answer: 6, min: 0, max: 10 } }, 'fall') > 9000 * 0.44, 'só cai depois de a ponte começar a partir');
  // O Cofre: o alarme só toca depois de dita a resposta, e os pontos de quem sai só
  // se ouvem quando chega cá fora; antes da revelação das decisões, silêncio
  const caughtOne = { phase: 'reveal', roundType: 'cofre', phaseData: { perTeam: [{ teamId: 'a', caught: true, dropped: 20 }] } };
  assert.ok(at(caughtOne, 'wrong') > at(caughtOne, 'reveal'));
  const leaving = { phase: 'decision', roundType: 'cofre', phaseData: { done: { leavers: [{ teamId: 'a', share: 0 }], stayers: [] } } };
  assert.ok(at(leaving, 'correct') > T.cofre.exit && at(leaving, 'steps') > at(leaving, 'reveal'));
  assert.deepEqual(stageCues({ phase: 'decision', roundType: 'cofre', phaseData: { decidedTeamIds: ['a'] } }), []);
  assert.ok(isStagedScore('cofre:saiu'));
  for (const reason of ['chaoCai:aguentou', 'salto:aterrou', 'ordering:posicoes', 'cadeia:certa', 'dart:eliminado', 'batoteiro:escapou']) assert.ok(isStagedScore(reason), reason);
  for (const reason of ['fastFinger:certa', 'batoteiro:certa', 'pointThief:certa', 'dart:sobreviveu', 'theFloor:territorio']) assert.ok(!isStagedScore(reason), reason);
});
