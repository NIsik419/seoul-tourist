import * as THREE from 'three';
import { COSMETICS, EXPERIENCE } from '../config';
import { ScanSheet } from '../ui/scanSheet';
import type { Spot } from '../world/spots';
import { PRODUCTS, SCAN_FOOTNOTE, type Product, type ProductShape } from './cosmeticsData';
import type { Experience, ExperienceContext } from './experience';
import { Shelf, createShopRoom } from './room';

interface ProductItem {
  data: Product;
  group: THREE.Group;
  /** 탭 판정용 투명 상자 (칸 크기). 얇은 상품도 손가락으로 쉽게 고르게 */
  hitbox: THREE.Mesh;
  home: THREE.Vector3;
  pick: number;
}

const KO_FONT = '"Apple SD Gothic Neo", "Noto Sans KR", "Noto Sans CJK KR", "Malgun Gothic", sans-serif';

/**
 * 화장품 가게 내부: 한글만 적힌 상품을 탭 → "Scan with KOIN" → 영어 설명 카드.
 * KOIN AI 카메라 기능 소개용 데모 (실제 카메라·인식 없음).
 */
export class CosmeticsShop implements Experience {
  readonly title: string;
  readonly subtitle = 'Tap any product on the shelf';
  readonly scene: THREE.Scene;
  readonly camera = new THREE.PerspectiveCamera(48, 1, 0.1, 30);

  private readonly shelf: Shelf;
  private readonly items: ProductItem[];
  private readonly hitboxes: THREE.Mesh[];
  private readonly raycaster = new THREE.Raycaster();
  private readonly ndc = new THREE.Vector2();
  private readonly camBase = new THREE.Vector3();
  private readonly tmp = new THREE.Vector3();
  private selected: ProductItem | null = null;
  private readonly scanned = new Set<string>();
  private ctx: ExperienceContext | null = null;
  private sheet: ScanSheet | null = null;
  private scanTimer = 0;
  private down: { id: number; x: number; y: number } | null = null;

  constructor(
    private readonly canvas: HTMLCanvasElement,
    spot: Spot,
  ) {
    this.title = spot.label;
    this.scene = createShopRoom({ accent: spot.color });
    this.shelf = new Shelf(COSMETICS.cellW, COSMETICS.cellH, COSMETICS.shelfBaseY, 3, 0xffffff);
    this.scene.add(this.shelf.group);

    const hitMat = new THREE.MeshBasicMaterial();
    const hitGeo = new THREE.BoxGeometry(COSMETICS.cellW * 0.9, COSMETICS.cellH * 0.9, 0.5);
    this.items = PRODUCTS.map((data) => {
      const group = buildProduct(data);
      const hitbox = new THREE.Mesh(hitGeo, hitMat);
      hitbox.visible = false; // Raycaster 는 visible 을 보지 않으므로 그대로 맞는다
      hitbox.position.y = COSMETICS.cellH * 0.45;
      group.add(hitbox);
      this.scene.add(group);
      return { data, group, hitbox, home: new THREE.Vector3(), pick: 0 };
    });
    this.hitboxes = this.items.map((i) => i.hitbox);
  }

  enter(ctx: ExperienceContext): void {
    this.ctx = ctx;
    this.sheet = new ScanSheet(ctx.content, SCAN_FOOTNOTE);
    this.sheet.onScan(() => this.scan());
    this.sheet.onClose(() => this.select(null));
    this.updateSubtitle();
    this.canvas.addEventListener('pointerdown', this.onDown);
    this.canvas.addEventListener('pointerup', this.onUp);
    this.canvas.addEventListener('pointercancel', this.onCancel);
  }

  leave(): void {
    window.clearTimeout(this.scanTimer);
    this.canvas.removeEventListener('pointerdown', this.onDown);
    this.canvas.removeEventListener('pointerup', this.onUp);
    this.canvas.removeEventListener('pointercancel', this.onCancel);
    this.select(null);
    for (const it of this.items) it.pick = 0;
    this.sheet = null;
    this.ctx = null;
  }

