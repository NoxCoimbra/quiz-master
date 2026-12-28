const { progressFor } = require('./achievements');
const { cleanName } = require('../utils/names');

// Estatísticas: funções puras sobre o registo de jogos (ver MatchRecorder).
// Nada disto é guardado — mudar uma regra recalcula o passado inteiro.

// Rondas em que a demora não mede rapidez: ordenar 4 itens ou esperar por uma
// descrição leva sempre mais do que carregar num botão.
const UNTIMED = ['ordering', 'interprete', 'salto'];
const LIGHTNING_MS = 2000;

// Mínimos para aparecer num ranking: uma resposta à sorte não faz um campeão.
const MIN_TIMED = 5;
const MIN_ANSWERS = 10;
const MIN_CATEGORY = 3;

const sum = (list, of) => list.reduce((total, item) => total + of(item), 0);
const ratio = (part, whole) => (whole > 0 ? part / whole : null);
const average = (list) => ratio(sum(list, (v) => v), list.length);
const maxBy = (list, of) => list.reduce((best, item) => (best === null || of(item) > of(best) ? item : best), null);

// Média puxada para o meio quando há poucos dados: 3/3 não bate 28/30.
const smoothed = (good, total, weight = 2) => (good + weight / 2) / (total + weight);

const longestRun = (flags) => {
  let best = 0;
  let run = 0;
  for (const flag of flags) {
    run = flag ? run + 1 : 0;
    best = Math.max(best, run);
  }
  return best;
};

const groupBy = (list, key) => {
  const groups = new Map();
  for (const item of list) {
    const k = key(item);
    if (!groups.has(k)) groups.set(k, []);
    groups.get(k).push(item);
  }
  return groups;
};

const timedCorrect = (answers) =>
  answers.filter((a) => a.correct && a.ms !== null && !UNTIMED.includes(a.roundType)).map((a) => a.ms);

// num empate no topo ganham todos (os jogos antigos só têm winnerTeamId)
const hasWon = (game, team) => (game.winnerTeamIds || [game.winnerTeamId]).includes(team.teamId);

// entrou na sala mas não chegou a fazer nenhuma ronda: não é um jogo jogado
const hasPlayed = (game, team) => game.rounds.some((r) => r.results[team.teamId]);

const isCompetitive = (game) => game.status === 'finished' && game.teams.length > 1;

