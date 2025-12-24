// Red Button Round - Multiple choice questions
// First to buzz gets to answer - organized by category

module.exports = {
  'Ciência': [
    {
      question: "Que cientista propôs o terma da incerteza?",
      answers: ["Heisenberg", "Einstein", "Planck", "Schrodinger"],
      correctAnswer: 0
    },
    {
      question: "Qual destes elementos químicos é líquido à temperatura ambiente?",
      answers: ["Sódio", "Gálio", "Césio", "Bromo"],
      correctAnswer: 3
    },
    {
      question: "Qual é o símbolo químico do Tântalo?",
      answers: ["Tb", "Tl", "Ta", "Tn"],
      correctAnswer: 2
    },
    {
      question: "Se for aplicada a mesma força a dois objetos de massas diferentes, o que acontece?",
      answers: [
        "Ambos aceleram da mesma forma", 
        "O objeto mais pesado acelera menos", 
        "O objeto mais pesado acelera mais", 
        "Não se movem"
      ],
      correctAnswer: 1
    }
  ],
  'Geografia': [
    {
      question: "Qual destes mares é o mais salgado?",
      answers: ["Mar Morto", "Mar Vermelho", "Mar Cáspio", "Mar Mediterrâneo"],
      correctAnswer: 0
    },
    {
      question: "Quantos emirados compõem o Emirado Árabe Unido?",
      answers: ["5", "6", "7", "11"],
      correctAnswer: 2
    },
    {
      question: "Qual é o país com mais fronteiras terrestres no mundo?",
      answers: ["China", "Rússia", "Montenegro", "Alemanha"],
      correctAnswer: 0
    },
    {
      question: "Onde fica isto?",
      answers: ["Arrábida", "Mira", "Sines", "Costa Vicentina"],
      correctAnswer: 0,
      media: {
        type: 'image',
        url: '/media/images/arrabida.png'
      }
    },
  ],
  
  'Desporto': [
    {
      question: "Em que consiste o desporto Buzkashi, praticado pelos povos nómadas da Ásia Central nos chamados “Jogos Olímpicos Nómadas”?",
      answers: [
        "Competição de arco e flecha entre cavalos",
        "Corrida de cavalos em que os jogadores carregam uma bandeira até matarem o adversário",
        "Jogo em que os jogadores tentam colocar um cabrito morto numa meta",
        "Luta corpo a corpo, em lama, o que perder é sacrificado"
      ],
      correctAnswer: 2
    },
    {
      question: "Qual é o maior estádio de futebol do mundo por capacidade?",
      answers: ["Camp Nou", "Maracanã", "Rungrado 1º de Maio","Azteca"],
      correctAnswer: 2
    },
    {
      question: "Qual é o desporto nacional do Japão?",
      answers: ["Karatê", "Súmo", "Jiu-jitsu", "Judô"],
      correctAnswer: 1
    },
    {
      question: "Qual é a distância oficial de uma maratona?",
      answers: ["41,95 km", "42 km", "44 km", "42,19 km"],
      correctAnswer: 3
    },
  ],
  
  'História': [
    {
      question: "Na Odisseia, aonde Ulisses queria voltar?",
      answers: ["Ilha dos Feácios", "Troia", "Ítaca", "Esparta"],
      correctAnswer: 2
    },
    {
      question: "Qual destes acontecimentos marca o inicio da Idade Média?",
      answers: ["Queda do Império Romano do Ocidente", "As cruzadas", "A morte do Papa Urbano II", "A queda do império Mongol"],
      correctAnswer: 0
    },
    {
      question: "Qual foi o motivo do famoso episódio do 'Boston Tea Party' em 1773?",
      answers: [
        "Festejar a independência dos Estados Unidos",
        "Rejeição aos impostos sobre o chá", 
        "Conflito com os franceses", 
        "Fim da escravidão",
      ],
      correctAnswer: 1
    },
    {
      question: "Qual foi a principal causa da Peste Negra na Europa durante o século XIV?",
      answers: [
        "Mau clima e inundações", 
        "Guerra e fome", 
        "Pulgas de ratos", 
        "Falta de higiene pessoal"
      ],
      correctAnswer: 2
    }
  ],

};
