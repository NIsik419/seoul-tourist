import * as THREE from 'three';
import type { HotbarItem } from '../ui/hotbar';
import type { MapSpec } from '../ui/shopHud';
import { mergeStatic } from '../world/mergeStatic';
import type { Obstacle } from '../world/stalls';
import { SHOP, addNpc, basic, buildShell, facing, hangSign, lambert, tickNpcs, type Npc } from './shopKit';
import { GATE_INFO, SUBWAY_ITEMS } from './subwayData';
import { fareSignTexture, platformBackdropTexture, routeMapTexture, stationSignTexture, ticketScreenTexture } from './subwayArt';
import { slotTexture } from './textureSlot';
import { WalkShop, type Interactable } from './walkShop';

/**
 * 지하철 표 끊기: 역 대합실을 걸어 다니며 노선도 스캔 → 발권기 한글 화면 스캔 → 개찰구 통과.
 * 막히는 순간(한글 발권기) → KOIN 이 풀어 줌 → 앱 유도. 사실(요금·노선)은 예시, 팀 확인 필요 (subwayData.ts).
 */
const { x1: X1, wallZ: WALL_Z } = SHOP;

export interface SubwayHooks {
  onCollect(item: HotbarItem): void;
  inventory(): HotbarItem[];
}

export class SubwayStation extends WalkShop {
  private readonly got = new Set<string>();
  private passed = false;
  private readonly npcs: Npc[] = [];
  private firstHint = true;

