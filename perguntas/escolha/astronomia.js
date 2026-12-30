// Categoria: Astronomia
// Como adicionar perguntas: ver perguntas/README.md
// Tema NOVO (2026). Só texto — sem imagem/video/som.
module.exports = {
  categoria: "Astronomia",
  perguntas: [
    {
      pergunta: "Qual é o maior planeta do Sistema Solar?",
      dificuldade: 1,
      opcoes: ["Saturno", "Júpiter *", "Neptuno", "Terra"],
    },
    {
      pergunta: "Qual é o planeta mais próximo do Sol?",
      dificuldade: 1,
      opcoes: ["Vénus", "Mercúrio *", "Marte", "Terra"],
    },
    {
      // Vénus é o mais quente (~465 °C) por causa do efeito de estufa desenfreado,
      // apesar de Mercúrio estar mais perto do Sol — daí ser a ratoeira.
      pergunta: "Qual é o planeta mais quente do Sistema Solar?",
      dificuldade: 2,
      opcoes: ["Mercúrio", "Vénus *", "Marte", "Júpiter"],
    },
    {
      pergunta: "Qual é o planeta conhecido como 'Planeta Vermelho'?",
      dificuldade: 1,
      opcoes: ["Júpiter", "Marte *", "Vénus", "Saturno"],
    },
    {
      // Definição da IAU (2006), que reclassificou Plutão como planeta anão.
      pergunta: "Quantos planetas tem o Sistema Solar, segundo a definição da IAU (2006)?",
      dificuldade: 1,
      opcoes: ["9", "8 *", "7", "10"],
    },
    {
      // Yuri Gagarin, 12 de abril de 1961 (Vostok 1). Armstrong é a ratoeira (1.º na Lua).
      pergunta: "Quem foi o primeiro ser humano a viajar até ao espaço?",
      dificuldade: 1,
      opcoes: ["Neil Armstrong", "Yuri Gagarin *", "Buzz Aldrin", "Alan Shepard"],
    },
    {
      pergunta: "Como se chama a galáxia onde se encontra o Sistema Solar?",
      dificuldade: 1,
      opcoes: ["Andrómeda", "Via Láctea *", "Triângulo", "Sombrero"],
    },
    {
      pergunta: "Qual é o planeta com o sistema de anéis mais proeminente?",
      dificuldade: 1,
      opcoes: ["Júpiter", "Saturno *", "Úrano", "Neptuno"],
    },
    {
      pergunta: "Que força mantém os planetas em órbita à volta do Sol?",
      dificuldade: 1,
      opcoes: ["Magnetismo", "Gravidade *", "Fricção", "Inércia"],
    },
    {
      // Uma "estrela cadente" é um meteoro: poeira/rocha a arder ao entrar na atmosfera.
      pergunta: "O que é, na realidade, uma 'estrela cadente'?",
      dificuldade: 2,
      opcoes: ["Uma estrela a morrer", "Um meteoro *", "Um cometa", "Um satélite artificial"],
    },
  ],
}
