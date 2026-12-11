import { audio } from '../audio/engine';

/** 오른쪽 위 소리 켜기/끄기 (거리·가게·관람 어디서나). 누르면 오디오 잠금도 푼다. */
export class SoundButton {
  private readonly btn: HTMLButtonElement;

  constructor(parent: HTMLElement) {
    this.btn = document.createElement('button');
    this.btn.type = 'button';
    this.btn.className = 'sound-btn';
    this.btn.addEventListener('click', () => {
      audio.unlock();
      audio.setMuted(!audio.muted);
    });
    audio.onChange(() => this.render());
    this.render();
    parent.appendChild(this.btn);
  }

  private render(): void {
    const off = audio.muted;
    this.btn.textContent = off ? '🔇' : '🔊';
    this.btn.setAttribute('aria-label', off ? 'Turn sound on' : 'Turn sound off');
  }
}
