import * as THREE from 'three';
import { CAMERA } from '../../config';
import { koinAppUrl } from '../../links';
import type { Experience, ExperienceContext } from '../../interiors/experience';
import { GBG_CTA, GBG_POINTS, type AskItem, type PointCopy, type QuizItem, type ScanItem, type Section } from './gbgCopy';

const SCAN_MS = 1000;

/** 지점마다 카메라 위치·바라볼 곳 */
const VIEWS: Record<string, { cam: [number, number, number]; look: [number, number, number] }> = {
  gate: { cam: [-66, 5, 4], look: [-30, 4, 0] },
  ticket: { cam: [-58, 4, -2], look: [-44, 3, -13] },
  hall: { cam: [-6, 6, -8], look: [11, 5, 18] },
  pavilion: { cam: [16, 6, 0], look: [40, 4, -12] },
  alley: { cam: [48, 4.8, 0], look: [66, 3, 12] },
};

/**
 * 경복궁 지점 체험: 지역 장면 그대로, 카메라만 건물 쪽으로. 하단에 탭 + 카드 시트.
 * 스캔·물어볼 말은 KOIN 데모(영어). 문구는 gbgCopy.ts 한곳에서만 바꾼다.
 */
export class GbgPoint implements Experience {
  readonly title: string;
  readonly subtitle: string;
  readonly camera = new THREE.PerspectiveCamera(CAMERA.fov, 1, 0.1, 140);
  readonly mix = { ambience: 0.35 };
  private readonly copy: PointCopy;
  private readonly view: { cam: THREE.Vector3; look: THREE.Vector3 };
  private sheet!: HTMLDivElement;
  private finder!: HTMLDivElement;
  private cur = 0;
  private body!: HTMLDivElement;
  private timer = 0;
  private t = 0;
  private baseFov: number = CAMERA.fov;
  /** 들어온 순간부터 스캔 확대 연출 (넓은 화각·먼 위치 → 지점으로 다가옴) */
  private introAt = -1;
  private zoomGoal = 0;
  private zoomK = 0;
  private readonly away = new THREE.Vector3();

  constructor(
    readonly scene: THREE.Scene,
    id: string,
  ) {
    this.copy = GBG_POINTS[id];
    this.title = this.copy.title;
    this.subtitle = this.copy.subtitle;
    const v = VIEWS[id];
    this.view = { cam: new THREE.Vector3(...v.cam), look: new THREE.Vector3(...v.look) };
    this.camera.position.copy(this.view.cam);
    this.camera.lookAt(this.view.look);
  }

  enter(ctx: ExperienceContext): void {
    this.finder = el('div', 'scan-finder');
    this.finder.append(el('div', 'scan-finder-line'), text('div', 'scan-finder-text', 'Scanning…'));
    this.sheet = el('div', 'scan-sheet cg-sheet');
    ctx.content.append(this.finder, this.sheet);
    // 지점에 들어오면 뷰파인더 스캔 + 확대 연출 후 카드가 열린다
    this.introAt = -1;
    this.zoomGoal = 0;
    this.zoomK = 0;
    this.finder.classList.add('visible');
    window.clearTimeout(this.timer);
    this.timer = window.setTimeout(() => {
      this.finder.classList.remove('visible');
      this.setTab(0);
    }, SCAN_MS);
  }

  leave(): void {
    window.clearTimeout(this.timer);
  }

