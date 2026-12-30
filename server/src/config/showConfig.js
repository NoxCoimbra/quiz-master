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
    // placar e classificação: a TV encena-os (client/src/display3d/standings.js) e o
    // teste standings.test.js avisa se a encenação deixar de caber aqui
    scoreboard: 13000,
    intermission: { baseMs: 8600, perTeamMs: 600 },
    default: 8000, // qualquer outra fase sem prazo
  },
  // ── voz do apresentador ───────────────────────────────────────────────
  // O servidor não ouve a TV: o INTRO dura pelo menos as regras lidas em voz alta e o
  // placar as falas de fim de ronda. Duração em ms dos ficheiros de
  // client/public/media/sons/voz (as gravações humanas ganham às de tts/).
  // Se gravares falas mais compridas, sobe marginMs — o teste hostVoiceTiming avisa.
  // Em inglês não há voz (gameConfig.en.js põe isto a null).
  // `cofre` ainda não tem gravação: os dois tempos dele são estimativas pelo tamanho do
  // texto (~70 ms por caráter); o teste confere-os logo que os ficheiros existam.
  voice: {
    marginMs: 3000, // folga depois das regras: É ESTE o valor a mexer
    leadMs: 1500, // a TV só começa a falar passado isto (hostBrain.js)
    openingMs: 6900, // inicio-*: as boas-vindas, antes das regras da 1.ª ronda
    rulesMs: {
      batoteiro: 20300, bomb: 18800, cadeia: 21900, chaoCai: 22000, cofre: 24000, dart: 20900,
      fastFinger: 16500, finalCountdown: 22800, highStakes: 18700, interprete: 21400, oQueEIsto: 20800,
      ordering: 19000, pointThief: 23700, reflex: 18300, salto: 17400, theFloor: 23100,
      wheel: 16900,
    },
    outroMarginMs: 1000,
    outroLeadMs: 500,
    outroMs: {
      batoteiro: 6100, bomb: 7000, cadeia: 4400, chaoCai: 4800, cofre: 7500, dart: 5500,
      fastFinger: 4900, finalCountdown: 5800, highStakes: 5200, interprete: 4700, oQueEIsto: 6000,
      ordering: 4300, pointThief: 5300, reflex: 4000, salto: 5800, theFloor: 4900,
      wheel: 6900,
    },
    roundBestMs: 4500, // placar-ronda-*: quem mais faturou, com o nome, logo a seguir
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
    reflex: { scoreboard: 17000 }, // primeiro o quadro dos 20 pares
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
      rounds: ['fastFinger', 'chaoCai', 'salto', 'cofre', 'batoteiro', 'bomb', 'pointThief', 'finalCountdown'],
    },
    { id: 'marathon', name: 'Maratona', minutes: 60, rounds: 'all' },
  ],
};
