import * as THREE from 'three';

/**
 * 맑은 오후 하늘: 화면 배경에 세로 그라데이션 한 장 (지오메트리 없음, 비용 거의 0).
 * 안개 색은 지평선 색과 맞춰서 먼 건물이 하늘로 자연스럽게 녹아들게 한다.
 */
export const DAY = {
  top: '#6fb7ee',
  mid: '#a9d8f5',
  horizon: '#e8f4fb',
  /** 안개 = 길 끝에서 보이는 하늘 높이의 색 */
  fog: 0xdcecf6,
} as const;

export function daySkyTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 4;
  c.height = 256;
  const g = c.getContext('2d')!;
  const grad = g.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0, DAY.top);
  grad.addColorStop(0.45, DAY.mid);
  grad.addColorStop(0.75, DAY.horizon);
  grad.addColorStop(1, DAY.horizon);
  g.fillStyle = grad;
  g.fillRect(0, 0, 4, 256);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
