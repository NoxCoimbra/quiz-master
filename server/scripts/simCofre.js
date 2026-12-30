// Simulação de pontos d'O Cofre com a RONDA VERDADEIRA (CofreRound + banco de perguntas
// real + relógio falso): é por aqui que se afinam os `stepValues` de gameConfig.js.
// Uso: node scripts/simCofre.js [jogos por célula = 1500] [stepValues separados por vírgulas]
//   ex.: node scripts/simCofre.js 3000 15,20,25,30,40,50,60,70
//
// Lobby misto: cada equipa tem um PERFIL (quanto acerta em cada nível de dificuldade)
// e uma ESTRATÉGIA de saída. Mede-se, de 2 a 8 equipas:
//   1. quanto ganha na ronda uma equipa média com cada estratégia, contra um lobby misto;
//   2. quanto ganha cada perfil com a estratégia sorteada (a "equipa típica");
//   3. quantas perguntas tem um assalto (para a duração da ronda).
// Alvos (os da tarefa): equipa típica ~60-120 por ronda, como nas outras; "nunca sair"
// não pode ser a melhor estratégia; "sair à 1.ª" tem de ser claramente pior do que o meio.
const CofreRound = require('../src/rounds/CofreRound');
const { Phase } = require('../src/core/Round');
const { banks } = require('../src/questions');
const { difficultyOf } = require('../src/questions/difficulty');
const { createRoundHarness, seededRandom } = require('../test/helpers');

const GAMES = Number(process.argv[2]) || 1500;
const STEPS = process.argv[3] ? process.argv[3].split(',').map(Number) : null;

// P(acertar) por nível 1/2/3. Quatro opções: o chão de quem chuta é 0,25.
const PROFILES = {
  forte: [0.9, 0.74, 0.55],
  medio: [0.78, 0.58, 0.4],
  fraco: [0.64, 0.44, 0.3],
};
// s = { bag, table, asked (perguntas já respondidas neste assalto), nextIsLast, deciders, nextStep }
const STRATEGIES = {
  'sai à 1.ª': () => true,
  'sai à 2.ª': (s) => s.asked >= 2,
  'sai à 3.ª': (s) => s.asked >= 3,
  'sai à 4.ª': (s) => s.asked >= 4,
  'sai à 5.ª': (s) => s.asked >= 5,
  'nunca sai': () => false,
  // sai quando a seguinte é tudo ou nada, ou quando já tem um saco que dói perder
  prudente: (s) => s.nextIsLast || s.bag >= 60,
  // fica enquanto a pergunta seguinte valer pelo menos metade do que arrisca
  contas: (s) => s.nextIsLast || s.nextStep < (s.bag + s.table / Math.max(1, s.deciders)) * 0.5,
  // aproveita a mesa: sai quando ela já vale mais do que o saco
  'mesa gorda': (s) => s.nextIsLast || s.asked >= 4 || (s.table > 0 && s.table >= s.bag),
};
// de que é feito o lobby: a maioria joga pelo meio, há sempre um ganancioso e um medroso
const LOBBY = ['sai à 2.ª', 'sai à 3.ª', 'sai à 3.ª', 'sai à 4.ª', 'prudente', 'contas', 'mesa gorda', 'nunca sai', 'sai à 1.ª'];
const LOBBY_PROFILES = ['forte', 'medio', 'medio', 'fraco'];

const bankById = new Map(banks.choice.map((q) => [q.id, q]));
const pickOf = (list, random) => list[Math.floor(random() * list.length)];

// Um jogo: devolve { points: [por equipa], questions: [perguntas por assalto] }.
function play(teamCount, cast, seed) {
  const random = seededRandom(seed);
  const h = createRoundHarness(CofreRound, 'cofre', { teams: teamCount, seed, configOverrides: STEPS ? { stepValues: STEPS } : {} });
  const { round } = h;
  const roleOf = Object.fromEntries(h.teamIds.map((id, i) => [id, cast[i]]));
  const questions = [];
  const fire = () => h.timers.fire(h.timers.nextKey('round:'));
  round.onStart();
  round.onAdminNext();
  let guard = 0;
  while (!round.isFinished() && guard++ < 500) {
    const data = round.phaseData;
    if (round.phase === Phase.QUESTION) {
      questions[data.heist - 1] = data.questionInHeist;
      const q = bankById.get(data.question.id);
      for (const id of data.inside) {
        const right = random() < PROFILES[roleOf[id].profile][difficultyOf(q) - 1];
        round.onAnswer(id, right ? q.correct : (q.correct + 1) % 4);
      }
    } else if (round.phase === Phase.DECISION && !data.done) {
      for (const id of data.inside) {
        const state = { bag: data.bags[id], table: data.table, asked: data.questionInHeist, nextIsLast: data.nextIsLast, deciders: data.inside.length, nextStep: data.nextStepValue };
        round.onPick(id, { kind: 'leave', value: STRATEGIES[roleOf[id].strategy](state) });
      }
    }
    fire();
  }
  if (!round.isFinished()) throw new Error('a ronda não acabou');
  return { points: h.teamIds.map((id) => h.state.getTeam(id).score), questions };
}

