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
      question: "What was the 3rd traffic signal shown?",
      media: {
        type: 'video',
        url: '/media/videos/sinais.mov',
        autoplay: true
      },
      correctAnswer: 2, // Index in sequence (Yellow)
      options: ["Parar", "Atenção", "Siga", "Siga em frente"],
      correctOption: 2 // Index in options
    },
    {
      question: "Jorge Jesus profere a seguinte frase, completa o espaço em branco: Apanhei fãs, homens, ______, a dizer I love you Jesus.",
      media: {
        type: 'video',
        url: '/media/videos/jorge_jesus.mp4',
        autoplay: true
      },
      correctAnswer: 2, // Index in sequence (Yellow)
      options: ["A volta de mim", "Na roda de mim", "Na perto de mim", "Na cerca de mim"],
      correctOption: 2 // Index in options
    },

  ]
};

