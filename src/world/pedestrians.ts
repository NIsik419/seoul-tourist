import * as THREE from 'three';
import { STREET } from '../config';

/**
 * 오가는 행인 (임시 도형). 몸통·머리 InstancedMesh 두 개, 매 프레임 행렬만 갱신.
 * 길 가운데 줄을 따라 왕복하고 끝에서 반대편으로 돌아온다. 캐릭터와 충돌은 하지 않음.
 */
const COUNT = 16;
const LANES = [-3.1, -1.9, 1.9, 3.1];

/** 다른 지역(경복궁)에서 재사용: 인원수·줄·왕복 구간·옷 색을 바꿀 수 있다 */
export interface PedestrianOptions {
  count?: number;
  lanes?: number[];
  minX?: number;
  maxX?: number;
  outfit?: number[];
}

export interface Pedestrians {
  group: THREE.Group;
  update(dt: number, time: number): void;
}

export function createPedestrians(opts: PedestrianOptions = {}): Pedestrians {
  const COUNT_ = opts.count ?? COUNT;
  const lanes = opts.lanes ?? LANES;
  const minX = opts.minX ?? -(STREET.length / 2 - 2);
  const maxX = opts.maxX ?? STREET.length / 2 - 2;
  const group = new THREE.Group();
  group.name = 'pedestrians';
  const bodyGeo = new THREE.CapsuleGeometry(0.27, 0.65, 3, 8);
  bodyGeo.translate(0, 0.6, 0);
  const headGeo = new THREE.SphereGeometry(0.2, 10, 8);
  headGeo.translate(0, 1.38, 0);
  const bodies = new THREE.InstancedMesh(bodyGeo, new THREE.MeshLambertMaterial(), COUNT_);
  const heads = new THREE.InstancedMesh(headGeo, new THREE.MeshLambertMaterial(), COUNT_);
  const outfit = (opts.outfit ?? [0x264653, 0xe9c46a, 0xf4a261, 0x8ecae6, 0x9d4edd, 0x2a9d8f, 0xffffff, 0x3d405b]).map(
    (c) => new THREE.Color(c),
  );
  const hair = [0x2b2d42, 0x4a3728, 0x1b1d2a, 0xc9a26b].map((c) => new THREE.Color(c));

  let seed = 99;
  const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const people = Array.from({ length: COUNT_ }, (_, i) => {
    bodies.setColorAt(i, outfit[i % outfit.length]);
    heads.setColorAt(i, hair[i % hair.length]);
    return {
      x: minX + rand() * (maxX - minX),
      z: lanes[i % lanes.length] + (rand() - 0.5) * 0.4,
      speed: (0.9 + rand() * 0.6) * (rand() < 0.5 ? 1 : -1),
      phase: rand() * 10,
    };
  });
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const scale = new THREE.Vector3(1, 1, 1);
  const p = new THREE.Vector3();
  const up = new THREE.Vector3(0, 1, 0);

  // 거리 전체를 돌아다니므로 처음 계산한 경계구로 잘리지 않게
  bodies.frustumCulled = false;
  heads.frustumCulled = false;
  group.add(bodies, heads);
  return {
    group,
    update(dt, time) {
      people.forEach((o, i) => {
        o.x += o.speed * dt;
        if (o.x > maxX) o.x = minX;
        if (o.x < minX) o.x = maxX;
        const bob = Math.abs(Math.sin(time * 6 + o.phase)) * 0.05;
        q.setFromAxisAngle(up, Math.sin(time * 6 + o.phase) * 0.06);
        m.compose(p.set(o.x, bob, o.z), q, scale);
        bodies.setMatrixAt(i, m);
        heads.setMatrixAt(i, m);
      });
      bodies.instanceMatrix.needsUpdate = true;
      heads.instanceMatrix.needsUpdate = true;
    },
  };
}
