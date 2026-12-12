import * as THREE from 'three';
import { createArm, createFigure, type FigureVariant } from '../player/outfit';
import type { HotbarItem } from '../ui/hotbar';
import type { MapSpec } from '../ui/shopHud';
import { mergeStatic } from '../world/mergeStatic';
import type { Obstacle } from '../world/stalls';
import type { Spot } from '../world/spots';
import { swapInGlb } from './glbSlot';
import {
  brandSignTexture,
  floorTexture,
  hangSignTexture,
  itemLabelTexture,
  maskHeaderTexture,
  maskPacketTexture,
  maskWallTexture,
  rankingDividerTexture,
  standeeTexture,
  streetBackdropTexture,
} from './oliveArt';
import { OLIVE_ITEMS, TAX_REFUND, won, type ShopItem } from './oliveData';
import { WalkShop, type Interactable } from './walkShop';

/**
 * OLIVE TOWN (가상 K-뷰티 매장) 내부. 걸어 다니며 핵심 아이템 3개를 [E] 로 스캔한다.
 * 좌표: 입구(카메라 쪽)가 x=0, 안쪽이 +x. 왼쪽(-z)은 통유리 창, 오른쪽(+z)은 마스크팩 벽, 안쪽 끝(x=16)은 계산대.
 * 모든 상호·그림은 가상. 핵심 아이템은 따로 그룹으로 분리돼 있어 GLB(public/models/olive-*.glb)로 바꿔 끼울 수 있다.
 */
const X1 = 16;
const WALL_Z = 6;
const WALL_H = 4.6;
const GREEN = 0x6dc24b;

const lambert = (color: number) => new THREE.MeshLambertMaterial({ color });
const basic = (map: THREE.Texture, extra: THREE.MeshBasicMaterialParameters = {}) => new THREE.MeshBasicMaterial({ map, ...extra });

export interface OliveHooks {
  /** 아이템을 처음 담았을 때 (거리 HUD 핫바와 이어 붙이려고) */
  onCollect(item: HotbarItem): void;
  /** 지금까지 담은 것 (들어올 때 핫바 표시) */
  inventory(): HotbarItem[];
}

interface Npc {
  obj: THREE.Group;
  phase: number;
  baseY: number;
}

export class OliveTown extends WalkShop {
  private readonly collected = new Set<string>();
  private paid = false;
  private readonly npcs: Npc[] = [];
  private firstHint = true;

  constructor(canvas: HTMLCanvasElement, spot: Spot, private readonly hooks: OliveHooks) {
    const scene = new THREE.Scene();
    const obstacles: Obstacle[] = [];
    const map: MapSpec = {
      x0: 0,
      x1: X1,
      z0: -WALL_Z,
      z1: WALL_Z,
      name: 'OLIVE TOWN - Hongdae',
      ko: '올리브타운 홍대점',
      rects: [
        { x0: 0, x1: X1, z0: -WALL_Z, z1: WALL_Z, color: '#efe9dc' },
        { x0: 3, x1: 14, z0: 5.3, z1: WALL_Z, color: '#8fd16a' },
        { x0: 5, x1: 12, z0: -1, z1: 1, color: '#f2b11b' },
        { x0: 6, x1: 7, z0: -5.8, z1: -2.8, color: '#f7a8c4' },
        { x0: 13.6, x1: X1, z0: 0.2, z1: 4.4, color: '#9aa0a6' },
        { x0: 0, x1: X1, z0: -WALL_Z, z1: -5.7, color: '#9fd3f2' },
      ],
    };
    super({
      title: spot.label,
      subtitle: "Can't read the labels? Scan them with KOIN",
      canvas,
      scene,
      bounds: { minX: 0.6, maxX: 13.2, maxAbsZ: 5.0 },
      start: new THREE.Vector3(1.4, 0, -0.4),
      obstacles,
      rig: { distance: 5.6, height: 5.8, lookAhead: 2.4, lookHeight: 0.8, zFollow: 0.9, side: -2.0, minZ: -4.6, maxZ: 5.6, followSharpness: 5 },
      map,
    });
    this.buildRoom(scene);
    this.buildMaskWall(scene);
    this.buildIsland(scene, obstacles);
    this.buildVanity(scene, obstacles);
    this.buildCheckout(scene, obstacles);
    this.buildProps(scene, obstacles);
    this.buildItems(scene);
    this.buildNpcs(scene, obstacles);
  }

  // ---------- Experience 훅 ----------

