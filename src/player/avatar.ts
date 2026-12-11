import * as THREE from 'three';

/**
 * 사진 부스용 포즈 캐릭터 (임시 도형, 거리 캐릭터와 같은 색).
 * 팔은 어깨·팔꿈치 두 관절. 나중에 GLB + 애니메이션 클립으로 바꿀 때 이 파일만 교체.
 * 캐릭터는 +z(카메라 쪽)를 본다. "R" = 화면 오른쪽(+x) 팔.
 */
export type PoseId = 'idle' | 'vsign' | 'heart' | 'wave' | 'jump' | 'cool';

export const POSE_BUTTONS: { id: Exclude<PoseId, 'idle'>; label: string; emoji: string }[] = [
  { id: 'vsign', label: 'V sign', emoji: '✌️' },
  { id: 'heart', label: 'Heart', emoji: '💖' },
  { id: 'wave', label: 'Wave', emoji: '👋' },
  { id: 'jump', label: 'Jump', emoji: '🙌' },
  { id: 'cool', label: 'Cool', emoji: '😎' },
];

interface ArmPose {
  /** 어깨: z 회전(+ 는 바깥으로 들어 올림), x 회전(- 는 앞으로) */
  sz: number;
  sx: number;
  /** 팔꿈치 z 회전. 팔을 들었을 때 + 는 머리 쪽, 내렸을 때 - 는 몸 쪽으로 굽힘 */
  ez: number;
}

interface Pose {
  r: ArmPose;
  l: ArmPose;
  /** 몸 기울기, 머리 기울기, 점프 높이 */
  tilt: number;
  head: number;
  lift: number;
  /** 손(r/l)이나 머리 위(top), 얼굴(face)에 붙는 이모지 */
  props: { at: 'r' | 'l' | 'top' | 'face'; emoji: string }[];
}

const DOWN: ArmPose = { sz: 0.12, sx: 0, ez: 0 };

const POSES: Record<PoseId, Pose> = {
  idle: { r: DOWN, l: DOWN, tilt: 0, head: 0, lift: 0, props: [] },
  vsign: {
    r: { sz: 2.5, sx: -0.2, ez: 1.4 },
    l: { sz: 0.55, sx: 0, ez: -1.9 },
    tilt: 0.08,
    head: 0.2,
    lift: 0,
    props: [{ at: 'r', emoji: '✌️' }],
  },
  heart: {
    r: { sz: 2.55, sx: 0, ez: 1.25 },
    l: { sz: 2.55, sx: 0, ez: 1.25 },
    tilt: 0,
    head: 0,
    lift: 0,
    props: [{ at: 'top', emoji: '💖' }],
  },
  wave: {
    r: { sz: 2.2, sx: 0, ez: 0.4 },
    l: DOWN,
    tilt: -0.06,
    head: -0.12,
    lift: 0,
    props: [{ at: 'r', emoji: '👋' }],
  },
  jump: {
    r: { sz: 2.75, sx: 0, ez: 0.2 },
    l: { sz: 2.75, sx: 0, ez: 0.2 },
    tilt: 0,
    head: 0,
    lift: 0.35,
    props: [{ at: 'top', emoji: '✨' }],
  },
  cool: {
    r: { sz: 0.6, sx: 0, ez: -1.6 },
    l: { sz: 0.6, sx: 0, ez: -1.6 },
    tilt: 0,
    head: 0.1,
    lift: 0,
    props: [{ at: 'face', emoji: '😎' }],
  },
};

const SHOULDER_X = 0.36;
const SHOULDER_Y = 1.2;
const UPPER = 0.3;
const FORE = 0.3;

class Arm {
  readonly shoulder = new THREE.Group();
  readonly elbow = new THREE.Group();
  readonly hand = new THREE.Group();
  readonly cur: ArmPose = { ...DOWN };

  constructor(
    private readonly side: 1 | -1,
    sleeve: THREE.Material,
    skin: THREE.Material,
  ) {
    const upperGeo = new THREE.CapsuleGeometry(0.09, UPPER - 0.1, 3, 8);
    const upper = new THREE.Mesh(upperGeo, sleeve);
    upper.position.y = -UPPER / 2;
    this.elbow.position.y = -UPPER;
    const fore = new THREE.Mesh(upperGeo, sleeve);
    fore.position.y = -FORE / 2;
    this.hand.position.y = -FORE - 0.04;
    this.hand.add(new THREE.Mesh(new THREE.SphereGeometry(0.085, 10, 8), skin));
    this.elbow.add(fore, this.hand);
    this.shoulder.add(upper, this.elbow);
    this.shoulder.position.set(side * SHOULDER_X, SHOULDER_Y, 0);
  }

