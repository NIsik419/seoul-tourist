# Walk Hongdae Before You Go

KOIN 홍보용 웹 3D 투어. 폰 브라우저에서 홍대 거리 한 블록을 3분 동안 걸어보는 싱글플레이 체험입니다.

## 로컬 실행

Node 20 이상이 필요합니다.

```bash
npm install
npm run dev
```

- PC: 터미널에 나온 `http://localhost:5173` 접속 → WASD / 방향키로 이동
- 폰: 같은 와이파이에서 터미널에 나온 `Network` 주소 접속 → 화면 왼쪽을 드래그해 이동
- 가게 입구 앞 링 안에 들어가면 오른쪽 아래에 **Enter** 버튼이 뜹니다 (버스킹 무대는 **Watch**). PC 는 Enter 키 / Esc 로 나오기.

## 투어 구성

| 순서 | 스팟 | 체험 |
|---|---|---|
| 1 | Cosmetics Shop | 가상 브랜드 존 뒷벽 + 탭 3개: ① 상품 스캔 → 영어 카드 ② 한글 영수증 스캔 → 영어 내역(1+1·세금환급 예시) ③ 직원에게 물어볼 말 카드(한글·발음·영어, 크게 보여주기). 각 단계 끝에 KOIN 앱 유도 |
| 2 | Variety Store | 60초 · ₩10,000 여행 필수품 담기 → 점수 + 쿠폰 미리보기 |
| 3 | K-BBQ Restaurant (삼겹살) | 한글 벽 메뉴판 탭 → KOIN 스캔 → 영어 메뉴 + 주문 → 한글 영수증 → 스캔 → 영어 내역·1/N 정산·팁 안내 |
| 4 | Photo Booth | 포즈 4번 → KOIN 표기·링크가 들어간 4컷 → 공유/저장 |
| 5 | Busking Stage | 관객석에서 공연 보기 (WebAudio 배경음) |

5곳을 다 들르면 마무리 화면(다녀온 곳, 4컷, **Get KOIN**)이 뜹니다. 마무리 화면의 **Next: Gyeongbokgung Palace** 버튼(또는 주소 뒤 `?region=gbg`)으로 두 번째 지역을 걸을 수 있습니다.

### 두 번째 지역: 경복궁 (5곳, 남→북)

광화문 앞(Today 시간표) → 매표소(입장·한복 규칙 + Hanbok check 퀴즈) → 근정전(현판·품계석·안내판 스캔 카드, 무료 영어 해설) → 경회루(물어볼 말: 사진·화장실·식당) → 궁 밖 식당 골목(메뉴 스캔 + "덜 맵게 해 주세요"). 설계는 `docs/gyeongbokgung-plan.md`, 진행 상황은 `docs/gyeongbokgung-status.md`.

거리에는 한글 네온 간판, 붕어빵·호떡 노점, 편의점 파라솔 테이블, 골목 벽화, 전구 줄, 행인이 있고,
소리(거리 웅성거림, 무대에 가까워질수록 커지는 버스킹, 가게 안 K-pop 풍 배경음)는 첫 탭 이후에 나옵니다.
오른쪽 위 🔊 로 끌 수 있습니다. 소리는 전부 코드로 만든 것이라 음원 파일·저작권 걱정이 없습니다.

### 3D 모델로 바꿀 때 (Meshy 등)

지금 캐릭터·상품·노점·건물은 임시 도형입니다. 실제 홍대 거리·드럭스토어 사진을 참고 자료로 모아 두고
그 분위기에 맞춰 생성하면 결과가 훨씬 가까워집니다 (사진 속 상호·로고는 생성물에 넣지 않기).
교체 위치는 각 파일 맨 위 주석에 적혀 있습니다. Meshy 무료 플랜 결과물은 CC BY 라 화면 어딘가에 표기가 필요합니다.

## 팀이 채워야 하는 값

전부 코드 한 곳만 바꾸면 됩니다.

