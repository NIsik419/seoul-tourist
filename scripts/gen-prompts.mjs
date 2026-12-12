// 상품 카탈로그(src/interiors/productCatalog.json)에서 힉스필드용 프롬프트 문서를 만든다.
//   npm run prompts   →   docs/higgsfield-prompts.md
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const catalog = JSON.parse(readFileSync(join(root, 'src/interiors/productCatalog.json'), 'utf8'));
const shapes = JSON.parse(readFileSync(join(root, 'scripts/product-shapes.json'), 'utf8'));

const COLORS = [['red', '#e0392f'], ['coral', '#f59a8a'], ['orange', '#ff8a5c'], ['yellow', '#f5b92a'], ['lime green', '#94c94d'], ['green', '#3fae8d'], ['mint', '#52c7b8'], ['sky blue', '#4aa8e0'], ['blue', '#3f8fd0'], ['lavender', '#b45fd0'], ['purple', '#8e5ac8'], ['pink', '#ee7ca3'], ['rose', '#e8607f'], ['brown', '#8a5a44'], ['beige', '#d8b98a'], ['dark brown', '#4a3a34'], ['cream', '#f3d9a0']];
const ICONS = { leaf: 'a leaf', peach: 'a peach', drop: 'a water drop', star: 'a star', heart: 'a heart', flower: 'a flower', face: 'a smiling face', berry: 'a berry', sun: 'a sun', wave: 'a wave' };

function colorName(hex) {
  const n = parseInt(hex.slice(1), 16);
  const d = ([, h]) => { const m = parseInt(h.slice(1), 16); return ((n >> 16) - (m >> 16)) ** 2 + (((n >> 8) & 255) - ((m >> 8) & 255)) ** 2 + ((n & 255) - (m & 255)) ** 2; };
  return COLORS.reduce((a, b) => (d(b) < d(a) ? b : a))[0];
}

const SHOPS = { olive: 'OLIVE TOWN (fictional K-beauty store)', daso: 'DASO (fictional variety / snack store)' };
const out = [];
out.push(`# 진열 상품 이미지 프롬프트 (힉스필드)

> \`npm run prompts\` 로 자동 생성되는 문서입니다. 직접 고치지 말고 \`src/interiors/productCatalog.json\` 또는 \`scripts/product-shapes.json\` 을 고친 뒤 다시 실행하세요.

## 작업 순서
1. 아래 표의 프롬프트로 힉스필드에서 이미지를 만든다. **한 장에 상품 한 개의 앞면만**, 여백·배경 없이 꽉 차게.
2. 저장 이름은 표의 **파일 이름** 그대로: \`art-src/products/<파일 이름>.png\` (jpg·webp 도 됨).
3. \`npm run textures -- products\` — 슬롯 크기로 자르고(비율이 다르면 가운데 기준) WebP 로 줄여 \`public/textures/products/\` 에 넣는다. 상품 한 장은 보통 20~40KB.
4. \`npm run dev\` 로 매장에 들어가 확인 → 커밋. 파일이 없는 상품은 코드로 그린 그림이 그대로 나온다. **전부 만들 필요 없이 되는 만큼만 넣어도 된다.**

한 상품 이미지는 그 상품이 놓인 **모든 자리**(벽 위 여러 개, 가운데 진열대)에 같이 바뀐다.

## 공통 규칙 (모든 프롬프트에 이미 포함됨)
- **실제 브랜드·로고·상표·바코드의 QR 금지.** 가상 포장이다. 생성 결과에 알아볼 수 있는 로고나 실제 제품 모양이 섞였으면 다시 만든다.
- 사람 얼굴·연예인·캐릭터 IP 금지. 일러스트는 잎·물방울 같은 단순한 도형만.
- 글자는 프롬프트에 적은 영문 이름 + 한글 이름만. AI 가 만든 깨진 글자가 보이면 다시 만든다 (한글이 특히 깨지기 쉬움 — 안 되면 한글 부분을 "Korean text" 대신 빈 라벨로 두고 영문만 써도 된다).
- 정면, 평평한 조명, 그림자·바닥·손·배경 없음. 원근 없음. 포장 앞면이 프레임 전체를 채운다.

### 프롬프트 앞머리 (모든 상품 공통, 이미 아래 각 프롬프트에 붙어 있음)
\`Flat orthographic front view, packaging artwork filling the entire frame edge to edge, no background, no shadow, no perspective, soft even studio lighting, clean modern Korean packaging design, fictional brand, no real logos or trademarks, no barcode, no people.\`

`);

