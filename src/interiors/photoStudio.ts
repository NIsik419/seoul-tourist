import * as THREE from 'three';
import type { HotbarItem } from '../ui/hotbar';
import type { MapSpec } from '../ui/shopHud';
import { mergeStatic } from '../world/mergeStatic';
import type { Obstacle } from '../world/stalls';
import type { Spot } from '../world/spots';
import type { Experience } from './experience';
import { streetBackdropTexture } from './oliveArt';
import { won, type ShopItem } from './oliveData';
import { SHOP, addNpc, basic, buildShell, buildVanity, facing, hangSign, lambert, tickNpcs, type Npc } from './shopKit';
import { boothPlateTexture, curtainTexture, stripWallTexture, studioKioskTexture, studioSignTexture } from './studioArt';
import { STUDIO_ITEMS } from './studioData';
import { slotTexture } from './textureSlot';
import { WalkShop, type Interactable } from './walkShop';

/**
 * 4컷 사진관(가상 셀프 사진관) 내부: 걸어서 소품 고르기 → 키오스크에서 프레임·결제 안내 → 부스에서 촬영.
 * 촬영 자체는 기존 PhotoBooth(포즈·카운트다운·4컷·공유)를 위에 열어서 쓴다. 끝나면 이 방으로 돌아온다.
 */
const { x1: X1, wallZ: WALL_Z } = SHOP;
const PINK = 0xf48fb1;
const BOOTH_Z = [-3.5, -0.8, 1.9];
const BOOTH_COLORS = [0xf48fb1, 0x90caf9, 0xb39ddb];

export interface StudioHooks {
  onCollect(item: HotbarItem): void;
  inventory(): HotbarItem[];
  /** 지금까지 4컷을 찍었는지 */
  photoTaken(): boolean;
  /** 위에 열 사진 부스 체험 */
  booth: Experience;
}

export class PhotoStudio extends WalkShop {
  private readonly collected = new Set<string>();
  private paid = false;
  private readonly npcs: Npc[] = [];
  private firstHint = true;

  constructor(canvas: HTMLCanvasElement, spot: Spot, private readonly hooks: StudioHooks) {
    const scene = new THREE.Scene();
    const obstacles: Obstacle[] = [];
    const map: MapSpec = {
      x0: 0,
      x1: X1,
      z0: -WALL_Z,
      z1: WALL_Z,
      name: '4-Cut Photo Studio',
      ko: '4컷 사진관',
      rects: [
        { x0: 0, x1: X1, z0: -WALL_Z, z1: WALL_Z, color: '#fdf0f5' },
        { x0: 14.2, x1: X1, z0: -4.7, z1: 3.1, color: '#f48fb1' },
        { x0: 7.5, x1: 10.5, z0: 0.2, z1: 1.0, color: '#b39ddb' },
        { x0: 3, x1: 14, z0: 5.3, z1: WALL_Z, color: '#f8bbd0' },
        { x0: 6, x1: 7, z0: -5.8, z1: -2.8, color: '#f7a8c4' },
        { x0: 0, x1: X1, z0: -WALL_Z, z1: -5.7, color: '#9fd3f2' },
      ],
    };
    super({
      title: spot.label,
      subtitle: 'Pick props, check the kiosk, then step into a booth',
      canvas,
      scene,
      bounds: { minX: 0.6, maxX: 13.2, maxAbsZ: 5.0 },
      start: new THREE.Vector3(1.4, 0, -0.4),
      obstacles,
      rig: { distance: 5.6, height: 5.8, lookAhead: 2.4, lookHeight: 0.8, zFollow: 0.9, side: -2.0, minZ: -4.6, maxZ: 5.6, followSharpness: 5 },
      map,
    });
    buildShell(scene, {
      accent: PINK,
      wall: 0xfdeaf1,
      backdrop: slotTexture('photo/street', streetBackdropTexture('olive')),
      sign: slotTexture('photo/brand-sign', studioSignTexture()),
    });
    this.buildStripWall(scene);
    this.buildGondola(scene, obstacles);
    buildVanity(scene, obstacles);
    this.buildBooths(scene, obstacles);
    this.buildKiosk(scene, obstacles);
    this.buildItems(scene);
    this.buildNpcs(scene, obstacles);
    hangSign(scene, 'PROPS', '소품', 9.0, -1.4);
    hangSign(scene, 'PHOTO BOOTH', '사진 부스', 13.4, -1.8);
    hangSign(scene, 'KIOSK', '키오스크', 12.2, 4.0);
  }

