import * as THREE from 'three';
import { slotCell } from '../assets/textureSlots';
import { BUILDING_FRONT_Z, LIGHTING } from '../config';
import { quality } from '../render/quality';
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

/** 아틀라스 칸 위치 (그리기·이미지 교체·헤일로가 같은 값을 씀) */
const vCell = (i: number): [number, number, number, number] => [i * V_CELL.w, 0, V_CELL.w, V_CELL.h];
const hCell = (i: number): [number, number, number, number] => [(i % 2) * H_CELL.w, 512 + Math.floor(i / 2) * H_CELL.h, H_CELL.w, H_CELL.h];

export function createSigns(spots: Spot[], opts: SignOptions): THREE.Group {
  const atlas = drawAtlas();
  const tex = new THREE.CanvasTexture(atlas);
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
        quad(c, vRight, vUp, vCell(k));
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
      const cell = hCell(k);
      c.set(x, 3.05, front - b.side * 0.03);
      quad(c, hRight, hUp, cell);
      if (b.h > 9 && rand() < 0.6) {
        const k2 = Math.floor(rand() * HORIZONTAL.length);
        c.set(x, 6.2 + rand() * 1.5, front - b.side * 0.03);
        quad(c, hRight, hUp, hCell(k2));
      }
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx);
  geo.computeBoundingSphere();
  // color 를 1 보다 크게 곱해 네온 픽셀이 HDR(>1)이 되게 한다: 높은 등급에서는 이 부분만 bloom 으로 번진다
  const mat = new THREE.MeshBasicMaterial({ map: tex, color: new THREE.Color().setScalar(LIGHTING.neonBoost) });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = 'neonSigns';
  const group = new THREE.Group();
  group.name = 'signs';
  group.add(mesh);

  // 후처리 없이도 번져 보이게: 간판보다 큰 판에 '아주 흐린 아틀라스'를 더하기 합성으로 깐다 (드로우콜 1, 낮은 등급·중간 등급)
  const halo = createHalo(atlas, pos, uv, idx);
  group.add(halo.mesh);
  // 등급이 바뀔 때 main 이 부른다: 번짐(bloom) 기기는 HDR 밝기, 아닌 기기는 헤일로 판 + 살짝만 밝게
  const applyTier = () => {
    halo.mesh.visible = quality.settings.halo;
    mat.color.setScalar(quality.settings.bloom ? LIGHTING.neonBoost : 1.15);
  };
  applyTier();
  group.userData.applyTier = applyTier;

  // 교체 이미지(public/textures/street/sign-v-N, sign-h-N)가 있으면 해당 칸만 덮어 그린다
  const redraw = () => {
    tex.needsUpdate = true;
    halo.refresh();
  };
  VERTICAL.forEach((_, i) => slotCell(`street/sign-v-${i}`, atlas, vCell(i), redraw));
  HORIZONTAL.forEach((_, i) => slotCell(`street/sign-h-${i}`, atlas, hCell(i), redraw));
  return group;
}

const HALO_RES = 128;
const HALO_GROW = 1.28;

function createHalo(atlas: HTMLCanvasElement, pos: number[], uv: number[], idx: number[]) {
  const small = document.createElement('canvas');
  small.width = small.height = HALO_RES;
  const sg = small.getContext('2d')!;
  sg.imageSmoothingEnabled = true;
  const tex = new THREE.CanvasTexture(small);
  tex.colorSpace = THREE.SRGBColorSpace;
  const refresh = () => {
    // 1024 → 128 로 줄인 그림을 큰 판에 늘려 붙이면 선형 보간만으로 뿌연 번짐이 된다
    sg.clearRect(0, 0, HALO_RES, HALO_RES);
    sg.drawImage(atlas, 0, 0, HALO_RES, HALO_RES);
    tex.needsUpdate = true;
  };
  refresh();

  // 각 판(4꼭짓점)을 중심에서 바깥으로 키운다. uv 는 그대로 (판 가장자리 = 칸 가장자리의 어두운 바탕이라 번짐이 부드럽게 끝남)
  const p = pos.slice();
  for (let q = 0; q < p.length; q += 12) {
    const cx = (p[q] + p[q + 3] + p[q + 6] + p[q + 9]) / 4;
    const cy = (p[q + 1] + p[q + 4] + p[q + 7] + p[q + 10]) / 4;
    const cz = (p[q + 2] + p[q + 5] + p[q + 8] + p[q + 11]) / 4;
    for (let k = 0; k < 12; k += 3) {
      p[q + k] = cx + (p[q + k] - cx) * HALO_GROW;
      p[q + k + 1] = cy + (p[q + k + 1] - cy) * HALO_GROW;
      p[q + k + 2] = cz + (p[q + k + 2] - cz) * HALO_GROW;
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx);
  geo.computeBoundingSphere();
  const mat = new THREE.MeshBasicMaterial({
    map: tex,
    color: new THREE.Color().setScalar(0.55),
    blending: THREE.AdditiveBlending,
    transparent: true,
    depthWrite: false,
    fog: false,
    toneMapped: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = 'neonHalo';
  mesh.renderOrder = 2;
  return { mesh, refresh };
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
