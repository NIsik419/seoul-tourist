/**
 * 고깃집 체험 데이터: 한글 메뉴판 → 영어, 한글 영수증 → 영어.
 * 가게 이름은 가상(일반 명사). 가격·설명은 데모용 예시라 실제 서비스 문구로 쓰기 전에 팀 확인이 필요하다.
 * TODO(team): 실제 KOIN 메뉴판·영수증 인식 기능의 결과 문구/구성으로 교체.
 */

export type MenuKind = 'grill' | 'stew' | 'side' | 'drink';

export interface MenuItem {
  id: string;
  ko: string;
  en: string;
  price: number;
  kind: MenuKind;
  /** 영어 한 줄 설명 */
  what: string;
  /** 알아두면 좋은 점 (알레르기·맵기·먹는 법) */
  note: string;
  /** 칩으로 보여줄 짧은 태그 */
  tags: string[];
}

export const MENU: MenuItem[] = [
  {
    id: 'samgyeopsal',
    ko: '삼겹살 (200g)',
    en: 'Grilled pork belly',
    price: 16000,
    kind: 'grill',
    what: 'Thick pork belly slices grilled right at your table.',
    note: 'Wrap a piece in lettuce with garlic and ssamjang (dipping paste). Staff will snip it with scissors.',
    tags: ['Pork', 'Shared'],
  },
  {
    id: 'moksal',
    ko: '목살 (200g)',
    en: 'Grilled pork neck',
    price: 15000,
    kind: 'grill',
    what: 'Leaner and chewier than belly, with a little marbling.',
    note: 'Good if the belly feels too fatty.',
    tags: ['Pork', 'Shared'],
  },
  {
    id: 'doenjang',
    ko: '된장찌개',
    en: 'Soybean paste stew',
    price: 8000,
    kind: 'stew',
    what: 'Savory stew with tofu, zucchini and onion.',
    note: 'Not spicy. Often made with anchovy broth, so it may not be vegetarian.',
    tags: ['Mild'],
  },
  {
    id: 'kimchijjigae',
    ko: '김치찌개',
    en: 'Kimchi stew',
    price: 8000,
    kind: 'stew',
    what: 'Sour, spicy stew with aged kimchi and pork.',
    note: 'Spicy. Order it with steamed rice.',
    tags: ['Spicy', 'Pork'],
  },
  {
    id: 'naengmyeon',
    ko: '냉면',
    en: 'Cold buckwheat noodles',
    price: 9000,
    kind: 'side',
    what: 'Chewy noodles in an icy tangy broth. A classic finish after grilled meat.',
    note: 'Staff may ask if you want it cut. Say yes to eat it easily.',
    tags: ['Cold'],
  },
  {
    id: 'gyeranjjim',
    ko: '계란찜',
    en: 'Steamed egg',
    price: 4000,
    kind: 'side',
    what: 'Fluffy savory egg custard in a hot stone pot.',
    note: 'Mild, great to cool down spicy food.',
    tags: ['Mild'],
  },
  {
    id: 'rice',
    ko: '공깃밥',
    en: 'Steamed rice',
    price: 1000,
    kind: 'side',
    what: 'A bowl of plain rice.',
    note: 'Side dishes (banchan) are free and refillable. Just ask.',
    tags: ['Veg-friendly'],
  },
  {
    id: 'soju',
    ko: '소주',
    en: 'Soju',
    price: 5000,
    kind: 'drink',
    what: 'Clear Korean spirit, served in a green bottle.',
    note: 'Pour for others first, and use both hands. Adults only.',
    tags: ['Alcohol'],
  },
  {
    id: 'beer',
    ko: '맥주',
    en: 'Beer',
    price: 5000,
    kind: 'drink',
    what: 'Light lager, usually served in a bottle.',
    note: 'Mix it with soju to make "somaek". Adults only.',
    tags: ['Alcohol'],
  },
  {
    id: 'soda',
    ko: '콜라 / 사이다',
    en: 'Cola / Lemon-lime soda',
    price: 2000,
    kind: 'drink',
    what: 'Canned soft drinks.',
    note: 'Say "cola" or "cider" (lemon-lime soda).',
    tags: ['Non-alcoholic'],
  },
];

export const MENU_TITLE_KO = '삼겹살집';
export const MENU_TITLE_EN = 'Pork Belly House';

/** 처음 주문하지 않고 영수증을 보면 이 구성을 쓴다 (2인 기준) */
export const DEFAULT_ORDER: Record<string, number> = { samgyeopsal: 2, doenjang: 1, rice: 2, soju: 1, soda: 1 };

export const DEMO_FOOTNOTE = 'Demo text. The real KOIN scanner works on any menu you point your camera at.';

export function won(n: number): string {
  return '₩' + n.toLocaleString('en-US');
}

export interface ReceiptLine {
  item: MenuItem;
  qty: number;
  amount: number;
}

export interface Receipt {
  lines: ReceiptLine[];
  total: number;
  /** 부가세 포함 금액 안의 세금 (총액 / 11) */
  vat: number;
  table: number;
  date: string;
  approval: string;
}

export function makeReceipt(order: Record<string, number>): Receipt {
  const source = Object.values(order).some((q) => q > 0) ? order : DEFAULT_ORDER;
  const lines: ReceiptLine[] = [];
  for (const item of MENU) {
    const qty = source[item.id] ?? 0;
    if (qty > 0) lines.push({ item, qty, amount: qty * item.price });
  }
  const total = lines.reduce((s, l) => s + l.amount, 0);
  return { lines, total, vat: Math.round(total / 11), table: 5, date: '2026-12-12 19:42', approval: '40817263' };
}
