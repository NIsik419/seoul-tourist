import type { GameResult } from '../minigames/budgetGame';
import { COUPON_PREVIEW, formatWon, type ShopItem } from '../minigames/varietyItems';

/**
 * 생활용품 가게 미니게임 화면: 시작 카드, 타이머·예산·체크리스트, 장바구니, 결과 + 쿠폰 미리보기.
 * 게임 규칙은 모름 (BudgetGame 이 담당). 값이 바뀔 때만 DOM 을 고친다.
 */
export class BudgetHud {
  private readonly intro: HTMLDivElement;
  private readonly status: HTMLDivElement;
  private readonly timerEl: HTMLDivElement;
  private readonly moneyEl: HTMLDivElement;
  private readonly checks = new Map<string, HTMLSpanElement>();
  private readonly tray: HTMLDivElement;
  private readonly chips: HTMLDivElement;
  private readonly checkoutBtn: HTMLButtonElement;
  private readonly result: HTMLDivElement;
  private readonly popEl: HTMLDivElement;
  private lastSecond = -1;
  private lastLeft = -1;
  private popTimer = 0;

  onStart: () => void = () => undefined;
  onCheckout: () => void = () => undefined;
  onRemove: (item: ShopItem) => void = () => undefined;
  onAgain: () => void = () => undefined;
  onDone: () => void = () => undefined;

  constructor(
    parent: HTMLElement,
    items: readonly ShopItem[],
    budget: number,
    seconds: number,
  ) {
    const essentials = items.filter((i) => i.essential);

    // ---- 시작 카드 ----
    this.intro = el('div', 'xp-card bg-intro');
    const list = el('div', 'bg-musthave');
    for (const it of essentials) list.append(text('span', 'bg-musthave-item', `${it.emoji} ${it.name}`));
    this.intro.append(
      text('h3', 'bg-h', `${seconds}-Second Budget Challenge`),
      text('p', '', `Grab travel must-haves with ${formatWon(budget)}. Tap items on the shelf to add them.`),
      list,
      text('p', 'bg-tip', "Tip: all six won't fit in your budget. Choose wisely!"),
      button('btn-primary', 'Start', () => this.onStart()),
    );

    // ---- 진행 중: 위 상태줄 ----
    this.status = el('div', 'bg-status');
    const pills = el('div', 'bg-pills');
    this.timerEl = el('div', 'bg-pill bg-timer');
    this.moneyEl = el('div', 'bg-pill bg-money');
    pills.append(this.timerEl, this.moneyEl);
    const checklist = el('div', 'bg-checklist');
    for (const it of essentials) {
      const c = text('span', 'bg-check', it.emoji);
      c.title = it.name;
      this.checks.set(it.id, c);
      checklist.append(c);
    }
    this.status.append(pills, checklist);

    // ---- 진행 중: 아래 장바구니 ----
    this.tray = el('div', 'bg-tray');
    this.chips = el('div', 'bg-chips');
    this.checkoutBtn = button('btn-primary bg-checkout', 'Checkout', () => this.onCheckout());
    this.tray.append(this.chips, this.checkoutBtn);

    // ---- 결과 ----
    this.result = el('div', 'xp-card bg-result');

    this.popEl = el('div', 'bg-pop');
    parent.append(this.status, this.tray, this.intro, this.result, this.popEl);
    this.showIntro();
  }

  showIntro(): void {
    this.setPhase('intro');
  }

  showPlaying(): void {
    this.lastSecond = -1;
    this.lastLeft = -1;
    this.setPhase('playing');
  }

  updateStatus(timeLeft: number, left: number): void {
    const sec = Math.ceil(timeLeft);
    if (sec !== this.lastSecond) {
      this.lastSecond = sec;
      this.timerEl.textContent = `⏱ ${sec}s`;
      this.timerEl.classList.toggle('warn', sec <= 10);
    }
    if (left !== this.lastLeft) {
      this.lastLeft = left;
      this.moneyEl.textContent = `${formatWon(left)} left`;
    }
  }

