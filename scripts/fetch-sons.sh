#!/usr/bin/env bash
# Descarrega sons de domínio público/licença livre do Wikimedia Commons para a
# categoria "Que Som É Este?" e converte para mp3 (~25s) com ffmpeg.
# Idempotente: salta o que já existe. Uso: ./scripts/fetch-sons.sh
set -uo pipefail

DEST="$(cd "$(dirname "$0")/.." && pwd)/client/public/media/sons"
TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT
mkdir -p "$DEST"

UA="QuizMasterPartyGame/1.0 (uso privado; festa de amigos)"

ok=0; fail=0; skip=0
fetch() { # destino.mp3 "Nome do ficheiro em Commons" [duração_s]
  local out="$1" file="$2" dur="${3:-25}"
  if [ -s "$DEST/$out" ]; then skip=$((skip+1)); return 0; fi
  local encoded
  encoded=$(python3 -c "import urllib.parse,sys; print(urllib.parse.quote(sys.argv[1]))" "${file// /_}")
  local url="https://commons.wikimedia.org/wiki/Special:FilePath/${encoded}"
  local raw="$TMP/raw-$out"
  if curl -sfL -A "$UA" --retry 3 --retry-delay 2 -o "$raw" "$url" && [ -s "$raw" ]; then
    if ffmpeg -hide_banner -loglevel error -y -i "$raw" -t "$dur" -ac 2 -ar 44100 -b:a 128k "$DEST/$out"; then
      echo "✓ $out"; ok=$((ok+1))
    else
      echo "✗ FALHOU conversão: $out"; rm -f "$DEST/$out"; fail=$((fail+1))
    fi
  else
    echo "✗ FALHOU download: $out ($file)"; fail=$((fail+1))
  fi
  sleep 1.2
}

# ── Sons misteriosos ─────────────────────────────────────────────────
fetch dialup.mp3            "Dial up modem noises.ogg" 20
fetch morse.mp3             "SOS morse code.ogg" 15
fetch maquina-escrever.mp3  "Smith-Corona Prestige Auto 12 typing.ogg" 15
fetch theremin.mp3          "Theremin puccini high.ogg" 20

# ── Hinos (instrumentais) ────────────────────────────────────────────
fetch hino-portugal.mp3     "A Portuguesa.ogg" 25
fetch hino-franca.mp3       "Francia.ogg" 25
fetch hino-alemanha.mp3     "German national anthem performed by the US Navy Band.ogg" 25
fetch hino-eua.mp3          "\"The Star-Spangled Banner\" performed by the United States Navy Band.mp3" 25

# ── Clássica ─────────────────────────────────────────────────────────
fetch beethoven5.mp3        "Ludwig van Beethoven - symphony no. 5 in c minor, op. 67 - i. allegro con brio.ogg" 20
fetch zarathustra.mp3       "Also Sprach Zarathustra - Einleitung.ogg" 30
fetch vivaldi-primavera.mp3 "Vivaldi - Four Seasons 1 Spring mvt 1 Allegro - John Harrison violin.oga" 25

# ── Músicas-ratoeira ─────────────────────────────────────────────────
fetch fur-elise.mp3         "For Elise (Für Elise) Beethoven JMC Han.ogg" 20
fetch hino-europa.mp3       "Anthem of Europe (US Navy instrumental short version).ogg" 25
fetch nokia.mp3             "Nokia tune.ogg" 10
fetch toureiro.mp3          "Bizet - Carmen - Toreador Song (French, Musopen).ogg" 25
fetch o-fortuna.mp3         "Carl Orff - «Carmina Burana» - «Fortuna imperatrix mundi» - (prime 30 battute).ogg" 25

# ── Bichos ───────────────────────────────────────────────────────────
fetch baleia.mp3            "Humpback-Whale-Song-and-Foraging-Behavior-on-an-Antarctic-Feeding-Ground-pone.0051214.s001.oga" 25

echo ""
echo "── resultado: $ok descarregados, $skip já existiam, $fail falharam"
[ $fail -eq 0 ] || exit 1
