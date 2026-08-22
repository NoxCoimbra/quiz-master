// Categoria: Listas (ronda A Cadeia)
// Formato: certas = pertencem à lista · intrusos = NÃO pertencem (as ratoeiras).
// O jogo baralha tudo numa grelha única. Máx 12 itens no total, >=5 certas, >=2 intrusos.
module.exports = {
  categoria: "Listas",
  perguntas: [
    /*{
      // 9 vizinhos da Alemanha. Intrusos: Itália e Espanha não tocam na Alemanha; a Suécia nem sequer é continental-próxima.
      pergunta: "Países com fronteira terrestre com a ALEMANHA",
      certas: ["França", "Polónia", "Chéquia", "Áustria", "Suíça", "Dinamarca", "Bélgica", "Países Baixos", "Luxemburgo"],
      intrusos: ["Itália", "Espanha", "Suécia"],
    },
    {
      // Todos venceram a Taça/Liga dos Campeões. Intrusos: Arsenal (finalista 2006), Atlético (3 finais perdidas!), Leipzig.
      pergunta: "Clubes que JÁ venceram a Liga dos Campeões / Taça dos Campeões",
      certas: ["Benfica", "FC Porto", "Celtic", "Ajax", "Chelsea", "Borussia Dortmund", "Marselha", "Nottingham Forest"],
      intrusos: ["Arsenal", "Atlético de Madrid", "RB Leipzig", "Mónaco"],
    },*/
    /*{
      // Símbolos de UMA letra: H, C, N (azoto), O, F, P, S, K (potássio). Intrusos: He, Na, Fe, Ca — duas letras.
      pergunta: "Elementos químicos com símbolo de UMA SÓ letra",
      certas: ["Hidrogénio", "Carbono", "Azoto", "Oxigénio", "Flúor", "Fósforo", "Enxofre", "Potássio"],
      intrusos: ["Hélio", "Sódio", "Ferro", "Cálcio"],
    },*/
    {
      // Vencedores do Óscar de Melhor Filme. Intrusos: Avatar (perdeu para Estado de Guerra), Salvar o Soldado Ryan (perdeu para Shakespeare Apaixonado), La La Land (anunciado POR ENGANO em 2017!), Pulp Fiction (perdeu para Forrest Gump).
      pergunta: "Filmes que GANHARAM o Óscar de Melhor Filme",
      certas: ["Gladiador", "Titanic", "Parasitas", "Forrest Gump", "O Regresso do Rei", "Green Book", "CODA"],
      intrusos: ["Avatar", "Salvar o Soldado Ryan", "La La Land", "Pulp Fiction"],
    },
    {
      // Membros plenos da CPLP (9). Intrusos: Macau é região da China, Goa é estado indiano, Senegal é francófono (observador associado, não membro pleno).
      pergunta: "Países de língua oficial portuguesa (membros plenos da CPLP)",
      certas: ["Portugal", "Brasil", "Angola", "Moçambique", "Cabo Verde", "Guiné-Bissau", "São Tomé e Príncipe", "Timor-Leste", "Guiné Equatorial"],
      intrusos: ["Macau", "Goa", "Senegal"],
    },
    {
      // Obras de Saramago. Intrusos: Equador é de Miguel Sousa Tavares, Os Maias e O Crime do Padre Amaro são de Eça, A Sibila é de Agustina Bessa-Luís.
      pergunta: "Livros escritos por José Saramago",
      certas: ["Ensaio sobre a Cegueira", "Memorial do Convento", "O Evangelho Segundo Jesus Cristo", "Caim", "A Jangada de Pedra", "Todos os Nomes"],
      intrusos: ["Equador", "Os Maias", "A Sibila", "O Crime do Padre Amaro"],
    },
    {
      // Marcas nascidas em Portugal. Intrusos: Zara e Bershka são Inditex (Espanha), Mango é de Barcelona, Desigual também.
      pergunta: "Marcas fundadas em PORTUGAL",
      certas: ["TAP", "Delta Cafés", "Renova", "Salsa", "Parfois", "Science4you", "Licor Beirão"],
      intrusos: ["Zara", "Mango", "Bershka", "Desigual"],
    },
    {
      // Presidentes da República desde 1974: Spínola e Costa Gomes (Junta/pós-25 de Abril)
      // + os 5 eleitos. A ratoeira é toda a mesma confusão: Presidente vs Primeiro-Ministro.
      // Guterres, Sá Carneiro e Balsemão foram PM e nunca Presidente; Freitas do Amaral
      // perdeu a presidencial de 1986 para Soares — é o nome que mais gente jura que ganhou.
      pergunta: "Presidentes da República de Portugal DEPOIS do 25 de Abril de 1974",
      certas: ["António de Spínola", "Francisco da Costa Gomes", "Ramalho Eanes", "Mário Soares", "Jorge Sampaio", "Cavaco Silva", "Marcelo Rebelo de Sousa"],
      intrusos: ["António Guterres", "Francisco Sá Carneiro", "Pinto Balsemão", "Freitas do Amaral"],
    },
    {
      // Animação CGI da mesma era, estúdios diferentes. Intrusos: Formiga Z é DreamWorks
      // (1998, estreou semanas antes de A Vida de um Insecto — a rivalidade original e a
      // ratoeira perfeita), A Idade do Gelo e Rio são Blue Sky/Fox, Como Treinar o Teu
      // Dragão é DreamWorks. Deixei Shrek de fora: já quase todos sabem que não é Pixar.
      pergunta: "Filmes de animação feitos pela PIXAR",
      certas: ["Ratatui", "WALL·E", "Coco", "Divertida-Mente", "Monstros e Companhia", "À Procura de Nemo", "A Vida de um Insecto"],
      intrusos: ["Formiga Z", "A Idade do Gelo", "Como Treinar o Teu Dragão", "Rio"],
    },
  ],
}
