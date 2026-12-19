// Santa Tell Me 장면들이 함께 쓰는 타입·색·도구.
// 그림체(PLAN.md): 옛 크리스마스 카드 인쇄 — 크림색 종이, 망점, 잉크 두 색의 판화. 한 컷 = 바탕 하나 + 잉크 하나(+ 아야의 라벤더).
// 렌더러는 시각만으로 그림을 정한다(무작위·실제 시계 없음 — 되감기·영상 내보내기와 같은 그림).
import type { MvFootageRegion, MvLyricLine } from '../../types';
import { TAU, clamp, hash } from '../../engine';
import type { beatGrid } from '../../engine';
import { cropRect } from '../kawaikute/kit';
import type { SceneDef } from './timeline';

export type Ctx = CanvasRenderingContext2D;
export type Pt = [number, number];
/**
 * 그리는 판의 크기(세계 좌표). 본편은 1280×720, 쇼츠(세로 9:16)는 720×1280 — 렌더러가 캔버스 비율을 보고 setFrame으로 바꾼다.
 * 장면들은 W·H를 import해 쓰므로(ES 모듈 live binding) 바탕·종이결·망점·눈은 저절로 세로 판을 채우고,
 * 자리를 박아 둔 그림은 장면마다 portrait()로 갈라 세로 구도를 따로 짠다.
 */
export let W = 1280;
export let H = 720;
export function setFrame(portrait: boolean) {
  W = portrait ? 720 : 1280;
  H = portrait ? 1280 : 720;
}
/** 세로(쇼츠) 판인가 */
export const portrait = () => H > W;

/**
 * 자막 자리(영어 줄 기준선 · 한국어 줄). 쇼츠는 아래 설명 글·오른쪽 버튼에 덮이지 않게 화면 70% 높이쯤
 * (크리스마스 쇼츠와 같은 자리: 1080×1920에서 영어 ~1340px) — 영어는 두 줄까지 접는다.
 */
export const CAP = () => (portrait() ? { en: 893, ko: 952, maxW: 560 } : { en: H - 74, ko: H - 38, maxW: 1120 });

const layers = new Map<string, HTMLCanvasElement>();
/** 판 크기 그림을 한 번 그려 두고 찍는다(종이결·망점) — 판 크기·배율이 다르면 따로 */
export function cached(c: Ctx, key: string, draw: (g: Ctx) => void) {
  const s = Math.max(0.5, Math.min(2, c.canvas.width / W));
  const full = `${key}@${W}x${H}@${s.toFixed(2)}`;
  let cv = layers.get(full);
  if (!cv) {
    cv = document.createElement('canvas');
    cv.width = Math.round(W * s);
    cv.height = Math.round(H * s);
    const g = cv.getContext('2d')!;
    g.setTransform(s, 0, 0, s, 0, 0);
    draw(g);
    layers.set(full, cv);
  }
  c.drawImage(cv, 0, 0, W, H);
}

export {
  back,
  cropRect,
  dots,
  easeIn,
  easeInOut,
  easeOut,
  heartPath,
  kick,
  shake,
  span01,
  zoomAt,
} from '../kawaikute/kit';

export interface Fonts {
  /** 큰 글자 — Shrikhand(레트로 굵은 기울임) */
  display: string;
  /** 손글씨 — Yellowtail */
  script: string;
  /** 영어 자막 — Fraunces */
  cap: string;
  /** 한국어 — Gowun Batang */
  ko: string;
  /** 썸네일 채널 꼬리표 — Dela Gothic One(MV 화면엔 안 쓴다) */
  tag?: string;
}

