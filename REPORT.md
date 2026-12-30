# quiz-master — 3 rondas novas (Intérprete, Confiança, Cadeia), Hollywood, auditoria de temas

## 0-A3. Intérprete com banco próprio + linguagem de design limpa

### O Intérprete — cartas dedicadas estilo Taboo (formato investigado)
Deixou de reutilizar perguntas de cultura geral. Tipo de pergunta NOVO
`perguntas/interprete/` (formato Taboo oficial: alvo + ~5 proibidas; a variante
de famosos/personagens é a recomendada para descrever pessoas):
- **16 cartas** em `famosos-personagens.js`: CR7, Einstein, Harry Potter, Darth Vader,
  Marilyn, Shrek, Amália, Homer Simpson, MJ, Cleópatra, Super Mário, Mourinho, Batman,
  Isabel II, Pikachu, Dalí. Regra de autoria escrita no ficheiro: **distratores
  confundíveis com o alvo** (CR7 vs Messi vs Figo) para obrigar a descrever o detalhe.
- `proibidas:` escritas à mão (as palavras que tornariam a descrição trivial) + o
  próprio nome sempre proibido (merge automático no `forbiddenWords`).
- Wiring: normalizer `interprete` no authoring, ramo no validate (4 opções + ≥3
  proibidas + oferta ≥ questionCount), `choiceDemand` já não conta o Intérprete.

### Linguagem de design (investigação: Kahoot/trivia-TV)
Princípios adotados (e gravados em memória): hierarquia clara — pergunta grande,
jogadores+pontos sempre visíveis, reveal nítido; **cor comunica estado**
(verde=certo/apanhado, vermelho=errado/eliminado) via badges; **emojis só quando são
informação** (❤️ vidas, 🔥 sequência, 💣 identidade da bomba, ✓✗); copy sóbrio.
Passe aplicado a TV + telemóvel: fora os emojis-reação gigantes (🤡😎🚨💀✅❌😴),
fora o texto "com cara de palhaço" (pedido revertido pelo dono), reveals do Dardo/
Batoteiro/Cadeia/Intérprete/Confiança reescritos com badges coloridos.

## 0-A2. Segunda vaga de afinações (pedidos do dono)

### Enredos em Emoji — reescritos de raiz
Regra nova (no cabeçalho do ficheiro): **nunca usar o emoji-cartaz do filme** (🦈 entregava
o Jaws). As 11 novas codificam por ângulo OBLÍQUO — o 1.º ato esquecido do Psico (o roubo
do dinheiro, não o duche), O Padrinho pela cabeça de cavalo + laranjas, Star Wars contado
pelos droides, Titanic pela velhota e o colar, Squid Game pelo cartão de formas (sem boneca).
Distratores partilham elementos (DiCaprio em Shutter Island vs Inception; Touro Enraivecido
vs Rocky no boxe+carne; Hannibal como distrator de O Silêncio dos Inocentes).

### "O Que Mudou" — tentado e CORTADO pelo dono
Duas iterações (pares de imagens alteradas; mosaicos 5×5 + efeito Mandela) foram
construídas e **rejeitadas à vista** ("looks terrible") — o ficheiro foi apagado e todo o
media associado (6 mosaicos + par do Chade) removido do disco. A Memória fica só com
clips do mundo real (8 perguntas). O que SOBREVIVE desta experiência é o encanamento:
`imagemDepois:` no authoring e o timer `imageSec` no `MemoryRound` (correção real: uma
pergunta de memória só-imagem ficava pendurada 90s no failsafe). Se um dia a ideia
voltar, o motor está pronto — o problema era o conteúdo, não a mecânica.

### Cadeia — fechar custa caro
Penalização subida a pedido: fechar mal custa **−10 fixos − 10 por cada certa em falta**
(`stopPenaltyBase:10` + `stopPenaltyPerMissing:10`). Fechar uma lista acabada de abrir
com 7 certas livres = **−80**. Só fecha quem tem a certeza.

### Revisão global de pontos (fairness)
Análise de pontos esperados por ronda (equipa típica, ~60% de acerto):

