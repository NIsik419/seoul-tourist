import * as THREE from 'three';
import { createSpotMarkers, type Spot, type SpotMarkers } from '../../world/spots';
import { lambert } from '../../world/materials';
import { mergeStatic } from '../../world/mergeStatic';
import { createFigure, type FigureVariant } from '../../player/outfit';
import { createPedestrians } from '../../world/pedestrians';
import type { Obstacle } from '../../world/stalls';
import { hipRoof } from './roof';

/**
 * 경복궁 지역: 남 → 북(+x) 으로 걷는 낮(오전 10시 고정) 장면.
 * 5개 지점: 광화문 앞 · 매표소 · 근정전 · 경회루 · 궁 밖 식당 골목.
 * 전부 저폴리 + 캔버스 텍스처. 건물은 재질별로 합쳐 드로우콜을 줄인다. 실제 상호·사진 없음.
 */
export const GBG_SPOTS: Spot[] = [
  { id: 'gate', label: 'Gwanghwamun Gate', ko: '광화문', kind: 'stage', side: 1, x: 0, color: 0xd84a3a, at: { x: -58, z: 0 }, enterText: 'Scan' },
  { id: 'ticket', label: 'Ticket Office', ko: '매표소', kind: 'stage', side: 1, x: 0, color: 0xffd166, at: { x: -44, z: -6.2 }, enterText: 'Scan' },
  { id: 'hall', label: 'Geunjeongjeon Hall', ko: '근정전', kind: 'stage', side: 1, x: 0, color: 0x3ccf8e, at: { x: 11, z: 6.2 }, enterText: 'Scan' },
  { id: 'pavilion', label: 'Gyeonghoeru Pavilion', ko: '경회루', kind: 'stage', side: 1, x: 0, color: 0x8ecae6, at: { x: 40, z: -3.4 }, enterText: 'Scan' },
  { id: 'alley', label: 'Restaurant Alley', ko: '식당 골목', kind: 'stage', side: 1, x: 0, color: 0xff7b39, at: { x: 66, z: 6.4 }, enterText: 'Scan' },
];

export const GBG_BOUNDS = { minX: -68, maxX: 78, maxAbsZ: 8.6 };
export const GBG_START = new THREE.Vector3(-66, 0, 0);

export interface GbgRegion {
  scene: THREE.Scene;
  spots: Spot[];
  obstacles: Obstacle[];
  markers: SpotMarkers;
  update(dt: number, time: number, visited: ReadonlySet<string>): void;
}

let roofMaterial: THREE.MeshLambertMaterial | null = null;
/** 지붕 재질은 하나를 같이 써서 합칠 때 드로우콜을 줄인다 (뒷면도 보이게 양면) */
function roofMat(): THREE.MeshLambertMaterial {
  return (roofMaterial ??= new THREE.MeshLambertMaterial({ map: roofTex(), side: THREE.DoubleSide }));
}

let doorMaterial: THREE.MeshLambertMaterial | null = null;
function doorMat(): THREE.MeshLambertMaterial {
  return (doorMaterial ??= new THREE.MeshLambertMaterial({ map: latticeTex() }));
}
let bandMaterial: THREE.MeshLambertMaterial | null = null;
function bandMat(): THREE.MeshLambertMaterial {
  return (bandMaterial ??= new THREE.MeshLambertMaterial({ map: dancheongTex() }));
}

const KO_FONT = '"Apple SD Gothic Neo", "Noto Sans KR", "Noto Sans CJK KR", "Malgun Gothic", sans-serif';

const C = {
  stone: 0xc9c4b8,
  stoneDark: 0x9c978c,
  red: 0xb8372b,
  wood: 0x6b4a36,
  roof: 0x4a4e57,
  roofCap: 0x33363d,
  green: 0x3d8f7d,
  water: 0x6fa3b8,
};

