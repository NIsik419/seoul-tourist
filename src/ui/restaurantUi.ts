import {
  DEMO_FOOTNOTE,
  MENU,
  MENU_TITLE_EN,
  MENU_TITLE_KO,
  makeReceipt,
  won,
  type MenuItem,
  type MenuKind,
  type Receipt,
} from '../interiors/restaurantData';

export type RestaurantStep = 'intro' | 'scanMenu' | 'menu' | 'ordered' | 'bill' | 'scanBill' | 'result';

const SCAN_MS = 1100;

const GROUPS: { kind: MenuKind[]; title: string }[] = [
  { kind: ['grill'], title: 'Grill (cooked at your table)' },
  { kind: ['stew', 'side'], title: 'Stews & sides' },
  { kind: ['drink'], title: 'Drinks' },
];

/**
 * 고깃집 체험 화면 UI (문구 영어): 한글 메뉴판 스캔 → 영어 메뉴 + 주문 → 한글 영수증 → 스캔 → 영어 내역.
 * 실제 카메라·인식 없음, KOIN 기능 소개용 데모. 단계가 바뀔 때만 DOM 을 다시 그린다.
 */
export class RestaurantUi {
  private readonly finder: HTMLDivElement;
  private readonly sheet: HTMLDivElement;
  private step: RestaurantStep = 'intro';
  private readonly order: Record<string, number> = {};
  private receipt: Receipt | null = null;
  private people = 2;
  private timer = 0;
  private stepHandler: ((s: RestaurantStep) => void) | null = null;
  private doneHandler: (() => void) | null = null;
  private orderHandler: (() => void) | null = null;
  private summaryEl: HTMLElement | null = null;
  private placeBtn: HTMLButtonElement | null = null;

  constructor(parent: HTMLElement) {
    this.finder = el('div', 'scan-finder');
    this.finder.append(el('div', 'scan-finder-line'), text('div', 'scan-finder-text', 'Scanning…'));
    this.sheet = el('div', 'scan-sheet visible rs-sheet');
    parent.append(this.finder, this.sheet);
    this.render();
  }

  onStep(h: (s: RestaurantStep) => void): void {
    this.stepHandler = h;
  }

  onDone(h: () => void): void {
    this.doneHandler = h;
  }

  onOrder(h: () => void): void {
    this.orderHandler = h;
  }

  get current(): RestaurantStep {
    return this.step;
  }

  /** 3D 쪽에서 벽 메뉴판을 탭했을 때도 같은 동작 */
  requestMenuScan(): void {
    if (this.step === 'intro') this.scan('scanMenu', 'menu');
  }

  dispose(): void {
    window.clearTimeout(this.timer);
    this.finder.remove();
    this.sheet.remove();
  }

  private go(step: RestaurantStep): void {
    this.step = step;
    this.render();
    this.stepHandler?.(step);
  }

  private scan(during: 'scanMenu' | 'scanBill', after: RestaurantStep): void {
    this.go(during);
    this.timer = window.setTimeout(() => this.go(after), SCAN_MS);
  }

  private render(): void {
    const s = this.step;
    const scanning = s === 'scanMenu' || s === 'scanBill';
    this.finder.classList.toggle('visible', scanning);
    this.sheet.classList.toggle('visible', !scanning);
    this.sheet.textContent = '';
    this.summaryEl = null;
    this.placeBtn = null;
    if (s === 'intro') this.renderIntro();
    else if (s === 'menu') this.renderMenu();
    else if (s === 'ordered') this.renderOrdered();
    else if (s === 'bill') this.renderBill();
    else if (s === 'result') this.renderResult();
    this.sheet.scrollTop = 0;
  }

  // ---------- 1) 인트로 ----------
  private renderIntro(): void {
    const demoWall = el('div', 'rs-hint');
    demoWall.textContent = 'The menu on the wall is all in Korean. Tap it, or press the button.';
    this.sheet.append(
      text('p', 'scan-q', "Can't read the menu?"),
      demoWall,
      button('btn-primary', '📷 Scan the menu with KOIN', () => this.scan('scanMenu', 'menu')),
    );
  }

