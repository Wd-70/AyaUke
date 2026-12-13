import { hash, lerp, TAU } from '../../engine';
import { P } from '../kawaikute/aya';
import { drawHeart3d } from '../kawaikute/heart3d';
import { girl, listen, raised } from './aya';
import {
  bell, berry, clip, cream, dusk, dust, fade, field, foldHeart, glow, gold, grad, heart,
  lagoon, light, mint, oval, paint, peach, pink, place, plum, poly, pop, print,
  sparkle, step, white, type C, type Shot,
} from './kit';
import { darkType, lettering, words } from './lettering';
import { cup, onThread, slip, thread, type Thread } from './paper';

/** 겉을 코팅한 한 알. 실에서 떨어지는 순간부터 관객을 향해 회전한다. */
function sweet(c: C, x: number, y: number, r: number, turn: number, a: number) {
  const ok = drawHeart3d(c, x, y, r * 2, {
    style: 'gloss', color: '#f42a65', rotY: turn, rotZ: -a,
    rotX: 0.08 + 0.24 * Math.sin(turn), iridescence: 0.83,
  });
  if (!ok) foldHeart(c, x, y, r, a, turn, '#dd2759', '#ff83a0');
}
function flash(f: Shot) {
  const { c, t, at, u, age, voice } = f;
  const slide = step(at(33, 1) - 0.14, at(33, 1) + 0.59, t);
  const punch = step(112.08, 112.63, t);
  const close = 0.6 * slide + 0.4 * step(111.35, 112.62, t);
  const cord: Thread = {
    a: [-104, 153 + 407 * u], b: [1448, 523 - 267 * u], ink: mint, width: 6 + close * 7,
    amp: (16 + voice * 14) * (1 - punch), sag: 140 * (1 - u), phase: t * 1.4, cycles: 2,
  };
  const p = 0.55 + 0.11 * u - 0.43 * slide - 0.21 * punch;
  const [x, y] = onThread(cord, p);
  const r = 41 + close ** 2 * 322 + 290 * punch;
  field(c, plum, '#371e40', '#632750');
  c.fillStyle = glow(c, x, y, r + 345, '#ff9268bd', '#d8498445', '#ff967400');
  c.fillRect(0, 0, 1280, 720);
  for (let i = 0; i < 14; i++) {
    const radius = 10 + hash(i * 17) * 73;
    oval(c, hash(91 + i) * 1490 - 110 + 93 * Math.sin(i + u * 3), hash(i + 1) * 805 - 34,
      radius, radius * 0.97, i % 2 ? '#ffd88c13' : '#f5a9e21a');
  }
  dust(c, t, '#ffeebc', 43);
  thread(c, cord);
  for (let i = 1; i < 7; i++) {
    const q = p + 0.054 * i;
    if (q < 1) sparkle(c, ...onThread(cord, q), 6 + 22 * (1 - i / 7) * slide, white, u * 2);
  }
  sweet(c, x, y, r, -0.26 + TAU * slide + Math.sin(3.5 * age) * 0.37 + 0.63 * punch, 0.27 - u * 0.63);
  sparkle(c, x + 0.45 * r, y - 0.62 * r, 19 + 28 * close, white, 0.24 + 0.31 * u);
  if (t < at(33, 1)) {
    words(f, 389, 183 - u * 81, 105, 563, { to: 1, ...darkType, angle: -0.17 });
  } else {
    const line = f.lines[32].ja[1].text.trim();
    const size = 104 + 54 * bell(t - at(33, 1) - 0.28, 0.18);
    lettering(f, line.slice(0, 2), 767 + slide * 118, 165, size, 323, { ink: mint, angle: 0.09, shadow: berry, edge: plum });
    lettering(f, line.slice(2, -2).trim(), 864 + slide * 46, 313, 83, 495, { ink: cream, angle: 0.09, shadow: plum, edge: plum });
    lettering(f, line.slice(-2), 906 + punch * 106, 490, 129 + punch * 97, 441, { ink: pink, angle: -0.15, edge: white, shadow: '#971640' });
  }
  flare(f);
}
function flare(f: Shot) {
  const { c, t } = f;
  const amount = bell(t - 112.54, 0.098);
  fade(c, amount);
  light(c, 185 + (t - 112.54) * 1631, 381, 0.42, '#fff5c8');
  poly(c, [[387, -26], [40, 786]], undefined, '#fff5cd98', 5);
  sparkle(c, 285, 211, amount * 177, white, 0.42);
  c.restore();
}

