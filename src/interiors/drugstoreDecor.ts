import * as THREE from 'three';

/**
 * 한국 드럭스토어 느낌 소품 (특정 매장 디자인을 따라 하지 않은 일반 요소):
 * 빨간 행사 스티커, 선반 위 테스터 줄 + BEST 헤더, 바닥 장바구니.
 */
const KO_FONT = '"Apple SD Gothic Neo", "Noto Sans KR", "Noto Sans CJK KR", "Malgun Gothic", sans-serif';

function canvasTex(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d')!;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  draw(g);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

const stickerCache = new Map<string, THREE.MeshBasicMaterial>();

/** 빨간 별 모양 행사 스티커 (1+1, 2+1, 세일) */
export function createSticker(text: string, size = 0.17): THREE.Mesh {
  let mat = stickerCache.get(text);
  if (!mat) {
    const tex = canvasTex(128, 128, (g) => {
      g.fillStyle = '#e63946';
      g.beginPath();
      for (let i = 0; i < 24; i++) {
        const r = i % 2 ? 52 : 62;
        const a = (i / 24) * Math.PI * 2;
        g.lineTo(64 + Math.cos(a) * r, 64 + Math.sin(a) * r);
      }
      g.closePath();
      g.fill();
      g.fillStyle = '#fff';
      g.font = `900 ${text.length > 2 ? 40 : 44}px ${KO_FONT}`;
      g.fillText(text, 64, 67);
    });
    mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, alphaTest: 0.1 });
    stickerCache.set(text, mat);
  }
  const m = new THREE.Mesh(new THREE.PlaneGeometry(size, size), mat);
  m.rotation.z = 0.25;
  return m;
}

/** 선반 맨 위: 테스터 병 줄 + "TESTER" 판 + BEST 헤더. layout() 으로 선반 폭에 맞춘다. */
export class ShelfTopper {
  readonly group = new THREE.Group();
  /** 선반 꼭대기 위로 차지하는 높이 (카메라 맞출 때 더함) */
  static readonly HEIGHT = 0.85;
  private readonly bottles: THREE.Mesh[] = [];
  private readonly testerSign: THREE.Mesh;
  private readonly header: THREE.Mesh;
  private readonly badge: THREE.Mesh;

  constructor(accent: number) {
    const colors = [0xffb3c6, 0xfff3c4, 0xd7f0ff, 0xe9d8fd, 0xffd6a5, 0xcaffbf, 0xffc8dd, 0xbde0fe];
    const geo = new THREE.CylinderGeometry(0.045, 0.05, 0.17, 10);
    geo.translate(0, 0.085, 0);
    const capGeo = new THREE.CylinderGeometry(0.025, 0.025, 0.05, 8);
    capGeo.translate(0, 0.195, 0);
    const capMat = new THREE.MeshLambertMaterial({ color: 0xffffff });
    for (let i = 0; i < 12; i++) {
      const b = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ color: colors[i % colors.length] }));
      b.add(new THREE.Mesh(capGeo, capMat));
      this.bottles.push(b);
      this.group.add(b);
    }
    this.testerSign = new THREE.Mesh(
      new THREE.PlaneGeometry(0.5, 0.13),
      new THREE.MeshBasicMaterial({
        map: canvasTex(256, 64, (g) => {
          g.fillStyle = '#ffffff';
          g.fillRect(0, 0, 256, 64);
          g.fillStyle = '#1b1d2a';
          g.font = `800 34px ${KO_FONT}`;
          g.fillText('TESTER 테스터', 128, 34, 240);
        }),
      }),
    );
    const accentHex = '#' + accent.toString(16).padStart(6, '0');
    this.header = new THREE.Mesh(
      new THREE.PlaneGeometry(1, 0.32),
      new THREE.MeshBasicMaterial({
        map: canvasTex(768, 128, (g) => {
          g.fillStyle = accentHex;
          g.fillRect(0, 0, 768, 128);
          g.fillStyle = '#ffffff';
          g.font = `900 64px ${KO_FONT}`;
          g.fillText('BEST  인기 상품', 384, 68, 700);
        }),
      }),
    );
    this.badge = createSticker('1+1', 0.34);
    this.group.add(this.testerSign, this.header, this.badge);
  }

  layout(shelfWidth: number, shelfTop: number): void {
    const usable = shelfWidth - 0.2;
    const n = Math.max(4, Math.min(this.bottles.length, Math.floor(usable / 0.16)));
    this.bottles.forEach((b, i) => {
      b.visible = i < n;
      b.position.set(-usable / 2 + 0.08 + (i * (usable - 0.16)) / Math.max(1, n - 1), shelfTop + 0.02, -0.05);
    });
    this.testerSign.position.set(0, shelfTop + 0.08, 0.2);
    this.header.scale.x = shelfWidth;
    this.header.position.set(0, shelfTop + ShelfTopper.HEIGHT - 0.25, -0.18);
    this.badge.position.set(shelfWidth / 2 - 0.12, shelfTop + ShelfTopper.HEIGHT - 0.12, -0.16);
  }
}

/** 바닥에 놓인 빨간 플라스틱 장바구니 (안에 상품 두 개) */
export function createBasket(): THREE.Group {
  const g = new THREE.Group();
  const mesh = canvasTex(128, 64, (c) => {
    c.fillStyle = '#e63946';
    c.fillRect(0, 0, 128, 64);
    c.fillStyle = 'rgba(0,0,0,0.35)';
    for (let x = 6; x < 128; x += 14) for (let y = 8; y < 56; y += 14) c.fillRect(x, y, 8, 8);
  });
  const side = new THREE.MeshLambertMaterial({ map: mesh, side: THREE.DoubleSide });
  const solid = new THREE.MeshLambertMaterial({ color: 0xc1121f });
  const W = 0.5;
  const D = 0.34;
  const H = 0.26;
  const front = new THREE.Mesh(new THREE.PlaneGeometry(W, H), side);
  front.position.set(0, H / 2, D / 2);
  const back = front.clone();
  back.position.z = -D / 2;
  const left = new THREE.Mesh(new THREE.PlaneGeometry(D, H), side);
  left.rotation.y = Math.PI / 2;
  left.position.set(-W / 2, H / 2, 0);
  const right = left.clone();
  right.position.x = W / 2;
  const bottom = new THREE.Mesh(new THREE.BoxGeometry(W, 0.02, D), solid);
  bottom.position.y = 0.01;
  const handleGeo = new THREE.TorusGeometry(0.16, 0.015, 6, 16, Math.PI);
  const h1 = new THREE.Mesh(handleGeo, solid);
  h1.position.set(0, H, 0.08);
  h1.rotation.x = -0.5;
  const h2 = h1.clone();
  h2.position.z = -0.08;
  h2.rotation.x = 0.5;
  const item1 = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.3, 0.06), new THREE.MeshLambertMaterial({ color: 0xd7f0ff }));
  item1.position.set(-0.1, 0.16, 0);
  item1.rotation.z = 0.2;
  const item2 = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.12, 0.16), new THREE.MeshLambertMaterial({ color: 0xffd6e0 }));
  item2.position.set(0.1, 0.07, 0.02);
  g.add(front, back, left, right, bottom, h1, h2, item1, item2);
  return g;
}
