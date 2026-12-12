import type * as THREE from 'three';
import type { BusName } from '../audio/engine';

/** 체험 화면이 DOM 쪽에 쓸 수 있는 것 */
export interface ExperienceContext {
  /** 체험 전용 UI 를 넣는 칸 (화면 전체, 기본 pointer-events: none) */
  content: HTMLElement;
  setSubtitle(text: string): void;
  /** 체험 안의 "Done" 같은 버튼에서 거리로 돌아갈 때 (Exit 버튼과 같음) */
  exit(): void;
  /** 이 체험 위에 다른 체험을 연다 (예: 사진관 → 사진 부스). 닫으면 이 체험으로 돌아온다 */
  open(exp: Experience): void;
}

/**
 * 거리에서 Enter / Watch 로 들어가는 화면 하나 (가게 내부, 버스킹 관람 등).
 * 들어가 있는 동안 메인 루프는 거리 대신 이 scene/camera 를 그리고, 캐릭터 이동은 꺼진다.
 */
export interface Experience {
  readonly title: string;
  readonly subtitle: string;
  readonly scene: THREE.Scene;
  readonly camera: THREE.PerspectiveCamera;
  /** 들어가 있는 동안 채널 볼륨 (없는 채널은 0) */
  readonly mix: Partial<Record<BusName, number>>;
  /** 버튼 click 핸들러 안에서 동기로 호출된다. 오디오 잠금 해제처럼 사용자 제스처가 필요한 일만. */
  prime?(): void;
  /** 페이드로 화면이 가려진 순간 호출 */
  enter(ctx: ExperienceContext): void;
  leave(): void;
  update(dt: number, time: number): void;
  resize(width: number, height: number): void;
}
