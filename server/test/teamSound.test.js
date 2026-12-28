const { test } = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const Game = require('../src/core/Game');
const GameState = require('../src/core/GameState');
const ProfileStore = require('../src/profiles/ProfileStore');
const BatoteiroRound = require('../src/rounds/BatoteiroRound');
const WheelRound = require('../src/rounds/WheelRound');
const CadeiaRound = require('../src/rounds/CadeiaRound');
const { SOUND_IDS, isSound } = require('../src/players/sound');
const gameConfig = require('../src/config/gameConfig');
const CATALOG = require('../../shared/sounds/team.json');
const { createRoundHarness, fakeClock } = require('./helpers');

const CLIENT = path.join(__dirname, '../../client');
const rules = () => import(pathToFileURL(path.join(CLIENT, 'src/sound/teamSounds.js')).href);

function setup(t) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'quiz-som-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const io = { emit() {}, to: () => ({ emit() {} }), sockets: { sockets: new Map() } };
  const game = new Game(io, gameConfig, { profiles: new ProfileStore(dir) });
  t.after(() => game.timers.clearAll());
  return { dir, game, join: (payload, id) => game.handleJoin(payload, { id }), reload: () => new ProfileStore(dir) };
}

// ── catálogo e escolha ───────────────────────────────────────────────
test('catálogo: ids únicos, nome nas duas línguas e um mp3 curto para cada som', () => {
  assert.ok(SOUND_IDS.length >= 2 * gameConfig.maxTeams, 'chegam para 8 equipas com folga');
  assert.equal(new Set(SOUND_IDS).size, SOUND_IDS.length);
  for (const { id, icon, name } of CATALOG.sounds) {
    assert.ok(icon && name.pt && name.en, id);
    const { size } = fs.statSync(path.join(CLIENT, `public/media/sons/equipas/${id}.mp3`));
    assert.ok(size > 2000 && (size * 8) / 96000 < 1.3, `${id}: ${size} bytes a 96 kbps`);
  }
});

test('valida o id: desconhecido ou de tipo errado não muda nada nem impede de entrar', () => {
  for (const bad of [null, undefined, 7, {}, ['pato'], '__proto__', '../pato', 'PATO', '']) assert.equal(isSound(bad), false);
  const state = new GameState();
  const { ok, team } = state.joinOrResume({ name: 'A', soundId: '../../etc' }, 's1');
  assert.ok(ok && isSound(team.soundId));
  const before = team.soundId;
  assert.equal(state.setSound(team.teamId, 'nada').code, 'som_invalido');
  assert.equal(team.soundId, before);
});

test('8 equipas sem escolha (clientes antigos): 8 sons diferentes', () => {
  const state = new GameState();
  for (let i = 0; i < 8; i++) state.joinOrResume({ name: `Equipa ${i}` }, `s${i}`);
  assert.equal(new Set(state.publicTeams().map((t) => t.soundId)).size, 8);
});

test('repetidos: fica quem chegou primeiro; sair do jogo liberta, cair não', () => {
  const state = new GameState();
  const a = state.joinOrResume({ name: 'A', soundId: 'pato' }, 's1').team;
  const b = state.joinOrResume({ name: 'B', soundId: 'pato' }, 's2').team;
  assert.equal(a.soundId, 'pato');
  assert.notEqual(b.soundId, 'pato');
  state.markDisconnected('s1');
  assert.equal(state.setSound(b.teamId, 'pato').code, 'som_ocupado');
  state.removeTeam(a.teamId);
  assert.equal(state.setSound(b.teamId, 'pato').ok, true);
});

test('é da equipa: sobrevive à religação, por id ou por nome, e ao jogar outra vez', () => {
  const state = new GameState();
  const { team } = state.joinOrResume({ name: 'Craques', soundId: 'vaca' }, 's1');
  state.markDisconnected('s1');
  state.joinOrResume({ teamId: team.teamId }, 's2');
  state.joinOrResume({ name: 'craques' }, 's3');
  state.resetScores();
  assert.equal(state.publicTeams()[0].soundId, 'vaca');
});

test('troca-se no lobby, e só no lobby', (t) => {
  const { game, join } = setup(t);
  const { team } = join({ name: 'A', soundId: 'pato' }, 's1');
  assert.equal(game.setTeamSound(team.teamId, 'gato').ok, true);
  assert.equal(game.setTeamSound(null, 'vaca').code, 'sem_equipa');
  game.startRound('fastFinger');
  assert.equal(game.setTeamSound(team.teamId, 'vaca').code, 'so_no_lobby');
  assert.equal(team.soundId, 'gato');
});

