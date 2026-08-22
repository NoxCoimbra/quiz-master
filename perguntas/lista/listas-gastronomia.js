// Categoria: Listas (ronda A Cadeia) — tema GASTRONOMIA
// Formato: certas = pertencem à lista · intrusos = NÃO pertencem (as ratoeiras).
module.exports = {
  categoria: "Listas",
  perguntas: [
    {
      // Receitas de bacalhau verdadeiras (à Zé do Pipo é do Porto). Intrusos: "à qualquer
      // coisa" gastronómico sem bacalhau — Bulhão Pato são AMÊIJOAS, Marrare é BIFE,
      // Belle Meunière é linguado com manteiga.
      pergunta: "Receitas tradicionais de BACALHAU",
      certas: ["À Brás", "À Gomes de Sá", "Com natas", "À Zé do Pipo", "À Lagareiro", "Espiritual"],
      intrusos: ["À Bulhão Pato", "À Marrare", "À Belle Meunière"],
    },
    {
      // Doces de origem conventual (os Pastéis de Belém nasceram no Mosteiro dos Jerónimos).
      // Intrusos: o Bolo Rei veio de FRANÇA (galette des rois), o salame de chocolate e o
      // arroz doce são doçaria caseira, não de convento.
      pergunta: "Doces de origem CONVENTUAL",
      certas: ["Pastel de Tentúgal", "Toucinho do Céu", "Barriga de Freira", "Papos de Anjo", "Pastéis de Belém"],
      intrusos: ["Bolo Rei", "Salame de chocolate", "Arroz doce"],
    },
    {
      // Queijos DOP. Intrusos: Limiano e Terra Nostra são MARCAS industriais, o Flamengo é
      // um estilo (de origem holandesa) — nenhum é denominação protegida.
      pergunta: "Queijos portugueses com DOP",
      certas: ["Serra da Estrela", "Azeitão", "Serpa", "Nisa", "Rabaçal", "São Jorge"],
      intrusos: ["Limiano", "Terra Nostra", "Flamengo"],
    },
    {
      // Castas portuguesas. Intrusos: Mencía e Godello são galegas, Verdejo é de Rueda —
      // uvas ibéricas da porta ao lado, mas não nossas.
      pergunta: "CASTAS de uva portuguesas",
      certas: ["Touriga Nacional", "Baga", "Encruzado", "Arinto", "Fernão Pires", "Trincadeira"],
      intrusos: ["Mencía", "Godello", "Verdejo"],
    },
    {
      // Enchidos portugueses. Intrusos: mortadela e salame são ITALIANOS, a sobrasada é
      // maiorquina — charcutaria de balcão que se mistura toda.
      pergunta: "ENCHIDOS tradicionais portugueses",
      certas: ["Alheira", "Farinheira", "Morcela", "Paio", "Salpicão"],
      intrusos: ["Mortadela", "Salame", "Sobrasada"],
    },
    {
      // Regiões demarcadas portuguesas (Colares e Carcavelos são as minúsculas históricas).
      // Intrusos: Ribera del DUERO é a ratoeira de nome (é o Douro... espanhol), Rioja e
      // Jerez idem — tudo Espanha.
      pergunta: "Regiões VINHATEIRAS portuguesas",
      certas: ["Dão", "Bairrada", "Colares", "Carcavelos", "Bucelas", "Madeira"],
      intrusos: ["Ribera del Duero", "Rioja", "Jerez"],
    },
    {
      // Cocktails de rum. Intrusos: a Margarita é TEQUILA, a Caipirinha é CACHAÇA (não,
      // cachaça não é rum brasileiro), o Moscow Mule é vodka.
      pergunta: "Cocktails feitos com RUM",
      certas: ["Mojito", "Daiquiri", "Piña Colada", "Cuba Libre", "Mai Tai"],
      intrusos: ["Margarita", "Caipirinha", "Moscow Mule"],
    },
    {
      // Tipos de massa. Intrusos: focaccia e ciabatta são PÃES, a burrata é QUEIJO —
      // italiano tudo, massa nada.
      pergunta: "Tipos de MASSA italiana",
      certas: ["Tagliatelle", "Fusilli", "Rigatoni", "Orecchiette", "Pappardelle", "Farfalle"],
      intrusos: ["Focaccia", "Burrata", "Ciabatta"],
    },
    {
      // Queijos franceses. Intrusos: o Gouda é HOLANDÊS, o Manchego é espanhol, o Feta é
      // grego — a tábua de queijos internacional baralha toda a gente.
      pergunta: "Queijos FRANCESES",
      certas: ["Brie", "Camembert", "Roquefort", "Comté", "Reblochon"],
      intrusos: ["Gouda", "Manchego", "Feta"],
    },
    {
      // Botanicamente são frutos (têm sementes e vêm da flor). Intrusos: a batata é
      // TUBÉRCULO, a cenoura é RAIZ, a cebola é BOLBO — legumes de verdade.
      pergunta: "São tecnicamente FRUTOS (botânica)",
      certas: ["Tomate", "Abacate", "Pepino", "Curgete", "Beringela", "Malagueta"],
      intrusos: ["Batata", "Cenoura", "Cebola"],
    },
    {
      // Bebidas espirituosas portuguesas (a Macieira é o brandy português de 1885; a
      // bagaceira é a nossa aguardente de bagaço). Intrusos: o Orujo é o bagaço GALEGO,
      // o Pacharán é navarro, o Limoncello é italiano.
      pergunta: "Bebidas espirituosas PORTUGUESAS",
      certas: ["Ginjinha", "Medronho", "Amêndoa Amarga", "Macieira", "Bagaceira"],
      intrusos: ["Orujo", "Pacharán", "Limoncello"],
    },
    {
      // Sopas portuguesas (o gaspacho ALENTEJANO é nosso, com pão e orégãos). Intrusos: o
      // Salmorejo é o primo andaluz (a ratoeira fina), o Minestrone é italiano, a
      // Vichyssoise é francesa.
      pergunta: "Sopas TRADICIONAIS portuguesas",
      certas: ["Caldo verde", "Sopa da pedra", "Açorda alentejana", "Gaspacho alentejano", "Sopa de cação", "Canja de galinha"],
      intrusos: ["Salmorejo", "Minestrone", "Vichyssoise"],
    },
    {
      // Cervejas portuguesas (a Melo Abreu é a "Especial" dos Açores, a Coral é da Madeira).
      // Intrusos: a Estrella Galicia está em todas as esplanadas cá mas é GALEGA; Mahou e
      // Cruzcampo são espanholas.
      pergunta: "Cervejas PORTUGUESAS",
      certas: ["Super Bock", "Sagres", "Cristal", "Coral", "Musa", "Melo Abreu"],
      intrusos: ["Estrella Galicia", "Mahou", "Cruzcampo"],
    },
    {
      // Nomes portugueses de café (o pingo é do Porto, a carioca é café fraco). Intrusos:
      // o cortado é ESPANHOL, o cappuccino italiano, o flat white australiano.
      pergunta: "Formas PORTUGUESAS de pedir café",
      certas: ["Bica", "Garoto", "Galão", "Abatanado", "Carioca", "Pingo"],
      intrusos: ["Cortado", "Cappuccino", "Flat white"],
    },
    {
      // Petiscos de tasca portuguesa. Intrusos: patatas bravas e pintxos são ESPANHÓIS,
      // a esqueixada é catalã — balcão ibérico, país errado.
      pergunta: "PETISCOS de tasca portuguesa",
      certas: ["Pica-pau", "Moelas", "Peixinhos da horta", "Caracóis", "Pataniscas", "Salada de orelha"],
      intrusos: ["Patatas bravas", "Pintxos", "Esqueixada"],
    },
  ],
}
