import {
  APP_CTA,
  ASK_CARDS,
  ASK_COPY,
  GUIDE_TABS,
  PRODUCT_HINT,
  RECEIPT_ITEMS,
  RECEIPT_META,
  RECEIPT_NOTES,
  STORE_EN,
  STORE_KO,
  receiptTotals,
  type AskCard,
} from '../interiors/cosmeticsCopy';
import { koinAppUrl } from '../links';

export type GuideTab = 'products' | 'receipt' | 'ask';

const SCAN_MS = 1100;
const won = (n: number) => '₩' + n.toLocaleString('en-US');
const num = (n: number) => n.toLocaleString('en-US');

/** KOIN 앱 설치 유도 박스. 링크가 아직 없으면 "곧 공개" 문구로 바뀐다 */
export function createCta(kind: 'product' | 'receipt' | 'ask' | 'kiosk'): HTMLElement {
  const box = el('div', 'cg-cta');
  const line = text('div', 'cg-cta-line', APP_CTA[kind].line);
  const btn = button('cg-cta-btn', APP_CTA[kind].button, () => {
    const url = koinAppUrl();
    if (url) window.open(url, '_blank', 'noopener');
    else line.textContent = APP_CTA.comingSoon;
  });
  box.append(text('div', 'cg-cta-mark', 'KOIN'), line, btn);
  return box;
}

/**
 * 화장품 가게 하단 UI: 탭 3개(제품 / 영수증 / 직원에게 물어볼 말) + 영수증 스캔 시트 + 말 카드 시트.
 * 제품 스캔은 기존 ScanSheet 가 맡는다. 문구는 cosmeticsCopy.ts 한 곳에서만 바꾼다. 문구는 영어(한글은 대상 언어).
 */
export class CosmeticsGuide {
  private readonly dock: HTMLDivElement;
  private readonly tabs = new Map<GuideTab, HTMLButtonElement>();
  private readonly sheet: HTMLDivElement;
  private readonly finder: HTMLDivElement;
  private tab: GuideTab = 'products';
  private timer = 0;
  private changeHandler: ((t: GuideTab) => void) | null = null;

  constructor(parent: HTMLElement) {
    this.finder = el('div', 'scan-finder');
    this.finder.append(el('div', 'scan-finder-line'), text('div', 'scan-finder-text', 'Scanning…'));

    this.dock = el('div', 'cg-dock');
    this.dock.append(text('div', 'cg-hint', PRODUCT_HINT));
    const row = el('div', 'cg-tabs');
    (Object.keys(GUIDE_TABS) as GuideTab[]).forEach((t) => {
      const b = button('cg-tab', GUIDE_TABS[t], () => this.setTab(t));
      this.tabs.set(t, b);
      row.append(b);
    });
    this.dock.append(row);

    this.sheet = el('div', 'scan-sheet cg-sheet');
    parent.append(this.finder, this.dock, this.sheet);
    this.refresh();
  }

  get current(): GuideTab {
    return this.tab;
  }

  onChange(h: (t: GuideTab) => void): void {
    this.changeHandler = h;
  }

  /** 제품 시트가 열려 있는 동안은 탭 줄을 숨긴다 */
  setDockVisible(visible: boolean): void {
    this.dock.classList.toggle('hidden', !visible || this.tab !== 'products');
  }

  dispose(): void {
    window.clearTimeout(this.timer);
  }

  private setTab(t: GuideTab): void {
    window.clearTimeout(this.timer);
    this.tab = t;
    this.changeHandler?.(t);
    this.refresh();
  }

  private refresh(): void {
    this.tabs.forEach((b, t) => b.classList.toggle('on', t === this.tab));
    this.finder.classList.remove('visible');
    this.sheet.classList.remove('visible');
    this.dock.classList.toggle('hidden', this.tab !== 'products');
    this.sheet.textContent = '';
    if (this.tab === 'receipt') this.showReceiptPaper();
    else if (this.tab === 'ask') this.showAskList();
  }

  private open(): void {
    this.sheet.classList.add('visible');
    this.sheet.scrollTop = 0;
  }

  private backBar(label = 'Back'): HTMLElement {
    const bar = el('div', 'cg-back');
    bar.append(button('cg-backbtn', `‹ ${label}`, () => this.setTab('products')));
    return bar;
  }

