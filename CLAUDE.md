# KOIN — Walk Hongdae Before You Go

외국인 여행객이 인스타그램 링크로 들어와 폰 브라우저에서 **3분 안에** 끝내는 싱글플레이 웹 3D 투어.
홍대 거리 한 블록을 걸으며 가게 입구·버스킹 무대를 미리 둘러본다. KOIN 홍보용.

## 스택
- Vite + TypeScript + three.js. **React 등 UI 프레임워크 쓰지 않음.** UI 는 순수 DOM + CSS.
- 정적 빌드만 (`dist/`) → Cloudflare Pages. 서버 코드·API 호출 없음.

## 절대 규칙
1. **UI 문구는 영어.** 코드 주석·문서는 한국어 OK.
2. **실제 브랜드 이름·로고 금지.** 코드, 텍스처, 간판, 파일명, 커밋 메시지 모두. 일반 명사 또는 아래 **패러디 상호**만 쓴다: OLIVE TOWN(화장품, 그린), DASO(생활용품, 레드), 4-Cut Photo Studio. 실제 로고 모양·광고 모델 얼굴은 흉내 내지 않고 가상으로 그린다. `reference/` 그림은 커밋하지 않는다(.git/info/exclude).
3. **멀티플레이·로그인·서버 저장 없음.** 진행 상태는 메모리에만 (`src/tour/tour.ts`). localStorage 도 꼭 필요할 때만.
4. **모바일 성능 우선.** 인스타그램 인앱 브라우저(iOS WKWebView / Android WebView)에서 돌아가야 함.
5. **모듈별 파일 분리**: player / controls / world / ui (+ tour). 한 파일이 여러 역할을 하지 않게.

