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

let vertexColorMat: THREE.MeshLambertMaterial | null = null;

/**
 * 움직이는 관절 그룹 하나의 "직접 자식 메쉬"들을 정점 색으로 구워 메쉬 하나로 합친다.
 * 그룹 자신의 위치·회전(관절)은 그대로라 애니메이션에 영향 없음. 자식 그룹은 건드리지 않는다.
 * 재질 색이 정점 색으로 옮겨가므로 여러 색 부위(후디+주머니+가방…)도 드로우콜 1회.
 */
export function bakeColorsLocal(group: THREE.Object3D): void {
  const meshes = group.children.filter((c) => (c as THREE.Mesh).isMesh && !Array.isArray((c as THREE.Mesh).material)) as THREE.Mesh[];
  if (meshes.length < 2) return;
  const geos: THREE.BufferGeometry[] = [];
  for (const m of meshes) {
    m.updateMatrix();
    const g = m.geometry.clone().applyMatrix4(m.matrix);
    for (const name of Object.keys(g.attributes)) {
      if (name !== 'position' && name !== 'normal' && name !== 'uv') g.deleteAttribute(name);
    }
    const c = (m.material as THREE.MeshLambertMaterial).color;
    const n = g.getAttribute('position').count;
    const colors = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) colors.set([c.r, c.g, c.b], i * 3);
    g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geos.push(g);
  }
  const merged = mergeGeometries(geos, false);
  if (!merged) return;
  if (!vertexColorMat) vertexColorMat = new THREE.MeshLambertMaterial({ vertexColors: true });
  for (const m of meshes) group.remove(m);
  group.add(new THREE.Mesh(merged, vertexColorMat));
}
