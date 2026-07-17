const { test } = require('node:test');
const assert = require('node:assert');
const { pickChooser, offerCategories } = require('../src/services/categoryChooser');
const { seededRandom } = require('./helpers');

test('lotaria ponderada: último lugar sai ~22%, líder ~3% (8 equipas)', () => {
  const random = seededRandom(7);
  const teams = Array.from({ length: 8 }, (_, i) => ({ teamId: `t${i}`, score: i * 100 }));
  const counts = Object.fromEntries(teams.map((t) => [t.teamId, 0]));
  const draws = 20000;
  for (let i = 0; i < draws; i++) {
    counts[pickChooser(teams, random).teamId]++;
  }
  const last = counts.t0 / draws; // pior pontuação
  const leader = counts.t7 / draws; // melhor pontuação
  assert.ok(Math.abs(last - 8 / 36) < 0.02, `último ${last} ≉ ${8 / 36}`);
  assert.ok(Math.abs(leader - 1 / 36) < 0.01, `líder ${leader} ≉ ${1 / 36}`);
});

test('empates não enviesam: dois empatados em último têm probabilidade parecida', () => {
  const random = seededRandom(11);
  const teams = [
    { teamId: 'a', score: 0 },
    { teamId: 'b', score: 0 },
    { teamId: 'c', score: 100 },
  ];
  const counts = { a: 0, b: 0, c: 0 };
  for (let i = 0; i < 15000; i++) counts[pickChooser(teams, random).teamId]++;
  assert.ok(Math.abs(counts.a - counts.b) / 15000 < 0.03, `empate enviesado: ${counts.a} vs ${counts.b}`);
  assert.ok(counts.c < counts.a && counts.c < counts.b, 'líder tem de sair menos');
});

test('pickChooser com lista vazia devolve null', () => {
  assert.equal(pickChooser([]), null);
});

test('offerCategories exclui usadas quando há alternativa e cai para todas quando não há', () => {
  const random = seededRandom(3);
  const all = ['A', 'B', 'C', 'D', 'E', 'F'];
  const used = new Set(['A', 'B']);
  const offered = offerCategories(all, used, { count: 4, random });
  assert.equal(offered.length, 4);
  assert.ok(offered.every((c) => !used.has(c)));

  const mostlyUsed = new Set(['A', 'B', 'C', 'D', 'E']);
  const fallback = offerCategories(all, mostlyUsed, { count: 4, random });
  assert.equal(fallback.length, 4, 'sem frescas suficientes, oferece na mesma');
});
