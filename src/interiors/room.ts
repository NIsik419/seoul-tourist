import * as THREE from 'three';

/**
 * 가게 내부 공통 3D: 바닥·벽·천장 조명 + 칸 수를 바꿀 수 있는 선반.
 * 좌표: 선반 정면이 +z, 카메라는 +z 쪽에서 -z 를 본다. 바닥 y=0.
 * 나중에 GLB 로 교체될 임시 도형.
 */
export interface ShopRoomOptions {
  accent: number;
  wall?: number;
  floor?: number;
  background?: number;
  /** 밝은 매장 조명 (1 = 기본) */
  brightness?: number;
}

export function createShopRoom(opts: ShopRoomOptions): THREE.Scene {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(opts.background ?? 0xf6eef2);
  const b = opts.brightness ?? 1;
  scene.add(new THREE.HemisphereLight(0xffffff, 0xb4bab6, 2.2 * b));
  const key = new THREE.DirectionalLight(0xffffff, 1.1 * b);
  key.position.set(2, 5, 6);
  scene.add(key);

  const wallMat = new THREE.MeshLambertMaterial({ color: opts.wall ?? 0xfaf6f7 });
  const accentMat = new THREE.MeshLambertMaterial({ color: opts.accent });

  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(16, 14).rotateX(-Math.PI / 2),
    new THREE.MeshLambertMaterial({ color: opts.floor ?? 0xe4dcd6 }),
  );
  floor.position.z = 4;
  const back = new THREE.Mesh(new THREE.PlaneGeometry(16, 6), wallMat);
  back.position.set(0, 3, -0.45);
  // 벽 아래 색 띠 (브랜드 디자인이 아닌 일반 장식)
  const stripe = new THREE.Mesh(new THREE.PlaneGeometry(16, 0.25), accentMat);
  stripe.position.set(0, 0.35, -0.44);
  const ceiling = new THREE.Mesh(new THREE.PlaneGeometry(16, 14).rotateX(Math.PI / 2), wallMat);
  ceiling.position.set(0, 4.2, 4);

  // 천장 조명 줄
  const lightMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const lightGeo = new THREE.PlaneGeometry(3, 0.18).rotateX(Math.PI / 2);
  for (const z of [0.8, 3, 5.2]) {
    const l = new THREE.Mesh(lightGeo, lightMat);
    l.position.set(0, 4.19, z);
    scene.add(l);
  }
  scene.add(floor, back, stripe, ceiling);
  return scene;
}

export interface ShelfLayout {
  cols: number;
  rows: number;
}

/** 칸 단위 선반. 세로 화면이면 2열×3행, 가로 화면이면 3열×2행처럼 다시 배치할 수 있다. */
export class Shelf {
  readonly group = new THREE.Group();
  layout: ShelfLayout = { cols: 0, rows: 0 };
  private readonly boards: THREE.Mesh[] = [];
  private readonly sides: THREE.Mesh[] = [];
  private readonly backPanel: THREE.Mesh;
  private readonly rails: THREE.Mesh[] = [];
  private static readonly THICK = 0.04;
  private static readonly DEPTH = 0.42;

  constructor(
    private readonly cellW: number,
    private readonly cellH: number,
    private readonly baseY: number,
    maxRows: number,
    color: number,
    /** 선반 판 앞에 붙는 가격표 레일 색 (없으면 안 붙임) */
    railColor?: number,
  ) {
    const mat = new THREE.MeshLambertMaterial({ color });
    if (railColor !== undefined) {
      const railMat = new THREE.MeshLambertMaterial({ color: railColor });
      const railGeo = new THREE.BoxGeometry(1, 0.07, 0.015);
      for (let i = 0; i <= maxRows; i++) {
        const r = new THREE.Mesh(railGeo, railMat);
        this.rails.push(r);
        this.group.add(r);
      }
    }
    const boardGeo = new THREE.BoxGeometry(1, Shelf.THICK, Shelf.DEPTH);
    for (let i = 0; i <= maxRows; i++) {
      const b = new THREE.Mesh(boardGeo, mat);
      this.boards.push(b);
      this.group.add(b);
    }
    const sideGeo = new THREE.BoxGeometry(Shelf.THICK, 1, Shelf.DEPTH);
    for (let i = 0; i < 2; i++) {
      const s = new THREE.Mesh(sideGeo, mat);
      this.sides.push(s);
      this.group.add(s);
    }
    this.backPanel = new THREE.Mesh(
      new THREE.PlaneGeometry(1, 1),
      new THREE.MeshLambertMaterial({ color: new THREE.Color(color).multiplyScalar(0.92) }),
    );
    this.backPanel.position.z = -Shelf.DEPTH / 2;
    this.group.add(this.backPanel);
  }

