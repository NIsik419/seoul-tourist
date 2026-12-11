import * as THREE from 'three';
import { PHOTO } from '../config';
import { siteUrl, siteUrlShort } from '../links';
import { captureRegion, type CssRect } from '../photo/capture';
import { downloadImage, shareImage } from '../photo/share';
import { FRAME_STYLES, SHOT_H, SHOT_W, composeStrip, loadLogo, type FrameStyle } from '../photo/strip';
import { Avatar, type PoseId } from '../player/avatar';
import { BoothUi } from '../ui/boothUi';
import { PhotoResult } from '../ui/photoResult';
import type { Spot } from '../world/spots';
import type { Experience, ExperienceContext } from './experience';

type State = 'pick' | 'countdown' | 'after' | 'result';

const FILE_NAME = 'hongdae-4cut.jpg';
const SHARE_TEXT = 'I walked Hongdae before my trip! Try it:';

/**
 * 사진 부스: 포즈 고르기 → 3-2-1 → 찰칵 ×4 → KOIN 표기·링크 들어간 4컷 스트립 → 공유/저장.
 * 사용자 카메라는 쓰지 않는다 (권한 팝업 없음). 사진 속 주인공은 3D 캐릭터.
 */
export class PhotoBooth implements Experience {
  readonly title: string;
  readonly subtitle = 'Pick a pose for shot 1';
  readonly scene = new THREE.Scene();
  /** 가게 안 K-pop 풍 배경음 + 아주 작은 바깥 소리 */
  readonly mix = { shop: 0.45, ambience: 0.06 };
  readonly camera = new THREE.PerspectiveCamera(60, 1, 0.1, 40);

  private readonly avatar = new Avatar();
  private readonly backdropMat = new THREE.MeshLambertMaterial();
  private readonly frameRect: CssRect = { x: 0, y: 0, w: 1, h: 1 };
  private style: FrameStyle = FRAME_STYLES[0];
  private state: State = 'pick';
  private timer = 0;
  private shots: HTMLCanvasElement[] = [];
  private ui: BoothUi | null = null;
  private result: PhotoResult | null = null;
  private ctx: ExperienceContext | null = null;
  private photoUrl: string | null = null;

  constructor(
    private readonly renderer: THREE.WebGLRenderer,
    spot: Spot,
    /** 완성된 4컷 (data URL). 투어 상태에 보관해 마무리 화면에서 다시 공유 */
    private readonly onPhoto: (dataUrl: string) => void,
  ) {
    this.title = spot.label;
    this.buildSet();
    this.scene.add(this.avatar.object);
    this.applyStyle(this.style);
    void loadLogo(); // 미리 받아 두기
  }

  enter(ctx: ExperienceContext): void {
    this.ctx = ctx;
    const ui = new BoothUi(ctx.content);
    ui.onPose = (id) => this.pickPose(id);
    ui.onStyle = (id) => {
      const st = FRAME_STYLES.find((s) => s.id === id);
      if (st) this.applyStyle(st);
    };
    this.ui = ui;
    const result = new PhotoResult(ctx.content);
    result.onRetake = () => this.reset();
    result.onDone = () => ctx.exit();
    result.onSave = () => {
      if (!this.photoUrl) return;
      downloadImage(this.photoUrl, FILE_NAME);
      result.setStatus("If nothing downloaded, long-press the photo and choose 'Save'.");
    };
    result.onShare = () => {
      if (!this.photoUrl) return;
      void shareImage(this.photoUrl, FILE_NAME, `${SHARE_TEXT} ${siteUrl()}`).then((r) => {
        if (r === 'unsupported') result.setStatus("Sharing isn't available here. Long-press the photo to save it.");
      });
    };
    this.result = result;
    this.reset();
    ui.setFrameRect(this.frameRect);
  }

  leave(): void {
    this.ui = null;
    this.result = null;
    this.ctx = null;
    this.shots = [];
    this.avatar.setPose('idle');
  }

  update(dt: number, time: number): void {
    this.avatar.update(dt, time);
    const ui = this.ui;
    if (!ui) return;

    if (this.state === 'countdown') {
      this.timer -= dt;
      ui.setCount(this.timer > 0 ? Math.ceil(this.timer / PHOTO.countStep) : null);
      if (this.timer <= 0 && this.avatar.settled) this.snap();
    } else if (this.state === 'after') {
      this.timer -= dt;
      if (this.timer <= 0) this.nextShotOrFinish();
    }
  }

