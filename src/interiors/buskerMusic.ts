import { BUSKING } from '../config';

/**
 * 버스킹 배경음: 파일 없이 WebAudio 로 만드는 기타풍 아르페지오 (C–G–Am–F).
 * unlock() 은 반드시 사용자 탭 핸들러 안에서 불러야 한다 (인앱 브라우저 자동재생 차단).
 * WebAudio 가 없거나 막혀도 조용히 무시한다.
 */
const CHORDS: { bass: number; tones: number[] }[] = [
  { bass: 48, tones: [60, 64, 67, 72] }, // C
  { bass: 43, tones: [59, 62, 67, 71] }, // G
  { bass: 45, tones: [60, 64, 69, 72] }, // Am
  { bass: 41, tones: [60, 65, 69, 72] }, // F
];
const PATTERN = [0, 1, 2, 1, 3, 1, 2, 1]; // 8분음표 8개 = 코드 하나

type AudioCtor = typeof AudioContext;

export class BuskerMusic {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private timer = 0;
  private nextTime = 0;
  private step = 0;
  private playing = false;
  muted = false;

  constructor() {
    document.addEventListener('visibilitychange', () => {
      if (!this.ctx) return;
      if (document.visibilityState === 'hidden') void this.ctx.suspend().catch(() => undefined);
      else if (this.playing) void this.ctx.resume().catch(() => undefined);
    });
  }

  unlock(): void {
    if (!this.ctx) {
      const w = window as unknown as { AudioContext?: AudioCtor; webkitAudioContext?: AudioCtor };
      const Ctor = w.AudioContext ?? w.webkitAudioContext;
      if (!Ctor) return;
      try {
        this.ctx = new Ctor();
      } catch {
        return;
      }
      this.master = this.ctx.createGain();
      this.master.gain.value = 0;
      this.master.connect(this.ctx.destination);
    }
    if (this.ctx.state !== 'running') void this.ctx.resume().catch(() => undefined);
  }

  start(): void {
    const ctx = this.ctx;
    if (!ctx || !this.master || this.playing) return;
    this.playing = true;
    this.step = 0;
    this.nextTime = ctx.currentTime + 0.1;
    this.applyVolume(0.4);
    this.schedule();
    this.timer = window.setInterval(() => this.schedule(), 80);
  }

  stop(): void {
    if (!this.playing) return;
    this.playing = false;
    window.clearInterval(this.timer);
    if (this.ctx && this.master) {
      const t = this.ctx.currentTime;
      this.master.gain.cancelScheduledValues(t);
      this.master.gain.setTargetAtTime(0, t, 0.08);
    }
  }

  setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.playing) this.applyVolume(0.05);
  }

  private applyVolume(ramp: number): void {
    if (!this.ctx || !this.master) return;
    const t = this.ctx.currentTime;
    this.master.gain.cancelScheduledValues(t);
    this.master.gain.setTargetAtTime(this.muted ? 0 : BUSKING.volume, t, ramp / 3);
  }

  /** 앞으로 0.25초 안에 울릴 음을 미리 예약 */
  private schedule(): void {
    const ctx = this.ctx;
    if (!ctx) return;
    const eighth = 60 / BUSKING.bpm / 2;
    while (this.nextTime < ctx.currentTime + 0.25) {
      const chord = CHORDS[Math.floor(this.step / PATTERN.length) % CHORDS.length];
      const i = this.step % PATTERN.length;
      this.pluck(midiToHz(chord.tones[PATTERN[i]]), this.nextTime, 'triangle', 0.5, 0.9);
      if (i === 0 || i === 4) this.pluck(midiToHz(chord.bass), this.nextTime, 'sine', 0.9, 1.4);
      this.nextTime += eighth;
      this.step++;
    }
  }

  private pluck(freq: number, at: number, type: OscillatorType, level: number, decay: number): void {
    const ctx = this.ctx!;
    const osc = ctx.createOscillator();
    const env = ctx.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    env.gain.setValueAtTime(0, at);
    env.gain.linearRampToValueAtTime(level, at + 0.006);
    env.gain.exponentialRampToValueAtTime(0.001, at + decay);
    osc.connect(env).connect(this.master!);
    osc.start(at);
    osc.stop(at + decay + 0.05);
  }
}

function midiToHz(m: number): number {
  return 440 * Math.pow(2, (m - 69) / 12);
}
