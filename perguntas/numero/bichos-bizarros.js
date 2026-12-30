// Ronda O Salto. Formato e regras: ver perguntas/README.md
module.exports = {
  categoria: 'Bichos em Números',
  perguntas: [
    // 2 compostos + 3 ocelos
    { pergunta: 'Quantos olhos tem uma abelha?', resposta: 5, unidade: 'olhos', min: 1, max: 20, passo: 1 },
    // Tripedalia cystophora: 4 ropálios com 6 olhos cada
    { pergunta: 'Quantos olhos tem a medusa-caixa Tripedalia cystophora?', resposta: 24, unidade: 'olhos', min: 0, max: 100, passo: 1 },
    // 30 dentes na dentição definitiva
    { pergunta: 'Quantos dentes tem um gato adulto?', resposta: 30, unidade: 'dentes', min: 10, max: 80, passo: 1 },
    // 42 dentes na dentição definitiva
    { pergunta: 'Quantos dentes tem, normalmente, um cão adulto?', resposta: 42, unidade: 'dentes', min: 20, max: 50, passo: 1 },
    // 39 pares
    { pergunta: 'Quantos cromossomas tem um cão?', resposta: 78, unidade: 'cromossomas', min: 10, max: 100, passo: 1 },
    // cerca de 22 meses, a mais longa dos mamíferos
    { pergunta: 'Quantos meses dura, aproximadamente, a gravidez de uma elefanta?', resposta: 22, unidade: 'meses', min: 3, max: 30, passo: 1 },
    // 14 vértebras cervicais permitem rodar até 270° para cada lado
    { pergunta: 'Até quantos graus consegue uma coruja rodar a cabeça para um lado?', resposta: 270, unidade: '°', min: 45, max: 360, passo: 5 },
    // Emu War, novembro-dezembro de 1932
    { pergunta: 'Em que ano enviou a Austrália soldados com metralhadoras contra emus e perdeu a "guerra"?', resposta: 1932, unidade: '', min: 1850, max: 1960, passo: 1 },
    // Roslin Institute, 5 de julho de 1996
    { pergunta: 'Em que ano nasceu a ovelha Dolly, o primeiro mamífero clonado de uma célula adulta?', resposta: 1996, unidade: '', min: 1950, max: 2010, passo: 1 },
  ],
};
