#!/bin/bash
# Verkleinert Fototexturen von polyhaven.com (CC0) für die App.
# Aufruf: aufbereiten.sh <Ordner mit den 2K-JPEGs, Name wie <asset>_<Diffuse|nor_gl|Rough>.jpg>
set -e
in="$1"; out="$(dirname "$0")/../../src/assets/photo"; mkdir -p "$out"
convert() { ffmpeg -loglevel error -y -i "$in/$1.jpg" -vf "scale=${3}:${3}:flags=lanczos" -pix_fmt yuvj444p -q:v "$4" "$out/$2.jpg"; }
convert asphalt_track_Diffuse track-color 2048 5; convert asphalt_track_nor_gl track-normal 1024 3; convert asphalt_track_Rough track-rough 1024 6
convert asphalt_02_Diffuse lot-color 2048 5;      convert asphalt_02_nor_gl lot-normal 1024 3;      convert asphalt_02_Rough lot-rough 1024 6
convert grass_ground_Diffuse grass-color 2048 6;  convert grass_ground_nor_gl grass-normal 1024 4;  convert grass_ground_Rough grass-rough 512 6
convert bark_brown_02_Diffuse bark-color 1024 4;  convert bark_brown_02_nor_gl bark-normal 512 3
