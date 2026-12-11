import * as THREE from 'three';
import { BUILDING_FRONT_Z, STREET } from '../config';
import { PLAZA_HALF_WIDTH, type Spot } from './spots';

/**
 * 가로로 긴 거리 한 블록: 바닥, 양쪽 인도, 임시 건물 박스.
 * 건물은 InstancedMesh 한 개로 그려서 드로우콜을 1회로 유지한다.
 */
export function createStreet(spots: Spot[]): THREE.Group {
  const group = new THREE.Group();
  group.name = 'street';
  const L = STREET.length;

  // 바깥 바닥 (안개 속으로 사라지는 넓은 판)
  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(L + 80, 80).rotateX(-Math.PI / 2),
    new THREE.MeshLambertMaterial({ color: 0x2c2f3a }),
  );
  group.add(ground);

  // 보행 도로
  const road = new THREE.Mesh(
    new THREE.PlaneGeometry(L, STREET.roadWidth).rotateX(-Math.PI / 2),
    new THREE.MeshLambertMaterial({ color: 0x4a4e5c }),
  );
  road.position.y = 0.005;
  group.add(road);

  // 인도 (살짝 올라온 판)
  const sidewalkMat = new THREE.MeshLambertMaterial({ color: 0x8a8578 });
  const sidewalkGeo = new THREE.BoxGeometry(L, 0.1, STREET.sidewalkWidth);
  for (const side of [1, -1]) {
    const sw = new THREE.Mesh(sidewalkGeo, sidewalkMat);
    sw.position.set(0, 0.05, side * (STREET.roadWidth / 2 + STREET.sidewalkWidth / 2));
    group.add(sw);
  }

  // 광장 바닥 (버스킹 무대 자리)
  const stages = spots.filter((s) => s.kind === 'stage');
  for (const s of stages) {
    const plaza = new THREE.Mesh(
      new THREE.PlaneGeometry(PLAZA_HALF_WIDTH * 2, 10).rotateX(-Math.PI / 2),
      new THREE.MeshLambertMaterial({ color: 0x6b6475 }),
    );
    plaza.position.set(s.x, 0.01, s.side * (BUILDING_FRONT_Z + 5));
    group.add(plaza);
  }

  group.add(createBuildings(stages));
  return group;
}

export interface BuildingBox {
  x: number;
  z: number;
  w: number;
  h: number;
  d: number;
  side: 1 | -1;
  /** 광장 뒤로 물러난 건물 */
  plaza: boolean;
}

let cachedLayout: BuildingBox[] | null = null;

/** 건물 배치 (고정 시드라 매번 같음). 간판·벽화도 이 배치를 기준으로 붙인다. */
export function buildingLayout(stages: Spot[]): BuildingBox[] {
  if (cachedLayout) return cachedLayout;
  const rand = mulberry32(20261212); // 고정 시드: 매번 같은 거리
  const list: BuildingBox[] = [];
  const half = STREET.length / 2;
  const depth = 10;

  for (const side of [1, -1] as const) {
    let x = -half - 10;
    while (x < half + 10) {
      const w = 6 + rand() * 5;
      const cx = x + w / 2;
      const inPlaza = stages.some((s) => s.side === side && Math.abs(cx - s.x) < PLAZA_HALF_WIDTH + w / 2);
      if (!inPlaza) {
        list.push({ x: cx, z: side * (BUILDING_FRONT_Z + depth / 2), w: w - 0.3, h: 7 + rand() * 12, d: depth, side, plaza: false });
      } else {
        // 광장 뒤쪽은 낮은 건물로 막아준다
        list.push({ x: cx, z: side * (BUILDING_FRONT_Z + 10 + depth / 2), w: w - 0.3, h: 5 + rand() * 4, d: depth, side, plaza: true });
      }
      x += w;
    }
  }
  cachedLayout = list;
  return list;
}

function createBuildings(stages: Spot[]): THREE.InstancedMesh {
  const rand = mulberry32(777);
  const palette = [0xc9b7a5, 0x9fa8b8, 0xd9cbb8, 0x7d8597, 0xb5a89a, 0xe0d6c8, 0x8f9aa6].map(
    (c) => new THREE.Color(c),
  );
  const list = buildingLayout(stages);

  const geo = new THREE.BoxGeometry(1, 1, 1);
  geo.translate(0, 0.5, 0); // 바닥 기준
  const mesh = new THREE.InstancedMesh(geo, new THREE.MeshLambertMaterial(), list.length);
  mesh.name = 'buildings';
  const m = new THREE.Matrix4();
  list.forEach((b, i) => {
    m.makeScale(b.w, b.h, b.d).setPosition(b.x, 0, b.z);
    mesh.setMatrixAt(i, m);
    mesh.setColorAt(i, palette[Math.floor(rand() * palette.length)]);
  });
  mesh.instanceMatrix.needsUpdate = true;
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  return mesh;
}

export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