| Ronda | Antes (típico/máx) | Problema | Mudança |
|---|---|---|---|
| Sequência V/F | ~180 / 600 | dominava o jogo (15 perguntas × máx 40) | **questionCount 15→12** |
| O Intérprete | ~50 / 90 | "certa" pagava menos que em todo o lado | **answererPoints 15→20** |
| A Contagem Final | morte em 4-6 perguntas | dreno 4/s contínuo com rampa esmagava | ver abaixo |
| restantes | 60-210 típico | equilibradas entre si | sem mudança |

**Contagem Final re-afinada** — o dreno **começa baixo e vai aumentando** (pedido do dono).
Congela para quem já respondeu, portanto castiga hesitação, não conhecimento:
`drainPerSecond` 4→**1**, `drainRampPerQuestion` 1→**2**, `correctPoints` 25→**35**,
`timeLimit` 12→**10**, `interQuestionMs` 4000→**3000**, `startFloor` 30→**60**.

Curva simulada (partindo de 200 pontos):

| Perfil | Morre à… |
|---|---|
| passiva (não responde) | Q4 |
| média (60% certas, ~5s) | Q9 |
| perfeita (certa em 2s) | Q23 (~5 min) |

A rampa de +2/s garante desfecho mesmo num duelo de duas equipas fortes (à Q10 o dreno já
é 19/s: a certa deixa de cobrir o tempo perdido a pensar). Q1 é praticamente grátis —
a tensão constrói-se. Testes recalibrados aos números novos.

**Cadeia — nota sobre o −10 fixo:** só se aplica a quem fecha MAL. Fechar no momento
certo é **+10 limpos** (assertion explícita no teste). Fechar com N certas em falta:
−(10 + 10×N).

## 0-A. Afinações desta iteração (pedidos do dono)

### Inception refeito — logos inteiros e com tempo
O clip antigo mostrava os logos numa fração de segundo e cortados. Novo `inception.mp4`
(30s, trailer oficial): o cartão com os TRÊS estúdios (Legendary + Warner + Syncopy)
aparece em ecrã inteiro e fica **congelado 4 segundos extra** (frame freeze com a música
contínua — o vídeo salta 4s de footage a seguir, para o áudio nunca dessincronizar).
Total: ~6s de logos bem legíveis. A pergunta ("qual NÃO apareceu? → Paramount") mantém-se.

### A Cadeia — botão "🛑 FECHAR A LISTA" (risco)
Mudança de regra estrutural: **a lista já NÃO fecha sozinha quando as certas acabam** —
perceber que acabou passou a fazer parte do jogo. Na sua vez, a equipa tem sempre o botão
de fechar: se já não havia certas → **+10** (como se tivesse acertado mais uma) + fecho;
se ainda havia → **−5 por cada certa em falta** (clamp a 0) + fecho na mesma. O bónus de
sobrevivência (+30) continua a ir para todos os vivos no fecho. TV mostra o veredito
("fechou no momento certo: +10" / "fechou cedo demais — faltavam 3: −15"). Testes
atualizados (6, incluindo o cenário esgotar-e-declarar e o fecho precipitado).

### "O Que Mudou" — IMPLEMENTADO na Memória (pares de imagens)
O que era plano é agora mecânica: perguntas de memória com `imagem:` (versão A)
+ `imagemDepois:` (versão B). A versão A passa na TV **6 segundos** (novo `imageSec` na
config — imagens não disparam `mediaEnded`, por isso ganham timer próprio; antes uma
pergunta só-imagem ficava pendurada 90s no failsafe); a pergunta abre COM a versão B ao
lado, e compara-se de memória. Três pares iniciais, fabricados com magick e verificados
à vista:
1. Gerês com um círculo vermelho no céu → original ("o que desapareceu?")
2. Bandeira do Chade → primeira faixa recolorida de verde (fica a bandeira do MALI — ratoeira dupla)
3. Mona Lisa → espelhada
Banco da Memória: 9 → **12**. Receita para mais pares: qualquer imagem do repo + uma
alteração de magick (objeto desenhado/apagado, cor trocada, espelho) — verificar sempre à vista.

---

## 0. Iteração mais recente — TRÊS rondas novas IMPLEMENTADAS (16 no total)

### O Intérprete (`interprete`) — assimetria + voz
- Uma equipa sorteada (rotação justa) recebe no telemóvel a **resposta certa + palavras
  proibidas** (evento privado `interprete:secret`, mesmo encanamento do Batoteiro).
  Descreve EM VOZ ALTA; a app não ouve — a sala polícia as palavras proibidas.
