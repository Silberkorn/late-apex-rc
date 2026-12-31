import type { Vec2 } from '../core/math';
import {
  CHARACTER, coastLoop, doppler, flutterLoop, hallEcho, hearing, LOOP_REVS, noiseLoop, outdoorEcho, pullLoop, rattleLoop, soundLevels,
  type CarSound, type Ear,
} from './engineSound';

/** Gesamtlautstärke; Ansagen und Hinweistöne müssen immer deutlich darüber liegen. */
const VOLUME = 0.62;

/** Eigenklang von Chassis und Karosserie: bleibt gleich, egal wie schnell der Motor dreht. */
const BODY = [
  { hz: 410, q: 2.5, level: 0.7 },
  { hz: 860, q: 4, level: 1.1 },
  { hz: 1430, q: 5, level: 1.2 },
  { hz: 2350, q: 5, level: 0.9 },
  { hz: 3700, q: 4, level: 0.4 },
] as const;
const DIRECT = 0.4;

/** Spielt den Fahrklang ab. `at` erlaubt, eine ganze Runde im Voraus zu berechnen (tools/klang). */
export class EngineAudio {
  private readonly coast: Voice;
  private readonly pull: Voice;
  private readonly roll: Voice;
  private readonly scrub: Voice;
  private readonly grass: Voice;
  private readonly rattle: Voice;
  private readonly flutter: AudioBufferSourceNode;
  private readonly rollTone: BiquadFilterNode;
  private readonly air: BiquadFilterNode;
  private readonly pan: StereoPannerNode;
  private readonly near: GainNode;
  private readonly out: GainNode;
  private readonly outdoors: GainNode;
  private readonly hall: GainNode;
  private distance: number | null = null;
  private last = 0;

  constructor(private readonly ctx: BaseAudioContext, target: AudioNode) {
    const rate = ctx.sampleRate;
    this.out = new GainNode(ctx, { gain: 0 });
    this.out.connect(target);
    this.near = new GainNode(ctx, { gain: 0 });
    this.pan = new StereoPannerNode(ctx);
    this.air = new BiquadFilterNode(ctx, { type: 'lowpass', frequency: 9000, Q: 0.4 });
    this.air.connect(this.near).connect(this.pan).connect(this.out);
    this.outdoors = this.surroundings(this.air, outdoorEcho);
    this.hall = this.surroundings(this.air, hallEcho);

    const drivetrain = this.body();
    this.coast = this.voice(coastLoop(rate), drivetrain);
    this.pull = this.voice(pullLoop(rate), drivetrain);
    this.flutter = this.tremble([this.coast, this.pull], CHARACTER.flutter);

    const noise = noiseLoop(rate);
    this.rollTone = this.band(700, 0.6);
    this.roll = this.voice(noise, this.rollTone);
    this.scrub = this.voice(noise, this.band(1250, 2.2), 0.83);
    this.grass = this.voice(noise, this.band(2600, 0.5), 1.21);
    this.rattle = this.voice(rattleLoop(rate), this.band(1700, 0.8));
  }

  private band(frequency: number, Q: number): BiquadFilterNode {
    const filter = new BiquadFilterNode(this.ctx, { type: 'bandpass', frequency, Q });
    filter.connect(this.air);
    return filter;
  }

  private body(): AudioNode {
    // Einzelne Schläge haben einen Gleichanteil; den hört man nicht, er kostet nur Aussteuerung.
    const input = new BiquadFilterNode(this.ctx, { type: 'highpass', frequency: 110 });
    input.connect(new GainNode(this.ctx, { gain: DIRECT })).connect(this.air);
    for (const { hz, q, level } of BODY) {
      const mode = new BiquadFilterNode(this.ctx, { type: 'bandpass', frequency: hz, Q: q });
      input.connect(mode).connect(new GainNode(this.ctx, { gain: level })).connect(this.air);
    }
    return input;
  }

