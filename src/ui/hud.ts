import type { Spot } from '../world/spots';

/**
 * 3D 위에 얹는 DOM UI: 진행도, 안내 문구, Enter 버튼, 토스트.
 * 모든 문구는 영어.
 */
export class Hud {
  readonly root: HTMLDivElement;
  private readonly hint: HTMLDivElement;
  private readonly progress: HTMLDivElement;
  private readonly questTitle: HTMLDivElement;
  private readonly questText: HTMLDivElement;
  private readonly quest: HTMLDivElement;
  private readonly hotbar: HTMLDivElement;
  private questName = 'Traveler Quest';
  private questVerb = 'Explore the street';
  private readonly enterWrap: HTMLDivElement;
  private readonly enterLabel: HTMLDivElement;
  private readonly enterBtn: HTMLButtonElement;
  private readonly toastEl: HTMLDivElement;
  private readonly finishBtn: HTMLButtonElement;
  private toastTimer = 0;
  private current: Spot | null = null;
  private enterHandler: ((spot: Spot) => void) | null = null;

  constructor(parent: HTMLElement) {
    this.root = div('hud');
    this.progress = div('hud-progress');
    this.hint = div('hud-hint');
    // 우상단 퀘스트
    this.quest = div('hud-quest');
    this.questTitle = div('hud-quest-title');
    this.questText = div('hud-quest-text');
    this.quest.append(this.questTitle, this.questText);
    // 하단 핫바 (수집한 아이템 3칸)
    this.hotbar = div('hud-hotbar');
    for (let i = 0; i < HOTBAR_SLOTS; i++) this.hotbar.appendChild(div('hud-slot'));
    this.toastEl = div('hud-toast');

    this.enterWrap = div('hud-enter');
    this.enterLabel = div('hud-enter-label');
    this.enterBtn = document.createElement('button');
    this.enterBtn.type = 'button';
    this.enterBtn.className = 'hud-enter-btn';
    this.enterBtn.textContent = 'Enter';
    this.enterBtn.addEventListener('click', () => this.triggerEnter());
    this.enterWrap.append(this.enterLabel, this.enterBtn);

    this.finishBtn = document.createElement('button');
    this.finishBtn.type = 'button';
    this.finishBtn.className = 'hud-finish';
    this.finishBtn.textContent = '🎉 Finish';
    this.finishBtn.hidden = true;

    this.root.append(this.progress, this.quest, this.hotbar, this.hint, this.enterWrap, this.finishBtn, this.toastEl);
    parent.appendChild(this.root);
  }

  onEnter(handler: (spot: Spot) => void): void {
    this.enterHandler = handler;
  }

  /** Enter 버튼과 같은 동작 (PC 의 Enter 키). 근처 스팟이 없으면 false */
  triggerEnter(): boolean {
    if (!this.current || !this.enterHandler) return false;
    this.enterHandler(this.current);
    return true;
  }

  /** 근처 스팟이 바뀔 때만 DOM 을 건드린다 */
  setNearbySpot(spot: Spot | null): void {
    if (spot === this.current) return;
    this.current = spot;
    if (spot) {
      this.enterLabel.textContent = `${spot.label} (${spot.ko})`;
      this.enterBtn.textContent = spot.enterText ?? (spot.kind === 'stage' ? 'Watch' : 'Enter');
    }
    this.enterWrap.classList.toggle('visible', spot !== null);
  }

  /** 체험 화면에 들어가 있는 동안 거리 HUD(조이스틱 포함)를 숨긴다 */
  setVisible(visible: boolean): void {
    this.root.classList.toggle('hidden', !visible);
  }

  setHint(text: string): void {
    if (this.hint.textContent !== text) this.hint.textContent = text;
  }

  setProgress(done: number, total: number): void {
    this.progress.textContent = `${done} / ${total} spots`;
    this.questTitle.textContent = this.questName;
    this.questText.textContent = `${this.questVerb} (${done}/${total})`;
    this.quest.classList.toggle('done', done >= total && total > 0);
  }

  /** 퀘스트 이름·목표 문구 (지역이 바뀔 때) */
  setQuest(name: string, verb: string): void {
    this.questName = name;
    this.questVerb = verb;
  }

  /** 핫바: 모은 아이템. 칸 수(3)를 넘으면 앞쪽부터 보인다. 바뀔 때만 호출 */
  setHotbar(items: { icon: string; label: string; count?: number }[]): void {
    const slots = this.hotbar.children;
    for (let i = 0; i < slots.length; i++) {
      const it = items[i];
      const el = slots[i] as HTMLElement;
      el.classList.toggle('filled', !!it);
      el.innerHTML = '';
      if (!it) continue;
      const ic = div('hud-slot-icon');
      ic.textContent = it.icon;
      const lb = div('hud-slot-label');
      lb.textContent = it.label;
      el.append(ic, lb);
      if (it.count && it.count > 1) {
        const c = div('hud-slot-count');
        c.textContent = `${it.count}x`;
        el.appendChild(c);
      }
    }
  }

  /** 투어를 다 돌면 진행도 아래에 마무리 화면 다시 열기 버튼 */
  showFinish(handler: () => void): void {
    this.finishBtn.onclick = handler;
    this.finishBtn.hidden = false;
  }

  hideFinish(): void {
    this.finishBtn.hidden = true;
  }

  toast(text: string, ms = 2200): void {
    this.toastEl.textContent = text;
    this.toastEl.classList.add('visible');
    window.clearTimeout(this.toastTimer);
    this.toastTimer = window.setTimeout(() => this.toastEl.classList.remove('visible'), ms);
  }
}

const HOTBAR_SLOTS = 3;

function div(className: string): HTMLDivElement {
  const d = document.createElement('div');
  d.className = className;
  return d;
}
