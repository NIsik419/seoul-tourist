import facts from './gbg.facts.json';

/**
 * 경복궁 지역의 모든 화면 문구(영어)를 한곳에. 사실(시간·요금·규칙)은 gbg.facts.json 에서 가져온다.
 * KOIN 기능으로 보이는 카드(스캔·물어볼 말·앱 유도)는 데모이며 팀 확인이 필요하다.
 * TODO(팀 확인): 문구·앱 유도·사실 데이터 최종 확인
 */
export interface AskItem {
  ko: string;
  roman: string;
  en: string;
  why: string;
}

export interface ScanItem {
  /** 스캔 전 보이는 한글/한자 라벨 */
  label: string;
  /** 라벨 설명 (영어) */
  caption: string;
  title: string;
  lines: string[];
}

export interface QuizItem {
  text: string;
  ok: boolean;
  why: string;
}

export type Section =
  | { kind: 'info'; title: string; lines: string[]; note?: string }
  | { kind: 'scan'; heading: string; items: ScanItem[] }
  | { kind: 'ask'; heading: string; sub: string; items: AskItem[] }
  | { kind: 'quiz'; heading: string; sub: string; items: QuizItem[] };

export interface PointCopy {
  title: string;
  subtitle: string;
  tabs: { label: string; section: Section }[];
}

export const GBG_VERIFY = 'Times and rules can change. Please verify on the day.';

export const GBG_CTA = {
  line: 'Get around Seoul with KOIN: tickets, rides and translated receipts in one app.',
  button: 'Get KOIN',
  comingSoon: 'The download link is coming soon!',
};

const month = new Date().getMonth(); // 0-11
function hoursNow() {
  const i = month >= 5 && month <= 7 ? 2 : month >= 2 && month <= 4 ? 1 : month >= 8 && month <= 9 ? 1 : 0;
  return facts.hours[i];
}

function hoursLines(): string[] {
  const h = hoursNow();
  return [
    `Open ${h.open}–${h.close} (${h.months}). Last entry ${h.lastEntry}.`,
    `Closed on ${facts.closedDay}s.`,
  ];
}

