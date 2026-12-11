/**
 * 길거리 음식 일러스트 (캔버스에 직접 그림: 사진·외부 이미지 없음 → 라이선스 걱정 없음).
 * 메뉴 입간판, 노점 간판에 같이 쓴다. 가격은 분위기용 예시.
 */

export type FoodKind =
  | 'tteokbokki'
  | 'chicken'
  | 'gimbap'
  | 'ramyeon'
  | 'corndog'
  | 'bungeoppang'
  | 'bingsu'
  | 'samgyeopsal'
  | 'hotteok';

export interface FoodInfo {
  kind: FoodKind;
  ko: string;
  en: string;
  price: string;
  /** 포스터 배경색 */
  bg: string;
}

export const FOODS: FoodInfo[] = [
  { kind: 'tteokbokki', ko: '떡볶이', en: 'Spicy rice cakes', price: '₩4,000', bg: '#ffe8d6' },
  { kind: 'chicken', ko: '치킨', en: 'Korean fried chicken', price: '₩18,000', bg: '#fff3c4' },
  { kind: 'gimbap', ko: '김밥', en: 'Seaweed rice roll', price: '₩3,500', bg: '#e3f4e1' },
  { kind: 'ramyeon', ko: '라면', en: 'Instant noodles', price: '₩5,000', bg: '#ffe1de' },
  { kind: 'corndog', ko: '핫도그', en: 'Korean corn dog', price: '₩3,000', bg: '#fff0d4' },
  { kind: 'bingsu', ko: '빙수', en: 'Shaved ice dessert', price: '₩9,000', bg: '#e4f1ff' },
  { kind: 'samgyeopsal', ko: '삼겹살', en: 'Grilled pork belly', price: '₩15,000', bg: '#f6e3d3' },
  { kind: 'bungeoppang', ko: '붕어빵', en: 'Fish-shaped pastry', price: '3 for ₩2,000', bg: '#fdebd0' },
];

type G = CanvasRenderingContext2D;

function ellipse(g: G, x: number, y: number, rx: number, ry: number, fill: string, rot = 0): void {
  g.beginPath();
  g.ellipse(x, y, rx, ry, rot, 0, Math.PI * 2);
  g.fillStyle = fill;
  g.fill();
}

function roundRect(g: G, x: number, y: number, w: number, h: number, r: number, fill: string): void {
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
  g.fillStyle = fill;
  g.fill();
}

/** 접시·그릇 공통: 아래쪽 그림자 + 테두리 */
function bowl(g: G, s: number, color: string, rim: string): void {
  ellipse(g, 0, s * 0.3, s * 0.42, s * 0.08, 'rgba(0,0,0,0.12)');
  g.beginPath();
  g.moveTo(-s * 0.42, -s * 0.02);
  g.quadraticCurveTo(-s * 0.4, s * 0.3, 0, s * 0.3);
  g.quadraticCurveTo(s * 0.4, s * 0.3, s * 0.42, -s * 0.02);
  g.closePath();
  g.fillStyle = color;
  g.fill();
  ellipse(g, 0, -s * 0.02, s * 0.42, s * 0.12, rim);
}

function plate(g: G, s: number): void {
  ellipse(g, 0, s * 0.2, s * 0.46, s * 0.17, 'rgba(0,0,0,0.12)');
  ellipse(g, 0, s * 0.15, s * 0.46, s * 0.17, '#ffffff');
  ellipse(g, 0, s * 0.15, s * 0.36, s * 0.12, '#eef0f2');
}