const mean = (list) => list.reduce((a, b) => a + b, 0) / Math.max(1, list.length);
const quantile = (list, q) => [...list].sort((a, b) => a - b)[Math.min(list.length - 1, Math.floor(q * list.length))];
const pad = (value, n = 9) => String(value).padStart(n);
const TEAMS = [2, 3, 4, 5, 6, 7, 8];
const cfg = require('../src/config/gameConfig').rounds.find((r) => r.type === 'cofre');
console.log(`stepValues: ${(STEPS || cfg.stepValues).join(', ')} · ${GAMES} jogos por célula\n`);

// 1. a mesma equipa MÉDIA com cada estratégia, contra um lobby misto
console.log('1. Pontos na ronda de uma equipa MÉDIA, por estratégia (média)');
console.log(`${'estratégia'.padEnd(12)}${TEAMS.map((n) => pad(`${n} eq.`)).join('')}${pad('todas')}`);
let seed = 1;
for (const strategy of Object.keys(STRATEGIES)) {
  const row = [];
  const all = [];
  for (const n of TEAMS) {
    const scores = [];
    for (let g = 0; g < GAMES; g++) {
      const random = seededRandom(seed);
      const cast = [{ profile: 'medio', strategy }, ...Array.from({ length: n - 1 }, () => ({ profile: pickOf(LOBBY_PROFILES, random), strategy: pickOf(LOBBY, random) }))];
      scores.push(play(n, cast, seed++).points[0]);
    }
    row.push(mean(scores));
    all.push(...scores);
  }
  console.log(`${strategy.padEnd(12)}${row.map((v) => pad(v.toFixed(1))).join('')}${pad(mean(all).toFixed(1))}`);
}

// 2. lobby todo misto: o que ganha cada perfil, e a forma da distribuição
console.log('\n2. Lobby misto (perfil e estratégia sorteados): pontos na ronda por equipa');
console.log(`${'equipas'.padEnd(12)}${['forte', 'medio', 'fraco', 'todas', 'p10', 'p50', 'p90', 'p99', 'máx', 'perg/ass.'].map((v) => pad(v)).join('')}`);
for (const n of TEAMS) {
  const by = { forte: [], medio: [], fraco: [] };
  const all = [];
  const perHeist = [];
  for (let g = 0; g < GAMES; g++) {
    const random = seededRandom(seed);
    const cast = Array.from({ length: n }, () => ({ profile: pickOf(LOBBY_PROFILES, random), strategy: pickOf(LOBBY, random) }));
    const { points, questions } = play(n, cast, seed++);
    points.forEach((p, i) => by[cast[i].profile].push(p));
    all.push(...points);
    perHeist.push(...questions);
  }
  const cells = [mean(by.forte), mean(by.medio), mean(by.fraco), mean(all), quantile(all, 0.1), quantile(all, 0.5), quantile(all, 0.9), quantile(all, 0.99), Math.max(...all)];
  console.log(`${String(n).padEnd(12)}${cells.map((v) => pad(v.toFixed(0))).join('')}${pad(mean(perHeist).toFixed(2))}`);
}

// ── Resultados com os valores de gameConfig.js (node scripts/simCofre.js 800) ──
// stepValues: 20, 25, 30, 35, 45, 55, 65, 75 · 800 jogos por célula
//
// 1. Pontos na ronda de uma equipa MÉDIA, por estratégia (média)
// estratégia      2 eq.    3 eq.    4 eq.    5 eq.    6 eq.    7 eq.    8 eq.    todas
// sai à 1.ª        33.9     37.7     43.8     41.0     40.8     41.7     41.8     40.1
// sai à 2.ª        62.0     68.7     68.5     71.5     71.3     73.5     78.1     70.5
// sai à 3.ª        66.6     66.3     70.8     88.9     88.8     88.0     91.2     80.1
// sai à 4.ª        61.9     57.3     57.2     80.6     75.5     75.0     87.5     70.7
// sai à 5.ª        57.9     53.7     51.1     64.5     68.8     72.0     61.8     61.4
// nunca sai        56.6     51.3     51.1     59.7     62.0     51.2     54.7     55.2
// prudente         57.8     71.1     73.8     87.4     91.1     88.2     94.8     80.6
// contas           65.1     74.9     77.3     89.3     90.2     90.5     93.7     83.0
// mesa gorda       67.0     68.8     78.6     88.3     88.8     87.4     92.6     81.7
//
// 2. Lobby misto (perfil e estratégia sorteados): pontos na ronda por equipa
// equipas         forte    medio    fraco    todas      p10      p50      p90      p99      máxperg/ass.
// 2                  96       63       29       63        0       45      140      240      305     2.23
// 3                 109       69       29       68        0       45      165      265      440     2.70
// 4                 111       74       31       72        0       45      182      297      450     3.05
// 5                 127       81       37       81        0       75      191      320      520     3.41
// 6                 129       82       37       83        0       75      195      320      730     3.58
// 7                 132       82       40       83        0       75      195      320      790     3.72
// 8                 125       80       40       82        0       75      188      323      882     3.77
//
// Leitura: sair logo à 1.ª (~40) rende metade de sair a meio (~70-80); nunca sair (~55)
// fica abaixo de quem sai à 2.ª-4.ª. Valores postos de lado: 15,20,25,30,40,50,60,70 (equipa
// típica ~52-67, curto) e 25,30,35,40,50,60,70,80 (típica ~100, fortes ~155, a mais).
