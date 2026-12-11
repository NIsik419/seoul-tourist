import * as THREE from 'three';

/**
 * 드럭스토어 벽면 구역 (특정 매장 디자인을 베끼지 않은 일반 구성, 이름·인물은 전부 가상):
 * 은색 기둥으로 나뉜 구역마다 [흰 이름판] → [라이트박스 광고(그려 넣은 가상 인물)] → [기울어진 계단식 테스터 트레이],
 * 맨 위 검은 LED 띠 헤더, 천장 CCTV.
 */
const KO_FONT = '"Apple SD Gothic Neo", "Noto Sans KR", "Noto Sans CJK KR", "Malgun Gothic", sans-serif';

interface Zone {
  name: string;
  /** 광고 배경 위아래 색 */
  bg: [string, string];
  hair: string;
  lip: string;
  swatches: string[];
}

const ZONES: Zone[] = [
  { name: 'MOON TONE', bg: ['#5b4b8a', '#c9a6e8'], hair: '#1e1a24', lip: '#c2185b', swatches: ['#c2185b', '#e57373', '#8e244d', '#d4577a'] },
  { name: 'GLOW LAB', bg: ['#ffd9c9', '#fff1ea'], hair: '#5a3a2a', lip: '#e0566b', swatches: ['#f4b6a6', '#e8a090', '#d98c7a', '#c97b6b'] },
  { name: 'DAILY DEW', bg: ['#b9e6d6', '#eafaf3'], hair: '#2a2420', lip: '#e57a8a', swatches: ['#f7c6c0', '#f2a5b0', '#e88d9b', '#d97088'] },
  { name: 'SOFT RAIN', bg: ['#bcd7ff', '#eef4ff'], hair: '#7a4b3a', lip: '#d65a76', swatches: ['#a9c4f5', '#f2b2c8', '#c9b6f2', '#f5d6a8'] },
  { name: 'PEACH LAB', bg: ['#ffb9a8', '#ffe6dc'], hair: '#b2455c', lip: '#d93a52', swatches: ['#ff9a8a', '#ffb08a', '#ff7a7a', '#e8567a'] },
];

const MODULE_W = 2.4;

export function createZoneWall(): THREE.Group {
  const g = new THREE.Group();
  g.name = 'zoneWall';
  const z = -0.4;
  const steel = new THREE.MeshLambertMaterial({ color: 0xcdd0d6 });
  const dark = new THREE.MeshBasicMaterial({ color: 0x15161b });

  // 어두운 구역 뒷판 (광고·트레이가 돋보이게)
  const panel = new THREE.Mesh(new THREE.PlaneGeometry(ZONES.length * MODULE_W, 3.1), new THREE.MeshLambertMaterial({ color: 0x22242b }));
  panel.position.set(0, 1.55, z - 0.01);
  g.add(panel);

  ZONES.forEach((zone, i) => {
    const cx = (i - (ZONES.length - 1) / 2) * MODULE_W;
    const plate = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 0.36), new THREE.MeshBasicMaterial({ map: plateTexture(zone.name) }));
    plate.position.set(cx, 3.0, z);
    const ad = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 1.15), new THREE.MeshBasicMaterial({ map: adTexture(zone, i) }));
    ad.position.set(cx, 2.15, z);
    g.add(plate, ad);
    // 기울어진 계단식 테스터 트레이 3단
    const trayTex = trayTexture(zone);
    for (let k = 0; k < 3; k++) {
      const tray = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 0.4), new THREE.MeshBasicMaterial({ map: trayTex }));
      tray.position.set(cx, 0.62 + k * 0.4, z + 0.12 - k * 0.0);
      tray.rotation.x = -0.75;
      g.add(tray);
    }
  });

  // 은색 기둥 + 위아래 테두리
  const total = ZONES.length * MODULE_W;
  for (let i = 0; i <= ZONES.length; i++) {
    const col = new THREE.Mesh(new THREE.BoxGeometry(0.07, 3.3, 0.1), steel);
    col.position.set(-total / 2 + i * MODULE_W, 1.65, z + 0.03);
    g.add(col);
  }
  for (const y of [0.3, 3.2]) {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(total + 0.1, 0.08, 0.1), steel);
    rail.position.set(0, y, z + 0.03);
    g.add(rail);
  }

  // 검은 LED 띠 헤더
  const header = new THREE.Mesh(new THREE.PlaneGeometry(total, 0.6), new THREE.MeshBasicMaterial({ map: headerTexture() }));
  header.position.set(0, 3.55, z + 0.02);
  const headerBack = new THREE.Mesh(new THREE.BoxGeometry(total, 0.66, 0.14), dark);
  headerBack.position.set(0, 3.55, z - 0.04);
  g.add(headerBack, header);

  // 천장 CCTV 돔
  const dome = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2).rotateX(Math.PI), dark);
  dome.position.set(1.3, 4.1, 0.3);
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.12, 6), steel);
  stem.position.set(1.3, 4.15, 0.3);
  g.add(dome, stem);
  return g;
}