  setLayout(layout: ShelfLayout): void {
    this.layout = { ...layout };
    const w = layout.cols * this.cellW + 0.1;
    const h = layout.rows * this.cellH;
    this.boards.forEach((b, i) => {
      b.visible = i <= layout.rows;
      b.scale.x = w;
      b.position.set(0, this.baseY + i * this.cellH, 0);
    });
    this.rails.forEach((r, i) => {
      r.visible = i <= layout.rows;
      r.scale.x = w;
      r.position.set(0, this.baseY + i * this.cellH - 0.02, Shelf.DEPTH / 2 + 0.008);
    });
    // 맨 아래 판 밑으로 바닥까지 내려가는 옆판
    const sideH = this.baseY + h + 0.1;
    this.sides.forEach((s, i) => {
      s.scale.y = sideH;
      s.position.set((i === 0 ? -1 : 1) * (w / 2), sideH / 2, 0);
    });
    this.backPanel.scale.set(w, sideH, 1);
    this.backPanel.position.y = sideH / 2;
  }

  /** 위 왼쪽부터 index 순서. 상품 바닥이 닿는 지점 */
  cellBase(index: number, out: THREE.Vector3): THREE.Vector3 {
    const { cols, rows } = this.layout;
    const c = index % cols;
    const rTop = Math.floor(index / cols);
    const r = rows - 1 - rTop;
    return out.set(
      (c - (cols - 1) / 2) * this.cellW,
      this.baseY + r * this.cellH + Shelf.THICK / 2,
      0.02,
    );
  }

  get width(): number {
    return this.layout.cols * this.cellW + 0.1;
  }

  get top(): number {
    return this.baseY + this.layout.rows * this.cellH;
  }
}

/** 선반이 화면의 어느 영역에 들어갈지 (0..1, 화면 비율) */
export interface ShelfFrame {
  fracW: number;
  fracH: number;
  centerFromLeft: number;
  centerFromTop: number;
}

/**
 * 정면을 똑바로 보는 카메라로 선반 전체가 frame 영역에 들어가게 위치를 구한다.
 * 카메라는 out 위치에서 (out.x, out.y, 0) 을 바라보면 된다.
 */
export function fitShelfCamera(
  cam: THREE.PerspectiveCamera,
  shelf: Shelf,
  baseY: number,
  frame: ShelfFrame,
  out: THREE.Vector3,
  /** 선반 위 소품(헤더 등) 높이 */
  extraTop = 0,
): THREE.Vector3 {
  const tanV = Math.tan(THREE.MathUtils.degToRad(cam.fov / 2));
  const bottom = baseY - 0.25;
  const top = shelf.top + 0.1 + extraTop;
  const needW = shelf.width + 0.3;
  const dist = Math.max(
    needW / (2 * tanV * cam.aspect * frame.fracW),
    (top - bottom) / (2 * tanV * frame.fracH),
  );
  const visH = 2 * dist * tanV;
  const visW = visH * cam.aspect;
  return out.set(
    (0.5 - frame.centerFromLeft) * visW,
    (top + bottom) / 2 - (0.5 - frame.centerFromTop) * visH,
    dist,
  );
}
