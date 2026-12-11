import * as THREE from 'three';
import './ui/styles.css';
import { CAMERA, RENDER } from './config';
import { InputManager } from './controls/input';
import { JoystickInput } from './controls/joystick';
import { KeyboardInput } from './controls/keyboard';
import { BuskingShow } from './interiors/busking';
import { CosmeticsShop } from './interiors/cosmetics';
import type { Experience } from './interiors/experience';
import { ExperienceHost } from './interiors/host';
import { PhotoBooth } from './interiors/photoBooth';
import { VarietyStore } from './interiors/variety';
import { CameraRig } from './player/cameraRig';
import { Player } from './player/player';
import { Tour } from './tour/tour';
import { koinAppUrl, siteUrl } from './links';
import { shareImage } from './photo/share';
import { ExperienceFrame } from './ui/experienceFrame';
import { Finale } from './ui/finale';
import { Hud } from './ui/hud';
import { GuideArrow } from './world/guideArrow';
import { SPOTS, createSpotMarkers, type Spot } from './world/spots';
import { createStreet } from './world/street';

const app = document.getElementById('app')!;
const isTouch = window.matchMedia('(pointer: coarse)').matches || navigator.maxTouchPoints > 0;

function createRenderer(): THREE.WebGLRenderer | null {
  const dpr = window.devicePixelRatio || 1;
  try {
    const renderer = new THREE.WebGLRenderer({
      antialias: dpr < RENDER.antialiasBelowDpr,
      powerPreference: 'default',
      stencil: false,
    });
    renderer.setPixelRatio(Math.min(dpr, RENDER.maxPixelRatio));
    renderer.domElement.className = 'scene';
    return renderer;
  } catch {
    return null;
  }
}

function showFatal(message: string) {
  const el = document.createElement('div');
  el.className = 'fatal';
  el.textContent = message;
  app.appendChild(el);
}

