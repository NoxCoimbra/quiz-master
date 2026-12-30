# FLUXO DO JOGO — como é jogar, do lado das equipas 🎮

> O jogo tem hoje **18 rondas** (a Roleta da Sorte está desligada). Este guia cobre em detalhe as rondas abaixo; O Batoteiro, Palavras
> Proibidas e A Cadeia estão descritas no painel de admin (ⓘ de cada ronda) e em `REPORT.md`. A
> numeração das rondas mais antigas é a original e já não corresponde à ordem do jogo.

Um jogo completo simulado com **4 equipas** — **Os Bugs**, **As Moléculas**, **Os Pixels**
e **Os Cambistas** — a jogar as rondas pela ordem configurada em
`server/src/config/gameConfig.js`. Tudo o que está descrito é o comportamento real do código.
*(Os placares de exemplo são ilustrativos.)*

---

## Três modos

Quem cria o jogo (painel de admin ou telemóvel do anfitrião) escolhe primeiro como se joga:

- **Sempre a andar**: escolhe-se a duração — Rápido, Normal, Maratona ou, no painel, uma lista à medida —
  e o jogo corre sozinho até ao vencedor. **Qualquer equipa** pode pausar e retomar no telemóvel (o ecrã
  diz quem pausou). O anfitrião pode ainda avançar já, saltar a ronda ou passar a modo manual. No fim,
  "Jogar outra vez" repete com as mesmas equipas, perguntas novas e pontos a zero.
- **Com anfitrião** (o que se descreve a seguir): o anfitrião escolhe cada ronda e carrega em Avançar.
- **Remoto**: como o primeiro, para quem está fora de casa. Precisa de um endereço público: `npm run remote`.

---

## Antes de começar

- A **TV** mostra o ecrã grande (perguntas, media, placares). O **admin** (o Pedro) controla
  o ritmo num portátil/tablet: avança rondas, vê as regras e pontos de cada ronda antes de a
  explicar, e escolhe **que temas ficam disponíveis** no seletor de temas.
- Cada equipa abre o link no **telemóvel**, escreve o nome e entra. Se o telemóvel morrer ou
  a net falhar, ao voltar a entrar com o mesmo nome **recupera a sessão e os pontos** — pode
  cair a meio de uma ronda e voltar.
- O telemóvel tem, conforme o momento: **4 botões coloridos** (respostas A/B/C/D),
  **✓/✗** (verdadeiro/falso), o **BOTÃO VERMELHO grande** (buzz/dardo/reflexo), a grelha de
  **ordenação** (tocar nas 4 opções por ordem), os botões de **aposta** (10/25/50/100) e
  listas de equipas (escolher vítima/passar a bomba).

### A escolha de categoria (transversal)

Quando uma ronda tem escolha de tema, o fluxo é sempre o mesmo:

1. A TV faz um **sorteio pesado**: quanto pior classificada a equipa, mais peso tem.
   Com 4 equipas: último 40 %, 3.º 30 %, 2.º 20 %, líder 10 %. (Ir a perder dá direito a
   escolher o campo de batalha — mas não é garantido.)
2. No telemóvel da equipa sorteada aparecem **4 temas** (só temas com perguntas suficientes
   e que o admin deixou ligados no seletor). Os outros veem "A equipa X está a escolher…".
3. Tem **12 segundos** — se não escolher, o jogo escolhe por ela e segue.

**Rondas COM escolha de tema**: O Dedo Mais Rapidinho (1 escolha por bloco), Ordena Lá Isso,
Botão Vermelho, A Bomba (1 escolha por bomba), O Ladrão de Pontos.
**Rondas SEM tema (pool misto baralhado)**: Memória, **Sequência V/F**, Apostas Altas*,
Lança o Dardo, Reflexo, Roleta da Sorte, O Cofre, A Contagem Final.
*Apostas Altas é o caso especial: a categoria é **revelada** antes da pergunta, mas ninguém
a escolhe — é essa a tensão da aposta.

**As perguntas nunca se repetem dentro do mesmo jogo** — cada pergunta sorteada fica marcada
como usada, em todas as rondas.

Qualquer pergunta pode trazer **media**: imagem, vídeo ou som tocam na TV (nos telemóveis
aparece só 🔊 — o som é para a sala).

