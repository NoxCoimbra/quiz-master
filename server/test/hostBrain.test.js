const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { pathToFileURL } = require('url');

const ROOT = path.join(__dirname, '../..');
const SRC = path.join(ROOT, 'client/src/sound/hostBrain.js');
const gameConfig = require('../src/config/gameConfig');

const load = () => import(pathToFileURL(SRC).href);
const scriptIds = () =>
  [...fs.readFileSync(path.join(ROOT, 'GUIAO_APRESENTADOR.md'), 'utf8').matchAll(/^- \*\*([\w-]+)\*\* — /gm)].map((m) => m[1]);

const teams = ['a', 'b', 'c'].map((teamId, i) => ({ teamId, colorId: i, score: 100 - i * 10, connected: true }));

async function setup({ random = () => 0, state = {} } = {}) {
  const { createHostBrain } = await load();
  const said = [];
  let stops = 0;
  const full = { teams, game: { phase: 'round' }, answeredTeamIds: [], lastQuestion: null, round: { phaseId: 1 }, ...state };
  const brain = createHostBrain({ say: (ids, opts) => said.push(Object.assign(ids, { delay: opts.delay })), stop: () => (stops += 1), getState: () => full, random });
  const phase = (roundType, name, phaseData = {}) => brain.handlers['round:phase']({ roundType, phase: name, phaseData });
  return { brain, said, phase, stops: () => stops, on: (e, p = {}) => brain.handlers[e](p) };
}

test('todas as falas que o código pode dizer existem no guião (e vice-versa)', () => {
  const src = fs.readFileSync(SRC, 'utf8');
  const known = new Set(scriptIds());
  const groups = Object.fromEntries(
    [...src.match(/const VARIANTS = \{([\s\S]*?)\};/)[1].matchAll(/'?([\w-]+)'?: (\d+)/g)].map((m) => [m[1], Number(m[2])])
  );
  const used = new Set();
  for (const [group, n] of Object.entries(groups)) for (let i = 1; i <= n; i++) used.add(`${group}-${i}`);
  for (let i = 0; i < 8; i++) used.add(`cor-${i}`);
  for (const r of gameConfig.rounds) used.add(`regras-${r.type}`).add(`fim-${r.type}`);
  for (const e of gameConfig.rounds.find((r) => r.type === 'wheel').effects) used.add(`roleta-${e.id}`);
  // as da classificação escolhem-se na encenação (variant() dá -1 ou -2)
  const staging = fs.readFileSync(path.join(ROOT, 'client/src/display3d/standings.js'), 'utf8');
  for (const [, id] of staging.matchAll(/'(placar-[a-z-]+)'/g)) used.add(id);
  for (const group of ['ronda', 'terceiro', 'segundo', 'primeiro']) used.delete(`placar-${group}`), used.add(`placar-${group}-1`).add(`placar-${group}-2`);
  for (const [, id] of src.matchAll(/'([a-z]+(?:-[a-z0-9]+)*)'/g)) if (known.has(id)) used.add(id);

  assert.deepEqual([...used].filter((id) => !known.has(id)), [], 'ditas mas fora do guião');
  assert.deepEqual([...known].filter((id) => !used.has(id)), [], 'no guião mas nunca ditas');
});

test('início: abre o jogo uma vez e explica as regras de cada ronda', async () => {
  const { said, on } = await setup();
  on('round:started', { type: 'bomb' });
  on('round:started', { type: 'dart' });
  assert.deepEqual(said.map((s) => [...s]), [['inicio-1', 'regras-bomb'], ['regras-dart']]);
});

test('cala-se quando a pergunta tem som ou vídeo', async () => {
  const { said, phase, stops } = await setup();
  phase('fastFinger', 'question', { question: { media: { type: 'audio' } } });
  assert.equal(stops(), 1);
  assert.deepEqual(said, []);
});

test('reveal: ninguém acertou / ninguém respondeu / só uma', async () => {
  const run = async (perTeam) => {
    const { said, phase } = await setup({ random: () => 0.99 });
    phase('fastFinger', 'reveal', { perTeam });
    return said[0]?.[0].replace(/-\d$/, '');
  };
  const p = (answered, correct) => ['a', 'b', 'c'].map((teamId, i) => ({ teamId, answered: answered[i], correct: correct[i] }));
  assert.equal(await run(p([1, 1, 1], [0, 0, 0])), 'ninguem');
  assert.equal(await run(p([0, 0, 0], [0, 0, 0])), 'vazio');
  assert.equal(await run(p([1, 1, 1], [0, 1, 0])), 'so-um');
  assert.equal(await run(p([1, 1, 1], [1, 1, 1])), 'todos-certos');
});