  constructor(canvas: HTMLCanvasElement, private readonly hooks: SubwayHooks) {
    const scene = new THREE.Scene();
    const obstacles: Obstacle[] = [];
    const map: MapSpec = {
      x0: 0,
      x1: X1,
      z0: -WALL_Z,
      z1: WALL_Z,
      name: 'Hongik Univ. Station',
      ko: '홍대입구역',
      rects: [
        { x0: 0, x1: X1, z0: -WALL_Z, z1: WALL_Z, color: '#e8eaed' },
        { x0: 3, x1: 14, z0: 5.3, z1: WALL_Z, color: '#00a84d' },
        { x0: 8, x1: 10, z0: -4.6, z1: -2.2, color: '#3a6ea5' },
        { x0: 13, x1: 15, z0: -2, z1: 3.6, color: '#9aa0a6' },
        { x0: 0, x1: X1, z0: -WALL_Z, z1: -5.7, color: '#6d7480' },
      ],
    };
    super({
      title: 'Hongik Univ. Station',
      subtitle: 'Buy a ticket and tap through the gate',
      canvas,
      scene,
      bounds: { minX: 0.6, maxX: 12.4, maxAbsZ: 5.0 },
      start: new THREE.Vector3(1.4, 0, -0.4),
      obstacles,
      rig: { distance: 5.6, height: 5.8, lookAhead: 2.4, lookHeight: 0.8, zFollow: 0.9, side: -2.0, minZ: -4.6, maxZ: 5.6, followSharpness: 5 },
      map,
    });
    buildShell(scene, {
      accent: 0x3a6ea5,
      wall: 0xe4e7ea,
      floor: lambert(0xb7bbc2),
      backdrop: slotTexture('subway/platform', platformBackdropTexture()),
      sign: stationSignTexture(),
    });
    scene.background = new THREE.Color(0x2a2f38);
    this.buildMap(scene);
    this.buildMachine(scene, obstacles);
    this.buildGates(scene, obstacles);
    this.buildNpcs(scene, obstacles);
    hangSign(scene, 'TICKETS', '승차권', 8.4, -1.6);
    hangSign(scene, 'EXIT', '출구', 3.0, 3.6);
    const fare = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 0.47), basic(fareSignTexture(), { side: THREE.DoubleSide }));
    fare.position.set(9.0, 2.4, -3.1);
    fare.rotation.y = -Math.PI / 2;
    scene.add(fare);
  }

  protected refreshHud(): void {
    const hud = this.hud;
    if (!hud) return;
    const n = this.got.size;
    let text = `Scan the map and the ticket machine (${n}/2)`;
    if (n === 2 && !this.passed) text = 'Tap through the gate';
    if (this.passed) text = 'Quest complete! Have a good ride';
    hud.setQuest('Subway Quest', text, this.passed);
    hud.setHotbar(this.hooks.inventory());
    if (this.firstHint) {
      this.firstHint = false;
      hud.toast('The ticket machine is all in Korean. Find it and scan it.', 3800);
    }
  }

  protected onUse(it: Interactable): void {
    const item = SUBWAY_ITEMS.find((i) => i.id === it.id);
    if (item) {
      this.scan(it, () => {
        this.card?.showItem(item, item.id === 'machine' ? 'kiosk' : 'product');
        if (!this.got.has(item.id)) {
          this.got.add(item.id);
          this.hooks.onCollect({ icon: item.icon, label: item.id === 'map' ? 'Map' : 'Ticket' });
          this.hud?.toast(item.id === 'machine' ? '+1 Ticket (₩2,050 incl. deposit)' : '+1 Route');
          it.verb = item.id === 'map' ? 'Scan Map Again' : 'Scan Machine Again';
        }
        this.refreshHud();
      });
      return;
    }
    if (it.id === 'gate') {
      if (this.got.size < SUBWAY_ITEMS.length) {
        this.hud?.toast(`Scan the map and the ticket machine first (${this.got.size}/${SUBWAY_ITEMS.length})`);
        return;
      }
      this.lock();
      this.card?.showInfo(GATE_INFO.title, GATE_INFO.ko, GATE_INFO.lines, 'kiosk', '✓ Gate');
      this.passed = true;
      this.refreshHud();
    }
  }

  protected tick(_dt: number, time: number): void {
    tickNpcs(this.npcs, time);
  }

  // ---------- 장면 ----------

  private buildMap(scene: THREE.Scene): void {
    const z = WALL_Z - 0.04;
    const w = 9.5;
    const board = new THREE.Mesh(new THREE.PlaneGeometry(w, w * (560 / 2048)), basic(slotTexture('subway/route-map', routeMapTexture())));
    board.position.set(8.5, 2.2, z);
    board.rotation.y = Math.PI;
    scene.add(board);
    const frame = new THREE.Mesh(new THREE.BoxGeometry(w + 0.2, w * (560 / 2048) + 0.2, 0.05), lambert(0x2a3340));
    frame.position.set(8.5, 2.2, WALL_Z - 0.01);
    scene.add(frame);
    const glow = new THREE.Mesh(new THREE.PlaneGeometry(w + 0.3, w * (560 / 2048) + 0.3), new THREE.MeshBasicMaterial({ color: 0xfff2a8, transparent: true, opacity: 0.3, depthWrite: false }));
    glow.position.set(8.5, 2.2, z - 0.02);
    glow.rotation.y = Math.PI;
    glow.visible = false;
    glow.name = 'keep';
    scene.add(glow);
    const hit = new THREE.Mesh(new THREE.PlaneGeometry(w, 2.6), new THREE.MeshBasicMaterial());
    hit.position.set(8.5, 2.2, z - 0.05);
    hit.rotation.y = Math.PI;
    hit.visible = false;
    scene.add(hit);
    this.interactables.push({
      id: 'map',
      zoom: 0.5,
      verb: 'Scan Route Map',
      detail: '(Korean)',
      at: new THREE.Vector3(8.5, 0, 4.4),
      radius: 3.2,
      anchor: new THREE.Vector3(8.5, 2.2, z),
      glow,
      tap: [hit],
    });
  }

  /** 발권기 두 대 (왼쪽 창 쪽). 화면은 -x 를 본다 */
  private buildMachine(scene: THREE.Scene, obstacles: Obstacle[]): void {
    const g = new THREE.Group();
    for (const z of [-3.9, -2.5]) {
      const body = new THREE.Mesh(new THREE.BoxGeometry(0.7, 1.9, 0.95), lambert(0x3a6ea5));
      body.position.set(9.0, 0.95, z);
      g.add(body);
      const slot = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.1, 0.4), lambert(0x16181d));
      slot.position.set(8.64, 0.75, z);
      g.add(slot);
      const scr = new THREE.Mesh(new THREE.PlaneGeometry(0.75, 0.56), basic(ticketScreenTexture()));
      scr.position.set(8.645, 1.4, z);
      scr.rotation.y = -Math.PI / 2;
      scene.add(scr);
      obstacles.push({ x: 9.0, z, r: 0.7 });
    }
    scene.add(mergeStatic(g));
    const glow = new THREE.Mesh(new THREE.BoxGeometry(0.6, 1.9, 2.8), new THREE.MeshBasicMaterial({ color: 0xfff2a8, transparent: true, opacity: 0.3, depthWrite: false }));
    glow.position.set(9.0, 0.95, -3.2);
    glow.visible = false;
    glow.name = 'keep';
    scene.add(glow);
    const hit = new THREE.Mesh(new THREE.BoxGeometry(0.8, 1.9, 2.8), new THREE.MeshBasicMaterial());
    hit.position.copy(glow.position);
    hit.visible = false;
    scene.add(hit);
    this.interactables.push({
      id: 'machine',
      zoom: 0.9,
      verb: 'Scan Ticket Machine',
      detail: '(Korean screen)',
      at: new THREE.Vector3(7.4, 0, -3.2),
      radius: 2.4,
      anchor: new THREE.Vector3(8.645, 1.4, -2.5),
      glow,
      tap: [hit],
    });
  }

  /** 개찰구 줄: 기둥 + 초록 화살표 + 카드 단말 */
  private buildGates(scene: THREE.Scene, obstacles: Obstacle[]): void {
    const g = new THREE.Group();
    const steel = lambert(0xc4c8ce);
    for (const z of [-1.6, 0.2, 2.0, 3.8]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(1.4, 1.0, 0.3), steel);
      post.position.set(13.6, 0.5, z);
      g.add(post);
      const reader = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.12, 0.2), lambert(0x2b2d33));
      reader.position.set(13.2, 1.06, z);
      g.add(reader);
      const arrow = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.02, 0.16), new THREE.MeshBasicMaterial({ color: 0x35d06b }));
      arrow.position.set(13.6, 1.02, z);
      g.add(arrow);
      obstacles.push({ x: 13.6, z, r: 0.55 });
    }
    scene.add(mergeStatic(g));
    this.interactables.push({
      id: 'gate',
      verb: 'Tap Through the Gate',
      at: new THREE.Vector3(11.8, 0, 1.1),
      radius: 2.2,
      anchor: new THREE.Vector3(13.4, 1.6, 1.1),
      tap: [],
    });
  }

  private buildNpcs(scene: THREE.Scene, obstacles: Obstacle[]): void {
    const n = this.npcs;
    addNpc(scene, n, 'sara', 7.4, -1.6, facing(1, -0.3));
    addNpc(scene, n, 'minho', 5.2, 3.2, facing(0, -1));
    addNpc(scene, n, 'sara', 12.0, 2.9, facing(1, 0));
    addNpc(scene, n, 'minho', 11.4, -1.2, facing(1, 0), { apron: true, apronColor: 0x3a6ea5 });
    obstacles.push({ x: 7.4, z: -1.6, r: 0.4 }, { x: 5.2, z: 3.2, r: 0.4 }, { x: 12.0, z: 2.9, r: 0.4 }, { x: 11.4, z: -1.2, r: 0.4 });
  }
}

