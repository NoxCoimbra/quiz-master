const { test } = require('node:test');
const assert = require('node:assert');
const GameState = require('../src/core/GameState');

test('join cria equipa com teamId e colorId sequencial', () => {
  const state = new GameState({ maxTeams: 8 });
  const a = state.joinOrResume({ name: 'Alfa' }, 's1');
  const b = state.joinOrResume({ name: 'Beta' }, 's2');
  assert.ok(a.ok && !a.resumed);
  assert.notEqual(a.team.teamId, b.team.teamId);
  assert.equal(a.team.colorId, 0);
  assert.equal(b.team.colorId, 1);
  assert.equal(state.resolveSocket('s1'), a.team.teamId);
});

test('resume com credencial mantém pontuação e substitui o socket antigo', () => {
  const state = new GameState({ maxTeams: 8 });
  const { team } = state.joinOrResume({ name: 'Alfa' }, 's1');
  team.score = 120;
  const resumed = state.joinOrResume({ teamId: team.teamId, token: team.token }, 's2');
  assert.ok(resumed.ok && resumed.resumed);
  assert.equal(resumed.team.score, 120);
  assert.equal(resumed.replacedSocketId, 's1');
  assert.equal(state.resolveSocket('s1'), null, 'socket antigo desassociado');
  assert.equal(state.resolveSocket('s2'), team.teamId);
});

test('resume por nome normalizado (acentos/maiúsculas) funciona', () => {
  const state = new GameState({ maxTeams: 8 });
  const { team } = state.joinOrResume({ name: 'Équipa Açores' }, 's1');
  team.score = 55;
  state.markDisconnected('s1');
  const resumed = state.joinOrResume({ name: '  equipa acores ' }, 's2');
  assert.ok(resumed.resumed);
  assert.equal(resumed.team.teamId, team.teamId);
  assert.equal(resumed.team.score, 55);
  assert.equal(resumed.team.connected, true);
});

test('sala cheia: 9.ª equipa rejeitada, resume continua a funcionar', () => {
  const state = new GameState({ maxTeams: 8 });
  for (let i = 0; i < 8; i++) {
    assert.ok(state.joinOrResume({ name: `T${i}` }, `s${i}`).ok);
  }
  const rejected = state.joinOrResume({ name: 'Nona' }, 's9');
  assert.equal(rejected.ok, false);
  assert.equal(rejected.code, 'sala_cheia');
  const resumed = state.joinOrResume({ name: 'T3' }, 's10');
  assert.ok(resumed.ok && resumed.resumed);
});

test('disconnect marca connected=false mas mantém a equipa e o estado', () => {
  const state = new GameState({ maxTeams: 8 });
  const { team } = state.joinOrResume({ name: 'Alfa' }, 's1');
  team.score = 99;
  const teamId = state.markDisconnected('s1');
  assert.equal(teamId, team.teamId);
  assert.equal(state.getTeam(team.teamId).connected, false);
  assert.equal(state.getTeam(team.teamId).score, 99);
});

test('removeTeam liberta o colorId para a próxima equipa', () => {
  const state = new GameState({ maxTeams: 8 });
  const a = state.joinOrResume({ name: 'Alfa' }, 's1');
  state.joinOrResume({ name: 'Beta' }, 's2');
  state.removeTeam(a.team.teamId);
  const c = state.joinOrResume({ name: 'Gama' }, 's3');
  assert.equal(c.team.colorId, 0, 'colorId 0 reutilizado');
});

test('nome vazio rejeitado; nome cortado a 20 chars', () => {
  const state = new GameState({ maxTeams: 8 });
  assert.equal(state.joinOrResume({ name: '   ' }, 's1').ok, false);
  const long = state.joinOrResume({ name: 'x'.repeat(50) }, 's2');
  assert.equal(long.team.name.length, 20);
});

test('avatar: data URL válido aceite, servido com versão', () => {
  const state = new GameState({ maxTeams: 8 });
  const png1x1 =
    'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';
  const { team } = state.joinOrResume({ name: 'Alfa', avatar: png1x1 }, 's1');
  const avatar = state.getAvatar(team.teamId);
  assert.ok(avatar);
  assert.equal(avatar.mime, 'image/png');
  assert.ok(state.publicTeams()[0].avatarUrl.includes(team.teamId));
  assert.equal(state.setAvatar(team.teamId, 'data:text/html;base64,PGI+'), false, 'mime não-imagem rejeitado');
});

test('o teamId (público) sem o token certo não dá acesso à equipa', () => {
  const state = new GameState({ maxTeams: 8 });
  const { team } = state.joinOrResume({ name: 'Alfa' }, 's1');
  for (const token of [undefined, null, '', 'errado', {}]) {
    assert.equal(state.canResume(team.teamId, token), false);
    assert.equal(state.joinOrResume({ teamId: team.teamId, token }, 'intruso').ok, false);
  }
  assert.equal(state.getTeam(team.teamId).socketId, 's1');
  assert.ok(!JSON.stringify(state.publicTeams()).includes(team.token), 'o token nunca é público');
});

test('allowNameResume=false: um nome em uso é recusado, mesmo com a equipa offline', () => {
  const state = new GameState({ maxTeams: 8, allowNameResume: false });
  state.joinOrResume({ name: 'Alfa' }, 's1');
  state.markDisconnected('s1');
  assert.equal(state.joinOrResume({ name: 'ALFA' }, 's2').code, 'nome_em_uso');
});

test('duplo toque em "Entrar" no mesmo socket não cria duas equipas', () => {
  const state = new GameState({ maxTeams: 8, allowNameResume: false });
  const a = state.joinOrResume({ name: 'Alfa' }, 's1');
  const b = state.joinOrResume({ name: 'Alfa' }, 's1');
  assert.equal(b.team.teamId, a.team.teamId);
  assert.equal(state.teams.size, 1);
});
