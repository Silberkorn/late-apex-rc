#!/bin/bash
# Zeichnet die Vergleichsdaten der Tests neu auf: tools/godot/aufnehmen.sh [Teil eines Namens ...]
# Nur nach einer gewollten Änderung an Autos, Strecken oder Fahrphysik. Danach den Unterschied in git ansehen.
# ZIEL legt sie woanders ab, zum Beispiel zum Vergleichen.
set -euo pipefail
cd "$(dirname "$0")/../../godot"
export GODOT="${GODOT:-$(command -v godot || true)}"
[ -x "$GODOT" ] || { echo "Godot fehlt. Den Pfad zum Programm in GODOT angeben."; exit 2; }
DATEN="$(mktemp -d)"
trap 'rm -rf "$DATEN"' EXIT
export HOME="$DATEN" XDG_DATA_HOME="$DATEN" XDG_CONFIG_HOME="$DATEN" APPDATA="$DATEN"
export ZIEL="${ZIEL:-$PWD/tests/daten}"
mkdir -p "$ZIEL"
"$GODOT" --headless --path . --import > "$DATEN/import.log" 2>&1 || { cat "$DATEN/import.log"; exit 1; }
NAMEN="$("$GODOT" --headless --path . -s tests/aufnehmen.gd | grep -E '^[a-zA-Z0-9-]+$')"
for teil in "$@"; do MUSTER="${MUSTER:+$MUSTER|}$teil"; done
NAMEN="$(grep -E "${MUSTER:-.}" <<< "$NAMEN")" || { echo "Nichts davon lässt sich aufzeichnen."; exit 1; }
# Vier zugleich: schnell genug, ohne den Rechner lahmzulegen
xargs -n 3 -P 4 sh -c '"$GODOT" --headless --path . -s tests/aufnehmen.gd -- "$ZIEL" "$@" 2>&1 | grep -v "^Godot\|^$"' _ <<< "$NAMEN" | tee "$DATEN/lauf.log"
if grep -q "ERROR" "$DATEN/lauf.log"; then exit 1; fi
