# Checklist de Festa 🎉

Antes de começar o jogo, num evento real:

## Preparação (5 min antes)
- [ ] Servidor a correr: `npm run build && npm start` na máquina anfitriã
- [ ] Anotar o **URL** e o **PIN de admin** que aparecem na consola
- [ ] Todos os telemóveis + a TV na **mesma rede Wi-Fi**
- [ ] A Wi-Fi **não** tem "isolamento de clientes" (AP isolation) ativado —
      senão os telemóveis não chegam ao servidor
- [ ] TV: abrir `/display`, **tocar no ecrã** (ativa som + ecrã inteiro)
- [ ] TV: botões 🎙️ e 🎵 no canto inferior direito calam o apresentador / a música de fundo
- [ ] TV: o QR code aparece no lobby e é legível à distância
- [ ] Anfitrião: abrir `/admin` no portátil, introduzir o PIN

## Entrada das equipas
- [ ] Cada equipa aponta a câmara ao QR → escolhe o seu perfil, ou escreve um nome novo
      (com **Guardar o meu perfil** ligado, conta para os recordes)
- [ ] Confirmar que todas aparecem no lobby da TV e no painel de admin
- [ ] Máximo 8 equipas (a 9.ª é recusada com "sala cheia")

## Durante o jogo
- [ ] Ordem sugerida: começar pelo Dedo Mais Rapidinho, acabar na Contagem Final
- [ ] O anfitrião controla o ritmo com **Avançar** / **Revelar** (algumas rondas
      avançam sozinhas: Sequência, Reflexo, Contagem Final)
- [ ] **Pausar** congela tudo (útil para intervalos)
- [ ] Ajustar pontos (±5) no painel se houver alguma disputa
- [ ] Se um telemóvel bloquear: basta reabrir o link — a equipa e os pontos voltam

## Resolução de problemas
| Problema | Solução |
|---|---|
| Telemóvel não liga | mesma Wi-Fi? AP isolation? tentar reabrir o QR |
| Sem som na TV | tocar no ecrã do `/display` outra vez |
| TV congelou | recarregar a página — volta à cena certa em segundos |
| Faixa "a religar" | normal numa quebra curta; resync é automático |
| Vídeo não passa (Memória) | usar **Saltar** no admin para ir à pergunta |

## Depois
- [ ] Acabar na **Contagem Final**: só assim o jogo dá uma vitória nos recordes
- [ ] **Reiniciar** no admin limpa tudo para o próximo jogo (os perfis e recordes ficam)
- [ ] Cópia de segurança dos recordes: guardar a pasta `server/data`
