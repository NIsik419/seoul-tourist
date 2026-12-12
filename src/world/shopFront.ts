import * as THREE from 'three';
import type { Spot } from './spots';

/**
 * 통유리 오픈 파사드 (OLIVE TOWN / DASO / 4컷 사진관 입구).
 * 로컬 좌표: 건물 정면이 원점, -z 가 길 쪽. 텍스처는 전부 코드로 그린 가상 상호 (실제 로고 없음).
 * 안쪽 모습은 유리 뒤 그림 한 장 + 낮은 진열대 상자 몇 개로 "들여다보이는" 느낌만 낸다.
 */
interface Style {
  name: string;
  sub: string;
  accent: string;
  band: string;
  text: string;
  wall: string;
  products: string[];
  header: string;
}

const STYLES: Record<string, Style> = {
  cosmetics: {
    name: 'OLIVE TOWN',
    sub: 'K-BEAUTY SHOP',
    accent: '#7ed957',
    band: '#2f3a33',
    text: '#ffffff',
    wall: '#e9f5e1',
    products: ['#8fd16a', '#f7a8c4', '#ffd86b', '#8ecae6', '#ffffff', '#c3a6ff'],
    header: 'MASK PACK',
  },
  variety: {
    name: 'DASO',
    sub: 'KOREAN GOODS',
    accent: '#e53935',
    band: '#ffffff',
    text: '#d32f2f',
    wall: '#fff1ef',
    products: ['#ff8a65', '#ffd54f', '#81d4fa', '#f48fb1', '#a5d6a7', '#ffffff'],
    header: 'SOUVENIR',
  },
  photo: {
    name: '4-CUT STUDIO',
    sub: 'SELF PHOTO',
    accent: '#f48fb1',
    band: '#fff0f6',
    text: '#d6407f',
    wall: '#fde3ee',
    products: ['#f8bbd0', '#b3e5fc', '#d1c4e9', '#c8e6c9', '#fff59d', '#ffffff'],
    header: 'PHOTO',
  },
};

const FONT = 'bold 64px "Arial Black", "Helvetica Neue", Arial, sans-serif';

export function createShopFront(spot: Spot): THREE.Group {
  const st = STYLES[spot.id] ?? STYLES.cosmetics;
  const g = new THREE.Group();
  g.name = `shopfront:${spot.id}`;
  const W = 5.4;

  const flat = (w: number, h: number, map: THREE.Texture, x: number, y: number, z: number, extra?: THREE.MeshBasicMaterialParameters) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map, ...extra }));
    m.position.set(x, y, z);
    m.rotation.y = Math.PI; // 앞면이 길(-z)을 향하게
    g.add(m);
    return m;
  };
  const box = (w: number, h: number, d: number, color: number | string, x: number, y: number, z: number, basic = false) => {
    const mat = basic ? new THREE.MeshBasicMaterial({ color }) : new THREE.MeshLambertMaterial({ color });
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, y, z);
    g.add(m);
    return m;
  };

  // 안쪽 뒷벽 그림 (조명·진열대·헤더 간판)
  flat(W - 0.3, 2.8, interiorTexture(st), 0, 1.55, -0.08);
  // 유리 앞 낮은 진열대 (색만 보이게)
  const shelfColor = new THREE.Color(st.products[0]).multiplyScalar(0.9).getHex();
  box(1.5, 1.0, 0.7, 0xf4f4f2, -1.3, 0.5, -1.1);
  box(1.5, 0.12, 0.7, shelfColor, -1.3, 1.04, -1.1);
  box(1.5, 1.0, 0.7, 0xf4f4f2, 1.3, 0.5, -1.1);
  box(1.5, 0.12, 0.7, shelfColor, 1.3, 1.04, -1.1);

  // 유리 (살짝 푸른 반투명) + 창틀
  const glass = new THREE.Mesh(
    new THREE.PlaneGeometry(W - 0.3, 2.8),
    new THREE.MeshBasicMaterial({ color: 0xcfeaff, transparent: true, opacity: 0.16, depthWrite: false }),
  );
  glass.position.set(0, 1.55, -0.3);
  glass.rotation.y = Math.PI;
  g.add(glass);
  const frame = 0x2b2e36;
  box(0.1, 2.9, 0.12, frame, -W / 2 + 0.15, 1.5, -0.3);
  box(0.1, 2.9, 0.12, frame, W / 2 - 0.15, 1.5, -0.3);
  box(0.08, 2.8, 0.1, frame, -0.9, 1.5, -0.3);
  box(0.08, 2.8, 0.1, frame, 0.9, 1.5, -0.3);
  box(W - 0.2, 0.1, 0.12, frame, 0, 2.95, -0.3);
  box(W - 0.2, 0.1, 0.12, frame, 0, 0.1, -0.3);

  // 간판 띠 (상호 + 부제) + 네온 선
  const band = box(W + 0.4, 1.0, 0.22, st.band, 0, 3.55, -0.2);
  band.name = 'sign-band';
  flat(W + 0.3, 0.95, signTexture(st), 0, 3.55, -0.33);
  box(W + 0.4, 0.07, 0.24, st.accent, 0, 4.1, -0.22, true);

  // 차양: 유리와 간판 사이에 비스듬히
  const awning = box(W + 0.2, 0.1, 1.0, st.accent, 0, 3.05, -0.75);
  awning.rotation.x = 0.22;

  // 바닥 매트 + 입구 턱 (문 앞 발판)
  box(1.8, 0.04, 1.2, 0x3a3d44, 0, 0.12, -0.9);
  return g;
}