  protected refreshHud(): void {
    const hud = this.hud;
    if (!hud) return;
    const done = this.hooks.photoTaken();
    let text = 'Check the kiosk, then take a 4-cut photo (0/1)';
    if (this.paid && !done) text = 'Step into a booth: take a 4-cut photo (0/1)';
    if (done) text = 'Quest complete! Your 4-cut is saved';
    hud.setQuest('Photo Memory', text, done);
    hud.setHotbar(this.hooks.inventory());
    if (this.firstHint) {
      this.firstHint = false;
      hud.toast('Korean photo studios are self-service. Look around, then find the kiosk.', 3800);
    }
  }

  protected onUse(it: Interactable): void {
    const item = STUDIO_ITEMS.find((i) => i.id === it.id);
    if (item) {
      this.scan(it, () => {
        this.card?.showItem(item, item.id === 'kiosk' ? 'kiosk' : 'product');
        if (!this.collected.has(item.id)) {
          this.collected.add(item.id);
          const short: Record<string, string> = { bunny: 'Bunny', sunglasses: 'Shades', kiosk: 'Pass' };
          this.hooks.onCollect({ icon: item.icon, label: short[item.id] ?? item.en });
          this.hud?.toast(item.id === 'kiosk' ? 'Frame and payment done: you can enter a booth' : `+1 ${item.en}`);
          it.verb = item.id === 'kiosk' ? 'Check Kiosk Again' : 'Scan Again';
        }
        if (item.id === 'kiosk') this.paid = true;
        this.refreshHud();
      });
      return;
    }
    if (it.id.startsWith('booth')) {
      if (!this.paid) {
        this.hud?.toast('Pay at the kiosk first (it is in Korean: scan it)');
        return;
      }
      this.openChild(this.hooks.booth);
    }
  }

  protected tick(_dt: number, time: number): void {
    tickNpcs(this.npcs, time);
  }

  // ---------- 장면 ----------

  private buildStripWall(scene: THREE.Scene): void {
    const wall = new THREE.Mesh(new THREE.PlaneGeometry(10, 2.5), basic(slotTexture('photo/strip-wall', stripWallTexture())));
    wall.position.set(8.5, 2.0, WALL_Z - 0.03);
    wall.rotation.y = Math.PI;
    scene.add(wall);
    // 아래 라벤더 선반
    const g = new THREE.Group();
    const shelf = new THREE.Mesh(new THREE.BoxGeometry(10, 0.7, 0.6), lambert(0xd1c4e9));
    shelf.position.set(8.5, 0.35, WALL_Z - 0.3);
    g.add(shelf);
    const top = new THREE.Mesh(new THREE.BoxGeometry(10.1, 0.05, 0.66), lambert(0xffffff));
    top.position.set(8.5, 0.72, WALL_Z - 0.3);
    g.add(top);
    scene.add(mergeStatic(g));
  }

