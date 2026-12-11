import * as THREE from 'three';
import { VARIETY } from '../config';
import { BudgetGame } from '../minigames/budgetGame';
import { BUDGET, GAME_SECONDS, SHOP_ITEMS, formatWon, type ShopItem } from '../minigames/varietyItems';
import { BudgetHud } from '../ui/budgetHud';
import type { Spot } from '../world/spots';
import type { Experience, ExperienceContext } from './experience';
import { Shelf, createShopRoom, fitShelfCamera } from './room';
import { TapPicker } from './tapPicker';

interface ItemView {
  data: ShopItem;
  group: THREE.Group;
  hitbox: THREE.Mesh;
  home: THREE.Vector3;
  /** 1 = 선반에 있음, 0 = 장바구니로 감 */
  shown: number;
  /** 예산 초과로 탭했을 때 흔들림 */
  shake: number;
}

const EMOJI_FONT = '"Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif';
const TEXT_FONT = 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';

/**
 * 생활용품 가게: 60초 안에 ₩10,000 로 여행 필수품 담기.
 * 규칙은 BudgetGame, 화면 글자는 BudgetHud, 여기서는 3D 선반과 탭 연결만.
 */
export class VarietyStore implements Experience {
  readonly title: string;
  readonly subtitle = 'Budget challenge';
  readonly scene: THREE.Scene;
  /** 가게 안 K-pop 풍 배경음 + 아주 작은 바깥 소리 */
  readonly mix = { shop: 0.45, ambience: 0.06 };
  readonly camera = new THREE.PerspectiveCamera(48, 1, 0.1, 30);

  private readonly shelf: Shelf;
  private readonly views: ItemView[];
  private readonly picker: TapPicker;
  private readonly game = new BudgetGame(SHOP_ITEMS, BUDGET, GAME_SECONDS);
  private readonly camBase = new THREE.Vector3();
  private hud: BudgetHud | null = null;
  private ctx: ExperienceContext | null = null;

  constructor(canvas: HTMLCanvasElement, spot: Spot) {
    this.title = spot.label;
    this.scene = createShopRoom({ accent: spot.color, background: 0xfbf6ea, wall: 0xfdfaf2, floor: 0xd9d2c3 });
    this.shelf = new Shelf(VARIETY.cellW, VARIETY.cellH, VARIETY.shelfBaseY, 4, 0xf3efe6);
    this.scene.add(this.shelf.group);

    const hitMat = new THREE.MeshBasicMaterial();
    const hitGeo = new THREE.BoxGeometry(VARIETY.cellW * 0.92, VARIETY.cellH * 0.9, 0.4);
    this.views = SHOP_ITEMS.map((data) => {
      const group = buildItem(data);
      const hitbox = new THREE.Mesh(hitGeo, hitMat);
      hitbox.visible = false;
      hitbox.position.y = VARIETY.cellH * 0.45;
      group.add(hitbox);
      this.scene.add(group);
      return { data, group, hitbox, home: new THREE.Vector3(), shown: 1, shake: 0 };
    });

    this.picker = new TapPicker(canvas, this.camera, (hit, x, y) => this.onTap(hit, x, y));
    this.syncTargets();
  }

  enter(ctx: ExperienceContext): void {
    this.ctx = ctx;
    this.game.reset();
    this.syncTargets();
    const hud = new BudgetHud(ctx.content, SHOP_ITEMS, BUDGET, GAME_SECONDS);
    hud.onStart = () => this.start();
    hud.onAgain = () => this.start();
    hud.onDone = () => ctx.exit();
    hud.onCheckout = () => {
      this.game.checkout();
      this.finish(false);
    };
    hud.onRemove = (item) => {
      if (this.game.remove(item)) this.afterBasketChange();
    };
    this.hud = hud;
    ctx.setSubtitle(this.subtitle);
    this.picker.attach();
  }

  leave(): void {
    this.picker.detach();
    this.game.reset();
    for (const v of this.views) {
      v.shown = 1;
      v.shake = 0;
    }
    this.syncTargets();
    this.hud = null;
    this.ctx = null;
  }

  update(dt: number, time: number): void {
    if (this.game.update(dt)) this.finish(true);
    if (this.game.phase === 'playing') this.hud?.updateStatus(this.game.timeLeft, this.game.left);

    const k = 1 - Math.exp(-14 * dt);
    for (const v of this.views) {
      const target = this.game.has(v.data) ? 0 : 1;
      v.shown += (target - v.shown) * k;
      v.shake = Math.max(0, v.shake - dt * 2.5);
      const g = v.group;
      g.visible = v.shown > 0.02;
      g.scale.setScalar(Math.max(0.001, v.shown));
      g.position.copy(v.home);
      g.position.y += (1 - v.shown) * 0.3; // 위로 쏙 빠지는 느낌
      g.rotation.z = Math.sin(time * 40) * 0.12 * v.shake;
    }

    this.camera.position.set(this.camBase.x + Math.sin(time * 0.35) * 0.04, this.camBase.y, this.camBase.z);
    this.camera.lookAt(this.camBase.x, this.camBase.y, 0);
  }

