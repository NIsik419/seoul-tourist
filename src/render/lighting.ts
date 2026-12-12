import * as THREE from 'three';
import { LIGHTING } from '../config';
import { quality } from './quality';

/**
 * 거리 씬 조명: 하늘/땅 반구광 + 해(그림자) + 반대편 차가운 보조광.
 * 그림자는 해 하나가 만든다. 그림자 카메라는 플레이어 주변 shadowRadius(m) 만 덮고 텍셀 격자에 맞춰 움직여서
 * 맵이 작아도 선명하고, 걸을 때 그림자 가장자리가 일렁이지 않는다.
 */
export class StreetLighting {
  readonly hemi: THREE.HemisphereLight;
  readonly sun: THREE.DirectionalLight;
  readonly fill: THREE.DirectionalLight;
  private readonly offset = new THREE.Vector3(...LIGHTING.sunPos);
  private shadowSize = 0;

  constructor(private readonly scene: THREE.Scene) {
    this.hemi = new THREE.HemisphereLight(LIGHTING.hemiSky, LIGHTING.hemiGround, LIGHTING.hemiIntensity);
    this.sun = new THREE.DirectionalLight(LIGHTING.sun, LIGHTING.sunIntensity);
    this.sun.position.copy(this.offset);
    this.fill = new THREE.DirectionalLight(LIGHTING.fill, LIGHTING.fillIntensity);
    this.fill.position.set(LIGHTING.sunPos[0] * -0.8, 8, -LIGHTING.sunPos[2] * 2);
    scene.add(this.hemi, this.sun, this.sun.target, this.fill);

    const r = LIGHTING.shadowRadius;
    const cam = this.sun.shadow.camera;
    cam.left = -r;
    cam.right = r;
    cam.top = r;
    cam.bottom = -r;
    cam.near = 1;
    cam.far = 90;
    this.sun.shadow.bias = -0.0004;
    this.sun.shadow.normalBias = 0.04;
    // 그림자 영역의 어두움: 반구광이 이미 밝아서 해 빛만 빠지는 곳이 과하게 어둡지 않게 보조광이 받쳐 준다
    this.sun.shadow.intensity = LIGHTING.shadowDarkness;
  }

  /** 등급이 바뀔 때 호출 (시작 때 한 번 + 프레임 저하로 내려갈 때) */
  apply(renderer: THREE.WebGLRenderer): void {
    const s = quality.settings;
    const wasShadow = renderer.shadowMap.enabled;
    const wasFill = this.fill.visible;
    renderer.shadowMap.enabled = s.shadowMap > 0;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    this.sun.castShadow = s.shadowMap > 0;
    if (s.shadowMap > 0 && s.shadowMap !== this.shadowSize) {
      this.shadowSize = s.shadowMap;
      this.sun.shadow.mapSize.set(s.shadowMap, s.shadowMap);
      this.sun.shadow.map?.dispose();
      this.sun.shadow.map = null;
    }
    this.fill.visible = s.fill;
    // 그림자·조명 개수가 바뀌면 셰이더를 다시 만들어야 한다
    if (wasShadow !== renderer.shadowMap.enabled || wasFill !== s.fill) {
      this.scene.traverse((o) => {
        const m = (o as THREE.Mesh).material as THREE.Material | THREE.Material[] | undefined;
        if (Array.isArray(m)) m.forEach((x) => (x.needsUpdate = true));
        else if (m) m.needsUpdate = true;
      });
    }
  }

  /** 매 프레임: 해와 그림자 영역을 플레이어 주변으로 (텍셀 격자에 맞춤) */
  follow(x: number, z: number): void {
    const step = this.shadowSize > 0 ? (LIGHTING.shadowRadius * 2) / this.shadowSize : 1;
    const sx = Math.round(x / step) * step;
    const sz = Math.round(z / step) * step;
    this.sun.target.position.set(sx, 0, sz);
    this.sun.position.set(sx + this.offset.x, this.offset.y, sz + this.offset.z);
    this.sun.target.updateMatrixWorld();
  }
}

/** 그림자를 던지거나 받을 메쉬 표시. 이름이 skip 에 들면 건너뜀(원판 그림자 등) */
export function markShadows(root: THREE.Object3D, opts: { cast?: boolean; receive?: boolean; castOnly?: string[]; skip?: string[] }): void {
  root.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh || opts.skip?.includes(mesh.name)) return;
    if (opts.castOnly) mesh.castShadow = opts.castOnly.includes(mesh.name);
    else if (opts.cast) mesh.castShadow = true;
    if (opts.receive) mesh.receiveShadow = true;
  });
}
