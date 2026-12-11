import * as THREE from 'three';
import { BUILDING_FRONT_Z, STREET } from '../config';
import { mergeStatic } from './mergeStatic';
import type { Obstacle } from './stalls';

/**
 * 한국 골목 느낌을 만드는 거리 소품 (전부 로우폴리 + 캔버스 텍스처, 실제 상호 없음):
 * 전봇대·얽힌 전선·전단지, 노란 볼라드, 배달 스쿠터, 플라스틱 의자, 쓰레기 봉투·박스,
 * 세로 풍선 간판, 포장마차 천막, 벽 실외기.
 * 정적인 것은 mergeStatic 으로 재질별 합침. 전선은 LineSegments 하나.
 */
export interface StreetProps {
  group: THREE.Group;
  obstacles: Obstacle[];
}

const KO_FONT = '"Apple SD Gothic Neo", "Noto Sans KR", "Noto Sans CJK KR", "Malgun Gothic", sans-serif';
const CURB = STREET.roadWidth / 2;

/** 전봇대 자리 (스팟 입구·노점·입간판을 피해서) */
const POLES: { x: number; side: 1 | -1 }[] = [
  { x: -58, side: 1 },
  { x: -34, side: 1 },
  { x: -11, side: 1 },
  { x: 7, side: 1 },
  { x: 33, side: 1 },
  { x: 58, side: 1 },
  { x: -55, side: -1 },
  { x: -37, side: -1 },
  { x: -24, side: -1 },
  { x: 9, side: -1 },
  { x: 27, side: -1 },
  { x: 52, side: -1 },
];

/** 세로 풍선 간판: 0 치킨, 1 삼겹살, 2 포차, 3 맥주, 4 노래방 */
const BALLOONS: { x: number; side: 1 | -1; kind: number }[] = [
  { x: -43, side: -1, kind: 0 },
  { x: -49, side: 1, kind: 4 },
  { x: -8, side: 1, kind: 3 },
  { x: 23, side: 1, kind: 2 },
  { x: 16, side: -1, kind: 0 },
  { x: 55, side: 1, kind: 3 },
];

