/**
 * 사진 공유·저장. 인스타그램 인앱 브라우저는 다운로드·공유가 막힐 때가 많아서
 * 화면에 이미지를 띄워 "길게 눌러 저장" 도 항상 같이 안내한다.
 */
export type ShareResult = 'shared' | 'cancelled' | 'unsupported';

export function dataUrlToFile(dataUrl: string, name: string): File | null {
  try {
    const [head, b64] = dataUrl.split(',');
    const type = /data:([^;]+)/.exec(head)?.[1] ?? 'image/jpeg';
    const bin = atob(b64);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return new File([bytes], name, { type });
  } catch {
    return null;
  }
}

export function canShareFiles(): boolean {
  const nav = navigator as Navigator & { canShare?: (d: ShareData) => boolean };
  if (!nav.share || !nav.canShare) return false;
  const probe = dataUrlToFile('data:image/jpeg;base64,AA==', 'probe.jpg');
  try {
    return !!probe && nav.canShare({ files: [probe] });
  } catch {
    return false;
  }
}

export async function shareImage(dataUrl: string, name: string, text: string): Promise<ShareResult> {
  const file = dataUrlToFile(dataUrl, name);
  if (!file || !canShareFiles()) return 'unsupported';
  try {
    await navigator.share({ files: [file], text });
    return 'shared';
  } catch (e) {
    return (e as DOMException)?.name === 'AbortError' ? 'cancelled' : 'unsupported';
  }
}

export function downloadImage(dataUrl: string, name: string): void {
  const a = document.createElement('a');
  a.href = dataUrl;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
}
