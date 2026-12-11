import { EXPERIENCE } from '../config';

/**
 * 체험 화면 공통 틀: 왼쪽 위 Exit 버튼 + 제목/설명, 체험별 UI 칸, 전환 페이드.
 * 문구는 영어.
 */
export class ExperienceFrame {
  readonly content: HTMLDivElement;
  private readonly root: HTMLDivElement;
  private readonly titleEl: HTMLDivElement;
  private readonly subtitleEl: HTMLDivElement;
  private readonly fadeEl: HTMLDivElement;
  private exitHandler: (() => void) | null = null;

  constructor(parent: HTMLElement) {
    this.root = div('xp');
    const bar = div('xp-bar');
    const exit = document.createElement('button');
    exit.type = 'button';
    exit.className = 'xp-exit';
    exit.textContent = '‹ Exit';
    exit.setAttribute('aria-label', 'Back to the street');
    exit.addEventListener('click', () => this.exitHandler?.());
    const text = div('xp-text');
    this.titleEl = div('xp-title');
    this.subtitleEl = div('xp-subtitle');
    text.append(this.titleEl, this.subtitleEl);
    bar.append(exit, text);

    this.content = div('xp-content');
    this.root.append(this.content, bar);

    this.fadeEl = div('xp-fade');
    this.fadeEl.style.transitionDuration = `${EXPERIENCE.fadeMs}ms`;
    parent.append(this.root, this.fadeEl);
  }

  onExit(handler: () => void): void {
    this.exitHandler = handler;
  }

  show(title: string, subtitle: string): void {
    this.titleEl.textContent = title;
    this.setSubtitle(subtitle);
    this.root.classList.add('visible');
  }

  hide(): void {
    this.root.classList.remove('visible');
    this.content.textContent = '';
  }

  setSubtitle(text: string): void {
    if (this.subtitleEl.textContent !== text) this.subtitleEl.textContent = text;
  }

  /** 화면을 어둡게 가렸다가 swap() 실행 후 다시 밝힌다 */
  fadeThrough(swap: () => void): Promise<void> {
    const ms = EXPERIENCE.fadeMs;
    this.fadeEl.classList.add('on');
    return wait(ms)
      .then(() => {
        swap();
        this.fadeEl.classList.remove('on');
        return wait(ms);
      });
  }
}

function wait(ms: number): Promise<void> {
  return new Promise((resolve) => window.setTimeout(resolve, ms));
}

function div(className: string): HTMLDivElement {
  const d = document.createElement('div');
  d.className = className;
  return d;
}
