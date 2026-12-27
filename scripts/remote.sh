#!/usr/bin/env bash
# Jogo remoto: build do cliente + servidor + túnel ngrok numa só linha.
#   npm run remote       (português)
#   npm run remote:en    (inglês)
# O URL público vai para o QR da TV (PUBLIC_URL). Partilha o /display na
# chamada; o 1.º telemóvel a entrar é o anfitrião-jogador (sem página de admin).
set -euo pipefail
cd "$(dirname "$0")/.."

PORT="${PORT:-3000}"
NGROK_API="http://127.0.0.1:4040/api/tunnels"

command -v ngrok >/dev/null || { echo "🛑 ngrok não está instalado (brew install ngrok)"; exit 1; }
if lsof -ti:"$PORT" >/dev/null 2>&1; then
  echo "🛑 A porta $PORT já está ocupada. Fecha o outro servidor: lsof -ti:$PORT | xargs kill -9"
  exit 1
fi

npm run build

ngrok http "$PORT" --log=stdout >/dev/null &
NGROK_PID=$!
trap 'kill "$NGROK_PID" 2>/dev/null || true' EXIT

PUBLIC_URL=""
for _ in $(seq 1 40); do
  PUBLIC_URL="$(curl -s "$NGROK_API" 2>/dev/null | node -e '
    let s = ""; process.stdin.on("data", (c) => (s += c)).on("end", () => {
      try {
        const t = JSON.parse(s).tunnels.find((x) => x.public_url.startsWith("https://"));
        process.stdout.write(t ? t.public_url : "");
      } catch {}
    })' || true)"
  [ -n "$PUBLIC_URL" ] && break
  sleep 0.5
done
[ -n "$PUBLIC_URL" ] || { echo "🛑 O ngrok não devolveu um URL público (ngrok config check?)"; exit 1; }

PUBLIC_URL="$PUBLIC_URL" PLAY_MODE=remote PORT="$PORT" node server/server.js
