import * as THREE from 'three';
import { slotTexture } from './textureSlot';
import type { ShopItem } from './oliveData';
import { MASK_PACKS, drawIcon, drawBottle, drawMaskPack, drawSnackBag, shade, type IconKind } from './productArt';

/**
 * OLIVE TOWN 안쪽 그림들 (전부 코드로 그림. 실제 로고·광고 모델 없음, 얼굴은 단순화한 가상 인물).
 * 바닥 타일, 마스크팩 벽, 랭킹 진열대 간판, 걸이 간판, 창밖 거리, 상품 라벨.
 */
const KO = '"Apple SD Gothic Neo", "Noto Sans KR", "Noto Sans CJK KR", "Malgun Gothic", sans-serif';
const EN = '"Arial Black", "Helvetica Neue", Arial, sans-serif';

export function canvasTex(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void, repeat = false): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d')!);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

const rr = (g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) => {
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
};

function rng(seed: number): () => number {
  let s = seed;
  return () => ((s = (s * 16807) % 2147483647) / 2147483647);
}

/** 연한 베이지 큰 타일 + 줄눈 (2×2 칸, 1칸 = 1m) */
export function floorTexture(): THREE.CanvasTexture {
  return canvasTex(256, 256, (g) => {
    const r = rng(11);
    for (let i = 0; i < 2; i++)
      for (let j = 0; j < 2; j++) {
        const v = 226 + Math.floor(r() * 10);
        g.fillStyle = `rgb(${v},${v - 5},${v - 14})`;
        g.fillRect(i * 128, j * 128, 128, 128);
      }
    g.strokeStyle = 'rgba(160,150,135,0.7)';
    g.lineWidth = 3;
    g.strokeRect(1.5, 1.5, 253, 253);
    g.beginPath();
    g.moveTo(128, 0);
    g.lineTo(128, 256);
    g.moveTo(0, 128);
    g.lineTo(256, 128);
    g.stroke();
  }, true);
}

/** 마스크팩 벽: 줄마다 이름·그림이 있는 팩 (가상 상품) */
export function maskWallTexture(): THREE.CanvasTexture {
  const W = 2048;
  const H = 512;
  return canvasTex(W, H, (g) => {
    g.fillStyle = '#f1efe9';
    g.fillRect(0, 0, W, H);
    const r = rng(5);
    const rows = 5;
    const rh = H / rows;
    for (let row = 0; row < rows; row++) {
      // 선반 뒷판 줄무늬
      g.fillStyle = row % 2 ? '#ece9e1' : '#f7f5ef';
      g.fillRect(0, row * rh, W, rh);
      let x = 8;
      let k = row * 3;
      while (x < W - 70) {
        const spec = MASK_PACKS[(k++ + Math.floor(r() * 4)) % MASK_PACKS.length];
        const n = 2 + Math.floor(r() * 3); // 같은 상품을 겹쳐 세움
        const pw = 56;
        const ph = rh - 30;
        for (let q = n - 1; q >= 1; q--) {
          g.fillStyle = shade(spec.color, 0.8 - q * 0.04);
          g.fillRect(x + q * 5, row * rh + 8, pw, ph);
        }
        drawMaskPack(g, x, row * rh + 8, pw, ph, spec);
        x += pw + n * 5 + 6;
      }
      g.fillStyle = '#c9ccd0';
      g.fillRect(0, (row + 1) * rh - 14, W, 8);
      g.fillStyle = '#ffffff';
      g.font = `800 12px ${EN}`;
      g.textAlign = 'center';
      for (let px = 24; px < W; px += 112) {
        g.fillStyle = '#ffffff';
        g.fillRect(px, (row + 1) * rh - 12, 62, 11);
        g.fillStyle = '#d32f2f';
        g.fillText('₩' + (1000 + Math.floor(r() * 9) * 500).toLocaleString('en-US'), px + 31, (row + 1) * rh - 3);
      }
    }
  });
}

