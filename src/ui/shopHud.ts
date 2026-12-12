import { createHotbar, type HotbarItem } from './hotbar';

export interface MapRect {
  x0: number;
  x1: number;
  z0: number;
  z1: number;
  color: string;
}

export interface MapSpec {
  x0: number;
  x1: number;
  z0: number;
  z1: number;
  rects: MapRect[];
  name: string;
  ko: string;
}

const MAP_W = 150;

/** 걷는 매장 안의 HUD: 좌상단 미니맵+이름, 우상단 퀘스트, 하단 핫바, [E] 프롬프트, 토스트. 문구는 영어 */
export class ShopHud {
  readonly root = el('div', 'hud shop-hud');
  private readonly questTitle = el('div', 'hud-quest-title');
  private readonly questText = el('div', 'hud-quest-text');
  private readonly quest = el('div', 'hud-quest');
  private readonly hotbar = createHotbar();
  private readonly prompt = el('button', 'shop-prompt');
  private readonly toastEl = el('div', 'hud-toast');
  private readonly me = el('div', 'shop-map-me');
  private mapBox: HTMLDivElement | null = null;
  private spec: MapSpec | null = null;
  private mapH = 100;
  private toastTimer = 0;
  private promptKey = '';
  private px = -999;
  private py = -999;

  constructor(parent: HTMLElement, isTouch: boolean, onPrompt: () => void) {
    this.quest.append(this.questTitle, this.questText);
    this.prompt.type = 'button';
    this.prompt.addEventListener('click', onPrompt);
    this.prompt.dataset.touch = isTouch ? '1' : '0';
    this.root.append(this.quest, this.hotbar.el, this.toastEl, this.prompt);
    parent.appendChild(this.root);
  }

  setQuest(title: string, text: string, done: boolean): void {
    this.questTitle.textContent = title;
    this.questText.textContent = text;
    this.quest.classList.toggle('done', done);
  }

  setHotbar(items: HotbarItem[]): void {
    this.hotbar.set(items);
  }

  /** 미니맵을 한 번 그린다 (매장 평면 + 구역 색) */
  setMap(spec: MapSpec): void {
    this.spec = spec;
    this.mapH = Math.round((MAP_W * (spec.z1 - spec.z0)) / (spec.x1 - spec.x0));
    const box = el('div', 'shop-map');
    const c = document.createElement('canvas');
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    c.width = MAP_W * dpr;
    c.height = this.mapH * dpr;
    c.style.width = `${MAP_W}px`;
    c.style.height = `${this.mapH}px`;
    const g = c.getContext('2d')!;
    g.scale(dpr, dpr);
    g.fillStyle = 'rgba(255,255,255,0.9)';
    g.fillRect(0, 0, MAP_W, this.mapH);
    for (const r of spec.rects) {
      g.fillStyle = r.color;
      const [ax, ay] = this.toMap(r.x0, r.z0);
      const [bx, by] = this.toMap(r.x1, r.z1);
      g.fillRect(ax, ay, bx - ax, by - ay);
    }
    const wrap = el('div', 'shop-map-canvas');
    wrap.append(c, this.me);
    const name = el('div', 'minimap-name');
    const b = document.createElement('b');
    b.textContent = spec.name;
    const sp = document.createElement('span');
    sp.textContent = spec.ko;
    name.append(b, sp);
    box.append(wrap, name);
    this.mapBox?.remove();
    this.mapBox = box;
    this.root.appendChild(box);
  }

  private toMap(x: number, z: number): [number, number] {
    const s = this.spec!;
    return [((x - s.x0) / (s.x1 - s.x0)) * MAP_W, ((z - s.z0) / (s.z1 - s.z0)) * this.mapH];
  }

  /** 0.3m 이상 움직였을 때만 DOM 갱신 */
  setPlayer(x: number, z: number, facing: number): void {
    if (!this.spec) return;
    const [mx, my] = this.toMap(x, z);
    if (Math.abs(mx - this.px) < 0.5 && Math.abs(my - this.py) < 0.5) return;
    this.px = mx;
    this.py = my;
    this.me.style.transform = `translate(${mx}px, ${my}px) rotate(${-facing}rad)`;
  }

  /** 프롬프트: 글자가 바뀔 때만 DOM 을 건드린다 */
  showPrompt(verb: string, detail: string | undefined): void {
    const key = verb + '|' + (detail ?? '');
    if (key !== this.promptKey) {
      this.promptKey = key;
      this.prompt.replaceChildren();
      const k = el('span', 'shop-prompt-key');
      k.textContent = this.prompt.dataset.touch === '1' ? '👆' : 'E';
      const t = el('span', 'shop-prompt-text');
      t.textContent = detail ? `${verb} ${detail}` : verb;
      this.prompt.append(k, t);
    }
    this.prompt.classList.add('visible');
  }

  movePrompt(x: number, y: number): void {
    this.prompt.style.transform = `translate(${Math.round(x)}px, ${Math.round(y)}px) translate(-50%, -100%)`;
  }

  hidePrompt(): void {
    this.promptKey = '';
    this.prompt.classList.remove('visible');
  }

  toast(text: string, ms = 2200): void {
    this.toastEl.textContent = text;
    this.toastEl.classList.add('visible');
    window.clearTimeout(this.toastTimer);
    this.toastTimer = window.setTimeout(() => this.toastEl.classList.remove('visible'), ms);
  }

  /** 카드가 열려 있을 때처럼 조작 UI 를 숨김 */
  setDim(dim: boolean): void {
    this.root.classList.toggle('dim', dim);
  }
}

function el<K extends keyof HTMLElementTagNameMap>(tag: K, className: string): HTMLElementTagNameMap[K] {
  const n = document.createElement(tag);
  n.className = className;
  return n;
}
