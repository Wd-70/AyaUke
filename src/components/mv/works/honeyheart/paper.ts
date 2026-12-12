import { clamp, hash, lerp, TAU } from '../../engine';
import {
  arc, bell, berry, cream, fade, foldHeart, gold, grad, heart, heartPath, mint, oval, paint, peach,
  pink, place, plum, poly, sparkle, white, type C, type Ink, type XY,
} from './kit';

/** 한 가닥의 실. 컵과 맞닿는 끝은 파동이 지나가도 움직이지 않는다. */
export interface Thread {
  a: XY;
  b: XY;
  sag?: number;
  amp?: number;
  phase?: number;
  wave?: number;
  cycles?: number;
  ink?: string;
  edge?: string;
  width?: number;
  twist?: boolean;
}

export function onThread(o: Thread, u: number): XY {
  const { a, b, sag = 0, amp = 0, phase = 0, wave, cycles = 4 } = o;
  const dx = b[0] - a[0], dy = b[1] - a[1];
  const d = Math.hypot(dx, dy) || 1;
  const bow = 4 * u * (1 - u);
  const v = amp * Math.sin(TAU * (cycles * u - phase)) * bow * (wave == null ? 1 : bell(wave - u, 0.16));
  return [lerp(a[0], b[0], u) - dy * v / d, lerp(a[1], b[1], u) + sag * bow + dx * v / d];
}
export function thread(c: C, o: Thread) {
  const { a, b, ink = berry, edge, width = 5, phase = 0 } = o;
  const steps = o.amp ? 128 : 24;
  c.beginPath();
  c.moveTo(...a);
  if (o.amp) {
    for (let i = 1; i <= steps; i++) c.lineTo(...onThread(o, i / steps));
  } else c.quadraticCurveTo((a[0] + b[0]) / 2, (a[1] + b[1]) / 2 + 2 * (o.sag ?? 0), ...b);
  if (edge) paint(c, undefined, edge, width + 3);
  paint(c, undefined, ink, width);
  if (o.twist || width >= 7) {
    c.save();
    c.setLineDash([width * 0.22, width * 1.9]);
    c.lineDashOffset = -phase * width;
    paint(c, undefined, '#fff8da99', width * 0.55);
    c.restore();
  }
}
export function knot(c: C, x: number, y: number, s: number, a = 0, col = berry) {
  place(c, x, y, a, s);
  c.beginPath();
  c.moveTo(-4, 0);
  c.bezierCurveTo(-65, -65, -56, 23, 3, 0);
  c.bezierCurveTo(62, -30, 40, 54, 4, 4);
  c.quadraticCurveTo(7, 24, -23, 40);
  c.moveTo(1, 4);
  c.quadraticCurveTo(15, 21, 6, 41);
  paint(c, undefined, col, 6);
  for (let i = -1; i <= 1; i++) oval(c, 6 * i, 0, 4.4, 10, col, '#ffecd494', 1.2, -0.36);
  c.restore();
}

/** 컵 바닥에 남은 번짐. 끊긴 호는 마지막 컵의 솔기가 놓일 자리다. */
export function ring(c: C, x: number, y: number, r: number, flat: number, col: string, wet = false, t = 0) {
  place(c, x, y, 0, r / 100, flat * r / 100);
  fade(c, 0.38);
  for (let i = 0; i < 36; i++) {
    const a = -0.42 + i * 0.161;
    arc(c, 0, 0, 99 + hash(i + 15) * 4, a, a + 0.08 + hash(56 + i) * 0.2, col, 1.4 + 7 * hash(i + 120));
  }
  c.restore();
  arc(c, 0, 0, 95, -0.4, 5.41, col, 1.5);
  if (wet) {
    arc(c, 0, 0, 98, 3.84, 5.37, white, 4.8);
    oval(c, 84, -59, 12, 7, col, white, 1, 0.97);
    oval(c, 82, -63, 5, 2, white);
    sparkle(c, 74, -68, 7 + 6 * Math.sin(4 * t), white);
  }
  c.restore();
}

export function contact(c: C, x: number, y: number, w: number, h: number, alpha = 0.23) {
  if (w < 1 || h < 1) return;
  place(c, x, y, 0, w, h);
  fade(c, alpha);
  const g = c.createRadialGradient(0, 0, 0, 0, 0, 1);
  g.addColorStop(0, '#371333');
  g.addColorStop(0.48, '#4d1830a0');
  g.addColorStop(1, '#63263200');
  oval(c, 0, 0, 1, 1, g);
  c.restore();
  c.restore();
}

export const colors = [pink, peach, '#d995c8', mint, gold, '#e34c71'];

