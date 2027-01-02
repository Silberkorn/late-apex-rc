"""Spricht fehlende Ansagen mit den Stimmen aus sprecherin-<Sprache>.wav ein (Qwen3-TTS, läuft lokal auf Apple-Chips).

Jede Ansage entsteht mehrmals; behalten wird die Fassung, die den übrigen am ähnlichsten ist.
Versprecher und verschluckte Silben sind Ausreißer und fallen so heraus.
"""
import json, os, subprocess, sys
from pathlib import Path
import numpy as np
import mlx.core as mx
from mlx_audio.tts.utils import load_model

HERE = Path(__file__).resolve().parent
OUT = HERE.parent.parent / "godot/assets/stimme"
MODEL = os.environ.get("STIMME_MODELL", "mlx-community/Qwen3-TTS-12Hz-1.7B-Base-8bit")
# Jede Sprache braucht eine Vorlage in dieser Sprache, sonst färbt der Akzent der Vorlage ab.
REFERENCE_TEXT = {
    "de": "Das Auto fährt von allein. Lenke nach rechts und führe das Lenkrad dann ruhig zurück zur Mitte.",
    "en": "The car drives by itself. Steer to the right, then gently guide the wheel back to the center.",
    "fr": "La voiture roule toute seule. Tourne à droite, puis ramène doucement le volant au centre.",
    "es": "El coche va solo. Gira a la derecha y luego lleva el volante con calma al centro.",
}
TAKES = 4
LANGUAGES = {"de": "german", "en": "english", "fr": "french", "es": "spanish"}
NUMBERS = {
    "de": ["Null", "Eine", "Zwei", "Drei", "Vier", "Fünf", "Sechs", "Sieben", "Acht", "Neun"],
    "en": ["Zero", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine"],
    "fr": ["Zéro", "Un", "Deux", "Trois", "Quatre", "Cinq", "Six", "Sept", "Huit", "Neuf"],
    "es": ["Cero", "Un", "Dos", "Tres", "Cuatro", "Cinco", "Seis", "Siete", "Ocho", "Nueve"],
}


def target(line):
    return OUT / line["language"] / f"{line['key']}.mp3"


def trim(a, sr):
    n = int(sr * 0.01)
    level = np.sqrt(np.convolve(a**2, np.ones(n) / n, "same"))
    on = np.flatnonzero(level > 0.012)
    if not len(on):
        return a[:0]
    a = a[max(0, on[0] - int(sr * 0.015)) : on[-1] + int(sr * 0.06)].copy()
    fade = min(int(sr * 0.012), len(a) // 4)
    a[:fade] *= np.linspace(0, 1, fade)
    a[-fade:] *= np.linspace(1, 0, fade)
    return a


def features(a, sr):
    size, hop = 1024, int(sr * 0.0125)
    a = np.pad(a, (0, size))
    frames = np.stack([a[i : i + size] * np.hanning(size) for i in range(0, len(a) - size, hop)])
    power = np.abs(np.fft.rfft(frames)) ** 2
    edges = np.geomspace(120, 9000, 27) * size / sr
    bands = np.stack([power[:, int(lo) : max(int(hi), int(lo) + 1)].mean(1) for lo, hi in zip(edges, edges[1:])], 1)
    f = np.log(bands + 1e-6)
    return (f - f.mean(0)) / (f.std() + 1e-6)


def distance(a, b):
    """Dynamische Zeitanpassung: gleicht unterschiedliches Sprechtempo aus."""
    cost = np.linalg.norm(a[:, None] - b[None], axis=2)
    d = np.full((len(a) + 1, len(b) + 1), np.inf)
    d[0, 0] = 0
    for i in range(1, len(a) + 1):
        for j in range(1, len(b) + 1):
            d[i, j] = cost[i - 1, j - 1] + min(d[i - 1, j - 1], d[i - 1, j], d[i, j - 1])
    return d[-1, -1] / (len(a) + len(b))


def pitch(a, sr):
    n, found = int(sr * 0.04), []
    for i in range(0, len(a) - 2 * n, n // 2):
        w = a[i : i + 2 * n] - a[i : i + 2 * n].mean()
        if np.sqrt((w**2).mean()) < 0.03:
            continue
        r = np.correlate(w, w, "full")[len(w) - 1 :]
        lo, hi = int(sr / 450), int(sr / 90)
        k = lo + r[lo:hi].argmax()
        if r[k] > 0.5 * r[0]:
            found.append(sr / k)
    return float(np.median(found)) if found else 0.0


def loudness(a):
    level = np.sqrt((a[np.abs(a) > 0.01] ** 2).mean())
    a = a * (0.13 / level)
    return a * min(1.0, 0.95 / np.abs(a).max())


def main():
    lines = [l for l in json.load(sys.stdin) if not target(l).exists()]
    if not lines:
        print("Alle Ansagen sind schon eingesprochen.")
        return
    model = load_model(MODEL)
    for line in lines:
        language = line["language"]
        target(line).parent.mkdir(parents=True, exist_ok=True)
        text = line["text"] if line["text"][-1] in ".!?" else line["text"] + "."
        if text[0].isdigit():  # Zahlen ausschreiben, sonst rät das Modell die Sprache
            text = NUMBERS[language][int(text.split()[0])] + text[1:]
        takes = []
        for take in range(TAKES):
            mx.random.seed(100 + take)
            result = list(model.generate(text=text, lang_code=LANGUAGES[language], ref_audio=str(HERE / f"sprecherin-{language}.wav"), ref_text=REFERENCE_TEXT[language], temperature=0.6))
            sr = result[0].sample_rate
            a = trim(np.concatenate([np.array(r.audio, dtype=np.float32) for r in result]), sr)
            if len(a) > sr * 0.2:
                takes.append(a)
        if not takes:
            sys.exit(f"Keine brauchbare Aufnahme: {text}")
        f = [features(a, sr) for a in takes]
        score = [float(np.mean([distance(x, y) for y in f if y is not x] or [0])) for x in f]
        best = int(np.argmin(score))
        a = loudness(takes[best])
        subprocess.run(
            ["ffmpeg", "-loglevel", "error", "-y", "-f", "f32le", "-ar", str(sr), "-ac", "1", "-i", "-", "-b:a", "64k", str(target(line))],
            input=a.astype(np.float32).tobytes(), check=True,
        )
        print(f"{len(a) / sr:5.2f}s {pitch(a, sr):4.0f} Hz {len(a) / sr / len(text) * 1000:4.0f} ms/Zeichen, Abstand {min(score):.2f} (max {max(score):.2f})  {language}  {text}", flush=True)


main()
