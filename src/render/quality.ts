import { QUALITY, type QualityTier } from '../config';

/**
 * 기기 성능 등급. 시작할 때 한 번 정하고, 프레임이 계속 낮으면 한 단계씩만 내려간다(올라가지 않음).
 * 강제: 주소에 ?quality=low|mid|high
 */
export type { QualityTier };

export interface QualityState {
  tier: QualityTier;
  /** 인스타그램·페이스북 등 인앱 브라우저인가 */
  inApp: boolean;
  readonly settings: (typeof QUALITY)[QualityTier];
}

const IN_APP = /Instagram|FBAN|FBAV|FB_IAB|Line\/|KAKAOTALK|NAVER\(inapp|; wv\)/i;

function detectTier(inApp: boolean): QualityTier {
  const forced = new URLSearchParams(location.search).get('quality');
  if (forced === 'low' || forced === 'mid' || forced === 'high') return forced;
  const nav = navigator as Navigator & { deviceMemory?: number };
  const cores = navigator.hardwareConcurrency || 4;
  const mem = nav.deviceMemory ?? 4; // iOS 는 값이 없음
  const touch = window.matchMedia('(pointer: coarse)').matches || navigator.maxTouchPoints > 0;
  if (mem <= 2 || cores <= 4) return 'low';
  if (touch || inApp) return cores >= 6 && mem >= 4 ? 'mid' : 'low';
  return 'high';
}

const inApp = IN_APP.test(navigator.userAgent);
let tier = detectTier(inApp);

export const quality: QualityState = {
  get tier() {
    return tier;
  },
  set tier(t: QualityTier) {
    tier = t;
  },
  inApp,
  get settings() {
    return QUALITY[tier];
  },
};

const ORDER: QualityTier[] = ['high', 'mid', 'low'];

/**
 * 프레임 감시: 1.5초 평균이 목표 아래로 두 번 연속 나오면 한 단계 내리고 onDowngrade 호출.
 * 탭 전환·화면 전환 직후 튐을 피하려고 tick 에 dt 가 1초 넘는 프레임(탭 복귀 등)은 무시한다.
 */
export class FrameGovernor {
  private acc = 0;
  private frames = 0;
  private bad = 0;
  private warm = 2; // 시작 직후 2초는 셰이더 컴파일 때문에 느리므로 건너뜀

  constructor(private readonly onDowngrade: (to: QualityTier) => void) {}

  tick(dt: number): void {
    if (dt > 1) return;
    if (this.warm > 0) {
      this.warm -= dt;
      return;
    }
    this.acc += dt;
    this.frames++;
    if (this.acc < 1.5) return;
    const fps = this.frames / this.acc;
    this.acc = 0;
    this.frames = 0;
    this.bad = fps < QUALITY.minFps ? this.bad + 1 : 0;
    if (this.bad >= 2) {
      this.bad = 0;
      const next = ORDER[ORDER.indexOf(tier) + 1];
      if (next) {
        tier = next;
        this.warm = 1.5;
        this.onDowngrade(next);
      }
    }
  }

  /** 체험 화면 진입·복귀 등 큰 전환 뒤에 호출 */
  rest(): void {
    this.warm = Math.max(this.warm, 1.5);
    this.acc = 0;
    this.frames = 0;
    this.bad = 0;
  }
}