  protected refreshHud(): void {
    const hud = this.hud;
    if (!hud) return;
    const n = this.collected.size;
    const total = OLIVE_ITEMS.length;
    let text = `Scan Korean skincare items (${n}/${total})`;
    if (n === total && !this.paid) text = 'Pay at the counter & get your tax refund';
    if (this.paid) text = 'Quest complete!';
    hud.setQuest('K-Beauty Quest', text, this.paid);
    hud.setHotbar(this.hooks.inventory());
    if (this.firstHint) {
      this.firstHint = false;
      hud.toast('Everything is in Korean! Walk to a glowing item and scan it.', 3600);
    }
  }

  protected onUse(it: Interactable): void {
    const item = OLIVE_ITEMS.find((i) => i.id === it.id);
    if (item) {
      this.scan(it, () => {
        this.card?.showItem(item, 'product');
        if (!this.collected.has(item.id)) {
          this.collected.add(item.id);
          this.hooks.onCollect({ icon: item.icon, label: shortName(item) });
          this.hud?.toast(`+1 ${item.en}`);
          it.verb = 'Scan Again';
        }
        this.refreshHud();
      });
      return;
    }
    if (it.id === 'checkout') {
      if (this.collected.size < OLIVE_ITEMS.length) {
        this.hud?.toast(`Scan all ${OLIVE_ITEMS.length} items first (${this.collected.size}/${OLIVE_ITEMS.length})`);
        return;
      }
      this.lock();
      this.card?.showInfo(TAX_REFUND.title, TAX_REFUND.ko, TAX_REFUND.lines, 'receipt');
      this.paid = true;
      this.refreshHud();
    }
  }

  protected tick(_dt: number, time: number): void {
    for (const n of this.npcs) {
      n.obj.position.y = n.baseY + Math.abs(Math.sin(time * 1.6 + n.phase)) * 0.012;
      n.obj.rotation.z = Math.sin(time * 1.1 + n.phase) * 0.015;
    }
  }

  // ---------- 방 ----------

