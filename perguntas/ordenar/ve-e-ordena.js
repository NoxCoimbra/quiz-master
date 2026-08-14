// Categoria: Vê e Ordena (ordenação com imagem na TV)
// Como adicionar perguntas: ver perguntas/README.md
// Escreve as opções JÁ pela ordem certa — o jogo baralha sozinho.
module.exports = {
  categoria: "Vê e Ordena",
  perguntas: [
    {
      // [alta] Mona Lisa ~1503 → Noite Estrelada 1889 → O Grito 1893 → Guernica 1937. Ratoeira: Noite Estrelada e O Grito estão a 4 anos uma da outra.
      pergunta: "Ordena estas obras da mais antiga para a mais recente",
      opcoes: ["Mona Lisa", "A Noite Estrelada", "O Grito", "Guernica"],
    },
    {
      // [alta] Nascimentos: Da Vinci 1452, Van Gogh 1853, Picasso 1881, Dalí 1904.
      // Imagem: A Noite Estrelada (Van Gogh, uma das opções) — a Grande Onda é do Hokusai, que nem estava na lista.
      pergunta: "Ordena estes pintores por ordem de nascimento",
      opcoes: ["Leonardo da Vinci", "Vincent van Gogh", "Pablo Picasso", "Salvador Dalí"],
    },
    {
      // [alta] Área: Rússia 17,1M km² > Canadá 9,98M > Brasil 8,51M > Austrália 7,69M. Ratoeira: Brasil vs Austrália é apertado.
      pergunta: "Ordena estes países do MAIOR para o mais pequeno em área",
      opcoes: ["Rússia", "Canadá", "Brasil", "Austrália"],
    },
    {
      // [alta] População (2024-25): Índia ~1,45 mil M, Turquia ~85 M, Canadá ~40 M, Nova Zelândia ~5 M.
      pergunta: "Ordena do mais populoso para o menos populoso",
      opcoes: ["Índia", "Turquia", "Canadá", "Nova Zelândia"],
    },
    {
      // [alta] Tardígrado ~0,5 mm < formiga ~4 mm < abelha ~12 mm < rato ~8 cm.
      pergunta: "Ordena do mais pequeno para o maior",
      opcoes: ["Tardígrado", "Formiga", "Abelha", "Rato"],
    },
    {
      // [alta] DIFÍCIL de propósito: antes (galinha → baleia-azul) ordenava-se só
      // pelo tamanho aparente, sem saber nada. Agora há duas inversões a sério.
      // Peso adulto típico: avestruz ~120 kg < gorila-macho ~160 kg < urso-polar-macho
      // ~450 kg < peixe-lua ~1000 kg.
      // Ratoeiras: (1) toda a gente jura que o gorila pesa muito mais do que uma
      // avestruz — pesa, mas por pouco; (2) o peixe-lua é o mais pesado de todos,
      // mais do que o urso-polar (é o peixe ósseo mais pesado do mundo).
      pergunta: "Ordena do mais leve para o mais pesado",
      opcoes: ["Avestruz", "Gorila", "Urso-polar", "Peixe-lua"],
    },
  ],
}