## 폴더 구조
```
src/
  main.ts            # 부트스트랩: renderer, scene 조립, 루프, 리사이즈, Enter 처리. 가게·경복궁·지하철은 동적 import(첫 화면 번들 ↓, 한가할 때 미리 받음), 첫 프레임 전 compileAsync
  config.ts          # 튜닝 값 전부 (거리 크기, 속도, 카메라, 렌더 옵션)
  player/
    player.ts        # 캐릭터 이동·회전. GLB 교체 시 body 그룹만 바꿈
    cameraRig.ts     # 3인칭 추적 카메라 (진행 방향 +x 고정)
    avatar.ts        # 사진 부스 포즈 캐릭터 (어깨·팔꿈치 관절, 포즈 프리셋, 이모지 소품)
    outfit.ts        # 캐릭터 몸 (reference 캐릭터 시트: Alex / Sara / Minho 변형) — player·avatar·NPC 공용
  controls/
    input.ts         # InputSource 인터페이스 + InputManager (입력 합치기)
    keyboard.ts      # PC: WASD / 방향키
    joystick.ts      # 모바일: 화면 왼쪽 플로팅 조이스틱
  world/
    shopFront.ts     # 통유리 오픈 파사드 (OLIVE TOWN / DASO / 4컷 사진관): 간판 띠·차양·유리·안쪽 그림
    street.ts        # 바닥, 인도, 임시 건물 (InstancedMesh) + 건물 배치 buildingLayout()
    signs.ts         # 한글 네온 세로·가로 간판 (아틀라스 1장 + 합친 메쉬 1개 = 드로우콜 1)
    mural.ts         # 버스킹 광장 골목 벽화 (코드로 그린 그래피티)
    buskingPlaza.ts  # 버스킹 광장: 바닥에 그린 원형 무대, 곡선 나무 관람석, 박스 벤치, 가로수, 파란 표지판·분홍 CCTV 기둥
    stalls.ts        # 붕어빵·호떡 노점, 편의점 + 파라솔 테이블, 충돌 원(Obstacle)
    mergeStatic.ts   # 움직이지 않는 소품을 재질별로 합쳐 드로우콜 절약
    foodArt.ts       # 길거리 음식 일러스트 (캔버스로 직접 그림, 사진·외부 이미지 없음)
    bbqFront.ts      # 1층이 활짝 열린 고깃집 겉모습 (건물에 판 홈 안쪽: 드럼통 불판·덕트·차양·칠판 메뉴)
    materials.ts     # 단색 재질 공유 (여러 소품 그룹을 mergeStatic 으로 한 번에 합치려고)
    menuBoards.ts    # 식당 메뉴 입간판 + 벽 음식 포스터 (아틀라스 1장, 드로우콜 1)
    sky.ts           # 해 질 녘 하늘 그라데이션(배경 텍스처) + 안개 색
    facades.ts       # 모듈식 건물 정면: 위층 4종 + 1층 가게 앞 4종 (켜진 창문은 emissiveMap)
    streetProps.ts   # 전봇대·전선·전단지, 볼라드, 스쿠터, 플라스틱 의자, 쓰레기 봉투, 풍선 간판, 포장마차
    stringLights.ts  # 길 위 전구 줄 (카메라 높이보다 위)
    pedestrians.ts   # 오가는 행인 (InstancedMesh 2개)
    spots.ts         # 스팟 데이터(SPOTS) + 입구/무대 임시 도형 + 바닥 링
    guideArrow.ts    # 다음 목적지를 가리키는 바닥 셰브론
  tour/
    tour.ts          # 방문 상태, 다음 목적지, 근처 스팟 판정
  interiors/         # Enter/Watch 로 들어가는 "체험" 화면 (3D 쪽)
    experience.ts    # Experience 인터페이스 (scene, camera, enter/leave/update/resize)
    host.ts          # 열기/닫기 + 페이드 전환. 열려 있으면 main 루프가 체험 scene 을 그림
    room.ts          # 가게 내부 공통: 방(바닥·벽·조명) + 칸 수 바뀌는 선반(가격 레일) + 카메라 맞춤
    drugstoreDecor.ts # 화장품 가게 소품: 1+1·세일 스티커, 테스터 줄 + BEST 헤더, 장바구니
    tapPicker.ts     # 캔버스 탭 → 3D 물체 선택 (Raycaster 는 visible 무시: 숨긴 건 targets 에서 빼기)
    walkShop.ts      # 걸어 다니는 매장 공통 틀: 캐릭터 이동, 쿼터뷰 카메라, [E] 프롬프트+하이라이트, 탭 레이캐스트, 레이저 스캔 → 카드
    oliveTown.ts     # OLIVE TOWN(가상 K-뷰티) 내부: 통유리 벽, 마스크팩 벽, BEST RANKING 진열대, 계산대, NPC, 핵심 아이템 3개
    productArt.ts    # 진열 상품 포장 그림 도구(마스크팩 파우치·과자 봉지·배지 일러스트, 가상 이름). 마스크팩 벽·과자 벽·핵심 상품 라벨이 공유
    oliveArt.ts      # OLIVE TOWN 그림들(타일·마스크팩 벽·간판·창밖 거리·상품 라벨) 전부 캔버스로 그림
    oliveData.ts     # 핵심 아이템 3개 + 택스 리펀 안내 문구 (가상 상품, 예시 가격: 팀 확인 필요)
    shopKit.ts       # 걷는 매장 공통 껍데기: 방(바닥·벽·통유리·창밖 거리), 걸이 간판, 화장대, 바구니, NPC
    dasoShop.ts      # DASO(가상 생활용품·기념품) 내부: 과자 벽, KOREAN SOUVENIR 진열대, 셀프 계산대, 핵심 아이템 3개
    dasoArt.ts       # DASO 그림들(과자 벽·간판·스티커·키오스크 화면)
    dasoData.ts      # DASO 핵심 아이템 3개 + 셀프 계산 안내 (가상 상품, 예시 가격: 팀 확인 필요)
    textureSlot.ts   # assets/textureSlots.ts 재수출. 진열 텍스처 교체 자리: public/textures/<폴더>/<이름>.webp 가 있으면 코드 그림을 대체 (docs/texture-slots.md)
    glbSlot.ts       # 핵심 아이템 GLB 교체 자리: public/models/olive-<id>.glb 가 있으면 코드 모양을 대체
    productCatalog.json # 진열 상품 56종(가상, 매장·모양·색·이름). 벽·선반 그림·교체 슬롯(products/<slot>)·프롬프트 문서의 단일 기준
    productCatalog.ts   # 위 JSON 의 타입·조회
    productWall.ts   # 진열 벽(마스크팩/과자) 그림: 줄마다 모양(파우치·상자·단지·병·봉지·컵)·크기를 섞고, 이미지가 있는 상품만 그 자리를 덮음
    shelfProducts.ts # 가운데 진열대 상품: 상품 16종 아틀라스 1장 + 모양 다른 3D 도형 (재질 1개 → 드로우콜 1)
    cosmetics.ts     # (옛) 선반 탭 방식 화장품 가게. OLIVE TOWN 으로 대체돼 지금은 연결 안 됨
    cosmeticsData.ts # 상품 데이터(한글 라벨/영어 설명) + 데모 문구(팀 확인 필요)
    cosmeticsCopy.ts # 화장품 가게 새 문구 한곳에: 탭·앱 유도(CTA)·영수증 데이터·물어볼 말 카드 (팀 확인 필요)
    drugstoreWall.ts # 화장품 가게 뒷벽: 가상 브랜드 존 5개, 네임플레이트, 모델 광고(그림), 기울어진 테스터 트레이, LED 헤더, CCTV
    variety.ts       # (옛) 생활용품 가게 + 예산 미니게임. DASO 로 대체돼 지금은 연결 안 됨
    partnerRestaurant.ts # 제휴 식당(가상 삼겹살집) 걷는 내부: 한글 벽 메뉴판 [E] → RestaurantUi(영어 메뉴·주문·영수증), 입구 입간판 쿠폰. 간판·입간판·쿠폰은 partnerConfig 데이터
    partnerConfig.ts # 제휴 식당 데이터(이름·간판/입간판 https 그림 주소·쿠폰 문구). public/partner.json 을 읽어 덮어씀, 실패하면 기본값
    restaurant.ts    # 고깃집 내부: 한글 메뉴판 탭 → 영어 메뉴·주문 → 한글 영수증 → 영어 내역 (KOIN 인식 데모)
    restaurantData.ts # 메뉴·영수증 데이터 (가상 가게, 예시 가격: 팀 확인 필요)
    photoStudio.ts   # 4컷 사진관(가상) 내부: 소품 진열대, 키오스크(프레임·결제 안내), 부스 3칸, 스트립 포스터 벽. 부스 [E] → PhotoBooth 를 위에 열고(ctx.open) 끝나면 돌아옴
    studioArt.ts     # 사진관 그림들(간판·스트립 벽·커튼·번호판·키오스크 화면)
    studioData.ts    # 소품 2개 + 키오스크 데이터 (가상, 예시 가격: 팀 확인 필요)
    subwayStation.ts # 지하철 표 끊기(홍대입구역 대합실): 노선도·발권기 한글 화면 스캔 → 개찰구. 경복궁 마무리 화면의 "Next" 로 열림 (?region=subway 로 바로 열기)
    subwayArt.ts     # 역 그림들(노선도·발권기 화면·승강장·간판)
    subwayData.ts    # 노선도/발권기/개찰구 카드 데이터 (요금·노선은 예시, 팀 확인 필요)
    photoBooth.ts    # 사진 부스: 포즈 → 3-2-1 → 4컷 촬영 → 스트립 → 공유
    busking.ts       # 버스킹 Watch: 거리 씬 그대로, 카메라만 관객석으로
    buskerMusic.ts   # WebAudio 로 만든 배경음 (파일 없음, 탭 이후에만 재생)
  minigames/         # 게임 규칙만 (DOM·3D 없음)
    budgetGame.ts    # 60초 · ₩10,000 여행 필수품 담기: 상태, 점수, 등급
    varietyItems.ts  # 상품 데이터 + 쿠폰 미리보기 문구(팀 확인 필요)
  audio/             # 소리 (파일 없음, 전부 WebAudio 로 생성. 첫 탭 이후에만)
    engine.ts        # AudioContext 하나, 채널(ambience/busking/shop) 볼륨, 음소거, 탭 숨김 시 정지
    music.ts         # 반복 음악: 버스킹 아르페지오, 가게 K-pop 풍 신스팝 (자작 패턴)
    ambience.ts      # 거리 웅성거림
  photo/             # 사진 처리 (DOM UI 없음)
    capture.ts       # 렌더 직후 캔버스 영역 잘라내기 (preserveDrawingBuffer 불필요)
    strip.ts         # 4컷 스트립 합성 + 프레임 색 + KOIN 표기
    share.ts         # Web Share(파일) / 다운로드. 인앱은 "길게 눌러 저장" 병행
  scenes/gyeongbokgung/  # 경복궁 지역 (홍대 마무리 화면의 "Next" 버튼, 또는 ?region=gbg 로 바로 열기). 설계: docs/gyeongbokgung-plan.md
    region.ts        # 장면: 광화문·매표소·근정전·경회루·식당 골목 (저폴리, 오전 10시 고정 조명), 스팟 5개, 충돌 원
    roof.ts          # 한옥 지붕 생성기 (처마 모서리를 들어 올린 우진각)
    gbgPoint.ts      # 지점 체험(Experience): 탭 + 정보/스캔/물어볼 말/한복 퀴즈 카드
    gbgCopy.ts       # 경복궁 화면 문구 한곳에 (KOIN 기능 문구는 팀 확인 필요)
    gbg.facts.json   # 운영 시간·입장료·한복 규칙 등 사실 데이터 (출처·확인일 포함, 방문 전 재확인)
  render/            # 렌더 품질 (장면 로직과 분리)
    quality.ts       # 성능 등급(low/mid/high) 판정 + FrameGovernor(프레임 낮으면 한 단계씩 내림). ?quality=low|mid|high 로 강제
    lighting.ts      # 거리 조명: 반구광 + 해(그림자, 플레이어 따라다니는 작은 영역) + 보조광. 그림자 표시 도우미
    postfx.ts        # 번짐(bloom) 후처리. 높은 등급만 동적 import (낮은 등급은 청크 다운로드도 없음)
  scripts/           # npm run textures(원본→WebP), npm run prompts(힉스필드 프롬프트 문서), 빌드 때 textures/manifest.json 생성
  assets/
    textureSlots.ts  # 교체 이미지 로더: textures/manifest.json 으로 있는 파일만 요청, 큰 이미지는 등급별 상한으로 축소, 아틀라스 칸 교체
  links.ts           # KOIN 앱 주소(기기별), 이 페이지 주소
  ui/
    placesMenu.ts    # 장소 메뉴(첫 화면 + HUD 📍 버튼): 홍대 거리·매장·경복궁·지하철로 바로 이동. 순서 흐름은 그대로
    hud.ts           # 진행도, 안내 문구, Enter/Watch 버튼, 토스트
    miniMap.ts       # 왼쪽 위 미니맵 + 지역 이름 (Hongdae Street / 홍대 걷고싶은거리)
    experienceFrame.ts # 체험 화면 공통 틀: Exit 버튼, 제목, 페이드
    restaurantUi.ts  # 고깃집 시트: 메뉴 스캔·주문 스텝퍼·한글 영수증 종이·영어 내역·정산
    scanSheet.ts     # 화장품 가게 하단 시트 + 스캔 뷰파인더
    cosmeticsGuide.ts # 화장품 가게 탭 3개: 제품 스캔 / 영수증 스캔 / 직원에게 물어볼 말 (+ 앱 유도 CTA)
    budgetHud.ts     # 미니게임 화면: 시작 카드, 타이머·예산, 장바구니, 결과·쿠폰
    boothUi.ts       # 사진 부스 촬영 화면: 뷰파인더, 4칸, 포즈 버튼, 프레임 색, 카운트다운
    photoResult.ts   # 4컷 결과: Share / Save / Retake / Done
    finale.ts        # 마무리 화면: 다녀온 곳, 4컷, Get KOIN
    shopHud.ts       # 걷는 매장 HUD: 미니맵+이름, 퀘스트, 핫바, [E] 프롬프트, 토스트
    productCard.ts   # 레이저 스캔 뷰파인더 + 제품 카드(영문 설명·성분·원화 가격·팁) / 안내 카드
    hotbar.ts        # 하단 핫바 3칸 (거리·매장 HUD 공용)
    soundButton.ts   # 오른쪽 위 소리 켜기/끄기
    styles.css
public/
  _headers           # Cloudflare Pages 캐시 헤더
  og.jpg             # 공유 미리보기 (1200×630). og:image 주소는 빌드 때 SITE_URL 로 채움 (vite.config.ts)
  favicon.svg
  models/            # GLB 모델 넣을 곳
```