  private buildRoom(scene: THREE.Scene): void {
    scene.background = new THREE.Color(0xcfe6f5);
    scene.add(new THREE.HemisphereLight(0xffffff, 0xd9d4c8, 2.4));
    const sun = new THREE.DirectionalLight(0xfff4e0, 1.0);
    sun.position.set(-4, 9, -6);
    scene.add(sun);

    const solid = new THREE.Group();
    const add = (geo: THREE.BufferGeometry, mat: THREE.Material, x: number, y: number, z: number, ry = 0) => {
      const m = new THREE.Mesh(geo, mat);
      m.position.set(x, y, z);
      m.rotation.y = ry;
      solid.add(m);
      return m;
    };

    // 바닥 (밝은 베이지 타일) + 노란 안내선
    const tiles = floorTexture();
    tiles.repeat.set(15, 6);
    scene.add(new THREE.Mesh(new THREE.PlaneGeometry(30, 12).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ map: tiles })));
    const yellow = lambert(0xf2c12e);
    const line = (x: number, z: number, w: number, d: number) => add(new THREE.BoxGeometry(w, 0.012, d), yellow, x, 0.012, z);
    line(8.5, -2.6, 9, 0.12);
    line(8.5, 2.6, 9, 0.12);
    line(12.8, 0, 0.12, 5.3);
    line(3.9, 0, 0.12, 5.3);

    // 오른쪽 벽 (마스크팩 쪽) / 뒷벽 (계산대 쪽)
    const wallMat = lambert(0xf6f3ec);
    add(new THREE.BoxGeometry(22, WALL_H, 0.3), wallMat, 5, WALL_H / 2, WALL_Z + 0.15);
    add(new THREE.BoxGeometry(0.3, WALL_H, 12), wallMat, X1 + 0.15, WALL_H / 2, 0);
    // 초록 처마띠: 뒷벽 위, 창문 위
    const green = lambert(GREEN);
    add(new THREE.BoxGeometry(0.34, 1.0, 12), green, X1 + 0.12, WALL_H - 0.5, 0);
    add(new THREE.BoxGeometry(22, 1.0, 0.34), green, 5, WALL_H - 0.5, -WALL_Z);
    // 왼쪽 통유리 벽: 아래 턱 + 창틀 + 반투명 유리
    const frame = lambert(0x3a3f47);
    add(new THREE.BoxGeometry(22, 0.5, 0.3), lambert(0xffffff), 5, 0.25, -WALL_Z);
    add(new THREE.BoxGeometry(22, 0.1, 0.16), frame, 5, 3.55, -WALL_Z);
    for (let x = -4; x <= 14; x += 3) add(new THREE.BoxGeometry(0.06, 3.1, 0.1), frame, x, 2.0, -WALL_Z);
    const glass = new THREE.Mesh(
      new THREE.PlaneGeometry(22, 3.0),
      new THREE.MeshBasicMaterial({ color: 0xd9efff, transparent: true, opacity: 0.12, depthWrite: false }),
    );
    glass.position.set(5, 2.05, -WALL_Z);
    scene.add(glass);
    // 창밖: 거리 그림 + 인도
    const outside = new THREE.Mesh(new THREE.PlaneGeometry(30, 10), basic(streetBackdropTexture()));
    outside.position.set(5, 4.2, -13);
    scene.add(outside);
    const walk = new THREE.Mesh(new THREE.PlaneGeometry(30, 8).rotateX(-Math.PI / 2), lambert(0xc9c4bd));
    walk.position.set(5, -0.01, -10);
    scene.add(walk);

    // 뒷벽 간판 + 계산대 위 안내
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(4.6, 0.86), basic(brandSignTexture()));
    sign.position.set(X1 - 0.02, 3.35, 2.4);
    sign.rotation.y = -Math.PI / 2;
    scene.add(sign);
    scene.add(solid);
  }

  private buildMaskWall(scene: THREE.Scene): void {
    const g = new THREE.Group();
    const wall = new THREE.Mesh(new THREE.PlaneGeometry(11.5, 2.7), basic(maskWallTexture()));
    wall.position.set(8.75, 1.65, WALL_Z - 0.62);
    wall.rotation.y = Math.PI;
    scene.add(wall);
    const cabinet = new THREE.Mesh(new THREE.BoxGeometry(11.5, 0.3, 0.64), lambert(0xf4f4f2));
    cabinet.position.set(8.75, 0.15, WALL_Z - 0.32);
    g.add(cabinet);
    const header = new THREE.Mesh(new THREE.PlaneGeometry(11.5, 1.0), basic(maskHeaderTexture()));
    header.position.set(8.75, 3.5, WALL_Z - 0.62);
    header.rotation.y = Math.PI;
    scene.add(header);
    // 선반에 튀어나온 흰 카드 (-x 쪽에서 읽힘)
    const card = new THREE.PlaneGeometry(1.15, 0.6);
    for (const [x, t, s] of [[4.2, 'MASK PACK', '마스크팩'], [7.2, 'SHEET MASK', '시트마스크'], [10.2, 'MASK PACK', '1+1']] as const) {
      const m = new THREE.Mesh(card, basic(hangSignTexture(t, s), { side: THREE.DoubleSide }));
      m.position.set(x, 2.95, WALL_Z - 1.1);
      m.rotation.y = -Math.PI / 2;
      scene.add(m);
    }
    scene.add(mergeStatic(g));
  }

  private buildIsland(scene: THREE.Scene, obstacles: Obstacle[]): void {
    const g = new THREE.Group();
    const cx = 8.5;
    const white = lambert(0xf4f4f2);
    const box = (w: number, h: number, d: number, mat: THREE.Material, x: number, y: number, z: number) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
      m.position.set(x, y, z);
      g.add(m);
      return m;
    };
    box(7.2, 0.95, 1.8, white, cx, 0.475, 0);
    box(7.2, 0.05, 1.86, lambert(0xd9dcd6), cx, 0.97, 0);
    // 가운데 칸막이 + 랭킹 간판판 (양면)
    box(7.0, 1.5, 0.08, white, cx, 1.75, 0);
    const divTex = rankingDividerTexture();
    for (const s of [-1, 1]) {
      const p = new THREE.Mesh(new THREE.PlaneGeometry(7.0, 1.75), basic(divTex));
      p.position.set(cx, 1.78, s * 0.045);
      p.rotation.y = s === -1 ? Math.PI : 0;
      scene.add(p);
    }
    // 구역별 경사 진열대 + 상품 줄 (양쪽)
    const sections = [
      { x: cx - 2.35, c: 0x59b34a, light: 0xd7f2cd, prod: [0x7ed957, 0xffffff, 0xa5e08a] },
      { x: cx, c: 0xf2b11b, light: 0xfdeab4, prod: [0xffd86b, 0xffa94d, 0xffffff] },
      { x: cx + 2.35, c: 0x4aa3d8, light: 0xcfe9f8, prod: [0x8ecae6, 0xffffff, 0x5aa9e6] },
    ];
    for (const s of [-1, 1]) {
      for (const sec of sections) {
        const tier = box(2.25, 0.06, 0.78, lambert(sec.light), sec.x, 1.12, s * 0.5);
        tier.rotation.x = -s * 0.28;
        box(2.25, 0.2, 0.06, lambert(sec.c), sec.x, 1.02, s * 0.88);
        for (let i = 0; i < 6; i++) {
          const color = sec.prod[i % sec.prod.length];
          const h = 0.2 + (i % 2) * 0.06;
          const b = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.055, h, 8), lambert(color));
          b.position.set(sec.x - 0.85 + i * 0.34, 1.24 + h / 2 - 0.05, s * 0.55);
          g.add(b);
          const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.05, 6), lambert(0x2b2b2b));
          cap.position.set(b.position.x, b.position.y + h / 2 + 0.025, b.position.z);
          g.add(cap);
          const bx = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.2, 0.08), lambert(0xffffff));
          bx.position.set(b.position.x + 0.12, 1.25, s * 0.35);
          g.add(bx);
        }
      }
    }
    // 입구 쪽 끝 진열: 원형 거울 + 작은 칸
    const mirror = new THREE.Mesh(new THREE.CircleGeometry(0.4, 20), new THREE.MeshBasicMaterial({ color: 0xdceaf3 }));
    mirror.position.set(cx - 3.62, 1.55, 0);
    mirror.rotation.y = -Math.PI / 2;
    scene.add(mirror);
    scene.add(mergeStatic(g));
    for (let x = cx - 3.2; x <= cx + 3.3; x += 1.1) obstacles.push({ x, z: 0, r: 0.85 });
  }

  private buildVanity(scene: THREE.Scene, obstacles: Obstacle[]): void {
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

  private buildCheckout(scene: THREE.Scene, obstacles: Obstacle[]): void {
    const g = new THREE.Group();
    const counter = new THREE.Mesh(new THREE.BoxGeometry(1.0, 1.05, 4.2), lambert(0xb8bcc0));
    counter.position.set(14.1, 0.525, 2.3);
    g.add(counter);
    const top = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.06, 4.3), lambert(0xf2f2f0));
    top.position.set(14.1, 1.08, 2.3);
    g.add(top);
    // 계산대 뒤 회색 벽판
    const panel = new THREE.Mesh(new THREE.BoxGeometry(0.1, 2.6, 4.6), lambert(0xc9cdd0));
    panel.position.set(X1 - 0.05, 1.3, 2.3);
    g.add(panel);
    for (const z of [1.1, 3.5]) {
      const pos = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.3, 0.42), lambert(0x2b2d33));
      pos.position.set(14.1, 1.26, z);
      g.add(pos);
      const scr = new THREE.Mesh(new THREE.PlaneGeometry(0.3, 0.22), new THREE.MeshBasicMaterial({ color: 0x9fd3f2 }));
      scr.position.set(13.92, 1.3, z);
      scr.rotation.y = -Math.PI / 2;
      scene.add(scr);
    }
    // 택스 리펀 스티커 (카운터 앞면: 가상 일반 안내)
    for (const z of [0.7, 1.4]) {
      const st = new THREE.Mesh(new THREE.CircleGeometry(0.16, 16), new THREE.MeshBasicMaterial({ color: z < 1 ? 0xe53935 : 0x2e7dff }));
      st.position.set(13.59, 0.62, z);
      st.rotation.y = -Math.PI / 2;
      scene.add(st);
    }
    scene.add(mergeStatic(g));
    for (const z of [0.6, 1.8, 3.0, 4.2]) obstacles.push({ x: 14.1, z, r: 0.75 });
    // 걸이 간판
    this.hang(scene, 'TAX REFUND', '사후면세', 13.4, 0.6);
    this.hang(scene, 'SKINCARE', undefined, 6.0, 0.0);
    this.hang(scene, 'MAKEUP / LIP', undefined, 7.6, -4.3);
    this.hang(scene, 'SUN CARE', undefined, 10.6, -3.4);
    this.hang(scene, 'GLOBAL BEST', undefined, 11.6, 3.4);
  }

  private hang(scene: THREE.Scene, title: string, sub: string | undefined, x: number, z: number): void {
    const g = new THREE.Group();
    const tex = hangSignTexture(title, sub);
    const plane = new THREE.PlaneGeometry(1.7, 0.53);
    const m = new THREE.Mesh(plane, basic(tex, { side: THREE.DoubleSide }));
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

  private buildProps(scene: THREE.Scene, obstacles: Obstacle[]): void {
    // 모델 입간판 (가상 인물 그림)
    const stand = new THREE.Group();
    const board = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 1.8), basic(standeeTexture(), { side: THREE.DoubleSide }));
    board.position.y = 1.05;
    const frame = new THREE.Mesh(new THREE.BoxGeometry(0.96, 1.86, 0.04), lambert(0x222428));
    frame.position.set(0, 1.05, -0.03);
    const base = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.05, 0.4), lambert(0x222428));
    base.position.y = 0.03;
    stand.add(frame, board, base);
    stand.position.set(2.8, 0, -3.4);
    stand.rotation.y = -Math.PI / 2 + 0.4;
    scene.add(stand);
    obstacles.push({ x: 2.8, z: -3.4, r: 0.5 });
    // 초록 장바구니 더미 + 바구니 걸이
    const g = new THREE.Group();
    const bask = lambert(0x3da35d);
    const rim = lambert(0x2a7a44);
    const stack = (x: number, z: number) => {
      for (let i = 0; i < 6; i++) {
        const b = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.18, 0.36), bask);
        b.position.set(x, 0.12 + i * 0.1, z);
        g.add(b);
        const r = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.03, 0.4), rim);
        r.position.set(x, 0.2 + i * 0.1, z);
        g.add(r);
      }
    };
    stack(1.5, 4.2);
    stack(1.5, 3.6);
    stack(12.6, -3.8);
    scene.add(mergeStatic(g));
    obstacles.push({ x: 1.5, z: 3.9, r: 0.6 }, { x: 12.6, z: -3.8, r: 0.5 });
  }

  // ---------- 핵심 아이템 (별도 그룹: GLB 교체 가능) ----------

  private buildItems(scene: THREE.Scene): void {
    const place: Record<string, { pos: [number, number, number]; at: [number, number]; side: number }> = {
      serum: { pos: [6.15, 1.38, -0.5], at: [6.15, -1.9], side: -1 },
      toner: { pos: [10.85, 1.38, -0.5], at: [10.85, -1.9], side: -1 },
      mask: { pos: [9.5, 1.45, WALL_Z - 0.85], at: [9.5, 4.2], side: 1 },
    };
    for (const item of OLIVE_ITEMS) {
      const p = place[item.id];
      const holder = new THREE.Group();
      holder.name = `item:${item.id}`;
      holder.position.set(...p.pos);
      holder.add(this.buildItemModel(item));
      scene.add(holder);
      void swapInGlb(holder, `olive-${item.id}`);

      // 반짝이는 영역 + 탭 판정 상자 (visible=false 여도 Raycaster 는 맞춘다)
      const glow = new THREE.Mesh(
        new THREE.BoxGeometry(1.5, 1.0, 0.9),
        new THREE.MeshBasicMaterial({ color: 0xfff2a8, transparent: true, opacity: 0.35, depthWrite: false }),
      );
      glow.position.copy(holder.position);
      glow.visible = false;
      glow.name = 'keep';
      scene.add(glow);
      const hit = new THREE.Mesh(new THREE.BoxGeometry(1.4, 1.0, 0.9), new THREE.MeshBasicMaterial());
      hit.position.copy(holder.position);
      hit.visible = false;
      scene.add(hit);

      this.interactables.push({
        id: item.id,
        verb: 'Scan Item',
        detail: `(${won(item.price)})`,
        at: new THREE.Vector3(p.at[0], 0, p.at[1]),
        radius: 2.4,
        anchor: new THREE.Vector3(p.pos[0], p.pos[1] + 0.25, p.pos[2]),
        glow,
        tap: [hit],
      });
    }
    // 계산대
    this.interactables.push({
      id: 'checkout',
      verb: TAX_REFUND.title,
      at: new THREE.Vector3(12.8, 0, -0.5),
      radius: 2.2,
      anchor: new THREE.Vector3(14, 1.9, 0.3),
      tap: [],
    });
  }

  private buildItemModel(item: ShopItem): THREE.Group {
    const g = new THREE.Group();
    if (item.id === 'mask') {
      // 선반 턱 + 비스듬히 세운 마스크팩 4장
      const ledge = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.05, 0.42), lambert(0xffffff));
      ledge.position.set(0, -0.28, 0);
      g.add(ledge);
      const tex = maskPacketTexture(item);
      for (let i = 0; i < 4; i++) {
        const pk = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.34, 0.02), new THREE.MeshBasicMaterial({ map: tex }));
        pk.position.set(-0.38 + i * 0.25, -0.08, 0.04 * (i % 2));
        pk.rotation.set(-0.35, Math.PI + (i - 1.5) * 0.12, 0);
        g.add(pk);
      }
      return g;
    }
    // 병: 몸통 + 라벨 원통 + 뚜껑 (세럼은 스포이트, 토너는 펌프 느낌)
    const big = item.id === 'toner';
    const r = big ? 0.075 : 0.058;
    const h = big ? 0.3 : 0.24;
    const body = new THREE.Mesh(new THREE.CylinderGeometry(r, r * 1.06, h, 14), lambert(item.color));
    body.position.y = h / 2 - 0.1;
    const label = new THREE.Mesh(
      new THREE.CylinderGeometry(r * 1.03, r * 1.09, h * 0.55, 14, 1, true),
      new THREE.MeshLambertMaterial({ map: itemLabelTexture(item) }),
    );
    label.position.y = body.position.y - 0.01;
    label.rotation.y = Math.PI * 0.75; // 카메라(-x,-z) 쪽으로 한글이 보이게
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.55, r * 0.6, 0.06, 10), lambert(0x222428));
    cap.position.y = h - 0.07;
    const top = big
      ? new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.1, 6), lambert(0x222428))
      : new THREE.Mesh(new THREE.SphereGeometry(0.03, 8, 6), lambert(0x222428));
    top.position.y = h + (big ? 0.01 : 0.0);
    // 옆에 흰 상자
    const bx = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.26, 0.1), new THREE.MeshLambertMaterial({ map: itemLabelTexture(item) }));
    bx.position.set(0.17, 0.03, 0);
    g.add(body, label, cap, top, bx);
    return g;
  }

  // ---------- NPC ----------

  private buildNpcs(scene: THREE.Scene, obstacles: Obstacle[]): void {
    const face = (dx: number, dz: number) => Math.atan2(dx, dz);
    // 화장대에서 테스트하는 손님
    this.npc(scene, 'sara', 7.7, -4.9, face(-1, 0));
    this.npc(scene, 'minho', 7.7, -3.7, face(-1, 0.2));
    // 마스크팩 벽을 보는 손님
    this.npc(scene, 'sara', 6.3, 4.6, face(0, 1));
    // 계산 줄 (초록 바구니)
    this.npc(scene, 'minho', 12.6, 1.7, face(1, 0), { basket: true });
    this.npc(scene, 'sara', 12.6, 2.7, face(1, 0), { basket: true });
    this.npc(scene, 'minho', 12.6, 3.7, face(1, 0), { basket: true });
    // 직원 (검정 앞치마)
    this.npc(scene, 'sara', 14.9, 1.1, face(-1, 0), { apron: true });
    this.npc(scene, 'sara', 14.9, 3.5, face(-1, 0), { apron: true });
    for (const z of [1.7, 2.7, 3.7]) obstacles.push({ x: 12.6, z, r: 0.4 });
  }

  private npc(scene: THREE.Scene, variant: FigureVariant, x: number, z: number, ry: number, opt: { basket?: boolean; apron?: boolean } = {}): void {
    const fig = createFigure(variant);
    const armR = createArm(fig, 1);
    const armL = createArm(fig, -1);
    armR.shoulder.rotation.z = 0.1;
    armL.shoulder.rotation.z = -0.1;
    if (opt.basket) {
      armR.shoulder.rotation.x = -0.5;
      armR.elbow.rotation.x = -0.6;
      const b = new THREE.Group();
      const body = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.18, 0.26), lambert(0x3da35d));
      const handle = new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.015, 4, 10, Math.PI), lambert(0x2a7a44));
      handle.position.y = 0.09;
      b.add(body, handle);
      b.position.set(0.34, 0.62, 0.22);
      fig.root.add(b);
    }
    if (opt.apron) {
      const ap = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.5, 0.05), lambert(0x23262b));
      ap.position.set(0, 1.0, 0.145);
      fig.root.add(ap);
    }
    const obj = new THREE.Group();
    obj.add(fig.root);
    obj.position.set(x, 0, z);
    obj.rotation.y = ry;
    scene.add(obj);
    this.npcs.push({ obj, phase: x * 1.7 + z, baseY: 0 });
  }
}

function shortName(item: ShopItem): string {
  return item.en.replace('Hydrating ', '').replace('Cica Calming ', 'Cica ');
}
