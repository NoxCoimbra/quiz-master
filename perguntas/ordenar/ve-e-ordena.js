// Categoria: Vê e Ordena (ordenação com imagem na TV)
// Como adicionar perguntas: ver perguntas/README.md
// Escreve as opções JÁ pela ordem certa — o jogo baralha sozinho.
module.exports = {
  categoria: "Vê e Ordena",
  perguntas: [
    {
      // [alta] Mona Lisa ~1503 → Noite Estrelada 1889 → O Grito 1893 → Guernica 1937. Ratoeira: Noite Estrelada e O Grito estão a 4 anos uma da outra.
      pergunta: "Ordena estas obras da mais antiga para a mais recente",
      imagem: "arte-mona-lisa.jpg",
      opcoes: ["Mona Lisa", "A Noite Estrelada", "O Grito", "Guernica"],
    },
    {
      // [alta] Nascimentos: Da Vinci 1452, Van Gogh 1853, Picasso 1881, Dalí 1904.
      pergunta: "Ordena estes pintores por ordem de nascimento",
      imagem: "arte-grande-onda.jpg",
      opcoes: ["Leonardo da Vinci", "Vincent van Gogh", "Pablo Picasso", "Salvador Dalí"],
    },
    {
      // [alta] Área: Rússia 17,1M km² > Canadá 9,98M > Brasil 8,51M > Austrália 7,69M. Ratoeira: Brasil vs Austrália é apertado.
      pergunta: "Ordena estes países do MAIOR para o mais pequeno em área",
      imagem: "mapa-canada.png",
      opcoes: ["Rússia", "Canadá", "Brasil", "Austrália"],
    },
    {
      // [alta] População (2024-25): Índia ~1,45 mil M, Turquia ~85 M, Canadá ~40 M, Nova Zelândia ~5 M.
      pergunta: "Ordena do mais populoso para o menos populoso",
      imagem: "mapa-turquia.png",
      opcoes: ["Índia", "Turquia", "Canadá", "Nova Zelândia"],
    },
    {
      // [alta] Tardígrado ~0,5 mm < formiga ~4 mm < abelha ~12 mm < rato ~8 cm.
      pergunta: "Ordena do mais pequeno para o maior",
      imagem: "bicho-tardigrado.png",
      opcoes: ["Tardígrado", "Formiga", "Abelha", "Rato"],
    },
    {
      // [alta] Peso adulto típico: galinha ~2 kg < peixe-lua ~1000 kg < elefante-africano ~5000 kg < baleia-azul ~150 000 kg. Ratoeira: o peixe-lua pesa uma tonelada.
      pergunta: "Ordena do mais leve para o mais pesado",
      imagem: "bicho-peixe-lua.jpg",
      opcoes: ["Galinha", "Peixe-lua", "Elefante-africano", "Baleia-azul"],
    },
  ],
}
