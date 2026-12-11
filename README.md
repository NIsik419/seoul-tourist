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
- 가게 입구 앞 링 안에 들어가면 오른쪽 아래에 **Enter** 버튼이 뜹니다.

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
- `index.html` 의 `og:image` 는 아직 없음. 썸네일 이미지를 `public/` 에 넣고 메타 태그 추가 필요

## 구조

[CLAUDE.md](CLAUDE.md) 의 "폴더 구조" 참고.
