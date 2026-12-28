const { shuffle } = require('../utils/shuffle');

// Lotaria ponderada por classificação: quanto pior a pontuação, maior a
// probabilidade de ser o escolhido. Peso = N - posição (empates baralhados).
// Com 8 equipas: último ≈ 22%, líder ≈ 3%. Independente da escala dos pontos.
function pickChooser(teams, random = Math.random) {
  if (!teams || teams.length === 0) return null;
  const sorted = shuffle(teams, random).sort((a, b) => a.score - b.score);
  const n = sorted.length;
  const total = (n * (n + 1)) / 2;
  let r = random() * total;
  for (let i = 0; i < n; i++) {
    r -= n - i;
    if (r < 0) return sorted[i];
  }
  return sorted[n - 1];
}

// 4 categorias com oferta suficiente, excluindo as já jogadas quando possível.
// rank(categoria): menor sai primeiro (ver categoryRank); empates à sorte.
function offerCategories(availableCategories, usedCategories, { count = 4, random = Math.random, rank = () => 0 } = {}) {
  const fresh = availableCategories.filter((c) => !usedCategories.has(c));
  const pool = fresh.length >= count ? fresh : availableCategories;
  return shuffle(pool, random)
    .sort((a, b) => rank(a) - rank(b))
    .slice(0, count);
}

module.exports = { pickChooser, offerCategories };
