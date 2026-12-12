import * as THREE from 'three';
import { canvasTex } from './oliveArt';
import type { ShopItem } from './oliveData';

/** DASO(가상 생활용품 매장) 안쪽 그림들. 전부 코드로 그림, 실제 로고 없음 */
const KO = '"Apple SD Gothic Neo", "Noto Sans KR", "Noto Sans CJK KR", "Malgun Gothic", sans-serif';
const EN = '"Arial Black", "Helvetica Neue", Arial, sans-serif';

function rng(seed: number): () => number {
  let s = seed;
  return () => ((s = (s * 16807) % 2147483647) / 2147483647);
}

/** 과자 벽: 줄마다 알록달록한 과자 봉지 */
export function snackWallTexture(): THREE.CanvasTexture {
  const W = 1536;
  const H = 384;
  return canvasTex(W, H, (g) => {
    g.fillStyle = '#f1efe9';
    g.fillRect(0, 0, W, H);
    const palette = ['#ff8a65', '#ffd54f', '#81d4fa', '#f48fb1', '#a5d6a7', '#ff7043', '#fff176', '#4fc3f7', '#ffb74d', '#ce93d8'];
    const r = rng(9);
    const rows = 6;
    const rh = H / rows;
    for (let row = 0; row < rows; row++) {
      let x = 6;
      while (x < W - 50) {
        const color = palette[Math.floor(r() * palette.length)];
        const w = 34 + Math.floor(r() * 20);
        const h = rh - 22 - Math.floor(r() * 8);
        g.fillStyle = color;
        g.fillRect(x, row * rh + 10, w, h);
        g.fillStyle = 'rgba(255,255,255,0.8)'; // 윗면 접힌 띠 + 가운데 그림
        g.fillRect(x, row * rh + 10, w, 6);
        g.beginPath();
        g.arc(x + w / 2, row * rh + 10 + h * 0.5, w * 0.24, 0, Math.PI * 2);
        g.fill();
        g.fillStyle = 'rgba(0,0,0,0.18)';
        g.fillRect(x, row * rh + 10 + h - 12, w, 12);
        x += w + 4;
      }
      g.fillStyle = '#c9ccd0';
      g.fillRect(0, (row + 1) * rh - 10, W, 6);
      g.fillStyle = '#ffffff';
      for (let px = 20; px < W; px += 96) g.fillRect(px, (row + 1) * rh - 7, 40, 6);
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

/** 기념품 진열대 가운데 판 */
export function souvenirDividerTexture(): THREE.CanvasTexture {
  return canvasTex(1536, 384, (g) => {
    g.fillStyle = '#fbf6f4';
    g.fillRect(0, 0, 1536, 384);
    g.fillStyle = '#c62828';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.font = `800 112px ${EN}`;
    g.fillText('KOREAN SOUVENIR', 768, 96, 1440);
    const sec = [
      { c: '#e53935', t: 'Traditional Pouch', k: '전통 복주머니' },
      { c: '#fbc02d', t: 'Notebooks', k: '문구 · 노트' },
      { c: '#f06292', t: 'Hangul Stickers', k: '한글 스티커' },
    ];
    sec.forEach((s, i) => {
      const x = 14 + i * 506;
      g.fillStyle = s.c;
      g.fillRect(x, 190, 490, 170);
      g.fillStyle = '#ffffff';
      g.font = `800 50px ${EN}`;
      g.fillText(s.t, x + 245, 255, 450);
      g.font = `700 36px ${KO}`;
      g.fillText(s.k, x + 245, 318, 450);
    });
  });
}

/** 한글 스티커 낱장 */
export function stickerSheetTexture(item: ShopItem): THREE.CanvasTexture {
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
