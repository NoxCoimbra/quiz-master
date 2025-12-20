// Ordering Round Questions - Order items based on criteria

module.exports = {
  'ordem': [
    {
      question: "Ordena estas celebridades pela data da sua morte (mais antiga para mais recente)",
      answers: ["David Bowie", "Chadwick Boseman", "Robin Williams", "Carrie Fisher"],
      correctOrder: [2, 0, 1, 3] // Williams(2014), Bowie(2016), Fisher(2016), Boseman(2020)
    },
    {
      question: "Ordena estes países do mais próximo ao mais longe do Equador",
      answers: ["Brasil", "Islândia", "Quênia", "Tailândia"],
      correctOrder: [2, 3, 0, 1] // Quênia(0°), Tailândia(15°N), Brasil(10°S), Islândia(64°N)
    },
    {
      question: "Ordena os resultados destas multiplicações do MENOR para o MAIOR",
      answers: ["7 × 8", "5 × 12", "9 × 6", "4 + 23 × 3"],
      correctOrder: [2, 0, 1, 3] // 7*8=56, 9*6=54, 5*12=60, 4+23*3=73
    },
    {
      question: "Order estes reis de Portugal pelo reinado (mais antigo primeiro)",
      answers: ["Dom Filipe II", "Dom Manuel I", "Dom João V", "Dom Carlos I"],
      correctOrder: [1, 0, 2, 3]
    },
    {
      question: "Order estes álbuns pelo ano de lançamento (mais antigo primeiro)",
      answers: ["Thriller - Michael Jackson", "Back in Black - AC/DC", "Rumours - Fleetwood Mac", "Honky Château - Elton John"],
      correctOrder: [3, 2, 1, 0] // thriller 1982, back in black 1980, rumours 1977, honky château 1971
    }, 
  ]
}
