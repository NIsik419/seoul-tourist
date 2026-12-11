import type { Spot } from '../world/spots';

/**
 * 3D 위에 얹는 DOM UI: 진행도, 안내 문구, Enter 버튼, 토스트.
 * 모든 문구는 영어.
 */
export class Hud {
  readonly root: HTMLDivElement;
  private readonly hint: HTMLDivElement;
  private readonly progress: HTMLDivElement;
  private readonly enterWrap: HTMLDivElement;
  private readonly enterLabel: HTMLDivElement;
  private readonly enterBtn: HTMLButtonElement;
  private readonly toastEl: HTMLDivElement;
  private toastTimer = 0;
  private current: Spot | null = null;
  private enterHandler: ((spot: Spot) => void) | null = null;

  constructor(parent: HTMLElement) {
    this.root = div('hud');
    this.progress = div('hud-progress');
    this.hint = div('hud-hint');
    this.toastEl = div('hud-toast');

    this.enterWrap = div('hud-enter');
    this.enterLabel = div('hud-enter-label');
    this.enterBtn = document.createElement('button');
    this.enterBtn.type = 'button';
    this.enterBtn.className = 'hud-enter-btn';
    this.enterBtn.textContent = 'Enter';
    this.enterBtn.addEventListener('click', () => {
      if (this.current && this.enterHandler) this.enterHandler(this.current);
    });
    this.enterWrap.append(this.enterLabel, this.enterBtn);

    this.root.append(this.progress, this.hint, this.enterWrap, this.toastEl);
    parent.appendChild(this.root);
  }

  onEnter(handler: (spot: Spot) => void): void {
    this.enterHandler = handler;
  }

  /** 근처 스팟이 바뀔 때만 DOM 을 건드린다 */
  setNearbySpot(spot: Spot | null): void {
    if (spot === this.current) return;
    this.current = spot;
    if (spot) this.enterLabel.textContent = spot.label;
    this.enterWrap.classList.toggle('visible', spot !== null);
  }

  setHint(text: string): void {
    if (this.hint.textContent !== text) this.hint.textContent = text;
  }

  setProgress(done: number, total: number): void {
    this.progress.textContent = `${done} / ${total} spots`;
  }

  toast(text: string, ms = 2200): void {
    this.toastEl.textContent = text;
    this.toastEl.classList.add('visible');
    window.clearTimeout(this.toastTimer);
    this.toastTimer = window.setTimeout(() => this.toastEl.classList.remove('visible'), ms);
  }
}

function div(className: string): HTMLDivElement {
  const d = document.createElement('div');
  d.className = className;
  return d;
}
