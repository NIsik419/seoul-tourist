/**
 * 4컷 사진 스트립 합성 (세로 1열 4장 + KOIN 표기 + 링크).
 * 로고는 config.ts BRAND.logoUrl 이 있으면 그 이미지, 없으면 글자로 쓴다.
 */
import { BRAND } from '../config';

export const SHOT_W = 540;
export const SHOT_H = 405;

export interface FrameStyle {
  id: string;
  label: string;
  bg: string;
  ink: string;
  /** 부스 배경판 색 (3D) */
  backdrop: number;
}

export const FRAME_STYLES: FrameStyle[] = [
  { id: 'pink', label: 'Pink', bg: '#ffd6e0', ink: '#1b1d2a', backdrop: 0xffc2d4 },
  { id: 'black', label: 'Black', bg: '#1b1d2a', ink: '#ffffff', backdrop: 0x3a3d5c },
  { id: 'mint', label: 'Mint', bg: '#c8f0e0', ink: '#1b1d2a', backdrop: 0xa8e6cf },
];

const W = 600;
const PAD = 30;
const GAP = 16;
const HEAD = 90;
const FOOT = 200;
const FONT = 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';

let logoPromise: Promise<HTMLImageElement | null> | null = null;

/** 로고는 한 번만 받는다. 설정이 없거나 실패하면 null → 글자로 대신 */
export function loadLogo(): Promise<HTMLImageElement | null> {
  if (!logoPromise) {
    logoPromise = new Promise((resolve) => {
      if (!BRAND.logoUrl) {
        resolve(null);
        return;
      }
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => resolve(null);
      img.src = BRAND.logoUrl;
    });
  }
  return logoPromise;
}

export function composeStrip(
  shots: HTMLCanvasElement[],
  style: FrameStyle,
  siteUrl: string,
  logo: HTMLImageElement | null,
  date = new Date(),
): HTMLCanvasElement {
  const H = HEAD + shots.length * SHOT_H + (shots.length - 1) * GAP + FOOT;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const c = canvas.getContext('2d')!;

  c.fillStyle = style.bg;
  c.fillRect(0, 0, W, H);
  c.fillStyle = style.ink;
  c.textBaseline = 'middle';

  // 머리: 제목 + 날짜
  c.textAlign = 'left';
  c.font = `800 30px ${FONT}`;
  c.fillText('HONGDAE · 4-CUT', PAD, HEAD / 2 + 2);
  c.textAlign = 'right';
  c.font = `600 18px ${FONT}`;
  c.globalAlpha = 0.7;
  c.fillText(formatDate(date), W - PAD, HEAD / 2 + 2);
  c.globalAlpha = 1;

  // 사진 4장
  shots.forEach((shot, i) => {
    const y = HEAD + i * (SHOT_H + GAP);
    c.save();
    roundRect(c, PAD, y, SHOT_W, SHOT_H, 14);
    c.clip();
    c.drawImage(shot, PAD, y, SHOT_W, SHOT_H);
    c.restore();
  });

  // 발: KOIN 표기 + 문구 + 링크
  const fy = H - FOOT;
  c.textAlign = 'center';
  if (logo) {
    const lh = 64;
    const lw = (logo.width / logo.height) * lh;
    c.drawImage(logo, W / 2 - lw / 2, fy + 28, lw, lh);
  } else {
    c.font = `900 64px ${FONT}`;
    c.fillText('KOIN', W / 2, fy + 62);
  }
  c.font = `700 22px ${FONT}`;
  c.fillText('Walk Hongdae before you go', W / 2, fy + 122);
  c.font = `500 18px ${FONT}`;
  c.globalAlpha = 0.75;
  c.fillText(siteUrl, W / 2, fy + 156, W - PAD * 2);
  c.globalAlpha = 1;
  return canvas;
}

function formatDate(d: Date): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}.${p(d.getMonth() + 1)}.${p(d.getDate())}`;
}

function roundRect(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
  c.beginPath();
  c.moveTo(x + r, y);
  c.arcTo(x + w, y, x + w, y + h, r);
  c.arcTo(x + w, y + h, x, y + h, r);
  c.arcTo(x, y + h, x, y, r);
  c.arcTo(x, y, x + w, y, r);
  c.closePath();
}
