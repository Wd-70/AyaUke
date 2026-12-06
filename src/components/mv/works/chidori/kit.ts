// 千鳥 장면 함수들이 함께 쓰는 타입·색·도구.
import type { MvFootageRegion, MvLyricLine } from '../../types';
import { clamp } from '../../engine';
import type { beatGrid } from '../../engine';
import type { Cues, SceneSpan, Tone } from './timeline';

export type Ctx = CanvasRenderingContext2D;

export const W = 1280;
export const H = 720;

/** 색 — PLAN.md 색 규칙. 빨강은 쓰지 않는다(해는 흰 눈부심으로만) */
export const COL = {
  paper: '#f3eee2',
  ink: '#2b4a7a', // 쪽빛 — 관통하는 '비틀걸음의 선'
  inkSoft: '#5a7299',
  sky: '#5fa8e0',
  skyPale: '#cfe6f6',
  gold: '#f2c94c', // 아야 의상의 금색 — 강조로만 조금
  reed: '#d9c9a3',
  reedDeep: '#a8915e',
  aoKaze: '#3f7fc4', // 청풍(青風) 한 획
  cloudy: '#8a9bb0',
  wisteria: '#9a86c8',
  wisteriaDeep: '#5e4d8c',
  deep: '#1f5fae',
  room: '#2c2a33',
  white: '#fbfaf6',
} as const;

/** 장면 바탕별 바탕색·강조색·글자색(자막이 읽히게) */
export const TONE: Record<Tone, { bg: string; accent: string; text: string; halo: string }> = {
  paper: { bg: COL.paper, accent: COL.ink, text: '#232a36', halo: 'rgba(243,238,226,0.92)' },
  sky: { bg: COL.sky, accent: COL.white, text: '#ffffff', halo: 'rgba(24,58,98,0.55)' },
  reed: { bg: COL.reed, accent: COL.aoKaze, text: '#2a2620', halo: 'rgba(240,232,212,0.9)' },
  cloudy: { bg: COL.cloudy, accent: COL.white, text: '#ffffff', halo: 'rgba(40,50,66,0.55)' },
  wisteria: { bg: COL.wisteria, accent: COL.white, text: '#ffffff', halo: 'rgba(52,40,86,0.6)' },
  deep: { bg: COL.deep, accent: COL.gold, text: '#ffffff', halo: 'rgba(8,28,64,0.6)' },
  room: { bg: COL.room, accent: COL.paper, text: '#f6f2ea', halo: 'rgba(16,15,20,0.7)' },
};

/** 이 방송(2026.09.08)의 아바타 자리 — 아바타를 크게 확대한 방송. 왼쪽 채팅창은 이모티콘이 ~0.28, 꽃 장식 틀이 ~0.32까지 와서 0.33부터 자른다(오른쪽 끝은 배경뿐) */
export const DEFAULT_FOOTAGE: MvFootageRegion = { x: 0.33, w: 0.67, faceX: 0.47, faceY: 0.42 };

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

export interface Kit {
  fonts: { ja: string; ko: string; display: string; hand: string };
  /** 부른 날짜 (엔딩 타이틀) */
  dateLabel: string | null;
  /** 지금의 가사·효과 시각(편집기에서 실시간 교체되므로 함수로) */
  lines(): MvLyricLine[];
  cues(): Cues;
  beat(): ReturnType<typeof beatGrid>;
  bar(n: number): number;
  env(ch: 'onset' | 'rms' | 'low' | 'high', t: number): number;
  /** 원본 방송 화면의 아바타 부분을 (x,y,w,h)에 꽉 채워 그린다(얼굴이 가운데). 영상이 없으면 false */
  footage(c: Ctx, video: HTMLVideoElement | null, x: number, y: number, w: number, h: number, zoom?: number): boolean;
  /** 같은 자르기의 원본 영역 [sx, sy, sw, sh] — 띠로 나눠 일렁이게 그리는 장면용. 영상이 없으면 null */
  footageSrc(video: HTMLVideoElement | null, aspect: number, zoom?: number): readonly [number, number, number, number] | null;
}

/** 줄 번호(1부터)의 n번째 덩어리 시각 */
export function chunkT(lines: MvLyricLine[], line: number, chunk = 0) {
  const l = lines[line - 1];
  return l?.ja[Math.min(chunk, l.ja.length - 1)]?.t ?? 0;
}

/** a~b 사이 진행 0→1 */
export const span01 = (t: number, a: number, b: number) => clamp((t - a) / (b - a));

/**
 * 방송 화면에서 (얼굴 중심 fx,fy를 가운데로) aspect 비율 칸에 담을 원본 영역 — 잘라도 되는 가로 범위 rx~rx+rw 안에서.
 * zoom > 1이면 얼굴 쪽으로 더 당긴다.
 */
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

/** 화면 가운데 기준 확대·이동 후 그리기((cx,cy)가 화면 가운데로) */
export function cam(c: Ctx, zoom: number, cx: number, cy: number, draw: () => void, rot = 0) {
  c.save();
  c.translate(W / 2, H / 2);
  if (rot) c.rotate(rot);
  c.scale(zoom, zoom);
  c.translate(-cx, -cy);
  draw();
  c.restore();
}

/** (px,py)를 화면의 같은 자리에 둔 채 확대해 그리기 — zoom ≥ 1이면 가장자리가 비지 않는다 */
export function zoomAt(c: Ctx, zoom: number, px: number, py: number, draw: () => void) {
  c.save();
  c.translate(px, py);
  c.scale(zoom, zoom);
  c.translate(-px, -py);
  draw();
  c.restore();
}

/** 화면 크기 오프스크린 한 장(글자 안쪽만 칠하기, 가장자리를 흐리게 지우기 등). 만들 때 한 번 부르고 매 프레임 (c)로 꺼내 쓴다 */
export function screenLayer() {
  let cv: HTMLCanvasElement | null = null;
  return (c: Ctx) => {
    const w = c.canvas.width;
    const h = c.canvas.height;
    if (!cv || cv.width !== w || cv.height !== h) {
      cv = document.createElement('canvas');
      cv.width = w;
      cv.height = h;
    }
    const g = cv.getContext('2d')!;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.globalAlpha = 1;
    g.globalCompositeOperation = 'source-over';
    g.clearRect(0, 0, w, h);
    g.setTransform(c.getTransform());
    return [cv, g] as const;
  };
}

/** 오프스크린 한 장을 화면에 그대로 얹는다(지금 c의 클립·알파·합성 방식은 그대로) */
export function blitLayer(c: Ctx, cv: HTMLCanvasElement) {
  c.save();
  c.setTransform(1, 0, 0, 1, 0, 0);
  c.drawImage(cv, 0, 0);
  c.restore();
}
