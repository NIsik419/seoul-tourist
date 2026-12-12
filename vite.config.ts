import { defineConfig, type Plugin } from 'vite';
import { textureManifest } from './scripts/textureManifest.mjs';

/**
 * index.html 의 __SITE_URL__ 을 배포 주소로 바꾼다 (og:image 는 절대 주소여야 함).
 * 1) SITE_URL (Cloudflare Pages 환경 변수로 실제 도메인 지정)  2) CF_PAGES_URL (Pages 가 빌드 때 자동 제공)
 * 둘 다 없으면(로컬 빌드) 상대 경로로 두고 경고만 한다.
 */
function siteUrl(): Plugin {
  // @types/node 없이 쓰려고 globalThis 로 접근
  const env = (globalThis as unknown as { process: { env: Record<string, string | undefined> } }).process.env;
  const raw = env.SITE_URL || env.CF_PAGES_URL || '';
  const url = raw ? raw.replace(/\/?$/, '/') : '';
  return {
    name: 'site-url',
    transformIndexHtml: {
      order: 'pre',
      handler(html) {
        return html.replace(/__SITE_URL__/g, url);
      },
    },
    buildStart() {
      if (!url) this.warn('SITE_URL is not set: og:image/og:url will be relative (fine locally, set it for production).');
    },
  };
}

export default defineConfig({
  // 상대 경로: Cloudflare Pages 루트든 하위 경로든 그대로 동작
  base: './',
  plugins: [siteUrl(), textureManifest()],
  build: {
    outDir: 'dist',
    // 인스타그램 인앱 브라우저(구형 iOS WebView 포함)까지 고려
    target: 'es2019',
    assetsInlineLimit: 4096,
    chunkSizeWarningLimit: 900,
    rollupOptions: {
      output: {
        // three.js 를 별도 청크로 분리해 게임 코드 수정 시 캐시 재사용
        // 코어(build·src)만 묶는다: examples/jsm 후처리는 동적 import 로 따로 떨어져 높은 등급 기기만 내려받음
        manualChunks: (id) => (/node_modules\/three\/(build|src)\//.test(id) ? 'three' : undefined),
      },
    },
  },
  server: { host: true },
});
