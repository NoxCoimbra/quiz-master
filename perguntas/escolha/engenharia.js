// Categoria: Engenharia
// Como adicionar perguntas: ver perguntas/README.md
// Tema NOVO (2026): civil, mecânica e materiais. Só texto — sem media.
module.exports = {
  categoria: "Engenharia",
  perguntas: [
    {
      // Bronze = cobre + estanho. Cobre, ferro e titânio são elementos puros.
      pergunta: "Qual destes materiais é uma LIGA metálica (mistura de metais)?",
      dificuldade: 1,
      opcoes: ["Cobre", "Bronze *", "Ferro", "Titânio"],
    },
    {
      // Betão armado = betão + varões de aço (o aço resiste à tração que o betão não aguenta).
      pergunta: "O betão armado combina betão com varões de que material?",
      dificuldade: 1,
      opcoes: ["Aço *", "Alumínio", "Fibra de vidro", "Cobre"],
    },
    {
      // Imagem decorativa: retrato de Isaac Newton (Kneller, 1689) — Newton é nomeado na pergunta.
      pergunta: "Em mecânica, o que mede a unidade Newton (N)?",
      dificuldade: 1,
      imagem: "eng-newton.jpg",
      opcoes: ["Força *", "Pressão", "Energia", "Potência"],
    },
    {
      // Vigas horizontais carregadas transversalmente trabalham sobretudo à flexão.
      pergunta: "Numa estrutura, as vigas horizontais trabalham sobretudo a que esforço?",
      dificuldade: 3,
      opcoes: ["Flexão *", "Torção", "Tração pura", "Compressão pura"],
    },
    {
      // O triângulo é a única forma indeformável com barras articuladas — base das treliças.
      pergunta: "Que forma geométrica dá rigidez às treliças de pontes e telhados?",
      dificuldade: 2,
      opcoes: ["O triângulo *", "O quadrado", "O hexágono", "O círculo"],
    },
    {
      // Aço = ferro + carbono (até ~2%).
      // Imagem decorativa: siderurgia com faíscas (Redcar) — não mostra nem nomeia o carbono.
      pergunta: "O aço é uma liga de ferro com que elemento?",
      dificuldade: 2,
      imagem: "eng-aco.jpg",
      opcoes: ["Carbono *", "Zinco", "Chumbo", "Silício"],
    },
    {
      // 25 de Abril = suspensa (cabos principais entre torres); Vasco da Gama é atirantada; D. Luís I e Arrábida são em arco.
      pergunta: "Qual destas pontes portuguesas é do tipo SUSPENSA (pendurada em cabos entre torres)?",
      dificuldade: 1,
      opcoes: ["Ponte 25 de Abril *", "Ponte Vasco da Gama", "Ponte D. Luís I", "Ponte da Arrábida"],
    },
    {
      // Dilatação térmica — a razão das juntas de dilatação em pontes e carris.
      pergunta: "Porque é que as pontes têm 'juntas de dilatação'?",
      dificuldade: 1,
      opcoes: ["Porque os materiais dilatam e contraem com a temperatura *", "Para amortecer o barulho do trânsito", "Para deixar passar a água da chuva", "Para facilitar a pintura da estrutura"],
    },
    {
      // Craveira/paquímetro mede décimas de milímetro; fita métrica e nível não têm essa precisão.
      pergunta: "Que instrumento se usa para medir diâmetros e espessuras à décima de milímetro?",
      dificuldade: 2,
      opcoes: ["Craveira (paquímetro) *", "Fita métrica", "Nível de bolha", "Teodolito"],
    },
    {
      // Joseph Aspdin (1824) batizou-o pela semelhança com a pedra calcária da ilha de Portland, Inglaterra.
      pergunta: "O cimento 'Portland' deve o nome a quê?",
      dificuldade: 3,
      opcoes: ["À semelhança com a pedra da ilha de Portland, em Inglaterra *", "À cidade de Portland, nos EUA, onde foi inventado", "Ao engenheiro que o patenteou, William Portland", "Ao porto inglês de onde era exportado"],
    },
  ],
}
