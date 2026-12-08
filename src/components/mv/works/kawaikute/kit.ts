// 귀여워서 미안해 장면들이 함께 쓰는 타입·색·도구.
// 그림체(PLAN.md): 리소그래프 두 색 인쇄(망점·판 어긋남·종이결) + 납작한 스티커·UI. 한 컷 = 바탕 하나 + 강조 하나.
// 렌더러는 시각만으로 그림을 정한다(무작위·실제 시계 없음 — 되감기·영상 내보내기와 같은 그림).
import type { MvFootageRegion, MvLyricLine } from '../../types';
import { TAU, clamp, hash, setFont } from '../../engine';
import type { beatGrid } from '../../engine';
import { type HeartDraw, type HeartStyle, drawHeart3d } from './heart3d';
import type { Cues, SceneSpan } from './timeline';

export type Ctx = CanvasRenderingContext2D;
export const W = 1280;
export const H = 720;

export interface Fonts {
  /** 큰 글자 — Mochiy Pop One */
  pop: string;
  /** UI·리플라이 — DotGothic16 */
  dot: string;
  /** 손글씨 — Yusei Magic */
  hand: string;
  /** 한국어 — Gowun Dodum */
  ko: string;
  /** 썸네일 채널 꼬리표 — Dela Gothic One(MV 화면엔 안 쓴다) */
  display?: string;
}

/** A안 핑크·블랙 */
export const COL = {
  paper: '#fbf6f3',
  cream: '#fff4f8',
  pink: '#ff6fa5',
  hot: '#ff4f93',
  soft: '#ffd3e3',
  ink: '#1d1a1f',
  gray: '#a59ca8',
  grayDeep: '#7d7482',
  grayPale: '#d9d3dc',
  lav: '#b9a3d8',
  white: '#ffffff',
  note: '#eceae6',
  noteLine: '#c9d3e2',
  noteMargin: '#e6b8c0',
  pencil: '#77746f',
  grass: '#9be07a',
  grassDeep: '#5fb85a',
  yellow: '#f2c94c',
} as const;

/** 이 방송(2026.03.12)의 아바타 자리 — 왼쪽 채팅(~0.33), 오른쪽 후원 알림(0.80~) */
export const DEFAULT_FOOTAGE: MvFootageRegion = { x: 0.33, w: 0.47, faceX: 0.51, faceY: 0.42 };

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
  cues(): Cues;
  beat(): Beat;
  /** 박 위상(마디 첫 박 시각의 기준) — 박 보정 포함 */
  phase(): number;
  /** 마디 번호 → 시각 */
  bar(n: number): number;
  /** 가사 줄(1부터)의 덩어리 시각 */
  chunk(line: number, i?: number): number;
  /** 컷 시작 시각 */
  start(id: string): number;
  /** 「ご・め・ん」 세 박(그 줄) */
  gomen(line: number): [number, number, number];
  /** 원본 방송 화면의 아바타 부분을 (x,y,w,h)에 꽉 채워(얼굴이 가운데) — 영상이 없으면 대신 칠하고 false */
  footage(c: Ctx, video: HTMLVideoElement | null, x: number, y: number, w: number, h: number, zoom?: number): boolean;
}

export const BEAT = 0.375;

// ── 이징 ────────────────────────────────────────
export const easeOut = (x: number) => 1 - (1 - clamp(x)) ** 3;
export const easeIn = (x: number) => clamp(x) ** 3;
export const easeInOut = (x: number) => {
  const k = clamp(x);
  return k < 0.5 ? 4 * k * k * k : 1 - (-2 * k + 2) ** 3 / 2;
};
/** 살짝 지나쳤다 돌아옴(0→1) */
export const back = (x: number) => {
  const k = clamp(x);
  return 1 + 2.4 * (k - 1) ** 3 + 1.4 * (k - 1) ** 2;
};
/** 튀어 오르며 커짐 — 0에서 시작해 1.15쯤 지나쳤다 1로 */
export const popIn = (x: number) => (x <= 0 ? 0 : back(x / 0.9));
/** 바닥에 떨어져 통통(0→1) */
export function bounce(x: number) {
  const k = clamp(x);
  const n = 7.5625;
  const d = 2.75;
  if (k < 1 / d) return n * k * k;
  if (k < 2 / d) return n * (k - 1.5 / d) ** 2 + 0.75;
  if (k < 2.5 / d) return n * (k - 2.25 / d) ** 2 + 0.9375;
  return n * (k - 2.625 / d) ** 2 + 0.984375;
}
/** a~b 사이 진행 0→1 */
export const span01 = (t: number, a: number, b: number) => clamp((t - a) / (b - a));