test('perfil: guarda o som, atualiza-o no lobby e não o perde se hoje estiver ocupado', (t) => {
  const { game, join, reload } = setup(t);
  const { team } = join({ name: 'Ana', soundId: 'sapo', saveProfile: true }, 's1');
  const { profileId } = team;
  assert.equal(reload().get(profileId).soundId, 'sapo');
  game.setTeamSound(team.teamId, 'laser');
  assert.equal(reload().get(profileId).soundId, 'laser');
  game.resetGame();
  join({ name: 'Rui', soundId: 'laser' }, 's2');
  assert.notEqual(join({ profileId }, 's3').team.soundId, 'laser');
  game.resetGame();
  assert.equal(join({ profileId }, 's4').team.soundId, 'laser');
});

test('perfil antigo (sem som) ou com um som que já não existe entra com um livre', (t) => {
  const { dir } = setup(t);
  const id = (n) => `00000000-0000-4000-8000-00000000000${n}`;
  fs.writeFileSync(path.join(dir, 'profiles.json'), JSON.stringify({ profiles: [{ id: id(1), name: 'Velho' }, { id: id(2), name: 'Outro', soundId: 'fax' }] }));
  const io = { emit() {}, to: () => ({ emit() {} }), sockets: { sockets: new Map() } };
  const game = new Game(io, gameConfig, { profiles: new ProfileStore(dir) });
  for (const n of [1, 2]) {
    assert.equal(game.profiles.get(id(n)).soundId, null);
    assert.ok(isSound(game.handleJoin({ profileId: id(n) }, { id: `s${n}` }).team.soundId));
  }
});

// ── quem se pode ouvir na TV ─────────────────────────────────────────
test('a tabela decide as 16 rondas; o que não está nela é neutro', async () => {
  const { TEAM_SOUND_RULES, soundFor } = await rules();
  assert.deepEqual(Object.keys(TEAM_SOUND_RULES).sort(), Object.keys(Game.ROUND_CLASSES).sort());
  for (const moments of Object.values(TEAM_SOUND_RULES)) {
    for (const [moment, rule] of Object.entries(moments)) {
      assert.ok(['answer', 'stake', 'bet', 'vote', 'move', 'buzz'].includes(moment), moment);
      assert.ok(['team', 'soft', 'neutral'].includes(rule), rule);
    }
  }
  assert.equal(soundFor('rondaNova', 'answer').sound, 'neutral');
  assert.equal(soundFor(undefined, 'answer').sound, 'neutral');
  assert.equal(soundFor('fastFinger', 'vote').sound, 'neutral');
});

test('Batoteiro: numa ronda inteira nenhum som diz de que equipa veio', async () => {
  const { answeredMoment, moveIn, soundFor } = await rules();
  const h = createRoundHarness(BatoteiroRound, 'batoteiro', { teams: 5 });
  h.round.onStart();
  h.round.onAdminNext();
  const cheater = h.round.batoteiroId;
  h.teamIds.forEach((id) => h.round.onAnswer(id, 0));
  h.clock.advance(700 + 3500);
  const others = h.teamIds.filter((id) => id !== cheater);
  others.forEach((id) => h.round.onPick(id, { kind: 'vote', value: cheater }));
  h.clock.advance(600);

  let phase = null;
  const heard = [];
  for (const { event, payload } of h.emitted) {
    if (event === 'round:phase') {
      phase = payload.phase;
      assert.equal(moveIn(payload), null);
    }
    if (event === 'question:answered') {
      for (const context of [{}, { talking: true }]) heard.push(soundFor('batoteiro', answeredMoment(phase), context));
    }
  }
  assert.equal(heard.length, 2 * (5 + 4));
  for (const what of heard) assert.deepEqual(what, { sound: 'neutral', gain: 1 });
});