/** 옛 카드 인쇄 색 — 구간마다 바탕 하나 + 잉크 하나(PLAN.md '구간별 색 규칙') */
export const COL = {
  night: '#1f2a4a',
  nightDeep: '#151c33',
  cream: '#f4ead6',
  creamDeep: '#e6d6b4',
  cherry: '#c8323c',
  cherryDeep: '#982530',
  dawn: '#a7b7c6',
  dawnDeep: '#71879b',
  mint: '#a3d6c4',
  mintDeep: '#5c9e89',
  ink: '#1f2a44',
  ember: '#f08a3c',
  gold: '#d8a948',
  lav: '#b9a3e8',
  black: '#101119',
  /** 불 켜진 창 */
  lamp: '#f7dc9a',
  /** 따뜻한 빛 번짐(스크린으로 더한다) */
  amber: '#ffb45e',
} as const;

/** 장면 바탕 — 자막 색 */
export type Tone = 'night' | 'cream' | 'cherry' | 'dawn' | 'mint' | 'dark' | 'black';
export const TONE: Record<Tone, { bg: string; ink: string; text: string; halo: string }> = {
  night: { bg: COL.night, ink: COL.cream, text: COL.cream, halo: 'rgba(21,28,51,0.75)' },
  cream: { bg: COL.cream, ink: COL.ink, text: COL.ink, halo: 'rgba(244,234,214,0.85)' },
  cherry: { bg: COL.cherry, ink: COL.cream, text: COL.cream, halo: 'rgba(152,37,48,0.7)' },
  dawn: { bg: COL.dawn, ink: COL.ink, text: COL.ink, halo: 'rgba(167,183,198,0.8)' },
  mint: { bg: COL.mint, ink: COL.ink, text: COL.ink, halo: 'rgba(163,214,196,0.8)' },
  dark: { bg: COL.nightDeep, ink: COL.ember, text: COL.cream, halo: 'rgba(16,17,25,0.75)' },
  black: { bg: COL.black, ink: COL.cream, text: COL.cream, halo: 'rgba(16,17,25,0.8)' },
};

/** 이 방송(2026.11.07)의 아바타 자리 — 왼쪽 꽃 테두리 채팅창(~0.35)을 피한다 */
export const DEFAULT_FOOTAGE: MvFootageRegion = { x: 0.38, w: 0.57, faceX: 0.61, faceY: 0.55 };

export interface SceneSpan {
  id: string;
  index: number;
  start: number;
  end: number;
  def: SceneDef;
}

export interface SceneFrame {
  t: number;
  /** 장면 안 진행 0→1 */
  k: number;
  /** 장면 시작 후 초 */
  age: number;
  /** 장면 길이(초) */
  dur: number;
  span: SceneSpan;
  video: HTMLVideoElement | null;
}

export type SceneFn = (c: Ctx, f: SceneFrame) => void;
type Beat = ReturnType<typeof beatGrid>;

export interface Kit {
  fonts: Fonts;
  /** 부른 날짜(엔딩 제목) */
  dateLabel: string | null;
  lines(): MvLyricLine[];
  beat(): Beat;
  /** 마디 번호 → 시각(박 보정 포함) */
  bar(n: number): number;
  /** 가사 줄(1부터)의 덩어리 시각 */
  chunk(line: number, i?: number): number;
  /** 가사 줄(1부터)의 끝 */
  lineEnd(line: number): number;
  /** 쇼츠(세로) 판의 한국어 줄 — 장면이 영어 가사를 직접 그릴 때 */
  koTall(c: Ctx, text: string, tone: Tone, alpha?: number): void;
  /** 이 프레임의 실제 바탕(컷 안에서 판 색이 바뀌는 장면) — 쇼츠 제목 글자색이 따른다 */
  setTone(tone: Tone): void;
  /** 컷(1부터) 시작 시각 */
  start(n: number): number;
  /** 원본 방송 화면의 아바타 부분을 (x,y,w,h)에 꽉 채워(얼굴이 가운데) — 영상이 없으면 대신 칠하고 false */
  footage(c: Ctx, video: HTMLVideoElement | null, x: number, y: number, w: number, h: number, zoom?: number): boolean;
}

// ── 박 ─────────────────────────────────────────

