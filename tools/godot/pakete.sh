#!/bin/bash
# Baut die Pakete der Godot-Fassung nach release/godot: tools/godot/pakete.sh [mac] [windows] [linux]
# GODOT ist das Programm, VORLAGEN der Ordner mit den ausgepackten Export-Vorlagen von Godot 4.8 (darin version.txt).
set -euo pipefail
cd "$(dirname "$0")/../.."
GODOT="${GODOT:-$(command -v godot || true)}"
[ -x "$GODOT" ] || { echo "Godot fehlt. Den Pfad zum Programm in GODOT angeben."; exit 2; }
[ -f "${VORLAGEN:-}/version.txt" ] || { echo "Export-Vorlagen fehlen. Ihren Ordner in VORLAGEN angeben."; exit 2; }
VERSION="$(cat "$VORLAGEN/version.txt")"
case "$("$GODOT" --version)" in "$VERSION".*) ;; *) echo "Vorlagen ($VERSION) und Godot ($("$GODOT" --version)) passen nicht zusammen."; exit 2 ;; esac
[ -f godot/welt/modelle/welt-lot.glb ] || { echo "Modelle fehlen, siehe godot/RULES.md, „Setting up after cloning“."; exit 2; }

# Eigener Datenordner: weder Einstellungen noch Spielstände dieses Rechners gehören ins Paket.
TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT
export HOME="$TMP/home" XDG_DATA_HOME="$TMP/home" XDG_CONFIG_HOME="$TMP/home"
for d in "$HOME/Library/Application Support/Godot" "$HOME/godot"; do
  mkdir -p "$d/export_templates"
  ln -s "$VORLAGEN" "$d/export_templates/$VERSION"
done

OUT="$PWD/release/godot"
mkdir -p "$OUT"
"$GODOT" --headless --path godot --import > "$TMP/import.log" 2>&1 || { cat "$TMP/import.log"; exit 1; }
[ $# -gt 0 ] || set -- mac windows linux
for ziel in "$@"; do
  case $ziel in mac) datei=LateApexRC.zip ;; windows) datei=LateApexRC.exe ;; linux) datei=LateApexRC ;; *) echo "Unbekannt: $ziel"; exit 2 ;; esac
  # Der Ordner im Paket, mit den Lizenzen daneben
  ordner="$TMP/$ziel/LateApexRC"
  mkdir -p "$ordner"
  # Godot meldet manche Fehler nur im Text und endet trotzdem mit 0.
  "$GODOT" --headless --path godot --export-release "$ziel" "$ordner/$datei" > "$TMP/$ziel.log" 2>&1 || { cat "$TMP/$ziel.log"; exit 1; }
  if [ ! -s "$ordner/$datei" ] || grep -q "^ERROR\|SCRIPT ERROR" "$TMP/$ziel.log"; then cat "$TMP/$ziel.log"; exit 1; fi
  cp LICENSE THIRD-PARTY.md "$ordner/"
  # Ohne Versionsnummer, sonst verwechselt man sie mit der bisherigen App.
  paket="$OUT/LateApexRC-Godot-Test-$ziel"
  rm -f "$paket.zip" "$paket.tar.gz"
  if [ "$ziel" = mac ]; then
    # ditto erhält Signatur und Rechte der App.
    ditto -x -k "$ordner/$datei" "$ordner" && rm "$ordner/$datei"
    ditto -c -k --keepParent "$ordner" "$paket.zip"
  elif [ "$ziel" = linux ]; then
    chmod +x "$ordner/$datei"
    tar -czf "$paket.tar.gz" -C "$TMP/$ziel" LateApexRC
  else
    (cd "$TMP/$ziel" && zip -qr "$paket.zip" LateApexRC)
  fi
done
ls -l "$OUT"
