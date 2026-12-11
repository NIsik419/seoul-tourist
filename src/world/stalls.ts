import * as THREE from 'three';
import { BUILDING_FRONT_Z } from '../config';
import { mergeStatic } from './mergeStatic';
import { drawFood, type FoodKind } from './foodArt';

/** 캐릭터가 통과하지 못하는 원 (x, z, 반지름) */
export interface Obstacle {
  x: number;
  z: number;
  r: number;
}

export interface StreetStalls {
  group: THREE.Group;
  obstacles: Obstacle[];
  /** 간판을 달지 않을 자리 (편의점 정면) */
  keepClear: { x: number; side: 1 | -1; halfWidth: number }[];
  update(dt: number, time: number): void;
}

const KO_FONT = '"Apple SD Gothic Neo", "Noto Sans KR", "Noto Sans CJK KR", "Malgun Gothic", sans-serif';

/**
 * 길거리 노점(붕어빵·호떡)과 편의점 앞 파라솔 테이블. 일반 명사만, 브랜드 없음.
 * side: +1 = +z 쪽 인도, -1 = -z 쪽 인도
 */
export function createStalls(): StreetStalls {
  const group = new THREE.Group();
  group.name = 'stalls';
  const obstacles: Obstacle[] = [];
  const steam: { s: THREE.Sprite; base: THREE.Vector3; phase: number }[] = [];
  const steamMat = new THREE.SpriteMaterial({ map: softDot(), transparent: true, depthWrite: false, opacity: 0.5 });

  const cart = (x: number, side: 1 | -1, title: string, price: string, color: number, food: FoodKind) => {
    const root = new THREE.Group();
    root.position.set(x, 0, side * (BUILDING_FRONT_Z - 1.5));
    root.rotation.y = side === 1 ? Math.PI : 0; // 로컬 +z 가 길 가운데를 향함
    const red = new THREE.MeshLambertMaterial({ color });
    const white = new THREE.MeshLambertMaterial({ color: 0xf4f1ea });
    const dark = new THREE.MeshLambertMaterial({ color: 0x2b2d42 });

    const body = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.9, 1.0), red);
    body.position.y = 0.55;
    const trim = new THREE.Mesh(new THREE.BoxGeometry(2.24, 0.12, 1.04), white);
    trim.position.y = 1.0;
    const grill = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.08, 0.7), dark);
    grill.position.y = 1.1;
    root.add(body, trim, grill);

    // 붕어빵/호떡 (노릇한 납작 타원)
    const pieceGeo = new THREE.SphereGeometry(0.11, 10, 6);
    pieceGeo.scale(1.4, 0.35, 0.9);
    const gold = new THREE.MeshLambertMaterial({ color: 0xd99a3e });
    for (let i = 0; i < 8; i++) {
      const p = new THREE.Mesh(pieceGeo, gold);
      p.position.set(-0.6 + (i % 4) * 0.4, 1.17, -0.15 + Math.floor(i / 4) * 0.3);
      root.add(p);
    }

    // 기둥 + 줄무늬 지붕
    const poleGeo = new THREE.CylinderGeometry(0.03, 0.03, 1.3, 6);
    for (const [px, pz] of [[-1.05, -0.45], [1.05, -0.45], [-1.05, 0.45], [1.05, 0.45]]) {
      const pole = new THREE.Mesh(poleGeo, dark);
      pole.position.set(px, 1.65, pz);
      root.add(pole);
    }
    const awning = new THREE.Mesh(
      new THREE.BoxGeometry(2.5, 0.08, 1.4),
      new THREE.MeshLambertMaterial({ map: stripes(color) }),
    );
    awning.position.y = 2.32;
    root.add(awning);

    // 길 쪽 간판 + 다가오는 사람이 보는 세로 깃발(-x 방향)
    const sign = new THREE.Mesh(
      new THREE.PlaneGeometry(2.2, 0.55),
      new THREE.MeshBasicMaterial({ map: stallSign(title, price, food) }),
    );
    sign.position.set(0, 2.7, 0.55);
    root.add(sign);
    group.add(root);

    const flagMat = new THREE.MeshBasicMaterial({ map: flag(title), side: THREE.DoubleSide });
    const flagMesh = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 1.6), flagMat);
    flagMesh.rotation.y = -Math.PI / 2; // 앞면 -x
    flagMesh.position.set(x - 1.3, 2.2, side * (BUILDING_FRONT_Z - 0.9));
    const flagPole = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 3, 6), dark);
    flagPole.position.set(x - 1.3, 1.5, side * (BUILDING_FRONT_Z - 0.6));
    group.add(flagMesh, flagPole);

    // 노점 주인
    const vendor = new THREE.Group();
    const apron = new THREE.Mesh(new THREE.CapsuleGeometry(0.28, 0.6, 3, 8), white);
    apron.position.y = 0.7;
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.22, 12, 8), new THREE.MeshLambertMaterial({ color: 0xf1d3b3 }));
    head.position.y = 1.42;
    vendor.add(apron, head);
    vendor.position.set(0.3, 0, -0.95);
    root.add(vendor);

    // 김
    for (let i = 0; i < 4; i++) {
      const s = new THREE.Sprite(steamMat.clone());
      const base = new THREE.Vector3(x - 0.6 + i * 0.4, 1.25, side * (BUILDING_FRONT_Z - 1.5));
      s.position.copy(base);
      group.add(s);
      steam.push({ s, base, phase: i * 0.37 });
    }
    obstacles.push({ x: x - 0.6, z: root.position.z, r: 0.95 }, { x: x + 0.6, z: root.position.z, r: 0.95 });
  };

  cart(-30, -1, '붕어빵', '3개 2,000원', 0xd62828, 'bungeoppang');
  cart(27, 1, '호떡', '1개 1,500원', 0xe85d04, 'hotteok');

  // ---- 편의점 (+z 쪽, x=-24) ----
  const storeX = -24;
  const side = 1;
  const fz = side * BUILDING_FRONT_Z;
  const glow = new THREE.Mesh(new THREE.PlaneGeometry(5.4, 2.4), new THREE.MeshBasicMaterial({ color: 0xeaf6ff }));
  glow.position.set(storeX, 1.35, fz - 0.03);
  glow.rotation.y = Math.PI; // 길 쪽(-z)
  const shelfLines = new THREE.Mesh(
    new THREE.PlaneGeometry(5.2, 2.2),
    new THREE.MeshBasicMaterial({ map: storeWindow(), transparent: true }),
  );
  shelfLines.position.set(storeX, 1.35, fz - 0.04);
  shelfLines.rotation.y = Math.PI;
  const storeSign = new THREE.Mesh(
    new THREE.PlaneGeometry(5.6, 0.8),
    new THREE.MeshBasicMaterial({ map: storeSign24() }),
  );
  storeSign.position.set(storeX, 3.05, fz - 0.05);
  storeSign.rotation.y = Math.PI;
  group.add(glow, shelfLines, storeSign);

  // 파라솔 테이블 3세트
  const tableMat = new THREE.MeshLambertMaterial({ color: 0x2a9d5c });
  const chairMat = new THREE.MeshLambertMaterial({ color: 0x3fb871 });
  const poleMat = new THREE.MeshLambertMaterial({ color: 0xdddddd });
  const umbrellaGeo = new THREE.ConeGeometry(1.15, 0.5, 12, 1, true);
  const umbrellaMat = new THREE.MeshLambertMaterial({ map: stripes(0x2a9d5c, 12), side: THREE.DoubleSide });
  for (const tx of [storeX - 2.4, storeX, storeX + 2.4]) {
    const tz = side * (BUILDING_FRONT_Z - 1.4);
    const table = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 0.05, 16), tableMat);
    table.position.set(tx, 0.72, tz);
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 2.2, 6), poleMat);
    leg.position.set(tx, 1.1, tz);
    const umb = new THREE.Mesh(umbrellaGeo, umbrellaMat);
    umb.position.set(tx, 2.3, tz);
    group.add(table, leg, umb);
    for (const dx of [-0.6, 0.6]) {
      const chair = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.45, 0.4), chairMat);
      chair.position.set(tx + dx, 0.23, tz);
      group.add(chair);
    }
    obstacles.push({ x: tx, z: tz, r: 0.85 });
  }

  return {
    // 움직이는 김(스프라이트)만 남기고 나머지는 재질별로 합쳐 드로우콜을 줄인다
    group: mergeStatic(group),
    obstacles,
    keepClear: [{ x: storeX, side, halfWidth: 3.2 }],
    update(_dt, time) {
      for (const st of steam) {
        const t = (time * 0.6 + st.phase) % 1;
        st.s.position.set(st.base.x + Math.sin(time * 2 + st.phase * 9) * 0.08, st.base.y + t * 1.1, st.base.z);
        st.s.scale.setScalar(0.25 + t * 0.55);
        st.s.material.opacity = 0.45 * (1 - t);
      }
    },
  };
}

