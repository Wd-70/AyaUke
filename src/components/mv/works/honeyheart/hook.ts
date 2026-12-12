import { clamp, hash, lerp, TAU } from '../../engine';
import { drawHeart3d } from '../kawaikute/heart3d';
import { P } from '../kawaikute/aya';
import { joints } from '../odo/pose';
import { action, blend, cheekDance, cheeks, forearm, girl, give, handCenter, listen, overhead } from './aya';
import {
  arc, bell, berry, clip, cream, dust, fade, field, foldHeart, gold, grad, gum, heart,
  mint, oval, peach, pink, place, plum, poly, pop, print, ribbon, sparkle, step, white, type Shot, type XY,
} from './kit';
import { book, lettering, words } from './lettering';
import { confetti, contact, cup, cupBase, knot, thread, well } from './paper';

/** 인쇄면을 따라 움직이는 큰 한글. 단어 하나를 두 번 그리지 않는다. */
function rush(f: Shot) {
  const { c, t, u, age, at } = f;
  const rush = step(50.65, 51.35, t);
  const boom = bell(t - 52.52, 0.11);
  field(c, '#ff916e', '#fc5675');
  print(c, '#8e1f4934', 15, -0.26, -age * 98);
  const second = t >= at(13, 1);
  const rect = second ? -1 : 1;
  place(c, 640, 359, -0.17 + 0.07 * u, 1);
  c.fillStyle = grad(c, -750, 0, 770, 0, gold, cream, '#ffe4a4');
  c.fillRect(-820, -173, 1640, 344);
  for (let i = 0; i < 4; i++) {
    const y = (i % 2 ? 1 : -1) * (178 + i * 11);
    poly(c, [[-800, y], [800, y]], undefined, i < 2 ? plum : cream, 5);
  }
  for (let i = 0; i < 16; i++) {
    const x = ((i * 367 + age * 536 * rect + 1620) % 1620) - 811;
    const y = (i % 2 ? 1 : -1) * (257 + 54 * hash(i));
    if (i % 3 === 0) foldHeart(c, x, y, 42, i, age * 3, berry, gum);
    else sparkle(c, x, y, 13 + 25 * hash(i), white, -0.13);
  }
  const text = f.lines[12].ja[second ? 1 : 0].text.trim();
  const lead = text.slice(0, -2).trim();
  const end = text.slice(-2);
  const shift = second ? step(52.16, 52.55, t) : rush;
  const dx = (1 - step(-0.24, 0.27, t - at(13, second ? 1 : 0))) * -200;
  lettering(f, lead, -210 + dx - 24 * shift, -3, 138 - 16 * shift, 589, { ink: plum, shadow: gum, edge: white });
  if (!second) thread(c, { a: [219 + 110 * shift, 43], b: [797, 45], width: 11, amp: 21, phase: age * 2, cycles: 3, ink: berry });
  const k = second ? 1 - 0.19 * boom : 1 + 0.12 * Math.sin(shift * Math.PI);
  lettering(f, end, 259 + 58 * shift, -10 + 11 * boom, 215 + 85 * shift, 412, {
    ink: pink, edge: white, shadow: plum, depth: 19, sx: k, sy: 1 + 0.17 * boom,
  });
  c.restore();
  if (second) confetti(c, t - 52.36, 982, 342, 23, 1.1);
}

