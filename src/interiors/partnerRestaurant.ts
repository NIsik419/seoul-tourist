import * as THREE from 'three';
import type { HotbarItem } from '../ui/hotbar';
import type { MapSpec } from '../ui/shopHud';
import { RestaurantUi } from '../ui/restaurantUi';
import { mergeStatic } from '../world/mergeStatic';
import type { Obstacle } from '../world/stalls';
import type { Spot } from '../world/spots';
import { canvasTex, streetBackdropTexture } from './oliveArt';
import { partner } from './partnerConfig';
import { framedFood, menuBoardTexture } from './restaurant';
import { SHOP, addNpc, basic, buildShell, facing, hangSign, lambert, tickNpcs, type Npc } from './shopKit';
import { slotTexture, urlTexture } from './textureSlot';
import { WalkShop, type Interactable } from './walkShop';

/**
 * 제휴 식당(가상 삼겹살집) 내부: 걸어서 들어가 → 한글 벽 메뉴판(막힌 순간) → KOIN 스캔으로 영어 메뉴·주문·한글 영수증 → 입구 입간판의 쿠폰.
 * 간판·입간판 그림과 쿠폰 문구는 partnerConfig(데이터)에서 온다. 그림이 없으면 코드로 그린 기본값.
 */
const { x1: X1, wallZ: WALL_Z } = SHOP;
const KO = '"Apple SD Gothic Neo", "Noto Sans KR", "Noto Sans CJK KR", "Malgun Gothic", sans-serif';
const EN = '"Arial Black", "Helvetica Neue", Arial, sans-serif';

export interface RestaurantHooks {
  onCollect(item: HotbarItem): void;
  inventory(): HotbarItem[];
}

export class PartnerRestaurant extends WalkShop {
  private menuDone = false;
  private couponSeen = false;
  private ui: RestaurantUi | null = null;
  private readonly npcs: Npc[] = [];
  private firstHint = true;

  constructor(canvas: HTMLCanvasElement, spot: Spot, private readonly hooks: RestaurantHooks) {
    const scene = new THREE.Scene();
    const obstacles: Obstacle[] = [];
    const map: MapSpec = {
      x0: 0,
      x1: X1,
      z0: -WALL_Z,
      z1: WALL_Z,
      name: partner.name,
      ko: partner.ko,
      rects: [
        { x0: 0, x1: X1, z0: -WALL_Z, z1: WALL_Z, color: '#efe2c8' },
        { x0: 3, x1: 14, z0: 5.3, z1: WALL_Z, color: '#8c2f2f' },
        { x0: 4, x1: 7, z0: -3.6, z1: -1.4, color: '#4a4a50' },
        { x0: 9, x1: 12, z0: -3.6, z1: -1.4, color: '#4a4a50' },
        { x0: 4, x1: 7, z0: 0.8, z1: 3.0, color: '#4a4a50' },
        { x0: 9, x1: 12, z0: 0.8, z1: 3.0, color: '#4a4a50' },
        { x0: 0, x1: X1, z0: -WALL_Z, z1: -5.7, color: '#9fd3f2' },
      ],
    };
    super({
      title: spot.label,
      subtitle: 'The menu is all in Korean. Walk up to it',
      canvas,
      scene,
      bounds: { minX: 0.6, maxX: 14.0, maxAbsZ: 5.0 },
      start: new THREE.Vector3(1.4, 0, -0.4),
      obstacles,
      rig: { distance: 5.6, height: 5.8, lookAhead: 2.4, lookHeight: 0.8, zFollow: 0.9, side: -2.0, minZ: -4.6, maxZ: 5.6, followSharpness: 5 },
      map,
    });
    buildShell(scene, {
      accent: 0x8c2f2f,
      wall: 0xe9dcc0,
      floor: lambert(0x8a6a48),
      backdrop: slotTexture('restaurant/street', streetBackdropTexture('olive')),
      sign: urlTexture(partner.signUrl, signTexture()),
    });
    this.buildTables(scene, obstacles);
    this.buildWall(scene);
    this.buildStandee(scene, obstacles);
    this.buildNpcs(scene, obstacles);
    hangSign(scene, 'GRILL', '고기구이', 8.0, 0.0);
  }

  protected refreshHud(): void {
    const hud = this.hud;
    if (!hud) return;
    const done = this.menuDone && this.couponSeen;
    let text = 'Read the wall menu with KOIN (0/2)';
    if (this.menuDone) text = 'Grab the coupon at the entrance stand (1/2)';
    if (this.couponSeen && !this.menuDone) text = 'Read the wall menu with KOIN (1/2)';
    if (done) text = 'Quest complete! Enjoy your meal';
    hud.setQuest('Order Like a Local', text, done);
    hud.setHotbar(this.hooks.inventory());
    if (this.firstHint) {
      this.firstHint = false;
      hud.toast("Can't read the menu? Walk to the wall board and press E.", 3800);
    }
  }

