import * as THREE from 'three';
import { InputManager, type MoveVector } from '../controls/input';
import { JoystickInput } from '../controls/joystick';
import { KeyboardInput } from '../controls/keyboard';
import { CameraRig, type RigConfig } from '../player/cameraRig';
import { Player } from '../player/player';
import { ProductCard } from '../ui/productCard';
import { ShopHud, type MapSpec } from '../ui/shopHud';
import type { Obstacle } from '../world/stalls';
import type { Experience, ExperienceContext } from './experience';
import { TapPicker } from './tapPicker';

/** 가게 안에서 [E] / 탭으로 쓰는 것 (상품, 계산대 …) */
export interface Interactable {
  id: string;
  verb: string;
  detail?: string;
  /** 가까이 왔는지 재는 바닥 지점과 반경 */
  at: THREE.Vector3;
  radius: number;
  /** 프롬프트·뷰파인더가 붙는 3D 점 */
  anchor: THREE.Vector3;
  /** 대상일 때 반짝이는 물체 */
  glow?: THREE.Object3D;
  /** 탭(레이캐스트) 대상 */
  tap: THREE.Object3D[];
  /** 스캔 확대 세기 (기본 1). 벽 전체처럼 큰 대상은 작게 */
  zoom?: number;
  /** false 면 지금은 쓸 수 없다 */
  enabled?: () => boolean;
}

export interface WalkShopOptions {
  title: string;
  subtitle: string;
  canvas: HTMLCanvasElement;
  scene: THREE.Scene;
  bounds: { minX: number; maxX: number; maxAbsZ: number };
  start: THREE.Vector3;
  obstacles: Obstacle[];
  rig: Partial<RigConfig>;
  map: MapSpec;
  /** 스캔 연출 길이 (ms). 기획: 0.5~1초 */
  scanMs?: number;
}

const FOV = 46;
const isTouch = () => window.matchMedia('(pointer: coarse)').matches || navigator.maxTouchPoints > 0;

/**
 * 걸어 다니는 매장 체험 공통 틀: 캐릭터 이동, 쿼터뷰 카메라, 가까운 물건에 [E] 프롬프트+하이라이트,
 * 탭(레이캐스트) 선택, 뷰파인더+레이저 스캔 → 카드. 장면 내용과 카드 내용은 서브클래스가 채운다.
 */
export abstract class WalkShop implements Experience {
  readonly title: string;
  readonly subtitle: string;
  readonly scene: THREE.Scene;
  readonly mix = { shop: 0.45, ambience: 0.06 };
  readonly camera = new THREE.PerspectiveCamera(FOV, 1, 0.1, 60);

  protected readonly player: Player;
  protected readonly rig: CameraRig;
  protected readonly interactables: Interactable[] = [];
  protected hud: ShopHud | null = null;
  protected card: ProductCard | null = null;
  protected locked = false;
  protected ctx: ExperienceContext | null = null;
  /** 위에 연 체험(사진 부스 등)에서 돌아온 경우 위치를 유지 */
  private keepPos = false;
  private readonly picker: TapPicker;
  private input: InputManager | null = null;
  private target: Interactable | null = null;
  private scanTimer = 0;
  private lastPx = -999;
  private lastPy = -999;
  private readonly tmpDir = new THREE.Vector3();
  private readonly tmpAnchor = new THREE.Vector3();
  private readonly move: MoveVector = { x: 0, y: 0 };
  private readonly scanMs: number;
  /** 스캔 확대 연출: 0 = 평소 시점, 1 = 대상으로 다가가 화각 좁힘 */
  private zoom = 0;
  private zoomTarget = 0;
  private readonly zoomAnchor = new THREE.Vector3();
  private baseFov = FOV;
  private zoomScale = 1;
  /** 확대 연출을 입히기 전의 카메라 위치 (추적 카메라가 이 값에서 이어 움직여야 흔들리지 않는다) */
  private readonly cleanPos = new THREE.Vector3();
  private zoomed = false;
  private scanning = false;
  private readonly tmpLook = new THREE.Vector3();

  constructor(protected readonly opts: WalkShopOptions) {
    this.title = opts.title;
    this.subtitle = opts.subtitle;
    this.scene = opts.scene;
    this.scanMs = opts.scanMs ?? 900;
    this.player = new Player(opts.obstacles);
    this.player.bounds = opts.bounds;
    this.rig = new CameraRig(this.camera, opts.rig);
    this.picker = new TapPicker(opts.canvas, this.camera, (hit) => this.onTap(hit));
    this.scene.add(this.player.object);
  }

