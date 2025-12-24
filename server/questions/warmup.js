module.exports = [
  {
    id: 1,
    type: 'text',
    question: "Que pais tem mais fusos horários oficiais?",
    answers: ["China", "França", "Russia", "Estados Unidos"],
    correctAnswer: 1,
    timeLimit: 8
  },
  {
    id: 2,
    type: 'text',
    question: "Qual é que foi a ultima colónia portuguesa a tornar-se independente?",
    answers: ["Moçambique", "Angola", "Timor-leste", "Cabo Verde"],
    correctAnswer: 2,
    timeLimit: 8
  },
  {
    id: 3,
    type: 'text',
    question: "Em que século viveu Da Vinci? (mais tempo)",
    answers: ["XVI", "XV", "XIV", "XIII"],
    correctAnswer: 1,
    timeLimit: 8
  },
  {
    id: 4,
    type: 'video',
    question: "Quem é que canta esta música?",
    media: {
      type: 'video',
      url: '/media/videos/take_on_me.mp4',
      autoplay: true
    },
    answers: ["A-ha", "Duran Duran", "Toto", "The Police"],
    correctAnswer: 0,
    timeLimit: 8
  },
  {
    id: 5,
    type: 'text',
    question: "Qual é que é a principal diferença entre vírus e bactérias?",
    answers: ["Vírus são maiores", "Bactérias precisam de hospedeiros", "Vírus não se reproduzem sozinhos", "Vírus são células"],
    correctAnswer: 2,
    timeLimit: 8
  },
  {
    id: 6,
    type: 'text',
    question: "Quem foi o lider soviético durante a Crise dos misseis de Cuba",
    answers: ["Gorbachev", "Brezhnev", "Khrushchev", "Stalin"],
    correctAnswer: 2,
    timeLimit: 8
  },
  {
    id: 7,
    type: 'image',
    question: "Que pais é este?",
    media: {
      type: 'image',
      url: '/media/images/suriname.png',
      autoplay: true
    },
    answers: ["Bolivia", "Suriname", "Guatemala", "Belize"],
    correctAnswer: 1,
    timeLimit: 8
  }
];
