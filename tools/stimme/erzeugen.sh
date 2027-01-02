#!/bin/sh
# Spricht neue Ansagen ein. Braucht Godot (Pfad in GODOT), einen Mac mit Apple-Chip, uv und ffmpeg; lädt beim ersten Mal rund 3,3 GB.
# Zum Neueinsprechen eines Satzes dessen Datei in godot/assets/stimme löschen und das Skript erneut starten.
set -e
cd "$(dirname "$0")/../.."
GODOT="${GODOT:-$(command -v godot || true)}"
[ -x "$GODOT" ] || { echo "Godot fehlt. Den Pfad zum Programm in GODOT angeben."; exit 2; }
DATEN="$(mktemp -d)"
trap 'rm -rf "$DATEN"' EXIT
# Eigener Datenordner nur für Godot. Der Import macht die Klassen bekannt.
HOME="$DATEN" "$GODOT" --headless --path godot --import > /dev/null 2>&1
HOME="$DATEN" "$GODOT" --headless --path godot -s i18n/ansagen.gd | grep '^\[' > "$DATEN/ansagen.json"
uv run --no-project --with 'mlx-audio[tts]' python tools/stimme/einsprechen.py < "$DATEN/ansagen.json"
