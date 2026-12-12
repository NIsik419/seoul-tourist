import * as THREE from 'three';
import { lambert } from './shopKit';
import { canvasTex } from './oliveArt';
import { drawBox, rng } from './productArt';
import { itemsOf, type CatalogItem, type Shape, type Shop } from './productCatalog';
import { slotCells } from './textureSlot';

/**
 * 가운데 진열대 상품. 상품 16종의 앞면 그림을 아틀라스 한 장에 모아 두고, 모양이 다른 작은 3D 도형(상자·병·단지·파우치·컵)에
 * 칸 하나씩을 입힌다. 재질이 하나라 mergeStatic 이 전부 한 번에 합쳐 드로우콜 1회.
 * 각 칸은 카탈로그 슬롯(products/<slot>)에 이미지가 있으면 그 이미지로 바뀐다.
 */
const COLS = 4;
const ROWS = 4;
const CELL_W = 160;
const CELL_H = 240;

export interface ShelfCell {
  item: CatalogItem;
  rect: [number, number, number, number];
  /** 아틀라스 uv 범위 */
  uv: [number, number, number, number];
}

export interface ShelfAtlas {
  material: THREE.MeshLambertMaterial;
  byShape: Map<Shape, ShelfCell[]>;
}

const SHAPES: Record<Shop, Shape[]> = {
  olive: ['bottle', 'box', 'jar', 'pouch'],
  daso: ['bag', 'box', 'cup', 'bottle'],
};

export function createShelfAtlas(shop: Shop): ShelfAtlas {
  const cells: ShelfCell[] = [];
  // 모양마다 4종: 카탈로그에서 고르게 떨어진 것을 고른다
  SHAPES[shop].forEach((shape, row) => {
    const pool = itemsOf(shop, shape);
    for (let c = 0; c < COLS; c++) {
      const item = pool[Math.floor((c * pool.length) / COLS)];
      const rect: [number, number, number, number] = [c * CELL_W, row * CELL_H, CELL_W, CELL_H];
      cells.push({ item, rect, uv: [rect[0] / (COLS * CELL_W), 1 - (rect[1] + CELL_H) / (ROWS * CELL_H), (rect[0] + CELL_W) / (COLS * CELL_W), 1 - rect[1] / (ROWS * CELL_H)] });
    }
  });
  const tex = canvasTex(COLS * CELL_W, ROWS * CELL_H, (g) => {
    for (const c of cells) drawBox(g, c.rect[0], c.rect[1], CELL_W, CELL_H, c.item); // 앞면 그림은 전부 같은 포장 규칙
  });
  const canvas = tex.image as HTMLCanvasElement;
  for (const c of cells) slotCells(`products/${c.item.slot}`, canvas, [c.rect], () => (tex.needsUpdate = true));
  const byShape = new Map<Shape, ShelfCell[]>();
  SHAPES[shop].forEach((shape, row) => byShape.set(shape, cells.slice(row * COLS, row * COLS + COLS)));
  return { material: new THREE.MeshLambertMaterial({ map: tex }), byShape };
}

const CAP_DARK = 0x2b2b2b;
const CAP_WHITE = 0xf4f4f2;
const CAP_GOLD = 0xcfa24a;

/** 모든 면(또는 원통 앞쪽 절반)이 칸 하나를 보이게 uv 를 다시 매긴다 */
function mapToCell(geo: THREE.BufferGeometry, uv: [number, number, number, number], wrapFront: boolean): THREE.BufferGeometry {
  const a = geo.getAttribute('uv') as THREE.BufferAttribute;
  for (let i = 0; i < a.count; i++) {
    let u = a.getX(i);
    if (wrapFront) u = Math.min(1, Math.max(0, (u - 0.25) * 2)); // 원통 앞 180° 에 칸 전체를 펼친다
    a.setXY(i, uv[0] + u * (uv[2] - uv[0]), uv[1] + a.getY(i) * (uv[3] - uv[1]));
  }
  return geo;
}

