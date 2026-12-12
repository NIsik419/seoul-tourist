import * as THREE from 'three';
import { RestaurantUi } from '../ui/restaurantUi';
import { drawFood } from '../world/foodArt';
import type { Spot } from '../world/spots';
import type { Experience, ExperienceContext } from './experience';
import { MENU, MENU_TITLE_KO } from './restaurantData';
import { TapPicker } from './tapPicker';

const KO_FONT = '"Apple SD Gothic Neo", "Noto Sans KR", "Noto Sans CJK KR", "Malgun Gothic", sans-serif';

const SUBTITLES: Record<string, string> = {
  intro: 'Tap the menu on the wall',
  scanMenu: 'Reading the menu…',
  menu: 'Pick what you want',
  ordered: 'Dig in!',
  bill: 'The bill is here',
  scanBill: 'Reading the receipt…',
  result: 'Now you know what you paid',
};

/**
 * 고깃집 내부: 한글 벽 메뉴판 → "Scan the menu with KOIN" → 영어 메뉴·주문 → 한글 영수증 → 스캔 → 영어 내역.
 * 3D 는 분위기용 (드럼통 불판 테이블, 은색 덕트, 펜던트 조명). 가게 이름·메뉴는 가상.
 */
export class KbbqRestaurant implements Experience {
  readonly title: string;
  readonly subtitle = SUBTITLES.intro;
  readonly scene = new THREE.Scene();
  readonly mix = { shop: 0.4, ambience: 0.08 };
  readonly camera = new THREE.PerspectiveCamera(46, 1, 0.1, 40);

  private readonly food = new THREE.Group();
  private readonly steam: { s: THREE.Sprite; phase: number }[] = [];
  private readonly picker: TapPicker;
  private readonly board: THREE.Mesh;
  private ui: RestaurantUi | null = null;
  /** 화면 비율에 맞춰 resize 에서 계산: 벽 메뉴판과 테이블이 한 화면에 들어오는 거리 */
  private camZ = 8;

  constructor(canvas: HTMLCanvasElement, spot: Spot) {
    this.title = spot.label;
    const scene = this.scene;
    scene.background = new THREE.Color(0x2b1d15);
    scene.add(new THREE.HemisphereLight(0xffe2bd, 0x5a4030, 2.1));
    const key = new THREE.DirectionalLight(0xffd9a8, 1.1);
    key.position.set(1, 5, 5);
    scene.add(key);

    const lam = (c: number) => new THREE.MeshLambertMaterial({ color: c });
    const basic = (c: number) => new THREE.MeshBasicMaterial({ color: c });

    // 방: 바닥, 뒷벽(위 베이지 + 아래 나무), 천장, 옆벽
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(14, 22).rotateX(-Math.PI / 2), lam(0x7a5a3c));
    floor.position.z = 6;
    const back = new THREE.Mesh(new THREE.PlaneGeometry(12, 4), lam(0xdccdb0));
    back.position.set(0, 2.2, -0.5);
    const wood = new THREE.Mesh(new THREE.BoxGeometry(12, 1.0, 0.08), lam(0x6b4a2c));
    wood.position.set(0, 0.5, -0.46);
    const ceiling = new THREE.Mesh(new THREE.PlaneGeometry(14, 22).rotateX(Math.PI / 2), lam(0x33302d));
    ceiling.position.set(0, 3.6, 6);
    scene.add(floor, back, wood, ceiling);
    for (const sx of [-1, 1]) {
      const side = new THREE.Mesh(new THREE.PlaneGeometry(22, 4), lam(0xc9b898));
      side.rotation.y = -sx * Math.PI / 2;
      side.position.set(sx * 4.6, 2, 6);
      scene.add(side);
    }

