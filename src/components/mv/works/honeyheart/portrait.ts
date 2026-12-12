import { clamp, lerp, TAU } from '../../engine';
import { cropRect } from '../kawaikute/kit';
import {
  bell, cream, fade, gold, grad, heart, mint, oval, paint, peach, pink, place, plum, poly,
  sparkle, step, white, type C, type Shot,
} from './kit';
import { words } from './lettering';
import { contact, knot, thread, well } from './paper';

/** 모서리 반경보다 위아래 곡률이 큰 컵의 인쇄 창. */
function border(c: C, w: number, h: number, taper: number) {
  const a = w / 2, b = h / 2;
  c.beginPath();
  c.moveTo(-a, -b * 0.66);
  c.bezierCurveTo(-a, -b * 1.11, a, -b * 1.11, a, -b * 0.66);
  c.lineTo(a * taper, b * 0.68);
  c.bezierCurveTo(a * taper, b * 1.1, -a * taper, b * 1.1, -a * taper, b * 0.68);
  c.closePath();
}

/** 원본은 항상 지금 시각 한 장. 바깥쪽은 종이 테에 가려져 원본 직사각형의 모서리가 드러나지 않는다. */
export function portrait(f: Shot, id: 1 | 2 | 3 | 4, x: number, y: number, w: number, h: number, a = 0, close = 0) {
  const { c, t, region, video } = f;
  const taper = id === 4 ? 0.98 : 0.91;
  const col = [pink, peach, mint, '#ba4565'][id - 1];
  const tw = id === 1 ? 3 * bell(t - 77.03) : id === 4 ? 1.6 * bell(t - 185.24) : 0;
  place(c, x, y, a, 1);
  const rx = (w * 0.69 + 18) * (1 - close), ry = (h * 0.7 + 27) * (1 - close);
  const focus = -0.085 * h * step(0.03, 0.43, close);
  if (close > 0) {
    c.save();
    oval(c, 0, focus, rx, ry);
    c.clip();
  }
  place(c, 6, 14, 0, 1);
  border(c, w + 44, h + 44, taper);
  paint(c, id === 4 ? '#af5c5659' : '#190e2599', plum, 3);
  c.restore();
  border(c, w + 50 + tw, h + 50, taper);
  paint(c, grad(c, -w * 0.54, -h * 0.37, w * 0.48, h * 0.39, cream, gold, white, col, gold, white), plum, 4);
  border(c, w + 31 + tw, h + 31, taper);
  paint(c, col, plum, 2);
  c.save();
  c.setLineDash([4, 7]);
  border(c, w + 19 + tw, h + 19, taper);
  paint(c, undefined, white, 2);
  c.restore();
  c.save();
  border(c, w, h, taper);
  c.clip();
  c.fillStyle = plum;
  c.fillRect(-w / 2 - 2, -h / 2 - 2, w + 4, h + 4);
  if (video && video.readyState >= 2 && video.videoWidth && video.videoHeight) {
    const vw = video.videoWidth, vh = video.videoHeight;
    const rect = cropRect(region.x * vw, region.w * vw, vh, region.faceX * vw, region.faceY * vh, w / h);
    c.drawImage(video, ...rect, -w / 2, -h / 2, w, h);
  } else {
    well(c, 0, 0, w * 0.48, 1, t, true, col);
    thread(c, { a: [-w, 130], b: [w, -130], amp: 28 * f.voice, phase: t * 1.6, ink: cream });
    knot(c, 0, 0, 1.15, 0.14 * Math.sin(5 * t), gold);
  }
  c.restore();
  border(c, w, h, taper);
  paint(c, undefined, plum, 4);
  // 테의 빛은 컵 솔기에서만 반짝인다.
  const r = id === 4 ? 12 : 16 + 4 * Math.cos(t * 3);
  sparkle(c, 0.44 * w + 7, -0.43 * h, r, white, 0.24);
  if (close > 0) {
    c.restore();
    // 닫히는 마지막 네 프레임은 눈 한쪽만 남기지 않고 작은 하트로 봉한다.
    const seal = step(0.48, 0.72, close);
    if (seal > 0) {
      fade(c, seal);
      oval(c, 0, focus, rx, ry, col);
      heart(c, 0, focus, rx * 0.63, cream);
      c.restore();
    }
    fade(c, step(0.25, 0.39, close));
    oval(c, 0, focus, rx, ry, undefined, plum, 15);
    oval(c, 0, focus, rx, ry, undefined, grad(c, -rx, -ry, rx, ry, col, cream, gold, col), 10);
    sparkle(c, 0.71 * rx, focus - 0.705 * ry, 12 + 16 * close, white, 0.28);
    c.restore();
  }
  c.restore();
}

export function breath(f: Shot) {
  const { c, t } = f;
  const k = step(182.52, 183.62, t);
  const drop = 124 * k + 9 * Math.sin((t - 183.4) * 4) * k;
  const air = bell(t - 182.78, 0.26);
  const flutter = bell(t - 185.26, 0.19) * Math.sin(TAU * t * 5);
  c.fillStyle = grad(c, 0, 20, 640, 720, '#fff8e6', '#ffe4b8', '#f4bdab');
  c.fillRect(0, 0, 1280, 720);
  const w = 474 + 9 * step(182.35, 185.95, t);
  contact(c, 636, 702, 339, 36);
  for (const side of [-1, 1]) {
    place(c, 640, 368, 0, side, 1);
    for (let i = 0; i < 4; i++) {
      const x = 297 + i * 30;
      c.beginPath();
      c.moveTo(x + 24, -422);
      c.quadraticCurveTo(x - 20, 0, x + 118 + 1.4 * flutter, 367);
      paint(c, undefined, '#ba535515', 1.5);
    }
    const y = -75 + drop * 0.76;
    thread(c, { a: [225, -32], b: [670, y], sag: drop, amp: 4 * (1 - k), phase: t, cycles: 2, width: 4.5, ink: '#a7435e' });
    c.restore();
  }
  const p = clamp((t - 182.35) / 0.25);
  const opening = lerp(0.88, 1, 1 - (1 - p) ** 3);
  portrait(f, 4, 640, 358 - 1.4 * air + flutter, w, 636 * opening, flutter * 0.002);
  fade(c, 0.64);
  for (let i = 0; i < 9; i++) {
    const x = 27 + (i * 131 % 300) + (i % 2) * 911;
    const y = 30 + (i * 193 % 625) + 8 * Math.sin(i + t);
    oval(c, x, y, 3, 3, white);
  }
  c.restore();
  if (f.line) {
    // 마지막 줄 끝은 탭 값(184.57). 벨 이후에는 왼쪽 여백에 접어 둔다.
    const x = 187, y = 400 + 1.24 * drop;
    fade(c, 0.62 * (1 - step(f.line.end - 0.16, f.line.end, t)));
    words(f, x, y, 48, 215, { from: 2, face: 'book', active: plum });
    poly(c, [[x - 66, y + 46], [x + 66, y + 46]], undefined, '#a7435e7a', 1.7);
    c.restore();
  }
}