test('cadeia: distingue intruso de tempo esgotado', async () => {
  const { said, phase } = await setup();
  const list = { text: 'L' };
  phase('cadeia', 'question', { list, picked: [], eliminatedIds: [] });
  phase('cadeia', 'question', { list, picked: [{ index: 0, correct: false }], eliminatedIds: ['a'] });
  phase('cadeia', 'question', { list, picked: [{ index: 0, correct: false }], eliminatedIds: ['a', 'b'] });
  assert.deepEqual(said.map((s) => s[0]), ['cadeia-intruso-1', 'cadeia-tempo']);
});

test('roubo: reconhece que a vítima era o líder antes do roubo', async () => {
  const after = [{ ...teams[0], score: 75 }, { ...teams[1], score: 115 }, teams[2]];
  const { said, on } = await setup({ state: { teams: after } });
  on('steal:done', { thiefId: 'b', victimId: 'a', amount: 25 });
  assert.equal(said[0][0], 'roubo-lider');
});

test('o batoteiro nunca é denunciado por ser o único que não vota', async () => {
  const { said, phase, on } = await setup();
  phase('batoteiro', 'vote', { candidates: [] });
  said.length = 0;
  on('question:answered', { teamId: 'a', answeredCount: 2, eligibleCount: 3 });
  assert.deepEqual(said, []);
});

test('O Chão Cai e O Salto: a fala espera pela animação que mostra o resultado', async () => {
  const { said, phase } = await setup();
  const perTeam = [{ teamId: 'a', inWave: true, fell: true }, { teamId: 'b', inWave: true, fell: true }];
  phase('chaoCai', 'reveal', { perTeam, waveOver: true, waveWinnerIds: [] });
  phase('salto', 'reveal', { revealMs: 9000, perTeam: [{ teamId: 'a', answered: true, over: true }, { teamId: 'b', answered: true, exact: true }] });
  assert.deepEqual(said.map((s) => s[0]), ['chao-todos', 'salto-exato']);
  assert.ok(said[0].delay > 2300 && said[1].delay > 9000 * 0.86);
});

test('O Cofre: a última pergunta, as jaulas e a revelação das decisões têm fala própria', async () => {
  const { said, phase } = await setup();
  const q = (extra) => phase('cofre', 'question', { question: { id: 'q' }, heist: 1, questionInHeist: 1, carried: 0, ...extra });
  const inHeist = (teamId, caught) => ({ teamId, inHeist: true, answered: true, correct: !caught, caught });
  q({});
  phase('cofre', 'reveal', { perTeam: [inHeist('a', true), inHeist('b', true), { teamId: 'c', inHeist: false }] });
  phase('cofre', 'decision', { inside: ['a', 'b'] });
  phase('cofre', 'decision', { inside: ['a', 'b'], done: { leavers: [], stayers: ['a', 'b'] } });
  phase('cofre', 'decision', { inside: ['a', 'b'], done: { leavers: [{ teamId: 'a' }, { teamId: 'b' }], stayers: [] } });
  q({ last: true });
  phase('cofre', 'reveal', { final: true, perTeam: [inHeist('a', false)], leavers: [{ teamId: 'a', share: 0 }] });
  q({ heist: 2, carried: 45 });
  assert.deepEqual(said.map((s) => s[0]), ['cofre-todos-apanhados', 'cofre-decidir', 'cofre-ninguem-sai', 'cofre-todos-saem', 'cofre-ultima', 'cofre-escapou', 'cofre-mesa']);
  // fala depois de a jaula bater no chão e de as decisões aparecerem
  assert.ok(said[0].delay > 2500 && said[2].delay > 900 && said[5].delay > 3600);
});

test('roleta: o fim de um desafio sem pergunta tem fala própria e quem não jogou não conta', async () => {
  const { said, phase } = await setup();
  const perTeam = [{ teamId: 'a', played: true, answered: true, correct: true }, { teamId: 'b', played: false }, { teamId: 'c', played: false }];
  const reveal = (id, outcome, questionId = null) => phase('wheel', 'reveal', { effect: { id }, outcome, questionId, perTeam });
  reveal('dare', { approved: true });
  reveal('dare', { approved: false });
  reveal('dare', { passed: true });
  reveal('mind', { best: [] });
  reveal('taps', { taps: {} });
  reveal('duel', { winnerId: 'a' }, 'q');
  assert.deepEqual(said.map((s) => s[0]), ['roleta-aprovado', 'roleta-chumbado', 'roleta-passou', 'roleta-diferentes', 'roleta-toques', 'roleta-duelo-fim']);
  said.length = 0;
  reveal('hotSeat', { success: true }, 'q');
  assert.ok(!/^(so-um|vazio|ninguem)/.test(said[0]?.at(-1) || ''), 'a plateia não é gente que não respondeu');
});