  /** Der Nachhall kommt von überall und wird mit der Entfernung kaum leiser, deshalb klingt „weit weg“ halliger. */
  private surroundings(source: AudioNode, echo: typeof outdoorEcho): GainNode {
    const { ctx } = this;
    const channels = [echo(ctx.sampleRate, 0), echo(ctx.sampleRate, 1)];
    const buffer = ctx.createBuffer(2, channels[0]!.length, ctx.sampleRate);
    channels.forEach((samples, i) => buffer.copyToChannel(samples, i));
    const gain = new GainNode(ctx, { gain: 0 });
    source.connect(new ConvolverNode(ctx, { buffer })).connect(gain).connect(this.out);
    return gain;
  }

  private tremble(voices: Voice[], cents: number): AudioBufferSourceNode {
    const source = this.source(flutterLoop(this.ctx.sampleRate));
    // Die Schleife hat im Mittel den Pegel 0,25.
    const pitch = new GainNode(this.ctx, { gain: cents * 4 });
    const strength = new GainNode(this.ctx, { gain: cents * 0.045 });
    source.connect(pitch);
    source.connect(strength);
    for (const v of voices) {
      pitch.connect(v.source.detune);
      strength.connect(v.shake.gain);
    }
    return source;
  }

  private source(samples: Float32Array<ArrayBuffer>, rate = 1): AudioBufferSourceNode {
    const buffer = this.ctx.createBuffer(1, samples.length, this.ctx.sampleRate);
    buffer.copyToChannel(samples, 0);
    const source = new AudioBufferSourceNode(this.ctx, { buffer, loop: true, playbackRate: rate });
    source.start();
    return source;
  }

  private voice(samples: Float32Array<ArrayBuffer>, target: AudioNode, rate = 1): Voice {
    const source = this.source(samples, rate);
    const shake = new GainNode(this.ctx);
    const gain = new GainNode(this.ctx, { gain: 0 });
    source.connect(shake).connect(gain).connect(target);
    return { source, shake, gain };
  }

  /** `quieter` macht Platz, solange jemand spricht. */
  update(car: CarSound & Vec2, ear: Ear, quieter: boolean, at = this.ctx.currentTime): void {
    const level = soundLevels(car);
    const heard = hearing(ear, car);
    const shift = this.distance === null ? 1 : doppler(this.distance, heard.distance, at - this.last);
    this.distance = heard.distance;
    this.last = at;

    const rate = Math.max(0.02, (level.revs / LOOP_REVS) * shift);
    for (const v of [this.coast, this.pull]) v.source.playbackRate.setTargetAtTime(rate, at, 0.025);
    this.flutter.playbackRate.setTargetAtTime(0.5 + Math.abs(car.vx) / 9, at, 0.1);
    this.coast.gain.gain.setTargetAtTime(level.coast, at, 0.04);
    this.pull.gain.gain.setTargetAtTime(level.pull, at, 0.03);
    this.roll.gain.gain.setTargetAtTime(level.roll * 0.8, at, 0.06);
    this.scrub.gain.gain.setTargetAtTime(level.scrub * 0.9, at, 0.05);
    this.grass.gain.gain.setTargetAtTime(level.grass * 0.7, at, 0.05);
    this.rattle.gain.gain.setTargetAtTime(level.rattle * CHARACTER.rattle * 0.45, at, 0.06);
    this.rollTone.frequency.setTargetAtTime(450 + Math.abs(car.vx) * 55, at, 0.06);
    this.air.frequency.setTargetAtTime(heard.cutoff, at, 0.05);
    this.pan.pan.setTargetAtTime(heard.pan, at, 0.05);
    this.outdoors.gain.setTargetAtTime(car.indoor ? 0 : 0.1, at, 0.05);
    this.hall.gain.setTargetAtTime(car.indoor ? 0.17 : 0, at, 0.05);
    this.near.gain.setTargetAtTime(heard.gain, at, 0.05);
    this.out.gain.setTargetAtTime(VOLUME * (quieter ? 0.4 : 1), at, quieter ? 0.04 : 0.15);
  }

  stop(): void {
    this.distance = null;
    this.out.gain.setTargetAtTime(0, this.ctx.currentTime, 0.06);
  }
}

interface Voice {
  source: AudioBufferSourceNode;
  /** Schwankt um 1, siehe `tremble` */
  shake: GainNode;
  gain: GainNode;
}
