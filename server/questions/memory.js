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
      sequence: [
        { type: 'text', value: '🔴 Red' },
        { type: 'text', value: '🟢 Green' },
        { type: 'text', value: '🟡 Yellow' },
        { type: 'text', value: '🔴 Red' },
        { type: 'text', value: '🟢 Green' }
      ],
      correctAnswer: 2, // Index in sequence (Yellow)
      options: ["🔴 Red", "🟢 Green", "🟡 Yellow", "🔵 Blue"],
      correctOption: 2 // Index in options
    },
    {
      question: "What was the LAST traffic signal shown?",
      sequence: [
        { type: 'text', value: '🟡 Yellow' },
        { type: 'text', value: '🔴 Red' },
        { type: 'text', value: '🟢 Green' },
        { type: 'text', value: '🔴 Red' }
      ],
      correctAnswer: 3,
      options: ["🔴 Red", "🟢 Green", "🟡 Yellow", "🟠 Orange"],
      correctOption: 0
    },
    {
      question: "What was the 2nd traffic signal shown?",
      sequence: [
        { type: 'text', value: '🔴 Red' },
        { type: 'text', value: '🟡 Yellow' },
        { type: 'text', value: '🟢 Green' },
        { type: 'text', value: '🟡 Yellow' },
        { type: 'text', value: '🔴 Red' }
      ],
      correctAnswer: 1,
      options: ["🔴 Red", "🟢 Green", "🟡 Yellow", "🔵 Blue"],
      correctOption: 2
    }
  ],
  'Colors': [
    {
      question: "What was the 4th color shown?",
      sequence: [
        { type: 'text', value: '🔴 Red' },
        { type: 'text', value: '🔵 Blue' },
        { type: 'text', value: '🟢 Green' },
        { type: 'text', value: '🟡 Yellow' },
        { type: 'text', value: '🟣 Purple' }
      ],
      correctAnswer: 3,
      options: ["🔴 Red", "🔵 Blue", "🟡 Yellow", "🟢 Green"],
      correctOption: 2
    },
    {
      question: "What was the 2nd color shown?",
      sequence: [
        { type: 'text', value: '🟠 Orange' },
        { type: 'text', value: '🟣 Purple' },
        { type: 'text', value: '🟢 Green' },
        { type: 'text', value: '🔴 Red' }
      ],
      correctAnswer: 1,
      options: ["🟠 Orange", "🟣 Purple", "🟢 Green", "🔵 Blue"],
      correctOption: 1
    },
    {
      question: "What was the FIRST color shown?",
      sequence: [
        { type: 'text', value: '🔵 Blue' },
        { type: 'text', value: '🟡 Yellow' },
        { type: 'text', value: '🔴 Red' },
        { type: 'text', value: '🟢 Green' },
        { type: 'text', value: '🟠 Orange' }
      ],
      correctAnswer: 0,
      options: ["🔵 Blue", "🟡 Yellow", "🔴 Red", "🟢 Green"],
      correctOption: 0
    }
  ],
  'Numbers': [
    {
      question: "What was the 3rd number shown?",
      sequence: [
        { type: 'text', value: '7' },
        { type: 'text', value: '3' },
        { type: 'text', value: '9' },
        { type: 'text', value: '1' },
        { type: 'text', value: '5' }
      ],
      correctAnswer: 2,
      options: ["7", "3", "9", "1"],
      correctOption: 2
    },
    {
      question: "What was the LAST number shown?",
      sequence: [
        { type: 'text', value: '2' },
        { type: 'text', value: '8' },
        { type: 'text', value: '4' },
        { type: 'text', value: '6' }
      ],
      correctAnswer: 3,
      options: ["2", "8", "4", "6"],
      correctOption: 3
    },
    {
      question: "What was the 2nd number shown?",
      sequence: [
        { type: 'text', value: '5' },
        { type: 'text', value: '1' },
        { type: 'text', value: '9' },
        { type: 'text', value: '3' },
        { type: 'text', value: '7' }
      ],
      correctAnswer: 1,
      options: ["5", "1", "9", "3"],
      correctOption: 1
    }
  ],
  'Animals': [
    {
      question: "What was the 4th animal shown?",
      sequence: [
        { type: 'text', value: '🐶 Dog' },
        { type: 'text', value: '🐱 Cat' },
        { type: 'text', value: '🐭 Mouse' },
        { type: 'text', value: '🐰 Rabbit' },
        { type: 'text', value: '🐻 Bear' }
      ],
      correctAnswer: 3,
      options: ["🐶 Dog", "🐱 Cat", "🐰 Rabbit", "🐭 Mouse"],
      correctOption: 2
    },
    {
      question: "What was the 2nd animal shown?",
      sequence: [
        { type: 'text', value: '🦁 Lion' },
        { type: 'text', value: '🐯 Tiger' },
        { type: 'text', value: '🐻 Bear' },
        { type: 'text', value: '🐼 Panda' }
      ],
      correctAnswer: 1,
      options: ["🦁 Lion", "🐯 Tiger", "🐻 Bear", "🐼 Panda"],
      correctOption: 1
    },
    {
      question: "What was the LAST animal shown?",
      sequence: [
        { type: 'text', value: '🐘 Elephant' },
        { type: 'text', value: '🦒 Giraffe' },
        { type: 'text', value: '🦓 Zebra' },
        { type: 'text', value: '🦘 Kangaroo' },
        { type: 'text', value: '🐨 Koala' }
      ],
      correctAnswer: 4,
      options: ["🐘 Elephant", "🦒 Giraffe", "🦓 Zebra", "🐨 Koala"],
      correctOption: 3
    }
  ],
  'Symbols': [
    {
      question: "What was the 3rd symbol shown?",
      sequence: [
        { type: 'text', value: '⭐ Star' },
        { type: 'text', value: '❤️ Heart' },
        { type: 'text', value: '⚡ Lightning' },
        { type: 'text', value: '🔥 Fire' },
        { type: 'text', value: '💎 Diamond' }
      ],
      correctAnswer: 2,
      options: ["⭐ Star", "❤️ Heart", "⚡ Lightning", "🔥 Fire"],
      correctOption: 2
    },
    {
      question: "What was the FIRST symbol shown?",
      sequence: [
        { type: 'text', value: '🎵 Music' },
        { type: 'text', value: '🎨 Art' },
        { type: 'text', value: '🎭 Theater' },
        { type: 'text', value: '🎪 Circus' }
      ],
      correctAnswer: 0,
      options: ["🎵 Music", "🎨 Art", "🎭 Theater", "🎪 Circus"],
      correctOption: 0
    },
    {
      question: "What was the 4th symbol shown?",
      sequence: [
        { type: 'text', value: '☀️ Sun' },
        { type: 'text', value: '🌙 Moon' },
        { type: 'text', value: '⭐ Star' },
        { type: 'text', value: '☁️ Cloud' },
        { type: 'text', value: '🌈 Rainbow' }
      ],
      correctAnswer: 3,
      options: ["☀️ Sun", "🌙 Moon", "⭐ Star", "☁️ Cloud"],
      correctOption: 3
    }
  ],
  'Video Memory': [
    {
      question: "What did you see in the video?",
      media: {
        type: 'video',
        url: '/media/videos/example.mp4',
        autoplay: true
      },
      // No sequence needed when using media
      correctAnswer: 0,
      options: ["Example A", "Example B", "Example C", "Example D"],
      correctOption: 0
    }
    // Add more video-based memory questions here
    // Place your video files in: client/public/media/videos/
  ]
};

