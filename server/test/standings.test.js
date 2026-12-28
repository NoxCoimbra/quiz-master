const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('path');
const { pathToFileURL } = require('url');
const { show } = require('../src/config/gameConfig');

const load = (file) => import(pathToFileURL(path.join(__dirname, '../../client/src', file)).href);
const ids = (n) => Array.from({ length: n }, (_, i) => `t${i}`);
const scores = (list) => Object.fromEntries(list.map((score, i) => [`t${i}`, score]));

// partidas de todos os feitios: sobem, descem, empates em cada sítio, tudo a zero
function* cases() {
  for (let n = 1; n <= 8; n++) {
    const old = ids(n).map((_, i) => 100 - i * 10);
    const shapes = {
      igual: old, invertido: [...old].reverse(), zeros: old.map(() => 0), empate: old.map(() => 50),
      perdem: old.map((s, i) => Math.max(0, s - i * 30)), 'empate-no-topo': old.map((s, i) => (i < 3 ? 200 : s)),
      'empate-em-terceiro': old.map((s, i) => (i < 1 ? 300 : i < 2 ? 250 : i < 4 ? 200 : s)),
      'multidao-no-topo': old.map((s, i) => (i < 5 ? 200 : s)), 'dois-e-dois': old.map((s, i) => (i < 2 ? 300 : i < 4 ? 200 : s)),
      'ultimo-para-quarto': old.map((s, i) => (i === n - 1 ? 75 : s)),
    };
    for (const [name, after] of Object.entries(shapes)) yield { label: `${name} (${n})`, n, ids: ids(n), before: scores(old), after: scores(after) };
  }
}

test('a encenação cabe sempre no tempo que o servidor lhe dá, e as falas não se atropelam', async () => {
  const { planClimb, planRace } = await load('display3d/standings.js');
  for (const { label, n, ...input } of cases()) {
    const fits = (plan, ms, what) => {
      assert.ok(plan.totalMs - 700 <= ms, `${what} ${label}: ${plan.totalMs} ms em ${ms}`);
      plan.cues.reduce((free, cue) => {
        assert.ok(cue.at >= free && cue.revealAt >= cue.at, `${what} ${label}: ${cue.key} em cima da anterior`);
        return cue.revealAt + (cue.named ? 900 * cue.teamIds.length : 0);
      }, 0);
    };
    fits(planClimb(input), show.dwell.intermission.baseMs + n * show.dwell.intermission.perTeamMs, 'classificação');
    fits(planRace(input), show.dwell.scoreboard, 'placar');
    fits(planRace({ ...input, recap: true }), show.rounds.reflex.scoreboard, 'placar com quadro');
  }
});

test('classificação: do último ao primeiro, e acaba na ordem e nos pontos certos', async () => {
  const { boardAt, planClimb, valueAt } = await load('display3d/standings.js');
  for (const { label, ...input } of cases()) {
    const plan = planClimb(input);
    const ranks = plan.steps.map((step) => step.rank);
    assert.deepEqual(ranks, [...ranks].sort((a, b) => b - a), label);
    assert.equal(ranks.at(-1), 1, label);
    const early = boardAt(plan, 0);
    assert.deepEqual([early.ranks, early.leaderIds], [{}, []], `${label}: nada se denuncia no início`);
    const end = boardAt(plan, plan.totalMs);
    for (const [i, id] of end.order.entries()) {
      assert.equal(valueAt(plan.tracks[id].values, plan.totalMs), input.after[id], label);
      if (i) assert.ok(input.after[end.order[i - 1]] >= input.after[id], label);
      assert.equal(end.ranks[id], 1 + input.ids.filter((other) => input.after[other] > input.after[id]).length, label);
      assert.ok(plan.tracks[id].rises.every(([, rise]) => rise >= 0 && rise <= 1), label);
    }
  }
});

test('classificação: quem sobe ultrapassa os que já subiram; só há coroa com pontos e sem empate geral', async () => {
  const { boardAt, planClimb } = await load('display3d/standings.js');
  const plan = planClimb({ ids: ids(3), before: scores([100, 90, 50]), after: scores([100, 110, 120]) });
  assert.deepEqual(plan.steps.map((step) => boardAt(plan, step.at).order), [['t0', 't1', 't2'], ['t1', 't0', 't2'], ['t2', 't1', 't0']]);
  assert.deepEqual(boardAt(plan, plan.totalMs).leaderIds, ['t2']);
  assert.deepEqual(plan.cues.map((cue) => cue.key), ['terceiro', 'segundo', 'first']);
  const crown = (after) => planClimb({ ids: ids(after.length), before: null, after: scores(after) }).leaderIds;
  assert.deepEqual([crown([0, 0]), crown([40, 40]), crown([40, 40, 10]), crown([10])], [[], [], ['t0', 't1'], ['t0']]);
});

test('classificação com 8: só o pódio e quem mais subiu têm o nome dito', async () => {
  const { planClimb } = await load('display3d/standings.js');
  const before = scores([100, 90, 80, 70, 60, 50, 40, 30]);
  const plan = planClimb({ ids: ids(8), before, after: { ...before, t7: 75 } });
  assert.deepEqual(plan.cues.map((cue) => [cue.key, cue.teamIds[0]]), [['climber', 't7'], ['terceiro', 't2'], ['segundo', 't1'], ['first', 't0']]);
});