// Só os jogos em que o perfil esteve; ele pode ter tido mais do que uma equipa
// no mesmo jogo (expulso e de volta).
function profileStats(profileId, games) {
  const played = games
    .map((game) => ({ game, mine: game.teams.filter((t) => t.profileId === profileId && hasPlayed(game, t)) }))
    .filter(({ mine }) => mine.length > 0);

  const answers = [];
  const rounds = [];
  const tallies = {};
  let perfectRounds = 0;
  for (const { game, mine } of played) {
    const ids = mine.map((t) => t.teamId);
    for (const round of game.rounds) {
      const own = round.answers.filter((a) => ids.includes(a.teamId)).map((a) => ({ ...a, roundType: round.type }));
      answers.push(...own);
      if (own.length >= 4 && own.every((a) => a.correct)) perfectRounds += 1;
      for (const id of ids) {
        if (round.results[id]) rounds.push({ type: round.type, ...round.results[id] });
        for (const [reason, n] of Object.entries(round.tallies[id] || {})) tallies[reason] = (tallies[reason] || 0) + n;
      }
    }
  }

  const contested = played.filter(({ game }) => isCompetitive(game));
  const won = contested.map(({ game, mine }) => mine.some((t) => hasWon(game, t)));
  const wins = won.filter(Boolean).length;
  const correct = answers.filter((a) => a.correct).length;
  const times = timedCorrect(answers);

  const byRound = [...groupBy(rounds.filter((r) => r.beat !== null), (r) => r.type)]
    .map(([type, list]) => ({
      type,
      played: list.length,
      wins: list.filter((r) => r.place === 1 && r.beat > 0).length,
      avgPoints: Math.round(average(list.map((r) => r.points))),
      beat: average(list.map((r) => r.beat)),
      rating: smoothed(sum(list, (r) => r.beat), list.length),
    }))
    .sort((a, b) => b.rating - a.rating);

  const byCategory = [...groupBy(answers.filter((a) => a.category), (a) => a.category)]
    .map(([category, list]) => {
      const good = list.filter((a) => a.correct).length;
      return { category, answers: list.length, correct: good, accuracy: good / list.length, rating: smoothed(good, list.length) };
    })
    .sort((a, b) => b.rating - a.rating);
  const provenCategories = byCategory.filter((c) => c.answers >= MIN_CATEGORY);

  const stats = {
    games: played.length,
    finishedGames: contested.length,
    wins,
    winRate: ratio(wins, contested.length),
    bestWinStreak: longestRun(won),
    bestScore: played.length ? Math.max(...played.flatMap(({ mine }) => mine.map((t) => t.score))) : null,
    rounds: rounds.length,
    roundWins: sum(byRound, (r) => r.wins),
    roundTypesWon: byRound.filter((r) => r.wins > 0).length,
    perfectRounds,
    answers: answers.length,
    correct,
    accuracy: ratio(correct, answers.length),
    bestAnswerStreak: longestRun(answers.map((a) => a.correct)),
    timed: times.length,
    avgMs: average(times),
    fastestMs: times.length ? Math.min(...times) : null,
    lightning: times.filter((ms) => ms < LIGHTNING_MS).length,
    tallies,
    byRound,
    byCategory,
    // "melhor" exige ter ganho a alguém / ter acertado alguma coisa
    bestRound: byRound.find((r) => r.beat > 0) || null,
    bestCategory: provenCategories.find((c) => c.correct > 0) || null,
    worstCategory: provenCategories.length > 1 ? provenCategories.at(-1) : null,
    topCategoryCorrect: Math.max(0, ...byCategory.map((c) => c.correct)),
  };
  return { ...stats, achievements: progressFor(stats) };
}

// Contra quem mais se ganha e mais se perde (jogos acabados, pela pontuação;
// o vencedor da Contagem Final fica sempre à frente).
function rivalries(profileId, games, profiles) {
  const standing = (game, team) => (hasWon(game, team) ? Infinity : team.score);
  return profiles
    .filter((p) => p.id !== profileId)
    .map((opponent) => {
      const record = { profileId: opponent.id, games: 0, ahead: 0, behind: 0 };
      for (const game of games.filter(isCompetitive)) {
        const me = game.teams.findLast((t) => t.profileId === profileId);
        const them = game.teams.findLast((t) => t.profileId === opponent.id);
        if (!me || !them) continue;
        record.games += 1;
        if (standing(game, me) > standing(game, them)) record.ahead += 1;
        else if (standing(game, me) < standing(game, them)) record.behind += 1;
      }
      return record;
    })
    .filter((r) => r.games > 0)
    .sort((a, b) => b.games - a.games);
}

const summarizeGame = (game) => ({
  id: game.id,
  startedAt: game.startedAt,
  status: game.status,
  rounds: game.rounds.map((r) => r.type),
  winnerTeamId: game.winnerTeamId,
  winnerTeamIds: game.teams.filter((t) => hasWon(game, t)).map((t) => t.teamId),
  teams: game.teams
    .map((t) => ({ ...t, name: cleanName(t.name) })) // jogos antigos têm nomes mais compridos
    .sort((a, b) => hasWon(game, b) - hasWon(game, a) || b.score - a.score),
});

