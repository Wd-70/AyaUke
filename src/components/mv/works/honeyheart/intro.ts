import { clamp, hash, TAU } from '../../engine';
import { P } from '../kawaikute/aya';
import { girl } from './aya';
import {
  arc, bell, berry, cream, dust, fade, field, foldHeart, gold, grad, gum, light,
  mint, oval, peach, pink, place, plum, poly, print, sparkle, step, white, type C, type Shot, type XY,
} from './kit';
import { wordmark } from './lettering';
import { colors, contact, cup, knot, ring, thread, well } from './paper';

export const seats: XY[] = [[381, 388], [519, 192], [761, 192], [899, 388], [780, 616], [500, 616]];

/** 광택이 얕은 상판, 테이블 가장자리의 작은 종이 도일리. */
function lace(c: C, x: number, y: number, r: number, col: string) {
  place(c, x, y, 0, r / 200);
  for (let i = 0; i < 36; i++) {
    oval(c, 190, 0, 22, 19, col);
    oval(c, 196, 0, 8, 6, '#78365124');
    c.rotate(TAU / 36);
  }
  oval(c, 0, 0, 186, 186, col, '#ef9d9e72', 2);
  c.setLineDash([4, 7]);
  arc(c, 0, 0, 175, 0, TAU, '#c2697263', 2.2);
  c.restore();
}
export function tabletop(f: Shot, evening = false) {
  const { c, t, u } = f;
  if (evening) field(c, '#ffe1b6', '#faab8f', '#c96278');
  else field(c, '#fff5dd', '#ffdeaf', '#ffa993');
  print(c, '#b94d6c17', 9, -0.42);
  place(c, 640 - (evening ? 140 : -80) * (u - 0.5), 352 - 55 * u, evening ? 0.15 : -0.16, 1.75 + 0.18 * u, 1.04 + 0.17 * u);
  c.translate(-640, -400);
  lace(c, 654, 397, 393, evening ? '#ffbc91' : '#ffecc9');
  lace(c, 654, 397, 379, evening ? '#ffd5ab' : '#fff5e0');
  for (const [i, [x, y]] of seats.entries()) {
    ring(c, x, y, 82 + 6 * hash(i), 1.05, evening ? '#a5465a72' : '#c277527e', i === 5, t);
    if (i !== 5) oval(c, x + 56, y + 59, 4, 4, '#b94f5633');
  }
  for (const [x, y, a] of [[405, 526, -0.64], [436, 604, 0.34], [864, 284, 0.18], [798, 300, -0.85]]) {
    foldHeart(c, x, y, 9 + x % 9, a, 0.1, x < 600 ? pink : peach, x < 600 ? gum : gold);
  }
  c.restore();
  const q = (evening ? -1 : 1) * (t % 20) * 18;
  for (let i = -2; i <= 3; i++) {
    const x = 450 + i * 430 + q;
    light(c, x, 400, evening ? -0.91 : 0.48, '#fff5c4');
    light(c, x - 205, 82, evening ? -0.91 : 0.48, evening ? '#7e374f' : '#ffb57e');
  }
  if (!evening) {
    // 앞쪽 종이는 더 빨리 지나가고, 종이컵 본체는 다음 컷까지 보이지 않는다.
    place(c, -370 + 52 * u, 728 - 78 * u, -0.48, 1);
    for (let i = 0; i < 9; i++) oval(c, 38 + i * 66, 0, 34, 43, pink);
    c.fillStyle = pink;
    c.fillRect(-100, 0, 700, 550);
    printEdge(c);
    foldHeart(c, 385, 96, 37, 0.28, 0, '#b92f55', '#dc4267');
    c.restore();
    foldHeart(c, 1190 - u * 41, 42 - u * 13, 98, 0.48, 0.37, mint, '#aee7ce');
  }
  dust(c, t, '#ffffedb0', 21);
}

function printEdge(c: C) {
  c.setLineDash([10, 7]);
  poly(c, [[-20, 13], [650, 13]], undefined, '#ffdec5', 2);
}