export function createStreetProps(): StreetProps {
  const group = new THREE.Group();
  group.name = 'streetProps';
  const obstacles: Obstacle[] = [];

  // 같은 색은 재질 하나를 같이 써야 mergeStatic 이 한 번에 합친다
  const mats = new Map<number, THREE.MeshLambertMaterial>();
  const lambert = (color: number) => {
    let m = mats.get(color);
    if (!m) mats.set(color, (m = new THREE.MeshLambertMaterial({ color })));
    return m;
  };
  const concrete = lambert(0x9a9893);
  const darkMetal = lambert(0x3a3c42);
  const yellow = lambert(0xf2c12e);
  const black = lambert(0x1f2026);
  const white = lambert(0xe9eaec);
  const stripeMat = new THREE.MeshLambertMaterial({ map: stripeTexture() });
  const flyerMat = new THREE.MeshBasicMaterial({ map: flyerTexture(), color: 0xd8d8d8 });

  const add = (geo: THREE.BufferGeometry, mat: THREE.Material, x: number, y: number, z: number, ry = 0) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.rotation.y = ry;
    group.add(m);
    return m;
  };

  // ---------- 전봇대 + 전단지 + 줄무늬 아랫부분 ----------
  const poleGeo = new THREE.CylinderGeometry(0.12, 0.16, 9, 8);
  const baseGeo = new THREE.CylinderGeometry(0.175, 0.175, 1.6, 10);
  const armGeo = new THREE.BoxGeometry(0.1, 0.1, 1.6);
  const boxGeo = new THREE.BoxGeometry(0.5, 0.7, 0.4);
  const flyerGeos = [0, 1, 2, 3].map((k) => atlasPlane(0.34, 0.46, k));
  const poleTops: THREE.Vector3[][] = [[], []];
  POLES.forEach((p, i) => {
    const z = p.side * (CURB + 0.45);
    add(poleGeo, concrete, p.x, 4.5, z);
    add(baseGeo, stripeMat, p.x, 0.8, z);
    add(armGeo, darkMetal, p.x, 8.3, z);
    if (i % 2 === 0) add(boxGeo, lambert(0x6f747c), p.x - 0.32, 6.6, z);
    // 전단지: 다가오는 쪽(-x)과 길 쪽에 몇 장
    const fx = p.x - 0.19;
    add(flyerGeos[i % 4], flyerMat, fx, 2.15, z - 0.05, -Math.PI / 2);
    add(flyerGeos[(i + 1) % 4], flyerMat, fx, 1.75 + (i % 3) * 0.08, z + 0.12, -Math.PI / 2 + 0.25);
    if (i % 3 === 0) add(flyerGeos[(i + 2) % 4], flyerMat, p.x, 2.5, z - p.side * 0.18, p.side === 1 ? Math.PI : 0);
    obstacles.push({ x: p.x, z, r: 0.32 });
    poleTops[p.side === 1 ? 0 : 1].push(new THREE.Vector3(p.x, 8.3, z));

    // 전봇대 밑 쓰레기 봉투 + 박스 (홍대 밤거리 단골 풍경)
    if (i % 2 === 1) trashPile(p.x + 0.55, p.side * (CURB + 0.5));
  });

  // ---------- 전선: 같은 쪽 전봇대끼리, 길 건너, 건물로 ----------
  const wire: number[] = [];
  const sagLine = (a: THREE.Vector3, b: THREE.Vector3, sag: number, seg = 12) => {
    let prev = a.clone();
    for (let k = 1; k <= seg; k++) {
      const t = k / seg;
      const p = a.clone().lerp(b, t);
      p.y -= sag * 4 * t * (1 - t);
      wire.push(prev.x, prev.y, prev.z, p.x, p.y, p.z);
      prev = p;
    }
  };
  for (const tops of poleTops) {
    tops.sort((a, b) => a.x - b.x);
    for (let i = 0; i + 1 < tops.length; i++) {
      for (const [dz, dy, sag] of [[-0.6, 0, 0.7], [0.6, -0.15, 1.0], [0, -0.5, 1.4]]) {
        sagLine(tops[i].clone().add(new THREE.Vector3(0, dy, dz)), tops[i + 1].clone().add(new THREE.Vector3(0, dy * 0.5, dz)), sag);
      }
    }
    // 건물로 들어가는 인입선
    for (const t of tops) {
      const side = Math.sign(t.z);
      for (const dx of [-2.5, 1.8]) {
        sagLine(t.clone().add(new THREE.Vector3(0, -0.3, 0)), new THREE.Vector3(t.x + dx, 6.2, side * BUILDING_FRONT_Z), 0.4, 6);
      }
    }
  }
  // 길 건너는 전선 (몇 군데만)
  for (const [a, b] of [[1, 1], [3, 3], [4, 4]] as const) {
    const p = poleTops[0][a];
    const q = poleTops[1][b];
    if (p && q) sagLine(p.clone(), q.clone().add(new THREE.Vector3(0, -0.2, 0)), 1.1, 16);
  }
  const wireGeo = new THREE.BufferGeometry();
  wireGeo.setAttribute('position', new THREE.Float32BufferAttribute(wire, 3));
  const wires = new THREE.LineSegments(wireGeo, new THREE.LineBasicMaterial({ color: 0x141419 }));
  wires.name = 'dynamic'; // mergeStatic 이 건드리지 않게
  group.add(wires);

  // ---------- 노란 볼라드 (인도 끝) ----------
  const bollardGeo = new THREE.CylinderGeometry(0.1, 0.11, 0.85, 8);
  const bandGeo = new THREE.CylinderGeometry(0.112, 0.112, 0.1, 8);
  for (const [x, side] of [[-61, 1], [-59.6, 1], [-31, 1], [-17, 1], [-15.6, 1], [37, 1], [-51, -1], [-49.6, -1], [-7.5, -1], [-6.1, -1], [31, -1], [61, -1]] as const) {
    const z = side * (CURB + 0.3);
    add(bollardGeo, yellow, x, 0.52, z);
    add(bandGeo, black, x, 0.75, z);
    obstacles.push({ x, z, r: 0.2 });
  }

  // ---------- 배달 스쿠터 ----------
  for (const [x, side, ry] of [[-47, 1, 0.3], [-26.5, -1, -0.4], [29.5, -1, 0.5], [45, 1, -0.2]] as const) {
    scooter(x, side * (CURB + 2.35), ry);
    obstacles.push({ x, z: side * (CURB + 2.35), r: 0.7 });
  }

  // ---------- 빨강·파랑 플라스틱 의자 ----------
  for (const [x, side] of [[-52, -1], [-3, 1], [18.5, -1], [50, 1]] as const) {
    plasticChair(x, side * (BUILDING_FRONT_Z - 0.6), 0x2f6fd6, 0);
    plasticChair(x + 0.7, side * (BUILDING_FRONT_Z - 0.6), 0xd62828, 0.3);
    obstacles.push({ x: x + 0.35, z: side * (BUILDING_FRONT_Z - 0.6), r: 0.6 });
  }

  // ---------- 벽 실외기 (1층 옆, 2층) ----------
  const acGeo = new THREE.BoxGeometry(0.8, 0.62, 0.32);
  const fanGeo = new THREE.CircleGeometry(0.2, 12);
  for (const [x, side, y] of [[-57, -1, 0.35], [-36, 1, 4.6], [-9.5, -1, 4.3], [2, 1, 0.35], [15, 1, 4.8], [24, -1, 0.35], [57, -1, 4.5]] as const) {
    const z = side * (BUILDING_FRONT_Z - 0.17);
    add(acGeo, white, x, y, z);
    const fan = add(fanGeo, darkMetal, x + 0.12, y, z - side * 0.17, side === 1 ? Math.PI : 0);
    fan.scale.setScalar(0.95);
    if (y < 1) obstacles.push({ x, z, r: 0.5 });
  }

  // ---------- 포장마차 (주황 천막) ----------
  pojangmacha(38, 1);
  obstacles.push({ x: 37.2, z: BUILDING_FRONT_Z - 1.4, r: 1.05 }, { x: 38.8, z: BUILDING_FRONT_Z - 1.4, r: 1.05 });

  const merged = mergeStatic(group);

  // ---------- 세로 풍선 간판 (빛나는 원통, 아틀라스 1장) ----------
  merged.add(balloonSigns(obstacles));
  return { group: merged, obstacles };

  // ===== 소품 만들기 (함수 선언은 호이스팅됨) =====

  function trashPile(x: number, z: number): void {
    const bagGeo = new THREE.SphereGeometry(0.28, 8, 6);
    const bagW = lambert(0xdfe3e8);
    const bagG = lambert(0xb9d7a8);
    for (const [dx, dz, s, m] of [[0, 0, 1, bagW], [0.35, 0.15, 0.85, bagG], [0.15, -0.3, 0.75, bagW]] as const) {
      const b = add(bagGeo, m, x + dx, 0.28 * s, z + dz);
      b.scale.set(s, s * 1.15, s);
    }
    add(new THREE.BoxGeometry(0.5, 0.36, 0.4), lambert(0xb08a5a), x - 0.45, 0.28, z + 0.2, 0.3);
    obstacles.push({ x: x + 0.1, z, r: 0.45 });
  }

  function scooter(x: number, z: number, ry: number): void {
    const s = new THREE.Group();
    const wheelGeo = new THREE.CylinderGeometry(0.22, 0.22, 0.12, 12).rotateX(Math.PI / 2);
    for (const wx of [-0.55, 0.55]) {
      const w = new THREE.Mesh(wheelGeo, black);
      w.position.set(wx, 0.22, 0);
      s.add(w);
    }
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.35, 0.42), white);
    body.position.set(0.05, 0.5, 0);
    const front = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.75, 0.4), lambert(0xc0392b));
    front.position.set(0.55, 0.65, 0);
    front.rotation.z = -0.25;
    const bar = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, 0.65), black);
    bar.position.set(0.62, 1.08, 0);
    const seat = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.1, 0.34), black);
    seat.position.set(-0.15, 0.73, 0);
    const delivery = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.45, 0.5), white);
    delivery.position.set(-0.55, 0.98, 0);
    s.add(body, front, bar, seat, delivery);
    s.position.set(x, 0.1, z);
    s.rotation.y = ry;
    group.add(s);
  }

  function plasticChair(x: number, z: number, color: number, ry: number): void {
    const c = new THREE.Group();
    const m = lambert(color);
    const seat = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.05, 0.42), m);
    seat.position.y = 0.45;
    const back = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.42, 0.05), m);
    back.position.set(0, 0.68, 0.2);
    back.rotation.x = -0.12;
    c.add(seat, back);
    const legGeo = new THREE.CylinderGeometry(0.025, 0.03, 0.45, 5);
    for (const [lx, lz] of [[-0.18, -0.18], [0.18, -0.18], [-0.18, 0.18], [0.18, 0.18]]) {
      const l = new THREE.Mesh(legGeo, m);
      l.position.set(lx, 0.22, lz);
      c.add(l);
    }
    c.position.set(x, 0.1, z);
    c.rotation.y = ry;
    group.add(c);
  }

  function pojangmacha(x: number, side: 1 | -1): void {
    const t = new THREE.Group();
    t.position.set(x, 0.1, side * (BUILDING_FRONT_Z - 1.4));
    t.rotation.y = side === 1 ? Math.PI : 0; // 로컬 +z 가 길 쪽
    const tarp = new THREE.MeshBasicMaterial({ color: 0xe8692a });
    const tarpDark = new THREE.MeshBasicMaterial({ color: 0xb84d1c });
    const W = 3.2;
    const D = 2.2;
    const H = 2.3;
    // 뒤·옆 천막 벽
    const backWall = new THREE.Mesh(new THREE.BoxGeometry(W, H, 0.04), tarpDark);
    backWall.position.set(0, H / 2, -D / 2);
    t.add(backWall);
    for (const sx of [-1, 1]) {
      const wall = new THREE.Mesh(new THREE.BoxGeometry(0.04, H, D), tarp);
      wall.position.set((sx * W) / 2, H / 2, 0);
      t.add(wall);
    }
    // 지붕 (박공)
    for (const sz of [-1, 1]) {
      const roof = new THREE.Mesh(new THREE.BoxGeometry(W + 0.2, 0.04, D / 2 + 0.35), tarp);
      roof.position.set(0, H + 0.28, (sz * D) / 4);
      roof.rotation.x = sz * 0.45;
      t.add(roof);
    }
    // 앞쪽 걷어 올린 천막 + 안쪽 조리대
    const roll = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, W, 8).rotateZ(Math.PI / 2), tarpDark);
    roll.position.set(0, H - 0.05, D / 2);
    const counter = new THREE.Mesh(new THREE.BoxGeometry(W - 0.4, 0.85, 0.7), lambert(0xb8bcc4));
    counter.position.set(0, 0.43, -0.45);
    const stoolGeo = new THREE.CylinderGeometry(0.17, 0.15, 0.42, 8);
    t.add(roll, counter);
    for (const sx of [-0.9, 0, 0.9]) {
      const st = new THREE.Mesh(stoolGeo, lambert(sx === 0 ? 0x2f6fd6 : 0xd62828));
      st.position.set(sx, 0.21, 0.45);
      t.add(st);
    }
    // 전구 + 간판
    const bulb = new THREE.MeshBasicMaterial({ color: 0xfff1b8 });
    for (const sx of [-1, 0, 1]) {
      const b = new THREE.Mesh(new THREE.SphereGeometry(0.08, 6, 4), bulb);
      b.position.set(sx, H - 0.25, 0.3);
      t.add(b);
    }
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 0.45), new THREE.MeshBasicMaterial({ map: textTexture('포장마차', '#fff3d6', '#c1121f') }));
    sign.position.set(0, H - 0.4, D / 2 + 0.02);
    t.add(sign);
    group.add(t);
  }
}

