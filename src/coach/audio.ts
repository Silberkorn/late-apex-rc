import type { Vec2 } from '../core/math';
import { ALL_SOUNDS, type Sounds } from '../core/storage';
import { EngineAudio } from './engineAudio';
import type { CarSound, Ear } from './engineSound';
import { language, locale } from '../i18n';
import { recordings, voiceKey } from './voice';

/**
 * Töne und Ansagen. Ansagen sind Aufnahmen und klingen überall gleich; die Systemstimme
 * springt nur ein, wenn eine Aufnahme fehlt. Zeitkritisches kommt zusätzlich als Ton.
 */
export class CoachAudio {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  /** Eigene Regler für Hinweistöne und Fahrgeräusche; Ansagen werden gar nicht erst gestartet. */
  private signals: GainNode | null = null;
  private car: GainNode | null = null;
  private sounds: Sounds = { ...ALL_SOUNDS };
  private engine: EngineAudio | null = null;
  private voice: SpeechSynthesisVoice | null = null;
  private muted = false;
  private clips = new Map<string, AudioBuffer>();
  private recorded = recordings(language);
  private speaking: AudioBufferSourceNode | null = null;
  /** Ansage, die vor dem Ende des Ladens kam */
  private waiting: string | null = null;

  constructor() {
    if ('speechSynthesis' in window) {
      this.pickVoice();
      speechSynthesis.addEventListener('voiceschanged', () => this.pickVoice());
    }
  }

  private pickVoice(): void {
    const matching = speechSynthesis.getVoices().filter((v) => v.lang.toLowerCase().startsWith(language));
    this.voice = matching.find((v) => v.localService) ?? matching[0] ?? null;
  }

  /** Nach einem Sprachwechsel: Nur die Aufnahmen der aktuellen Sprache liegen im Speicher. */
  languageChanged(): void {
    this.hush();
    this.clips = new Map();
    this.recorded = recordings(language);
    if ('speechSynthesis' in window) this.pickVoice();
    if (this.ctx) void this.loadClips(this.ctx);
  }

  /** Browser erlauben Ton erst nach einer Eingabe; darf beliebig oft gerufen werden. */
  unlock(): void {
    if (!this.ctx) {
      this.ctx = new AudioContext();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.muted ? 0 : 1;
      this.master.connect(this.ctx.destination);
      this.signals = this.ctx.createGain();
      this.car = this.ctx.createGain();
      this.signals.connect(this.master);
      this.car.connect(this.master);
      this.setSounds(this.sounds);
      void this.loadClips(this.ctx);
    }
    if (this.ctx.state === 'suspended') void this.ctx.resume();
  }

  setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.master) this.master.gain.value = muted ? 0 : 1;
    if (muted) this.hush();
  }

  setSounds(sounds: Sounds): void {
    this.sounds = { ...sounds };
    if (this.signals) this.signals.gain.value = sounds.signals ? 1 : 0;
    if (this.car) this.car.gain.value = sounds.car ? 1 : 0;
    if (!sounds.voice) this.hush();
  }

  private async loadClips(ctx: AudioContext): Promise<void> {
    // Ein früherer, noch laufender Ladevorgang darf nicht in die neue Sprache schreiben.
    const { clips } = this;
    await Promise.all(
      [...this.recorded].map(async ([key, data]) => {
        const bytes = Uint8Array.from(atob(data.slice(data.indexOf(',') + 1)), (c) => c.charCodeAt(0));
        clips.set(key, await ctx.decodeAudioData(bytes.buffer));
        if (clips === this.clips && this.waiting === key) this.play(key);
      }),
    );
  }

  /** Es spricht immer nur eine Ansage: Die neueste ist die wichtigste. */
  private hush(): void {
    this.waiting = null;
    this.speaking?.stop();
    this.speaking = null;
    if ('speechSynthesis' in window) speechSynthesis.cancel();
  }

  private play(key: string): void {
    this.waiting = null;
    const source = this.ctx!.createBufferSource();
    source.buffer = this.clips.get(key)!;
    source.connect(this.master!);
    source.onended = () => {
      if (this.speaking === source) this.speaking = null;
    };
    source.start();
    this.speaking = source;
  }

  say(text: string, rate = 1.05): void {
    if (this.muted || !this.sounds.voice) return;
    this.hush();
    const key = voiceKey(text);
    if (this.clips.has(key)) return this.play(key);
    if (this.recorded.has(key)) {
      this.waiting = key;
      return;
    }
    if (!('speechSynthesis' in window)) return;
    const u = new SpeechSynthesisUtterance(text);
    u.lang = locale();
    if (this.voice) u.voice = this.voice;
    u.rate = rate;
    speechSynthesis.speak(u);
  }

  private tone(from: number, to: number, seconds: number, volume: number, type: OscillatorType = 'sine', delay = 0, target = this.signals): void {
    if (!this.ctx || !target) return;
    const t = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(from, t);
    osc.frequency.linearRampToValueAtTime(to, t + seconds);
    gain.gain.setValueAtTime(0, t);
    gain.gain.linearRampToValueAtTime(volume, t + 0.01);
    gain.gain.setValueAtTime(volume, t + Math.max(0.01, seconds - 0.05));
    gain.gain.linearRampToValueAtTime(0, t + seconds);
    osc.connect(gain).connect(target);
    osc.start(t);
    osc.stop(t + seconds + 0.02);
  }

  /** Gleitet so lange abwärts, wie ruhiges Zurückführen dauern soll: Man hört das Tempo. */
  unwindGlide(): void {
    this.tone(880, 440, 0.6, 0.28, 'triangle');
    this.tone(440, 440, 0.18, 0.22, 'triangle', 0.6);
  }

  turnIn(): void {
    this.tone(440, 660, 0.18, 0.18, 'triangle');
  }

  /** 3, 2, 1 kurz und steigend, 0 = lang und tief: bremsen. */
  brakeCount(n: 0 | 1 | 2 | 3): void {
    if (n === 0) this.tone(330, 330, 0.32, 0.35, 'square');
    else this.tone(1100 - n * 130, 1100 - n * 130, 0.07, 0.2);
  }

  cone(): void {
    this.tone(180, 70, 0.14, 0.4, 'triangle', 0, this.car);
  }

  /** Aufsetzen nach einem Sprung, `speed` in m/s */
  land(speed: number): void {
    const force = Math.min(1, speed / 3);
    this.tone(120, 48, 0.09 + 0.05 * force, 0.16 + 0.22 * force, 'triangle', 0, this.car);
  }

  star(index: number): void {
    this.tone([660, 830, 990][index] ?? 990, [660, 830, 990][index] ?? 990, 0.22, 0.25, 'triangle', index * 0.28);
  }

  lap(): void {
    this.tone(740, 740, 0.1, 0.22);
    this.tone(990, 990, 0.2, 0.22, 'sine', 0.12);
  }

  /** Fahrklang des Autos, wie er am Standort `ear` ankommt; einmal je Bild aufrufen. */
  drive(car: CarSound & Vec2, ear: Ear): void {
    if (!this.ctx || !this.car) return;
    this.engine ??= new EngineAudio(this.ctx, this.car);
    this.engine.update(car, ear, this.speaking !== null);
  }

  stopEngine(): void {
    this.engine?.stop();
  }
}
