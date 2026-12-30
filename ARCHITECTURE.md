# Quiz Master — Arquitetura

Jogo de quiz estilo BUZZ para festas em rede local (LAN). Um ecrã de TV, um
painel de anfitrião, e jogadores nos telemóveis com 4 botões coloridos + um
grande botão vermelho. Até **8 equipas**, sem hardware (só telemóveis).

## Como correr

```bash
# desenvolvimento (servidor :3000 + Vite :5173, com proxy)
npm run dev

# produção / festa (uma origem só em :3000)
npm run build && npm start
# → a consola mostra o URL de acesso (http://<ip-da-lan>:3000) e o PIN de admin
```

- **TV**: abrir `http://<ip>:3000/display` (toca no ecrã para ativar o som + fullscreen)
- **Anfitrião**: `http://<ip>:3000/admin` (pede o PIN da consola)
- **Jogadores**: apontam a câmara ao QR code na TV → `http://<ip>:3000/`

O PIN de admin define-se em `server/.env` (`ADMIN_PIN=…`) ou é gerado e impresso
ao arrancar.

## Forma do sistema

```
client/ (React 19 + Vite + Tailwind v4 + Zustand)   server/ (Node + Express + Socket.IO)
  net/socket.js  ── socket.io ─────────────────────►  src/sockets/  (player|admin|display)
  state/store.js ◄── state:sync / round:phase ──────  src/core/Game.js (orquestrador)
  pages/{Join,Play,Display,Admin}                     src/core/GameState.js (equipas por teamId)
  play/controls/  display/scenes/ (registos/ronda)    src/core/Round.js  + src/rounds/*.js
                                                      src/core/TimerService.js (timers nomeados)
```

**Princípio central**: o servidor é dono de TODO o estado. O cliente é um
renderizador puro — recebe um snapshot completo (`state:sync`) em cada
(re)ligação e em cada transição de fase (`round:phase`). Não há máquinas de
estado nem `setTimeout` de jogo no cliente; os countdowns derivam de um
_deadline_ absoluto do servidor corrigido pelo desvio de relógio.

### Identidade e resiliência
Equipas são indexadas por `teamId` (uuid), **nunca** por socket.id. O telemóvel
guarda `{teamId, name}` em `localStorage`; ao religar reenvia o teamId e o
servidor restaura pontos + estado de ronda. Um socket que cai só marca a equipa
como desligada — nada se perde. Ver o drill em `server/scripts/reconnect.mjs`.

### Perfis, recordes e conquistas (`src/profiles/`)
O que sobrevive entre jogos, em `server/data/` (fora do git; `QUIZ_DATA_DIR` muda a pasta).
- **`ProfileStore`**: perfis, fotos e um ficheiro JSON por jogo. Só guarda factos.
- **`MatchRecorder`**: ouve os eventos que o `Game` já emite; as rondas não o conhecem.
  Uma ronda nova tem estatísticas se seguir a convenção `QUESTION { question: { id,
  category } }` → `REVEAL { perTeam: [{ teamId, answered, correct }] }`. Um erro aqui
  é registado na consola e nunca interrompe o jogo.
- **`stats.js` / `achievements.js`**: funções puras sobre os jogos guardados. Mudar uma
  regra ou juntar uma conquista recalcula o passado inteiro.
- **`questions/history.js`** (`question-history.json`): que perguntas e temas já saíram e em
  que jogo. O sorteio tira primeiro as nunca vistas, depois as vistas há mais tempo; os temas
  oferecidos seguem a mesma ideia. Só ordena, nunca exclui. Apagar o ficheiro recomeça do zero.
- **`api.js`**: leitura (`/api/profiles`, `/api/records`). Escreve-se só por socket.

Só um jogo que chega ao fim da Contagem Final conta para vitórias; as respostas e
rondas contam sempre. Jogos só com convidados não são guardados.
Páginas: `/records` e `/records/:id`.