// Quadro de honra: um ranking por pergunta que toda a gente faz.
function hallOfFame(profiles, games) {
  const all = profiles.map((p) => ({ profileId: p.id, stats: profileStats(p.id, games) }));
  const ranking = (value, eligible = () => true) =>
    all
      .filter(({ stats }) => eligible(stats))
      .map(({ profileId, stats }) => ({ profileId, value: value(stats) }))
      .sort((a, b) => b.value - a.value);

  // o rei de cada ronda/categoria, pela mesma medida que escolhe o "melhor" de cada um
  const kings = (list, key, eligible) => {
    const entries = all.flatMap(({ profileId, stats }) => list(stats).filter(eligible).map((e) => ({ profileId, ...e })));
    return [...groupBy(entries, key)].map(([, group]) => maxBy(group, (e) => e.rating));
  };

  return {
    rankings: {
      wins: ranking((s) => s.wins, (s) => s.wins > 0),
      correct: ranking((s) => s.correct, (s) => s.correct > 0),
      accuracy: ranking((s) => s.accuracy, (s) => s.answers >= MIN_ANSWERS),
      fastest: ranking((s) => s.avgMs, (s) => s.timed >= MIN_TIMED).reverse(),
      roundWins: ranking((s) => s.roundWins, (s) => s.roundWins > 0),
      bestScore: ranking((s) => s.bestScore, (s) => s.bestScore > 0),
      steals: ranking((s) => s.tallies['pointThief:roubo'], (s) => s.tallies['pointThief:roubo'] > 0),
    },
    minimums: { answers: MIN_ANSWERS, timed: MIN_TIMED },
    roundKings: kings((s) => s.byRound, (e) => e.type, (e) => e.beat > 0),
    categoryKings: kings((s) => s.byCategory, (e) => e.category, (e) => e.answers >= MIN_CATEGORY && e.correct > 0).sort(
      (a, b) => b.correct - a.correct
    ),
    players: all.map(({ profileId, stats }) => ({
      profileId,
      games: stats.games,
      wins: stats.wins,
      bestRound: stats.bestRound?.type || null,
      bestCategory: stats.bestCategory?.category || null,
      unlocked: stats.achievements.filter((a) => a.unlocked).length,
      achievements: stats.achievements.length,
    })),
    games: games.slice(-20).reverse().map(summarizeGame),
  };
}

// Prémios de um só jogo — valem para toda a gente, com ou sem perfil.
function nightAwards(game) {
  const answers = game.rounds.flatMap((r) => r.answers.map((a) => ({ ...a, roundType: r.type })));
  const perTeam = [...groupBy(answers, (a) => a.teamId)].map(([teamId, list]) => ({
    teamId,
    correct: list.filter((a) => a.correct).length,
    times: timedCorrect(list),
  }));
  const roundWins = game.teams.map(({ teamId }) => ({
    teamId,
    wins: game.rounds.filter((r) => r.results[teamId]?.place === 1 && r.results[teamId].beat > 0).length,
  }));
  const award = (id, winner, value) => (winner ? [{ id, teamId: winner.teamId, value: value(winner) }] : []);
  const quick = perTeam.filter((t) => t.times.length >= 3);
  return [
    ...award('fastest', maxBy(quick, (t) => -average(t.times)), (t) => Math.round(average(t.times))),
    ...award('correct', maxBy(perTeam.filter((t) => t.correct > 0), (t) => t.correct), (t) => t.correct),
    ...award('roundWins', maxBy(roundWins.filter((t) => t.wins > 0), (t) => t.wins), (t) => t.wins),
  ];
}

// Conquistas que este jogo desbloqueou: o que há com ele e não havia sem ele.
function newUnlocks(profiles, games, game) {
  const before = games.filter((g) => g.id !== game.id);
  const unlockedIn = (id, list) => profileStats(id, list).achievements.filter((a) => a.unlocked);
  return profiles.flatMap((profile) => {
    const team = game.teams.findLast((t) => t.profileId === profile.id);
    if (!team) return [];
    const had = new Set(unlockedIn(profile.id, before).map((a) => a.id));
    return unlockedIn(profile.id, [...before, game])
      .filter((a) => !had.has(a.id))
      .map(({ id, icon, name, text }) => ({ teamId: team.teamId, id, icon, name, text }));
  });
}

module.exports = { profileStats, rivalries, hallOfFame, summarizeGame, nightAwards, newUnlocks };
