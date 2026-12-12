/**
 * 진열 상품 포장 그림 공용 도구 (캔버스 2D). 전부 가상 브랜드·일반 명사, 실제 로고·실존 인물 얼굴 없음.
 * 마스크팩 벽, 과자 벽, 스캔하는 핵심 상품 라벨이 같은 그림 규칙(색 띠, 일러스트 배지, 이름, 광택)을 쓰게 한다.
 */
import { itemsOf, type Shape } from './productCatalog';

const KO = '"Apple SD Gothic Neo", "Noto Sans KR", "Noto Sans CJK KR", "Malgun Gothic", sans-serif';
const EN = '"Arial Black", "Helvetica Neue", Arial, sans-serif';

type G = CanvasRenderingContext2D;

export function rng(seed: number): () => number {
  let s = seed;
  return () => ((s = (s * 16807) % 2147483647) / 2147483647);
}

export function shade(hex: string, k: number): string {
  const n = parseInt(hex.slice(1), 16);
  const f = (v: number) => Math.max(0, Math.min(255, Math.round(k < 1 ? v * k : v + (255 - v) * (k - 1))));
  return `rgb(${f(n >> 16)},${f((n >> 8) & 255)},${f(n & 255)})`;
}

function rrect(g: G, x: number, y: number, w: number, h: number, r: number): void {
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
}

export type IconKind = 'leaf' | 'peach' | 'drop' | 'star' | 'heart' | 'flower' | 'face' | 'berry' | 'sun' | 'wave';