/**
 * 박을 타는 고른 진행 — 멈추지 않는 속도에 박마다 조금 빨라지는 정도(검수 목록: '확 뻗고 거의 멈춤' 금지).
 * nb = 박 위치(소수). 돌려주는 값은 nb와 같은 단위.
 */
export const beatFlow = (nb: number, amount = 0.6) => nb + (amount / TAU) * Math.sin(TAU * nb);

// ── 종이·인쇄 ───────────────────────────────────

/** 종이결 — 잔 점 + 성긴 섬유(인쇄 종이). 화면 크기 그림을 한 번 그려 늘려 찍는다 */
export function grain(c: Ctx, color: string, alpha = 0.08, seed = 1) {
  cached(c, `santa:grain:${color}:${alpha}:${seed}`, (g) => {
    g.globalAlpha = alpha;
    g.fillStyle = color;
    for (let i = 0; i < 1800; i++) {
      const x = hash(i * 31 + seed * 7919) * W;
      const y = hash(i * 77 + seed * 104729) * H;
      const s = 0.8 + hash(i * 13 + seed) * 1.4;
      g.fillRect(x, y, s, s);
    }
    g.globalAlpha = alpha * 0.6;
    g.strokeStyle = color;
    g.lineWidth = 0.8;
    g.beginPath();
    for (let i = 0; i < 120; i++) {
      const x = hash(i * 17 + seed * 3) * W;
      const y = hash(i * 29 + seed * 5) * H;
      const a = hash(i * 41 + seed) * TAU;
      const l = 4 + hash(i * 7 + seed) * 10;
      g.moveTo(x, y);
      g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l);
    }
    g.stroke();
  });
}

/** 바탕 한 장: 색 + 종이결 */
export function paper(c: Ctx, bg: string, grainColor: string = COL.ink, alpha = 0.08) {
  c.fillStyle = bg;
  c.fillRect(0, 0, W, H);
  grain(c, grainColor, alpha);
}

/** 가장자리가 짙어지는 망점(카드 인쇄의 바랜 가장자리) — key가 같으면 한 번만 그린다 */
export function edgeDots(c: Ctx, key: string, color: string, step = 12, amount = 0.5) {
  cached(c, `santa:edge:${key}:${color}:${step}:${amount}`, (g) => {
    g.fillStyle = color;
    g.beginPath();
    for (let y = -step; y < H + step; y += step) {
      const row = Math.round(y / step);
      for (let x = -step + (row % 2 ? step / 2 : 0); x < W + step; x += step) {
        const dx = (x - W / 2) / (W / 2);
        const dy = (y - H / 2) / (H / 2);
        const e = clamp((Math.hypot(dx * 0.9, dy) - 0.62) / 0.6);
        const r = (step / 2) * amount * e;
        if (r < 0.4) continue;
        g.moveTo(x + r, y);
        g.arc(x, y, r, 0, TAU);
      }
    }
    g.fill();
  });
}

/**
 * 판화 빗금 — clip 안을 평행선으로 채운다(그라데이션 대신 명암). density 0~1(선 굵기 비율), angle 라디안.
 * 선 수가 적어 매 프레임 그려도 가볍다.
 */
export function hatch(c: Ctx, clip: () => void, box: [number, number, number, number], color: string, gap = 7, density = 0.35, angle = -0.6) {
  const [x, y, w, h] = box;
  c.save();
  c.beginPath();
  clip();
  c.clip();
  c.strokeStyle = color;
  c.lineWidth = gap * density;
  c.lineCap = 'butt';
  const cx = x + w / 2;
  const cy = y + h / 2;
  const R = Math.hypot(w, h) / 2 + gap;
  const ca = Math.cos(angle);
  const sa = Math.sin(angle);
  c.beginPath();
  for (let d = -R; d <= R; d += gap) {
    c.moveTo(cx + ca * -R - sa * d, cy + sa * -R + ca * d);
    c.lineTo(cx + ca * R - sa * d, cy + sa * R + ca * d);
  }
  c.stroke();
  c.restore();
}

