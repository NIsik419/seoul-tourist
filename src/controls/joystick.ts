import type { InputSource, MoveVector } from './input';

const RADIUS = 56; // px, 손잡이가 움직이는 최대 거리
const DEAD_ZONE = 0.12;

/**
 * 모바일: 화면 왼쪽 절반 아무 곳이나 누르면 그 자리에 생기는 플로팅 조이스틱.
 * 마우스 입력은 무시한다 (PC 는 키보드).
 */
export class JoystickInput implements InputSource {
  private readonly zone: HTMLDivElement;
  private readonly base: HTMLDivElement;
  private readonly knob: HTMLDivElement;
  private pointerId: number | null = null;
  private originX = 0;
  private originY = 0;
  private vx = 0;
  private vy = 0;

  constructor(parent: HTMLElement) {
    this.zone = el('div', 'joystick-zone');
    this.base = el('div', 'joystick-base');
    this.knob = el('div', 'joystick-knob');
    this.base.appendChild(this.knob);
    this.zone.appendChild(this.base);
    parent.appendChild(this.zone);

    this.zone.addEventListener('pointerdown', this.onDown);
    this.zone.addEventListener('pointermove', this.onMove);
    this.zone.addEventListener('pointerup', this.onUp);
    this.zone.addEventListener('pointercancel', this.onUp);
    this.zone.addEventListener('lostpointercapture', this.onUp);
    // iOS 인앱 브라우저의 길게 누르기 메뉴·스크롤 차단
    this.zone.addEventListener('contextmenu', (e) => e.preventDefault());
  }

  private readonly onDown = (e: PointerEvent) => {
    if (e.pointerType === 'mouse' || this.pointerId !== null) return;
    e.preventDefault();
    this.pointerId = e.pointerId;
    this.zone.setPointerCapture(e.pointerId);
    const rect = this.zone.getBoundingClientRect();
    this.originX = e.clientX;
    this.originY = e.clientY;
    this.base.style.transform = `translate(${e.clientX - rect.left}px, ${e.clientY - rect.top}px)`;
    this.base.classList.add('active');
    this.setKnob(0, 0);
  };

  private readonly onMove = (e: PointerEvent) => {
    if (e.pointerId !== this.pointerId) return;
    e.preventDefault();
    let dx = e.clientX - this.originX;
    let dy = e.clientY - this.originY;
    const len = Math.hypot(dx, dy);
    if (len > RADIUS) {
      dx = (dx / len) * RADIUS;
      dy = (dy / len) * RADIUS;
    }
    this.setKnob(dx, dy);
    const nx = dx / RADIUS;
    const ny = -dy / RADIUS; // 화면 위 = 앞
    const mag = Math.hypot(nx, ny);
    if (mag < DEAD_ZONE) {
      this.vx = 0;
      this.vy = 0;
    } else {
      // 데드존 이후를 0..1 로 다시 매핑
      const scale = (mag - DEAD_ZONE) / (1 - DEAD_ZONE) / mag;
      this.vx = nx * scale;
      this.vy = ny * scale;
    }
  };

  private readonly onUp = (e: PointerEvent) => {
    if (e.pointerId !== this.pointerId) return;
    this.reset();
  };

  private setKnob(dx: number, dy: number) {
    this.knob.style.transform = `translate(${dx}px, ${dy}px)`;
  }

  accumulate(out: MoveVector): void {
    out.x += this.vx;
    out.y += this.vy;
  }

  reset(): void {
    if (this.pointerId !== null && this.zone.hasPointerCapture(this.pointerId)) {
      this.zone.releasePointerCapture(this.pointerId);
    }
    this.pointerId = null;
    this.vx = 0;
    this.vy = 0;
    this.base.classList.remove('active');
    this.setKnob(0, 0);
  }

  dispose(): void {
    this.zone.remove();
  }
}

function el(tag: 'div', className: string): HTMLDivElement {
  const node = document.createElement(tag);
  node.className = className;
  return node;
}