/** 박 직후 톡 — 0.12초 동안 1→0 */
export const kick = (dt: number, len = 0.16) => (dt < 0 ? 0 : Math.exp(-dt / len));

// ── 기본 도형 ──────────────────────────────────

/** (x, y) 가운데, s = 폭의 절반 */
export function heartPath(c: Ctx, x: number, y: number, s: number) {
  c.moveTo(x, y + s * 0.95);
  c.bezierCurveTo(x - s * 1.25, y + s * 0.15, x - s * 1.05, y - s * 0.95, x - s * 0.5, y - s * 0.9);
  c.bezierCurveTo(x - s * 0.15, y - s * 0.88, x, y - s * 0.6, x, y - s * 0.45);
  c.bezierCurveTo(x, y - s * 0.6, x + s * 0.15, y - s * 0.88, x + s * 0.5, y - s * 0.9);
  c.bezierCurveTo(x + s * 1.05, y - s * 0.95, x + s * 1.25, y + s * 0.15, x, y + s * 0.95);
  c.closePath();
}

export function heart(c: Ctx, x: number, y: number, s: number, fill: string, rot = 0, line?: string, lw = 0) {
  c.save();
  c.translate(x, y);
  if (rot) c.rotate(rot);
  c.beginPath();
  heartPath(c, 0, 0, s);
  c.fillStyle = fill;
  c.fill();
  if (line && lw) {
    c.strokeStyle = line;
    c.lineWidth = lw;
    c.lineJoin = 'round';
    c.stroke();
  }
  c.restore();
}

/** 네 갈래 반짝이(오목한 별 — 방사선이 아니다) */
export function sparkle(c: Ctx, x: number, y: number, r: number, fill: string) {
  if (r <= 0.3) return;
  c.beginPath();
  c.moveTo(x, y - r);
  c.quadraticCurveTo(x, y, x + r, y);
  c.quadraticCurveTo(x, y, x, y + r);
  c.quadraticCurveTo(x, y, x - r, y);
  c.quadraticCurveTo(x, y, x, y - r);
  c.fillStyle = fill;
  c.fill();
}

/** 다섯 꼭짓점 별(통통한) */
export function star(c: Ctx, x: number, y: number, r: number, fill: string, rot = 0) {
  c.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = rot - Math.PI / 2 + (i * Math.PI) / 5;
    const rr = i % 2 ? r * 0.5 : r;
    c.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
  }
  c.closePath();
  c.fillStyle = fill;
  c.lineJoin = 'round';
  c.fill();
}

/** 리본(나비 매듭) */
export function bow(c: Ctx, x: number, y: number, s: number, fill: string, rot = 0) {
  c.save();
  c.translate(x, y);
  c.rotate(rot);
  c.fillStyle = fill;
  c.beginPath();
  c.moveTo(0, 0);
  c.bezierCurveTo(-s * 0.4, -s * 0.7, -s * 1.1, -s * 0.5, -s, 0);
  c.bezierCurveTo(-s * 1.1, s * 0.5, -s * 0.4, s * 0.7, 0, 0);
  c.moveTo(0, 0);
  c.bezierCurveTo(s * 0.4, -s * 0.7, s * 1.1, -s * 0.5, s, 0);
  c.bezierCurveTo(s * 1.1, s * 0.5, s * 0.4, s * 0.7, 0, 0);
  c.fill();
  c.beginPath();
  c.moveTo(-s * 0.1, s * 0.1);
  c.lineTo(-s * 0.45, s * 0.95);
  c.lineTo(-s * 0.2, s * 0.85);
  c.lineTo(0, s * 0.12);
  c.lineTo(s * 0.2, s * 0.85);
  c.lineTo(s * 0.45, s * 0.95);
  c.lineTo(s * 0.1, s * 0.1);
  c.fill();
  c.beginPath();
  c.arc(0, 0, s * 0.2, 0, TAU);
  c.fill();
  c.restore();
}