  update(dt: number, time: number): void {
    const k = 1 - Math.exp(-12 * dt);
    for (const it of this.items) {
      const target = it === this.selected ? 1 : 0;
      it.pick += (target - it.pick) * k;
      const g = it.group;
      g.position.copy(it.home);
      g.position.z += it.pick * COSMETICS.pickForward;
      g.position.y += it.pick * 0.06;
      g.scale.setScalar(1 + it.pick * (COSMETICS.pickScale - 1));
      g.rotation.y = it.pick * Math.sin(time * 1.8) * 0.25;
    }
    // 아주 약한 카메라 흔들림 (정지 화면처럼 안 보이게)
    this.camera.position.set(
      this.camBase.x + Math.sin(time * 0.35) * 0.05,
      this.camBase.y + Math.sin(time * 0.5) * 0.02,
      this.camBase.z,
    );
    this.camera.lookAt(this.camBase.x, this.camBase.y, 0);
  }

  resize(width: number, height: number): void {
    const portrait = width < height;
    const layout = portrait ? { cols: 2, rows: 3 } : { cols: 3, rows: 2 };
    if (layout.cols !== this.shelf.layout.cols) {
      this.shelf.setLayout(layout);
      this.items.forEach((it, i) => this.shelf.cellBase(i, it.home));
    }

    const cam = this.camera;
    cam.aspect = width / height;
    cam.fov = portrait ? 50 : 42;
    cam.updateProjectionMatrix();

    // 선반이 들어갈 화면 영역: 세로는 위쪽(아래는 시트), 가로는 왼쪽(오른쪽은 시트)
    const fracW = portrait ? 0.9 : 0.5;
    const fracH = portrait ? 0.52 : 0.78;
    const centerFromLeft = portrait ? 0.5 : 0.3;
    const centerFromTop = portrait ? 0.36 : 0.54;

    const tanV = Math.tan(THREE.MathUtils.degToRad(cam.fov / 2));
    const bottom = COSMETICS.shelfBaseY - 0.25;
    const top = this.shelf.top + 0.1;
    const needW = this.shelf.width + 0.3;
    const dist = Math.max(needW / (2 * tanV * cam.aspect * fracW), (top - bottom) / (2 * tanV * fracH));
    const visH = 2 * dist * tanV;
    const visW = visH * cam.aspect;
    this.camBase.set(
      (0.5 - centerFromLeft) * visW,
      (top + bottom) / 2 - (0.5 - centerFromTop) * visH,
      dist,
    );
  }

  // ---------- 탭 ----------
  private readonly onDown = (e: PointerEvent) => {
    if (!e.isPrimary) return;
    this.down = { id: e.pointerId, x: e.clientX, y: e.clientY };
  };

  private readonly onCancel = () => {
    this.down = null;
  };

  private readonly onUp = (e: PointerEvent) => {
    const d = this.down;
    this.down = null;
    if (!d || d.id !== e.pointerId) return;
    if (Math.hypot(e.clientX - d.x, e.clientY - d.y) > EXPERIENCE.tapSlopPx) return;
    if (this.sheet?.current === 'scanning') return;
    this.select(this.pickAt(e.clientX, e.clientY));
  };

  private pickAt(clientX: number, clientY: number): ProductItem | null {
    const rect = this.canvas.getBoundingClientRect();
    this.ndc.set(((clientX - rect.left) / rect.width) * 2 - 1, -((clientY - rect.top) / rect.height) * 2 + 1);
    this.raycaster.setFromCamera(this.ndc, this.camera);
    const hit = this.raycaster.intersectObjects(this.hitboxes, false)[0];
    return hit ? this.items.find((it) => it.hitbox === hit.object) ?? null : null;
  }

  private select(item: ProductItem | null): void {
    window.clearTimeout(this.scanTimer);
    this.selected = item;
    if (!this.sheet) return;
    if (item) this.sheet.showLabel(item.data);
    else this.sheet.hide();
  }

