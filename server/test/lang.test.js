const test = require('node:test');
const assert = require('node:assert');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

// O idioma é fixo por processo (QUIZ_LANG lido no require), por isso o modo
// inglês testa-se num processo-filho.
function inEnglish(code) {
  return execFileSync('node', ['-e', code], {
    cwd: path.join(__dirname, '..'),
    env: { ...process.env, QUIZ_LANG: 'en' },
    encoding: 'utf8',
  });
}

test('QUIZ_LANG=en: todas as rondas e efeitos da roleta têm texto em inglês', () => {
  const pt = require('../src/config/gameConfig');
  const en = require('../src/config/gameConfig.en');
  for (const round of pt.rounds) {
    const entry = en.rounds[round.type];
    assert.ok(entry, `falta a ronda ${round.type} em gameConfig.en.js`);
    for (const key of ['name', 'tagline', 'rules', 'pointsInfo']) assert.ok(entry[key], `${round.type}.${key}`);
    assert.strictEqual(entry.rules.length, round.rules.length, `${round.type}: n.º de regras`);
    assert.strictEqual(entry.pointsInfo.length, round.pointsInfo.length, `${round.type}: n.º de pointsInfo`);
    for (const effect of round.effects || []) {
      assert.ok(en.wheelEffects[effect.id], `falta o efeito ${effect.id} em gameConfig.en.js`);
    }
  }
});

test('QUIZ_LANG=en: o banco perguntas-en/ valida contra a config (schema, oferta, media)', () => {
  const out = inEnglish(
    "const c=require('./src/config/gameConfig');const {validateAll}=require('./src/questions');" +
      "process.stdout.write(JSON.stringify({name:c.rounds[0].name,errors:validateAll(c)}))"
  );
  const { name, errors } = JSON.parse(out);
  assert.strictEqual(name, 'Fastest Finger');
  assert.deepStrictEqual(errors, []);
});
