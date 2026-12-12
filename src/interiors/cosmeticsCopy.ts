/**
 * 화장품 가게 체험의 새 문구 전부 (앱 유도 문구, 영수증, 직원에게 물어볼 말).
 * TODO(팀 확인): KOIN 실제 기능 설명·가격·택스 리펀 기준은 확인 전 예시다. 문구만 여기서 바꾸면 된다.
 * 매장·브랜드 이름은 전부 가상. 가격·행사는 예시.
 */

export const GUIDE_TABS = {
  products: 'Scan a product',
  receipt: 'Scan a receipt',
  ask: 'What to ask staff',
} as const;

/** 앱 설치 유도 박스: 단계별로 한 줄씩 */
export const APP_CTA = {
  product: {
    line: 'In Korea, point KOIN at any label to read it in English.',
    button: 'Get KOIN',
  },
  receipt: {
    line: 'Keep your receipts. KOIN turns every Korean receipt into a clear English list.',
    button: 'Get KOIN',
  },
  ask: {
    line: 'KOIN reads the answer out loud for you, so you can keep talking.',
    button: 'Get KOIN',
  },
  kiosk: {
    line: 'Point KOIN at a kiosk screen to read every Korean button in English.',
    button: 'Get KOIN',
  },
  comingSoon: 'The download link is coming soon!',
} as const;

export const PRODUCT_HINT = 'Tap any product on the shelf, then scan it.';

// ---------- 영수증 ----------

export interface ReceiptItem {
  ko: string;
  en: string;
  qty: number;
  price: number;
  /** 행사 이름(한글), 영어 설명. 있으면 영수증에 할인 줄이 붙는다 */
  deal?: { ko: string; en: string; off: number };
}

export const STORE_KO = '뷰티 마켓 홍대점';
export const STORE_EN = 'Beauty Market (Hongdae)';

export const RECEIPT_ITEMS: ReceiptItem[] = [
  { ko: '선크림 SPF50+', en: 'Sunscreen SPF50+', qty: 2, price: 14000, deal: { ko: '1+1 행사', en: '1+1 deal: second one free', off: 14000 } },
  { ko: '수분 마스크팩', en: 'Hydrating sheet mask', qty: 4, price: 2000, deal: { ko: '1+1 행사', en: '1+1 deal: pay for 2, get 4', off: 4000 } },
  { ko: '립 틴트', en: 'Lip tint', qty: 1, price: 9900 },
  { ko: '약산성 클렌징폼', en: 'Gentle cleansing foam', qty: 1, price: 8500 },
];

export const RECEIPT_META = {
  date: '2026-12-12 15:08',
  card: '신용카드 일시불',
  cardEn: 'Credit card, paid in full',
  points: 380,
  /** 즉시 택스 리펀 예시 기준 (확인 필요) */
  taxFreeMin: 30000,
};

export interface ReceiptTotals {
  gross: number;
  discount: number;
  total: number;
  vat: number;
}

export function receiptTotals(items: ReceiptItem[] = RECEIPT_ITEMS): ReceiptTotals {
  const gross = items.reduce((s, i) => s + i.qty * i.price, 0);
  const discount = items.reduce((s, i) => s + (i.deal?.off ?? 0), 0);
  const total = gross - discount;
  return { gross, discount, total, vat: Math.round(total / 11) };
}

export const RECEIPT_NOTES = {
  title: 'What you bought',
  deals: 'Deals applied',
  points: (n: number) => `You earned ${n} points. Show your phone number or app at the counter next time.`,
  tax: (min: number) =>
    `Tax refund (example): spend ${min.toLocaleString('en-US')}+ at one store in a day and bring your passport to the counter. Ask: "Tax refund, please."`,
  footnote: 'Demo text. Real receipts vary by store.',
};

// ---------- 직원에게 물어볼 말 ----------

export interface AskCard {
  id: string;
  /** 직원에게 보여줄 한글 문장 */
  ko: string;
  /** 발음 (로마자) */
  roman: string;
  en: string;
  /** 왜 묻는지 한 줄 */
  why: string;
}

export const ASK_CARDS: AskCard[] = [
  {
    id: 'tester',
    ko: '테스터 써 봐도 돼요?',
    roman: 'Teseuteo sseo bwado dwaeyo?',
    en: 'May I try the tester?',
    why: 'Testers are open for everyone. Asking is polite when staff are nearby.',
  },
  {
    id: 'dry',
    ko: '건성 피부에 맞아요?',
    roman: 'Geonseong piburae majayo?',
    en: 'Is this good for dry skin?',
    why: 'Swap 건성 for 지성 (oily, jiseong) or 민감성 (sensitive, mingamseong).',
  },
  {
    id: 'deal',
    ko: '1+1 행사 있어요?',
    roman: 'Won peulleoseu won haengsa isseoyo?',
    en: 'Do you have any 1+1 deals?',
    why: '1+1 means buy one, get one free. Deals change every week.',
  },
  {
    id: 'tax',
    ko: '택스 리펀 돼요?',
    roman: 'Taekseu ripeon dwaeyo?',
    en: 'Can I get a tax refund?',
    why: 'Bring your passport. Most large drugstores can refund at the counter.',
  },
  {
    id: 'small',
    ko: '여행용 작은 사이즈 있어요?',
    roman: 'Yeohaengyong jageun saijeu isseoyo?',
    en: 'Do you have a travel size?',
    why: 'Handy for flights. Look for 미니 (mini) or 샘플 (sample).',
  },
  {
    id: 'gift',
    ko: '선물 포장 되나요?',
    roman: 'Seonmul pojang doenayo?',
    en: 'Can you gift wrap this?',
    why: 'Some shops wrap for free, some charge a little.',
  },
];

export const ASK_COPY = {
  heading: 'Say it in Korean',
  sub: 'Tap a card, then show your screen to the staff.',
  show: 'Show to staff',
  back: 'Back',
};
