const fs = require('fs');
const path = require('path');
const { isDifficulty, LEVELS } = require('./difficulty');
const { maxQuestionsFor } = require('../rounds/cofre/rules');
const { isTruth, keyOf } = require('../rounds/mentira/lies');

// Valida schema dos bancos + cruzamento com a config das rondas + existência dos media.
// Devolve uma lista de erros legíveis (vazia = tudo ok). O boot falha se houver erros.

function isPermutation(arr, n) {
  if (!Array.isArray(arr) || arr.length !== n) return false;
  return [...arr].sort((a, b) => a - b).every((v, i) => v === i);
}

function validateItem(item, bankName) {
  const errors = [];
  const where = `${bankName}/${item.id || '(sem id)'}`;

  if (!item.id) errors.push(`${where}: falta o campo id`);
  if (!item.category) errors.push(`${where}: falta a categoria`);
  if (item.difficulty !== undefined && !isDifficulty(item.difficulty)) {
    errors.push(`${where}: difficulty tem de ser um inteiro de 1 a ${LEVELS.length} (está ${JSON.stringify(item.difficulty)})`);
  }

  if (bankName === 'pairs') {
    if (!item.left || !item.right) errors.push(`${where}: par precisa de left e right`);
    return errors;
  }

  if (!item.text) errors.push(`${where}: falta o texto da pergunta`);

  if (item.type === 'interprete') {
    if (!Array.isArray(item.options) || item.options.length < 5 || item.options.length > 8) {
      errors.push(`${where}: precisa de 5-8 opções`);
    } else if (!Number.isInteger(item.correct) || item.correct < 0 || item.correct >= item.options.length) {
      errors.push(`${where}: correct tem de ser um índice válido`);
    } else if (!Array.isArray(item.forbidden) || item.forbidden.length < 3) {
      errors.push(`${where}: precisa de >=3 palavras proibidas`);
    }
    return errors;
  }

  switch (item.type) {
    case 'choice':
    case 'memory':
      if (!Array.isArray(item.options) || item.options.length !== 4) {
        errors.push(`${where}: precisa de exatamente 4 opções`);
      } else if (!Number.isInteger(item.correct) || item.correct < 0 || item.correct > 3) {
        errors.push(`${where}: correct tem de ser um índice 0-3`);
      }
      if (item.type === 'memory' && !item.media) {
        errors.push(`${where}: pergunta de memória precisa de media`);
      }
      break;
    case 'boolean':
      if (typeof item.correct !== 'boolean') errors.push(`${where}: correct tem de ser booleano`);
      break;
    case 'ordering':
      if (!Array.isArray(item.options) || item.options.length !== 4) {
        errors.push(`${where}: precisa de exatamente 4 opções`);
      } else if (!isPermutation(item.correct, 4)) {
        errors.push(`${where}: correct tem de ser uma permutação dos índices 0-3`);
      }
      break;
    case 'numeric': {
      const steps = (item.max - item.min) / item.step;
      if (!(item.step > 0) || !(item.max > item.min)) {
        errors.push(`${where}: precisa de min < max e passo > 0`);
      } else if (item.answer < item.min || item.answer > item.max) {
        errors.push(`${where}: a resposta (${item.answer}) tem de estar entre min e max`);
      } else if (steps > 2000 || steps < 10) {
        errors.push(`${where}: (max − min) / passo tem de dar entre 10 e 2000 posições (dá ${steps})`);
      } else if (Math.abs((item.answer - item.min) / item.step - Math.round((item.answer - item.min) / item.step)) > 1e-9) {
        errors.push(`${where}: a resposta não é atingível com este passo`);
      }
      break;
    }
    case 'open':
      if (!item.correct) errors.push(`${where}: falta a resposta`);
      else if (!Array.isArray(item.decoys) || new Set(item.decoys.map(keyOf)).size !== 3) {
        errors.push(`${where}: precisa de 3 iscos diferentes`);
      } else if (item.decoys.some((decoy) => isTruth(decoy, item))) {
        errors.push(`${where}: um dos iscos é a resposta certa`);
      } else if ([item.correct, ...item.decoys].some((text) => text.length > 40)) {
        errors.push(`${where}: resposta e iscos com 40 caracteres no máximo`);
      }
      break;
    case 'lista':
      if (!Array.isArray(item.items) || item.items.length < 7 || item.items.length > 12) {
        errors.push(`${where}: lista precisa de 7-12 itens`);
      } else if (
        !Array.isArray(item.correct) ||
        item.correct.length < 5 ||
        item.correct.some((i) => !Number.isInteger(i) || i < 0 || i >= item.items.length)
      ) {
        errors.push(`${where}: correct tem de ser >=5 índices válidos dos itens`);
      } else if (item.items.length - item.correct.length < 2) {
        errors.push(`${where}: precisa de pelo menos 2 intrusos`);
      }
      break;
    default:
      errors.push(`${where}: type desconhecido "${item.type}"`);
  }
  return errors;
}