export function createGyeongbokgung(): GbgRegion {
  const scene = new THREE.Scene();
  scene.background = skyTex();
  scene.fog = new THREE.Fog(0xdbe8f4, 45, 125);
  scene.add(new THREE.HemisphereLight(0xf2f7ff, 0xb3a58a, 2.2));
  const sun = new THREE.DirectionalLight(0xfff3dc, 1.15);
  sun.position.set(-20, 30, -12);
  scene.add(sun);

  const solid = new THREE.Group();
  const obstacles: Obstacle[] = [];

  // ---- 바닥 ----
  // 바깥은 잔디, 담 안쪽과 식당 골목은 밝은 박석 마당
  const lawn = new THREE.Mesh(new THREE.PlaneGeometry(240, 120).rotateX(-Math.PI / 2), lambert(0x8cc46a));
  lawn.position.set(5, -0.02, 0);
  scene.add(lawn);
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(150, 19.4).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ map: groundTex(150, 19.4, 0xd4ccba) }));
  ground.position.set(5, 0, 0);
  scene.add(ground);
  const alleyGround = new THREE.Mesh(new THREE.PlaneGeometry(30, 30).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ map: groundTex(30, 30, 0xcfc4ae) }));
  alleyGround.position.set(69, 0.005, 0);
  scene.add(alleyGround);
  const path = new THREE.Mesh(new THREE.PlaneGeometry(150, 4.4).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ map: groundTex(150, 4.4, 0xd9d5c8) }));
  path.position.set(5, 0.02, 0);
  scene.add(path);

  // ---- 광화문 (광장 앞 x=-30, 길 방향 -x 를 향함) ----
  solid.add(gate(-30, 0));
  for (let i = 0; i < 4; i++) {
    for (const sx of [-31.5, -28.5]) {
      obstacles.push({ x: sx, z: 3.7 + i * 1.7, r: 1.25 }, { x: sx, z: -(3.7 + i * 1.7), r: 1.25 });
    }
  }
  // 문 앞 수문장 2명 (붉은 옷) + 해태 돌 2개
  for (const sz of [-4.2, 4.2]) scene.add(guard(-34, sz, sz < 0 ? 0xc43a2c : 0x2f5aa8));
  for (const sz of [-6.5, 6.5]) {
    const base = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.7, 1.6), lambert(C.stoneDark));
    base.position.set(-40, 0.35, sz);
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.9, 1.2, 1.2), lambert(C.stone));
    body.position.set(-40, 1.3, sz);
    solid.add(base, body);
  }

  // ---- 매표소 (문 앞 왼쪽) ----
  solid.add(building({ x: -44, z: -13, w: 9, d: 5, h: 3.2, rotY: Math.PI, plaque: '매표소', tiers: 1 }));

  // ---- 담장 ----
  for (const [x0, x1] of [[-27, 27], [27, 80]] as const) solid.add(wall(x0, x1, -9.6));
  for (const [x0, x1] of [[-27, 0], [26, 80]] as const) solid.add(wall(x0, x1, 9.6));

  // ---- 근정전 (+z 안쪽, 앞면이 -z) ----
  solid.add(building({ x: 11, z: 18, w: 18, d: 10, h: 4.6, rotY: 0, plaque: '勤政殿', tiers: 2, platform: 2 }));
  // 품계석: 길 양옆 작은 돌 두 줄
  for (let i = 0; i < 8; i++) {
    for (const rz of [3.6, 5.2]) {
      const st = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.9, 0.45), lambert(C.stoneDark));
      st.position.set(1.5 + i * 2.2, 0.45, rz);
      solid.add(st);
    }
  }

  // ---- 경회루 + 연못 ----
  const pond = new THREE.Mesh(new THREE.PlaneGeometry(30, 14).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ color: C.water }));
  pond.position.set(40, 0.03, -12);
  scene.add(pond);
  solid.add(building({ x: 40, z: -12, w: 15, d: 9, h: 4.2, rotY: Math.PI, plaque: '慶會樓', tiers: 2, platform: 1.4 }));
  for (let i = 0; i < 9; i++) obstacles.push({ x: 28 + i * 3, z: -5.7, r: 1.4 });

  // ---- 식당 골목 (궁 밖, x 56~80) ----
  solid.add(alley());

  // ---- 소나무 ----
  const tr = lambert(0x5a4030);
  const lf = lambert(0x3f6f45);
  const lf2 = lambert(0x4d8250);
  for (const [tx, tz] of [[-52, -7], [-52, 7], [-18, -7.5], [-15, 7.8], [18, -7.6], [26, 8], [52, 7.8], [-62, 8], [-62, -8], [4, -8]] as const) {
    const t = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.24, 2.2, 6), tr);
    t.position.set(tx, 1.1, tz);
    solid.add(t);
    for (let k = 0; k < 3; k++) {
      const c = new THREE.Mesh(new THREE.ConeGeometry(1.7 - k * 0.38, 1.4, 7), k % 2 ? lf2 : lf);
      c.position.set(tx, 2.4 + k * 0.95, tz);
      solid.add(c);
    }
  }

  // 은행나무(노랑)·벚나무(분홍) + 담 밑 꽃밭·덤불 (색을 더해 밝게)
  for (const [tx, tz, col] of [[-48, -7.5, 0xf2c744], [-36, 7.8, 0xf6a8c4], [-8, -7.8, 0xf2c744], [32, 7.8, 0xf6a8c4], [58, -7.8, 0xf2c744], [-60, 7.8, 0xf6a8c4]] as const) {
    const t = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.26, 2.4, 6), tr);
    t.position.set(tx, 1.2, tz);
    const crown = new THREE.Mesh(new THREE.IcosahedronGeometry(1.7, 1), lambert(col));
    crown.position.set(tx, 3.4, tz);
    solid.add(t, crown);
  }
  const bushMat = lambert(0x5fae52);
  const flowerCols = [0xf48fb1, 0xffd54f, 0xffffff, 0xff8a65];
  for (let x = -62; x <= 76; x += 4.6) {
    for (const sz of [-1, 1]) {
      const bush = new THREE.Mesh(new THREE.IcosahedronGeometry(0.62, 0), bushMat);
      bush.position.set(x, 0.4, sz * 8.95);
      bush.scale.set(1.5, 0.8, 1);
      solid.add(bush);
      const fl = new THREE.Mesh(new THREE.SphereGeometry(0.16, 6, 4), lambert(flowerCols[(Math.round(x / 4.6) + (sz > 0 ? 1 : 0)) % 4]));
      fl.position.set(x + 0.5, 0.78, sz * 8.55);
      solid.add(fl);
    }
  }

  // ---- 북악산 느낌의 먼 산 ----
  for (const [mx, mz, r, h, col] of [[120, -22, 38, 30, 0x7e8f7d], [128, 18, 44, 36, 0x74867a], [108, 44, 34, 22, 0x879886], [110, -52, 36, 24, 0x879886]] as const) {
    const m = new THREE.Mesh(new THREE.ConeGeometry(r, h, 6), lambert(col));
    m.position.set(mx, h / 2 - 1, mz);
    solid.add(m);
  }

  // 지점마다 스캔 안내 팻말 (가까이 가면 [Scan]): 길 쪽(-x)에서 읽힌다
  for (const sp of GBG_SPOTS) {
    const sx = sp.id === 'hall' ? 11.4 : sp.at!.x;
    const sz = sp.id === 'gate' ? 3.4 : sp.id === 'hall' ? 7.0 : sp.at!.z + (sp.at!.z >= 0 ? -1.8 : 1.8);
    for (const dz of [-0.75, 0.75]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.1, 2.1, 0.1), lambert(C.wood));
      post.position.set(sx, 1.05, sz + dz);
      solid.add(post);
    }
    const board = new THREE.Mesh(new THREE.PlaneGeometry(1.9, 1.2), new THREE.MeshBasicMaterial({ map: scanSignTex(sp.ko, sp.label) }));
    board.position.set(sx - 0.07, 1.75, sz);
    board.rotation.y = -Math.PI / 2;
    scene.add(board);
    const back = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.3, 2.0), lambert(0x2b2118));
    back.position.set(sx, 1.75, sz);
    solid.add(back);
    obstacles.push({ x: sx, z: sz, r: 0.5 });
  }

  scene.add(mergeStatic(solid));
  // 한복 입은 가만히 선 관람객 (사진 찍는 사람들): 홍대와 같은 캐릭터 몸에 한복 치마·저고리
  for (const [hx, hz, hv, c1, c2] of [
    [-50, 3.5, 'sara', 0xf2a1b8, 0xfff2f6],
    [-49, 4.6, 'minho', 0x7fb0e6, 0xf5f0e0],
    [14, -4.6, 'sara', 0xa8d8a0, 0xfff7c4],
    [44, 4.5, 'sara', 0xd9b3f2, 0xffffff],
  ] as [number, number, FigureVariant, number, number][]) {
    scene.add(hanbokVisitor(hx, hz, hv, c1, c2, hx < 0 ? 0 : Math.PI));
  }
  // 한복 입은 관람객들 (분홍·하늘·노랑·연두 …)
  const visitors = createPedestrians({
    count: 12,
    lanes: [-1.6, -0.6, 0.6, 1.6],
    minX: -64,
    maxX: 76,
    outfit: [0xf2a1b8, 0x8ecae6, 0xf6d365, 0xa8d8a0, 0xd9b3f2, 0xffffff, 0xf48c6b],
  });
  scene.add(visitors.group);
  const markers = createSpotMarkers(GBG_SPOTS);
  scene.add(markers.group);

  return {
    scene,
    spots: GBG_SPOTS,
    obstacles,
    markers,
    update(dt, time, visited) {
      markers.update(time, visited);
      visitors.update(dt, time);
    },
  };
}