  /** 가운데 소품 진열대: 머리띠·선글라스·모자 */
  private buildGondola(scene: THREE.Scene, obstacles: Obstacle[]): void {
    const g = new THREE.Group();
    const body = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.95, 0.9), lambert(0xf8f4fb));
    body.position.set(9, 0.475, 0.6);
    g.add(body);
    const board = new THREE.Mesh(new THREE.BoxGeometry(3.4, 1.3, 0.06), lambert(0xe8def5));
    board.position.set(9, 1.6, 0.6);
    g.add(board);
    const cols = [0xf48fb1, 0x90caf9, 0xfff176, 0xa5d6a7, 0xce93d8, 0xffab91];
    for (let i = 0; i < 12; i++) {
      for (const s of [-1, 1]) {
        const p = new THREE.Mesh(new THREE.TorusGeometry(0.09, 0.025, 5, 10), lambert(cols[(i + (s > 0 ? 2 : 0)) % cols.length]));
        p.position.set(7.5 + i * 0.28, 1.6 + ((i % 3) - 1) * 0.3, 0.6 + s * 0.06);
        g.add(p);
      }
    }
    for (const s of [-1, 1]) {
      for (let i = 0; i < 6; i++) {
        const hat = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.1, 0.1, 8), lambert(cols[(i + 1) % cols.length]));
        hat.position.set(7.7 + i * 0.52, 1.0, 0.6 + s * 0.3);
        g.add(hat);
      }
    }
    scene.add(mergeStatic(g));
    for (let x = 7.6; x <= 10.5; x += 0.9) obstacles.push({ x, z: 0.6, r: 0.6 });
  }

  /** 안쪽 벽: 커튼 부스 3칸 */
  private buildBooths(scene: THREE.Scene, obstacles: Obstacle[]): void {
    const g = new THREE.Group();
    BOOTH_Z.forEach((z, i) => {
      const color = BOOTH_COLORS[i];
      const cLike = '#' + color.toString(16).padStart(6, '0');
      const frame = lambert(color);
      const box = (w: number, h: number, d: number, mat: THREE.Material, x: number, y: number, zz: number) => {
        const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
        m.position.set(x, y, zz);
        g.add(m);
      };
      // 뼈대: 위·양옆·바닥 턱
      box(1.7, 0.18, 2.4, frame, 15.1, 2.45, z);
      box(1.7, 2.4, 0.1, frame, 15.1, 1.2, z - 1.15);
      box(1.7, 2.4, 0.1, frame, 15.1, 1.2, z + 1.15);
      box(0.1, 2.4, 2.4, lambert(0xffffff), 15.9, 1.2, z);
      box(1.7, 0.04, 2.4, lambert(0xf3e6ee), 15.1, 0.03, z);
      // 안쪽 벤치 + 조명
      box(0.5, 0.45, 1.4, lambert(0x6d4c41), 15.4, 0.23, z);
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 6), new THREE.MeshBasicMaterial({ color: 0xfffbe6 }));
      bulb.position.set(14.8, 2.2, z);
      g.add(bulb);
      obstacles.push({ x: 14.4, z: z - 0.8, r: 0.5 }, { x: 14.4, z, r: 0.5 }, { x: 14.4, z: z + 0.8, r: 0.5 });
      // 커튼: 열린 입구 양쪽에 반쪽씩
      const ct = curtainTexture(cLike);
      for (const s of [-1, 1]) {
        const c = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 2.2), basic(ct, { side: THREE.DoubleSide }));
        c.position.set(14.23, 1.2, z + s * 0.9);
        c.rotation.y = -Math.PI / 2;
        scene.add(c);
      }
      // 번호판 (-x 쪽에서 읽힘)
      const plate = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 0.56), basic(boothPlateTexture(i + 1, cLike)));
      plate.position.set(14.2, 2.8, z);
      plate.rotation.y = -Math.PI / 2;
      scene.add(plate);
      // ON AIR 등
      const air = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.12, 0.5), new THREE.MeshBasicMaterial({ color: i === 1 ? 0xff3b57 : 0x6d6d73 }));
      air.position.set(14.2, 2.62, z);
      g.add(air);
    });
    scene.add(mergeStatic(g));
  }

  private buildKiosk(scene: THREE.Scene, obstacles: Obstacle[]): void {
    const g = new THREE.Group();
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.5, 1.1, 0.9), lambert(0xf2f2f4));
    body.position.set(13.4, 0.55, 4.6);
    g.add(body);
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.62, 0.8), lambert(0x2b2d33));
    head.position.set(13.2, 1.45, 4.6);
    head.rotation.z = 0.25;
    g.add(head);
    scene.add(mergeStatic(g));
    const scr = new THREE.Mesh(new THREE.PlaneGeometry(0.7, 0.52), basic(studioKioskTexture()));
    scr.position.set(13.13, 1.45, 4.6);
    scr.rotation.y = -Math.PI / 2;
    scene.add(scr);
    obstacles.push({ x: 13.2, z: 4.6, r: 0.7 });
  }

  private buildItems(scene: THREE.Scene): void {
    const place: Record<string, { pos: [number, number, number]; at: [number, number] }> = {
      bunny: { pos: [8.3, 1.55, 0.6], at: [8.3, -0.9] },
      sunglasses: { pos: [9.9, 1.55, 0.6], at: [9.9, -0.9] },
      kiosk: { pos: [13.13, 1.45, 4.6], at: [12.2, 4.6] },
    };
    for (const item of STUDIO_ITEMS) {
      const p = place[item.id];
      const holder = new THREE.Group();
      holder.name = `item:${item.id}`;
      holder.position.set(...p.pos);
      if (item.id !== 'kiosk') holder.add(this.buildItemModel(item));
      scene.add(holder);

      const glow = new THREE.Mesh(
        new THREE.BoxGeometry(item.id === 'kiosk' ? 0.4 : 1.1, item.id === 'kiosk' ? 0.8 : 0.8, item.id === 'kiosk' ? 1.0 : 0.5),
        new THREE.MeshBasicMaterial({ color: 0xfff2a8, transparent: true, opacity: 0.35, depthWrite: false }),
      );
      glow.position.copy(holder.position);
      glow.visible = false;
      glow.name = 'keep';
      scene.add(glow);
      const hit = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.9, 1.0), new THREE.MeshBasicMaterial());
      hit.position.copy(holder.position);
      hit.visible = false;
      scene.add(hit);

      this.interactables.push({
        id: item.id,
        verb: item.id === 'kiosk' ? 'Check Kiosk' : 'Scan Item',
        detail: item.id === 'kiosk' ? `(${won(item.price)})` : '(free)',
        at: new THREE.Vector3(p.at[0], 0, p.at[1]),
        radius: 2.2,
        anchor: new THREE.Vector3(p.pos[0], p.pos[1] + 0.25, p.pos[2]),
        glow,
        tap: [hit],
      });
    }
    BOOTH_Z.forEach((z, i) => {
      const hit = new THREE.Mesh(new THREE.BoxGeometry(0.5, 2.2, 2.0), new THREE.MeshBasicMaterial());
      hit.position.set(14.3, 1.2, z);
      hit.visible = false;
      scene.add(hit);
      this.interactables.push({
        id: `booth${i + 1}`,
        verb: 'Take a 4-Cut Photo',
        detail: `Booth 0${i + 1}`,
        at: new THREE.Vector3(12.9, 0, z),
        radius: 1.9,
        anchor: new THREE.Vector3(14.2, 1.9, z),
        tap: [hit],
      });
    });
  }

  private buildItemModel(item: ShopItem): THREE.Group {
    const g = new THREE.Group();
    if (item.id === 'bunny') {
      const band = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.02, 6, 16, Math.PI), lambert(0xffffff));
      band.rotation.z = 0;
      g.add(band);
      for (const x of [-0.1, 0.1]) {
        const ear = new THREE.Mesh(new THREE.CapsuleGeometry(0.04, 0.22, 4, 8), lambert(0xffffff));
        ear.position.set(x, 0.32, 0);
        ear.rotation.z = x > 0 ? -0.15 : 0.15;
        const inner = new THREE.Mesh(new THREE.CapsuleGeometry(0.02, 0.15, 4, 6), lambert(0xf8a5c2));
        inner.position.set(x, 0.32, -0.035);
        inner.rotation.z = ear.rotation.z;
        g.add(ear, inner);
      }
      g.position.y = -0.1;
      return g;
    }
    // 별 선글라스: 둥근 렌즈 두 개 + 다리
    for (const x of [-0.11, 0.11]) {
      const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.03, 5), lambert(0x222222));
      rim.rotation.x = Math.PI / 2;
      rim.position.x = x;
      const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.035, 5), lambert(0x35b9ff));
      lens.rotation.x = Math.PI / 2;
      lens.position.set(x, 0, -0.004);
      g.add(rim, lens);
    }
    const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.02, 0.03), lambert(0x222222));
    g.add(bridge);
    return g;
  }

  private buildNpcs(scene: THREE.Scene, obstacles: Obstacle[]): void {
    const n = this.npcs;
    addNpc(scene, n, 'sara', 7.7, -4.9, facing(-1, 0));
    addNpc(scene, n, 'minho', 7.7, -3.7, facing(-1, 0.2));
    // 키오스크 앞 손님
    addNpc(scene, n, 'minho', 12.0, 3.8, facing(1, 0.5));
    // 소품 고르는 손님
    addNpc(scene, n, 'sara', 9.5, 1.9, facing(0, -1));
    // 스태프
    addNpc(scene, n, 'sara', 11.2, -3.6, facing(1, 0), { apron: true, apronColor: 0xe0549a });
    obstacles.push({ x: 12.0, z: 3.8, r: 0.4 }, { x: 9.5, z: 1.9, r: 0.4 }, { x: 11.2, z: -3.6, r: 0.4 });
  }
}