function validateBanks(banks) {
  const errors = [];
  const seenIds = new Set();
  for (const [bankName, items] of Object.entries(banks)) {
    if (!Array.isArray(items)) {
      errors.push(`banco ${bankName} não é um array`);
      continue;
    }
    for (const item of items) {
      errors.push(...validateItem(item, bankName));
      if (item.id) {
        if (seenIds.has(item.id)) errors.push(`id duplicado: ${item.id}`);
        seenIds.add(item.id);
      }
    }
  }
  return errors;
}

// Perguntas 'choice' que cada ronda consome (para o cruzamento procura/oferta).
function choiceDemand(roundCfg, maxTeams = 8) {
  switch (roundCfg.type) {
    case 'cofre': return roundCfg.heists * maxQuestionsFor(roundCfg, maxTeams); // pior caso: casa cheia, assaltos até ao limite
    case 'fastFinger': return roundCfg.blocks * roundCfg.questionsPerBlock;
    case 'pointThief': return roundCfg.blocks * roundCfg.questionsPerBlock;
    case 'highStakes': return roundCfg.questionCount;
    case 'wheel': return roundCfg.spins;
    case 'dart': return roundCfg.questionCount;
    case 'batoteiro': return roundCfg.questionCount;
    case 'oQueEIsto': return roundCfg.questionCount;
    case 'bomb': return roundCfg.bombs * 6; // estimativa: rastilho de 45-60s ≈ 6 perguntas por bomba
    case 'finalCountdown': return 15; // estimativa de perguntas até restar 1 equipa
    default: return 0;
  }
}

