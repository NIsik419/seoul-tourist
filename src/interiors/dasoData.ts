import type { ShopItem } from './oliveData';

/**
 * DASO(가상 생활용품·기념품 매장) 핵심 아이템 3개 + 셀프 계산대 안내.
 * 전부 가상 상품이고 가격은 예시(₩1,000~5,000대). TODO(팀 확인): KOIN 기능 설명·결제 안내는 방문 전 확인.
 */
export const DASO_ITEMS: ShopItem[] = [
  {
    id: 'pouch',
    icon: '👝',
    ko: '전통 복주머니',
    koSub: '행운 · 소형',
    en: 'Traditional Lucky Pouch',
    category: 'Souvenir',
    price: 3000,
    listTitle: 'Made of',
    what: 'A small colorful pouch with a drawstring. In Korea, bokjumeoni ("fortune pouches") are given at New Year with wishes for good luck.',
    ingredients: ['Patchwork fabric', 'Drawstring cord', 'Tassel'],
    how: 'Keep coins or small candy inside, or hang it on a bag as a charm.',
    tip: 'A light, cheap gift that packs flat in a suitcase.',
    color: 0xe53935,
    paper: '#fde3e1',
    ink: '#b3201c',
  },
  {
    id: 'stickers',
    icon: '🔤',
    ko: '한글 스티커',
    koSub: '자음 · 모음 · 30장',
    en: 'Hangul Sticker Sheet',
    category: 'Stationery',
    price: 1000,
    listTitle: 'Made of',
    what: 'A sheet of stickers shaped like Hangul letters. Hangul is the Korean alphabet, made of 14 consonants and 10 vowels.',
    ingredients: ['Paper sticker', 'Consonants', 'Vowels'],
    how: 'Peel and stick on notebooks, phone cases, or postcards. Match a consonant with a vowel to build a syllable.',
    tip: 'Ask for the "자음 / 모음" (consonant / vowel) pack to get both sets.',
    color: 0xffc107,
    paper: '#fff4cf',
    ink: '#a86b00',
  },
  {
    id: 'chips',
    icon: '🥔',
    ko: '꿀버터 감자칩',
    koSub: '달콤 · 짭짤 · 60g',
    en: 'Honey Butter Potato Chips',
    category: 'Snack',
    price: 2000,
    listTitle: 'Main ingredients',
    what: 'A sweet and salty potato chip. Honey butter is one of the most popular flavors in Korean snack aisles.',
    ingredients: ['Potato', 'Honey', 'Butter flavor'],
    how: 'Eat as is. Pair with a cold drink.',
    tip: 'Check the Korean label for allergy words like 우유 (milk) and 대두 (soy).',
    color: 0xffa726,
    paper: '#ffe9c9',
    ink: '#b3590a',
  },
];

export const SELF_CHECKOUT = {
  title: 'Self Checkout',
  ko: '셀프 계산',
  lines: [
    '1. Scan each barcode on the red light, one item at a time.',
    '2. Need a bag? Tap 봉투 (bag). Bags cost a small fee.',
    '3. Tap 결제 (pay), then insert or tap your card when it says "카드를 넣어주세요" (please insert your card).',
    '4. Take your 영수증 (receipt) and your items.',
  ],
};
