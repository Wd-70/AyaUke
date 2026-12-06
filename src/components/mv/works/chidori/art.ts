// 그림 재료 — 코드로 그리기 어려운 바탕(수채 하늘 등). scripts/mv/gen_image.py(Codex 이미지 생성)로 만들어 webp로 줄여 둔 것.
// 원본 PNG는 D:\cache\ayauke-mv\work\chidori\gen\. 작품 로드 때 preload()로 다 받아 둔 뒤 첫 프레임을 그린다.
import type { StaticImageData } from 'next/image';
import skyCloudy from './art/sky-cloudy.webp';
import skyNoon from './art/sky-noon.webp';
import wisteria from './art/wisteria.webp';

const SRC = { skyNoon, skyCloudy, wisteria } satisfies Record<string, StaticImageData>;
export type ArtName = keyof typeof SRC;

const loaded: Partial<Record<ArtName, HTMLImageElement>> = {};

export function preloadArt(): Promise<unknown> {
  return Promise.all(
    (Object.keys(SRC) as ArtName[]).map(
      (k) =>
        new Promise<void>((resolve) => {
          const img = new Image();
          img.onload = () => {
            loaded[k] = img;
            resolve();
          };
          img.onerror = () => resolve();
          img.src = SRC[k].src;
        }),
    ),
  );
}

/** 받아 둔 그림(아직 없으면 null — 장면은 단색 바탕으로 대신한다) */
export function art(name: ArtName): HTMLImageElement | null {
  return loaded[name] ?? null;
}
