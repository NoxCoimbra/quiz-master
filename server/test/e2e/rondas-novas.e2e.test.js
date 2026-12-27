const { test } = require('node:test');
const assert = require('node:assert');
const { setupGame, sleep, waitFor } = require('./harness');

// E2E: servidor real + sockets reais, um jogo do princípio ao fim.
// Complementa os testes de ronda (que chamam onAnswer/onPick diretamente e
// SALTAM a camada de sockets — foi lá que se esconderam os bugs do voto do
// Batoteiro e da Cadeia). Aqui tudo passa pela rede, como numa festa.
test('E2E · fluxo completo das rondas novas + Contagem Final', { timeout: 180000 }, async (t) => {
  const g = await setupGame({ players: 3, port: 4177 });
  t.after(() => g.teardown());

  // ── helpers ───────────────────────────────────────────────────────
  const byId = () => Object.fromEntries(g.players.map((p) => [p.teamId, p]));
  const ackOf = (p) => new Promise((r) => p.socket.once('answer:ack', r));

  async function startRound(type, options) {
    g.admin.startRound(type, options);
    await g.display.waitPhase('intro', 10000);
    g.admin.next();
    await g.display.waitPhase('countdown', 10000);
    return g.display.waitPhase('question', 15000);
  }

  async function endRound() {
    g.admin.endRound();
    await sleep(300);
  }

  // ══════════════════════════════════════════════════════════════════
  await t.test('O Batoteiro: segredo privado, voto pela rede e pontuação', async () => {
    const secretArrived = Promise.race(
      g.players.map((p) => waitFor(p.socket, 'batoteiro:secret', () => true, 15000).then(() => p))
    );
    const q = await startRound('batoteiro');
    const batoteiro = await secretArrived;
    await sleep(120);

    const withSecret = g.players.filter((p) => p.state.secrets.some((s) => s.kind === 'batoteiro'));
    assert.equal(withSecret.length, 1, 'só UMA equipa recebe o segredo');
    assert.equal(withSecret[0].teamId, batoteiro.teamId);
    assert.equal(q.phaseData.batoteiroId, undefined, 'segredo nunca vai no phaseData público');

    const correct = batoteiro.state.secrets.at(-1).correct;
    const before = g.scores();
    for (const p of g.players) p.answer(correct);
    await g.display.waitPhase('reveal', 10000);
    await sleep(250);

    const mid = g.scores();
    assert.equal(mid[batoteiro.teamId] - before[batoteiro.teamId], 10, 'batoteiro só ganha 10');
    for (const p of g.players.filter((x) => x !== batoteiro)) {
      assert.equal(mid[p.teamId] - before[p.teamId], 20, 'os outros ganham 20');
    }

    const vote = await g.display.waitPhase('vote', 12000);
    assert.equal(vote.phaseData.candidates.length, 3);

    const hunters = g.players.filter((p) => p !== batoteiro);
    const rejected = ackOf(batoteiro);
    batoteiro.pick('vote', hunters[0].teamId);
    assert.equal((await rejected).accepted, false, 'o batoteiro NÃO vota');

    const okVote = ackOf(hunters[0]);
    hunters[0].pick('vote', batoteiro.teamId);
    assert.equal((await okVote).accepted, true, 'voto aceite pela rede');
    hunters[1].pick('vote', hunters[0].teamId);

    const done = await waitFor(g.display.socket, 'round:phase', (p) => p.phase === 'vote' && p.phaseData.done, 12000);
    assert.deepEqual(done.phaseData.done.caughtBy, [hunters[0].teamId], 'apanhado pelo caçador certo');
    assert.equal(done.phaseData.done.bonus, 0, 'apanhado ⇒ zero bónus de fuga');
    await sleep(250);
    assert.equal(g.scores()[hunters[0].teamId] - mid[hunters[0].teamId], 25, 'caçador leva +25');
    await endRound();
  });

  // ══════════════════════════════════════════════════════════════════
  await t.test('Palavras Proibidas: carta dedicada, descritor não joga, todos descrevem', async () => {
    const cardArrived = Promise.race(
      g.players.map((p) => waitFor(p.socket, 'interprete:secret', () => true, 15000).then(() => p))
    );
    const q = await startRound('interprete');
    const describer = await cardArrived;
    await sleep(120);

    assert.equal(q.phaseData.question.options.length, 6, '6 candidatos');
    assert.equal(q.phaseData.question.media, null, 'sem media (senão a descrição era inútil)');
    assert.equal(q.totalQuestions, 3, 'uma pergunta por equipa (3 equipas)');

    const secret = describer.state.secrets.filter((s) => s.kind === 'interprete').at(-1);
    assert.ok(secret.correctText.length > 0 && secret.forbidden.length >= 3, 'alvo + proibidas');
    assert.equal(q.phaseData.correctText, undefined, 'alvo não vai no público');

    const blocked = ackOf(describer);
    describer.answer(secret.correct);
    assert.equal((await blocked).accepted, false, 'descritor não responde');

    const before = g.scores();
    for (const p of g.players.filter((x) => x !== describer)) p.answer(secret.correct);
    const reveal = await g.display.waitPhase('reveal', 10000);
    await sleep(250);

    assert.equal(reveal.phaseData.nCorrect, 2);
    const after = g.scores();
    for (const p of g.players.filter((x) => x !== describer)) {
      const d = after[p.teamId] - before[p.teamId];
      assert.ok(d >= 20 && d <= 35, `acertador entre 20 e 35 (teve ${d})`);
    }
    assert.ok(after[describer.teamId] - before[describer.teamId] > 0, 'descritor é pago');

    // ronda inteira: cada equipa descreve exatamente uma vez
    const describers = new Set([describer.teamId]);
    for (let i = 0; i < 2; i++) {
      g.admin.next();
      const nq = await g.display.waitPhase('question', 12000);
      await sleep(250); // o segredo privado chega logo A SEGUIR ao phase
      const who = g.players.find(
        (p) =>
          p.state.secrets.filter((x) => x.kind === 'interprete').at(-1)?.questionId ===
          nq.phaseData.question.id
      );
      assert.ok(who, 'alguém recebeu a carta desta pergunta');
      describers.add(who.teamId);
      g.admin.skip();
      await g.display.waitPhase('reveal', 10000);
    }
    assert.equal(describers.size, 3, 'as 3 equipas descreveram, sem repetições');
    await endRound();
  });

  // ══════════════════════════════════════════════════════════════════
  await t.test('Medidor de Confiança: {option, confidence} aceite e aplicado', async () => {
    const q = await startRound('confianca');
    const [a, b, c] = g.players;
    const before = g.scores();

    const ackA = ackOf(a);
    a.answer({ option: 0, confidence: 100 });
    assert.equal((await ackA).accepted, true, 'objeto de confiança ACEITE pela rede');
    b.answer({ option: 1, confidence: 50 });
    c.answer({ option: 2, confidence: 0 });

    const reveal = await g.display.waitPhase('reveal', 10000);
    await sleep(250);
    const per = Object.fromEntries(reveal.phaseData.perTeam.map((p) => [p.teamId, p]));
    assert.equal(per[a.teamId].confidence, 100, 'confiança chega ao reveal');
    assert.equal(per[c.teamId].delta, 0, '0% = palpite grátis');
    assert.ok([40, -40].includes(per[a.teamId].delta), '100% vale ±40');
    assert.ok([20, -20].includes(per[b.teamId].delta), '50% vale ±20');
    // o score real acompanha o delta (com clamp a 0)
    const gotA = g.scores()[a.teamId] - before[a.teamId];
    assert.ok(gotA === per[a.teamId].delta || g.scores()[a.teamId] === 0, 'score aplicado');
    void q;
    await endRound();
  });

  // ══════════════════════════════════════════════════════════════════
  await t.test('A Cadeia: vez a vez, picks e fecho de lista pela rede', async () => {
    const q = await startRound('cadeia');
    assert.ok(q.phaseData.list.items.length >= 7, 'grelha 7-12 itens');

    const notMine = g.players.find((p) => p.teamId !== q.phaseData.currentTeamId);
    const bad = ackOf(notMine);
    notMine.pick('chain', 0);
    assert.equal((await bad).accepted, false, 'só a equipa da vez escolhe');

    const cur = byId()[q.phaseData.currentTeamId];
    const good = ackOf(cur);
    cur.pick('chain', 0);
    assert.equal((await good).accepted, true, 'pick da cadeia ACEITE pela rede');

    await sleep(300);
    const now = g.display.lastPhase;
    assert.ok(now.phaseData.picked?.length >= 1, 'a escolha ficou registada na grelha');

    // fechar a lista tem de funcionar pela rede
    if (now.phase === 'question' && now.phaseData.currentTeamId) {
      const cur2 = byId()[now.phaseData.currentTeamId];
      const stop = ackOf(cur2);
      const revP = g.display.waitPhase('reveal', 10000); // ANTES do pick: o phase é síncrono
      cur2.pick('chainStop', true);
      assert.equal((await stop).accepted, true, 'chainStop ACEITE pela rede');
      const rev = await revP;
      assert.ok(rev.phaseData.declaration, 'declaração no reveal');
      assert.ok(rev.phaseData.correct.length >= 5, 'reveal mostra as certas');
    }
    await endRound();
  });

  // ══════════════════════════════════════════════════════════════════
  await t.test('Contagem Final: dreno contínuo, congela ao responder, eliminação e fim de jogo', async () => {
    // pontuações de partida distintas para ver o dreno a morder
    // (a equipa 0 parte à frente: o vencedor não depende de respostas à sorte)
    g.admin.socket.emit('admin:adjustScore', { teamId: g.players[0].teamId, delta: 400 });
    await sleep(100);
    const q = await startRound('finalCountdown');
    assert.ok(q.phaseData.question, 'arranca com pergunta');

    // toda a gente sobe ao chão de partida (60)
    await sleep(300);
    for (const p of g.players) {
      assert.ok(g.scores()[p.teamId] >= 55, `chão de partida aplicado (${g.scores()[p.teamId]})`);
    }

    // o dreno mexe mesmo nos pontos
    const t0 = g.scores();
    const drainTick = await waitFor(g.display.socket, 'drain:tick', () => true, 8000);
    assert.ok(drainTick.scores, 'drain:tick chega à TV');
    await sleep(2500);
    const t1 = g.scores();
    const alguemDrenou = g.players.some((p) => t1[p.teamId] < t0[p.teamId]);
    assert.ok(alguemDrenou, 'a pontuação real está a escoar');

    // quem responde CONGELA (não drena até à próxima pergunta)
    const cur = g.display.lastPhase;
    if (cur.phase === 'question') {
      const p0 = g.players[0];
      p0.answer(0);
      await sleep(150);
      const frozenAt = g.scores()[p0.teamId];
      await sleep(2200);
      const tick = await waitFor(g.display.socket, 'drain:tick', () => true, 6000);
      assert.ok((tick.frozen || []).includes(p0.teamId), 'o payload marca quem está congelado');
      assert.equal(g.scores()[p0.teamId], frozenAt, 'congelado não drena');
    }

    // deixa correr: alguém tem de ser eliminado e o jogo tem de acabar
    const ended = await waitFor(g.display.socket, 'game:ended', () => true, 150000);
    assert.ok(ended.winner, 'há vencedor');
    assert.ok(ended.finalLeaderboard?.length === 3, 'classificação final completa');
    assert.ok(ended.winner.score > 0, 'o vencedor fica com o que sobrou');
  });
});
