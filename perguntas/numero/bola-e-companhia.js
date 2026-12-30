// Ronda O Salto. Formato e regras: ver perguntas/README.md
module.exports = {
  categoria: 'Desporto em Números',
  perguntas: [
    // icosaedro truncado (Telstar, 1970): 12 pentágonos + 20 hexágonos
    { pergunta: 'Quantos gomos tem a bola de futebol clássica, com pentágonos pretos e hexágonos brancos?', resposta: 32, unidade: 'gomos', min: 10, max: 120, passo: 1 },
    // AS Adema 149-0 SO l'Emyrne, 31 de outubro de 2002: tudo autogolos, em protesto
    { pergunta: 'Num jogo em Madagáscar, em 2002, uma equipa perdeu por marcar autogolos de protesto. Quantos marcou?', resposta: 149, unidade: 'autogolos', min: 5, max: 200, passo: 1 },
    // Austrália 31-0 Samoa Americana, 11 de abril de 2001
    { pergunta: 'Quantos golos marcou a Austrália à Samoa Americana em abril de 2001, sem sofrer nenhum?', resposta: 31, unidade: 'golos', min: 10, max: 80, passo: 1 },
    // 9 golos, melhor marcador do Mundial de 1966
    { pergunta: 'Quantos golos marcou Eusébio no Mundial de 1966?', resposta: 9, unidade: 'golos', min: 1, max: 12, passo: 1 },
    // 91 golos por Barcelona e Argentina no ano civil de 2012
    { pergunta: 'Quantos golos marcou Messi no ano civil de 2012, por clube e seleção?', resposta: 91, unidade: 'golos', min: 20, max: 120, passo: 1 },
    // Mundial de 1958
    { pergunta: 'Quantos golos marcou o francês Just Fontaine só no Mundial de 1958?', resposta: 13, unidade: 'golos', min: 3, max: 40, passo: 1 },
    // cláusula de rescisão paga ao Barcelona
    { pergunta: 'Por quantos milhões de euros foi Neymar para o Paris Saint-Germain em 2017?', resposta: 222, unidade: 'M€', min: 50, max: 300, passo: 1 },
    // 7,32 m x 2,44 m
    { pergunta: 'Quantos centímetros de largura tem uma baliza de futebol de 11?', resposta: 732, unidade: 'cm', min: 300, max: 900, passo: 2 },
    // Regras do golfe: 4,25 polegadas = 108 mm
    { pergunta: 'Quantos milímetros de diâmetro tem o buraco no golfe?', resposta: 108, unidade: 'mm', min: 40, max: 300, passo: 1 },
    // 10 pés = 3,05 m
    { pergunta: 'A quantos centímetros do chão está o aro de um cesto de basquetebol da NBA?', resposta: 305, unidade: 'cm', min: 200, max: 350, passo: 1 },
    // três triplos 20
    { pergunta: 'Qual é a pontuação máxima com três dardos?', resposta: 180, unidade: 'pontos', min: 20, max: 500, passo: 1 },
    // 12 strikes seguidos
    { pergunta: 'Quantos pontos vale um jogo perfeito de bowling?', resposta: 300, unidade: 'pontos', min: 50, max: 400, passo: 5 },
    // 15 vermelhas + 15 pretas + cores
    { pergunta: 'No snooker, quanto vale o "break máximo" clássico, sem bola livre?', resposta: 147, unidade: 'pontos', min: 50, max: 400, passo: 1 },
    // Philadelphia Warriors, 2 de março de 1962
    { pergunta: 'Quantos pontos marcou Wilt Chamberlain num só jogo da NBA, em 1962?', resposta: 100, unidade: 'pontos', min: 30, max: 120, passo: 1 },
    // nascido a 18 de fevereiro de 1947; prova a 12 de agosto de 1984
    { pergunta: 'Que idade tinha Carlos Lopes quando ganhou a maratona olímpica de 1984?', resposta: 37, unidade: 'anos', min: 18, max: 45, passo: 1 },
    // 1-0 ao Sporting, 20 de maio de 2012; a primeira fora em 1939
    { pergunta: 'Em que ano ganhou a Académica a sua segunda Taça de Portugal?', resposta: 2012, unidade: '', min: 1940, max: 2024, passo: 1 },
  ],
};
