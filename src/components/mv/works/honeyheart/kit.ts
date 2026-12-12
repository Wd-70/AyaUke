import { clamp, easeOutBack, hash, lerp, smooth, TAU } from '../../engine';
import type { MvFootageRegion, MvLyricLine } from '../../types';

export type C = CanvasRenderingContext2D;
export type Ink = string | CanvasGradient | CanvasPattern;
export type XY = [number, number];
export interface Fonts { display: string; type: string; book: string }
export interface Shot {
  c: C;
  fonts: Fonts;
  video: HTMLVideoElement | null;
  region: MvFootageRegion;
  lines: MvLyricLine[];
  line: MvLyricLine | null;
  at: (row: number, chunk?: number) => number;
  /** 컷 번호(1~64), 방송 시각, 컷 경과와 진행률, 남은 초 */
  n: number;
  t: number;
  age: number;
  u: number;
  left: number;
  phase: number;
  beat: number;
  pulse: number;
  voice: number;
  bass: number;
  hit: number;
}

export const plum = '#422945', berry = '#b3365f', pink = '#f56584', gum = '#ffa9b6';
export const cream = '#fff0db', white = '#fffaf0', gold = '#ffc45d', peach = '#ffb580';
export const mint = '#6bc9bd', lagoon = '#166466', dusk = '#241c31', lilac = '#c6adf6';

export const step = (a: number, b: number, t: number) => smooth(clamp((t - a) / (b - a)));
export const pop = (age: number, duration = 0.28) => easeOutBack(clamp(age / duration));
export const bell = (dt: number, width = 0.1) => Math.exp(-((dt / width) ** 2));
export const frac = (x: number) => x - Math.floor(x);

function stops(g: CanvasGradient, colors: string[]) {
  colors.forEach((v, i) => g.addColorStop(i / (colors.length - 1), v));
  return g;
}
export function grad(c: C, x: number, y: number, x2: number, y2: number, ...colors: string[]) {
  return stops(c.createLinearGradient(x, y, x2, y2), colors);
}
export function glow(c: C, x: number, y: number, r: number, ...colors: string[]) {
  return stops(c.createRadialGradient(x, y, 0, x, y, r), colors);
}
export function field(c: C, ...colors: string[]) {
  c.fillStyle = colors.length === 1 ? colors[0] : grad(c, 420, 0, 640, 720, ...colors);
  c.fillRect(0, 0, 1280, 720);
}
export function paint(c: C, fill?: Ink, line?: Ink, w = 2) {
  if (fill) {
    c.fillStyle = fill;
    c.fill();
  }
  if (line && w > 0) {
    c.lineWidth = w;
    c.strokeStyle = line;
    c.stroke();
  }
}
export function oval(c: C, x: number, y: number, rx: number, ry: number, fill?: Ink, line?: Ink, w = 2, tilt = 0) {
  c.beginPath();
  c.ellipse(x, y, Math.abs(rx), Math.abs(ry), tilt, 0, TAU);
  paint(c, fill, line, w);
}
export function poly(c: C, pts: XY[], fill?: Ink, line?: Ink, w = 2) {
  c.beginPath();
  for (const [x, y] of pts) c.lineTo(x, y);
  if (fill) c.closePath();
  paint(c, fill, line, w);
}
export function arc(c: C, x: number, y: number, r: number, a: number, b: number, line: Ink, w: number) {
  c.beginPath();
  c.arc(x, y, r, a, b);
  paint(c, undefined, line, w);
}
export function place(c: C, x: number, y: number, a: number, sx: number, sy = sx) {
  c.save();
  c.translate(x, y);
  c.rotate(a);
  c.scale(sx, sy);
}
export function fade(c: C, alpha: number) {
  c.save();
  c.globalAlpha *= clamp(alpha);
}
export function clip(c: C, x: number, y: number, w: number, h: number) {
  c.save();
  c.beginPath();
  c.rect(x, y, w, h);
  c.clip();
}
export function sparkle(c: C, x: number, y: number, r: number, ink: Ink, angle = 0) {
  place(c, x, y, angle, r * 0.71, r);
  c.beginPath();
  c.moveTo(0, -1);
  for (let i = 0; i < 4; i++) {
    c.quadraticCurveTo(0.08, -0.07, 1, 0);
    c.rotate(Math.PI / 2);
  }
  paint(c, ink);
  c.restore();
}
export function heartPath(c: C, x: number, y: number, r: number) {
  c.moveTo(x, y + 0.94 * r);
  c.bezierCurveTo(x - 0.17 * r, y + 0.68 * r, x - 1.08 * r, y + 0.24 * r, x - r, y - 0.35 * r);
  c.bezierCurveTo(x - 0.96 * r, y - 0.94 * r, x - 0.24 * r, y - r, x, y - 0.46 * r);
  c.bezierCurveTo(x + 0.24 * r, y - r, x + 0.96 * r, y - 0.94 * r, x + r, y - 0.35 * r);
  c.bezierCurveTo(x + 1.08 * r, y + 0.24 * r, x + 0.17 * r, y + 0.68 * r, x, y + 0.94 * r);
}
export function heart(c: C, x: number, y: number, r: number, fill?: Ink, line?: Ink, w = 2) {
  c.beginPath();
  heartPath(c, x, y, r);
  paint(c, fill, line, w);
}

