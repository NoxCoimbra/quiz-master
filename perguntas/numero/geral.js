// Categoria: O Salto — respostas numéricas
// Como adicionar perguntas: ver perguntas/README.md
// min/max = extremos do slider no telemóvel; passo = resolução. A resposta NÃO
// deve ficar sempre a meio do intervalo (senão basta apontar ao centro).
// Só factos sólidos: nada de recordes disputados nem de números que mudam todos os anos.
module.exports = {
  categoria: 'Números',
  perguntas: [
    // Torre Eiffel: 330 m com as antenas
    { pergunta: 'Quantos metros de altura tem a Torre Eiffel (com antenas)?', resposta: 330, unidade: 'm', min: 0, max: 1000, passo: 5 },
    // 9 de novembro de 1989
    { pergunta: 'Em que ano caiu o Muro de Berlim?', resposta: 1989, unidade: '', min: 1940, max: 2010, passo: 1 },
    // esqueleto adulto: 206 ossos
    { pergunta: 'Quantos ossos tem o corpo de um adulto?', resposta: 206, unidade: 'ossos', min: 50, max: 400, passo: 1 },
    // 52 brancas + 36 pretas
    { pergunta: 'Quantas teclas tem um piano normal?', resposta: 88, unidade: 'teclas', min: 50, max: 200, passo: 1 },
    // fundada por D. Dinis em 1290 (em Lisboa; fixou-se em Coimbra em 1537)
    { pergunta: 'Em que ano foi fundada a Universidade de Coimbra?', resposta: 1290, unidade: '', min: 1100, max: 1600, passo: 5 },
    // Montanha do Pico, Açores: 2351 m, o ponto mais alto de Portugal
    { pergunta: 'Quantos metros de altitude tem a montanha do Pico, o ponto mais alto de Portugal?', resposta: 2351, unidade: 'm', min: 500, max: 2500, passo: 1 },
    // 1 de novembro de 1755
    { pergunta: 'Em que ano foi o grande terramoto de Lisboa?', resposta: 1755, unidade: '', min: 1400, max: 1800, passo: 1 },
    // 308 municípios: 278 no continente, 19 nos Açores, 11 na Madeira
    { pergunta: 'Quantos concelhos (municípios) tem Portugal?', resposta: 308, unidade: 'concelhos', min: 100, max: 1000, passo: 2 },
    // Kilimanjaro (pico Uhuru): 5895 m
    { pergunta: 'Quantos metros de altitude tem o Kilimanjaro, a montanha mais alta de África?', resposta: 5895, unidade: 'm', min: 1000, max: 7000, passo: 5 },
    // do hidrogénio (1) ao oganésson (118)
    { pergunta: 'Quantos elementos tem a tabela periódica?', resposta: 118, unidade: 'elementos', min: 80, max: 300, passo: 1 },
    // Tratado de Zamora, 5 de outubro de 1143
    { pergunta: 'Em que ano foi assinado o Tratado de Zamora, que reconheceu Portugal como reino?', resposta: 1143, unidade: '', min: 1000, max: 1400, passo: 1 },
    // chegada a Calecute em maio de 1498
    { pergunta: 'Em que ano chegou Vasco da Gama à Índia?', resposta: 1498, unidade: '', min: 1300, max: 1600, passo: 1 },
    // Apollo 11, 20 de julho de 1969
    { pergunta: 'Em que ano pisou o Homem a Lua pela primeira vez?', resposta: 1969, unidade: '', min: 1900, max: 2000, passo: 1 },
    // Cristo Rei (Almada): pedestal de 82 m + estátua de 28 m = 110 m
    { pergunta: 'Quantos metros de altura tem o monumento do Cristo Rei, em Almada (pedestal + estátua)?', resposta: 110, unidade: 'm', min: 20, max: 300, passo: 1 },
    // 42,195 km
    { pergunta: 'Quantos quilómetros tem uma maratona (só os quilómetros completos)?', resposta: 42, unidade: 'km', min: 10, max: 100, passo: 1 },
    // distância média Terra–Lua: 384 400 km
    { pergunta: 'A que distância média está a Lua da Terra, em milhares de quilómetros?', resposta: 384, unidade: 'mil km', min: 50, max: 1000, passo: 1 },
    // Burj Khalifa (Dubai): 828 m
    { pergunta: 'Quantos metros de altura tem o Burj Khalifa, no Dubai?', resposta: 828, unidade: 'm', min: 300, max: 1000, passo: 1 },
    // Santa Maria, São Miguel, Terceira, Graciosa, São Jorge, Pico, Faial, Flores, Corvo
    { pergunta: 'Quantas ilhas tem o arquipélago dos Açores?', resposta: 9, unidade: 'ilhas', min: 1, max: 30, passo: 1 },
    // 5 de outubro de 1910
    { pergunta: 'Em que ano foi implantada a República em Portugal?', resposta: 1910, unidade: '', min: 1800, max: 1950, passo: 1 },
    // 24 × 60
    { pergunta: 'Quantos minutos tem um dia?', resposta: 1440, unidade: 'min', min: 500, max: 3000, passo: 10 },
    // Salvador Sobral, "Amar pelos Dois", Kiev 2017
    { pergunta: 'Em que ano ganhou Portugal o Festival Eurovisão da Canção?', resposta: 2017, unidade: '', min: 1960, max: 2024, passo: 1 },
    // Au = 79
    { pergunta: 'Qual é o número atómico do ouro?', resposta: 79, unidade: '', min: 1, max: 118, passo: 1 },
    // Elizabeth Tower (a torre do Big Ben): 96 m
    { pergunta: 'Quantos metros de altura tem a torre do Big Ben, em Londres?', resposta: 96, unidade: 'm', min: 20, max: 300, passo: 1 },
    // deposição de Rómulo Augústulo, 476 d.C.
    { pergunta: 'Em que ano (d.C.) caiu o Império Romano do Ocidente?', resposta: 476, unidade: '', min: 100, max: 1500, passo: 2 },
    // apresentado e lançado em 2007
    { pergunta: 'Em que ano foi lançado o primeiro iPhone?', resposta: 2007, unidade: '', min: 1980, max: 2020, passo: 1 },
    // de 0-0 a 6-6
    { pergunta: 'Quantas peças tem um dominó normal (duplo-seis)?', resposta: 28, unidade: 'peças', min: 10, max: 60, passo: 1 },
  ],
};