function soft(f: Shot) {
  const { c, t, beat, pulse, u, at } = f;
  const b = beat - 140;
  const response = t >= at(14, 1);
  field(c, '#ffbb99', '#ff7588');
  print(c, '#fff6c857', 15, -0.18, t * 29);
  for (let i = 4; i >= 0; i--) {
    const size = 435 + 76 * i - u * 95 + 18 * pulse;
    heart(c, 640, 393, size, i % 2 ? '#ffd1b9' : '#ffe8c9', '#fff6e1', 4);
  }
  const h = 804 + u * 121;
  const atPoint = girl(f, 640, 890 + u * 101, h, cheekDance(b), { front: 'both', wind: -0.04, outline: 0.006 });
  const a = atPoint('lhand'), z = atPoint('rhand');
  const [x, y] = handCenter(a, z);
  const k = step(0.95, 2.14, b);
  if (b < 4.5) {
    fade(c, 1 - step(3.4, 4.5, b));
    const r = 36 + 38 * k + 4 * pulse;
    const cy = Math.max(y + 42, 379);
    if (k < 1) {
      oval(c, x, cy, r, r * 0.7, cream, plum, 4);
      oval(c, x, cy, r - 6, r * 0.7 - 6, pink);
    }
    if (k > 0) {
      const ok = drawHeart3d(c, x, cy, r * k * 1.84, {
        style: 'toon', color: '#fa527d', shade: '#c32760', line: plum,
        rotX: -0.27, rotY: (1 - k) * 1.31 + 0.39 * Math.sin(b * 3), rotZ: 0.18 * Math.sin(b),
      });
      if (!ok) foldHeart(c, x, cy, r * k, 0.2, b);
    }
    c.restore();
  }
  if (response) {
    const yy = t - at(14, 1);
    for (let i = 0; i < 2; i++) {
      const text = f.lines[13].ja[1].text.trim().split(' ')[i];
      lettering(f, text, i ? 1070 : 212, 413 + 84 * i, 85 + 17 * bell(yy - i * 0.44), 320, {
        face: 'display', ink: berry, edge: white, shadow: plum, angle: i ? 0.17 : -0.17,
      });
    }
  } else {
    const [start, ...rest] = f.lines[13].ja[0].text.trim().split(' ');
    lettering(f, start, 269, 228, 148 - 18 * u, 274, { ink: berry, edge: white, shadow: plum, angle: -0.21 });
    lettering(f, rest[0], 1003, 234, 65, 324, { ink: plum, edge: cream, angle: 0.14 });
    lettering(f, rest[1], 989, 335, 100, 242, { ink: pink, edge: white, shadow: plum, angle: 0.11 });
  }
  sparkle(c, 361, 130, 18 + 21 * pulse, white);
  sparkle(c, 932, 140, 20 + 13 * pulse, gold);
}

function peek(f: Shot) {
  const { c, t, at, u } = f;
  const open = step(at(15) + 0.07, at(15) + 0.96, t);
  field(c, mint, '#d4ebc9');
  print(c, '#1862523a', 12, -0.51, t * 18);
  const x = 600 + 113 * Math.sin(u * 3.6);
  const w = 55 + 513 * open;
  clip(c, x - w / 2, 0, w, 720);
  field(c, cream, '#ffb482');
  const pose = P({ ...cheeks, head: -0.19 + 0.32 * u, lean: 0.2 - 0.29 * u });
  girl(f, x - 236 * (1 - open), 1175 - 217 * open + 62 * u, 831 + u * 97, pose, { front: 'both', wind: -0.19 + 0.24 * u });
  c.restore();
  for (const s of [-1, 1]) {
    place(c, x + s * w / 2, 0, 0, s, 1);
    c.fillStyle = grad(c, 0, 0, 46, 0, white, peach, cream);
    c.fillRect(0, 0, 46, 720);
    poly(c, [[0, 0], [0, 720]], undefined, plum, 4);
    c.setLineDash([7, 8]);
    poly(c, [[21, 0], [21, 720]], undefined, '#a96659', 2.5);
    c.restore();
  }
  const part = t < at(15, 1) ? 0 : 1;
  const px = part ? x + w / 2 + 0.5 * (1280 - x - w / 2) : (x - w / 2) * 0.5;
  const [line1, ...line2] = f.lines[14].ja[part].text.trim().split(' ');
  lettering(f, line1, px, 280, 64, 231, { ink: plum, angle: -0.1, edge: cream });
  lettering(f, line2.join(' '), px, 417, part ? 57 : 149, part ? 236 : 202, { ink: berry, shadow: plum, edge: white, angle: 0.09 });
}

function send(f: Shot) {
  const { c, u, t, at } = f;
  field(c, '#ffe9b6', cream, '#ffb1a2');
  const x = 1019 - u * 74;
  const y = 211 + 21 * Math.cos(3 * t);
  const r = 78 + 12 * Math.sin(u * 4);
  const a = -0.68 + Math.cos(t * 2) * 0.08;
  const to = cupBase(x, y, r, a);
  const hx = 298 + 106 * u, hy = 514 - 31 * Math.sin(u * Math.PI);
  thread(c, { a: [hx, hy], b: to, width: 6, sag: 195 - u * 101, amp: 14 * f.voice, phase: 2 * t });
  cup(c, x, y, r, a, pink, t);
  place(c, hx - 575, hy + 331, -2.09, 3.58);
  forearm(c, 167);
  c.restore();
  knot(c, hx, hy, 1.05, t * 0.42);
  dust(c, t, white);
  const p = step(at(16, 1) - 0.1, at(16, 1) + 0.41, t);
  words(f, 452 + p * 47, 247, 81, 763, { ...book, angle: -0.17, active: berry });
}

