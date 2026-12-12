import * as THREE from 'three';
import { slotCells } from './textureSlot';
import { canvasTex } from './oliveArt';
import { drawProduct, rng } from './productArt';
import { itemsOf, type CatalogItem, type Shop, type Shape } from './productCatalog';

/**
 * 진열 벽(마스크팩 벽·과자 벽) 그림. 줄마다 다른 모양(파우치·상자·단지·병·봉지·컵)을 섞고 크기를 흔들어
 * 같은 모양·색이 반복돼 보이지 않게 한다. 각 상품은 카탈로그 슬롯(products/<slot>)에 이미지가 있으면 그 칸만 이미지로 덮는다.
 */
interface WallSpec {
  seed: number;
  rows: number;
  /** 줄마다 쓰는 모양 (앞쪽일수록 자주) */
  mix: Shape[][];
}

const WALLS: Record<Shop, WallSpec> = {
  olive: { seed: 5, rows: 5, mix: [['pouch', 'pouch', 'box'], ['pouch', 'box'], ['box', 'jar', 'pouch'], ['jar', 'bottle', 'box'], ['bottle', 'bottle', 'jar']] },
  daso: { seed: 9, rows: 4, mix: [['bag'], ['bag', 'bag', 'box'], ['cup', 'bag', 'box'], ['bottle', 'cup', 'box']] },
};

const W = 2048;
const H = 512;
const EN = '"Arial Black", "Helvetica Neue", Arial, sans-serif';

/** 모양별 크기 (줄 높이 rh 기준, r = 0~1 난수) */
function sizeOf(shape: Shape, rh: number, r: () => number): [number, number] {
  switch (shape) {
    case 'pouch':
      return [50 + r() * 12, rh - 30];
    case 'box':
      return [62 + r() * 14, rh - 40 + r() * 6];
    case 'jar':
      return [56 + r() * 14, 46 + r() * 8];
    case 'bottle':
      return [34 + r() * 10, rh - 28 - r() * 6];
    case 'bag':
      return [78 + r() * 18, rh - 30 - r() * 8];
    case 'cup':
      return [56 + r() * 10, 52 + r() * 8];
  }
}

export function productWallTexture(shop: Shop): THREE.CanvasTexture {
  const spec = WALLS[shop];
  const pools = new Map<Shape, CatalogItem[]>();
  for (const shapes of spec.mix) for (const s of shapes) if (!pools.has(s)) pools.set(s, itemsOf(shop, s));
  const placed = new Map<string, [number, number, number, number][]>();

  const tex = canvasTex(W, H, (g) => {
    g.fillStyle = '#f1efe9';
    g.fillRect(0, 0, W, H);
    const r = rng(spec.seed);
    const rh = H / spec.rows;
    let seed = 1;
    for (let row = 0; row < spec.rows; row++) {
      g.fillStyle = row % 2 ? '#ece9e1' : '#f7f5ef';
      g.fillRect(0, row * rh, W, rh);
      const floor = row * rh + rh - 22; // 상품이 서는 선반 높이
      let x = 8;
      let line = Math.floor(r() * 5);
      while (x < W - 100) {
        // 같은 상품 줄(3~6개)을 모아 놓고, 다음 줄은 다른 모양·다른 상품으로
        const shapes = spec.mix[row];
        const shape = shapes[Math.floor(r() * shapes.length)];
        const pool = pools.get(shape)!;
        const count = 3 + Math.floor(r() * 4);
        const step = 1 + Math.floor(r() * 2);
        line += 1 + Math.floor(r() * 3);
        for (let k = 0; k < count; k++) {
          const item = pool[(line + k * step) % pool.length];
          const [w, h] = sizeOf(shape, rh, r);
          if (x + w > W - 8) break;
          const stack = shape === 'pouch' ? 1 + Math.floor(r() * 3) : 1; // 파우치는 겹쳐 세움
          for (let q = stack - 1; q >= 1; q--) {
            g.fillStyle = `rgba(0,0,0,${0.14 + q * 0.05})`;
            g.fillRect(x + q * 5, floor - h, w, h);
          }
          drawProduct(g, shape, x, floor - h, w, h, item, seed++);
          const list = placed.get(item.slot) ?? [];
          list.push([x, floor - h, w, h]);
          placed.set(item.slot, list);
          x += w + stack * 5 + 5;
        }
        x += 6 + r() * 10; // 줄 사이 틈
      }
      g.fillStyle = '#c9ccd0';
      g.fillRect(0, (row + 1) * rh - 14, W, 8);
      g.font = `800 12px ${EN}`;
      g.textAlign = 'center';
      for (let px = 24; px < W; px += 112) {
        g.fillStyle = '#ffffff';
        g.fillRect(px, (row + 1) * rh - 12, 62, 11);
        g.fillStyle = '#d32f2f';
        g.fillText('₩' + (1000 + Math.floor(r() * 9) * 500).toLocaleString('en-US'), px + 31, (row + 1) * rh - 3);
      }
    }
  });

  // 교체 이미지가 있는 상품만 그 자리를 덮어 그린다 (없으면 요청 0건)
  const canvas = tex.image as HTMLCanvasElement;
  for (const [slot, rects] of placed) slotCells(`products/${slot}`, canvas, rects, () => (tex.needsUpdate = true));
  return tex;
}
