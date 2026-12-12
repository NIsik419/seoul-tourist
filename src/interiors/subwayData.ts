import type { ShopItem } from './oliveData';

/**
 * 지하철 표 끊기 장면 데이터: 노선도 · 발권기 · 개찰구.
 * 노선(2호선 → 을지로3가 환승 → 3호선)과 요금(1,550원 + 보증금 500원)은 예시다.
 * TODO(팀 확인): 요금·보증금·환승·소요 시간은 방문 전 공식 안내로 재확인, KOIN 기능 문구도 확인.
 */
export const SUBWAY_ITEMS: ShopItem[] = [
  {
    id: 'map',
    icon: '🗺️',
    ko: '노선도',
    koSub: '홍대입구 → 경복궁',
    en: 'Subway Route Map',
    category: 'Route map',
    price: 0,
    priceLabel: 'Free',
    listTitle: 'Your route',
    what: 'The big map shows every line by color. Find your station and the one you want to reach, then see where lines cross.',
    ingredients: ['Line 2 (green): Hongik Univ.', 'Transfer: Euljiro 3(sam)-ga', 'Line 3 (orange): Gyeongbokgung'],
    how: 'Follow the colors. At the transfer station, follow the signs with the next line number and color.',
    tip: 'Example route, about 30 minutes. Station exits are numbered: check the exit number for the palace gate.',
    color: 0x00a84d,
    paper: '#e3f5ea',
    ink: '#0a6b34',
  },
  {
    id: 'machine',
    icon: '🎟️',
    ko: '1회용 교통카드',
    koSub: '발권 · 보증금 500원',
    en: 'Single-Journey Ticket Machine',
    category: 'Ticket machine',
    price: 2050,
    listTitle: 'Steps',
    what: 'A one-ride card is bought at a machine. Everything on the screen is in Korean, and it asks for the destination station first.',
    ingredients: ['1. 1회용 교통카드 (single-journey card)', '2. 도착역 (destination: 경복궁)', '3. 결제 (pay by card or cash)'],
    how: 'Tap the card type, search the station name, confirm the fare, then pay. The card comes out of the slot below.',
    tip: 'Example price: ₩1,550 fare + ₩500 deposit. Return the card at the deposit refund machine at your last station.',
    color: 0x3a6ea5,
    paper: '#e4edf8',
    ink: '#1f4d85',
  },
];

export const GATE_INFO = {
  title: 'Tap and Go',
  ko: '개찰구 · 승차',
  lines: [
    'Tap your card on the reader and walk through when the light turns green.',
    'Single-journey cards are collected or refunded at the exit. Keep it until you leave.',
    'Using a rechargeable card instead? Tap the same way, and tap again when you exit.',
    'Demo text. Fares and rules are examples and need a check against the official guide.',
  ],
};
