const { test } = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const os = require('os');
const { loadAuthoredBanks } = require('../src/questions/authoring');

// Escreve uma árvore perguntas/ temporária e carrega-a
function loadFixture(files) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'perguntas-'));
  for (const [rel, content] of Object.entries(files)) {
    const file = path.join(root, rel);
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, content);
  }
  return loadAuthoredBanks(root);
}

test('escolha: * marca a certa, opções baralhadas, media resolve, tag quick automática', () => {
  const { banks, errors } = loadFixture({
    'escolha/teste.js': `module.exports = {
      categoria: 'Teste',
      perguntas: [
        { pergunta: 'Curta?', opcoes: ['a', 'b *', 'c', 'd'] },
        { pergunta: 'Com imagem?', imagem: 'x.png', opcoes: ['a *', 'b', 'c', 'd'] },
      ],
    }`,
  });
  assert.deepEqual(errors, [], errors.join('\n'));
  assert.equal(banks.choice.length, 2);
  const [q1, q2] = banks.choice;
  // as opções são baralhadas ao carregar — a certa é seguida pelo índice
  assert.equal(q1.options[q1.correct], 'b', 'o * marca a certa e sai do texto');
  assert.deepEqual([...q1.options].sort(), ['a', 'b', 'c', 'd'], 'permutação das 4 opções');
  assert.deepEqual(q1.tags, ['quick'], 'curta sem media = quick');
  assert.equal(q2.options[q2.correct], 'a');
  assert.equal(q2.media.url, '/media/images/x.png');
  assert.equal(q2.tags, undefined, 'com media nunca é quick');
  assert.equal(q1.category, 'Teste');
  assert.ok(q1.id.includes('teste'));
});

test('escolha: a certa NÃO fica sempre na posição em que o autor a escreveu', () => {
  // 12 perguntas com a certa escrita em primeiro — depois do shuffle é
  // estatisticamente impossível (0.25^12) ficarem todas no índice 0
  const perguntas = Array.from({ length: 12 }, (_, i) =>
    `{ pergunta: 'P${i}?', opcoes: ['certa${i} *', 'x${i}', 'y${i}', 'z${i}'] }`
  ).join(',');
  const { banks } = loadFixture({
    'escolha/pos.js': `module.exports = { categoria: 'Pos', perguntas: [${perguntas}] }`,
  });
  assert.ok(banks.choice.some((q) => q.correct !== 0), 'shuffle move a certa de posição');
  for (const q of banks.choice) assert.match(q.options[q.correct], /^certa/);
});

test('erros amigáveis em PT apontam ficheiro e número da pergunta', () => {
  const { errors } = loadFixture({
    'escolha/mau.js': `module.exports = {
      categoria: 'Mau',
      perguntas: [
        { pergunta: 'Sem estrela?', opcoes: ['a', 'b', 'c', 'd'] },
        { pergunta: 'Duas estrelas?', opcoes: ['a *', 'b *', 'c', 'd'] },
        { pergunta: 'Só três?', opcoes: ['a *', 'b', 'c'] },
        { opcoes: ['a *', 'b', 'c', 'd'] },
      ],
    }`,
  });
  assert.equal(errors.length, 4);
  assert.match(errors[0], /mau\.js, pergunta 1: nenhuma opção tem \*/);
  assert.match(errors[1], /pergunta 2: 2 opções têm \*/);
  assert.match(errors[2], /pergunta 3: precisa de exatamente 4 opções/);
  assert.match(errors[3], /pergunta 4: falta o texto/);
});

test('erro de sintaxe JS não rebenta o loader — vira erro amigável', () => {
  const { errors } = loadFixture({
    'escolha/partido.js': `module.exports = { categoria: 'X', perguntas: [ { pergunta: 'a´ }`,
  });
  assert.equal(errors.length, 1);
  assert.match(errors[0], /partido\.js: erro de sintaxe/);
});

