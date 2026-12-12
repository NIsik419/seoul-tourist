import * as THREE from 'three';
import { bakeColorsLocal } from '../world/mergeStatic';

/**
 * 캐릭터 몸 (reference/캐릭터디자인.png 를 따라 만든 저폴리 도형).
 *  - alex  : 주인공. 갈색 머리, 크림 티셔츠, 롤업 청바지, 갈색 캔버스 스니커즈, 올리브 그레이 백팩
 *  - sara  : 여행자 A. 포니테일, 피치 카디건, 연청 청바지, 흰 스니커즈, 갈색 크로스백
 *  - minho : 여행자 B. 네이비 볼캡(뒤로), 올리브 블루종, 검정 카고팬츠, 하이탑, 슬링백
 * 거리 캐릭터(player.ts)와 사진 부스(avatar.ts)·NPC 가 같이 쓴다. +z 를 바라보게 만든다.
 * 실제 사람·브랜드 얼굴/로고 없음. GLB 로 바꿀 때 이 파일만 교체하면 된다.
 */
export type FigureVariant = 'alex' | 'sara' | 'minho';

export interface Figure {
  root: THREE.Group;
  head: THREE.Group;
  /** 엉덩이 관절 (rotation.x 로 걷기) */
  legL: THREE.Group;
  legR: THREE.Group;
  shoulderY: number;
  shoulderX: number;
  /** 윗팔 재질 (반팔이면 티셔츠 색) */
  sleeve: THREE.Material;
  /** 아랫팔 재질 (반팔이면 살색, 긴팔이면 소매 색) */
  forearm: THREE.Material;
  skin: THREE.Material;
}

const SKIN = 0xf6d2b4;
const BLUSH = 0xf0a58f;

interface Look {
  top: number;
  topDark: number;
  longSleeve: boolean;
  pants: number;
  cuff: number;
  shoe: number;
  shoeToe: number;
  sole: number;
  hair: number;
  eye: number;
}

const LOOKS: Record<FigureVariant, Look> = {
  alex: { top: 0xf1e8d0, topDark: 0xdcd2b8, longSleeve: false, pants: 0x2f4a73, cuff: 0x6f8fb6, shoe: 0x7a5a3e, shoeToe: 0xf4f1ea, sole: 0xf4f1ea, hair: 0x6b4429, eye: 0x4a3322 },
  sara: { top: 0xf0c4ae, topDark: 0xd9a58f, longSleeve: true, pants: 0x6f9ac9, cuff: 0xa9c4e2, shoe: 0xf4f1ea, shoeToe: 0xffffff, sole: 0xe5e2da, hair: 0xb98a5e, eye: 0x5a4030 },
  minho: { top: 0x7b8456, topDark: 0x636b42, longSleeve: true, pants: 0x2a2c31, cuff: 0x3a3d44, shoe: 0x4b5263, shoeToe: 0xf4f1ea, sole: 0xf4f1ea, hair: 0x1c1a1a, eye: 0x2a1f1a },
};

const matCache = new Map<number, THREE.MeshLambertMaterial>();
function mat(color: number): THREE.MeshLambertMaterial {
  let m = matCache.get(color);
  if (!m) {
    m = new THREE.MeshLambertMaterial({ color });
    matCache.set(color, m);
  }
  return m;
}