### Som da equipa
`team.soundId`, um dos ids de `shared/sounds/team.json` (validado em `src/players/sound.js`).
Escolhe-se ao entrar ou no lobby (`player:setSound`) e guarda-se no perfil. Nunca há dois iguais no
mesmo jogo: fica quem chegou primeiro (mesmo que caia), e os outros recebem um livre. Se o som do
perfil estiver ocupado hoje, o perfil não muda.
Os mp3 saem de `scripts/gerar-sons-equipas.py`, todos com o mesmo volume.

### Inputs atrasados e quedas
- **`phaseId`**: cada `round:phase` traz um id único e os inputs devolvem-no. Uma
  reação a uma fase que já passou (ex: duplo toque em "Próxima") é recusada. Nas
  rondas, anunciar fases só por `setPhase`/`emitPhase`.
- **"Já responderam todos?"**: usar `waitingFor(map)`, que compara equipas e ignora
  as desligadas; nunca comparar contagens.
- **Empates**: `game:ended` leva `winners` (todos os do topo); `winner` é só o primeiro. No cliente, `state/winners.js`.
- **Dar a vez**: usar `presentTeams()`/`drawInTurn()`, para não calhar a quem caiu.
- **Pausa**: recusa inputs; `ctx.now()` é tempo de jogo (para na pausa) e
  `ctx.wallNow()` é hora real.
- **Erros**: uma exceção num timer fecha a ronda (`Game.abortRound`) e devolve o
  jogo ao intervalo, com pontos e equipas intactos.

### Timers
`TimerService` regista todos os timeouts com uma chave (`round:question`,
`round:drain`, …). Trocar de ronda faz `clearPrefix('round:')`; o reset faz
`clearAll()`. Suporta pausa/retoma. Isto elimina a classe de bugs de timers
fantasma da versão anterior.

### Modos de jogo (`game.playMode`)
Escolhe-se no lobby (`admin:setPlayMode` ou `hostAction 'setPlayMode'`), fica para o "jogar outra vez":
- `show` (omissão) — corre sozinho, todos na mesma sala;
- `hosted` — o anfitrião arranca rondas e avança; nada anda sozinho. Arrancar uma ronda avulsa ou
  parar um espetáculo passa o jogo para aqui;
- `remote` — como `show`, para quem está fora de casa. Só com `PUBLIC_URL` (`remoteAvailable`);
  o servidor nunca abre túneis. `npm run remote` traz os dois e `PLAY_MODE=remote`.

**Pausa** (`player:pause { paused }`): em `show`/`remote` qualquer equipa pausa e retoma (com
`pauseCooldownMs` por equipa); em `hosted` só o anfitrião. `game.pausedBy` = `{ teamId, name }`, ou
`null` se foi o admin. Saltar e parar são sempre só do anfitrião/admin.

**Pausa e animações**: a TV anima a partir de carimbos de hora real: `round.startedAt` (em todas as
fases) e, em algumas, `revealAt`, `explodedAt`, `done.resolvedAt` ou o `at` do Reflexo. Em pausa, o
"agora" é `game.pausedAt`; ao retomar, `Round.shiftClock(ms)` empurra-os todos. Uma ronda com um
carimbo novo junta-o a `STAMPS` (`Round.js`) ou estende `shiftClock`. Retomar manda `game:paused` e
`state:sync`, nunca `round:phase`: é nesse evento que disparam os sons e as falas.

### Modo espetáculo (`src/core/ShowRunner.js`)
"Começar o jogo" e mais ninguém carrega em nada: INTRO → perguntas → reveals →
placar da ronda → classificação geral → ronda seguinte … → Contagem Final → vencedor.
- **Uma regra só**: uma fase sem nenhum timer `round:` está à espera de um humano; fica
  no ar o tempo de `config/showConfig.js` (`dwell`, com exceções por ronda) e avança por
  `game.adminNext()`. As rondas não sabem que o espetáculo existe — uma ronda nova só
  precisa de um `reveal` próprio se a animação passar dos 6,5 s (ou de `revealMs` no phaseData).