/** 컵 단면은 위에서 안쪽을 보거나 뒤집어 바닥을 보도록 쓴다. */
export function well(c: C, x: number, y: number, r: number, flat: number, t: number, inside = true, col = pink) {
  place(c, x, y, 0, r / 100, r * flat / 100);
  oval(c, 0, 0, 100, 100, grad(c, -70, -80, 100, 80, white, cream, peach, white), plum, 1.4);
  oval(c, 0, 0, 95, 95, grad(c, -50, -84, 74, 80, inside ? '#703550' : '#f8ae87', col, cream), '#a44a59', 1);
  // 둥근 바닥과 평행한 압착선. 이음매만 남기고 밝은 줄을 방사형으로 두지 않는다.
  const rings = inside ? [48, 53, 74, 90] : [88, 91];
  for (const k of rings) {
    arc(c, 0, 0, k, -2.4, 0.85, '#ffecc84d', 0.71);
    arc(c, 0, 0, k - 0.62, 0.93, 3.72, '#67234022', 0.65);
  }
  oval(c, 0, 0, inside ? 44 : 85, inside ? 44 : 85, grad(c, -30, -72, 30, 78, inside ? plum : '#ffe6c5', inside ? '#552543' : white), '#67223959', 1.4);
  arc(c, 0, 0, 97.5, -2.96 + Math.sin(t) * 0.3, -1, white, 2.6);
  arc(c, 0, 0, 91, 0.22, 1.65, '#fff6cfb0', 1.4);
  poly(c, [[39, -20], [84, -45], [78, -52]], inside ? '#ffd2a245' : '#ecac8344');
  oval(c, 0, 0, 3.3, 3.3, plum, '#fff2c890', 0.85);
  c.restore();
}

/** 컵 입구 (x,y), 반지름 r, 바닥은 국소좌표 (0,172). 실은 cupBase에 매단다. */
export function cupBase(x: number, y: number, r: number, angle: number): XY {
  return [x - 1.72 * r * Math.sin(angle), y + 1.72 * r * Math.cos(angle)];
}
export function cup(c: C, x: number, y: number, r: number, angle: number, col: string, t: number, view = 0.27, logo = true) {
  place(c, x, y, angle, r / 100);
  const v = Math.max(0.025, view);
  const rx = 68, h = 172;
  c.beginPath();
  c.moveTo(-96, 0);
  c.lineTo(-rx, h);
  c.ellipse(0, h, rx, rx * v, 0, Math.PI, 0, true);
  c.lineTo(96, 0);
  c.closePath();
  paint(c, grad(c, -96, 0, 96, 0, '#f6b69c', white, '#ffefd4', '#f5c7a9', '#d0827b'), plum, 2.5);
  c.save();
  c.clip();
  for (let i = -10; i <= 10; i++) {
    const z = Math.sin(i * 0.148);
    poly(c, [[96 * z, 0], [68 * z, h + 26]], undefined, i % 2 ? '#fff9ed65' : '#8b4b4a16', 1.2);
  }
  const stripe = (y0: number, w: number, ink: Ink) => {
    c.beginPath();
    c.moveTo(-100, y0);
    c.quadraticCurveTo(0, y0 + v * 180, 100, y0);
    paint(c, undefined, ink, w);
  };
  stripe(70, 80, col);
  stripe(36, 2, white);
  stripe(105, 2, white);
  stripe(121, 3.5, col);
  stripe(148, 2, '#bd7757');
  for (let i = -4; i <= 4; i++) {
    const dx = i * 21;
    oval(c, dx, 106 + v * 90 * (1 - dx * dx / 10000), 10.8, 8, col);
  }
  if (logo) {
    const py = 70 + 88 * v;
    oval(c, -6, py + 2, 36, 34, '#732c4a5a');
    oval(c, -7, py, 36, 34, cream, white, 1.6);
    arc(c, -7, py, 30, 0, TAU, col, 1.1);
    foldHeart(c, -7, py, 18, -0.13, 0.22, berry, pink);
  }
  poly(c, [[-30, -20], [-5, -20], [-24, 205], [-38, 205]], '#fff5d62a');
  poly(c, [[73, 0], [47, 210], [110, 210], [120, 0]], '#721f4530');
  poly(c, [[72, 0], [47, 210]], undefined, '#fff5e087', 1.1);
  c.restore();
  oval(c, 0, 0, 101, 100 * v + 3, cream, plum, 2.5);
  oval(c, 0, -2, 95, 94 * v, grad(c, -76, 0, 74, 0, '#a65260', '#e89b79', '#ffdbac'), '#dc9579', 1.5);
  c.beginPath();
  c.ellipse(0, -1, 98, 98 * v, 0, 0.2, 2.9);
  paint(c, undefined, white, 4.4);
  const q = 2.0 + Math.sin(t * 2) * 0.5;
  sparkle(c, Math.cos(q) * 98, Math.sin(q) * 98 * v, 4, white, 0.1);
  c.restore();
}

