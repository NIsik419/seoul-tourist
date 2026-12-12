import * as THREE from 'three';
import { PLAYER } from '../config';
import type { MoveVector } from '../controls/input';
import type { Obstacle } from '../world/stalls';
import { createArm, createFigure, type Figure } from './outfit';

/** 카메라가 거리 방향(+x)을 보고 있으므로 입력 "앞"은 +x, "오른쪽"은 +z */
const FORWARD = new THREE.Vector3(1, 0, 0);
const RIGHT = new THREE.Vector3(0, 0, 1);

/**
 * 3인칭 캐릭터. 몸·옷은 outfit.ts (홍대 스트릿 패션 임시 도형).
 * GLB 로 바꿀 때는 `body` 그룹 안만 교체하면 된다.
 */
export class Player {
  readonly object = new THREE.Group();
  private readonly body = new THREE.Group();
  private readonly velocity = new THREE.Vector3();
  private heading = 0;
  private readonly fig: Figure;
  private readonly arms: THREE.Group[];
  private walkTime = 0;
  /** 지역마다 이동 범위를 바꾼다 (기본: 홍대 거리) */
  bounds: { minX: number; maxX: number; maxAbsZ: number } = { minX: PLAYER.minX, maxX: PLAYER.maxX, maxAbsZ: PLAYER.maxAbsZ };
  obstacles: readonly Obstacle[];

  constructor(obstacles: readonly Obstacle[] = []) {
    this.obstacles = obstacles;
    this.object.name = 'player';
    // outfit 은 +z 를 보게 만들어져 있으므로 +x(진행 방향)로 돌려 붙인다
    this.fig = createFigure();
    this.fig.root.rotation.y = Math.PI / 2;
    this.arms = [createArm(this.fig, 1).shoulder, createArm(this.fig, -1).shoulder];
    this.arms.forEach((a, i) => (a.rotation.z = (i === 0 ? 1 : -1) * 0.12));
    this.body.add(this.fig.root);

    // 그림자 대신 바닥 원판 (실시간 그림자는 모바일에서 비쌈)
    const blob = new THREE.Mesh(
      new THREE.CircleGeometry(0.45, 20).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.35, depthWrite: false }),
    );
    blob.name = 'blob';
    blob.position.y = 0.015;

    this.object.add(this.body, blob);
    this.object.position.set(PLAYER.startX, 0, 0);
  }

  /** 바라보는 방향 (라디안). 0 = +x, 양수 = -z 쪽으로 돈 것 */
  get facing(): number {
    return this.heading;
  }

  get position(): THREE.Vector3 {
    return this.object.position;
  }

  update(dt: number, input: MoveVector): void {
    this.velocity
      .copy(FORWARD)
      .multiplyScalar(input.y)
      .addScaledVector(RIGHT, input.x)
      .multiplyScalar(PLAYER.speed);

    const p = this.object.position;
    p.addScaledVector(this.velocity, dt);
    p.x = THREE.MathUtils.clamp(p.x, this.bounds.minX, this.bounds.maxX);
    p.z = THREE.MathUtils.clamp(p.z, -this.bounds.maxAbsZ, this.bounds.maxAbsZ);
    // 노점·테이블: 원 밖으로 밀어내고, 정면으로 부딪히면 길 가운데 쪽으로 비켜 가게 한다
    for (const o of this.obstacles) {
      const dx = p.x - o.x;
      const dz = p.z - o.z;
      const min = o.r + PLAYER.radius;
      const d2 = dx * dx + dz * dz;
      if (d2 >= min * min || d2 < 1e-6) continue;
      const d = Math.sqrt(d2);
      const nx = dx / d;
      const nz = dz / d;
      p.x = o.x + nx * min;
      p.z = o.z + nz * min;
      const v = Math.hypot(this.velocity.x, this.velocity.z);
      if (v > 0.01 && (this.velocity.x * nx + this.velocity.z * nz) / v < -0.5) {
        // 접선 방향 중 길 가운데(z→0)를 향하는 쪽으로 미끄러지기
        let tx = -nz;
        let tz = nx;
        if (tz * -Math.sign(o.z || 1) < 0) {
          tx = -tx;
          tz = -tz;
        }
        p.x += tx * v * dt * 0.9;
        p.z += tz * v * dt * 0.9;
      }
    }

    const speed01 = Math.min(1, Math.hypot(input.x, input.y));
    if (speed01 > 0.05) {
      const target = Math.atan2(-this.velocity.z, this.velocity.x);
      this.heading = dampAngle(this.heading, target, PLAYER.turnSpeed, dt);
      this.walkTime += dt * (6 + 6 * speed01);
    } else {
      this.walkTime = 0;
    }
    this.body.rotation.y = this.heading;
    // 걷기: 다리·팔 흔들기 + 위아래 (애니메이션 들어오기 전 임시)
    const swing = Math.sin(this.walkTime) * 0.55 * speed01;
    this.fig.legL.rotation.x = swing;
    this.fig.legR.rotation.x = -swing;
    this.arms[0].rotation.x = swing * 0.8;
    this.arms[1].rotation.x = -swing * 0.8;
    this.body.position.y = Math.abs(Math.sin(this.walkTime)) * 0.06 * speed01;
  }
}

function dampAngle(current: number, target: number, sharpness: number, dt: number): number {
  let delta = (target - current) % (Math.PI * 2);
  if (delta > Math.PI) delta -= Math.PI * 2;
  if (delta < -Math.PI) delta += Math.PI * 2;
  return current + delta * (1 - Math.exp(-sharpness * dt));
}