function start() {
  const renderer = createRenderer();
  if (!renderer) {
    showFatal('Your browser cannot show 3D content. Try opening this link in Safari or Chrome.');
    return;
  }
  app.appendChild(renderer.domElement);

  // ---------- Scene ----------
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(RENDER.sky);
  scene.fog = new THREE.Fog(RENDER.sky, RENDER.fogNear, RENDER.fogFar);
  scene.add(new THREE.HemisphereLight(0xdfe6ff, 0x3a3340, 1.6));
  const sun = new THREE.DirectionalLight(0xfff1dd, 1.4);
  sun.position.set(-10, 20, 8);
  scene.add(sun);

  const camera = new THREE.PerspectiveCamera(CAMERA.fov, 1, 0.1, RENDER.fogFar + 10);

  scene.add(createStreet(SPOTS));
  const markers = createSpotMarkers(SPOTS);
  scene.add(markers.group);

  const player = new Player();
  scene.add(player.object);

  const arrow = new GuideArrow();
  scene.add(arrow.group);

  const rig = new CameraRig(camera);
  rig.update(0, player.position, true);

  // ---------- Input / UI ----------
  const hud = new Hud(app);
  const input = new InputManager([new KeyboardInput(), new JoystickInput(hud.root)]);
  const tour = new Tour(SPOTS);
  hud.setProgress(0, SPOTS.length);
  hud.setHint(isTouch ? 'Drag on the left side to walk' : 'Use WASD or arrow keys to walk');

  // ---------- Experiences (가게 내부 / 버스킹 관람) ----------
  const spotById = (id: string) => SPOTS.find((s) => s.id === id)!;
  const busking = new BuskingShow(scene, spotById('busking'));
  const factories: Record<string, () => Experience> = {
    cosmetics: () => new CosmeticsShop(renderer.domElement, spotById('cosmetics')),
    variety: () => new VarietyStore(renderer.domElement, spotById('variety')),
    photo: () =>
      new PhotoBooth(renderer, spotById('photo'), (url) => {
        tour.photo = url;
      }),
    busking: () => busking,
  };
  const built = new Map<string, Experience>(); // 한 번 만든 체험은 재사용
  const experienceSpot = new Map<Experience, Spot>();

  const frame = new ExperienceFrame(app);

  // ---------- 마무리 화면 ----------
  const finale = new Finale(app);
  const openFinale = () => {
    input.reset();
    input.enabled = false;
    hud.setVisible(false);
    finale.show({ spots: SPOTS.map((s) => s.label), photo: tour.photo });
  };
  finale.onClose = () => {
    finale.hide();
    input.enabled = true;
    hud.setVisible(true);
    hud.showFinish(openFinale);
  };
  finale.onGetKoin = () => {
    const url = koinAppUrl();
    if (url) window.open(url, '_blank', 'noopener');
    else finale.setNote('The download link is coming soon!');
  };
  finale.onShare = () => {
    if (!tour.photo) return;
    void shareImage(tour.photo, 'hongdae-4cut.jpg', `I walked Hongdae before my trip! Try it: ${siteUrl()}`).then(
      (r) => {
        if (r === 'unsupported') finale.setNote('Long-press the photo to save it, then share it anywhere.');
      },
    );
  };

  const host = new ExperienceHost(frame, {
    onOpen(exp) {
      input.reset();
      input.enabled = false;
      hud.setVisible(false);
      // 거리 씬을 그대로 쓰는 체험(버스킹)은 캐릭터·화살표가 시야를 가리지 않게
      const onStreet = exp.scene === scene;
      player.object.visible = !onStreet;
      arrow.group.visible = !onStreet;
    },
    onClose(exp) {
      input.enabled = true;
      hud.setVisible(true);
      player.object.visible = true;
      arrow.group.visible = true;
      const spot = experienceSpot.get(exp);
      if (!spot) return;
      const first = !tour.visited.has(spot.id);
      tour.markVisited(spot);
      hud.setProgress(tour.visited.size, SPOTS.length);
      if (tour.isComplete && first) openFinale();
    },
  });

  hud.onEnter((spot: Spot) => {
    if (host.active || host.isBusy || finale.isOpen) return;
    let exp = built.get(spot.id);
    if (!exp) {
      const make = factories[spot.id];
      if (!make) return;
      exp = make();
      built.set(spot.id, exp);
      experienceSpot.set(exp, spot);
    }
    host.open(exp);
  });

  // PC: Enter 키로 들어가고 Esc 로 나오기
  window.addEventListener('keydown', (e) => {
    if (e.repeat) return;
    if (e.key === 'Escape' && host.active) host.close();
    else if (e.key === 'Escape' && finale.isOpen) finale.onClose();
    else if (e.key === 'Enter' && !host.active && !finale.isOpen && hud.triggerEnter()) e.preventDefault();
  });

  // ---------- Resize ----------
  const resize = () => {
    const w = app.clientWidth || window.innerWidth;
    const h = app.clientHeight || window.innerHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    // 세로 화면에서는 시야를 넓혀 양옆 가게가 보이게
    camera.fov = w < h ? CAMERA.fov + 12 : CAMERA.fov;
    camera.updateProjectionMatrix();
    host.resize(w, h);
  };
  resize();
  window.addEventListener('resize', resize);
  window.visualViewport?.addEventListener('resize', resize);

  // ---------- Lifecycle ----------
  const clock = new THREE.Clock();
  let running = true;
  document.addEventListener('visibilitychange', () => {
    running = document.visibilityState === 'visible';
    if (!running) input.reset();
    clock.getDelta(); // 복귀 시 dt 튐 방지
  });
  renderer.domElement.addEventListener('webglcontextlost', (e) => {
    e.preventDefault();
    running = false;
    showFatal('The 3D view was interrupted. Please reload the page.');
  });

  // ---------- Loop ----------
  let firstMove = true;

  renderer.setAnimationLoop(() => {
    if (!running) return;
    const dt = Math.min(clock.getDelta(), 0.05);
    const time = clock.elapsedTime;

    const exp = host.active;
    if (exp) {
      exp.update(dt, time);
      renderer.render(exp.scene, exp.camera);
      return;
    }

    const move = input.read();
    if (firstMove && (move.x !== 0 || move.y !== 0)) firstMove = false;

    player.update(dt, move);
    rig.update(dt, player.position);
    busking.idle(time);

    const next = tour.nextSpot();
    arrow.update(time, player.position, next ? tour.pointOf(next) : null);
    markers.update(time, tour.visited);
    hud.setNearbySpot(tour.nearbySpot(player.position));
    if (!firstMove) {
      hud.setHint(next ? `Next: ${next.label}` : 'Tour complete!');
    }

    renderer.render(scene, camera);
  });
}

start();
