// Categoria: Matemática
// Como adicionar perguntas: ver perguntas/README.md
// Tema NOVO (2026). Só texto — sem imagem/video/som — para não depender de ficheiros de media.
module.exports = {
  categoria: "Matemática",
  perguntas: [
    {
      // [difícil] Em pt-PT (escala longa): bilião = milhão de milhões = 10^12. A ratoeira é o "billion" americano (10^9).
      pergunta: "Em português de Portugal, quantos zeros tem um BILIÃO?",
      dificuldade: 2,
      opcoes: ["12 *", "9", "6", "15"],
    },
    {
      // Só o 83 é primo: 51 = 3×17, 57 = 3×19, 91 = 7×13.
      pergunta: "Qual destes números é primo?",
      dificuldade: 2,
      opcoes: ["51", "57", "91", "83 *"],
    },
    {
      // [difícil] (n−2)×180: pentágono = 3×180 = 540. Triângulo (180) toda a gente sabe — o pentágono já não.
      pergunta: "Quantos graus somam os ângulos internos de um PENTÁGONO?",
      dificuldade: 2,
      opcoes: ["540 *", "360", "720", "450"],
    },
    {
      // [difícil] 22/7 ≈ 3,1429 — a aproximação clássica de π usada desde Arquimedes.
      pergunta: "Que fração é a aproximação clássica de π, usada desde Arquimedes?",
      dificuldade: 2,
      opcoes: ["22/7 *", "21/8", "19/6", "25/8"],
    },
    {
      pergunta: "Quanto é 15% de 200?",
      dificuldade: 1,
      opcoes: ["25", "30 *", "15", "45"],
    },
    {
      // [difícil] 9 × 9 × 9 = 729. A ratoeira: quem pensa em raiz quadrada vai para o 27 (27² = 729!).
      pergunta: "Qual é a raiz CÚBICA de 729?",
      dificuldade: 2,
      opcoes: ["9 *", "27", "81", "7"],
    },
    {
      // Hexágono = 6, Heptágono = 7, Octógono = 8, Eneágono = 9.
      pergunta: "Como se chama um polígono com 8 lados?",
      dificuldade: 1,
      opcoes: ["Hexágono", "Heptágono", "Octógono *", "Eneágono"],
    },
    {
      // 3² + 4² = 9 + 16 = 25. A ratoeira 49 é (3+4)².
      // Imagem decorativa: busto de Pitágoras (Museus Capitolinos) — não revela a resposta.
      pergunta: "À Pitágoras: quanto é 3² + 4²?",
      dificuldade: 1,
      imagem: "mat-pitagoras.jpg",
      opcoes: ["25 *", "49", "12", "24"],
    },
    {
      // Euclides de Alexandria, autor de "Os Elementos", é o "pai da geometria".
      pergunta: "Quem é considerado o 'pai da geometria', autor de 'Os Elementos'?",
      dificuldade: 2,
      opcoes: ["Pitágoras", "Euclides *", "Arquimedes", "Tales de Mileto"],
    },
    {
      // [médio] Obtuso: entre 90° e 180°. Reflexo é >180°, agudo <90°, raso =180°.
      pergunta: "Como se chama um ângulo entre 90° e 180°?",
      dificuldade: 1,
      opcoes: ["Obtuso *", "Agudo", "Raso", "Reflexo"],
    },
    {
      // Paradoxo dos aniversários: com 23 pessoas a probabilidade já passa os 50%.
      pergunta: "Numa festa com 23 pessoas, qual é a probabilidade de duas fazerem anos no mesmo dia?",
      dificuldade: 3,
      opcoes: ["Cerca de 50% *", "Cerca de 6%", "Cerca de 23%", "Menos de 1%"],
    },
    {
      // 'cinco' tem 5 letras; um=2, dois=4, três=4, quatro=6, oito=4.
      pergunta: "Qual é o único número cujo nome em português tem exatamente tantas letras quanto o seu valor?",
      dificuldade: 2,
      opcoes: ["Cinco *", "Quatro", "Três", "Oito"],
    },
    {
      // Por convenção (produto vazio), 0! = 1.
      pergunta: "Quanto é 0! (zero fatorial)?",
      dificuldade: 3,
      opcoes: ["1 *", "0", "Indefinido", "Infinito"],
    },
    {
      // Fibonacci: cada termo é a soma dos dois anteriores → 5+8=13.
      // Imagem decorativa: concha de náutilo em corte (a espiral clássica) — não dá o número.
      pergunta: "Na sequência de Fibonacci 1, 1, 2, 3, 5, 8… qual é o número seguinte?",
      dificuldade: 1,
      imagem: "mat-fibonacci.jpg",
      opcoes: ["13 *", "11", "12", "16"],
    },
    {
      // Critério de divisibilidade por 3: soma dos algarismos divisível por 3.
      pergunta: "Um número é divisível por 3 quando…",
      dificuldade: 1,
      opcoes: ["A soma dos seus algarismos é divisível por 3 *", "Termina em 3, 6 ou 9", "É ímpar", "Termina em 0 ou 3"],
    },
  ],
}
