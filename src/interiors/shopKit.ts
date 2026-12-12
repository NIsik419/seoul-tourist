import * as THREE from 'three';
import { createArm, createFigure, type FigureVariant } from '../player/outfit';
import { floorTexture, hangSignTexture } from './oliveArt';
import { mergeStatic } from '../world/mergeStatic';
import type { Obstacle } from '../world/stalls';

/**
 * 걸어 다니는 매장(OLIVE TOWN, DASO …)이 같이 쓰는 껍데기: 방(바닥·벽·통유리 창·창밖 거리), 걸이 간판, NPC, 바구니.
 * 좌표: 입구(카메라 쪽) x=0, 안쪽 x=16, 왼쪽 유리벽 z=-6, 오른쪽 벽 z=+6.
 */
export const SHOP = { x1: 16, wallZ: 6, wallH: 4.6 } as const;

export const lambert = (color: number) => new THREE.MeshLambertMaterial({ color });
export const basic = (map: THREE.Texture, extra: THREE.MeshBasicMaterialParameters = {}) => new THREE.MeshBasicMaterial({ map, ...extra });

export interface ShellTheme {
  /** 처마띠·포인트 색 (OLIVE TOWN 초록, DASO 빨강) */
  accent: number;
  /** 창밖 거리 그림 */
  backdrop: THREE.Texture;
  /** 뒷벽 상호 간판 그림 */
  sign: THREE.Texture;
  /** 벽 색 (기본 크림) */
  wall?: number;
  /** 오른쪽 벽 색 (기본 wall) */
  rightWall?: number;
  /** 바닥 재질 (기본: 베이지 타일) */
  floor?: THREE.Material;
}

export function buildShell(scene: THREE.Scene, theme: ShellTheme): void {
  const { x1, wallZ, wallH } = SHOP;
  scene.background = new THREE.Color(0xcfe6f5);
  scene.add(new THREE.HemisphereLight(0xffffff, 0xd9d4c8, 2.4));
  const sun = new THREE.DirectionalLight(0xfff4e0, 1.0);
  sun.position.set(-4, 9, -6);
  scene.add(sun);

  const solid = new THREE.Group();
  const add = (geo: THREE.BufferGeometry, mat: THREE.Material, x: number, y: number, z: number) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    solid.add(m);
    return m;
  };

  // 바닥 (밝은 베이지 타일) + 노란 안내선
  const tiles = floorTexture();
  tiles.repeat.set(15, 6);
  scene.add(new THREE.Mesh(new THREE.PlaneGeometry(30, 12).rotateX(-Math.PI / 2), theme.floor ?? new THREE.MeshLambertMaterial({ map: tiles })));
  const yellow = lambert(0xf2c12e);
  const line = (x: number, z: number, w: number, d: number) => add(new THREE.BoxGeometry(w, 0.012, d), yellow, x, 0.012, z);
  line(8.5, -2.6, 9, 0.12);
  line(8.5, 2.6, 9, 0.12);
  line(12.8, 0, 0.12, 5.3);
  line(3.9, 0, 0.12, 5.3);

  // 오른쪽 벽 / 뒷벽 / 처마띠
  const wallMat = lambert(theme.wall ?? 0xf6f3ec);
  add(new THREE.BoxGeometry(22, wallH, 0.3), lambert(theme.rightWall ?? theme.wall ?? 0xf6f3ec), 5, wallH / 2, wallZ + 0.15);
  add(new THREE.BoxGeometry(0.3, wallH, 12), wallMat, x1 + 0.15, wallH / 2, 0);
  const accent = lambert(theme.accent);
  add(new THREE.BoxGeometry(0.34, 1.0, 12), accent, x1 + 0.12, wallH - 0.5, 0);
  add(new THREE.BoxGeometry(22, 1.0, 0.34), accent, 5, wallH - 0.5, -wallZ);
  // 왼쪽 통유리 벽: 아래 턱 + 창틀 + 반투명 유리
  const frame = lambert(0x3a3f47);
  add(new THREE.BoxGeometry(22, 0.5, 0.3), lambert(0xffffff), 5, 0.25, -wallZ);
  add(new THREE.BoxGeometry(22, 0.1, 0.16), frame, 5, 3.55, -wallZ);
  for (let x = -4; x <= 14; x += 3) add(new THREE.BoxGeometry(0.06, 3.1, 0.1), frame, x, 2.0, -wallZ);
  const glass = new THREE.Mesh(
    new THREE.PlaneGeometry(22, 3.0),
    new THREE.MeshBasicMaterial({ color: 0xd9efff, transparent: true, opacity: 0.12, depthWrite: false }),
  );
  glass.position.set(5, 2.05, -wallZ);
  scene.add(glass);
  // 창밖: 거리 그림 + 인도
  const outside = new THREE.Mesh(new THREE.PlaneGeometry(30, 10), basic(theme.backdrop));
  outside.position.set(5, 4.2, -13);
  scene.add(outside);
  const walk = new THREE.Mesh(new THREE.PlaneGeometry(30, 8).rotateX(-Math.PI / 2), lambert(0xc9c4bd));
  walk.position.set(5, -0.01, -10);
  scene.add(walk);

  // 뒷벽 상호 간판
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(4.6, 0.86), basic(theme.sign));
  sign.position.set(x1 - 0.02, 3.35, 2.4);
  sign.rotation.y = -Math.PI / 2;
  scene.add(sign);
  scene.add(solid);
}