  // ---------- 2) 영어 메뉴 + 주문 ----------
  private renderMenu(): void {
    const head = el('div', 'scan-result-head');
    head.append(text('span', 'scan-ok', '✓ Scanned with KOIN'), text('span', 'scan-tag', 'Menu'));
    this.sheet.append(head, text('h3', 'scan-en', `${MENU_TITLE_EN}`), text('div', 'rs-ko-title', `${MENU_TITLE_KO} · tap + to order`));
    for (const g of GROUPS) {
      const items = MENU.filter((m) => g.kind.includes(m.kind));
      this.sheet.append(text('div', 'scan-section-title rs-group', g.title));
      for (const it of items) this.sheet.append(this.menuRow(it));
    }
    this.summaryEl = el('div', 'rs-summary');
    this.placeBtn = button('btn-primary', 'Place order', () => {
      this.orderHandler?.();
      this.go('ordered');
    });
    this.sheet.append(this.summaryEl, this.placeBtn, text('p', 'scan-foot', DEMO_FOOTNOTE));
    this.updateSummary();
  }

  private menuRow(it: MenuItem): HTMLElement {
    const row = el('div', 'rs-row');
    const main = el('div', 'rs-main');
    const chips = el('div', 'rs-chips');
    for (const t of it.tags) chips.append(text('span', 'rs-chip', t));
    main.append(
      text('div', 'rs-en', it.en),
      text('div', 'rs-ko', it.ko),
      text('div', 'rs-what', it.what),
      text('div', 'rs-note', it.note),
      chips,
    );
    const side = el('div', 'rs-side');
    const qty = text('span', 'rs-qty', String(this.order[it.id] ?? 0));
    const set = (n: number) => {
      this.order[it.id] = Math.max(0, Math.min(9, n));
      qty.textContent = String(this.order[it.id]);
      row.classList.toggle('on', this.order[it.id] > 0);
      this.updateSummary();
    };
    const minus = button('rs-step', '−', () => set((this.order[it.id] ?? 0) - 1));
    const plus = button('rs-step rs-plus', '+', () => set((this.order[it.id] ?? 0) + 1));
    minus.setAttribute('aria-label', `Remove one ${it.en}`);
    plus.setAttribute('aria-label', `Add one ${it.en}`);
    const stepper = el('div', 'rs-stepper');
    stepper.append(minus, qty, plus);
    side.append(text('div', 'rs-price', won(it.price)), stepper);
    row.append(main, side);
    row.classList.toggle('on', (this.order[it.id] ?? 0) > 0);
    return row;
  }

  private updateSummary(): void {
    let n = 0;
    let sum = 0;
    for (const it of MENU) {
      const q = this.order[it.id] ?? 0;
      n += q;
      sum += q * it.price;
    }
    if (this.summaryEl) {
      this.summaryEl.textContent = n === 0 ? 'Tap + to build your order (or skip and see the bill).' : `Your order: ${n} item${n > 1 ? 's' : ''} · ${won(sum)}`;
    }
    if (this.placeBtn) this.placeBtn.textContent = n === 0 ? 'Skip ordering, ask for the bill' : 'Place order';
  }

  // ---------- 3) 주문 완료 ----------
  private renderOrdered(): void {
    const has = Object.values(this.order).some((q) => q > 0);
    this.sheet.append(
      text('h3', 'scan-en', has ? 'Order sent! 🔥' : 'Enjoy your meal 🔥'),
      text('p', 'scan-p', 'Food is on the table. Staff will grill the meat for you, and side dishes are refillable for free.'),
      text('p', 'scan-p scan-tip', 'When you are done, ask for the bill: say "Gyesan-hae juseyo" (계산해 주세요), or just raise a hand.'),
      button('btn-primary', '🧾 Ask for the bill', () => {
        this.receipt = makeReceipt(this.order);
        this.go('bill');
      }),
    );
  }

  // ---------- 4) 한글 영수증 ----------
  private renderBill(): void {
    const r = this.receipt ?? makeReceipt(this.order);
    this.sheet.append(
      text('p', 'scan-q', 'The bill arrives, in Korean only.'),
      this.paper(r),
      button('btn-primary', '📷 Scan the receipt with KOIN', () => this.scan('scanBill', 'result')),
    );
  }

