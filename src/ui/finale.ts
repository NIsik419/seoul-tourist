/**
 * 투어 마무리 화면: 다녀온 곳, 4컷 사진(있으면), Get KOIN, 계속 걷기.
 */
export interface FinaleData {
  spots: string[];
  photo: string | null;
  /** 지역마다 다른 제목·부제 (기본: 홍대) */
  title?: string;
  sub?: string;
  /** 다음 지역으로 가는 버튼 문구 (없으면 숨김) */
  next?: string;
}

export class Finale {
  private readonly root: HTMLDivElement;
  private readonly list: HTMLUListElement;
  private readonly photoWrap: HTMLDivElement;
  private readonly photoImg: HTMLImageElement;
  private readonly note: HTMLParagraphElement;
  private readonly h: HTMLHeadingElement;
  private readonly sub: HTMLParagraphElement;
  private readonly nextBtn: HTMLButtonElement;

  onGetKoin: () => void = () => undefined;
  onShare: () => void = () => undefined;
  onClose: () => void = () => undefined;
  onNext: () => void = () => undefined;

  constructor(parent: HTMLElement) {
    this.root = div('finale');
    const card = div('finale-card');

    const party = div('finale-emoji');
    party.textContent = '🎉';
    const h = document.createElement('h2');
    h.className = 'finale-h';
    h.textContent = 'You walked Hongdae!';
    const sub = document.createElement('p');
    sub.className = 'finale-sub';
    sub.textContent = 'Now come see it for real. Get around Korea with KOIN.';

    this.list = document.createElement('ul');
    this.list.className = 'finale-list';

    this.photoWrap = div('finale-photo');
    this.photoImg = document.createElement('img');
    this.photoImg.alt = 'Your Hongdae 4-cut photo strip';
    const share = btn('btn-secondary', 'Share my 4-cut', () => this.onShare());
    this.photoWrap.append(this.photoImg, share);

    this.note = document.createElement('p');
    this.note.className = 'finale-note';

    this.h = h;
    this.sub = sub;
    this.nextBtn = btn('btn-primary', '', () => this.onNext());
    this.nextBtn.hidden = true;
    card.append(
      party,
      h,
      sub,
      this.list,
      btn('btn-primary finale-cta', 'Get KOIN', () => this.onGetKoin()),
      this.nextBtn,
      this.note,
      this.photoWrap,
      btn('btn-secondary', 'Keep walking', () => this.onClose()),
    );
    this.root.append(card);
    this.root.hidden = true;
    parent.append(this.root);
  }

  get isOpen(): boolean {
    return !this.root.hidden;
  }

  show(data: FinaleData): void {
    this.h.textContent = data.title ?? 'You walked Hongdae!';
    this.sub.textContent = data.sub ?? 'Now come see it for real. Get around Korea with KOIN.';
    this.nextBtn.hidden = !data.next;
    if (data.next) this.nextBtn.textContent = data.next;
    this.list.textContent = '';
    for (const s of data.spots) {
      const li = document.createElement('li');
      li.textContent = `✓ ${s}`;
      this.list.append(li);
    }
    this.photoWrap.hidden = !data.photo;
    if (data.photo) this.photoImg.src = data.photo;
    this.note.textContent = '';
    this.root.hidden = false;
  }

  hide(): void {
    this.root.hidden = true;
  }

  setNote(text: string): void {
    this.note.textContent = text;
  }
}

function div(className: string): HTMLDivElement {
  const d = document.createElement('div');
  d.className = className;
  return d;
}

function btn(className: string, label: string, onClick: () => void): HTMLButtonElement {
  const b = document.createElement('button');
  b.type = 'button';
  b.className = className;
  b.textContent = label;
  b.addEventListener('click', onClick);
  return b;
}
