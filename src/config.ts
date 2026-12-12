// 튜닝 값은 전부 여기에 모은다. 단위: 미터, 초.

export const STREET = {
  /** 거리 전체 길이 (X축) */
  length: 80,
  /** 가운데 보행 도로 폭 */
  roadWidth: 8,
  /** 양쪽 인도 폭 */
  sidewalkWidth: 3,
} as const;

/** 건물 정면이 시작되는 z 값 (양쪽 대칭) */
export const BUILDING_FRONT_Z = STREET.roadWidth / 2 + STREET.sidewalkWidth;

export const PLAYER = {
  speed: 4.5,
  radius: 0.35,
  turnSpeed: 12,
  startX: -35,
  /** 이동 가능 범위 */
  minX: -38,
  maxX: 38,
  maxAbsZ: BUILDING_FRONT_Z - 0.4,
} as const;

export const CAMERA = {
  fov: 55,
  /** 캐릭터 뒤쪽 거리 */
  distance: 7.8,
  height: 7.6,
  /** 캐릭터보다 살짝 앞을 바라봄 */
  lookAhead: 3,
  lookHeight: 0.6,
  /** 클수록 빨리 따라붙음 */
  followSharpness: 6,
} as const;

export const SPOT = {
  /** 이 반경 안에 들어오면 Enter 버튼 노출 */
  triggerRadius: 2.2,
  /** 입구 앞 트리거 지점이 건물에서 떨어진 거리 */
  triggerOffset: 1.6,
} as const;

export const RENDER = {
  maxPixelRatio: 2,
  /** 이 DPR 이상이면 안티앨리어싱 끔 (고해상도 폰은 체감 차이 적고 비용 큼) */
  antialiasBelowDpr: 2,
  fogNear: 45,
  fogFar: 110,
  sky: 0x9fd3f2,
} as const;

/** 가게 내부·버스킹 관람 등 "체험" 화면 공통 */
export const EXPERIENCE = {
  /** 화면 전환 페이드 (한쪽 방향) */
  fadeMs: 250,
  /** 이 거리(px) 이상 움직이면 탭이 아니라 드래그로 본다 */
  tapSlopPx: 12,
} as const;

export const COSMETICS = {
  /** "Scan with KOIN" 스캔 연출 시간 */
  scanMs: 1100,
  /** 선반 칸 크기 */
  cellW: 0.66,
  cellH: 0.62,
  /** 가장 아래 선반 높이 */
  shelfBaseY: 0.55,
  /** 고른 상품이 앞으로 나오는 거리 / 확대 배율 */
  pickForward: 0.45,
  pickScale: 1.25,
} as const;

export const AUDIO = {
  /** 거리 웅성거림 볼륨 */
  streetAmbience: 0.5,
  /** 거리에서 버스킹이 들리기 시작하는 거리(m)와 무대 바로 앞 볼륨 */
  buskingHearRadius: 38,
  buskingNear: 0.7,
} as const;

export const VARIETY = {
  cellW: 0.56,
  cellH: 0.58,
  shelfBaseY: 0.3,
} as const;

/**
 * KOIN 앱 링크. 비어 있으면 "Get KOIN" 버튼이 "곧 공개" 안내만 띄운다.
 * TODO(팀): 실제 App Store / Google Play / 웹 주소를 넣는다.
 */
export const BRAND = {
  /**
   * 4컷 사진 아래 KOIN 로고. 비어 있으면 글자 "KOIN" 으로 그린다.
   * TODO(팀): 로고 PNG(투명 배경, 가로형)를 public/brand/koin-logo.png 에 넣고 'brand/koin-logo.png' 로 바꾼다.
   */
  logoUrl: '',
} as const;

export const KOIN_LINKS = {
  appStore: '',
  playStore: '',
  web: '',
} as const;

export const PHOTO = {
  shots: 4,
  /** 카운트다운 숫자 하나 길이 (3-2-1) */
  countStep: 0.7,
  /** 찍고 다음 컷 고르기까지 쉬는 시간 */
  afterShot: 0.6,
  /** 카메라 거리, 사진 안에 들어갈 캐릭터 높이 범위 */
  cameraDistance: 6,
  subjectBottom: -0.05,
  subjectTop: 2.95,
} as const;

/** 거리(짧아진 80m) 안쪽에 있는 x 인가? 옛 좌표로 박아 둔 소품을 걸러낼 때 */
export const inStreet = (x: number): boolean => Math.abs(x) <= STREET.length / 2 - 2;

export type QualityTier = 'low' | 'mid' | 'high';

/**
 * 성능 등급별 렌더 옵션 (src/render/quality.ts 가 등급을 고름).
 * - shadowMap: 실시간 그림자 해상도 (0 = 끄고 캐릭터 밑 원판만)
 * - bloom: 후처리 번짐 (높은 등급만). 낮은 등급은 간판 뒤에 깔리는 헤일로 판으로 대신함
 * - maxTexture: 외부 이미지 텍스처 한 변 상한 (모바일 메모리)
 */
export const QUALITY = {
  /** 1.5초 평균 FPS 가 이 아래로 두 번 연속 나오면 한 단계 내림 */
  minFps: 40,
  low: { shadowMap: 0, bloom: false, halo: true, pixelRatio: 1.5, maxTexture: 1024, fill: false },
  mid: { shadowMap: 1024, bloom: false, halo: true, pixelRatio: 2, maxTexture: 1536, fill: true },
  high: { shadowMap: 2048, bloom: true, halo: false, pixelRatio: 2, maxTexture: 2048, fill: true },
} as const;

/** 조명·톤 (거리 씬). 색은 해 질 녘이 아니라 맑은 오후 기준 */
export const LIGHTING = {
  /** 톤 매핑 노출. 색 보존형(Neutral)이라 1 에서 기존 색감과 거의 같고 밝은 곳만 눌러 줌 */
  exposure: 1.0,
  hemiSky: 0xeaf4ff,
  hemiGround: 0xb9a88f,
  hemiIntensity: 1.5,
  sun: 0xfff1d6,
  sunIntensity: 1.9,
  sunPos: [-20, 20, 8] as [number, number, number],
  /** 해 반대쪽에서 그늘을 살짝 채우는 차가운 빛 (낮은 등급은 끔) */
  fill: 0xbfd6ff,
  fillIntensity: 0.35,
  /** 그림자 카메라가 플레이어 주변 이 반경(m)만 덮는다 */
  shadowRadius: 16,
  shadowDarkness: 0.85,
  /** 번짐: 네온 재질에 곱하는 밝기(1 초과분만 번짐) / 강도 / 반경 / 임계 */
  neonBoost: 2.4,
  bloomStrength: 0.5,
  bloomRadius: 0.55,
  bloomThreshold: 1.0,
} as const;
