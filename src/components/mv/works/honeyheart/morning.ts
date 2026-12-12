import { clamp, hash, TAU } from '../../engine';
import { pencil, wash, washBackdrop } from '../../paint';
import { P } from '../kawaikute/aya';
import { girl, walking } from './aya';
import {
  arc, bell, berry, cream, dust, field, foldHeart, frac, glow, gold, grad, gum,
  light, mint, oval, paint, peach, pink, place, plum, poly, print, sparkle, step, white,
  type C, type Shot, type XY,
} from './kit';
import { book, words } from './lettering';
import { confetti, cup, knot, onThread, ring, slip, spring, thread, type Thread } from './paper';

function sky(f: Shot, drift: number) {
  const { c, t } = f;
  const bg = washBackdrop('honeyheart-morning', 1510, 855, '#fff4dc', [
    { color: '#89d6d2', x: 470, y: 50, d: 760, aspect: 1.9 },
    { color: '#fdb682', x: 1312, y: 756, d: 707, aspect: 1.7 },
    { color: '#ffb19d', x: 114, y: 725, d: 534, aspect: 1.4 },
    { color: '#ffebac', x: 890, y: 399, d: 281 },
  ]);
  c.drawImage(bg, -45 - drift * 86, -36 + 20 * Math.cos(t));
  for (let i = 0; i < 9; i++) {
    const y = 31 + (i * 177) % 684 + 14 * Math.sin(t * 1.6 + i);
    const x = frac(i * 0.717 + 0.045 - t * 0.031) * 2010 - 370;
    const w = 194 + hash(i + 17) * 121;
    c.beginPath();
    c.moveTo(x - w, y);
    c.bezierCurveTo(x - w, y - 42, x - 100, y - 51, x - 91, y - 46);
    c.bezierCurveTo(x - 85, y - 122, x + 85, y - 102, x + 99, y - 28);
    c.bezierCurveTo(x + 140, y - 43, x + w, y - 19, x + w, y + 6);
    c.quadraticCurveTo(x + 20, y + 27, x - w, y);
    paint(c, '#fffaf05b', '#fffaf0ac', 2);
    pencil(c, [[x - w * 0.73, y + 13], [x - 20, y + 18], [x + 83, y + 16]], 1, { color: '#bf7357', alpha: 0.31, width: 1.7, seed: i });
  }
  light(c, 984 - t * 3, 314, 0.39, '#fff8d4');
  dust(c, t, '#fffdf5e0', 35);
}

function curtain(f: Shot) {
  const { c, t, u, at } = f;
  sky(f, u);
  const x = 781 - u * 120;
  const k = step(at(1, 1) - 0.14, at(1, 1) + 0.69, t);
  const open = 5 + 517 * k + u * 115;
  for (const s of [-1, 1]) {
    place(c, x + s * open, 360, s * (0.05 + k * 0.13), s, 1);
    c.fillStyle = grad(c, 0, 0, 861, -90, '#ffc997', '#fff3d8', '#ffe6c2', '#ffa890');
    c.fillRect(0, -610, 970, 1220);
    for (let i = 0; i < 10; i++) {
      const a = i * 94 + 26;
      poly(c, [[a, -503], [a - 8, 518]], undefined, '#ba6e5840', 1.6);
    }
    const pts: XY[] = [[0, -470], [0, 470]];
    pencil(c, pts, 1, { color: berry, width: 3 });
    poly(c, [[20, -500], [20, 500]], undefined, '#fffff0', 6);
    c.setLineDash([9, 9]);
    poly(c, [[43, -503], [43, 522]], undefined, '#d56f64', 2);
    c.restore();
  }
  oval(c, x, 356, 441, 455, glow(c, x, 356, 438, '#fffbe7e1', '#fff3c900'));
  sparkle(c, x - 30, 180, 36 + 73 * bell(t - at(1, 1), 0.15), white);
  if (t < at(1, 1)) words(f, 410, 360, 84, 574, { ...book, to: 1 });
  else words(f, x, 365, 83, 531 + 324 * k, { ...book, from: 1 });
  thread(c, { a: [-15, 702 - 64 * k], b: [1300, 712 - 228 * k], sag: 63, ink: berry, width: 4 });
}

