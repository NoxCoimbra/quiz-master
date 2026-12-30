# Como adicionar perguntas 📝

As perguntas vivem nesta pasta, **um ficheiro por categoria**. Editas o ficheiro, gravas,
e ao arrancar o servidor valida tudo — se algo estiver mal, diz-te exatamente o ficheiro
e a pergunta ("perguntas/escolha/historia.js, pergunta 3: nenhuma opção tem *").

## Regras de ouro

1. **A resposta certa marca-se com `*` no fim da opção.** Nada de contar índices.
2. **Imagens, vídeos e sons indicam-se só pelo nome do ficheiro.** Coloca o ficheiro em
   `client/public/media/images/`, `client/public/media/videos/` ou `client/public/media/sons/`
   e escreve `imagem: 'x.png'`, `video: 'y.mp4'` ou `som: 'z.mp3'`. O som toca na TV
   (nos telemóveis aparece só o ícone 🔊).
3. **Na ordenação escreves as opções JÁ pela ordem certa** — o jogo baralha sozinho.
   Ordenação também pode ter `imagem:`.
4. Categoria nova = ficheiro novo na pasta certa. Uma categoria só aparece na escolha de
   temas quando tem **6+ perguntas**. Vários ficheiros podem partilhar a mesma `categoria:`
   (ex.: `musica.js` + `musica-av.js`) — no jogo juntam-se.