function tex(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d')!);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

function plateTexture(name: string): THREE.CanvasTexture {
  return tex(512, 108, (g) => {
    g.fillStyle = '#ffffff';
    g.fillRect(0, 0, 512, 108);
    g.strokeStyle = '#d4d6dc';
    g.lineWidth = 4;
    g.strokeRect(2, 2, 508, 104);
    g.fillStyle = '#2b2d36';
    g.font = `800 52px ${KO_FONT}`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(name.split('').join(' '), 256, 56, 480);
  });
}

/** 가상 인물 일러스트 광고 (그림, 실제 인물 아님) */
function adTexture(z: Zone, variant: number): THREE.CanvasTexture {
  return tex(512, 348, (g) => {
    const bg = g.createLinearGradient(0, 0, 0, 348);
    bg.addColorStop(0, z.bg[0]);
    bg.addColorStop(1, z.bg[1]);
    g.fillStyle = bg;
    g.fillRect(0, 0, 512, 348);
    // 빛 번짐
    const glow = g.createRadialGradient(150, 120, 10, 150, 120, 220);
    glow.addColorStop(0, 'rgba(255,255,255,0.55)');
    glow.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = glow;
    g.fillRect(0, 0, 512, 348);

    const cx = 170;
    // 머리카락 뒤쪽
    g.fillStyle = z.hair;
    if (variant % 2 === 0) {
      g.beginPath();
      g.ellipse(cx, 150, 98, 128, 0, 0, Math.PI * 2);
      g.fill(); // 긴 머리
      g.fillRect(cx - 98, 150, 196, 190);
    } else {
      g.beginPath();
      g.ellipse(cx, 140, 92, 100, 0, 0, Math.PI * 2);
      g.fill(); // 단발
    }
    // 어깨 + 목
    g.fillStyle = '#f1c7a8';
    g.fillRect(cx - 24, 220, 48, 50);
    g.fillStyle = variant % 2 ? '#ffffff' : '#2b2d36';
    g.beginPath();
    g.ellipse(cx, 345, 150, 80, 0, Math.PI, 0);
    g.fill();
    // 얼굴
    g.fillStyle = '#f6d3b8';
    g.beginPath();
    g.ellipse(cx, 150, 68, 84, 0, 0, Math.PI * 2);
    g.fill();
    // 앞머리
    g.fillStyle = z.hair;
    g.beginPath();
    g.ellipse(cx, 92, 74, 44, 0, Math.PI, 0);
    g.fill();
    // 눈, 눈썹, 볼, 입술
    g.strokeStyle = '#3a2a24';
    g.lineWidth = 4;
    g.lineCap = 'round';
    for (const dx of [-26, 26]) {
      g.beginPath();
      g.arc(cx + dx, 150, 11, 0.15 * Math.PI, 0.85 * Math.PI);
      g.stroke();
    }
    g.fillStyle = 'rgba(255,130,150,0.35)';
    for (const dx of [-42, 42]) {
      g.beginPath();
      g.arc(cx + dx, 178, 15, 0, Math.PI * 2);
      g.fill();
    }
    g.fillStyle = z.lip;
    g.beginPath();
    g.moveTo(cx - 20, 202);
    g.quadraticCurveTo(cx, 190, cx + 20, 202);
    g.quadraticCurveTo(cx, 224, cx - 20, 202);
    g.fill();
    // 오른쪽: 제품 병 + 카피 라인 (줄 표시만, 글자 없음)
    g.fillStyle = 'rgba(255,255,255,0.9)';
    g.fillRect(360, 90, 56, 150);
    g.fillStyle = z.lip;
    g.fillRect(372, 70, 32, 26);
    g.fillRect(360, 150, 56, 40);
    g.fillStyle = 'rgba(40,40,50,0.55)';
    g.fillRect(300, 270, 170, 10);
    g.fillRect(320, 292, 130, 8);
  });
}

function trayTexture(z: Zone): THREE.CanvasTexture {
  return tex(512, 118, (g) => {
    g.fillStyle = '#2b2d36';
    g.fillRect(0, 0, 512, 118);
    g.fillStyle = '#3a3d48';
    g.fillRect(0, 0, 512, 10);
    // 립스틱 막대 + 팔레트 (색 견본)
    for (let i = 0; i < 8; i++) {
      const x = 28 + i * 60;
      const c = z.swatches[i % z.swatches.length];
      g.fillStyle = '#c9ccd2';
      g.fillRect(x, 26, 34, 52);
      g.fillStyle = c;
      g.beginPath();
      g.moveTo(x + 2, 26);
      g.lineTo(x + 32, 26);
      g.lineTo(x + 28, 6);
      g.lineTo(x + 6, 10);
      g.fill();
      g.fillStyle = c;
      g.beginPath();
      g.arc(x + 17, 98, 12, 0, Math.PI * 2);
      g.fill();
    }
  });
}

function headerTexture(): THREE.CanvasTexture {
  return tex(1024, 120, (g) => {
    g.fillStyle = '#15161b';
    g.fillRect(0, 0, 1024, 120);
    // LED 느낌의 색 점
    const cols = ['#c2185b', '#8e44ad', '#e57373', '#5b4b8a', '#d4577a'];
    for (let y = 8; y < 120; y += 16) {
      for (let x = 8; x < 1024; x += 16) {
        g.fillStyle = cols[((x / 16) * 7 + (y / 16) * 3) % cols.length | 0];
        g.globalAlpha = 0.35;
        g.beginPath();
        g.arc(x, y, 5, 0, Math.PI * 2);
        g.fill();
      }
    }
    g.globalAlpha = 1;
    g.fillStyle = '#ffffff';
    g.shadowColor = '#ffffff';
    g.shadowBlur = 14;
    g.font = `800 64px ${KO_FONT}`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText('Premium Beauty', 512, 62);
  });
}