// ---------- 텍스처 ----------

function canvasTex(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d')!);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function hex(n: number): string {
  return '#' + n.toString(16).padStart(6, '0');
}

function stripes(color: number, n = 8): THREE.CanvasTexture {
  return canvasTex(256, 32, (g) => {
    for (let i = 0; i < n; i++) {
      g.fillStyle = i % 2 ? '#f4f1ea' : hex(color);
      g.fillRect((i * 256) / n, 0, 256 / n + 1, 32);
    }
  });
}

function stallSign(title: string, price: string, food: FoodKind): THREE.CanvasTexture {
  return canvasTex(512, 128, (g) => {
    g.fillStyle = '#fff7e6';
    g.fillRect(0, 0, 512, 128);
    // 왼쪽에 직접 그린 음식 그림
    drawFood(g, food, 64, 70, 120);
    g.fillStyle = '#d62828';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.font = `900 64px ${KO_FONT}`;
    g.fillText(title, 218, 66, 180);
    g.fillStyle = '#2b2d42';
    g.font = `800 34px ${KO_FONT}`;
    g.fillText(price, 410, 68, 190);
  });
}

function flag(title: string): THREE.CanvasTexture {
  return canvasTex(128, 400, (g) => {
    g.fillStyle = '#ffd23f';
    g.fillRect(0, 0, 128, 400);
    g.fillStyle = '#d62828';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    const chars = [...title];
    const size = Math.min(96, 340 / chars.length);
    g.font = `900 ${size}px ${KO_FONT}`;
    chars.forEach((ch, i) => g.fillText(ch, 64, 200 + (i - (chars.length - 1) / 2) * size * 1.05));
  });
}