function canvasTex(w: number, h: number, draw: (c: CanvasRenderingContext2D) => void): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d')!);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

function signTexture(st: Style): THREE.CanvasTexture {
  return canvasTex(768, 128, (g) => {
    g.clearRect(0, 0, 768, 128);
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillStyle = st.text;
    g.font = FONT;
    g.fillText(st.name, 384, 52, 700);
    g.font = 'bold 26px Arial, sans-serif';
    g.fillStyle = st.text;
    g.globalAlpha = 0.85;
    g.fillText(st.sub, 384, 102, 600);
  });
}

/** 유리 너머 보이는 안쪽 풍경 한 장: 천장 조명, 선반 줄, 헤더 간판 */
function interiorTexture(st: Style): THREE.CanvasTexture {
  return canvasTex(512, 256, (g) => {
    g.fillStyle = st.wall;
    g.fillRect(0, 0, 512, 256);
    // 천장 조명
    g.fillStyle = '#ffffff';
    g.fillRect(0, 0, 512, 22);
    g.fillStyle = '#fffbe0';
    for (let x = 30; x < 512; x += 80) g.fillRect(x, 6, 44, 8);
    // 헤더 간판
    g.fillStyle = st.accent;
    g.globalAlpha = 0.85;
    g.fillRect(150, 30, 212, 34);
    g.globalAlpha = 1;
    g.fillStyle = '#ffffff';
    g.font = 'bold 22px Arial, sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(st.header, 256, 48);
    // 선반 줄 (상품 상자)
    let seed = st.name.length * 7919;
    const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    for (let row = 0; row < 3; row++) {
      const y = 80 + row * 56;
      g.fillStyle = '#c9ccd0';
      g.fillRect(0, y + 44, 512, 6);
      let x = 6;
      while (x < 506) {
        const w = 14 + rand() * 18;
        const h = 22 + rand() * 20;
        g.fillStyle = st.products[Math.floor(rand() * st.products.length)];
        g.fillRect(x, y + 44 - h, w, h);
        x += w + 3;
      }
    }
    // 바닥
    g.fillStyle = '#d7d4cf';
    g.fillRect(0, 240, 512, 16);
  });
}
