import type { ExperienceFrame } from '../ui/experienceFrame';
import type { Experience } from './experience';

export interface HostHooks {
  /** 거리 → 체험 (페이드로 가려진 순간) */
  onOpen(exp: Experience): void;
  /** 체험 → 거리 (페이드로 가려진 순간) */
  onClose(exp: Experience): void;
}

/** 지금 어떤 체험이 열려 있는지 관리하고, 전환·리사이즈를 맡는다. */
export class ExperienceHost {
  active: Experience | null = null;
  private busy = false;
  private width = 1;
  private height = 1;

  constructor(
    private readonly frame: ExperienceFrame,
    private readonly hooks: HostHooks,
  ) {
    frame.onExit(() => this.close());
  }

  get isBusy(): boolean {
    return this.busy;
  }

  /** 반드시 사용자 click/key 핸들러 안에서 호출 (prime 이 동기로 실행되도록) */
  open(exp: Experience): void {
    if (this.busy || this.active) return;
    this.busy = true;
    exp.prime?.();
    void this.frame
      .fadeThrough(() => {
        this.hooks.onOpen(exp);
        this.frame.show(exp.title, exp.subtitle);
        exp.resize(this.width, this.height);
        exp.enter({
          content: this.frame.content,
          setSubtitle: (t) => this.frame.setSubtitle(t),
          exit: () => this.close(),
        });
        this.active = exp;
      })
      .then(() => {
        this.busy = false;
      });
  }

  close(): void {
    const exp = this.active;
    if (this.busy || !exp) return;
    this.busy = true;
    void this.frame
      .fadeThrough(() => {
        exp.leave();
        this.frame.hide();
        this.active = null;
        this.hooks.onClose(exp);
      })
      .then(() => {
        this.busy = false;
      });
  }

  resize(width: number, height: number): void {
    this.width = width;
    this.height = height;
    this.active?.resize(width, height);
  }
}
