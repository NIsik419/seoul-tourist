import { KOIN_LINKS } from './config';

/** 기기에 맞는 KOIN 설치 주소. 아무것도 설정 안 됐으면 null */
export function koinAppUrl(): string | null {
  const ua = navigator.userAgent;
  const ios = /iPhone|iPad|iPod/i.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
  const android = /Android/i.test(ua);
  const order = ios
    ? [KOIN_LINKS.appStore, KOIN_LINKS.web, KOIN_LINKS.playStore]
    : android
      ? [KOIN_LINKS.playStore, KOIN_LINKS.web, KOIN_LINKS.appStore]
      : [KOIN_LINKS.web, KOIN_LINKS.appStore, KOIN_LINKS.playStore];
  return order.find((u) => u.length > 0) ?? null;
}

/** 이 페이지 주소 (사진·공유 문구에 넣음). 쿼리·해시는 뺀다. */
export function siteUrl(): string {
  return location.origin + location.pathname.replace(/index\.html$/, '');
}

/** 사진 아래에 찍을 짧은 주소 (https:// 빼고) */
export function siteUrlShort(): string {
  return siteUrl().replace(/^https?:\/\//, '').replace(/\/$/, '');
}