    // 은색 덕트: 천장에 가로 + 테이블 위로 내려오는 세로 관
    const steel = new THREE.MeshLambertMaterial({ color: 0xc4c8ce });
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 11, 10).rotateZ(Math.PI / 2), steel);
    trunk.position.set(0, 3.28, 1.4);
    scene.add(trunk);
    for (const dx of [-2.3, 2.3]) {
      const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 1.45, 10), steel);
      pipe.position.set(dx, 2.5, 1.4);
      const hood = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.42, 0.34, 10, 1, true), steel);
      hood.position.set(dx, 1.62, 1.4);
      scene.add(pipe, hood);
    }

    // 펜던트 조명 (스스로 빛나는 전구 + 검은 갓)
    const shadeGeo = new THREE.ConeGeometry(0.28, 0.24, 12, 1, true);
    const bulbGeo = new THREE.SphereGeometry(0.08, 8, 6);
    for (const [px, pz] of [[-1.5, 0.4], [1.5, 0.4], [-1.5, 2.6], [1.5, 2.6]]) {
      const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.7, 4), lam(0x111111));
      cord.position.set(px, 3.2, pz);
      const shade = new THREE.Mesh(shadeGeo, new THREE.MeshLambertMaterial({ color: 0x1c1c1c, side: THREE.DoubleSide }));
      shade.position.set(px, 2.78, pz);
      const bulb = new THREE.Mesh(bulbGeo, basic(0xfff1c2));
      bulb.position.set(px, 2.7, pz);
      scene.add(cord, shade, bulb);
    }

    // 벽 메뉴판 (한글 전용, 탭하면 스캔) + 세로 종이 메뉴 + 음식 액자
    const boardTex = menuBoardTexture();
    this.board = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 1.3), new THREE.MeshBasicMaterial({ map: boardTex }));
    this.board.position.set(0, 2.15, -0.4);
    scene.add(this.board);
    for (const [x, i] of [[-2.05, 0], [-2.55, 2], [2.05, 4], [2.55, 6]] as const) {
      const strip = new THREE.Mesh(new THREE.PlaneGeometry(0.38, 1.25), new THREE.MeshBasicMaterial({ map: stripTexture(i) }));
      strip.position.set(x, 2.1, -0.4);
      scene.add(strip);
    }
    for (const [x, kind] of [[-3.3, 'samgyeopsal'], [3.3, 'ramyeon']] as const) {
      scene.add(framedFood(x, kind));
    }

    // 가운데 드럼통 불판 테이블 + 스툴
    const table = new THREE.Group();
    table.position.set(0, 0, 1.4);
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.58, 0.76, 16), lam(0x1d1d20));
    barrel.position.y = 0.38;
    const top = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.68, 0.04, 20), new THREE.MeshLambertMaterial({ color: 0xcfd3da }));
    top.position.y = 0.78;
    const grillHole = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.26, 0.05, 16), lam(0x2a2a2e));
    grillHole.position.y = 0.795;
    const grate = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.25, 0.02, 16), lam(0x4a4a50));
    grate.position.y = 0.83;
    const glow = new THREE.Mesh(new THREE.CircleGeometry(0.2, 14).rotateX(-Math.PI / 2), basic(0xff7a2f));
    glow.position.y = 0.812;
    table.add(barrel, top, grillHole, glow, grate);
    scene.add(table);
    const stoolGeo = new THREE.CylinderGeometry(0.2, 0.17, 0.45, 12);
    for (let k = 0; k < 4; k++) {
      const a = Math.PI / 4 + (k * Math.PI) / 2;
      const st = new THREE.Mesh(stoolGeo, lam(0x7c8087));
      st.position.set(Math.cos(a) * 1.05, 0.23, 1.4 + Math.sin(a) * 1.05);
      scene.add(st);
    }
    // 뒤쪽 손님 테이블 둘 (분위기)
    for (const [bx, color] of [[-2.7, 0x5d7ea8], [2.7, 0xb5654a]] as const) {
      const t = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.52, 0.78, 14), lam(0x24242a));
      t.position.set(bx, 0.39, 0.3);
      const tt = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.6, 0.04, 16), new THREE.MeshLambertMaterial({ color: 0xbfc4cc }));
      tt.position.set(bx, 0.8, 0.3);
      scene.add(t, tt);
      for (const sx of [-0.85, 0.85]) {
        const st = new THREE.Mesh(stoolGeo, lam(0x7c8087));
        st.position.set(bx + sx, 0.23, 0.3);
        const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.17, 0.4, 4, 8), lam(color));
        body.position.set(bx + sx, 0.85, 0.3);
        const head = new THREE.Mesh(new THREE.SphereGeometry(0.13, 10, 8), lam(0xe8c4a0));
        head.position.set(bx + sx, 1.3, 0.3);
        scene.add(st, body, head);
      }
    }

    // 주문 후에 나타나는 음식 (고기 + 쌈채소 + 반찬 + 소주병)
    this.food.visible = false;
    const meatPink = lam(0xe59a8a);
    const fat = lam(0xfbece4);
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2;
      const m = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.025, 0.07), meatPink);
      m.position.set(Math.cos(a) * 0.12, 0.855, 1.4 + Math.sin(a) * 0.12);
      m.rotation.y = a + 0.6;
      const f = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.005, 0.022), fat);
      f.position.set(m.position.x, 0.871, m.position.z);
      f.rotation.y = m.rotation.y;
      this.food.add(m, f);
    }
    const dish = (x: number, z: number, color: number, r = 0.11) => {
      const plate = new THREE.Mesh(new THREE.CylinderGeometry(r, r * 0.9, 0.03, 12), lam(0xf4f1ea));
      plate.position.set(x, 0.815, 1.4 + z);
      const mound = new THREE.Mesh(new THREE.SphereGeometry(r * 0.75, 8, 6), lam(color));
      mound.scale.y = 0.45;
      mound.position.set(x, 0.84, 1.4 + z);
      this.food.add(plate, mound);
    };
    dish(-0.42, 0.18, 0x5fbf6a); // 상추
    dish(-0.3, -0.38, 0xd62828); // 김치
    dish(0.4, -0.3, 0x8a5a2b); // 쌈장
    dish(0.42, 0.28, 0xf6f1d8, 0.08); // 마늘
    for (const [bx, bz] of [[0.52, 0.0], [-0.56, 0.05]]) {
      const bottle = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.04, 0.2, 8), lam(0x2e9a4f));
      bottle.position.set(bx, 0.9, 1.4 + bz);
      const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.03, 0.08, 8), lam(0x2e9a4f));
      neck.position.set(bx, 1.04, 1.4 + bz);
      const label = new THREE.Mesh(new THREE.CylinderGeometry(0.0415, 0.0415, 0.07, 8), lam(0xe9f5ec));
      label.position.set(bx, 0.9, 1.4 + bz);
      this.food.add(bottle, neck, label);
    }
    scene.add(this.food);

    // 김
    const dot = softDot();
    for (let i = 0; i < 4; i++) {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: dot, transparent: true, opacity: 0.35, depthWrite: false }));
      s.visible = false;
      s.scale.setScalar(0.5);
      scene.add(s);
      this.steam.push({ s, phase: i / 4 });
    }

    // 벽 메뉴판 탭
    const hit = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 1.6), new THREE.MeshBasicMaterial());
    hit.visible = false;
    hit.position.copy(this.board.position);
    hit.position.z += 0.02;
    scene.add(hit);
    this.picker = new TapPicker(canvas, this.camera, (hit) => {
      if (hit) this.ui?.requestMenuScan();
    });
    this.picker.targets = [hit];
  }

  prime(): void {
    /* 오디오 잠금 해제는 main 의 전역 제스처 처리가 한다 */
  }

  enter(ctx: ExperienceContext): void {
    this.food.visible = false;
    this.ui = new RestaurantUi(ctx.content);
    this.ui.onStep((s) => {
      ctx.setSubtitle(SUBTITLES[s] ?? '');
      if (s === 'bill') this.food.visible = true; // 먹고 난 뒤의 식탁
    });
    this.ui.onOrder(() => (this.food.visible = true));
    this.ui.onDone(() => ctx.exit());
    this.picker.attach();
  }

  leave(): void {
    this.picker.detach();
    this.ui?.dispose();
    this.ui = null;
    this.food.visible = false;
  }

  update(_dt: number, time: number): void {
    // 아주 약한 카메라 흔들림
    this.camera.position.set(Math.sin(time * 0.3) * 0.08, 2.1 + Math.sin(time * 0.45) * 0.02, this.camZ);
    this.camera.lookAt(0, 1.3, 0.6);
    const show = this.food.visible;
    for (const st of this.steam) {
      st.s.visible = show;
      if (!show) continue;
      const t = (time * 0.25 + st.phase) % 1;
      st.s.position.set(Math.sin(t * 6 + st.phase * 9) * 0.1, 0.95 + t * 0.9, 1.4);
      st.s.scale.setScalar(0.25 + t * 0.55);
      (st.s.material as THREE.SpriteMaterial).opacity = 0.4 * (1 - t);
    }
  }

  resize(width: number, height: number): void {
    const portrait = width < height;
    const cam = this.camera;
    cam.aspect = width / height;
    cam.fov = portrait ? 50 : 42;
    // 가로로 보이는 폭이 장면 폭(portrait 4.4m / landscape 6m)이 되도록 거리 계산
    const wantW = portrait ? 4.4 : 6;
    this.camZ = Math.min(14, Math.max(4, wantW / 2 / (Math.tan((cam.fov * Math.PI) / 360) * cam.aspect) + 0.6));
    cam.updateProjectionMatrix();
    // 아래/오른쪽 시트에 가리지 않도록 장면을 위/왼쪽으로 밀어 올린다
    if (portrait) cam.setViewOffset(width, height, 0, height * 0.2, width, height);
    else cam.setViewOffset(width, height, width * 0.2, 0, width, height);
  }
}

