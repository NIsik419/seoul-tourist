import catalog from './productCatalog.json';
import type { IconKind } from './productArt';

/**
 * 진열 상품 목록 (가상 상품, 실제 브랜드 없음). 이 JSON 한 곳이 기준이다:
 * 벽·선반 그림, 교체 이미지 슬롯(public/textures/products/<slot>), 힉스필드 프롬프트 문서(npm run prompts)가 모두 이걸 읽는다.
 */
export type Shape = 'pouch' | 'box' | 'jar' | 'bottle' | 'bag' | 'cup';
export type Shop = 'olive' | 'daso';

export interface CatalogItem {
  /** 슬롯 이름 = 파일 이름 (public/textures/products/<slot>.webp) */
  slot: string;
  shop: Shop;
  shape: Shape;
  name: string;
  ko: string;
  color: string;
  icon: IconKind;
  tag?: string;
  /** 프롬프트용 영어 설명 */
  desc: string;
}

export const CATALOG = catalog as CatalogItem[];

export function itemsOf(shop: Shop, shape?: Shape): CatalogItem[] {
  return CATALOG.filter((c) => c.shop === shop && (!shape || c.shape === shape));
}
