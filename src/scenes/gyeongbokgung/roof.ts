import * as THREE from 'three';

/**
 * 팔작지붕 비슷한 저폴리 지붕 생성기. 처마 네 모서리를 위로 살짝 들어 올려(반곡) 한옥 느낌을 낸다.
 * w×d: 기둥 위 몸체 크기, over: 처마가 더 나오는 길이, h: 높이, lift: 처마 모서리 들림,
 * ridge: 용마루 길이 비율(0~1). 위쪽 삼각 합각 대신 단순한 우진각 + 용마루로 표현한다.
 * 원점: 처마 바닥 중앙 (y=0), 용마루는 x 방향.
 */
export function hipRoof(w: number, d: number, over: number, h: number, lift = 0.35, ridge = 0.55): THREE.BufferGeometry {
  const W = w / 2 + over;
  const D = d / 2 + over;
  const mid = 0.1; // 처마 중간은 살짝 처짐 (곡선 느낌)
  const R = (w / 2) * ridge;
  // 처마 둘레: 모서리(들림) + 변 중앙(낮음)
  const eave: [number, number, number][] = [
    [-W, lift, -D],
    [0, -mid, -D],
    [W, lift, -D],
    [W, -mid, 0],
    [W, lift, D],
    [0, -mid, D],
    [-W, lift, D],
    [-W, -mid, 0],
  ];
  const ridgeA: [number, number, number] = [-R, h, 0];
  const ridgeB: [number, number, number] = [R, h, 0];
  const pos: number[] = [];
  const tri = (a: number[], b: number[], c: number[]) => pos.push(...a, ...b, ...c);
  // 앞(-z) 변: 처마 0,1,2 → 용마루
  tri(eave[0], eave[1], ridgeA);
  tri(eave[1], ridgeB, ridgeA);
  tri(eave[1], eave[2], ridgeB);
  // 오른쪽(+x) 변: 2,3,4 → ridgeB
  tri(eave[2], eave[3], ridgeB);
  tri(eave[3], eave[4], ridgeB);
  // 뒤(+z) 변
  tri(eave[4], eave[5], ridgeB);
  tri(eave[5], ridgeA, ridgeB);
  tri(eave[5], eave[6], ridgeA);
  // 왼쪽(-x) 변
  tri(eave[6], eave[7], ridgeA);
  tri(eave[7], eave[0], ridgeA);
  // 처마 아래쪽 막기 (위에서 보이지 않게 바닥 팬)
  const c: [number, number, number] = [0, -0.05, 0];
  for (let i = 0; i < 8; i++) tri(eave[(i + 1) % 8], eave[i], c);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  // 기와 줄무늬용 평면 UV (위치 기반)
  const uv: number[] = [];
  for (let i = 0; i < pos.length; i += 3) uv.push((pos[i] + pos[i + 2]) * 0.35, (pos[i + 1] * 1.4 + pos[i + 2] - pos[i]) * 0.35);
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.computeVertexNormals();
  // mergeStatic 은 인덱스 있는 지오메트리만 합칠 수 있어서 순번 인덱스를 붙인다
  g.setIndex(Array.from({ length: pos.length / 3 }, (_, i) => i));
  return g;
}
