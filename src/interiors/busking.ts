import * as THREE from 'three';
import { BUILDING_FRONT_Z, CAMERA } from '../config';
import type { Spot } from '../world/spots';
import { BuskerMusic } from './buskerMusic';
import type { Experience, ExperienceContext } from './experience';

const STAGE_TOP = 0.5; // spots.ts 무대 높이와 같게
const NOTE_COUNT = 6;
const NOTE_LIFE = 2.6;

/**
 * 버스킹 무대 "Watch": 거리 씬 그대로, 카메라만 무대 정면 관객석으로 옮긴다.
 * 연주자·관객은 평소에도 거리에 서 있고, 관람 중에만 음표·음악이 나온다.
 */
export class BuskingShow implements Experience {
  readonly title: string;
  readonly subtitle = 'Live street music, Hongdae style';
  readonly camera = new THREE.PerspectiveCamera(CAMERA.fov, 1, 0.1, 60);

  private readonly performer = new THREE.Group();
  private readonly body = new THREE.Group();
  private readonly guitar: THREE.Group;
  private readonly notes: THREE.Sprite[] = [];
  private readonly music = new BuskerMusic();
  private readonly stagePos: THREE.Vector3;
  private readonly camBase: THREE.Vector3;
  private readonly lookAt: THREE.Vector3;
  private watching = false;
  private watchTime = 0;

