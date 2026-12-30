# Quiz Master 🎮

Jogo de quiz estilo **BUZZ** para festas em rede local. Uma TV, um anfitrião, e
até 8 equipas nos telemóveis com 4 botões coloridos + um botão vermelho.
16 mini-jogos, em português ou inglês. A TV (`/display`) é um estúdio 3D animado; sem WebGL2, ou com `?mode=classic`, usa o ecrã 2D.

## Arranque rápido

```bash
npm install            # instala cliente + servidor
npm run dev            # desenvolvimento (Vite :5173 + servidor :3000)

# festa (uma origem só):
npm run build && npm start
# → segue o URL e o PIN de admin impressos na consola
```

- **Recordes**: `/records` — perfis, conquistas e quem é melhor em quê
- **TV**: `/display` · **Anfitrião**: `/admin` (PIN) · **Jogadores**: QR na TV → `/`

## Documentação
- [ARCHITECTURE.md](ARCHITECTURE.md) — como tudo encaixa, as 18 rondas, como adicionar rondas
- [client/docs/PARTY_CHECKLIST.md](client/docs/PARTY_CHECKLIST.md) — checklist para um evento real

## Testes
```bash
cd server && npm test                    # testes unitários
node scripts/fullgame.mjs 8              # jogo completo simulado, 8 equipas
```