  private paper(r: Receipt): HTMLElement {
    const p = el('div', 'rs-paper');
    p.append(text('div', 'rs-paper-h', MENU_TITLE_KO), text('div', 'rs-paper-sub', '영 수 증'));
    p.append(text('div', 'rs-paper-line rs-dim', `${r.date}  ·  테이블 ${r.table}번`));
    const head = el('div', 'rs-paper-row rs-dim');
    head.append(text('span', '', '메뉴'), text('span', '', '수량'), text('span', '', '금액'));
    p.append(head);
    for (const l of r.lines) {
      const row = el('div', 'rs-paper-row');
      row.append(text('span', '', l.item.ko), text('span', '', String(l.qty)), text('span', '', l.amount.toLocaleString('en-US')));
      p.append(row);
    }
    p.append(el('div', 'rs-paper-rule'));
    const total = el('div', 'rs-paper-row rs-paper-total');
    total.append(text('span', '', '합계금액'), text('span', '', ''), text('span', '', r.total.toLocaleString('en-US') + '원'));
    p.append(total);
    p.append(text('div', 'rs-paper-line rs-dim', `부가세 포함 ${r.vat.toLocaleString('en-US')}원`));
    p.append(text('div', 'rs-paper-line rs-dim', `신용카드 결제  승인번호 ${r.approval}`));
    p.append(text('div', 'rs-paper-line', '이용해 주셔서 감사합니다'));
    return p;
  }

  // ---------- 5) 영어 영수증 ----------
  private renderResult(): void {
    const r = this.receipt ?? makeReceipt(this.order);
    const head = el('div', 'scan-result-head');
    head.append(text('span', 'scan-ok', '✓ Scanned with KOIN'), text('span', 'scan-tag', 'Receipt'));
    this.sheet.append(head, text('h3', 'scan-en', 'Your bill, in English'));
    const list = el('div', 'rs-bill');
    for (const l of r.lines) {
      const row = el('div', 'rs-bill-row');
      const name = el('div', 'rs-bill-name');
      name.append(text('div', 'rs-en', `${l.qty} × ${l.item.en}`), text('div', 'rs-ko', l.item.ko));
      row.append(name, text('div', 'rs-bill-amt', won(l.amount)));
      list.append(row);
    }
    const total = el('div', 'rs-bill-row rs-bill-total');
    total.append(text('div', 'rs-en', 'Total'), text('div', 'rs-bill-amt', won(r.total)));
    list.append(total);
    this.sheet.append(
      list,
      text('p', 'scan-p rs-small', `VAT (${won(r.vat)}) is already included. Paid by credit card · Table ${r.table}.`),
      this.splitBox(r),
      this.tipBox(),
      text('p', 'scan-foot', DEMO_FOOTNOTE),
      button('btn-primary', 'Done', () => this.doneHandler?.()),
    );
  }

  private splitBox(r: Receipt): HTMLElement {
    const box = el('div', 'rs-split');
    const out = text('div', 'rs-split-out', '');
    const chips = el('div', 'rs-split-chips');
    const refresh = () => {
      out.textContent = `${won(Math.ceil(r.total / this.people / 100) * 100)} each`;
      chips.querySelectorAll('button').forEach((b) => b.classList.toggle('on', Number(b.dataset.n) === this.people));
    };
    for (const n of [1, 2, 3, 4]) {
      const b = button('rs-chipbtn', n === 1 ? '1 person' : `${n} people`, () => {
        this.people = n;
        refresh();
      });
      b.dataset.n = String(n);
      chips.append(b);
    }
    box.append(text('div', 'scan-section-title', 'Splitting the bill?'), chips, out);
    refresh();
    return box;
  }

  private tipBox(): HTMLElement {
    const d = el('div', 'rs-tip');
    d.append(
      text('div', 'scan-section-title', 'Good to know'),
      text('p', 'scan-p', 'Tipping is not expected in Korea. Many places ask you to pay at the counter near the door, not at the table.'),
    );
    return d;
  }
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
