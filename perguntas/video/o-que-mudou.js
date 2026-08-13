// Categoria: Memória — "O Que Mudou" v2
// Dois formatos:
//  1) MOSAICOS (ideia do dono): grelha 5×5 de cores na fase MEDIA (~8s para decorar);
//     a pergunta mostra a versão B com UM mosaico trocado — qual? Opções = coordenadas.
//     Grelhas geradas programaticamente (magick, seed fixa) e verificadas à vista.
//  2) CHANGE-BLINDNESS / efeito Mandela: mostra-se a imagem REAL e pergunta-se o
//     detalhe que ninguém fixa (ou que toda a gente recorda MAL).
module.exports = {
  categoria: "Memória",
  perguntas: [
    {
      // Mosaico 1: A1 muda de verde para laranja (verificado à vista).
      pergunta: "UM mosaico mudou de cor. Qual?",
      imagem: "mosaico-1-a.png",
      imagemDepois: "mosaico-1-b.png",
      opcoes: ["A1 *", "C2", "E3", "B5"],
    },
    {
      // Mosaico 2: A5 muda de vermelho para laranja (verificado à vista).
      pergunta: "UM mosaico mudou de cor. Qual?",
      imagem: "mosaico-2-a.png",
      imagemDepois: "mosaico-2-b.png",
      opcoes: ["A5 *", "B2", "D4", "E1"],
    },
    {
      // Mosaico 3: D1 muda de roxo para vermelho (verificado à vista).
      pergunta: "UM mosaico mudou de cor. Qual?",
      imagem: "mosaico-3-a.png",
      imagemDepois: "mosaico-3-b.png",
      opcoes: ["D1 *", "A3", "C5", "E2"],
    },
    {
      // Par subtil mantido: bandeira do Chade → 1.ª faixa verde (fica a bandeira do MALI — ratoeira dupla).
      pergunta: "Compara com a bandeira que viste: o que mudou?",
      imagem: "bandeira-chade.png",
      imagemDepois: "mudou-chade-b.png",
      opcoes: ["A primeira faixa passou de azul a verde *", "As faixas trocaram de ordem", "A faixa do meio ficou branca", "Nada — está igual"],
    },
    {
      // Efeito Mandela clássico: a Mona Lisa NÃO tem sobrancelhas (nem pestanas) — e quase toda a gente jura que tem.
      pergunta: "Acabaste de ver a Mona Lisa. Ela tinha sobrancelhas?",
      imagem: "arte-mona-lisa.jpg",
      opcoes: ["Não — não tem sobrancelhas *", "Sim, finas e claras", "Só a esquerda é visível", "Sim, escuras e marcadas"],
    },
    {
      // Change-blindness com contagem: a bandeira das Seicheles tem 5 raios oblíquos (verificado à vista na imagem do repo).
      pergunta: "A bandeira que acabaste de ver tinha quantas cores/raios?",
      imagem: "bandeira-seicheles.png",
      opcoes: ["5 *", "4", "6", "3"],
    },
  ],
}
