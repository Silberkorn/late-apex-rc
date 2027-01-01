#!/bin/bash
# Prüft die Godot-Fassung ohne Fenster: tools/godot/pruefen.sh [Teil eines Dateinamens ...]
# Das Programm kommt aus GODOT, sonst aus dem Suchpfad.
set -euo pipefail
cd "$(dirname "$0")/../../godot"
GODOT="${GODOT:-$(command -v godot || true)}"
[ -x "$GODOT" ] || { echo "Godot fehlt. Den Pfad zum Programm in GODOT angeben."; exit 2; }
case "$("$GODOT" --version)" in 4.8.*) ;; *) echo "Gebraucht wird Godot 4.8, gefunden: $("$GODOT" --version)"; exit 2 ;; esac
# Eigener Datenordner, damit Tests nie an echte Spielstände kommen
DATEN="$(mktemp -d)"
trap 'rm -rf "$DATEN"' EXIT
export HOME="$DATEN" XDG_DATA_HOME="$DATEN" XDG_CONFIG_HOME="$DATEN" APPDATA="$DATEN"
# Macht die Namen neuer Klassen bekannt
"$GODOT" --headless --path . --import > "$DATEN/import.log" 2>&1 || { cat "$DATEN/import.log"; exit 1; }
"$GODOT" --headless --path . -s tests/lauf.gd -- "$@"