function crossing(f: Shot) {
  const { c, t, n, u, beat, at } = f;
  const low = n === 9;
  sky(f, u);
  const start = at(n === 8 ? 2 : 3);
  const x = (low ? 288 : 236) + u * (low ? 788 : 782);
  const sag = (low ? 47 : 74) + 9 * f.pulse;
  const w: Thread = low
    ? { a: [-80, 169], b: [1360, 397], width: 15, sag, ink: berry }
    : { a: [-80, 547], b: [1360, 391], width: 6, sag, ink: berry };
  const pos = (x + 80) / 1440;
  const y = onThread(w, pos)[1];
  const h = low ? 1090 + 173 * u : 356 + 34 * Math.sin(u * 3);
  const pose = walking(beat * (low ? 0.5 : 0.82));
  const tilt = Math.atan2(w.b[1] - w.a[1] + 4 * (1 - 2 * pos) * sag, 1440);
  place(c, x, y, tilt, 1);
  girl(f, 0, -0.02 * h, h, pose, { groove: 0, wind: -0.29, front: 'left' });
  c.restore();
  thread(c, w);
  for (let i = 0; i < 5; i++) {
    const q = frac(1 + i / 5 - (t - start) * (low ? 0.28 : 0.067));
    const [xx, yy] = onThread(w, q);
    const s = low ? 1.12 : 0.48;
    knot(c, xx, yy, s * 0.46, 0.22 * Math.sin(t * 6 + i));
    foldHeart(c, xx, yy + s * 48, 22 * s, 0.3 * Math.sin(i + t * 5), q * TAU, i % 2 ? pink : mint, cream);
  }
  if (low) {
    words(f, 621 - u * 78, 558, 72, 996, { ...book, angle: 0.076 });
  } else if (t < at(2, 1)) {
    words(f, 925, 218, 66, 488, { ...book, angle: -0.09, to: 1 });
  } else {
    words(f, 369, 334, 74, 493, { from: 1, face: 'display', angle: -0.12, shadow: white });
    for (const [i, when] of [at(2, 1) + 0.2, at(2, 1) + 0.59].entries()) {
      const bounce = bell(t - when, 0.14);
      sparkle(c, x + (i ? 64 : -65), y - 33 - 46 * bounce, 34 * bounce, berry, 0.15);
    }
  }
}

function clouds(f: Shot) {
  const { c, t, n, u, voice } = f;
  field(c, cream, '#ffeddf', '#ffd9ab');
  const x = 790 - u * 118;
  const y = 335;
  if (n === 10) {
    sky(f, u);
    girl(f, 300 - 109 * u, 1442 + u * 167, 1143 + 187 * u, P({ face: 0.55, head: -0.26, lean: -0.04 }), { groove: 0.13, wind: -0.18 });
    for (let i = 0; i < 3; i++) {
      oval(c, 452 + 46 * i, 319 - i * 41 + 8 * Math.sin(t * 4 + i), 9 + i * 5, 7 + i * 5, white, '#ca745ba6', 2);
    }
    const r = 282 + 31 * u + 14 * voice;
    place(c, x + 92, 228 + 12 * Math.sin(t * 3), -0.16 + 0.12 * u, 1, 0.58);
    oval(c, 3, 11, r, r, peach, plum, 3);
    oval(c, 0, 0, r, r, white, berry, 4);
    oval(c, 0, 0, r - 17, r - 17, cream, gum, 5);
    c.restore();
    words(f, x + 92, 232, 77, 427, book);
    return;
  }
  const radius = 239 + 32 * u;
  ring(c, x, y, radius, 0.79, '#cf737696', true, t);
  for (let i = 0; i < 14; i++) {
    const a = i * 0.45 - 2.4;
    const p = step(0.035 * i - 0.1, 0.45 + i * 0.037, u);
    const color = [gum, '#ff9588', '#f4769a', '#ffb8b6'][i % 4];
    const d = radius + 16 * Math.sin(i + t * 2.6);
    wash(c, 'hh-pink' + i % 4, { color, alpha: 0.043, layers: 16 }, x + Math.cos(a) * d, y + Math.sin(a) * d * 0.71, 186 + hash(i + 43) * 172, p, 0.83, 0.08 * t + a);
    sparkle(c, x + Math.cos(a) * d, y + Math.sin(a) * d * 0.71, 4 + 16 * p * hash(189 + i), white);
  }
  words(f, x, y, 62, 495, { rows: [1, 1], ...book });
}

