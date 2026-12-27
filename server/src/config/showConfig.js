// Modo espetáculo: o jogo corre sozinho, do primeiro INTRO ao vencedor.
// Aqui vive tudo o que é afinável: quanto tempo se fica em cada fase que, em modo
// manual, espera pelo anfitrião — e as listas de rondas (presets).
// As fases com prazo próprio (perguntas, escolhas, votos…) continuam em gameConfig.js.

module.exports = {
  // entre duas pausas/retomas da mesma equipa: apanha duplos toques e brincadeiras
  pauseCooldownMs: 3000,

  // ── tempos (ms) por fase em que ninguém tem nada a fazer ──────────────
  dwell: {
    // tempo de ler as regras em voz alta: base + por caráter, dentro dos limites
    intro: { baseMs: 5000, perCharMs: 50, minMs: 10000, maxMs: 24000 },
    reveal: 6500,
    vote: 10500, // Batoteiro: setas voto a voto + holofote (até ~6 s com 8 equipas) + ler
    stealPick: 5500, // Ladrão: roubo consumado
    scoreboard: 8000,
    intermission: 10000, // classificação geral entre rondas
    default: 8000, // qualquer outra fase sem prazo
  },
  // reveals que trazem revealMs (a TV anima esse tempo): nunca menos do que isso + isto
  revealBeatMs: 3000,

  // exceções por ronda (ver as animações em client/src/display3d/rounds/*/layout.js)
  rounds: {
    ordering: { reveal: 10000 }, // as caixas acabam de chegar aos 6,2 s
    oQueEIsto: { reveal: 7000 },
    highStakes: { reveal: 7500 }, // resposta + as apostas de todos
    interprete: { reveal: 8500 }, // a sala confere as palavras proibidas
    cadeia: { reveal: 10000 }, // ler a lista inteira
    theFloor: { reveal: 8500 }, // as casas viram uma a uma
    bomb: { reveal: 7000 },
    wheel: { reveal: 7500 }, // moedas + efeito da roleta
    reflex: { scoreboard: 14000 }, // recap dos 20 pares
  },

  // ── redes de segurança ────────────────────────────────────────────────
  watchdogMs: 2000, // de quanto em quanto tempo se procura uma fase parada sem timer
  stuckMs: 120000, // a mesma fase há este tempo todo, mesmo com timers: empurra-se

  // ── listas de rondas ──────────────────────────────────────────────────
  // Acabam sempre na Contagem Final. rounds: 'all' = o catálogo inteiro, pela ordem dele.
  presets: [
    {
      id: 'quick',
      name: 'Rápido',
      minutes: 15,
      rounds: ['fastFinger', 'chaoCai', 'highStakes', 'reflex', 'finalCountdown'],
    },
    {
      id: 'normal',
      name: 'Normal',
      minutes: 30,
      rounds: ['fastFinger', 'chaoCai', 'salto', 'wheel', 'batoteiro', 'bomb', 'pointThief', 'finalCountdown'],
    },
    { id: 'marathon', name: 'Maratona', minutes: 65, rounds: 'all' },
  ],
};
