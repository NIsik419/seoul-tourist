import * as THREE from 'three';
import { BUILDING_FRONT_Z, SPOT } from '../config';
import { createShopFront } from './shopFront';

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
  /** 건물 줄이 없는 지역(경복궁)에서 트리거 지점을 직접 지정 */
  at?: { x: number; z: number };
  /** Enter 버튼 글자 (기본: shop 은 Enter, stage 는 Watch) */
  enterText?: string;
}

/** 투어 순서대로 나열. 바닥 화살표는 아직 안 들른 첫 번째 스팟을 가리킨다. */
export const SPOTS: Spot[] = [
  { id: 'cosmetics', label: 'OLIVE TOWN', ko: '화장품', kind: 'shop', side: 1, x: -14, color: 0x4caf50 },
  { id: 'variety', label: 'DASO', ko: '생활용품', kind: 'shop', side: -1, x: -14, color: 0xe53935 },
  { id: 'bbq', label: 'K-BBQ Restaurant', ko: '삼겹살', kind: 'shop', side: -1, x: -2, color: 0xff7b39, open: true },
  { id: 'photo', label: '4-Cut Photo Studio', ko: '4컷 사진관', kind: 'shop', side: 1, x: 12, color: 0xf48fb1 },
  { id: 'busking', label: 'Busking Stage', ko: '버스킹', kind: 'stage', side: -1, x: 27, color: 0xc77dff },
];

/** 버스킹 무대 자리는 건물 대신 광장으로 비워둔다 (x 범위) */
export const PLAZA_HALF_WIDTH = 7;

/** 열린 가게(open) 앞쪽을 건물에서 파낸 홈: 가로 절반 폭, 깊이, 1층 높이 */
export const POCKET = { halfWidth: 3.4, depth: 4.2, height: 3.6 } as const;

export function triggerPoint(spot: Spot, out = new THREE.Vector3()): THREE.Vector3 {
  if (spot.at) return out.set(spot.at.x, 0, spot.at.z);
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

  const ringGeo = new THREE.RingGeometry(SPOT.triggerRadius * 0.75, SPOT.triggerRadius * 0.9, 40);
  ringGeo.rotateX(-Math.PI / 2);

  const rings = new Map<string, THREE.Mesh<THREE.RingGeometry, THREE.MeshBasicMaterial>>();

  for (const spot of spots) {
    const root = new THREE.Group();
    root.name = `spot:${spot.id}`;
    root.position.set(spot.x, 0, spot.side * BUILDING_FRONT_Z);
    // 로컬 -z 가 도로 쪽을 보도록 회전
    root.rotation.y = spot.side === 1 ? 0 : Math.PI;

    if (spot.open) {
      // 열린 가게: 입구는 bbqFront.ts 가 만든다
    } else if (spot.kind === 'shop') {
      root.add(createShopFront(spot));
    } else {
      // 무대: 원형 무대·관람석·표지판은 buskingPlaza.ts 가 만든다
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