/** 판 어긋남 — 같은 모양을 잉크로 비켜 한 번, 색으로 제자리에 한 번 */
export function misprint(c: Ctx, draw: (fill: string) => void, color: string, ink: string, off: Pt = [3, 2]) {
  c.save();
  c.translate(off[0], off[1]);
  draw(ink);
  c.restore();
  draw(color);
}

// ── 눈 ─────────────────────────────────────────

/**
 * 내리는 눈(결정적) — 화면 전체에 n송이. speed px/초, size px. 바람 drift.
 * 멀리 있는 것(작은 것)은 느리고 옅다. 한 path로 한 번에 칠한다.
 */
export function snow(c: Ctx, t: number, o: { n?: number; color?: string; speed?: number; size?: number; drift?: number; seed?: number; alpha?: number } = {}) {
  const n = o.n ?? 90;
  const speed = o.speed ?? 38;
  const size = o.size ?? 3.2;
  const seed = o.seed ?? 3;
  c.save();
  c.fillStyle = o.color ?? COL.cream;
  for (const near of [false, true]) {
    c.globalAlpha = (o.alpha ?? 1) * (near ? 0.95 : 0.5);
    c.beginPath();
    for (let i = 0; i < n; i++) {
      const z = 0.45 + 0.55 * hash(i * 7 + seed);
      if (z > 0.72 !== near) continue;
      const v = speed * z;
      const y0 = hash(i * 13 + seed) * (H + 40);
      const y = ((y0 + t * v) % (H + 40)) - 20;
      const x0 = hash(i * 29 + seed) * (W + 80) - 40;
      const x = x0 + Math.sin(t * 0.9 * z + i) * 14 * z + (o.drift ?? 0) * t * z;
      const xx = ((x % (W + 80)) + W + 80) % (W + 80) - 40;
      const r = size * z;
      c.moveTo(xx + r, y);
      c.arc(xx, y, r, 0, TAU);
    }
    c.fill();
  }
  c.restore();
}

// ── 원본 화면 ───────────────────────────────────

/**
 * 원본 화면을 두 색 인쇄처럼 — 회색조로 대비를 올린 뒤 잉크색을 곱한다(어두운 곳은 잉크, 밝은 곳은 종이색).
 * 판 어긋남으로 한 번 더 옅게 비켜 찍는다. 영상이 cross-origin이어도 된다(픽셀을 읽지 않는다).
 */
export function duotone(c: Ctx, K: Kit, video: HTMLVideoElement | null, x: number, y: number, w: number, h: number, tint: string, zoom = 1) {
  c.save();
  c.beginPath();
  c.rect(x, y, w, h);
  c.clip();
  c.filter = 'grayscale(1) contrast(1.35) brightness(1.1)';
  const ok = K.footage(c, video, x, y, w, h, zoom);
  c.filter = 'none';
  c.globalCompositeOperation = 'multiply';
  c.fillStyle = tint;
  c.fillRect(x, y, w, h);
  c.globalCompositeOperation = 'source-over';
  c.restore();
  return ok;
}

/** 원본 영역(얼굴 가운데)을 그대로 쓰기 위한 자르기 — kawaikute cropRect를 다시 내보낸다 */
export const footageCrop = cropRect;

// ── 글자 ───────────────────────────────────────

/** 글자를 가운데 맞춰 — 판 어긋남(잉크 그림자) 포함 */
export function printText(c: Ctx, text: string, x: number, y: number, font: string, size: number, color: string, ink?: string, off = 0.045) {
  c.save();
  c.font = `${size}px ${font}`;
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  if (ink) {
    c.fillStyle = ink;
    c.fillText(text, x + size * off, y + size * off * 0.7);
  }
  c.fillStyle = color;
  c.fillText(text, x, y);
  c.restore();
}