---

## Ronda 1 — O Dedo Mais Rapidinho ⚡ (2 blocos × 4 perguntas)

**Quem joga**: todos, em todas as perguntas. **Botões**: 4 cores.

1. TV sorteia o escolhedor do bloco 1 (todos a 0 pontos = pesos iguais) → calha aos **Pixels**,
   que escolhem entre 4 ofertas: *Que Som É Este? · História · Videojogos · Bandeiras* →
   escolhem **Que Som É Este?**.
2. Cada pergunta: a TV mostra o texto e toca o som (ex.: *"Quem compôs esta peça de piano?"*
   com o Für Elise a tocar); os telemóveis mostram as 4 cores; **15 segundos**.
3. Responder certo dá **20 pontos + bónus de velocidade até 30** (contado no servidor, à
   prova de batota de rede). No REVEAL a TV mostra a certa, quem acertou e o **pódio de
   velocidade** (🥇🥈🥉 com os tempos).
4. Bloco 2: novo sorteio (agora os Cambistas, em último, têm mais peso) → calha às
   **Moléculas** → escolhem **Biologia** (e sai logo a foto do pangolim).

**Placar (exemplo)**: Bugs 220 · Moléculas 180 · Pixels 150 · Cambistas 120

## Ronda 2 — Ordena Lá Isso 🔢 (3 perguntas)

**Quem joga**: todos. **Botões**: tocar nas 4 opções pela ordem pedida.

1. Sorteio do escolhedor (Cambistas em último = mais peso) → calha-lhes; escolhem
   **Lançamentos da Infância**.
2. TV: *"Ordena do mais antigo para o mais recente"* + 4 opções baralhadas (PS1 · PSP · PS3 · PS2
   — o jogo baralha sempre; o autor escreveu-as pela ordem certa). **40 segundos**.
3. No telemóvel tocas nas opções pela ordem; podes corrigir antes do 4.º toque — ao 4.º
   submete automaticamente. **Cada posição certa vale 10**; ordem perfeita ganha ainda
   **bónus de velocidade até 20**.

**Placar**: Bugs 320 · Moléculas 300 · Cambistas 260 · Pixels 210

## O Chão Cai 🕳️ (3 ondas · verdadeiro/falso · sem tema)

- Na TV: uma afirmação e dois lados do chão — **VERDADEIRO** e **FALSO**. No telemóvel: dois botões gigantes.
- Quando o tempo acaba (8 s) cada equipa corre para o lado que escolheu e **o chão do lado errado abre-se**.
  Quem não escolheu cai também.
- Quem cai fica no fundo até à **onda seguinte**; depois voltam todos.
- A onda acaba quando só resta uma equipa de pé, quando caem todas, ou ao fim de 6 perguntas.
- **Pontos:** +10 por cada pergunta aguentada · **+30** para quem fica sozinho de pé · +15 a cada equipa
  de pé se a onda chegar às 6 perguntas. Cair não tira pontos.
- A ronda avança sozinha.

---

## O Que É Isto? 🔍 (6 imagens · sem tema)

- A TV mostra uma imagem (bandeira, quadro, mapa) em **grande plano extremo**; a câmara vai recuando
  durante 22 s. As opções NÃO aparecem na TV.
- Quem souber carrega no **BOTÃO VERMELHO**: a imagem pára e essa equipa vê as 4 opções no telemóvel
  (8 s para responder, sozinha).
- **Certa:** de **50** pontos (logo no início) a **15** (imagem toda à vista).
- **Errada ou sem resposta:** −10, a equipa fica bloqueada nessa imagem e a câmara continua a recuar.
- Ninguém carrega → ninguém pontua. O anfitrião avança para a imagem seguinte.

---

## O Salto 🦘 (5 perguntas · resposta numérica)

**A regra numa frase:** o mais perto possível do número certo, sem passar — quem passa, cai.

- A resposta é um **número** (um ano, uma altura, uma contagem). No telemóvel arrasta-se a personagem até ao
  número (de números redondos em números redondos), acerta-se com **−/+** e carrega-se em **SALTAR PARA …**.
  O botão só acende depois de mexer; quem não carregar não salta.