/** 베레모 */
export function beret(c: Ctx, x: number, y: number, s: number, fill: string, rot = 0) {
  c.save();
  c.translate(x, y);
  c.rotate(rot);
  c.fillStyle = fill;
  c.beginPath();
  c.ellipse(0, 0, s, s * 0.42, 0, 0, TAU);
  c.fill();
  c.beginPath();
  c.moveTo(-s * 0.05, -s * 0.38);
  c.lineTo(s * 0.02, -s * 0.6);
  c.lineTo(s * 0.12, -s * 0.36);
  c.fill();
  c.restore();
}

/** 통굽 부츠 한 짝(옆모습, 앞코가 오른쪽) */
export function boot(c: Ctx, x: number, y: number, s: number, fill: string, sole: string) {
  c.fillStyle = fill;
  c.beginPath();
  c.roundRect(x - s * 0.3, y - s * 1.1, s * 0.55, s * 0.95, s * 0.12);
  c.roundRect(x - s * 0.32, y - s * 0.4, s * 0.95, s * 0.42, s * 0.18);
  c.fill();
  c.fillStyle = sole;
  c.beginPath();
  c.roundRect(x - s * 0.36, y - s * 0.02, s * 1.02, s * 0.3, s * 0.08);
  c.fill();
}

/** 양산(펼친 것) — (x, y)가 손잡이 끝, 기울기 rot */
export function parasol(c: Ctx, x: number, y: number, s: number, fill: string, ink: string, rot = 0) {
  c.save();
  c.translate(x, y);
  c.rotate(rot);
  c.strokeStyle = ink;
  c.lineWidth = s * 0.04;
  c.lineCap = 'round';
  c.beginPath();
  c.moveTo(0, 0);
  c.lineTo(0, -s * 1.05);
  c.stroke();
  c.beginPath();
  c.arc(-s * 0.08, 0, s * 0.08, 0, Math.PI);
  c.stroke();
  c.fillStyle = fill;
  c.beginPath();
  c.moveTo(-s * 0.75, -s * 0.85);
  c.quadraticCurveTo(0, -s * 1.5, s * 0.75, -s * 0.85);
  for (let i = 3; i >= 0; i--) {
    const x0 = -s * 0.75 + (i + 1) * s * 0.375;
    c.quadraticCurveTo(x0 - s * 0.19, -s * 0.95, x0 - s * 0.375, -s * 0.85);
  }
  c.closePath();
  c.fill();
  c.strokeStyle = ink;
  c.lineWidth = s * 0.03;
  c.stroke();
  c.restore();
}

// ── 인쇄 질감(한 번 그려 두고 늘려 찍는다) ─────────────────

