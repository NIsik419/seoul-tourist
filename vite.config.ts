import { defineConfig } from 'vite';

export default defineConfig({
  // 상대 경로: Cloudflare Pages 루트든 하위 경로든 그대로 동작
  base: './',
  build: {
    outDir: 'dist',
    // 인스타그램 인앱 브라우저(구형 iOS WebView 포함)까지 고려
    target: 'es2019',
    assetsInlineLimit: 4096,
    chunkSizeWarningLimit: 900,
    rollupOptions: {
      output: {
        // three.js 를 별도 청크로 분리해 게임 코드 수정 시 캐시 재사용
        manualChunks: (id) => (id.includes('node_modules/three') ? 'three' : undefined),
      },
    },
  },
  server: { host: true },
});
