import { audio, type BusName, type Ticker } from './engine';

/**
 * 파일 없이 WebAudio 로 만드는 반복 음악 (전부 자작 패턴, 기존 곡 아님).
 * 채널 볼륨이 0 이면 예약을 멈춰 CPU 를 아낀다.
 */
interface Song {
  bpm: number;
  /** 한 박자를 몇 칸으로 나누나 (2 = 8분음표, 4 = 16분음표) */
  div: number;
  play(ctx: AudioContext, out: AudioNode, step: number, t: number): void;
}

const hz = (m: number) => 440 * Math.pow(2, (m - 69) / 12);

function tone(
  ctx: AudioContext,
  out: AudioNode,
  freq: number,
  t: number,
  type: OscillatorType,
  level: number,
  decay: number,
  attack = 0.006,
): void {
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.type = type;
  o.frequency.value = freq;
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(level, t + attack);
  g.gain.exponentialRampToValueAtTime(0.001, t + decay);
  o.connect(g).connect(out);
  o.start(t);
  o.stop(t + decay + 0.05);
}

function noiseHit(ctx: AudioContext, out: AudioNode, t: number, freq: number, q: number, level: number, decay: number): void {
  const buf = audio.noiseBuffer();
  if (!buf) return;
  const src = ctx.createBufferSource();
  src.buffer = buf;
  const f = ctx.createBiquadFilter();
  f.type = freq > 4000 ? 'highpass' : 'bandpass';
  f.frequency.value = freq;
  f.Q.value = q;
  const g = ctx.createGain();
  g.gain.setValueAtTime(level, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + decay);
  src.connect(f).connect(g).connect(out);
  src.start(t, Math.random() * 1.5);
  src.stop(t + decay + 0.02);
}

function kick(ctx: AudioContext, out: AudioNode, t: number): void {
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.frequency.setValueAtTime(140, t);
  o.frequency.exponentialRampToValueAtTime(45, t + 0.12);
  g.gain.setValueAtTime(0.9, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + 0.3);
  o.connect(g).connect(out);
  o.start(t);
  o.stop(t + 0.32);
}

/** 버스킹: 어쿠스틱 기타풍 아르페지오 C–G–Am–F */
const BUSKING_SONG: Song = (() => {
  const chords = [
    { bass: 48, tones: [60, 64, 67, 72] },
    { bass: 43, tones: [59, 62, 67, 71] },
    { bass: 45, tones: [60, 64, 69, 72] },
    { bass: 41, tones: [60, 65, 69, 72] },
  ];
  const pattern = [0, 1, 2, 1, 3, 1, 2, 1];
  return {
    bpm: 96,
    div: 2,
    play(ctx, out, step, t) {
      const ch = chords[Math.floor(step / 8) % 4];
      const i = step % 8;
      tone(ctx, out, hz(ch.tones[pattern[i]]), t, 'triangle', 0.5, 0.9);
      if (i === 0 || i === 4) tone(ctx, out, hz(ch.bass), t, 'sine', 0.9, 1.4);
    },
  };
})();

/** 가게 안 배경음: 밝은 K-pop 풍 신스팝 (Am–F–C–G, 4박 킥, 오프비트 하이햇) */
const SHOP_SONG: Song = (() => {
  const roots = [45, 41, 48, 43]; // A F C G
  const chords = [
    [69, 72, 76],
    [69, 72, 77],
    [67, 72, 76],
    [67, 71, 74],
  ];
  // 2마디(32칸)짜리 멜로디, -1 = 쉼
  const melody = [
    76, -1, 79, -1, 81, -1, 79, 76, -1, 74, 76, -1, 72, -1, -1, -1,
    76, -1, 79, -1, 84, -1, 81, -1, 79, -1, 76, 74, 76, -1, -1, -1,
  ];
  return {
    bpm: 116,
    div: 4,
    play(ctx, out, step, t) {
      const bar = Math.floor(step / 16) % 4;
      const s = step % 16;
      if (s % 4 === 0) kick(ctx, out, t);
      if (s === 4 || s === 12) noiseHit(ctx, out, t, 1800, 0.8, 0.35, 0.16); // 클랩
      if (s % 4 === 2) noiseHit(ctx, out, t, 7000, 0.7, 0.12, 0.05); // 하이햇
      if (s % 2 === 0) tone(ctx, out, hz(roots[bar] + (s % 8 === 6 ? 12 : 0)), t, 'sawtooth', 0.12, 0.18);
      if (s === 2 || s === 6 || s === 10 || s === 14) {
        for (const n of chords[bar]) tone(ctx, out, hz(n), t, 'square', 0.035, 0.14);
      }
      const m = melody[step % 32];
      if (m > 0 && Math.floor(step / 32) % 2 === 1) tone(ctx, out, hz(m), t, 'triangle', 0.22, 0.28);
    },
  };
})();

export class MusicLoop implements Ticker {
  private nextTime = 0;
  private step = 0;
  private active = false;

  constructor(
    private readonly song: Song,
    private readonly busName: BusName,
  ) {
    audio.addTicker(this);
  }

  tick(ctx: AudioContext, until: number): void {
    const out = audio.bus(this.busName);
    if (!out) return;
    if (audio.level(this.busName) <= 0.001) {
      this.active = false;
      return;
    }
    if (!this.active) {
      this.active = true;
      this.nextTime = ctx.currentTime + 0.05;
      this.step = 0;
    }
    const dur = 60 / this.song.bpm / this.song.div;
    while (this.nextTime < until) {
      this.song.play(ctx, out, this.step, this.nextTime);
      this.nextTime += dur;
      this.step++;
    }
  }
}

/** 앱 시작 때 한 번 만들어 둔다 (볼륨이 0 이면 조용히 대기) */
export function createMusic(): void {
  new MusicLoop(BUSKING_SONG, 'busking');
  new MusicLoop(SHOP_SONG, 'shop');
}
