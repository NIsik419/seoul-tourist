import * as THREE from 'three';
import { canvasTex } from './oliveArt';

/** 4컷 사진관(가상) 그림들. 전부 코드로 그림, 실제 로고·실존 인물 얼굴 없음 */
const KO = '"Apple SD Gothic Neo", "Noto Sans KR", "Noto Sans CJK KR", "Malgun Gothic", sans-serif';
const EN = '"Arial Black", "Helvetica Neue", Arial, sans-serif';

function rng(seed: number): () => number {
  let s = seed;
  return () => ((s = (s * 16807) % 2147483647) / 2147483647);
}

/** 뒷벽 상호 간판 */
export function studioSignTexture(): THREE.CanvasTexture {
  return canvasTex(1024, 192, (g) => {
    g.fillStyle = '#fff6fa';
    g.fillRect(0, 0, 1024, 192);
    g.fillStyle = '#e0549a';
    g.textAlign = 'left';
    g.textBaseline = 'middle';
    g.font = `800 92px ${EN}`;
    g.fillText('4-CUT', 50, 84);
    g.font = `700 44px ${KO}`;
    g.fillText('4컷 사진관', 430, 70, 500);
    g.font = `700 30px ${EN}`;
    g.fillStyle = '#8a3a63';
    g.fillText('SELF PHOTO STUDIO', 430, 130, 520);
  });
}

/** 오른쪽 벽: 4컷 스트립 포스터 줄 (가상 그림: 얼굴 없이 실루엣·하트·별) */
export function stripWallTexture(): THREE.CanvasTexture {
  const W = 2048;
  const H = 512;
  return canvasTex(W, H, (g) => {
    g.fillStyle = '#fbe7ef';
    g.fillRect(0, 0, W, H);
    const r = rng(21);
    const frames = ['#f48fb1', '#90caf9', '#fff59d', '#b39ddb', '#a5d6a7', '#ffab91'];
    const n = 9;
    const sw = W / n;
    for (let i = 0; i < n; i++) {
      const x = i * sw + 14;
      const w = sw - 28;
      g.fillStyle = frames[i % frames.length];
      g.fillRect(x, 24, w, H - 48);
      for (let k = 0; k < 4; k++) {
        const ph = (H - 48 - 40) / 4;
        const y = 24 + 10 + k * (ph + 6);
        g.fillStyle = '#ffffff';
        g.fillRect(x + 10, y, w - 20, ph);
        // 단순 인물 실루엣 두 명 + 하트/별
        const cx = x + w / 2;
        g.fillStyle = ['#8d6e63', '#37474f', '#ec407a', '#5c6bc0'][Math.floor(r() * 4)];
        g.beginPath();
        g.arc(cx - 16, y + ph * 0.42, 11, 0, Math.PI * 2);
        g.arc(cx + 16, y + ph * 0.46, 11, 0, Math.PI * 2);
        g.fill();
        g.fillRect(cx - 28, y + ph * 0.58, 24, ph * 0.4);
        g.fillRect(cx + 4, y + ph * 0.62, 24, ph * 0.36);
        g.fillStyle = '#ff5c93';
        g.font = `700 22px ${EN}`;
        g.textAlign = 'center';
        g.fillText(k % 2 ? '★' : '♥', x + 24, y + 26);
      }
    }
  });
}

/** 부스 커튼 (줄무늬 주름) */
export function curtainTexture(color: string): THREE.CanvasTexture {
  return canvasTex(128, 256, (g) => {
    g.fillStyle = color;
    g.fillRect(0, 0, 128, 256);
    for (let x = 0; x < 128; x += 16) {
      g.fillStyle = 'rgba(0,0,0,0.10)';
      g.fillRect(x, 0, 6, 256);
      g.fillStyle = 'rgba(255,255,255,0.14)';
      g.fillRect(x + 8, 0, 4, 256);
    }
  });
}

/** 부스 위 번호판 + ON AIR 등 */
export function boothPlateTexture(no: number, color: string): THREE.CanvasTexture {
  return canvasTex(256, 96, (g) => {
    g.fillStyle = color;
    g.fillRect(0, 0, 256, 96);
    g.fillStyle = '#ffffff';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.font = `800 34px ${EN}`;
    g.fillText(`BOOTH 0${no}`, 128, 36);
    g.font = `700 22px ${KO}`;
    g.fillText('4컷 촬영 중 · ON AIR', 128, 72, 240);
  });
}

/** 무인 키오스크 화면: 프레임 선택·결제 (한글) */
export function studioKioskTexture(): THREE.CanvasTexture {
  return canvasTex(256, 192, (g) => {
    g.fillStyle = '#f3eefc';
    g.fillRect(0, 0, 256, 192);
    g.fillStyle = '#7e57c2';
    g.fillRect(0, 0, 256, 34);
    g.fillStyle = '#ffffff';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.font = `800 20px ${KO}`;
    g.fillText('프레임을 선택해 주세요', 128, 18, 240);
    ['#f48fb1', '#90caf9', '#fff59d', '#a5d6a7'].forEach((c, i) => {
      const x = 16 + i * 58;
      g.fillStyle = c;
      g.fillRect(x, 50, 48, 80);
      g.fillStyle = '#ffffff';
      for (let k = 0; k < 4; k++) g.fillRect(x + 8, 56 + k * 18, 32, 14);
    });
    g.fillStyle = '#2e7dff';
    g.fillRect(70, 146, 116, 34);
    g.fillStyle = '#ffffff';
    g.font = `800 20px ${KO}`;
    g.fillText('결제하기', 128, 164);
  });
}
