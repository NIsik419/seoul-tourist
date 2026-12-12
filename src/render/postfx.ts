import * as THREE from 'three';
import { LIGHTING } from '../config';
import { quality } from './quality';

/**
 * 후처리(번짐). 높은 등급 기기에서만 동적으로 불러온다 — 낮은 등급은 이 코드 청크를 내려받지도 않는다.
 * 장면 → HDR(HalfFloat) 렌더 타깃 → Bloom(1 초과 밝기만, 반 해상도) → 출력(톤 매핑 + sRGB).
 * 준비되기 전이거나 끄면 render() 가 false 를 돌려주므로 호출 쪽이 그냥 renderer.render 로 그린다.
 */
interface Composer {
  render(): void;
  setSize(w: number, h: number): void;
  setPixelRatio(r: number): void;
  dispose(): void;
}

export class PostFx {
  private composer: Composer | null = null;
  private bloomSetSize: ((w: number, h: number) => void) | null = null;
  private loading = false;
  private disabled = false;
  private w = 1;
  private h = 1;
  private renderPass: { scene: THREE.Scene; camera: THREE.Camera } | null = null;

  constructor(private readonly renderer: THREE.WebGLRenderer) {}

  /** 지금 번짐 후처리를 쓸 수 있는가 (등급 + 준비 완료) */
  get active(): boolean {
    return !this.disabled && quality.settings.bloom && this.composer !== null;
  }

  /** 등급이 허용하면 청크를 불러와 준비한다 (이미 했으면 무시) */
  prepare(): void {
    if (this.composer || this.loading || this.disabled || !quality.settings.bloom) return;
    this.loading = true;
    void Promise.all([
      import('three/examples/jsm/postprocessing/EffectComposer.js'),
      import('three/examples/jsm/postprocessing/RenderPass.js'),
      import('three/examples/jsm/postprocessing/UnrealBloomPass.js'),
      import('three/examples/jsm/postprocessing/OutputPass.js'),
    ])
      .then(([{ EffectComposer }, { RenderPass }, { UnrealBloomPass }, { OutputPass }]) => {
        const size = this.renderer.getDrawingBufferSize(new THREE.Vector2());
        const rt = new THREE.WebGLRenderTarget(size.x, size.y, { type: THREE.HalfFloatType, samples: 4 });
        const composer = new EffectComposer(this.renderer, rt);
        const pass = new RenderPass(new THREE.Scene(), new THREE.PerspectiveCamera());
        const bloom = new UnrealBloomPass(new THREE.Vector2(this.w / 2, this.h / 2), LIGHTING.bloomStrength, LIGHTING.bloomRadius, LIGHTING.bloomThreshold);
        composer.addPass(pass);
        composer.addPass(bloom);
        composer.addPass(new OutputPass());
        this.renderPass = pass;
        // 번짐은 반 해상도로 (비용 1/4). 부드러운 효과라 차이가 안 보인다
        this.bloomSetSize = (w, h) => bloom.setSize(Math.max(1, w >> 1), Math.max(1, h >> 1));
        this.composer = composer;
        this.resize(this.w, this.h);
      })
      .catch(() => {
        this.disabled = true; // 청크를 못 받으면 그냥 후처리 없이 간다
      })
      .then(() => {
        this.loading = false;
      });
  }

  resize(w: number, h: number): void {
    this.w = w;
    this.h = h;
    if (!this.composer) return;
    this.composer.setPixelRatio(this.renderer.getPixelRatio());
    this.composer.setSize(w, h);
    this.bloomSetSize?.(w * this.renderer.getPixelRatio(), h * this.renderer.getPixelRatio());
  }

  render(scene: THREE.Scene, camera: THREE.Camera): void {
    if (!this.composer || !this.renderPass) return;
    this.renderPass.scene = scene;
    this.renderPass.camera = camera;
    this.composer.render();
  }

  /** 등급이 내려가 후처리가 필요 없어지면 GPU 자원을 반환 */
  release(): void {
    if (this.composer && !quality.settings.bloom) {
      this.composer.dispose();
      this.composer = null;
      this.renderPass = null;
    }
  }
}
