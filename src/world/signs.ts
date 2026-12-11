import * as THREE from 'three';
import { BUILDING_FRONT_Z } from '../config';
import type { Spot } from './spots';
import { buildingLayout, mulberry32 } from './street';

/**
 * 홍대 느낌의 한글 네온 간판 (일반 명사만, 실제 상호·브랜드 없음).
 * 글자는 1024px 텍스처 한 장(아틀라스)에, 간판 전부를 지오메트리 하나로 합쳐 드로우콜 1회.
 * 세로 간판은 건물에서 길 쪽으로 튀어나오고 -x 를 향한다 (카메라가 +x 로 보므로 걸어가면 정면으로 보임).
 */
const ATLAS = 1024;
const KO_FONT = '"Apple SD Gothic Neo", "Noto Sans KR", "Noto Sans CJK KR", "Malgun Gothic", sans-serif';

/** 세로 간판: 한 줄에 한 글자 */
const VERTICAL: { lines: string[]; color: string }[] = [
  { lines: ['노', '래', '방'], color: '#ff4fa3' },
  { lines: ['코', '인', '노', '래', '방'], color: '#36e2ff' },
  { lines: ['치', '킨', '호', '프'], color: '#ffd23f' },
  { lines: ['곱', '창'], color: '#ff7b39' },
  { lines: ['만', '화', '카', '페'], color: '#6cff8f' },
  { lines: ['PC', '방'], color: '#5b9dff' },
  { lines: ['포', '차'], color: '#ff4b4b' },
  { lines: ['네', '일'], color: '#c77dff' },
];

const HORIZONTAL: { text: string; color: string }[] = [
  { text: '떡볶이 · 순대', color: '#ff4b4b' },
  { text: 'LIVE MUSIC ♪', color: '#36e2ff' },
  { text: '24시 감자탕', color: '#ffd23f' },
  { text: '빈티지 옷가게', color: '#ff4fa3' },
  { text: '타로 · 사주', color: '#c77dff' },
  { text: '생맥주 2층', color: '#ff9f43' },
  { text: '카페 & 디저트', color: '#6cff8f' },
  { text: '포토 스튜디오', color: '#5b9dff' },
];

const V_CELL = { w: 128, h: 512 };
const H_CELL = { w: 512, h: 128 };

export interface SignOptions {
  /** 이 x 범위(같은 쪽)에는 가로 간판을 달지 않는다 (편의점 등) */
  keepClear: { x: number; side: 1 | -1; halfWidth: number }[];
}

