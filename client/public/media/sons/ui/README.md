# Sons de interface (opcionais) 🔊

Larga aqui mp3 com estes nomes e a TV passa a usá-los **automaticamente** em vez dos
sons sintetizados. Se um ficheiro não existir, o jogo usa o som por omissão — nada parte.

| Ficheiro | Quando toca |
|---|---|
| `round-start.mp3` | quando a ronda é anunciada (Start Round) |
| `countdown.mp3` | cada dígito do 3…2…1 |
| `fall.mp3` | alguém cai |
| `steps` · `rumble` · `plank` · `splash` · `jump` · `thud` · `whoosh` | passos, chão a tremer, tábuas, mergulho, salto, aterragem, lançamento |
| `clank` · `snap` · `lever` · `pop` | elo a fechar, elo a partir, alavanca da roleta, balão |
| `drain.mp3` | cada segundo de dreno na Contagem Final (usa algo DISCRETO) |
| `correct.mp3` | resposta certa (qualquer ronda) |
| `wrong.mp3` | resposta errada |
| `reveal.mp3` | quando a resposta certa aparece na TV |
| `tick.mp3` / `tick-urgent.mp3` | últimos 5 s / 3 s de cada pergunta |
| `buzz.mp3` | buzinada no botão vermelho |
| `lockin.mp3` | resposta submetida no telemóvel |
| `explosion.mp3` | a Bomba explode |
| `steal.mp3` | roubo do Ladrão de Pontos |
| `wheel.mp3` | a Roleta gira |
| `eliminated.mp3` | equipa eliminada (Dardo/Contagem Final) |
| `victory.mp3` | campeões no fim do jogo |

## Campainhas das equipas 🔔

Cada equipa tem um som próprio, pela cor, quando responde ou carrega no vermelho. Já vêm
sintetizados; para trocar, larga aqui `campainha-<n>.mp3` (≤1 s):
0 vermelha · 1 azul · 2 verde · 3 laranja · 4 roxa · 5 rosa · 6 ciano · 7 amarela

## Música de fundo 🎼

Cada ronda tem a sua: `fundo-<tipo>.mp3` (e `fundo-lobby.mp3` na espera, classificação e
intervalos). São originais, compostas por `scripts/gerar-musica.py`. Podes trocar qualquer
uma por outro mp3 com o mesmo nome. Calam-se sozinhas nas perguntas com som ou vídeo.
`fundos.json` diz onde repetir: não apagues.

## Música de anúncio por ronda 🎵

`round-<tipo>.mp3` toca em loop no ecrã de INTRO dessa ronda e faz fade-out
quando avanças para o 3…2…1. Sem ficheiro → toca o sting genérico (`round-start.mp3`/synth).
Já geradas por `scripts/fetch-round-music.sh` (timestamps afináveis no script):

| Ficheiro | Ronda | Música |
|---|---|---|
| `round-fastFinger.mp3` | O Dedo Mais Rapidinho | "Deja Vu" — Initial D |
| `round-ordering.mp3` | Ordena Lá Isso | "ABC" — Jackson 5 |
| `round-wheel.mp3` | Roleta da Sorte | "Get Lucky" — Daft Punk |
| `round-highStakes.mp3` | Apostas Altas | "Poker Face" — Lady Gaga |
| `round-dart.mp3` | Lança o Dardo | Tema do James Bond |
| `round-reflex.mp3` | Reflexo | "Flash" — Queen |
| `round-bomb.mp3` | A Bomba | "T.N.T." — AC/DC |
| `round-pointThief.mp3` | O Ladrão de Pontos | Tema da Pantera Cor-de-Rosa |
| `round-finalCountdown.mp3` | A Contagem Final | "The Final Countdown" — Europe |
| `round-chaoCai.mp3`, `round-oQueEIsto.mp3`, `round-salto.mp3`, `round-theFloor.mp3` | rondas novas | originais (`scripts/gerar-musica.py`) |
| `victory.mp3` | Vitória final | "We Are the Champions" — Queen |

Dicas: efeitos curtos (≤2 s); músicas de ronda ~20 s com fade já incluído.
Depois de adicionar/trocar ficheiros, recarrega a página da TV.
