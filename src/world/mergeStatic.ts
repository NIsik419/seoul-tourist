import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

/**
 * 움직이지 않는 소품 그룹의 메쉬들을 재질별로 하나로 합친다 (드로우콜 절약, 모바일용).
 * 스프라이트·InstancedMesh·이름이 'dynamic' 인 것은 그대로 둔다.
 */
export function mergeStatic(group: THREE.Group): THREE.Group {
  group.updateMatrixWorld(true);
  const byMat = new Map<THREE.Material, THREE.BufferGeometry[]>();
  const keep: THREE.Object3D[] = [];
  group.traverse((o) => {
    if (o === group) return;
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh || (mesh as unknown as THREE.InstancedMesh).isInstancedMesh || o.name === 'dynamic') {
      if ((o as THREE.Sprite).isSprite || o.name === 'dynamic') keep.push(o);
      return;
    }
    if (Array.isArray(mesh.material)) {
      keep.push(o);
      return;
    }
    // 기본 도형(Box/Cylinder/Sphere/Plane/Torus/Cone)은 모두 인덱스 지오메트리라 바로 합칠 수 있다
    const g = mesh.geometry.clone().applyMatrix4(mesh.matrixWorld);
    for (const name of Object.keys(g.attributes)) {
      if (name !== 'position' && name !== 'normal' && name !== 'uv') g.deleteAttribute(name);
    }
    const list = byMat.get(mesh.material) ?? [];
    list.push(g);
    byMat.set(mesh.material, list);
  });
  const out = new THREE.Group();
  out.name = group.name;
  for (const [mat, geos] of byMat) {
    const merged = mergeGeometries(geos, false);
    if (merged) out.add(new THREE.Mesh(merged, mat));
  }
  for (const o of keep) {
    o.removeFromParent();
    out.add(o);
  }
  return out;
}