// ---------------- 부품 ----------------

interface BuildingOpts {
  x: number;
  z: number;
  w: number;
  d: number;
  h: number;
  rotY: number;
  plaque: string;
  tiers: 1 | 2;
  platform?: number;
}

/** 기단 + 붉은 기둥 + 단청 띠 + 지붕 (+ 2층 지붕). 로컬 -z 가 앞면 */
function building(o: BuildingOpts): THREE.Group {
  const g = new THREE.Group();
  g.position.set(o.x, 0, o.z);
  g.rotation.y = o.rotY;
  const platH = (o.platform ?? 0.6) * 0.6;
  // 기단
  const steps = o.platform ? 2 : 1;
  for (let s = 0; s < steps; s++) {
    const inflate = 1.6 + (steps - s - 1) * 1.8;
    const p = new THREE.Mesh(new THREE.BoxGeometry(o.w + inflate * 2, platH, o.d + inflate * 2), lambert(s ? C.stone : C.stoneDark));
    p.position.y = platH / 2 + s * platH;
    g.add(p);
  }
  const y0 = steps * platH;
  // 몸체
  const body = new THREE.Mesh(new THREE.BoxGeometry(o.w - 0.3, o.h, o.d - 0.3), lambert(C.wood));
  body.position.y = y0 + o.h / 2;
  g.add(body);
  // 기둥 (앞뒤 줄)
  const n = Math.max(3, Math.round(o.w / 2.4));
  for (const side of [-1, 1]) {
    for (let i = 0; i < n; i++) {
      const px = -o.w / 2 + 0.3 + (i * (o.w - 0.6)) / (n - 1);
      const c = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.22, o.h, 8), lambert(C.red));
      c.position.set(px, y0 + o.h / 2, side * (o.d / 2 - 0.1));
      g.add(c);
    }
  }
  // 문 (앞면 가운데 3칸)
  const door = new THREE.Mesh(new THREE.BoxGeometry(o.w * 0.45, o.h * 0.75, 0.2), doorMat());
  door.position.set(0, y0 + o.h * 0.4, -(o.d / 2 + 0.05));
  g.add(door);
  // 단청 띠
  const band = new THREE.Mesh(new THREE.BoxGeometry(o.w + 0.4, 0.55, o.d + 0.4), bandMat());
  band.position.y = y0 + o.h + 0.28;
  g.add(band);
  // 지붕
  const r1 = new THREE.Mesh(hipRoof(o.w + 0.4, o.d + 0.4, 1.6, o.tiers === 2 ? 1.6 : 2.4, 0.5, 0.6), roofMat());
  r1.position.y = y0 + o.h + 0.55;
  g.add(r1);
  if (o.tiers === 2) {
    const r2 = new THREE.Mesh(hipRoof(o.w - 3, o.d - 3, 1.4, 2.4, 0.5, 0.7), roofMat());
    r2.position.y = y0 + o.h + 0.55 + 2.0;
    g.add(r2);
    const ridge = new THREE.Mesh(new THREE.BoxGeometry(o.w * 0.4, 0.2, 0.3), lambert(C.roofCap));
    ridge.position.y = y0 + o.h + 0.55 + 2.0 + 2.4;
    g.add(ridge);
  }
  // 현판 (글자 평면, 앞면 -z)
  const plaque = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 0.9), new THREE.MeshBasicMaterial({ map: plaqueTex(o.plaque) }));
  plaque.position.set(0, y0 + o.h + 0.28, -(o.d / 2 + 0.25));
  plaque.rotation.y = Math.PI;
  g.add(plaque);
  return g;
}

