export interface HotbarItem {
  icon: string;
  label: string;
  count?: number;
}

const SLOTS = 3;

/** 하단 핫바 3칸. 거리 HUD 와 매장 HUD 가 같이 쓴다. set() 은 내용이 바뀔 때만 호출 */
export function createHotbar(): { el: HTMLDivElement; set(items: HotbarItem[]): void } {
  const el = document.createElement('div');
  el.className = 'hud-hotbar';
  for (let i = 0; i < SLOTS; i++) {
    const s = document.createElement('div');
    s.className = 'hud-slot';
    el.appendChild(s);
  }
  return {
    el,
    set(items) {
      const slots = el.children;
      for (let i = 0; i < slots.length; i++) {
        const it = items[i];
        const slot = slots[i] as HTMLElement;
        slot.classList.toggle('filled', !!it);
        slot.replaceChildren();
        if (!it) continue;
        const ic = document.createElement('div');
        ic.className = 'hud-slot-icon';
        ic.textContent = it.icon;
        const lb = document.createElement('div');
        lb.className = 'hud-slot-label';
        lb.textContent = it.label;
        slot.append(ic, lb);
        if (it.count && it.count > 1) {
          const c = document.createElement('div');
          c.className = 'hud-slot-count';
          c.textContent = `${it.count}x`;
          slot.appendChild(c);
        }
      }
    },
  };
}