test('o som próprio só sai pela tabela', () => {
  const read = (file) => fs.readFileSync(path.join(CLIENT, 'src', file), 'utf8');
  const users = fs.readdirSync(path.join(CLIENT, 'src'), { recursive: true })
    .filter((file) => /\.jsx?$/.test(file) && read(file).includes('playTeamSound('));
  assert.deepEqual(users.sort(), ['sound/SoundManager.js', 'sound/useSoundCues.js']);
  const cues = read('sound/useSoundCues.js');
  assert.equal(cues.split('playTeamSound(').length, 2);
  assert.equal(cues.split('queue.push(').length, 2);
  assert.match(cues, /soundFor\(roundType, moment,[\s\S]*?=== 'neutral'\) soundManager\.play\('lockin'\);\s+else queue\.push\(/);
});

test('Duas chances: a 2.ª tentativa volta a emitir a mesma equipa, e a TV só a ouve uma vez', () => {
  const h = createRoundHarness(WheelRound, 'wheel', { teams: 3 });
  h.round.pickEffect = () => gameConfig.rounds.find((r) => r.type === 'wheel').effects.find((e) => e.id === 'secondChance') || { id: 'secondChance', label: '', color: '' };
  h.round.onStart();
  h.round.onAdminNext();
  h.round.onAdminSkip();
  const { spinnerTeamId: spinner, currentQuestion: q } = h.round;
  h.round.onAnswer(spinner, (q.correct + 1) % 4);
  h.round.onAnswer(spinner, q.correct);
  assert.equal(h.eventsOf('question:answered').filter((e) => e.teamId === spinner).length, 2);
  const cues = fs.readFileSync(path.join(CLIENT, 'src/sound/useSoundCues.js'), 'utf8');
  assert.match(cues, /if \(heard\.has\(teamId\)\) return;/);
});

test('som ou vídeo da pergunta: respostas caladas, buzz baixinho; com o apresentador a falar, resposta baixinha', async () => {
  const { soundFor } = await rules();
  assert.equal(soundFor('fastFinger', 'answer', { clip: true }), null);
  assert.ok(soundFor('pointThief', 'buzz', { clip: true }).gain < 1);
  assert.ok(soundFor('fastFinger', 'answer', { talking: true }).gain < 1);
  assert.equal(soundFor('pointThief', 'buzz', { talking: true }).gain, 1);
  assert.ok(soundFor('interprete', 'answer').gain < 1);
});

test('A Cadeia: cada jogada tem dono; o tempo esgotado e o salto do anfitrião não', async () => {
  const { moveIn } = await rules();
  const h = createRoundHarness(CadeiaRound, 'cadeia', { teams: 3 });
  h.round.onStart();
  h.round.onAdminNext();
  const last = () => moveIn(h.lastEvent('round:phase'));
  assert.equal(last(), null);
  const first = h.round.currentTeamId();
  h.round.onPick(first, { kind: 'chain', value: h.round.currentList.correct[0] });
  assert.equal(last().teamId, first);
  const key = last().key;
  const second = h.round.currentTeamId();
  h.round.onPick(second, { kind: 'chain', value: h.round.currentList.correct[1] });
  assert.equal(last().teamId, second);
  assert.notEqual(last().key, key);
  h.clock.advance(h.roundCfg.turnSec * 1000);
  assert.equal(last(), null);
  const closer = h.round.currentTeamId();
  h.round.onPick(closer, { kind: 'chainStop' });
  assert.equal(last().teamId, closer);
});

// ── oito ao mesmo tempo ──────────────────────────────────────────────
async function queueHarness() {
  const { createTeamSoundQueue, GAP_MS } = await rules();
  const clock = fakeClock();
  const played = [];
  const queue = createTeamSoundQueue({
    play: ({ soundId }) => {
      const entry = { soundId, at: clock.now(), cutAt: null };
      played.push(entry);
      return () => (entry.cutAt = clock.now());
    },
    now: clock.now,
    start: clock.schedule,
    stop: clock.cancel,
  });
  return { queue, clock, played, GAP_MS };
}

test('8 respostas juntas: tocam todas, uma de cada vez, em menos de 2 s', async () => {
  const { queue, clock, played, GAP_MS } = await queueHarness();
  const t0 = clock.now();
  for (let i = 0; i < 8; i++) queue.push({ soundId: i });
  clock.advance(5000);
  assert.deepEqual(played.map((p) => p.soundId), [0, 1, 2, 3, 4, 5, 6, 7]);
  played.forEach((p, i) => {
    assert.equal(p.at, t0 + i * GAP_MS);
    assert.equal(p.cutAt, played[i + 1]?.at ?? null, 'o seguinte corta este; o último toca até ao fim');
  });
  assert.ok(played.at(-1).at - t0 < 2000);
});

test('um buzz passa à frente das respostas à espera; buzzes ficam por ordem', async () => {
  const { queue, clock, played } = await queueHarness();
  for (const soundId of ['r1', 'r2', 'r3']) queue.push({ soundId });
  for (const soundId of ['b1', 'b2']) queue.push({ soundId, buzz: true });
  clock.advance(5000);
  assert.deepEqual(played.map((p) => p.soundId), ['r1', 'b1', 'b2', 'r2', 'r3']);
});

test('mudar de fase cala a fila, menos quem acabou de responder', async () => {
  const { queue, clock, played } = await queueHarness();
  for (const soundId of ['a', 'b', 'c']) queue.push({ soundId });
  clock.advance(150);
  queue.push({ soundId: 'decisiva' });
  queue.clear();
  clock.advance(5000);
  assert.deepEqual(played.map((p) => p.soundId), ['a', 'decisiva']);
});
