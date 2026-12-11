import * as THREE from 'three';
import { bakeColorsLocal } from '../world/mergeStatic';

/**
 * 캐릭터 몸 + 홍대 스트릿 패션 (임시 도형): 오버사이즈 후디, 와이드 팬츠, 스니커즈, 버킷햇, 크로스백.
 * 거리 캐릭터(player.ts)와 사진 부스 캐릭터(avatar.ts)가 같이 쓴다. +z 를 바라보게 만든다.
 * GLB 로 바꿀 때 이 파일만 교체하면 둘 다 바뀐다.
 */
export const OUTFIT_COLORS = {
  hoodie: 0xff6b6b, // KOIN 코랄 (지도·사진에서 내 캐릭터 구분용)
  hoodieDark: 0xe05555,
  pants: 0x2f3142,
  sneaker: 0xf7f7f2,
  sneakerAccent: 0x1b1d2a,
  hat: 0xf1e3c8,
  hatBand: 0x1b1d2a,
  skin: 0xffe3c9,
  bag: 0x1b1d2a,
} as const;

export interface Figure {
  root: THREE.Group;
  head: THREE.Group;
  /** 엉덩이 관절 (rotation.x 로 걷기) */
  legL: THREE.Group;
  legR: THREE.Group;
  shoulderY: number;
  shoulderX: number;
  sleeve: THREE.Material;
  skin: THREE.Material;
}

const mats = (() => {
  let cache: Record<keyof typeof OUTFIT_COLORS, THREE.MeshLambertMaterial> | null = null;
  return () => {
    if (!cache) {
      cache = {} as Record<keyof typeof OUTFIT_COLORS, THREE.MeshLambertMaterial>;
      for (const k of Object.keys(OUTFIT_COLORS) as (keyof typeof OUTFIT_COLORS)[]) {
        cache[k] = new THREE.MeshLambertMaterial({ color: OUTFIT_COLORS[k] });
      }
    }
    return cache;
  };
})();

export function createFigure(): Figure {
  const m = mats();
  const dark = new THREE.MeshLambertMaterial({ color: 0x2b2d42 });
  const white = new THREE.MeshLambertMaterial({ color: 0xffffff });
  const root = new THREE.Group();

  // ---- 다리: 와이드 팬츠 + 스니커즈 ----
  const legGeo = new THREE.CylinderGeometry(0.12, 0.155, 0.62, 10);
  const shoeGeo = new THREE.BoxGeometry(0.17, 0.1, 0.32);
  const soleGeo = new THREE.BoxGeometry(0.18, 0.035, 0.33);
  const stripeGeo = new THREE.BoxGeometry(0.175, 0.03, 0.14);
  const leg = (x: number) => {
    const hip = new THREE.Group();
    hip.position.set(x, 0.72, 0);
    const pants = new THREE.Mesh(legGeo, m.pants);
    pants.position.y = -0.31;
    const shoe = new THREE.Mesh(shoeGeo, m.sneaker);
    shoe.position.set(0, -0.64, 0.05);
    const sole = new THREE.Mesh(soleGeo, white);
    sole.position.set(0, -0.69, 0.05);
    const stripe = new THREE.Mesh(stripeGeo, m.sneakerAccent);
    stripe.position.set(0, -0.62, 0.03);
    hip.add(pants, shoe, sole, stripe);
    root.add(hip);
    return hip;
  };
  const legL = leg(-0.13);
  const legR = leg(0.13);

  // ---- 오버사이즈 후디 ----
  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.34, 0.36, 4, 12), m.hoodie);
  torso.scale.set(1.12, 1, 0.92);
  torso.position.y = 1.08;
  const hem = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.37, 0.07, 14), m.hoodieDark);
  hem.scale.z = 0.92;
  hem.position.y = 0.64;
  const pocket = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.15, 0.05), m.hoodieDark);
  pocket.position.set(0, 0.92, 0.3);
  const hood = new THREE.Mesh(new THREE.SphereGeometry(0.2, 12, 8), m.hoodieDark);
  hood.scale.set(1.25, 0.75, 0.9);
  hood.position.set(0, 1.5, -0.2);
  const stringGeo = new THREE.CylinderGeometry(0.012, 0.012, 0.2, 5);
  const s1 = new THREE.Mesh(stringGeo, white);
  s1.position.set(-0.06, 1.36, 0.3);
  const s2 = s1.clone();
  s2.position.x = 0.06;
  // 크로스백 (끈 + 작은 가방)
  const strap = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.9, 0.02), m.bag);
  strap.rotation.z = 0.72;
  strap.position.set(0.02, 1.1, 0.33);
  const bag = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.15, 0.08), m.bag);
  bag.position.set(0.24, 0.8, 0.3);
  root.add(torso, hem, pocket, hood, s1, s2, strap, bag);

  // ---- 머리 + 버킷햇 ----
  const head = new THREE.Group();
  head.position.y = 1.8;
  const face = new THREE.Mesh(new THREE.SphereGeometry(0.25, 16, 12), m.skin);
  const eyeGeo = new THREE.SphereGeometry(0.033, 8, 6);
  const eyeL = new THREE.Mesh(eyeGeo, dark);
  eyeL.position.set(-0.085, -0.01, 0.228);
  const eyeR = eyeL.clone();
  eyeR.position.x = 0.085;
  const smile = new THREE.Mesh(new THREE.TorusGeometry(0.055, 0.012, 4, 12, Math.PI), dark);
  smile.rotation.z = Math.PI;
  smile.position.set(0, -0.09, 0.235);
  const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.255, 0.18, 16), m.hat);
  crown.position.y = 0.16;
  const band = new THREE.Mesh(new THREE.CylinderGeometry(0.257, 0.26, 0.04, 16), m.hatBand);
  band.position.y = 0.09;
  const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.33, 0.38, 0.03, 18), m.hat);
  brim.position.y = 0.06;
  brim.rotation.x = 0.08; // 살짝 앞으로 눌러 쓴 느낌
  head.add(face, eyeL, eyeR, smile, crown, band, brim);
  root.add(head);

  // 부위별로 메쉬 하나로 (관절은 그대로): 다리 2 + 머리 1 + 몸통 1
  for (const g of [legL, legR, head, root]) bakeColorsLocal(g);

  return { root, head, legL, legR, shoulderY: 1.42, shoulderX: 0.4, sleeve: m.hoodie, skin: m.skin };
}

/** 어깨에 매다는 간단한 팔 (어깨·팔꿈치 관절). 거리 캐릭터는 어깨만 흔든다 */
export function createArm(fig: Figure, side: 1 | -1, upper = 0.32, fore = 0.3) {
  const shoulder = new THREE.Group();
  const elbow = new THREE.Group();
  const hand = new THREE.Group();
  const geo = new THREE.CapsuleGeometry(0.1, upper - 0.1, 3, 8); // 오버사이즈 소매라 굵게
  const up = new THREE.Mesh(geo, fig.sleeve);
  up.position.y = -upper / 2;
  elbow.position.y = -upper;
  const fo = new THREE.Mesh(geo, fig.sleeve);
  fo.position.y = -fore / 2;
  hand.position.y = -fore - 0.05;
  hand.add(new THREE.Mesh(new THREE.SphereGeometry(0.08, 10, 8), fig.skin));
  elbow.add(fo, hand);
  shoulder.add(up, elbow);
  shoulder.position.set(side * fig.shoulderX, fig.shoulderY, 0);
  fig.root.add(shoulder);
  return { shoulder, elbow, hand };
}