  resize(width: number, height: number): void {
    const portrait = width < height;
    const layout = portrait ? { cols: 3, rows: 4 } : { cols: 4, rows: 3 };
    if (layout.cols !== this.shelf.layout.cols) {
      this.shelf.setLayout(layout);
      this.views.forEach((v, i) => this.shelf.cellBase(i, v.home));
    }
    const cam = this.camera;
    cam.aspect = width / height;
    cam.fov = portrait ? 50 : 40;
    cam.updateProjectionMatrix();
    // 세로: 위 상태줄과 아래 장바구니 사이 / 가로: 아래 장바구니 위
    fitShelfCamera(
      cam,
      this.shelf,
      VARIETY.shelfBaseY,
      portrait
        ? { fracW: 0.94, fracH: 0.6, centerFromLeft: 0.5, centerFromTop: 0.5 }
        : { fracW: 0.9, fracH: 0.68, centerFromLeft: 0.5, centerFromTop: 0.49 },
      this.camBase,
    );
  }

  private start(): void {
    this.game.start();
    this.hud?.showPlaying();
    this.afterBasketChange();
    this.ctx?.setSubtitle('Grab travel must-haves!');
  }

  private finish(timeUp: boolean): void {
    if (!this.hud) return;
    this.hud.showResult(this.game.result(), timeUp);
    this.ctx?.setSubtitle(this.subtitle);
  }

  private onTap(hit: THREE.Object3D | null, x: number, y: number): void {
    const v = this.views.find((it) => it.hitbox === hit);
    if (!v || !this.hud) return;
    const r = this.game.add(v.data);
    if (r === 'ok') {
      this.hud.pop(`${v.data.emoji} −${formatWon(v.data.price)}`, 'good', x, y);
      this.afterBasketChange();
    } else if (r === 'over-budget') {
      v.shake = 1;
      this.hud.pop('Over budget!', 'bad', x, y);
    }
  }

  private afterBasketChange(): void {
    this.hud?.setBasket(this.game.basket);
    this.hud?.updateStatus(this.game.timeLeft, this.game.left);
    this.syncTargets();
  }

  /** 장바구니에 담긴 상품은 탭 대상에서 뺀다 (Raycaster 는 visible 을 안 봄) */
  private syncTargets(): void {
    this.picker.targets = this.views.filter((v) => !this.game.has(v.data)).map((v) => v.hitbox);
  }
}

// ---------- 임시 상품 상자 (나중에 GLB 로 교체) ----------

function buildItem(item: ShopItem): THREE.Group {
  const g = new THREE.Group();
  g.name = `item:${item.id}`;
  const d = 0.14;
  const side = new THREE.MeshLambertMaterial({ color: item.color });
  const front = new THREE.MeshLambertMaterial({ map: makeItemTexture(item) });
  const box = new THREE.Mesh(new THREE.BoxGeometry(item.w, item.h, d), [side, side, side, side, front, side]);
  box.position.y = item.h / 2;
  g.add(box);
  return g;
}

function makeItemTexture(item: ShopItem): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = THREE.MathUtils.clamp(Math.round((256 * item.h) / item.w), 128, 512);
  const c = canvas.getContext('2d')!;
  const W = canvas.width;
  const H = canvas.height;
  c.fillStyle = '#' + item.color.toString(16).padStart(6, '0');
  c.fillRect(0, 0, W, H);
  c.textAlign = 'center';
  c.textBaseline = 'middle';

  const emojiSize = Math.min(W * 0.55, H * 0.45);
  c.font = `${emojiSize}px ${EMOJI_FONT}`;
  c.fillText(item.emoji, W / 2, H * 0.38);

  c.fillStyle = '#2b2d42';
  c.font = `700 ${Math.min(30, H * 0.1)}px ${TEXT_FONT}`;
  c.fillText(item.name, W / 2, H * 0.7, W - 16);

  // 가격표 띠
  const tagH = Math.max(36, H * 0.16);
  c.fillStyle = '#ffd166';
  c.fillRect(0, H - tagH, W, tagH);
  c.fillStyle = '#2b2d42';
  c.font = `800 ${tagH * 0.62}px ${TEXT_FONT}`;
  c.fillText(formatWon(item.price), W / 2, H - tagH / 2 + 2, W - 12);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 2;
  return tex;
}
