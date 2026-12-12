import * as THREE from 'three';
import { canvasTex } from './oliveArt';

/** 지하철 역 그림들 (코드로 그림). 실제 로고 없음, 노선 색·역 이름만 */
const KO = '"Apple SD Gothic Neo", "Noto Sans KR", "Noto Sans CJK KR", "Malgun Gothic", sans-serif';
const EN = '"Arial Black", "Helvetica Neue", Arial, sans-serif';

export function stationSignTexture(): THREE.CanvasTexture {
  return canvasTex(1024, 192, (g) => {
    g.fillStyle = '#1f2a3a';
    g.fillRect(0, 0, 1024, 192);
    g.fillStyle = '#00a84d';
    g.beginPath();
    g.arc(110, 96, 62, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#ffffff';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.font = `900 78px ${EN}`;
    g.fillText('2', 110, 100);
    g.fillStyle = '#ffffff';
    g.textAlign = 'left';
    g.font = `800 82px ${KO}`;
    g.fillText('홍대입구', 220, 78, 420);
    g.font = `800 46px ${EN}`;
    g.fillText('HONGIK UNIV.', 220, 144, 420);
    g.fillStyle = '#9fb3c8';
    g.font = `700 36px ${EN}`;
    g.fillText('SUBWAY · 지하철', 660, 100, 330);
  });
}

/** 큰 노선도: 2호선(초록 순환) · 3호선(주황) · 1호선(파랑) */
export function routeMapTexture(): THREE.CanvasTexture {
  const W = 2048;
  const H = 560;
  return canvasTex(W, H, (g) => {
    g.fillStyle = '#f7f8fa';
    g.fillRect(0, 0, W, H);
    g.fillStyle = '#1f2a3a';
    g.fillRect(0, 0, W, 90);
    g.fillStyle = '#ffffff';
    g.textAlign = 'left';
    g.textBaseline = 'middle';
    g.font = `800 52px ${KO}`;
    g.fillText('노선도', 40, 46);
    g.font = `800 38px ${EN}`;
    g.fillText('SUBWAY MAP', 200, 48);

    const line = (color: string, pts: [number, number][], w = 16) => {
      g.strokeStyle = color;
      g.lineWidth = w;
      g.lineJoin = 'round';
      g.beginPath();
      pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
      g.stroke();
    };
    const dot = (x: number, y: number, label: string, o: { big?: boolean; above?: boolean; bold?: boolean } = {}) => {
      g.fillStyle = '#ffffff';
      g.strokeStyle = '#1f2a3a';
      g.lineWidth = 6;
      g.beginPath();
      g.arc(x, y, o.big ? 18 : 11, 0, Math.PI * 2);
      g.fill();
      g.stroke();
      g.fillStyle = '#1f2a3a';
      g.font = `${o.bold ? 800 : 700} ${o.big ? 34 : 28}px ${KO}`;
      g.textAlign = 'center';
      g.fillText(label, x, y + (o.above ? -34 : 38), 200);
    };

    // 2호선 (순환 타원)
    g.strokeStyle = '#00a84d';
    g.lineWidth = 18;
    g.beginPath();
    g.ellipse(760, 330, 600, 170, 0, 0, Math.PI * 2);
    g.stroke();
    // 3호선 (주황): 서북 → 남동 대각
    line('#ef7c1c', [[1100, 110], [1100, 330], [1320, 500]]);
    // 1호선 (파랑): 가로
    line('#0052a4', [[1000, 230], [1500, 230], [1860, 330]], 14);

    dot(250, 215, '홍대입구', { big: true, bold: true, above: true });
    dot(420, 168, '신촌', { above: true });
    dot(160, 330, '합정');
    dot(1100, 330, '을지로3가', { big: true, bold: true });
    dot(1100, 110, '경복궁', { big: true, bold: true });
    dot(1330, 230, '종로3가', { above: true });
    dot(900, 160, '시청', { above: true });
    dot(1320, 500, '교대');
    dot(1520, 330, '왕십리');

    // 현재 위치 / 목적지
    g.fillStyle = '#e53935';
    g.beginPath();
    g.rect(120, 120, 128, 42);
    g.fill();
    g.fillStyle = '#ffffff';
    g.font = `800 24px ${EN}`;
    g.fillText('YOU ARE HERE', 184, 142, 120);
    g.fillStyle = '#ffd54f';
    g.beginPath();
    g.rect(1130, 60, 170, 42);
    g.fill();
    g.fillStyle = '#1f2a3a';
    g.fillText('DESTINATION', 1215, 82, 150);

    // 범례
    const leg: [string, string][] = [['#0052a4', '1'], ['#00a84d', '2'], ['#ef7c1c', '3']];
    leg.forEach(([c, n], i) => {
      g.fillStyle = c;
      g.beginPath();
      g.arc(1700 + i * 90, 160, 30, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = '#ffffff';
      g.font = `900 34px ${EN}`;
      g.fillText(n, 1700 + i * 90, 164);
    });
  });
}

/** 발권기 화면 (한글) */
export function ticketScreenTexture(): THREE.CanvasTexture {
  return canvasTex(256, 192, (g) => {
    g.fillStyle = '#eef3fb';
    g.fillRect(0, 0, 256, 192);
    g.fillStyle = '#3a6ea5';
    g.fillRect(0, 0, 256, 34);
    g.fillStyle = '#ffffff';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.font = `800 20px ${KO}`;
    g.fillText('승차권 발매기', 128, 18, 240);
    const b = ['1회용\n교통카드', '교통카드\n충전', '환불', '언어'];
    b.forEach((t, i) => {
      const x = 12 + (i % 2) * 122;
      const y = 48 + Math.floor(i / 2) * 68;
      g.fillStyle = i === 0 ? '#2e7dff' : '#ffffff';
      g.fillRect(x, y, 110, 58);
      g.strokeStyle = '#9aa7b5';
      g.strokeRect(x, y, 110, 58);
      g.fillStyle = i === 0 ? '#ffffff' : '#1b2430';
      g.font = `800 17px ${KO}`;
      t.split('\n').forEach((ln, k, arr) => g.fillText(ln, x + 55, y + 29 + (k - (arr.length - 1) / 2) * 20));
    });
  });
}

/** 왼쪽 창 너머 승강장: 전동차와 노란 안전선 (그림) */
export function platformBackdropTexture(): THREE.CanvasTexture {
  return canvasTex(1536, 512, (g) => {
    const grad = g.createLinearGradient(0, 0, 0, 512);
    grad.addColorStop(0, '#444c58');
    grad.addColorStop(1, '#2a2f38');
    g.fillStyle = grad;
    g.fillRect(0, 0, 1536, 512);
    // 전동차
    g.fillStyle = '#d9dde3';
    g.fillRect(0, 150, 1536, 200);
    g.fillStyle = '#00a84d';
    g.fillRect(0, 290, 1536, 20);
    g.fillStyle = '#2b3340';
    for (let i = 0; i < 9; i++) {
      g.fillRect(40 + i * 170, 175, 110, 100);
      g.fillStyle = '#7aa7d8';
      g.fillRect(46 + i * 170, 181, 98, 88);
      g.fillStyle = '#2b3340';
    }
    // 승강장 + 안전선
    g.fillStyle = '#9ea4ad';
    g.fillRect(0, 350, 1536, 162);
    g.fillStyle = '#f2c12e';
    g.fillRect(0, 372, 1536, 12);
    g.fillStyle = '#ffffff';
    g.font = `800 44px ${KO}`;
    g.textAlign = 'left';
    g.fillText('2-3  승강장 PLATFORM', 40, 60);
  });
}

export function fareSignTexture(): THREE.CanvasTexture {
  return canvasTex(512, 160, (g) => {
    g.fillStyle = '#ffffff';
    g.fillRect(0, 0, 512, 160);
    g.fillStyle = '#1f2a3a';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.font = `800 44px ${KO}`;
    g.fillText('요금 안내', 256, 50);
    g.font = `700 32px ${KO}`;
    g.fillText('1회용 1,550원 + 보증금 500원', 256, 110, 480);
  });
}