export function callAndReply(f: Shot, row: number, x: number, y: number, w: number, dark = false) {
  const { t, at } = f;
  const k = t < at(row, 1) ? 0 : 1;
  const [lead, ...tail] = f.lines[row - 1].ja[k].text.trim().split(' ');
  const age = t - at(row, k);
  const angle = k ? 0.08 : -0.11;
  place(f.c, x, y, angle, 0.93 + 0.07 * pop(age + 0.06, 0.32));
  const accent = dark ? mint : pink;
  lettering(f, lead, 0, -82, 146, w, { face: 'display', ink: accent, edge: dark ? plum : white, shadow: plum });
  const latin = tail[0].startsWith('honey');
  if (latin) {
    lettering(f, tail[0], 0, 51, 91, w, { ink: dark ? white : plum, edge: dark ? plum : white });
  }
  lettering(f, tail.slice(latin ? 1 : 0).join(' '), 0, latin ? 151 : 71, 78, w, { ink: dark ? white : berry, edge: dark ? plum : white });
  f.c.restore();
}

function solo(f: Shot) {
  const { c, t, n, at, u, pulse } = f;
  const high = n === 25;
  const x = high ? 345 : 930;
  const k = high ? step(0.44, 1, u) : 0;
  field(c, high ? '#ffcb84' : '#f87f95', high ? '#ff9d86' : '#d33c66');
  for (let i = -3; i < 8; i++) {
    const y = i * 165 + (t * 97) % 165;
    poly(c, [[-50, y], [1350, y - 351]], undefined, '#fff1b828', 83);
  }
  place(c, x, 290, 0, 1 + 1.56 * k);
  const offsetX = high ? -90 * k : 0;
  oval(c, 0, 0, 306, 306, cream, white, 8);
  oval(c, 0, 0, 273, 273, undefined, high ? gold : gum, 3);
  const h = 447 + 25 * Math.sin(u * 3.1);
  const y = 551 - 269 + 165 * k;
  cup(c, 0, y, 219, 0, high ? pink : mint, t, 0.21);
  oval(c, 0, y, 208, 43, cream, plum, 2);
  contact(c, 0, y, 103, 24);
  const pose = high ? blend(cheeks, overhead, step(at(19, 1) - 0.3, at(19, 1) + 0.29, t)) :
    blend(listen, give, 1 - Math.abs(2 * step(0, 1.03, u) - 1));
  girl(f, offsetX, y - 10, h, pose, { front: 'both', wind: 0.043 * Math.cos(t * 5), flip: !high, groove: 1 });
  c.restore();
  for (let i = 0; i < 9; i++) {
    const a = t * 0.3 + i * TAU / 9;
    sparkle(c, x + 306 * Math.cos(a), 290 + 306 * Math.sin(a), 21 + 12 * pulse, white, a);
  }
  callAndReply(f, high ? 19 : 17, high ? 904 : 356, 323, 508);
}

function landing(i: number, f: Shot) {
  const age = f.t - f.at(18, i);
  const hit = bell(age - 0.11, 0.086);
  const spring = i === 2 ? bell(f.t - f.at(18, 3) - 0.13, 0.16) : 0;
  return { x: 250 + i * 390, y: 470 + 29 * hit - 83 * spring, hit, age };
}

/** 옆모습으로 세 번 디딘다. 접점이 내려가는 만큼 신발도 내리고 지지발을 바꾼다. */
function stepAndJump(f: Shot) {
  const { c, t, at } = f;
  const i = t < at(18, 1) ? 0 : 1;
  const a = landing(i, f), b = landing(i + 1, f);
  const s = step(at(18, i) + 0.115, at(18, i + 1) - 0.008, t);
  const travel = Math.sin(Math.PI * s);
  const x = lerp(a.x, b.x, s);
  const from = at(18, 3);
  const p = clamp((t - from + 0.08) / Math.max(0.21, at(19) - from + 0.08));
  const turn = step(0, 0.45, p);
  const air = Math.sin(p * Math.PI);
  const y = lerp(a.y - 72 + 8 * a.hit, b.y - 72 + 8 * b.hit, s);
  const h = 764;
  const down = P({ face: 1, ll: [0.16, -0.16], rl: [-0.12, -0.86], la: [-0.5, 0.1], ra: [0.62, 0.88], lean: 0.11 });
  const next = P({ ...down, ll: down.rl, rl: down.ll, la: down.ra, ra: down.la });
  const stride = P({ face: 1, ll: [-0.24, -0.61], rl: [0.67, -0.05], lean: 0.11 });
  const lift = P({ ...overhead, ll: [-0.33, -0.5], rl: [0.24, 0.37], heel: [0.64, 0], bend: [0.22, 0.1] });
  const skipping = action(s, [[0, i ? next : down], [0.51, i ? { ...stride, ll: stride.rl, rl: stride.ll } : stride], [1, i ? down : next]]);
  const pose = blend(skipping, blend(lift, cheeks, step(0.58, 1, p)), turn);
  const j = joints(pose, true);
  const toeY = Math.max(j.lf[1] + 0.026, j.rf[1] + 0.026, j.lt[1] + 0.023, j.rt[1] + 0.023);
  const liftY = travel * 78 + air * 126;
  contact(c, x, y + 6, h * 0.106, 20, 0.41 - 0.24 * Math.max(air, travel));
  girl(f, x, y - h * toeY - liftY, h, pose, { groove: 0, front: turn > 0.4 ? 'both' : 'left', wind: -0.19 * travel + air * 0.1 });
  if (turn > 0) {
    for (let i = 0; i < 6; i++) {
      const a = i * 2.26 + p * 1.2;
      const r = (394 + 136 * p) * turn;
      sparkle(c, x + r * Math.cos(a), -99 + r * 0.78 * Math.sin(a), 51 * air, i % 2 ? pink : white, a);
    }
  }
}