test('O Que É Isto?: re-anunciar a mesma imagem não repete a abertura', async () => {
  const { said, phase } = await setup({ random: () => 0.9 });
  const zoom = (running, progressStart, extra) => phase('oQueEIsto', 'question', { question: { id: 'q' }, zoom: { running, progressStart }, ...extra });
  zoom(true, 0);
  zoom(false, 0.1, { activeTeamId: 'a' });
  zoom(true, 0.1);
  assert.deepEqual(said.map((s) => s[0].replace(/-\d$/, '')), ['zoom-inicio', 'zoom-cedo']);
});

test('cada ronda tem música de fundo e de apresentação próprias', () => {
  const ui = path.join(ROOT, 'client/public/media/sons/ui');
  const loops = JSON.parse(fs.readFileSync(path.join(ui, 'fundos.json'), 'utf8')).duracoes;
  for (const { type } of gameConfig.rounds) {
    assert.ok(fs.existsSync(path.join(ui, `fundo-${type}.mp3`)), `falta fundo-${type}`);
    assert.ok(loops[`fundo-${type}`], `falta a duração de fundo-${type}`);
    assert.ok(fs.existsSync(path.join(ui, `round-${type}.mp3`)), `falta round-${type}`);
  }
});

test('errar no botão vermelho ouve-se mesmo com 0 pontos (sem score:applied)', async () => {
  const { said, phase, on } = await setup({ random: () => 0.9 });
  phase('pointThief', 'question', { question: { id: 'q' } });
  on('buzz:queue', { activeTeamId: 'a', lockedOut: [] });
  on('buzz:queue', { activeTeamId: 'b', lockedOut: ['a'] });
  on('score:applied', { reason: 'pointThief:timeout' });
  on('buzz:queue', { activeTeamId: null, lockedOut: ['a', 'b'] });
  assert.deepEqual(said.map((s) => s[0].replace(/-\d$/, '')), ['buzz-errado', 'buzz-timeout']);
});

test('pausa: o que esperava pela animação continua de onde parou', async () => {
  const { createPausableTimers } = await import(pathToFileURL(path.join(ROOT, 'client/src/sound/pausableTimers.js')).href);
  let clock = 0;
  const waits = [];
  const timers = createPausableTimers({ now: () => clock, start: (fn, ms) => waits.push({ fn, ms }) - 1, stop: (id) => id !== null && (waits[id].fn = null) });
  let fired = 0;
  timers.set(() => (fired += 1), 3000);
  clock = 1000;
  timers.pause();
  assert.equal(waits[0].fn, null);
  clock = 60000;
  timers.resume();
  assert.equal(waits[1].ms, 2000);
  waits[1].fn();
  assert.equal(fired, 1);
});

test('placar: fim da ronda, a frase e o nome de quem mais faturou, na mesma fila', async () => {
  const named = teams.map((t, i) => ({ ...t, name: ['Os Bugs 🐛', 'Xutos', 'Zé'][i] }));
  const { createHostBrain } = await load();
  const said = [];
  const state = { teams: named, game: { phase: 'round' }, show: { running: true }, answeredTeamIds: [], round: null };
  const brain = createHostBrain({ say: (ids, opts) => said.push({ ids, opts }), stop() {}, getState: () => state, roundStart: () => ({ a: 0, b: 80, c: 80 }), random: () => 0 });
  brain.handlers['round:phase']({ roundType: 'bomb', phase: 'scoreboard', phaseData: { leaderboard: named } });
  const [outro, best] = said[0].ids;
  assert.deepEqual([outro.id, best.id.replace(/-\d$/, ''), best.name], ['fim-bomb', 'placar-ronda', 'Os Bugs']);
  assert.ok(best.nameAt > best.at);

  brain.handlers['round:ended']({ summary: { roundType: 'bomb' } });
  assert.deepEqual(said[1].ids.map((line) => line.name), ['Zé', 'Xutos', 'Os Bugs']);
  // em espetáculo só cabe uma frase curta, depois dos nomes, e só quando há notícia
  assert.equal(said.length, 3);
  assert.match(said[2].ids[0], /^resumo-(lider-novo|renhido|fosso)$/);
  assert.ok(said[2].opts.delay > 0);
  state.show = null;
  brain.handlers['round:ended']({ summary: { roundType: 'bomb' } });
  assert.match(said.at(-1).ids[0], /^tabela/);
});

