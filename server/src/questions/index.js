const path = require('path');
const { shuffle, weightedSample } = require('../utils/shuffle');
const QuestionHistory = require('./history');
const { loadAuthoredBanks } = require('./authoring');
const { difficultyOf } = require('./difficulty');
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
// history lembra-se dos jogos anteriores: saem primeiro as perguntas nunca vistas
// e depois as vistas há mais tempo. Só ordena, nunca exclui — uma ronda não fica
// sem perguntas por causa dele.
function createDrawPool(usedIds, history = new QuestionHistory()) {
  function available({ type, category, categories, mediaType, tags, noMedia, excludeMediaTypes, difficulty } = {}) {
    let pool = banks[type === 'pair' ? 'pairs' : type] || [];
    pool = pool.filter((q) => !usedIds.has(q.id));
    if (category) pool = pool.filter((q) => q.category === category);
    // vários temas de uma vez / só um tipo de media (O Que É Isto? → só imagens)
    if (categories) pool = pool.filter((q) => categories.includes(q.category));
    if (mediaType) pool = pool.filter((q) => q.media?.type === mediaType);
    // só um nível de dificuldade (O Cofre: fácil → difícil ao longo do assalto)
    if (difficulty) pool = pool.filter((q) => difficultyOf(q) === difficulty);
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
    const uniform = category || noMedia || (excludeMediaTypes && excludeMediaTypes.length);
    // um escalão por jogo em que a pergunta foi vista (0 = nunca); os pesos só
    // contam dentro do escalão, por isso a media nunca traz de volta uma repetida
    const tiers = new Map();
    for (const q of pool) {
      const game = history.lastSeen(q);
      if (!tiers.has(game)) tiers.set(game, []);
      tiers.get(game).push(q);
    }
    const picked = [];
    for (const game of [...tiers.keys()].sort((a, b) => a - b)) {
      const missing = count - picked.length;
      if (missing <= 0) break;
      const tier = tiers.get(game);
      picked.push(
        ...(uniform
          ? shuffle(tier).slice(0, missing)
          : weightedSample(tier, missing, (q) => (q.media ? MEDIA_WEIGHT : 1)))
      );
    }
    picked.forEach((q) => usedIds.add(q.id));
    history.markSeen(picked);
    return picked;
  }

  // Perguntas sorteadas que afinal não chegaram ao ecrã: voltam a estar por ver.
  function release(questions) {
    questions.forEach((q) => usedIds.delete(q.id));
    history.unmarkSeen(questions);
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

  // Ordem de preferência para oferecer temas (menor = primeiro): os que ainda têm
  // perguntas por ver que cheguem, e entre esses os oferecidos há mais tempo.
  function categoryRank(type, minQuestions, filters = {}) {
    const unseen = available({ type, ...filters }).filter((q) => history.lastSeen(q) === 0);
    const groups = groupByCategory(unseen);
    return (category) => {
      const stale = (groups[category]?.length || 0) < minQuestions;
      return (stale ? 1e9 : 0) + history.lastOffered(type, category);
    };
  }

  const markOffered = (type, categories) => history.markOffered(type, categories);

  return { available, draw, release, categoriesWithSupply, categoryRank, markOffered };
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
