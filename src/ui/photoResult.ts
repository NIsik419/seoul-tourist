import { canShareFiles } from '../photo/share';

/**
 * 4컷 결과 화면: 이미지 + Share / Save / Retake / Done.
 * 인앱 브라우저용으로 "길게 눌러 저장" 안내를 항상 같이 보여준다.
 */
export class PhotoResult {
  private readonly root: HTMLDivElement;
  private readonly img: HTMLImageElement;
  private readonly status: HTMLParagraphElement;

  onShare: () => void = () => undefined;
  onSave: () => void = () => undefined;
  onRetake: () => void = () => undefined;
  onDone: () => void = () => undefined;

  constructor(parent: HTMLElement) {
    this.root = document.createElement('div');
    this.root.className = 'photo-result';
    const card = document.createElement('div');
    card.className = 'photo-card';

    const imgWrap = document.createElement('div');
    imgWrap.className = 'photo-img-wrap';
    this.img = document.createElement('img');
    this.img.className = 'photo-img';
    this.img.alt = 'Your Hongdae 4-cut photo strip';
    imgWrap.append(this.img);

    const side = document.createElement('div');
    side.className = 'photo-side';
    const h = document.createElement('h3');
    h.className = 'photo-h';
    h.textContent = 'Your 4-cut is ready!';
    this.status = document.createElement('p');
    this.status.className = 'photo-hint';
    this.status.textContent = 'Tip: you can also long-press the photo to save it.';

    const buttons = document.createElement('div');
    buttons.className = 'photo-buttons';
    if (canShareFiles()) buttons.append(btn('btn-primary', 'Share', () => this.onShare()));
    buttons.append(btn(canShareFiles() ? 'btn-secondary' : 'btn-primary', 'Save photo', () => this.onSave()));
    const row = document.createElement('div');
    row.className = 'photo-row';
    row.append(btn('btn-secondary', 'Retake', () => this.onRetake()), btn('btn-secondary', 'Done', () => this.onDone()));
    buttons.append(row);

    side.append(h, buttons, this.status);
    card.append(imgWrap, side);
    this.root.append(card);
    this.root.hidden = true;
    parent.append(this.root);
  }

  show(dataUrl: string): void {
    this.img.src = dataUrl;
    this.root.hidden = false;
  }

  hide(): void {
    this.root.hidden = true;
  }

  setStatus(text: string): void {
    this.status.textContent = text;
  }
}

function btn(className: string, label: string, onClick: () => void): HTMLButtonElement {
  const b = document.createElement('button');
  b.type = 'button';
  b.className = className;
  b.textContent = label;
  b.addEventListener('click', onClick);
  return b;
}