/** 1절에 튀어나왔던 구멍과 실 너머의 하트가 첫 honey에 포개지고 두 번째에 다시 갈라진다. */
function focus(f: Shot) {
  const { c, u, t, age, pulse, at } = f;
  const align = step(0.3, 2.17, age);
  const release = step(at(34, 1) + 0.22, at(35) + 0.07, t);
  const x = 408 - 68 * release, y = 358 + 26 * Math.sin(age * 1.6);
  const rx = x + (1 - align) * 91 + release * 230;
  const ry = y + (1 - align) * 87 - release * 213;
  const r = 133 + 149 * (1 - align) ** 2 - 35 * release;
  field(c, '#632750', '#aa315f', '#f28a8c');
  print(c, '#ffcea13d', 16, 0.34, t * 35);
  for (let i = 0; i < 23; i++) {
    const xx = 1263 * hash(17 * i) + 75 * Math.sin(2 * u + i);
    const yy = 851 * hash(19 * i) - u * (71 + hash(i * 7) * 172);
    const rr = 11 + 49 * hash(21 * i);
    if (i % 4 === 2) foldHeart(c, xx, yy, rr, i - u * 4, i + 4 * u, mint, '#c6fff4');
    else oval(c, xx, yy, rr, rr, '#fff0e11a');
  }
  dust(c, t, cream, 21);
  thread(c, { a: [-40, 397], b: [1302, 323], ink: '#ffe6e2a8', sag: 46, width: 4 });
  sweet(c, rx, ry, r, (1 - align) * 2.79 + 2.37 * release, -0.13 - 0.41 * release);
  const p = step(-0.05, 1.28, age);
  const s = 1 + (1 - p) * 1.49;
  fade(c, step(0.07, 0.73, age));
  if (p < 0.99) c.filter = 'blur(' + ((1 - p) * 9 * c.canvas.width / 1280) + 'px)';
  slip(c, x - (1 - p) * 1013, y + 151 * release, 123 * s, -0.13 - 0.85 * (1 - p) - release * 0.61);
  c.restore();
  const a = t - at(34, 1);
  sparkle(c, rx + r * 0.62, ry - r * 0.52, 9 + pulse * 17 + 59 * bell(a), white, -0.15);
  if (a < 0) {
    const [huh, soft, last] = f.lines[33].ja[0].text.trim().split(' ');
    lettering(f, huh, 912, 186, 175 - 46 * u, 354, { ink: '#ffe393', angle: -0.17, shadow: plum });
    lettering(f, soft, 946, 345, 85, 434, { ink: cream, shadow: plum });
    lettering(f, last, 968, 483, 146, 349, { ink: mint, shadow: plum, edge: white, angle: 0.11 });
  } else {
    f.lines[33].ja[1].text.trim().split(' ').forEach((s, i) => {
      const jump = bell(a - i * 0.57, 0.15);
      lettering(f, s, 902 + 74 * i, 273 + 161 * i - 24 * jump, 109 + jump * 39, 472, {
        face: 'display', ink: i ? mint : '#ffe393', edge: plum, shadow: berry, angle: -0.15,
      });
    });
  }
  flare(f);
}