test('fim do jogo: diz quem ganhou; no empate diz todos e não fala da contagem que não houve', async () => {
  const { said, on } = await setup();
  on('game:ended', { endedBy: 'finalCountdown', winner: { teamId: 'a', name: 'Zé' }, winners: [{ teamId: 'a', name: 'Zé' }] });
  on('game:ended', { winner: { teamId: 'a', name: 'Zé' }, winners: [{ teamId: 'a', name: 'Zé' }, { teamId: 'b', name: 'Xutos' }] });
  assert.deepEqual([said[0][0], said[0][1].id, said[0][1].name], ['fim-finalCountdown', 'placar-campeao', 'Zé']);
  assert.deepEqual([said[1][0].id, said[1][0].name], ['placar-campeoes', 'Zé e Xutos']);
});

test('salto: por um triz tem fala própria, só quando foi mesmo à justa', async () => {
  const { said, phase } = await setup();
  const reveal = (perTeam) => phase('salto', 'reveal', { revealMs: 9000, answer: 100, perTeam });
  reveal([{ teamId: 'a', answered: true, over: true, guess: 102 }, { teamId: 'b', answered: true, guess: 40 }]);
  reveal([{ teamId: 'a', answered: true, guess: 98 }, { teamId: 'b', answered: true, over: true, guess: 300 }]);
  reveal([{ teamId: 'a', answered: true, over: true, guess: 150 }, { teamId: 'b', answered: true, guess: 40 }]);
  reveal([{ teamId: 'a', answered: true, guess: 50 }]);
  assert.deepEqual(said.map((s) => s[0].replace(/-\d$/, '')), ['salto-quase', 'salto-rente', 'salto-cairam', 'salto-ninguem']);
});

test('o que se repete na ronda muda de fala: três bombas, três frases', async () => {
  const { said, phase } = await setup();
  for (const bombNumber of [1, 2, 3]) phase('bomb', 'question', { bombNumber, holderTeamId: 'a' });
  assert.deepEqual(said.map((s) => s[0]).sort(), ['bomba-inicio-1', 'bomba-inicio-2', 'bomba-inicio-3']);
});

test('contagem final: avisa que acelerou, e cala a música antes do duelo e do campeão', async () => {
  const { createHostBrain } = await load();
  const said = [];
  const hushed = [];
  const state = { teams, game: { phase: 'round' }, answeredTeamIds: [], lastQuestion: null, round: { phaseId: 1 } };
  const brain = createHostBrain({ say: (ids, opts) => said.push({ ids, opts }), stop() {}, hush: (ms, delay = 0) => hushed.push([ms, delay]), getState: () => state, random: () => 0 });
  for (let q = 1; q <= 4; q++) brain.handlers['round:phase']({ roundType: 'finalCountdown', phase: 'question', phaseData: {} });
  assert.deepEqual(said.map((s) => s.ids[0]), ['final-inicio', 'final-acelera-1']);
  brain.handlers['drain:tick']({ scores: { a: 50, b: 40, c: 0 }, eliminated: ['c'] });
  assert.equal(hushed.length, 1);
  assert.deepEqual([said.at(-1).ids[1], said.at(-1).opts.delay], ['final-duelo', hushed[0][0]]);
  brain.handlers['game:ended']({ winner: teams[0], endedBy: 'finalCountdown' });
  assert.equal(hushed.length, 2);
  assert.ok(said.at(-1).opts.delay >= hushed[1][0], 'só fala depois do silêncio');
});

test('Mentira Coletiva: não comenta o resultado antes de a TV o contar', async () => {
  const { said, phase } = await setup();
  const p = (teamId, correct, fooled) => ({ teamId, answered: true, correct, fooled });
  phase('mentiraColetiva', 'question', { question: { id: 'q' } });
  phase('mentiraColetiva', 'vote', { options: [] });
  const perTeam = [p('a', false, 3), p('b', false, 0), p('c', true, 0)];
  phase('mentiraColetiva', 'reveal', { paid: false, perTeam });
  assert.deepEqual(said.map((s) => s[0]), ['mentira-escrever-1', 'mentira-votar']);
  phase('mentiraColetiva', 'reveal', { paid: true, perTeam });
  assert.equal(said.at(-1)[0], 'mentira-mestre');
});

test('a Ana é agradecida nas regras da ronda dela, não no fim do jogo', async () => {
  const { said, on } = await setup();
  on('game:ended', { winners: [{ teamId: 'a', name: 'A' }] });
  assert.equal([...said.at(-1)].at(-1), 'despedida');
  assert.ok(![...said.at(-1)].includes('obrigado-ana'));
  const rules = fs.readFileSync(path.join(ROOT, 'GUIAO_APRESENTADOR.md'), 'utf8').match(/^- \*\*regras-mentiraColetiva\*\* — (.+)$/m)[1];
  assert.match(rules, /Ana/);
});
