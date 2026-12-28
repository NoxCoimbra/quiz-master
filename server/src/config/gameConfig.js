// Configuração das 12 rondas, na ordem de jogo sugerida.
// Tudo o que é afinável vive aqui — as classes das rondas não têm números mágicos.
// `rules` = como se joga · `pointsInfo` = como se ganham/perdem pontos (mostrado ao anfitrião).

module.exports = {
  maxTeams: 8,
  pickTimeoutSec: 12, // tempo para escolher categoria/vítima/passe antes do auto-pick
  show: require('./showConfig'), // modo espetáculo: tempos entre fases e listas de rondas
  feedbackSec: 4, // tempo de exibição do REVEAL antes do admin poder avançar confortavelmente

  rounds: [
    {
      type: 'fastFinger',
      name: 'O Dedo Mais Rápido',
      tagline: 'Quanto mais rápido respondes, mais pontos ganhas',
      rules: [
        'Todas as equipas respondem a cada pergunta',
        'Quem escolhe a categoria é sorteado (os últimos têm mais sorte)',
        'Responder depressa vale mais — o ranking de velocidade aparece na TV',
      ],
      pointsInfo: [
        'Certa: 10 pontos de base + bónus de velocidade até 25 (máx. 35 por pergunta)',
        'Quem responde no primeiro instante leva 35; a esgotar o tempo leva só 10',
        'Errada ou sem resposta: 0 · Máximo da ronda: 6 × 35 = 210',
      ],
      // Reequilíbrio (2026): tinha teto de 400 contra 180-240 das outras rondas.
      // Agora 6 perguntas com teto de 35 → 210, alinhado com a Memória. A divisão
      // 10 base + 25 de velocidade é intencional: nesta ronda a rapidez É o jogo,
      // ao contrário das outras onde acertar já vale o grosso dos pontos.
      blocks: 2,
      questionsPerBlock: 3,
      timeLimit: 15,
      basePoints: 10,
      speedBonus: 25,
    },
    {
      type: 'ordering',
      name: 'Ordena Lá Isso',
      tagline: 'Toca nas 4 opções pela ordem certa',
      rules: [
        'Toca nas opções pela ordem pedida — podes corrigir antes do 4.º toque',
        'Ao 4.º toque a resposta é submetida automaticamente',
      ],
      pointsInfo: [
        'Cada posição certa: 10 pontos (as 4 certas = 40)',
        'Ordem perfeita: bónus de velocidade até 20',
        'Máximo da ronda: 3 × 60 = 180',
      ],
      questionCount: 3,
      timeLimit: 40,
      basePoints: 40,
      maxTimeBonus: 20,
    },
    {
      type: 'chaoCai',
      name: 'O Chão Cai',
      tagline: 'Verdadeiro ou falso — quem escolhe o lado errado vai ao fundo',
      rules: [
        'Verdadeiro ou falso: cada equipa escolhe o seu lado no telemóvel',
        'O chão do lado ERRADO cai — e quem não responder cai também',
        'Quem cai fica de fora até à onda seguinte; depois voltam todos',
        'A onda acaba quando só resta uma equipa de pé (ou ao fim de 6 perguntas)',
      ],
      pointsInfo: [
        'Cada pergunta que aguentas de pé: +10',
        'Ficar sozinho de pé: +30 · se a onda acabar com várias equipas de pé: +15 cada',
        'Cair não tira pontos · são 3 ondas',
      ],
      waves: 3,
      maxQuestionsPerWave: 6,
      timeLimit: 8,
      surviveQuestionPoints: 10,
      waveWinPoints: 30,
      waveSharePoints: 15,
      interQuestionMs: 5000, // tempo para a TV mostrar a corrida + a queda
      waveEndMs: 7500, // idem + festejo de quem ganhou a onda
    },
    {
      type: 'oQueEIsto',
      name: 'O Que É Isto?',
      tagline: 'A imagem começa colada ao nariz — carrega quando souberes o que é',
      rules: [
        'A TV mostra uma imagem em grande plano extremo; a câmara vai recuando devagar',
        'Carrega no botão VERMELHO quando souberes — a imagem pára e respondes sozinho',
        'Quanto mais cedo carregares, mais vale a resposta',
        'Errar custa pontos, bloqueia-te nessa imagem e a câmara continua a recuar',
      ],
      pointsInfo: [
        'Certa: de 50 pontos (logo no início) até 15 (imagem toda à vista)',
        'Errada ou sem resposta depois de carregar: −10',
        'Ninguém carrega: ninguém pontua · nunca se fica abaixo de 0',
      ],
      questionCount: 6,
      revealSec: 22, // duração do recuo da câmara (sem contar as pausas de quem buzza)
      answerTimeoutSec: 8,
      maxPoints: 50,
      minPoints: 15,
      wrongPenalty: 10,
      startZoom: 9, // ampliação inicial da imagem
      imageLedRatio: 0.8, // só temas em que a imagem É a pergunta (>=80% com imagem)
    },
    {
      type: 'wheel',
      name: 'Roleta da Sorte',
      tagline: 'Gira a roleta e deixa o caos decidir',
      rules: [
        'Uma equipa sorteada gira a roleta de efeitos',
        'Fatias ROXAS: o efeito é só para quem girou · AMARELAS: vale para todas as equipas',
        'Depois vem uma pergunta — quem acertar ganha SEMPRE os pontos base (10)',
      ],
      pointsInfo: [
        'Base (todos os giros): certa +10, para qualquer equipa',
        'AMARELOS — Pontos a dobrar e Relâmpago (só 5 s): certas valem 20 · Chuva: certas valem 15, errar não castiga · Acerta ou perde: certos +10, errados −10 · Oferta ao último: +25 garantidos',
        'ROXOS — Rouba ao líder: quem girou saca 20 se acertar · Troca para cima: troca de pontos com uma equipa ACIMA (líder: +10 extra) · Escolhe o tema e Duas chances: +10 extra se acertar · Imposto: cada equipa paga 10 a quem girou',
      ],
      spins: 4,
      timeLimit: 20,
      baseline: 10, // pontos base por certa, em todos os giros
      spinTriggerTimeoutSec: 12, // se a equipa sorteada não girar, a roleta gira sozinha
      effectRevealSec: 12, // tempo a mostrar na TV o que saiu + as regras, antes da pergunta
      effects: [
        // color: 'amarelo' = aplica a todas as equipas · 'roxo' = só a quem girou
        // desc: explicação mostrada em GRANDE na TV quando a roleta pára (o anfitrião lê)
        { id: 'x2', label: 'Pontos a dobrar', color: 'amarelo', weight: 2,
          desc: 'Quem acertar leva o DOBRO dos pontos (20 em vez de 10).' },
        { id: 'stealFromLeader', label: 'Rouba ao líder', color: 'roxo', amount: 20, weight: 1,
          desc: 'Se quem girou acertar, ROUBA 20 pontos à equipa que está em 1.º lugar.' },
        { id: 'lightning', label: 'Relâmpago', color: 'amarelo', timeLimit: 5, weight: 1,
          desc: 'Só 5 SEGUNDOS para responder! Quem acertar leva o dobro (20).' },
        { id: 'swapRandom', label: 'Troca para cima', color: 'roxo', weight: 1,
          desc: 'Se quem girou acertar, TROCA a pontuação com uma equipa acima na tabela.' },
        { id: 'rain', label: 'Chuva de pontos', color: 'amarelo', amount: 15, weight: 1,
          desc: 'Quem acertar leva 15 pontos — e errar NÃO custa nada.' },
        { id: 'chooseCategory', label: 'Escolhe o tema', color: 'roxo', bonus: 10, weight: 1,
          desc: 'Quem girou escolhe o tema da pergunta — e ganha +10 extra se acertar.' },
        { id: 'allLoseUnlessCorrect', label: 'Acerta ou perde', color: 'amarelo', amount: 10, weight: 1,
          desc: 'Todos respondem: certos ganham 10, ERRADOS perdem 10.' },
        { id: 'secondChance', label: 'Duas chances', color: 'roxo', bonus: 10, weight: 1,
          desc: 'A 1.ª resposta errada de quem girou é perdoada. +10 extra se acertar.' },
        { id: 'giftToLast', label: 'Oferta ao último', color: 'amarelo', amount: 25, weight: 1,
          desc: 'A equipa em ÚLTIMO recebe +25 pontos, aconteça o que acontecer.' },
        { id: 'tax', label: 'Imposto', color: 'roxo', amount: 10, weight: 1,
          desc: 'Se quem girou acertar, cada uma das outras equipas paga-lhe 10 pontos.' },
      ],
    },
    {
      type: 'highStakes',
      name: 'Apostas Altas',
      tagline: 'Vês a categoria, apostas às escuras',
      rules: [
        'A categoria é revelada ANTES da pergunta',
        'Cada equipa aposta em segredo no telemóvel',
        'Quem não apostar entra com a aposta mínima (10)',
      ],
      pointsInfo: [
        'Apostas possíveis: 10, 25, 50 ou 100',
        'Certa: ganha a aposta · Errada ou sem resposta: perde a aposta',
        'Nunca se fica abaixo de 0',
      ],
      questionCount: 4,
      stakes: [10, 25, 50, 100],
      betTimeoutSec: 12,
      timeLimit: 20,
    },
    {
      type: 'salto',
      name: 'O Salto',
      tagline: 'Aproxima-te do número certo — mas sem passar',
      rules: [
        'A resposta é um NÚMERO: escolhe o teu palpite no telemóvel',
        'O palpite é o comprimento do teu salto — a plataforma acaba exatamente na resposta certa',
        'Ganha quem ficar MAIS PERTO sem passar; quem passar cai no abismo',
        'Na pergunta seguinte voltam todos a saltar',
      ],
      pointsInfo: [
        'Mais perto sem passar: +40 · 2.º: +25 · 3.º: +10',
        'Acertar em cheio: +20 extra',
        'Cair (passar da resposta) ou não saltar: 0',
      ],
      questionCount: 5,
      timeLimit: 30,
      points: [40, 25, 10],
      exactBonus: 20,
      revealMs: 16000, // duração da animação salto → nevoeiro → queda na TV
    },
    {
      type: 'dart',
      name: 'Lança o Dardo',
      tagline: 'Acerta primeiro, aponta o dardo e elimina quem quiseres',
      rules: [
        'Todas as equipas têm 2 vidas — é preciso ser atingido duas vezes',
        'O primeiro a acertar na pergunta ganha o dardo',
        'O alvo salta de equipa em equipa na TV — incluindo a TUA: carrega no VERMELHO no momento certo, um clique mal dado acerta em ti',
        'A ronda acaba às 10 perguntas ou quando só restar uma equipa',
      ],
      pointsInfo: [
        'Não há pontos por pergunta — o prémio é o dardo',
        'Sobreviver até ao fim: 2 vidas = +60 · 1 vida = +30',
        'Eliminados perdem: 1.º −40, 2.º −30, 3.º −20, 4.º −10, depois 0',
        'Nunca se fica abaixo de 0',
      ],
      questionCount: 10,
      timeLimit: 15,
      lives: 2,
      dartHopMs: 500, // velocidade do alvo a saltar entre equipas
      dartTimeoutSec: 10, // se o atirador não lançar, o dardo perde-se
      survivePoints: 60,
      elimPenaltyStart: 40,
      elimPenaltyStep: 10,
    },
    {
      type: 'batoteiro',
      name: 'O Batoteiro',
      tagline: 'Alguém recebeu a resposta no telemóvel. Apanha-o.',
      rules: [
        'Em cada pergunta, UMA equipa sorteada recebe a resposta certa no telemóvel — às escondidas',
        'Todos respondem normalmente; depois vota-se: quem foi o batoteiro?',
        'Para o batoteiro, acertar vale uma miséria — escapar à votação é que paga',
        'Errar DE PROPÓSITO para parecer inocente é permitido (e às vezes é a jogada certa)',
      ],
      pointsInfo: [
        'Resposta certa: 20 pontos · o batoteiro só ganha 10 (teve a resposta de borla)',
        'Votar no batoteiro certo: +25',
        'Batoteiro: +25 por CADA equipa que votou ao lado — acertando ou falhando de propósito',
      ],
      questionCount: 5,
      pointsPerCorrect: 20,
      batoteiroCorrectPoints: 10,
      catchPoints: 25,
      escapePointsPerMiss: 25,
      timeLimit: 20,
      voteTimeoutSec: 20,
    },
    {
      type: 'interprete',
      name: 'Palavras Proibidas',
      tagline: 'Descreve o famoso — sem dizer as palavras proibidas',
      rules: [
        'Uma equipa sorteada recebe no telemóvel um FAMOSO ou PERSONAGEM + as palavras proibidas',
        'Descreve EM VOZ ALTA para a sala — sem dizer o nome nem nenhuma proibida!',
        'As outras equipas escolhem entre 6 candidatos parecidos',
        'Por omissão cada equipa descreve UMA vez — o anfitrião pode escolher outro número de perguntas',
        'Palavra proibida dita = a sala grita e a vergonha é eterna (a app não ouve)',
      ],
      pointsInfo: [
        'Acertar: 20 pontos + bónus de velocidade até 15 (máx. 35)',
        'O descritor ganha 10 por CADA equipa certa + metade do bónus de velocidade dela',
      ],
      // o nº de perguntas é dinâmico: = nº de equipas (cada uma descreve 1 vez)
      questionCount: 8, // usado só na validação de oferta (tem de cobrir maxTeams)
      timeLimit: 30,
      answererPoints: 20, // alinhado com as outras rondas de "certa" (~20)
      speedBonus: 15, // responder já = +15; a esgotar o tempo = +0
      describerPointsPerCorrect: 10,
    },
    {
      type: 'cadeia',
      name: 'A Cadeia',
      tagline: 'A lista está na TV — mas tem intrusos',
      rules: [
        'Uma lista na TV: itens verdadeiros misturados com INTRUSOS',
        'À vez, cada equipa escolhe um item que ainda ninguém escolheu',
        'Item certo: pontos e continuas · intruso ou tempo esgotado: estás fora desta lista',
        'Na tua vez podes FECHAR a lista: se já não houver certas, pagam-te como mais um acerto — se houver, pagas caro: −10 fixos e −10 por cada certa em falta',
      ],
      pointsInfo: [
        'Item certo: +10 · fechar a lista no momento certo: +10',
        'Fechar cedo demais: −10 fixos − 10 por cada certa que ainda faltava',
        'Sobreviver ao fecho da lista: +30 · ser eliminado não desconta',
      ],
      listCount: 3,
      turnSec: 12,
      pointsPerPick: 10,
      survivorPoints: 30,
      stopPenaltyBase: 10,
      stopPenaltyPerMissing: 10,
    },
    {
      type: 'theFloor',
      name: 'O Território',
      tagline: 'Cada equipa tem o seu território e o seu tema — conquista os vizinhos em duelo',
      rules: [
        'O chão está dividido em territórios: cada equipa tem o seu, com um TEMA atribuído',
        'A equipa sorteada desafia um vizinho — o duelo joga-se no tema do DESAFIADO',
        'Cada um tem o seu relógio, que só corre na sua vez: acerta e a vez passa; erra e perdes 3 segundos',
        'O primeiro relógio a chegar a zero perde o território TODO para o adversário',
        'Quem não está no duelo aposta em quem ganha · joga-se até 6 duelos (menos com poucas equipas)',
      ],
      pointsInfo: [
        'No fim: +10 por cada casa do teu território',
        'Maior território: +30 de bónus',
        'Apostar certo no vencedor de um duelo: +10',
      ],
      gridCols: 4,
      gridRows: 4,
      maxDuels: 6,
      clockSec: 25,
      wrongPenaltySec: 3,
      challengeTimeoutSec: 15, // se o desafiador não escolher, desafia um vizinho ao acaso
      matchupSec: 8, // "X desafia Y" na TV + janela de apostas
      resultSec: 6,
      tilePoints: 10,
      biggestBonus: 30,
      betPoints: 10,
      minCategoryItems: 12, // um tema precisa de pares suficientes para um duelo inteiro
    },
    {
      type: 'bomb',
      name: 'A Bomba',
      tagline: 'Responde certo para passar a bomba — não fiques com ela na mão',
      rules: [
        'Uma equipa começa com a bomba (rastilho escondido!)',
        'Acerta na pergunta e a bomba salta SOZINHA para outra equipa',
        'Errar ou demorar deixa-te com ela na mão',
        'Quem já teve a bomba mais vezes tem menos hipóteses de a receber',
      ],
      pointsInfo: [
        'Só há castigo: explodir com a bomba na mão = −40',
        'Passar a bomba não dá pontos — só alívio',
        'Nunca se fica abaixo de 0',
      ],
      bombs: 3,
      fuseMinMs: 45000, // rastilho ~45-55s → ~5-6 perguntas por bomba (10s cada)
      fuseMaxMs: 55000,
      questionTimeLimit: 10,
      passRevealMs: 1800, // a TV mostra o passe (balanço, voo, apanhar) antes da pergunta seguinte
      passCatchMs: 1100, // instante em que a bomba chega às mãos (PASS.CATCH em display3d/rounds/bomb/throw.js)
      explosionPenalty: 40,
      // um tema só é oferecido se tiver este nº de perguntas utilizáveis (texto
      // ou imagem; áudio/vídeo não contam) por usar — uma bomba consome 5-9
      // perguntas e o tema não pode esgotar a meio
      categoryMinSupply: 8,
    },
    {
      type: 'reflex',
      name: 'Reflexo',
      tagline: 'Combina? Esmaga o botão vermelho!',
      rules: [
        'Vão aparecer pares no ecrã (ex: capital + país)',
        'Se COMBINAREM, o primeiro a carregar no vermelho ganha',
        'Carregar num par errado custa pontos — controlem os dedos',
        'No fim, a TV mostra a lista de todos os pares e quais combinavam',
      ],
      pointsInfo: [
        'Par combina + primeiro no vermelho: +15',
        'Carregar num par que NÃO combina: −10',
        'Não carregar: 0',
      ],
      flashes: 20,
      flashIntervalMs: 3000,
      matchRatio: 0.4,
      winPoints: 15,
      penaltyPoints: 10,
    },
    {
      type: 'pointThief',
      name: 'O Ladrão de Pontos',
      tagline: 'Carrega primeiro, acerta e rouba pontos a quem quiseres',
      rules: [
        'Carrega no botão VERMELHO para responder — o primeiro responde sozinho (8 segundos)',
        'Se acertar, escolhe uma vítima no telemóvel e rouba-lhe pontos',
        'Se errar ou deixar passar o tempo, perde pontos e a vez passa ao seguinte da fila',
        'DOIS temas: 3 perguntas cada, escolhidos por equipas diferentes',
      ],
      pointsInfo: [
        'Certa: +15 e rouba 25 pontos à vítima (se não escolher a tempo, rouba ao líder)',
        'Errada ou tempo esgotado: −10',
        'Ninguém fica abaixo de 0',
      ],
      // 2 blocos em vez de um tema único (2026): com 6 perguntas todas do mesmo
      // tema, quem escolhia levava a ronda inteira à boleia — e nesta ronda o
      // tema não vale só pontos, vale o direito de ROUBAR. Dividir em 3+3, com
      // escolhedores diferentes, reparte a vantagem por duas equipas.
      blocks: 2,
      questionsPerBlock: 3,
      timeLimit: 20, // janela para carregar no botão
      answerTimeoutSec: 8,
      correctPoints: 15,
      wrongPenalty: 10,
      stealPoints: 25,
      stealTimeoutSec: 15,
      autoStealOnTimeout: 'leader', // 'leader' | 'none'
    },
    {
      type: 'finalCountdown',
      name: 'A Contagem Final',
      tagline: 'Os teus pontos estão a escoar — sobrevive até ao fim',
      rules: [
        'A pontuação REAL de cada equipa desce sem parar',
        'As perguntas seguem-se automaticamente — respondam sempre',
        'Chegar a 0 é eliminação definitiva',
        'É a última ronda: ganha o jogo quem sobreviver',
      ],
      pointsInfo: [
        'A pontuação começa a descer devagar (1/s) e acelera de pergunta para pergunta',
        'Certa: +35 · Errada: −15 · Não responder: só o dreno',
        'Ninguém começa com menos de 150',
        'A última equipa viva ganha o JOGO e fica com o que restar',
      ],
      // Ritmo (ago 2026, afinado por simulação): dreno contínuo mas CONGELA para quem
      // já respondeu — castiga a hesitação. Rampa linear suave + termo quadrático:
      // taxa(q) = 1 + 0.1·q + 0.003·q². Primeira eliminação ~min 4, equipas médias
      // ~min 7, fortes aguentam 8+ e a ronda fecha aos ~10-12 min mesmo num duelo de
      // fortes (o quadrático corrói qualquer banco de pontos). Ver sim em pacing.js.
      drainPerSecond: 1,
      drainRampPerQuestion: 0.1,
      drainRampAccel: 0.003, // termo quadrático: garante desfecho sem matar cedo
      drainTickMs: 1000,
      correctPoints: 35,
      wrongPenalty: 15,
      timeLimit: 10,
      interQuestionMs: 4000, // o dreno congela no intervalo — respiração entre perguntas
      startFloor: 150, // ninguém começa a contagem com menos de 150 pontos
    },
  ],
};

// QUIZ_LANG=en → nomes, regras e pontuações em inglês (só texto, mesmos números).
const { LANG } = require('./lang');
if (LANG === 'en') require('./gameConfig.en').applyEnglish(module.exports);