  update(dt: number, time: number): void {
    this.t = time;
    if (this.introAt < 0) this.introAt = time;
    const p = Math.min(1, (time - this.introAt) / (SCAN_MS / 1000));
    const ease = 1 - Math.pow(1 - p, 3);
    this.zoomK += (this.zoomGoal - this.zoomK) * (1 - Math.exp(-dt * 6));
    // 먼 곳(뒤로 14m)에서 다가오며 화각이 좁아진다. 항목을 스캔하면 한 번 더 확대
    this.away.copy(this.view.cam).sub(this.view.look).setY(0).normalize().multiplyScalar(14 * (1 - ease));
    this.camera.position.set(this.view.cam.x + Math.sin(this.t * 0.4) * 0.5, this.view.cam.y, this.view.cam.z).add(this.away);
    this.camera.lookAt(this.view.look);
    const fov = this.baseFov * (1 + 0.5 * (1 - ease)) * (1 - 0.22 * this.zoomK);
    if (Math.abs(fov - this.camera.fov) > 0.01) {
      this.camera.fov = fov;
      this.camera.updateProjectionMatrix();
    }
  }

  resize(w: number, h: number): void {
    this.camera.aspect = w / h;
    // 가로가 좁은 화면은 시야를 넓혀 건물이 보이게
    this.baseFov = w < h ? CAMERA.fov + 18 : CAMERA.fov;
    this.camera.fov = this.baseFov;
    // 하단(세로)·오른쪽(가로) 카드에 가리지 않게 그림을 위/왼쪽으로 밀어 올린다
    if (w < h) this.camera.setViewOffset(w, h, 0, h * 0.24, w, h);
    else this.camera.setViewOffset(w, h, w * 0.18, 0, w, h);
    this.camera.updateProjectionMatrix();
  }

  // ---------------- UI ----------------

  private setTab(i: number): void {
    window.clearTimeout(this.timer);
    this.finder.classList.remove('visible');
    this.cur = i;
    this.show(this.copy.tabs[i].section);
  }

  private open(): void {
    this.sheet.classList.add('visible');
    this.sheet.scrollTop = 0;
  }

  private show(sec: Section): void {
    this.zoomGoal = 0;
    this.sheet.textContent = '';
    this.sheet.classList.remove('visible');
    if (this.copy.tabs.length > 1) {
      const row = el('div', 'cg-tabs gbg-tabs');
      this.copy.tabs.forEach((tab, k) => {
        const b = button('cg-tab' + (k === this.cur ? ' on' : ''), tab.label, () => this.setTab(k));
        row.append(b);
      });
      this.sheet.append(row);
    }
    this.body = el('div', 'gbg-body');
    this.sheet.append(this.body);
    if (sec.kind === 'info') {
      this.body.append(text('h3', 'scan-en', sec.title));
      for (const l of sec.lines) this.body.append(text('p', 'scan-p', l));
      if (sec.note) this.body.append(text('p', 'scan-foot', sec.note));
    } else if (sec.kind === 'scan') this.showScanList(sec);
    else if (sec.kind === 'ask') this.showAskList(sec);
    else this.showQuiz(sec);
    this.body.append(this.cta());
    this.open();
  }

  private cta(): HTMLElement {
    const box = el('div', 'cg-cta');
    const line = text('div', 'cg-cta-line', GBG_CTA.line);
    const btn = button('cg-cta-btn', GBG_CTA.button, () => {
      const url = koinAppUrl();
      if (url) window.open(url, '_blank', 'noopener');
      else line.textContent = GBG_CTA.comingSoon;
    });
    box.append(text('div', 'cg-cta-mark', 'KOIN'), line, btn);
    return box;
  }

  // 스캔
  private showScanList(sec: Extract<Section, { kind: 'scan' }>): void {
    this.body.append(text('h3', 'scan-en', sec.heading), text('p', 'scan-p', 'Tap what you want to understand.'));
    for (const it of sec.items) {
      const card = button('cg-ask', '', () => this.scan(sec, it));
      card.append(text('div', 'cg-ask-ko', it.label), text('div', 'cg-ask-en', it.caption));
      this.body.append(card);
    }
  }

