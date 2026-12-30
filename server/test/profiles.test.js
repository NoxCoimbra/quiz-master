const { test } = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const Game = require('../src/core/Game');
const TimerService = require('../src/core/TimerService');
const ProfileStore = require('../src/profiles/ProfileStore');
const { CATALOG } = require('../src/players/recipe');
const gameConfig = require('../src/config/gameConfig');
const { fakeClock, seededRandom } = require('./helpers');

const PHOTO = `data:image/png;base64,${Buffer.from('foto').toString('base64')}`;
const [CHEF, PUNK] = ['chef', 'punk'].map((id) => CATALOG.presets.find((p) => p.id === id).recipe);

function setup(t) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'quiz-perfis-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const clock = fakeClock();
  t.mock.method(Date, 'now', clock.now);
  const emitted = [];
  const io = {
    emit: (event, payload) => emitted.push({ event, payload }),
    to: () => ({ emit() {} }),
    sockets: { sockets: new Map() },
  };
  const store = new ProfileStore(dir);
  const timers = new TimerService({ now: clock.now, schedule: clock.schedule, cancel: clock.cancel });
  const game = new Game(io, gameConfig, { random: seededRandom(3), timers, profiles: store });
  const join = (payload, id) => game.handleJoin(payload, { id });
  return { dir, clock, emitted, store, game, join, reload: () => new ProfileStore(dir) };
}

// ── perfis ───────────────────────────────────────────────────────────
test('guardar ao entrar: o perfil sobrevive a um reinício do servidor', (t) => {
  const { join, reload } = setup(t);
  const { team } = join({ name: 'Afonso', character: CHEF, avatar: PHOTO, saveProfile: true }, 's1');
  const saved = reload().get(team.profileId);
  assert.equal(saved.name, 'Afonso');
  assert.deepEqual(saved.character, CHEF);
  assert.equal(reload().avatar(saved.id).buffer.toString(), 'foto');
});

test('convidado não deixa rasto', (t) => {
  const { join, dir } = setup(t);
  assert.equal(join({ name: 'Afonso' }, 's1').team.profileId, null);
  assert.deepEqual(fs.readdirSync(dir), []);
});

test('entrar com o perfil traz nome, personagem e foto; mudar de personagem fica guardado', (t) => {
  const { game, join, reload } = setup(t);
  const { profileId } = join({ name: 'Afonso', character: CHEF, avatar: PHOTO, saveProfile: true }, 's1').team;
  game.resetGame();
  const { team } = join({ profileId }, 's2');
  assert.equal(team.name, 'Afonso');
  assert.deepEqual(team.character, CHEF);
  assert.equal(game.state.getAvatar(team.teamId).buffer.toString(), 'foto');
  game.resetGame();
  join({ profileId, character: PUNK }, 's3');
  assert.deepEqual(reload().get(profileId).character, PUNK);
});

test('perfil em uso não pode ser roubado, mas volta ao lugar se tiver caído', (t) => {
  const { game, join } = setup(t);
  const { team } = join({ name: 'Afonso', saveProfile: true }, 's1');
  assert.equal(join({ profileId: team.profileId }, 's2').code, 'perfil_em_uso');
  game.handleDisconnect('s1');
  const back = join({ profileId: team.profileId }, 's2');
  assert.equal(back.team.teamId, team.teamId);
  assert.equal(back.resumed, true);
});

test('nome de perfil repetido (acentos e maiúsculas à parte) é recusado sem entrar no jogo', (t) => {
  const { game, join } = setup(t);
  join({ name: 'João', saveProfile: true }, 's1');
  game.resetGame();
  assert.equal(join({ name: 'joao', saveProfile: true }, 's2').code, 'perfil_existe');
  assert.equal(game.state.teams.size, 0);
  assert.equal(join({ profileId: 'nao-existe' }, 's2').code, 'perfil_inexistente');
});

test('duplo toque em Entrar devolve a mesma equipa e um só perfil', (t) => {
  const { store, join } = setup(t);
  const first = join({ name: 'Afonso', saveProfile: true }, 's1');
  const second = join({ name: 'Afonso', saveProfile: true }, 's1');
  assert.equal(second.team.teamId, first.team.teamId);
  assert.equal(store.list().length, 1);
});

