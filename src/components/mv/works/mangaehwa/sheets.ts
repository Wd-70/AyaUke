// 만개화 — 시험판에서 사용자가 확인한 그림(2026-12-07): 전주·1절의 한 그루(0~48.7), 영상 번짐 전환, 후렴1의 새 종이(~86), 후렴2 첫 장면.
// 시각은 장면 시각(Keys)을 따른다 — 편집기에서 가사·박·효과 시각을 고치면 그림도 같이 움직인다.
import type { MvClipContext, MvFootageRegion, MvLyricLine } from '../../types';
import { TAU, clamp, easeOutCubic, hash, lerp, setFont } from '../../engine';
import { InkBleed, type Pt } from '../../ink';
import { PINK_PLUM, type Plum, WHITE_PLUM, drawPlum, flower, growPlum, growTip, plumBounds } from '../../branch';
import { blurStack, depthPetals, drawBlurred, petalBurst, petalStack } from '../../depth';
import { POSE, cloth, clothPoint, figure, handsAt, mixPose, sleeveDanceAt } from './figure';
import { mixHex, paperGrain } from '../../paint';
import { decodeVoice } from '../../voice';
import { VOICE } from './voice';
import { BAR } from './timeline';

type Ctx = CanvasRenderingContext2D;
export const W = 1280;
export const H = 720;
export type { Ctx };

export const COL = {
  paper: '#efe8da',
  ink: '#1c1a1a',
  pink: '#e58aa5',
  pinkDeep: '#d9607f',
  pinkPale: '#f6dde2',
  white: '#fbf7f2',
};
/** 간주1·2절의 밤 쪽빛 */
export const NIGHT = '#1b2340';

/** 이 방송(2026.08.14)의 아바타 자리 — 왼쪽 채팅·제목 글자(~0.32), 오른쪽 위 후원 알림(0.82~)을 피한다 */
export const DEFAULT_FOOTAGE: MvFootageRegion = { x: 0.33, w: 0.48, faceX: 0.5, faceY: 0.45 };

/** 그림이 따라가는 장면 시각(초) — scene.ts가 장면 경계·가사·효과 시각에서 만들어 넘긴다 */
export interface Keys {
  /** 장면 시작(SCENES 번호 순) */
  s: number[];
  /** 첫 음(마디 0) · 줄기 다 그음(장면 2) · 1절 시작 · 「다시 피었다」 · 영상 번짐(장면 6) · 후렴1 첫 박(장면 7) */
  bar0: number;
  stem: number;
  verse: number;
  pink: number;
  bleed: number;
  c1: number;
  /** 후렴1 마지막 줄 끝(꽃이 다 피는 때) · 간주1 밤(장면 11) · 후렴2 드럼 */
  sungEnd: number;
  night: number;
  drums: number;
  /**
   * 꽃잎이 터지는 시각(편집기 효과 시각) — 족자 밖으로 쏟아짐(「하」) · 숲의 C6 · 회오리 끝 화면 덮음(「하」).
   * 처음 값은 보컬에서 'ㅎ' 뒤 모음이 시작하는 순간을 0.03초 간격으로 잰 것(그 뒤 「네」에서 C6로 뛰지만 터지는 느낌은 「하」, 2026-12-07 사용자)
   */
  pourScroll: number;
  forestPetals: number;
  windCover: number;
  /** 가사 덩어리 시각 — 장면 안의 작은 연출(「홀로」 등)을 그 말에 맞출 때 */
  lines: MvLyricLine[];
}

/** 분석값(편집 전) — 처음 그릴 때와 테스트용 */
export const DEFAULT_KEYS: Keys = {
  s: [],
  bar0: 2.49,
  stem: 10.2,
  verse: 18,
  pink: 29.04,
  bleed: 40.3,
  c1: 48.68,
  sungEnd: 80,
  night: 86,
  drums: 126.35,
  pourScroll: 137.78,
  forestPetals: 185.45,
  windCover: 199.63,
  lines: [],
};

/** 가사 덩어리 시각(없으면 d) */
export const chunkT = (k: Keys, line: number, chunk: number, d: number) => k.lines[line]?.ja[chunk]?.t ?? d;

export interface SheetFonts {
  lyric: string;
  brush: string;
  ui: string;
  /** 썸네일의 채널 꼬리표(Dela Gothic One) */
  display?: string;
}

export function cropRect(rx: number, rw: number, vh: number, fx: number, fy: number, aspect: number, zoom = 1) {
  let sw = rw;
  let sh = rw / aspect;
  if (sh > vh) {
    sh = vh;
    sw = vh * aspect;
  }
  sw /= Math.max(1, zoom);
  sh /= Math.max(1, zoom);
  const sx = clamp(fx - sw / 2, rx, rx + rw - sw);
  const sy = clamp(fy - sh / 2, 0, vh - sh);
  return [sx, sy, sw, sh] as const;
}

