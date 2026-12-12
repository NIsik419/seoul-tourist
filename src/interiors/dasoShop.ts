import * as THREE from 'three';
import type { HotbarItem } from '../ui/hotbar';
import type { MapSpec } from '../ui/shopHud';
import { mergeStatic } from '../world/mergeStatic';
import type { Obstacle } from '../world/stalls';
import type { Spot } from '../world/spots';
import { DASO_ITEMS, SELF_CHECKOUT } from './dasoData';
import { dasoSignTexture, kioskScreenTexture, snackHeaderTexture, snackWallTexture, souvenirDividerTexture, stickerSheetTexture } from './dasoArt';
import { swapInGlb } from './glbSlot';
import { hangSignTexture, itemLabelTexture, streetBackdropTexture } from './oliveArt';
import { won, type ShopItem } from './oliveData';
import { slotTexture } from './textureSlot';
import { SHOP, addNpc, basic, basketStacks, buildShell, buildVanity, facing, hangSign, lambert, tickNpcs, type Npc } from './shopKit';
import { WalkShop, type Interactable } from './walkShop';

/**
 * DASO (가상 생활용품·기념품 매장) 내부. OLIVE TOWN 과 같은 틀(WalkShop)을 쓰고 빨강 톤.
 * 왼쪽 통유리, 오른쪽 과자 벽, 가운데 KOREAN SOUVENIR 진열대, 안쪽 셀프 계산대.
 * 핵심 아이템 3개(복주머니·한글 스티커·감자칩)는 별도 그룹이라 GLB(public/models/daso-*.glb)로 교체 가능.
 */
const { x1: X1, wallZ: WALL_Z } = SHOP;
const RED = 0xe53935;

export interface DasoHooks {
  onCollect(item: HotbarItem): void;
  inventory(): HotbarItem[];
}

export class DasoShop extends WalkShop {
  private readonly collected = new Set<string>();
  private paid = false;
  private readonly npcs: Npc[] = [];
  private firstHint = true;

  constructor(canvas: HTMLCanvasElement, spot: Spot, private readonly hooks: DasoHooks) {
    const scene = new THREE.Scene();
    const obstacles: Obstacle[] = [];
    const map: MapSpec = {
      x0: 0,
      x1: X1,
      z0: -WALL_Z,
      z1: WALL_Z,
      name: 'DASO - Hongdae',
      ko: '다소 홍대점',
      rects: [
        { x0: 0, x1: X1, z0: -WALL_Z, z1: WALL_Z, color: '#f3ece4' },
        { x0: 3, x1: 14, z0: 5.3, z1: WALL_Z, color: '#ff8a65' },
        { x0: 5, x1: 12, z0: -1, z1: 1, color: '#e53935' },
        { x0: 6, x1: 7, z0: -5.8, z1: -2.8, color: '#f7a8c4' },
        { x0: 13.4, x1: X1, z0: 0.2, z1: 4.6, color: '#9aa0a6' },
        { x0: 0, x1: X1, z0: -WALL_Z, z1: -5.7, color: '#9fd3f2' },
      ],
    };
    super({
      title: spot.label,
      subtitle: 'Souvenirs everywhere: scan what you pick up',
      canvas,
      scene,
      bounds: { minX: 0.6, maxX: 13.0, maxAbsZ: 5.0 },
      start: new THREE.Vector3(1.4, 0, -0.4),
      obstacles,
      rig: { distance: 5.6, height: 5.8, lookAhead: 2.4, lookHeight: 0.8, zFollow: 0.9, side: -2.0, minZ: -4.6, maxZ: 5.6, followSharpness: 5 },
      map,
    });
    buildShell(scene, {
      accent: RED,
      backdrop: slotTexture('daso/street', streetBackdropTexture('daso')),
      sign: slotTexture('daso/brand-sign', dasoSignTexture()),
    });
    this.buildSnackWall(scene);
    this.buildIsland(scene, obstacles);
    buildVanity(scene, obstacles);
    this.buildCheckout(scene, obstacles);
    basketStacks(scene, [[1.5, 4.2], [1.5, 3.6], [12.4, -3.8]], 0xd32f2f, 0x8e1c1c);
    obstacles.push({ x: 1.5, z: 3.9, r: 0.6 }, { x: 12.4, z: -3.8, r: 0.5 });
    this.buildItems(scene);
    this.buildNpcs(scene, obstacles);
  }