/** 마스크팩 벽 위 연두 조명 간판 */
export function maskHeaderTexture(): THREE.CanvasTexture {
  return canvasTex(1024, 160, (g) => {
    const grad = g.createLinearGradient(0, 0, 1024, 0);
    grad.addColorStop(0, '#d9f5c9');
    grad.addColorStop(0.5, '#e9fadd');
    grad.addColorStop(1, '#bfe9a8');
    g.fillStyle = grad;
    g.fillRect(0, 0, 1024, 160);
    g.fillStyle = '#2b3a2b';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.font = `800 82px ${EN}`;
    g.fillText('MASK PACK', 430, 66);
    g.font = `700 44px ${KO}`;
    g.fillText('마스크팩', 430, 128);
    // 얼굴 마스크 장식
    g.fillStyle = 'rgba(255,255,255,0.8)';
    for (const x of [820, 940]) {
      g.beginPath();
      g.ellipse(x, 80, 38, 54, 0, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = '#9fd18a';
      g.fillRect(x - 22, 62, 14, 7);
      g.fillRect(x + 8, 62, 14, 7);
      g.fillRect(x - 10, 100, 20, 5);
      g.fillStyle = 'rgba(255,255,255,0.8)';
    }
  });
}

/** 걸이 간판 (흰 판 + 검정 글자 + 작은 한글/부제) */
export function hangSignTexture(title: string, sub?: string): THREE.CanvasTexture {
  return canvasTex(512, 160, (g) => {
    g.fillStyle = '#ffffff';
    g.fillRect(0, 0, 512, 160);
    g.strokeStyle = '#c9ccd0';
    g.lineWidth = 6;
    g.strokeRect(3, 3, 506, 154);
    g.fillStyle = '#16181d';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.font = `800 ${title.length > 10 ? 54 : 70}px ${EN}`;
    g.fillText(title, 256, sub ? 62 : 82, 470);
    if (sub) {
      g.font = `700 36px ${KO}`;
      g.fillText(sub, 256, 122, 470);
    }
  });
}

/** 랭킹 진열대 가운데 판: BEST RANKING + 구역 머리글 + 그 구역 상품 한 줄 */
export function rankingDividerTexture(): THREE.CanvasTexture {
  return canvasTex(2048, 512, (g) => {
    g.fillStyle = '#f4f6f2';
    g.fillRect(0, 0, 2048, 512);
    g.fillStyle = '#16181d';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.font = `800 130px ${EN}`;
    g.fillText('BEST RANKING', 1024, 70);
    const sec = [
      { c: '#59b34a', bg: '#e6f4e0', t: 'Top 1: Cica Serum', k: '베스트 1위', kind: 'serum' },
      { c: '#f2b11b', bg: '#fcf1d2', t: 'Sheet Mask', k: '인기 마스크팩', kind: 'mask' },
      { c: '#4aa3d8', bg: '#dcedf8', t: 'Hydrating Toner', k: '수분 토너', kind: 'toner' },
    ];
    const sw = 672;
    sec.forEach((s, i) => {
      const x = 10 + i * (sw + 8);
      g.fillStyle = s.bg;
      rr(g, x, 150, sw, 350, 18);
      g.fill();
      g.fillStyle = s.c;
      rr(g, x, 150, sw, 92, 18);
      g.fill();
      g.fillStyle = '#ffffff';
      g.textBaseline = 'middle';
      g.font = `800 46px ${EN}`;
      g.fillText(s.t, x + sw / 2 - 70, 186, sw - 200);
      g.font = `700 30px ${KO}`;
      g.fillText(s.k, x + sw / 2 - 70, 222, sw - 200);
      // 순위 뱃지
      g.fillStyle = '#ffffff';
      g.beginPath();
      g.arc(x + sw - 56, 196, 36, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = s.c;
      g.font = `900 44px ${EN}`;
      g.fillText(String(i + 1), x + sw - 56, 198);
      // 상품 줄
      const r2 = [0, 3, 6];
      for (let k = 0; k < 6; k++) {
        const bx = x + 18 + k * 106;
        if (s.kind === 'mask') {
          drawMaskPack(g, bx, 262, 92, 228, MASK_PACKS[(k + r2[i]) % MASK_PACKS.length]);
        } else {
          const spec = MASK_PACKS[(k * 2 + r2[i]) % MASK_PACKS.length];
          drawBottle(g, bx + 8, 270 + (s.kind === 'toner' ? 0 : 40), 80, s.kind === 'toner' ? 220 : 180, spec, s.kind === 'serum');
        }
      }
    });
  });
}

const ITEM_ICON: Record<string, IconKind> = { serum: 'leaf', toner: 'drop', mask: 'leaf', pouch: 'star', stickers: 'star', chips: 'sun' };
const hex = (n: number) => '#' + n.toString(16).padStart(6, '0');

/** 한글만 적힌 상품 라벨 (원통·상자에 감김). 색 띠, 일러스트 배지, 이름, 용량, 광택 */
/** 교체 슬롯: public/textures/items/label-<id> (serum·toner·mask·pouch·stickers: 4:3, chips: 2:3) */
export function itemLabelTexture(item: ShopItem): THREE.Texture {
  return slotTexture(`items/label-${item.id}`, drawItemLabel(item));
}

function drawItemLabel(item: ShopItem): THREE.CanvasTexture {
  const color = hex(item.color);
  const icon = ITEM_ICON[item.id] ?? 'star';
  if (item.id === 'chips') {
    // 과자 봉지는 세로로 그린다 (상자 앞뒷면)
    return canvasTex(256, 384, (g) => {
      g.fillStyle = '#f3ead8';
      g.fillRect(0, 0, 256, 384);
      drawSnackBag(g, 8, 6, 240, 372, { name: 'HONEY', ko: item.ko, color, icon, tag: '60g' }, 2);
      g.fillStyle = '#ffffff';
      g.textAlign = 'center';
      g.font = `800 20px ${KO}`;
      g.fillText(item.koSub, 128, 322, 220);
    });
  }
  return canvasTex(512, 384, (g) => {
    const grad = g.createLinearGradient(0, 0, 0, 384);
    grad.addColorStop(0, shade(item.paper.length === 7 ? item.paper : '#ffffff', 1.1));
    grad.addColorStop(1, item.paper);
    g.fillStyle = grad;
    g.fillRect(0, 0, 512, 384);
    g.fillStyle = item.ink;
    g.fillRect(0, 0, 512, 40);
    g.fillRect(0, 344, 512, 40);
    g.fillStyle = '#ffffff';
    g.font = `800 22px ${EN}`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(item.category.toUpperCase(), 256, 21, 480);
    drawIcon(g, icon, 110, 170, 70, color);
    g.fillStyle = item.ink;
    g.textAlign = 'left';
    g.font = `900 58px ${KO}`;
    g.fillText(item.ko, 205, 140, 290);
    g.font = `700 32px ${KO}`;
    g.fillText(item.koSub, 205, 215, 290);
    g.fillStyle = color;
    rr(g, 205, 245, 150, 14, 7);
    g.fill();
    g.fillStyle = 'rgba(255,255,255,0.35)';
    g.fillRect(0, 40, 70, 304);
    g.fillStyle = '#ffffff';
    g.font = `800 20px ${EN}`;
    g.textAlign = 'center';
    g.fillText('FRAGRANCE-FREE · DERMA TESTED', 256, 365, 480);
  });
}

/** 마스크팩 포장 (낱개) */
/** 교체 슬롯: public/textures/items/packet-<id> (5:7) */
export function maskPacketTexture(item: ShopItem): THREE.Texture {
  return slotTexture(`items/packet-${item.id}`, drawMaskPacket(item));
}

function drawMaskPacket(item: ShopItem): THREE.CanvasTexture {
  return canvasTex(240, 336, (g) => {
    g.fillStyle = item.paper;
    g.fillRect(0, 0, 240, 336);
    drawMaskPack(g, 8, 8, 224, 320, { name: 'ALOE', ko: item.ko, color: hex(item.color), icon: 'leaf', tag: item.koSub.split(' · ')[0] });
  });
}

/** 가게 간판 (뒷벽): 가상 상호 OLIVE TOWN + 나뭇잎 모양 */
export function brandSignTexture(): THREE.CanvasTexture {
  return canvasTex(1024, 192, (g) => {
    g.fillStyle = '#ffffff';
    g.fillRect(0, 0, 1024, 192);
    g.fillStyle = '#3f9a37';
    g.beginPath();
    g.moveTo(120, 150);
    g.bezierCurveTo(60, 110, 80, 40, 170, 30);
    g.bezierCurveTo(190, 100, 160, 140, 120, 150);
    g.fill();
    g.strokeStyle = '#ffffff';
    g.lineWidth = 6;
    g.beginPath();
    g.moveTo(116, 140);
    g.lineTo(158, 50);
    g.stroke();
    g.fillStyle = '#2d3a2d';
    g.textAlign = 'left';
    g.textBaseline = 'middle';
    g.font = `800 112px ${EN}`;
    g.fillText('OLIVE TOWN', 220, 92, 760);
  });
}

/** 입간판 모델 그림 (단순화한 가상 인물 + 문구). 실제 모델 얼굴 아님 */
export function standeeTexture(): THREE.CanvasTexture {
  return canvasTex(256, 512, (g) => {
    const grad = g.createLinearGradient(0, 0, 0, 512);
    grad.addColorStop(0, '#ffe3ec');
    grad.addColorStop(1, '#fdf6f0');
    g.fillStyle = grad;
    g.fillRect(0, 0, 256, 512);
    g.fillStyle = '#5a3a2a'; // 머리
    g.beginPath();
    g.ellipse(128, 200, 78, 96, 0, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#f7d9c4'; // 얼굴
    g.beginPath();
    g.ellipse(128, 215, 56, 70, 0, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#3a2a22';
    g.fillRect(96, 208, 18, 5);
    g.fillRect(142, 208, 18, 5);
    g.strokeStyle = '#d9667a';
    g.lineWidth = 5;
    g.beginPath();
    g.arc(128, 246, 14, 0.2, Math.PI - 0.2);
    g.stroke();
    g.fillStyle = '#ffffff'; // 어깨 + 크림 병
    g.fillRect(40, 300, 176, 120);
    g.fillStyle = '#8fd16a';
    rr(g, 150, 300, 50, 90, 10);
    g.fill();
    g.fillStyle = '#2b3a2b';
    g.textAlign = 'center';
    g.font = `800 34px ${EN}`;
    g.fillText('GLOW WEEK', 128, 56);
    g.font = `700 30px ${KO}`;
    g.fillText('마스크팩 1+1', 128, 98);
    g.fillStyle = '#d9667a';
    g.font = `800 36px ${EN}`;
    g.fillText('1+1', 128, 470);
  });
}

/** 유리 너머 낮 거리 풍경: 하늘, 파스텔 건물, 빨간 DASO 간판 건물, 행인, 전구 줄 */
export function streetBackdropTexture(shop: 'olive' | 'daso' = 'olive'): THREE.CanvasTexture {
  const W = 1536;
  const H = 512;
  return canvasTex(W, H, (g) => {
    const sky = g.createLinearGradient(0, 0, 0, H);
    sky.addColorStop(0, '#9fd3f2');
    sky.addColorStop(0.6, '#e8f4fb');
    g.fillStyle = sky;
    g.fillRect(0, 0, W, H);
    const r = rng(21);
    const cols = ['#e9d9c8', '#d6dde6', '#f0e0d0', '#c9d4c8', '#e6d3d9', '#d8cfc0'];
    for (let x = -20; x < W; ) {
      const w = 140 + r() * 120;
      const h = 220 + r() * 160;
      g.fillStyle = cols[Math.floor(r() * cols.length)];
      g.fillRect(x, H - 120 - h, w, h);
      g.fillStyle = 'rgba(80,110,140,0.45)';
      for (let wy = H - 120 - h + 24; wy < H - 150; wy += 46)
        for (let wx = x + 16; wx < x + w - 30; wx += 44) g.fillRect(wx, wy, 26, 30);
      x += w + 6;
    }
    // 마주 보는 가게 (OLIVE TOWN 안에서는 빨간 DASO, DASO 안에서는 초록 OLIVE TOWN)
    const across = shop === 'olive' ? { band: '#e53935', name: 'DASO' } : { band: '#4caf50', name: 'OLIVE TOWN' };
    g.fillStyle = '#ffffff';
    g.fillRect(560, H - 250, 420, 150);
    g.fillStyle = across.band;
    g.fillRect(560, H - 250, 420, 66);
    g.fillStyle = '#ffffff';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.font = `800 56px ${EN}`;
    g.fillText(across.name, 770, H - 217, 380);
    g.fillStyle = '#cfe8f7';
    g.fillRect(580, H - 180, 380, 70);
    // 인도
    g.fillStyle = '#c9c4bd';
    g.fillRect(0, H - 120, W, 120);
    g.fillStyle = '#d97a7a';
    for (let x = 0; x < W; x += 64) g.fillRect(x + ((x / 64) % 2) * 32, H - 60, 32, 18);
    // 행인
    const shirt = ['#ff8a65', '#4db6ac', '#7986cb', '#ffd54f', '#f06292'];
    for (let i = 0; i < 9; i++) {
      const x = 80 + i * 165 + r() * 60;
      g.fillStyle = shirt[i % shirt.length];
      g.fillRect(x, H - 190, 22, 50);
      g.fillStyle = '#f2cfae';
      g.beginPath();
      g.arc(x + 11, H - 200, 12, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = '#34495e';
      g.fillRect(x + 2, H - 140, 18, 44);
    }
    // 전구 줄
    g.strokeStyle = 'rgba(60,60,60,0.7)';
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(0, 90);
    g.quadraticCurveTo(W / 4, 150, W / 2, 90);
    g.quadraticCurveTo((W * 3) / 4, 150, W, 90);
    g.stroke();
    g.fillStyle = '#ffe28a';
    for (let t = 0; t <= 1; t += 0.03) {
      const seg = t < 0.5 ? t * 2 : (t - 0.5) * 2;
      const x0 = t < 0.5 ? 0 : W / 2;
      const x = x0 + seg * (W / 2);
      const y = 90 + Math.sin(seg * Math.PI) * 30 + 4;
      g.beginPath();
      g.arc(x, y, 5, 0, Math.PI * 2);
      g.fill();
    }
  });
}