/** 광화문: 돌 기단 3칸 + 위 누각. 로컬 -z 가 앞(길 쪽), 가운데 통로 폭 5 */
function gate(x: number, z: number): THREE.Group {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  g.rotation.y = Math.PI / 2; // 로컬 -z → 월드 -x
  const stone = lambert(C.stone);
  for (const sx of [-1, 1]) {
    const b = new THREE.Mesh(new THREE.BoxGeometry(8.5, 4.5, 6), stone);
    b.position.set(sx * 6.75, 2.25, 0);
    g.add(b);
    // 바깥 성곽
    const w = new THREE.Mesh(new THREE.BoxGeometry(10, 3, 1.2), lambert(C.stoneDark));
    w.position.set(sx * 15.5, 1.5, 0);
    g.add(w);
  }
  const lintel = new THREE.Mesh(new THREE.BoxGeometry(5.2, 1, 6), stone);
  lintel.position.set(0, 4, 0);
  g.add(lintel);
  // 통로 어둠 (앞뒤 판)
  for (const sz of [-3.02, 3.02]) {
    const dark = new THREE.Mesh(new THREE.PlaneGeometry(5, 3.5), new THREE.MeshBasicMaterial({ color: 0x1b1a1c, side: THREE.DoubleSide }));
    dark.position.set(0, 1.75, sz);
    g.add(dark);
  }
  const up = building({ x: 0, z: 0, w: 15, d: 7, h: 3.4, rotY: 0, plaque: '光化門', tiers: 2 });
  up.position.y = 4.5;
  g.add(up);
  return g;
}

