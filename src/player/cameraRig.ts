import * as THREE from 'three';
import { CAMERA } from '../config';

export interface RigConfig {
  distance: number;
  height: number;
  lookAhead: number;
  lookHeight: number;
  followSharpness: number;
  /** 카메라 z = 캐릭터 z × zFollow + side (side 로 쿼터뷰처럼 비스듬히 본다) */
  zFollow: number;
  side: number;
  /** 카메라 z 범위 (실내에서 벽 밖으로 나가지 않게) */
  minZ: number;
  maxZ: number;
}

const STREET_RIG: RigConfig = {
  distance: CAMERA.distance,
  height: CAMERA.height,
  lookAhead: CAMERA.lookAhead,
  lookHeight: CAMERA.lookHeight,
  followSharpness: CAMERA.followSharpness,
  zFollow: 0.6,
  side: 0,
  minZ: -1e9,
  maxZ: 1e9,
};

/**
 * 캐릭터 뒤(-x) 위쪽에서 부드럽게 따라오는 카메라.
 * 방향은 진행 방향(+x)으로 고정해서 모바일에서 어지럽지 않게 한다. 실내는 side 로 비스듬한 쿼터뷰.
 */
export class CameraRig {
  private readonly desired = new THREE.Vector3();
  private readonly look = new THREE.Vector3();
  private readonly currentLook = new THREE.Vector3();
  private readonly cfg: RigConfig;

  constructor(
    private readonly camera: THREE.PerspectiveCamera,
    cfg: Partial<RigConfig> = {},
  ) {
    this.cfg = { ...STREET_RIG, ...cfg };
  }

  update(dt: number, target: THREE.Vector3, snap = false): void {
    const c = this.cfg;
    const z = THREE.MathUtils.clamp(target.z * c.zFollow + c.side, c.minZ, c.maxZ);
    this.desired.set(target.x - c.distance, target.y + c.height, z);
    this.look.set(target.x + c.lookAhead, target.y + c.lookHeight, target.z);

    const t = snap ? 1 : 1 - Math.exp(-c.followSharpness * dt);
    this.camera.position.lerp(this.desired, t);
    this.currentLook.lerp(this.look, t);
    if (snap) this.currentLook.copy(this.look);
    this.camera.lookAt(this.currentLook);
  }
}