- Na TV há uma **ponte que é uma reta de números**: o mínimo à esquerda, o máximo à direita. Cada equipa salta
  para o seu número. Depois a ponte **parte-se do máximo para trás**, com um contador agarrado à ponta, e pára
  no **número certo**: quem estava para lá dele cai.
- Palpites iguais ou colados ficam lado a lado, sempre pela ordem certa em relação à ponta.
- **Pontos** (aparecem por baixo de cada equipa): mais perto sem passar **+40** · 2.º +25 · 3.º +10 · em cheio
  **+20** extra · cair ou não saltar: 0. Empates partilham o lugar e os pontos.
- O telemóvel só mostra o resultado no fim da animação, para não estragar o suspense da TV.

---

## O Território 🗺️ (até 6 duelos)

- O chão é uma grelha 4×4 repartida pelas equipas; cada território tem um **tema** sorteado (pares:
  álbum → artista, clube → estádio, …).
- Uma equipa sorteada **desafia um vizinho** (15 s para escolher). O duelo joga-se no tema do **desafiado**.
- Durante 8 s as outras equipas **apostam** em quem ganha (+10 se acertarem).
- **Duelo:** cada um tem 25 s no seu relógio, que só corre na sua vez. Aparece um item com 4 opções no
  telemóvel de quem tem a vez: certa → a vez passa; errada → −3 s e novo item. O primeiro relógio a zero
  perde o **território todo**. Quem ganha fica com o tema que NÃO foi jogado.
- Joga-se até 6 duelos, mas menos com poucas equipas: sobram sempre pelo menos dois territórios.
- **No fim:** +10 por casa · **+30** para o maior território (empate: todos os empatados).

---

## A Mentira Coletiva (5 perguntas · sem tema)

**Quem joga**: todas as equipas ao mesmo tempo. **Botões**: um campo de texto e, depois, as respostas.

- **Escrever** (30 s): cada equipa inventa uma resposta falsa. Fica tudo em **minúsculas**. Quem
  escrever a verdadeira (mesmo com gralhas) tem de inventar outra. O que estiver escrito quando o
  tempo acaba é enviado sozinho.
- **Votar** (25 s): as mentiras aparecem baralhadas com a verdade. Ninguém vota na sua. Mentiras iguais
  juntam-se numa só. Com menos de 4 respostas, o jogo junta mentiras da casa (`iscos`).
- **Revelar**: primeiro as mentiras que enganaram alguém (quem caiu, quem a escreveu), depois a verdade.
- **Pontos**: votar na verdade **20**; cada equipa que votar na tua mentira **+10**.

---

## O Cofre (2 assaltos · sem tema)

**Quem joga**: todas as equipas ao mesmo tempo. **Botões**: 4 cores + SAIR / FICAR.
Está no lugar da Roleta da Sorte nas listas do modo espetáculo.

- Cada **assalto** começa com todas as equipas dentro do cofre, de **saco vazio**.
- **Pergunta** (15 s, 4 opções, igual para todos): certa → o saco cresce; errada ou sem resposta →
  a equipa é **apanhada**, sai do assalto e o saco dela vai para a **mesa**.
- Cada pergunta vale mais do que a anterior: **20, 25, 30, 35, 45, 55, 65, 75**. E é mais difícil:
  o assalto começa em perguntas fáceis (`dificuldade: 1`) e acaba nas difíceis (`3`).
- **Sair ou ficar** (10 s, em segredo): a TV mostra QUEM já decidiu, nunca o quê; revela-se tudo ao
  mesmo tempo. Quem sai guarda o saco e reparte a mesa com quem sair na mesma altura (divisão
  inteira; o resto fica na mesa). Quem não decide a tempo **sai**.
- **Limite de perguntas por assalto: 4 + metade das equipas, arredondado para cima** (2 equipas → 5,
  3–4 → 6, 5–6 → 7, 7–8 → 8). A última é anunciada e é **tudo ou nada**: certa → sai com o saco e
  com a sua parte da mesa; errada → perde o saco. Não há decisão depois.
- Se depois de uma decisão ficar **uma só equipa** dentro, a pergunta seguinte é a última dela.
- O que sobrar na mesa no fim do 1.º assalto **passa para o 2.º**; no fim do 2.º perde-se.
- Ninguém perde pontos que já tinha: só o que está no saco está em risco.
- Tudo em `gameConfig.js` (`cofre`); os valores foram afinados com `node server/scripts/simCofre.js`.