function wall(x0: number, x1: number, z: number): THREE.Group {
  const g = new THREE.Group();
  const len = x1 - x0;
  const base = new THREE.Mesh(new THREE.BoxGeometry(len, 1.8, 1), lambert(C.stone));
  base.position.set((x0 + x1) / 2, 0.9, z);
  const upper = new THREE.Mesh(new THREE.BoxGeometry(len, 1.1, 0.8), lambert(0xb5ad9d));
  upper.position.set((x0 + x1) / 2, 2.35, z);
  const cap = new THREE.Mesh(new THREE.BoxGeometry(len + 0.2, 0.5, 1.5), lambert(C.roof));
  cap.position.set((x0 + x1) / 2, 3.1, z);
  g.add(base, upper, cap);
  return g;
}

/** 수문장: 캐릭터 몸 + 긴 붉은/푸른 겉옷 + 검은 갓 + 창 */
function guard(x: number, z: number, color: number): THREE.Group {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  g.rotation.y = -Math.PI / 2; // 길(-x) 쪽을 봄
  const fig = createFigure('minho');
  g.add(fig.root);
  const robe = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.5, 0.95, 10), lambert(color));
  robe.position.y = 0.62;
  const sash = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.1, 10), lambert(0x1c1c20));
  sash.position.y = 1.0;
  const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.03, 12), lambert(0x1c1c20));
  brim.position.y = 1.86;
  const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.17, 0.22, 10), lambert(0x1c1c20));
  crown.position.y = 1.97;
  const spear = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 2.5, 5), lambert(0x7a5a3a));
  spear.position.set(0.42, 1.25, 0.1);
  const tip = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.25, 5), lambert(0xc9ccd2));
  tip.position.set(0.42, 2.6, 0.1);
  g.add(robe, sash, brim, crown, spear, tip);
  return g;
}

