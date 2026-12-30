// Categoria: Momentos em Vídeo
// Como adicionar perguntas: ver perguntas/README.md
// MIGRADAS da Memória (ago 2026): estas perguntas usam vídeo/som/imagem mas testam CONHECIMENTO,
// não memória do que passou no ecrã — por isso vivem no banco choice e aparecem nas
// rondas normais (regra: pergunta com vídeo/imagem > pergunta de cultura geral seca).
// A Memória (perguntas/video/) fica só com recall verdadeiro: contar, decorar, notar.
//
// Afinação de dificuldade (ago 2026): nas cenas famosas demais, a pergunta roda para
// um detalhe menos conhecido (Zidane→árbitro, Beat It→solo, Whiplash→realizador);
// nas restantes o próprio reconhecimento da cena já é o desafio certo.
module.exports = {
  categoria: "Momentos em Vídeo",
  perguntas: [
    {
      // [alta] Toda a gente sabe que vem aí a cabeçada — a pergunta roda para o árbitro.
      // Horacio Elizondo, argentino, expulsou Zidane no 110'. França e Itália não podem
      // ser (o árbitro de uma final é sempre neutro) — quem perceber isso elimina logo duas.
      pergunta: "Final do Mundial 2006: a cabeçada que se segue vale o vermelho a Zidane. De que país era o árbitro que o expulsou?",
      dificuldade: 3,
      video: "zidane-2006.mp4",
      opcoes: ["Argentina *", "México", "Espanha", "Inglaterra"],
    },
    {
      // [alta] O clip corta ANTES do passe. Foi o Moutinho a servir o Éder. ATENÇÃO: o
      // relato do Nuno Matos no clip diz "o João Moutinho coloca a bola" — quem estiver
      // MESMO atento ao som apanha a resposta (Pedro validou: é recompensa de atenção).
      pergunta: "Final do Euro 2016: de quem vai ser a ASSISTÊNCIA para o golo desta jogada?",
      dificuldade: 2,
      video: "eder-golo.mp4",
      opcoes: ["João Moutinho *", "Renato Sanches", "Adrien Silva", "William Carvalho"],
    },
    {
      // [alta] Mundial de 1986, Argentina-Inglaterra, Cidade do México. Corta a meio da arrancada.
      pergunta: "Este é o arranque do 'Golo do Século' de Maradona. Em que estádio aconteceu?",
      dificuldade: 2,
      video: "golo-do-seculo.mp4",
      opcoes: ["Estádio Azteca *", "Maracanã", "Monumental", "Centenário"],
    },
    {
      // [alta] Dois passos: reconhecer Beat It sem som E saber que o solo é do Eddie Van
      // Halen (tocou de borla, sem créditos no single). Slash é a confusão clássica
      // (tocou em Black or White, quase uma década depois).
      pergunta: "Videoclipe SEM SOM: no estúdio, o solo de guitarra desta música do Michael Jackson foi tocado por um convidado lendário. Quem?",
      dificuldade: 3,
      video: "videoclipe-mudo.mp4",
      opcoes: ["Eddie Van Halen *", "Slash", "Prince", "Steve Vai"],
    },
    {
      // Oasis em Knebworth (agosto de 1996), o concerto lendário — Liam de camisa branca.
      pergunta: "Knebworth, 1996, 250 mil pessoas por noite: que banda está em palco?",
      dificuldade: 2,
      video: "banda-knebworth.mp4",
      opcoes: ["Oasis *", "Blur", "Pulp", "The Verve"],
    },
    {
      // [alta] Reconhecer Veneza é o passo fácil; o nome do canal principal é o detalhe.
      // Rialto é a ratoeira (é a ponte famosa SOBRE o Canal Grande, não o canal).
      pergunta: "Como se chama o canal principal que atravessa esta cidade?",
      dificuldade: 2,
      video: "cidade-misteriosa.mp4",
      opcoes: ["Canal Grande *", "Canal Rialto", "Canal de San Marco", "Canal Navigli"],
    },
    {
      // [alta] Primeiro reconhecer Budapeste e o Danúbio, depois saber os ribeirinhos:
      // o Danúbio banha 4 capitais (Viena, Bratislava, Budapeste, Belgrado). Praga fica
      // no Vltava — é a ratoeira para quem só decorou "capitais da Europa Central".
      pergunta: "Qual destas capitais NÃO é banhada pelo rio que atravessa esta cidade?",
      dificuldade: 3,
      video: "cidade-misteriosa-2.mp4",
      opcoes: ["Praga *", "Viena", "Bratislava", "Belgrado"],
    },
    {
      // [alta] Reconhecer Whiplash é o passo fácil; o realizador é o detalhe: Damien
      // Chazelle venceu o Óscar de Melhor Realizador com La La Land (o mais novo de
      // sempre a ganhá-lo). Aronofsky (Cisne Negro) é a ratoeira de obsessão artística.
      pergunta: "O realizador desta cena venceu depois o Óscar de Melhor Realizador com OUTRO filme sobre música. Quem é?",
      dificuldade: 3,
      video: "filme-ator.mp4",
      opcoes: ["Damien Chazelle *", "Darren Aronofsky", "Alejandro G. Iñárritu", "Bradley Cooper"],
    },
    {
      // La La Land (2016), cena da audição 'The Fools Who Dream'. Distratores: atrizes ruivas.
      pergunta: "Quem é esta atriz?",
      dificuldade: 2,
      video: "filme-atriz.mp4",
      opcoes: ["Emma Stone *", "Amy Adams", "Jessica Chastain", "Isla Fisher"],
    },
    {
      // 28/08/1963, Marcha sobre Washington, Lincoln Memorial. Memphis (assassinato) e Atlanta (nascimento) são as ratoeiras.
      pergunta: "'I Have a Dream', 1963: em que cidade foi proferido este discurso?",
      dificuldade: 2,
      video: "mlk-dream.mp4",
      opcoes: ["Washington, D.C. *", "Nova Iorque", "Memphis", "Atlanta"],
    },
    {
      // [alta] 25 de Abril: 'E Depois do Adeus' (Emissores Associados, 22h55 de dia 24)
      // foi a 1ª senha; a Grândola na Rádio Renascença (00h20) confirmou o avanço das
      // colunas. EAL é a ratoeira para quem confunde as duas senhas.
      pergunta: "Esta música foi a 2ª senha do 25 de Abril — a que confirmou o avanço. Em que rádio tocou?",
      dificuldade: 3,
      som: "grandola.mp3",
      opcoes: ["Rádio Renascença *", "Emissores Associados de Lisboa", "Rádio Clube Português", "RDP"],
    },
    {
      // [alta] Berlim 2009, 9,58 s — ainda hoje recorde do mundo. O clip corta ANTES da
      // meta (o tempo apareceria no ecrã). Ratoeiras: 9,69 = Pequim 2008 (a celebrar
      // antes da meta), 9,63 = recorde olímpico (Londres 2012), 9,72 = WR anterior.
      pergunta: "Que tempo fez Bolt nesta corrida — ainda hoje recorde do mundo dos 100 m?",
      dificuldade: 2,
      video: "bolt-berlim.mp4",
      opcoes: ["9,58 s *", "9,63 s", "9,69 s", "9,72 s"],
    },
    {
      // [alta] Áudio REAL da NASA (13/04/1970). A frase verdadeira é "we've HAD a
      // problem" (Swigert, depois Lovell) — foi o filme que a tornou "we have". O clip
      // nunca diz o número da missão.
      pergunta: "'Houston, we've had a problem': de que missão é esta transmissão real?",
      dificuldade: 1,
      som: "houston-problema.mp3",
      opcoes: ["Apollo 13 *", "Apollo 11", "Apollo 8", "Gemini 8"],
    },
    {
      // [alta] Montreal 1976: primeiro 10 perfeito da história da ginástica olímpica.
      // O marcador Omega só tinha 3 dígitos — ninguém tinha previsto um 10 — e mostrou
      // '1.00'. A do 'protesto soviético' é plausível q.b. para dividir a mesa.
      pergunta: "Montreal 1976: porque é que o marcador mostrou '1.00' a seguir a este exercício de Nadia Comăneci?",
      dificuldade: 2,
      video: "nadia-montreal.mp4",
      opcoes: [
        "Não estava preparado para mostrar um 10 perfeito *",
        "Avaria no sistema de pontuação",
        "A nota foi mesmo 1.00 e foi corrigida depois",
        "Protesto do júri soviético congelou a nota",
      ],
    },
    {
      // [alta] 'Lunch atop a Skyscraper' (1932): toda a gente responde Empire State —
      // mas foi tirada na construção do 30 Rockefeller Plaza (RCA Building), 69.º andar.
      pergunta: "Fotografia de 1932: estes operários almoçam na construção de que edifício?",
      dificuldade: 3,
      imagem: "almoco-arranha-ceus.jpg",
      opcoes: ["Rockefeller Center *", "Empire State Building", "Chrysler Building", "Woolworth Building"],
    },
    {
      // [alta] Desastre de Lakehurst, 1937. Clip mudo e sem cartões — o nome no casco
      // nunca aparece neste segmento (verificado frame a frame).
      pergunta: "Que aeronave está a arder nestas imagens de 1937?",
      dificuldade: 2,
      video: "hindenburg.mp4",
      opcoes: ["Hindenburg *", "Graf Zeppelin", "R101", "USS Akron"],
    },
  ],
}