---

## Ronda 6 — Roleta da Sorte 🎡 (4 giros · sem tema)

> **Desligada por agora** (`disabled: true` em `gameConfig.js`): não aparece no painel nem nas listas
> do modo espetáculo. O código e os testes continuam cá; tirar a flag volta a ligá-la.

**Quem joga**: depende da fatia; um gira. **Botões**: girar + o que o desafio pedir.

A roda tem **10 desafios** e saem **4 por ronda, nunca repetidos**. Duas cores:
**🟣 ROXO = o desafio é de quem girou · 🟡 AMARELO = jogam todas as equipas**.

| Desafio | Cor | O que se faz | Pontos |
|---|---|---|---|
| **Duelo** | 🟣 | quem girou escolhe um rival; os outros apostam em quem ganha; respondem só os dois | o 1.º a acertar rouba 20 ao outro · aposta certa +10 |
| **Dedos em brasa** | 🟡 | carregar no botão o mais depressa possível durante 8 s; na TV cada equipa sobe numa coluna | 30/20/10 (o último não ganha) |
| **Cadeira quente** | 🟣 | a sala vota no tema; quem girou responde sozinho | certa +30 · falhar dá 10 a cada adversário |
| **Palavra a palavra** | 🟡 | a pergunta escreve-se aos poucos; só há uma tentativa | 1.ª certa +30, as outras +10 |
| **Desafio em palco** | 🟣 | uma pessoa faz um desafio físico (pode trocar uma vez, ou passar); a sala vota 👍/👎 | aprovado +30, e +5 para cada 👍 · empate aprova |
| **Às cegas** | 🟡 | a TV mostra uma resposta de cada vez; o telemóvel só tem as cores | certa +20 |
| **Dedo apontado** | 🟣 | quem girou lê a pergunta (sem respostas) e aponta quem responde | a vítima acerta: +20 para ela · falha: +20 para quem apontou |
| **Cabeças iguais** | 🟡 | pergunta de opinião, sem resposta certa | +20 para quem estiver com a maioria (pelo menos 2) |
| **Troca para cima** | 🟣 | pergunta para todos | certa +10; se quem girou acertar, troca de pontos com uma equipa ACIMA (líder: +10 extra) |
| **Relâmpago** | 🟡 | pergunta de 5 segundos | certa +20 |

- **Só 2 equipas**: o rival e a vítima já estão escolhidos e não há apostas. **1 equipa**: só saem
  os desafios que se jogam sozinho.
- **Ninguém carrega?** Tudo tem prazo: a roleta gira sozinha, o rival e o tema saem à sorte, e um
  desafio em palco sem votos conta como feito se quem o fez ainda estiver ligado.
- Pesos, tempos e pontos: `gameConfig.js`. Desafios físicos e perguntas de opinião:
  `server/src/config/wheelPrompts.js` (uma linha por desafio, é só acrescentar).

**Exemplo**

1. Sorteio pesado (os últimos giram mais vezes) → os **Pixels** (últimos) giram.
2. Sai **"Troca para cima"** (🟣): os Pixels precisam de ACERTAR a pergunta que vem a seguir
   para trocar de pontos com alguém acima — e como estão em último, **qualquer troca é lucro**.
   Acertam… e a sorte calha nas **Moléculas**. Os Pixels saltam de último para vice-líder.
3. Nos outros giros quem não girou também joga: aposta no duelo, vota no tema ou no desafio, ou
   entra na corrida de toques.

**Placar**: Bugs 690 · Pixels 660 · Cambistas 540 · Moléculas 520
## Ronda 7 — Apostas Altas 💰 (4 perguntas)

**Quem joga**: todos. **Botões**: 10/25/50/100, depois 4 cores.

1. A TV **revela a categoria** antes da pergunta: *"A próxima pergunta é de… FARMÁCIA!"*
   (ninguém escolheu — saiu à sorte).
2. Cada equipa aposta **em segredo** no telemóvel (12 s). Quem não apostar entra com o
   mínimo (10). As Moléculas, confiantes no curso delas, vão de 100.
