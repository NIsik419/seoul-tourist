import * as THREE from 'three';
import { quality } from '../render/quality';

/**
 * 외부 이미지 교체 자리. 코드로 그린 임시 텍스처(fallback)를 먼저 쓰고,
 * public/textures/<이름>.webp|jpg|png 가 있으면 읽어 같은 텍스처 객체의 그림만 바꿔 끼운다.
 *
 * 어떤 파일이 있는지는 빌드 때 만든 textures/manifest.json (vite.config.ts 의 textureManifest) 한 장으로 안다.
 * 그래서 없는 파일을 하나씩 찔러 보는 404 요청이 없고, 파일이 없으면 네트워크 요청도 0건이다.
 * 슬롯 이름·크기·내용 가이드는 docs/texture-slots.md.
 */
interface ManifestEntry {
  ext: string;
  /** 캐시 무효화용 (크기-수정시각) */
  v: string;
}
type Manifest = Record<string, ManifestEntry>;

let manifestPromise: Promise<Manifest> | null = null;

function manifest(): Promise<Manifest> {
  manifestPromise ??= fetch(`${import.meta.env.BASE_URL}textures/manifest.json`)
    .then((r) => (r.ok && (r.headers.get('content-type') ?? '').includes('json') ? (r.json() as Promise<Manifest>) : {}))
    .catch(() => ({}));
  return manifestPromise;
}

/** 이 슬롯에 교체 이미지가 올라와 있는가 (manifest 를 읽은 뒤 확정) */
export async function slotExists(name: string): Promise<boolean> {
  return name in (await manifest());
}

type Img = HTMLImageElement | HTMLCanvasElement;
const imageCache = new Map<string, Promise<Img | null>>();

/** 같은 슬롯을 여러 군데(벽 위 같은 상품 여러 개)가 부르므로 한 번만 받아 둔다 */
function loadImage(name: string): Promise<Img | null> {
  let p = imageCache.get(name);
  if (!p) imageCache.set(name, (p = fetchImage(name)));
  return p;
}

async function fetchImage(name: string): Promise<Img | null> {
  const entry = (await manifest())[name];
  if (!entry) return null;
  const url = `${import.meta.env.BASE_URL}textures/${name}.${entry.ext}?v=${entry.v}`;
  try {
    const img = await new THREE.ImageLoader().loadAsync(url);
    return fit(img, quality.settings.maxTexture);
  } catch {
    return null; // 깨진 파일: 코드 그림 유지
  }
}

/** 한 변이 cap 을 넘으면 줄인다 (모바일 GPU 메모리). 작으면 그대로 */
function fit(img: HTMLImageElement, cap: number): HTMLImageElement | HTMLCanvasElement {
  const big = Math.max(img.naturalWidth, img.naturalHeight);
  if (big <= cap) return img;
  const k = cap / big;
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(img.naturalWidth * k));
  c.height = Math.max(1, Math.round(img.naturalHeight * k));
  c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height);
  return c;
}

/** 텍스처의 그림만 새 이미지로 바꾼다. 크기가 달라도 GPU 쪽을 새로 만들도록 dispose 후 올림 */
function swap(tex: THREE.Texture, img: HTMLImageElement | HTMLCanvasElement): void {
  tex.dispose();
  tex.image = img;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
}

/** 이미지가 있으면 fallback 텍스처의 그림을 비동기로 바꿔 끼운다. 없으면 아무 일도 없다 */
export function slotTexture(name: string, fallback: THREE.Texture): THREE.Texture {
  void loadImage(name).then((img) => {
    if (img) swap(fallback, img);
  });
  return fallback;
}

/**
 * 아틀라스(한 캔버스에 여러 칸)의 한 칸만 교체: 이미지가 있으면 칸 크기로 맞춰(cover) 캔버스에 덮어 그리고
 * done 을 부른다 (텍스처 needsUpdate 등). 칸 비율과 다른 이미지는 가운데를 잘라 쓴다.
 */
export function slotCell(name: string, canvas: HTMLCanvasElement, rect: [number, number, number, number], done: () => void): void {
  slotCells(name, canvas, [rect], done);
}

/** 같은 이미지를 여러 칸에 덮어 그린다 (벽에 같은 상품이 여러 개 놓인 경우) */
export function slotCells(name: string, canvas: HTMLCanvasElement, rects: [number, number, number, number][], done: () => void): void {
  void loadImage(name).then((img) => {
    if (!img) return;
    for (const rect of rects) paintCell(img, canvas, rect);
    done();
  });
}

function paintCell(img: Img, canvas: HTMLCanvasElement, rect: [number, number, number, number]): void {
  const [x, y, w, h] = rect;
    const iw = img instanceof HTMLImageElement ? img.naturalWidth : img.width;
    const ih = img instanceof HTMLImageElement ? img.naturalHeight : img.height;
    const k = Math.max(w / iw, h / ih);
    const sw = w / k;
    const sh = h / k;
    const g = canvas.getContext('2d')!;
    g.save();
    g.beginPath();
    g.rect(x, y, w, h);
    g.clip();
    g.drawImage(img, (iw - sw) / 2, (ih - sh) / 2, sw, sh, x, y, w, h);
    g.restore();
}

/**
 * 데이터(JSON)로 받은 이미지 주소(https)를 같은 텍스처에 비동기로 끼운다. 주소가 없거나 실패하면 fallback 그림 그대로.
 * 제휴 식당 간판·입간판처럼 가게마다 바뀌는 그림용 (서버 코드 없이 정적 JSON + 이미지 주소).
 */
export function urlTexture(url: string | undefined, fallback: THREE.Texture): THREE.Texture {
  if (url && /^https:\/\//.test(url)) {
    const loader = new THREE.ImageLoader();
    loader.setCrossOrigin('anonymous');
    loader
      .loadAsync(url)
      .then((img) => swap(fallback, fit(img, quality.settings.maxTexture)))
      .catch(() => {
        /* 실패하면 코드 그림 유지 */
      });
  }
  return fallback;
}