  /** 서브클래스: 들어올 때마다 (HUD 가 새로 만들어진 뒤) 퀘스트·핫바를 다시 채운다 */
  protected abstract refreshHud(): void;
  /** 서브클래스: [E] 로 물건을 썼을 때 */
  protected abstract onUse(it: Interactable): void;
  /** 서브클래스: 매 프레임 NPC·반짝임 같은 움직임 */
  protected tick(_dt: number, _time: number): void {}

  enter(ctx: ExperienceContext): void {
    this.ctx = ctx;
    const touch = isTouch();
    this.hud = new ShopHud(ctx.content, touch, () => this.useTarget());
    this.card = new ProductCard(ctx.content);
    this.card.onClose(() => this.closeCard());
    this.hud.setMap(this.opts.map);
    this.input = new InputManager([new KeyboardInput(), new JoystickInput(this.hud.root)]);
    this.picker.targets = this.interactables.flatMap((i) => i.tap);
    this.picker.attach();
    window.addEventListener('keydown', this.onKey);
    this.locked = false;
    this.target = null;
    if (!this.keepPos) this.player.object.position.copy(this.opts.start);
    this.keepPos = false;
    if (import.meta.env.DEV) (window as unknown as { __shop: unknown }).__shop = this; // 개발 서버 점검용
    this.rig.update(0, this.player.position, true);
    this.refreshHud();
  }

  leave(): void {
    window.removeEventListener('keydown', this.onKey);
    this.picker.detach();
    window.clearTimeout(this.scanTimer);
    this.scanning = false;
    this.zoom = this.zoomTarget = 0;
    this.camera.fov = this.baseFov;
    this.camera.updateProjectionMatrix();
    this.input?.dispose();
    this.input = null;
    this.card?.hide();
    this.hud = null;
    this.card = null;
    this.setGlow(null);
  }

  update(dt: number, time: number): void {
    const hud = this.hud;
    if (!hud || !this.input) return;
    // 입력은 화면 기준(위 = 카메라가 보는 쪽)으로 돌려서 캐릭터에 준다
    const raw = this.locked ? this.zero() : this.input.read();
    this.camera.getWorldDirection(this.tmpDir);
    const fl = Math.hypot(this.tmpDir.x, this.tmpDir.z) || 1;
    const fx = this.tmpDir.x / fl;
    const fz = this.tmpDir.z / fl;
    // 월드 이동 = 앞(fx,fz)*y + 오른쪽(-fz,fx)*x. Player 는 (x=오른쪽 +z, y=앞 +x) 로 받는다
    const wx = fx * raw.y - fz * raw.x;
    const wz = fz * raw.y + fx * raw.x;
    this.move.x = wz;
    this.move.y = wx;
    this.player.update(dt, this.move);
    // 지난 프레임에 확대로 옮겨 둔 위치를 되돌려 놓고 추적 카메라를 갱신한다 (그러지 않으면 추적이 확대 위치를 따라 되먹임되어 흔들림)
    if (this.zoomed) this.camera.position.copy(this.cleanPos);
    this.rig.update(dt, this.player.position);
    this.cleanPos.copy(this.camera.position);
    this.zoomed = false;
    this.applyZoom(dt);
    this.tick(dt, time);
    hud.setPlayer(this.player.position.x, this.player.position.z, this.player.facing);

    this.updateTarget(time);
  }

  resize(width: number, height: number): void {
    this.camera.aspect = width / height;
    this.baseFov = width < height ? FOV + 14 : FOV;
    this.camera.fov = this.baseFov * (1 - 0.38 * this.zoom);
    this.camera.updateProjectionMatrix();
  }

  /** 다른 체험을 위에 연다 (닫으면 이 매장으로 돌아와 같은 자리에 선다) */
  protected openChild(exp: Experience): void {
    this.keepPos = true;
    this.ctx?.open(exp);
  }

  /** 대상 물건 하나를 레이저 스캔 연출 후 done() 호출. 그동안 이동 잠금 */
  protected scan(it: Interactable, done: () => void): void {
    if (this.locked || !this.card || !this.hud) return;
    this.locked = true;
    this.hud.hidePrompt();
    this.hud.setDim(true);
    this.setGlow(null);
    this.zoomTarget = 1;
    this.zoomAnchor.copy(it.anchor);
    this.zoomScale = it.zoom ?? 1;
    this.scanning = true;
    this.scanTimer = window.setTimeout(() => {
      this.scanning = false;
      done();
    }, this.scanMs);
  }

