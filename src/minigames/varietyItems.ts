/**
 * 생활용품 가게 미니게임 상품 (일반 명사만, 실제 브랜드 없음).
 * 이모지는 오래된 폰에서도 나오는 것만 (Unicode 11 이하).
 */
export interface ShopItem {
  id: string;
  name: string;
  emoji: string;
  price: number;
  /** 여행 필수품이면 true (점수 높음) */
  essential: boolean;
  /** 상자 색 / 크기 (m) */
  color: number;
  w: number;
  h: number;
}

export const BUDGET = 10_000;
export const GAME_SECONDS = 60;

/** 필수품 6개 합계는 ₩13,000 → 예산 안에 다 못 담는다. 고르는 재미. */
export const SHOP_ITEMS: ShopItem[] = [
  { id: 'adapter', name: 'Travel Adapter', emoji: '🔌', price: 2000, essential: true, color: 0xdfe7fd, w: 0.36, h: 0.4 },
  { id: 'cable', name: 'Charging Cable', emoji: '🔋', price: 3000, essential: true, color: 0xd8f3dc, w: 0.34, h: 0.44 },
  { id: 'umbrella', name: 'Compact Umbrella', emoji: '☂️', price: 5000, essential: true, color: 0xcde3f7, w: 0.24, h: 0.48 },
  { id: 'bottles', name: 'Travel Bottles', emoji: '🧴', price: 1000, essential: true, color: 0xfde2e4, w: 0.36, h: 0.34 },
  { id: 'tissues', name: 'Pocket Tissues', emoji: '🧻', price: 1000, essential: true, color: 0xfff1c1, w: 0.38, h: 0.26 },
  { id: 'socks', name: 'Spare Socks', emoji: '🧦', price: 1000, essential: true, color: 0xe9d8fd, w: 0.3, h: 0.42 },
  { id: 'headband', name: 'Cat Ear Headband', emoji: '🐱', price: 3000, essential: false, color: 0xffd6e0, w: 0.4, h: 0.38 },
  { id: 'stickers', name: 'Sticker Pack', emoji: '🌈', price: 1000, essential: false, color: 0xfff3b0, w: 0.3, h: 0.36 },
  { id: 'snacks', name: 'Snack Box', emoji: '🍪', price: 2000, essential: false, color: 0xf6d6b8, w: 0.4, h: 0.32 },
  { id: 'fan', name: 'Mini Fan', emoji: '🌀', price: 5000, essential: false, color: 0xc8f0f0, w: 0.3, h: 0.46 },
  { id: 'keyring', name: 'Cute Keyring', emoji: '🔑', price: 2000, essential: false, color: 0xffe5b4, w: 0.28, h: 0.36 },
  { id: 'mug', name: 'Travel Mug', emoji: '☕', price: 3000, essential: false, color: 0xe2e2e2, w: 0.32, h: 0.4 },
];

/**
 * 미니게임 끝에 보여주는 쿠폰 "미리보기". 실제 쿠폰이 아니다.
 * TODO(팀 확인): 실제 쿠폰을 줄 수 있는지, 문구를 어떻게 할지 정해지면 여기만 바꾼다.
 */
export const COUPON_PREVIEW = {
  title: 'Shopping Coupon',
  value: '₩1,000 OFF',
  note: 'Preview only. This is not a real coupon.',
} as const;

export function formatWon(n: number): string {
  return '₩' + n.toLocaleString('en-US');
}
