#!/usr/bin/env bash
# Música de anúncio por ronda: saca com yt-dlp, corta ~22s a partir do momento
# mais reconhecível (timestamp afinável abaixo) e normaliza o volume.
# Uso privado (festa). Idempotente: salta o que já existe.
# Uso: ./scripts/fetch-round-music.sh
set -uo pipefail

DEST="$(cd "$(dirname "$0")/.." && pwd)/client/public/media/sons/ui"
CACHE="$(cd "$(dirname "$0")/.." && pwd)/.round-music-cache"
mkdir -p "$DEST" "$CACHE"

ok=0; fail=0; skip=0
grab() { # nome-ficheiro "pesquisa youtube" inicio_s [duracao_s]
  local out="$1" query="$2" start="$3" dur="${4:-22}"
  if [ -s "$DEST/$out.mp3" ]; then skip=$((skip+1)); return 0; fi
  local raw="$CACHE/$out"
  if [ ! -s "$raw.m4a" ]; then
    yt-dlp --no-playlist -f "ba[ext=m4a]/ba" --match-filter "duration < 900" \
      -o "$raw.%(ext)s" "$( [[ $query == http* ]] && echo "$query" || echo "ytsearch1:$query" )" >/dev/null 2>&1
  fi
  local src
  src=$(ls "$raw".* 2>/dev/null | head -1)
  if [ -z "$src" ]; then echo "✗ download: $out ($query)"; fail=$((fail+1)); return 1; fi
  if ffmpeg -hide_banner -loglevel error -y -ss "$start" -i "$src" -t "$dur" \
    -af "afade=t=in:d=0.4,afade=t=out:st=$((dur-2)):d=2,loudnorm=I=-16:TP=-1.5" \
    -ar 44100 -b:a 160k "$DEST/$out.mp3"; then
    echo "✓ $out.mp3"; ok=$((ok+1))
  else
    echo "✗ corte: $out"; rm -f "$DEST/$out.mp3"; fail=$((fail+1))
  fi
}

# ficheiro                     pesquisa                                              início
grab round-fastFinger      "Flash Queen official audio"                              0
grab round-ordering        "ABC Jackson 5 official audio"                            44
grab round-buzzQueue       "Danger Zone Kenny Loggins official audio"                0
grab round-memory          "Memories Maroon 5 official audio"                        0
grab round-streak          "The Streak Ray Stevens"                                  36
grab round-wheel           "Pedro Mafama Preco Certo"                                100
grab round-highStakes      "Poker Face Lady Gaga official audio"                     0
grab round-dart            "James Bond Theme Monty Norman original"                  0
grab round-bomb            "La Bomba King Africa"                                    30
grab round-reflex          "Pair of Kings intro theme song"                          0
grab round-pointThief      "Pink Panther Theme Henry Mancini original"               0
# rondas novas (2026) — mesma lógica de trocadilho das anteriores
grab round-batoteiro       "Smooth Criminal Michael Jackson official audio"          14
grab round-interprete      "Words Dont Come Easy F R David official audio"          17
# nota: a pesquisa "Confident Demi Lovato" falhou no yt-dlp — usar o URL direto
grab round-confianca       "https://www.youtube.com/watch?v=Tu5xLPhCFgY"             30
grab round-cadeia          "Jailhouse Rock Elvis Presley official audio"             0
grab round-finalCountdown  "The Final Countdown Europe official audio"               11
grab victory               "We Are The Champions Queen official audio"               45 28

echo ""
echo "── resultado: $ok cortadas, $skip já existiam, $fail falharam"
echo "(originais completos em .round-music-cache/ — para afinar um timestamp, apaga o mp3 em sons/ui e ajusta o início aqui)"
[ $fail -eq 0 ] || exit 1