/** 금박을 반으로 접은 하트. 뒷면이 보일 때 접힌 쪽도 바뀐다. */
export function foldHeart(c: C, x: number, y: number, r: number, a: number, yaw = 0, col = pink, light = gum) {
  const k = Math.cos(yaw);
  place(c, x, y, a, r * (Math.abs(k) + 0.04), r);
  heart(c, 0, 0.07, 1, '#6534493b');
  heart(c, 0, 0, 1, col);
  c.clip();
  c.fillStyle = light;
  c.fillRect(0, -1, k > 0 ? -1.1 : 1.1, 2);
  poly(c, [[0, -1], [0, 1]], undefined, '#fff7d990', 0.032);
  c.restore();
}

/** 종이와 인쇄 망점은 프레임별로 뿌리지 않는다. */
let fibre: HTMLCanvasElement | undefined;
export function surface(w: number, h: number) {
  const out = document.createElement('canvas');
  out.width = w;
  out.height = h;
  return out.getContext('2d')!;
}
export function paper(c: C, strength = 1) {
  if (!fibre) {
    const g = surface(1440, 810);
    const pixels = g.createImageData(1440, 810);
    for (let i = 0; i < pixels.data.length; i += 4) {
      const v = hash(i);
      pixels.data[i] = v > 0.5 ? 255 : 54;
      pixels.data[i + 1] = v > 0.5 ? 236 : 26;
      pixels.data[i + 2] = v > 0.5 ? 213 : 46;
      pixels.data[i + 3] = Math.abs(v - 0.5) * 27;
    }
    g.putImageData(pixels, 0, 0);
    for (let i = 0; i < 5200; i++) {
      oval(g, hash(i) * 1440, hash(i + 21) * 810, 0.3 + hash(i + 64) * 2.1, 0.45, i % 2 ? '#fff2c72f' : '#4a214416', undefined, 0, i * 2.3);
    }
    fibre = g.canvas;
  }
  fade(c, strength);
  c.drawImage(fibre, 0, 0, 1280, 720);
  c.restore();
}

const screens = new Map<string, HTMLCanvasElement>();
export function print(c: C, ink: string, size: number, angle = -0.22, drift = 0) {
  let tile = screens.get(ink);
  if (!tile) {
    const g = surface(32, 32);
    oval(g, 16, 16, 5, 5, ink);
    tile = g.canvas;
    screens.set(ink, tile);
  }
  place(c, 640, 360, angle, size / 32);
  c.translate((drift / size % 1) * 32, 0);
  const span = 880 * 32 / size;
  c.fillStyle = c.createPattern(tile, 'repeat')!;
  c.fillRect(-span, -span, span * 2, span * 2);
  c.restore();
}

/** 길게 늘인 빛. 배경의 좁은 사선은 컵 솔기와 평행을 맞춘다. */
export function light(c: C, x: number, w: number, tilt: number, color: string) {
  place(c, x, 360, tilt, 1);
  c.fillStyle = grad(c, -w / 2, 0, w / 2, 0, color + '00', color + '70', color + '00');
  c.fillRect(-w / 2, -1400, w, 2800);
  c.restore();
}
export function dust(c: C, t: number, color: string, count = 26, seed = 27) {
  for (let i = 0; i < count; i++) {
    const k = seed + i * 71;
    const depth = hash(k);
    const x = frac(hash(k + 1) + t * (0.008 + depth * 0.044)) * 1340 - 30;
    const y = hash(k + 2) * 760 + 24 * Math.sin(t * 1.6 + i * 4);
    const r = lerp(1, 4, depth) * (1 + Math.sin(i + t * 4) * 0.6);
    if (i % 5 === 0) sparkle(c, x, y, r * 2.9, color, 0.15 * Math.sin(i + t));
    else oval(c, x, y, r, r, color);
  }
}

/** 한쪽이 살짝 말린 도톰한 리본. 면을 따로 만들어 양끝의 원근을 준다. */
export function ribbon(c: C, pts: XY[], width: number, col: Ink, seam?: string) {
  const edge = (s: number) => pts.map(([x, y], i): XY => {
    const a = pts[Math.max(i - 1, 0)], b = pts[Math.min(i + 1, pts.length - 1)];
    const angle = Math.atan2(b[1] - a[1], b[0] - a[0]);
    return [x - s * Math.sin(angle), y + s * Math.cos(angle)];
  });
  poly(c, [...edge(width / 2), ...edge(-width / 2).reverse()], col);
  if (!seam) return;
  c.save();
  c.setLineDash([7, 6]);
  for (const side of [-1, 1]) poly(c, edge((width / 2 - 6) * side), undefined, seam, 1.7);
  c.restore();
}
