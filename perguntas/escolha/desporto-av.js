// Categoria: Desporto (perguntas com som/imagem — junta-se à categoria Desporto no jogo)
// Como adicionar perguntas: ver perguntas/README.md
module.exports = {
  categoria: "Desporto",
  perguntas: [
    {
      // [alta] O relato do golo do Éder na Antena 1 é de Nuno Matos (confirmado: perguntasimples.com/nuno-matos, RTP).
      // revalidar: ouve o mp3 antes da festa e confirma que o corte apanha o "GOLO!" (recorte automático).
      pergunta: "Euro 2016: quem faz este relato histórico na Antena 1?",
      dificuldade: 3,
      som: "relato-eder.mp3",
      opcoes: ["Nuno Matos *", "Jorge Perestrelo", "João Ricardo Pateiro", "David Carvalho"],
    },
    {
      // Final de Montevideu, 30 de julho de 1930: Uruguai 4-2 Argentina. A Jugoslávia caiu nas meias-finais.
      // A imagem (estádio em festa, marca de água FIFA TV) é decorativa — dá ambiente, não dá a resposta.
      pergunta: "O Uruguai venceu o primeiro Mundial de futebol, em 1930. Quem derrotou na final?",
      dificuldade: 2,
      imagem: "taca-mundial.jpg",
      opcoes: ["Argentina *", "Brasil", "Itália", "Jugoslávia"],
    },
  ],
}