function nest(f: Shot) {
  const { c, t, u, at } = f;
  const rush = step(at(35) + 0.37, at(35, 1) + 0.06, t);
  const shut = step(0.62, 1, u);
  field(c, '#fa888e', '#ffd291');
  dust(c, t, white);
  const p = 0.08 + 0.51 * rush + 0.41 * shut;
  cup(c, 1564 - 153 * p, 86 - 376 * p, 504 + 495 * p, 0.58 - 0.25 * p, mint, t, 0.31, false);
  cup(c, 130 + 307 * p, 706 - 961 * p, 549 + 291 * p, -0.63 + 0.46 * p, plum, t, 0.31, false);
  // 컵에 안기는 동안 안쪽 인쇄면이 다음 펼침면으로 이어진다.
  const unfold = step(0.771, 1, u);
  if (shut > 0) {
    const y = 725 - 772 * shut, fold = 640 + 174 * (1 - unfold);
    c.save();
    c.beginPath();
    c.moveTo(0, y);
    c.lineTo(1280, y - 82 * shut);
    c.lineTo(1280, 730);
    c.lineTo(0, 730);
    c.clip();
    pages(c, fold);
    if (unfold > 0) {
      const py = 447 + Math.sin(t * 3) * 12;
      pointingShadow(c, fold + 241 + 404 * (1 - unfold), py + 113 * (1 - unfold), -0.26);
    }
    binding(c, fold, 12 + 155 * (1 - unfold));
    c.restore();
    poly(c, [[0, y], [1280, y - 82 * shut]], undefined, cream, 13);
  }
  const k = t < at(35, 1) ? 0 : 1;
  const line = f.lines[34].ja[k].text.trim().split(' ');
  const x = 681 - u * 83 - 281 * unfold;
  lettering(f, line[0], x, 247, 83, 440, { ink: plum, angle: 0.11, edge: white });
  lettering(f, line.slice(1).join(' '), x, 412, k ? 98 : 193 + rush * 28, 505, {
    ink: k ? cream : berry, shadow: k ? berry : plum, edge: k ? plum : white, angle: -0.14,
  });
}

function binding(c: C, x: number, bend: number) {
  c.fillStyle = grad(c, x - 93, 0, x + 136, 0, '#1c0e3400', '#34103124', '#16062364', '#3a183214', '#1c0e3400');
  c.fillRect(x - 93, 0, 229, 720);
  c.fillStyle = grad(c, x - bend, 0, x + 0.01, 0, '#ffeae300', '#ffdec260', '#ffeae300');
  c.fillRect(x - bend, 0, bend, 720);
  poly(c, [[x, 0], [x, 720]], undefined, '#58233b7a', 3);
  for (const y of [25, 662]) {
    poly(c, [[x - 2.6, y], [x - 2.6, y + 31]], undefined, '#1f123380', 7);
    poly(c, [[x, y], [x, y + 30]], undefined, '#ffdeb3c0', 3);
  }
}

/** 잡지의 왼쪽으로 손끝을 뻗는다. 손·엄지·접힌 세 손가락과 소매는 한 외곽으로 찍는다. */
function pointing(c: C, ink: string) {
  c.beginPath();
  c.moveTo(0, -11);
  c.bezierCurveTo(-1, -31, 23, -34, 62, -41);
  c.bezierCurveTo(94, -52, 146, -55, 206, -31);
  c.lineTo(234, -31);
  c.lineTo(234, -47);
  c.lineTo(910, -123);
  c.lineTo(910, 146);
  c.lineTo(234, 56);
  c.lineTo(234, 42);
  c.lineTo(211, 42);
  c.bezierCurveTo(175, 47, 153, 78, 111, 72);
  c.quadraticCurveTo(73, 68, 84, 47);
  c.quadraticCurveTo(53, 38, 68, 23);
  c.quadraticCurveTo(45, 18, 62, -3);
  c.bezierCurveTo(31, -2, 1, 15, 0, -11);
  c.closePath();
  paint(c, ink);
  poly(c, [[266, -45], [266, 55]], undefined, mint, 6);
  poly(c, [[276, -46], [276, 57]], undefined, mint, 2);
  c.beginPath();
  c.moveTo(108, -22);
  c.quadraticCurveTo(139, -18, 157, 0);
  c.quadraticCurveTo(129, 4, 111, 23);
  paint(c, undefined, '#ffd7a957', 4);
}

function pages(c: C, fold: number) {
  field(c, mint, '#93e0ca');
  print(c, '#33676338', 12, 0.22);
  c.fillStyle = grad(c, 406, 0, 651, 640, plum, '#391c3c');
  c.fillRect(0, 0, fold, 720);
}

