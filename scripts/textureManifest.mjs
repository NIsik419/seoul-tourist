// public/textures 안의 교체 이미지 목록을 textures/manifest.json 으로 만든다 (개발 서버는 요청 때마다 즉석 생성).
// 파일 하나·전체 용량이 예산을 넘으면 빌드 로그에 경고한다.
import { existsSync, mkdirSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join, relative, sep } from 'node:path';

const EXT = ['webp', 'jpg', 'png']; // 같은 이름이 여러 개면 앞쪽 우선
const FILE_BUDGET_KB = 400;
const TOTAL_BUDGET_KB = 3072;

function walk(dir, out = []) {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) walk(p, out);
    else out.push(p);
  }
  return out;
}

export function scanTextures(root) {
  const dir = join(root, 'public', 'textures');
  const manifest = {};
  const sizes = {};
  if (!existsSync(dir)) return { manifest, sizes };
  for (const file of walk(dir)) {
    const rel = relative(dir, file).split(sep).join('/');
    const m = /^(.+)\.(webp|jpg|png)$/.exec(rel);
    if (!m) continue;
    const [, name, ext] = m;
    const prev = manifest[name];
    if (prev && EXT.indexOf(prev.ext) < EXT.indexOf(ext)) continue;
    const st = statSync(file);
    manifest[name] = { ext, v: `${st.size.toString(36)}-${Math.floor(st.mtimeMs / 1000).toString(36)}` };
    sizes[name] = st.size;
  }
  return { manifest, sizes };
}

export function textureManifest() {
  let root = process.cwd();
  return {
    name: 'texture-manifest',
    configResolved(cfg) {
      root = cfg.root;
    },
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        if (!req.url || !req.url.split('?')[0].endsWith('/textures/manifest.json')) return next();
        res.setHeader('Content-Type', 'application/json');
        res.setHeader('Cache-Control', 'no-cache');
        res.end(JSON.stringify(scanTextures(root).manifest));
      });
    },
    closeBundle() {
      const { manifest, sizes } = scanTextures(root);
      const out = join(root, 'dist', 'textures');
      mkdirSync(out, { recursive: true });
      writeFileSync(join(out, 'manifest.json'), JSON.stringify(manifest));
      let total = 0;
      for (const [name, size] of Object.entries(sizes)) {
        total += size;
        if (size > FILE_BUDGET_KB * 1024) console.warn(`[textures] ${name} is ${Math.round(size / 1024)}KB (budget ${FILE_BUDGET_KB}KB) — run npm run textures`);
      }
      const n = Object.keys(manifest).length;
      if (total > TOTAL_BUDGET_KB * 1024) console.warn(`[textures] total ${Math.round(total / 1024)}KB exceeds ${TOTAL_BUDGET_KB}KB`);
      if (n) console.log(`[textures] ${n} replacement image(s), ${Math.round(total / 1024)}KB`);
    },
  };
}