/** 확인된 그림들 — 장면 렌더러(scene.ts)가 장면에 맞춰 부른다 */
export function createSheets(clip: MvClipContext, fonts: SheetFonts) {
  const voice = decodeVoice(VOICE, { peakBelow: 2.5, peakMin: 0.25 });
  // 목소리 세기 누적(후렴1 꽃이 '부른 만큼' 피게)
  const cum = new Float32Array(VOICE.level.length + 1);
  for (let i = 0; i < VOICE.level.length; i++) cum[i + 1] = cum[i] + VOICE.level[i] / 100;
  const cumAt = (t: number) => cum[Math.max(0, Math.min(cum.length - 1, Math.round(t * VOICE.fps)))];

  const region = clip.footage ?? DEFAULT_FOOTAGE;
  const footageReady = (v: HTMLVideoElement | null): v is HTMLVideoElement => !!v && v.readyState >= 2 && v.videoWidth > 0;
  function footage(c: Ctx, video: HTMLVideoElement | null, x: number, y: number, w: number, h: number, zoom = 1) {
    if (!footageReady(video)) return false;
    const vw = video.videoWidth;
    const vh = video.videoHeight;
    const [sx, sy, sw, sh] = cropRect(vw * region.x, vw * region.w, vh, vw * region.faceX, vh * region.faceY, w / h, zoom);
    c.drawImage(video, sx, sy, sw, sh, x, y, w, h);
    return true;
  }

  // 오프스크린 한 장(원본 영상을 먹 번짐 모양으로 자를 때)
  let off: HTMLCanvasElement | null = null;
  function layer(c: Ctx) {
    const w = c.canvas.width;
    const h = c.canvas.height;
    if (!off || off.width !== w || off.height !== h) {
      off = document.createElement('canvas');
      off.width = w;
      off.height = h;
    }
    const g = off.getContext('2d')!;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.globalCompositeOperation = 'source-over';
    g.globalAlpha = 1;
    g.clearRect(0, 0, w, h);
    g.setTransform(c.getTransform());
    return [off, g] as const;
  }

  // ── 재료(처음 한 번) ───────────────────────────────
  // 전주~1절은 한 그루(T1)를 지우지 않고 이어 그린다 — 화가의 순서(줄기 → 굵은 가지 → 잔가지 → 꽃)로 자라고,
  // 카메라가 그 한 그림 위를 움직이며 장면을 만든다. (처음 시험판은 장면마다 다른 가지를 새로 그려 '그렸다 지웠다'로 보였다)
  // 후렴1은 새 종이(T2): 1절 끝 먹 번짐이 원본 영상을 품고 화면을 다 덮은 사이에 종이가 바뀐다 — 지우는 장면이 보이지 않는다.
  const ROOT: Pt = [430, 720];
  const T1: Plum = growPlum({ seed: 11, root: ROOT, dir: -1.0, length: 720, width: 30, depth: 4, flowers: 0.8, flowerSize: 26, shoots: 0.3 });
  // 후렴1 — 영상 속 아야가 있던 오른쪽 위에서 왼쪽으로 늘어지는 가지(1절의 '아래에서 솟는 줄기'와 반대 구도).
  // 한 화면에 다 들어오는 크기(약 860×650) — 붓이 정지한 종이 위를 지나가게, 카메라는 붓끝을 쫓지 않는다
  const ROOT2: Pt = [1340, 60];
  const T2: Plum = growPlum({ seed: 23, root: ROOT2, dir: Math.PI - 0.15, length: 1000, width: 28, depth: 4, flowers: 1, flowerSize: 30, shoots: 0.35 });
  const T3: Plum = growPlum({ seed: 37, root: [-40, 470], dir: -0.02, length: 3000, width: 36, depth: 3, flowers: 0.9, flowerSize: 36, shoots: 0.8 });
  const L1 = T1.levels;
  // 장면 2~5의 한 송이 — 줄기 끝의 마른 눈이 녹아 봉오리가 되고, 「다시 피었다」에 처음 분홍으로 핀다. 향기 선이 여기서 나간다
  const trunk1 = T1.twigs.find((tw) => tw.trunk) ?? T1.twigs[0];
  const SNOW: Pt = trunk1.pts[trunk1.pts.length - 1];
  // 끝까지 만개한 그 한 그루(장면 27·31)에 더하는 꽃 — 잔가지를 따라 약 22px마다
  const FULL: { x: number; y: number; size: number; rot: number; order: number; white: boolean }[] = [];
  T1.twigs.forEach((tw, ti) => {
    if (tw.trunk) return;
    for (let i = 1; i < tw.pts.length; i++) {
      const a = tw.pts[i - 1];
      const b = tw.pts[i];
      const d = Math.hypot(b[0] - a[0], b[1] - a[1]);
      for (let s = 8; s < d; s += 22) {
        const k = ti * 131 + i * 17 + s;
        const side = hash(k) > 0.5 ? 1 : -1;
        FULL.push({
          x: lerp(a[0], b[0], s / d) + side * 6 * hash(k * 1.3),
          y: lerp(a[1], b[1], s / d) - 4 * hash(k * 2.1),
          size: 18 + 10 * hash(k * 3.7),
          rot: hash(k * 5.1) * TAU,
          order: clamp(tw.born + 0.3 * hash(k * 7.3)),
          white: hash(k * 9.9) < 0.22,
        });
      }
    }
  });
  // 후렴2 가지(T3)의 줄기·큰 곁가지 위에 피는 꽃 자리 — 약 34px마다 셋에 하나, order는 먹이 그 자리에 닿는 grow 값
  const C2_SPOTS: { x: number; y: number; order: number; size: number; rot: number; white: boolean }[] = [];
  T3.twigs.forEach((tw, ti) => {
    if (tw.depth > 1) return;
    for (let i = 1; i < tw.pts.length; i++) {
      const a = tw.pts[i - 1];
      const b = tw.pts[i];
      const d = Math.hypot(b[0] - a[0], b[1] - a[1]);
      for (let s = 0; s < d; s += 34) {
        const k = ti * 977 + i * 31 + s;
        if (hash(k * 1.7) > 0.36) continue;
        const side = hash(k * 2.3) > 0.5 ? 1 : -1;
        C2_SPOTS.push({
          x: lerp(a[0], b[0], s / d) + side * 5,
          y: lerp(a[1], b[1], s / d) - 4 * hash(k * 3.1),
          order: tw.born + (tw.done - tw.born) * ((i - 1 + s / d) / (tw.pts.length - 1)),
          size: 20 + 12 * hash(k * 5.3),
          rot: hash(k * 6.7) * TAU,
          white: hash(k * 9.1) < 0.3,
        });
      }
    }
  });
  // 장면 4의 작은 아야(먹 선화) — 한 그루 밑동 오른쪽 여백에 서서 가지를 올려다봄
  const AYA1: Pt = [ROOT[0] + 380, 712];
  // 후렴1의 정점(한 옥타브 낮게 부른 C5) — 목소리 데이터에서 찾으므로 시각이 고정(소리는 움직이지 않는다)
  const c1Peaks = voice.peaksIn(48.68, 86, 0.6, 0.3);

  // 장면 시각 — 편집기에서 가사·박·효과 시각을 고치면 scene.ts가 setKeys로 넘겨 준다(그림이 따라 움직임)
  let K: Keys = DEFAULT_KEYS;
  function setKeys(k: Keys) {
    K = k;
  }

  /** 꺾은선 보간 — 구간마다 속도만 바뀌고 멈추거나 거꾸로 가지 않는다(값이 오름차순일 때) */
  function piecewise(keys: readonly (readonly [number, number])[], t: number) {
    if (t <= keys[0][0]) return keys[0][1];
    for (let i = 1; i < keys.length; i++)
      if (t <= keys[i][0]) return lerp(keys[i - 1][1], keys[i][1], (t - keys[i - 1][0]) / (keys[i][0] - keys[i - 1][0]));
    return keys[keys.length - 1][1];
  }

  /** 한 그루의 자람: 첫 음(장면 1)부터 줄기(장면 2) → 굵은 가지(1절 시작) → 나머지(영상 번짐 직후) */
  const lv0 = L1[0];
  const lv1 = Math.max(lv0 + 0.05, L1[1] ?? 0.6);
  const grow1 = (t: number) =>
    piecewise(
      [
        [K.bar0, 0],
        [K.stem, lv0],
        [K.verse, lv1],
        [K.bleed + 0.2, 1],
      ],
      t,
    );

  /** 꽃: 1절 「다시 피었다」에 첫 송이, 후렴1은 '부른 만큼' */
  function bloom1(t: number) {
    return piecewise([[K.pink, 0], [K.pink + 1.46, 0.06], [K.c1, 0.1]], t);
  }

  /** 후렴1 새 가지 — 첫 박에 붓을 대고, 1.5마디에 줄기, 3.5마디에 굵은 가지, 6마디에 다 그림 */
  const L2 = T2.levels;
  const growC1 = (t: number) =>
    piecewise(
      [
        [K.c1, 0],
        [K.c1 + BAR * 1.5, L2[0]],
        [K.c1 + BAR * 3.5, Math.max(L2[0] + 0.05, L2[1] ?? 0.6)],
        [K.c1 + BAR * 6, 1],
      ],
      t,
    );
  /** 후렴1 꽃은 '부른 만큼' 핀다(목소리 세기 누적) */
  function bloomC1(t: number) {
    const sung = (cumAt(t) - cumAt(K.c1)) / Math.max(1e-3, cumAt(K.sungEnd) - cumAt(K.c1));
    return clamp(0.95 * sung + 0.08);
  }
  /** 후렴1 카메라 — 붓이 지나가는 동안은 종이를 거의 세워 두고(밑동 쪽에 조금 가까이),
   *  굵은 가지 무렵 한 그루 전체로 살짝 물러났다가, 다 그린 뒤 꽃 많은 쪽으로 천천히 다가감. 앞뒤 1.5초 평균 */
  const B2 = plumBounds(T2);
  const open2 = T2.blossoms.filter((b) => !b.bud);
  const fc2x = open2.reduce((s, b) => s + b.x, 0) / Math.max(1, open2.length);
  const fc2y = open2.reduce((s, b) => s + b.y, 0) / Math.max(1, open2.length);
  const w2x = (B2.x0 + B2.x1) / 2;
  const w2y = (B2.y0 + B2.y1) / 2;
  const fit2 = clamp(Math.min(W / (B2.x1 - B2.x0 + 220), H / (B2.y1 - B2.y0 + 90)), 0.42, 1.1);
  function camC1Raw(t: number): [number, number, number] {
    const keys = [
      [K.c1, w2x + 90, w2y - 30, fit2 * 1.1],
      [K.c1 + BAR * 3, w2x + 40, w2y - 10, fit2 * 1.06],
      [K.c1 + BAR * 6, w2x, w2y, fit2],
      [K.night - 1.6, lerp(w2x, fc2x, 0.6), lerp(w2y, fc2y, 0.6), fit2 * 1.32],
    ] as const;
    return [1, 2, 3].map((j) => piecewise(keys.map((k) => [k[0], k[j]] as const), t)) as [number, number, number];
  }
  function camC1(t: number): [number, number, number] {
    let x = 0;
    let y = 0;
    let z = 0;
    const n = 13;
    for (let i = 0; i < n; i++) {
      const [a, b, cz] = camC1Raw(t + ((i / (n - 1)) * 2 - 1) * 1.5);
      x += a / n;
      y += b / n;
      z += cz / n;
    }
    return [x, y, z];
  }

  // 카메라(세계 좌표의 화면 가운데 + 확대): 전주는 가까이, 1절 끝에 한 그루 전체로 물러났다가, 후렴1에 꽃 많은 쪽으로 다가감
  const B1 = plumBounds(T1);
  const opened = T1.blossoms.filter((b) => !b.bud);
  const fcx = opened.reduce((s, b) => s + b.x, 0) / Math.max(1, opened.length);
  const fcy = opened.reduce((s, b) => s + b.y, 0) / Math.max(1, opened.length);
  const fit = clamp(Math.min(W / (B1.x1 - B1.x0 + 160), H / (B1.y1 - B1.y0 + 160)), 0.42, 1);
  /** 카메라는 꺾은선을 앞뒤 1.5초로 평균 내 부드럽게(꺾이는 자리에서 덜컥이지 않고, 멈추지도 않음) */
  function cam1(t: number): [number, number, number] {
    const CAM1 = [
      [0, W / 2, H / 2, 1],
      [K.verse, W / 2 + 20, H / 2 - 30, 1.04],
      [K.bleed - 0.3, (B1.x0 + B1.x1) / 2, (B1.y0 + B1.y1) / 2, fit],
      [K.c1 + 0.3, lerp((B1.x0 + B1.x1) / 2, fcx, 0.3), lerp((B1.y0 + B1.y1) / 2, fcy, 0.3), fit * 1.12],
    ] as const;
    let x = 0;
    let y = 0;
    let z = 0;
    const n = 13;
    for (let i = 0; i < n; i++) {
      const tt = t + ((i / (n - 1)) * 2 - 1) * 1.5;
      x += piecewise(CAM1.map((k) => [k[0], k[1]] as const), tt) / n;
      y += piecewise(CAM1.map((k) => [k[0], k[2]] as const), tt) / n;
      z += piecewise(CAM1.map((k) => [k[0], k[3]] as const), tt) / n;
    }
    return [x, y, z];
  }

  /** 후렴2 가지 자람 — 멈추지 않고 고르게 자라되, 마디 첫 박마다 조금 빨라졌다가 늦춰짐(박 느낌) */
  function grow2(t: number) {
    const nb = (t - K.drums) / BAR;
    const bars = 8;
    const A = 0.55;
    const step = nb <= 0 ? 0 : nb >= bars ? bars + (nb - bars) * 0.05 : nb + (A / TAU) * Math.sin(TAU * nb);
    return clamp(0.06 + (step / bars) * 0.94);
  }
  /**
   * 후렴2 카메라 — 가지 끝(박 흔들림을 뺀 고른 자람)을 앞뒤 1.5초 평균으로.
   * 족자 장면(17)부터는 3할 빠르기로만 따라감 — 끝을 계속 화면 가운데(족자 뒤)에 두면 자라는 가지가 족자에 가려 안 보였다.
   * 늦춘 만큼 가지가 족자 뒤를 지나 오른쪽으로 뻗어 나가는 것이 보인다
   */
  function cam2(t: number): [number, number] {
    const s17 = K.s[17];
    if (s17 === undefined || t <= s17) return cam2Raw(t);
    const a = cam2Raw(s17);
    const b = cam2Raw(t);
    return [a[0] + (b[0] - a[0]) * 0.3, a[1] + (b[1] - a[1]) * 0.3];
  }
  function cam2Raw(t: number): [number, number] {
    let x = 0;
    let y = 0;
    const n = 13;
    for (let i = 0; i < n; i++) {
      const tt = t + ((i / (n - 1)) * 2 - 1) * 1.5;
      const nb = clamp((tt - K.drums) / BAR, 0, 8.6);
      const [px, py] = growTip(T3, clamp(0.06 + (nb / 8) * 0.94));
      x += px / n;
      y += py / n;
    }
    return [Math.max(0, x - W * 0.6), clamp(y - H * 0.5, -260, 260) * 0.8];
  }

  let dropBleed: InkBleed | null = null;
  let titleBleed: InkBleed | null = null;
  let footBleed: InkBleed | null = null;
  let farTrees: HTMLCanvasElement[] | null = null;
  let grainPattern: CanvasPattern | null = null;

  const FIELD = 320; // 세계 1280 폭 → 4px 한 칸
  const cell = W / FIELD;
  /** 영상이 드러나는 먹 번짐의 가운데(화면 좌표) — 영상의 얼굴도 여기에 맞춘다 */
  const FOOT_C: Pt = [W * 0.64, H * 0.5];
  /** 영상 번짐이 걷히는 끝(후렴1 첫 박 뒤 약 2.5초) */
  const footOut = () => K.c1 + 2.52;
  // 영상 색만 남긴 바탕: 8×5로 줄였다가 두 번에 나눠 늘린다(한 번에 늘리면 네모 자국·흐린 얼굴이 남음)
  const mkCv = (w: number, h: number) => (typeof document === 'undefined' ? null! : Object.assign(document.createElement('canvas'), { width: w, height: h }));
  const tintCv = [mkCv(8, 5), mkCv(32, 18), mkCv(128, 72)];
  const featherCv = typeof document === 'undefined' ? null! : document.createElement('canvas');

  function ensure(c: Ctx) {
    if (!dropBleed)
      dropBleed = new InkBleed({ seed: 5, res: FIELD, rough: 7, fiber: 6 }, (g) => {
        g.beginPath();
        g.arc(ROOT[0] / cell, ROOT[1] / cell, 3, 0, TAU);
        g.fill();
      });
    if (!footBleed)
      footBleed = new InkBleed({ seed: 8, res: 240, rough: 10, fiber: 7 }, (g, w, h) => {
        g.beginPath();
        g.arc((FOOT_C[0] / W) * w - 3, (FOOT_C[1] / H) * h - 2, 4, 0, TAU);
        g.arc((FOOT_C[0] / W) * w + 4, (FOOT_C[1] / H) * h + 3, 3, 0, TAU);
        g.fill();
      });
    if (!farTrees)
      farTrees = blurStack('mangaehwa-far', 512, (g, s) => {
        const p = growPlum({ seed: 91, root: [s * 0.1, s * 0.95], dir: -0.9, length: s * 0.9, width: 16, depth: 3, flowers: 0.9, flowerSize: 18 });
        drawPlum(g, p, 1, 1, { ink: '#6d5560', flowers: PINK_PLUM, dryTrunk: false });
      });
    if (!grainPattern) grainPattern = c.createPattern(paperGrain(), 'repeat');
  }

  function title(c: Ctx, t: number) {
    // 세로 제목 「滿開花」 — 글씨가 먹처럼 번지며 나타남
    const bx = 1000;
    const by = 110;
    const bw = 180;
    const bh = 470;
    if (!titleBleed)
      titleBleed = new InkBleed({ seed: 4, res: 90, aspect: bh / bw, rough: 2.5, fiber: 2.5, fiberDensity: 30 }, (g, w) => {
        const s = w / bw;
        g.font = `${Math.round(128 * s)}px ${fonts.brush}`;
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        ['滿', '開', '花'].forEach((ch, i) => g.fillText(ch, w / 2, (70 + i * 140) * s));
      });
    const k = clamp((t - 4) / 2.2);
    if (k <= 0) return;
    titleBleed.draw(c, bx, by, bw, bh, lerp(0, 2.2, easeOutCubic(k)) + Math.max(0, t - 6) * 0.05, { color: COL.ink, core: 0.92, edge: 0.08, alpha: clamp(k * 3) });
    c.save();
    c.globalAlpha *= clamp((t - 6.5) / 1.5) * 0.75;
    c.fillStyle = COL.ink;
    setFont(c, 19, fonts.lyric, 700);
    c.textAlign = 'center';
    c.fillText('안예은 · 만개화', bx + bw / 2, by + bh + 34);
    setFont(c, 15, fonts.lyric, 700);
    c.fillText('cover  아야 AyaUke', bx + bw / 2, by + bh + 60);
    c.restore();
  }

  /** 한지 — 결 무늬는 세계 좌표에 붙어 카메라와 함께 움직인다(먹과 종이가 따로 놀지 않게) */
  function paper(c: Ctx, tint = COL.paper) {
    c.fillStyle = tint;
    c.fillRect(0, 0, W, H);
  }
  function grain(c: Ctx, alpha = 0.55) {
    if (!grainPattern) return;
    c.save();
    c.globalCompositeOperation = 'multiply';
    c.globalAlpha = alpha;
    c.fillStyle = grainPattern;
    const inv = c.getTransform().inverse();
    const cv = c.canvas;
    const xs = [inv.e, inv.a * cv.width + inv.e, inv.c * cv.height + inv.e, inv.a * cv.width + inv.c * cv.height + inv.e];
    const ys = [inv.f, inv.b * cv.width + inv.f, inv.d * cv.height + inv.f, inv.b * cv.width + inv.d * cv.height + inv.f];
    const x0 = Math.min(...xs);
    const y0 = Math.min(...ys);
    c.fillRect(x0, y0, Math.max(...xs) - x0, Math.max(...ys) - y0);
    c.restore();
  }

  // ── 장면 ────────────────────────────────────────────

  /** 전주·1절·후렴1(0~86초) — 한 그루, 한 카메라 */
  function spring(c: Ctx, t: number, video: HTMLVideoElement | null) {
    const C1 = K.c1;
    const chorus = clamp((t - C1) / 2.5); // 후렴1로 들어가며 2.5초에 걸쳐 바뀜
    paper(c, mixHex(COL.paper, '#f1e3df', chorus));
    // 먼 매화(흐림)·먼 꽃잎 — 후렴1에서 들어옴(심도 맨 뒤)
    if (chorus > 0) {
      c.save();
      c.globalAlpha = 0.55 * chorus;
      for (let i = 0; i < 3; i++) drawBlurred(c, farTrees!, 260 + i * 420 - (((t - C1) * 6) % 420), 330 + (i % 2) * 40, 560, 3.2);
      c.restore();
      c.save();
      c.globalAlpha = chorus;
      depthPetals(c, t, { seed: 3, count: 26, color: '#f4c0cf', heart: COL.pink, layer: 'far', w: W, h: H, wind: 26, fall: 18, near: 90, far: 9, focus: 0.35 });
      c.restore();
    }
    const sheet2 = t >= C1;
    const [cx, cy, z] = sheet2 ? camC1(t) : cam1(t);
    c.save();
    c.translate(W / 2, H / 2);
    c.scale(z, z);
    c.translate(-cx, -cy);
    grain(c, 0.55);
    if (sheet2) {
      const ls = voice.levelSmooth(t, 0.5);
      drawPlum(c, T2, growC1(t), bloomC1(t), {
        ink: COL.ink,
        flowers: PINK_PLUM,
        budFlowers: WHITE_PLUM,
        bloomSoft: 0.06,
        breathe: (_b, i) => 1 + chorus * (0.2 * ls * (0.7 + 0.3 * hash(i)) - 0.1),
      });
      danceAya(c, t);
    } else springTree(c, t);
    // 첫 분홍 한 송이의 화면 자리(향기 선이 여기서 나감)
    const m0 = c.getTransform();
    const s0 = c.canvas.width / W;
    const pinkAt: Pt = [(m0.a * SNOW[0] + m0.c * SNOW[1] + m0.e) / s0, (m0.b * SNOW[0] + m0.d * SNOW[1] + m0.f) / s0];
    // 후렴1 정점에 터질 꽃(화면 가운데 오른쪽에 가장 가까운 핀 꽃)
    let burstAt: Pt = [W * 0.62, H * 0.4];
    if (sheet2) {
      const m = c.getTransform();
      const s = c.canvas.width / W;
      let best = Infinity;
      for (const b of T2.blossoms) {
        if (b.bud || b.order > bloomC1(t) || growC1(t) < b.born) continue;
        const sx = (m.a * b.x + m.c * b.y + m.e) / s;
        const sy = (m.b * b.x + m.d * b.y + m.f) / s;
        const d = Math.hypot(sx - W * 0.6, sy - H * 0.42);
        if (d < best) {
          best = d;
          burstAt = [sx, sy];
        }
      }
    }
    c.restore();
    springOverlay(c, t, video, chorus, burstAt, pinkAt);
  }

  /** 전주·1절의 한 그루(먹 방울 + T1) — 카메라 좌표계 안에서 */
  function springTree(c: Ctx, t: number) {
    // 먹 한 방울: 0.25초 동안 떨어져 닿고, 2.49 첫 음까지 번지고, 그 뒤로도 아주 천천히(지우지 않음)
    if (t < 0.25) {
      c.fillStyle = COL.ink;
      c.beginPath();
      c.arc(ROOT[0], ROOT[1] - (1 - t / 0.25) * 260, 5, 0, TAU);
      c.fill();
    } else {
      const k = clamp((t - 0.25) / 2.3);
      const r = 1 + 13 * easeOutCubic(k) + Math.min(8, Math.max(0, t - 2.55) * 0.25);
      dropBleed!.draw(c, 0, 0, W, H, r, { color: COL.ink, core: 0.5, edge: 0.45, edgeWidth: 3 });
    }
    drawPlum(c, T1, grow1(t), bloom1(t), { ink: COL.ink, flowers: PINK_PLUM, budFlowers: WHITE_PLUM, bloomSoft: 0.06 });
    snowBud(c, t);
    inkAya(c, t);
  }

  /** 줄기 끝의 마른 눈 → 물방울 → 봉오리 → 「다시 피었다」에 첫 분홍 */
  function snowBud(c: Ctx, t: number) {
    if (t < K.stem - 1.4) return; // 줄기 끝이 그어질 무렵부터 눈송이가 내려옴
    const [x, y] = SNOW;
    const m0 = K.stem + 1.2;
    const m1 = Math.max(m0 + 1, K.verse - 1.4);
    const melt = clamp((t - m0) / (m1 - m0));
    c.save();
    // 눈송이가 하나씩 내려앉아 쌓임 — 매끈한 타원 한 덩이가 갑자기 생기면 '흰 동그라미'로 읽혔다(2026-12-07 사용자)
    const s0 = K.stem - 0.1;
    const FLAKES = 7;
    const land = (i: number) => s0 + 0.15 + i * 0.17;
    for (let i = 0; i < FLAKES; i++) {
      const u = (t - (land(i) - 1.3)) / 1.3;
      if (u <= 0 || u >= 1) continue;
      const fx = x + (hash(i * 4.3) - 0.5) * 140 * (1 - u) + Math.sin(u * 5 + i * 1.7) * 16 * (1 - u);
      const fy = y - 8 - (130 + 50 * hash(i * 2.9)) * (1 - u);
      c.globalAlpha = clamp(u * 4);
      c.fillStyle = '#ffffff';
      c.strokeStyle = 'rgba(28,26,26,0.3)';
      c.lineWidth = 1;
      c.beginPath();
      c.arc(fx, fy, 2.6, 0, TAU);
      c.fill();
      c.stroke();
    }
    c.globalAlpha = 1;
    let landed = 0;
    for (let i = 0; i < FLAKES; i++) landed += clamp((t - land(i)) / 0.25);
    const acc = landed / FLAKES;
    if (melt < 1 && acc > 0) {
      // 눈: 가지 끝에 얹힌 울퉁불퉁한 덩이 세 개(옅은 먹 테) — 쌓인 만큼 커지고, 녹으며 낮고 작아짐
      const r = (10 * Math.pow(1 - melt, 0.7) + 0.5) * Math.sqrt(acc);
      const flat = lerp(0.8, 0.5, melt);
      const lumps: [number, number, number][] = [
        [-0.55, 0.15, 0.75],
        [0.1, -0.05, 1],
        [0.75, 0.2, 0.7],
      ];
      const blob = (grow: number) => {
        c.beginPath();
        for (const [dx, dy, s] of lumps) {
          c.moveTo(x + dx * r + (s * r + grow), y - r * 0.45 + dy * r);
          c.ellipse(x + dx * r, y - r * 0.45 + dy * r, s * r + grow, s * r * flat + grow, -0.2, 0, TAU);
        }
        c.fill();
      };
      c.fillStyle = 'rgba(28,26,26,0.35)';
      blob(1.1);
      c.fillStyle = '#ffffff';
      blob(0);
    }
    // 물방울: 다 녹을 무렵 맺혔다가 떨어짐
    const da = t - m1;
    if (da > -1.1 && da < 1.4) {
      const hang = clamp((da + 1.1) / 1.1);
      const fall = Math.max(0, da);
      const dy = 4 + 6 * hang + 300 * fall * fall;
      const r = 2.5 + 2.5 * hang;
      c.globalAlpha = clamp((1.4 - da) / 0.5) * 0.85;
      c.fillStyle = '#a9bccb';
      c.strokeStyle = 'rgba(28,26,26,0.45)';
      c.lineWidth = 1;
      c.beginPath();
      c.moveTo(x, y + dy - r * 2.2);
      c.quadraticCurveTo(x + r * 1.1, y + dy - r * 0.2, x, y + dy + r);
      c.quadraticCurveTo(x - r * 1.1, y + dy - r * 0.2, x, y + dy - r * 2.2);
      c.fill();
      c.stroke();
      c.globalAlpha = 1;
    }
    // 봉오리가 눈 자리에서 부풀고, 「다시 피었다」에 분홍으로 열림
    const bud = clamp((melt - 0.35) / 0.65);
    if (bud > 0) {
      const open = piecewise([[K.pink - 0.3, 0.14], [K.pink + 1.8, 1]], t);
      const size = 30 * easeOutCubic(bud) * (1 + 0.08 * voice.levelSmooth(t, 0.5) * clamp(t - K.pink));
      flower(c, WHITE_PLUM, x, y - 2, size, open, 0.4, 0.15);
      const pink = clamp((t - K.pink + 0.2) / 0.9);
      if (pink > 0) {
        c.globalAlpha = pink;
        flower(c, PINK_PLUM, x, y - 2, size, open, 0.4, 0.15);
      }
    }
    c.restore();
  }

  /** 장면 4~6 — 작은 아야(먹 선화)가 위에서 아래로 그려지고, 고개를 들어 가지 끝을 올려다봄 */
  function inkAya(c: Ctx, t: number) {
    const t0 = (K.s[4] ?? 25.4) + 0.4;
    if (t < t0) return;
    const [x, g] = AYA1;
    const h = 150;
    const reveal = easeOutCubic(clamp((t - t0) / 1.8));
    const up = clamp((t - t0 - 1.4) / 2.6);
    const pose = { ...mixPose(POSE.stand, POSE.lookUp, up * up * (3 - 2 * up)), face: 0.3 };
    c.save();
    c.beginPath();
    c.rect(x - h, g - h * 1.25, h * 2, h * 1.25 * reveal + 6);
    c.clip();
    c.globalAlpha = clamp(reveal * 1.6);
    figure(c, x, g, h, pose, { t, wind: 0.1 + 0.08 * Math.sin(t * 0.45), style: { kind: 'ink' }, flip: true });
    c.restore();
  }

  /** 장면 9~10 — 후렴1 새 종이 아래 여백에서 아야(선화)가 두 손의 긴 흰 천으로 춤, 천 끝이 지나간 자리에 꽃이 핌 */
  const DANCE_SCREEN = { x: 1150, ground: 652, h: 236 };
  const CLOTH = { span: 2.1, width: 24, drift: [-70, 34] as Pt, edge: 'rgba(28,26,26,0.5)', color: '#fdfbf6' };
  function danceAya(c: Ctx, t: number) {
    const t0 = K.s[9] ?? 64;
    const tEnd = (K.s[10] ?? 71.8) + 4;
    if (t < t0 || t > tEnd + 2.5) return;
    // 그 장면 시작 때의 카메라로 화면 자리 → 종이 자리(카메라가 움직이면 종이와 함께 움직임)
    const [cx, cy, z] = camC1(t0);
    const x = cx + (DANCE_SCREEN.x - W / 2) / z;
    const g = cy + (DANCE_SCREEN.ground - H / 2) / z;
    const h = DANCE_SCREEN.h / z;
    const beatPos = (tt: number) => (tt - K.bar0) / (BAR / 4);
    const poseAt = (tt: number) => ({ ...sleeveDanceAt(beatPos(tt)), face: 0.15 + 0.12 * Math.sin(tt * 0.7) });
    const hand = (side: 0 | 1) => (tt: number) => handsAt(x, g, h, poseAt(tt))[side];
    const reveal = easeOutCubic(clamp((t - t0) / 1.2));
    const alpha = clamp(reveal * 1.5) * clamp((tEnd + 2.5 - t) / 2.5);
    const co = { ...CLOTH, width: CLOTH.width / z };
    c.save();
    c.globalAlpha *= alpha;
    // 천 끝이 지나간 자리의 꽃 — 시간 격자(0.2초)에 고정해 한 번 핀 자리는 그대로(깜빡이지 않게)
    const STEP = 0.2;
    const q0 = Math.floor(t / STEP) * STEP;
    for (let k = 0; k < 14; k++) {
      const tq = q0 - k * STEP;
      if (tq < t0 + 0.7) break;
      const age = t - tq;
      for (const side of [0, 1] as const) {
        const p = clothPoint(hand(side), tq, 1, co);
        const open = clamp(age / 0.7);
        c.save();
        c.globalAlpha *= clamp((2.8 - age) / 0.9);
        flower(c, PINK_PLUM, p[0], p[1] + age * 10, (24 / z) * (0.55 + 0.45 * open), open, hash(Math.round(tq * 5) * 2 + side) * TAU, 0.2);
        c.restore();
      }
    }
    cloth(c, hand(0), t, { ...co, seed: 1 });
    c.save();
    c.beginPath();
    c.rect(x - h, g - h * 1.3, h * 2, h * 1.3 * reveal + 6);
    c.clip();
    figure(c, x, g, h, poseAt(t), { t, wind: -0.35, style: { kind: 'ink' } });
    c.restore();
    cloth(c, hand(1), t, { ...co, seed: 2 });
    c.restore();
  }

  /** 화면 좌표로 얹는 것 — 제목, 원본 영상 번짐, 후렴1 향기 선·꽃잎 */
  function springOverlay(c: Ctx, t: number, video: HTMLVideoElement | null, chorus: number, burstAt: Pt, pinkAt: Pt) {
    const C1 = K.c1;
    const FOOT_OUT = footOut();
    // 제목은 1절 가사가 들어오기 직전에 물러남(그 자리에 세로 가사가 써진다)
    if (t < K.verse + 0.4) {
      c.save();
      c.globalAlpha = clamp(1 - (t - (K.verse - 1.2)) / 1.6);
      title(c, t);
      c.restore();
    }

    // 40.3 「추억하듯 되살려 보네」 — 먹이 번지는 자리에서 원본 아야(얼굴을 번짐 가운데에 맞춤).
    // 후렴1 첫 박 직전 1.6초에 번짐이 화면 끝까지 밀려 나가 다 덮고, 그 사이 뒤의 종이가 후렴1 새 종이로 바뀐 뒤 걷힌다.
    if (t >= K.bleed && t < FOOT_OUT) {
      const k = clamp((t - K.bleed) / Math.max(1, C1 - 1.7 - K.bleed));
      const flood = clamp((t - (C1 - 1.7)) / 1.55);
      const r = 2 + 62 * k + 150 * flood * flood;
      const [cv, g2] = layer(c);
      const fh = H;
      const fw = H * 1.15;
      g2.fillStyle = '#cbbbe0';
      g2.fillRect(0, 0, W, H);
      if (footageReady(video)) {
        // 바탕: 영상의 색만 남긴 번진 빛 + 분홍 물(옆이 빈 보라 띠로 보이지 않게)
        footage(tintCv[0].getContext('2d')!, video, 0, 0, 8, 5);
        for (let i = 1; i < tintCv.length; i++) {
          const tg = tintCv[i].getContext('2d')!;
          tg.imageSmoothingEnabled = true;
          tg.imageSmoothingQuality = 'high';
          tg.drawImage(tintCv[i - 1], 0, 0, tintCv[i].width, tintCv[i].height);
        }
        g2.save();
        g2.imageSmoothingEnabled = true;
        g2.imageSmoothingQuality = 'high';
        g2.drawImage(tintCv[tintCv.length - 1], 0, 0, W, H);
        g2.globalAlpha = 0.35;
        g2.fillStyle = '#f3d6de';
        g2.fillRect(0, 0, W, H);
        g2.restore();
        // 또렷한 영상은 양옆을 부드럽게 흐려 바탕에 녹임
        const s = c.canvas.width / W;
        const fwp = Math.round(fw * s);
        const fhp = Math.round(fh * s);
        if (featherCv.width !== fwp || featherCv.height !== fhp) {
          featherCv.width = fwp;
          featherCv.height = fhp;
        }
        const fg = featherCv.getContext('2d')!;
        fg.globalCompositeOperation = 'source-over';
        fg.clearRect(0, 0, fwp, fhp);
        footage(fg, video, 0, 0, fwp, fhp);
        fg.globalCompositeOperation = 'destination-in';
        const fade = fg.createLinearGradient(0, 0, fwp, 0);
        fade.addColorStop(0, 'rgba(0,0,0,0)');
        fade.addColorStop(0.14, 'rgba(0,0,0,1)');
        fade.addColorStop(0.86, 'rgba(0,0,0,1)');
        fade.addColorStop(1, 'rgba(0,0,0,0)');
        fg.fillStyle = fade;
        fg.fillRect(0, 0, fwp, fhp);
        g2.drawImage(featherCv, FOOT_C[0] - fw / 2, FOOT_C[1] - fh / 2, fw, fh);
      } else {
        g2.fillStyle = '#ffffff';
        setFont(g2, 26, fonts.ui, 700);
        g2.textAlign = 'center';
        g2.fillText('(원본 영상 자리 — 재생하면 보입니다)', FOOT_C[0], FOOT_C[1]);
      }
      footBleed!.clip(g2, 0, 0, W, H, r);
      const out = clamp((FOOT_OUT - t) / (FOOT_OUT - C1 - 0.1));
      c.save();
      c.globalAlpha = out;
      c.setTransform(1, 0, 0, 1, 0, 0);
      c.drawImage(cv, 0, 0);
      c.restore();
      c.save();
      c.globalAlpha = out;
      footBleed!.draw(c, 0, 0, W, H, r, { color: COL.ink, core: 0, edge: 0.75, edgeWidth: 1.6 });
      c.restore();
    }

    // 장면 5 — 첫 분홍 한 송이에서 향기 선이 피어올라 오른쪽(다음 장면의 먹 번짐 자리)으로 흘러감
    const s5 = K.s[5] ?? 32.4;
    if (t > s5 && t < K.bleed + 2.5) scentToBleed(c, t, pinkAt, clamp((t - s5) / Math.max(1, K.bleed - s5)), clamp((K.bleed + 2.5 - t) / 2.5));

    if (chorus > 0) {
      fallingPetal(c, t, burstAt);
      // 아야가 춤추는 동안(장면 9)은 향기 선을 옅게 — 인물을 가로지르지 않게. 장면 10에 다시 짙어져 꽃 쪽으로
      const s9 = K.s[9] ?? 64;
      const s10 = K.s[10] ?? 71.8;
      const dancing = clamp((t - s9) / 1) * clamp((s10 + 1 - t) / 1.5);
      scentRibbon(c, t, chorus * clamp((K.night - t) / 2) * (1 - 0.75 * dancing), COL.pinkDeep);
      // 후렴1은 한 옥타브 낮게(C5) 부른다 — 이 구간의 정점에서 작게 터짐(후렴2·3의 C6보다 작게)
      for (const pk of c1Peaks) {
        const age = t - pk.t;
        if (age >= 0 && age < 4) petalBurst(c, age, { seed: Math.round(pk.t * 10), x: burstAt[0], y: burstAt[1], count: 40, color: '#f7c9d6', heart: COL.pinkDeep, power: 420 });
      }
      c.save();
      c.globalAlpha = chorus;
      depthPetals(c, t, { seed: 4, count: 7, color: '#f4c0cf', heart: COL.pink, layer: 'near', w: W, h: H, wind: 30, fall: 20, near: 150, far: 9, focus: 0.35 });
      c.restore();
    }

    // 장면 10 끝 — 끄는 음 동안 해가 지고(노을빛) 쪽빛 밤으로(간주1의 밤 장면이 이어받음)
    const dusk = clamp((t - (K.night - 7)) / 3);
    const night = clamp((t - (K.night - 3.5)) / 3.5);
    if (dusk > 0) {
      c.save();
      c.globalCompositeOperation = 'multiply';
      c.globalAlpha = 0.55 * dusk * (1 - night);
      c.fillStyle = '#e8a98e';
      c.fillRect(0, 0, W, H);
      c.globalCompositeOperation = 'source-over';
      c.globalAlpha = night * night * (3 - 2 * night);
      c.fillStyle = NIGHT;
      c.fillRect(0, 0, W, H);
      c.restore();
    }
  }

  /** 향기 선 한 가닥 — from에서 to로 g만큼 뻗음. 잔물결이 끝으로 흘러감 */
  function scentToBleed(c: Ctx, t: number, from: Pt, g: number, alpha: number) {
    const to = FOOT_C;
    const N = 60;
    // 끝은 정점 사이 어디든 멈출 수 있게(소수) — 정점 수로 자르면 느려지는 끝에서 한 칸씩 뚝뚝 자랐다(2026-12-07 사용자)
    const uEnd = Math.max(1 / N, easeOutCubic(g));
    // 송이에서 위로 피어올라 오른쪽으로 크게 휘돌아 번짐 자리로 내려앉는 S자(늘어진 끈처럼 보이지 않게)
    const c1: Pt = [from[0] + 260, from[1] - 150];
    const c2: Pt = [to[0] + 110, to[1] - 230];
    const at = (u: number): Pt => {
      const a = 1 - u;
      const x = a * a * a * from[0] + 3 * a * a * u * c1[0] + 3 * a * u * u * c2[0] + u * u * u * to[0];
      const y = a * a * a * from[1] + 3 * a * a * u * c1[1] + 3 * a * u * u * c2[1] + u * u * u * to[1];
      const wv = Math.sin(u * 14 - t * 2.2) * 10 * Math.sin(Math.PI * u);
      return [x, y + wv];
    };
    const pts: Pt[] = [];
    for (let i = 0; i / N < uEnd; i++) pts.push(at(i / N));
    pts.push(at(uEnd));
    c.save();
    c.globalAlpha = alpha * 0.75;
    c.lineCap = 'round';
    c.lineJoin = 'round';
    for (const [w, col, a] of [[9, COL.pink, 0.45], [3.5, COL.pinkDeep, 0.8], [1.2, '#ffffff', 0.9]] as const) {
      c.globalAlpha = alpha * a;
      c.strokeStyle = col;
      c.lineWidth = w;
      c.beginPath();
      pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
      c.stroke();
    }
    // 선 끝의 빛
    const [hx, hy] = pts[pts.length - 1];
    const grad = c.createRadialGradient(hx, hy, 0, hx, hy, 22);
    grad.addColorStop(0, 'rgba(255,255,255,0.9)');
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    c.globalAlpha = alpha * (g < 1 ? 1 : 0.5);
    c.fillStyle = grad;
    c.fillRect(hx - 22, hy - 22, 44, 44);
    c.restore();
  }

  /** 장면 8 — 꽃잎 하나가 가지에서 떨어져 내려오다가 후렴1 정점(C5)에 그 자리에서 흩날림 */
  function fallingPetal(c: Ctx, t: number, burstAt: Pt) {
    const t0 = K.s[8] ?? 56.4;
    const pk = c1Peaks.find((p) => p.t > t0 + 1);
    const t1 = pk ? pk.t : (K.s[9] ?? 64);
    if (t < t0 || t > t1) return;
    const k = (t - t0) / (t1 - t0);
    const start: Pt = [W * 0.8, H * 0.12];
    const x = lerp(start[0], burstAt[0], k) + Math.sin(t * 1.3) * 46 * Math.sin(Math.PI * k);
    const y = lerp(start[1], burstAt[1], k * k * 0.4 + k * 0.6);
    const flip = Math.cos(t * 2.1);
    c.save();
    c.globalAlpha = clamp((t - t0) / 0.6);
    drawBlurred(c, petalStack('#f4c0cf', COL.pinkDeep, flip < 0), x, y, 46, 0, t * 0.9, Math.max(0.15, Math.abs(flip)), 1);
    c.restore();
  }

  /** 향기 선 — 노래의 음높이가 왼쪽에서 오른쪽으로 흘러가는 선. 굵기는 그때 목소리 세기, 잔물결은 비브라토 */
  function scentRibbon(c: Ctx, t: number, alpha: number, color: string, baseY = 380) {
    const N = 90;
    const LAG = 2.6; // 화면 왼쪽 끝 = 2.6초 전 목소리
    const DT = LAG / N;
    // 점을 화면이 아니라 시간 격자에 고정한다 — 점 하나가 같은 순간의 목소리를 들고 왼쪽으로 흘러간다.
    // (화면 x에 고정하면 프레임마다 다른 순간을 집어 와서, 아래 '끊기' 판정이 켜졌다 꺼지며 조각이 깜빡였다)
    const t0 = Math.floor(t / DT) * DT;
    const xAt = (tt: number) => W + 40 - ((t - tt) / LAG) * (W + 80);
    const top: Pt[] = [];
    const bot: Pt[] = [];
    const mid: Pt[] = [];
    const pitchY: number[] = [];
    const fades: number[] = [];
    for (let i = -1; i <= N + 1; i++) {
      const tt = i < 0 ? t : t0 - i * DT; // 맨 앞(오른쪽 끝)은 지금 이 순간
      const x = xAt(tt);
      const u = clamp((t - tt) / LAG);
      // 숨 쉬는 틈에는 직전 음을 붙잡고 굵기만 0으로 — 선이 아래로 튀지 않고 프레이즈마다 끊긴다
      const m = voice.melody(tt, 0.5);
      const h = m.midi > 0 ? clamp((m.midi - 58) / (voice.top - 58)) : 0.4;
      const lv = voice.levelSmooth(tt, 0.25);
      const vib = voice.vibrato(tt);
      const py = baseY - (h - 0.5) * 300 + vib * 16 * m.fade;
      const y = py + Math.sin(x / 230 + t * 0.6) * 22;
      const w = (2 + 30 * lv) * m.fade * (1 - u * 0.55);
      pitchY.push(py);
      fades.push(m.fade);
      mid.push([x, y]);
      top.push([x, y - w]);
      bot.push([x, y + w]);
    }
    // 음이 크게 뛰는 자리(다음 프레이즈가 다른 높이에서 시작)는 선을 끊는다 — 세로로 꺾인 이음선이 생기지 않게.
    // 판정은 음높이만으로(점마다 시각이 고정이라 같은 자리는 프레임이 바뀌어도 같은 결과)
    for (let i = 1; i < mid.length; i++) {
      if (Math.abs(pitchY[i] - pitchY[i - 1]) > 22) {
        for (const j of [i - 1, i]) {
          fades[j] = 0;
          top[j] = [mid[j][0], mid[j][1]];
          bot[j] = [mid[j][0], mid[j][1]];
        }
      }
    }
    c.save();
    c.globalAlpha = alpha * 0.5;
    c.fillStyle = color;
    c.beginPath();
    top.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
    for (let i = bot.length - 1; i >= 0; i--) c.lineTo(bot[i][0], bot[i][1]);
    c.closePath();
    c.fill();
    // 가운데 밝은 실 — 소리가 있는 곳만
    c.globalAlpha = alpha * 0.9;
    c.strokeStyle = '#ffffff';
    c.lineWidth = 1.6;
    c.lineCap = 'round';
    c.beginPath();
    let pen = false;
    mid.forEach(([x, y], i) => {
      if (fades[i] > 0.15) {
        if (pen) c.lineTo(x, y);
        else c.moveTo(x, y);
        pen = true;
      } else pen = false;
    });
    c.stroke();
    // 지금 목소리 자리(오른쪽 끝)에 맺힌 빛
    const [hx, hy] = mid[0];
    const lv = voice.level(t);
    const rad = 6 + 26 * lv;
    const grad = c.createRadialGradient(hx - 40, hy, 0, hx - 40, hy, rad * 2);
    grad.addColorStop(0, 'rgba(255,255,255,0.9)');
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    c.globalAlpha = alpha * clamp(lv * 2);
    c.fillStyle = grad;
    c.beginPath();
    c.arc(hx - 40, hy, rad * 2, 0, TAU);
    c.fill();
    c.restore();
  }

  /** 연분홍 봄 하늘 + 흐린 먼 매화 숲(후렴2) — camX만큼 옆으로 흐름(시차) */
  function springSky(c: Ctx, camX: number, forest = 0.5, top = '#f9eef0', bottom = COL.pinkPale) {
    const sky = c.createLinearGradient(0, 0, 0, H);
    sky.addColorStop(0, top);
    sky.addColorStop(1, bottom);
    c.fillStyle = sky;
    c.fillRect(0, 0, W, H);
    if (forest <= 0) return;
    c.save();
    c.globalAlpha = forest;
    for (let i = 0; i < 5; i++) {
      const x = i * 380 - ((((camX * 0.25) % 380) + 380) % 380);
      drawBlurred(c, farTrees!, x + 120, 300 + (i % 2) * 60, 520, 3.4);
    }
    c.restore();
  }

  /**
   * 후렴2의 가지 — 장면 16에서 자라기 시작해 장면 17(족자) 뒤에서도 계속 자란다(장면 18 직전까지 약 절반).
   * (처음엔 장면 16의 네 마디만 쓰고 족자 장면은 다른 하늘이라, 길게 그린 가지의 절반도 못 보여 주고 넘어갔다 — 2026-12-07 사용자)
   * peak false면 C6 꽃잎 터짐을 뺀다(족자 장면은 족자 밖으로 쏟아지는 자기 터짐이 있다)
   */
  function chorus2(c: Ctx, t: number, o: { peak?: boolean } = {}) {
    // 연분홍 봄 하늘
    const sky = c.createLinearGradient(0, 0, 0, H);
    sky.addColorStop(0, '#f9eef0');
    sky.addColorStop(1, COL.pinkPale);
    c.fillStyle = sky;
    c.fillRect(0, 0, W, H);
    const nb = (t - K.drums) / BAR;
    const bars = 8;
    const fi = Math.floor(clamp(nb, 0, bars));
    const fr = clamp(nb - fi);
    const g = grow2(t);
    // 카메라: 가지 끝을 고르게 따라감(앞뒤 1.5초 평균) — 먼 숲은 느리게(시차)
    const [camX, camY] = cam2(t);
    c.save();
    c.globalAlpha = 0.5;
    for (let i = 0; i < 5; i++) {
      const x = i * 380 - ((camX * 0.25) % 380);
      drawBlurred(c, farTrees!, x + 120, 300 + (i % 2) * 60, 520, 3.4);
    }
    c.restore();
    depthPetals(c, t, { seed: 6, count: 30, color: '#f7cbd8', heart: COL.pink, layer: 'far', w: W, h: H, wind: 34, fall: 22, near: 100, far: 10, focus: 0.35 });
    c.save();
    c.translate(-camX, -camY);
    const ls = voice.levelSmooth(t, 0.5);
    drawPlum(c, T3, g, clamp(g * 1.02 - 0.06), { ink: COL.ink, flowers: PINK_PLUM, breathe: (_b, i) => 0.9 + 0.22 * ls * (0.7 + 0.3 * hash(i)) });
    // 먹이 지나간 자리마다 매화가 핀다 — 반딧불(빛 가지)이 있던 그 줄기 위. 맨 먹 막대로만 길게 가지 않게(2026-12-07 사용자)
    for (const s of C2_SPOTS) {
      const open = clamp((g - s.order) / 0.06);
      if (open <= 0) continue;
      const sx = s.x - camX;
      if (sx < -60 || sx > W + 60) continue;
      flower(c, s.white ? WHITE_PLUM : PINK_PLUM, s.x, s.y, s.size * (0.9 + 0.2 * ls) * easeOutCubic(clamp(open * 2)), 0.15 + 0.85 * open, s.rot, 0.2);
    }
    const tip = growTip(T3, g);
    c.restore();
    // 마디 첫 박에 가지 끝에서 꽃잎 몇 장
    if (nb >= 0 && nb < bars) {
      const age = fr * BAR;
      petalBurst(c, age, { seed: fi + 40, x: tip[0] - camX, y: tip[1] - camY, count: 14, color: '#f7cbd8', heart: COL.pinkDeep, power: 260, size: 18 });
    }
    const pk = voice.peakAt(t);
    if (o.peak !== false && pk && pk.peak.t > 126 && pk.peak.t < 160 && pk.age < 4.5) {
      petalBurst(c, pk.age, { seed: 777, x: W * 0.55, y: H * 0.45, count: 110, color: '#f7cbd8', heart: COL.pinkDeep, power: 760, size: 26 });
    }
    depthPetals(c, t, { seed: 7, count: 8, color: '#f7cbd8', heart: COL.pink, layer: 'near', w: W, h: H, wind: 40, fall: 24, near: 170, far: 10, focus: 0.35 });
  }

  /**
   * 1절의 그 한 그루를 같은 구도(장면 5의 한 그루 전체)로 — 후렴3 끝(장면 27)과 꼬리(장면 31)에서 끝까지 만개한 모습.
   * bloom 0~1(꽃이 피는 차례만큼), breathe 목소리만큼 꽃이 숨 쉼. 카메라 좌표계 안에서 그리고 돌려준다
   */
  function firstTreeFull(c: Ctx, t: number, bloom: number, zoom = 1, breathe = 0) {
    const [cx, cy, z] = cam1(K.bleed - 0.3);
    paper(c);
    c.save();
    c.translate(W / 2, H / 2);
    c.scale(z * zoom, z * zoom);
    c.translate(-cx, -cy);
    grain(c, 0.55);
    dropBleed!.draw(c, 0, 0, W, H, 22, { color: COL.ink, core: 0.5, edge: 0.45, edgeWidth: 3 });
    const ls = voice.levelSmooth(t, 0.5);
    drawPlum(c, T1, 1, bloom, { ink: COL.ink, flowers: PINK_PLUM, budFlowers: WHITE_PLUM, bloomSoft: 0.1, breathe: (_b, i) => 1 + breathe * (0.22 * ls * (0.7 + 0.3 * hash(i)) - 0.08) });
    // 끝까지 만개 — 1절에는 없던 꽃이 잔가지를 따라 촘촘히(밑동에서 끝으로 차례로 핌)
    FULL.forEach((f, i) => {
      const open = clamp((bloom - f.order * 0.85) / 0.15);
      if (open <= 0) return;
      flower(c, f.white ? WHITE_PLUM : PINK_PLUM, f.x, f.y, f.size * (0.45 + 0.55 * open) * (1 + breathe * 0.18 * ls * hash(i)), open, f.rot, 0.15);
    });
    flower(c, PINK_PLUM, SNOW[0], SNOW[1] - 2, 32, 1, 0.4, 0.15);
    // 가지 끝(화면 좌표) — 향기 선이 여기서 하늘로
    const m = c.getTransform();
    const s = c.canvas.width / W;
    const tipAt: Pt = [(m.a * SNOW[0] + m.c * SNOW[1] + m.e) / s, (m.b * SNOW[0] + m.d * SNOW[1] + m.f) / s];
    c.restore();
    return tipAt;
  }

  function poster(c: Ctx) {
    paper(c);
    grain(c);
    c.save();
    c.fillStyle = COL.ink;
    c.textAlign = 'center';
    setFont(c, 150, fonts.brush, 400);
    c.fillText('滿開花', W / 2, 370);
    setFont(c, 22, fonts.lyric, 700);
    c.globalAlpha = 0.75;
    c.fillText(clip.sungDateLabel ? `만개화 · 안예은 · 아야 AyaUke cover · ${clip.sungDateLabel}` : '만개화 · 안예은 · 아야 AyaUke cover', W / 2, 450);
    setFont(c, 18, fonts.ui, 600);
    c.globalAlpha = 0.6;
    c.fillText('▶  아래 플레이어에서 재생하면 시작됩니다', W / 2, 640);
    c.restore();
  }

  return { ensure, setKeys, keys: () => K, spring, chorus2, springSky, firstTreeFull, poster, paper, grain, voice, footage, layer, footageReady, T3, cam2, grow2, piecewise };
}

export type Sheets = ReturnType<typeof createSheets>;
