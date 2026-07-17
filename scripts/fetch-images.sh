#!/usr/bin/env bash
# Descarrega imagens de domínio público/licença livre do Wikimedia Commons
# para as perguntas com imagem. Idempotente: salta o que já existe.
# Uso: ./scripts/fetch-images.sh
set -uo pipefail

DEST="$(cd "$(dirname "$0")/.." && pwd)/client/public/media/images"
mkdir -p "$DEST"

# A Wikimedia exige User-Agent identificável e não gosta de bursts.
UA="QuizMasterPartyGame/1.0 (uso privado; festa de amigos)"

ok=0; fail=0; skip=0
fetch() { # destino.png "Nome do ficheiro em Commons" [largura]
  local out="$1" file="$2" width="${3:-900}"
  if [ -s "$DEST/$out" ]; then skip=$((skip+1)); return 0; fi
  # percent-encoding do nome (acentos, vírgulas…)
  local encoded
  encoded=$(python3 -c "import urllib.parse,sys; print(urllib.parse.quote(sys.argv[1]))" "${file// /_}")
  local url="https://commons.wikimedia.org/wiki/Special:FilePath/${encoded}?width=${width}"
  if curl -sfL -A "$UA" --retry 3 --retry-delay 2 -o "$DEST/$out" "$url" && [ -s "$DEST/$out" ]; then
    echo "✓ $out"; ok=$((ok+1))
  else
    echo "✗ FALHOU: $out ($file)"; rm -f "$DEST/$out"; fail=$((fail+1))
  fi
  sleep 0.8
}

# ── Bandeiras nível 2 ────────────────────────────────────────────────
fetch bandeira-chade.png        "Flag of Chad.svg"
fetch bandeira-indonesia.png    "Flag of Indonesia.svg"
fetch bandeira-nepal.png        "Flag of Nepal.svg"
fetch bandeira-butao.png        "Flag of Bhutan.svg"
fetch bandeira-kiribati.png     "Flag of Kiribati.svg"
fetch bandeira-seicheles.png    "Flag of Seychelles.svg"
fetch bandeira-eslovenia.png    "Flag of Slovenia.svg"
fetch bandeira-bangladesh.png   "Flag of Bangladesh.svg"
fetch bandeira-chipre.png       "Flag of Cyprus.svg"
fetch bandeira-maldivas.png     "Flag of Maldives.svg"

# ── Mapas ortográficos (país destacado no globo) ─────────────────────
fetch mapa-canada.png           "Canada (orthographic projection).svg"
fetch mapa-australia.png        "Australia (orthographic projection).svg"
fetch mapa-cazaquistao.png      "Kazakhstan (orthographic projection).svg"
fetch mapa-turquia.png          "Turkey (orthographic projection).svg"
fetch mapa-africa-do-sul.png    "South Africa (orthographic projection).svg"
fetch mapa-mongolia.png         "Mongolia (orthographic projection).svg"
fetch mapa-suica.png            "Switzerland (orthographic projection).svg"
fetch mapa-marrocos.png         "Morocco (orthographic projection).svg"
fetch mapa-vietname.png         "Vietnam (orthographic projection).svg"
fetch mapa-nova-zelandia.png    "New Zealand (orthographic projection).svg"

# ── Arte (domínio público) ───────────────────────────────────────────
fetch arte-noite-estrelada.jpg  "Van Gogh - Starry Night - Google Art Project.jpg" 1100
fetch arte-grande-onda.jpg      "The Great Wave off Kanagawa.jpg" 1100
fetch arte-rapariga-perola.jpg  "1665 Girl with a Pearl Earring.jpg" 1100
fetch arte-o-beijo.jpg          "The Kiss - Gustav Klimt - Google Cultural Institute.jpg" 1100
fetch arte-as-meninas.jpg       "Las Meninas, by Diego Velázquez, from Prado in Google Earth.jpg" 1100
fetch arte-liberdade.jpg        "Eugène Delacroix - Le 28 Juillet. La Liberté guidant le peuple.jpg" 1100
fetch arte-nascimento-venus.jpg "Sandro Botticelli - La nascita di Venere - Google Art Project - edited.jpg" 1100
fetch arte-mona-lisa.jpg        "Mona Lisa, by Leonardo da Vinci, from C2RMF retouched.jpg" 900
fetch arte-o-grito.jpg          "Edvard Munch, 1893, The Scream, oil, tempera and pastel on cardboard, 91 x 73 cm, National Gallery of Norway.jpg" 900
fetch arte-gotico-americano.jpg "Grant Wood - American Gothic - Google Art Project.jpg" 900

