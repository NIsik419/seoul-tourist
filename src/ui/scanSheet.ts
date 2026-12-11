import type { Product } from '../interiors/cosmeticsData';

type State = 'hidden' | 'label' | 'scanning' | 'result';

/**
 * 화장품 가게 하단 시트: 한글 라벨 → "Scan with KOIN" → 영어 설명 카드.
 * 스캔 중에는 화면 가운데 뷰파인더 연출.
 */
export class ScanSheet {
  private readonly sheet: HTMLDivElement;
  private readonly finder: HTMLDivElement;
  private readonly labelView: HTMLDivElement;
  private readonly resultView: HTMLDivElement;
  private readonly koEl: HTMLDivElement;
  private readonly koSubEl: HTMLDivElement;
  private readonly scanBtn: HTMLButtonElement;
  private readonly tagEl: HTMLSpanElement;
  private readonly enEl: HTMLHeadingElement;
  private readonly whatEl: HTMLParagraphElement;
  private readonly howEl: HTMLParagraphElement;
  private readonly tipEl: HTMLParagraphElement;
  private readonly ctaSlot: HTMLDivElement;
  private state: State = 'hidden';
  private scanHandler: (() => void) | null = null;
  private closeHandler: (() => void) | null = null;

  constructor(parent: HTMLElement, footnote: string) {
    this.finder = el('div', 'scan-finder');
    this.finder.append(el('div', 'scan-finder-line'), textEl('div', 'scan-finder-text', 'Scanning…'));

    this.sheet = el('div', 'scan-sheet');
    const close = document.createElement('button');
    close.type = 'button';
    close.className = 'scan-close';
    close.setAttribute('aria-label', 'Close');
    close.textContent = '×';
    close.addEventListener('click', () => this.closeHandler?.());

    // 1) 한글 라벨
    this.labelView = el('div', 'scan-view');
    const labelBox = el('div', 'scan-label');
    this.koEl = el('div', 'scan-ko');
    this.koSubEl = el('div', 'scan-ko-sub');
    labelBox.append(this.koEl, this.koSubEl);
    this.scanBtn = document.createElement('button');
    this.scanBtn.type = 'button';
    this.scanBtn.className = 'btn-primary';
    this.scanBtn.textContent = 'Scan with KOIN';
    this.scanBtn.addEventListener('click', () => {
      if (this.state === 'label') this.scanHandler?.();
    });
    this.labelView.append(textEl('p', 'scan-q', "Can't read the label?"), labelBox, this.scanBtn);

    // 2) 영어 결과
    this.resultView = el('div', 'scan-view');
    const head = el('div', 'scan-result-head');
    this.tagEl = textEl('span', 'scan-tag', '');
    head.append(textEl('span', 'scan-ok', '✓ Scanned with KOIN'), this.tagEl);
    this.enEl = textEl('h3', 'scan-en', '');
    this.whatEl = textEl('p', 'scan-p', '');
    this.howEl = textEl('p', 'scan-p', '');
    this.tipEl = textEl('p', 'scan-p scan-tip', '');
    const again = document.createElement('button');
    again.type = 'button';
    again.className = 'btn-secondary';
    again.textContent = 'Scan another product';
    again.addEventListener('click', () => this.closeHandler?.());
    this.ctaSlot = el('div', 'scan-cta-slot');
    this.resultView.append(
      head,
      this.enEl,
      section('What it is', this.whatEl),
      section('How to use', this.howEl),
      section('Good to know', this.tipEl),
      this.ctaSlot,
      textEl('p', 'scan-foot', footnote),
      again,
    );

    this.sheet.append(close, this.labelView, this.resultView);
    parent.append(this.finder, this.sheet);
    this.setState('hidden');
  }

  /** 결과 카드 아래에 붙일 앱 유도 박스 */
  setCta(node: HTMLElement): void {
    this.ctaSlot.replaceChildren(node);
  }

  onScan(handler: () => void): void {
    this.scanHandler = handler;
  }

  onClose(handler: () => void): void {
    this.closeHandler = handler;
  }

  get current(): State {
    return this.state;
  }

  showLabel(p: Product): void {
    this.koEl.textContent = p.ko;
    this.koSubEl.textContent = p.koSub;
    this.koEl.parentElement!.style.setProperty('--ink', p.ink);
    this.koEl.parentElement!.style.setProperty('--paper', p.label);
    this.enEl.textContent = p.en;
    this.tagEl.textContent = p.category;
    this.whatEl.textContent = p.what;
    this.howEl.textContent = p.how;
    this.tipEl.textContent = p.tip;
    this.setState('label');
  }

  /** x, y: 뷰파인더 중심 (content 기준 px) */
  showScanning(x: number, y: number): void {
    this.finder.style.left = `${x}px`;
    this.finder.style.top = `${y}px`;
    this.setState('scanning');
  }

  showResult(): void {
    this.setState('result');
  }

  hide(): void {
    this.setState('hidden');
  }

  private setState(s: State): void {
    this.state = s;
    this.sheet.classList.toggle('visible', s === 'label' || s === 'result');
    this.labelView.hidden = s !== 'label';
    this.resultView.hidden = s !== 'result';
    this.finder.classList.toggle('visible', s === 'scanning');
    if (s === 'result') this.sheet.scrollTop = 0;
  }
}

function section(title: string, body: HTMLElement): HTMLDivElement {
  const d = el('div', 'scan-section');
  d.append(textEl('div', 'scan-section-title', title), body);
  return d;
}

function el<K extends keyof HTMLElementTagNameMap>(tag: K, className: string): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  node.className = className;
  return node;
}

function textEl<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className: string,
  text: string,
): HTMLElementTagNameMap[K] {
  const node = el(tag, className);
  node.textContent = text;
  return node;
}
