import * as THREE from 'three';
import { BUILDING_FRONT_Z, STREET } from '../config';
import { PLAZA_HALF_WIDTH, POCKET, type Spot } from './spots';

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

  // 보행 도로: 빨강·회색 섞인 보도블록 (걷고싶은거리 바닥)
  const brick = pavingTexture();
  brick.repeat.set(L / 2, STREET.roadWidth / 2);
  const road = new THREE.Mesh(
    new THREE.PlaneGeometry(L, STREET.roadWidth).rotateX(-Math.PI / 2),
    new THREE.MeshLambertMaterial({ map: brick }),
  );
  road.position.y = 0.005;
  group.add(road);

  // 인도: 회색 타일 + 노란 점자블록 (살짝 올라온 판)
  const tiles = sidewalkTexture();
  tiles.repeat.set(L / STREET.sidewalkWidth, 1);
  const sidewalkMat = new THREE.MeshLambertMaterial({ map: tiles });
  const sidewalkGeo = new THREE.BoxGeometry(L, 0.1, STREET.sidewalkWidth);
  for (const side of [1, -1]) {
    const sw = new THREE.Mesh(sidewalkGeo, sidewalkMat);
    sw.position.set(0, 0.05, side * (STREET.roadWidth / 2 + STREET.sidewalkWidth / 2));
    group.add(sw);
  }

  group.add(createGroundDecals());

  // 광장 바닥 (버스킹 무대 자리)
  const stages = spots.filter((s) => s.kind === 'stage');
  for (const s of stages) {
    const plaza = new THREE.Mesh(
      new THREE.PlaneGeometry(PLAZA_HALF_WIDTH * 2, 10).rotateX(-Math.PI / 2),
      new THREE.MeshLambertMaterial({ map: plazaTex() }),
    );
    plaza.position.set(s.x, 0.01, s.side * (BUILDING_FRONT_Z + 5));
    group.add(plaza);
  }

  group.add(createBuildings(stages, spots));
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