- **Voz**: o servidor não ouve a TV; `config/voiceTimings.json` guarda a duração das falas em cada
  língua (escrito por `scripts/gerar-voz-elevenlabs.py`), e o INTRO e o placar esperam por elas
  (`showConfig.voice.marginMs` é a folga). `test/hostVoiceTiming.test.js` compara com os mp3.
- **Nunca encrava**: um cão de guarda apanha fases que perderam o timer; uma fase com mais
  de `stuckMs` é empurrada (Avançar → Saltar → Revelar → prazo a zero → fechar a ronda);
  uma final saltada ou rebentada acaba o jogo com quem vai à frente.
- **Listas** (`presets`): acabam sempre em `finalCountdown`; o admin também faz a sua (`custom`).
- **Estado**: `show` no `state:sync` e em `show:update` — `{ running, status, preset, playlist,
  index, next, autoAdvance: { deadline, durationMs, remainingMs } | null }`; `null` = modo manual.
  `autoAdvance` só existe quando a fase não tem `deadline` seu; em pausa vem `remainingMs`.
- **Comandos**: `admin:show` ou, no telemóvel do anfitrião, `player:hostAction` com as mesmas ações
  (`startShow`, `skipPhase`, `skipRound`, `stopShow`, `playAgain`).
  Com o espetáculo a correr recusam-se rondas avulsas; parado, tudo volta a ser à mão.

### Contrato de rondas (`src/core/Round.js`)
Cada ronda estende `Round` e implementa o ciclo de vida (`onStart`,
`onAdminNext`, `onAnswer`, `onBuzz`, `onPick`, `onDisplayEvent`) e leituras sem
efeitos (`getSnapshot`, `getPrivateFor`, `getSummary`). Fases partilhadas no
enum `Phase`. A escolha de categoria (lotaria ponderada para os últimos
classificados) é partilhada na base via `startCategoryPick`.

Adicionar uma ronda = criar `src/rounds/XRound.js`, registá-la em
`src/core/Game.js` (`ROUND_CLASSES`), adicionar config em
`src/config/gameConfig.js` (+ textos em inglês em `gameConfig.en.js`), e no cliente:
- telemóvel: controlo da fase QUESTION em `play/controls/` (registo em
  `play/controls/index.js`) e, se a ronda tiver fases ou ecrãs próprios, uma
  vista em `play/views/` (`ROUND_VIEWS`);
- TV clássica (2D): cena em `display/rounds/` (registo em `display/roundScenes.jsx`);
- TV animada (3D, o modo por omissão de `/display`): um palco próprio em
  `display3d/rounds/<ronda>/` (`Stage` + `Hud` + `direct`, registo em
  `display3d/rounds/index.js`). Sem palco, a cena 2D aparece num painel sobre o
  estúdio e fica um aviso `[tv3d]` na consola: é rede de segurança, não um destino.

### TV animada (`client/src/display3d/`)
- `useShowDirector.js` é o realizador: estado do servidor → cena, plano, humores, luz.
- As fases comuns (lobby, intro, 3-2-1, tema, apostas, roubo, pontos, classificação,
  vitória) passam-se todas no estúdio com os MESMOS atores: `formation.js` diz onde
  fica cada um e `Podiums`/`HostSpot` levam-nos lá; as peças de cada fase (`sets/`)
  entram e saem com `SetPiece`.
- Entre o estúdio e um palco de ronda passa uma cortina (`useStageSwap`): o palco
  antigo fica montado até ela fechar, e só abre com o novo já desenhado.
- O modo clássico (2D) só com `?mode=classic` (não é lembrado) ou sem WebGL2.
- `standings.js` é o guião no tempo do placar e da classificação (quem sobe, quando, e o que o
  apresentador diz): desenham-no `Podiums`/`useShowDirector` e diz-o `hostBrain`. O tempo que o
  servidor lhe dá está em `showConfig.dwell`; `server/test/standings.test.js` avisa se não chegar.
  Para o filmar: `node server/scripts/stage/standings.mjs <pasta> 8` (`VOZ=1` escreve o que se ouve).
- O apresentador anda a pé de marca em marca; o que faz parado ou a falar sai de
  `presenters/acting.js`. Não dança: dançar é só do primeiro lugar (`standingsMoods` em `players/moods.js`).