  protected onUse(it: Interactable): void {
    if (it.id === 'menu') {
      const ctx = this.ctx;
      if (!ctx) return;
      this.lock();
      const ui = new RestaurantUi(ctx.content);
      this.ui = ui;
      ui.onDone(() => {
        ui.dispose();
        this.ui = null;
        this.locked = false;
        if (!this.menuDone) {
          this.menuDone = true;
          this.hooks.onCollect({ icon: '📖', label: 'Menu' });
          this.hud?.toast('+1 English menu');
        }
        it.verb = 'Read the Menu Again';
        this.refreshHud();
      });
      ui.requestMenuScan();
      return;
    }
    if (it.id === 'standee') {
      this.scan(it, () => {
        const c = partner.coupon;
        this.card?.showInfo(c.title, c.ko, c.lines, 'product', '✓ Partner offer');
        if (!this.couponSeen) {
          this.couponSeen = true;
          this.hooks.onCollect({ icon: '🎟️', label: 'Coupon' });
          this.hud?.toast('+1 Coupon');
        }
        this.refreshHud();
      });
    }
  }

  leave(): void {
    this.ui?.dispose();
    this.ui = null;
    super.leave();
  }

  protected tick(_dt: number, time: number): void {
    tickNpcs(this.npcs, time);
  }

  // ---------- 장면 ----------

  private buildTables(scene: THREE.Scene, obstacles: Obstacle[]): void {
    const g = new THREE.Group();
    const steel = lambert(0xc4c8ce);
    const dark = lambert(0x1d1d20);
    const top = lambert(0xcfd3da);
    const stool = lambert(0x7c8087);
    const glow = new THREE.MeshBasicMaterial({ color: 0xff7a2f });
    const bulb = new THREE.MeshBasicMaterial({ color: 0xfff1c2 });
    const shade = new THREE.MeshLambertMaterial({ color: 0x1c1c1c, side: THREE.DoubleSide });
    for (const [tx, tz] of [[5.5, -2.5], [10.5, -2.5], [5.5, 1.9], [10.5, 1.9]]) {
      const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.58, 0.76, 14), dark);
      barrel.position.set(tx, 0.38, tz);
      const t = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.68, 0.04, 16), top);
      t.position.set(tx, 0.78, tz);
      const fire = new THREE.Mesh(new THREE.CircleGeometry(0.2, 12).rotateX(-Math.PI / 2), glow);
      fire.position.set(tx, 0.81, tz);
      g.add(barrel, t, fire);
      for (let k = 0; k < 4; k++) {
        const a = Math.PI / 4 + (k * Math.PI) / 2;
        const st = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.17, 0.45, 10), stool);
        st.position.set(tx + Math.cos(a) * 1.0, 0.23, tz + Math.sin(a) * 1.0);
        g.add(st);
      }
      // 덕트 + 펜던트 등
      const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 1.4, 8), steel);
      pipe.position.set(tx, 3.2, tz);
      const hood = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.42, 0.34, 8, 1, true), steel);
      hood.position.set(tx, 2.38, tz);
      const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 6), bulb);
      lamp.position.set(tx + 0.8, 2.6, tz);
      const sh = new THREE.Mesh(new THREE.ConeGeometry(0.26, 0.22, 10, 1, true), shade);
      sh.position.set(tx + 0.8, 2.72, tz);
      g.add(pipe, hood, lamp, sh);
      obstacles.push({ x: tx, z: tz, r: 1.2 });
    }
    scene.add(mergeStatic(g));
  }

  /** 오른쪽 벽: 한글 메뉴판(탭/[E]) + 세로 메뉴 띠 + 음식 액자 */
  private buildWall(scene: THREE.Scene): void {
    const z = WALL_Z - 0.04;
    const board = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 1.7), basic(slotTexture('restaurant/menu-board', menuBoardTexture())));
    board.position.set(8.5, 2.2, z);
    board.rotation.y = Math.PI;
    scene.add(board);
    for (const [x, kind] of [[5.4, 'samgyeopsal'], [11.6, 'ramyeon']] as const) {
      const f = framedFood(x, kind);
      f.position.set(x, 2.1, z);
      f.rotation.y = Math.PI;
      scene.add(f);
    }
    const wood = new THREE.Mesh(new THREE.BoxGeometry(12, 0.9, 0.08), lambert(0x6b4a2c));
    wood.position.set(8.5, 0.45, WALL_Z - 0.05);
    scene.add(wood);

    const glowM = new THREE.Mesh(new THREE.PlaneGeometry(3.7, 2.0), new THREE.MeshBasicMaterial({ color: 0xfff2a8, transparent: true, opacity: 0.3, depthWrite: false }));
    glowM.position.set(8.5, 2.2, z - 0.02);
    glowM.rotation.y = Math.PI;
    glowM.visible = false;
    glowM.name = 'keep';
    scene.add(glowM);
    const hit = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 1.9), new THREE.MeshBasicMaterial());
    hit.position.set(8.5, 2.2, z - 0.05);
    hit.rotation.y = Math.PI;
    hit.visible = false;
    scene.add(hit);
    this.interactables.push({
      id: 'menu',
      verb: 'Read the Menu',
      detail: '(Korean only)',
      at: new THREE.Vector3(8.5, 0, 4.4),
      radius: 2.8,
      anchor: new THREE.Vector3(8.5, 2.2, z),
      glow: glowM,
      tap: [hit],
    });
  }

  /** 입구 입간판 (그림은 데이터로 교체) */
  private buildStandee(scene: THREE.Scene, obstacles: Obstacle[]): void {
    const tex = urlTexture(partner.standeeUrl, standeeTexture());
    const g = new THREE.Group();
    const board = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 1.8), basic(tex, { side: THREE.DoubleSide }));
    board.position.y = 1.0;
    const frame = new THREE.Mesh(new THREE.BoxGeometry(0.96, 1.86, 0.04), lambert(0x3b2a1c));
    frame.position.set(0, 1.0, -0.03);
    g.add(frame, board);
    for (const s of [-1, 1]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.1, 0.5), lambert(0x3b2a1c));
      leg.position.set(s * 0.35, 0.05, 0.2);
      g.add(leg);
    }
    g.position.set(2.2, 0, 3.8);
    g.rotation.y = -Math.PI / 2;
    scene.add(g);
    obstacles.push({ x: 2.2, z: 3.8, r: 0.6 });

    const glow = new THREE.Mesh(new THREE.BoxGeometry(0.5, 2.0, 1.1), new THREE.MeshBasicMaterial({ color: 0xfff2a8, transparent: true, opacity: 0.3, depthWrite: false }));
    glow.position.set(2.2, 1.0, 3.8);
    glow.visible = false;
    glow.name = 'keep';
    scene.add(glow);
    const hit = new THREE.Mesh(new THREE.BoxGeometry(0.6, 2.0, 1.1), new THREE.MeshBasicMaterial());
    hit.position.copy(glow.position);
    hit.visible = false;
    scene.add(hit);
    this.interactables.push({
      id: 'standee',
      zoom: 0.8,
      verb: 'Scan Coupon',
      detail: '(KOIN friend offer)',
      at: new THREE.Vector3(1.0, 0, 3.8),
      radius: 2.0,
      anchor: new THREE.Vector3(2.2, 2.0, 3.8),
      glow,
      tap: [hit],
    });
  }

  private buildNpcs(scene: THREE.Scene, obstacles: Obstacle[]): void {
    const n = this.npcs;
    addNpc(scene, n, 'sara', 10.5, -1.4, facing(0, -1));
    addNpc(scene, n, 'minho', 10.5, -3.6, facing(0, 1));
    addNpc(scene, n, 'sara', 5.5, 3.0, facing(0, -1));
    addNpc(scene, n, 'minho', 13.2, 1.2, facing(-1, 0), { apron: true, apronColor: 0x23262b });
    obstacles.push({ x: 13.2, z: 1.2, r: 0.4 });
  }
}

