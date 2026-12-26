# Quiz Master 🎮

Jogo de quiz estilo **BUZZ** para festas em rede local. Uma TV, um anfitrião, e
até 8 equipas nos telemóveis com 4 botões coloridos + um botão vermelho.
11 mini-jogos, tudo em português.

## Arranque rápido

```bash
npm install            # instala cliente + servidor
npm run dev            # desenvolvimento (Vite :5173 + servidor :3000)

# festa (uma origem só):
npm run build && npm start
# → segue o URL e o PIN de admin impressos na consola

# online (salas com código, vários jogos ao mesmo tempo):
npm run start:online
```

- **TV**: `/display` · **Anfitrião**: `/admin` (PIN) · **Jogadores**: QR na TV → `/`

## Documentação
- [ARCHITECTURE.md](ARCHITECTURE.md) — como tudo encaixa, as 11 rondas, como adicionar rondas
- [client/docs/PARTY_CHECKLIST.md](client/docs/PARTY_CHECKLIST.md) — checklist para um evento real

## Testes
```bash
cd server && npm test                    # testes unitários
node scripts/fullgame.mjs 8              # jogo completo simulado, 8 equipas
```
