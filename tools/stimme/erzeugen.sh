#!/bin/sh
# Spricht neue Ansagen ein. Braucht einen Mac mit Apple-Chip, uv und ffmpeg; lädt beim ersten Mal rund 3,3 GB.
# Zum Neueinsprechen eines Satzes dessen Datei in src/assets/voice löschen und das Skript erneut starten.
set -e
cd "$(dirname "$0")/../.."
node tools/stimme/ansagen.mjs | uv run --no-project --with 'mlx-audio[tts]' python tools/stimme/einsprechen.py
