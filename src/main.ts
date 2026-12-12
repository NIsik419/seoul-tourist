import * as THREE from 'three';
import './ui/styles.css';
import { StreetAmbience } from './audio/ambience';
import { audio, type BusName } from './audio/engine';
import { createMusic } from './audio/music';
import { AUDIO, CAMERA, LIGHTING, PLAYER, RENDER, type QualityTier } from './config';
import { StreetLighting, markShadows } from './render/lighting';
import { PostFx } from './render/postfx';
import { FrameGovernor, quality } from './render/quality';
import { InputManager } from './controls/input';
import { JoystickInput } from './controls/joystick';
import { KeyboardInput } from './controls/keyboard';
import { BuskingShow } from './interiors/busking';
import type { Experience } from './interiors/experience';
import { ExperienceHost } from './interiors/host';
import { loadPartnerConfig } from './interiors/partnerConfig';
import { PlacesMenu } from './ui/placesMenu';
import { CameraRig } from './player/cameraRig';
import { Player } from './player/player';
import { Tour } from './tour/tour';
import type { GbgRegion } from './scenes/gyeongbokgung/region';
import { koinAppUrl, siteUrl } from './links';
import { shareImage } from './photo/share';
import { ExperienceFrame } from './ui/experienceFrame';
import { Finale } from './ui/finale';
import { SoundButton } from './ui/soundButton';
import { Hud } from './ui/hud';
import { MiniMap } from './ui/miniMap';
import { GuideArrow } from './world/guideArrow';
import { SPOTS, createSpotMarkers, type Spot } from './world/spots';
import { createMurals } from './world/mural';
import { createPedestrians } from './world/pedestrians';
import { createSigns } from './world/signs';
import { createBbqFront } from './world/bbqFront';
import { createBuskingPlaza } from './world/buskingPlaza';
import { mergeStatic } from './world/mergeStatic';
import { createFacades } from './world/facades';
import { createMenuBoards } from './world/menuBoards';
import { DAY, daySkyTexture } from './world/sky';
import { createStreetProps } from './world/streetProps';
import { createStalls } from './world/stalls';
import { createStreet } from './world/street';
import { createStringLights } from './world/stringLights';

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
    renderer.setPixelRatio(Math.min(dpr, RENDER.maxPixelRatio, quality.settings.pixelRatio));
    // 색을 보존하면서 밝은 곳만 눌러 주는 톤 매핑 (MeshLambert/Basic 에 비용 거의 없음). 후처리 쓸 때는 OutputPass 가 같은 값을 적용
    renderer.toneMapping = THREE.NeutralToneMapping;
    renderer.toneMappingExposure = LIGHTING.exposure;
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
  // 밝고 캐주얼한 오후: 맑은 하늘 + 따뜻한 햇빛 (그림자는 쓰지 않음)
  scene.background = daySkyTexture();
  scene.fog = new THREE.Fog(DAY.fog, RENDER.fogNear, RENDER.fogFar);
  const lighting = new StreetLighting(scene);
  lighting.apply(renderer);
  const postfx = new PostFx(renderer);
  postfx.prepare();

  const camera = new THREE.PerspectiveCamera(CAMERA.fov, 1, 0.1, RENDER.fogFar + 10);

  const streetGroup = createStreet(SPOTS);
  scene.add(streetGroup);
  const markers = createSpotMarkers(SPOTS);
  scene.add(markers.group);

  // 홍대 분위기: 노점·편의점 테라스, 네온 간판, 벽화, 전구 줄, 행인
  const stalls = createStalls();
  const pedestrians = createPedestrians();
  const menuBoards = createMenuBoards();
  const props = createStreetProps();
  const bbq = createBbqFront(SPOTS.find((s) => s.id === 'bbq')!);
  // 노점·거리 소품·고깃집은 같은 색 재질을 공유하므로 통째로 다시 합쳐 드로우콜을 줄인다 (김 스프라이트·전선은 그대로)
  const signs = createSigns(SPOTS, { keepClear: stalls.keepClear });
  const clutter = mergeStatic(new THREE.Group().add(stalls.group, props.group, bbq.group));
  scene.add(
    createFacades(SPOTS, {
      skipStorefront: [...stalls.keepClear, ...SPOTS.filter((s) => s.open).map((s) => ({ x: s.x, side: s.side, halfWidth: 3.4 }))],
    }),
    clutter,
    menuBoards.mesh,
    signs,
    createMurals(SPOTS.find((s) => s.kind === 'stage')!),
    createBuskingPlaza(SPOTS.find((s) => s.kind === 'stage')!),
    createStringLights(),
    pedestrians.group,
  );

  // 그림자: 건물·소품·캐릭터가 던지고, 바닥·소품·캐릭터가 받는다 (간판·창문 판은 Basic/발광이라 제외)
  markShadows(streetGroup, { castOnly: ['buildings'], receive: true });
  markShadows(clutter, { cast: true, receive: true });
  markShadows(pedestrians.group, { cast: true });

  const player = new Player([...stalls.obstacles, ...menuBoards.obstacles, ...props.obstacles, ...bbq.obstacles]);
  scene.add(player.object);
  markShadows(player.object, { cast: true, receive: true, skip: ['blob'] });
  const blob = player.object.getObjectByName('blob');

  const arrow = new GuideArrow();
  scene.add(arrow.group);

  const rig = new CameraRig(camera);
  // 개발 서버에서만: 브라우저 콘솔·자동 점검용 텔레포트 (프로덕션 빌드에서는 제거됨)
  if (import.meta.env.DEV) (window as unknown as { __koin: unknown }).__koin = { player, rig, renderer, lighting, scene };
  rig.update(0, player.position, true);

  // ---------- Input / UI ----------
  void loadPartnerConfig(); // 제휴 식당 간판·쿠폰 데이터 (public/partner.json)
  const hud = new Hud(app);
  const input = new InputManager([new KeyboardInput(), new JoystickInput(hud.root)]);
  let tour = new Tour(SPOTS);
  const hongdaeTour = tour; // 지역을 오가도 홍대 진행도 유지
  let gbgTour: Tour | null = null;
  const hongdaeBounds = player.bounds;
  const hongdaeObstacles = player.obstacles;
  const hongdaeFar = camera.far;
  // 지역: 홍대 거리 → (마무리에서) 경복궁
  let region: 'hongdae' | 'gbg' = 'hongdae';
  let activeScene: THREE.Scene = scene;
  let activeSpots: Spot[] = SPOTS;
  let gbg: GbgRegion | null = null;
  hud.setQuest('Traveler Quest', 'Visit every spot');
  hud.setProgress(0, SPOTS.length);
  hud.setHotbar([]);
  const miniMap = new MiniMap(hud.root, SPOTS);
  hud.setHint(isTouch ? 'Drag on the left side to walk' : 'Use WASD or arrow keys to walk');

  // ---------- Sound ----------
  // 첫 탭/키 입력에서 오디오 잠금 해제 (인앱 브라우저 자동재생 차단 대응)
  createMusic();
  new StreetAmbience();
  const unlockAudio = () => audio.unlock();
  for (const ev of ['pointerup', 'touchend', 'keydown', 'click']) {
    window.addEventListener(ev, unlockAudio, { capture: true, passive: true });
  }
  const BUSES: BusName[] = ['ambience', 'busking', 'shop'];
  const applyMix = (mix: Partial<Record<BusName, number>>) => {
    for (const b of BUSES) audio.setLevel(b, mix[b] ?? 0, 0.8);
  };
  const streetMix = { ambience: AUDIO.streetAmbience };
  applyMix(streetMix);

  // ---------- Experiences (가게 내부 / 버스킹 관람) ----------
  const spotById = (id: string) => SPOTS.find((s) => s.id === id)!;
  const busking = new BuskingShow(scene, spotById('busking'));
  // 가게·경복궁·지하철 코드는 처음 들어갈 때(또는 한가할 때 미리) 따로 내려받는다: 첫 화면 번들이 작아진다
  const shopHooks = () => ({
    onCollect: (item: Parameters<typeof tour.inventory.push>[0]) => {
      tour.inventory.push(item);
      hud.setHotbar(tour.inventory);
    },
    inventory: () => tour.inventory,
  });
  const factories: Record<string, () => Promise<Experience>> = {
    cosmetics: async () => new (await import('./interiors/oliveTown')).OliveTown(renderer.domElement, spotById('cosmetics'), shopHooks()),
    variety: async () => new (await import('./interiors/dasoShop')).DasoShop(renderer.domElement, spotById('variety'), shopHooks()),
    bbq: async () => new (await import('./interiors/partnerRestaurant')).PartnerRestaurant(renderer.domElement, spotById('bbq'), shopHooks()),
    photo: async () => {
      const [{ PhotoStudio }, { PhotoBooth }] = await Promise.all([import('./interiors/photoStudio'), import('./interiors/photoBooth')]);
      return new PhotoStudio(renderer.domElement, spotById('photo'), {
        ...shopHooks(),
        photoTaken: () => !!tour.photo,
        booth: new PhotoBooth(renderer, spotById('photo'), (url) => {
          tour.photo = url;
        }),
      });
    },
    busking: async () => busking,
    gate: () => gbgPoint('gate'),
    ticket: () => gbgPoint('ticket'),
    hall: () => gbgPoint('hall'),
    pavilion: () => gbgPoint('pavilion'),
    alley: () => gbgPoint('alley'),
  };
  const gbgPoint = async (id: string): Promise<Experience> => new (await import('./scenes/gyeongbokgung/gbgPoint')).GbgPoint(gbg!.scene, id as never);
  const built = new Map<string, Experience>(); // 한 번 만든 체험은 재사용
  const experienceSpot = new Map<Experience, Spot>();

  const frame = new ExperienceFrame(app);
  new SoundButton(app);

  // ---------- 마무리 화면 ----------
  const finale = new Finale(app);
  let subwayDone = false;
  let subway: Experience | null = null;
  let openSubway: () => void = () => undefined;
  let subwayViaMenu = false;
  const openFinale = () => {
    input.reset();
    input.enabled = false;
    hud.setVisible(false);
    if (region === 'gbg') {
      finale.show({
        spots: activeSpots.map((s) => s.label),
        photo: null,
        title: subwayDone ? 'You made it from Hongdae to the palace!' : 'You walked Gyeongbokgung!',
        sub: 'Palace rules, tours, menus and tickets made easy. Get around Korea with KOIN.',
        next: subwayDone ? undefined : 'Next: Buy a subway ticket →',
      });
    } else {
      finale.show({ spots: SPOTS.map((s) => s.label), photo: tour.photo, next: 'Next: Gyeongbokgung Palace →' });
    }
  };
  finale.onClose = () => {
    finale.hide();
    input.enabled = true;
    hud.setVisible(true);
    hud.showFinish(openFinale);
  };
  // 홍대 마무리에서 경복궁으로 이어가기
  let gbgLoading = false;
  const goGbg = async () => {
    if (gbgLoading) return;
    gbgLoading = true;
    const R = await import('./scenes/gyeongbokgung/region');
    gbgLoading = false;
    if (!gbg) gbg = R.createGyeongbokgung();
    finale.hide();
    region = 'gbg';
    activeScene = gbg.scene;
    activeSpots = R.GBG_SPOTS;
    scene.remove(player.object, arrow.group);
    gbg.scene.add(player.object, arrow.group);
    player.bounds = R.GBG_BOUNDS;
    player.obstacles = gbg.obstacles;
    player.object.position.copy(R.GBG_START);
    tour = gbgTour ??= new Tour(R.GBG_SPOTS);
    camera.far = 140;
    camera.updateProjectionMatrix();
    rig.update(0, player.position, true);
    miniMap.root.style.display = 'none';
    hud.hideFinish();
    hud.setNearbySpot(null);
    hud.setQuest('Palace Quest', 'Visit the palace points');
    hud.setProgress(tour.visited.size, R.GBG_SPOTS.length);
    hud.setHotbar(tour.inventory);
    hud.setHint('Walk north to Gwanghwamun Gate');
    hud.setVisible(true);
    input.enabled = true;
    firstMove = true;
  };
  // 장소 메뉴에서 홍대 거리로 돌아오기 (경복궁 → 홍대)
  const goHongdae = () => {
    if (region === 'hongdae') return;
    finale.hide();
    region = 'hongdae';
    activeScene = scene;
    activeSpots = SPOTS;
    gbg?.scene.remove(player.object, arrow.group);
    scene.add(player.object, arrow.group);
    player.bounds = hongdaeBounds;
    player.obstacles = hongdaeObstacles;
    player.object.position.set(PLAYER.startX, 0, 0);
    tour = hongdaeTour;
    camera.far = hongdaeFar;
    camera.updateProjectionMatrix();
    rig.update(0, player.position, true);
    miniMap.root.style.display = '';
    miniMap.draw(tour.visited);
    hud.hideFinish();
    hud.setNearbySpot(null);
    hud.setQuest('Traveler Quest', 'Visit every spot');
    hud.setProgress(tour.visited.size, SPOTS.length);
    hud.setHotbar(tour.inventory);
    hud.setHint(isTouch ? 'Drag on the left side to walk' : 'Use WASD or arrow keys to walk');
    hud.setVisible(true);
    input.enabled = true;
    firstMove = true;
  };
  finale.onNext = () => (region === 'gbg' ? openSubway() : void goGbg());
  if (new URLSearchParams(location.search).get('region') === 'gbg') window.setTimeout(() => void goGbg(), 0);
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
      applyMix(exp.mix);
      input.reset();
      input.enabled = false;
      hud.setVisible(false);
      // 거리 씬을 그대로 쓰는 체험(버스킹)은 캐릭터·화살표가 시야를 가리지 않게
      const onStreet = exp.scene === activeScene;
      player.object.visible = !onStreet;
      arrow.group.visible = !onStreet;
    },
    onClose(exp) {
      governor.rest();
      applyMix(streetMix);
      input.enabled = true;
      hud.setVisible(true);
      hud.setHotbar(tour.inventory);
      player.object.visible = true;
      arrow.group.visible = true;
      if (exp === subway) {
        if (subwayViaMenu) {
          subwayViaMenu = false; // 메뉴로 온 경우: 마무리 화면 없이 거리로 돌아감
        } else {
          subwayDone = true;
          openFinale();
        }
        return;
      }
      const spot = experienceSpot.get(exp);
      if (!spot) return;
      const first = !tour.visited.has(spot.id);
      tour.markVisited(spot);
      hud.setProgress(tour.visited.size, activeSpots.length);
      if (region === 'hongdae') miniMap.draw(tour.visited);
      if (region === 'gbg') {
        // 지점마다 도장(핫바)과 퀘스트 진행 문구
        const stamp: Record<string, { icon: string; label: string }> = {
          gate: { icon: '⛩️', label: 'Gate' },
          ticket: { icon: '🎫', label: 'Ticket' },
          hall: { icon: '🏯', label: 'Throne' },
          pavilion: { icon: '🌸', label: 'Pavilion' },
          alley: { icon: '🍚', label: 'Alley' },
        };
        if (first && stamp[spot.id]) tour.inventory.push(stamp[spot.id]);
        hud.setHotbar(tour.inventory);
      }
      if (tour.isComplete && first) openFinale();
    },
  });

  openSubway = () => {
    finale.hide();
    void (async () => {
      subway ??= new (await import('./interiors/subwayStation')).SubwayStation(renderer.domElement, shopHooks());
      await renderer.compileAsync(subway.scene, subway.camera).catch(() => undefined);
      host.open(subway);
    })();
  };

  // ---------- 장소 메뉴 (첫 화면 + HUD 📍 버튼): 순서 흐름은 그대로 두고 바로 가기 ----------
  const places = new PlacesMenu(hud.root, app, [
    {
      title: 'Hongdae',
      items: [
        { id: 'street', icon: '🚶', label: 'Hongdae Street', ko: '홍대 거리' },
        { id: 'cosmetics', icon: '🧴', label: 'OLIVE TOWN', ko: '화장품' },
        { id: 'variety', icon: '🛍️', label: 'DASO', ko: '생활용품' },
        { id: 'photo', icon: '📸', label: '4-Cut Photo Studio', ko: '4컷 사진관' },
        { id: 'bbq', icon: '🥓', label: 'Partner Restaurant', ko: '삼겹살집' },
        { id: 'busking', icon: '🎤', label: 'Busking Stage', ko: '버스킹' },
      ],
    },
    { title: 'Seoul', items: [{ id: 'gbg', icon: '🏯', label: 'Gyeongbokgung', ko: '경복궁' }, { id: 'subway', icon: '🚇', label: 'Subway Ticket', ko: '지하철 표' }] },
  ]);
  places.onPick = (id) => {
    if (host.active || host.isBusy) return;
    if (id === 'gbg') {
      if (region !== 'gbg') void goGbg();
      return;
    }
    if (id === 'subway') {
      subwayViaMenu = true;
      openSubway();
      return;
    }
    goHongdae();
    const spot = SPOTS.find((s) => s.id === id);
    if (!spot) return; // 홍대 거리: 시작 지점
    player.object.position.set(spot.x, 0, spot.side * 5.3);
    rig.update(0, player.position, true);
    void openSpot(spot);
  };
  if (!new URLSearchParams(location.search).has('region')) places.open(true);
  if (new URLSearchParams(location.search).get('region') === 'subway') window.setTimeout(openSubway, 300);

  let opening = false;
  const openSpot = async (spot: Spot) => {
    if (opening || host.active || host.isBusy || finale.isOpen) return;
    let exp = built.get(spot.id);
    if (!exp) {
      const make = factories[spot.id];
      if (!make) return;
      opening = true;
      hud.toast('Loading…');
      try {
        exp = await make();
      } catch {
        hud.toast('Could not load. Check your connection and try again.');
        return;
      } finally {
        opening = false;
      }
      built.set(spot.id, exp);
      experienceSpot.set(exp, spot);
    }
    if (host.active || host.isBusy) return;
    await renderer.compileAsync(exp.scene, exp.camera).catch(() => undefined); // 들어갈 때 프레임이 멈추지 않게 미리 컴파일
    if (host.active || host.isBusy) return;
    host.open(exp);
  };
  hud.onEnter((spot) => void openSpot(spot));

  // PC: Enter 키로 들어가고 Esc 로 나오기
  window.addEventListener('keydown', (e) => {
    if (e.repeat) return;
    if (e.key === 'Escape' && host.active) host.close();
    else if (e.key === 'Escape' && finale.isOpen) finale.onClose();
    else if (e.key === 'Enter' && !host.active && !finale.isOpen && hud.triggerEnter()) e.preventDefault();
  });

  // ---------- Resize ----------
  let lastW = 0;
  let lastH = 0;
  let lastRatio = 0;
  const resize = () => {
    const w = app.clientWidth || window.innerWidth;
    const h = app.clientHeight || window.innerHeight;
    // 크기·해상도가 그대로면 건드리지 않는다: setSize 는 캔버스를 다시 할당해서 폰에서 비싸다 (시작할 때 여러 번 불림)
    if (w !== lastW || h !== lastH || renderer.getPixelRatio() !== lastRatio) {
      lastW = w;
      lastH = h;
      lastRatio = renderer.getPixelRatio();
      renderer.setSize(w, h, false);
      postfx.resize(w, h);
    }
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

  // ---------- 성능 등급 ----------
  // 시작 등급은 quality.ts 가 고르고, 프레임이 계속 낮으면 한 단계씩 내려간다 (그림자 → 번짐 → 해상도 순으로 가벼워짐)
  const applyTier = () => {
    const ratio = Math.min(window.devicePixelRatio || 1, RENDER.maxPixelRatio, quality.settings.pixelRatio);
    if (ratio !== renderer.getPixelRatio()) renderer.setPixelRatio(ratio);
    lighting.apply(renderer);
    (signs.userData.applyTier as () => void)();
    if (blob) blob.visible = quality.settings.shadowMap === 0;
    postfx.release();
    resize();
  };
  applyTier();
  const governor = new FrameGovernor((to: QualityTier) => {
    applyTier();
    if (import.meta.env.DEV) console.info('[quality] downgraded to', to);
  });

  // 한가할 때 가게·경복궁·지하철 코드를 미리 받아 둔다 (들어갈 때 기다리지 않게). 한꺼번에 받지 않고 간격을 둔다
  const prefetch = [
    () => import('./interiors/oliveTown'),
    () => import('./interiors/dasoShop'),
    () => import('./interiors/photoStudio'),
    () => import('./interiors/partnerRestaurant'),
    () => import('./scenes/gyeongbokgung/region'),
    () => import('./interiors/subwayStation'),
  ];
  const prefetchNext = () => {
    const next = prefetch.shift();
    if (!next) return;
    next().catch(() => undefined);
    window.setTimeout(prefetchNext, 800);
  };
  window.setTimeout(prefetchNext, 3500);

  // ---------- Loop ----------
  let firstMove = true;

  // 셰이더 컴파일은 메인 스레드를 오래 막는다(특히 폰). 병렬 컴파일(KHR_parallel_shader_compile)이 끝난 뒤 첫 프레임을 그린다 — 그동안 메뉴 UI 는 바로 뜬다
  let compiled = false;
  void renderer
    .compileAsync(scene, camera)
    .catch(() => undefined)
    .then(() => (compiled = true));

  renderer.setAnimationLoop(() => {
    if (!running || !compiled) return;
    const rawDt = clock.getDelta();
    const dt = Math.min(rawDt, 0.05);
    const time = clock.elapsedTime;

    const exp = host.active;
    if (!exp) governor.tick(rawDt); // 실제 프레임 시간으로 잼 (dt 는 물리용으로 잘려 있어 느린 기기를 못 알아챔)
    if (region === 'hongdae' && (!exp || exp.scene === scene)) {
      stalls.update(dt, time);
      pedestrians.update(dt, time);
    }
    if (exp) {
      exp.update(dt, time);
      renderer.render(exp.scene, exp.camera);
      return;
    }

    const move = input.read();
    if (firstMove && (move.x !== 0 || move.y !== 0)) firstMove = false;

    player.update(dt, move);
    rig.update(dt, player.position);
    // 미니맵 화면은 +z 가 아래라 회전 방향이 반대
    miniMap.setPlayer(player.position.x, player.position.z, -player.facing);
    if (region === 'hongdae') busking.idle(time);
    // 무대에 가까워질수록 버스킹 소리가 커진다
    const d = region === 'hongdae' ? Math.hypot(player.position.x - busking.position.x, player.position.z - busking.position.z) : 1e9;
    const near = Math.max(0, 1 - d / AUDIO.buskingHearRadius);
    audio.setLevel('busking', Math.round(near * near * AUDIO.buskingNear * 50) / 50, 0.3);

    const next = tour.nextSpot();
    arrow.update(time, player.position, next ? tour.pointOf(next) : null);
    if (region === 'hongdae') markers.update(time, tour.visited);
    else gbg?.update(dt, time, tour.visited);
    hud.setNearbySpot(tour.nearbySpot(player.position));
    if (!firstMove) {
      hud.setHint(next ? `Next: ${next.label}` : 'Tour complete!');
    }

    if (region === 'hongdae') lighting.follow(player.position.x, player.position.z);
    if (region === 'hongdae' && postfx.active) postfx.render(activeScene, camera);
    else renderer.render(activeScene, camera);
  });
}

start();
