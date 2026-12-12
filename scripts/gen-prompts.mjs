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
