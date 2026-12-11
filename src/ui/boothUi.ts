import type { CssRect } from '../photo/capture';
import { FRAME_STYLES } from '../photo/strip';
import { POSE_BUTTONS, type PoseId } from '../player/avatar';

/**
 * 사진 부스 촬영 화면: 뷰파인더 틀, 4컷 진행 칸, 포즈 버튼, 프레임 색, 카운트다운, 플래시.
 */
export class BoothUi {
  private readonly frame: HTMLDivElement;
  private readonly slots: HTMLDivElement[] = [];
  private readonly poseBar: HTMLDivElement;
  private readonly poseBtns: HTMLButtonElement[] = [];
  private readonly styleBar: HTMLDivElement;
  private readonly styleBtns = new Map<string, HTMLButtonElement>();
  private readonly countEl: HTMLDivElement;
  private readonly flashEl: HTMLDivElement;
  private readonly root: HTMLDivElement;

  onPose: (id: PoseId) => void = () => undefined;
  onStyle: (id: string) => void = () => undefined;

  constructor(parent: HTMLElement) {
    this.root = el('div', 'booth');
    this.frame = el('div', 'booth-frame');
    this.countEl = el('div', 'booth-count');
    this.frame.append(this.countEl);

    const slotsWrap = el('div', 'booth-slots');
    for (let i = 0; i < 4; i++) {
      const s = el('div', 'booth-slot');
      s.textContent = String(i + 1);
      this.slots.push(s);
      slotsWrap.append(s);
    }
    this.frame.append(slotsWrap);

    this.styleBar = el('div', 'booth-styles');
    this.styleBar.append(text('span', 'booth-styles-label', 'Frame'));
    for (const st of FRAME_STYLES) {
      const b = el('button', 'booth-swatch');
      b.type = 'button';
      b.style.background = st.bg;
      b.setAttribute('aria-label', `${st.label} frame`);
      b.addEventListener('click', () => this.onStyle(st.id));
      this.styleBtns.set(st.id, b);
      this.styleBar.append(b);
    }

    this.poseBar = el('div', 'booth-poses');
    for (const p of POSE_BUTTONS) {
      const b = el('button', 'booth-pose');
      b.type = 'button';
      b.append(text('span', 'booth-pose-emoji', p.emoji), text('span', 'booth-pose-label', p.label));
      b.addEventListener('click', () => this.onPose(p.id));
      this.poseBtns.push(b);
      this.poseBar.append(b);
    }

    this.flashEl = el('div', 'booth-flash');
    this.root.append(this.frame, this.styleBar, this.poseBar, this.flashEl);
    parent.append(this.root);
  }

  setFrameRect(r: CssRect): void {
    const s = this.frame.style;
    s.left = `${r.x}px`;
    s.top = `${r.y}px`;
    s.width = `${r.w}px`;
    s.height = `${r.h}px`;
  }

  setStyle(id: string): void {
    for (const [k, b] of this.styleBtns) b.classList.toggle('on', k === id);
  }

  /** 포즈 버튼·프레임 색 선택 가능 여부 */
  setPicking(picking: boolean, firstShot: boolean): void {
    for (const b of this.poseBtns) b.disabled = !picking;
    this.styleBar.hidden = !firstShot || !picking;
  }

  setCount(n: number | null): void {
    const t = n === null ? '' : String(n);
    if (this.countEl.textContent !== t) {
      this.countEl.textContent = t;
      this.countEl.classList.remove('tick');
      void this.countEl.offsetWidth;
      if (t) this.countEl.classList.add('tick');
    }
  }

  /** 찍은 컷을 진행 칸에 작게 표시 */
  setShot(i: number, shot: HTMLCanvasElement | null): void {
    const s = this.slots[i];
    s.textContent = '';
    s.classList.toggle('done', !!shot);
    if (shot) {
      const img = document.createElement('img');
      img.src = shot.toDataURL('image/jpeg', 0.6);
      img.alt = '';
      s.append(img);
    } else {
      s.textContent = String(i + 1);
    }
  }

  setCurrent(i: number): void {
    this.slots.forEach((s, k) => s.classList.toggle('current', k === i));
  }

  flash(): void {
    this.flashEl.classList.remove('on');
    void this.flashEl.offsetWidth;
    this.flashEl.classList.add('on');
  }

  setVisible(v: boolean): void {
    this.root.hidden = !v;
  }
}

function el<K extends keyof HTMLElementTagNameMap>(tag: K, className: string): HTMLElementTagNameMap[K] {
  const n = document.createElement(tag);
  n.className = className;
  return n;
}

function text<K extends keyof HTMLElementTagNameMap>(tag: K, className: string, t: string): HTMLElementTagNameMap[K] {
  const n = el(tag, className);
  n.textContent = t;
  return n;
}
