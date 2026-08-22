// Categoria: Marcas & Origens
// Como adicionar perguntas: ver perguntas/README.md
// Lógica da armadilha: marca → país onde NASCEU (não onde está a sede ou o
// dono atual). Um só país por marca e cada país aparece uma única vez —
// qualquer troca é falsa. As melhores armadilhas são origens contraintuitivas
// (Häagen-Dazs, Fanta, Parfois).
// NOTA: gerado por IA (fase de escrita), fact-check corrido nos casos duvidosos.
module.exports = {
  categoria: "Marcas & Origens",
  perguntas: [
    // [alta] Fundada em 1865 como fábrica de papel na cidade de Nokia.
    { esquerda: "Nokia", direita: "Finlândia" },
    // [alta] Ole Kirk Christiansen, Billund, 1932. "Leg godt" = brincar bem.
    { esquerda: "Lego", direita: "Dinamarca" },
    // [alta] Dietrich Mateschitz, 1984/87 — inspirada num energético tailandês, mas a marca é austríaca.
    { esquerda: "Red Bull", direita: "Áustria" },
    // REVER: criada em 1940 pela Coca-Cola alemã (Max Keith) por causa do embargo; a dona atual é americana — "origem" defensável mas pode gerar discussão.
    { esquerda: "Fanta", direita: "Alemanha" },
    // [alta] Daniel Ek e Martin Lorentzon, Estocolmo, 2006.
    { esquerda: "Spotify", direita: "Suécia" },
    // [alta] Marca da Nestlé, nascida em Vevey em 1986.
    { esquerda: "Nespresso", direita: "Suíça" },
    // [alta] Eindhoven, 1891 — começou a fazer lâmpadas.
    { esquerda: "Philips", direita: "Países Baixos" },
    // [alta] Quioto, 1889 — começou a fazer cartas de jogar hanafuda.
    { esquerda: "Nintendo", direita: "Japão" },
    // [alta] Fundada em Pequim em 1984 (como Legend).
    { esquerda: "Lenovo", direita: "China" },
    // [alta] Société Bic, de Marcel Bich, Clichy, 1945.
    { esquerda: "Bic", direita: "França" },
    // [alta] Enric Bernat, 1958 — o logótipo é de Salvador Dalí.
    { esquerda: "Chupa Chups", direita: "Espanha" },
    // [alta] Mladá Boleslav, 1895 — pt-PT: Chéquia.
    { esquerda: "Škoda", direita: "Chéquia" },
    // [alta] Evgeny Kaspersky, Moscovo, 1997.
    { esquerda: "Kaspersky", direita: "Rússia" },
    // [alta] Cervecería Modelo, Cidade do México, 1925.
    { esquerda: "Corona", direita: "México" },
    // [alta] O nome soa dinamarquês mas foi inventado: Reuben Mattus criou a marca no Bronx (1960).
    { esquerda: "Häagen-Dazs", direita: "Estados Unidos" },
    // [alta] Manuela Medeiros abriu a 1.ª loja na Rua de Santa Catarina, Porto, em 1994 — o nome francês engana.
    { esquerda: "Parfois", direita: "Portugal" },
    // [alta] Arthur Guinness, Dublin, 1759 — contrato de arrendamento de 9000 anos.
    { esquerda: "Guinness", direita: "Irlanda" },
    // REVER: fundada em Santiago de Cuba em 1862; a sede mudou para as Bermudas após a revolução — "origem" é Cuba.
    { esquerda: "Bacardi", direita: "Cuba" },
  ],
}
