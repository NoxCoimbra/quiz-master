// Categoria: Medicina
// Como adicionar perguntas: ver perguntas/README.md
// Tema NOVO (2026). Só texto — sem media. Distinto de "Farmácia" (fármacos/plantas).
module.exports = {
  categoria: "Medicina",
  perguntas: [
    {
      // Adulto: 206 ossos; bebés nascem com ~300 (fundem-se ao crescer) — a ratoeira.
      pergunta: "Quantos ossos tem o esqueleto de um adulto?",
      dificuldade: 2,
      opcoes: ["206 *", "300", "150", "412"],
    },
    {
      // [médio] Toda a gente sabe que o maior é a pele — o maior INTERNO é o fígado (~1,5 kg).
      pergunta: "A pele é o maior órgão do corpo. E qual é o maior órgão INTERNO?",
      dificuldade: 1,
      opcoes: ["O fígado *", "O cérebro", "Os pulmões", "O estômago"],
    },
    {
      pergunta: "Que células do sangue transportam o oxigénio?",
      dificuldade: 1,
      opcoes: ["Glóbulos vermelhos *", "Glóbulos brancos", "Plaquetas", "Neurónios"],
    },
    {
      // Esfigmomanómetro = medidor da pressão arterial (a braçadeira).
      pergunta: "O que mede um esfigmomanómetro?",
      dificuldade: 2,
      opcoes: ["A pressão arterial *", "O açúcar no sangue", "A temperatura corporal", "A capacidade pulmonar"],
    },
    {
      // Fleming, 1928, St. Mary's Hospital, Londres.
      // Imagem decorativa: colónias de Penicillium em placa de Petri — o bolor, não o homem.
      pergunta: "Quem descobriu a penicilina, em 1928?",
      dificuldade: 1,
      imagem: "med-penicilina.jpg",
      opcoes: ["Alexander Fleming *", "Louis Pasteur", "Robert Koch", "Edward Jenner"],
    },
    {
      // A aorta sai do ventrículo esquerdo e é a maior artéria do corpo.
      pergunta: "Qual é a maior artéria do corpo humano?",
      dificuldade: 1,
      opcoes: ["A aorta *", "A carótida", "A femoral", "A veia cava"],
    },
    {
      // Insulina: produzida nas células beta do pâncreas.
      pergunta: "A insulina é produzida em que órgão?",
      dificuldade: 1,
      opcoes: ["No pâncreas *", "No fígado", "No rim", "No baço"],
    },
    {
      // O negativo = dador universal (sem antigénios A, B nem Rh); AB+ é o recetor universal.
      pergunta: "Que grupo sanguíneo é conhecido como o 'dador universal'?",
      dificuldade: 1,
      opcoes: ["O negativo *", "AB positivo", "A positivo", "B negativo"],
    },
    {
      // 4 câmaras: 2 aurículas + 2 ventrículos.
      // Imagem decorativa: coração real (dissecação escolar) visto de fora — as cavidades não se contam.
      pergunta: "Quantas cavidades (câmaras) tem o coração humano?",
      dificuldade: 1,
      imagem: "med-coracao.jpg",
      opcoes: ["4 *", "2", "3", "6"],
    },
    {
      // O daltonismo mais comum é a confusão verde-vermelho, ligada ao cromossoma X.
      pergunta: "A forma mais comum de daltonismo confunde que par de cores?",
      dificuldade: 1,
      opcoes: ["Verde e vermelho *", "Azul e amarelo", "Preto e branco", "Roxo e laranja"],
    },
  ],
}