function validateAgainstConfig(banks, gameConfig) {
  const errors = [];
  const rounds = gameConfig.rounds;

  const totalChoiceDemand = rounds.reduce((sum, r) => sum + choiceDemand(r, gameConfig.maxTeams), 0);
  if (totalChoiceDemand > banks.choice.length) {
    errors.push(
      `procura de perguntas choice (${totalChoiceDemand}) excede a oferta (${banks.choice.length})`
    );
  }

  const chaoCfg = rounds.find((r) => r.type === 'chaoCai');
  const boolDemand = chaoCfg ? chaoCfg.waves * chaoCfg.maxQuestionsPerWave : 0;
  if (boolDemand > banks.boolean.length) {
    errors.push(`chaoCai pede ${boolDemand} perguntas V/F mas só existem ${banks.boolean.length}`);
  }

  // O Cofre não usa clips: a oferta conta-se sem áudio nem vídeo. Os níveis de
  // dificuldade não entram aqui (sem oferta num nível, a ronda vai ao mais próximo).
  const cofreCfg = rounds.find((r) => r.type === 'cofre');
  if (cofreCfg) {
    const excluded = cofreCfg.excludeMediaTypes || [];
    const usable = banks.choice.filter((q) => !q.media || !excluded.includes(q.media.type)).length;
    const demand = choiceDemand(cofreCfg, gameConfig.maxTeams);
    if (usable < demand) errors.push(`cofre pede ${demand} perguntas choice sem ${excluded.join('/')} mas só existem ${usable}`);
    if (maxQuestionsFor(cofreCfg, gameConfig.maxTeams) > cofreCfg.stepValues.length) {
      errors.push(`cofre: stepValues tem ${cofreCfg.stepValues.length} degraus mas um assalto pode ter ${maxQuestionsFor(cofreCfg, gameConfig.maxTeams)} perguntas`);
    }
  }

  const saltoCfg = rounds.find((r) => r.type === 'salto');
  if (saltoCfg && saltoCfg.questionCount > (banks.numeric || []).length) {
    errors.push(`salto pede ${saltoCfg.questionCount} perguntas numéricas mas só existem ${(banks.numeric || []).length}`);
  }

  const mentiraCfg = rounds.find((r) => r.type === 'mentiraColetiva');
  if (mentiraCfg && mentiraCfg.questionCount > (banks.open || []).length) {
    errors.push(`mentiraColetiva pede ${mentiraCfg.questionCount} perguntas abertas mas só existem ${(banks.open || []).length}`);
  }

  const oqeCfg = rounds.find((r) => r.type === 'oQueEIsto');
  if (oqeCfg) {
    const led = new Set(imageLedCategories(banks.choice, oqeCfg.imageLedRatio));
    const supply = banks.choice.filter((q) => led.has(q.category) && q.media?.type === 'image').length;
    if (supply < oqeCfg.questionCount) {
      errors.push(`oQueEIsto pede ${oqeCfg.questionCount} perguntas de imagem mas só existem ${supply}`);
    }
  }

  const floorCfg = rounds.find((r) => r.type === 'theFloor');
  if (floorCfg) {
    const topics = duelCategories(banks.pairs, floorCfg.minCategoryItems);
    if (topics.length < gameConfig.maxTeams) {
      errors.push(`theFloor precisa de >=${gameConfig.maxTeams} temas de pares com >=${floorCfg.minCategoryItems} itens (existem ${topics.length})`);
    }
  }

  const orderingCfg = rounds.find((r) => r.type === 'ordering');
  if (orderingCfg) {
    const byCategory = groupByCategory(banks.ordering);
    const viable = Object.values(byCategory).filter((qs) => qs.length >= orderingCfg.questionCount);
    if (viable.length < 1) {
      errors.push(`nenhuma categoria de ordenação tem ${orderingCfg.questionCount} perguntas`);
    }
  }

  const reflexCfg = rounds.find((r) => r.type === 'reflex');
  if (reflexCfg && banks.pairs.length < 12) {
    errors.push(`reflexo precisa de pelo menos 12 pares (existem ${banks.pairs.length})`);
  }

  const cadeiaCfg = rounds.find((r) => r.type === 'cadeia');
  if (cadeiaCfg && cadeiaCfg.listCount > (banks.lista || []).length) {
    errors.push(`cadeia pede ${cadeiaCfg.listCount} listas mas só existem ${(banks.lista || []).length}`);
  }

  const interpCfg = rounds.find((r) => r.type === 'interprete');
  if (interpCfg && gameConfig.maxTeams > (banks.interprete || []).length) {
    // a ronda joga UMA carta por equipa — o banco tem de aguentar a casa cheia
    errors.push(`intérprete precisa de >=${gameConfig.maxTeams} cartas (maxTeams) mas só existem ${(banks.interprete || []).length}`);
  }

  // Categorias 'choice' com >= N perguntas para o CATEGORY_PICK ter 4 opções reais
  const choiceByCat = groupByCategory(banks.choice);
  const catCounts = Object.entries(choiceByCat).map(([c, qs]) => `${c}=${qs.length}`).join(', ');
  const bigCats = Object.values(choiceByCat).filter((qs) => qs.length >= 6).length;
  if (bigCats < 4) {
    errors.push(`só ${bigCats} categorias choice têm >= 6 perguntas (mínimo 4 para escolha de categoria): ${catCounts}`);
  }

  return errors;
}

function validateMedia(banks, mediaRoots) {
  const errors = [];
  const existingRoots = mediaRoots.filter((r) => fs.existsSync(r));
  if (existingRoots.length === 0) {
    return [`nenhuma pasta de media encontrada (${mediaRoots.join(', ')})`];
  }
  for (const items of Object.values(banks)) {
    for (const item of items) {
      // urls são do tipo /media/images/x.png — relativos à pasta public do cliente
      const urls = [item.media?.url, item.mediaAfter?.url].filter(Boolean);
      for (const url of urls) {
        const relative = url.replace(/^\/media\//, '');
        const found = existingRoots.some((root) => fs.existsSync(path.join(root, relative)));
        if (!found) errors.push(`${item.id}: media não encontrado: ${url}`);
      }
    }
  }
  return errors;
}

// Temas em que a imagem É a pergunta (bandeiras, quadros, mapas…): pelo menos
// `ratio` das perguntas do tema trazem imagem. Usado pelo "O Que É Isto?".
function imageLedCategories(choiceBank, ratio = 0.8) {
  return Object.entries(groupByCategory(choiceBank))
    .filter(([, qs]) => qs.filter((q) => q.media?.type === 'image').length / qs.length >= ratio)
    .map(([category]) => category);
}

// Temas de pares com itens suficientes para um duelo inteiro do Território.
function duelCategories(pairsBank, minItems) {
  return Object.entries(groupByCategory(pairsBank))
    .filter(([, items]) => items.length >= minItems)
    .map(([category]) => category);
}

function groupByCategory(items) {
  const groups = {};
  for (const item of items) {
    (groups[item.category] ||= []).push(item);
  }
  return groups;
}

module.exports = {
  validateBanks,
  validateAgainstConfig,
  validateMedia,
  groupByCategory,
  choiceDemand,
  imageLedCategories,
  duelCategories,
};
