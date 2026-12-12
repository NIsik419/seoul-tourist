// 원본 이미지(AI 생성물 등)를 슬롯 크기에 맞춰 WebP 로 줄여 public/textures 에 넣는다.
//   npm run textures            art-src/ 안의 전부 변환
//   npm run textures -- street  경로에 'street' 가 든 것만
// art-src/<슬롯 이름>.png|jpg|webp  →  public/textures/<슬롯 이름>.webp   (슬롯 이름 표: docs/texture-slots.md)
// 슬롯 비율과 다른 원본은 가운데를 잘라(cover) 맞춘다. 파일당 예산(400KB)을 넘으면 품질을 낮춰 다시 인코딩한다.
import { existsSync, mkdirSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const src = join(root, 'art-src');
const out = join(root, 'public', 'textures');
const specs = JSON.parse(readFileSync(join(root, 'scripts', 'texture-specs.json'), 'utf8'));
const filter = process.argv[2] ?? '';
// 상품 슬롯(products/<slot>)은 카탈로그 모양별 크기를 쓴다
const catalog = JSON.parse(readFileSync(join(root, 'src', 'interiors', 'productCatalog.json'), 'utf8'));
const shapes = JSON.parse(readFileSync(join(root, 'scripts', 'product-shapes.json'), 'utf8'));
for (const c of catalog) specs[`products/${c.slot}`] = shapes[c.shape].size;
const BUDGET = 400 * 1024;

function specFor(name) {
  if (specs[name]) return specs[name];
  for (const [k, v] of Object.entries(specs)) if (k.endsWith('*') && name.startsWith(k.slice(0, -1))) return v;
  return null;
}

function walk(dir, list = []) {
  for (const n of readdirSync(dir)) {
    const p = join(dir, n);
    if (statSync(p).isDirectory()) walk(p, list);
    else list.push(p);
  }
  return list;
}

if (!existsSync(src)) {
  console.log('art-src/ 폴더가 없습니다. art-src/street/sign-v-0.png 처럼 슬롯 이름으로 원본을 넣고 다시 실행하세요.');
  process.exit(0);
}

let total = 0;
let count = 0;
for (const file of walk(src)) {
  const rel = relative(src, file).split(sep).join('/');
  const m = /^(.+)\.(png|jpe?g|webp)$/i.exec(rel);
  if (!m || !rel.includes(filter)) continue;
  const name = m[1];
  const spec = specFor(name);
  if (!spec) {
    console.warn(`건너뜀: ${name} (알 수 없는 슬롯 이름 — docs/texture-slots.md 참고)`);
    continue;
  }
  const [w, h] = spec;
  const dest = join(out, `${name}.webp`);
  mkdirSync(dirname(dest), { recursive: true });
  let buf;
  let q = 82;
  do {
    buf = await sharp(file).resize(w, h, { fit: 'cover', position: 'centre' }).webp({ quality: q, effort: 5 }).toBuffer();
    q -= 8;
  } while (buf.length > BUDGET && q > 40);
  await sharp(buf).toFile(dest);
  total += buf.length;
  count++;
  console.log(`${name}.webp  ${w}x${h}  ${Math.round(buf.length / 1024)}KB${buf.length > BUDGET ? '  (예산 초과: 원본을 단순하게)' : ''}`);
}
console.log(`${count}개 변환, 합계 ${Math.round(total / 1024)}KB`);
