const path = require('path');
const { shuffle, weightedSample } = require('../utils/shuffle');
const { loadAuthoredBanks } = require('./authoring');
const { validateBanks, validateAgainstConfig, validateMedia, groupByCategory } = require('./validate');

// As perguntas vivem em perguntas/ (raiz do repo) num formato simples de editar
// à mão — ver perguntas/README.md. O loader normaliza para o schema interno.
const { banks, errors: authoringErrors } = loadAuthoredBanks();

const MEDIA_ROOTS = [
  path.join(__dirname, '../../../client/public/media'),
  path.join(__dirname, '../../../client/dist/media'),
];

// Corre todas as validações; devolve lista de erros (vazia = ok).
function validateAll(gameConfig) {
  return [
    ...authoringErrors,
    ...validateBanks(banks),
    ...(gameConfig ? validateAgainstConfig(banks, gameConfig) : []),
    ...validateMedia(banks, MEDIA_ROOTS),
  ];
}

// Fonte de perguntas de um jogo: nunca repete ids dentro do mesmo jogo.
// usedIds é partilhado (vive no GameState) para o reset limpar tudo de uma vez.
function createDrawPool(usedIds) {
  function available({ type, category, tags, noMedia } = {}) {
    let pool = banks[type === 'pair' ? 'pairs' : type] || [];
    pool = pool.filter((q) => !usedIds.has(q.id));
    if (category) pool = pool.filter((q) => q.category === category);
    // rondas faladas (O Intérprete) não podem mostrar imagem/som: a media
    // responderia à pergunta sozinha, sem ninguém precisar da descrição
    if (noMedia) pool = pool.filter((q) => !q.media);
    if (tags && tags.length) {
      const tagged = pool.filter((q) => (q.tags || []).some((t) => tags.includes(t)));
      // fallback: se não há suficientes com a tag, aceita sem tag em vez de encravar a ronda
      if (tagged.length > 0) pool = tagged;
    }
    return pool;
  }

  // Rondas SEM tema pré-escolhido (Batoteiro, Dardo, Apostas, Confiança,
  // Contagem Final, …): perguntas com media (vídeo/imagem/som) são mais
  // dinâmicas na TV, por isso pesam 2× no sorteio (~46% dos draws com o banco
  // atual a 30% de media — quase pergunta sim, pergunta não). Com tema
  // escolhido o sorteio é uniforme — a equipa escolheu a categoria, não
  // mexemos no mix.
  const MEDIA_WEIGHT = 2;

  function draw(opts) {
    const { count = 1, category, noMedia } = opts;
    const pool = available(opts);
    const picked =
      category || noMedia
        ? shuffle(pool).slice(0, count)
        : weightedSample(pool, count, (q) => (q.media ? MEDIA_WEIGHT : 1));
    picked.forEach((q) => usedIds.add(q.id));
    return picked;
  }

  // Categorias com pelo menos minQuestions perguntas ainda disponíveis
  function categoriesWithSupply(type, minQuestions) {
    const groups = groupByCategory(available({ type }));
    return Object.entries(groups)
      .filter(([, qs]) => qs.length >= minQuestions)
      .map(([category]) => category);
  }

  return { available, draw, categoriesWithSupply };
}

// Info por categoria (para o seletor de temas do admin)
function categoryInfo() {
  const info = [];
  for (const type of ['choice', 'ordering']) {
    for (const [category, items] of Object.entries(groupByCategory(banks[type]))) {
      info.push({ type, category, count: items.length });
    }
  }
  return info;
}

module.exports = { banks, validateAll, createDrawPool, categoryInfo, MEDIA_ROOTS };
