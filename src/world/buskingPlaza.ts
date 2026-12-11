import * as THREE from 'three';
import { BUILDING_FRONT_Z } from '../config';
import { lambert } from './materials';
import { mergeStatic } from './mergeStatic';
import type { Spot } from './spots';

/**
 * 버스킹 광장 (낮 느낌의 두 번째 분위기): 분홍·붉은 보도블록 바닥은 street.ts 가 깔고,
 * 여기서는 바닥에 그려진 큰 원형 무대(흰 바탕 + 붉은 글씨), 곡선 계단식 나무 관람석,
 * 나무 박스 벤치, 가로수, 파란 방향 표지판 기둥, 분홍 CCTV 기둥을 만든다.
 * 전부 창작 형태·일반 문구만 사용. 로컬 좌표: +z = 건물 안쪽, 로컬 -z = 도로 쪽 (spots.ts 와 같은 약속).
 */
export const STAGE_TOP = 0.5; // busking.ts 의 무대 높이와 같게
export const STAGE_RADIUS = 2.6;
export const STAGE_CENTER_Z = 2.3; // busking.ts: BUILDING_FRONT_Z + 2.3

const KO_FONT = '"Apple SD Gothic Neo", "Noto Sans KR", "Noto Sans CJK KR", "Malgun Gothic", sans-serif';

export function createBuskingPlaza(stage: Spot): THREE.Group {
  const root = new THREE.Group();
  root.name = 'busking-plaza';
  root.position.set(stage.x, 0, stage.side * BUILDING_FRONT_Z);
  root.rotation.y = stage.side === 1 ? 0 : Math.PI;

  const solid = new THREE.Group();

  // 원형 무대: 옆면은 단색, 윗면은 그려진 원
  const discSide = lambert(0xe9e4dc);
  const disc = new THREE.Mesh(new THREE.CylinderGeometry(STAGE_RADIUS, STAGE_RADIUS + 0.08, STAGE_TOP, 40, 1, true), discSide);
  disc.position.set(0, STAGE_TOP / 2, STAGE_CENTER_Z);
  const top = new THREE.Mesh(
    new THREE.CircleGeometry(STAGE_RADIUS, 40).rotateX(-Math.PI / 2),
    new THREE.MeshLambertMaterial({ map: stageTex() }),
  );
  top.position.set(0, STAGE_TOP + 0.005, STAGE_CENTER_Z);
  top.rotation.y = Math.PI; // 글씨 위쪽이 건물 쪽을 향하게 (길에서 읽힘)
  root.add(top);
  solid.add(disc);

  // 곡선 계단식 나무 관람석: 무대 뒤쪽 반원, 3단
  const wood = lambert(0xb07a45);
  const woodDark = lambert(0x8a5a30);
  const tiers = 3;
  for (let t = 0; t < tiers; t++) {
    const r = STAGE_RADIUS + 0.55 + t * 0.65;
    const h = 0.3 + t * 0.3;
    const count = 9 + t * 2;
    const span = Math.PI * 0.72; // 뒤쪽 약 130도
    for (let i = 0; i < count; i++) {
      const a = Math.PI / 2 + (i / (count - 1) - 0.5) * span; // +z 방향 중심
      const seg = new THREE.Mesh(new THREE.BoxGeometry(0.62, h, (r * span) / (count - 1) + 0.12), t % 2 ? woodDark : wood);
      seg.position.set(Math.cos(a) * r, h / 2, STAGE_CENTER_Z + Math.sin(a) * r);
      seg.rotation.y = -a;
      solid.add(seg);
    }
  }

  // 나무 박스 벤치: 무대 양옆
  for (const sx of [-1, 1]) {
    for (let k = 0; k < 2; k++) {
      const b = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.45, 0.6), k ? woodDark : wood);
      b.position.set(sx * (STAGE_RADIUS + 1.7), 0.225, 1.2 + k * 2.4);
      solid.add(b);
    }
  }

  // 가로수 (원통 줄기 + 구 잎)
  const trunk = lambert(0x5b4030);
  const leaf = lambert(0x4f8a4a);
  const leaf2 = lambert(0x3f7440);
  const planter = lambert(0xa7a39b);
  for (const [tx, tz] of [[-6, 1.3], [6, 1.3], [-6.2, 8.4], [6.2, 8.4]] as const) {
    const base = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.25, 1.1), planter);
    base.position.set(tx, 0.125, tz);
    const tr = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.18, 2.6, 6), trunk);
    tr.position.set(tx, 1.5, tz);
    const c1 = new THREE.Mesh(new THREE.SphereGeometry(1.25, 8, 6), leaf);
    c1.position.set(tx, 3.3, tz);
    const c2 = new THREE.Mesh(new THREE.SphereGeometry(0.9, 8, 6), leaf2);
    c2.position.set(tx + 0.5, 4.1, tz + 0.2);
    solid.add(base, tr, c1, c2);
  }

  // 파란 방향 표지판 기둥 (왼쪽 앞)
  const blue = lambert(0x2f6fc4);
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 4.2, 6), lambert(0x9aa0a8));
  pole.position.set(-4.4, 2.1, -0.4);
  solid.add(pole);
  for (let i = 0; i < 2; i++) {
    const plate = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.4, 0.05), blue);
    plate.position.set(-4.4 + (i ? 0.2 : -0.2), 3.9 - i * 0.55, -0.45);
    solid.add(plate);
  }
  const signTex = new THREE.Mesh(
    new THREE.PlaneGeometry(1.4, 0.34),
    new THREE.MeshBasicMaterial({ map: textTex('Busking Zone →', '#2f6fc4', '#ffffff') }),
  );
  signTex.position.set(-4.6, 3.9, -0.48);
  signTex.rotation.y = Math.PI;
  root.add(signTex);

  // 분홍 CCTV 기둥 (오른쪽 앞)
  const pink = lambert(0xf05d9a);
  const cam = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 4.6, 6), pink);
  cam.position.set(4.6, 2.3, -0.4);
  const arm = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.08, 0.08), pink);
  arm.position.set(4.2, 4.5, -0.4);
  const box = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.25, 0.25), lambert(0xe9e9ee));
  box.position.set(3.85, 4.4, -0.4);
  const lens = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, 0.1), lambert(0x222226));
  lens.position.set(3.58, 4.4, -0.4);
  solid.add(cam, arm, box, lens);

  root.add(mergeStatic(solid));
  return root;
}

function stageTex(): THREE.CanvasTexture {
  const S = 512;
  const c = document.createElement('canvas');
  c.width = c.height = S;
  const g = c.getContext('2d')!;
  g.fillStyle = '#f6f2ea';
  g.fillRect(0, 0, S, S);
  g.strokeStyle = '#d6322e';
  g.lineWidth = 14;
  g.beginPath();
  g.arc(S / 2, S / 2, S / 2 - 22, 0, Math.PI * 2);
  g.stroke();
  g.lineWidth = 5;
  g.beginPath();
  g.arc(S / 2, S / 2, S / 2 - 52, 0, Math.PI * 2);
  g.stroke();
  g.fillStyle = '#d6322e';
  g.font = `bold 120px ${KO_FONT}`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText('버스킹', S / 2, S / 2 - 24);
  g.font = `bold 44px ${KO_FONT}`;
  g.fillText('STREET STAGE', S / 2, S / 2 + 70);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

function textTex(text: string, bg: string, fg: string): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 64;
  const g = c.getContext('2d')!;
  g.fillStyle = bg;
  g.fillRect(0, 0, 256, 64);
  g.fillStyle = fg;
  g.font = `bold 30px ${KO_FONT}`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(text, 128, 34);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