/** 화면 안과 실제 재생 전 표지에 공용으로 쓰는 제목. */
export function title(f: Shot) {
  const { c, t, age, pulse } = f;
  const swing = Math.sin(age * 5 - 0.22);
  field(c, '#fff8d8', '#ffe2af', '#ffba92');
  print(c, '#ed667829', 12, -0.36, age * 35);
  light(c, 184 + age * 800, 486, 0.48, '#ffffef');
  for (let i = 0; i < 16; i++) {
    const x = hash(i + 15) * 1280, y = 680 - (t * 75 + 701 * hash(i + 42)) % 820;
    const outside = x < 70 || x > 1210;
    fade(c, outside ? 1 : 1 - step(6, 71, y) + step(408, 471, y));
    if (i % 3) foldHeart(c, x, y, 14 + 32 * hash(46 + i), Math.sin(t + i), t * 2 + i, i % 2 ? pink : mint, cream);
    else sparkle(c, x, y, 18 + pulse * 15, white);
    c.restore();
  }
  for (let side = -1; side <= 1; side += 2) {
    place(c, side === -1 ? 70 : 1210, side === -1 ? 627 : 587, -0.15 + swing * 0.09, side, 1);
    foldHeart(c, 0, 0, 84 + 12 * pulse, 0.34, t * 0.8, side < 0 ? pink : mint, white);
    foldHeart(c, -192, 10, 34, -0.5, t * 2, berry, gum);
    c.restore();
  }
  wordmark(f, swing);
  const x = 703 + 22 * swing;
  const y = 422 + Math.sin(age * 6.8) * 14 + 12 * Math.sin(age * 5) ** 2;
  const hang = P({ la: [-2.99, -3], ra: [2.99, 3], ll: [-0.26, -0.53 + swing * 0.31], rl: [0.26, 0.37 + swing * 0.28] });
  const a = 0.24 * swing;
  place(c, x, y, a, 1);
  const at = girl(f, 0, 178, 166, hang, { groove: 0, wind: -0.25 * swing, front: 'both' });
  c.restore();
  const grip = ([px, py]: XY): XY => [
    x + Math.cos(a) * px - Math.sin(a) * py,
    y + Math.sin(a) * px + Math.cos(a) * py,
  ];
  const l = grip(at('lhand')), r = grip(at('rhand'));
  thread(c, { a: [-24, 406], b: l, sag: 11, amp: 4, phase: t, width: 5, ink: berry });
  thread(c, { a: l, b: r, sag: 3, width: 4.5, ink: berry });
  thread(c, { a: r, b: [1310, 308], sag: 9, amp: 5, phase: t, width: 5, ink: berry });
  knot(c, (l[0] + r[0]) / 2, (l[1] + r[1]) / 2 + 3, 0.29, a, berry);
}