test('ordenação: autor escreve pela ordem certa; jogo baralha e correct aponta certo', () => {
  const { banks, errors } = loadFixture({
    'ordenar/cron.js': `module.exports = {
      categoria: 'Cronologia',
      perguntas: [
        { pergunta: 'Ordena', opcoes: ['primeiro', 'segundo', 'terceiro', 'quarto'] },
        { pergunta: 'Com imagem', imagem: 'mapa.png', opcoes: ['a', 'b', 'c', 'd'] },
      ],
    }`,
  });
  assert.deepEqual(errors, []);
  const q = banks.ordering[0];
  const inOrder = ['primeiro', 'segundo', 'terceiro', 'quarto'];
  assert.notDeepEqual(q.options, inOrder, 'apresentação baralhada (nunca a ordem certa)');
  // reconstruir a ordem certa via correct[]
  assert.deepEqual(q.correct.map((i) => q.options[i]), inOrder);
  assert.equal(banks.ordering[1].media.url, '/media/images/mapa.png', 'ordenação aceita imagem');
});

test('som: escolha aceita "som:" e resolve para /media/sons/', () => {
  const { banks, errors } = loadFixture({
    'escolha/sons.js': `module.exports = {
      categoria: 'Sons',
      perguntas: [
        { pergunta: 'Que som é este?', som: 'dialup.mp3', opcoes: ['Modem *', 'Fax', 'Rádio', 'Impressora'] },
        { pergunta: 'Dois media?', som: 'x.mp3', imagem: 'y.png', opcoes: ['a *', 'b', 'c', 'd'] },
      ],
    }`,
  });
  assert.deepEqual(banks.choice[0].media, { type: 'audio', url: '/media/sons/dialup.mp3', autoplay: true });
  assert.equal(errors.length, 1, 'som+imagem juntos dá erro (e o boot falha)');
  assert.match(errors[0], /escolhe um só/);
});

test('verdadeiro-falso e pares normalizam', () => {
  const { banks, errors } = loadFixture({
    'verdadeiro-falso/g.js': `module.exports = {
      categoria: 'G',
      perguntas: [
        { pergunta: 'A Terra é redonda.', resposta: true },
        { pergunta: 'Sem resposta…' },
      ],
    }`,
    'pares/p.js': `module.exports = {
      categoria: 'P',
      perguntas: [
        { esquerda: 'Lisboa', direita: 'Portugal' },
        { esquerda: 'Órfão' },
      ],
    }`,
  });
  assert.equal(banks.boolean.length, 1);
  assert.equal(banks.boolean[0].correct, true);
  assert.equal(banks.pairs.length, 1);
  assert.equal(banks.pairs[0].left, 'Lisboa');
  assert.equal(errors.length, 2);
  assert.match(errors[0], /falta "resposta: true"/);
  assert.match(errors[1], /par precisa de "esquerda" e "direita"/);
});

test('vídeo: precisa de ficheiro e opções com *', () => {
  const { banks, errors } = loadFixture({
    'video/v.js': `module.exports = {
      categoria: 'V',
      perguntas: [
        { pergunta: 'Quem marca?', video: 'golo.mp4', opcoes: ['Éder *', 'CR7', 'Nani', 'Pepe'] },
        { pergunta: 'Sem vídeo', opcoes: ['a *', 'b', 'c', 'd'] },
      ],
    }`,
  });
  assert.equal(banks.memory.length, 1);
  assert.equal(banks.memory[0].media.url, '/media/videos/golo.mp4');
  assert.equal(banks.memory[0].media.autoplay, true);
  assert.equal(banks.memory[0].options[banks.memory[0].correct], 'Éder', 'memória também baralha');
  assert.equal(errors.length, 1);
  assert.match(errors[0], /precisa de "video:/);
});

test('a árvore real perguntas/ carrega sem erros e cresce, nunca encolhe', () => {
  const { banks, errors } = loadAuthoredBanks();
  assert.deepEqual(errors, [], errors.join('\n'));
  // contagens da migração original (145 perguntas) — o conteúdo só cresce a partir daqui
  assert.ok(banks.choice.length >= 69, `choice encolheu: ${banks.choice.length}`);
  assert.ok(banks.boolean.length >= 15, `boolean encolheu: ${banks.boolean.length}`);
  assert.ok(banks.ordering.length >= 17, `ordering encolheu: ${banks.ordering.length}`);
  assert.ok(banks.memory.length >= 4, `memory encolheu: ${banks.memory.length}`);
  assert.ok(banks.pairs.length >= 40, `pairs encolheu: ${banks.pairs.length}`);
});
