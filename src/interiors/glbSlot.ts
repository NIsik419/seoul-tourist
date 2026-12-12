import * as THREE from 'three';

/**
 * 핵심 아이템 GLB 자리: public/models/<name>.glb 가 있으면 코드로 만든 임시 모양을 그 모델로 바꾼다.
 * 없으면(404 / 개발 서버가 html 을 돌려줌) 아무 일도 하지 않는다. GLTFLoader 는 필요할 때만 불러온다.
 * 모델 하나당 1MB 이내(Draco/Meshopt) 목표. holder 의 'keep' 이름 자식(히트박스·글로우)은 남긴다.
 */
export async function swapInGlb(holder: THREE.Group, name: string): Promise<void> {
  const url = `${import.meta.env.BASE_URL}models/${name}.glb`;
  try {
    const head = await fetch(url, { method: 'HEAD' });
    const type = head.headers.get('content-type') ?? '';
    if (!head.ok || type.includes('text/html')) return;
    const { GLTFLoader } = await import('three/examples/jsm/loaders/GLTFLoader.js');
    const gltf = await new GLTFLoader().loadAsync(url);
    for (const c of [...holder.children]) if (c.name !== 'keep') holder.remove(c);
    holder.add(gltf.scene);
  } catch {
    /* 모델이 없거나 깨졌으면 임시 모양을 그대로 쓴다 */
  }
}