export function intro(f: Shot) {
  const { c, n, t, u, bass, voice } = f;
  if (n === 1) {
    tabletop(f);
  } else if (n === 2) {
    field(c, cream, '#ffdbad', '#ffad89');
    light(c, 380 + u * 90, 560, 0.5, white);
    poly(c, [[-30, 440], [1320, 330], [1320, 800], [-30, 800]], grad(c, 0, 385, 0, 730, white, '#ffdbb2'));
    print(c, '#aa56541c', 8);
    const x = 606 + u * 72, r = 297 + u * 46;
    const lift = 32 + u * 55 + 11 * Math.sin(u * 5);
    contact(c, x + 60, 604, r * 1.6 - lift, 76, 0.3);
    ring(c, x, 604, r * 0.69, 0.25, '#ed8e6790', true, t);
    cup(c, x, 620 - r * 1.72 - lift, r, 0.03 - u * 0.15, pink, t, 0.2);
    dust(c, t, '#fffdf2d4');
  } else if (n === 3) {
    const hits = bell(t - 3.76) + 1.3 * bell(t - 4.12) + 2 * bell(t - 4.47);
    const pierce = step(4.38, 4.52, t);
    const dive = clamp((t - 4.62) / 3.25) ** 3;
    const x = 640 - 16 * Math.sin(t * 3) * hits;
    field(c, '#ffb492', '#f86183');
    place(c, x, 355 + 7 * hits, -0.29 + u * 0.64, 1 + dive * 15);
    well(c, 0, 0, 313 - hits * 15 + 38 * u, 0.97 - hits * 0.06, t, false);
    c.save();
    c.setLineDash([2, 11]);
    arc(c, 0, 0, 219 - hits * 12, 0, TAU, '#cf78578a', 4.5);
    c.restore();
    for (let i = 0; i < 6; i++) {
      const a = i * TAU / 6 + 0.25;
      foldHeart(c, Math.cos(a) * 221, Math.sin(a) * 221, 14 - 2 * Math.sin(i + t * 4), a + Math.PI / 2, 0, berry, pink);
    }
    oval(c, 0, 0, 27, 26, '#fff0d8');
    for (const [i, time] of [3.75, 4.1, 4.45].entries()) {
      const a = clamp((t - time) / 0.54);
      fade(c, (1 - a) * 0.9);
      arc(c, 0, 0, 10 + 180 * a, 0, TAU, i === 2 ? berry : pink, 8 - 6 * a);
      c.restore();
    }
    oval(c, 0, 0, 9 + 46 * pierce + hits * 8, 8 + 46 * pierce, grad(c, 0, -40, 0, 43, plum, '#913057'), '#e58065', 3);
    if (pierce) {
      c.save();
      c.clip();
      thread(c, { a: [-68, -47], b: [56, 25 - 12 * u], sag: 19 - 9 * u, width: 5 + 2 * voice, ink: peach });
      knot(c, -3 + 2 * u, 3 - 2 * bell(t - 7.77, 0.06), 0.18 + u * 0.11, 0.2 * t, '#ffb980');
      c.restore();
    }
    c.restore();
  } else if (n === 4) {
    field(c, plum, '#913057');
    const tap = bell(t - 7.77, 0.047) + bell(t - 7.97, 0.05) + 1.35 * bell(t - 8.17, 0.05);
    const x = 538 + 133 * u, y = 369 - 70 * tap;
    thread(c, { a: [-64, -40], b: [x, y], sag: 94 - 80 * u, width: 34, ink: peach });
    thread(c, { a: [x, y], b: [1340, 510], sag: -90 * u, width: 34, ink: peach });
    knot(c, x, y, 4.2 - 2.8 * u + tap, 1.56 - u * 1.77, peach);
  } else if (n === 5) {
    title(f);
  } else {
    field(c, '#ffdaa9', '#ff95a2', '#ee5b81');
    print(c, '#fff5c950', 14, 0.13, -t * 30);
    const stops = [9.68, 10.05, 10.41, 11.37, 11.92, 12.7];
    const travel = (t - 9.6) / 3.1;
    const z = step(13, 14.7, t) ** 2 * 4;
    place(c, 640, 338, -0.115 + 0.028 * Math.sin(t * 3), 1 + z);
    c.fillStyle = grad(c, 0, -80, 0, 350, cream, '#ffdaaa');
    c.fillRect(-920, 48, 1840, 378);
    poly(c, [[-920, 242], [920, 242]], undefined, '#a7465a', 8);
    poly(c, [[-920, 261], [920, 261]], undefined, white, 7);
    const cx = 5 * (travel < 0.8 ? travel : 0.8 + 0.2 * (1 - Math.exp(-5 * (travel - 0.8))));
    thread(c, { a: [-930, 140], b: [900, 144], amp: 20 * voice, phase: t * 2, width: 7 });
    stops.forEach((at, i) => {
      const x = (i - cx) * 547;
      if (Math.abs(x) > 990) return;
      const hit = bell(t - at, 0.12);
      const k = Math.sin((t - at) * 15) * Math.exp(-Math.max(t - at, 0) * 2.7) * step(-0.15, 0, t - at);
      contact(c, x + 17, 170, 174 - hit * 65, 43);
      const y = -134 - hit * 80 - k * 25 - (voice * 32 + 10 * bass);
      cup(c, x, y, 163 + 5 * k, 0.17 * k - 0.05 + voice * 0.14, colors[i], t);
      if (hit > 0.01) sparkle(c, x + 158, y - 45, hit * 42, white);
    });
    c.restore();
    dust(c, t, '#fff9d3bf', 14);
  }
}