const PAINTERS: Record<FoodKind, (g: G, s: number) => void> = {
  tteokbokki(g, s) {
    bowl(g, s, '#f4f1ea', '#c1121f');
    // 떡 (긴 원기둥) + 어묵 삼각형 + 파
    const cakes = [
      [-0.2, -0.06, 0.3], [0.05, -0.1, -0.4], [0.2, -0.02, 0.1], [-0.05, 0.0, 1.2], [0.1, 0.03, -1.1], [-0.22, 0.03, -0.2],
    ];
    for (const [x, y, r] of cakes) ellipse(g, x * s, y * s, s * 0.09, s * 0.035, '#fff1e6', r);
    for (const [x, y, r] of cakes) ellipse(g, x * s, y * s + s * 0.012, s * 0.085, s * 0.022, 'rgba(214,40,40,0.55)', r);
    g.fillStyle = '#f2c38c';
    g.beginPath();
    g.moveTo(-s * 0.02, -s * 0.12);
    g.lineTo(s * 0.12, -s * 0.06);
    g.lineTo(-s * 0.04, -s * 0.03);
    g.fill();
    for (const [x, y] of [[0.24, -0.08], [-0.12, -0.1], [0.0, 0.05]]) ellipse(g, x * s, y * s, s * 0.025, s * 0.018, '#57cc99');
  },
  chicken(g, s) {
    // 종이 상자 + 노릇한 조각
    g.fillStyle = '#e9c46a';
    g.beginPath();
    g.moveTo(-s * 0.38, -s * 0.02);
    g.lineTo(s * 0.38, -s * 0.02);
    g.lineTo(s * 0.3, s * 0.3);
    g.lineTo(-s * 0.3, s * 0.3);
    g.closePath();
    g.fill();
    g.fillStyle = '#d62828';
    g.fillRect(-s * 0.34, s * 0.08, s * 0.68, s * 0.05);
    const pieces = [[-0.2, -0.08, 0.13], [0.02, -0.14, 0.14], [0.2, -0.06, 0.12], [-0.06, 0.0, 0.12], [0.12, 0.02, 0.11]];
    for (const [x, y, r] of pieces) {
      ellipse(g, x * s, y * s, r * s, r * s * 0.78, '#b5651d');
      ellipse(g, x * s - r * s * 0.2, y * s - r * s * 0.25, r * s * 0.55, r * s * 0.35, '#d98e3a');
      for (let i = 0; i < 4; i++) ellipse(g, (x + (i - 1.5) * 0.04) * s, (y + 0.03 * (i % 2)) * s, s * 0.012, s * 0.008, '#f1c27d');
    }
    // 닭다리 뼈
    roundRect(g, s * 0.24, -s * 0.2, s * 0.05, s * 0.12, s * 0.02, '#fff7e6');
  },
  gimbap(g, s) {
    plate(g, s);
    const slice = (x: number, y: number) => {
      ellipse(g, x, y, s * 0.11, s * 0.09, '#1b2b1e');
      ellipse(g, x, y, s * 0.095, s * 0.077, '#ffffff');
      ellipse(g, x - s * 0.03, y - s * 0.02, s * 0.022, s * 0.018, '#f4a261');
      ellipse(g, x + s * 0.03, y - s * 0.015, s * 0.022, s * 0.018, '#ffd166');
      ellipse(g, x, y + s * 0.03, s * 0.024, s * 0.018, '#52b788');
      ellipse(g, x + s * 0.035, y + s * 0.025, s * 0.016, s * 0.016, '#e63946');
      ellipse(g, x - s * 0.035, y + s * 0.025, s * 0.016, s * 0.014, '#8d5524');
    };
    slice(-s * 0.2, s * 0.08);
    slice(0, s * 0.12);
    slice(s * 0.2, s * 0.08);
    slice(-s * 0.1, -s * 0.04);
    slice(s * 0.1, -s * 0.04);
  },
  ramyeon(g, s) {
    bowl(g, s, '#f77f00', '#fcbf49');
    ellipse(g, 0, -s * 0.02, s * 0.38, s * 0.1, '#e85d04');
    // 꼬불꼬불 면
    g.strokeStyle = '#ffe8a3';
    g.lineWidth = s * 0.018;
    for (let row = 0; row < 3; row++) {
      g.beginPath();
      for (let i = 0; i <= 24; i++) {
        const x = -s * 0.3 + (i / 24) * s * 0.6;
        const y = -s * 0.05 + row * s * 0.035 + Math.sin(i * 1.6 + row) * s * 0.014;
        if (i === 0) g.moveTo(x, y);
        else g.lineTo(x, y);
      }
      g.stroke();
    }
    // 반숙 달걀 + 파
    ellipse(g, s * 0.14, -s * 0.05, s * 0.07, s * 0.05, '#ffffff');
    ellipse(g, s * 0.14, -s * 0.05, s * 0.035, s * 0.027, '#ffb703');
    for (const [x, y] of [[-0.16, -0.06], [-0.1, -0.03], [0.02, -0.08]]) ellipse(g, x * s, y * s, s * 0.022, s * 0.015, '#52b788');
    // 젓가락
    g.strokeStyle = '#8d5524';
    g.lineWidth = s * 0.02;
    g.beginPath();
    g.moveTo(s * 0.05, -s * 0.36);
    g.lineTo(-s * 0.08, -s * 0.06);
    g.moveTo(s * 0.12, -s * 0.36);
    g.lineTo(-s * 0.02, -s * 0.06);
    g.stroke();
  },
  corndog(g, s) {
    const one = (x: number, rot: number) => {
      g.save();
      g.translate(x, 0);
      g.rotate(rot);
      roundRect(g, -s * 0.015, s * 0.12, s * 0.03, s * 0.24, s * 0.01, '#deb887');
      roundRect(g, -s * 0.08, -s * 0.3, s * 0.16, s * 0.44, s * 0.08, '#c8862b');
      // 빵가루 점
      for (let i = 0; i < 14; i++) {
        ellipse(g, ((i * 37) % 11 - 5) * s * 0.012, -s * 0.26 + i * s * 0.028, s * 0.012, s * 0.009, '#e9b872');
      }
      // 케첩·머스터드 지그재그
      g.lineWidth = s * 0.016;
      for (const [c, off] of [['#e63946', 0], ['#ffd60a', s * 0.03]] as const) {
        g.strokeStyle = c;
        g.beginPath();
        for (let i = 0; i <= 6; i++) {
          const yy = -s * 0.24 + off + i * s * 0.055;
          const xx = (i % 2 ? 1 : -1) * s * 0.06;
          if (i === 0) g.moveTo(xx, yy);
          else g.lineTo(xx, yy);
        }
        g.stroke();
      }
      g.restore();
    };
    ellipse(g, 0, s * 0.36, s * 0.3, s * 0.05, 'rgba(0,0,0,0.1)');
    one(-s * 0.12, -0.18);
    one(s * 0.12, 0.18);
  },
  bungeoppang(g, s) {
    const fish = (x: number, y: number, k: number) => {
      g.save();
      g.translate(x, y);
      g.scale(k, k);
      g.fillStyle = '#c97c2b';
      g.beginPath();
      g.ellipse(-s * 0.04, 0, s * 0.2, s * 0.11, 0, 0, Math.PI * 2);
      g.fill();
      // 꼬리
      g.beginPath();
      g.moveTo(s * 0.12, 0);
      g.lineTo(s * 0.26, -s * 0.09);
      g.lineTo(s * 0.26, s * 0.09);
      g.closePath();
      g.fill();
      ellipse(g, -s * 0.06, -s * 0.02, s * 0.15, s * 0.07, '#dfa35a');
      ellipse(g, -s * 0.16, -s * 0.03, s * 0.018, s * 0.018, '#5a3410');
      // 비늘 무늬
      g.strokeStyle = '#a8621f';
      g.lineWidth = s * 0.01;
      for (let i = 0; i < 3; i++) {
        g.beginPath();
        g.arc(-s * 0.02 + i * s * 0.05, s * 0.01, s * 0.03, -1.2, 1.2);
        g.stroke();
      }
      g.restore();
    };
    // 종이봉투
    roundRect(g, -s * 0.3, -s * 0.05, s * 0.6, s * 0.38, s * 0.03, '#f1e3c8');
    fish(-s * 0.05, -s * 0.14, 1);
    fish(s * 0.04, -s * 0.02, 1);
    fish(-s * 0.02, s * 0.12, 0.95);
  },
  hotteok(g, s) {
    plate(g, s);
    const pancake = (x: number, y: number) => {
      ellipse(g, x, y, s * 0.17, s * 0.1, '#b86b25');
      ellipse(g, x - s * 0.02, y - s * 0.015, s * 0.13, s * 0.07, '#d9934a');
      // 터진 흑설탕 시럽
      ellipse(g, x + s * 0.06, y + s * 0.02, s * 0.04, s * 0.02, '#6b3a12');
      for (let i = 0; i < 4; i++) ellipse(g, x - s * 0.06 + i * s * 0.035, y - s * 0.03, s * 0.01, s * 0.007, '#f6d8a8');
    };
    pancake(-s * 0.13, s * 0.12);
    pancake(s * 0.14, s * 0.1);
    pancake(0, -s * 0.02);
  },
  bingsu(g, s) {
    bowl(g, s, '#bde0fe', '#a2d2ff');
    // 우유 얼음 산 + 팥 + 떡 + 과일
    g.fillStyle = '#ffffff';
    g.beginPath();
    g.moveTo(-s * 0.36, -s * 0.02);
    g.quadraticCurveTo(-s * 0.2, -s * 0.42, 0, -s * 0.4);
    g.quadraticCurveTo(s * 0.2, -s * 0.42, s * 0.36, -s * 0.02);
    g.closePath();
    g.fill();
    ellipse(g, 0, -s * 0.3, s * 0.12, s * 0.07, '#7b2d26');
    for (const [x, y] of [[-0.05, -0.33], [0.04, -0.3], [-0.02, -0.27]]) ellipse(g, x * s, y * s, s * 0.022, s * 0.02, '#5c1f1a');
    for (const [x, y, c] of [[-0.2, -0.12, '#ff4d6d'], [0.2, -0.13, '#ff4d6d'], [-0.12, -0.2, '#ffd166'], [0.13, -0.22, '#ffd166']] as const) {
      ellipse(g, x * s, y * s, s * 0.05, s * 0.04, c);
    }
    for (const [x, y] of [[0.0, -0.16], [-0.08, -0.08], [0.09, -0.07]]) roundRect(g, x * s - s * 0.03, y * s - s * 0.02, s * 0.06, s * 0.04, s * 0.01, '#fdf0e0');
  },
  samgyeopsal(g, s) {
    // 원형 불판 + 고기 줄
    ellipse(g, 0, s * 0.06, s * 0.45, s * 0.24, '#2b2d42');
    ellipse(g, 0, s * 0.04, s * 0.4, s * 0.2, '#495057');
    g.strokeStyle = '#343a40';
    g.lineWidth = s * 0.012;
    for (let i = -3; i <= 3; i++) {
      g.beginPath();
      g.moveTo(i * s * 0.1, -s * 0.14);
      g.lineTo(i * s * 0.1, s * 0.22);
      g.stroke();
    }
    const strip = (x: number, y: number, r: number) => {
      g.save();
      g.translate(x, y);
      g.rotate(r);
      roundRect(g, -s * 0.18, -s * 0.045, s * 0.36, s * 0.09, s * 0.02, '#e8a87c');
      g.fillStyle = '#fff1e6';
      g.fillRect(-s * 0.17, -s * 0.01, s * 0.34, s * 0.018);
      g.fillRect(-s * 0.17, s * 0.022, s * 0.34, s * 0.012);
      g.strokeStyle = '#8d4f2a';
      g.lineWidth = s * 0.01;
      for (let i = -2; i <= 2; i++) {
        g.beginPath();
        g.moveTo(i * s * 0.06 - s * 0.01, -s * 0.04);
        g.lineTo(i * s * 0.06 + s * 0.01, s * 0.04);
        g.stroke();
      }
      g.restore();
    };
    strip(-s * 0.08, -s * 0.04, -0.15);
    strip(s * 0.1, s * 0.06, 0.1);
    strip(-s * 0.06, s * 0.14, 0.05);
    // 상추 + 마늘
    ellipse(g, s * 0.3, -s * 0.12, s * 0.09, s * 0.06, '#74c69d', 0.4);
    for (const [x, y] of [[0.26, 0.16], [0.31, 0.12]]) ellipse(g, x * s, y * s, s * 0.022, s * 0.016, '#fff8e7');
  },
};

/** (cx, cy) 를 가운데로 한 변 s 정사각형 안에 음식 그림을 그린다 */
export function drawFood(g: G, kind: FoodKind, cx: number, cy: number, s: number): void {
  g.save();
  g.translate(cx, cy);
  PAINTERS[kind](g, s);
  g.restore();
}