/** 걸이 간판 (흰 판 + 막대 두 개). -x 쪽에서 읽힌다 */
export function hangSign(scene: THREE.Scene, title: string, sub: string | undefined, x: number, z: number): void {
  const g = new THREE.Group();
  const m = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 0.53), basic(hangSignTexture(title, sub), { side: THREE.DoubleSide }));
  m.rotation.y = -Math.PI / 2;
  g.add(m);
  for (const dz of [-0.7, 0.7]) {
    const rod = new THREE.Mesh(new THREE.BoxGeometry(0.02, 1.1, 0.02), lambert(0x555a60));
    rod.position.set(0, 0.8, dz);
    g.add(rod);
  }
  g.position.set(x, 3.6, z);
  g.scale.setScalar(0.85);
  scene.add(g);
}

/** 바구니 더미 (색 지정: OLIVE TOWN 초록, DASO 빨강) */
export function basketStacks(scene: THREE.Scene, spots: [number, number][], color: number, rim: number): void {
  const g = new THREE.Group();
  const bask = lambert(color);
  const rimM = lambert(rim);
  for (const [x, z] of spots) {
    for (let i = 0; i < 6; i++) {
      const b = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.18, 0.36), bask);
      b.position.set(x, 0.12 + i * 0.1, z);
      g.add(b);
      const r = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.03, 0.4), rimM);
      r.position.set(x, 0.2 + i * 0.1, z);
      g.add(r);
    }
  }
  scene.add(mergeStatic(g));
}

export interface Npc {
  obj: THREE.Group;
  phase: number;
  baseY: number;
}

export interface NpcOptions {
  /** 손에 든 바구니 색 (없으면 안 듦) */
  basket?: number;
  apron?: boolean;
  /** 앞치마·조끼 색 */
  apronColor?: number;
}