3. Sai a pergunta (20 s): **certa ganha a aposta, errada (ou calado) perde-a**. Nunca se fica
   abaixo de 0. A TV revela as apostas todas no fim — os bluffs ficam à vista.

**Placar**: Bugs 740 · Moléculas 620 · Cambistas 565 · Pixels 560

## Ronda 8 — Lança o Dardo 🎯 (até 10 perguntas · sem tema)

**Quem joga**: todos; cada equipa tem **2 vidas**. **Botões**: 4 cores + o VERMELHO para atirar.

1. Pergunta para todos (15 s). A **primeira equipa a acertar ganha o dardo**.
2. Na TV, um alvo começa a **saltar de equipa em equipa a cada 0,5 s**. O atirador carrega
   no **VERMELHO** para cravar o dardo em quem estiver iluminado nesse instante (10 s para
   atirar, senão o dardo perde-se). Timing é tudo — falhar o momento pode acertar num aliado.
3. Equipa atingida perde 1 vida. **Sem vidas = eliminada da ronda** (deixa de responder).
4. A ronda acaba às 10 perguntas ou quando só restar uma equipa. Não há pontos por pergunta:
   **sobreviver com 2 vidas = +60, com 1 vida = +30; eliminados perdem −40/−30/−20/−10 pela
   ordem em que caíram.**
5. Exemplo: Pixels e Cambistas aliam-se contra o líder — os Bugs caem primeiro (−40),
   os Cambistas caem a seguir (−30); Moléculas sobrevivem intactas (+60), Pixels com 1 vida (+30).

**Placar**: Bugs 700 · Moléculas 680 · Pixels 590 · Cambistas 535

## Ronda 9 — A Bomba 💣 (3 bombas)

**Quem joga**: só quem tem a bomba na mão. **Botões**: 4 cores + lista para passar.

1. Por cada bomba: sorteio de escolhedor → escolhe o tema; a bomba **cai numa equipa aleatória**
   e o rastilho arranca — **entre 45 e 60 segundos, escondido**. Ninguém sabe quanto falta.
2. O portador recebe **perguntas curtas** (10 s cada, do tema escolhido — nunca repetidas,
   como em todo o jogo). **Acertou** → escolhe no telemóvel a quem passar (8 s, senão passa
   a um aleatório). **Errou ou demorou** → fica com ela e vem outra pergunta.
3. **BUM!** Quem a tiver na mão perde **40 pontos** (nunca abaixo de 0). Não há prémio por
   passar — só o alívio.

**Placar**: Bugs 660 · Moléculas 640 · Pixels 550 · Cambistas 535

## Ronda 10 — Reflexo 🤜 (20 flashes · SEM tema, mistura tudo)

**Quem joga**: todos. **Botões**: só o VERMELHO. Auto-conduzida, ritmo de 3 s por flash.

1. A TV pisca pares, um de cada vez, do pool misto todo: *Ben-u-ron ↔ Paracetamol* …
   *Licor Beirão ↔ "Just Do It"* … *Python ↔ Guido van Rossum* — uns **verdadeiros**, outros
   com a direita **trocada** (~40 % combinam).
2. **O que acontece quando alguém carrega:**
   - O par **combinava** → o flash **resolve na hora**: a TV acende "=", mostra quem foi a
     mais rápida, **+15**, e segue para o próximo. Mais ninguém pode ganhar esse flash.
   - O par **não combinava** → **−10 imediato** para quem carregou, mas o flash **continua
     até ao fim dos 3 segundos** e a TV não denuncia nada — as outras equipas ainda podem
     cair na mesma armadilha. Só quando a janela fecha é que a TV revela "Não combinava! ⚠️"
     e quem se queimou. Cada equipa só pode carregar 1 vez por flash; o telemóvel vibra e
     mostra "+Pontos 🎉" ou "Ai… −Pontos".
3. É a ronda mais barulhenta do jogo: 60 segundos de gritaria e dedos queimados.
4. No fim, junto ao placar, a TV mostra o **recap**: a lista dos 20 pares que apareceram,
   com ✓/✗ (combinava ou não), quem ganhou cada match (🏆) e quem se queimou (💥) —
   é aqui que se descobre que o Licor Beirão nunca teve o slogan "Just Do It".