// ---------- 기본 그림 (데이터에 그림 주소가 없을 때) ----------

function signTexture(): THREE.CanvasTexture {
  return canvasTex(1024, 192, (g) => {
    g.fillStyle = '#2b1d15';
    g.fillRect(0, 0, 1024, 192);
    g.fillStyle = '#f2d9a6';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.font = `900 100px ${KO}`;
    g.fillText(partner.ko, 330, 96, 560);
    g.font = `800 42px ${EN}`;
    g.textAlign = 'left';
    g.fillText(partner.name.toUpperCase(), 640, 96, 350);
  });
}

function standeeTexture(): THREE.CanvasTexture {
  return canvasTex(512, 1024, (g) => {
    g.fillStyle = '#fff3d6';
    g.fillRect(0, 0, 512, 1024);
    g.fillStyle = '#8c2f2f';
    g.fillRect(0, 0, 512, 170);
    g.fillStyle = '#ffffff';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.font = `900 84px ${KO}`;
    g.fillText(partner.ko, 256, 86, 470);
    g.fillStyle = '#2b1d15';
    g.font = `800 52px ${EN}`;
    g.fillText('WELCOME', 256, 300);
    g.font = `700 36px ${EN}`;
    g.fillText('Show KOIN, get a', 256, 700, 470);
    g.fillText('free soft drink', 256, 750, 470);
    g.fillStyle = '#ffd166';
    g.fillRect(96, 820, 320, 100);
    g.fillStyle = '#2b1d15';
    g.font = `900 46px ${KO}`;
    g.fillText('쿠폰 · COUPON', 256, 870, 300);
    // 가상 음식 일러스트: 불판 위 고기
    g.fillStyle = '#3a3a40';
    g.beginPath();
    g.arc(256, 500, 130, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#e59a8a';
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      g.save();
      g.translate(256 + Math.cos(a) * 60, 500 + Math.sin(a) * 60);
      g.rotate(a + 0.6);
      g.fillRect(-45, -14, 90, 28);
      g.restore();
    }
  });
}