export function addNpc(scene: THREE.Scene, list: Npc[], variant: FigureVariant, x: number, z: number, ry: number, opt: NpcOptions = {}): void {
  const fig = createFigure(variant);
  const armR = createArm(fig, 1);
  const armL = createArm(fig, -1);
  armR.shoulder.rotation.z = 0.1;
  armL.shoulder.rotation.z = -0.1;
  if (opt.basket !== undefined) {
    armR.shoulder.rotation.x = -0.5;
    armR.elbow.rotation.x = -0.6;
    const b = new THREE.Group();
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.18, 0.26), lambert(opt.basket));
    const handle = new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.015, 4, 10, Math.PI), lambert(0x333333));
    handle.position.y = 0.09;
    b.add(body, handle);
    b.position.set(0.34, 0.62, 0.22);
    fig.root.add(b);
  }
  if (opt.apron) {
    const ap = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.5, 0.05), lambert(opt.apronColor ?? 0x23262b));
    ap.position.set(0, 1.0, 0.145);
    fig.root.add(ap);
  }
  const obj = new THREE.Group();
  obj.add(fig.root);
  obj.position.set(x, 0, z);
  obj.rotation.y = ry;
  scene.add(obj);
  list.push({ obj, phase: x * 1.7 + z, baseY: 0 });
}

export function tickNpcs(list: Npc[], time: number): void {
  for (const n of list) {
    n.obj.position.y = n.baseY + Math.abs(Math.sin(time * 1.6 + n.phase)) * 0.012;
    n.obj.rotation.z = Math.sin(time * 1.1 + n.phase) * 0.015;
  }
}

/** 바라보는 방향 → 회전각 (+z 가 0) */
export const facing = (dx: number, dz: number): number => Math.atan2(dx, dz);

/** 유리벽 앞 조명 거울 화장대 (테스트용 팔레트·립스틱). 두 매장 공통 */
export function buildVanity(scene: THREE.Scene, obstacles: Obstacle[]): void {
  const g = new THREE.Group();
  const white = lambert(0xf4f4f2);
  const counter = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.9, 3.0), white);
  counter.position.set(6.5, 0.45, -4.3);
  g.add(counter);
  const top = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.05, 3.05), lambert(0xd9dcd6));
  top.position.set(6.5, 0.92, -4.3);
  g.add(top);
  const bulb = new THREE.SphereGeometry(0.035, 6, 4);
  const bulbMat = new THREE.MeshBasicMaterial({ color: 0xfffbe6 });
  const frameMat = lambert(0xffffff);
  for (const z of [-4.95, -3.65]) {
    // 조명 거울 (-x 를 봄)
    const fr = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.25, 0.95), frameMat);
    fr.position.set(6.2, 1.6, z);
    g.add(fr);
    const mir = new THREE.Mesh(new THREE.PlaneGeometry(0.78, 1.05), new THREE.MeshBasicMaterial({ color: 0xcfe0ea }));
    mir.position.set(6.155, 1.6, z);
    mir.rotation.y = -Math.PI / 2;
    scene.add(mir);
    for (let i = 0; i < 18; i++) {
      const t = i / 18;
      const perim = t * 4;
      const side = Math.floor(perim);
      const u = perim - side;
      const dz = side === 0 ? -0.46 + u * 0.92 : side === 1 ? 0.46 : side === 2 ? 0.46 - u * 0.92 : -0.46;
      const dy = side === 0 ? -0.6 : side === 1 ? -0.6 + u * 1.2 : side === 2 ? 0.6 : 0.6 - u * 1.2;
      const b = new THREE.Mesh(bulb, bulbMat);
      b.position.set(6.14, 1.6 + dy, z + dz);
      g.add(b);
    }
    // 화장대 위 팔레트·립스틱
    const pal = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.03, 0.4), lambert(0x2a2a2f));
    pal.position.set(6.6, 0.96, z - 0.1);
    g.add(pal);
    for (let i = 0; i < 3; i++) {
      const lip = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.11, 6), lambert([0xe84a6f, 0xff7b6b, 0xc2185b][i]));
      lip.position.set(6.8, 1.0, z + 0.2 + i * 0.07);
      g.add(lip);
    }
  }
  scene.add(mergeStatic(g));
  for (const z of [-5.4, -4.4, -3.4]) obstacles.push({ x: 6.5, z, r: 0.62 });
}