function storeSign24(): THREE.CanvasTexture {
  return canvasTex(768, 112, (g) => {
    g.fillStyle = '#1f3a68';
    g.fillRect(0, 0, 768, 112);
    g.fillStyle = '#5bc0eb';
    g.fillRect(0, 88, 768, 24);
    g.fillStyle = '#ffffff';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.font = `900 60px ${KO_FONT}`;
    g.fillText('편의점  24H', 384, 46);
  });
}

function storeWindow(): THREE.CanvasTexture {
  // 유리창 너머 진열대 줄 + 문
  return canvasTex(512, 216, (g) => {
    const colors = ['#ff6b6b', '#ffd23f', '#6cff8f', '#5b9dff', '#ff9f43', '#c77dff'];
    for (let row = 0; row < 3; row++) {
      for (let x = 12; x < 330; x += 14) {
        g.fillStyle = colors[(x / 14 + row * 2) % colors.length | 0];
        g.globalAlpha = 0.65;
        g.fillRect(x, 40 + row * 55, 10, 30);
      }
      g.globalAlpha = 1;
      g.fillStyle = '#9aa7b8';
      g.fillRect(8, 72 + row * 55, 330, 4);
    }
    g.strokeStyle = '#4a5568';
    g.lineWidth = 6;
    g.strokeRect(380, 20, 110, 196);
  });
}

function softDot(): THREE.CanvasTexture {
  return canvasTex(64, 64, (g) => {
    const grd = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    grd.addColorStop(0, 'rgba(255,255,255,1)');
    grd.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = grd;
    g.fillRect(0, 0, 64, 64);
  });
}
