// Life-Stealer Round Questions
// Multiple choice questions where first correct answer wins and gets to steal points

module.exports = [
  {
    question: "Qual destes impérios é considerado o mais antigo de que há registos históricos?",
    answers: [
      "Império Babilónico", 
      "Império Acádio", 
      "Império Egípcio", 
      "Império Hurrita"
    ],
    correctAnswer: 1
  },
  {
    question: "Quando é que este album foi lançado?",
    media: {
      type: 'image',
      url: '/media/images/dark_side.png',
    },
    answers: ["1978", "1973", "1980", "1969"],
    correctAnswer: 1
  },
  {
    question: "Qual destes países nunca participou nos Jogos Olímpicos de Inverno?",
    answers: ["Jamaica", "Nepal", "Quênia", "Costa Rica"],
    correctAnswer: 2
  },
  {
    question: "Que filme é este?",
    media: {
      type: 'video',
      url: '/media/videos/inception.mp4',
      autoplay: true
    },
    answers: ["Dark Knight", "Shutter Island", "Inception", "One Battle After Another"],
    correctAnswer: 2
  },
  {
    question: "Qual é mais antigo?",
    answers: ["Relógio de sol", "Calendário Maia", "Ampulheta", "Astrolábio"],
    correctAnswer: 0
  },
  {
    question: "Que árvore é esta?",
    media: {
      type: 'image',
      url: '/media/images/baobab.png',
    },
    answers: ["Acácia", "Sequoia", "Banyan", "Baobab"],
    correctAnswer: 3
  }
];

