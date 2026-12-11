import * as THREE from 'three';
import { BUILDING_FRONT_Z, SPOT } from '../config';

export type SpotKind = 'shop' | 'stage';

export interface Spot {
  id: string;
  /** 화면에 보이는 이름 (영어, 일반 명사만. 실제 브랜드명 금지) */
  label: string;
  /** 입장 안내에 같이 보이는 한글 이름 (일반 명사) */
  ko: string;
  kind: SpotKind;
  /** +1: 오른쪽(+z) 건물, -1: 왼쪽(-z) 건물 */
  side: 1 | -1;
  x: number;
  color: number;
  /** true 면 문 대신 1층이 활짝 열린 가게 (건물에 홈을 파고 따로 만든다: bbqFront.ts) */
  open?: boolean;
}

/** 투어 순서대로 나열. 바닥 화살표는 아직 안 들른 첫 번째 스팟을 가리킨다. */
export const SPOTS: Spot[] = [
  { id: 'cosmetics', label: 'Cosmetics Shop', ko: '화장품', kind: 'shop', side: 1, x: -40, color: 0x3ccf8e },
  { id: 'variety', label: 'Variety Store', ko: '생활용품', kind: 'shop', side: -1, x: -14, color: 0xffd166 },
  { id: 'bbq', label: 'K-BBQ Restaurant', ko: '삼겹살', kind: 'shop', side: -1, x: -2, color: 0xff7b39, open: true },
  { id: 'photo', label: 'Photo Booth', ko: '4컷 사진', kind: 'shop', side: 1, x: 12, color: 0x8ecae6 },
  { id: 'busking', label: 'Busking Stage', ko: '버스킹', kind: 'stage', side: -1, x: 40, color: 0xc77dff },
];

/** 버스킹 무대 자리는 건물 대신 광장으로 비워둔다 (x 범위) */
export const PLAZA_HALF_WIDTH = 7;

/** 열린 가게(open) 앞쪽을 건물에서 파낸 홈: 가로 절반 폭, 깊이, 1층 높이 */
export const POCKET = { halfWidth: 3.4, depth: 4.2, height: 3.6 } as const;

export function triggerPoint(spot: Spot, out = new THREE.Vector3()): THREE.Vector3 {
  return out.set(spot.x, 0, spot.side * (BUILDING_FRONT_Z - SPOT.triggerOffset));
}

export interface SpotMarkers {
  group: THREE.Group;
  /** 매 프레임 호출: 바닥 링 깜빡임 */
  update(time: number, visited: ReadonlySet<string>): void;
}

/** 입구(문틀 + 차양 + 간판) 또는 무대, 그리고 바닥 트리거 링을 만든다. 나중에 GLB 로 교체될 임시 도형. */
export function createSpotMarkers(spots: Spot[]): SpotMarkers {
  const group = new THREE.Group();
  group.name = 'spots';

  const doorGeo = new THREE.BoxGeometry(2.2, 3, 0.3);
  const awningGeo = new THREE.BoxGeometry(3.2, 0.15, 1.2);
  const signGeo = new THREE.PlaneGeometry(4, 1);
  const ringGeo = new THREE.RingGeometry(SPOT.triggerRadius * 0.75, SPOT.triggerRadius * 0.9, 40);
  ringGeo.rotateX(-Math.PI / 2);
  const doorMat = new THREE.MeshLambertMaterial({ color: 0x23252f });

  const rings = new Map<string, THREE.Mesh<THREE.RingGeometry, THREE.MeshBasicMaterial>>();

  for (const spot of spots) {
    const accent = new THREE.MeshLambertMaterial({ color: spot.color });
    const root = new THREE.Group();
    root.name = `spot:${spot.id}`;
    root.position.set(spot.x, 0, spot.side * BUILDING_FRONT_Z);
    // 로컬 -z 가 도로 쪽을 보도록 회전
    root.rotation.y = spot.side === 1 ? 0 : Math.PI;

    const sign = new THREE.Mesh(signGeo, new THREE.MeshBasicMaterial({ map: makeSignTexture(spot.label, spot.color) }));
    sign.rotation.y = Math.PI; // 평면 앞면이 도로 쪽(-z)을 향하게

    if (spot.open) {
      // 열린 가게: 입구는 bbqFront.ts 가 만든다
    } else if (spot.kind === 'shop') {
      const door = new THREE.Mesh(doorGeo, doorMat);
      door.position.set(0, 1.5, -0.1);
      const awning = new THREE.Mesh(awningGeo, accent);
      awning.position.set(0, 3.3, -0.6);
      sign.position.set(0, 4.2, -0.05);
      root.add(door, awning, sign);
    } else {
      // 무대: 광장 안쪽 바닥 플랫폼 + 뒤 배경판
      const stage = new THREE.Mesh(new THREE.BoxGeometry(6, 0.5, 3.5), accent);
      stage.position.set(0, 0.25, 2.5);
      const backdrop = new THREE.Mesh(new THREE.BoxGeometry(6, 3, 0.2), doorMat);
      backdrop.position.set(0, 1.5, 4.3);
      sign.position.set(0, 3.6, 4.15);
      root.add(stage, backdrop, sign);
    }
    group.add(root);

    const ring = new THREE.Mesh(
      ringGeo,
      new THREE.MeshBasicMaterial({ color: spot.color, transparent: true, depthWrite: false }),
    );
    triggerPoint(spot, ring.position);
    ring.position.y = 0.02;
    group.add(ring);
    rings.set(spot.id, ring);
  }

  return {
    group,
    update(time, visited) {
      const pulse = 0.45 + 0.35 * Math.sin(time * 3);
      for (const [id, ring] of rings) {
        ring.material.opacity = visited.has(id) ? 0.15 : pulse;
      }
    },
  };
}

function makeSignTexture(text: string, color: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#' + color.toString(16).padStart(6, '0');
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = '#1b1d2a';
  ctx.font = 'bold 56px system-ui, -apple-system, "Segoe UI", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text.toUpperCase(), canvas.width / 2, canvas.height / 2 + 4, canvas.width - 32);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 2;
  return tex;
}
