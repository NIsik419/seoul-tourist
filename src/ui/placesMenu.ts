/**
 * 장소 메뉴: 첫 화면과 HUD 의 📍 버튼에서 열린다. 홍대 거리·매장·경복궁·지하철로 바로 이동.
 * 순서대로 넘어가는 기존 흐름은 그대로 두고, 데모·재방문용 지름길이다. 문구는 영어.
 */
export interface PlaceItem {
  id: string;
  icon: string;
  label: string;
  ko: string;
}

export interface PlaceGroup {
  title: string;
  items: PlaceItem[];
}

export class PlacesMenu {
  readonly button: HTMLButtonElement;
  private readonly root: HTMLDivElement;
  private readonly startBtn: HTMLButtonElement;
  private readonly title: HTMLHeadingElement;
  onPick: (id: string) => void = () => undefined;

  /** buttonParent: HUD (HUD 가 숨겨지면 같이 숨음), overlayParent: 앱 전체 */
  constructor(buttonParent: HTMLElement, overlayParent: HTMLElement, groups: PlaceGroup[]) {
    this.button = document.createElement('button');
    this.button.type = 'button';
    this.button.className = 'places-btn';
    this.button.textContent = '📍 Places';
    this.button.addEventListener('click', () => this.open(false));
    buttonParent.appendChild(this.button);

    this.root = document.createElement('div');
    this.root.className = 'places';
    this.root.hidden = true;
    const card = document.createElement('div');
    card.className = 'places-card';
    this.title = document.createElement('h2');
    this.title.className = 'places-h';
    const sub = document.createElement('p');
    sub.className = 'places-sub';
    sub.textContent = 'Walk the whole trip in order, or jump straight to a place.';
    this.startBtn = document.createElement('button');
    this.startBtn.type = 'button';
    this.startBtn.className = 'btn-primary places-start';
    this.startBtn.addEventListener('click', () => this.close());
    card.append(this.title, sub, this.startBtn);
    for (const g of groups) {
      const t = document.createElement('div');
      t.className = 'places-group';
      t.textContent = g.title;
      const row = document.createElement('div');
      row.className = 'places-grid';
      for (const it of g.items) {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'places-item';
        const ic = document.createElement('span');
        ic.className = 'places-ic';
        ic.textContent = it.icon;
        const tx = document.createElement('span');
        tx.className = 'places-tx';
        tx.textContent = it.label;
        const ko = document.createElement('span');
        ko.className = 'places-ko';
        ko.textContent = it.ko;
        b.append(ic, tx, ko);
        b.addEventListener('click', () => {
          this.close();
          this.onPick(it.id);
        });
        row.appendChild(b);
      }
      card.append(t, row);
    }
    this.root.appendChild(card);
    overlayParent.appendChild(this.root);
  }

  get isOpen(): boolean {
    return !this.root.hidden;
  }

  /** first: 첫 화면 (제목·시작 버튼 문구가 다름) */
  open(first: boolean): void {
    this.title.textContent = first ? 'Walk Hongdae Before You Go' : 'Where to?';
    this.startBtn.textContent = first ? 'Start walking' : 'Keep walking';
    this.root.hidden = false;
  }

  close(): void {
    this.root.hidden = true;
  }
}
