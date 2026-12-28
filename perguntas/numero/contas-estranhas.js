// Ronda O Salto. Formato e regras: ver perguntas/README.md
module.exports = {
  categoria: 'Contas Estranhas',
  perguntas: [
    // 1 + 2 + ... + 36 = 666
    { pergunta: 'Quanto dá a soma de todos os números de uma roleta de casino?', resposta: 666, unidade: '', min: 100, max: 900, passo: 1 },
    // 101 x 50
    { pergunta: 'Quanto dá somar todos os números de 1 a 100?', resposta: 5050, unidade: '', min: 1000, max: 20000, passo: 10 },
    // 7 x 24
    { pergunta: 'Quantas horas tem uma semana?', resposta: 168, unidade: 'horas', min: 50, max: 200, passo: 1 },
    // McGuire et al., 2012
    { pergunta: 'Qual é o número mínimo de pistas de um sudoku 9×9 com uma única solução?', resposta: 17, unidade: 'pistas', min: 1, max: 50, passo: 1 },
    // 16 de peões + 4 de cavalos
    { pergunta: 'No xadrez, quantas jogadas diferentes tem à escolha quem abre o jogo?', resposta: 20, unidade: 'jogadas', min: 5, max: 64, passo: 1 },
    // ISO 216: 210 x 297 mm
    { pergunta: 'Quantos milímetros tem o lado mais comprido de uma folha A4?', resposta: 297, unidade: 'mm', min: 150, max: 350, passo: 1 },
    // 1337-1453
    { pergunta: 'Quantos anos passaram do início ao fim da Guerra dos Cem Anos?', resposta: 116, unidade: 'anos', min: 60, max: 130, passo: 1 },
    // das 23h40 às 2h20
    { pergunta: 'Quantos minutos demorou o Titanic a afundar-se depois de bater no icebergue?', resposta: 160, unidade: 'min', min: 10, max: 600, passo: 5 },
    // dossier de imprensa oficial: do chão ao topo (o público só sobe 674)
    { pergunta: 'Quantos degraus tem a Torre Eiffel, do chão ao topo?', resposta: 1665, unidade: 'degraus', min: 300, max: 2000, passo: 1 },
    // National Park Service
    { pergunta: 'Quantas janelas tem a coroa da Estátua da Liberdade?', resposta: 25, unidade: 'janelas', min: 3, max: 100, passo: 1 },
    // Llanfairpwllgwyngyllgogerychwyrndrobwllllantysiliogogogoch
    { pergunta: 'Quantas letras tem, em alfabeto latino, o nome completo da aldeia galesa Llanfairpwllgwyngyll...gogogoch?', resposta: 58, unidade: 'letras', min: 25, max: 150, passo: 1 },
    // 193 desde a entrada do Sudão do Sul, em 2011
    { pergunta: 'Com a entrada do Sudão do Sul, em 2011, com quantos Estados-membros ficou a ONU?', resposta: 193, unidade: 'países', min: 50, max: 250, passo: 1 },
    // 5 min 55 s
    { pergunta: 'Quantos segundos dura "Bohemian Rhapsody", dos Queen, na versão do álbum?', resposta: 355, unidade: 's', min: 120, max: 900, passo: 5 },
  ],
};