**Placar**: Bugs 705 · Moléculas 700 · Pixels 615 · Cambistas 585


## O Ladrão de Pontos 🥷 (6 perguntas · 2 temas de 3) — *o equalizador*

- Dois temas, escolhidos por equipas **diferentes**.
- A pergunta aparece na TV; carrega-se no **BOTÃO VERMELHO** para responder. O primeiro responde
  **sozinho** (8 s); os seguintes ficam em fila.
- **Certa:** +15 e escolhe uma vítima no telemóvel para lhe **roubar 25** (15 s; se não escolher, rouba ao líder).
- **Errada ou tempo esgotado:** −10, fica bloqueado nessa pergunta e a vez passa ao seguinte da fila.
- Ninguém fica abaixo de 0. Ninguém carrega → ninguém pontua.

---

## Ronda 12 — A Contagem Final ⏳ (a finale — decide o CAMPEÃO)

**Quem joga**: todos, até caírem. **Botões**: 4 cores. Auto-conduzida.

1. Ninguém começa com menos de 30 (chão de partida). A partir do momento em que arranca,
   **a pontuação REAL de cada equipa escoa 4 pontos por segundo, sem parar** — vê-se na TV
   a derreter em direto.
2. As perguntas encadeiam-se automaticamente (12 s + 4 s de intervalo), do pool misto:
   **certa +25 · errada −15 · calado = só o dreno**. Cada resposta conta na hora — não há
   espera pelo reveal.
3. **Chegar a 0 é eliminação definitiva.** Os Cambistas secam primeiro; as Moléculas
   tropeçam em duas erradas seguidas; os Bugs aguentam quase até ao fim…
4. **A última equipa viva ganha o JOGO** — fica com o que lhe restar no marcador. A TV
   rebenta em confettis: **OS PIXELS, campeões — a troca da roleta a meio do jogo salvou-os
   e o dedo frio fez o resto.** (Se duas equipas morressem no mesmo tick, desempata quem acertou uma
   pergunta há menos tempo.)

---

## Resumo rápido

| # | Ronda | Tema | Quem responde | Botões | Pontos-chave |
|---|-------|------|----------------|--------|--------------|
| 1 | Dedo Mais Rapidinho | escolha (por bloco) | todos | 4 cores | 20 + até 30 velocidade |
| 2 | Ordena Lá Isso | escolha | todos | ordenar | 10/posição + até 20 |
| 3 | Botão Vermelho | escolha | fila de buzz | 🔴 + 4 cores | 40−5/salto; errar −15 |
| 4 | Memória | — | todos | 4 cores | +35 |
| 5 | Sequência V/F | **— (mistura, sem escolha)** | todos | ✓✗ | 10×vel×streak (máx 40) |
| 6 | Roleta da Sorte *(desligada)* | — | varia | girar + o do desafio | 4 desafios de 10, 🟣/🟡 |
| — | O Cofre | — (do fácil ao difícil) | todos os que estão dentro | 4 cores + sair/ficar | saco 20→75 por certa; errar perde o saco |
| 7 | Apostas Altas | revelado, ninguém escolhe | todos | aposta + 4 cores | ±aposta (10–100) |
| 8 | Lança o Dardo | — | todos (2 vidas) | 4 cores + 🔴 | +60/+30 sobreviver; −40… cair |
| 9 | A Bomba | escolha (por bomba) | só o portador | 4 cores + passar | explodir −40 (rastilho 45-60 s) |
| 10 | Reflexo | **— (mistura, sem escolha)** | todos | 🔴 | +15 / −10 + recap no fim |
| 11 | Ladrão de Pontos | escolha | todos | 4 cores + vítima | +15; 1.º rouba 25 — *o equalizador* |
| 12 | Contagem Final | — | todos | 4 cores | dreno −4/s; 0 = fora; último vivo **ganha o jogo** |

Notas finais:
- O placar entre rondas aparece sempre na TV (SCOREBOARD) antes de o admin avançar.
- **Nenhuma pergunta se repete no mesmo jogo** (o sorteio marca cada pergunta como usada).
- O sorteio pesado + roleta + Ladrão em penúltimo + contagem final garantem que **ninguém
  está morto a meio do jogo** — ir a perder dá escolhas, giros e drama até ao fim.