/** 한복 관람객: 몸 위에 치마(통 모양 원뿔)와 저고리 색 */
function hanbokVisitor(x: number, z: number, variant: FigureVariant, skirt: number, top: number, ry: number): THREE.Group {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  g.rotation.y = ry;
  const fig = createFigure(variant);
  g.add(fig.root);
  const sk = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.52, 0.95, 10), lambert(skirt));
  sk.position.y = 0.58;
  const jk = new THREE.Mesh(new THREE.CylinderGeometry(0.27, 0.3, 0.42, 10), lambert(top));
  jk.position.y = 1.2;
  const ribbon = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.34, 0.03), lambert(skirt));
  ribbon.position.set(0, 1.15, 0.28);
  g.add(sk, jk, ribbon);
  return g;
}

/** 궁 밖 식당 골목: 양옆 가게 앞면 + 간판 (일반 명사만) */
function alley(): THREE.Group {
  const g = new THREE.Group();
  const names: [string, string][] = [['한식당', '#d8473a'], ['비빔밥', '#e0a31f'], ['전통찻집', '#3d8f7d'], ['냉면', '#2f6fc4']];
  for (const side of [-1, 1]) {
    for (let i = 0; i < 4; i++) {
      const x = 59 + i * 5.2;
      const b = new THREE.Mesh(new THREE.BoxGeometry(5, 4.4, 5), lambert(side > 0 ? 0xd6c8b0 : 0xcfc2ad));
      b.position.set(x, 2.2, side * 12.2);
      g.add(b);
      const roof = new THREE.Mesh(new THREE.BoxGeometry(5.4, 0.4, 5.4), lambert(C.roof));
      roof.position.set(x, 4.6, side * 12.2);
      g.add(roof);
      const [nm, col] = names[(i + (side > 0 ? 0 : 2)) % 4];
      const sign = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 0.9), new THREE.MeshBasicMaterial({ map: shopSign(nm, col) }));
      sign.position.set(x, 3.5, side * 9.68);
      sign.rotation.y = side > 0 ? Math.PI : 0;
      g.add(sign);
      const win = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 1.7), new THREE.MeshBasicMaterial({ color: 0xffe3a8 }));
      win.position.set(x, 1.6, side * 9.69);
      win.rotation.y = side > 0 ? Math.PI : 0;
      g.add(win);
    }
  }
  return g;
}

// ---------------- 텍스처 ----------------

function canvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return [c, c.getContext('2d')!];
}

