const { test } = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const QuestionHistory = require('../src/questions/history');
const { banks, createDrawPool } = require('../src/questions');
const { offerCategories } = require('../src/services/categoryChooser');

const FILE = 'question-history.json';
const tmpDir = () => fs.mkdtempSync(path.join(os.tmpdir(), 'historico-'));
const ids = (questions) => questions.map((q) => q.id);

test('depois de reiniciar o servidor saem primeiro as perguntas por ver, depois as mais antigas', () => {
  const dir = tmpDir();
  const total = banks.numeric.length;
  const half = Math.ceil(total / 2);
  const night = (count) => ids(createDrawPool(new Set(), new QuestionHistory(dir)).draw({ type: 'numeric', count }));

  const first = night(half);
  const second = night(total - half);
  assert.equal(new Set([...first, ...second]).size, total, 'a 2.ª noite não repete a 1.ª');
  const third = night(half);
  assert.deepEqual([...third].sort(), [...first].sort(), 'esgotado o banco, voltam as da 1.ª noite');
});

test('no mesmo processo, um jogo novo também começa pelas que faltam ver', () => {
  const history = new QuestionHistory();
  const used = new Set();
  const pool = createDrawPool(used, history);
  const first = ids(pool.draw({ type: 'boolean', count: 20 }));
  used.clear();
  history.newGame();
  const second = ids(pool.draw({ type: 'boolean', count: 20 }));
  assert.ok(second.every((id) => !first.includes(id)));
});

test('com tudo visto o sorteio continua a dar o número pedido', () => {
  const history = new QuestionHistory();
  history.markSeen(banks.choice);
  const pool = createDrawPool(new Set(), history);
  assert.equal(pool.draw({ type: 'choice', count: 10 }).length, 10);
  assert.ok(pool.categoriesWithSupply('choice', 6).length > 4);
});

test('release devolve ao estado anterior as que não chegaram ao ecrã', () => {
  const history = new QuestionHistory();
  const used = new Set();
  const pool = createDrawPool(used, history);
  const [shown, unshown] = pool.draw({ type: 'boolean', count: 2 });
  pool.release([unshown]);
  assert.equal(history.lastSeen(shown), 1);
  assert.equal(history.lastSeen(unshown), 0);
  assert.ok(!used.has(unshown.id));
});

test('ficheiro em falta, corrompido ou com lixo: começa do zero e volta a gravar', () => {
  for (const content of [null, '{ partido', 'null', '[]', '{"game":"x","seen":[1],"offered":{"a":"b"}}']) {
    const dir = tmpDir();
    if (content !== null) fs.writeFileSync(path.join(dir, FILE), content);
    const history = new QuestionHistory(dir);
    history.markSeen([banks.choice[0]]);
    assert.ok(new QuestionHistory(dir).lastSeen(banks.choice[0]) > 0, String(content));
  }
});

test('pasta onde não se pode escrever: o jogo segue só em memória', (t) => {
  t.mock.method(console, 'error', () => {});
  const file = path.join(tmpDir(), 'sou-um-ficheiro');
  fs.writeFileSync(file, '');
  const history = new QuestionHistory(file);
  history.markSeen([banks.choice[0]]);
  assert.equal(history.lastSeen(banks.choice[0]), 1);
});

test('mudar a posição da pergunta no ficheiro não a torna nova', () => {
  const dir = tmpDir();
  const q = banks.choice[0];
  new QuestionHistory(dir).markSeen([q]);
  assert.equal(new QuestionHistory(dir).lastSeen({ ...q, id: 'escolha-outro-99' }), 1);
});

test('temas: primeiro os que não foram oferecidos nos últimos jogos', () => {
  const dir = tmpDir();
  const offered = [];
  for (let night = 0; night < 3; night++) {
    const pool = createDrawPool(new Set(), new QuestionHistory(dir));
    const options = offerCategories(pool.categoriesWithSupply('choice', 6), new Set(), {
      count: 20,
      rank: pool.categoryRank('choice', 6),
    });
    pool.markOffered('choice', options);
    offered.push(...options);
  }
  assert.equal(new Set(offered).size, 60, 'três noites, 60 temas diferentes');
});

test('temas: um tema já todo visto só é oferecido depois dos que têm perguntas por ver', () => {
  const history = new QuestionHistory();
  history.markSeen(banks.choice.filter((q) => q.category === 'Ciência'));
  const rank = createDrawPool(new Set(), history).categoryRank('choice', 6);
  assert.ok(rank('Ciência') > rank('História'));
});
