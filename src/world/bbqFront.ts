import * as THREE from 'three';
import { BUILDING_FRONT_Z } from '../config';
import { MENU } from '../interiors/restaurantData';
import { drawFood } from './foodArt';
import { basic, lambert } from './materials';
import { mergeStatic } from './mergeStatic';
import { POCKET, type Spot } from './spots';
import type { Obstacle } from './stalls';

const KO_FONT = '"Apple SD Gothic Neo", "Noto Sans KR", "Noto Sans CJK KR", "Malgun Gothic", sans-serif';

export interface BbqFront {
  group: THREE.Group;
  obstacles: Obstacle[];
}

/**
 * 1층이 활짝 열린 고깃집 겉모습 (street.ts 가 건물에 파 둔 홈 안쪽을 채운다).
 * 드럼통 불판 테이블, 은색 덕트, 펜던트 조명, 소주병, 앉은 손님 실루엣, 자주색 차양, 간판, A형 칠판 메뉴.
 * 안쪽 면은 "불빛이 켜진 느낌"이라 Basic 재질로 미리 구운 색을 쓴다. 가게 이름은 일반 명사만.
 * 이 가게는 -z 쪽(side -1) 전용: 좌표를 월드 기준으로 직접 쓴다.
 */
export function createBbqFront(spot: Spot): BbqFront {
  if (spot.side !== -1) throw new Error('bbqFront: side -1 전용');
  const group = new THREE.Group();
  group.name = 'bbqFront';
  const obstacles: Obstacle[] = [];
  const cx = spot.x;
  const z0 = -BUILDING_FRONT_Z; // 입구 면 (이 z 에서 -z 쪽으로 파여 있다)
  const zBack = z0 - POCKET.depth;
  const hw = POCKET.halfWidth;
  const H = POCKET.height;
  const floorY = 0.105; // 인도 윗면

  const lam = lambert;
  const mBlack = lam(0x1e1e22);
  const mSteel = lam(0xcfd3da);
  const mDuct = lam(0xbfc3c9);
  const mStool = lam(0x7e8289);
  const mGlass = basic(0x2e9a4f);

  const add = (geo: THREE.BufferGeometry, mat: THREE.Material, x: number, y: number, z: number, rx = 0, ry = 0): THREE.Mesh => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.rotation.set(rx, ry, 0);
    group.add(m);
    return m;
  };

  // ----- 안쪽 방: 바닥, 뒷벽, 양옆 벽, 천장 -----
  const roomW = hw * 2;
  const roomD = POCKET.depth;
  add(new THREE.PlaneGeometry(roomW, roomD).rotateX(-Math.PI / 2), basic(0x8a6240), cx, floorY, z0 - roomD / 2);
  add(new THREE.PlaneGeometry(roomW, H - floorY), new THREE.MeshBasicMaterial({ map: wallTexture(true) }), cx, (H + floorY) / 2, zBack + 0.01);
  for (const sx of [-1, 1]) {
    const w = add(
      new THREE.PlaneGeometry(roomD, H - floorY),
      new THREE.MeshBasicMaterial({ map: wallTexture(false) }),
      cx + sx * (hw - 0.01),
      (H + floorY) / 2,
      z0 - roomD / 2,
      0,
      -sx * Math.PI / 2,
    );
    w.name = 'wall';
  }
  add(new THREE.PlaneGeometry(roomW, roomD).rotateX(Math.PI / 2), basic(0x3a312b), cx, H - 0.02, z0 - roomD / 2);

  // ----- 은색 덕트: 천장 가로 + 테이블 위 세로 관 -----
  const ductGeo = new THREE.CylinderGeometry(0.2, 0.2, roomW, 10).rotateZ(Math.PI / 2);
  add(ductGeo, mDuct, cx, H - 0.35, z0 - 2.4);
  add(ductGeo, mDuct, cx, H - 0.3, z0 - 3.5);
  const dropGeo = new THREE.CylinderGeometry(0.1, 0.1, 1.5, 8);
  const hoodGeo = new THREE.CylinderGeometry(0.1, 0.34, 0.3, 10, 1, true);
  const tables = [-2.15, 0, 2.15];
  for (const dx of tables) {
    add(dropGeo, mDuct, cx + dx, H - 1.1, z0 - 2.4);
    add(hoodGeo, mDuct, cx + dx, 1.95, z0 - 2.4);
  }
  // 펜던트 조명 (검은 갓 + 빛나는 전구)
  const shade = new THREE.ConeGeometry(0.26, 0.22, 10);
  const bulb = new THREE.SphereGeometry(0.07, 6, 4);
  const shadeMat = lam(0x151515);
  const bulbMat = basic(0xfff1c2);
  for (const [dx, dz] of [[-2.15, 1.1], [0, 1.1], [2.15, 1.1], [-1.1, 3.2], [1.1, 3.2]]) {
    add(shade, shadeMat, cx + dx, H - 0.7, z0 - dz);
    add(bulb, bulbMat, cx + dx, H - 0.78, z0 - dz);
  }

  // ----- 드럼통 불판 테이블 + 스툴 + 소주병 + 손님 실루엣 -----
  const barrelGeo = new THREE.CylinderGeometry(0.46, 0.43, 0.7, 12);
  const topGeo = new THREE.CylinderGeometry(0.5, 0.5, 0.04, 14);
  const glowGeo = new THREE.CircleGeometry(0.17, 10).rotateX(-Math.PI / 2);
  const glowMat = basic(0xff8a3c);
  const stoolGeo = new THREE.CylinderGeometry(0.17, 0.15, 0.42, 8);
  const bottleGeo = new THREE.CylinderGeometry(0.03, 0.035, 0.18, 6);
  const bodyGeo = new THREE.CapsuleGeometry(0.15, 0.36, 3, 6);
  const headGeo = new THREE.SphereGeometry(0.115, 8, 6);
  const guestColors = [0x5d7ea8, 0xb5654a, 0x6a8f6a, 0x9a7fb5, 0xd0a24a];
  tables.forEach((dx, ti) => {
    const tx = cx + dx;
    const tz = z0 - 2.4;
    add(barrelGeo, mBlack, tx, floorY + 0.35, tz);
    add(topGeo, mSteel, tx, floorY + 0.72, tz);
    add(glowGeo, glowMat, tx, floorY + 0.75, tz);
    for (let k = 0; k < 4; k++) {
      const a = Math.PI / 4 + (k * Math.PI) / 2;
      const sx = tx + Math.cos(a) * 0.82;
      const sz = tz + Math.sin(a) * 0.82;
      add(stoolGeo, mStool, sx, floorY + 0.21, sz);
      // 손님: 가운데·오른쪽 테이블에만 (왼쪽은 비어 있어 빈 자리 느낌)
      if (ti > 0 && k !== 3 && k !== 1 - ti + 2) {
        const guest = add(bodyGeo, lam(guestColors[(ti * 2 + k) % guestColors.length]), sx, floorY + 0.72, sz);
        guest.scale.y = 1;
        add(headGeo, lam(0xe8c4a0), sx, floorY + 1.13, sz);
      }
    }
    if (ti !== 0) for (const bx of [-0.22, 0.26]) add(bottleGeo, mGlass, tx + bx, floorY + 0.83, tz + 0.12);
  });

  // 안쪽 두 번째 줄 테이블 (희미하게)
  for (const dx of [-1.1, 1.1]) {
    add(barrelGeo, mBlack, cx + dx, floorY + 0.35, z0 - 3.5);
    add(topGeo, mSteel, cx + dx, floorY + 0.72, z0 - 3.5);
    add(glowGeo, glowMat, cx + dx, floorY + 0.75, z0 - 3.5);
  }

  // ----- 입구 바깥: 차양, 간판, 칠판 메뉴, 의자, 가게 앞 불빛 번짐 -----
  const awning = add(new THREE.BoxGeometry(roomW + 0.9, 0.07, 1.3), lam(0x7a1f2a), cx, H - 0.05, z0 + 0.55, 0.22, 0);
  awning.name = 'awning';
  const sign = add(
    new THREE.PlaneGeometry(roomW - 0.4, 1.0),
    new THREE.MeshBasicMaterial({ map: signTexture() }),
    cx,
    H + 0.62,
    z0 + 0.02,
  );
  sign.name = 'sign';
  // 간판 안쪽 불빛은 Basic 이라 이미 밝다

  // 문 양옆 은색 문틀(접이식 유리문 느낌)
  const frameGeo = new THREE.BoxGeometry(0.1, H - floorY, 0.1);
  for (const sx of [-1, 1]) add(frameGeo, lam(0x2b2d31), cx + sx * (hw - 0.05), (H + floorY) / 2, z0 + 0.05);

  // 칠판 A형 메뉴 (분필 글씨)
  const chalk = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.92), new THREE.MeshBasicMaterial({ map: chalkTexture() }));
  const chalkGroup = new THREE.Group();
  chalk.position.set(0, 0.46, 0);
  chalk.rotation.x = -0.12;
  const frameBoard = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.98, 0.04), lam(0x6b4a2c));
  frameBoard.position.set(0, 0.46, 0.03);
  frameBoard.rotation.x = -0.12;
  chalkGroup.add(frameBoard, chalk);
  chalkGroup.position.set(cx + hw + 0.2, 0.1, -BUILDING_FRONT_Z + 1.0);
  chalkGroup.rotation.y = -0.35; // 길(+z)과 다가오는 쪽(-x) 사이를 향함
  group.add(chalkGroup);
  obstacles.push({ x: chalkGroup.position.x, z: chalkGroup.position.z, r: 0.45 });

  // 빨강·파랑 의자 쌓아 둠
  const chairMat = [lam(0xd62828), lam(0x2f6fd6)];
  [0, 1].forEach((i) => {
    const px = cx + hw + 0.9 + i * 0.08;
    const pz = -BUILDING_FRONT_Z + 0.55 - i * 0.04;
    add(new THREE.BoxGeometry(0.42, 0.05, 0.42), chairMat[i], px, 0.55 + i * 0.12, pz);
    add(new THREE.BoxGeometry(0.42, 0.45, 0.05), chairMat[i], px, 0.8 + i * 0.12, pz - 0.2, 0.15);
    for (const [lx, lz] of [[-0.18, -0.18], [0.18, -0.18], [-0.18, 0.18], [0.18, 0.18]]) {
      add(new THREE.CylinderGeometry(0.025, 0.03, 0.5, 5), chairMat[i], px + lx, 0.35, pz + lz);
    }
  });
  obstacles.push({ x: cx + hw + 0.95, z: -BUILDING_FRONT_Z + 0.55, r: 0.4 });

  const merged = mergeStatic(group);

  // 가게 앞 인도로 번지는 따뜻한 불빛 (가산 혼합 판 1장)
  const spill = new THREE.Mesh(
    new THREE.PlaneGeometry(roomW + 1.5, 2.4).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({
      map: spillTexture(),
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );
  spill.position.set(cx, 0.125, z0 + 1.1);
  merged.add(spill);
  return { group: merged, obstacles };
}

// ---------- 텍스처 ----------

function canvasTex(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d')!);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

/** 뒷벽(메뉴 종이 + 액자) / 옆벽: 베이지 벽 + 나무 징두리 */
function wallTexture(back: boolean): THREE.CanvasTexture {
  return canvasTex(512, 256, (g) => {
    g.fillStyle = '#d9c8a6';
    g.fillRect(0, 0, 512, 256);
    g.fillStyle = 'rgba(90,60,30,0.08)';
    for (let i = 0; i < 24; i++) g.fillRect((i * 97) % 512, (i * 53) % 150, 40 + (i % 5) * 10, 24);
    g.fillStyle = '#6b4a2c';
    g.fillRect(0, 186, 512, 70);
    g.fillStyle = 'rgba(0,0,0,0.25)';
    for (let x = 0; x < 512; x += 32) g.fillRect(x, 186, 2, 70);
    // 가게 안이라 전체를 따뜻하게 (조명 구움)
    const grad = g.createRadialGradient(256, 100, 20, 256, 100, 320);
    grad.addColorStop(0, 'rgba(255,214,150,0.35)');
    grad.addColorStop(1, 'rgba(60,30,10,0.35)');
    g.fillStyle = grad;
    g.fillRect(0, 0, 512, 256);
    if (back) {
      // 세로 종이 메뉴 + 음식 액자
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      [0, 1, 2, 3, 4].forEach((i) => {
        const m = MENU[i];
        const x = 40 + i * 44;
        g.fillStyle = '#fff3d6';
        g.fillRect(x, 20, 34, 130);
        g.fillStyle = '#7a1d1d';
        g.font = `900 22px ${KO_FONT}`;
        [...m.ko.replace(/\s*\(.*\)/, '')].forEach((ch, k) => g.fillText(ch, x + 17, 42 + k * 24));
      });
      g.fillStyle = '#fff7e6';
      g.fillRect(290, 24, 90, 90);
      drawFood(g, 'samgyeopsal', 335, 69, 84);
      g.fillStyle = '#fff7e6';
      g.fillRect(400, 24, 90, 90);
      drawFood(g, 'ramyeon', 445, 69, 84);
      // 주방 통로 (어두운 사각형)
      g.fillStyle = 'rgba(30,20,15,0.8)';
      g.fillRect(300, 128, 190, 58);
      g.fillStyle = 'rgba(255,200,120,0.5)';
      g.fillRect(310, 138, 60, 40);
    } else {
      g.fillStyle = '#fff7e6';
      g.fillRect(60, 30, 80, 80);
      drawFood(g, 'bungeoppang', 100, 70, 74);
      g.fillStyle = '#fff3d6';
      g.fillRect(200, 28, 96, 66);
      g.fillStyle = '#7a1d1d';
      g.font = `900 26px ${KO_FONT}`;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText('소주', 248, 52);
      g.font = `800 18px ${KO_FONT}`;
      g.fillText('5,000', 248, 78);
    }
  });
}

/** 입구 위 간판: 빨간 바탕에 금색 글씨 */
function signTexture(): THREE.CanvasTexture {
  return canvasTex(1024, 160, (g) => {
    g.fillStyle = '#7a1d1d';
    g.fillRect(0, 0, 1024, 160);
    g.strokeStyle = '#f2c14e';
    g.lineWidth = 8;
    g.strokeRect(10, 10, 1004, 140);
    g.fillStyle = '#ffe9a8';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.font = `900 112px ${KO_FONT}`;
    g.fillText('삼겹살', 400, 82, 520);
    g.font = `900 64px ${KO_FONT}`;
    g.fillStyle = '#ffffff';
    g.fillText('K-BBQ', 800, 66, 300);
    g.font = `700 26px ${KO_FONT}`;
    g.fillStyle = '#f2c14e';
    g.fillText('PORK BELLY GRILL', 800, 118, 300);
  });
}

/** 칠판 메뉴: 분필 글씨(한글), 가상 가격 */
function chalkTexture(): THREE.CanvasTexture {
  return canvasTex(256, 380, (g) => {
    g.fillStyle = '#26332c';
    g.fillRect(0, 0, 256, 380);
    g.strokeStyle = '#e8e2cf';
    g.lineWidth = 3;
    g.strokeRect(8, 8, 240, 364);
    g.fillStyle = '#f4efdc';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.font = `900 46px ${KO_FONT}`;
    g.fillText('삼겹살', 128, 52);
    g.strokeStyle = 'rgba(244,239,220,0.6)';
    g.beginPath();
    g.moveTo(24, 86);
    g.lineTo(232, 86);
    g.stroke();
    g.font = `700 27px ${KO_FONT}`;
    [0, 1, 2, 3, 4, 5].forEach((i) => {
      const m = MENU[i];
      const y = 118 + i * 38;
      g.textAlign = 'left';
      g.fillText(m.ko.replace(/\s*\(.*\)/, ''), 26, y, 120);
      g.textAlign = 'right';
      g.fillText(m.price.toLocaleString('en-US'), 232, y);
    });
    g.textAlign = 'center';
    g.font = `700 20px ${KO_FONT}`;
    g.fillStyle = '#ffd166';
    g.fillText('반찬 무한리필', 128, 352);
  });
}

function spillTexture(): THREE.CanvasTexture {
  return canvasTex(128, 64, (g) => {
    const grad = g.createRadialGradient(64, 8, 4, 64, 8, 64);
    grad.addColorStop(0, 'rgba(255,170,90,0.75)');
    grad.addColorStop(1, 'rgba(255,170,90,0)');
    g.fillStyle = grad;
    g.fillRect(0, 0, 128, 64);
  });
}
