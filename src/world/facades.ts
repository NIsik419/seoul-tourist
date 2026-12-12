import * as THREE from 'three';
import { slotExists, slotTexture } from '../assets/textureSlots';
import { BUILDING_FRONT_Z } from '../config';
import type { Spot } from './spots';
import { buildingLayout, mulberry32 } from './street';

/**
 * 모듈식 건물 정면: 위층(창문 2개 = 6m × 3m 반복) 4종 + 1층 가게 앞(6m × 3.6m 반복) 4종.
 * 텍스처는 전부 캔버스로 그림. 같은 종류 판은 지오메트리 하나로 합쳐 종류당 드로우콜 1.
 * 위층은 Lambert(해 질 녘 조명 받음) + 켜진 창문만 emissiveMap 으로 빛나게.
 * 1층 가게 앞은 안쪽 불빛이 새어 나오는 느낌이라 Basic.
 */

const FLOOR_H = 3;
const GROUND_H = 3.6;
const MODULE_W = 6;

export interface FacadeOptions {
  /** 1층 가게 앞을 그리지 않을 자리 (편의점, 고깃집처럼 따로 만든 가게) */
  skipStorefront: { x: number; side: 1 | -1; halfWidth: number }[];
}

export function createFacades(spots: Spot[], opts: FacadeOptions): THREE.Group {
  const group = new THREE.Group();
  group.name = 'facades';
  const rand = mulberry32(9090);

  const upper = UPPER_STYLES.map((style) => ({ style, quads: new QuadBuilder() }));
  const stores = STORE_STYLES.map((style) => ({ style, quads: new QuadBuilder() }));

  for (const b of buildingLayout(spots)) {
    const frontZ = b.plaza ? b.z - b.side * (b.d / 2) : b.side * BUILDING_FRONT_Z;
    const z = frontZ - b.side * 0.012;
    // 위층
    const floors = Math.floor((b.h - GROUND_H - 0.6) / FLOOR_H);
    if (floors >= 1) {
      const w = b.w - 0.6;
      const reps = Math.max(1, Math.round(w / MODULE_W));
      const u = upper[Math.floor(rand() * upper.length)];
      u.quads.facing(b.x, z, b.side, w, GROUND_H, GROUND_H + floors * FLOOR_H, reps, floors);
    }
    // 1층 가게 앞
    const skip = opts.skipStorefront.some((k) => k.side === b.side && Math.abs(k.x - b.x) < k.halfWidth + b.w / 2 - 1);
    if (!skip) {
      const w = b.w - 0.4;
      const reps = Math.max(1, Math.round(w / MODULE_W));
      const s = stores[Math.floor(rand() * stores.length)];
      s.quads.facing(b.x, z, b.side, w, 0, GROUND_H - 0.25, reps, 1);
    }
  }

  for (const { style, quads } of upper) {
    if (quads.empty) continue;
    const { map, glow } = style.draw();
    const mat = new THREE.MeshLambertMaterial({ map, emissiveMap: glow, emissive: 0xffffff });
    slotTexture(`street/wall-${style.name}`, map);
    slotTexture(`street/wall-${style.name}-glow`, glow);
    // 교체한 벽에는 코드로 그린 '켜진 창문' 위치가 안 맞으므로, 전용 -glow 이미지가 없으면 창문 발광을 끈다
    void Promise.all([slotExists(`street/wall-${style.name}`), slotExists(`street/wall-${style.name}-glow`)]).then(([wall, hasGlow]) => {
      if (wall && !hasGlow) mat.emissive.setHex(0x000000);
    });
    group.add(new THREE.Mesh(quads.build(), mat));
  }
  for (const { style, quads } of stores) {
    if (quads.empty) continue;
    group.add(new THREE.Mesh(quads.build(), new THREE.MeshBasicMaterial({ map: slotTexture(`street/store-${style.name}`, style.draw()) })));
  }
  // 건물 상자보다 먼저 그려서 가려지는 벽면 픽셀 계산을 건너뛴다 (모바일 fill-rate 절약)
  for (const m of group.children) m.renderOrder = -1;
  return group;
}

