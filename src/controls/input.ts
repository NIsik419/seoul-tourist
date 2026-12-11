/** x: 오른쪽(+) / 왼쪽(-), y: 앞(+) / 뒤(-). 길이는 0..1 */
export interface MoveVector {
  x: number;
  y: number;
}

export interface InputSource {
  /** 현재 입력을 out 에 더한다 */
  accumulate(out: MoveVector): void;
  /** 화면 전환 등으로 입력을 끊을 때 */
  reset(): void;
  dispose(): void;
}

/** 키보드·조이스틱 등 여러 입력을 합쳐 하나의 이동 벡터로 */
export class InputManager {
  private readonly value: MoveVector = { x: 0, y: 0 };
  enabled = true;

  constructor(private readonly sources: InputSource[]) {}

  read(): MoveVector {
    const v = this.value;
    v.x = 0;
    v.y = 0;
    if (!this.enabled) return v;
    for (const s of this.sources) s.accumulate(v);
    const len = Math.hypot(v.x, v.y);
    if (len > 1) {
      v.x /= len;
      v.y /= len;
    }
    return v;
  }

  reset(): void {
    for (const s of this.sources) s.reset();
  }

  dispose(): void {
    for (const s of this.sources) s.dispose();
  }
}