/** 배지 안 일러스트 (r = 반지름) */
export function drawIcon(g: G, kind: IconKind, cx: number, cy: number, r: number, color: string): void {
  g.save();
  g.translate(cx, cy);
  g.fillStyle = '#ffffff';
  g.beginPath();
  g.arc(0, 0, r, 0, Math.PI * 2);
  g.fill();
  g.lineWidth = Math.max(1, r * 0.08);
  g.strokeStyle = shade(color, 0.8);
  g.stroke();
  const c1 = shade(color, 0.75);
  g.fillStyle = c1;
  const s = r * 0.62;
  switch (kind) {
    case 'leaf':
      g.beginPath();
      g.moveTo(-s, s * 0.6);
      g.quadraticCurveTo(-s * 0.9, -s, s, -s);
      g.quadraticCurveTo(s * 0.9, s * 0.9, -s, s * 0.6);
      g.fill();
      g.strokeStyle = '#fff';
      g.lineWidth = r * 0.07;
      g.beginPath();
      g.moveTo(-s * 0.8, s * 0.5);
      g.lineTo(s * 0.5, -s * 0.5);
      g.stroke();
      break;
    case 'peach':
      g.fillStyle = '#ff9f8a';
      g.beginPath();
      g.arc(0, s * 0.15, s * 0.85, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = '#6cc04a';
      g.beginPath();
      g.ellipse(s * 0.25, -s * 0.8, s * 0.35, s * 0.18, -0.5, 0, Math.PI * 2);
      g.fill();
      break;
    case 'drop':
      g.beginPath();
      g.moveTo(0, -s);
      g.quadraticCurveTo(s, s * 0.2, 0, s);
      g.quadraticCurveTo(-s, s * 0.2, 0, -s);
      g.fill();
      break;
    case 'star':
      g.beginPath();
      for (let i = 0; i < 10; i++) {
        const a = -Math.PI / 2 + (i * Math.PI) / 5;
        const rad = i % 2 ? s * 0.45 : s;
        g.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
      }
      g.closePath();
      g.fill();
      break;
    case 'heart':
      g.beginPath();
      g.moveTo(0, s * 0.8);
      g.bezierCurveTo(-s * 1.4, -s * 0.2, -s * 0.5, -s * 1.1, 0, -s * 0.3);
      g.bezierCurveTo(s * 0.5, -s * 1.1, s * 1.4, -s * 0.2, 0, s * 0.8);
      g.fill();
      break;
    case 'flower':
      for (let i = 0; i < 5; i++) {
        g.beginPath();
        g.ellipse(Math.cos((i * Math.PI * 2) / 5) * s * 0.5, Math.sin((i * Math.PI * 2) / 5) * s * 0.5, s * 0.38, s * 0.38, 0, 0, Math.PI * 2);
        g.fill();
      }
      g.fillStyle = '#ffd54f';
      g.beginPath();
      g.arc(0, 0, s * 0.28, 0, Math.PI * 2);
      g.fill();
      break;
    case 'face':
      g.fillStyle = shade(color, 1.5);
      g.beginPath();
      g.ellipse(0, 0, s * 0.72, s, 0, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = c1;
      g.fillRect(-s * 0.5, -s * 0.25, s * 0.3, s * 0.14);
      g.fillRect(s * 0.2, -s * 0.25, s * 0.3, s * 0.14);
      g.fillRect(-s * 0.2, s * 0.35, s * 0.4, s * 0.1);
      break;
    case 'berry':
      g.fillStyle = '#e0457b';
      g.beginPath();
      g.arc(0, s * 0.1, s * 0.8, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = '#6cc04a';
      g.fillRect(-s * 0.3, -s * 0.85, s * 0.6, s * 0.22);
      g.fillStyle = '#fff';
      for (const [dx, dy] of [[-0.3, 0], [0.25, -0.1], [0, 0.4], [-0.1, 0.65]] as const) g.fillRect(dx * s, dy * s, s * 0.09, s * 0.09);
      break;
    case 'sun':
      g.fillStyle = '#ffb300';
      g.beginPath();
      g.arc(0, 0, s * 0.5, 0, Math.PI * 2);
      g.fill();
      g.strokeStyle = '#ffb300';
      g.lineWidth = r * 0.1;
      for (let i = 0; i < 8; i++) {
        const a = (i * Math.PI) / 4;
        g.beginPath();
        g.moveTo(Math.cos(a) * s * 0.7, Math.sin(a) * s * 0.7);
        g.lineTo(Math.cos(a) * s * 1.0, Math.sin(a) * s * 1.0);
        g.stroke();
      }
      break;
    case 'wave':
      g.strokeStyle = c1;
      g.lineWidth = r * 0.14;
      for (const dy of [-0.4, 0.1, 0.6]) {
        g.beginPath();
        g.moveTo(-s, dy * s);
        g.bezierCurveTo(-s * 0.5, (dy - 0.3) * s, -s * 0.2, (dy + 0.3) * s, 0, dy * s);
        g.bezierCurveTo(s * 0.3, (dy - 0.3) * s, s * 0.6, (dy + 0.3) * s, s, dy * s);
        g.stroke();
      }
      break;
  }
  g.restore();
}

export interface PackSpec {
  /** 영문 이름 (가상 상표 아님, 성분/맛 같은 일반 명사) */
  name: string;
  ko: string;
  color: string;
  icon: IconKind;
  /** 윗줄 작은 글자 (예: 1 SHEET, 70g) */
  tag?: string;
}

/** 마스크팩 낱개 (세로 파우치): 톱니 윗단 + 색 띠 + 배지 + 이름 + 광택 */
export function drawMaskPack(g: G, x: number, y: number, w: number, h: number, p: PackSpec): void {
  g.save();
  g.translate(x, y);
  const grad = g.createLinearGradient(0, 0, w, 0);
  grad.addColorStop(0, shade(p.color, 1.25));
  grad.addColorStop(0.5, p.color);
  grad.addColorStop(1, shade(p.color, 0.82));
  g.fillStyle = grad;
  rrect(g, 0, 0, w, h, w * 0.08);
  g.fill();
  // 윗·아랫 톱니 접합부
  g.fillStyle = shade(p.color, 0.7);
  const t = Math.max(2, w / 10);
  for (let i = 0; i < w; i += t) {
    g.fillRect(i, 0, t / 2, h * 0.035);
    g.fillRect(i, h - h * 0.035, t / 2, h * 0.035);
  }
  // 흰 라벨판
  g.fillStyle = 'rgba(255,255,255,0.94)';
  rrect(g, w * 0.08, h * 0.1, w * 0.84, h * 0.62, w * 0.1);
  g.fill();
  drawIcon(g, p.icon, w / 2, h * 0.29, w * 0.3, p.color);
  g.fillStyle = shade(p.color, 0.55);
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.font = `800 ${Math.round(w * 0.2)}px ${EN}`;
  g.fillText(p.name, w / 2, h * 0.53, w * 0.78);
  g.font = `700 ${Math.round(w * 0.15)}px ${KO}`;
  g.fillText(p.ko, w / 2, h * 0.64, w * 0.78);
  // 아래 색 띠 + 작은 글자
  g.fillStyle = shade(p.color, 0.62);
  g.font = `700 ${Math.round(w * 0.12)}px ${EN}`;
  g.fillStyle = '#ffffff';
  g.fillText(p.tag ?? '1 SHEET', w / 2, h * 0.84, w * 0.8);
  g.fillStyle = 'rgba(255,255,255,0.18)';
  g.beginPath();
  g.moveTo(w * 0.05, 0);
  g.lineTo(w * 0.35, 0);
  g.lineTo(w * 0.05, h * 0.5);
  g.closePath();
  g.fill();
  g.restore();
}

/** 과자 봉지 (세로): 주름 윗·아랫단 + 물결 무늬 + 배지 + 이름 + 별 스티커 */
export function drawSnackBag(g: G, x: number, y: number, w: number, h: number, p: PackSpec, seed = 1): void {
  const r = rng(seed);
  g.save();
  g.translate(x, y);
  const grad = g.createLinearGradient(0, 0, w, 0);
  grad.addColorStop(0, shade(p.color, 1.2));
  grad.addColorStop(0.45, p.color);
  grad.addColorStop(1, shade(p.color, 0.78));
  g.fillStyle = grad;
  g.beginPath();
  g.moveTo(w * 0.04, 0);
  g.lineTo(w * 0.96, 0);
  g.quadraticCurveTo(w * 1.02, h * 0.5, w * 0.96, h);
  g.lineTo(w * 0.04, h);
  g.quadraticCurveTo(-w * 0.02, h * 0.5, w * 0.04, 0);
  g.fill();
  // 주름 띠
  g.fillStyle = 'rgba(255,255,255,0.55)';
  g.fillRect(w * 0.04, 0, w * 0.92, h * 0.07);
  g.fillRect(w * 0.04, h * 0.93, w * 0.92, h * 0.07);
  g.strokeStyle = 'rgba(0,0,0,0.18)';
  g.lineWidth = 1;
  for (let i = 0; i < 6; i++) {
    g.beginPath();
    g.moveTo(w * (0.1 + i * 0.15), 0);
    g.lineTo(w * (0.1 + i * 0.15), h * 0.07);
    g.stroke();
  }
  // 물결 무늬
  g.strokeStyle = 'rgba(255,255,255,0.28)';
  g.lineWidth = Math.max(1.5, w * 0.05);
  for (let k = 0; k < 4; k++) {
    g.beginPath();
    const yy = h * (0.16 + k * 0.07);
    g.moveTo(w * 0.05, yy);
    for (let i = 1; i <= 4; i++) g.quadraticCurveTo(w * (0.05 + i * 0.225 - 0.11), yy + (i % 2 ? -1 : 1) * h * 0.03, w * (0.05 + i * 0.225), yy);
    g.stroke();
  }
  drawIcon(g, p.icon, w / 2, h * 0.5, w * 0.31, p.color);
  g.fillStyle = '#ffffff';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.shadowColor = 'rgba(0,0,0,0.35)';
  g.shadowBlur = 3;
  g.font = `900 ${Math.round(w * 0.22)}px ${EN}`;
  g.fillText(p.name, w / 2, h * 0.74, w * 0.88);
  g.font = `800 ${Math.round(w * 0.16)}px ${KO}`;
  g.fillText(p.ko, w / 2, h * 0.83, w * 0.88);
  g.shadowBlur = 0;
  if (r() > 0.55) {
    g.fillStyle = '#ffd54f';
    g.beginPath();
    for (let i = 0; i < 16; i++) {
      const a = (i * Math.PI) / 8;
      const rad = i % 2 ? w * 0.13 : w * 0.2;
      g.lineTo(w * 0.78 + Math.cos(a) * rad, h * 0.25 + Math.sin(a) * rad);
    }
    g.closePath();
    g.fill();
    g.fillStyle = '#7a1d1d';
    g.font = `900 ${Math.round(w * 0.1)}px ${EN}`;
    g.fillText('NEW', w * 0.78, h * 0.25);
  }
  g.fillStyle = 'rgba(255,255,255,0.2)';
  g.fillRect(w * 0.08, h * 0.08, w * 0.12, h * 0.84);
  g.restore();
}

/** 마스크팩 낱개 12종 · 과자 봉지 10종 (목록은 productCatalog.json) */
export const MASK_PACKS: PackSpec[] = itemsOf('olive', 'pouch');
export const SNACK_BAGS: PackSpec[] = itemsOf('daso', 'bag');

/** 화장품 병 (세럼·토너): 뚜껑 + 목 + 몸통 라벨 */
export function drawBottle(g: G, x: number, y: number, w: number, h: number, p: PackSpec, tall = false): void {
  g.save();
  g.translate(x, y);
  const capH = h * (tall ? 0.16 : 0.12);
  const neckH = h * 0.06;
  g.fillStyle = shade(p.color, 0.6);
  rrect(g, w * 0.3, 0, w * 0.4, capH, 3);
  g.fill();
  g.fillStyle = 'rgba(255,255,255,0.8)';
  g.fillRect(w * 0.38, capH, w * 0.24, neckH);
  const grad = g.createLinearGradient(0, 0, w, 0);
  grad.addColorStop(0, shade(p.color, 1.3));
  grad.addColorStop(0.5, p.color);
  grad.addColorStop(1, shade(p.color, 0.8));
  g.fillStyle = grad;
  rrect(g, w * 0.08, capH + neckH, w * 0.84, h - capH - neckH, w * 0.18);
  g.fill();
  g.fillStyle = 'rgba(255,255,255,0.92)';
  rrect(g, w * 0.16, h * 0.4, w * 0.68, h * 0.42, 4);
  g.fill();
  drawIcon(g, p.icon, w / 2, h * 0.5, w * 0.17, p.color);
  g.fillStyle = shade(p.color, 0.5);
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.font = `800 ${Math.round(w * 0.16)}px ${EN}`;
  g.fillText(p.name, w / 2, h * 0.66, w * 0.64);
  g.font = `700 ${Math.round(w * 0.13)}px ${KO}`;
  g.fillText(p.ko, w / 2, h * 0.76, w * 0.64);
  g.fillStyle = 'rgba(255,255,255,0.3)';
  g.fillRect(w * 0.14, capH + neckH + 4, w * 0.1, h * 0.3);
  g.restore();
}

/** 복주머니 (비단 주머니): 오므린 목 + 끈 + 술 + 무늬 천 */
export function drawPouch(g: G, x: number, y: number, w: number, h: number, color: string): void {
  g.save();
  g.translate(x, y);
  g.fillStyle = color;
  g.beginPath();
  g.moveTo(w * 0.32, h * 0.18);
  g.quadraticCurveTo(-w * 0.1, h * 0.55, w * 0.1, h * 0.92);
  g.quadraticCurveTo(w * 0.5, h * 1.0, w * 0.9, h * 0.92);
  g.quadraticCurveTo(w * 1.1, h * 0.55, w * 0.68, h * 0.18);
  g.closePath();
  g.fill();
  g.fillStyle = '#ffd54f';
  g.fillRect(w * 0.3, h * 0.14, w * 0.4, h * 0.07);
  g.strokeStyle = '#ffc107';
  g.lineWidth = Math.max(1.5, w * 0.04);
  g.beginPath();
  g.moveTo(w * 0.35, h * 0.14);
  g.quadraticCurveTo(w * 0.2, -h * 0.02, w * 0.1, h * 0.1);
  g.moveTo(w * 0.65, h * 0.14);
  g.quadraticCurveTo(w * 0.8, -h * 0.02, w * 0.9, h * 0.1);
  g.stroke();
  g.fillStyle = 'rgba(255,255,255,0.85)';
  for (const [dx, dy] of [[0.3, 0.45], [0.55, 0.6], [0.4, 0.75], [0.65, 0.4]] as const) {
    g.beginPath();
    g.arc(w * dx, h * dy, w * 0.07, 0, Math.PI * 2);
    g.fill();
  }
  g.fillStyle = '#ffc107';
  g.beginPath();
  g.moveTo(w * 0.42, h);
  g.lineTo(w * 0.58, h);
  g.lineTo(w * 0.5, h * 1.12);
  g.fill();
  g.fillStyle = 'rgba(255,255,255,0.2)';
  g.fillRect(w * 0.15, h * 0.3, w * 0.1, h * 0.5);
  g.restore();
}

/** 공책: 색 표지 + 흰 제목칸 + 책등 + 고무줄 */
export function drawNotebook(g: G, x: number, y: number, w: number, h: number, p: PackSpec): void {
  g.save();
  g.translate(x, y);
  g.fillStyle = p.color;
  rrect(g, 0, 0, w, h, 4);
  g.fill();
  g.fillStyle = shade(p.color, 0.7);
  g.fillRect(0, 0, w * 0.12, h);
  g.fillStyle = 'rgba(255,255,255,0.92)';
  rrect(g, w * 0.25, h * 0.15, w * 0.62, h * 0.32, 3);
  g.fill();
  drawIcon(g, p.icon, w * 0.56, h * 0.62, w * 0.17, p.color);
  g.fillStyle = shade(p.color, 0.5);
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.font = `800 ${Math.round(w * 0.13)}px ${EN}`;
  g.fillText(p.name, w * 0.56, h * 0.26, w * 0.55);
  g.font = `700 ${Math.round(w * 0.11)}px ${KO}`;
  g.fillText(p.ko, w * 0.56, h * 0.38, w * 0.55);
  g.fillStyle = '#2b2b2b';
  g.fillRect(w * 0.88, 0, w * 0.03, h);
  g.restore();
}

/** 상자 포장 (납작한 직육면체 앞면): 윗덮개 + 색 판 + 흰 라벨 + 배지 + 이름 + 아랫줄 */
export function drawBox(g: G, x: number, y: number, w: number, h: number, p: PackSpec): void {
  g.save();
  g.translate(x, y);
  const grad = g.createLinearGradient(0, 0, w, 0);
  grad.addColorStop(0, shade(p.color, 1.2));
  grad.addColorStop(0.5, p.color);
  grad.addColorStop(1, shade(p.color, 0.8));
  g.fillStyle = grad;
  rrect(g, 0, 0, w, h, w * 0.05);
  g.fill();
  g.fillStyle = shade(p.color, 0.68);
  g.fillRect(0, 0, w, h * 0.09);
  g.fillStyle = 'rgba(255,255,255,0.94)';
  rrect(g, w * 0.1, h * 0.17, w * 0.8, h * 0.6, w * 0.07);
  g.fill();
  drawIcon(g, p.icon, w / 2, h * 0.36, w * 0.2, p.color);
  g.fillStyle = shade(p.color, 0.5);
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.font = `800 ${Math.round(w * 0.17)}px ${EN}`;
  g.fillText(p.name, w / 2, h * 0.58, w * 0.74);
  g.font = `700 ${Math.round(w * 0.14)}px ${KO}`;
  g.fillText(p.ko, w / 2, h * 0.69, w * 0.74);
  g.fillStyle = '#ffffff';
  g.font = `700 ${Math.round(w * 0.12)}px ${EN}`;
  g.fillText(p.tag ?? '5 SHEETS', w / 2, h * 0.89, w * 0.8);
  g.fillStyle = 'rgba(255,255,255,0.16)';
  g.fillRect(w * 0.04, h * 0.1, w * 0.06, h * 0.8);
  g.restore();
}

/** 크림 단지: 뚜껑 + 낮은 몸통 + 둘러 붙인 라벨 */
export function drawJar(g: G, x: number, y: number, w: number, h: number, p: PackSpec): void {
  g.save();
  g.translate(x, y);
  g.fillStyle = shade(p.color, 0.55);
  rrect(g, w * 0.05, 0, w * 0.9, h * 0.26, w * 0.06);
  g.fill();
  g.fillStyle = 'rgba(255,255,255,0.22)';
  g.fillRect(w * 0.1, h * 0.04, w * 0.8, h * 0.04);
  const grad = g.createLinearGradient(0, 0, w, 0);
  grad.addColorStop(0, shade(p.color, 1.3));
  grad.addColorStop(0.5, p.color);
  grad.addColorStop(1, shade(p.color, 0.78));
  g.fillStyle = grad;
  rrect(g, w * 0.08, h * 0.24, w * 0.84, h * 0.76, w * 0.12);
  g.fill();
  g.fillStyle = 'rgba(255,255,255,0.93)';
  rrect(g, w * 0.14, h * 0.4, w * 0.72, h * 0.46, 4);
  g.fill();
  drawIcon(g, p.icon, w * 0.3, h * 0.63, w * 0.1, p.color);
  g.fillStyle = shade(p.color, 0.5);
  g.textAlign = 'left';
  g.textBaseline = 'middle';
  g.font = `800 ${Math.round(w * 0.13)}px ${EN}`;
  g.fillText(p.name, w * 0.42, h * 0.57, w * 0.42);
  g.font = `700 ${Math.round(w * 0.11)}px ${KO}`;
  g.fillText(p.ko, w * 0.42, h * 0.72, w * 0.42);
  g.restore();
}

/** 컵(컵라면 등): 뚜껑 + 아래로 좁아지는 몸통 + 색 띠 + 이름 */
export function drawCup(g: G, x: number, y: number, w: number, h: number, p: PackSpec): void {
  g.save();
  g.translate(x, y);
  g.fillStyle = '#f4f4f0';
  rrect(g, 0, 0, w, h * 0.16, 3);
  g.fill();
  g.fillStyle = shade(p.color, 0.7);
  g.fillRect(w * 0.05, h * 0.12, w * 0.9, h * 0.05);
  const grad = g.createLinearGradient(0, 0, w, 0);
  grad.addColorStop(0, shade(p.color, 1.25));
  grad.addColorStop(0.5, p.color);
  grad.addColorStop(1, shade(p.color, 0.8));
  g.fillStyle = grad;
  g.beginPath();
  g.moveTo(w * 0.05, h * 0.17);
  g.lineTo(w * 0.95, h * 0.17);
  g.lineTo(w * 0.8, h);
  g.lineTo(w * 0.2, h);
  g.closePath();
  g.fill();
  drawIcon(g, p.icon, w / 2, h * 0.42, w * 0.17, '#ffffff');
  g.fillStyle = '#ffffff';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.font = `800 ${Math.round(w * 0.17)}px ${EN}`;
  g.fillText(p.name, w / 2, h * 0.68, w * 0.66);
  g.font = `700 ${Math.round(w * 0.14)}px ${KO}`;
  g.fillText(p.ko, w / 2, h * 0.83, w * 0.6);
  g.restore();
}

/** 모양에 맞는 그림 그리기 (벽·선반이 공통으로 씀) */
export function drawProduct(g: G, shape: Shape, x: number, y: number, w: number, h: number, p: PackSpec, seed = 1): void {
  switch (shape) {
    case 'pouch':
      return drawMaskPack(g, x, y, w, h, p);
    case 'box':
      return drawBox(g, x, y, w, h, p);
    case 'jar':
      return drawJar(g, x, y, w, h, p);
    case 'bottle':
      return drawBottle(g, x, y, w, h, p, true);
    case 'bag':
      return drawSnackBag(g, x, y, w, h, p, seed);
    case 'cup':
      return drawCup(g, x, y, w, h, p);
  }
}