export const GBG_POINTS: Record<string, PointCopy> = {
  gate: {
    title: 'Gwanghwamun Gate',
    subtitle: 'The main gate of Gyeongbokgung Palace',
    tabs: [
      {
        label: 'Today',
        section: {
          kind: 'info',
          title: 'Today at Gyeongbokgung',
          lines: [
            ...hoursLines(),
            `Royal guard ceremony: ${facts.ceremony.guardChange.join(' and ')} (${facts.ceremony.length}).`,
          ],
          note: facts.ceremony.note,
        },
      },
      {
        label: 'Ask',
        section: {
          kind: 'ask',
          heading: 'Handy phrase',
          sub: 'Tap a card and show it to a guard or staff member.',
          items: [
            {
              ko: '수문장 교대식은 어디서 해요?',
              roman: 'Sumunjang gyodaesik-eun eodiseo haeyo?',
              en: 'Where is the guard-changing ceremony?',
              why: 'The spot can change, so asking is the safest way.',
            },
          ],
        },
      },
    ],
  },
  ticket: {
    title: 'Ticket Office',
    subtitle: 'Tickets, ages and hanbok rules',
    tabs: [
      {
        label: 'Tickets',
        section: {
          kind: 'info',
          title: 'Tickets',
          lines: [
            `Foreign adults (19–64): ${facts.tickets.foreignAdult.replace(' (ages 19-64)', '')}.`,
            `Free: ${facts.tickets.free}.`,
            `Also available: ${facts.tickets.combined}.`,
          ],
          note: GBG_VERIFY,
        },
      },
      {
        label: 'Hanbok check',
        section: {
          kind: 'quiz',
          heading: 'Hanbok check',
          sub: 'Wearing hanbok means free entry. Which outfits count? Tap your answer.',
          items: [
            { text: 'Jeogori (top) + hanbok skirt', ok: true, why: 'A top and a skirt both in hanbok style counts.' },
            { text: 'Jeogori (top) + hanbok pants', ok: true, why: 'Hanbok pants with a jeogori counts too.' },
            { text: 'Jeans + jeogori', ok: false, why: 'The bottom has to be hanbok as well.' },
            { text: 'Hanbok bottom + plain T-shirt', ok: false, why: 'You need a jeogori on top.' },
            { text: 'Durumagi (long coat) only', ok: false, why: 'A coat alone is not enough.' },
          ],
        },
      },
      {
        label: 'Ask',
        section: {
          kind: 'ask',
          heading: 'At the counter',
          sub: 'Show a card to the staff.',
          items: [
            { ko: '표 한 장 주세요.', roman: 'Pyo han jang juseyo.', en: 'One ticket, please.', why: 'Say the number of tickets you need.' },
            {
              ko: '한복 대여는 어디서 해요?',
              roman: 'Hanbok daeyeo-neun eodiseo haeyo?',
              en: 'Where can I rent hanbok?',
              why: 'Rental shops are near the palace, not inside it.',
            },
          ],
        },
      },
    ],
  },
  hall: {
    title: 'Geunjeongjeon Hall',
    subtitle: 'The main throne hall',
    tabs: [
      {
        label: 'Scan',
        section: {
          kind: 'scan',
          heading: 'Scan what you see',
          items: [
            {
              label: '勤政殿',
              caption: 'Plaque above the hall',
              title: 'Geunjeongjeon (근정전)',
              lines: ['“Hall of Diligent Governance”.', 'Kings held major ceremonies and met officials here.'],
            },
            {
              label: '품계석',
              caption: 'Rows of small stones in the courtyard',
              title: 'Rank stones (품계석)',
              lines: ['Officials stood beside the stone that matched their rank.', 'Civil officials stood on one side, military on the other.'],
            },
            {
              label: '안내판',
              caption: 'Information board',
              title: 'Information board',
              lines: [`Free English tours: ${facts.englishTour.times.join(', ')}.`, `Meet at the ${facts.englishTour.where}. ${facts.englishTour.note}.`],
            },
          ],
        },
      },
      {
        label: 'Free tour',
        section: {
          kind: 'info',
          title: 'Free English tour',
          lines: [
            `Times: ${facts.englishTour.times.join(', ')}.`,
            `Meeting point: ${facts.englishTour.where}.`,
            `${facts.englishTour.note}.`,
          ],
          note: GBG_VERIFY,
        },
      },
    ],
  },
  pavilion: {
    title: 'Gyeonghoeru Pavilion',
    subtitle: 'A banquet pavilion on a pond',
    tabs: [
      {
        label: 'Ask',
        section: {
          kind: 'ask',
          heading: 'What to ask',
          sub: 'Tap a card and show it.',
          items: [
            { ko: '사진 좀 찍어 주실래요?', roman: 'Sajin jom jjigeo jusillaeyo?', en: 'Could you take a photo of us?', why: 'Hand over your phone and point at the view.' },
            { ko: '화장실 어디예요?', roman: 'Hwajangsil eodi-yeyo?', en: 'Where is the toilet?', why: 'Toilets are marked on the palace map.' },
            { ko: '근처에 식당 있어요?', roman: 'Geuncheo-e sikdang isseoyo?', en: 'Is there a restaurant nearby?', why: 'Food places are outside the palace gates.' },
          ],
        },
      },
      {
        label: 'Photo spots',
        section: {
          kind: 'info',
          title: 'Photo tips',
          lines: ['Stand by the pond to catch the pavilion’s reflection.', 'Go early in the morning for fewer people.', 'Hanbok colors look great against the grey stone.'],
        },
      },
    ],
  },
  alley: {
    title: 'Restaurant Alley',
    subtitle: 'Lunch after the palace',
    tabs: [
      {
        label: 'Scan menu',
        section: {
          kind: 'scan',
          heading: 'Scan the menu board',
          items: [
            { label: '비빔밥', caption: 'Menu board', title: 'Bibimbap (비빔밥)', lines: ['Rice with mixed vegetables and egg, stirred with chili paste.', 'Ask for less spicy if you like.'] },
            { label: '된장찌개', caption: 'Menu board', title: 'Doenjang-jjigae (된장찌개)', lines: ['Soybean paste stew with tofu and vegetables.', 'Usually comes with rice and side dishes.'] },
            { label: '냉면', caption: 'Menu board', title: 'Naengmyeon (냉면)', lines: ['Cold buckwheat noodles in a tangy broth.', 'Refreshing in summer.'] },
          ],
        },
      },
      {
        label: 'Ask',
        section: {
          kind: 'ask',
          heading: 'At the table',
          sub: 'Show a card to the staff.',
          items: [
            { ko: '덜 맵게 해 주세요.', roman: 'Deol maepge hae juseyo.', en: 'Less spicy, please.', why: 'A very helpful phrase for many dishes.' },
            { ko: '물 좀 주세요.', roman: 'Mul jom juseyo.', en: 'Some water, please.', why: 'Water is usually free and self-service.' },
            { ko: '계산해 주세요.', roman: 'Gyesan-hae juseyo.', en: 'The bill, please.', why: 'You often pay at the front counter.' },
          ],
        },
      },
    ],
  },
};