function pointingShadow(c: C, x: number, y: number, a: number) {
  for (let i = 1; i >= 0; i--) {
    place(c, x + 42 * i, y + 37 * i, a, 1.31);
    pointing(c, i ? lagoon : plum);
    c.restore();
  }
}

function spread(f: Shot) {
  const { c, t, n, at, u } = f;
  const touch = step(at(36, 1) - 0.39, at(36, 1) + 0.14, t);
  const cross = step(at(37) + 0.54, at(37, 1) - 0.22, t);
  const hurry = step(at(37, 1) - 0.05, at(37, 1) + 1.45, t);
  const fold = 640 + 24 * touch - 482 * cross + 896 * hurry;
  pages(c, fold);
  if (n === 43) {
    const x = 318 + 19 * touch;
    const stroke = t - at(36, 1);
    const part = f.lines[35].ja;
    const ink = stroke < 0 ? cream : '#ff9caa';
    for (let i = 0; i < 2; i++) {
      const k = bell(t - part[i].t - 0.15, 0.16);
      lettering(f, part[i].text, x, 290 + 160 * i - 13 * k, 118 + 10 * k, 523, {
        face: 'book', ink: i ? stroke < 0 ? '#b995a1' : mint : ink,
      });
    }
    for (const y of [139, 584]) {
      poly(c, [[x - 224, y], [x - 34, y]], undefined, '#fdd4a3aa', 2.5);
      poly(c, [[x + 34, y], [x + 224, y]], undefined, '#fdd4a3aa', 2.5);
      heart(c, x, y, 13 + 4 * f.pulse, y < 240 ? '#ffb3a5' : mint);
    }
    clip(c, fold, 0, 1280 - fold, 720);
    const px = fold + 241 * (1 - touch);
    const py = 447 - 93 * touch + Math.sin(t * 3) * 12;
    pointingShadow(c, px, py, -0.26 + 0.17 * u);
    c.restore();
    if (touch > 0) {
      const r = 63 * pop(stroke + 0.16) - 18 * step(0, 1, stroke);
      foldHeart(c, fold - 19 * touch, py - 5, r, -0.14, 0.17 + 0.29 * stroke, pink, '#ffc497');
    }
  } else {
    const part = t < at(37, 1) ? 0 : 1;
    const [big, ...small] = f.lines[36].ja[part].text.trim().split(' ');
    const k = step(at(37, part), at(37, part) + 0.91, t);
    for (const left of [false, true]) {
      clip(c, left ? 0 : fold, 0, left ? fold : 1280 - fold, 720);
      lettering(f, big, 640, 258, (part ? 252 : 294) + 26 * k, 1004, {
        face: 'display', ink: left ? '#ffd6a6' : plum,
        shadow: left ? berry : '#fff1c7', depth: 14,
      });
      lettering(f, small.join(' '), 640, 508, 103, 854, { ink: left ? mint : plum });
      for (let i = 0; i < 3; i++) {
        const tilt = step(i * 0.18, 0.67 + i * 0.16, hurry);
        const x = 551 + 89 * i, y = 636 - tilt * 24;
        oval(c, x, y + 7 * tilt, 12 + 5 * tilt, 10, left ? berry : lagoon);
        foldHeart(c, x, y, 16 + 14 * tilt, tilt * (i - 1) * 0.45, 1.1 * (1 - tilt), left ? pink : plum, left ? '#ffb6a6' : berry);
      }
      c.restore();
    }
  }
  binding(c, fold, 12 + 36 * touch + 53 * hurry);
}

