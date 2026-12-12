import * as THREE from 'three';

/**
 * 외부 이미지 교체 자리. 코드로 그린 임시 텍스처(fallback)를 먼저 쓰고,
 * public/textures/<name>.webp|jpg|png 가 있으면 비동기로 읽어 같은 텍스처 객체의 그림만 바꿔 끼운다.
 * 없거나(404 / 개발 서버가 html 을 돌려줌) 깨졌으면 아무 일도 하지 않는다.
 * 슬롯 이름·권장 크기는 docs/texture-slots.md. 실제 브랜드 로고·실존 인물 얼굴이 든 이미지는 넣지 않는다.
 */
const EXTS = ['webp', 'jpg', 'png'];

export function slotTexture(name: string, fallback: THREE.Texture): THREE.Texture {
  void load(name, fallback);
  return fallback;
}

async function load(name: string, tex: THREE.Texture): Promise<void> {
  for (const ext of EXTS) {
    const url = `${import.meta.env.BASE_URL}textures/${name}.${ext}`;
    try {
      const head = await fetch(url, { method: 'HEAD' });
      const type = head.headers.get('content-type') ?? '';
      if (!head.ok || !type.startsWith('image/')) continue;
      const img = await new THREE.ImageLoader().loadAsync(url);
      tex.image = img;
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.needsUpdate = true;
      return;
    } catch {
      /* 다음 확장자 시도 */
    }
  }
}
