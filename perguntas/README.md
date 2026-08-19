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
a trocar as direitas entre si.)*

## Que rondas usam o quê

| Pasta | Rondas |
|---|---|
| `escolha/` | Dedo Mais Rapidinho, Ladrão, Botão Vermelho, Apostas, Dardo, Bomba, Roleta, Contagem Final |
| `verdadeiro-falso/` | Sequência V/F (mistura tudo, sem escolha de tema) |
| `ordenar/` | Ordena Lá Isso (com escolha de tema) |
| `video/` | Memória |
| `pares/` | Reflexo (mistura tudo) |

## Verificar depois de editar

```bash
cd server && npm test        # ou simplesmente arranca o servidor — ele valida ao arrancar
```
