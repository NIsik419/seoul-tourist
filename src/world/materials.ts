import * as THREE from 'three';

/**
 * 단색 재질 공유 저장소. 같은 색은 재질 하나를 같이 쓰면 mergeStatic 이 여러 소품 그룹을
 * 통째로 합칠 때 드로우콜이 색마다 1개로 줄어든다.
 */
const lamberts = new Map<number, THREE.MeshLambertMaterial>();
const basics = new Map<number, THREE.MeshBasicMaterial>();

export function lambert(color: number): THREE.MeshLambertMaterial {
  let m = lamberts.get(color);
  if (!m) lamberts.set(color, (m = new THREE.MeshLambertMaterial({ color })));
  return m;
}

export function basic(color: number): THREE.MeshBasicMaterial {
  let m = basics.get(color);
  if (!m) basics.set(color, (m = new THREE.MeshBasicMaterial({ color })));
  return m;
}
