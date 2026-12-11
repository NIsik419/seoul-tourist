import * as THREE from 'three';
import './ui/styles.css';
import { CAMERA, RENDER } from './config';
import { InputManager } from './controls/input';
import { JoystickInput } from './controls/joystick';
import { KeyboardInput } from './controls/keyboard';
import { CameraRig } from './player/cameraRig';
import { Player } from './player/player';
import { Tour } from './tour/tour';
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

  hud.onEnter((spot: Spot) => {
    // TODO(next): 가게 내부 씬 / 미니게임으로 전환
    tour.markVisited(spot);
    hud.setProgress(tour.visited.size, SPOTS.length);
    hud.toast(tour.isComplete ? "You've walked the whole block!" : `${spot.label}: coming soon`);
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

    const move = input.read();
    if (firstMove && (move.x !== 0 || move.y !== 0)) firstMove = false;

    player.update(dt, move);
    rig.update(dt, player.position);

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
