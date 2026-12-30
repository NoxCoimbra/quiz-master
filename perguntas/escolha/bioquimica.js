// Categoria: Bioquímica
// Como adicionar perguntas: ver perguntas/README.md
// Tema NOVO (2026). Só texto — sem media. Distinto de "Biologia" (bichos/organismos) e "Química" (pares).
module.exports = {
  categoria: "Bioquímica",
  perguntas: [
    {
      // ATP = adenosina trifosfato, a "moeda energética" universal.
      pergunta: "Qual é a 'moeda energética' das células?",
      dificuldade: 2,
      opcoes: ["ATP *", "ADN", "Glicose", "Colesterol"],
    },
    {
      pergunta: "As proteínas são longas cadeias de quê?",
      dificuldade: 2,
      opcoes: ["Aminoácidos *", "Ácidos gordos", "Nucleótidos", "Açúcares"],
    },
    {
      // 9 aminoácidos essenciais no adulto (têm de vir da dieta).
      pergunta: "Quantos aminoácidos 'essenciais' tem de obter o ser humano através da alimentação?",
      dificuldade: 3,
      opcoes: ["9 *", "20", "3", "42"],
    },
    {
      // O grupo hemo tem ferro — daí a cor vermelha do sangue.
      // Imagem decorativa: glóbulo vermelho (ilustração NIH) — a cor, não o metal.
      pergunta: "A hemoglobina deve a sua cor vermelha a que metal?",
      dificuldade: 1,
      imagem: "bio-sangue.jpg",
      opcoes: ["Ferro *", "Cobre", "Zinco", "Magnésio"],
    },
    {
      // Mitocôndria = "central energética" (respiração celular, produção de ATP).
      pergunta: "Em que parte da célula se produz a maior parte do ATP?",
      dificuldade: 2,
      opcoes: ["Na mitocôndria *", "No núcleo", "Nos ribossomas", "No complexo de Golgi"],
    },
    {
      // A esmagadora maioria das enzimas são proteínas.
      pergunta: "As enzimas, que aceleram as reações do corpo, são na sua grande maioria…",
      dificuldade: 2,
      opcoes: ["Proteínas *", "Lípidos", "Açúcares", "Vitaminas"],
    },
    {
      // Sacarose (açúcar de mesa) = glicose + frutose. Ratoeiras: glicose+galactose é a LACTOSE; duas glicoses é a maltose.
      pergunta: "O açúcar de mesa (sacarose) é formado pela união de que duas moléculas?",
      dificuldade: 3,
      opcoes: ["Glicose e frutose *", "Glicose e galactose", "Duas glicoses", "Frutose e lactose"],
    },
    {
      // ARN usa uracilo no lugar da timina do ADN.
      pergunta: "Que base azotada existe no ARN mas NÃO no ADN?",
      dificuldade: 3,
      opcoes: ["Uracilo *", "Timina", "Adenina", "Citosina"],
    },
    {
      // 4 bases: A, T, C, G. 20 é o nº de aminoácidos, 64 o nº de codões — as ratoeiras.
      // Imagem decorativa: escultura de dupla hélice — a forma, sem letras visíveis.
      pergunta: "Quantas 'letras' (bases) diferentes tem o alfabeto do ADN?",
      dificuldade: 2,
      imagem: "bio-adn.jpg",
      opcoes: ["4 *", "2", "20", "64"],
    },
    {
      // Colesterol é um lípido (esterol) — matéria-prima de hormonas e membranas.
      pergunta: "O colesterol pertence a que família de moléculas?",
      dificuldade: 2,
      opcoes: ["Lípidos *", "Proteínas", "Hidratos de carbono", "Ácidos nucleicos"],
    },
  ],
}
