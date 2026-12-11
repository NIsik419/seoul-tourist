import * as THREE from 'three';
import { EXPERIENCE } from '../config';

/**
 * 캔버스 탭(드래그 아님)을 3D 물체 선택으로 바꾼다.
 * 주의: Raycaster 는 visible 을 보지 않는다. 숨긴 물체는 targets 에서 빼야 한다.
 */
export class TapPicker {
  targets: THREE.Object3D[] = [];
  private readonly raycaster = new THREE.Raycaster();
  private readonly ndc = new THREE.Vector2();
  private readonly tmp = new THREE.Vector3();
  private down: { id: number; x: number; y: number } | null = null;

  constructor(
    private readonly canvas: HTMLCanvasElement,
    private readonly camera: THREE.Camera,
    /** x, y: 캔버스 기준 px */
    private readonly onTap: (hit: THREE.Object3D | null, x: number, y: number) => void,
  ) {}

  attach(): void {
    this.canvas.addEventListener('pointerdown', this.onDown);
    this.canvas.addEventListener('pointerup', this.onUp);
    this.canvas.addEventListener('pointercancel', this.onCancel);
  }

  detach(): void {
    this.canvas.removeEventListener('pointerdown', this.onDown);
    this.canvas.removeEventListener('pointerup', this.onUp);
    this.canvas.removeEventListener('pointercancel', this.onCancel);
    this.down = null;
  }

  /** 월드 좌표 → 캔버스 기준 px */
  toScreen(world: THREE.Vector3): { x: number; y: number } {
    const p = this.tmp.copy(world).project(this.camera);
    const r = this.canvas.getBoundingClientRect();
    return { x: (p.x * 0.5 + 0.5) * r.width, y: (-p.y * 0.5 + 0.5) * r.height };
  }

  private readonly onDown = (e: PointerEvent) => {
    if (!e.isPrimary) return;
    this.down = { id: e.pointerId, x: e.clientX, y: e.clientY };
  };

  private readonly onCancel = () => {
    this.down = null;
  };

  private readonly onUp = (e: PointerEvent) => {
    const d = this.down;
    this.down = null;
    if (!d || d.id !== e.pointerId) return;
    if (Math.hypot(e.clientX - d.x, e.clientY - d.y) > EXPERIENCE.tapSlopPx) return;
    const r = this.canvas.getBoundingClientRect();
    const x = e.clientX - r.left;
    const y = e.clientY - r.top;
    this.ndc.set((x / r.width) * 2 - 1, -(y / r.height) * 2 + 1);
    this.raycaster.setFromCamera(this.ndc, this.camera);
    const hit = this.raycaster.intersectObjects(this.targets, false)[0];
    this.onTap(hit ? hit.object : null, x, y);
  };
}
