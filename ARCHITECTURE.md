# Quiz Master — Arquitetura

Jogo de quiz estilo BUZZ, para festas em rede local (LAN) ou online por salas. Um ecrã de TV, um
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

### Modo online

```bash
npm run start:online      # QUIZ_ONLINE=1: salas a pedido, cada uma com código e PIN
```

Em `/` cria-se uma sala ou escreve-se o código; os links levam `?room=CÓDIGO`.
Variáveis (`server/.env.example`): `PUBLIC_URL` (vai para o QR) e `TRUST_PROXY=1`
quando há um proxy/load balancer à frente. Sem `QUIZ_ONLINE` nada muda: há uma
sala única e ninguém vê códigos.

O PIN de admin (modo festa) define-se em `server/.env` (`ADMIN_PIN=…`) ou é gerado e impresso
ao arrancar.

## Forma do sistema

```
client/ (React 19 + Vite + Tailwind v4 + Zustand)   server/ (Node + Express + Socket.IO)
  net/socket.js  ── socket.io ─────────────────────►  src/sockets/  (player|admin|display)
  net/room.js · net/clock.js                          src/rooms/    (RoomManager → 1 Game por sala)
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

### Salas
`RoomManager` é dono de todas as salas; cada uma tem um `Game` isolado e um canal
próprio (`roomChannel.js`) com a mesma superfície do `io`. O `Game` **nunca** vê o
`io` global, por isso não consegue difundir para fora da sala. Salas sem ligações
há 30 min fecham. Uma exceção num timer fecha a ronda dessa sala
(`Game.abortRound`), sem tocar nas outras.

O estado vive em memória: reiniciar o servidor termina os jogos, e correr várias
instâncias exige encaminhar cada sala sempre para a mesma.

### Identidade e resiliência
Equipas são indexadas por `teamId` (uuid), **nunca** por socket.id. O `teamId` é
público; a credencial é o `token`, enviado só à própria equipa no `player:joined`.
O telemóvel guarda `{teamId, token, name}` em `localStorage` (por sala); ao religar
reenvia-os e o servidor restaura pontos + estado de ronda. Em modo festa também se
recupera uma equipa pelo nome; online não (`nome_em_uso`). Um socket que cai só marca a equipa
como desligada — nada se perde. Ver o drill em `server/scripts/reconnect.mjs`.

### Rede lenta
- **`phaseId`**: cada `round:phase` traz um id único e os inputs devolvem-no. Uma
  reação a uma fase que já passou é recusada (`fase_ultrapassada`). Nas rondas,
  anunciar fases só por `setPhase`/`emitPhase`.
- **Relógio**: `net/clock.js` mede o desvio por ida-e-volta.
- **"Já responderam todos?"**: usar `waitingFor(map)`, que compara equipas e ignora
  as desligadas; nunca comparar contagens.
- **Dar a vez**: usar `presentTeams()`/`drawInTurn()`, para não calhar a quem caiu.
- **Pausa**: `ctx.now()` é tempo de jogo (para na pausa); `ctx.wallNow()` é hora real.

### Timers
`TimerService` regista todos os timeouts com uma chave (`round:question`,
`round:drain`, …). Trocar de ronda faz `clearPrefix('round:')`; o reset faz
`clearAll()`. Suporta pausa/retoma. Isto elimina a classe de bugs de timers
fantasma da versão anterior.

### Contrato de rondas (`src/core/Round.js`)
Cada ronda estende `Round` e implementa o ciclo de vida (`onStart`,
`onAdminNext`, `onAnswer`, `onBuzz`, `onPick`, `onDisplayEvent`) e leituras sem
efeitos (`getSnapshot`, `getPrivateFor`, `getSummary`). Fases partilhadas no
enum `Phase`. A escolha de categoria (lotaria ponderada para os últimos
classificados) é partilhada na base via `startCategoryPick`.

Adicionar uma ronda = criar `src/rounds/XRound.js`, registá-la em
`src/core/Game.js` (`ROUND_CLASSES`), adicionar config em
`src/config/gameConfig.js`, e uma cena/controlo no cliente
(`display/roundScenes.jsx`, `play/controls/index.js`).

## As rondas

| Ronda | Mecânica |
|---|---|
| O Dedo Mais Rapidinho | todos respondem; certa = base + bónus por velocidade |
| Ordena Lá Isso | ordenar 4 itens; crédito parcial + bónus se perfeito |
| O Ladrão de Pontos | o 1.º a acertar rouba pontos a uma equipa à escolha |
| Botão Vermelho | fila de buzz; errar passa a vez ao próximo (por menos pontos) |
| Memória | vídeo/imagem na TV → pergunta de memória |
| Sequência V/F | verdadeiro/falso rápido com multiplicador de sequência (máx ×2) |
| Apostas Altas | aposta secreta antes da pergunta; certa ganha, errada perde |
| Lança o Dardo | 2 vidas cada; o 1.º a acertar lança um dardo num alvo em movimento; sobreviver paga, ser eliminado custa |
| A Bomba | rastilho escondido; acerta para passar; explode = perde pontos |
| Reflexo | pares no ecrã; carrega no vermelho quando combinam |
| Roleta da Sorte | roleta de efeitos + pergunta que os resolve |
| A Contagem Final | a pontuação escoa em direto; 0 = eliminado; último vivo ganha |

As regras e a pontuação de cada ronda (o que o anfitrião lê em voz alta) vivem
em `gameConfig.js` (`rules` + `pointsInfo`) e aparecem no painel de admin no ⓘ
de cada ronda.

Conteúdo (pt-PT) em `server/src/questions/banks/`. O arranque valida schema +
oferta vs procura + existência dos media (`validate.js`) e falha se algo faltar.

## Testes

```bash
cd server
npm test                          # testes unitários + salas com sockets reais
npm run test:e2e                  # rondas novas + finale, em tempo real (~3 min)
node scripts/smoke.mjs <ronda>    # 1 ronda ponta-a-ponta por sockets reais
node scripts/reconnect.mjs        # queda+religação, PIN, session:replaced
node scripts/fullgame.mjs 8       # jogo completo, 8 equipas, 11 rondas
```

## Caminho para app local (futuro)
O cliente é uma SPA fina que só fala socket.io → embrulhar em **Tauri/Electron**
é quase directo (empacotar o servidor Node como processo-filho; o QR já deriva
de `window.location`). React Native seria reescrever a camada visual.
