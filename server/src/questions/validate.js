const fs = require('fs');
const path = require('path');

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
function choiceDemand(roundCfg) {
  switch (roundCfg.type) {
    case 'fastFinger': return roundCfg.blocks * roundCfg.questionsPerBlock;
    case 'pointThief': return roundCfg.blocks * roundCfg.questionsPerBlock;
    case 'buzzQueue': return roundCfg.questionCount;
    case 'highStakes': return roundCfg.questionCount;
    case 'wheel': return roundCfg.spins;
    case 'dart': return roundCfg.questionCount;
    case 'batoteiro': return roundCfg.questionCount;
    case 'confianca': return roundCfg.questionCount;
    case 'bomb': return roundCfg.bombs * 6; // estimativa: rastilho de 45-60s ≈ 6 perguntas por bomba
    case 'finalCountdown': return 15; // estimativa de perguntas até restar 1 equipa
    default: return 0;
  }
}

function validateAgainstConfig(banks, gameConfig) {
  const errors = [];
  const rounds = gameConfig.rounds;

  const totalChoiceDemand = rounds.reduce((sum, r) => sum + choiceDemand(r), 0);
  if (totalChoiceDemand > banks.choice.length) {
    errors.push(
      `procura de perguntas choice (${totalChoiceDemand}) excede a oferta (${banks.choice.length})`
    );
  }

  const boolCfg = rounds.find((r) => r.type === 'streak');
  if (boolCfg && boolCfg.questionCount > banks.boolean.length) {
    errors.push(`streak pede ${boolCfg.questionCount} perguntas V/F mas só existem ${banks.boolean.length}`);
  }

  const orderingCfg = rounds.find((r) => r.type === 'ordering');
  if (orderingCfg) {
    const byCategory = groupByCategory(banks.ordering);
    const viable = Object.values(byCategory).filter((qs) => qs.length >= orderingCfg.questionCount);
    if (viable.length < 1) {
      errors.push(`nenhuma categoria de ordenação tem ${orderingCfg.questionCount} perguntas`);
    }
  }

  const memoryCfg = rounds.find((r) => r.type === 'memory');
  if (memoryCfg && memoryCfg.questionCount > banks.memory.length) {
    errors.push(`memória pede ${memoryCfg.questionCount} perguntas mas só existem ${banks.memory.length}`);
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

function groupByCategory(items) {
  const groups = {};
  for (const item of items) {
    (groups[item.category] ||= []).push(item);
  }
  return groups;
}

module.exports = { validateBanks, validateAgainstConfig, validateMedia, groupByCategory, choiceDemand };