/** 중심의 작은 하트에 닿지 않는 지문 선. 두 갈래의 방향과 끊어지는 위치가 각각 다르다. */
function finger(c: C, ink: string) {
  c.save();
  c.scale(1, 1.12);
  c.beginPath();
  for (let i = 0; i < 11; i++) {
    const r = 0.23 + i * 0.071;
    const start = 1.83 - 0.27 * Math.sin(0.5 * i);
    const end = TAU + 1.3 + 0.17 * Math.sin(0.37 * i);
    for (let j = 0; j <= 45; j++) {
      const a = lerp(start, end, j / 45);
      const x = r * Math.cos(a) + 0.047 * Math.sin(2 * a + i * 0.12);
      const y = r * Math.sin(a) + (0.15 - i * 0.01) * Math.sin(a * 3 + 0.06 * i) * Math.sin(a) ** 2;
      if (j === 0 || (j === 17 + (i * 2) && i % 3 === 1)) c.moveTo(x, y);
      else c.lineTo(x, y);
    }
  }
  paint(c, undefined, ink, 0.034);
  poly(c, [[0.07, 0.34], [0.02, 0.64], [-0.04, 0.86]], undefined, ink, 0.039);
  heart(c, 0, -0.04, 0.149, ink);
  c.restore();
}
function stamps(f: Shot) {
  const { c, t, at } = f;
  const press = t - at(38, 3);
  const through = step(0.46, at(39) - at(38, 3) + 0.04, press) ** 2;
  field(c, '#81d8c7', '#ffeeb9');
  print(c, '#2b635229', 12, 0.21, f.age * 11);
  place(c, 921, 358, through * 0.49, 1 + through * 5.2);
  for (let i = 0; i < 3; i++) {
    const age = t - at(38, i);
    const x = [-724, -469, 0][i], y = [-166, 50, 0][i];
    const r = 59 * (2 ** i);
    const hit = bell(age - 0.09, 0.092);
    const ink = [lagoon, berry, plum][i];
    fade(c, i < 2 ? 1 - step(0.23, 0.51, press) : 1);
    place(c, x, y, (i - 1) * 0.37 + 0.13 + hit * 0.09, r * (1 + hit * 0.1));
    if (age >= 0) {
      oval(c, 0.012, 0.064, 1, 1.13, ink);
      oval(c, 0, 0, 1, 1.13, [white, '#ffe0ce', '#f58490'][i], ink, 0.027);
      finger(c, ink);
    } else {
      c.setLineDash([0.062, 0.073]);
      oval(c, 0, 0, 1, 1.13, '#ffffed54', '#5837589e', 0.02);
      heart(c, 0, 0, 0.12 + f.pulse * 0.05, '#58375893');
    }
    c.restore();
    if (age >= 0) {
      const w = [245, 297, 423][i];
      fade(c, 1 - step(0.09, 0.43, press));
      lettering(f, f.lines[37].ja[i].text.trim(), x, y + 4, 60 + i * 23 + hit * 8, w, {
        face: 'display', ink: i === 2 ? white : ink, edge: i === 2 ? plum : white, shadow: i === 2 ? berry : peach, angle: -0.16,
      });
      c.restore();
    }
    c.restore();
  }
  c.restore();
  if (press > 0) {
    words(f, 374 + through * 266, 610 - 246 * through - bell(press - 0.23) * 15, 73 + 26 * through, 582, {
      from: 3, active: plum, ink: berry, angle: -0.058, edge: white, shadow: pink,
    });
  }
}

