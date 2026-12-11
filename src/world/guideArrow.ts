import * as THREE from 'three';

const COUNT = 3;
const SPACING = 1.4;
const START = 2.6;
/** 목표에 이만큼 가까워지면 화살표 숨김 (바닥 링이 대신 안내) */
const HIDE_DISTANCE = 3.5;

/**
 * 캐릭터 앞 바닥에 깔리는 셰브론 화살표 3개.
 * 다음 목적지 방향을 가리키고, 앞으로 흐르듯 깜빡인다.
 */
export class GuideArrow {
  readonly group = new THREE.Group();
  private readonly arrows: THREE.Mesh<THREE.ShapeGeometry, THREE.MeshBasicMaterial>[] = [];
  private readonly dir = new THREE.Vector3();

  constructor(color = 0xffffff) {
    this.group.name = 'guideArrow';
    const geo = createChevronGeometry();
    for (let i = 0; i < COUNT; i++) {
      const mat = new THREE.MeshBasicMaterial({ color, transparent: true, depthWrite: false });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.renderOrder = 1;
      this.arrows.push(mesh);
      this.group.add(mesh);
    }
  }

  update(time: number, from: THREE.Vector3, target: THREE.Vector3 | null): void {
    if (!target) {
      this.group.visible = false;
      return;
    }
    this.dir.set(target.x - from.x, 0, target.z - from.z);
    const dist = this.dir.length();
    if (dist < HIDE_DISTANCE) {
      this.group.visible = false;
      return;
    }
    this.group.visible = true;
    this.dir.divideScalar(dist);
    const yaw = Math.atan2(-this.dir.z, this.dir.x);

    this.arrows.forEach((a, i) => {
      const d = START + i * SPACING;
      a.position.set(from.x + this.dir.x * d, 0.03, from.z + this.dir.z * d);
      a.rotation.y = yaw;
      // 뒤에서 앞으로 흐르는 물결
      const wave = 0.5 + 0.5 * Math.sin(time * 5 - i * 1.2);
      a.material.opacity = 0.25 + 0.6 * wave;
    });
  }
}

/** +x 방향을 가리키는 납작한 셰브론(>) 모양, XZ 평면에 눕힘 */
function createChevronGeometry(): THREE.ShapeGeometry {
  const s = new THREE.Shape();
  s.moveTo(0.35, 0);
  s.lineTo(-0.15, 0.45);
  s.lineTo(-0.35, 0.45);
  s.lineTo(0.12, 0);
  s.lineTo(-0.35, -0.45);
  s.lineTo(-0.15, -0.45);
  s.closePath();
  const geo = new THREE.ShapeGeometry(s);
  geo.scale(1.4, 1.4, 1);
  geo.rotateX(-Math.PI / 2);
  return geo;
}