  // ---------- 영수증 ----------
  private showReceiptPaper(): void {
    const s = this.sheet;
    s.textContent = '';
    const t = receiptTotals();
    const paper = el('div', 'rs-paper');
    paper.append(text('div', 'rs-paper-h', STORE_KO), text('div', 'rs-paper-sub', '영 수 증'));
    paper.append(text('div', 'rs-paper-line rs-dim', RECEIPT_META.date));
    const head = el('div', 'rs-paper-row rs-dim');
    head.append(text('span', '', '상품명'), text('span', '', '수량'), text('span', '', '금액'));
    paper.append(head);
    for (const i of RECEIPT_ITEMS) {
      paper.append(row3(i.ko, String(i.qty), num(i.qty * i.price)));
      if (i.deal) paper.append(row3(`  ${i.deal.ko}`, '', '-' + num(i.deal.off), true));
    }
    paper.append(el('div', 'rs-paper-rule'));
    const total = row3('결제금액', '', num(t.total) + '원');
    total.classList.add('rs-paper-total');
    paper.append(total);
    paper.append(text('div', 'rs-paper-line rs-dim', `부가세 포함 ${num(t.vat)}원 · ${RECEIPT_META.card}`));
    paper.append(text('div', 'rs-paper-line rs-dim', `적립 포인트 ${RECEIPT_META.points}P`));
    s.append(
      this.backBar(),
      text('p', 'scan-q', 'A receipt, all in Korean.'),
      paper,
      button('btn-primary', '📷 Scan the receipt with KOIN', () => this.scanReceipt()),
    );
    this.open();
  }

  private scanReceipt(): void {
    this.sheet.classList.remove('visible');
    this.finder.classList.add('visible');
    this.timer = window.setTimeout(() => this.showReceiptResult(), SCAN_MS);
  }

  private showReceiptResult(): void {
    this.finder.classList.remove('visible');
    const s = this.sheet;
    s.textContent = '';
    const t = receiptTotals();
    const head = el('div', 'scan-result-head');
    head.append(text('span', 'scan-ok', '✓ Scanned with KOIN'), text('span', 'scan-tag', STORE_EN));
    s.append(this.backBar(), head, text('h3', 'scan-en', RECEIPT_NOTES.title));
    const list = el('div', 'rs-bill');
    for (const i of RECEIPT_ITEMS) {
      const r = el('div', 'rs-bill-row');
      const name = el('div', 'rs-bill-name');
      name.append(text('div', 'rs-en', `${i.qty} × ${i.en}`), text('div', 'rs-ko', i.ko));
      r.append(name, text('div', 'rs-bill-amt', won(i.qty * i.price)));
      list.append(r);
    }
    s.append(list);
    if (t.discount > 0) {
      s.append(text('div', 'scan-section-title', RECEIPT_NOTES.deals));
      for (const i of RECEIPT_ITEMS) {
        if (!i.deal) continue;
        const r = el('div', 'rs-bill-row cg-deal');
        r.append(text('div', 'rs-en', i.deal.en), text('div', 'rs-bill-amt', '−' + won(i.deal.off)));
        s.append(r);
      }
    }
    const sum = el('div', 'rs-bill-row rs-bill-total cg-total');
    sum.append(text('div', 'rs-en', 'You paid'), text('div', 'rs-bill-amt', won(t.total)));
    s.append(
      sum,
      text('p', 'scan-p rs-small', `VAT (${won(t.vat)}) is included. ${RECEIPT_META.cardEn}.`),
      text('p', 'scan-p', RECEIPT_NOTES.points(RECEIPT_META.points)),
      text('p', 'scan-p scan-tip', RECEIPT_NOTES.tax(RECEIPT_META.taxFreeMin)),
      createCta('receipt'),
      text('p', 'scan-foot', RECEIPT_NOTES.footnote),
    );
    this.open();
  }

  // ---------- 직원에게 물어볼 말 ----------
  private showAskList(): void {
    const s = this.sheet;
    s.textContent = '';
    s.append(this.backBar(), text('h3', 'scan-en', ASK_COPY.heading), text('p', 'scan-p', ASK_COPY.sub));
    for (const c of ASK_CARDS) {
      const card = button('cg-ask', '', () => this.showBigCard(c));
      card.append(text('div', 'cg-ask-ko', c.ko), text('div', 'cg-ask-roman', c.roman), text('div', 'cg-ask-en', c.en));
      s.append(card);
    }
    s.append(createCta('ask'));
    this.open();
  }

  private showBigCard(c: AskCard): void {
    const s = this.sheet;
    s.textContent = '';
    const big = el('div', 'cg-big');
    big.append(text('div', 'cg-big-ko', c.ko), text('div', 'cg-big-roman', c.roman), text('div', 'cg-big-en', c.en));
    s.append(
      text('div', 'cg-show-tag', ASK_COPY.show),
      big,
      text('p', 'scan-p scan-tip', c.why),
      button('btn-secondary', `‹ ${ASK_COPY.back}`, () => this.showAskList()),
    );
    this.open();
  }
}

function row3(a: string, b: string, c: string, dim = false): HTMLElement {
  const r = el('div', 'rs-paper-row' + (dim ? ' rs-dim' : ''));
  r.append(text('span', '', a), text('span', '', b), text('span', '', c));
  return r;
}

function el<K extends keyof HTMLElementTagNameMap>(tag: K, className: string): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  node.className = className;
  return node;
}

function text<K extends keyof HTMLElementTagNameMap>(tag: K, className: string, s: string): HTMLElementTagNameMap[K] {
  const node = el(tag, className);
  node.textContent = s;
  return node;
}

function button(className: string, label: string, onClick: () => void): HTMLButtonElement {
  const b = document.createElement('button');
  b.type = 'button';
  b.className = className;
  b.textContent = label;
  b.addEventListener('click', onClick);
  return b;
}
