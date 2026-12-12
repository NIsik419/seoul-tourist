/**
 * OLIVE TOWN(가상 K-뷰티 매장) 핵심 아이템 3개 + 계산대 안내.
 * 전부 가상 브랜드 상품. 가격·성분·사용법은 예시 문구다.
 * TODO(팀 확인): 실제 KOIN 기능 설명, 택스 리펀 기준(최소 금액·한도)은 방문 전 최신 규정으로 확인.
 */
export interface ShopItem {
  id: string;
  /** 핫바 아이콘 (이모지) */
  icon: string;
  /** 매장 선반에 한글로만 적혀 있는 이름 */
  ko: string;
  koSub: string;
  en: string;
  category: string;
  /** 원화 가격 */
  price: number;
  /** 가격 칸에 가격 대신 보일 글자 (무료 등) */
  priceLabel?: string;
  what: string;
  ingredients: string[];
  /** 성분 칸 제목 (기본 'Key ingredients', 기념품은 'Made of' 등) */
  listTitle?: string;
  how: string;
  tip: string;
  /** 선반 위 상품 포장 색 */
  color: number;
  /** 라벨 바탕·글자 색 (한글 라벨 그림용) */
  paper: string;
  ink: string;
}

export const OLIVE_ITEMS: ShopItem[] = [
  {
    id: 'serum',
    icon: '🧴',
    ko: '시카 진정 세럼',
    koSub: '민감 피부 · 30ml',
    en: 'Cica Calming Serum',
    category: 'Serum',
    price: 15900,
    what: 'A light serum made to calm red, irritated skin. "Cica" is short for Centella asiatica, a popular Korean skincare plant.',
    ingredients: ['Centella asiatica extract', 'Panthenol (vitamin B5)', 'Glycerin'],
    how: 'After toner, press 2–3 drops into your face. Follow with a moisturizer.',
    tip: 'Ranked #1 on the shelf. Cica products are great after a sunny day of walking.',
    color: 0x7ed957,
    paper: '#e6f6dc',
    ink: '#2b7a2b',
  },
  {
    id: 'toner',
    icon: '💧',
    ko: '수분 토너',
    koSub: '촉촉 · 대용량 200ml',
    en: 'Hydrating Toner',
    category: 'Toner',
    price: 12900,
    what: 'A watery first step after cleansing. Korean toners add moisture, not the stinging feel of strong astringents.',
    ingredients: ['Hyaluronic acid', 'Beta-glucan', 'Glycerin'],
    how: 'Pour a little into your palm and pat it in, or soak a cotton pad and wipe your face.',
    tip: 'Many stores sell big refill packs next to the bottle at a lower price.',
    color: 0x8ecae6,
    paper: '#dff1fb',
    ink: '#1f6fa8',
  },
  {
    id: 'mask',
    icon: '🌿',
    ko: '수분 마스크팩',
    koSub: '1매 · 진정 · 보습',
    en: 'Hydrating Sheet Mask',
    category: 'Face mask',
    price: 1500,
    what: 'A single cotton sheet soaked in serum for a quick moisture boost. Sold one by one or in boxes of ten.',
    ingredients: ['Aloe vera extract', 'Hyaluronic acid', 'Cotton sheet'],
    how: 'After washing, place it on for 15–20 minutes, remove, and pat the leftover serum in.',
    tip: 'Cheap and light: a favorite K-beauty souvenir. Look for "1+1" (buy one, get one free) deals.',
    color: 0xf7a8c4,
    paper: '#fde4ee',
    ink: '#c2417a',
  },
];

export const TAX_REFUND = {
  title: 'Pay & Get Tax Refund',
  ko: '사후면세',
  lines: [
    'Tourists can often get the sales tax back on shopping. Show your passport at the counter.',
    'There are minimum amounts and limits per receipt, and the rules change: ask the staff or check the current rules.',
    'Keep every receipt. Korean receipts can be hard to read: KOIN turns them into a clear English list.',
  ],
};

export const won = (n: number): string => '₩' + n.toLocaleString('en-US');
