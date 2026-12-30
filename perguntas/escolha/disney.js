// Categoria: Disney
// Como adicionar perguntas: ver perguntas/README.md
// Tema NOVO (2026). Mistura: 4 músicas (som:), 3 personagens (imagem:) e texto.
// Nível DIFÍCIL de propósito: músicas de vilões/secundárias (não os hits principais) e sidekicks obscuros.
// REGRA DAS IMAGENS DE PERSONAGENS: são SEMPRE frames do próprio filme.
// Nunca cosplay, nunca figuras/atores de parque, nunca fotos de animais reais a fazer
// de personagem, nunca esboços de produção — o jogador tem de ver a personagem tal
// como ela aparece no ecrã. (Ver REPORT.md §"Regra das imagens".)
module.exports = {
  categoria: "Disney",
  perguntas: [
    {
      // "Be Prepared" — a música do Scar em O Rei Leão (1994).
      // Distratores: TODOS são vilões que cantam a sério ("Prince Ali reprise", "Mother
      // Knows Best") — ninguém acerta por eliminação a dizer "esse não canta".
      pergunta: "Quem canta esta música?",
      dificuldade: 2,
      som: "disney-scar.mp3",
      opcoes: ["Scar em O Rei Leão *", "Hades em Hércules", "Jafar em Aladdin", "Mãe Gothel em Enrolados"],
    },
    {
      // "Poor Unfortunate Souls" — a música da Ursula em A Pequena Sereia (1989).
      pergunta: "Em que filme aparece esta musica?",
      dificuldade: 2,
      som: "disney-ursula.mp3",
      opcoes: ["A Pequena Sereia *", "101 Dálmatas", "Enrolados", "A Bela Adormecida"],
    },
    {
      // "Hellfire" — a música do juiz Frollo em O Corcunda de Notre Dame (1996), das mais negras da Disney.
      pergunta: "Em que filme é cantada esta musica?",
      dificuldade: 3,
      som: "disney-hellfire.mp3",
      opcoes: ["O Corcunda de Notre Dame *", "Pocahontas", "A Bela e o Monstro", "Fantasia"],
    },
    {
      // "Shiny" — a música do caranguejo Tamatoa em Moana (2016); toda a gente conhece "How Far I'll Go", esta não.
      pergunta: "De que filme é esta música?",
      dificuldade: 2,
      som: "disney-tamatoa.mp3",
      opcoes: ["Moana *", "Lilo & Stitch", "A Princesa e o Sapo", "Encanto"],
    },
    {
      // Imagem: frame do PRÓPRIO filme Pocahontas (1995) — Meeko sentado na neve. Rasteiras do próprio filme: Flit é o colibri, Percy é o cão do vilão.
      pergunta: "Como se chama o guaxinim da Pocahontas?",
      dificuldade: 3,
      imagem: "disney-meeko.jpg",
      opcoes: ["Meeko *", "Flit", "Percy", "Rufus"],
    },
    {
      // Imagem: frame do PRÓPRIO filme A Nova Onda do Imperador (2000) — grande plano da Yzma na cena do jantar.
      // [difícil] No clímax, a Yzma cai no seu próprio poção-gate e acaba transformada numa GATINHA.
      // Ratoeira principal: a lhama — é o animal de que toda a gente se lembra, mas a lhama é o KUZCO.
      pergunta: "Esta vilã acaba o filme transformada em que animal?",
      dificuldade: 3,
      imagem: "disney-yzma.jpg",
      opcoes: ["Numa gatinha *", "Numa lhama", "Num coelho", "Numa iguana"],
    },
    {
      // Imagem: frame do PRÓPRIO filme — Zé Carioca na esplanada, segmento "Aquarela do Brasil" (Alô, Amigos, 1942). Rasteiras: Panchito é o galo mexicano de "Os Três Cavaleiros"; Iago (Aladdin) e Zazu (Rei Leão) são as outras aves célebres da Disney.
      pergunta: "Como se chama este papagaio brasileiro da Disney?",
      dificuldade: 1,
      imagem: "disney-ze-carioca.jpg",
      opcoes: ["Zé Carioca *", "Panchito", "Iago", "Zazu"],
    },
    {
      // Steamboat Willie (1928) foi a estreia sonora do Mickey; o rato chamou-se Mortimer no rascunho.
      pergunta: "Qual era o nome que Walt Disney queria dar ao Mickey Mouse antes de mudar de ideias?",
      dificuldade: 3,
      opcoes: ["Mortimer *", "Marvin", "Milton", "Melvin"],
    },
    {
      // Simba = "leão" em suaíli; Nala = "prenda/oferta"; Rafiki = "amigo"; Pumbaa = "atordoado".
      pergunta: "Em O Rei Leão, o nome 'Simba' significa o quê em suaíli?",
      dificuldade: 2,
      opcoes: ["Leão *", "Rei", "Coragem", "Filho"],
    },
    {
      // Branca de Neve e os Sete Anões (1937) — a primeira longa-metragem de animação da Disney.
      pergunta: "Qual foi a PRIMEIRA longa-metragem de animação da Disney?",
      dificuldade: 1,
      opcoes: ["Branca de Neve e os Sete Anões *", "Pinóquio", "Fantasia", "Dumbo"],
    },
    {
      // Toy Story (1995), primeiro filme inteiramente em computação gráfica — Pixar/Disney.
      pergunta: "Qual foi o primeiro filme feito INTEIRAMENTE por computador?",
      dificuldade: 1,
      opcoes: ["Toy Story *", "Shrek", "Formiga Z", "Monstros e Companhia"],
    },
    {
      // Os anões: Mestre, Zangado, Dunga, Feliz, Soneca, Atchim e Envergonhado. 'Trapalhão' não existe.
      pergunta: "Qual destes NÃO é um dos sete anões da Branca de Neve?",
      dificuldade: 3,
      opcoes: ["Trapalhão *", "Zangado", "Dunga", "Atchim"],
    },
    {
      // Ariel tem seis irmãs mais velhas; o pai é o Rei Tritão.
      pergunta: "Como se chama o pai da Ariel, em A Pequena Sereia?",
      dificuldade: 2,
      opcoes: ["Rei Tritão *", "Rei Netuno", "Rei Poséidon", "Rei Coral"],
    },
  ],
}
