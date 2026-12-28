// Ronda O Salto. Formato e regras: ver perguntas/README.md
module.exports = {
  categoria: 'Portugal em Números',
  perguntas: [
    // taxa fixa: 1 euro = 200,482 escudos
    { pergunta: 'Quantos escudos valia um euro na conversão oficial, sem casas decimais?', resposta: 200, unidade: 'escudos', min: 50, max: 1000, passo: 1 },
    // 5 escudetes com 5 besantes cada
    { pergunta: 'Quantas bolinhas brancas (besantes) há ao todo na bandeira de Portugal?', resposta: 25, unidade: 'besantes', min: 5, max: 60, passo: 1 },
    // 230 desde a revisão que reduziu de 250
    { pergunta: 'Quantos deputados tem a Assembleia da República?', resposta: 230, unidade: 'deputados', min: 50, max: 700, passo: 1 },
    // 10 cantos, 8816 versos
    { pergunta: 'Quantas estrofes têm "Os Lusíadas"?', resposta: 1102, unidade: 'estrofes', min: 100, max: 1500, passo: 1 },
    // Tratado de Tordesilhas, 1494
    { pergunta: 'A quantas léguas a oeste de Cabo Verde passava a linha do Tratado de Tordesilhas?', resposta: 370, unidade: 'léguas', min: 50, max: 1500, passo: 5 },
    // comprimento total 2277 m; inaugurada em 1966
    { pergunta: 'Quantos metros de comprimento total tem a Ponte 25 de Abril?', resposta: 2277, unidade: 'm', min: 500, max: 2500, passo: 1 },
    // 24 de abril de 1991 (sistema próprio da Brisa)
    { pergunta: 'Em que ano começou a funcionar a Via Verde?', resposta: 1991, unidade: '', min: 1960, max: 2010, passo: 1 },
    // Coimbra, 8 de junho de 1940
    { pergunta: 'Em que ano abriu o Portugal dos Pequenitos, em Coimbra?', resposta: 1940, unidade: '', min: 1900, max: 2000, passo: 1 },
    // António Calvário, "Oração", Copenhaga
    { pergunta: 'Em que ano participou Portugal na Eurovisão pela primeira vez?', resposta: 1964, unidade: '', min: 1956, max: 1990, passo: 1 },
    // pneumoultramicroscopicossilicovulcanoconiótico
    { pergunta: 'Quantas letras tem a palavra "pneumoultramicroscopicossilicovulcanoconiótico"?', resposta: 46, unidade: 'letras', min: 20, max: 55, passo: 1 },
  ],
};