for (const [shop, title] of Object.entries(SHOPS)) {
  out.push(`## ${title}\n`);
  for (const shape of Object.keys(shapes)) {
    const items = catalog.filter((c) => c.shop === shop && c.shape === shape);
    if (!items.length) continue;
    const sh = shapes[shape];
    out.push(`### ${shape} — ${sh.size[0]}×${sh.size[1]}px (${sh.ratio}), ${items.length}종\n`);
    out.push('| 파일 이름 | 프롬프트 |\n|---|---|');
    for (const it of items) {
      const prompt = `Flat orthographic front view of ${sh.what}, packaging artwork filling the entire frame edge to edge. ${it.color ? colorName(it.color) : ''} color scheme, ${sh.print}. Centered simple flat icon of ${ICONS[it.icon]}, large bold English text "${it.name}" and Korean text "${it.ko}"${it.tag ? `, small text "${it.tag}" near the bottom` : ''}. Product: ${it.desc}. Clean modern Korean packaging design, fictional brand, no real logos or trademarks, no barcode, no people, no background, no shadow, no perspective, soft even studio lighting.`;
      out.push(`| \`${it.slot}.png\` | ${prompt} |`);
    }
    out.push('');
  }
}


// ---------- 거리·매장 환경 이미지 (상품 외 나머지 슬롯) ----------
const COMMON = 'fictional, no real brand names or logos, no trademarks, no barcodes, no real people or celebrities, no watermark';
const V = [['노래방', '#ff4fa3', 'hot pink'], ['코인노래방', '#36e2ff', 'cyan'], ['치킨호프', '#ffd23f', 'yellow'], ['곱창', '#ff7b39', 'orange'], ['만화카페', '#6cff8f', 'mint green'], ['PC방', '#5b9dff', 'blue'], ['포차', '#ff4b4b', 'red'], ['네일', '#c77dff', 'violet']];
const H = [['떡볶이 · 순대', 'red'], ['LIVE MUSIC ♪', 'cyan'], ['24시 감자탕', 'yellow'], ['빈티지 옷가게', 'pink'], ['타로 · 사주', 'violet'], ['생맥주 2층', 'orange'], ['카페 & 디저트', 'mint green'], ['포토 스튜디오', 'blue']];
const WALLS = [['brick', 'reddish-brown brick wall with mortar lines'], ['concrete', 'gray painted concrete wall with subtle weathering'], ['beige', 'beige ceramic tile cladding with thin grout lines'], ['plaster', 'off-white plaster wall with light staining']];
const STORES = [['cafe', 'warm wood frame, glass shopfront showing a cozy lit cafe interior with silhouettes of tables'], ['cream', 'cream white frame, glass shopfront showing a warm lit boutique interior'], ['cool', 'dark charcoal frame, glass shopfront with bright cool-white interior lighting like a convenience store'], ['shutter', 'closed gray metal roll-up shutter with graffiti-free plain surface and a small dark door']];
const ENV = [
  ...WALLS.map(([n, d]) => ['거리 — 건물 위층 벽', 'street/wall-' + n, '512×256', '2:1', 'Seamless horizontally tileable flat front elevation of one 6 m wide by 3 m tall storey of a Korean mid-rise commercial building: ' + d + ', two rectangular windows with dark frames side by side, no signage, no text, even flat daylight, no shadows, no perspective, left and right edges match so it repeats'], ),
  ...STORES.map(([n, d]) => ['거리 — 1층 가게 앞', 'street/store-' + n, '512×256', '2:1', 'Flat front elevation of a ground-floor Korean shopfront, ' + d + ', no text, no signage, no logos, even flat lighting, no perspective, left and right edges match so it repeats']),
  ...V.map(([t, , c], i) => ['거리 — 세로 네온 간판', 'street/sign-v-' + i, '128×512', '1:4', 'Vertical neon sign on a very dark near-black background, the Korean word "' + t + '" written vertically one character per line in glowing ' + c + ' neon tube lettering with a thin ' + c + ' neon border, bold simple letters, flat front view, slight glow only inside the frame, ' + COMMON]),
  ...H.map(([t, c], i) => ['거리 — 가로 네온 간판', 'street/sign-h-' + i, '512×128', '4:1', 'Horizontal neon sign on a very dark near-black background, the text "' + t + '" in glowing ' + c + ' neon tube lettering with a thin ' + c + ' neon border, bold simple letters, flat front view, glow stays inside the frame, ' + COMMON]),
  ['OLIVE TOWN', 'olive/brand-sign', '1024×192', '16:3', 'Wide storefront sign, fresh green and white, the text "OLIVE TOWN" and small "K-BEAUTY SHOP", clean modern flat design, fictional brand, ' + COMMON],
  ['OLIVE TOWN', 'olive/mask-header', '2048×320', '32:5', 'Wide light-green gradient lightbox header with the text "MASK PACK" and Korean "마스크팩", cute simple face-mask and leaf icons, clean flat design, ' + COMMON],
  ['OLIVE TOWN', 'olive/ranking-divider', '2048×512', '4:1', 'Wide retail shelf divider panel titled "BEST RANKING" with three header zones in green, yellow and blue, each with a number badge 1 2 3 and a simple product silhouette row, clean flat design, ' + COMMON],
  ['OLIVE TOWN', 'olive/standee', '512×1024', '1:2', 'Vertical promotional standee poster: a friendly fictional illustrated girl (not a real person, flat illustration style) holding a green sheet mask pack, pastel pink background, text "GLOW WEEK" and Korean "마스크팩 1+1", ' + COMMON],
  ['OLIVE TOWN', 'olive/street', '1536×512', '3:1', 'View of a busy Korean shopping street seen through a shop window from inside: daytime, sky at the top, row of colorful shop signs, sidewalk, a few distant pedestrians as simple silhouettes, soft haze, no readable real brand names, ' + COMMON],
  ['OLIVE TOWN', 'olive/mask-wall', '2048×512', '4:1', 'Straight-on view of a wall of retail shelves packed with colorful sheet-mask pouches, small boxes, jars and bottles in six rows, small red price tags under each row, flat lighting, no perspective, ' + COMMON + ' (상품 슬롯 이미지를 쓰면 필요 없음)'],
  ['DASO', 'daso/brand-sign', '1024×192', '16:3', 'Wide storefront sign, bold red and white, the text "DASO" and small "SOUVENIR & SNACKS", clean modern flat design, fictional brand, ' + COMMON],
  ['DASO', 'daso/snack-header', '2048×320', '32:5', 'Wide red lightbox header with the text "SNACKS" and Korean "과자 · 간식", simple cookie and chips icons, clean flat design, ' + COMMON],
  ['DASO', 'daso/souvenir-divider', '2048×512', '4:1', 'Wide retail shelf divider panel titled "KOREAN SOUVENIR" with three zones: red silk lucky pouches, yellow notebooks, pink sticker sheets, simple flat product silhouettes, ' + COMMON],
  ['DASO', 'daso/street', '1536×512', '3:1', 'View of a busy Korean shopping street seen through a shop window from inside: daytime, sky, colorful signs, sidewalk, distant pedestrians as simple silhouettes, ' + COMMON],
  ['DASO', 'daso/snack-wall', '2048×512', '4:1', 'Straight-on view of a wall of retail shelves packed with colorful snack bags, boxes, instant noodle cups and drink bottles in four rows, small red price tags under each row, flat lighting, no perspective, ' + COMMON + ' (상품 슬롯 이미지를 쓰면 필요 없음)'],
  ['4컷 사진관', 'photo/brand-sign', '1024×192', '16:3', 'Wide storefront sign for a photo booth studio, pastel pink and white, the text "4-Cut Photo Studio" with a small camera icon, clean modern flat design, ' + COMMON],
  ['4컷 사진관', 'photo/strip-wall', '2048×512', '4:1', 'Straight-on wall covered with a row of vertical four-frame photo strips in many pastel frame colors, each frame showing simple fictional illustrated cartoon figures (not real people), small star and heart stickers, flat lighting, ' + COMMON],
  ['4컷 사진관', 'photo/street', '1536×512', '3:1', 'View of a Korean shopping street seen through a shop window from inside: daytime, sky, colorful signs, sidewalk, distant pedestrians as simple silhouettes, ' + COMMON],
  ['제휴 식당', 'restaurant/street', '1536×512', '3:1', 'View of a Korean restaurant street seen through a window from inside: daytime, sky, signs, sidewalk, distant pedestrians as simple silhouettes, ' + COMMON],
  ['제휴 식당', 'restaurant/menu-board', '1024×512', '2:1', 'Wide wall menu board of a Korean pork belly BBQ restaurant: dark wood board with white hand-painted Korean menu names and prices in a clean grid (삼겹살 · 목살 · 된장찌개 · 냉면 · 공기밥), simple fictional layout, flat front view, ' + COMMON],
  ['지하철역', 'subway/platform', '1536×512', '3:1', 'Wide backdrop of a Korean subway platform seen from the ticket hall: tiled walls, a train standing at the platform, blue pillars, plain unbranded signage, flat lighting, ' + COMMON],
  ['지하철역', 'subway/route-map', '2048×560', '32:9', 'Wide fictional subway route map poster: colorful lines with circle stations and Korean station names, a clearly highlighted "홍대입구" station, clean flat design, invented line numbers, not the real map, ' + COMMON],
];
out.push('## 거리·매장 환경 이미지 (상품 외 나머지 슬롯)\n');
out.push('위 상품과 같은 순서로 쓴다: 파일을 \`art-src/<이름>.png\` 에 저장 → \`npm run textures\`. 이 표의 파일 이름은 \`public/textures/\` 아래 경로이므로 \`art-src/\` 안에서도 같은 폴더 구조(\`art-src/street/sign-v-0.png\`)로 둔다.\n');
out.push('**조명 규칙:** 그림자·빛 효과는 코드가 넣으므로 이미지에 그림자·하이라이트·비네팅을 그리지 않는다. 건물 벽·가게 앞은 좌우가 이어져야(타일링) 하고, 네온 간판은 **새까만 바탕 + 밝은 네온**이어야 번짐 효과를 받는다. 간판 칸은 128×512 로 작으니 글자는 크고 단순하게.\n');
out.push('**비율:** 1:4 · 4:1 같은 극단적인 비율을 못 만드는 생성기라면 가까운 비율(예: 9:16, 16:9)로 만들고 **중요한 글자·그림을 가운데에** 두세요. `npm run textures` 가 가운데 기준으로 잘라 슬롯 비율에 맞춥니다.\n');
let lastSec = '';
for (const [sec, file, size, ratio, prompt] of ENV) {
  if (sec !== lastSec) {
    out.push('\n### ' + sec + '\n');
    out.push('| 파일 이름 | 크기(px) · 비율 | 프롬프트 |\n|---|---|---|');
    lastSec = sec;
  }
  out.push('| \`' + file + '.png\` | ' + size + ' · ' + ratio + ' | ' + prompt + ' |');
}
out.push('');

out.push(`## 핵심 아이템 라벨 (스캔하는 상품 3D 모형에 감기는 그림)

이미 있는 슬롯입니다. 위 상품과 같은 규칙(정면·꽉 찬 프레임·실제 로고 금지)으로 만들고, 저장 위치만 다릅니다.

| 파일 이름 | 크기(px) | 내용 |
|---|---|---|
| \`items/label-serum.png\` | 512×384 (4:3) | 세럼 병 라벨. 한글 상품명 + 용량, 초록 톤 |
| \`items/label-toner.png\` | 512×384 (4:3) | 토너 병 라벨. 파랑 톤 |
| \`items/label-mask.png\` | 512×384 (4:3) | 마스크팩 상자 라벨 |
| \`items/label-pouch.png\` | 512×384 (4:3) | 비단 복주머니 기념품 태그 |
| \`items/label-stickers.png\` | 512×384 (4:3) | 한글 스티커 세트 포장 |
| \`items/label-chips.png\` | 256×384 (2:3) | 과자 봉지 앞면 |
`);

writeFileSync(join(root, 'docs/higgsfield-prompts.md'), out.join('\n'));
console.log(`docs/higgsfield-prompts.md — ${catalog.length}종`);
