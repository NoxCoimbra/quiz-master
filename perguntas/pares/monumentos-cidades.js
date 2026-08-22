// Categoria: Monumentos & Cidades
// Como adicionar perguntas: ver perguntas/README.md
// Lógica da armadilha: monumento → cidade onde está. Cada cidade aparece uma
// só vez e nenhum monumento da lista existe noutra cidade da lista — qualquer
// troca é falsa. Óbvios (Torre Eiffel, Coliseu, Big Ben) ficaram de fora.
// NOTA: gerado por IA (fase de escrita), fact-check corrido nos casos duvidosos.
module.exports = {
  categoria: "Monumentos & Cidades",
  perguntas: [
    // [alta] Palácio nasrida do século XIII-XIV, na colina sobre Granada.
    { esquerda: "Alhambra", direita: "Granada" },
    // [alta] A Mesquita-Catedral omíada, com a floresta de colunas.
    { esquerda: "Mesquita-Catedral", direita: "Córdova" },
    // [alta] Basílica de Justiniano (532-537), depois mesquita e museu.
    { esquerda: "Santa Sofia", direita: "Istambul" },
    // [alta] Fica em Agra, não em Deli — armadilha clássica.
    { esquerda: "Taj Mahal", direita: "Agra" },
    // [alta] Ponte gótica de 1357 sobre o Vltava, com as estátuas barrocas.
    { esquerda: "Ponte Carlos", direita: "Praga" },
    // [alta] Fundado por Catarina, a Grande, no Palácio de Inverno.
    { esquerda: "Museu Hermitage", direita: "São Petersburgo" },
    // [alta] O teatro de ópera mais famoso do mundo, inaugurado em 1778.
    { esquerda: "La Scala", direita: "Milão" },
    // [alta] A ponte mais antiga sobre o Grande Canal.
    { esquerda: "Ponte de Rialto", direita: "Veneza" },
    // [alta] Estátua de 1913 inspirada em Andersen, no porto da cidade.
    { esquerda: "Pequena Sereia", direita: "Copenhaga" },
    // [alta] Construído para a Expo 58; cristal de ferro ampliado 165 mil milhões de vezes.
    { esquerda: "Atomium", direita: "Bruxelas" },
    // [alta] Construída para a Feira Mundial de 1962.
    { esquerda: "Space Needle", direita: "Seattle" },
    // [alta] Torres gémeas de 452 m, as mais altas do mundo até 2004.
    { esquerda: "Torres Petronas", direita: "Kuala Lumpur" },
    // [alta] A canónica é a de Évora ("Nós ossos que aqui estamos..."); as de Faro e Campo Maior ficam fora da lista.
    { esquerda: "Capela dos Ossos", direita: "Évora" },
    // [alta] Sede templária com a Charola e a janela manuelina do capítulo.
    { esquerda: "Convento de Cristo", direita: "Tomar" },
    // [alta] Santuário barroco com o escadório; o Sameiro fica fora da lista.
    { esquerda: "Bom Jesus do Monte", direita: "Braga" },
    // [alta] Fica em Almada, não em Lisboa — armadilha clássica.
    { esquerda: "Cristo Rei", direita: "Almada" },
  ],
}
