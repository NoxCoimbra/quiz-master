// Categoria: Que Som É Este?
// Como adicionar perguntas: ver perguntas/README.md
// O som toca na TV (autoplay); nos telemóveis aparece só o ícone 🔊.
// Sons de domínio público/licença livre (Wikimedia Commons) — ver scripts/fetch-sons.sh.
module.exports = {
  categoria: "Que Som É Este?",
  perguntas: [
    {
      // [alta] A Portuguesa — abre-se com uma fácil para aquecer.
      pergunta: "Que hino é este?",
      som: "hino-portugal.mp3",
      opcoes: ["Portugal *", "Brasil", "Espanha", "Itália"],
    },
    {
      // [alta] La Marseillaise (instrumental, arranjo Berlioz, Musopen).
      pergunta: "De que país é este hino?",
      som: "hino-franca.mp3",
      opcoes: ["França *", "Bélgica", "Itália", "Suíça"],
    },
    {
      // [alta] Deutschlandlied (US Navy Band). Ratoeira: o hino da Áustria também é solene e germânico.
      pergunta: "De que país é este hino?",
      som: "hino-alemanha.mp3",
      opcoes: ["Alemanha *", "Áustria", "Países Baixos", "Dinamarca"],
    },
    {
      // [alta] The Star-Spangled Banner (US Navy Band).
      pergunta: "De que país é este hino?",
      som: "hino-eua.mp3",
      opcoes: ["Estados Unidos *", "Reino Unido", "Canadá", "Rússia"],
    },
    {
      // [alta] RATOEIRA: é a Ode à Alegria de Beethoven (alemão) — mas como HINO pertence à União Europeia, não à Alemanha.
      pergunta: "Este é o hino oficial... de quê?",
      som: "hino-europa.mp3",
      opcoes: ["Da União Europeia *", "Da Alemanha", "Das Nações Unidas", "Dos Jogos Olímpicos"],
    },
    {
      // [alta] Sinfonia n.º 5 de Beethoven, 1.º andamento — o "pa-pa-pa-PÁM".
      pergunta: "Quem compôs isto?",
      som: "beethoven5.mp3",
      opcoes: ["Beethoven *", "Mozart", "Bach", "Wagner"],
    },
    {
      // [alta] RATOEIRA clássica: meio mundo jura que Für Elise é de Mozart. É de Beethoven (1810).
      pergunta: "Quem compôs esta peça de piano?",
      som: "fur-elise.mp3",
      opcoes: ["Beethoven *", "Mozart", "Chopin", "Vivaldi"],
    },
    {
      // [alta] As Quatro Estações, concerto n.º 1 "La primavera", 1.º andamento (John Harrison, CC).
      pergunta: "Isto é 'As Quatro Estações' de Vivaldi. Que estação está a tocar?",
      som: "vivaldi-primavera.mp3",
      opcoes: ["Primavera *", "Verão", "Outono", "Inverno"],
    },
    {
      // [alta] Also sprach Zarathustra (R. Strauss). RATOEIRA: toda a gente pensa em Star Wars, mas é 2001.
      pergunta: "Este tema ficou icónico em que filme?",
      som: "zarathustra.mp3",
      opcoes: ["2001: A Space Odyssey *", "Star Wars", "Interstellar", "Apocalypse Now"],
    },
    {
      // [alta] O Fortuna, de Carmina Burana (Carl Orff, 1936). RATOEIRA: soa a banda sonora de filme épico/medieval, mas é uma cantata de concerto.
      pergunta: "Como se chama esta obra épica?",
      som: "o-fortuna.mp3",
      opcoes: ["Carmina Burana *", "Requiem de Mozart", "A Cavalgada das Valquírias", "Banda sonora de The Lord of the Rings"],
    },
    {
      // [alta] Canção do Toureiro, de Carmen (Bizet). RATOEIRA: Carmen passa-se em Sevilha — mas 'O Barbeiro de Sevilha' é outra ópera.
      pergunta: "Esta ária famosa é de que ópera?",
      som: "toureiro.mp3",
      opcoes: ["Carmen *", "O Barbeiro de Sevilha", "La Traviata", "Don Giovanni"],
    },
    {
      // [alta] RATOEIRA: o Nokia tune é o 'Gran Vals' de Francisco Tárrega (1902) para guitarra — a Nokia não o compôs.
      pergunta: "Esta melodia icónica foi originalmente...",
      som: "nokia.mp3",
      opcoes: ["Um vals de guitarra de 1902 *", "Composta de raiz pela Nokia", "Uma canção tradicional finlandesa", "O genérico de um anúncio de TV"],
    },
    {
      // [alta] Handshake de modem dial-up (56k). RATOEIRA: o fax faz um som muito parecido.
      pergunta: "Que som é este?",
      som: "dialup.mp3",
      opcoes: ["Modem dial-up *", "Fax", "Rádio mal sintonizado", "Impressora matricial"],
    },
    {
      // [alta] ... --- ... — só quem pensar no padrão (3 curtos, 3 longos, 3 curtos) acerta com confiança.
      pergunta: "O que está a ser transmitido neste código Morse?",
      som: "morse.mp3",
      opcoes: ["SOS *", "OK", "A palavra 'olá'", "Números, de 1 a 9"],
    },
    {
      // [alta] Smith-Corona Prestige Auto 12 (máquina de escrever elétrica).
      pergunta: "Que máquina faz este som?",
      som: "maquina-escrever.mp3",
      opcoes: ["Máquina de escrever *", "Telégrafo", "Caixa registadora", "Teletipo"],
    },
    {
      // [alta] Theremin (a tocar Puccini): instrumento eletrónico que se toca sem tocar, com as mãos no ar.
      pergunta: "Que instrumento é este, que se toca SEM lhe tocar?",
      som: "theremin.mp3",
      opcoes: ["Theremin *", "Serra musical", "Ondes Martenot", "Sintetizador"],
    },
    {
      // [media] Canto de baleia-jubarte (gravação científica, PLOS ONE). Som limpo mas menos óbvio que documentário.
      pergunta: "Que animal canta assim?",
      som: "baleia.mp3",
      opcoes: ["Baleia-jubarte *", "Golfinho", "Elefante-marinho", "Lobo-marinho"],
    },
    {
      // [alta] Hino Nacional Brasileiro (Francisco Manuel da Silva), gravação instrumental.
      pergunta: "De que país é este hino?",
      som: "hino-brasil.mp3",
      opcoes: ["Brasil *", "Argentina", "México", "Colômbia"],
    },
    {
      // [alta] God Save the King — a mesma melodia é o hino do Liechtenstein ("Oben am jungen Rhein").
      pergunta: "Este hino britânico partilha a melodia com o hino nacional de que outro país?",
      som: "god-save-king.mp3",
      opcoes: ["Liechtenstein *", "Noruega", "Países Baixos", "Dinamarca"],
    },
    {
      // [media] Kookaburra (Dacelo novaeguineae), gravação ANWC/Commons.
      // REVER: não consegui confirmar o áudio de ouvido — ouvir antes do quiz.
      pergunta: "Que animal australiano 'ri' assim?",
      som: "kookaburra.mp3",
      opcoes: ["Kookaburra *", "Dingo", "Casuar", "Diabo-da-Tasmânia"],
    },
    {
      // [alta] A Cavalgada das Valquírias, Wagner — cena dos helicópteros em Apocalypse Now (1979).
      pergunta: "Este tema de Wagner ficou icónico em que filme?",
      som: "valquirias.mp3",
      opcoes: ["Apocalypse Now *", "Platoon", "O Caçador", "Nascido a 4 de Julho"],
    },
  ],
}
