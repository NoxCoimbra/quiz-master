// Fisher-Yates. Returns a NEW array; never mutates the input.
function shuffle(array, random = Math.random) {
  const result = array.slice();
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

// Amostra ponderada SEM reposição: cada item sai com probabilidade proporcional
// ao peso devolvido por weightOf(item). Devolve um novo array; não muta o input.
function weightedSample(array, count, weightOf, random = Math.random) {
  const pool = array.slice();
  const picked = [];
  while (picked.length < count && pool.length > 0) {
    const total = pool.reduce((sum, item) => sum + weightOf(item), 0);
    let r = random() * total;
    let idx = 0;
    for (; idx < pool.length - 1; idx++) {
      r -= weightOf(pool[idx]);
      if (r <= 0) break;
    }
    picked.push(pool.splice(idx, 1)[0]);
  }
  return picked;
}

module.exports = { shuffle, weightedSample };
