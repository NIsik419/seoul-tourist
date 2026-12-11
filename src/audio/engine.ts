/**
 * 오디오 엔진: AudioContext 하나, 채널(bus)별 볼륨, 음소거, 탭 숨김 시 정지.
 * 인앱 브라우저 자동재생 차단 때문에 unlock() 은 반드시 사용자 탭/키 핸들러 안에서 불러야 한다.
 * WebAudio 가 없거나 막혀도 조용히 아무것도 안 한다 (게임은 그대로 동작).
 */
export type BusName = 'ambience' | 'busking' | 'shop';

type AudioCtor = typeof AudioContext;

export interface Ticker {
  /** 엔진이 약 50ms 마다 호출: 앞으로 울릴 음을 미리 예약 */
  tick(ctx: AudioContext, until: number): void;
}

class AudioEngine {
  ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private readonly buses = new Map<BusName, GainNode>();
  private readonly levels = new Map<BusName, number>();
  private readonly tickers = new Set<Ticker>();
  private readonly listeners = new Set<() => void>();
  private _muted = false;
  private noise: AudioBuffer | null = null;

  constructor() {
    document.addEventListener('visibilitychange', () => {
      const ctx = this.ctx;
      if (!ctx) return;
      if (document.visibilityState === 'hidden') void ctx.suspend().catch(() => undefined);
      else void ctx.resume().catch(() => undefined);
    });
  }

  get muted(): boolean {
    return this._muted;
  }

  get ready(): boolean {
    return this.ctx !== null;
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
      const ctx = this.ctx;
      this.master = ctx.createGain();
      this.master.gain.value = this._muted ? 0 : 1;
      this.master.connect(ctx.destination);
      for (const name of ['ambience', 'busking', 'shop'] as BusName[]) {
        const g = ctx.createGain();
        g.gain.value = this.levels.get(name) ?? 0;
        g.connect(this.master);
        this.buses.set(name, g);
      }
      window.setInterval(() => this.tickAll(), 50);
      this.notify();
    }
    if (this.ctx.state !== 'running' && document.visibilityState === 'visible') {
      void this.ctx.resume().catch(() => undefined);
    }
  }

  bus(name: BusName): GainNode | null {
    return this.buses.get(name) ?? null;
  }

  level(name: BusName): number {
    return this.levels.get(name) ?? 0;
  }

  /** 채널 볼륨 (0..1). 잠금 해제 전에 불러도 값은 기억해 둔다 */
  setLevel(name: BusName, level: number, seconds = 0.5): void {
    if (Math.abs((this.levels.get(name) ?? 0) - level) < 0.005) return;
    this.levels.set(name, level);
    const g = this.buses.get(name);
    if (!g || !this.ctx) return;
    const t = this.ctx.currentTime;
    g.gain.cancelScheduledValues(t);
    g.gain.setTargetAtTime(level, t, seconds / 3);
  }

  setMuted(muted: boolean): void {
    this._muted = muted;
    if (this.ctx && this.master) {
      const t = this.ctx.currentTime;
      this.master.gain.cancelScheduledValues(t);
      this.master.gain.setTargetAtTime(muted ? 0 : 1, t, 0.05);
    }
    this.notify();
  }

  onChange(cb: () => void): void {
    this.listeners.add(cb);
  }

  addTicker(t: Ticker): void {
    this.tickers.add(t);
  }

  /** 2초짜리 흰 소음 (타악기·웅성거림 재료) */
  noiseBuffer(): AudioBuffer | null {
    const ctx = this.ctx;
    if (!ctx) return null;
    if (!this.noise) {
      const len = ctx.sampleRate * 2;
      this.noise = ctx.createBuffer(1, len, ctx.sampleRate);
      const d = this.noise.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    }
    return this.noise;
  }

  private tickAll(): void {
    const ctx = this.ctx;
    if (!ctx || ctx.state !== 'running') return;
    const until = ctx.currentTime + 0.25;
    for (const t of this.tickers) t.tick(ctx, until);
  }

  private notify(): void {
    for (const cb of this.listeners) cb();
  }
}

/** 앱 전체에서 하나만 쓴다 */
export const audio = new AudioEngine();