test('placar: param por ordem dos pontos ganhos, a melhor é a última; perdas ficam no chão', async () => {
  const { planRace, valueAt } = await load('display3d/standings.js');
  const plan = planRace({ ids: ids(4), before: scores([50, 50, 50, 50]), after: scores([110, 60, 30, 80]) });
  assert.ok(plan.landed.t1 < plan.landed.t3 && plan.landed.t3 < plan.landed.t0);
  assert.deepEqual([plan.points.t2, valueAt(plan.tracks.t2.values, 99999), valueAt(plan.tracks.t2.rises, 99999)], [-20, -20, 0]);
  // enquanto sobem vão lado a lado
  assert.equal(valueAt(plan.tracks.t0.values, plan.landed.t1), valueAt(plan.tracks.t1.values, plan.landed.t1));
  assert.deepEqual([plan.cues[0].teamIds, plan.cues[0].value], [['t0'], 60]);
  // TV aberta a meio da ronda: não sabe os ganhos, não inventa
  const blind = planRace({ ids: ids(2), before: null, after: scores([10, 20]) });
  assert.deepEqual([blind.cues, blind.signed], [[], false]);
});

test('o balão segue a voz quando ela se atrasa', async () => {
  const { cueAt, planClimb } = await load('display3d/standings.js');
  const plan = planClimb({ ids: ids(3), before: null, after: scores([30, 20, 10]) });
  const [third, second] = plan.cues;
  assert.equal(cueAt(plan, 0), null);
  assert.deepEqual([cueAt(plan, third.at).key, cueAt(plan, third.at).revealed], ['terceiro', false]);
  assert.equal(cueAt(plan, second.at).key, 'segundo');
  assert.deepEqual([cueAt(plan, second.at, 'terceiro!').key, cueAt(plan, second.at, 'terceiro!').revealed], ['terceiro', true]);
});

// ── voz dos nomes ────────────────────────────────────────────────────
test('nome lido em voz alta: sem emojis, enfeites nem maiúsculas soletradas', async () => {
  const { spokenName, pickVoice } = await load('sound/nameSpeaker.js');
  const read = ['Os Bugs 🐛', '★彡 Zé 彡★', 'xX_João_Xx', 'MARAVILHA', 'FC Porto', 'Xutos & Pontap', '👨‍👩‍👧', '100% Fixe!', 'Nazaré-Sul'].map(spokenName);
  assert.deepEqual(read, ['Os Bugs', '彡 Zé 彡', 'xX João Xx', 'Maravilha', 'FC Porto', 'Xutos e Pontap', '', '100 Fixe', 'Nazaré-Sul']);
  const voice = (name, lang, localService = true) => ({ name, lang, localService });
  assert.equal(pickVoice([voice('a', 'en-US'), voice('b', 'pt-BR'), voice('c', 'pt_PT')]).name, 'c');
  assert.equal(pickVoice([voice('a', 'en-US'), voice('b', 'pt-BR')]).name, 'b');
  assert.equal(pickVoice([voice('a', 'en-US'), voice('p', 'ptx')]), null);
});

test('voz dos nomes: vozes que chegam tarde, motor mudo e onend que nunca vem', async () => {
  const { createNameSpeaker } = await load('sound/nameSpeaker.js');
  const make = (behave) => {
    const timers = new Map();
    let next = 0;
    let listener = null;
    let voices = [];
    const synth = { spoken: [], cancelled: 0, getVoices: () => voices, addEventListener: (_, fn) => (listener = fn), cancel: () => (synth.cancelled += 1), speak(u) { synth.spoken.push(u); behave(u); } };
    const speaker = createNameSpeaker({ synth, Utterance: function Utterance(text) { this.text = text; }, start: (fn, ms) => (timers.set(++next, { fn, ms }), next), stop: (id) => timers.delete(id) });
    return { synth, speaker, timers, arrive: () => { voices = [{ name: 'Joana', lang: 'pt-PT' }]; listener(); }, fire: () => [...timers.values()].forEach((one) => one.fn()) };
  };
  const speak = (rig, text = 'Os Bugs') => {
    const log = [];
    const handle = rig.speaker.speak(text, { onStart: () => log.push('start'), onEnd: () => log.push('end') });
    return { log, handle };
  };

  const normal = make((u) => { u.onstart(); u.onend(); });
  assert.deepEqual(speak(normal).log, ['end'], 'ainda sem vozes: segue logo');
  assert.equal(normal.synth.spoken.length, 0);
  normal.arrive();
  assert.deepEqual(speak(normal).log, ['start', 'end']);
  assert.deepEqual([normal.synth.spoken[0].text, normal.synth.spoken[0].lang, normal.timers.size], ['Os Bugs', 'pt-PT', 0]);
  assert.deepEqual(speak(normal, '🔥').log, ['end'], 'nada que se leia');

  const silent = make(() => {});
  silent.arrive();
  const lost = speak(silent);
  silent.fire();
  assert.deepEqual([lost.log, silent.synth.cancelled], [['end'], 1]);

  const endless = make((u) => u.onstart());
  endless.arrive();
  const stuck = speak(endless);
  assert.deepEqual(stuck.log, ['start']);
  endless.fire();
  assert.deepEqual(stuck.log, ['start', 'end']);
  const cut = speak(endless);
  cut.handle.cancel();
  endless.fire();
  assert.deepEqual(cut.log, ['start'], 'cancelada: não avisa ninguém');
});
