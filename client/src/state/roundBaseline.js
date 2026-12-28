// Pontos com que cada equipa ENTROU na ronda: é daí que o placar conta e a
// classificação se reordena, e por eles que o apresentador sabe quem subiu.
// Fica em sessionStorage para sobreviver a um reload da TV.
const KEY = 'quiz.tv.roundStart';

export function readBaseline() {
  try {
    return JSON.parse(sessionStorage.getItem(KEY));
  } catch {
    return null;
  }
}

export function saveBaseline(baseline) {
  try {
    if (baseline) sessionStorage.setItem(KEY, JSON.stringify(baseline));
  } catch {
    // sem armazenamento: um reload a meio perde só a animação de ganhos
  }
}

// Pontos à entrada de uma ronda deste tipo, ou null se a TV não os viu.
export const baselineScores = (baseline, roundType) => (baseline && baseline.roundType === roundType ? baseline.scores : null);