/** 반복 UV 를 가진 판들을 모아 하나의 지오메트리로 */
class QuadBuilder {
  private pos: number[] = [];
  private uv: number[] = [];
  private idx: number[] = [];

  get empty(): boolean {
    return this.pos.length === 0;
  }

  /** 길(또는 광장)을 바라보는 세로 판. side +1 건물은 -z 를, -1 건물은 +z 를 본다 */
  facing(cx: number, z: number, side: 1 | -1, w: number, y0: number, y1: number, ru: number, rv: number): void {
    const xl = cx + (side * w) / 2; // 보는 사람 기준 왼쪽
    const xr = cx - (side * w) / 2;
    const base = this.pos.length / 3;
    this.pos.push(xl, y0, z, xr, y0, z, xr, y1, z, xl, y1, z);
    this.uv.push(0, 0, ru, 0, ru, rv, 0, rv);
    this.idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
  }

  build(): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(normalsFor(this.pos), 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    g.setIndex(this.idx);
    g.computeBoundingSphere();
    return g;
  }
}

function normalsFor(pos: number[]): number[] {
  const out: number[] = [];
  for (let i = 0; i < pos.length; i += 12) {
    // 판 4꼭짓점: (오른아래 - 왼아래) × (왼위 - 왼아래)
    const ax = pos[i + 3] - pos[i];
    const az = pos[i + 5] - pos[i + 2];
    const n = new THREE.Vector3(ax, 0, az).cross(new THREE.Vector3(0, 1, 0)).normalize();
    for (let k = 0; k < 4; k++) out.push(n.x, n.y, n.z);
  }
  return out;
}

// ---------- 텍스처 ----------

function canvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return [c, c.getContext('2d')!];
}

function repeatTex(c: HTMLCanvasElement): THREE.CanvasTexture {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 4;
  return t;
}

interface UpperStyle {
  /** 교체 이미지 슬롯: public/textures/street/wall-<name>.webp (+ 선택: wall-<name>-glow) */
  name: string;
  draw(): { map: THREE.CanvasTexture; glow: THREE.CanvasTexture };
}

/** 위층 한 칸(512×256 = 6m × 3m): 창문 2개, 하나는 켜짐 */
function upperStyle(name: string, wall: string, detail: (g: CanvasRenderingContext2D) => void, winW: number, winH: number, lit: [boolean, boolean]): UpperStyle {
  return {
    name,
    draw() {
      const [c, g] = canvas(512, 256);
      const [gc, gg] = canvas(512, 256);
      g.fillStyle = wall;
      g.fillRect(0, 0, 512, 256);
      detail(g);
      gg.fillStyle = '#000';
      gg.fillRect(0, 0, 512, 256);
      // 층 사이 띠
      g.fillStyle = 'rgba(0,0,0,0.18)';
      g.fillRect(0, 246, 512, 10);
      for (let i = 0; i < 2; i++) {
        const x = 128 + i * 256 - winW / 2;
        const y = 120 - winH / 2;
        g.fillStyle = '#2b2d36';
        g.fillRect(x - 6, y - 6, winW + 12, winH + 12);
        if (lit[i]) {
          for (const ctx of [g, gg]) {
            const grad = ctx.createLinearGradient(0, y, 0, y + winH);
            grad.addColorStop(0, '#ffe2a8');
            grad.addColorStop(1, '#f2a65a');
            ctx.fillStyle = grad;
            ctx.fillRect(x, y, winW, winH);
            // 블라인드 줄 + 실내 실루엣
            ctx.fillStyle = 'rgba(120,70,30,0.35)';
            for (let k = 0; k < winH * 0.35; k += 8) ctx.fillRect(x, y + k, winW, 3);
            ctx.fillStyle = 'rgba(90,50,30,0.45)';
            ctx.fillRect(x + winW * 0.15, y + winH * 0.62, winW * 0.3, winH * 0.38);
          }
        } else {
          const grad = g.createLinearGradient(x, y, x + winW, y + winH);
          grad.addColorStop(0, '#5d6f95');
          grad.addColorStop(0.5, '#2c3654');
          grad.addColorStop(1, '#3c4a6e');
          g.fillStyle = grad;
          g.fillRect(x, y, winW, winH);
          gg.fillStyle = '#0d1018';
          gg.fillRect(x, y, winW, winH);
        }
        // 창살
        g.fillStyle = '#2b2d36';
        g.fillRect(x + winW / 2 - 3, y, 6, winH);
      }
      return { map: repeatTex(c), glow: repeatTex(gc) };
    },
  };
}