function lift(f: Shot) {
  const { c, t, u, at, n, pulse, voice } = f;
  const off = n === 47;
  const sunny = step(at(39, 1) - 0.26, at(40), t);
  const gone = off ? step(0, 0.83, u) : 0;
  const x = 1551 - sunny * 375 - 1456 * gone;
  field(c, dusk, '#372443', dusk);
  const taut = step(0.2, 0.9, gone);
  const wire: Thread = {
    a: [-30, 344], b: [1300, 401], ink: peach, amp: voice * (1 - taut) * 27,
    sag: 125 - 111 * taut, cycles: 4, phase: t * 1.43, width: 3.8,
  };
  thread(c, wire);
  // 종이가 나간 뒤 마지막 빛이 오른쪽에서 다음 방송 창의 실 매듭으로 온다.
  if (off && u > 0.56) {
    const p = (u - 0.56) / 0.44;
    const [x, y] = onThread(wire, 1.08 - 0.72 * p);
    const size = 7 + 23 * Math.sin(p * 2.9) + 8 * voice;
    oval(c, x, y, size * 4, size * 4, glow(c, x, y, size * 4, '#ffdeb844', '#f6b57900'));
    sparkle(c, x, y, size, cream, -0.37 * p);
  }
  dust(c, t * 0.31, '#ffe9d398', 14);
  if (gone < 1) {
    c.save();
    c.beginPath();
    c.moveTo(-10, -10);
    c.lineTo(x - 214, -10);
    c.lineTo(x + 214, 730);
    c.lineTo(-10, 730);
    c.clip();
    field(c, '#fc9692', '#ffbf92');
    print(c, '#ae1b4a41', 13, -0.31, t * 43);
    for (let i = 0; i < 6; i++) {
      const xx = 127 + 108 * i;
      poly(c, [[xx, -20], [xx - 473, 740]], undefined, '#ffe5ac52', 47);
    }
    const receive = step(at(39) + 0.23, at(39) + 1.31, t);
    const wave = Math.sin((t - at(39)) * TAU * 1.37) * receive;
    const pose = P({ ...raised, ra: [1.57, -2.93 + wave * 0.46], head: 0.14 * wave, face: 0.11 });
    const cx = 314 - 63 * receive;
    const h = 559 + 47 * sunny + 173 * gone;
    for (let i = 2; i >= 0; i--) {
      const ink = i === 2 ? berry : i === 1 ? white : plum;
      const g = girl(f, cx + (i === 2 ? 75 + 84 * receive : i * 8), 668 + i * 4 + gone * 82, h,
        i === 2 ? listen : pose, { ink, wind: -0.05, outline: i === 1 ? 0.018 : 0.005 });
      if (!i) {
        const [x, y] = g('rhand');
        foldHeart(c, x, y, 33 + 7 * pulse, wave * 0.39, 0.35, mint, '#a9f0de');
        sparkle(c, x + 36, y - 25, 15 + 15 * pulse, white);
      }
    }
    c.restore();
    // 종이의 앞면이 오른쪽 위에서 들린다. 뒷면만 무광 크림색, 접힌 끝은 금박 한 줄.
    const w = 74 + 57 * sunny + 175 * gone;
    place(c, x, 360, -0.525, 1);
    c.fillStyle = grad(c, -w, 0, 29, 0, '#3a193300', '#3a19335d', '#3a19337e', '#3a193300');
    c.fillRect(-w, -820, w + 29, 1640);
    c.fillStyle = grad(c, -w * 0.62, 0, 0, 0, '#d58b78', cream, white, gold);
    c.fillRect(-w * 0.65, -820, w * 0.65, 1640);
    poly(c, [[0, -820], [0, 820]], undefined, cream, 4.5);
    c.restore();
  }
  if (!off) {
    const k = t < at(39, 1) ? 0 : 1;
    const [big, ...small] = f.lines[38].ja[k].text.trim().split(' ');
    lettering(f, big, 913 - 32 * sunny, 261, 162 + 17 * pulse, 539, {
      face: 'display', ink: plum, edge: cream, shadow: berry, angle: -0.13,
    });
    lettering(f, small.join(' '), 899 - 24 * sunny, 429, 82, 503, { ink: plum, edge: cream, angle: -0.13 });
  } else {
    const k = t < at(40, 1) ? 0 : 1;
    lettering(f, f.lines[39].ja[k].text.trim(), 936 - 296 * gone, 271 - 17 * pulse, 108 - 23 * gone, 560, {
      ink: k ? mint : cream, shadow: berry, edge: plum, angle: -0.12 + gone * 0.12,
    });
    if (gone > 0 && gone < 1) foldHeart(c, 1107 * (1 - gone) - 85, 586, 54 * (1 - gone), u * 4, 7 * u, gold, cream);
  }
}

export function foil(f: Shot) {
  switch (f.n) {
    case 40: return flash(f);
    case 41: return focus(f);
    case 42: return nest(f);
    case 43:
    case 44: return spread(f);
    case 45: return stamps(f);
    default: return lift(f);
  }
}
