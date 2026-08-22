// Categoria: Moedas Pré-Euro
// Como adicionar perguntas: ver perguntas/README.md
// Lógica da armadilha: país → moeda que usava antes do euro. Moedas com nome
// repetido entre países da lista levam o gentílico (marco alemão/finlandês,
// libra irlandesa/cipriota, coroa estoniana/eslovaca) para nenhuma troca ser
// verdadeira. Portugal→Escudo ficou de fora por ser demasiado fácil cá.
// NOTA: gerado por IA (fase de escrita), fact-check corrido nos casos duvidosos.
module.exports = {
  categoria: "Moedas Pré-Euro",
  perguntas: [
    // [alta] Peseta, 1868-2002.
    { esquerda: "Espanha", direita: "Peseta" },
    // [alta] Deutsche Mark; com gentílico por causa do marco finlandês na lista.
    { esquerda: "Alemanha", direita: "Marco alemão" },
    // [alta] Markka, 1860-2002 (Wikipédia PT: "marco finlandês").
    { esquerda: "Finlândia", direita: "Marco finlandês" },
    // [alta] Lira italiana; Malta (lira maltesa) fica fora da lista.
    { esquerda: "Itália", direita: "Lira" },
    // [alta] A moeda mais antiga da Europa, substituída em 2002.
    { esquerda: "Grécia", direita: "Dracma" },
    // [alta] Florim neerlandês (gulden), até 2002 (Wikipédia PT).
    { esquerda: "Países Baixos", direita: "Florim" },
    // [alta] Xelim austríaco, 1945-2002 (Wikipédia PT).
    { esquerda: "Áustria", direita: "Xelim" },
    // [alta] Franco francês; Bélgica e Luxemburgo (outros francos) ficam fora da lista.
    { esquerda: "França", direita: "Franco" },
    // [alta] Punt; com gentílico por causa da libra cipriota na lista.
    { esquerda: "Irlanda", direita: "Libra irlandesa" },
    // [alta] Entrou no euro em 2008.
    { esquerda: "Chipre", direita: "Libra cipriota" },
    // [alta] Tolar, 1991-2007 — o primeiro alargamento do euro (Wikipédia PT).
    { esquerda: "Eslovénia", direita: "Tolar" },
    // [alta] Lats, substituído em 2014.
    { esquerda: "Letónia", direita: "Lats" },
    // [alta] Litas, substituído em 2015 — o último alargamento até à Croácia.
    { esquerda: "Lituânia", direita: "Litas" },
    // [alta] Kuna ("marta" em croata), substituída em 2023.
    { esquerda: "Croácia", direita: "Kuna" },
    // [alta] Kroon; com gentílico por causa da coroa eslovaca na lista.
    { esquerda: "Estónia", direita: "Coroa estoniana" },
    // [alta] Koruna, substituída em 2009.
    { esquerda: "Eslováquia", direita: "Coroa eslovaca" },
  ],
}