- `locomotion.jsx` é o único sítio das cenas comuns que diz às personagens que andam.

**Roleta da Sorte**: `WheelRound.js` trata do que é comum (girar, passos com prazo, perguntas,
pontos, REVEAL) e `rounds/wheel/challenges.js` do que se faz em cada fatia. Um passo é a fase
`challenge` com `phaseData.step`; `openStep` recolhe uma entrada por equipa e fecha-se quando já não
falta ninguém ligado ou no fim do prazo. Fatia nova = entrada em `effects` (`gameConfig.js` + `.en.js`),
desafio em `challenges.js`, textos da TV em `client/src/display/wheelParts.jsx`, ecrã do telemóvel em
`play/controls/WheelChallengeControls.jsx` e fala `roleta-<id>` no guião. Desafios físicos e perguntas
de opinião: `config/wheelPrompts.js`.

**O Cofre** (`cofre`): `CofreRound.js` conduz os assaltos (pergunta → reveal → fase `decision` →
revelação das decisões, com `phaseData.done`); as contas (limite de perguntas, dificuldade de cada
pergunta, divisão da mesa) estão em `rounds/cofre/rules.js`, sem estado. A decisão chega por
`player:pick { kind: 'leave', value: true|false }` e só se anuncia QUEM decidiu (`S2C.ANSWERED`).
Os pontos afinam-se com `node server/scripts/simCofre.js [jogos] [valores]`, que joga a ronda a sério.

**A Mentira Coletiva** (`mentiraColetiva`): QUESTION (escrever, `player:pick { kind: 'lie' }`) → VOTE →
REVEAL com `paid: false`, enquanto a TV revela `steps` uma a uma → os pontos entram e o REVEAL é
reanunciado com `paid: true`. O texto trata-se em `rounds/mentira/lies.js` (minúsculas, sem artigo
inicial, gralhas da verdade); o guião da encenação está em `display3d/rounds/mentiraColetiva/timeline.js`.

**Ronda desligada**: `disabled: true` na ronda em `gameConfig.js` tira-a do painel (`Game.catalog`),
das listas do espetáculo (`ShowRunner`) e da maratona; o código, os testes e uma lista à medida que a
peça pelo nome continuam a funcionar. É o caso da Roleta da Sorte.

**Dificuldade das perguntas**: `dificuldade: 1|2|3` (opcional, 2 se faltar) em cada pergunta de
`perguntas/`; o sorteio aceita `difficulty` (`questions/index.js`). Não entra no id da pergunta.

`O Chão Cai` (`chaoCai`) é a ronda de referência com as três camadas.
Para ver uma cena sem montar uma festa: `node server/scripts/stage/<ronda>.mjs [animated|classic]`
tira fotografias de cada fase (precisa de `npm run build`). `show.mjs` fotografa as
fases comuns e as passagens; `audit.mjs` lista que cena dá cada ronda em cada fase.

## As 18 rondas