- **O que veem os outros:** os 4 botões normais no telemóvel + a pergunta na TV, com a
  faixa "🎤 X está a descrever". O descritor não responde (`openAnswers(others)`).
- Pontos: acertador +15 · descritor +10 POR CADA equipa que acertou — os dois lados
  querem uma boa descrição.
- Palavras proibidas geradas automaticamente: todas as palavras da resposta certa
  + as 3 palavras mais longas da pergunta (`InterpreteRound.forbiddenWords`).

### Medidor de Confiança (`confianca`) — calibração
- Escolhes a opção E ajustas um slider 0-100%. Certa: +40 × confiança. Errada:
  **−40 × confiança** (clamp a 0). 0% = palpite grátis.
- Telemóvel: dois passos (opção → slider com pré-visualização "certa +X · errada −X" →
  BLOQUEAR). O payload de resposta passou a aceitar objetos: `{ option, confidence }`.
- TV no reveal: barras de confiança por equipa, ordenadas — vê-se logo quem é
  fanfarrão e quem é cauteloso.

### A Cadeia (`cadeia`) — lista com intrusos, à vez
- Tipo de pergunta NOVO: `perguntas/lista/*.js` com `certas:` + `intrusos:` (authoring
  baralha e valida: 7-12 itens, ≥5 certas, ≥2 intrusos). Banco inicial: 8 listas
  (vizinhos da Alemanha, campeões europeus, símbolos químicos de 1 letra, Óscares de
  Melhor Filme com a ratoeira La La Land, CPLP, campeãs mundiais, Saramago, marcas portuguesas).
- À vez (12s), cada equipa escolhe um item livre na grelha: certo +10 e continua;
  intruso ou timeout = fora da lista. **A lista fecha quando os certos acabam**
  (regra pedida pelo dono), quando resta 1 equipa ou quando caem todos — vivos no
  fecho levam +30.
- TV: grelha viva (verde = certo escolhido, vermelho = intruso) com quem escolheu o quê;
  no reveal a grelha resolve-se toda. Telemóvel: grelha jogável só na tua vez.

**Testes:** 11 novos (segredo privado do Intérprete nunca no phaseData público; rotação;
pagamentos dos dois lados; clamp/validação da confiança; regras todas da Cadeia incluindo
fecho por lista esgotada). Suite completa verde.

---

# (iteração anterior) O Batoteiro jogável, tema Disney, imagens em todo o lado

Continuação do trabalho anterior (auditoria visual de imagens, 6 temas novos, Memória
8→19, dardo com self-hit). Esta iteração: **O Batoteiro implementado de ponta a ponta**,
tema **Disney** com músicas e personagens, **imagens representativas** nas perguntas
só-texto, e novas propostas de rondas com a mesma energia social do Batoteiro.
Tudo verificado: media aberto à mão, testes verdes (`126/126`).

---

## 1. O Batoteiro — IMPLEMENTADO (a ronda que escolheste)

Jogável de ponta a ponta: servidor + TV + telemóvel + testes.

**Como funciona (por pergunta) — pontuação revista a pedido do dono:**
1. UMA equipa sorteada recebe a resposta certa no telemóvel — faixa secreta
   "🤫 És o BATOTEIRO! A certa é a B — …" (ninguém repete antes de todos terem sido).
2. Todos respondem normalmente. A TV avisa: *"uma destas equipas recebeu a resposta…"*.
3. Reveal normal: certa vale **+20** aos outros mas só **+10** ao batoteiro (teve a
   resposta de borla) — o batoteiro NÃO é revelado.
4. **Votação**: cada equipa vota no telemóvel em quem acha que foi (a TV mostra quem já
   votou, com 🗳️). Auto-voto proibido; um voto por equipa; timeout resolve com o que houver.