5. **Qualquer pergunta de escolha pode ter media** — até decorativa (uma imagem que dá
   ambiente sem dar a resposta, ex.: foto do troféu na pergunta "quem venceu o primeiro
   Mundial?"). Vídeos com som tocam na TV. Nas rondas SEM escolha de tema, perguntas
   com media pesam **2×** no sorteio — media nova aparece mais vezes em jogo.
6. **O jogo lembra-se do que já saiu**, mesmo entre noites (`server/data/question-history.json`):
   saem primeiro as perguntas nunca vistas. Corrigir o texto ou a resposta de uma pergunta
   faz com que conte como nova. Para recomeçar do zero, apaga o ficheiro com o servidor parado.

## Templates (copiar e colar)

### Escolha múltipla — `escolha/minha-categoria.js`
```js
module.exports = {
  categoria: 'Minha Categoria',
  perguntas: [
    {
      pergunta: 'Que império caiu em 1453?',
      opcoes: ['Bizantino *', 'Otomano', 'Romano do Ocidente', 'Persa'],
    },
    {
      pergunta: 'Qual é a capital deste país?',
      imagem: 'canada.png', // → client/public/media/images/canada.png
      opcoes: ['Otava *', 'Toronto', 'Vancouver', 'Montreal'],
    },
    {
      pergunta: 'Que som é este?',
      som: 'dialup.mp3', // → client/public/media/sons/dialup.mp3
      opcoes: ['Modem dial-up *', 'Fax', 'Rádio mal sintonizado', 'Impressora'],
    },
  ],
}
```

### Verdadeiro/Falso — `verdadeiro-falso/tema.js`
```js
module.exports = {
  categoria: 'Geral',
  perguntas: [
    { pergunta: 'A Torre Eiffel cresce no verão.', resposta: true },
    { pergunta: 'Os humanos só usam 10% do cérebro.', resposta: false },
  ],
}
```

### Ordenação — `ordenar/tema.js`
```js
module.exports = {
  categoria: 'Cronologia Tech',
  perguntas: [
    {
      pergunta: 'Ordena do mais antigo para o mais recente',
      // JÁ pela ordem certa — o jogo baralha ao mostrar:
      opcoes: ['MSN Messenger', 'Facebook', 'Instagram', 'TikTok'],
    },
  ],
}
```

### Vídeo (ronda Memória) — `video/tema.js`
```js
module.exports = {
  categoria: 'Golos Históricos',
  perguntas: [
    {
      pergunta: 'O que acontece a seguir neste lance?',
      video: 'eder2016.mp4', // → client/public/media/videos/eder2016.mp4
      opcoes: ['Golo de fora da área *', 'Defesa do guarda-redes', 'Falta', 'Fora'],
    },
  ],
}
```

### Pares (ronda Reflexo) — `pares/tema.js`
```js
module.exports = {
  categoria: 'Fármacos',
  perguntas: [
    { esquerda: 'Ben-u-ron', direita: 'Paracetamol' },
    { esquerda: 'Brufen', direita: 'Ibuprofeno' },
  ],
}
```
*(No Reflexo os pares verdadeiros são estes; os falsos são gerados automaticamente
a trocar as direitas entre si — **dentro da mesma categoria**, por isso dentro de um
ficheiro cada `esquerda` só pode ter UMA `direita` válida no mundo real, senão um par
trocado pode calhar verdadeiro e o jogo marca-o como falso.)*

### Listas (ronda A Cadeia) — `lista/tema.js`
```js
module.exports = {
  categoria: 'Listas',
  perguntas: [
    {
      // Comenta sempre porque é que cada intruso é uma armadilha.
      pergunta: 'Filmes que GANHARAM o Óscar de Melhor Filme',
      certas: ['Gladiador', 'Titanic', 'Parasitas', 'Forrest Gump', 'Green Book'],
      intrusos: ['Avatar', 'Pulp Fiction'],
    },
  ],
}
```
Regras: `certas` ≥ 5 · `intrusos` ≥ 2 · total 7-12 itens · sem media · itens curtos
(1-4 palavras, vão para células de grelha). **Nunca** repetir a mesma string em
`certas` e `intrusos` — corrompe a resposta em silêncio.

### Intérprete (estilo Taboo) — `interprete/tema.js`
```js
module.exports = {
  categoria: 'Famosos & Personagens',
  perguntas: [
    {
      pergunta: 'Quem é esta pessoa?',
      opcoes: ['Albert Einstein *', 'Isaac Newton', 'Stephen Hawking', 'Nikola Tesla', 'Galileu Galilei', 'Marie Curie'],
      proibidas: ['relatividade', 'física', 'génio', 'cabelo', 'E=mc²'],
    },
  ],
}
```
Regras: 5-8 `opcoes` (o banco usa 6), uma com `*` · `proibidas` ≥ 3 (o banco usa 5) ·
sem media. Os distratores têm de ser **confundíveis** com o alvo (mesmo nicho). As
palavras do próprio nome do alvo são proibidas automaticamente — não gastes slots nelas.

### Número (O Salto) — `numero/tema.js`
```js
module.exports = {
  categoria: 'Números',
  perguntas: [
    // Torre Eiffel: 330 m com as antenas
    { pergunta: 'Quantos metros de altura tem a Torre Eiffel (com antenas)?', resposta: 330, unidade: 'm', min: 0, max: 1000, passo: 5 },
  ],
}
```
Regras: `min` ≤ `resposta` ≤ `max` · `(max − min) / passo` entre 10 e 2000 · a resposta
tem de ser atingível a partir de `min` em passos inteiros · `unidade` pode ser `''` (anos).
`min`/`max` são os extremos do slider no telemóvel: intervalo **largo** e com a resposta
**fora do meio** (umas em baixo, outras em cima). Só factos sólidos — nada de recordes
disputados nem de números que mudam de ano para ano — e um comentário com o facto.

### Abertas (ronda A Mentira Coletiva) — `aberta/tema.js`
```js
module.exports = {
  categoria: 'Bichos',
  perguntas: [
    {
      // Comenta sempre o facto.
      pergunta: 'Qual é o animal nacional da Escócia?',
      resposta: 'unicórnio',
      aceites: ['unicórnios'], // outras formas de escrever a certa
      iscos: ['veado', 'texugo', 'dragão'], // mentiras da casa, se faltarem as dos jogadores
    },
  ],
}
```
Regras: 3 `iscos` · até 40 caracteres · resposta curta e surpreendente, fácil de imitar. O jogo põe
tudo em minúsculas e tira o artigo inicial. `aceites` impede que um sinónimo da certa entre como mentira.

## Que rondas usam o quê

| Pasta | Rondas |
|---|---|
| `escolha/` | Dedo Mais Rapidinho, Ladrão, Botão Vermelho, Apostas, Dardo, Bomba, Roleta, Batoteiro, Confiança, Contagem Final |
| `verdadeiro-falso/` | Sequência V/F (mistura tudo, sem escolha de tema) |
| `ordenar/` | Ordena Lá Isso (com escolha de tema) |
| `video/` | Memória |
| `pares/` | Reflexo (mistura tudo) |
| `lista/` | A Cadeia (mistura tudo) |
| `interprete/` | O Intérprete (mistura tudo) |
| `numero/` | O Salto (mistura tudo) |
| `aberta/` | A Mentira Coletiva (mistura tudo) |

## Verificar depois de editar

```bash
cd server && npm test        # ou simplesmente arranca o servidor — ele valida ao arrancar
```