function toTex(c: HTMLCanvasElement): THREE.CanvasTexture {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

function groundTex(w: number, h: number, base: number): THREE.CanvasTexture {
  const [c, g] = canvas(64, 64);
  const col = new THREE.Color(base);
  g.fillStyle = `#${col.getHexString()}`;
  g.fillRect(0, 0, 64, 64);
  g.strokeStyle = 'rgba(0,0,0,0.12)';
  g.lineWidth = 2;
  g.strokeRect(1, 1, 62, 62);
  g.beginPath();
  g.moveTo(0, 32);
  g.lineTo(64, 32);
  g.moveTo(32, 0);
  g.lineTo(32, 64);
  g.stroke();
  const t = toTex(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(w / 3, h / 3);
  return t;
}

function skyTex(): THREE.CanvasTexture {
  const [c, g] = canvas(8, 256);
  const grad = g.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0, '#6aa5df');
  grad.addColorStop(0.6, '#bcd8f0');
  grad.addColorStop(1, '#e9f1f7');
  g.fillStyle = grad;
  g.fillRect(0, 0, 8, 256);
  return toTex(c);
}

/** 스캔 안내 팻말: 한글 이름 + 영어 이름 + 'SCAN WITH KOIN' 띠 */
function scanSignTex(ko: string, en: string): THREE.CanvasTexture {
  const [c, g] = canvas(512, 320);
  g.fillStyle = '#1f3d34';
  g.fillRect(0, 0, 512, 320);
  g.strokeStyle = '#d9b44a';
  g.lineWidth = 8;
  g.strokeRect(8, 8, 496, 304);
  g.fillStyle = '#f2d98a';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.font = `bold 96px ${KO_FONT}`;
  g.fillText(ko, 256, 100, 460);
  g.fillStyle = '#ffffff';
  g.font = `bold 38px Arial, sans-serif`;
  g.fillText(en, 256, 190, 460);
  g.fillStyle = '#ff6b6b';
  g.fillRect(70, 230, 372, 60);
  g.fillStyle = '#ffffff';
  g.font = `bold 32px Arial, sans-serif`;
  g.fillText('SCAN WITH KOIN', 256, 262);
  return toTex(c);
}

function plaqueTex(text: string): THREE.CanvasTexture {
  const [c, g] = canvas(256, 96);
  g.fillStyle = '#1f3d34';
  g.fillRect(0, 0, 256, 96);
  g.strokeStyle = '#d9b44a';
  g.lineWidth = 5;
  g.strokeRect(5, 5, 246, 86);
  g.fillStyle = '#f2d98a';
  g.font = `bold 58px ${KO_FONT}`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(text, 128, 50);
  return toTex(c);
}

function shopSign(text: string, bg: string): THREE.CanvasTexture {
  const [c, g] = canvas(256, 70);
  g.fillStyle = bg;
  g.fillRect(0, 0, 256, 70);
  g.fillStyle = '#fff';
  g.font = `bold 44px ${KO_FONT}`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(text, 128, 38);
  return toTex(c);
}

/** 기와: 가로 줄(암키와 골) + 세로 이음 */
function roofTex(): THREE.CanvasTexture {
  const [c, g] = canvas(64, 64);
  g.fillStyle = '#4a4e57';
  g.fillRect(0, 0, 64, 64);
  g.fillStyle = '#383c44';
  for (let x = 0; x < 64; x += 8) g.fillRect(x, 0, 3, 64);
  g.fillStyle = '#5b606b';
  for (let x = 4; x < 64; x += 8) g.fillRect(x, 0, 1, 64);
  g.fillStyle = 'rgba(0,0,0,0.25)';
  for (let y = 0; y < 64; y += 16) g.fillRect(0, y, 64, 2);
  const t = toTex(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

/** 문살 격자 문 */
function latticeTex(): THREE.CanvasTexture {
  const [c, g] = canvas(64, 64);
  g.fillStyle = '#e9dcc0';
  g.fillRect(0, 0, 64, 64);
  g.strokeStyle = '#7a3b28';
  g.lineWidth = 3;
  for (let i = 0; i <= 64; i += 16) {
    g.beginPath();
    g.moveTo(i, 0);
    g.lineTo(i, 64);
    g.moveTo(0, i);
    g.lineTo(64, i);
    g.stroke();
  }
  g.strokeRect(1, 1, 62, 62);
  return toTex(c);
}

/** 단청 띠: 청록 바탕에 붉은·흰 마름모 */
function dancheongTex(): THREE.CanvasTexture {
  const [c, g] = canvas(64, 32);
  g.fillStyle = '#2f7f6d';
  g.fillRect(0, 0, 64, 32);
  g.fillStyle = '#c0392b';
  for (let x = 0; x < 64; x += 16) {
    g.beginPath();
    g.moveTo(x + 8, 4);
    g.lineTo(x + 14, 16);
    g.lineTo(x + 8, 28);
    g.lineTo(x + 2, 16);
    g.closePath();
    g.fill();
  }
  g.fillStyle = '#f2e7c9';
  for (let x = 0; x < 64; x += 16) g.fillRect(x + 7, 14, 3, 4);
  g.fillStyle = '#d9b44a';
  g.fillRect(0, 0, 64, 3);
  g.fillRect(0, 29, 64, 3);
  const t = toTex(c);
  t.wrapS = THREE.RepeatWrapping;
  t.repeat.set(3, 1);
  return t;
}