// ---------- 풍선 간판 ----------

const BALLOON_TEXT: { text: string; color: string; sub: string }[] = [
  { text: '치킨', color: '#e85d04', sub: 'CHICKEN' },
  { text: '삼겹살', color: '#d62828', sub: 'K-BBQ' },
  { text: '포차', color: '#7b2cbf', sub: 'BAR' },
  { text: '생맥주', color: '#c99700', sub: 'BEER' },
  { text: '노래방', color: '#d6247a', sub: 'KARAOKE' },
];

/** 세로 풍선 간판들을 지오메트리 하나로 (빛나는 흰 원통 + 한글 세로 글씨). 고깃집 앞에도 하나 쓰려고 export */
export function balloonSigns(obstacles: Obstacle[], list = BALLOONS): THREE.Mesh {
  const COLS = BALLOON_TEXT.length + 1; // 마지막 칸은 무늬 없는 흰 면
  const atlas = document.createElement('canvas');
  atlas.width = 128 * COLS;
  atlas.height = 512;
  const g = atlas.getContext('2d')!;
  g.fillStyle = '#fffaf0';
  g.fillRect(0, 0, atlas.width, 512);
  BALLOON_TEXT.forEach((b, i) => {
    const cx = i * 128 + 64;
    g.fillStyle = b.color;
    g.fillRect(i * 128, 0, 128, 26);
    g.fillRect(i * 128, 486, 128, 26);
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    const chars = [...b.text];
    const step = 360 / chars.length;
    g.font = `900 ${Math.min(96, step * 0.9)}px ${KO_FONT}`;
    chars.forEach((ch, k) => g.fillText(ch, cx, 60 + step * (k + 0.5), 120));
    g.font = `800 20px ${KO_FONT}`;
    g.fillText(b.sub, cx, 450, 116);
  });
  const tex = new THREE.CanvasTexture(atlas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;

  const parts: THREE.BufferGeometry[] = [];
  const R = 0.36;
  const H = 2.4;
  for (const b of list) {
    const z = b.side * (BUILDING_FRONT_Z - 0.75);
    // 글씨 면: -x(다가오는 쪽)를 보는 반원통 / 나머지 반원통은 흰 면
    for (const [start, col] of [[Math.PI, b.kind], [0, COLS - 1]] as const) {
      const half = new THREE.CylinderGeometry(R, R * 1.08, H, 10, 1, true, start, Math.PI);
      const uv = half.getAttribute('uv') as THREE.BufferAttribute;
      for (let i = 0; i < uv.count; i++) {
        const u = col === COLS - 1 ? 0.5 : uv.getX(i);
        uv.setX(i, (col + 0.08 + u * 0.84) / COLS);
      }
      half.translate(b.x, 0.35 + H / 2, z);
      parts.push(half);
    }
    // 아래 받침
    const base = new THREE.CylinderGeometry(R * 1.15, R * 1.2, 0.35, 10);
    const buv = base.getAttribute('uv') as THREE.BufferAttribute;
    for (let i = 0; i < buv.count; i++) buv.setXY(i, (b.kind + 0.5) / COLS, 0.99);
    base.translate(b.x, 0.175, z);
    parts.push(base);
    obstacles.push({ x: b.x, z, r: 0.5 });
  }
  const geo = mergeAll(parts);
  const mesh = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: tex }));
  mesh.name = 'balloonSigns';
  return mesh;
}