function unfold(f: Shot) {
  const { c, t, n, u, voice, at } = f;
  const peak = 33.73;
  const jump = step(peak - 0.13, peak + 0.1, t);
  const x = 875 + 34 * Math.sin((t - 28) * 1.2);
  const base = 544 + 13 * Math.sin(3 * t);
  field(c, '#fff5e5', '#ffd9b5', '#ffa6a3');
  wash(c, 'hh-cream', { color: white, aspect: 1.5 }, 462 + 51 * u, 315, 668);
  for (let i = 0; i < 6; i++) {
    const j = hash(i + 100);
    const a = j * TAU;
    oval(c, x + 462 * Math.sin(a), 362 + 427 * Math.cos(a), 86 + 9 * Math.sin(t + i), 65, '#ffedcb7f');
  }
  thread(c, { a: [x, base], b: [x - 59, -57], amp: 21 * voice, phase: t * 1.55, width: 4 });
  const h = 63 + 210 * step(at(6), at(7) + 0.14, t) + 143 * jump + 19 * voice;
  const top = spring(c, x, base, h, t, 177 + jump * 17);
  cup(c, x + 7, base - 25, 157, -0.05, pink, t, 0.14);
  const tab = step(at(6) + 0.26, at(7) - 0.15, t);
  const a0 = 0.08 * Math.sin(t * 6);
  if (tab > 0) slip(c, top[0], top[1] - 27, 53 * tab, a0);
  if (t < peak) foldHeart(c, top[0], top[1] - 27, 52, a0, 0.13);
  if (n === 13 && t >= peak) {
    confetti(c, t - peak + 0.03, x, 276, 32, 0.91, -24);
    const a = clamp((t - peak) / 1.5);
    const r = 52 + a ** 2 * 169;
    foldHeart(c, top[0] - a * 171, top[1] - 27 + 437 * a * a - 96 * Math.sin(a * 4), r, a0 - a, 0.13 + a * 3.5);
  }
  words(f, 365, 323 + 12 * Math.sin(t * 3), n === 12 ? 77 : 68, 547, { ...book, rows: [1, 1], angle: -0.09 });
  dust(c, t, white, 17);
}

/** 방송의 보라색 마이크를 금속 망과 띠, 길게 잡은 소매로 그린다. */
function microphone(c: C) {
  poly(c, [[-75, 0], [74, 0], [53, 480], [-53, 480]], grad(c, -78, 0, 74, 0, '#665199', '#b697f9', '#735593', '#43315a'), plum, 6);
  oval(c, 0, -71, 116, 125, grad(c, -110, -94, 106, -46, '#8b7ac8', '#c9bbfa', '#8d72cf', '#463970'), plum, 6);
  c.save();
  c.clip();
  for (let i = -17; i < 18; i++) {
    const y = -69 + i * 15;
    for (const sign of [-1, 1]) poly(c, [[-126, y + sign * 81], [126, y - sign * 81]], undefined, '#33236096', 2.2);
  }
  c.restore();
  for (const y of [-52, 37, 58]) {
    const d = y < 0 ? 119 : 81;
    poly(c, [[-d, y], [d, y], [d, y + 16], [-d, y + 16]], grad(c, -d, 0, d, 0, '#cb8432', white, gold, '#bb642d'), plum, 4);
  }
  // 마이크를 쥔 손은 손등·손가락·엄지를 한 외곽선으로 잇는다.
  c.beginPath();
  c.moveTo(-300, 388);
  c.lineTo(-125, 195);
  c.bezierCurveTo(-122, 110, -94, 78, -49, 87);
  c.lineTo(64, 124);
  c.bezierCurveTo(101, 138, 98, 164, 76, 175);
  c.quadraticCurveTo(100, 210, 73, 225);
  c.quadraticCurveTo(95, 256, 66, 269);
  c.quadraticCurveTo(67, 302, 32, 300);
  c.lineTo(-64, 292);
  c.lineTo(-179, 499);
  c.closePath();
  paint(c, '#ffdfce', plum, 6);
  for (let i = 0; i < 3; i++) {
    const y = [175, 225, 269][i];
    c.beginPath();
    c.moveTo([76, 73, 66][i], y);
    c.quadraticCurveTo(23, y - 14, -29, y - 17);
    paint(c, undefined, '#dc907c', 5);
  }
  poly(c, [[-301, 271], [-100, 418], [-525, 1021], [-743, 887]], white, plum, 6);
  poly(c, [[-301, 271], [-100, 418], [-128, 455], [-329, 308]], gold, plum, 5);
}
export function morning(f: Shot) {
  const { c, n, u, t, at } = f;
  if (n === 7) curtain(f);
  else if (n <= 9) crossing(f);
  else if (n <= 11) clouds(f);
  else if (n <= 13) unfold(f);
  else {
    field(c, '#ffdaae', '#ffb8b6');
    print(c, '#fff3d95e', 13, -0.32, t * 20);
    const beat = bell(t - at(8) - 0.23) + 0.65 * bell(t - at(8) - 0.61);
    place(c, 797 + 53 * u, 264 + 16 * Math.sin(t * 3), 0.27 - 0.1 * u, 1.06 + 0.19 * u);
    microphone(c);
    foldHeart(c, -94 - beat * 55, 104 - beat * 98, 44 + beat * 11, -0.62 + beat * 0.44, beat * 0.73, berry, pink);
    c.restore();
    const beatY = 275 - 27 * beat;
    words(f, 338, beatY, 77, 541, { ...book, angle: -0.12 });
    for (let i = 0; i < 2; i++) {
      const r = 35 + 17 * i + beat * 19;
      arc(c, 579, beatY - 63, r, -1.36, -0.45, i ? berry : white, 4.3);
    }
    const q = step(0.73, 1, u);
    if (q) arc(c, 700, 402, 35 + 943 * q, -1.9, 1.2, berry, 8);
  }
}
