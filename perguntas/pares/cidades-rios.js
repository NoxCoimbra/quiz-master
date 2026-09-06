// Categoria: Cidades & Rios
// Como adicionar perguntas: ver perguntas/README.md
// Lógica da armadilha: cidade → rio que a atravessa. Nenhum rio da lista passa
// por uma segunda cidade da lista (o Danúbio só tem Budapeste, o Reno só tem
// Colónia, o Tejo ficou de fora) e nenhuma cidade da lista tem dois rios
// famosos (Lyon, por exemplo, ficou de fora) — qualquer troca é falsa.
// NOTA: gerado por IA (fase de escrita), fact-check corrido nos casos duvidosos.
module.exports = {
  categoria: "Cidades & Rios",
  perguntas: [
    // [alta] O Arno atravessa Florença (Ponte Vecchio); Pisa fica fora da lista.
    { esquerda: "Florença", direita: "Arno" },
    // [alta] O Guadalquivir em Sevilha (Torre del Oro); Córdova fica fora da lista.
    { esquerda: "Sevilha", direita: "Guadalquivir" },
    // [alta] O Ebro dá nome à Península Ibérica e atravessa Saragoça.
    { esquerda: "Saragoça", direita: "Ebro" },
    // [alta] Turim ergue-se na margem do Pó, o maior rio de Itália.
    { esquerda: "Turim", direita: "Pó" },
    // [alta] Bordéus está na margem do Garona; Toulouse fica fora da lista.
    { esquerda: "Bordéus", direita: "Garona" },
    // [alta] Colónia é a grande cidade alemã do Reno (a catedral fica à beira-rio).
    { esquerda: "Colónia", direita: "Reno" },
    // [alta] O porto de Hamburgo vive do estuário do Elba.
    { esquerda: "Hamburgo", direita: "Elba" },
    // [alta] Frankfurt am Main = Frankfurt "do Meno"; não é o Reno.
    { esquerda: "Frankfurt", direita: "Meno" },
    // REVER: em pt-PT o rio também aparece como "Moldava"/"Voltava"; mantive o nome checo, o mais corrente.
    { esquerda: "Praga", direita: "Moldava" },
    // [alta] Varsóvia estende-se pelas duas margens do Vístula; Cracóvia fica fora da lista.
    { esquerda: "Varsóvia", direita: "Vístula" },
    // [alta] Buda e Peste separadas pelo Danúbio; Viena não entra nesta lista.
    { esquerda: "Budapeste", direita: "Danúbio" },
    // [alta] São Petersburgo foi construída no delta do Neva.
    { esquerda: "São Petersburgo", direita: "Neva" },
    // [alta] O Liffey divide o norte e o sul de Dublin.
    { esquerda: "Dublin", direita: "Liffey" },
    // [alta] Bagdade nasceu na margem do Tigre; o Eufrates não passa na cidade.
    { esquerda: "Bagdade", direita: "Tigre" },
    // [alta] Amarante e a ponte de São Gonçalo sobre o Tâmega; Chaves fica fora da lista.
    { esquerda: "Amarante", direita: "Tâmega" },
    // [alta] O Nabão atravessa Tomar (o "jardim" do Mouchão).
    { esquerda: "Tomar", direita: "Nabão" },
    // [alta] O rio Lis nasce perto de Leiria e atravessa a cidade.
    { esquerda: "Leiria", direita: "Lis" },
    // [alta] Mirandela e a ponte velha sobre o Tua.
    { esquerda: "Mirandela", direita: "Tua" },
  ],
}
