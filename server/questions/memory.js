// Memory Round Questions - Remember sequences and answer questions about them
// 
// Two modes:
// 1. Sequence Mode: Show a sequence of items (text/emoji)
//    sequence: [{ type: 'text', value: '🔴 Red' }, ...]
// 
// 2. Media Mode: Show a video or image, then ask questions
//    media: { type: 'video', url: '/media/videos/example.mp4' }
//    (no sequence needed in media mode)
//
// Both modes end with multiple choice options (answers)

module.exports = {
  'Traffic Signals': [
    {
      question: "Qual destes sinais não apareceu?",
      media: {
        type: 'video',
        url: '/media/videos/sinais.mov',
        autoplay: true
      },
      correctAnswer: 1, // Index in sequence (Yellow)
      options: ["Via com prioridade", " Fim de via com prioridade", "Prioridade nos estreitamentos da faixa de rodagem", "Passagem estreita"],
      correctOption: 1 // Index in options
    },
    {
      question: "Jorge Jesus profere a seguinte frase, completa o espaço em branco: Apanhei fãs, homens, ______, a dizer I love you Jesus.",
      media: {
        type: 'video',
        url: '/media/videos/jorge_jesus.mp4',
        autoplay: true
      },
      correctAnswer: 1, // Index in sequence (Yellow)
      options: ["A volta de mim", "Na roda de mim", "Na perto de mim", "Na cerca de mim"],
      correctOption: 1 // Index in options
    },
    {
      question: "Quantos destes atores já fizeram o papel de astronauta?",
      media: {
        type: 'video',
        url: '/media/videos/actors.mov',
        autoplay: true
      },
      correctAnswer: 0, // Index in sequence (Yellow)
      options: ["5", "6", "3", "4"],
      correctOption: 0 // Index in options
    },
    {
      question: "Quantas destas marcas têm setas nos seus logos?",
      media: {
        type: 'video',
        url: '/media/videos/marcas.mov',
        autoplay: true
      },
      correctAnswer: 3,
      options: ["5", "4", "1", "3"],
      correctOption: 3
    }
  ]
};