function mergeAll(parts: THREE.BufferGeometry[]): THREE.BufferGeometry {
  // position + uv 만 쓰는 단순 병합 (Basic 재질이라 법선 불필요)
  const pos: number[] = [];
  const uv: number[] = [];
  const idx: number[] = [];
  for (const p of parts) {
    const base = pos.length / 3;
    const pa = p.getAttribute('position');
    const ua = p.getAttribute('uv');
    for (let i = 0; i < pa.count; i++) {
      pos.push(pa.getX(i), pa.getY(i), pa.getZ(i));
      uv.push(ua.getX(i), ua.getY(i));
    }
    const index = p.getIndex()!;
    for (let i = 0; i < index.count; i++) idx.push(base + index.getX(i));
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeBoundingSphere();
  return g;
}

// ---------- 텍스처 ----------

function canvasTex(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d')!);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function textTexture(text: string, bg: string, fg: string): THREE.CanvasTexture {
  return canvasTex(256, 64, (g) => {
    g.fillStyle = bg;
    g.fillRect(0, 0, 256, 64);
    g.fillStyle = fg;
    g.font = `900 44px ${KO_FONT}`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(text, 128, 34, 240);
  });
}

/** 전봇대 아랫부분 노랑·검정 사선 */
function stripeTexture(): THREE.CanvasTexture {
  const t = canvasTex(64, 64, (g) => {
    g.fillStyle = '#f2c12e';
    g.fillRect(0, 0, 64, 64);
    g.fillStyle = '#1f2026';
    for (let k = -64; k < 128; k += 32) {
      g.beginPath();
      g.moveTo(k, 64);
      g.lineTo(k + 16, 64);
      g.lineTo(k + 16 + 64, 0);
      g.lineTo(k + 64, 0);
      g.fill();
    }
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(2, 3);
  return t;
}

/** 전단지 4장 (256×256 아틀라스, 2×2). 내용은 일반적인 동네 전단 */
const FLYERS: { bg: string; title: string; lines: string[]; accent: string }[] = [
  { bg: '#fff7d6', title: '밴드 모집', lines: ['드럼 · 베이스', '연습실 있음'], accent: '#d62828' },
  { bg: '#e3f2ff', title: '원룸 임대', lines: ['역 5분', '풀옵션'], accent: '#1d4ed8' },
  { bg: '#ffe3ef', title: 'LIVE', lines: ['토요일 8PM', '인디 공연'], accent: '#be185d' },
  { bg: '#e9ffe3', title: '고양이 찾아요', lines: ['노란 줄무늬', '사례함'], accent: '#15803d' },
];

function flyerTexture(): THREE.CanvasTexture {
  return canvasTex(256, 256, (g) => {
    FLYERS.forEach((f, i) => {
      const x = (i % 2) * 128;
      const y = Math.floor(i / 2) * 128;
      g.fillStyle = f.bg;
      g.fillRect(x + 2, y + 2, 124, 124);
      g.fillStyle = f.accent;
      g.fillRect(x + 2, y + 2, 124, 30);
      g.fillStyle = '#fff';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.font = `900 20px ${KO_FONT}`;
      g.fillText(f.title, x + 64, y + 18, 116);
      g.fillStyle = '#333';
      g.font = `700 15px ${KO_FONT}`;
      f.lines.forEach((l, k) => g.fillText(l, x + 64, y + 56 + k * 22, 116));
      // 뜯어 가는 전화번호 띠
      g.fillStyle = '#999';
      for (let k = 0; k < 7; k++) g.fillRect(x + 8 + k * 17, y + 104, 1, 20);
    });
  });
}

/** 전단지 아틀라스의 k번째 칸을 쓰는 판 */
function atlasPlane(w: number, h: number, k: number): THREE.PlaneGeometry {
  const geo = new THREE.PlaneGeometry(w, h);
  const uv = geo.getAttribute('uv') as THREE.BufferAttribute;
  const u0 = (k % 2) * 0.5;
  const v0 = Math.floor(k / 2) === 0 ? 0.5 : 0;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, u0 + uv.getX(i) * 0.5, v0 + uv.getY(i) * 0.5);
  return geo;
}
