import * as THREE from 'three';
import { CAMERA } from '../config';

/**
 * 캐릭터 뒤(-x) 위쪽에서 부드럽게 따라오는 카메라.
 * 방향은 거리 진행 방향(+x)으로 고정해서 모바일에서 어지럽지 않게 한다.
 */
export class CameraRig {
  private readonly desired = new THREE.Vector3();
  private readonly look = new THREE.Vector3();
  private readonly currentLook = new THREE.Vector3();

  constructor(private readonly camera: THREE.PerspectiveCamera) {}

  update(dt: number, target: THREE.Vector3, snap = false): void {
    this.desired.set(target.x - CAMERA.distance, target.y + CAMERA.height, target.z * 0.6);
    this.look.set(target.x + CAMERA.lookAhead, target.y + CAMERA.lookHeight, target.z);

    const t = snap ? 1 : 1 - Math.exp(-CAMERA.followSharpness * dt);
    this.camera.position.lerp(this.desired, t);
    this.currentLook.lerp(this.look, t);
    if (snap) this.currentLook.copy(this.look);
    this.camera.lookAt(this.currentLook);
  }
}