  apply(target: ArmPose, k: number): void {
    const c = this.cur;
    c.sz += (target.sz - c.sz) * k;
    c.sx += (target.sx - c.sx) * k;
    c.ez += (target.ez - c.ez) * k;
    // 왼쪽 팔은 z 회전 방향이 반대
    this.shoulder.rotation.set(c.sx, 0, this.side * c.sz);
    this.elbow.rotation.set(0, 0, this.side * c.ez);
  }
}

export class Avatar {
  readonly object = new THREE.Group();
  private readonly body = new THREE.Group();
  private readonly head = new THREE.Group();
  private readonly armR: Arm;
  private readonly armL: Arm;
  private readonly props = new Map<string, THREE.Sprite>();
  private pose: PoseId = 'idle';
  private tilt = 0;
  private headTilt = 0;
  private lift = 0;
  private poseTime = 0;

  constructor() {
    const jacket = new THREE.MeshLambertMaterial({ color: 0xff6b6b });
    const skin = new THREE.MeshLambertMaterial({ color: 0xffffff });
    const dark = new THREE.MeshLambertMaterial({ color: 0x2b2d42 });

    const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.32, 0.7, 4, 12), jacket);
    torso.position.y = 0.75;

    const face = new THREE.Mesh(new THREE.SphereGeometry(0.26, 16, 12), skin);
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.275, 16, 8, 0, Math.PI * 2, 0, Math.PI * 0.45), jacket);
    cap.position.y = 0.02;
    const brim = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.04, 0.22), jacket);
    brim.position.set(0, 0.1, 0.25);
    const eyeGeo = new THREE.SphereGeometry(0.035, 8, 6);
    const eyeL = new THREE.Mesh(eyeGeo, dark);
    eyeL.position.set(-0.09, 0.0, 0.235);
    const eyeR = eyeL.clone();
    eyeR.position.x = 0.09;
    const smile = new THREE.Mesh(new THREE.TorusGeometry(0.06, 0.012, 4, 12, Math.PI), dark);
    smile.rotation.z = Math.PI;
    smile.position.set(0, -0.08, 0.245);
    this.head.add(face, cap, brim, eyeL, eyeR, smile);
    this.head.position.y = 1.58;

    this.armR = new Arm(1, jacket, skin);
    this.armL = new Arm(-1, jacket, skin);
    this.body.add(torso, this.head, this.armR.shoulder, this.armL.shoulder);

    // 바닥 그림자 원판
    const blob = new THREE.Mesh(
      new THREE.CircleGeometry(0.5, 20).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.25, depthWrite: false }),
    );
    blob.position.y = 0.01;
    this.object.add(this.body, blob);

    for (const p of Object.values(POSES)) for (const prop of p.props) this.ensureProp(prop.emoji);
  }

  setPose(id: PoseId): void {
    this.pose = id;
    this.poseTime = 0;
    const p = POSES[id];
    for (const s of this.props.values()) {
      s.visible = false;
      s.removeFromParent();
    }
    for (const prop of p.props) {
      const s = this.props.get(prop.emoji)!;
      s.visible = true;
      s.position.set(0, 0, 0.12);
      s.scale.setScalar(0.42);
      if (prop.at === 'r') this.armR.hand.add(s);
      else if (prop.at === 'l') this.armL.hand.add(s);
      else if (prop.at === 'top') {
        s.position.set(0, 0.62, 0.1);
        s.scale.setScalar(0.5);
        this.head.add(s);
      } else {
        s.position.set(0, 0.02, 0.3);
        s.scale.setScalar(0.5);
        this.head.add(s);
      }
    }
  }

  /** 포즈 전환이 거의 끝났는지 (사진 찍기 전 확인) */
  get settled(): boolean {
    return this.poseTime > 0.45;
  }

  update(dt: number, time: number): void {
    this.poseTime += dt;
    const p = POSES[this.pose];
    const k = 1 - Math.exp(-12 * dt);
    let r = p.r;
    if (this.pose === 'wave') r = { ...r, sz: r.sz + Math.sin(time * 9) * 0.18 };
    this.armR.apply(r, k);
    this.armL.apply(p.l, k);
    this.tilt += (p.tilt - this.tilt) * k;
    this.headTilt += (p.head - this.headTilt) * k;
    const lift = p.lift > 0 ? p.lift * Math.abs(Math.sin(time * 4)) : 0;
    this.lift += (lift - this.lift) * k;
    this.body.rotation.z = this.tilt;
    this.head.rotation.z = this.headTilt;
    this.body.position.y = this.lift + (this.pose === 'idle' ? Math.sin(time * 2) * 0.015 : 0);
  }

  private ensureProp(emoji: string): void {
    if (this.props.has(emoji)) return;
    const s = new THREE.Sprite(
      new THREE.SpriteMaterial({ map: makeEmojiTexture(emoji), transparent: true, depthWrite: false }),
    );
    s.visible = false;
    this.props.set(emoji, s);
  }
}

function makeEmojiTexture(emoji: string): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const ctx = c.getContext('2d')!;
  ctx.font = '100px "Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(emoji, 64, 70);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