export function createSigns(spots: Spot[], opts: SignOptions): THREE.Mesh {
  const tex = new THREE.CanvasTexture(drawAtlas());
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;

  const pos: number[] = [];
  const uv: number[] = [];
  const idx: number[] = [];
  const quad = (c: THREE.Vector3, right: THREE.Vector3, up: THREE.Vector3, cell: [number, number, number, number]) => {
    const [x0, y0, w, h] = cell;
    const u0 = x0 / ATLAS;
    const u1 = (x0 + w) / ATLAS;
    const v0 = 1 - (y0 + h) / ATLAS;
    const v1 = 1 - y0 / ATLAS;
    const base = pos.length / 3;
    for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      pos.push(c.x + right.x * sx + up.x * sy, c.y + right.y * sx + up.y * sy, c.z + right.z * sx + up.z * sy);
    }
    uv.push(u0, v0, u1, v0, u1, v1, u0, v1);
    idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
  };

  const rand = mulberry32(4242);
  const near = (x: number, side: number, half: number) =>
    spots.some((s) => s.side === side && Math.abs(s.x - x) < half) ||
    opts.keepClear.some((k) => k.side === side && Math.abs(k.x - x) < k.halfWidth + half - 2.5);

  const c = new THREE.Vector3();
  const vUp = new THREE.Vector3(0, 1.6, 0);
  const vRight = new THREE.Vector3(0, 0, 0.4); // -x 를 향하는 면: 오른쪽 = +z
  const hUp = new THREE.Vector3(0, 0.4, 0);

  for (const b of buildingLayout(spots)) {
    if (b.plaza) continue;
    const front = b.side * BUILDING_FRONT_Z;

    // 세로 간판: 건물 왼쪽 끝 (+ 넓은 건물은 오른쪽 끝도)
    const edges = [b.x - b.w / 2 + 0.5];
    if (b.w > 8) edges.push(b.x + b.w / 2 - 0.5);
    for (const ex of edges) {
      if (near(ex, b.side, 2.6)) continue;
      const z = front - b.side * 0.6; // 건물에서 0.6m 튀어나옴
      let y = 4.6 + rand() * 0.8;
      while (y + 1.7 < b.h - 0.5) {
        c.set(ex, y, z);
        const k = Math.floor(rand() * VERTICAL.length);
        quad(c, vRight, vUp, [k * V_CELL.w, 0, V_CELL.w, V_CELL.h]);
        y += 3.8;
        if (rand() < 0.45) break;
      }
    }

    // 가로 간판: 1층 차양 높이 + 위층 일부
    const hRight = new THREE.Vector3(-b.side * 1.6, 0, 0); // 길을 보는 면 기준 오른쪽
    const offs = b.w > 8 ? [-b.w / 4, b.w / 4] : [0];
    for (const ox of offs) {
      const x = b.x + ox;
      if (near(x, b.side, 3.6)) continue;
      const k = Math.floor(rand() * HORIZONTAL.length);
      const cell: [number, number, number, number] = [(k % 2) * H_CELL.w, 512 + Math.floor(k / 2) * H_CELL.h, H_CELL.w, H_CELL.h];
      c.set(x, 3.05, front - b.side * 0.03);
      quad(c, hRight, hUp, cell);
      if (b.h > 9 && rand() < 0.6) {
        const k2 = Math.floor(rand() * HORIZONTAL.length);
        c.set(x, 6.2 + rand() * 1.5, front - b.side * 0.03);
        quad(c, hRight, hUp, [(k2 % 2) * H_CELL.w, 512 + Math.floor(k2 / 2) * H_CELL.h, H_CELL.w, H_CELL.h]);
      }
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx);
  geo.computeBoundingSphere();
  const mesh = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: tex }));
  mesh.name = 'neonSigns';
  return mesh;
}

function drawAtlas(): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = ATLAS;
  const g = canvas.getContext('2d')!;
  g.fillStyle = '#0d0b14';
  g.fillRect(0, 0, ATLAS, ATLAS);
  g.textAlign = 'center';
  g.textBaseline = 'middle';

  VERTICAL.forEach((s, i) => {
    const x = i * V_CELL.w;
    panel(g, x, 0, V_CELL.w, V_CELL.h, s.color);
    const n = s.lines.length;
    const size = Math.min(92, (V_CELL.h - 50) / n);
    s.lines.forEach((line, j) => {
      const y = V_CELL.h / 2 + (j - (n - 1) / 2) * size * 1.02;
      neonText(g, line, x + V_CELL.w / 2, y, size * (line.length > 1 ? 0.75 : 1), s.color, V_CELL.w - 24);
    });
  });

  HORIZONTAL.forEach((s, i) => {
    const x = (i % 2) * H_CELL.w;
    const y = 512 + Math.floor(i / 2) * H_CELL.h;
    panel(g, x, y, H_CELL.w, H_CELL.h, s.color);
    neonText(g, s.text, x + H_CELL.w / 2, y + H_CELL.h / 2 + 2, 64, s.color, H_CELL.w - 40);
  });
  return canvas;
}

/** 어두운 판 + 네온 테두리 */
function panel(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, color: string): void {
  g.save();
  g.fillStyle = '#16121f';
  g.fillRect(x + 4, y + 4, w - 8, h - 8);
  g.strokeStyle = color;
  g.lineWidth = 5;
  g.shadowColor = color;
  g.shadowBlur = 14;
  g.strokeRect(x + 12, y + 12, w - 24, h - 24);
  g.restore();
}

/** 번지는 빛 + 밝은 심지 두 번 그려 네온관처럼 */
function neonText(g: CanvasRenderingContext2D, t: string, x: number, y: number, size: number, color: string, maxW: number): void {
  g.save();
  g.font = `900 ${size}px ${KO_FONT}`;
  g.shadowColor = color;
  g.shadowBlur = 22;
  g.fillStyle = color;
  g.fillText(t, x, y, maxW);
  g.shadowBlur = 6;
  g.fillStyle = '#ffffff';
  g.globalAlpha = 0.85;
  g.fillText(t, x, y, maxW);
  g.restore();
}