  resize(width: number, height: number): void {
    // 뷰파인더(4:3): 위 제목줄과 아래 포즈 버튼 사이에서 가장 크게
    const top = 74;
    const bottom = width < height ? 150 : 96;
    const availH = Math.max(120, height - top - bottom);
    const h = Math.min(availH, (width - 24) * (SHOT_H / SHOT_W));
    const w = h * (SHOT_W / SHOT_H);
    Object.assign(this.frameRect, { x: (width - w) / 2, y: top + (availH - h) / 2, w, h });
    this.ui?.setFrameRect(this.frameRect);

    // 뷰파인더 안에 캐릭터가 꽉 차도록 카메라 시야와 위치를 맞춘다
    const cam = this.camera;
    const d = PHOTO.cameraDistance;
    const subjectH = PHOTO.subjectTop - PHOTO.subjectBottom;
    const totalH = subjectH / (h / height);
    const totalW = totalH * (width / height);
    cam.aspect = width / height;
    cam.fov = THREE.MathUtils.radToDeg(2 * Math.atan(totalH / 2 / d));
    cam.updateProjectionMatrix();
    const fromTop = (this.frameRect.y + h / 2) / height;
    const fromLeft = (this.frameRect.x + w / 2) / width;
    const cy = (PHOTO.subjectTop + PHOTO.subjectBottom) / 2 - (0.5 - fromTop) * totalH;
    const cx = -(0.5 - fromLeft) * totalW;
    cam.position.set(cx, cy, d);
    cam.lookAt(cx, cy, 0);
  }

  // ---------- 흐름 ----------

  private reset(): void {
    this.shots = [];
    this.photoUrl = null;
    this.state = 'pick';
    this.avatar.setPose('idle');
    this.result?.hide();
    const ui = this.ui;
    if (!ui) return;
    ui.setVisible(true);
    for (let i = 0; i < PHOTO.shots; i++) ui.setShot(i, null);
    ui.setCurrent(0);
    ui.setCount(null);
    ui.setStyle(this.style.id);
    ui.setPicking(true, true);
    this.ctx?.setSubtitle(this.subtitle);
  }

  private pickPose(id: PoseId): void {
    if (this.state !== 'pick') return;
    this.avatar.setPose(id);
    this.state = 'countdown';
    this.timer = PHOTO.countStep * 3;
    this.ui?.setPicking(false, false);
    this.ctx?.setSubtitle('Hold that pose!');
  }

  private snap(): void {
    const ui = this.ui;
    if (!ui) return;
    const shot = captureRegion(this.renderer, this.scene, this.camera, this.frameRect, SHOT_W, SHOT_H);
    const i = this.shots.length;
    this.shots.push(shot);
    ui.setCount(null);
    ui.flash();
    ui.setShot(i, shot);
    this.state = 'after';
    this.timer = PHOTO.afterShot;
  }

  private nextShotOrFinish(): void {
    const n = this.shots.length;
    if (n < PHOTO.shots) {
      this.state = 'pick';
      this.ui?.setCurrent(n);
      this.ui?.setPicking(true, false);
      this.ctx?.setSubtitle(`Pick a pose for shot ${n + 1}`);
      return;
    }
    this.state = 'result';
    this.ui?.setVisible(false);
    this.ctx?.setSubtitle('Save it or share it!');
    const shots = this.shots;
    const style = this.style;
    void loadLogo().then((logo) => {
      if (this.state !== 'result' || this.shots !== shots) return;
      const url = composeStrip(shots, style, siteUrlShort(), logo).toDataURL('image/jpeg', 0.9);
      this.photoUrl = url;
      this.onPhoto(url);
      this.result?.show(url);
    });
  }

  // ---------- 세트 ----------

  private applyStyle(st: FrameStyle): void {
    this.style = st;
    this.backdropMat.color.setHex(st.backdrop);
    this.scene.background = new THREE.Color(st.backdrop).multiplyScalar(0.8);
    this.ui?.setStyle(st.id);
  }

  private buildSet(): void {
    this.scene.add(new THREE.HemisphereLight(0xffffff, 0x9a8f99, 2.0));
    const front = new THREE.DirectionalLight(0xffffff, 1.3);
    front.position.set(0.5, 2.5, 6);
    this.scene.add(front);

    const backdrop = new THREE.Mesh(new THREE.PlaneGeometry(40, 20), this.backdropMat);
    backdrop.position.set(0, 4, -1.2);
    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(40, 12).rotateX(-Math.PI / 2),
      new THREE.MeshLambertMaterial({ color: 0xf4f1ee }),
    );
    floor.position.z = 3;
    this.scene.add(backdrop, floor);

    // 배경판의 반짝이 점 (InstancedMesh 한 번에)
    const dots = new THREE.InstancedMesh(
      new THREE.CircleGeometry(0.06, 10),
      new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.7 }),
      60,
    );
    const m = new THREE.Matrix4();
    let seed = 7;
    const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < 60; i++) {
      const s = 0.5 + rand() * 1.2;
      m.makeScale(s, s, 1).setPosition(-4 + rand() * 8, 0.3 + rand() * 3.2, -1.19);
      dots.setMatrixAt(i, m);
    }
    this.scene.add(dots);
  }
}
