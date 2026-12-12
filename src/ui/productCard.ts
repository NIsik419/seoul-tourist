import { createCta } from './cosmeticsGuide';
import { won, type ShopItem } from '../interiors/oliveData';

/**
 * 매장 하단 카드: 레이저 스캔 뷰파인더 → 제품 카드(영문 설명·성분·원화 가격·팁) 또는 안내 카드.
 * 스타일은 기존 scan-sheet 를 재사용한다. 문구는 영어.
 */
export class ProductCard {
  private readonly finder = el('div', 'scan-finder');
  private readonly sheet = el('div', 'scan-sheet');
  private readonly body = el('div', 'scan-view');
  private closeHandler: (() => void) | null = null;
  private open = false;

  constructor(parent: HTMLElement) {
    this.finder.append(el('div', 'scan-finder-line'), text('div', 'scan-finder-text', 'Scanning…'));
    const close = document.createElement('button');
    close.type = 'button';
    close.className = 'scan-close';
    close.setAttribute('aria-label', 'Close');
    close.textContent = '×';
    close.addEventListener('click', () => this.closeHandler?.());
    this.sheet.append(close, this.body);
    parent.append(this.finder, this.sheet);
  }

  get isOpen(): boolean {
    return this.open;
  }

  onClose(h: () => void): void {
    this.closeHandler = h;
  }

  /** x, y: 뷰파인더 중심 (content 기준 px) */
  showScanning(x: number, y: number): void {
    this.finder.style.left = `${x}px`;
    this.finder.style.top = `${y}px`;
    this.finder.classList.add('visible');
  }

  hideScanning(): void {
    this.finder.classList.remove('visible');
  }

  showItem(item: ShopItem, ctaKind: 'product' | 'receipt' | 'kiosk' = 'product'): void {
    this.hideScanning();
    const b = this.body;
    b.replaceChildren();
    const head = el('div', 'scan-result-head');
    head.append(text('span', 'scan-ok', '✓ Scanned with KOIN'), text('span', 'scan-tag', item.category));
    const label = el('div', 'card-ko');
    label.style.setProperty('--paper', item.paper);
    label.style.setProperty('--ink', item.ink);
    label.append(text('div', 'card-ko-main', item.ko), text('div', 'card-ko-sub', item.koSub));
    const title = el('div', 'card-title');
    title.append(text('h3', 'scan-en', `${item.icon} ${item.en}`), text('div', 'card-price', item.priceLabel ?? won(item.price)));
    const chips = el('div', 'card-chips');
    for (const i of item.ingredients) chips.appendChild(text('span', 'card-chip', i));
    b.append(
      head,
      label,
      title,
      section('What it is', text('p', 'scan-p', item.what)),
      section(item.listTitle ?? 'Key ingredients', chips),
      section('How to use', text('p', 'scan-p', item.how)),
      section('Good to know', text('p', 'scan-p scan-tip', item.tip)),
      createCta(ctaKind),
      this.keepWalking(),
    );
    this.show();
  }

  /** 계산대 등 일반 안내 카드 */
  showInfo(title: string, ko: string, lines: string[], ctaKind: 'product' | 'receipt' | 'kiosk', tag = '✓ Checkout'): void {
    this.hideScanning();
    const b = this.body;
    b.replaceChildren();
    const head = el('div', 'scan-result-head');
    head.append(text('span', 'scan-ok', tag), text('span', 'scan-tag', ko));
    b.append(head, text('h3', 'scan-en', title));
    for (const l of lines) b.appendChild(text('p', 'scan-p card-line', l));
    b.append(createCta(ctaKind), this.keepWalking());
    this.show();
  }

  hide(): void {
    this.open = false;
    this.sheet.classList.remove('visible');
    this.hideScanning();
  }

  private show(): void {
    this.open = true;
    this.sheet.classList.add('visible');
    this.sheet.scrollTop = 0;
  }

  private keepWalking(): HTMLButtonElement {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'btn-secondary';
    btn.textContent = 'Keep exploring';
    btn.addEventListener('click', () => this.closeHandler?.());
    return btn;
  }
}

function section(title: string, node: HTMLElement): HTMLDivElement {
  const d = el('div', 'scan-section');
  d.append(text('div', 'scan-section-title', title), node);
  return d;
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