## 홍대·매장 분위기 원칙
- 특색은 작은 디테일로 낸다: 한글 네온·세로 간판, 노점, 편의점 파라솔, 벽화, 전구 줄, 행사 스티커, 음식 입간판, 소리.
- 음식 그림은 코드로 직접 그린다 (외부 사진·스톡 이미지 쓰지 않음: 라이선스 문제 방지).
- 간판·스티커 글자는 일반 명사만 (노래방, 붕어빵, 1+1 …). 실제 상호·로고·매장 고유 디자인은 쓰지 않는다.
- 화장품 가게는 흰색·초록 톤 + 밝은 조명의 "한국 드럭스토어 일반" 느낌. 특정 매장 인테리어를 베끼지 않는다.
- 소리는 채널 3개(ambience / busking / shop). 체험(Experience)은 `mix` 로 채널 볼륨을 정한다.

## 시각 방향 (2단계 개편)
- 밝은 캐주얼 3D(로우~미드폴리), 낮 햇빛, 쿼터뷰 3인칭 (config CAMERA). 거리는 80m 로 짧게.
- HUD: 좌상단 미니맵+위치명, 우상단 퀘스트, 하단 핫바(3칸).
- 캐릭터·매장 내부는 `reference/` 의 제미나이 그림(비율·색감·디테일)을 최대한 따른다. 핵심 아이템 2~3개만 별도 그룹(GLB 교체 가능).
- 옛 좌표로 박힌 소품은 `inStreet(x)` 로 거른다.

