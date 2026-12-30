// O Cofre — as contas da ronda, sem estado: usadas pela ronda, pela validação da
// oferta de perguntas, pela simulação (scripts/simCofre.js) e pelos testes.
const { LEVELS } = require('../../questions/difficulty');

// Limite de perguntas de um assalto: cfg.maxQuestions.base + 1 por cada
// `teamsPerExtra` equipas (arredondado para cima). Com base 4 e 2 equipas por
// pergunta extra: 2 equipas → 5, 3-4 → 6, 5-6 → 7, 7-8 → 8.
function maxQuestionsFor(cfg, teamCount) {
  const { base, teamsPerExtra } = cfg.maxQuestions;
  return base + Math.ceil(Math.max(1, teamCount) / teamsPerExtra);
}

// Nível (1 = fácil … levels = difícil) da pergunta n.º `index` (a contar de 1) de um
// assalto com `max` perguntas: o assalto divide-se em terços iguais, começa sempre
// no 1 e acaba sempre no último nível.
function difficultyFor(index, max, levels = LEVELS.length) {
  if (max <= 1) return levels;
  return Math.min(levels, 1 + Math.floor(((index - 1) * levels) / max));
}

// Níveis por ordem de preferência quando o pedido já não tem perguntas por usar:
// o mais próximo primeiro e, em caso de empate, o mais fácil.
function nearestLevels(level, levels = LEVELS.length) {
  return Array.from({ length: levels }, (_, i) => i + 1).sort((a, b) => Math.abs(a - level) - Math.abs(b - level) || a - b);
}

// Quanto vale acertar na pergunta n.º `index` (a contar de 1).
function stepValueFor(cfg, index) {
  const values = cfg.stepValues;
  return values[Math.min(index, values.length) - 1];
}

// A mesa reparte-se em partes iguais por quem sai; o resto fica na mesa.
function splitTable(table, leavers) {
  if (leavers <= 0) return { share: 0, left: table };
  const share = Math.floor(table / leavers);
  return { share, left: table - share * leavers };
}

module.exports = { maxQuestionsFor, difficultyFor, nearestLevels, stepValueFor, splitTable };