  constructor(
    readonly scene: THREE.Scene,
    spot: Spot,
  ) {
    this.title = spot.label;
    const s = spot.side;
    // 무대 위 연주자 자리 (spots.ts: 무대 중심은 건물선에서 안쪽 2.5m)
    this.stagePos = new THREE.Vector3(spot.x, STAGE_TOP, s * (BUILDING_FRONT_Z + 2.3));
    this.camBase = new THREE.Vector3(spot.x, 2.6, s * (BUILDING_FRONT_Z - 8));
    this.lookAt = new THREE.Vector3(spot.x, 1.3, this.stagePos.z);

    // ---- 연주자 (임시 도형) ----
    const shirt = new THREE.MeshLambertMaterial({ color: 0x2ec4b6 });
    const skin = new THREE.MeshLambertMaterial({ color: 0xf1d3b3 });
    const dark = new THREE.MeshLambertMaterial({ color: 0x2b2d42 });
    const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.3, 0.7, 4, 10), shirt);
    torso.position.y = 0.75;
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.23, 14, 10), skin);
    head.position.y = 1.52;
    const hair = new THREE.Mesh(new THREE.SphereGeometry(0.245, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), dark);
    hair.position.y = 1.56;
    this.guitar = new THREE.Group();
    const gBody = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.26, 0.1, 16).rotateX(Math.PI / 2), new THREE.MeshLambertMaterial({ color: 0xd4a373 }));
    const gNeck = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.07, 0.05), dark);
    gNeck.position.x = 0.45;
    this.guitar.add(gBody, gNeck);
    this.guitar.position.set(0, 0.7, 0.3);
    this.guitar.rotation.z = 0.45;
    this.body.add(torso, head, hair, this.guitar);
    const mic = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 1.5, 6), dark);
    mic.position.set(0, 0.75, 0.55);
    this.performer.add(this.body, mic);
    this.performer.position.copy(this.stagePos);
    // 연주자 로컬 +z 가 도로 쪽(관객)을 보게
    this.performer.rotation.y = s === 1 ? Math.PI : 0;
    scene.add(this.performer);

    // ---- 관객 몇 명 (트리거 링은 비워 두고 양옆에) ----
    const crowdGeo = new THREE.CapsuleGeometry(0.28, 0.75, 3, 8);
    const colors = [0xffb703, 0x8338ec, 0x3a86ff, 0xfb5607, 0x06d6a0];
    const spotsXZ = [
      [-3.2, 0.2],
      [-2.4, 0.9],
      [2.4, 0.8],
      [3.1, 0.1],
      [3.8, 1.0],
    ];
    spotsXZ.forEach(([dx, dz], i) => {
      const m = new THREE.Mesh(crowdGeo, new THREE.MeshLambertMaterial({ color: colors[i] }));
      m.position.set(spot.x + dx, 0.66, s * (BUILDING_FRONT_Z - 1.2 + dz));
      scene.add(m);
    });

    // ---- 음표 스프라이트 (관람 중에만) ----
    const noteMat = new THREE.SpriteMaterial({ map: makeNoteTexture(), transparent: true, depthWrite: false });
    for (let i = 0; i < NOTE_COUNT; i++) {
      const sp = new THREE.Sprite(noteMat.clone());
      sp.scale.setScalar(0.45);
      sp.visible = false;
      scene.add(sp);
      this.notes.push(sp);
    }
  }

  /** 거리에 있을 때도 매 프레임 호출: 연주자 가볍게 흔들기 */
  idle(time: number): void {
    if (this.watching) return;
    this.body.rotation.z = Math.sin(time * 1.6) * 0.04;
  }

  prime(): void {
    this.music.unlock();
  }

  enter(ctx: ExperienceContext): void {
    this.watching = true;
    this.watchTime = 0;
    for (const n of this.notes) n.visible = true;
    this.music.start();

    const card = document.createElement('div');
    card.className = 'xp-card busk-card';
    const text = document.createElement('p');
    text.textContent =
      'Street musicians play around Hongdae most evenings, especially on weekends. Stop by, listen, and cheer them on!';
    const sound = document.createElement('button');
    sound.type = 'button';
    sound.className = 'btn-secondary';
    const label = () => (sound.textContent = this.music.muted ? '🔇 Sound off' : '🔊 Sound on');
    label();
    sound.addEventListener('click', () => {
      this.music.unlock();
      this.music.setMuted(!this.music.muted);
      label();
    });
    card.append(text, sound);
    ctx.content.appendChild(card);
  }

  leave(): void {
    this.watching = false;
    for (const n of this.notes) n.visible = false;
    this.music.stop();
  }

  update(dt: number, time: number): void {
    this.watchTime += dt;
    const beat = (time * 96) / 60; // BPM 과 맞춘 흔들림
    this.body.rotation.z = Math.sin(beat * Math.PI) * 0.06;
    this.body.position.y = Math.abs(Math.sin(beat * Math.PI)) * 0.04;
    this.guitar.rotation.z = 0.45 + Math.sin(beat * Math.PI * 2) * 0.05;

    for (let i = 0; i < this.notes.length; i++) {
      const n = this.notes[i];
      const t = (this.watchTime + (i * NOTE_LIFE) / this.notes.length) % NOTE_LIFE;
      const u = t / NOTE_LIFE;
      n.position.set(
        this.stagePos.x + Math.sin(i * 2.1 + t * 2) * 0.9,
        this.stagePos.y + 1.4 + u * 1.8,
        this.stagePos.z + Math.cos(i * 1.7) * 0.3,
      );
      n.material.opacity = Math.sin(u * Math.PI);
    }

    // 천천히 좌우로 움직이는 관람 카메라
    const sway = Math.sin(this.watchTime * 0.25) * 0.8;
    this.camera.position.set(this.camBase.x + sway, this.camBase.y, this.camBase.z);
    this.camera.lookAt(this.lookAt);
  }

  resize(width: number, height: number): void {
    this.camera.aspect = width / height;
    this.camera.fov = width < height ? CAMERA.fov + 12 : CAMERA.fov - 5;
    this.camera.updateProjectionMatrix();
  }
}

function makeNoteTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 64;
  const c = canvas.getContext('2d')!;
  c.fillStyle = '#ffffff';
  c.font = 'bold 52px system-ui, sans-serif';
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.shadowColor = 'rgba(199,125,255,0.9)';
  c.shadowBlur = 8;
  c.fillText('♪', 32, 34);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