  /** 스캔하는 물건 쪽으로 다가가며 화각을 좁힌다 (3D 확대 연출). 카드를 닫으면 되돌아간다 */
  private applyZoom(dt: number): void {
    const cam = this.camera;
    this.zoom += (this.zoomTarget - this.zoom) * (1 - Math.exp(-dt * 6));
    if (this.zoomTarget === 0 && this.zoom < 0.003) {
      if (this.zoom !== 0) {
        this.zoom = 0;
        cam.fov = this.baseFov;
        cam.updateProjectionMatrix();
      }
      return;
    }
    const z = this.zoom * this.zoomScale;
    // 물건 쪽으로 직접 다가가 물건을 화면 가운데에 크게 (rig 가 잡은 방향은 그대로 유지)
    const anchor = this.zoomAnchor;
    const dir = this.tmpLook.copy(cam.position).sub(anchor);
    const dist = Math.max(dir.length(), 0.01);
    dir.divideScalar(dist);
    const stand = Math.min(dist, 2.4); // 물건에서 이 거리까지 다가감
    const d = dist + (stand - dist) * z;
    const px = anchor.x + dir.x * d;
    const py = anchor.y + dir.y * d;
    const pz = anchor.z + dir.z * d;
    // 카드가 덮는 쪽을 피해 물건이 위(세로) 또는 왼쪽(가로)에 보이게 시선을 살짝 내림
    const lookY = anchor.y - (cam.aspect < 1 ? 0.28 : 0.04) * d * z;
    cam.position.set(px, py, pz);
    this.zoomed = true;
    cam.lookAt(anchor.x, lookY, anchor.z);
    cam.fov = this.baseFov * (1 - 0.3 * z);
    cam.updateProjectionMatrix();
    // 뷰파인더가 확대된 물건을 따라가게
    if (this.scanning && this.card) {
      cam.updateMatrixWorld();
      cam.matrixWorldInverse.copy(cam.matrixWorld).invert();
      const s = this.picker.toScreen(this.tmpAnchor.copy(this.zoomAnchor));
      this.card.showScanning(s.x, s.y);
    }
  }

  /** 스캔 없이 카드만 열 때 */
  protected lock(): void {
    this.locked = true;
    this.hud?.hidePrompt();
    this.hud?.setDim(true);
    this.setGlow(null);
  }

  private closeCard(): void {
    this.zoomTarget = 0;
    this.card?.hide();
    this.locked = false;
    this.hud?.setDim(false);
  }

  private zero(): MoveVector {
    this.input!.read();
    return { x: 0, y: 0 };
  }

  private nearest(): Interactable | null {
    const p = this.player.position;
    let best: Interactable | null = null;
    let bestD = Infinity;
    for (const it of this.interactables) {
      if (it.enabled && !it.enabled()) continue;
      const d = Math.hypot(it.at.x - p.x, it.at.z - p.z);
      if (d < it.radius && d < bestD) {
        best = it;
        bestD = d;
      }
    }
    return best;
  }

  private updateTarget(time: number): void {
    const hud = this.hud!;
    if (this.locked) return;
    const t = this.nearest();
    if (t !== this.target) {
      this.setGlow(t);
      this.target = t;
      this.lastPx = -999;
      if (!t) hud.hidePrompt();
    }
    if (!t) return;
    hud.showPrompt(t.verb, t.detail);
    const s = this.picker.toScreen(this.tmpAnchor.copy(t.anchor));
    if (Math.abs(s.x - this.lastPx) > 1 || Math.abs(s.y - this.lastPy) > 1) {
      this.lastPx = s.x;
      this.lastPy = s.y;
      hud.movePrompt(s.x, s.y - 14);
    }
    if (t.glow) {
      const m = (t.glow as THREE.Mesh).material as THREE.MeshBasicMaterial;
      m.opacity = 0.22 + 0.16 * Math.sin(time * 5);
    }
  }

  private setGlow(t: Interactable | null): void {
    if (this.target?.glow) this.target.glow.visible = false;
    if (t?.glow) t.glow.visible = true;
  }

  private useTarget(): void {
    if (this.locked || !this.target) return;
    this.onUse(this.target);
  }

  private onTap(hit: THREE.Object3D | null): void {
    if (this.locked || !hit) return;
    const it = this.interactables.find((i) => i.tap.includes(hit));
    if (!it || (it.enabled && !it.enabled())) return;
    if (it === this.target) this.onUse(it);
    else this.hud?.toast('Walk closer to the glowing item');
  }

  private readonly onKey = (e: KeyboardEvent) => {
    if (e.repeat) return;
    if (e.code === 'KeyE' || e.key === 'Enter') {
      if (this.card?.isOpen) return;
      this.useTarget();
    }
  };
}