/** 한 번 뚫은 종이를 두 번 본다. 스프링에 달린 원본과 둘째 후렴 전경이 같은 칼선이다. */
export function slip(c: C, x: number, y: number, radius: number, angle: number) {
  place(c, x, y, angle, radius);
  for (const shadow of [true, false]) {
    c.save();
    if (shadow) c.translate(-0.085, 0.16);
    c.beginPath();
    c.moveTo(-1.54, -1.51);
    c.lineTo(0.98, -1.51);
    c.lineTo(1.54, -0.95);
    c.lineTo(1.54, 1.51);
    c.lineTo(-1.54, 1.51);
    c.closePath();
    heartPath(c, 0, 0, 1);
    c.fillStyle = shadow ? '#40112c55' : grad(c, -1.42, -1, 1.5, 1.53, cream, white, '#ffc7a0');
    c.fill('evenodd');
    if (!shadow) paint(c, undefined, plum, 0.025);
    c.restore();
  }
  c.save();
  c.setLineDash([0.045, 0.069]);
  poly(c, [[1.42, -0.85], [1.42, 1.39], [-1.42, 1.39], [-1.42, -1.39], [0.86, -1.39]], undefined, berry, 0.023);
  c.restore();
  heart(c, 0, 0, 1.1, undefined, berry, 0.022);
  poly(c, [[0.96, -1.5], [0.82, -0.74], [1.52, -0.94]], '#48263f46');
  poly(c, [[0.98, -1.51], [0.97, -0.95], [1.54, -0.95]], grad(c, 1.12, -1.3, 1, -0.94, mint, '#c6fff0'), plum, 0.017);
  for (let i = -1; i <= 1; i++) {
    const sign = i === 0 ? -1 : 1;
    sparkle(c, i * 1.21, 1.18 * sign, 0.13, i === 0 ? berry : gold, i * 0.27);
  }
  c.restore();
}

/** 두쪽씩 앞뒤가 다른 아코디언 종이. 접힌 면의 두께도 보인다. */
export function spring(c: C, x: number, base: number, height: number, t: number, width = 158) {
  const n = 10;
  const p = (i: number): XY => {
    const u = i / n;
    const tilt = Math.sin(t * 3 + u * 5) * 57 * u;
    return [x + tilt + (i % 2 ? -1 : 1) * (50 - 0.046 * height), base - u * height];
  };
  for (let i = 0; i < n; i++) {
    const [ax, ay] = p(i), [bx, by] = p(i + 1);
    const k = width * 0.5;
    const pts: XY[] = [[ax - k, ay + 8], [ax + k, ay - 8], [bx + k, by - 8], [bx - k, by + 8]];
    poly(c, pts, grad(c, ax, ay, bx, by, ...(i % 2 ? ['#ffb6bd', '#f8758e'] : ['#c03d63', '#802757'])), '#943854', 1.6);
    poly(c, pts.slice(2), undefined, i % 2 ? white : peach, 2.5);
    if (i % 2 && height > 210) heart(c, (ax + bx) / 2, (ay + by) / 2, height * 0.025, cream);
  }
  return p(n);
}

/** 오려 낸 종이가 앞뒤로 뒤집히며 날린다. 깊이에 따라 속도·크기·색 대비를 같이 바꾼다. */
export function confetti(c: C, t: number, x: number, y: number, count: number, power = 1, breeze = 0) {
  if (t <= 0) return;
  for (let i = 0; i < count; i++) {
    const r = hash(i * 41 + 80);
    const age = t - 0.16 * hash(i + 732);
    if (age <= 0) continue;
    const k = Math.sqrt(r) * 0.85 + 0.28;
    const a = hash(i + 5) * 2 - 1;
    const d = (1 - Math.exp(-age * 2)) * k * power;
    const px = x + a * 570 * d + breeze * age * k + 44 * Math.sin(i + 4 * age) * age;
    const py = y - d * (160 + hash(i + 87) * 435) + age ** 2 * k * 124;
    const s = (3 + 20 * r * r) * clamp(age * 10);
    if (i % 3 === 0) foldHeart(c, px, py, s, a + age * 2, i + 4 * age, colors[i % 5], cream);
    else {
      place(c, px, py, i + age * 4, Math.cos(age * 6 + i), 1);
      poly(c, [[-s, -s / 3], [s, -s / 2], [s * 0.9, s / 2], [-s, s / 3]], colors[i % 6]);
      c.restore();
    }
  }
}