export function createFigure(variant: FigureVariant = 'alex'): Figure {
  const L = LOOKS[variant];
  const root = new THREE.Group();
  const add = (parent: THREE.Object3D, geo: THREE.BufferGeometry, color: number, x: number, y: number, z: number, sx = 1, sy = 1, sz = 1) => {
    const m = new THREE.Mesh(geo, mat(color));
    m.position.set(x, y, z);
    m.scale.set(sx, sy, sz);
    parent.add(m);
    return m;
  };

  // ---- 다리: 바지 + 접어 올린 단 + 스니커즈 (힙 관절 높이 0.86) ----
  const hiTop = variant === 'minho';
  const legGeo = new THREE.CylinderGeometry(variant === 'minho' ? 0.085 : 0.078, variant === 'minho' ? 0.085 : 0.088, 0.74, 10);
  const cuffGeo = new THREE.CylinderGeometry(0.09, 0.095, 0.07, 10);
  const shoeGeo = new THREE.BoxGeometry(0.115, hiTop ? 0.16 : 0.09, 0.27);
  const toeGeo = new THREE.BoxGeometry(0.118, 0.07, 0.09);
  const soleGeo = new THREE.BoxGeometry(0.125, 0.035, 0.285);
  const leg = (x: number) => {
    const hip = new THREE.Group();
    hip.position.set(x, 0.86, 0);
    add(hip, legGeo, L.pants, 0, -0.37, 0);
    add(hip, cuffGeo, L.cuff, 0, -0.72, 0);
    add(hip, shoeGeo, L.shoe, 0, hiTop ? -0.74 : -0.77, 0.04);
    add(hip, toeGeo, L.shoeToe, 0, -0.78, 0.13);
    add(hip, soleGeo, L.sole, 0, -0.835, 0.04);
    root.add(hip);
    return hip;
  };
  const legL = leg(-0.095);
  const legR = leg(0.095);

  // ---- 상의 ----
  const torso = add(root, new THREE.CapsuleGeometry(0.155, 0.34, 4, 12), L.top, 0, 1.2, 0, 1.42, 1, 0.85);
  void torso;
  add(root, new THREE.CylinderGeometry(0.2, 0.21, 0.07, 14), L.topDark, 0, 0.93, 0, 1, 1, 0.82); // 밑단
  if (variant === 'sara') {
    // 카디건 단추 + 안에 입은 흰 티
    add(root, new THREE.BoxGeometry(0.1, 0.34, 0.02), 0xffffff, 0, 1.22, 0.135);
    for (let i = 0; i < 3; i++) add(root, new THREE.SphereGeometry(0.014, 6, 4), 0x7a5230, 0.045, 1.08 + i * 0.1, 0.15);
  }
  if (variant === 'minho') {
    add(root, new THREE.BoxGeometry(0.12, 0.36, 0.02), 0x1f1f23, 0, 1.2, 0.135); // 안에 입은 검정 티
    add(root, new THREE.CylinderGeometry(0.2, 0.2, 0.07, 14), L.topDark, 0, 0.93, 0, 1, 1, 0.82); // 블루종 밑단 고무
  }
  // 목
  add(root, new THREE.CylinderGeometry(0.045, 0.05, 0.1, 8), SKIN, 0, 1.5, 0);

  // ---- 가방 ----
  if (variant === 'alex') {
    // 올리브 그레이 백팩 + 갈색 밑판·패치, 앞 어깨끈 + 가슴끈
    add(root, new THREE.BoxGeometry(0.3, 0.4, 0.16), 0x6e6a5e, 0, 1.2, -0.18);
    add(root, new THREE.BoxGeometry(0.3, 0.07, 0.165), 0x7b5a3a, 0, 1.03, -0.18);
    add(root, new THREE.BoxGeometry(0.2, 0.15, 0.05), 0x5f5b50, 0, 1.15, -0.275);
    add(root, new THREE.BoxGeometry(0.07, 0.04, 0.01), 0xb7814a, 0, 1.3, -0.27);
    for (const sx of [-0.1, 0.1]) add(root, new THREE.BoxGeometry(0.04, 0.42, 0.04), 0x2a2724, sx, 1.24, 0.1, 1, 1, 1).rotation.z = sx > 0 ? -0.05 : 0.05;
    add(root, new THREE.BoxGeometry(0.2, 0.02, 0.02), 0x2a2724, 0, 1.28, 0.135);
  } else if (variant === 'sara') {
    // 갈색 크로스백: 대각선 끈 + 오른쪽 허리 가방
    add(root, new THREE.BoxGeometry(0.035, 0.62, 0.015), 0x7a5230, 0.01, 1.2, 0.145).rotation.z = 0.55;
    add(root, new THREE.BoxGeometry(0.14, 0.12, 0.06), 0x8a5a34, 0.17, 0.99, 0.1);
  } else {
    // 검정 슬링백: 가슴을 가로지르는 끈 + 앞쪽 가방
    add(root, new THREE.BoxGeometry(0.045, 0.66, 0.015), 0x1b1b1f, 0, 1.2, 0.145).rotation.z = 0.6;
    add(root, new THREE.BoxGeometry(0.2, 0.1, 0.07), 0x1b1b1f, -0.08, 1.02, 0.15);
  }

  // ---- 머리 ----
  const head = new THREE.Group();
  head.position.y = 1.65;
  head.scale.setScalar(1.2);
  add(head, new THREE.SphereGeometry(0.135, 18, 14), SKIN, 0, 0, 0, 1, 1.08, 0.96);
  const eyeGeo = new THREE.SphereGeometry(0.02, 8, 6);
  for (const x of [-0.05, 0.05]) {
    add(head, eyeGeo, L.eye, x, 0, 0.124, 1, 1.3, 0.6);
    add(head, new THREE.SphereGeometry(0.006, 5, 4), 0xffffff, x + 0.007, 0.012, 0.133);
    add(head, new THREE.CylinderGeometry(0.02, 0.02, 0.006, 8), BLUSH, x * 1.35, -0.035, 0.115).rotation.x = Math.PI / 2;
  }
  const smile = new THREE.Mesh(new THREE.TorusGeometry(0.026, 0.006, 4, 10, Math.PI), mat(0x9a5a4a));
  smile.rotation.z = Math.PI;
  smile.position.set(0, -0.05, 0.126);
  head.add(smile);
  for (const x of [-0.133, 0.133]) add(head, new THREE.SphereGeometry(0.026, 8, 6), SKIN, x, -0.005, 0, 0.6, 1, 0.9);

  if (variant === 'alex') {
    // 갈색 짧은 머리: 윗머리 + 삐죽 앞머리 몇 가닥
    add(head, new THREE.SphereGeometry(0.15, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.58), L.hair, 0, 0.012, -0.012, 1.02, 1.02, 1.05);
    const tuft = new THREE.ConeGeometry(0.028, 0.08, 6);
    for (const [x, y, z, rz, rx] of [[-0.07, 0.15, 0.08, 0.5, 0.9], [0.0, 0.165, 0.09, -0.15, 1.0], [0.07, 0.15, 0.07, -0.55, 0.85], [0.1, 0.12, 0.02, -1.0, 0.3], [-0.1, 0.12, 0.03, 1.0, 0.3]] as const) {
      const t = add(head, tuft, L.hair, x, y, z);
      t.rotation.set(rx, 0, rz);
    }
    add(head, new THREE.SphereGeometry(0.06, 8, 6), L.hair, 0, 0.1, 0.1, 1.5, 0.45, 0.5); // 앞머리 라인
  } else if (variant === 'sara') {
    add(head, new THREE.SphereGeometry(0.15, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.62), L.hair, 0, 0.01, -0.012, 1.03, 1.02, 1.07);
    add(head, new THREE.SphereGeometry(0.05, 8, 6), L.hair, -0.12, -0.03, 0.03, 0.55, 2.0, 0.8); // 귀 옆 머리
    add(head, new THREE.SphereGeometry(0.05, 8, 6), L.hair, 0.12, -0.03, 0.03, 0.55, 2.0, 0.8);
    const pony = add(head, new THREE.CapsuleGeometry(0.035, 0.2, 3, 8), L.hair, 0, -0.1, -0.16);
    pony.rotation.x = -0.35;
    add(head, new THREE.SphereGeometry(0.025, 6, 4), 0x8a5a34, 0, 0.02, -0.155); // 머리끈
  } else {
    add(head, new THREE.SphereGeometry(0.145, 14, 8, 0, Math.PI * 2, 0, Math.PI * 0.5), L.hair, 0, 0.0, -0.01, 1.0, 1, 1.02);
    // 네이비 볼캡 (챙이 뒤로)
    add(head, new THREE.SphereGeometry(0.16, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.5), 0x232b4a, 0, 0.045, -0.005, 1.02, 1.02, 1.05);
    const brim = add(head, new THREE.BoxGeometry(0.2, 0.015, 0.12), 0x232b4a, 0, 0.065, -0.2);
    brim.rotation.x = -0.12;
  }

  // 부위별로 메쉬 하나로 (관절은 그대로): 다리 2 + 머리 1 + 몸통 1
  root.add(head);
  for (const g of [legL, legR, head, root]) bakeColorsLocal(g);

  const sleeve = mat(L.top);
  return { root, head, legL, legR, shoulderY: 1.4, shoulderX: 0.29, sleeve, forearm: L.longSleeve ? sleeve : mat(SKIN), skin: mat(SKIN) };
}

/** 어깨에 매다는 간단한 팔 (어깨·팔꿈치 관절). 거리 캐릭터는 어깨만 흔든다 */
export function createArm(fig: Figure, side: 1 | -1, upper = 0.27, fore = 0.26) {
  const shoulder = new THREE.Group();
  const elbow = new THREE.Group();
  const hand = new THREE.Group();
  const up = new THREE.Mesh(new THREE.CapsuleGeometry(0.058, upper - 0.1, 3, 8), fig.sleeve);
  up.position.y = -upper / 2;
  elbow.position.y = -upper;
  const fo = new THREE.Mesh(new THREE.CapsuleGeometry(0.046, fore - 0.08, 3, 8), fig.forearm);
  fo.position.y = -fore / 2;
  hand.position.y = -fore - 0.03;
  hand.add(new THREE.Mesh(new THREE.SphereGeometry(0.05, 10, 8), fig.skin));
  elbow.add(fo, hand);
  shoulder.add(up, elbow);
  shoulder.position.set(side * fig.shoulderX, fig.shoulderY, 0);
  fig.root.add(shoulder);
  return { shoulder, elbow, hand };
}