test('mudar o nome chega à equipa em jogo; apagar deixa-a como convidada', (t) => {
  const { game, store, join } = setup(t);
  const { team } = join({ name: 'Afonso', saveProfile: true }, 's1');
  const { profileId } = team;
  assert.equal(game.renameProfile(profileId, 'Afonsinho').ok, true);
  assert.equal(team.name, 'Afonsinho');
  game.deleteProfile(profileId);
  assert.equal(team.profileId, null);
  assert.equal(store.list().length, 0);
});

test('perfis guardados com 20 caracteres carregam cortados a 14, sem ficarem iguais', (t) => {
  const { dir, reload } = setup(t);
  const id = (n) => `00000000-0000-4000-8000-00000000000${n}`;
  const profiles = ['Equipa Maravilhosa 8', 'Equipa Maravilhosa 9', 'Equipa Maravil', 'Bia'].map((name, i) => ({ id: id(i), name, avatar: null }));
  fs.writeFileSync(path.join(dir, 'profiles.json'), JSON.stringify({ profiles }));
  const store = reload();
  assert.deepEqual([0, 1, 2, 3].map((i) => store.get(id(i)).name), ['Equipa Marav 2', 'Equipa Marav 3', 'Equipa Maravil', 'Bia']);
  assert.equal(store.rename(id(3), 'Beatriz   Vasconcelos').profile.name, 'Beatriz Vascon');
  assert.equal(reload().get(id(0)).name, 'Equipa Marav 2', 'estável depois de gravado');
});

test('perfil antigo de nome comprido entra no jogo pelo nome cortado', (t) => {
  const { dir } = setup(t);
  const id = '00000000-0000-4000-8000-000000000000';
  fs.writeFileSync(path.join(dir, 'profiles.json'), JSON.stringify({ profiles: [{ id, name: 'Os Bugs da Madrugada', avatar: null }] }));
  const store = new ProfileStore(dir);
  const io = { emit() {}, to: () => ({ emit() {} }), sockets: { sockets: new Map() } };
  const game = new Game(io, gameConfig, { profiles: store });
  assert.equal(game.handleJoin({ profileId: id }, { id: 's1' }).team.name, 'Os Bugs da Mad');
  assert.equal(game.handleJoin({ name: 'Os Bugs da Madrugada', saveProfile: true }, { id: 's2' }).code, 'perfil_existe');
});

test('ficheiro corrompido é posto de lado e o servidor arranca', (t) => {
  const { dir, reload } = setup(t);
  t.mock.method(console, 'error', () => {});
  fs.writeFileSync(path.join(dir, 'profiles.json'), '{ "profiles": [');
  assert.deepEqual(reload().list(), []);
  assert.ok(fs.existsSync(path.join(dir, 'profiles.json.corrompido')));
});

// ── registo do jogo ──────────────────────────────────────────────────
// Joga perguntas do Dedo Mais Rápido: plan[i] = { teamId: [msAteResponder, acerta] }
function playFastFinger({ game, clock }, plan) {
  game.startRound('fastFinger');
  game.adminNext();
  clock.advance(3000);
  for (const answers of plan) {
    while (game.round.phase !== 'question') {
      if (game.round.phase === 'reveal') game.adminNext();
      else clock.advance(500);
    }
    const { correct } = game.round.currentQuestion;
    let elapsed = 0;
    for (const [teamId, [ms, right]] of Object.entries(answers).sort((a, b) => a[1][0] - b[1][0])) {
      clock.advance(ms - elapsed);
      elapsed = ms;
      game.handleAnswer(teamId, right ? correct : (correct + 1) % 4);
    }
    clock.advance(1000);
  }
  game.adminEndRound();
}