| Ronda | Mecânica |
|---|---|
| O Dedo Mais Rápido | todos respondem; certa = base + bónus por velocidade |
| Ordena Lá Isso | ordenar 4 itens; crédito parcial + bónus se perfeito |
| O Chão Cai | verdadeiro/falso por ondas; o lado errado cai e quem cai fica de fora até à onda seguinte |
| O Que É Isto? | imagem em grande plano extremo que vai recuando; buzz para responder sozinho — quanto mais cedo, mais vale |
| Roleta da Sorte *(desligada)* | 4 giros, 4 desafios diferentes de 10: duelo, corrida de toques, cadeira quente, desafio físico votado pela sala… |
| O Cofre | 2 assaltos; cada certa enche o saco e vale mais do que a anterior; errar deixa o saco na mesa; depois de cada pergunta decide-se em segredo sair (guardar o saco e repartir a mesa) ou ficar |
| Apostas Altas | aposta secreta antes da pergunta; certa ganha, errada perde |
| O Salto | resposta numérica; cada equipa salta para o seu número numa ponte de min a max, que se parte no número certo: ganha o mais perto SEM passar, quem passou cai |
| Lança o Dardo | 2 vidas cada; o 1.º a acertar lança um dardo num alvo em movimento |
| O Batoteiro | uma equipa recebe a resposta às escondidas; depois vota-se em quem foi |
| A Mentira Coletiva | cada equipa escreve uma resposta falsa; vota-se entre todas e a verdadeira |
| Palavras Proibidas | uma equipa descreve em voz alta sem dizer as palavras proibidas |
| A Cadeia | lista com intrusos, à vez; fechar a lista no momento certo paga, cedo demais custa |
| O Território | chão dividido em territórios com tema; duelos de relógio contra um vizinho, quem perde entrega o território |
| A Bomba | rastilho escondido; acerta para passar; explode = perde pontos |
| Reflexo | pares no ecrã; carrega no vermelho quando combinam |
| O Ladrão de Pontos | buzz para responder sozinho; certa = pontos + rouba a uma equipa à escolha; errar passa a vez |
| A Contagem Final | a pontuação escoa em direto; 0 = eliminado; último vivo ganha |

As regras e a pontuação de cada ronda (o que o anfitrião lê em voz alta) vivem
em `gameConfig.js` (`rules` + `pointsInfo`) e aparecem no painel de admin no ⓘ
de cada ronda.

Conteúdo (pt-PT) em `server/src/questions/banks/`. O arranque valida schema +
oferta vs procura + existência dos media (`validate.js`) e falha se algo faltar.

## Som (só na TV)
- `sound/SoundManager.js` — canais (música, fundo, efeitos, voz), sons das equipas e volumes.
- `sound/teamSounds.js` — o som que cada equipa escolheu: `TEAM_SOUND_RULES` diz, ronda a ronda,
  quando a TV o pode tocar. **Só quando já se vê no ecrã quem foi**; senão, som neutro (no Batoteiro,
  sempre). Uma ronda nova tem de lá estar (`server/test/teamSound.test.js`). A fila que evita o
  barulho de 8 respostas juntas também está aqui.
- `sound/useSoundCues.js` — evento do servidor → efeito; `bedFor` escolhe a música de fundo.
- `sound/hostBrain.js` — decide o que o apresentador diz (puro, testado em Node);
  `useHost.js` decide se cabe (prioridades e silêncios). Só existe em português.
- `sound/nameSpeaker.js` — diz os nomes das equipas com a voz pt do browser da TV (as frases à volta
  são gravadas). É a peça a trocar por outro motor; sem voz portuguesa, o nome fica só no balão.
- `sound/stageCues.js` — efeitos sincronizados com as animações 3D. Se mudares os tempos de
  um palco, `server/test/stageCues.test.js` avisa para atualizar aqui. O Salto não tem cópia:
  som, TV (3D e clássica) e telemóvel leem o mesmo guião (`display3d/rounds/salto/timeline.js`).
- `sound/useHostSpeaking.js` — hook: há voz a sair agora? (para a boca do apresentador 3D).
- Origem e licença de todos os sons: `CREDITS.md`.

## Testes

```bash
cd server
npm test                          # testes unitários (node --test, relógio falso)
npm run test:e2e                  # rondas novas + finale, em tempo real (~3 min)
node scripts/smoke.mjs <ronda>    # 1 ronda ponta-a-ponta por sockets reais
node scripts/reconnect.mjs        # queda+religação, PIN, session:replaced
node scripts/show.mjs quick       # modo espetáculo em tempo real, sem ninguém a avançar (quick|normal|marathon)
node scripts/fullgame.mjs 8       # jogo simulado, 8 equipas (não cobre todas as rondas)
TV=1 node scripts/fullgame.mjs 8  # o mesmo com uma TV real no Chromium, a vigiar a consola
```

## Caminho para app local (futuro)
O cliente é uma SPA fina que só fala socket.io → embrulhar em **Tauri/Electron**
é quase directo (empacotar o servidor Node como processo-filho; o QR já deriva
de `window.location`). React Native seria reescrever a camada visual.
