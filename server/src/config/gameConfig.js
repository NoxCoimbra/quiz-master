// Configuração das rondas, na ordem de jogo sugerida (`disabled: true` = fora de jogo).
// Tudo o que é afinável vive aqui — as classes das rondas não têm números mágicos.
// `rules` = como se joga · `pointsInfo` = como se ganham/perdem pontos (mostrado ao anfitrião).

const wheelPrompts = require('./wheelPrompts');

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
      type: 'cofre',
      name: 'O Cofre',
      tagline: 'Enche o saco e sai do cofre antes de errares',
      rules: [
        'São 2 assaltos: todas as equipas começam dentro do cofre, de saco vazio',
        'Cada resposta certa enche o saco e cada pergunta vale mais do que a anterior · errar ou não responder: estás fora do assalto e o saco fica na MESA',
        'Depois de cada pergunta decides em segredo: SAIR (o saco passa para os teus pontos) ou FICAR (arrisca-o na pergunta seguinte)',
        'Quem sai leva também a mesa, repartida por quem sair ao mesmo tempo',
        'A última pergunta do assalto é tudo ou nada · quem ficar sozinho lá dentro só tem mais uma',
      ],
      pointsInfo: [
        'Cada certa junta ao saco, por esta ordem: 20, 25, 30, 35, 45, 55, 65 e 75 · as perguntas começam fáceis e vão ficando difíceis',
        'Só conta o saco de quem SAI: saco + a sua parte da mesa · ser apanhado não tira pontos, só o saco',
        'A mesa que sobrar do 1.º assalto começa na mesa do 2.º · a do 2.º perde-se',
      ],
      heists: 2,
      // Limite de perguntas de um assalto = base + ceil(equipas / teamsPerExtra):
      // 2 equipas → 5, 3-4 → 6, 5-6 → 7, 7-8 → 8 (rounds/cofre/rules.js: maxQuestionsFor).
      maxQuestions: { base: 4, teamsPerExtra: 2 },
      // O que cada certa junta ao saco, por pergunta do assalto. Afinado por simulação
      // (scripts/simCofre.js, com a ronda verdadeira): ver os resultados no fim desse ficheiro.
      stepValues: [20, 25, 30, 35, 45, 55, 65, 75],
      timeLimit: 15, // não encolhe ao longo do assalto: a tensão vem da dificuldade
      decisionSec: 10, // sair ou ficar; sem resposta a tempo = sair
      excludeMediaTypes: ['audio', 'video'], // os clips são compridos demais para este ritmo
      // tempos das animações da TV (client/src/display3d/rounds/cofre/layout.js)
      revealMs: 5500, // certo/errado: o saco cresce, quem errou é apanhado
      decisionRevealMs: 6000, // as portas abrem todas juntas: quem sai corre com o saco
      heistEndMs: 9000, // idem + o fecho do assalto (o que fica na mesa)
    },
    {
      type: 'wheel',
      // DESLIGADA (fora do catálogo, das listas e dos seletores) até ser refeita.
      // O código, os testes e as falas continuam cá: apagar esta linha volta a pô-la em jogo.
      disabled: true,
      name: 'Roleta da Sorte',
      tagline: 'Gira a roleta e deixa o caos decidir',
      rules: [
        'Uma equipa sorteada gira a roleta e sai um DESAFIO — nunca o mesmo duas vezes',
        'Fatias ROXAS: o desafio é de quem girou · AMARELAS: jogam todas as equipas',
        'As regras de cada desafio aparecem na TV assim que a roleta pára',
      ],
      pointsInfo: [
        'AMARELAS — Relâmpago e Às cegas: certa +20 · Palavra a palavra: a primeira certa +30, as outras +10 · Dedos em brasa: 30/20/10 para quem der mais toques (o último não ganha) · Cabeças iguais: +20 para quem estiver com a maioria',
        'ROXAS — Duelo: o primeiro a acertar rouba 20 ao outro, e quem apostou nele ganha 10 · Cadeira quente: certa +30, falhar dá 10 a cada adversário · Dedo apontado: +20 para a vítima se acertar, +20 para quem apontou se ela falhar',
        'ROXAS — Desafio em palco: +30 se a sala aprovar, e +5 para cada 👍 (empate aprova) · Troca para cima: certas +10, e se quem girou acertar troca de pontos com uma equipa ACIMA (líder: +10 extra)',
      ],
      spins: 4,
      timeLimit: 20,
      baseline: 10, // o que vale uma certa quando o desafio não diz outra coisa
      spinTriggerTimeoutSec: 12, // se a equipa sorteada não girar, a roleta gira sozinha
      effectRevealSec: 11, // tempo a mostrar na TV o que saiu + as regras, antes do desafio
      dares: wheelPrompts.pt.dares,
      minds: wheelPrompts.pt.minds,
      // O que cada fatia FAZ está em src/rounds/wheel/challenges.js.
      // color: 'amarelo' = jogam todas as equipas · 'roxo' = o desafio é de quem girou
      // desc: UMA frase, mostrada em GRANDE na TV quando a roleta pára
      // minTeams: a fatia só sai com pelo menos estas equipas ligadas
      effects: [
        { id: 'duel', label: 'Duelo', color: 'roxo', weight: 2, minTeams: 2, amount: 20, betAmount: 10, pickSec: 12, betSec: 10, timeLimit: 20,
          desc: 'Quem girou escolhe um rival: o primeiro dos dois a acertar ROUBA 20 pontos ao outro.' },
        { id: 'taps', label: 'Dedos em brasa', color: 'amarelo', weight: 2, readySec: 4, tapSec: 8, graceMs: 700, prizes: [30, 20, 10],
          desc: 'Carreguem no botão do telemóvel o mais depressa que conseguirem durante 8 SEGUNDOS.' },
        { id: 'hotSeat', label: 'Cadeira quente', color: 'roxo', weight: 2, minTeams: 2, amount: 30, othersAmount: 10, voteSec: 12, timeLimit: 20,
          desc: 'A sala escolhe o tema e quem girou responde SOZINHO: 30 pontos se acertar, 10 para cada adversário se falhar.' },
        { id: 'words', label: 'Palavra a palavra', color: 'amarelo', weight: 2, amount: 30, everyMs: 600, minWords: 8, maxWords: 22, thinkSec: 9,
          desc: 'A pergunta aparece PALAVRA A PALAVRA: a primeira equipa a acertar leva 30, mas só há uma tentativa.' },
        { id: 'dare', label: 'Desafio em palco', color: 'roxo', weight: 2, minTeams: 2, amount: 30, voterAmount: 5, doSec: 30, voteSec: 12,
          desc: 'Uma pessoa da equipa que girou faz o desafio da TV: se a sala APROVAR, são 30 pontos.' },
        { id: 'peek', label: 'Às cegas', color: 'amarelo', weight: 2, amount: 20, everyMs: 2200, timeLimit: 24,
          desc: 'A TV mostra UMA resposta de cada vez e o telemóvel só tem as cores: decorem onde está a certa.' },
        { id: 'finger', label: 'Dedo apontado', color: 'roxo', weight: 2, minTeams: 2, amount: 20, pickSec: 15, timeLimit: 15,
          desc: 'Quem girou lê a pergunta e aponta QUEM responde: 20 pontos para a vítima se acertar, para quem apontou se ela falhar.' },
        { id: 'mind', label: 'Cabeças iguais', color: 'amarelo', weight: 2, minTeams: 2, amount: 20, voteSec: 15,
          desc: 'Não há resposta certa: ganha 20 quem escolher O MESMO que a maioria.' },
        { id: 'swapRandom', label: 'Troca para cima', color: 'roxo', weight: 1,
          desc: 'Se quem girou acertar, TROCA a pontuação com uma equipa acima na tabela.' },
        { id: 'lightning', label: 'Relâmpago', color: 'amarelo', weight: 1, timeLimit: 5, amount: 20,
          desc: 'Só 5 SEGUNDOS para responder! Quem acertar leva 20 pontos.' },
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
      tagline: 'O mais perto possível do número certo — sem passar!',
      rules: [
        'A resposta é um NÚMERO: escolhe o teu no telemóvel',
        'Ganha quem ficar MAIS PERTO do número certo',
        'Se PASSARES do número certo, cais!',
      ],
      pointsInfo: [
        'Mais perto sem passar: +40 · 2.º: +25 · 3.º: +10',
        'Acertar em cheio: +20 extra',
        'Cair (passar do número certo) ou não saltar: 0',
      ],
      questionCount: 5,
      timeLimit: 30,
      points: [40, 25, 10],
      exactBonus: 20,
      revealMs: 9000, // duração da animação na TV: saltam → a ponte parte → resultado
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
      type: 'mentiraColetiva',
      name: 'A Mentira Coletiva',
      tagline: 'Inventa uma resposta falsa e engana os outros',
      rules: [
        'Aparece uma pergunta difícil: cada equipa escreve no telemóvel uma resposta FALSA mas credível',
        'As respostas de todos aparecem na TV, baralhadas com a verdadeira',
        'Vota na que achas verdadeira — nunca na tua',
        'Se escreveres a resposta certa sem querer, tens de inventar outra',
      ],
      pointsInfo: [
        'Votar na resposta verdadeira: 20 pontos',
        'Por CADA equipa que votar na tua mentira: +10',
        'Duas equipas com a mesma mentira: aparece uma vez e ganham as duas',
      ],
      questionCount: 5,
      writeSec: 30,
      voteSec: 25,
      maxLength: 40,
      minOptions: 4, // com menos mentiras do que isto, entram iscos da pergunta
      pointsPerCorrect: 20,
      pointsPerFooled: 10,
      // encenação na TV: uma opção de cada vez, a verdade no fim, e só depois os pontos
      revealLeadMs: 900,
      revealStepMs: 2600,
      revealMaxMs: 14000,
      revealTailMs: 900,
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