  private scan(): void {
    const item = this.selected;
    const sheet = this.sheet;
    if (!item || !sheet) return;
    const p = this.tmp.copy(item.group.position);
    p.y += COSMETICS.cellH * 0.4;
    p.project(this.camera);
    const rect = this.canvas.getBoundingClientRect();
    sheet.showScanning((p.x * 0.5 + 0.5) * rect.width, (-p.y * 0.5 + 0.5) * rect.height);
    this.scanTimer = window.setTimeout(() => {
      if (this.selected !== item || this.sheet !== sheet) return;
      this.scanned.add(item.data.id);
      sheet.showResult();
      this.updateSubtitle();
    }, COSMETICS.scanMs);
  }

  private updateSubtitle(): void {
    const n = this.scanned.size;
    if (!this.ctx) return;
    if (n === 0) this.ctx.setSubtitle(this.subtitle);
    else this.ctx.setSubtitle(`Scanned ${n} of ${this.items.length} · Exit when you're ready`);
  }
}

// ---------- 임시 상품 도형 (나중에 GLB 로 교체) ----------

const SHAPES: Record<ProductShape, { w: number; h: number; d: number }> = {
  tube: { w: 0.2, h: 0.42, d: 0.07 },
  box: { w: 0.34, h: 0.34, d: 0.12 },
  jar: { w: 0.34, h: 0.2, d: 0.3 },
  pouch: { w: 0.3, h: 0.42, d: 0.02 },
  bottle: { w: 0.14, h: 0.3, d: 0.14 },
};

function buildProduct(p: Product): THREE.Group {
  const g = new THREE.Group();
  g.name = `product:${p.id}`;
  const s = SHAPES[p.shape];
  const side = new THREE.MeshLambertMaterial({ color: p.color });
  const front = new THREE.MeshLambertMaterial({ map: makeLabelTexture(p, s.w, s.h) });
  // BoxGeometry 면 순서: +x, -x, +y, -y, +z(정면), -z
  const body = new THREE.Mesh(new THREE.BoxGeometry(s.w, s.h, s.d), [side, side, side, side, front, side]);
  const capMat = new THREE.MeshLambertMaterial({ color: new THREE.Color(p.ink) });

  let bodyY = s.h / 2;
  if (p.shape === 'tube') {
    // 뚜껑이 아래로 가게 세워 둔 튜브
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.06, 12), capMat);
    cap.position.y = 0.03;
    g.add(cap);
    bodyY += 0.06;
  } else if (p.shape === 'jar') {
    const lid = new THREE.Mesh(new THREE.BoxGeometry(s.w + 0.02, 0.06, s.d + 0.02), capMat);
    lid.position.y = s.h + 0.03;
    g.add(lid);
  } else if (p.shape === 'bottle') {
    const cap = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.1, 0.08), capMat);
    cap.position.y = s.h + 0.05;
    g.add(cap);
  } else if (p.shape === 'pouch') {
    body.rotation.x = -0.12; // 뒤로 살짝 기댄 마스크팩
  }
  body.position.y = bodyY;
  g.add(body);
  return g;
}

function makeLabelTexture(p: Product, w: number, h: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = THREE.MathUtils.clamp(Math.round((256 * h) / w), 128, 512);
  const c = canvas.getContext('2d')!;
  const W = canvas.width;
  const H = canvas.height;
  c.fillStyle = p.label;
  c.fillRect(0, 0, W, H);
  c.fillStyle = p.ink;
  c.fillRect(0, H * 0.06, W, 6);
  c.fillRect(0, H * 0.94 - 6, W, 6);

  // 한글 이름: 띄어쓰기 단위로 줄바꿈, 칸에 맞춰 글자 크기
  const lines = p.ko.split(' ');
  const longest = Math.max(...lines.map((l) => l.length));
  let size = Math.min(W / (longest * 1.05), (H * 0.5) / lines.length, 96);
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.font = `800 ${size}px ${KO_FONT}`;
  const lineH = size * 1.15;
  const startY = H * 0.45 - ((lines.length - 1) * lineH) / 2;
  lines.forEach((line, i) => c.fillText(line, W / 2, startY + i * lineH, W - 16));

  size = Math.max(18, Math.min(size * 0.42, 30));
  c.font = `600 ${size}px ${KO_FONT}`;
  c.globalAlpha = 0.8;
  c.fillText(p.koSub, W / 2, H * 0.8, W - 20);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 2;
  return tex;
}
