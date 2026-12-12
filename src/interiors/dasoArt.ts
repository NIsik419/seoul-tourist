import * as THREE from 'three';
import { slotTexture } from './textureSlot';
import { canvasTex } from './oliveArt';
import type { ShopItem } from './oliveData';
import { SNACK_BAGS, drawNotebook, drawPouch, drawSnackBag, type PackSpec } from './productArt';

/** DASO(가상 생활용품 매장) 안쪽 그림들. 전부 코드로 그림, 실제 로고 없음 */
const KO = '"Apple SD Gothic Neo", "Noto Sans KR", "Noto Sans CJK KR", "Malgun Gothic", sans-serif';
const EN = '"Arial Black", "Helvetica Neue", Arial, sans-serif';

function rng(seed: number): () => number {
  let s = seed;
  return () => ((s = (s * 16807) % 2147483647) / 2147483647);
}

/** 과자 벽: 줄마다 이름·그림이 있는 봉지 (가상 상품) */
export function snackWallTexture(): THREE.CanvasTexture {
  const W = 2048;
  const H = 512;
  return canvasTex(W, H, (g) => {
    g.fillStyle = '#f1efe9';
    g.fillRect(0, 0, W, H);
    const r = rng(9);
    const rows = 4;
    const rh = H / rows;
    for (let row = 0; row < rows; row++) {
      g.fillStyle = row % 2 ? '#ece9e1' : '#f7f5ef';
      g.fillRect(0, row * rh, W, rh);
      let x = 10;
      let k = row * 2;
      while (x < W - 100) {
        const spec = SNACK_BAGS[(k++ + Math.floor(r() * 3)) % SNACK_BAGS.length];
        const bw = 78 + Math.floor(r() * 18);
        const bh = rh - 30 - Math.floor(r() * 8);
        drawSnackBag(g, x, row * rh + (rh - 14 - bh), bw, bh, spec, k);
        x += bw + 6;
      }
      g.fillStyle = '#c9ccd0';
      g.fillRect(0, (row + 1) * rh - 14, W, 8);
      for (let px = 24; px < W; px += 112) {
        g.fillStyle = '#ffffff';
        g.fillRect(px, (row + 1) * rh - 12, 62, 11);
        g.fillStyle = '#d32f2f';
        g.font = `800 12px ${EN}`;
        g.textAlign = 'center';
        g.fillText('₩' + (1000 + Math.floor(r() * 4) * 500).toLocaleString('en-US'), px + 31, (row + 1) * rh - 3);
      }
    }
  });
}

export function snackHeaderTexture(): THREE.CanvasTexture {
  return canvasTex(1024, 160, (g) => {
    g.fillStyle = '#d32f2f';
    g.fillRect(0, 0, 1024, 160);
    g.fillStyle = '#ffffff';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.font = `800 82px ${EN}`;
    g.fillText('KOREAN SNACKS', 430, 66);
    g.font = `700 44px ${KO}`;
    g.fillText('과자 · 간식', 430, 128);
    g.fillStyle = '#ffd54f';
    for (const [x, y] of [[820, 60], [900, 100], [960, 50]] as const) {
      g.beginPath();
      g.arc(x, y, 26, 0, Math.PI * 2);
      g.fill();
    }
  });
}

/** 기념품 진열대 가운데 판: 제목 + 구역 머리글 + 그 구역 상품 한 줄 */
export function souvenirDividerTexture(): THREE.CanvasTexture {
  return canvasTex(2048, 512, (g) => {
    g.fillStyle = '#fbf6f4';
    g.fillRect(0, 0, 2048, 512);
    g.fillStyle = '#c62828';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.font = `800 120px ${EN}`;
    g.fillText('KOREAN SOUVENIR', 1024, 70, 1900);
    const sec = [
      { c: '#e53935', bg: '#fde3e1', t: 'Traditional Pouch', k: '전통 복주머니' },
      { c: '#fbc02d', bg: '#fdf2c8', t: 'Notebooks', k: '문구 · 노트' },
      { c: '#f06292', bg: '#fcdce7', t: 'Hangul Stickers', k: '한글 스티커' },
    ];
    const sw = 672;
    const pouchColors = ['#e53935', '#2e7dff', '#ffb300', '#8e24aa', '#43a047', '#ec407a'];
    const nb: PackSpec[] = [
      { name: 'NOTE', ko: '노트', color: '#fbc02d', icon: 'star' },
      { name: 'HANGUL', ko: '한글', color: '#42a5f5', icon: 'flower' },
      { name: 'SEOUL', ko: '서울', color: '#ec407a', icon: 'heart' },
      { name: 'DIARY', ko: '일기', color: '#66bb6a', icon: 'leaf' },
      { name: 'MEMO', ko: '메모', color: '#ff8a65', icon: 'sun' },
      { name: 'SKETCH', ko: '스케치', color: '#8e6bd0', icon: 'wave' },
    ];
    sec.forEach((s, i) => {
      const x = 10 + i * (sw + 8);
      g.fillStyle = s.bg;
      g.fillRect(x, 150, sw, 350);
      g.fillStyle = s.c;
      g.fillRect(x, 150, sw, 92);
      g.fillStyle = '#ffffff';
      g.font = `800 46px ${EN}`;
      g.fillText(s.t, x + sw / 2, 186, sw - 40);
      g.font = `700 30px ${KO}`;
      g.fillText(s.k, x + sw / 2, 222, sw - 40);
      for (let k = 0; k < 6; k++) {
        const bx = x + 18 + k * 106;
        if (i === 0) drawPouch(g, bx + 4, 285, 84, 170, pouchColors[k % pouchColors.length]);
        else if (i === 1) drawNotebook(g, bx + 2, 270, 90, 215, nb[k]);
        else {
          g.save();
          g.translate(bx + 46, 378);
          g.rotate(((k % 3) - 1) * 0.08);
          g.translate(-46, -108);
          g.fillStyle = '#ffffff';
          g.fillRect(0, 0, 92, 216);
          g.strokeStyle = '#e1e1e1';
          g.strokeRect(0, 0, 92, 216);
          const cols = ['#ef5350', '#ffb300', '#42a5f5', '#66bb6a', '#ab47bc', '#ff7043'];
          const letters = ['ㄱ', 'ㄴ', 'ㄷ', 'ㅏ', 'ㅓ', 'ㅗ', 'ㅂ', 'ㅅ', 'ㅁ', 'ㅜ', 'ㅣ', 'ㅇ'];
          g.font = `800 20px ${KO}`;
          letters.forEach((l, q) => {
            const cx = 24 + (q % 3) * 22;
            const cy = 30 + Math.floor(q / 3) * 38;
            g.fillStyle = cols[(q + k) % cols.length];
            g.beginPath();
            g.arc(cx, cy, 11, 0, Math.PI * 2);
            g.fill();
            g.fillStyle = '#ffffff';
            g.fillText(l, cx, cy + 1);
          });
          g.fillStyle = '#f06292';
          g.font = `800 14px ${EN}`;
          g.fillText('STICKER', 46, 200);
          g.restore();
        }
      }
    });
  });
}