function clicks(f: Shot) {
  const { c, t, at, pulse } = f;
  field(c, cream, '#ffda99');
  print(c, '#ee81543c', 11, -0.31, t * 64);
  // 도약에 맞춰 접점·신발·그림자 전체에서 빠진다. 인물 자체의 크기는 일정하다.
  const pull = step(at(18, 3) - 0.06, at(18, 3) + 0.401, t);
  const tail = step(at(18, 3) + 0.412, at(19) + 0.2, t);
  place(c, 1030 - 209 * pull - 39 * tail, 470 + 77 * pull - 9 * tail, 0, 1 - 0.524 * pull + 0.018 * tail);
  c.translate(-1030, -470);
  const points: XY[] = [[-1100, 479], [2220, 479]];
  ribbon(c, points, 38, berry, cream);
  for (let i = 0; i < 3; i++) {
    const { age, x, y, hit } = landing(i, f);
    if (i === 2 && y < 440) {
      thread(c, { a: [x - 58, 470], b: [x + 64, 470], sag: y - 454, width: 17, ink: gold, edge: plum });
    }
    const on = age >= 0;
    if (on) {
      fade(c, 1 - step(0.13, 0.55, age));
      const r = 95 + 123 * clamp(age / 0.55);
      oval(c, x, y, r, r * 0.62, undefined, berry, 4);
      c.restore();
    }
    oval(c, x, y + 14, 149, 72, plum);
    oval(c, x, y, 149, 72 - hit * 8, on ? [pink, mint, gold][i] : cream, plum, 4);
    if (on) lettering(f, f.lines[17].ja[i].text.trim(), x, y, 50 + 14 * hit, 247, { ink: plum, face: 'display', angle: -0.11 });
    else heart(c, x, y, 17 + pulse * 6, gum);
  }
  stepAndJump(f);
  c.restore();
  if (t >= at(18, 3)) {
    const age = t - at(18, 3);
    const y = 356 - 99 * pop(age, 0.46) + 35 * tail;
    const x = 381 - 56 * tail;
    const size = 58 + 29 * pop(age, 0.39) - 7 * tail;
    const ink = grad(c, x - 260, y, x + 230, y, '#ffabc1', '#fe806f');
    place(c, x, y, -0.13, 0.72 + 0.28 * pop(age, 0.35));
    oval(c, -5, 11, 313, 104, plum);
    oval(c, 0, 0, 313, 104, ink, plum, 5);
    oval(c, 0, 0, 299, 89, undefined, cream, 2);
    words(f, 0, 0, size, 512, { from: 3, active: plum, edge: white, shadow: berry });
    sparkle(c, 266, -58, 16 + 21 * f.pulse, white, 0.14);
    c.restore();
  }
}

export function hook(f: Shot) {
  const { c, n, t, at, u, bass } = f;
  switch (n) {
    case 19: return rush(f);
    case 20: return soft(f);
    case 21: return peek(f);
    case 22: return send(f);
    case 23:
    case 25: return solo(f);
    case 24: return clicks(f);
  }
  field(c, pink, berry);
  const dive = step(at(20, 1), at(21) + 0.41, t) ** 2;
  const size = 238 + u * 107 + 2031 * dive + 9 * bass;
  place(c, 635, 348, -0.08 + u * 1.02, 1);
  well(c, 0, 0, size, lerp(0.91, 1.29, u), t, true, berry);
  arc(c, 0, 0, size * 0.42, 0.44 + 2 * u, 1.8 + 2 * u, gold, 3.2);
  c.restore();
  words(f, 640, 362, 64 + 48 * u, 404 + 469 * u, { rows: [1, 1], edge: plum, ink: cream, active: white, angle: -0.09 });
}
