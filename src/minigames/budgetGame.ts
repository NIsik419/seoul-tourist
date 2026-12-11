import type { ShopItem } from './varietyItems';

export type GamePhase = 'intro' | 'playing' | 'done';
export type AddResult = 'ok' | 'over-budget' | 'not-playing' | 'already';

export interface GameResult {
  score: number;
  essentials: number;
  essentialsTotal: number;
  /** 예산 안에서 담을 수 있었던 필수품 최대 개수 */
  essentialsPossible: number;
  extras: number;
  spent: number;
  timeBonus: number;
  rank: string;
}

const POINTS_ESSENTIAL = 100;
const POINTS_EXTRA = 20;
const POINTS_PER_SECOND_LEFT = 2;

/**
 * "60초 안에 ₩10,000 로 여행 필수품 담기" 규칙만 담당 (DOM·3D 없음).
 * 시간은 update(dt) 로만 흐르므로 탭이 숨겨져 루프가 멈추면 같이 멈춘다.
 */
export class BudgetGame {
  phase: GamePhase = 'intro';
  timeLeft: number;
  readonly basket: ShopItem[] = [];
  private finishedEarly = false;

  constructor(
    readonly items: readonly ShopItem[],
    readonly budget: number,
    readonly duration: number,
  ) {
    this.timeLeft = duration;
  }

  get spent(): number {
    return this.basket.reduce((sum, i) => sum + i.price, 0);
  }

  get left(): number {
    return this.budget - this.spent;
  }

  has(item: ShopItem): boolean {
    return this.basket.includes(item);
  }

  reset(): void {
    this.phase = 'intro';
    this.timeLeft = this.duration;
    this.basket.length = 0;
    this.finishedEarly = false;
  }

  start(): void {
    this.reset();
    this.phase = 'playing';
  }

  /** 시간이 다 되어 이번 프레임에 끝났으면 true */
  update(dt: number): boolean {
    if (this.phase !== 'playing') return false;
    this.timeLeft = Math.max(0, this.timeLeft - dt);
    if (this.timeLeft > 0) return false;
    this.phase = 'done';
    return true;
  }

  add(item: ShopItem): AddResult {
    if (this.phase !== 'playing') return 'not-playing';
    if (this.has(item)) return 'already';
    if (item.price > this.left) return 'over-budget';
    this.basket.push(item);
    return 'ok';
  }

  remove(item: ShopItem): boolean {
    if (this.phase !== 'playing') return false;
    const i = this.basket.indexOf(item);
    if (i < 0) return false;
    this.basket.splice(i, 1);
    return true;
  }

  /** 계산대: 시간이 남았으면 보너스 */
  checkout(): void {
    if (this.phase !== 'playing') return;
    this.finishedEarly = this.timeLeft > 0;
    this.phase = 'done';
  }

  result(): GameResult {
    const essentials = this.basket.filter((i) => i.essential).length;
    const extras = this.basket.length - essentials;
    const timeBonus =
      this.finishedEarly && essentials > 0 ? Math.floor(this.timeLeft) * POINTS_PER_SECOND_LEFT : 0;
    const score = essentials * POINTS_ESSENTIAL + extras * POINTS_EXTRA + timeBonus;
    const possible = maxEssentials(this.items, this.budget);
    const rank =
      essentials >= possible ? 'Smart Shopper' : essentials >= possible - 2 ? 'Savvy Traveler' : 'Window Shopper';
    return {
      score,
      essentials,
      essentialsTotal: this.items.filter((i) => i.essential).length,
      essentialsPossible: possible,
      extras,
      spent: this.spent,
      timeBonus,
      rank,
    };
  }
}

/** 예산 안에 담을 수 있는 필수품 최대 개수 (싼 것부터 담으면 최대) */
function maxEssentials(items: readonly ShopItem[], budget: number): number {
  const prices = items.filter((i) => i.essential).map((i) => i.price).sort((a, b) => a - b);
  let n = 0;
  let sum = 0;
  for (const p of prices) {
    if (sum + p > budget) break;
    sum += p;
    n++;
  }
  return n;
}