  protected refreshHud(): void {
    const hud = this.hud;
    if (!hud) return;
    const n = this.collected.size;
    const total = DASO_ITEMS.length;
    let text = `Scan Korean souvenirs (${n}/${total})`;
    if (n === total && !this.paid) text = 'Try the self checkout kiosk';
    if (this.paid) text = 'Quest complete!';
    hud.setQuest('K-Souvenir Quest', text, this.paid);
    hud.setHotbar(this.hooks.inventory());
    if (this.firstHint) {
      this.firstHint = false;
      hud.toast('Which one is a good souvenir? Walk to a glowing item and scan it.', 3600);
    }
  }

  protected onUse(it: Interactable): void {
    const item = DASO_ITEMS.find((i) => i.id === it.id);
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
      if (this.collected.size < DASO_ITEMS.length) {
        this.hud?.toast(`Scan all ${DASO_ITEMS.length} items first (${this.collected.size}/${DASO_ITEMS.length})`);
        return;
      }
      this.lock();
      this.card?.showInfo(SELF_CHECKOUT.title, SELF_CHECKOUT.ko, SELF_CHECKOUT.lines, 'kiosk');
      this.paid = true;
      this.refreshHud();
    }
  }

  protected tick(_dt: number, time: number): void {
    tickNpcs(this.npcs, time);
  }

  // ---------- 장면 ----------

  private buildSnackWall(scene: THREE.Scene): void {
    const g = new THREE.Group();
    const wall = new THREE.Mesh(new THREE.PlaneGeometry(11.5, 2.7), basic(slotTexture('daso/snack-wall', snackWallTexture())));
    wall.position.set(8.75, 1.65, WALL_Z - 0.62);
    wall.rotation.y = Math.PI;
    scene.add(wall);
    const cabinet = new THREE.Mesh(new THREE.BoxGeometry(11.5, 0.3, 0.64), lambert(0xf4f4f2));
    cabinet.position.set(8.75, 0.15, WALL_Z - 0.32);
    g.add(cabinet);
    const header = new THREE.Mesh(new THREE.PlaneGeometry(11.5, 1.0), basic(slotTexture('daso/snack-header', snackHeaderTexture())));
    header.position.set(8.75, 3.5, WALL_Z - 0.62);
    header.rotation.y = Math.PI;
    scene.add(header);
    const card = new THREE.PlaneGeometry(1.15, 0.6);
    for (const [x, t, s] of [[4.2, 'SNACKS', '과자'], [7.2, 'STATIONERY', '문구'], [10.2, 'SNACKS', '간식']] as const) {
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
    box(7.0, 1.5, 0.08, white, cx, 1.75, 0);
    const divTex = slotTexture('daso/souvenir-divider', souvenirDividerTexture());
    for (const s of [-1, 1]) {
      const p = new THREE.Mesh(new THREE.PlaneGeometry(7.0, 1.75), basic(divTex));
      p.position.set(cx, 1.78, s * 0.045);
      p.rotation.y = s === -1 ? Math.PI : 0;
      scene.add(p);
    }
    // 구역: 복주머니(빨강) / 공책(노랑) / 스티커(분홍). 상자·공책 줄을 양쪽에 세운다
    const sections = [
      { x: cx - 2.35, c: 0xe53935, light: 0xfbd5d3, prod: [0xef5350, 0xffcdd2, 0xffd54f, 0x66bb6a] },
      { x: cx, c: 0xfbc02d, light: 0xfdf0b8, prod: [0x81d4fa, 0xf48fb1, 0xffe082, 0xa5d6a7, 0xce93d8] },
      { x: cx + 2.35, c: 0xf06292, light: 0xfcd7e3, prod: [0xffffff, 0xffb300, 0x42a5f5, 0xab47bc] },
    ];
    for (const s of [-1, 1]) {
      for (const sec of sections) {
        const tier = box(2.25, 0.06, 0.78, lambert(sec.light), sec.x, 1.12, s * 0.5);
        tier.rotation.x = -s * 0.28;
        box(2.25, 0.2, 0.06, lambert(sec.c), sec.x, 1.02, s * 0.88);
        for (let i = 0; i < 7; i++) {
          const color = sec.prod[i % sec.prod.length];
          const h = 0.24 + (i % 3) * 0.04;
          // 세워 둔 공책·상자
          const b = new THREE.Mesh(new THREE.BoxGeometry(0.2, h, 0.05), lambert(color));
          b.position.set(sec.x - 0.95 + i * 0.31, 1.18 + h / 2, s * 0.58);
          b.rotation.x = -s * 0.2;
          g.add(b);
          const band = new THREE.Mesh(new THREE.BoxGeometry(0.205, 0.04, 0.055), lambert(0xffffff));
          band.position.set(b.position.x, b.position.y + h * 0.15, b.position.z);
          band.rotation.x = b.rotation.x;
          g.add(band);
        }
      }
    }
    scene.add(mergeStatic(g));
    for (let x = cx - 3.2; x <= cx + 3.3; x += 1.1) obstacles.push({ x, z: 0, r: 0.85 });
  }

  private buildCheckout(scene: THREE.Scene, obstacles: Obstacle[]): void {
    const g = new THREE.Group();
    const white = lambert(0xf2f2f0);
    const gray = lambert(0xb8bcc0);
    // 셀프 계산대 2대 + 가운데 직원 데스크
    for (const z of [1.3, 3.7]) {
      const body = new THREE.Mesh(new THREE.BoxGeometry(0.7, 1.0, 0.9), white);
      body.position.set(14.2, 0.5, z);
      g.add(body);
      const pole = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.5, 0.12), gray);
      pole.position.set(14.35, 1.25, z);
      g.add(pole);
      const head = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.5, 0.62), lambert(0x2b2d33));
      head.position.set(14.0, 1.6, z);
      head.rotation.z = 0.25;
      g.add(head);
      const scr = new THREE.Mesh(new THREE.PlaneGeometry(0.56, 0.42), basic(kioskScreenTexture()));
      scr.position.set(13.94, 1.6, z);
      scr.rotation.set(0, -Math.PI / 2, 0);
      scr.rotation.x = 0;
      scene.add(scr);
      const tray = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.05, 0.8), gray);
      tray.position.set(13.55, 1.0, z);
      g.add(tray);
      // 신호등 (초록)
      const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.12, 0.12), new THREE.MeshBasicMaterial({ color: 0x35d06b }));
      lamp.position.set(14.2, 2.0, z);
      g.add(lamp);
      obstacles.push({ x: 14.0, z, r: 0.75 });
    }
    const desk = new THREE.Mesh(new THREE.BoxGeometry(0.8, 1.0, 1.2), gray);
    desk.position.set(14.3, 0.5, 2.5);
    g.add(desk);
    const panel = new THREE.Mesh(new THREE.BoxGeometry(0.1, 2.6, 5.0), lambert(0xe9eaec));
    panel.position.set(X1 - 0.05, 1.3, 2.5);
    g.add(panel);
    scene.add(mergeStatic(g));
    obstacles.push({ x: 14.2, z: 2.5, r: 0.7 });
    hangSign(scene, 'SELF CHECKOUT', '셀프 계산대', 13.4, 0.8);
    hangSign(scene, 'KOREAN SOUVENIR', undefined, 6.2, 0.0);
    hangSign(scene, 'STATIONERY', '문구', 3.6, 3.2);
    hangSign(scene, 'SNACKS', '간식', 11.2, 3.5);
    hangSign(scene, 'MAKEUP', undefined, 7.6, -4.3);
  }

  // ---------- 핵심 아이템 ----------

  private buildItems(scene: THREE.Scene): void {
    const place: Record<string, { pos: [number, number, number]; at: [number, number] }> = {
      pouch: { pos: [6.15, 1.38, -0.5], at: [6.15, -1.9] },
      stickers: { pos: [10.85, 1.38, -0.5], at: [10.85, -1.9] },
      chips: { pos: [9.5, 1.45, WALL_Z - 0.85], at: [9.5, 4.2] },
    };
    for (const item of DASO_ITEMS) {
      const p = place[item.id];
      const holder = new THREE.Group();
      holder.name = `item:${item.id}`;
      holder.position.set(...p.pos);
      holder.add(this.buildItemModel(item));
      scene.add(holder);
      void swapInGlb(holder, `daso-${item.id}`);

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
    this.interactables.push({
      id: 'checkout',
      verb: SELF_CHECKOUT.title,
      at: new THREE.Vector3(12.6, 0, -0.2),
      radius: 2.2,
      anchor: new THREE.Vector3(14, 2.0, 0.6),
      tap: [],
    });
  }

  private buildItemModel(item: ShopItem): THREE.Group {
    const g = new THREE.Group();
    if (item.id === 'pouch') {
      // 알록달록 복주머니 두 개: 찌그러진 구 + 끈 + 술
      for (const [x, c] of [[-0.12, 0xe53935], [0.12, 0x2e7dff]] as const) {
        const body = new THREE.Mesh(new THREE.SphereGeometry(0.11, 12, 10), lambert(c));
        body.scale.set(1, 0.9, 0.9);
        body.position.set(x, -0.02, 0);
        const patch = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.09, 0.02), lambert(0xffd54f));
        patch.position.set(x, -0.02, 0.095);
        const patch2 = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.07, 0.02), lambert(0x66bb6a));
        patch2.position.set(x - 0.05, 0.03, 0.09);
        const neck = new THREE.Mesh(new THREE.TorusGeometry(0.05, 0.012, 5, 12), lambert(0xffc107));
        neck.rotation.x = Math.PI / 2;
        neck.position.set(x, 0.09, 0);
        const tassel = new THREE.Mesh(new THREE.ConeGeometry(0.025, 0.09, 6), lambert(0xffc107));
        tassel.position.set(x, -0.15, 0.02);
        tassel.rotation.x = Math.PI;
        g.add(body, patch, patch2, neck, tassel);
      }
      const tag = new THREE.Mesh(new THREE.PlaneGeometry(0.16, 0.12), new THREE.MeshBasicMaterial({ map: itemLabelTexture(item), side: THREE.DoubleSide }));
      tag.position.set(0, -0.2, -0.08);
      tag.rotation.y = Math.PI;
      g.add(tag);
      return g;
    }
    if (item.id === 'stickers') {
      const tex = stickerSheetTexture(item);
      for (let i = 0; i < 4; i++) {
        const sh = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.34, 0.015), new THREE.MeshBasicMaterial({ map: tex }));
        sh.position.set(-0.37 + i * 0.25, -0.08, 0.03 * (i % 2));
        sh.rotation.set(-0.3, Math.PI + (i - 1.5) * 0.1, 0);
        g.add(sh);
      }
      return g;
    }
    // 과자 봉지: 약간 부푼 상자 + 윗·아랫 주름 띠 + 한글 라벨
    const bag = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.3, 0.09), new THREE.MeshLambertMaterial({ map: itemLabelTexture(item) }));
    bag.rotation.y = Math.PI * 0.8;
    const top = new THREE.Mesh(new THREE.BoxGeometry(0.21, 0.025, 0.07), lambert(0xffffff));
    top.position.y = 0.16;
    const bag2 = bag.clone();
    bag2.position.set(0.22, -0.02, 0.05);
    bag2.rotation.y = Math.PI * 0.7;
    g.add(bag, top, bag2);
    return g;
  }

  private buildNpcs(scene: THREE.Scene, obstacles: Obstacle[]): void {
    const n = this.npcs;
    // 화장대 앞 손님
    addNpc(scene, n, 'sara', 7.7, -4.9, facing(-1, 0));
    addNpc(scene, n, 'minho', 7.7, -3.7, facing(-1, 0.2));
    // 과자 벽 앞 손님
    addNpc(scene, n, 'minho', 6.3, 4.6, facing(0, 1));
    // 셀프 계산대 줄 (빨간 바구니)
    addNpc(scene, n, 'sara', 12.2, 3.8, facing(1, 0), { basket: 0xd32f2f });
    addNpc(scene, n, 'minho', 12.2, 4.6, facing(1, 0), { basket: 0xd32f2f });
    // 직원 (빨간 조끼)
    addNpc(scene, n, 'sara', 14.9, 2.5, facing(-1, 0), { apron: true, apronColor: 0xd32f2f });
    for (const z of [3.8, 4.6]) obstacles.push({ x: 12.2, z, r: 0.4 });
  }
}

function shortName(item: ShopItem): string {
  const short: Record<string, string> = { pouch: 'Pouch', stickers: 'Stickers', chips: 'Chips' };
  return short[item.id] ?? item.en;
}
