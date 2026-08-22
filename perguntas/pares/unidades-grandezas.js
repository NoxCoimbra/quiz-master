// Categoria: Unidades & Grandezas
// Como adicionar perguntas: ver perguntas/README.md
// Lógica da armadilha: unidade SI → grandeza física que mede. Cada unidade
// mede exatamente uma grandeza da lista — qualquer troca é falsa. Pares
// vizinhos (Lúmen/Lux/Candela) são a armadilha deliberada. Gray e Weber
// ficaram de fora para evitar discussões Gray-vs-Sievert e Tesla-vs-Weber.
// NOTA: gerado por IA (fase de escrita), definições SI canónicas.
module.exports = {
  categoria: "Unidades & Grandezas",
  perguntas: [
    // [alta] 1 Pa = 1 N/m².
    { esquerda: "Pascal", direita: "Pressão" },
    // [alta] Unidade SI de energia (e trabalho — que de propósito não entra na lista).
    { esquerda: "Joule", direita: "Energia" },
    // [alta] 1 W = 1 J/s.
    { esquerda: "Watt", direita: "Potência" },
    // [alta] Ciclos por segundo.
    { esquerda: "Hertz", direita: "Frequência" },
    // [alta] Lei de Ohm: R = U/I.
    { esquerda: "Ohm", direita: "Resistência elétrica" },
    // [alta] Também chamada diferença de potencial.
    { esquerda: "Volt", direita: "Tensão elétrica" },
    // [alta] Uma das 7 unidades de base do SI.
    { esquerda: "Ampere", direita: "Corrente elétrica" },
    // [alta] 1 C = 1 A·s.
    { esquerda: "Coulomb", direita: "Carga elétrica" },
    // [alta] Capacidade de um condensador (capacitância).
    { esquerda: "Farad", direita: "Capacidade elétrica" },
    // [alta] Indutância de uma bobina.
    { esquerda: "Henry", direita: "Indutância" },
    // [alta] Densidade de fluxo magnético — no dia a dia, a força do campo magnético (o fluxo/Weber ficou fora da lista).
    { esquerda: "Tesla", direita: "Campo magnético" },
    // [alta] Fluxo luminoso total de uma fonte — não confundir com o Lux.
    { esquerda: "Lúmen", direita: "Fluxo luminoso" },
    // [alta] 1 lx = 1 lm/m² — luz que CHEGA a uma superfície.
    { esquerda: "Lux", direita: "Iluminância" },
    // [alta] Unidade de base do SI para a intensidade luminosa de uma fonte.
    { esquerda: "Candela", direita: "Intensidade luminosa" },
    // [alta] Dose de radiação ponderada pelo efeito biológico (o Gray ficou fora da lista).
    { esquerda: "Sievert", direita: "Dose equivalente" },
    // [alta] Unidade de base do SI: 6,022×10²³ entidades.
    { esquerda: "Mol", direita: "Quantidade de matéria" },
  ],
}