# ── Bichos estranhos (biologia) ──────────────────────────────────────
fetch bicho-tardigrado.png      "SEM image of Milnesium tardigradum in active state - journal.pone.0045682.g001-2.png" 900
fetch bicho-peixe-lua.jpg       "Sunfish2.jpg" 900
fetch bicho-ornitorrinco.jpg    "Wild Platypus 4.jpg" 900
fetch bicho-aye-aye.jpg         "Aye-aye at night in the wild in Madagascar.jpg" 900
fetch bicho-pangolim.jpg        "Tree Pangolin.JPG" 900

# ── Plantas → fármacos (farmácia) ────────────────────────────────────
fetch planta-dedaleira.jpg      "Digitalis purpurea 002.JPG" 900
fetch planta-papoila.jpg        "Slaapbol R0017601.JPG" 900
fetch planta-salgueiro.jpg      "Salix alba 011.jpg" 900

# ── Decorativas/ilustrativas (o ecrã nunca fica "bland") ─────────────
# Império Romano
fetch roma-coliseu.jpg          "Rome Colosseum exterior 2.jpg" 1000
fetch roma-pompeia.jpg          "Pompeii Ruins - panoramio.jpg" 1000
fetch roma-lupa.jpg             "Lupa Capitolina con sfondo bianco.jpg" 900
fetch roma-cesar.jpg            "Bust of Gaius Iulius Caesar in Naples.jpg" 800
# Mitologia
fetch mito-zeus.jpg             "Bronze Zeus or Poseidon NAMA X 15161 Athens Greece.jpg" 900
fetch mito-anubis.jpg           "Statue of Anubis, Inv. 22840 (Gregorian Egyptian Museum).jpg" 800
fetch mito-troia.jpg            "Replica of Trojan Horse - Canakkale Waterfront - Dardanelles - Turkey (5747677790).jpg" 900
# Coimbra
fetch coimbra-joanina.jpg       "Coimbra-Library1.jpg" 1000
fetch coimbra-paco.jpg          "Paços da Universidade ou Paços das Escolas 2.jpg" 1000
fetch coimbra-se-velha.jpg      "Sé Coimbra Março 2022-15.jpg" 1000
# Nazaré
fetch nazare-onda.jpg           "Nazaré Praia Do Norte Big Wave (133367589).jpeg" 1100
fetch nazare-forte.jpg          "Forte de São Miguel Arcanjo - Nazaré - Portugal (51276855801).jpg" 1000
fetch nazare-sitio.jpg          "Ascensor da Nazaré - Portugal (51355246824).jpg" 900
# Portugal (geografia)
fetch pico.jpg                  "Montanha do Pico Piquinho.jpg" 1000
fetch cabo-da-roca.jpg          "Cabo da Roca cliffs and lighthouse.jpg" 1000
fetch alqueva.jpg               "Barragem de Alqueva.jpg" 1000
fetch geres.jpg                 "Paisagem do Parque Nacional da Peneda - Gerês 07.jpg" 1000
# História de Portugal
fetch batalha.jpg               "Batalha September 2021-2.jpg" 1000
fetch terramoto-1755.jpg        "1755 Lisbon earthquake.jpg" 1000
fetch padrao-descobrimentos.jpg "Belem - Padrao dos Descobrimentos.jpg" 900
fetch afonso-henriques.jpg      "Estátua de D. Afonso Henriques em Guimarães.jpg" 800
fetch cravos.jpg                "Revolução dos Cravos.jpg" 900
# História (mundo)
fetch muro-berlim.jpg           "BrandenburgerTorDezember1989.jpg" 1000
fetch hagia-sophia.jpg          "Hagia Sophia Mars 2013.jpg" 1000
fetch titanic.jpg               "RMS Titanic 3.jpg" 900
# Álcool & Cocktails
fetch mojito.jpg                "Mojito al Marina Beach Club.jpg" 800
# Ciências / cursos
fetch eniac.jpg                 "ENIAC Penn1.jpg" 1000
# Videojogos / nostalgia
fetch gameboy.jpg               "Game-Boy-Original.jpg" 800
fetch arcade-pacman.png         "Borne arcade Pacman.png" 700
# Literatura & arte
fetch pessoa.jpg                "Lisboa-Pessoa-A Brasileira-1.jpg" 900
fetch van-gogh-auto.jpg         "Vincent van Gogh - Self-Portrait - Google Art Project.jpg" 800
fetch nobel.jpg                 "Nobel prize medal awarded to Alexander Fleming, 1945. (9660573705).jpg" 800
# Vários
fetch lua.jpg                   "Aldrin Apollo 11.jpg" 900
fetch bolt.jpg                  "Usain Bolt Lightning pose.jpg" 900
fetch metlife.jpg               "Metlife stadium (Aerial view).jpg" 1000
fetch formiga.jpg               "Portrait of an ant, profile view.jpg" 900

echo ""
echo "── resultado: $ok descarregadas, $skip já existiam, $fail falharam"
[ $fail -eq 0 ] || exit 1