function createBuildings(stages: Spot[], spots: Spot[]): THREE.InstancedMesh {
  const rand = mulberry32(777);
  const palette = [0xc9b7a5, 0x9fa8b8, 0xd9cbb8, 0x7d8597, 0xb5a89a, 0xe0d6c8, 0x8f9aa6].map(
    (c) => new THREE.Color(c),
  );
  const list = buildingLayout(stages);
  const opens = spots.filter((s) => s.open);

  // 건물 상자 조각: 열린 가게 자리는 홈(1층 앞쪽)을 파서 왼쪽·오른쪽 기둥 + 위층 + 안쪽 벽으로 나눈다
  interface Part { x: number; y: number; z: number; w: number; h: number; d: number; color: THREE.Color }
  const parts: Part[] = [];
  for (const b of list) {
    const color = palette[Math.floor(rand() * palette.length)];
    const open = opens.find((o) => o.side === b.side && Math.abs(o.x - b.x) < b.w / 2 + POCKET.halfWidth && !b.plaza);
    if (!open) {
      parts.push({ x: b.x, y: 0, z: b.z, w: b.w, h: b.h, d: b.d, color });
      continue;
    }
    const x0 = b.x - b.w / 2;
    const x1 = b.x + b.w / 2;
    const p0 = Math.max(x0, open.x - POCKET.halfWidth);
    const p1 = Math.min(x1, open.x + POCKET.halfWidth);
    if (p0 - x0 > 0.05) parts.push({ x: (x0 + p0) / 2, y: 0, z: b.z, w: p0 - x0, h: b.h, d: b.d, color });
    if (x1 - p1 > 0.05) parts.push({ x: (p1 + x1) / 2, y: 0, z: b.z, w: x1 - p1, h: b.h, d: b.d, color });
    const mx = (p0 + p1) / 2;
    const mw = p1 - p0;
    // 위층은 그대로 위에 걸쳐 있다
    parts.push({ x: mx, y: POCKET.height, z: b.z, w: mw, h: b.h - POCKET.height, d: b.d, color });
    // 1층 안쪽 벽: 앞쪽 POCKET.depth 만큼 비움
    parts.push({ x: mx, y: 0, z: b.z + b.side * (POCKET.depth / 2), w: mw, h: POCKET.height, d: b.d - POCKET.depth, color });
  }

  const geo = new THREE.BoxGeometry(1, 1, 1);
  geo.translate(0, 0.5, 0); // 바닥 기준
  const mesh = new THREE.InstancedMesh(geo, new THREE.MeshLambertMaterial(), parts.length);
  mesh.name = 'buildings';
  const m = new THREE.Matrix4();
  parts.forEach((p, i) => {
    m.makeScale(p.w, p.h, p.d).setPosition(p.x, p.y, p.z);
    mesh.setMatrixAt(i, m);
    mesh.setColorAt(i, p.color);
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

// ---------- 바닥 텍스처·데칼 (캔버스로 그림) ----------

const ANISO = 4;

function tex(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void, repeat = true): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d')!);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = ANISO;
  return t;
}

/** 256px = 2m. 20×10cm 벽돌을 엇갈려 쌓고, 빨강·회색을 섞는다 (이음새 없이 반복) */
function pavingTexture(): THREE.CanvasTexture {
  const rand = mulberry32(31);
  const reds = ['#7e5049', '#84564e', '#7a4c46', '#87594f'];
  const grays = ['#76696a', '#7b6f6f', '#716566'];
  const grayPatch = Array.from({ length: 5 }, () => Array.from({ length: 4 }, () => rand() < 0.35));
  return tex(256, 256, (g) => {
    g.fillStyle = '#5a4b48';
    g.fillRect(0, 0, 256, 256);
    const bw = 25.6;
    const bh = 12.8;
    for (let r = 0; r < 20; r++) {
      const off = r % 2 ? bw / 2 : 0;
      for (let k = -1; k < 10; k++) {
        const x = k * bw + off;
        // 벽돌 몇 장씩 덩어리로 색이 바뀌게 (낱장 무작위보다 덜 어지럽다). 가장자리는 감싸서 이음새 없음
        const pal = grayPatch[Math.floor(r / 4) % 5][Math.floor((((k + 10) % 10) + (r % 2) * 0.5) / 2.5) % 4] ? grays : reds;
        g.fillStyle = pal[Math.floor(rand() * pal.length)];
        g.fillRect(x + 1, r * bh + 1, bw - 2, bh - 2);
        if (x < 0) g.fillRect(x + 256 + 1, r * bh + 1, bw - 2, bh - 2);
      }
    }
  });
}

/** 256px = 인도 폭 3m. 30cm 회색 타일 + 가운데쯤 노란 점자블록 띠 */
function sidewalkTexture(): THREE.CanvasTexture {
  const rand = mulberry32(57);
  return tex(256, 256, (g) => {
    g.fillStyle = '#56575c';
    g.fillRect(0, 0, 256, 256);
    const t = 25.6;
    for (let r = 0; r < 10; r++) {
      for (let k = 0; k < 10; k++) {
        const v = 128 + Math.floor(rand() * 22);
        g.fillStyle = `rgb(${v},${v},${v + 4})`;
        g.fillRect(k * t + 1, r * t + 1, t - 2, t - 2);
      }
    }
    // 점자블록 (v 방향 = 인도 폭 방향이므로 가로 띠)
    for (let k = 0; k < 10; k++) {
      g.fillStyle = '#e0b52c';
      g.fillRect(k * t + 1, 3 * t + 1, t - 2, t - 2);
      g.fillStyle = '#c99c1c';
      for (let a = 0; a < 3; a++) for (let b = 0; b < 3; b++) g.fillRect(k * t + 5 + a * 7, 3 * t + 5 + b * 7, 3, 3);
    }
  });
}

function plazaTex(): THREE.CanvasTexture {
  // 분홍·붉은 보도블록 (2색 번갈아, 줄눈 밝게)
  const t = tex(128, 128, (g) => {
    g.fillStyle = '#d9c3c0';
    g.fillRect(0, 0, 128, 128);
    const cols = ['#d98a8f', '#c9575f', '#e3a3a6', '#c9575f'];
    for (let r = 0; r < 4; r++) for (let k = 0; k < 4; k++) {
      g.fillStyle = cols[(r + k) % 4];
      g.fillRect(k * 32 + 1, r * 32 + 1, 30, 30);
    }
  });
  t.repeat.set(7, 5);
  return t;
}

/**
 * 바닥 데칼 한 장(256×256): 왼위 배수구 덮개, 오른위 맨홀, 아래 노란 선.
 * 길가 노란 선 + 배수구 + 맨홀을 지오메트리 하나로 = 드로우콜 1.
 */
function createGroundDecals(): THREE.Mesh {
  const atlas = tex(
    256,
    256,
    (g) => {
      // 배수구 덮개
      g.fillStyle = '#2a2b2f';
      g.fillRect(0, 0, 128, 128);
      g.fillStyle = '#121316';
      for (let x = 10; x < 120; x += 12) g.fillRect(x, 10, 6, 108);
      g.strokeStyle = '#4a4b50';
      g.lineWidth = 6;
      g.strokeRect(3, 3, 122, 122);
      // 맨홀
      g.fillStyle = 'rgba(0,0,0,0)';
      g.clearRect(128, 0, 128, 128);
      g.fillStyle = '#3b3c41';
      g.beginPath();
      g.arc(192, 64, 60, 0, Math.PI * 2);
      g.fill();
      g.strokeStyle = '#26272b';
      g.lineWidth = 4;
      for (let r = 18; r < 60; r += 14) {
        g.beginPath();
        g.arc(192, 64, r, 0, Math.PI * 2);
        g.stroke();
      }
      // 노란 선
      g.fillStyle = '#e8b923';
      g.fillRect(0, 140, 256, 116);
    },
    false,
  );
  const pos: number[] = [];
  const uv: number[] = [];
  const idx: number[] = [];
  // 바닥에 눕힌 사각형 (위에서 보이게)
  const flat = (x0: number, x1: number, z0: number, z1: number, y: number, u0: number, v0: number, u1: number, v1: number) => {
    const b = pos.length / 3;
    pos.push(x0, y, z1, x1, y, z1, x1, y, z0, x0, y, z0);
    uv.push(u0, v0, u1, v0, u1, v1, u0, v1);
    idx.push(b, b + 1, b + 2, b, b + 2, b + 3);
  };
  const L = STREET.length;
  const edge = STREET.roadWidth / 2;
  for (const side of [1, -1]) {
    // 길가 노란 선 (보도블록 쪽 가장자리)
    const zc = side * (edge - 0.25);
    flat(-L / 2, L / 2, zc - 0.06, zc + 0.06, 0.012, 0.1, 0.1, 0.9, 0.4);
    // 배수구: 노란 선 바로 바깥
    for (let x = -L / 2 + 7; x < L / 2; x += 13) {
      const zg = side * (edge - 0.55);
      flat(x - 0.5, x + 0.5, zg - 0.22, zg + 0.22, 0.013, 0, 0.5, 0.5, 1);
    }
  }
  // 맨홀: 길 가운데 듬성듬성
  for (const [x, z] of [[-44, 1.2], [-17, -0.8], [6, 1.5], [29, -1.3], [55, 0.6]]) {
    flat(x - 0.45, x + 0.45, z - 0.45, z + 0.45, 0.013, 0.5, 0.5, 1, 1);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(pos.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx);
  const mesh = new THREE.Mesh(
    geo,
    new THREE.MeshLambertMaterial({ map: atlas, alphaTest: 0.5, polygonOffset: true, polygonOffsetFactor: -1 }),
  );
  mesh.name = 'groundDecals';
  return mesh;
}
