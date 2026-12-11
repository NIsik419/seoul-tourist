import { audio, type Ticker } from './engine';

/**
 * 거리 웅성거림: 걸러낸 소음 두 겹 + 사람 말소리 같은 짧은 웅얼거림을 무작위로.
 * 소음 원본은 'ambience' 채널 볼륨이 0 보다 클 때만 켜 둔다.
 */
export class StreetAmbience implements Ticker {
  private sources: AudioBufferSourceNode[] = [];
  private gains: GainNode[] = [];
  private nextWobble = 0;
  private nextVoice = 0;

  constructor() {
    audio.addTicker(this);
  }

  tick(ctx: AudioContext, until: number): void {
    const out = audio.bus('ambience');
    if (!out) return;
    const on = audio.level('ambience') > 0.001;
    if (on && this.sources.length === 0) this.start(ctx, out);
    else if (!on && this.sources.length > 0) this.stop();
    if (!on) return;

    const now = ctx.currentTime;
    if (now > this.nextWobble) {
      // 군중 소리가 밀려왔다 빠지는 느낌
      for (const g of this.gains) g.gain.setTargetAtTime(0.35 + Math.random() * 0.65, now, 0.4);
      this.nextWobble = now + 0.6;
    }
    while (this.nextVoice < until) {
      if (this.nextVoice > now - 0.1) this.voice(ctx, out, this.nextVoice);
      this.nextVoice = Math.max(this.nextVoice, now) + 0.12 + Math.random() * 0.35;
    }
  }

  private start(ctx: AudioContext, out: AudioNode): void {
    const buf = audio.noiseBuffer();
    if (!buf) return;
    for (const [freq, q, level] of [
      [420, 0.7, 0.5],
      [1300, 1.1, 0.25],
    ]) {
      const src = ctx.createBufferSource();
      src.buffer = buf;
      src.loop = true;
      const f = ctx.createBiquadFilter();
      f.type = 'bandpass';
      f.frequency.value = freq;
      f.Q.value = q;
      const g = ctx.createGain();
      g.gain.value = level;
      src.connect(f).connect(g).connect(out);
      src.start(ctx.currentTime, Math.random() * 1.8);
      this.sources.push(src);
      this.gains.push(g);
    }
  }

  private stop(): void {
    for (const s of this.sources) {
      try {
        s.stop();
      } catch {
        /* 이미 멈춤 */
      }
    }
    this.sources = [];
    this.gains = [];
  }

  /** 멀리서 들리는 말소리 한 토막 (모음처럼 걸러낸 낮은 웅얼거림) */
  private voice(ctx: AudioContext, out: AudioNode, t: number): void {
    const o = ctx.createOscillator();
    o.type = 'sawtooth';
    const base = 110 + Math.random() * 140;
    o.frequency.setValueAtTime(base, t);
    o.frequency.linearRampToValueAtTime(base * (0.85 + Math.random() * 0.3), t + 0.25);
    const f = ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.value = 500 + Math.random() * 900;
    f.Q.value = 4;
    const g = ctx.createGain();
    const dur = 0.12 + Math.random() * 0.25;
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(0.05 + Math.random() * 0.05, t + 0.03);
    g.gain.linearRampToValueAtTime(0, t + dur);
    o.connect(f).connect(g).connect(out);
    o.start(t);
    o.stop(t + dur + 0.02);
  }
}