  private scan(sec: Extract<Section, { kind: 'scan' }>, it: ScanItem): void {
    this.zoomGoal = 1;
    this.sheet.classList.remove('visible');
    this.finder.classList.add('visible');
    this.timer = window.setTimeout(() => {
      this.finder.classList.remove('visible');
      this.body.textContent = '';
      const head = el('div', 'scan-result-head');
      head.append(text('span', 'scan-ok', '✓ Scanned with KOIN'));
      this.body.append(head, text('h3', 'scan-en', it.title));
      for (const l of it.lines) this.body.append(text('p', 'scan-p', l));
      this.body.append(button('btn-secondary', '‹ Back', () => this.show(sec)), this.cta());
      this.open();
    }, SCAN_MS);
  }

  // 물어볼 말
  private showAskList(sec: Extract<Section, { kind: 'ask' }>): void {
    this.body.append(text('h3', 'scan-en', sec.heading), text('p', 'scan-p', sec.sub));
    for (const c of sec.items) {
      const card = button('cg-ask', '', () => this.showBig(sec, c));
      card.append(text('div', 'cg-ask-ko', c.ko), text('div', 'cg-ask-roman', c.roman), text('div', 'cg-ask-en', c.en));
      this.body.append(card);
    }
  }

  private showBig(sec: Extract<Section, { kind: 'ask' }>, c: AskItem): void {
    this.body.textContent = '';
    const big = el('div', 'cg-big');
    big.append(text('div', 'cg-big-ko', c.ko), text('div', 'cg-big-roman', c.roman), text('div', 'cg-big-en', c.en));
    this.body.append(
      text('div', 'cg-show-tag', 'Show to staff'),
      big,
      text('p', 'scan-p scan-tip', c.why),
      button('btn-secondary', '‹ Back', () => this.show(sec)),
    );
    this.open();
  }

  // 한복 체크
  private showQuiz(sec: Extract<Section, { kind: 'quiz' }>): void {
    let idx = 0;
    let score = 0;
    const render = () => {
      this.body.textContent = '';
      if (idx >= sec.items.length) {
        const free = score >= 4;
        this.body.append(
          text('h3', 'scan-en', `${score} / ${sec.items.length} correct`),
          text('p', 'scan-p', free ? 'Great eye! You know which hanbok outfits get free entry.' : 'Remember: a jeogori top plus a hanbok skirt or pants.'),
          button('btn-secondary', 'Play again', () => {
            idx = 0;
            score = 0;
            render();
          }),
          this.cta(),
        );
        this.open();
        return;
      }
      const q: QuizItem = sec.items[idx];
      this.body.append(
        text('div', 'cg-show-tag', `${idx + 1} / ${sec.items.length}`),
        text('p', 'scan-q', sec.sub),
        text('h3', 'scan-en', q.text),
      );
      const answer = (yes: boolean) => {
        const right = yes === q.ok;
        if (right) score++;
        this.body.textContent = '';
        this.body.append(
          text('h3', 'scan-en', right ? '✓ Correct' : '✗ Not quite'),
          text('p', 'scan-p', `${q.ok ? 'Accepted.' : 'Not accepted.'} ${q.why}`),
          button('btn-primary', idx + 1 >= sec.items.length ? 'See result' : 'Next', () => {
            idx++;
            render();
          }),
        );
      };
      this.body.append(button('btn-primary', 'Free entry ✓', () => answer(true)), el('div', 'cg-gap'), button('btn-secondary', 'Not accepted ✗', () => answer(false)));
      this.open();
    };
    render();
  }
}

function el<K extends keyof HTMLElementTagNameMap>(tag: K, className: string): HTMLElementTagNameMap[K] {
  const n = document.createElement(tag);
  n.className = className;
  return n;
}
function text<K extends keyof HTMLElementTagNameMap>(tag: K, className: string, s: string): HTMLElementTagNameMap[K] {
  const n = el(tag, className);
  n.textContent = s;
  return n;
}
function button(className: string, label: string, onClick: () => void): HTMLButtonElement {
  const b = document.createElement('button');
  b.type = 'button';
  b.className = className;
  b.textContent = label;
  b.addEventListener('click', onClick);
  return b;
}
