import * as THREE from 'three';
import { SPOT } from '../config';
import type { HotbarItem } from '../ui/hotbar';
import { triggerPoint, type Spot } from '../world/spots';

/** 투어 진행 상태 (메모리에만 보관, 서버 저장 없음) */
export class Tour {
  readonly visited = new Set<string>();
  /** 사진 부스 4컷 (data URL). 메모리에만 */
  photo: string | null = null;
  /** 매장에서 스캔해 담은 아이템 (핫바에 표시). 메모리에만 */
  readonly inventory: HotbarItem[] = [];
  private readonly points: Map<string, THREE.Vector3>;

  constructor(readonly spots: Spot[]) {
    this.points = new Map(spots.map((s) => [s.id, triggerPoint(s)]));
  }

  pointOf(spot: Spot): THREE.Vector3 {
    return this.points.get(spot.id)!;
  }

  /** 아직 안 들른 첫 번째 스팟 (바닥 화살표 목표) */
  nextSpot(): Spot | null {
    return this.spots.find((s) => !this.visited.has(s.id)) ?? null;
  }

  /** 트리거 반경 안의 가장 가까운 스팟 */
  nearbySpot(pos: THREE.Vector3): Spot | null {
    let best: Spot | null = null;
    let bestD: number = SPOT.triggerRadius;
    for (const s of this.spots) {
      const p = this.pointOf(s);
      const d = Math.hypot(p.x - pos.x, p.z - pos.z);
      if (d < bestD) {
        best = s;
        bestD = d;
      }
    }
    return best;
  }

  markVisited(spot: Spot): void {
    this.visited.add(spot.id);
  }

  get isComplete(): boolean {
    return this.visited.size === this.spots.length;
  }
}
