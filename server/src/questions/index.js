const path = require('path');
const { shuffle, weightedSample } = require('../utils/shuffle');
const { loadAuthoredBanks } = require('./authoring');
const {
  validateBanks,
  validateAgainstConfig,
  validateMedia,
  groupByCategory,
  imageLedCategories,
  duelCategories,
} = require('./validate');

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
  function available({ type, category, categories, mediaType, tags, noMedia, excludeMediaTypes } = {}) {
    let pool = banks[type === 'pair' ? 'pairs' : type] || [];
    pool = pool.filter((q) => !usedIds.has(q.id));
    if (category) pool = pool.filter((q) => q.category === category);
    // vários temas de uma vez / só um tipo de media (O Que É Isto? → só imagens)
    if (categories) pool = pool.filter((q) => categories.includes(q.category));
    if (mediaType) pool = pool.filter((q) => q.media?.type === mediaType);
    // rondas faladas (O Intérprete) não podem mostrar imagem/som: a media
    // responderia à pergunta sozinha, sem ninguém precisar da descrição
    if (noMedia) pool = pool.filter((q) => !q.media);
    // exclusão seletiva (ex: a Bomba aceita imagens mas não áudio/vídeo —
    // clips de 20-30s não cabem numa pergunta de 10s com o rastilho a ticar)
    if (excludeMediaTypes && excludeMediaTypes.length) {
      pool = pool.filter((q) => !q.media || !excludeMediaTypes.includes(q.media.type));
    }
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
    const { count = 1, category, noMedia, excludeMediaTypes } = opts;
    const pool = available(opts);
    const picked =
      category || noMedia || (excludeMediaTypes && excludeMediaTypes.length)
        ? shuffle(pool).slice(0, count)
        : weightedSample(pool, count, (q) => (q.media ? MEDIA_WEIGHT : 1));
    picked.forEach((q) => usedIds.add(q.id));
    return picked;
  }

  // Categorias com pelo menos minQuestions perguntas ainda disponíveis.
  // filters extra (ex: noMedia) contam só o que a ronda pode mesmo usar —
  // senão um tema 100% áudio qualificava-se para a Bomba e ficava sem perguntas.
  function categoriesWithSupply(type, minQuestions, filters = {}) {
    const groups = groupByCategory(available({ type, ...filters }));
    return Object.entries(groups)
      .filter(([, qs]) => qs.length >= minQuestions)
      .map(([category]) => category);
  }

  // Jogos seguidos com as mesmas equipas: um tema quase todo gasto volta a estar
  // disponível, para nenhuma ronda ficar sem perguntas ao fim de alguns jogos.
  function recycle(minUnused = 1 / 3) {
    for (const bank of Object.values(banks)) {
      for (const items of Object.values(groupByCategory(bank))) {
        const unused = items.filter((q) => !usedIds.has(q.id)).length;
        if (unused < items.length * minUnused) items.forEach((q) => usedIds.delete(q.id));
      }
    }
  }

  return { available, draw, categoriesWithSupply, recycle };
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

module.exports = {
  banks,
  validateAll,
  createDrawPool,
  categoryInfo,
  imageLedCategories: (ratio) => imageLedCategories(banks.choice, ratio),
  duelCategories: (minItems) => duelCategories(banks.pairs, minItems),
  MEDIA_ROOTS,
};
