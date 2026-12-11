import type { InputSource, MoveVector } from './input';

const MAP: Record<string, [number, number]> = {
  KeyW: [0, 1],
  ArrowUp: [0, 1],
  KeyS: [0, -1],
  ArrowDown: [0, -1],
  KeyA: [-1, 0],
  ArrowLeft: [-1, 0],
  KeyD: [1, 0],
  ArrowRight: [1, 0],
};

/** PC: WASD / 방향키 */
export class KeyboardInput implements InputSource {
  private readonly down = new Set<string>();

  private readonly onKeyDown = (e: KeyboardEvent) => {
    if (!(e.code in MAP)) return;
    e.preventDefault(); // 방향키로 페이지 스크롤 방지
    this.down.add(e.code);
  };
  private readonly onKeyUp = (e: KeyboardEvent) => this.down.delete(e.code);
  private readonly onBlur = () => this.down.clear();

  constructor(private readonly target: Window = window) {
    target.addEventListener('keydown', this.onKeyDown);
    target.addEventListener('keyup', this.onKeyUp);
    target.addEventListener('blur', this.onBlur);
  }

  accumulate(out: MoveVector): void {
    for (const code of this.down) {
      const [x, y] = MAP[code];
      out.x += x;
      out.y += y;
    }
  }

  reset(): void {
    this.down.clear();
  }

  dispose(): void {
    this.target.removeEventListener('keydown', this.onKeyDown);
    this.target.removeEventListener('keyup', this.onKeyUp);
    this.target.removeEventListener('blur', this.onBlur);
  }
}