test('uma ronda real fica registada: certas, tempos, categoria e quem a venceu', (t) => {
  const env = setup(t);
  const a = env.join({ name: 'Afonso', saveProfile: true }, 's1').team;
  const b = env.join({ name: 'Bia' }, 's2').team;
  playFastFinger(env, [
    { [a.teamId]: [1000, true], [b.teamId]: [3000, true] },
    { [a.teamId]: [1500, true], [b.teamId]: [2000, false] },
  ]);
  const [record] = env.reload().listGames();
  const [round] = record.rounds;
  assert.equal(record.status, 'incomplete');
  assert.deepEqual(
    round.answers.map((x) => [x.teamId === a.teamId ? 'a' : 'b', x.correct, x.ms]),
    [['a', true, 1000], ['b', true, 3000], ['a', true, 1500], ['b', false, 2000]]
  );
  assert.ok(round.answers.every((x) => typeof x.category === 'string'));
  assert.deepEqual([round.results[a.teamId].place, round.results[a.teamId].beat], [1, 1]);
  assert.deepEqual([round.results[b.teamId].place, round.results[b.teamId].beat], [2, 0]);
});

test('O Cofre fica registado: só as respostas contam, as decisões de sair ou ficar não', (t) => {
  const env = setup(t);
  const a = env.join({ name: 'Afonso', saveProfile: true }, 's1').team;
  const b = env.join({ name: 'Bia' }, 's2').team;
  const { game, clock } = env;
  game.startRound('cofre');
  game.adminNext();
  clock.advance(3000);
  assert.equal(game.round.phase, 'question');
  const { correct } = game.round.currentQuestion;
  clock.advance(2000);
  game.handleAnswer(a.teamId, correct);
  clock.advance(1000);
  game.handleAnswer(b.teamId, (correct + 1) % 4);
  clock.advance(1000);
  assert.equal(game.round.phase, 'reveal');
  game.adminNext();
  assert.equal(game.round.phase, 'decision');
  clock.advance(4000);
  game.handlePick(a.teamId, { kind: 'leave', value: true });
  clock.advance(1000); // decidiram todos: revela-se e o saco passa a pontos
  game.adminEndRound();
  const [round] = env.reload().listGames()[0].rounds;
  assert.deepEqual(round.answers.map((x) => [x.teamId === a.teamId ? 'a' : 'b', x.correct, x.ms]), [['a', true, 2000], ['b', false, 3000]]);
  assert.equal(round.results[a.teamId].points, 20);
  assert.deepEqual([round.results[a.teamId].place, round.results[b.teamId].place], [1, 2]);
});

test('a pausa não conta como demora', (t) => {
  const env = setup(t);
  const a = env.join({ name: 'Afonso', saveProfile: true }, 's1').team;
  env.join({ name: 'Bia' }, 's2');
  const { game, clock } = env;
  game.startRound('fastFinger');
  game.adminNext();
  while (game.round.phase !== 'question') clock.advance(500);
  clock.advance(1000);
  game.pause();
  clock.advance(60000);
  game.resume();
  clock.advance(500);
  game.handleAnswer(a.teamId, 0);
  game.adminReveal();
  game.adminEndRound();
  assert.ok(env.store.listGames()[0].rounds[0].answers[0].ms <= 2000);
});

test('ajustes do admin não decidem quem venceu a ronda e uma ronda vazia não conta', (t) => {
  const env = setup(t);
  const a = env.join({ name: 'Afonso', saveProfile: true }, 's1').team;
  const b = env.join({ name: 'Bia' }, 's2').team;
  const { game } = env;
  game.startRound('fastFinger');
  game.adjustScore(b.teamId, 500);
  game.adminEndRound();
  assert.equal(env.store.listGames().length, 0);

  game.startRound('fastFinger');
  game.scoring.apply({ teamId: a.teamId, delta: 10, reason: 'fastFinger:certa' });
  game.adjustScore(b.teamId, 500);
  game.adminEndRound();
  assert.equal(env.store.listGames()[0].rounds[0].results[a.teamId].place, 1);
});

test('o batoteiro sabe a resposta: não conta para as certas dele', (t) => {
  const env = setup(t);
  const teams = ['Afonso', 'Bia', 'Caio'].map((name, i) => env.join({ name, saveProfile: true }, `s${i}`).team);
  const { game, clock } = env;
  game.startRound('batoteiro');
  game.adminNext();
  while (game.round.phase !== 'question') clock.advance(500);
  const cheater = game.round.batoteiroId;
  teams.forEach((x) => game.handleAnswer(x.teamId, game.round.currentQuestion.correct));
  clock.advance(1000);
  game.adminEndRound();
  const { answers } = env.store.listGames()[0].rounds[0];
  assert.equal(answers.length, 2);
  assert.ok(answers.every((x) => x.teamId !== cheater));
});