## 좌표계 약속
- 거리는 X축 방향으로 길다. 투어는 -x → +x 로 진행.
- 카메라는 항상 캐릭터 뒤(-x)에서 +x 를 본다. 입력 "앞" = +x, "오른쪽" = +z.
- 스팟 `side: 1` = +z 쪽 건물, `side: -1` = -z 쪽 건물.
- 단위는 미터, 초.

## 모바일 성능 가이드
- 첫 로딩: 첫 화면 JS 는 가볍게 유지한다(가게·경복궁·지하철 코드는 `await import()` + 한가할 때 prefetch). 새 체험을 만들면 main.ts `factories` 에 동적 import 로 단다. 셰이더는 `renderer.compileAsync` 로 미리 컴파일한다.
- 성능 등급(`render/quality.ts`): high=데스크톱(그림자 2048 + bloom), mid=좋은 폰(그림자 1024 + 간판 헤일로 판), low=그 외·인앱·저사양(원판 그림자 + 헤일로). 프레임이 낮으면 자동 강등. 새 효과는 반드시 등급 스위치(`config.ts` QUALITY)에 매단다.
- 톤 매핑은 Neutral (색 보존). 거리 씬의 그림자는 해 하나, 건물이 던지고 바닥·소품·캐릭터가 받는다.
- 픽셀 비율 최대 2, DPR 2 이상이면 안티앨리어싱 끔 (`config.ts` RENDER).
- 실시간 그림자는 mid 이상에서만(작은 영역, 해 하나). low 는 캐릭터 밑 원판(blob).
- 재질은 `MeshLambertMaterial` / `MeshBasicMaterial`. `MeshStandardMaterial` 은 측정 후에만. 후처리(bloom)는 high 등급 한정.
- 반복 도형은 `InstancedMesh` 나 지오메트리·재질 공유.
- 안개(fog)로 먼 곳을 가리고 카메라 far 를 짧게.
- 매 프레임 DOM 을 건드리지 않음 (HUD 는 값이 바뀔 때만 갱신).
- GLB 는 Draco/Meshopt 압축, 텍스처는 KTX2 또는 1024px 이하. 모델 하나당 1MB 이내 목표.
- 탭이 숨겨지면 루프 정지 (`visibilitychange`). WebGL 컨텍스트 손실 시 안내 문구.

## 인앱 브라우저 주의
- `touch-action: none`, `overscroll-behavior: none` 유지 (당겨서 새로고침·바운스 방지).
- safe-area inset 사용 (노치, 하단 홈 바).
- 오디오는 사용자 탭 이후에만 재생 (자동재생 차단됨).
- 빌드 타깃 es2019 (구형 WebView 대응). 최신 문법을 쓰더라도 Vite 가 낮춰서 빌드.
- 전체화면 API, 진동 API 등은 인앱에서 막힐 수 있으니 없을 때도 동작하게.

## 명령어
- `npm run dev` — 개발 서버 (`--host` 라서 같은 와이파이 폰에서 접속 가능)
- `npm run build` — 타입체크 + `dist/` 빌드
- `npm run preview` — 빌드 결과 로컬 확인
