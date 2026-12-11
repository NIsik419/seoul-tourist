import * as THREE from 'three';

/**
 * 해 질 녘 하늘: 화면 배경에 세로 그라데이션 한 장 (지오메트리 없음, 비용 거의 0).
 * 안개 색은 지평선 색과 맞춰서 먼 건물이 하늘로 자연스럽게 녹아들게 한다.
 */
export const DUSK = {
  top: '#1f2d57',
  mid: '#4d5f94',
  horizon: '#8d86a8',
  /** 안개 = 길 끝에서 보이는 하늘 높이의 색 */
  fog: 0x56638f,
} as const;

export function duskSkyTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 4;
  c.height = 256;
  const g = c.getContext('2d')!;
  const grad = g.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0, DUSK.top);
  grad.addColorStop(0.45, DUSK.mid);
  grad.addColorStop(0.75, DUSK.horizon);
  grad.addColorStop(1, DUSK.horizon);
  g.fillStyle = grad;
  g.fillRect(0, 0, 4, 256);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
