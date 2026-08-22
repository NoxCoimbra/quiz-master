// Categoria: Cinema & TV (ronda O Intérprete — estilo Taboo)
// O alvo marca-se com * nas opções; "proibidas" são as palavras que tornariam
// a descrição trivial (o descritor não as pode dizer — a sala polícia).
// Regra de ouro: os distratores têm de ser CONFUNDÍVEIS com o alvo (mesmo nicho),
// para o intérprete ter de descrever o detalhe distintivo, não a categoria.
module.exports = {
  categoria: "Cinema & TV",
  perguntas: [
    {
      pergunta: "Quem é esta pessoa?",
      opcoes: ["Leonardo DiCaprio *", "Brad Pitt", "Matt Damon", "Johnny Depp", "Tom Cruise", "Jake Gyllenhaal"],
      proibidas: ["Titanic", "Óscar", "urso", "Jack", "namoradas"],
    },
    {
      pergunta: "Quem é esta pessoa?",
      opcoes: ["Meryl Streep *", "Glenn Close", "Cate Blanchett", "Nicole Kidman", "Judi Dench", "Helen Mirren"],
      proibidas: ["Óscares", "Diabo Veste Prada", "atriz", "nomeações", "Mamma Mia"],
    },
    {
      pergunta: "Quem é esta pessoa?",
      opcoes: ["Tom Cruise *", "Tom Hanks", "Brad Pitt", "Keanu Reeves", "Will Smith", "Matt Damon"],
      proibidas: ["Missão Impossível", "Top Gun", "cientologia", "acrobacias", "baixo"],
    },
    {
      pergunta: "Quem é esta pessoa?",
      opcoes: ["Quentin Tarantino *", "Martin Scorsese", "Christopher Nolan", "Guy Ritchie", "Robert Rodriguez", "David Fincher"],
      proibidas: ["Pulp Fiction", "Kill Bill", "sangue", "violência", "realizador"],
    },
    {
      pergunta: "Quem é esta pessoa?",
      opcoes: ["Alfred Hitchcock *", "Stanley Kubrick", "Orson Welles", "Fritz Lang", "Billy Wilder", "Roman Polanski"],
      proibidas: ["suspense", "Psico", "chuveiro", "pássaros", "silhueta"],
    },
    {
      pergunta: "Quem é esta pessoa?",
      opcoes: ["Charlie Chaplin *", "Buster Keaton", "Harold Lloyd", "Stan Laurel", "Oliver Hardy", "Sr. Bean"],
      proibidas: ["mudo", "bigode", "bengala", "vagabundo", "chapéu"],
    },
    {
      pergunta: "Quem é esta pessoa?",
      opcoes: ["Robin Williams *", "Jim Carrey", "Eddie Murphy", "Steve Martin", "Ben Stiller", "Adam Sandler"],
      proibidas: ["Mrs. Doubtfire", "génio", "Jumanji", "comediante", "improviso"],
    },
    {
      pergunta: "Quem é esta pessoa?",
      opcoes: ["Jim Carrey *", "Robin Williams", "Eddie Murphy", "Adam Sandler", "Mike Myers", "Rowan Atkinson"],
      proibidas: ["Máscara", "Ace Ventura", "caretas", "borracha", "Truman"],
    },
    {
      pergunta: "Quem é esta pessoa?",
      opcoes: ["Morgan Freeman *", "Denzel Washington", "Samuel L. Jackson", "Will Smith", "Idris Elba", "Forest Whitaker"],
      proibidas: ["voz", "narrador", "Deus", "Shawshank", "sardas"],
    },
    // REVER: Raul Solnado pode ser distante para público <30; proibidas assentam
    // no sketch "A Guerra de 1908" e no Teatro Villaret — confirmar receção.
    {
      pergunta: "Quem é esta pessoa?",
      opcoes: ["Raul Solnado *", "Nicolau Breyner", "Camilo de Oliveira", "Herman José", "Vasco Santana", "António Silva"],
      proibidas: ["guerra", "humorista", "Villaret", "1908", "comédia"],
    },
    {
      pergunta: "Quem é esta pessoa?",
      opcoes: ["Joaquim de Almeida *", "Diogo Morgado", "Marco d'Almeida", "Ricardo Pereira", "Nuno Lopes", "José Fidalgo"],
      proibidas: ["Hollywood", "vilão", "ator português", "Velocidade Furiosa", "sotaque"],
    },
    {
      pergunta: "Que filme é este?",
      opcoes: ["Titanic *", "Pearl Harbor", "Poseidon", "A Tempestade Perfeita", "O Náufrago", "Master and Commander"],
      proibidas: ["barco", "iceberg", "DiCaprio", "afundar", "Rose"],
    },
    {
      pergunta: "Que filme é este?",
      opcoes: ["Star Wars *", "Star Trek", "Guardiões da Galáxia", "Duna", "Battlestar Galactica", "Stargate"],
      proibidas: ["espada laser", "Força", "Darth Vader", "Jedi", "galáxia"],
    },
    {
      pergunta: "Que filme é este?",
      opcoes: ["Regresso ao Futuro *", "O Exterminador Implacável", "Interstellar", "A Máquina do Tempo", "Looper", "Tenet"],
      proibidas: ["DeLorean", "viagem no tempo", "Marty", "Doc", "88"],
    },
    {
      pergunta: "Que filme é este?",
      opcoes: ["Tubarão *", "Deep Blue Sea", "Sharknado", "Moby Dick", "Piranha", "Anaconda"],
      proibidas: ["Spielberg", "praia", "barbatana", "música", "Amity"],
    },
    {
      pergunta: "Que série é esta?",
      opcoes: ["Friends *", "How I Met Your Mother", "Seinfeld", "The Big Bang Theory", "New Girl", "Brooklyn Nine-Nine"],
      proibidas: ["café", "Ross", "Rachel", "Nova Iorque", "sofá"],
    },
    {
      pergunta: "Que série é esta?",
      opcoes: ["La Casa de Papel *", "Ozark", "Breaking Bad", "Lupin", "Élite", "Vis a Vis"],
      proibidas: ["assalto", "Professor", "macacões", "Dalí", "Bella Ciao"],
    },
    {
      pergunta: "Que série é esta?",
      opcoes: ["Stranger Things *", "Dark", "Ficheiros Secretos", "Sobrenatural", "Riverdale", "Wednesday"],
      proibidas: ["Eleven", "Mundo Invertido", "Demogorgon", "anos 80", "Hawkins"],
    },
    {
      pergunta: "Que série é esta?",
      opcoes: ["Morangos com Açúcar *", "Rebelde Way", "Floribella", "Uma Aventura", "O Bando dos Quatro", "Chiquititas"],
      proibidas: ["TVI", "escola", "juventude", "verão", "colégio"],
    },
    {
      pergunta: "Que programa é este?",
      opcoes: ["Gato Fedorento *", "Os Contemporâneos", "Herman Enciclopédia", "Conversa da Treta", "Estado de Graça", "Donos Disto Tudo"],
      proibidas: ["Ricardo Araújo Pereira", "humor", "sketches", "Zé Diogo Quintela", "Miguel Góis"],
    },
    {
      pergunta: "Que programa é este?",
      opcoes: ["O Preço Certo *", "A Roda da Sorte", "Quem Quer Ser Milionário", "Joker", "O Elo Mais Fraco", "1, 2, 3"],
      proibidas: ["Fernando Mendes", "montra", "euros", "RTP", "concorrentes"],
    },
    {
      pergunta: "Quem é esta pessoa?",
      opcoes: ["Steven Spielberg *", "George Lucas", "James Cameron", "Ridley Scott", "Peter Jackson", "Robert Zemeckis"],
      proibidas: ["E.T.", "Tubarão", "Jurassic Park", "realizador", "Indiana Jones"],
    },
    {
      pergunta: "Quem é esta pessoa?",
      opcoes: ["Bruce Lee *", "Jackie Chan", "Jet Li", "Chuck Norris", "Van Damme", "Tony Jaa"],
      proibidas: ["kung fu", "artes marciais", "Dragão", "nunchaku", "China"],
    },
    {
      pergunta: "Quem é esta pessoa?",
      opcoes: ["Jackie Chan *", "Bruce Lee", "Jet Li", "Chuck Norris", "Van Damme", "Donnie Yen"],
      proibidas: ["kung fu", "acrobacias", "Rush Hour", "comédia", "Hong Kong"],
    },
    {
      pergunta: "Que filme é este?",
      opcoes: ["Ghost - O Espírito do Amor *", "O Sexto Sentido", "Cidade dos Anjos", "P.S. I Love You", "Uma Questão de Tempo", "Os Outros"],
      proibidas: ["oleiro", "barro", "Patrick Swayze", "Demi Moore", "fantasma"],
    },
    {
      pergunta: "Que programa é este?",
      opcoes: ["Big Brother *", "Casa dos Segredos", "Survivor", "A Quinta", "Love on Top", "O Triângulo"],
      proibidas: ["reality show", "casa", "câmaras", "expulsão", "concorrentes"],
    },
  ],
}