| 무엇 | 위치 | 지금 |
|---|---|---|
| KOIN 앱 주소 (App Store / Google Play / 웹) | `src/config.ts` `KOIN_LINKS` | 비어 있음 → "coming soon" 안내 |
| 4컷 사진 아래 KOIN 로고 | `public/brand/koin-logo.png` 넣고 `src/config.ts` `BRAND.logoUrl` | 글자 "KOIN" |
| AI 카메라 소개 문구 | `src/interiors/cosmeticsData.ts` `SCAN_FOOTNOTE` | 데모라고만 표기 |
| 화장품 가게 탭 문구·영수증 예시·물어볼 말·앱 유도 문구 | `src/interiors/cosmeticsCopy.ts` | 데모 문구. KOIN 실제 기능에 맞게 교체 |
| 경복궁 화면 문구·앱 유도 | `src/scenes/gyeongbokgung/gbgCopy.ts` | 데모 문구 (팀 확인 필요) |
| 경복궁 운영 시간·입장료·한복 규칙·해설 시간 | `src/scenes/gyeongbokgung/gbg.facts.json` | 팀 요약값. **방문 전 공식 안내로 재확인** |
| 고깃집 메뉴·영수증 문구·가격 | `src/interiors/restaurantData.ts` | 가상 가게(삼겹살집)·예시 가격. 실제 KOIN 인식 결과로 교체 |
| 쿠폰 미리보기 문구 | `src/minigames/varietyItems.ts` `COUPON_PREVIEW` | "Preview only. This is not a real coupon." |
| 공유 미리보기 이미지 | `public/og.jpg` (1200×630) | 게임 화면으로 만든 임시 이미지 |

배포 결과물 확인:

```bash
npm run build
npm run preview
```

## Cloudflare Pages 배포

### 방법 A. Git 연동 (권장)

1. 이 폴더를 GitHub 저장소로 push
2. Cloudflare 대시보드 → **Workers & Pages** → **Create** → **Pages** → **Connect to Git**
3. 빌드 설정:

   | 항목 | 값 |
   |---|---|
   | Framework preset | `None` (또는 `Vite`) |
   | Build command | `npm run build` |
   | Build output directory | `dist` |
   | Environment variable | `NODE_VERSION` = `22` |
   | Environment variable | `SITE_URL` = 실제 주소 (예: `https://hongdae.example.com/`) |

   `SITE_URL` 은 공유 미리보기 이미지(`og:image`)를 절대 주소로 만드는 데 씁니다. 없으면 Pages 가 주는
   `CF_PAGES_URL`(배포마다 다른 주소)을 쓰고, 그것도 없으면(로컬 빌드) 상대 경로가 됩니다.

4. **Save and Deploy**. 이후 main 에 push 할 때마다 자동 배포되고, PR 마다 미리보기 URL 이 생깁니다.

### 방법 B. 직접 업로드 (Wrangler CLI)

```bash
npm run build
npx wrangler pages deploy dist --project-name koin-hongdae-walk
```

처음 실행하면 브라우저로 Cloudflare 로그인을 요청합니다.

### 캐시

`public/_headers` 가 빌드 시 `dist/_headers` 로 복사되어 Cloudflare 가 적용합니다.
해시가 붙은 `/assets/*` 는 1년 캐시, `index.html` 은 기본값(매번 재검증)이라 배포 즉시 반영됩니다.

## 인스타그램 공유 전 확인할 것

- iOS / Android 인스타그램 앱에서 DM 으로 링크를 보내 인앱 브라우저로 직접 열어보기
- 가로·세로 모드 모두 조이스틱과 Enter 버튼이 노치·홈 바에 가리지 않는지
- 배포 주소를 카카오톡·인스타 DM 에 붙여 미리보기 이미지가 뜨는지 (`SITE_URL` 설정 필요)
- 4컷 저장: 인앱 브라우저는 다운로드가 막힐 수 있어 "길게 눌러 저장" 안내를 같이 띄움. 실제로 저장되는지
- iOS 무음 모드에서 버스킹 소리 (무음이면 안 나는 게 정상)

## 구조

[CLAUDE.md](CLAUDE.md) 의 "폴더 구조" 참고.