const UPPER_STYLES: UpperStyle[] = [
  // 붉은 벽돌
  upperStyle(
    'brick',
    '#8c5a4a',
    (g) => {
      g.fillStyle = 'rgba(40,20,15,0.35)';
      for (let y = 0; y < 256; y += 12) {
        g.fillRect(0, y, 512, 2);
        for (let x = (y / 12) % 2 ? 0 : 16; x < 512; x += 32) g.fillRect(x, y, 2, 12);
      }
    },
    150,
    120,
    [true, false],
  ),
  // 회색 석재 타일 + 넓은 창
  upperStyle(
    'concrete',
    '#9a9ca3',
    (g) => {
      g.fillStyle = 'rgba(0,0,0,0.12)';
      for (let y = 0; y < 256; y += 64) g.fillRect(0, y, 512, 2);
      for (let x = 0; x < 512; x += 128) g.fillRect(x, 0, 2, 256);
    },
    190,
    110,
    [false, true],
  ),
  // 베이지 콘크리트 + 실외기
  upperStyle(
    'beige',
    '#cbbba3',
    (g) => {
      g.fillStyle = '#dfe2e6';
      g.fillRect(222, 170, 70, 52);
      g.fillStyle = '#6b707a';
      g.beginPath();
      g.arc(246, 196, 18, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = 'rgba(0,0,0,0.1)';
      g.fillRect(0, 0, 512, 6);
    },
    120,
    130,
    [true, true],
  ),
  // 흰 타일 + 발코니 난간
  upperStyle(
    'plaster',
    '#d9d6cf',
    (g) => {
      g.fillStyle = 'rgba(0,0,0,0.08)';
      for (let y = 0; y < 256; y += 20) g.fillRect(0, y, 512, 1);
      g.fillStyle = '#4a4d57';
      for (let i = 0; i < 2; i++) {
        const x = 128 + i * 256 - 90;
        g.fillRect(x, 186, 180, 5);
        for (let k = 0; k <= 180; k += 15) g.fillRect(x + k, 186, 3, 40);
      }
    },
    150,
    120,
    [false, true],
  ),
];

interface StoreStyle {
  /** 교체 이미지 슬롯: public/textures/street/store-<name>.webp */
  name: string;
  draw(): THREE.CanvasTexture;
}

/** 1층 가게 앞 한 칸(512×256): 유리 너머 따뜻한 실내 + 실루엣 */
function storeStyle(name: string, frame: string, interiorTop: string, interiorBottom: string, inside: (g: CanvasRenderingContext2D) => void): StoreStyle {
  return {
    name,
    draw() {
      const [c, g] = canvas(512, 256);
      g.fillStyle = frame;
      g.fillRect(0, 0, 512, 256);
      const grad = g.createLinearGradient(0, 30, 0, 250);
      grad.addColorStop(0, interiorTop);
      grad.addColorStop(1, interiorBottom);
      g.fillStyle = grad;
      g.fillRect(16, 34, 480, 210);
      inside(g);
      // 유리 칸막이 + 문
      g.fillStyle = frame;
      for (const x of [16, 176, 336, 488]) g.fillRect(x, 34, 8, 222);
      g.fillRect(16, 34, 480, 8);
      g.fillStyle = 'rgba(255,255,255,0.12)';
      g.beginPath();
      g.moveTo(40, 40);
      g.lineTo(110, 40);
      g.lineTo(40, 150);
      g.fill();
      // 바닥 턱
      g.fillStyle = '#3a3b42';
      g.fillRect(0, 244, 512, 12);
      return repeatTex(c);
    },
  };
}

function people(g: CanvasRenderingContext2D, color: string, xs: number[]): void {
  g.fillStyle = color;
  for (const x of xs) {
    g.beginPath();
    g.arc(x, 150, 11, 0, Math.PI * 2);
    g.fill();
    g.beginPath();
    g.moveTo(x - 18, 244);
    g.quadraticCurveTo(x - 18, 166, x, 166);
    g.quadraticCurveTo(x + 18, 166, x + 18, 244);
    g.fill();
  }
}

const STORE_STYLES: StoreStyle[] = [
  // 식당: 나무 틀, 주황 불빛, 테이블에 앉은 사람
  storeStyle('cafe', '#5a3b28', '#ffd08a', '#e38b4a', (g) => {
    g.fillStyle = 'rgba(70,35,20,0.55)';
    for (const x of [90, 260, 420]) g.fillRect(x - 40, 196, 80, 10);
    people(g, 'rgba(110,55,25,0.32)', [60, 125, 230, 300, 400]);
    // 펜던트 조명
    g.fillStyle = '#fff4d6';
    for (const x of [90, 260, 420]) {
      g.fillRect(x - 1, 42, 2, 30);
      g.beginPath();
      g.arc(x, 76, 10, Math.PI, 0);
      g.fill();
    }
    // 유리에 붙은 메뉴 시트지
    g.fillStyle = '#fff3d6';
    g.fillRect(190, 150, 46, 60);
    g.fillStyle = '#d62828';
    g.fillRect(196, 158, 34, 8);
  }),
  // 카페: 흰 틀, 크림색 불빛, 화분·진열대
  storeStyle('cream', '#e9e5dc', '#fff1d0', '#e9c48e', (g) => {
    g.fillStyle = 'rgba(110,80,50,0.45)';
    g.fillRect(200, 170, 260, 74);
    g.fillStyle = 'rgba(60,120,70,0.75)';
    for (const x of [60, 470]) {
      g.beginPath();
      g.arc(x, 180, 26, 0, Math.PI * 2);
      g.fill();
    }
    people(g, 'rgba(110,75,45,0.28)', [130, 290]);
    g.fillStyle = '#fffaf0';
    for (const x of [240, 330, 420]) {
      g.beginPath();
      g.arc(x, 70, 8, 0, Math.PI * 2);
      g.fill();
    }
  }),
  // 옷가게: 검은 틀, 흰 불빛, 행거와 옷
  storeStyle('cool', '#22232a', '#f4f6ff', '#cdd3e6', (g) => {
    g.fillStyle = '#555a66';
    g.fillRect(40, 92, 430, 4);
    const cols = ['#ff6b6b', '#4d96ff', '#ffd166', '#2b2d42', '#c77dff', '#6bcb77'];
    for (let i = 0; i < 14; i++) {
      g.fillStyle = cols[i % cols.length];
      g.fillRect(50 + i * 30, 98, 22, 70 + (i % 3) * 10);
    }
    people(g, 'rgba(60,60,80,0.25)', [380]);
  }),
  // 셔터 내린 가게 (어둡게)
  storeStyle('shutter', '#3a3c44', '#7b7f8a', '#5d616b', (g) => {
    g.fillStyle = 'rgba(0,0,0,0.25)';
    for (let y = 40; y < 244; y += 9) g.fillRect(16, y, 480, 3);
    // 낙서 느낌의 색 얼룩 (글자 아님)
    g.strokeStyle = '#ff4fa3';
    g.lineWidth = 6;
    g.beginPath();
    g.moveTo(80, 200);
    g.bezierCurveTo(120, 150, 160, 230, 210, 170);
    g.stroke();
    g.strokeStyle = '#36e2ff';
    g.beginPath();
    g.moveTo(300, 190);
    g.bezierCurveTo(340, 140, 380, 220, 430, 160);
    g.stroke();
  }),
];