  setBasket(basket: readonly ShopItem[]): void {
    this.chips.textContent = '';
    if (basket.length === 0) this.chips.append(text('span', 'bg-empty', 'Your basket is empty'));
    for (const it of basket) {
      const chip = button('bg-chip', it.emoji, () => this.onRemove(it));
      chip.setAttribute('aria-label', `Put back ${it.name}`);
      this.chips.append(chip);
    }
    if (basket.length > 0 && basket.length <= 2) this.chips.append(text('span', 'bg-empty', 'Tap to put back'));
    for (const [id, c] of this.checks) c.classList.toggle('on', basket.some((b) => b.id === id));
    this.checkoutBtn.disabled = basket.length === 0;
  }

  /** 상품 위에 잠깐 뜨는 글자 (+₩2,000 / Over budget) */
  pop(message: string, kind: 'good' | 'bad', x: number, y: number): void {
    this.popEl.textContent = message;
    this.popEl.className = `bg-pop ${kind}`;
    this.popEl.style.left = `${x}px`;
    this.popEl.style.top = `${y}px`;
    void this.popEl.offsetWidth; // 애니메이션 다시 시작
    this.popEl.classList.add('show');
    window.clearTimeout(this.popTimer);
    this.popTimer = window.setTimeout(() => this.popEl.classList.remove('show'), 900);
  }

  showResult(r: GameResult, timeUp: boolean): void {
    const card = this.result;
    card.textContent = '';
    const coupon = el('div', 'coupon');
    coupon.append(
      text('div', 'coupon-brand', 'KOIN'),
      text('div', 'coupon-title', COUPON_PREVIEW.title),
      text('div', 'coupon-value', COUPON_PREVIEW.value),
      text('div', 'coupon-note', COUPON_PREVIEW.note),
    );
    const rows = el('div', 'bg-rows');
    const row = (k: string, v: string) => {
      const d = el('div', 'bg-row');
      d.append(text('span', '', k), text('b', '', v));
      rows.append(d);
    };
    row('Must-haves', `${r.essentials} / ${r.essentialsTotal}`);
    row('Fun extras', String(r.extras));
    row('Spent', formatWon(r.spent));
    if (r.timeBonus > 0) row('Time bonus', `+${r.timeBonus}`);

    const best =
      r.essentials >= r.essentialsPossible
        ? `You packed the most must-haves possible (${r.essentialsPossible}).`
        : `Best possible was ${r.essentialsPossible} must-haves. Cheaper ones first!`;

    const buttons = el('div', 'bg-buttons');
    buttons.append(
      button('btn-secondary', 'Play again', () => this.onAgain()),
      button('btn-primary', 'Done', () => this.onDone()),
    );
    card.append(
      text('div', 'bg-timeup', timeUp ? "Time's up!" : 'Checked out!'),
      text('div', 'bg-rank', r.rank),
      text('div', 'bg-score', `${r.score} pts`),
      rows,
      text('p', 'bg-tip', best),
      coupon,
      buttons,
    );
    this.setPhase('done');
    card.scrollTop = 0;
  }

  private setPhase(phase: 'intro' | 'playing' | 'done'): void {
    this.intro.hidden = phase !== 'intro';
    this.status.hidden = phase !== 'playing';
    this.tray.hidden = phase !== 'playing';
    this.result.hidden = phase !== 'done';
    if (phase !== 'playing') this.popEl.classList.remove('show');
  }
}

function el<K extends keyof HTMLElementTagNameMap>(tag: K, className: string): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (className) node.className = className;
  return node;
}

function text<K extends keyof HTMLElementTagNameMap>(tag: K, className: string, t: string): HTMLElementTagNameMap[K] {
  const node = el(tag, className);
  node.textContent = t;
  return node;
}

function button(className: string, label: string, onClick: () => void): HTMLButtonElement {
  const b = el('button', className);
  b.type = 'button';
  b.textContent = label;
  b.addEventListener('click', onClick);
  return b;
}