/** 한글 스티커 낱장 */
/** 교체 슬롯: public/textures/items/sticker-<id> (5:7) */
export function stickerSheetTexture(item: ShopItem): THREE.Texture {
  return slotTexture(`items/sticker-${item.id}`, drawStickerSheet(item));
}

function drawStickerSheet(item: ShopItem): THREE.CanvasTexture {
  return canvasTex(160, 224, (g) => {
    g.fillStyle = '#ffffff';
    g.fillRect(0, 0, 160, 224);
    const colors = ['#ef5350', '#ffb300', '#42a5f5', '#66bb6a', '#ab47bc', '#ff7043'];
    const letters = ['ㄱ', 'ㄴ', 'ㄷ', 'ㅏ', 'ㅓ', 'ㅗ', 'ㅂ', 'ㅅ', 'ㅁ', 'ㅜ', 'ㅣ', 'ㅇ'];
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.font = `800 30px ${KO}`;
    letters.forEach((l, i) => {
      const x = 26 + (i % 3) * 54;
      const y = 40 + Math.floor(i / 3) * 40;
      g.fillStyle = colors[i % colors.length];
      g.beginPath();
      g.arc(x, y, 18, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = '#ffffff';
      g.fillText(l, x, y + 1);
    });
    g.fillStyle = item.ink;
    g.font = `800 22px ${KO}`;
    g.fillText(item.ko, 80, 206, 148);
  });
}

/** 뒷벽 상호 간판: 가상 DASO (실제 로고 모양을 쓰지 않는 단순 글자) */
export function dasoSignTexture(): THREE.CanvasTexture {
  return canvasTex(1024, 192, (g) => {
    g.fillStyle = '#ffffff';
    g.fillRect(0, 0, 1024, 192);
    g.fillStyle = '#d32f2f';
    g.textAlign = 'left';
    g.textBaseline = 'middle';
    g.font = `800 120px ${EN}`;
    g.fillText('DASO', 70, 86);
    g.font = `700 40px ${KO}`;
    g.fillText('생활용품 · 기념품', 480, 70, 500);
    g.font = `700 30px ${EN}`;
    g.fillStyle = '#7b1f1f';
    g.fillText('EVERYDAY GOODS  ₩1,000~5,000', 480, 128, 520);
  });
}

/** 셀프 계산대 화면 */
export function kioskScreenTexture(): THREE.CanvasTexture {
  return canvasTex(256, 192, (g) => {
    g.fillStyle = '#eaf4ff';
    g.fillRect(0, 0, 256, 192);
    g.fillStyle = '#d32f2f';
    g.fillRect(0, 0, 256, 34);
    g.fillStyle = '#ffffff';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.font = `800 20px ${KO}`;
    g.fillText('바코드를 스캔해 주세요', 128, 18, 240);
    const btn = ['봉투', '결제', '취소', '도움'];
    btn.forEach((b, i) => {
      const x = 14 + (i % 2) * 120;
      const y = 60 + Math.floor(i / 2) * 60;
      g.fillStyle = i === 1 ? '#2e7dff' : '#ffffff';
      g.fillRect(x, y, 108, 48);
      g.strokeStyle = '#9aa7b5';
      g.strokeRect(x, y, 108, 48);
      g.fillStyle = i === 1 ? '#ffffff' : '#1b2430';
      g.font = `800 22px ${KO}`;
      g.fillText(b, x + 54, y + 25);
    });
  });
}