test('a bomba: acertar passa-a, errar fica com ela — ambos contam', (t) => {
  const env = setup(t);
  ['Afonso', 'Bia', 'Caio'].forEach((name, i) => env.join({ name, saveProfile: true }, `s${i}`));
  const { game, clock } = env;
  game.startRound('bomb');
  game.adminNext();
  while (game.round.phase !== 'question') clock.advance(500);
  const holder = game.round.holderTeamId;
  game.handleAnswer(holder, (game.round.currentQuestion.correct + 1) % 4);
  game.handleAnswer(holder, game.round.currentQuestion.correct);
  game.adminEndRound();
  assert.deepEqual(
    env.store.listGames()[0].rounds[0].answers.map((x) => [x.teamId, x.correct]),
    [[holder, false], [holder, true]]
  );
});

test('Contagem Final fecha o jogo: vencedor, prémios da noite e conquistas novas', (t) => {
  const env = setup(t);
  const a = env.join({ name: 'Afonso', saveProfile: true }, 's1').team;
  const b = env.join({ name: 'Bia' }, 's2').team;
  const { game, clock } = env;
  game.startRound('finalCountdown');
  game.adminNext();
  for (let i = 0; game.phase === 'round' && i < 5000; i++) {
    if (game.round.phase === 'question') game.handleAnswer(a.teamId, game.round.currentQuestion.correct);
    clock.advance(250);
  }
  assert.equal(game.phase, 'ended');
  const [record] = env.store.listGames();
  assert.equal(record.status, 'finished');
  assert.equal(record.winnerTeamId, a.teamId);
  assert.equal(record.rounds[0].results[a.teamId].place, 1);
  assert.equal(record.rounds[0].results[b.teamId].place, 2);
  const { highlights } = env.emitted.find((e) => e.event === 'game:ended').payload;
  assert.ok(highlights.awards.some((x) => x.id === 'correct' && x.teamId === a.teamId));
  assert.deepEqual(highlights.unlocks.filter((u) => ['estreia', 'vitoria'].includes(u.id)).map((u) => u.teamId), [a.teamId, a.teamId]);
});

test('Contagem Final sem uma única resposta também dá a vitória', (t) => {
  const env = setup(t);
  env.join({ name: 'Afonso', saveProfile: true }, 's1');
  const b = env.join({ name: 'Bia', saveProfile: true }, 's2').team;
  const { game, clock } = env;
  game.startRound('finalCountdown');
  game.adjustScore(b.teamId, 50);
  game.adminNext();
  for (let i = 0; game.phase === 'round' && i < 5000; i++) clock.advance(250);
  const [record] = env.store.listGames();
  assert.equal(record.winnerTeamId, b.teamId);
  assert.equal(record.rounds[0].results[b.teamId].place, 1);
});

test('convidado que se guarda no fim leva o jogo consigo', (t) => {
  const env = setup(t);
  const a = env.join({ name: 'Afonso' }, 's1').team;
  const b = env.join({ name: 'Bia' }, 's2').team;
  playFastFinger(env, [{ [a.teamId]: [1000, true], [b.teamId]: [3000, false] }]);
  assert.equal(env.store.listGames().length, 0);
  const { profileId } = env.game.saveProfile(a.teamId);
  assert.equal(env.store.listGames()[0].teams.find((x) => x.teamId === a.teamId).profileId, profileId);
});

test('disco avariado: o jogo segue até ao fim', (t) => {
  const env = setup(t);
  const a = env.join({ name: 'Afonso', saveProfile: true }, 's1').team;
  t.mock.method(console, 'error', () => {});
  t.mock.method(env.store, 'saveGame', () => {
    throw new Error('ENOSPC');
  });
  playFastFinger(env, [{ [a.teamId]: [1000, true] }]);
  assert.equal(env.game.phase, 'intermission');
});
