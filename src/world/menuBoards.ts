import * as THREE from 'three';
import { BUILDING_FRONT_Z, inStreet } from '../config';
import { drawFood, FOODS } from './foodArt';
import type { Obstacle } from './stalls';

const KO_FONT = '"Apple SD Gothic Neo", "Noto Sans KR", "Noto Sans CJK KR", "Malgun Gothic", sans-serif';
const COLS = 4;
const ROWS = 2;
const CELL_W = 256;
const CELL_H = 512;

/**
 * 식당 앞 메뉴 입간판(A자형)과 가게 벽 음식 포스터.
 * 그림은 foodArt.ts 에서 직접 그린 일러스트. 아틀라스 1장 + 합친 메쉬 1개 = 드로우콜 1.
 */
export interface MenuBoards {
  mesh: THREE.Mesh;
  obstacles: Obstacle[];
}

/** 입간판 자리: 스팟 입구(±4m), 노점, 편의점 테라스, 버스킹 광장을 피해서 */
const BOARDS: { x: number; side: 1 | -1; front: number; back: number }[] = [
  { x: -52, side: 1, front: 0, back: 1 },
  { x: -47, side: -1, front: 3, back: 2 },
  { x: -21, side: -1, front: 4, back: 0 },
  { x: -6, side: 1, front: 6, back: 3 },
  { x: 21, side: -1, front: 2, back: 4 },
  { x: 6, side: -1, front: 1, back: 5 },
  { x: 20, side: 1, front: 5, back: 6 },
  { x: 53, side: 1, front: 7, back: 1 },
];

/** 가게 정면 포스터 (길을 바라봄) */
const POSTERS: { x: number; side: 1 | -1; cell: number }[] = [
  { x: -55, side: 1, cell: 2 },
  { x: -54, side: -1, cell: 0 },
  { x: -8, side: 1, cell: 1 },
  { x: -4, side: 1, cell: 4 },
  { x: 18, side: 1, cell: 3 },
  { x: 23, side: -1, cell: 5 },
  { x: 7.5, side: -1, cell: 6 },
  { x: 56, side: -1, cell: 7 },
];

export function createMenuBoards(): MenuBoards {
  const tex = new THREE.CanvasTexture(drawAtlas());
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;

  const pos: number[] = [];
  const uv: number[] = [];
  const idx: number[] = [];
  const uvRect = (cell: number) => {
    const col = cell % COLS;
    const row = Math.floor(cell / COLS);
    return { u0: col / COLS, u1: (col + 1) / COLS, vt: 1 - row / ROWS, vb: 1 - (row + 1) / ROWS };
  };
  /** 네 꼭짓점(왼아래, 오른아래, 오른위, 왼위)을 반시계로 넣으면 앞면 */
  const quad = (bl: number[], br: number[], tr: number[], tl: number[], cell: number) => {
    const r = uvRect(cell);
    const base = pos.length / 3;
    pos.push(...bl, ...br, ...tr, ...tl);
    uv.push(r.u0, r.vb, r.u1, r.vb, r.u1, r.vt, r.u0, r.vt);
    idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
  };

  const obstacles: Obstacle[] = [];
  const W = 0.62;
  const H = 1.15;
  const LEAN = 0.24;
  for (const b of BOARDS.filter((b) => inStreet(b.x))) {
    const z = b.side * (BUILDING_FRONT_Z - 0.9);
    const zl = z - W / 2;
    const zr = z + W / 2;
    // 앞면: 다가오는 사람(-x 쪽)을 보고 위가 뒤로 기운다
    quad([b.x - LEAN, 0, zl], [b.x - LEAN, 0, zr], [b.x, H, zr], [b.x, H, zl], b.front);
    // 뒷면: 지나온 뒤(+x 쪽)에서 보임
    quad([b.x + LEAN, 0, zr], [b.x + LEAN, 0, zl], [b.x, H, zl], [b.x, H, zr], b.back);
    obstacles.push({ x: b.x, z, r: 0.45 });
  }

  const PW = 1.0;
  const PH = 2.0;
  for (const p of POSTERS.filter((p) => inStreet(p.x))) {
    const z = p.side * (BUILDING_FRONT_Z - 0.03);
    // 길 가운데 쪽을 본다: +z 쪽 건물은 -z 를, -z 쪽 건물은 +z 를
    const xl = p.x + (p.side * PW) / 2;
    const xr = p.x - (p.side * PW) / 2;
    quad([xl, 0.7, z], [xr, 0.7, z], [xr, 0.7 + PH, z], [xl, 0.7 + PH, z], p.cell);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx);
  geo.computeBoundingSphere();
  // 조명 영향 없이 살짝 어둡게 (밤거리에서 너무 튀지 않게)
  const mesh = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: tex, color: 0xe6e6e6 }));
  mesh.name = 'menuBoards';
  return { mesh, obstacles };
}

function drawAtlas(): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = CELL_W * COLS;
  c.height = CELL_H * ROWS;
  const g = c.getContext('2d')!;
  FOODS.forEach((f, i) => {
    const x0 = (i % COLS) * CELL_W;
    const y0 = Math.floor(i / COLS) * CELL_H;
    // 칠판 테두리 + 밝은 종이
    g.fillStyle = '#3d2c1e';
    g.fillRect(x0, y0, CELL_W, CELL_H);
    g.fillStyle = f.bg;
    g.fillRect(x0 + 12, y0 + 12, CELL_W - 24, CELL_H - 24);
    // 위 띠
    g.fillStyle = '#d62828';
    g.fillRect(x0 + 12, y0 + 12, CELL_W - 24, 46);
    g.fillStyle = '#ffffff';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.font = `800 26px ${KO_FONT}`;
    g.fillText('오늘의 메뉴', x0 + CELL_W / 2, y0 + 36);

    drawFood(g, f.kind, x0 + CELL_W / 2, y0 + 170, 220);

    g.fillStyle = '#2b2d42';
    g.font = `900 64px ${KO_FONT}`;
    g.fillText(f.ko, x0 + CELL_W / 2, y0 + 318, CELL_W - 36);
    g.fillStyle = '#5c677d';
    g.font = `700 22px ${KO_FONT}`;
    g.fillText(f.en, x0 + CELL_W / 2, y0 + 368, CELL_W - 36);
    // 가격 리본
    g.fillStyle = '#ffd166';
    g.fillRect(x0 + 34, y0 + 400, CELL_W - 68, 56);
    g.fillStyle = '#2b2d42';
    g.font = `900 32px ${KO_FONT}`;
    g.fillText(f.price, x0 + CELL_W / 2, y0 + 429, CELL_W - 80);
  });
  return c;
}
