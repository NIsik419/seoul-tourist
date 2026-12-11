import * as THREE from 'three';
import { BUILDING_FRONT_Z } from '../config';
import { PLAZA_HALF_WIDTH, type Spot } from './spots';

/**
 * 홍대 골목 벽화 (그림은 코드로 그린 창작 그래피티).
 * 버스킹 광장 오른쪽 벽(걸어오면서 정면으로 보임)과 광장 뒤 건물 벽에 붙인다.
 */
export function createMurals(stage: Spot): THREE.Group {
  const group = new THREE.Group();
  group.name = 'murals';
  const tex = new THREE.CanvasTexture(paint());
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  const mat = new THREE.MeshLambertMaterial({ map: tex });
  const s = stage.side;
  const depth = 10; // 광장 깊이 (spots/street 와 같게)

  // 1) 광장 오른쪽 끝의 담벼락: -x 를 향함
  const wall = new THREE.Mesh(
    new THREE.BoxGeometry(0.4, 6, depth),
    new THREE.MeshLambertMaterial({ color: 0x6e6878 }),
  );
  const wx = stage.x + PLAZA_HALF_WIDTH + 0.2;
  const wz = s * (BUILDING_FRONT_Z + depth / 2);
  wall.position.set(wx, 3, wz);
  const front = new THREE.Mesh(new THREE.PlaneGeometry(depth - 0.2, 5.6), mat);
  front.rotation.y = -Math.PI / 2; // 앞면이 -x
  front.position.set(wx - 0.21, 2.95, wz);
  group.add(wall, front);

  // 2) 광장 뒤 건물 벽: 길 쪽을 향함
  const back = new THREE.Mesh(new THREE.PlaneGeometry(PLAZA_HALF_WIDTH * 2 - 0.4, 4.6), mat);
  back.position.set(stage.x, 2.4, s * (BUILDING_FRONT_Z + depth - 0.02));
  back.rotation.y = s === 1 ? Math.PI : 0;
  group.add(back);
  return group;
}

function paint(): HTMLCanvasElement {
  const W = 1024;
  const H = 576;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const g = canvas.getContext('2d')!;

  const bg = g.createLinearGradient(0, 0, W, H);
  bg.addColorStop(0, '#3a1c71');
  bg.addColorStop(0.5, '#d76d77');
  bg.addColorStop(1, '#ffaf7b');
  g.fillStyle = bg;
  g.fillRect(0, 0, W, H);

  let seed = 11;
  const r = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const colors = ['#ffd23f', '#36e2ff', '#ff4fa3', '#6cff8f', '#ffffff', '#5b2a86'];

  // 큰 원·물결
  for (let i = 0; i < 14; i++) {
    g.globalAlpha = 0.35 + r() * 0.4;
    g.fillStyle = colors[i % colors.length];
    g.beginPath();
    g.arc(r() * W, r() * H, 30 + r() * 110, 0, Math.PI * 2);
    g.fill();
  }
  g.globalAlpha = 1;
  for (let k = 0; k < 3; k++) {
    g.strokeStyle = colors[k + 1];
    g.lineWidth = 18;
    g.beginPath();
    for (let x = 0; x <= W; x += 16) {
      const y = H * (0.72 + k * 0.08) + Math.sin(x / 70 + k) * 22;
      if (x === 0) g.moveTo(x, y);
      else g.lineTo(x, y);
    }
    g.stroke();
  }

  // 글자 (외곽선 두꺼운 그래피티 풍)
  const word = (t: string, x: number, y: number, size: number, fill: string, rot: number, font: string) => {
    g.save();
    g.translate(x, y);
    g.rotate(rot);
    g.font = `900 ${size}px ${font}`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.lineJoin = 'round';
    g.lineWidth = size * 0.16;
    g.strokeStyle = '#1b1d2a';
    g.strokeText(t, 0, 0);
    g.fillStyle = fill;
    g.fillText(t, 0, 0);
    g.restore();
  };
  word('HONGDAE', W * 0.48, H * 0.36, 170, '#ffd23f', -0.08, 'Impact, "Arial Black", system-ui, sans-serif');
  word('홍대', W * 0.78, H * 0.68, 130, '#36e2ff', 0.1, '"Apple SD Gothic Neo", "Noto Sans KR", "Malgun Gothic", sans-serif');
  word('♪', W * 0.14, H * 0.7, 140, '#ff4fa3', -0.2, 'system-ui, sans-serif');
  word('★', W * 0.9, H * 0.18, 90, '#ffffff', 0.3, 'system-ui, sans-serif');
  word('♥', W * 0.3, H * 0.75, 90, '#ff4fa3', 0.15, 'system-ui, sans-serif');

  // 스프레이 흘러내림
  g.strokeStyle = 'rgba(255, 210, 63, 0.8)';
  g.lineWidth = 5;
  for (let i = 0; i < 18; i++) {
    const x = W * 0.12 + r() * W * 0.72;
    const y = H * 0.45 + r() * 20;
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x, y + 20 + r() * 70);
    g.stroke();
  }
  return canvas;
}