// ---------- 텍스처 ----------

function canvasTex(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d')!);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

/** 한글 전용 가로 메뉴판: 어두운 나무판 + 흰 글씨 */
export function menuBoardTexture(): THREE.CanvasTexture {
  return canvasTex(1024, 512, (g) => {
    g.fillStyle = '#3b2a1c';
    g.fillRect(0, 0, 1024, 512);
    g.strokeStyle = '#6b4a2c';
    g.lineWidth = 14;
    g.strokeRect(7, 7, 1010, 498);
    g.fillStyle = '#f2d9a6';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.font = `900 62px ${KO_FONT}`;
    g.fillText(MENU_TITLE_KO + '  차림표', 512, 64);
    g.strokeStyle = 'rgba(242,217,166,0.5)';
    g.lineWidth = 3;
    g.beginPath();
    g.moveTo(60, 104);
    g.lineTo(964, 104);
    g.stroke();
    g.fillStyle = '#ffffff';
    g.font = `800 40px ${KO_FONT}`;
    MENU.forEach((m, i) => {
      const col = i < 5 ? 0 : 1;
      const row = i % 5;
      const x = 60 + col * 480;
      const y = 160 + row * 72;
      g.textAlign = 'left';
      g.fillText(m.ko.replace(/\s*\(.*\)/, ''), x, y, 270);
      g.textAlign = 'right';
      g.fillStyle = '#ffd166';
      g.fillText(m.price.toLocaleString('en-US'), x + 420, y);
      g.fillStyle = '#ffffff';
    });
  });
}

function stripTexture(i: number): THREE.CanvasTexture {
  const items = [MENU[0], MENU[1], MENU[2], MENU[3], MENU[7], MENU[8], MENU[5], MENU[4]];
  const m = items[i % items.length];
  return canvasTex(128, 400, (g) => {
    g.fillStyle = '#fff3d6';
    g.fillRect(0, 0, 128, 400);
    g.strokeStyle = '#8c5a2b';
    g.lineWidth = 6;
    g.strokeRect(3, 3, 122, 394);
    g.fillStyle = '#7a1d1d';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    const name = m.ko.replace(/\s*\(.*\)/, '').replace(/\s*\/.*/, '');
    const chars = [...name];
    g.font = `900 64px ${KO_FONT}`;
    chars.forEach((ch, k) => g.fillText(ch, 64, 54 + k * 66));
    g.fillStyle = '#333';
    g.font = `800 30px ${KO_FONT}`;
    g.fillText(m.price.toLocaleString('en-US'), 64, 360, 110);
  });
}

export function framedFood(x: number, kind: 'samgyeopsal' | 'ramyeon'): THREE.Group {
  const g = new THREE.Group();
  const tex = canvasTex(256, 256, (c) => {
    c.fillStyle = '#fff7e6';
    c.fillRect(0, 0, 256, 256);
    drawFood(c, kind, 128, 128, 230);
  });
  const frame = new THREE.Mesh(new THREE.PlaneGeometry(0.86, 0.86), new THREE.MeshBasicMaterial({ color: 0x3b2a1c }));
  const pic = new THREE.Mesh(new THREE.PlaneGeometry(0.74, 0.74), new THREE.MeshBasicMaterial({ map: tex }));
  pic.position.z = 0.01;
  g.add(frame, pic);
  g.position.set(x, 1.95, -0.42);
  return g;
}

function softDot(): THREE.CanvasTexture {
  return canvasTex(32, 32, (g) => {
    const grad = g.createRadialGradient(16, 16, 0, 16, 16, 16);
    grad.addColorStop(0, 'rgba(255,255,255,0.9)');
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = grad;
    g.fillRect(0, 0, 32, 32);
  });
}
