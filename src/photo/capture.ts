import type * as THREE from 'three';

export interface CssRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

/**
 * 지금 장면을 그린 직후 캔버스의 rect 영역(CSS px)을 잘라 새 캔버스로 복사한다.
 * preserveDrawingBuffer 없이도 되도록 render 와 drawImage 를 같은 호출 안에서 한다.
 */
export function captureRegion(
  renderer: THREE.WebGLRenderer,
  scene: THREE.Scene,
  camera: THREE.Camera,
  rect: CssRect,
  outW: number,
  outH: number,
): HTMLCanvasElement {
  renderer.render(scene, camera);
  const src = renderer.domElement;
  const scale = src.width / (src.clientWidth || src.width);
  const out = document.createElement('canvas');
  out.width = outW;
  out.height = outH;
  const ctx = out.getContext('2d')!;
  ctx.drawImage(src, rect.x * scale, rect.y * scale, rect.w * scale, rect.h * scale, 0, 0, outW, outH);
  return out;
}
