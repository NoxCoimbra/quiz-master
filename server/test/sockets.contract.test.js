const { test } = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const { PICK_KINDS, sanitizeValue } = require('../src/sockets/playerSocket');

// Estes testes existem por causa de um bug real: o voto do Batoteiro e as
// escolhas da Cadeia eram REJEITADAS no socket ('valor_invalido') porque as
// rondas novas não estavam na lista branca. As rondas passavam nos seus
// próprios testes (o harness chama onPick diretamente) e o jogo parecia
// partido sem dar erro nenhum. Aqui cruza-se o contrato com o código real.

const ROUNDS_DIR = path.join(__dirname, '../src/rounds');

// varre as rondas à procura de comparações do tipo pick.kind === 'x' / !== 'x'
function pickKindsUsedByRounds() {
  const found = new Map(); // kind -> ficheiro
  for (const file of fs.readdirSync(ROUNDS_DIR).filter((f) => f.endsWith('.js'))) {
    const src = fs.readFileSync(path.join(ROUNDS_DIR, file), 'utf8');
    for (const m of src.matchAll(/pick\.kind\s*[!=]==\s*'([a-zA-Z]+)'/g)) {
      if (!found.has(m[1])) found.set(m[1], file);
    }
  }
  return found;
}

test('socket: todos os pick.kind usados pelas rondas estão na lista branca', () => {
  const used = pickKindsUsedByRounds();
  assert.ok(used.size >= 5, `esperava vários kinds, encontrei ${used.size}`);
  const emFalta = [...used.entries()].filter(([kind]) => !PICK_KINDS.includes(kind));
  assert.deepEqual(
    emFalta.map(([kind, file]) => `${kind} (${file})`),
    [],
    'kinds usados por rondas mas rejeitados pelo playerSocket'
  );
});

test('socket: kinds das rondas novas explicitamente aceites', () => {
  for (const kind of ['vote', 'chain', 'chainStop']) {
    assert.ok(PICK_KINDS.includes(kind), `falta o kind '${kind}'`);
  }
});

test('socket: sanitizeValue aceita o par {option, confidence} do Medidor', () => {
  assert.deepEqual(sanitizeValue({ option: 2, confidence: 75 }), { option: 2, confidence: 75 });
  assert.deepEqual(sanitizeValue({ option: 0, confidence: 0 }), { option: 0, confidence: 0 });
  // clampa e arredonda
  assert.deepEqual(sanitizeValue({ option: 1, confidence: 250 }), { option: 1, confidence: 100 });
  assert.deepEqual(sanitizeValue({ option: 1, confidence: -30 }), { option: 1, confidence: 0 });
  assert.deepEqual(sanitizeValue({ option: 3, confidence: 47.6 }), { option: 3, confidence: 48 });
});

test('socket: sanitizeValue continua a aceitar os formatos antigos e a rejeitar lixo', () => {
  assert.equal(sanitizeValue(2), 2);
  assert.equal(sanitizeValue(true), true);
  assert.deepEqual(sanitizeValue([0, 1, 2, 3]), [0, 1, 2, 3]);
  assert.equal(sanitizeValue(null), null);
  assert.equal(sanitizeValue('2'), null);
  assert.equal(sanitizeValue({ option: 9, confidence: 50 }), null, 'opção fora de 0-7');
  assert.equal(sanitizeValue({ option: 1 }), null, 'sem confiança');
  assert.equal(sanitizeValue({ confidence: 50 }), null, 'sem opção');
  assert.equal(sanitizeValue({ option: 1, confidence: NaN }), null, 'NaN rejeitado');
});