5. **Desmascaramento na TV**: quem o apanhou ganha +25; o batoteiro ganha **+25 por CADA
   equipa enganada — tenha acertado ou não**. Com 3 rivais enganados são +75, contra os
   míseros +10 de acertar: **errar de propósito para parecer inocente é muitas vezes a
   jogada certa**. Essa é a decisão deliciosa (e está testada: o teste 'errar de propósito
   é jogada' verifica que a batota bem jogada rende mais do que acertar à pergunta).

**Wiring real (ficheiros):**
- `server/src/rounds/BatoteiroRound.js` — a ronda (segredo via `emitToTeam` num evento
  privado `batoteiro:secret`; `getPrivateFor` cobre reconexões a meio da pergunta;
  o segredo NUNCA entra no `phaseData` público — testado).
- `server/src/core/Round.js` — nova fase `VOTE`; `protocol.js` — evento `BATOTEIRO_SECRET`
  + `PICK` aceita `kind:'vote'`; `Game.js` — registo (13 rondas); `validate.js` —
  `choiceDemand` conta as 5 perguntas; `gameConfig.js` — bloco com regras/pontos.
- Cliente: `BatoteiroControls.jsx` (faixa secreta + 4 botões; votação com estado local),
  `Play.jsx` (fase VOTE: votar → "voto registado" → resultado pessoal), `roundScenes.jsx`
  (`BatoteiroScene`: aviso na pergunta, quadro de votação, desmascaramento com 🚨/😎),
  `bindSocket.js`/`store.js` (o segredo limpa-se a cada fase nova).
- `server/test/rounds/batoteiro.test.js` — **7 testes**: segredo só ao batoteiro (evento
  + privado, nunca público), pagamentos (certa/apanhado/fuga), errar de propósito = 0 bónus,
  votos inválidos rejeitados, timeout, rotação sem repetições, fim ao `questionCount`.

**Config (`gameConfig.js`):** 5 perguntas · certa 20 (batoteiro: 10) · apanhar 25 ·
fuga 25/enganado (incondicional) · 20s pergunta · 20s votação.

## 2. Dardo — texto do palhaço 🤡

Reveal de self-hit agora diz: *"[Equipa] acertou em si própria, e com cara de palhaço
perdeu uma vida!"* (e na eliminação: *"…e, com cara de palhaço, foi ELIMINADA!"*) — com o
🤡 gigante na TV (`roundScenes.jsx`).

## 3. Tema Disney (12 perguntas — media em primeiro lugar)

`perguntas/escolha/disney.js` — categoria nova "Disney":

O dono endureceu o tema (regra nova em memória: nada de factos óbvios — músicas de
vilões/secundárias, sidekicks obscuros). Media em falta dessa edição foi gathered e
verificado:

| Tipo | Perguntas |
|---|---|
| **4 × música de VILÃO** (`som:`) | Be Prepared/Scar (O Rei Leão), Poor Unfortunate Souls/Ursula (A Pequena Sereia), Hellfire/Frollo (O Corcunda de Notre Dame), Shiny/Tamatoa (Moana). Clips 25-35s (yt-dlp→mp3 128k); Hellfire e Ursula normalizados (+10/+7 dB — secções baixas). ⚠️ revalidar: ouve os 4 antes da festa — cortes por timestamp, sem escuta humana. |
| **2 × personagem obscura** (`imagem:`) | **Meeko**, o guaxinim da Pocahontas (foto real de guaxinim — decorativa, o nome não está na imagem); **Yzma** de A Nova Onda do Imperador (cosplay SDCC 2014, recortada para tirar o Hades do lado). Baymax e Sininho ficaram no disco como reserva. |
| **6 × texto** | Mortimer (nome quase-Mickey), Simba="leão" em suaíli, Branca de Neve 1937, Toy Story 1.º 100% CGI, o anão que não existe (Trapalhão), Rei Tritão. |

## 4. Regra das imagens (política do repo — ler antes de acrescentar media)

Três regras, por ordem de importância:

1. **Nunca revelar a resposta.** A imagem pode mostrar algo **nomeado na pergunta**
   (Newton na pergunta do newton, Nokia na pergunta da Nokia), nunca a resposta
   (pergunta do Fleming → o bolor, não o retrato dele).
2. **Personagens de ficção: SEMPRE frames do próprio filme.** Nunca cosplay, nunca
   figuras/atores de parque temático, nunca fotos de animais reais a fazer de personagem,
   nunca esboços de produção. O jogador tem de ver a personagem tal como aparece no ecrã.
   *(O Wikimedia Commons apaga arte de personagens com direitos — a fonte prática é
   extrair um frame de um clip do filme: `yt-dlp --download-sections` + `ffmpeg -ss`,
   o mesmo pipeline dos vídeos da Memória. Ver §6 para os 3 casos refeitos.)*
3. **Cada tema novo leva 1-3 perguntas com media** (imagem, som ou vídeo).

Toda a imagem é **aberta e vista** antes de entrar; recortam-se placards de museu,
marcas de água e sobreposições.

### Imagens representativas nas perguntas de texto (pedido: "mostra o Pitágoras")
17 imagens novas do Wikimedia Commons, **todas abertas e vistas** antes de entrar,
recortadas quando havia texto de museu/painéis:

| Tema | Imagens adicionadas |
|---|---|
| Matemática | busto de Pitágoras (Capitolinos) na pergunta 3²+4²; concha de náutilo na de Fibonacci |
| Engenharia | retrato de Newton (Kneller 1689) na pergunta do Newton; siderurgia em faíscas na do aço |
| Medicina | placa de Petri com Penicillium (Fleming é a resposta — mostra-se o bolor, não o homem); coração real de dissecação na das 4 cavidades (visto de fora, não se contam) |
| Psicologia | divã do Freud Museum (sem retrato nem nome) na do pai da psicanálise; retrato de Pavlov na dos cães; grades de cela na da prisão de Stanford |
| Bioquímica | escultura de dupla hélice (sem letras) na das 4 bases; glóbulo vermelho (NIH) na da hemoglobina |
| Negócios | Nokia 3310 na da Nokia; retrato do Musk na do Musk; loja Zara de Los Angeles (zero contexto espanhol) na da Zara |
| Mitologia | busto de Homero (Altes Museum, recortado o painel do museu) na pergunta da Odisseia |

Rejeitadas na verificação visual (não entraram): modelo de coração de artigo científico
com painéis A/B/C (confundível com opções), ADN em placas metálicas ilegível na TV,
hemácias em microscopia cinzenta (pergunta é sobre a COR vermelha), cosplay do Stitch
com marca de água.

## 5. Próximas rondas — a família do Batoteiro (saber + estratégia + riso)

O que faz O Batoteiro funcionar: **informação assimétrica + leitura de pessoas em cima
de trivia a sério**. Três propostas na mesma veia (nenhuma implementada ainda):

### A) `mentiraColetiva` — **A Mentira Coletiva** (Fibbage à tuga) — M-L — ✅ implementada
- **Regra:** pergunta aberta e difícil na TV (*"Qual era a profissão do Afonso Costa antes
  da política?"*). Cada equipa **escreve uma resposta falsa mas credível** no telemóvel.
  Depois aparecem todas as respostas baralhadas (as falsas + a verdadeira): votar na
  verdadeira paga; **cada equipa que caia na TUA mentira paga-te a ti**.
- **Porquê:** é o Batoteiro invertido — em vez de esconderes que sabes, inventas para
  enganar. Zero sorte, 100% teatro + conhecimento.
- **Infra:** novo controlo de texto no telemóvel (primeiro input livre do jogo — o
  teclado nativo chega); novo tipo de pergunta `aberta` no banco (`text` + `correct`
  string) com ramo próprio no `validate.js`; fases QUESTION→VOTE reutilizam o padrão
  do Batoteiro (`Phase.VOTE` já existe desde hoje).

### B) `perguntaEnvenenada` — **A Pergunta Envenenada** — S-M
- **Regra:** a equipa em último lugar vê **só a categoria e a dificuldade** da próxima
  pergunta e **decide QUEM a responde** (presente envenenado ao líder, ou oferta fácil a
  um aliado…). Se o alvo acerta, ganha em dobro; se falha, os pontos vão para quem envenenou.
- **Porquê:** targeting estratégico com informação incompleta — "sei que ele é fraco em
  arte" é conhecimento social + trivia. E é um comeback natural para os últimos.
- **Infra:** teaser de categoria (o `startCategoryPick` já mostra categorias — aqui
  mostra-se sem escolher), `TargetPicker` para apontar, `openAnswers([alvo])` para o
  exclusivo (padrão que o `Round.js:124` já suporta).

### C) `sabotagem` — **A Sabotagem** — M
- **Regra:** antes de cada pergunta, quem vai em último escolhe uma **maldição** para uma
  equipa à escolha: ⏱ metade do tempo, 🔀 botões baralhados a meio, 🙈 opções escondidas
  nos primeiros 5s, 🐌 botões que só ativam aos 3s. Todos respondem a MESMA pergunta —
  só um sofre. Acertar amaldiçoado paga bónus.
- **Porquê:** é a única mecânica de **modificadores** — mexe no COMO se responde, não no
  quanto vale. Comédia garantida na sala ("olha ele com os botões trocados!").
- **Infra:** catálogo de maldições na config; o controlo `FourAnswerButtons` ganha props
  de modificador (shuffle/delay/hide vêm no `getPrivateFor` do alvo); pontos normais +
  bónus de resistência via `ctx.scoring.apply`.

**Ordem recomendada:** `perguntaEnvenenada` (mais pequena, reusa tudo), depois
`sabotagem`, e `mentiraColetiva` quando houver vontade de abrir o teclado no telemóvel —
é a maior, mas é a que mais se parece com uma noite de Jackbox.

### Atualização (lista de 13 ideias do dono — veredito)

**Shortlist aprovada pelo dono + parecer técnico:**
- **O Intérprete** (assimetria + voz): o descritor recebe no telemóvel a resposta + palavras
  proibidas (o encanamento secreto do Batoteiro serve tal e qual: `emitToTeam` +
  `getPrivateFor`); descreve EM VOZ ALTA na sala; os outros respondem nos 4 botões.
  As palavras proibidas são policiadas pela sala, não pela app. Esforço S-M. **Construir 1.º.**
- **Medidor de Confiança** (calibração): responde + slider 0-100%; certa paga a confiança,
  errada desconta-a. Verbo novo (calibração), zero colisão. Controlo novo (slider). S-M. **2.º.**
- **O Que Mudou** = a evolução natural da Memória: fase MEDIA mostra a versão A, fase
  QUESTION mostra a versão B alterada + "o que mudou?". O `question.media` já é suportado;
  só o `MemoryRound.openQuestion` (que hoje força `media:null`) precisa de aceitar um
  segundo media. O custo real é CONTEÚDO: pares de imagens adulteradas (magick: apagar
  objeto, trocar cor) são baratos; vídeo adulterado é caro. Começar por pares de imagens. **3.º.**
- **Cadeia SEM resposta aberta** (a dúvida do dono, resolvida): em vez de escreverem,
  a TV mostra uma grelha de 10-12 itens onde 7-8 pertencem à lista ("países com fronteira
  com a Alemanha") e o resto são intrusos. À vez, cada equipa escolhe um item ainda livre;
  escolher intruso (ou repetido/timeout) elimina-a da cadeia; a última leva o pote.
  Só botões, zero teclado. Precisa de um tipo de pergunta novo (`lista` com intrusos). M. **4.º.**

**Já coberto / cortado (para não repetir verbos):** Ordem certa = ronda `ordering` que já
existe; Preço certo (numérico) — boa ideia futura, reutilizaria o slider do Medidor;
Envenenar = a `perguntaEnvenenada` acima; Ringue e Passa a bola = mesma família de
targeting (ficam atrás da Envenenada); Leilão cego = variante do `leilao` do backlog;
Roda da desgraça = colide com `wheel` + `sabotagem`; Aliança = não precisa de código,
é regra de casa que o anfitrião pode declarar; Cego de opções = assimetria já bem servida
pelo Batoteiro/Intérprete, e ver menos opções frustra mais do que diverte.

---

## 6-A. Triagem da Memória — recall verdadeiro vs. conhecimento com vídeo

Crítica do dono, aceite: metade da Memória não pedia memória nenhuma — o vídeo era
contexto e a resposta era cultura geral. **Regra nova:** `perguntas/video/` (ronda
Memória) só aceita perguntas em que TENS de fixar algo enquanto o vídeo passa
(contar, decorar, notar o que faltou). Perguntas de conhecimento com vídeo são
ótimas — melhores do que trivia seca — mas vivem no banco `choice`, na categoria nova
**"Momentos em Vídeo"** (`perguntas/escolha/momentos-video.js`), e aparecem nas rondas
normais (o pipeline `choice` já suportava `video:` — `authoring.js:39`).

| Ficou na Memória (9 — recall puro) | Moveu para "Momentos em Vídeo" (10 — conhecimento) |
|---|---|
| sinais (qual NÃO apareceu) | Zidane (o que faz a seguir) |
| Jorge Jesus (palavras exatas) | assistência do Éder |
| atores-astronautas (contar) | estádio do Golo do Século |
| marcas com setas (contar) | Beat It sem som |
| logos do Inception (qual faltou) | Oasis em Knebworth |
| céu do vulcão (cor) | Veneza · Budapeste |
| Take On Me (n.º 77) | Whiplash · Emma Stone |
| "FULLY REMASTERED" (o quê) | MLK (cidade do discurso) |
| Mourinho (palavra por palavra) | |

⚠️ Nota de uso: nas rondas de velocidade (Dedo Mais Rapidinho) responder cedo bate
assistir ao clip — a categoria brilha mais em rondas de 20s (Ladrão, Apostas, Batoteiro).

## 6-B. Limpeza de media + personagens Disney refeitas

**Media órfão apagado** (12 ficheiros — cruzamento de todos os `imagem:`/`som:`/`video:`
das perguntas com o disco, mais as referências hardcoded no cliente):
`eniac.jpg`, `metlife.jpg`, `mito-zeus.jpg`, `nobel.jpg`, `van-gogh-auto.jpg` (retirados
das perguntas na auditoria visual), `ottoman.png` (já órfão antes), `disney-baymax.jpg`,
`disney-sininho.jpg` e os 4 mp3 Disney antigos (`rei-leao`, `frozen`, `sereia`, `aladdin`,
substituídos pelas músicas de vilões). **`sons/ui/` foi mantido** — o `SoundManager`
carrega esses ficheiros por nome dinâmico (`round-<type>.mp3`), não aparecem em nenhum
`grep` de perguntas mas são usados.

**As 3 personagens Disney foram refeitas com frames do próprio filme** (regra 2 do §4):

| Antes (rejeitado) | Agora |
|---|---|
| `disney-meeko.jpg` — foto de um guaxinim **real** | frame de *Pocahontas* (1995): o Meeko, sentado na neve |
| `disney-yzma.jpg` — **cosplay** SDCC 2014 (e com o Hades ao lado) | frame de *A Nova Onda do Imperador* (2000): grande plano da Yzma a sorrir, cena do jantar |
| `disney-ze-carioca.jpg` — **esboço** a lápis do Fred Moore, assinado | frame de *Alô, Amigos* (1942): Zé Carioca de fato e chapéu na esplanada |

Pipeline (o mesmo dos vídeos da Memória): `yt-dlp --download-sections` para um clip curto
→ grelha de frames com `ffmpeg` → escolher o frame → `magick -crop` a centrar a
personagem → verificar a olho. Sem letras, sem legendas, sem outras personagens a
confundir (o Hades e o Pato Donald ficaram fora dos recortes).

## 7. Tema Hollywood + auditoria de temas + endurecimento

**Hollywood** (`perguntas/escolha/hollywood.js`, 10 perguntas, 2 com imagem): envelope
trocado de 2017, John Ford (4 Óscares), HOLLYWOODLAND (com foto do letreiro, turista
recortado), Sacheen Littlefeather, Hitchcock sem Óscar, calda de chocolate do Psico,
Leo da MGM (com leão decorativo), capa do Lugosi, símbolos da Calçada da Fama.

**Endurecimento por regra de dificuldade** (nada de factos óbvios): `matematica.js`
perdeu o "7×8", o "π=3,14", a "raiz de 144", o "ângulo reto" e o "triângulo=180°" —
substituídos por bilião pt-PT (12 zeros), 22/7 de Arquimedes, raiz cúbica de 729
(ratoeira: 27²=729), ângulo obtuso e pentágono=540°. `medicina.js`: "maior órgão"
virou "maior órgão INTERNO" (fígado).

**Auditoria de media por tema** (regra: 1-3 perguntas com media por tema): em falta em
**Animes, Astronomia, Ciência, Design, Economia, Informática, Mundial 2026 e Nostalgia
2000s** (0 media cada) — backlog para a próxima fornada de imagens. Os temas de formato
textual (Enredos em Emoji, Sinopses Mal Explicadas, Quem Disse Isto, Preço Certo) estão
bem sem media: o texto É o jogo.

## 8. O Que Mudou — plano para a Memória 2.0 (não implementado)

A Memória ficou com 9 perguntas de recall puro (draw de 6). O caminho para a reencher:
1. **Pares de imagens adulteradas** (barato): mostrar a imagem A na fase MEDIA (~6s),
   a versão B alterada na fase QUESTION + "o que mudou?" com 4 opções. Alterações com
   magick: apagar um objeto, trocar uma cor, espelhar um elemento, mudar um número.
   Única mudança de código: `MemoryRound.openQuestion` hoje força `media:null` — passar
   a aceitar um segundo media autorado (`imagemDepois:`).
2. Fontes de pares: as próprias imagens do repo (ex.: bandeira com uma cor trocada,
   mapa com um país a mais, o 77 do Take On Me virado 71) — 6-8 pares numa tarde.
3. Vídeo adulterado (caro) fica para depois — só se os pares de imagem pegarem na festa.

## Ficheiros desta iteração

| Ficheiro | Estado | O quê |
|---|---|---|
| `server/src/rounds/BatoteiroRound.js` | **novo** | a ronda O Batoteiro |
| `server/src/core/Round.js` · `protocol.js` · `Game.js` · `questions/validate.js` · `config/gameConfig.js` | modificados | fase VOTE, evento secreto, registo, procura, bloco de config |
| `client/src/play/controls/BatoteiroControls.jsx` | **novo** | faixa secreta + votação no telemóvel |
| `client/src/play/controls/index.js` · `pages/Play.jsx` · `display/roundScenes.jsx` · `net/protocol.js` · `state/{store,bindSocket}.js` | modificados | controlo, fase VOTE, cena de TV, espelho do protocolo, segredo na store; texto do 🤡 no dardo |
| `server/test/rounds/batoteiro.test.js` | **novo** | 7 testes da ronda |
| `perguntas/escolha/disney.js` | **novo** | 13 perguntas (4 som + 3 imagem + 6 texto), nível difícil |
| `client/public/media/sons/disney-{scar,ursula,hellfire,tamatoa}.mp3` | **novos** | músicas de vilões, 25-35s |
| `client/public/media/images/disney-{meeko,yzma,ze-carioca}.jpg` | **refeitos** | frames do próprio filme (ver §6) |
| `client/public/media/images/` (14 outras) | **novos** | mat-, eng-, med-, psi-, bio-, neg-, mito-homero (ver §4) |
| 12 ficheiros de media órfãos | **apagados** | ver §6 |
| `perguntas/escolha/{matematica,engenharia,medicina,psicologia,bioquimica,negocios,mitologia}.js` | modificados | `imagem:` nas perguntas certas |
| `REPORT.md` | reescrito | este relatório |

## Como verificar

```bash
npm test        # na raiz → # tests 126 · # pass 126 · # fail 0  (observado nesta árvore)
```

A validação (`questions.validate.test.js`) cobre schema, procura/oferta (inclui as 5
perguntas do Batoteiro no `choiceDemand`) e existência em disco de TODO o media
referenciado. Cliente: `npx eslint src/` limpo nos ficheiros tocados.

Para reconferir que não voltou a haver media órfão depois de mexer nas perguntas:

```bash
node -e "
const fs=require('fs'),path=require('path');const refs=new Set();
(function scan(d){for(const f of fs.readdirSync(d)){const p=path.join(d,f);
 if(fs.statSync(p).isDirectory())return scan(p);if(!f.endsWith('.js'))continue;
 for(const m of fs.readFileSync(p,'utf8').matchAll(/(?:imagem|video|som):\s*[\"']([^\"']+)[\"']/g))refs.add(m[1]);}})('perguntas');
for(const s of ['images','sons','videos'])for(const f of fs.readdirSync('client/public/media/'+s))
 if(fs.statSync('client/public/media/'+s+'/'+f).isFile()&&!refs.has(f))console.log('ÓRFÃO:',s+'/'+f);"
```
(`sons/ui/` é uma pasta e fica de fora — é carregada por nome dinâmico pelo `SoundManager`.)

⚠️ Única verificação manual pendente: **ouvir os 4 clips Disney** (cortes por timestamp;
níveis de áudio medidos, conteúdo por confirmar de ouvido) — 2 minutos antes da festa.

## Fontes
- Wikimedia Commons (imagens de pessoas/objetos reais, licenças livres; ficheiros citados nos comentários das perguntas)
- Frames dos próprios filmes para personagens de ficção (regra 2 do §4) — uso privado, mesmo tratamento dos clips da Memória
- Buzz!/Jackbox (inspiração de formatos; nenhuma ronda é cópia direta)