const layers = new Map<string, HTMLCanvasElement>();
/** 화면 크기 그림 한 장을 key로 한 번만 그려 둔다 — draw는 1280×720 좌표로 그린다 */
export function cached(c: Ctx, key: string, draw: (g: Ctx) => void) {
  const s = Math.max(0.5, Math.min(2, c.canvas.width / W));
  const full = `${key}@${s.toFixed(2)}`;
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

/** 망점 — 기울인 격자 점, 세기는 위치 함수(0~1). key가 같으면 한 번만 그린다 */
export function dots(c: Ctx, key: string, step: number, color: string, k: (x: number, y: number) => number) {
  cached(c, `dots:${key}:${step}:${color}`, (g) => {
    g.fillStyle = color;
    g.beginPath();
    for (let y = -step; y < H + step; y += step) {
      const row = Math.round(y / step);
      for (let x = -step + (row % 2 ? step / 2 : 0); x < W + step; x += step) {
        const r = (step / 2) * clamp(k(x, y));
        if (r < 0.4) continue;
        g.moveTo(x + r, y);
        g.arc(x, y, r, 0, TAU);
      }
    }
    g.fill();
  });
}

/** 종이결 — 잔 점 */
export function grain(c: Ctx, color: string, alpha: number, seed = 1) {
  cached(c, `grain:${color}:${alpha}:${seed}`, (g) => {
    g.globalAlpha = alpha;
    g.fillStyle = color;
    for (let i = 0; i < 1400; i++) {
      const x = hash(i * 31 + seed * 7919) * W;
      const y = hash(i * 77 + seed * 104729) * H;
      g.fillRect(x, y, 1.6, 1.6);
    }
  });
}

/** 바탕 한 장: 색 + 망점 + 종이결 */
export function paper(c: Ctx, bg: string, dot?: { key: string; color: string; step?: number; k: (x: number, y: number) => number }, grainColor: string = COL.ink) {
  c.fillStyle = bg;
  c.fillRect(0, 0, W, H);
  if (dot) dots(c, dot.key, dot.step ?? 16, dot.color, dot.k);
  grain(c, grainColor, 0.07);
}

/** 줄 공책 바탕 */
export function notebook(c: Ctx) {
  cached(c, 'notebook', (g) => {
    g.fillStyle = COL.note;
    g.fillRect(0, 0, W, H);
    g.strokeStyle = COL.noteLine;
    g.lineWidth = 1.5;
    g.beginPath();
    for (let y = 64; y < H; y += 44) {
      g.moveTo(0, y);
      g.lineTo(W, y);
    }
    g.stroke();
    g.strokeStyle = COL.noteMargin;
    g.beginPath();
    g.moveTo(110, 0);
    g.lineTo(110, H);
    g.stroke();
    g.fillStyle = '#d6d2cc';
    for (let i = 0; i < 9; i++) {
      g.beginPath();
      g.arc(52, 60 + i * 76, 9, 0, TAU);
      g.fill();
    }
  });
  grain(c, '#5b5852', 0.08, 4);
}

/** 판 어긋남 글자 — 같은 글자를 두 색으로 조금 비켜 찍는다 */
export function misText(c: Ctx, text: string, x: number, y: number, size: number, font: string, a: string, b: string, off = 6) {
  setFont(c, size, font);
  c.fillStyle = b;
  c.fillText(text, x + off, y + off * 0.6);
  c.fillStyle = a;
  c.fillText(text, x, y);
}

/** 흰 테를 두른 스티커 글자 */
export function stickerText(c: Ctx, text: string, x: number, y: number, size: number, font: string, fill: string, edge: string = COL.white, lw = 0.22) {
  setFont(c, size, font);
  c.lineJoin = 'round';
  c.lineWidth = size * lw;
  c.strokeStyle = edge;
  c.strokeText(text, x, y);
  c.fillStyle = fill;
  c.fillText(text, x, y);
}

// ── 글자 그림(스프라이트) — 같은 글자를 여러 크기로 많이 찍을 때 ──
const GLYPH_PX = 160;
const GLYPH_PAD = 24;
interface Glyph {
  canvas: HTMLCanvasElement;
  base: number;
}
const glyphs = new Map<string, Glyph>();
/** 글자(짧은 말) 하나를 GLYPH_PX 크기로 한 번만 그려 둔다. 폰트가 아직 없으면 null */
export function glyph(ch: string, font: string, color: string, edge?: string): Glyph | null {
  const key = `${ch}|${font}|${color}|${edge ?? ''}`;
  const hit = glyphs.get(key);
  if (hit) return hit;
  if (typeof document === 'undefined' || !document.fonts.check(`${GLYPH_PX}px ${font}`, ch)) return null;
  const canvas = document.createElement('canvas');
  const g = canvas.getContext('2d');
  if (!g) return null;
  setFont(g, GLYPH_PX, font);
  const pad = GLYPH_PAD + (edge ? GLYPH_PX * 0.12 : 0);
  canvas.width = Math.ceil(g.measureText(ch).width + pad * 2);
  canvas.height = Math.ceil(GLYPH_PX * 1.4 + pad);
  const base = GLYPH_PX * 1.05 + pad * 0.7;
  setFont(g, GLYPH_PX, font);
  if (edge) {
    g.lineJoin = 'round';
    g.lineWidth = GLYPH_PX * 0.2;
    g.strokeStyle = edge;
    g.strokeText(ch, pad, base);
  }
  g.fillStyle = color;
  g.fillText(ch, pad, base);
  const out = { canvas, base, pad } as Glyph & { pad: number };
  glyphs.set(key, out);
  return out;
}
/** fillText(ch, x, y)와 같은 자리(왼쪽, 기준선 y)에 size 크기로. 스프라이트가 없으면 글자로 */
export function drawGlyph(c: Ctx, ch: string, font: string, color: string, x: number, y: number, size: number, edge?: string) {
  const g = glyph(ch, font, color, edge) as (Glyph & { pad: number }) | null;
  if (!g) {
    if (edge) stickerText(c, ch, x, y, size, font, color, edge, 0.2);
    else {
      setFont(c, size, font);
      c.fillStyle = color;
      c.fillText(ch, x, y);
    }
    return;
  }
  const k = size / GLYPH_PX;
  c.drawImage(g.canvas, x - g.pad * k, y - g.base * k, g.canvas.width * k, g.canvas.height * k);
}

// ── UI 조각 ─────────────────────────────────────

/** 회색 리플라이 말풍선(알약 + 꼬리). 폭을 돌려준다 */
export function bubble(c: Ctx, f: Fonts, x: number, y: number, text: string, o: { fill?: string; ink?: string; size?: number; tail?: number; font?: string } = {}) {
  const size = o.size ?? 26;
  setFont(c, size, o.font ?? f.dot);
  const w = Math.max(size * 1.75, c.measureText(text).width + size * 1.2);
  const h = size * 1.75;
  const tail = o.tail ?? -1;
  c.beginPath();
  c.roundRect(x - w / 2, y - h / 2, w, h, h / 2);
  if (tail) {
    const tx = x + tail * (w / 2 - h * 0.6);
    c.moveTo(tx - 9, y + h / 2 - 3);
    c.lineTo(tx + tail * 14, y + h / 2 + 13);
    c.lineTo(tx + 9, y + h / 2 - 3);
  }
  c.fillStyle = o.fill ?? COL.gray;
  c.fill();
  c.fillStyle = o.ink ?? COL.white;
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.fillText(text, x, y + 1);
  c.textAlign = 'left';
  c.textBaseline = 'alphabetic';
  return w;
}

/** 창(제목 줄 + 몸) — 안쪽 영역 [x, y, w, h]를 돌려준다 */
export function win(
  c: Ctx,
  f: Fonts,
  x: number,
  y: number,
  w: number,
  h: number,
  title: string,
  o: { fill?: string; ink?: string; bar?: string; barInk?: string; shadow?: boolean; size?: number } = {},
): [number, number, number, number] {
  const ink = o.ink ?? COL.ink;
  const barH = Math.max(28, (o.size ?? 20) * 1.7);
  if (o.shadow !== false) {
    c.fillStyle = ink;
    c.beginPath();
    c.roundRect(x + 8, y + 8, w, h, 14);
    c.fill();
  }
  c.fillStyle = o.fill ?? COL.white;
  c.beginPath();
  c.roundRect(x, y, w, h, 14);
  c.fill();
  c.save();
  c.clip();
  c.fillStyle = o.bar ?? COL.pink;
  c.fillRect(x, y, w, barH);
  c.restore();
  c.strokeStyle = ink;
  c.lineWidth = 4;
  c.beginPath();
  c.roundRect(x, y, w, h, 14);
  c.moveTo(x, y + barH);
  c.lineTo(x + w, y + barH);
  c.stroke();
  setFont(c, o.size ?? 20, f.dot);
  c.fillStyle = o.barInk ?? ink;
  c.textBaseline = 'middle';
  c.fillText(title, x + 14, y + barH / 2 + 1, w - 90);
  c.textBaseline = 'alphabetic';
  // 닫기 단추(×)
  c.strokeStyle = o.barInk ?? ink;
  c.lineWidth = 3;
  const bx = x + w - 24;
  const by = y + barH / 2;
  c.beginPath();
  c.moveTo(bx - 7, by - 7);
  c.lineTo(bx + 7, by + 7);
  c.moveTo(bx + 7, by - 7);
  c.lineTo(bx - 7, by + 7);
  c.stroke();
  return [x + 4, y + barH + 2, w - 8, h - barH - 6];
}

/** 둥근 단추 */
export function button(c: Ctx, f: Fonts, x: number, y: number, w: number, h: number, label: string, fill: string, ink: string = COL.ink, press = 0) {
  const dy = press * 4;
  c.fillStyle = ink;
  c.beginPath();
  c.roundRect(x, y + 5, w, h, h / 2);
  c.fill();
  c.fillStyle = fill;
  c.beginPath();
  c.roundRect(x, y + dy, w, h, h / 2);
  c.fill();
  c.strokeStyle = ink;
  c.lineWidth = 3;
  c.stroke();
  setFont(c, h * 0.5, f.dot);
  c.fillStyle = ink;
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.fillText(label, x + w / 2, y + h / 2 + dy + 1);
  c.textAlign = 'left';
  c.textBaseline = 'alphabetic';
}

/** 「ごめん」 도장 — 비뚤어진 둥근 네모 테 + 글자, 잉크가 덜 묻은 얼룩 */
export function stamp(c: Ctx, f: Fonts, x: number, y: number, s: number, rot: number, text: string, ink: string, paperCol: string, seed: number, alpha = 1) {
  c.save();
  c.translate(x, y);
  c.rotate(rot);
  c.globalAlpha *= alpha;
  c.strokeStyle = ink;
  c.lineWidth = s * 0.08;
  const bw = Math.max(1.4, text.length * 0.83);
  c.beginPath();
  c.roundRect(-s * bw, -s * 0.55, s * bw * 2, s * 1.1, s * 0.22);
  c.stroke();
  setFont(c, s * 0.78, f.pop);
  c.fillStyle = ink;
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.fillText(text, 0, s * 0.04);
  c.textAlign = 'left';
  c.textBaseline = 'alphabetic';
  c.fillStyle = paperCol;
  c.globalAlpha *= 0.55;
  c.beginPath();
  for (let i = 0; i < 26; i++) {
    const px = (hash(seed * 131 + i) - 0.5) * s * bw * 2.1;
    const py = (hash(seed * 257 + i * 17 + 3) - 0.5) * s * 1.2;
    const r = s * 0.03 + hash(seed * 389 + i * 29 + 7) * s * 0.05;
    c.moveTo(px + r, py);
    c.arc(px, py, r, 0, TAU);
  }
  c.fill();
  c.restore();
}

/** 쾅 찍히는 도장 — dt(찍힌 뒤 초)로 크기·흔들림. 찍히기 전이면 안 그린다 */
export function stampHit(c: Ctx, f: Fonts, dt: number, x: number, y: number, s: number, rot: number, text: string, ink: string, paperCol: string, seed: number) {
  if (dt < -0.08) return;
  const k = clamp((dt + 0.08) / 0.08);
  const sc = dt < 0 ? 1.7 - 0.7 * k : 1 + 0.06 * Math.exp(-dt * 14) * Math.cos(dt * 40);
  stamp(c, f, x, y, s * sc, rot, text, ink, paperCol, seed, dt < 0 ? 0.35 + 0.65 * k : 1);
}

/** 모서리 장식 글자(구간 이름·마디) */
export function corner(c: Ctx, f: Fonts, ink: string, left: string, right: string, alpha = 0.75) {
  c.save();
  c.globalAlpha = alpha;
  c.fillStyle = ink;
  setFont(c, 15, f.dot);
  c.textBaseline = 'alphabetic';
  c.textAlign = 'left';
  c.fillText(left, 28, 34);
  c.textAlign = 'right';
  c.fillText(right, W - 28, 34);
  c.textAlign = 'left';
  c.fillRect(28, 44, 120, 2);
  c.restore();
}

/** 도트 그림 — rows의 글자마다 pal 색으로 s 크기 네모. '.'은 빈칸 */
export function pixels(c: Ctx, rows: readonly string[], pal: Record<string, string>, x: number, y: number, s: number, flip = false) {
  const n = rows[0].length;
  for (let r = 0; r < rows.length; r++) {
    const row = rows[r];
    for (let i = 0; i < n; i++) {
      const ch = row[i];
      if (ch === '.' || ch === undefined) continue;
      const col = pal[ch];
      if (!col) continue;
      c.fillStyle = col;
      c.fillRect(Math.round(x + (flip ? n - 1 - i : i) * s), Math.round(y + r * s), Math.ceil(s), Math.ceil(s));
    }
  }
}

// ── 3D 하트 ──────────────────────────────────────

export function heart3(c: Ctx, style: HeartStyle, x: number, y: number, size: number, color: string, o: Partial<HeartDraw> = {}, line: string = COL.ink) {
  const ok = drawHeart3d(c, x, y, size, {
    style,
    color,
    line,
    shadow: style === 'toon' ? { dx: size * 0.04, dy: size * 0.05, color: line, alpha: 0.85 } : { dx: 0, dy: size * 0.09, color: line, alpha: 0.28, blur: size * 0.06 },
    ...o,
  });
  if (!ok) heart(c, x, y, size / 2, color, o.rotZ ?? 0, line, size * 0.03);
}

// ── 카메라 ──────────────────────────────────────

/** (px,py)를 화면의 같은 자리에 둔 채 확대해 그리기 */
export function zoomAt(c: Ctx, zoom: number, px: number, py: number, draw: () => void) {
  c.save();
  c.translate(px, py);
  c.scale(zoom, zoom);
  c.translate(-px, -py);
  draw();
  c.restore();
}

/** 결정적인 흔들림(박에 맞춘 화면 흔들림 — 색은 그대로라 깜빡임이 아니다) */
export function shake(c: Ctx, amp: number, t: number) {
  if (amp <= 0.05) return;
  c.translate(Math.sin(t * 71) * amp, Math.cos(t * 53) * amp * 0.7);
}

/** 방송 화면에서 (얼굴 중심을 가운데로) aspect 비율 칸에 담을 원본 영역 */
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

/** 원본 화면을 분홍·검정 두 색 인쇄처럼 — 회색조로 대비를 올린 뒤 분홍을 곱한다(어두운 곳은 검정, 밝은 곳은 분홍) */
export function duotone(c: Ctx, K: Kit, video: HTMLVideoElement | null, x: number, y: number, w: number, h: number, zoom = 1, tint: string = COL.pink) {
  c.save();
  c.beginPath();
  c.rect(x, y, w, h);
  c.clip();
  c.filter = 'grayscale(1) contrast(1.45) brightness(1.08)';
  const ok = K.footage(c, video, x, y, w, h, zoom);
  c.filter = 'none';
  c.globalCompositeOperation = 'multiply';
  c.fillStyle = tint;
  c.fillRect(x, y, w, h);
  c.globalCompositeOperation = 'source-over';
  // 판 어긋남 — 검정 판을 살짝 비켜 한 번 더(옅게)
  c.globalAlpha = 0.16;
  c.globalCompositeOperation = 'multiply';
  c.filter = 'grayscale(1) contrast(2)';
  K.footage(c, video, x + 5, y + 3, w, h, zoom);
  c.filter = 'none';
  c.globalCompositeOperation = 'source-over';
  c.globalAlpha = 1;
  c.restore();
  return ok;
}
