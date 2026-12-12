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
  /** 위에 다른 체험이 열려 있는 동안 아래에 쌓아 두는 체험 */
  private readonly stack: Experience[] = [];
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
        this.activate(exp);
      })
      .then(() => {
        this.busy = false;
      });
  }

  /** 열려 있는 체험 안에서 다른 체험으로 (닫으면 원래 체험으로 돌아옴) */
  private push(next: Experience): void {
    const cur = this.active;
    if (this.busy || !cur) return;
    this.busy = true;
    next.prime?.();
    void this.frame
      .fadeThrough(() => {
        cur.leave();
        this.frame.hide();
        this.stack.push(cur);
        this.activate(next);
      })
      .then(() => {
        this.busy = false;
      });
  }

  private activate(exp: Experience): void {
    this.frame.show(exp.title, exp.subtitle);
    exp.resize(this.width, this.height);
    exp.enter({
      content: this.frame.content,
      setSubtitle: (t) => this.frame.setSubtitle(t),
      exit: () => this.close(),
      open: (e) => this.push(e),
    });
    this.active = exp;
  }

  close(): void {
    const exp = this.active;
    if (this.busy || !exp) return;
    const prev = this.stack.pop();
    if (prev) {
      // 위에 열린 체험만 닫고 아래 체험으로 돌아간다
      this.busy = true;
      void this.frame
        .fadeThrough(() => {
          exp.leave();
          this.frame.hide();
          this.activate(prev);
        })
        .then(() => {
          this.busy = false;
        });
      return;
    }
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
