const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('path');
const { pathToFileURL } = require('url');

const load = () => import(pathToFileURL(path.join(__dirname, '../../client/src/display3d/rounds/salto/timeline.js')).href);
// phaseData do reveal a partir dos palpites (null = não saltou)
const reveal = (answer, guesses, scale = {}) => ({
  min: 0, max: 100, step: 1, ...scale, answer,
  perTeam: guesses.map((guess, i) => ({ teamId: `t${i}`, answered: guess !== null, guess, over: guess !== null && guess > answer })),
});

const CASES = {
  'uma equipa': reveal(40, [30]),
  'oito iguais em cheio': reveal(40, Array(8).fill(40)),
  'oito coladas à resposta': reveal(1755, [1754, 1755, 1756, 1754, 1757, 1755, 1756, 1753], { min: 1400, max: 1800 }),
  'todas passaram, resposta quase no mínimo': reveal(1, [2, 2, 3, 50, 100, 100, 100, 100]),
  'resposta no máximo': reveal(100, [100, 99, 0]),
  'intervalo enorme': reveal(384400, [1, 384399, 384401, 1000000], { min: 0, max: 1000000 }),
  'ninguém saltou': reveal(40, [null, null]),
};

for (const [name, data] of Object.entries(CASES)) {
  test(`salto na TV: ${name} — quem se safa está antes da ponta, quem passa está depois, e ninguém se tapa`, async () => {
    const { planReveal, BRIDGE, BEAT, phaseOf, counterAt, frontAt } = await load();
    const plan = planReveal(data);
    const jumps = Object.values(plan.jumps).sort((a, b) => a.x - b.x);
    assert.equal(jumps.length, data.perTeam.filter((p) => p.answered).length);
    assert.ok(plan.edgeX > 0 && plan.edgeX <= BRIDGE);
    jumps.forEach((jump, i) => {
      assert.ok(jump.x > 0 && jump.x < BRIDGE);
      if (i) {
        assert.ok(jump.x - jumps[i - 1].x > 1.75, 'lado a lado');
        assert.ok(jump.guess >= jumps[i - 1].guess, 'pela ordem dos números');
      }
      assert.equal(jump.x > plan.edgeX, jump.over);
      assert.ok(jump.landAt < BEAT.breakStart, 'todos aterram antes de a ponte partir');
      if (jump.over) assert.ok(jump.dropAt > BEAT.breakStart && jump.dropAt < BEAT.result, 'cai antes do resultado');
      assert.equal(phaseOf(jump, 1) === 'fallen', jump.over);
    });
    // o contador só desce e acaba no número certo
    let last = Infinity;
    for (let u = BEAT.breakStart; u <= 1; u += 0.01) {
      const value = counterAt(u, plan);
      assert.ok(value <= last && value >= data.answer, `${value} em ${u}`);
      last = value;
    }
    assert.equal(last, data.answer);
    assert.ok(Math.abs(frontAt(1, plan.edgeX) - plan.edgeX) < 1e-9);
  });
}

test('salto na TV: a posição das equipas não denuncia a resposta', async () => {
  const { planReveal } = await load();
  const spots = (answer) => Object.values(planReveal(reveal(answer, [10, 40, 41, 90])).jumps).map((jump) => jump.x);
  assert.deepEqual(spots(5), spots(95));
});

test('salto: distância até à resposta, pronta a ler', async () => {
  const { formatGap } = await load();
  assert.equal(formatGap(118, 117, 'elementos'), '1');
  assert.equal(formatGap(330, 329, 'm'), '1\u00a0m');
  assert.equal(formatGap(118, 100, 'elementos'), '18\u00a0elementos');
  assert.equal(formatGap(1989, 1974, ''), '15');
});
