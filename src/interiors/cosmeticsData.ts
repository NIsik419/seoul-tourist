/**
 * 화장품 가게 상품 (전부 일반 명사, 실제 브랜드 없음).
 * 라벨(ko, koSub)은 한글만, 스캔 결과 카드는 영어.
 */
export type ProductShape = 'tube' | 'box' | 'jar' | 'pouch' | 'bottle';

export interface Product {
  id: string;
  shape: ProductShape;
  /** 몸통 색, 라벨 바탕색, 라벨 글자색 */
  color: number;
  label: string;
  ink: string;
  ko: string;
  koSub: string;
  en: string;
  category: string;
  what: string;
  how: string;
  tip: string;
  /** 빨간 행사 스티커 (한국 드럭스토어 느낌) */
  sticker?: '1+1' | '2+1' | '세일';
}

export const PRODUCTS: Product[] = [
  {
    id: 'sunscreen',
    shape: 'tube',
    color: 0xfff3c4,
    label: '#fff3c4',
    ink: '#e07a00',
    ko: '선크림',
    koSub: 'SPF50+ PA++++',
    sticker: '1+1',
    en: 'Sunscreen SPF50+',
    category: 'Sun care',
    what: 'A light daily sunscreen. Many Korean formulas feel like a moisturizer and leave little white cast.',
    how: 'Apply as the last skincare step before going out. Reapply every 2–3 hours outdoors.',
    tip: 'PA++++ is the highest UVA rating on Korean labels.',
  },
  {
    id: 'sheet-mask',
    shape: 'pouch',
    color: 0xd7f0ff,
    label: '#d7f0ff',
    ink: '#1f6fa8',
    ko: '수분 마스크팩',
    koSub: '1매 · 진정 · 보습',
    sticker: '1+1',
    en: 'Hydrating Sheet Mask',
    category: 'Face mask',
    what: 'A single cotton sheet soaked in serum for a quick moisture boost.',
    how: 'After washing your face, place it on for 15–20 minutes, then pat the leftover serum in.',
    tip: 'Usually sold one by one, and often on "1+1" (buy one, get one free) deals.',
  },
  {
    id: 'cushion',
    shape: 'box',
    color: 0xf7d9d4,
    label: '#f7d9d4',
    ink: '#9a4a3c',
    ko: '쿠션 파운데이션',
    koSub: '21호 밝은 베이지',
    en: 'Cushion Foundation',
    category: 'Makeup',
    what: 'Liquid foundation held in a sponge inside a compact. Light coverage, easy to touch up.',
    how: 'Press the puff onto the sponge, then tap it onto your skin. Do not rub.',
    tip: 'Shade "21" is light and "23" is medium on most Korean labels.',
  },
  {
    id: 'lip-tint',
    shape: 'bottle',
    color: 0xff8fa3,
    label: '#ffe1e7',
    ink: '#c2185b',
    ko: '립 틴트',
    koSub: '촉촉한 물 틴트',
    sticker: '세일',
    en: 'Lip Tint',
    category: 'Makeup',
    what: 'A watery lip color that stains the lips and lasts for hours.',
    how: 'Dab on the inner lips and blend outward with a finger for a soft gradient.',
    tip: 'Try the tester on the back of your hand first. Colors look darker once set.',
  },
  {
    id: 'cleanser',
    shape: 'tube',
    color: 0xe3f6e8,
    label: '#e3f6e8',
    ink: '#2e7d4f',
    ko: '약산성 클렌징폼',
    koSub: '순한 세안',
    en: 'Gentle Cleansing Foam',
    category: 'Cleanser',
    what: 'A low-pH foaming face wash that is mild on the skin.',
    how: 'Lather a small amount with water, massage your face, and rinse.',
    tip: '"약산성" means low pH. Good for sensitive skin.',
  },
  {
    id: 'cream',
    shape: 'jar',
    color: 0xece4ff,
    label: '#ece4ff',
    ink: '#5b3fa8',
    ko: '수분 크림',
    koSub: '대용량 50ml',
    sticker: '2+1',
    en: 'Moisturizing Cream',
    category: 'Skincare',
    what: 'A rich cream that locks in moisture. Popular for dry or cold days.',
    how: 'Use a coin-sized amount as the last step of your night routine.',
    tip: 'Ask for a sample. Many shops hand them out for free.',
  },
];

/**
 * 스캔 결과 카드 아래 문구.
 * TODO(팀 확인): KOIN AI 카메라 기능을 홍보에서 어떻게 소개해도 되는지 확정되면 이 문구만 바꾼다.
 */
export const SCAN_FOOTNOTE = 'This is a demo. In Korea, use KOIN to understand real Korean labels.';
