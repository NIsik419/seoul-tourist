import { PLAYER, STREET } from '../config';
import type { Spot } from '../world/spots';

/**
 * 왼쪽 위 미니맵 + 지역 이름 (Hongdae Street / 홍대 걷고싶은거리).
 * 거리 모양·스팟은 캔버스에 한 번만 그리고(방문 바뀔 때 다시), 캐릭터 화살표만 transform 으로 옮긴다.
 * 매 프레임 DOM 을 건드리지 않도록 0.5m 이상 움직였을 때만 갱신.
 */
const W = 150;
const H = 52;

export class MiniMap {
  readonly root: HTMLDivElement;
  private readonly ctx: CanvasRenderingContext2D;
  private readonly me: HTMLDivElement;
  private lastX = Infinity;
  private lastZ = Infinity;
  private lastFacing = 0;

  constructor(parent: HTMLElement, private readonly spots: Spot[]) {
    this.root = document.createElement('div');
    this.root.className = 'minimap';
    const mapBox = document.createElement('div');
    mapBox.className = 'minimap-map';
    const c = document.createElement('canvas');
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    c.width = W * dpr;
    c.height = H * dpr;
    this.ctx = c.getContext('2d')!;
    this.ctx.scale(dpr, dpr);
    this.me = document.createElement('div');
    this.me.className = 'minimap-me';
    mapBox.append(c, this.me);
    const name = document.createElement('div');
    name.className = 'minimap-name';
    name.innerHTML = '<b>Hongdae Street</b><span>홍대 걷고싶은거리</span>';
    this.root.append(mapBox, name);
    parent.appendChild(this.root);
    this.draw(new Set());
  }

  /** 거리 x(-L/2..L/2) → 미니맵 가로, z → 세로 */
  private px(x: number): number {
    return 6 + ((x - PLAYER.minX) / (PLAYER.maxX - PLAYER.minX)) * (W - 12);
  }

  private pz(z: number): number {
    return H / 2 + (z / (STREET.roadWidth / 2 + STREET.sidewalkWidth + 6)) * (H / 2);
  }

  draw(visited: ReadonlySet<string>): void {
    const g = this.ctx;
    g.clearRect(0, 0, W, H);
    // 건물 블록
    g.fillStyle = 'rgba(140,150,175,0.55)';
    for (let x = -64; x < 64; x += 9) {
      g.fillRect(this.px(x), 2, 7, this.pz(-7.2) - 2);
      g.fillRect(this.px(x), this.pz(7.2), 7, H - 2 - this.pz(7.2));
    }
    // 길
    g.fillStyle = 'rgba(190,120,105,0.9)';
    g.fillRect(this.px(-66), this.pz(-4), this.px(66) - this.px(-66), this.pz(4) - this.pz(-4));
    // 스팟
    for (const s of this.spots) {
      const done = visited.has(s.id);
      g.beginPath();
      g.arc(this.px(s.x), this.pz(s.side * 6.2), 4, 0, Math.PI * 2);
      g.fillStyle = done ? 'rgba(255,255,255,0.35)' : '#' + s.color.toString(16).padStart(6, '0');
      g.fill();
      if (!done) {
        g.strokeStyle = '#fff';
        g.lineWidth = 1.2;
        g.stroke();
      }
    }
  }

  /** facing: 라디안, +x 방향 = 0 */
  setPlayer(x: number, z: number, facing: number): void {
    if (Math.abs(x - this.lastX) < 0.5 && Math.abs(z - this.lastZ) < 0.5 && Math.abs(facing - this.lastFacing) < 0.3) return;
    this.lastX = x;
    this.lastZ = z;
    this.lastFacing = facing;
    this.me.style.transform = `translate(${this.px(x).toFixed(1)}px, ${this.pz(z).toFixed(1)}px) rotate(${facing.toFixed(2)}rad)`;
  }
}
