import * as THREE from 'three';
import { BUILDING_FRONT_Z, STREET } from '../config';

/**
 * 길 위를 가로지르는 전구 줄 (걷고 싶은 거리 느낌).
 * 전구는 InstancedMesh 하나, 전선은 LineSegments 하나.
 */
export function createStringLights(): THREE.Group {
  const group = new THREE.Group();
  group.name = 'stringLights';
  const strands: number[] = [];
  for (let x = -STREET.length / 2 + 6; x < STREET.length / 2 - 4; x += 9) strands.push(x);
  const perStrand = 15;
  const span = BUILDING_FRONT_Z - 0.2;
  const topY = 8.6; // 카메라 높이(5.8)보다 위: 가까운 줄이 화면을 가로지르지 않게
  const sag = 1.0;

  const bulbs = new THREE.InstancedMesh(
    new THREE.SphereGeometry(0.09, 6, 4),
    new THREE.MeshBasicMaterial(),
    strands.length * perStrand,
  );
  const palette = [0xffe08a, 0xffb3c6, 0xa0e7ff, 0xfff3c4].map((c) => new THREE.Color(c));
  const linePos: number[] = [];
  const m = new THREE.Matrix4();
  let i = 0;
  strands.forEach((x0, si) => {
    // 비스듬히 걸리도록 양 끝 x 를 조금 어긋나게
    const x1 = x0 + 2.5;
    let prev: THREE.Vector3 | null = null;
    for (let k = 0; k <= 20; k++) {
      const t = k / 20;
      const p = new THREE.Vector3(x0 + (x1 - x0) * t, topY - sag * 4 * t * (1 - t), -span + 2 * span * t);
      if (prev) linePos.push(prev.x, prev.y, prev.z, p.x, p.y, p.z);
      prev = p;
    }
    for (let k = 0; k < perStrand; k++) {
      const t = (k + 0.5) / perStrand;
      m.makeTranslation(x0 + (x1 - x0) * t, topY - sag * 4 * t * (1 - t) - 0.08, -span + 2 * span * t);
      bulbs.setMatrixAt(i, m);
      bulbs.setColorAt(i, palette[(k + si) % palette.length]);
      i++;
    }
  });
  bulbs.instanceMatrix.needsUpdate = true;
  const lineGeo = new THREE.BufferGeometry();
  lineGeo.setAttribute('position', new THREE.Float32BufferAttribute(linePos, 3));
  const wires = new THREE.LineSegments(lineGeo, new THREE.LineBasicMaterial({ color: 0x15131c }));
  group.add(bulbs, wires);
  return group;
}