export interface ShelfRow {
  /** 줄이 시작하는 x, 상품 간격, 개수 */
  x0: number;
  dx: number;
  count: number;
  /** 바닥 높이와 z. s = 손님이 서는 쪽(+1 또는 -1) */
  y: number;
  z: number;
  s: 1 | -1;
  /** 이 줄에서 쓸 모양 순서 (돌려가며) */
  shapes: Shape[];
  seed: number;
}

/** 진열 한 줄을 group 에 채운다 (모양·크기·돌린 각도가 조금씩 다름) */
export function fillShelfRow(group: THREE.Group, atlas: ShelfAtlas, row: ShelfRow): void {
  const r = rng(row.seed);
  for (let i = 0; i < row.count; i++) {
    const shape = row.shapes[(i + Math.floor(r() * 2)) % row.shapes.length];
    const cells = atlas.byShape.get(shape);
    if (!cells) continue;
    const cell = cells[Math.floor(r() * cells.length)];
    const k = 0.9 + r() * 0.25; // 크기 흔들기
    let mesh: THREE.Mesh;
    let h: number;
    switch (shape) {
      case 'bottle': {
        h = 0.26 * k;
        mesh = new THREE.Mesh(mapToCell(new THREE.CylinderGeometry(0.042, 0.046, h, 10), cell.uv, true), atlas.material);
        break;
      }
      case 'jar': {
        h = 0.1 * k;
        mesh = new THREE.Mesh(mapToCell(new THREE.CylinderGeometry(0.068 * k, 0.068 * k, h, 12), cell.uv, true), atlas.material);
        break;
      }
      case 'cup': {
        h = 0.13 * k;
        mesh = new THREE.Mesh(mapToCell(new THREE.CylinderGeometry(0.07 * k, 0.05 * k, h, 12), cell.uv, true), atlas.material);
        break;
      }
      case 'pouch': {
        h = 0.21 * k;
        mesh = new THREE.Mesh(mapToCell(new THREE.BoxGeometry(0.14 * k, h, 0.03), cell.uv, false), atlas.material);
        break;
      }
      case 'bag': {
        h = 0.22 * k;
        mesh = new THREE.Mesh(mapToCell(new THREE.BoxGeometry(0.17 * k, h, 0.05), cell.uv, false), atlas.material);
        break;
      }
      default: {
        h = 0.17 * k;
        mesh = new THREE.Mesh(mapToCell(new THREE.BoxGeometry(0.14 * k, h, 0.09), cell.uv, false), atlas.material);
      }
    }
    const x = row.x0 + i * row.dx + (r() - 0.5) * 0.03;
    mesh.position.set(x, row.y + h / 2, row.z);
    // 원통은 라벨 가운데(u=0.5)가 -z 쪽이므로 손님이 +z 쪽이면 180° 돌린다. 상자는 살짝 비스듬히
    mesh.rotation.y = (shape === 'bottle' || shape === 'jar' || shape === 'cup' ? (row.s === 1 ? Math.PI : 0) : row.s === 1 ? 0 : Math.PI) + (r() - 0.5) * 0.3;
    if (shape === 'pouch' || shape === 'bag') mesh.rotation.x = -row.s * 0.18;
    group.add(mesh);
    // 뚜껑·마개 (공유 단색 재질 → 같이 합쳐짐)
    const lid = shape === 'bottle' ? [0.03, 0.045, CAP_DARK] : shape === 'jar' ? [0.07 * k, 0.02, CAP_GOLD] : shape === 'cup' ? [0.072 * k, 0.012, CAP_WHITE] : null;
    if (lid) {
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(lid[0], lid[0], lid[1], 10), lambert(lid[2]));
      cap.position.set(x, row.y + h + lid[1] / 2, row.z);
      group.add(cap);
    }
  }
}
