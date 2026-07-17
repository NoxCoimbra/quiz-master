# FLUXO DO JOGO — como é jogar, do lado das equipas 🎮

Um jogo completo simulado com **4 equipas** — **Os Bugs**, **As Moléculas**, **Os Pixels**
e **Os Cambistas** — a jogar as **12 rondas todas**, pela ordem configurada em
`server/src/config/gameConfig.js`. Tudo o que está descrito é o comportamento real do código.
*(Os placares de exemplo são ilustrativos.)*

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
Lança o Dardo, Reflexo, Roleta da Sorte, A Contagem Final.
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

## Ronda 3 — Botão Vermelho 🔴 (6 perguntas)

**Quem joga**: quem carregar primeiro. **Botões**: o VERMELHO, depois as 4 cores.

1. Sorteio → **Moléculas** → escolhem **Quem Disse Isto?**.
2. A pergunta aparece na TV: *"'I prefer not to speak. If I speak I am in big trouble.'
   Quem disse?"*. Quem acha que sabe **esmaga o vermelho** — forma-se uma fila pela ordem
   das buzinadas (20 s de janela).
3. O primeiro da fila responde **sozinho** (8 s). Se **errar ou deixar passar o tempo: −15**
   e a vez passa ao seguinte da fila; a pergunta vai valendo menos a cada salto
   (**40 − 5 por falhado antes, mínimo 10**). Se ninguém carregar, ninguém pontua.

**Placar**: Bugs 380 · Moléculas 360 · Cambistas 300 · Pixels 240

## Ronda 4 — Memória 🎬 (4 perguntas · sem tema)

**Quem joga**: todos. **Botões**: 4 cores — mas só depois do vídeo.

1. A TV avisa: *"olhos no ecrã"*. Passa um vídeo **uma única vez** (ex.: o lance do Éder na
   final do Euro 2016, cortado mesmo antes do remate). Os telemóveis ficam bloqueados
   enquanto o vídeo corre.
2. Quando acaba, aparece a pergunta: *"O que acontece a seguir?"* + 4 opções (20 s).
3. **Certa: +35.** Sem bónus de velocidade — aqui vale a memória, não o dedo.

**Placar**: Bugs 450 · Moléculas 430 · Cambistas 370 · Pixels 310

## Ronda 5 — Sequência V/F ✓✗ (15 perguntas · SEM tema, mistura tudo)

**Quem joga**: todos. **Botões**: ✓ e ✗. **A ronda conduz-se sozinha** — 5 segundos por
pergunta, 2 de intervalo, sem pausas.

1. As perguntas saem do pool misto todo: *"KALLAX é uma estante do IKEA"* → *"É ilegal
   morrer no Parlamento britânico"* → *"A palavra 'bué' está no dicionário"* → *"Tresiba é
   uma insulina de longa duração"*… Nunca há escolha de categoria nesta ronda, nem se mostra
   de que "tema" veio a pergunta.
2. Pontos: **base 10 × velocidade (até ×2) × sequência (+20 % por acerto seguido, teto ×2)**
   → máximo 40 por pergunta. **Errar zera a sequência; não responder mantém-na** (o "skip"
   clássico do BUZZ) mas não pontua.
3. A TV vai mostrando as sequências acesas (🔥 As Moléculas levam 7 seguidas…).

**Placar**: Bugs 670 · Moléculas 650 · Cambistas 520 · Pixels 500

## Ronda 6 — Roleta da Sorte 🎡 (4 giros · sem tema)

**Quem joga**: todos respondem; um gira. **Botões**: girar + 4 cores.

**Regra de ouro: em TODOS os giros há pontos base — qualquer equipa que acerte a pergunta
ganha +10.** O efeito da roleta aplica-se por cima. E a roda tem **duas cores**:
**🟣 ROXO = o efeito é só para quem girou · 🟡 AMARELO = vale para todas as equipas**
(a legenda aparece na TV debaixo da roda).

Os **10 efeitos** (pesos entre parêntesis — afináveis em `gameConfig.js`):

| Efeito | Cor | O que faz |
|---|---|---|
| **Pontos a dobrar** (2) | 🟡 | as certas valem 20 para toda a gente |
| **Relâmpago** (1) | 🟡 | a pergunta tem SÓ 5 segundos; certas valem 20 |
| **Chuva de pontos** (1) | 🟡 | certas valem 15; errar não castiga ninguém |
| **Acerta ou perde** (1) | 🟡 | certos +10, errados/calados −10 |
| **Oferta ao último** (1) | 🟡 | o último classificado recebe +25, aconteça o que acontecer |
| **Rouba ao líder** (1) | 🟣 | se quem girou acertar, saca 20 ao 1.º classificado |
| **Troca para cima** (1) | 🟣 | se quem girou acertar, **troca os pontos totais com uma equipa sorteada de entre as que estão ACIMA** — só pode ganhar. Líder: +10 extra |
| **Escolhe o tema** (1) | 🟣 | quem girou escolhe a categoria da pergunta no telemóvel; +10 extra se acertar |
| **Duas chances** (1) | 🟣 | quem girou pode errar UMA vez — o telemóvel desbloqueia com "tens mais uma!"; +10 extra se acertar |
| **Imposto** (1) | 🟣 | se quem girou acertar, cada uma das outras equipas paga-lhe 10 |

1. Sorteio pesado (os últimos giram mais vezes) → os **Pixels** (últimos) giram.
2. Sai **"Troca para cima"** (🟣): os Pixels precisam de ACERTAR a pergunta que vem a seguir
   para trocar de pontos com alguém acima — e como estão em último, **qualquer troca é lucro**.
   Acertam… e a sorte calha nas **Moléculas**. Os Pixels saltam de último para vice-líder.
3. Nos outros giros, mesmo quem não girou joga a sério: há sempre os +10 base — e num
   **Relâmpago** ou **Acerta ou perde** o efeito morde toda a gente.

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


## Ronda 11 — O Ladrão de Pontos 🦝 (6 perguntas) — *o equalizador*

**Quem joga**: todos. **Botões**: 4 cores + lista de vítimas para o vencedor.

É de propósito uma das últimas: com 6 roubos em jogo (até 150 pontos a mudar de mãos),
é a ronda que **vira o jogo ou aperta o placar** mesmo antes da finale.

1. Sorteio → calha aos **Cambistas** (últimos) → escolhem **Qual É a Capital?**.
2. TV: mapa do Canadá em grande, *"Qual é a capital deste país?"*. Todos respondem (20 s);
   **cada certa vale +15**.
3. A **primeira** equipa a acertar vê no telemóvel a lista das outras: *"A quem roubas
   25 pontos?"* (15 s). Se não escolher, **rouba automaticamente ao líder**. A vítima nunca
   desce abaixo de 0.
4. Toda a gente caça o líder: os Bugs sangram 25 três vezes; as Moléculas passam para a frente.

**Placar**: Moléculas 760 · Bugs 690 · Pixels 660 · Cambistas 630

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
| 6 | Roleta da Sorte | — | todos | girar + 4 cores | +10 base sempre; 10 efeitos 🟣/🟡 |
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
