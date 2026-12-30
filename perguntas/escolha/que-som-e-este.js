// Categoria: Que Som É Este?
// Como adicionar perguntas: ver perguntas/README.md
// O som toca na TV (autoplay); nos telemóveis aparece só o ícone 🔊.
// Sons de domínio público/licença livre (Wikimedia Commons) — ver scripts/fetch-sons.sh.
module.exports = {
  categoria: "Que Som É Este?",
  perguntas: [
    {
      // [alta] 'A Portuguesa' (Keil/Lopes de Mendonça) nasceu em 1890, em reação ao Ultimato; o verso era 'contra os bretões'.
      pergunta: "Este hino nasceu em 1890 como canção de protesto contra que país?",
      dificuldade: 2,
      som: "hino-portugal.mp3",
      opcoes: ["Inglaterra *", "Espanha", "França", "Alemanha"],
    },
    {
      // [alta] 'A Marselhesa' foi composta em Estrasburgo por Rouget de Lisle (1792); o nome vem dos voluntários de Marselha que a cantaram em Paris.
      pergunta: "Este hino tem nome de cidade, mas foi composto noutra. Qual?",
      dificuldade: 3,
      som: "hino-franca.mp3",
      opcoes: ["Estrasburgo *", "Marselha", "Paris", "Lyon"],
    },
    {
      // [alta] Deutschlandlied (US Navy Band). Ratoeira: o hino da Áustria também é solene e germânico.
      pergunta: "De que país é este hino?",
      dificuldade: 2,
      som: "hino-alemanha.mp3",
      opcoes: ["Alemanha *", "Áustria", "Países Baixos", "Dinamarca"],
    },
    {
      // [alta] A melodia é 'To Anacreon in Heaven', canção da Anacreontic Society, um clube de cavalheiros londrino do século XVIII.
      pergunta: "A melodia deste hino veio de onde?",
      dificuldade: 3,
      som: "hino-eua.mp3",
      opcoes: [
        "De uma canção de um clube de cavalheiros de Londres *",
        "De um hino religioso alemão",
        "De uma marcha militar francesa",
        "De uma ária de ópera italiana",
      ],
    },
    {
      // [alta] RATOEIRA: é a Ode à Alegria de Beethoven (alemão) — mas como HINO pertence à União Europeia, não à Alemanha.
      pergunta: "Este é o hino oficial... de quê?",
      dificuldade: 1,
      som: "hino-europa.mp3",
      opcoes: ["Da União Europeia *", "Da Alemanha", "Das Nações Unidas", "Dos Jogos Olímpicos"],
    },
    {
      // [alta] Sinfonia n.º 5, 1.º andamento. Ratoeira: a 9.ª é a do 'Hino à Alegria'.
      pergunta: "Esta é a abertura de que sinfonia de Beethoven?",
      dificuldade: 1,
      som: "beethoven5.mp3",
      opcoes: ["A 5.ª *", "A 3.ª", "A 7.ª", "A 9.ª"],
    },
    {
      // [alta] RATOEIRA clássica: meio mundo jura que Für Elise é de Mozart. É de Beethoven (1810).
      pergunta: "Quem compôs esta peça de piano?",
      dificuldade: 2,
      som: "fur-elise.mp3",
      opcoes: ["Beethoven *", "Mozart", "Chopin", "Vivaldi"],
    },
    {
      // [alta] As Quatro Estações, concerto n.º 1 "La primavera", 1.º andamento (John Harrison, CC).
      pergunta: "Isto é 'As Quatro Estações' de Vivaldi. Que estação está a tocar?",
      dificuldade: 2,
      som: "vivaldi-primavera.mp3",
      opcoes: ["Primavera *", "Verão", "Outono", "Inverno"],
    },
    {
      // [alta] Also sprach Zarathustra (R. Strauss). RATOEIRA: toda a gente pensa em Star Wars, mas é 2001.
      pergunta: "Este tema ficou icónico em que filme?",
      dificuldade: 2,
      som: "zarathustra.mp3",
      opcoes: ["2001: A Space Odyssey *", "Star Wars", "Interstellar", "Apocalypse Now"],
    },
    {
      // [alta] O Fortuna, de Carmina Burana (Carl Orff, 1936). RATOEIRA: soa a banda sonora de filme épico/medieval, mas é uma cantata de concerto.
      pergunta: "Como se chama esta obra épica?",
      dificuldade: 2,
      som: "o-fortuna.mp3",
      opcoes: ["Carmina Burana *", "Requiem de Mozart", "A Cavalgada das Valquírias", "Banda sonora de The Lord of the Rings"],
    },
    {
      // [alta] Canção do Toureiro, de Carmen (Bizet). RATOEIRA: Carmen passa-se em Sevilha — mas 'O Barbeiro de Sevilha' é outra ópera.
      pergunta: "Esta ária famosa é de que ópera?",
      dificuldade: 2,
      som: "toureiro.mp3",
      opcoes: ["Carmen *", "O Barbeiro de Sevilha", "La Traviata", "Don Giovanni"],
    },
    {
      // [alta] RATOEIRA: o Nokia tune é o 'Gran Vals' de Francisco Tárrega (1902) para guitarra — a Nokia não o compôs.
      pergunta: "Esta melodia icónica foi originalmente...",
      dificuldade: 3,
      som: "nokia.mp3",
      opcoes: ["Um vals de guitarra de 1902 *", "Composta de raiz pela Nokia", "Uma canção tradicional finlandesa", "O genérico de um anúncio de TV"],
    },
    {
      // [alta] Handshake de modem dial-up (56k). RATOEIRA: o fax faz um som muito parecido.
      pergunta: "Que som é este?",
      dificuldade: 1,
      som: "dialup.mp3",
      opcoes: ["Modem dial-up *", "Fax", "Rádio mal sintonizado", "Impressora matricial"],
    },
    {
      // [alta] ... --- ... — só quem pensar no padrão (3 curtos, 3 longos, 3 curtos) acerta com confiança.
      pergunta: "O que está a ser transmitido neste código Morse?",
      dificuldade: 1,
      som: "morse.mp3",
      opcoes: ["SOS *", "OK", "A palavra 'olá'", "Números, de 1 a 9"],
    },
    {
      // [alta] Smith-Corona Prestige Auto 12 (máquina de escrever elétrica).
      pergunta: "Que máquina faz este som?",
      dificuldade: 1,
      som: "maquina-escrever.mp3",
      opcoes: ["Máquina de escrever *", "Telégrafo", "Caixa registadora", "Teletipo"],
    },
    {
      // [alta] Theremin (a tocar Puccini): instrumento eletrónico que se toca sem tocar, com as mãos no ar.
      pergunta: "Que instrumento é este, que se toca SEM lhe tocar?",
      dificuldade: 2,
      som: "theremin.mp3",
      opcoes: ["Theremin *", "Serra musical", "Ondes Martenot", "Sintetizador"],
    },
    {
      // [media] Canto de baleia-jubarte (gravação científica, PLOS ONE). Som limpo mas menos óbvio que documentário.
      pergunta: "Que animal canta assim?",
      dificuldade: 1,
      som: "baleia.mp3",
      opcoes: ["Baleia-jubarte *", "Golfinho", "Elefante-marinho", "Lobo-marinho"],
    },
    {
      // [alta] Hino Nacional Brasileiro (Francisco Manuel da Silva), gravação instrumental.
      pergunta: "De que país é este hino?",
      dificuldade: 1,
      som: "hino-brasil.mp3",
      opcoes: ["Brasil *", "Argentina", "México", "Colômbia"],
    },
    {
      // [alta] God Save the King — a mesma melodia é o hino do Liechtenstein ("Oben am jungen Rhein").
      pergunta: "Este hino britânico partilha a melodia com o hino nacional de que outro país?",
      dificuldade: 3,
      som: "god-save-king.mp3",
      opcoes: ["Liechtenstein *", "Noruega", "Países Baixos", "Dinamarca"],
    },
    {
      // [media] Kookaburra (Dacelo novaeguineae), gravação ANWC/Commons.
      // REVER: não consegui confirmar o áudio de ouvido — ouvir antes do quiz.
      pergunta: "Que animal australiano 'ri' assim?",
      dificuldade: 2,
      som: "kookaburra.mp3",
      opcoes: ["Kookaburra *", "Dingo", "Casuar", "Diabo-da-Tasmânia"],
    },
    {
      // [alta] A Cavalgada das Valquírias, Wagner — cena dos helicópteros em Apocalypse Now (1979).
      pergunta: "Este tema de Wagner ficou icónico em que filme?",
      dificuldade: 2,
      som: "valquirias.mp3",
      opcoes: ["Apocalypse Now *", "Platoon", "O Caçador", "Nascido a 4 de Julho"],
    },
    {
      // [alta] Tocata e Fuga em ré menor, BWV 565 (Commons). Clip não ouvido: confirmar de ouvido antes do quiz.
      pergunta: "Quem compôs esta peça para órgão, presença habitual em filmes de terror?",
      dificuldade: 2,
      som: "som-tocata.mp3",
      opcoes: ["Bach *", "Händel", "Mozart", "Wagner"],
    },
    {
      // [alta] Final da abertura de 'Guilherme Tell' (banda militar, Commons). Ficou colada ao 'Lone Ranger'; Zorro é a ratoeira. Corte escolhido por análise de volume, não ouvido: confirmar.
      pergunta: "Esta abertura de Rossini é de uma ópera sobre que herói?",
      dificuldade: 2,
      som: "som-abertura-galope.mp3",
      opcoes: ["Guilherme Tell *", "Zorro", "Robin dos Bosques", "D. Quixote"],
    },
    {
      // [alta] Marcha Nupcial de Mendelssohn, música de cena para a peça (1842). Clip não ouvido: confirmar.
      pergunta: "Esta marcha nupcial foi escrita para uma peça de Shakespeare. Qual?",
      dificuldade: 3,
      som: "som-marcha-nupcial.mp3",
      opcoes: ["Sonho de uma Noite de Verão *", "Romeu e Julieta", "Muito Barulho por Nada", "A Fera Amansada"],
    },
    {
      // [alta] Galope infernal de 'Orfeu nos Infernos' (1858). 'A Bela Helena' também é de Offenbach (a ratoeira). Clip não ouvido: confirmar.
      pergunta: "Este 'can-can' vem de que opereta de Offenbach?",
      dificuldade: 3,
      som: "som-cancan.mp3",
      opcoes: ["Orfeu nos Infernos *", "A Bela Helena", "O Morcego", "A Viúva Alegre"],
    },
    {
      // [alta] 'Na Gruta do Rei da Montanha', de 'Peer Gynt' (Musopen/Commons). Clip não ouvido: confirmar.
      pergunta: "Este tema foi escrito por Grieg para uma peça de Ibsen. De que país eram os dois?",
      dificuldade: 2,
      som: "som-gruta.mp3",
      opcoes: ["Noruega *", "Suécia", "Dinamarca", "Finlândia"],
    },
  ],
}
