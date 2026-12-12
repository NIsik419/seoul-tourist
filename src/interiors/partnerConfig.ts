/**
 * 제휴 식당 데이터: 간판·입간판 그림 주소와 쿠폰 문구를 코드 밖(public/partner.json 또는 DB 가 만든 JSON)에서 바꿔 끼운다.
 * 서버 코드 없음: 정적 JSON 한 개만 읽는다. 읽기 실패하면 아래 기본값(가상 상호)을 쓴다.
 * 그림 주소(signUrl, standeeUrl)는 https 만 허용. 실제 브랜드 로고·실존 인물 얼굴이 든 이미지는 쓰지 않는다.
 * TODO(팀 확인): 쿠폰 조건·문구는 예시.
 */
export interface PartnerConfig {
  /** 가게 이름 (영문 / 한글) */
  name: string;
  ko: string;
  /** 안쪽 벽 간판 그림 주소 (5.3 : 1, 1024×192 권장). 없으면 코드 그림 */
  signUrl?: string;
  /** 입구 입간판 그림 주소 (1 : 2, 512×1024 권장). 없으면 코드 그림 */
  standeeUrl?: string;
  coupon: { title: string; ko: string; lines: string[] };
}

export const partner: PartnerConfig = {
  name: 'Pork Belly House',
  ko: '삼겹살집',
  coupon: {
    title: 'KOIN Friend Coupon',
    ko: '쿠폰 · 음료 1병 서비스',
    lines: [
      'Show this screen to the staff and get one free soft drink with your meal.',
      'Valid for one table. Ask the staff: "쿠폰 있어요" (I have a coupon).',
      'Demo text: the real coupon rules come from the partner restaurant.',
    ],
  },
};

let loading: Promise<void> | null = null;

/** public/partner.json 을 한 번 읽어 partner 에 덮어쓴다. 없거나 깨졌으면 조용히 기본값 유지 */
export function loadPartnerConfig(): Promise<void> {
  loading ??= fetch(`${import.meta.env.BASE_URL}partner.json`)
    .then((r) => (r.ok && (r.headers.get('content-type') ?? '').includes('json') ? r.json() : null))
    .then((j: Partial<PartnerConfig> | null) => {
      if (!j || typeof j !== 'object') return;
      if (typeof j.name === 'string') partner.name = j.name.slice(0, 40);
      if (typeof j.ko === 'string') partner.ko = j.ko.slice(0, 40);
      if (typeof j.signUrl === 'string') partner.signUrl = j.signUrl;
      if (typeof j.standeeUrl === 'string') partner.standeeUrl = j.standeeUrl;
      const c = j.coupon;
      if (c && typeof c.title === 'string' && Array.isArray(c.lines)) {
        partner.coupon = { title: c.title, ko: typeof c.ko === 'string' ? c.ko : '', lines: c.lines.filter((l) => typeof l === 'string').slice(0, 5) };
      }
    })
    .catch(() => {
      /* 기본값 유지 */
    });
  return loading;
}
