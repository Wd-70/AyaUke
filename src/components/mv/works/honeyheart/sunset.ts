import { hash, lerp, TAU } from '../../engine';
import { wash } from '../../paint';
import { forearm, girl, walking } from './aya';
import { tabletop } from './intro';
import {
  bell, berry, clip, cream, dust, fade, field, foldHeart, glow, grad, gum, heart,
  light, mint, oval, paint, place, plum, poly, sparkle, step, white,
  type Shot, type XY,
} from './kit';
import { book, words } from './lettering';
import { knot, thread } from './paper';

function shadows(f: Shot) {
  const { c, t, u, n, voice } = f;
  if (n === 32) {
    tabletop(f, true);
    // 낮은 조명에서 양각 테가 탁자에 드리우는 그림자.
    for (let i = 0; i < 6; i++) {
      const x = 219 + i * 239, y = 144 + 345 * hash(76 + i);
      poly(c, [[x, y], [x + 18, y], [x - 325 - u * 236, y + 332], [x - 408 - u * 233, y + 342]], '#82345123');
    }
    fade(c, 0.87);
    wash(c, 'hh-sunset', { color: white, aspect: 2 }, 655, 361, 456);
    c.restore();
    words(f, 644, 343 + 12 * Math.sin(t * 2), 74, 780, { ...book, rows: [1, 1], angle: -0.115 });
    return;
  }
  const ledge = n === 34;
  // 같은 길 위에서 두 줄을 지나간다. 문장이 바뀌어도 인물·지평선·그림자가 처음으로 돌아가지 않는다.
  const travel = (t - f.at(26)) / Math.max(0.1, f.at(28) - f.at(26));
  const x = 1092 - 763 * travel;
  const y = 513 - 78 * travel;
  const h = 405 - 59 * travel;
  const pose = walking(f.beat * 0.74);
  const drop = step(93.32, 93.94, t);
  field(c, '#b25677', '#ff9875', '#ffdd99', '#ffe7c1');
  const sunX = 970 + 82 * Math.sin(t * 0.7);
  oval(c, sunX, 320, 418, 417, glow(c, sunX, 320, 412, '#fffce5', '#fff1b999', '#ffcd8200'));
  oval(c, sunX, 320, 147, 147, '#fff7cfe6');
  for (let i = 0; i < 7; i++) {
    wash(c, 'hh-sky' + (i % 3), { color: '#fff0d6', aspect: 4, size: 96 }, hash(i + 12) * 1580 - 212 * travel, 256 * hash(i + 634) + 36, 81, 1, 0.41);
  }
  // 꼬리를 왼쪽으로 길게 드리운 수평면, 턱 아래는 수직으로 접힌다.
  const edge = y + 244 - 98 * travel - 84 * drop;
  c.fillStyle = grad(c, 0, y - 87, 0, edge, '#ffdf95', '#ee8371', '#c86c75');
  c.fillRect(0, y - 87, 1280, edge - y + 90);
  c.fillStyle = grad(c, 0, edge, 0, 720, '#aa4f6e', '#602f59');
  c.fillRect(0, edge, 1280, 735);
  poly(c, [[0, edge], [1280, edge]], undefined, '#ffc799', 6);
  const stretch = 0.89 + 0.6 * travel + 0.28 * drop;
  const shade = (vertical: boolean) => {
    const sy = 0.58;
    // 바닥 위 그림자의 진행 방향을 모서리에서 보존한 채, 아랫면으로 이어 그린다.
    const start = (edge - y) / sy;
    c.save();
    if (!vertical) c.transform(1, 0, stretch, -sy, x, y);
    else c.transform(1, 0, 0.03, -1, x - stretch * start + 0.03 * start, edge - start);
    girl(f, 0, 0, h, pose, { groove: 0, flip: true, ink: '#64204d9c', wind: -0.15 });
    c.restore();
  };
  clip(c, 0, 0, 1280, edge);
  shade(false);
  c.restore();
  clip(c, 0, edge, 1280, 720 - edge);
  shade(true);
  c.restore();
  light(c, sunX - 148, 225, 0.78, '#fde6b5');
  girl(f, x, y - 0.024 * h, h, pose, { groove: 0, flip: true, edge: '#8b405a', wind: 0.19, front: 'left', outline: 0.005 });
  dust(c, t * -0.82, '#fff7d2eb', 39);
  if (ledge) {
    words(f, 1056 - 192 * u, 198 + 42 * u, 65, 378 + u * 158, {
      rows: [1, 1], ...book, active: plum, angle: -0.059, shadow: '#ffefdba3',
    });
    sparkle(c, x - stretch * (edge - y) / 0.58, edge, (13 + 17 * voice) * step(0, 0.37, u), white, 0.32);
  } else {
    const second = step(f.at(26, 1) - 0.18, f.at(26, 1) + 0.36, t);
    words(f, 393 - 66 * u, 202 + 74 * second, 78, 492, {
      ...book, rows: [1, 1], angle: -0.09, active: plum, shadow: '#ffe8c8c7',
    });
  }
}

/** 굽은 투명 띠를 그대로 클리핑 경로로 써서 거기 닿은 실만 굴절시킨다. */
function film(f: Shot, x: number, y: number, a: number, h: number, col: string, warp: number, bend = 0) {
  const { c, t } = f;
  place(c, x, y, a, 1);
  const path = (top: number, reverse: boolean) => {
    const g: XY[] = [];
    for (let i = 0; i <= 54; i++) {
      const xx = (i - 27) * 51;
      g.push([xx, top + 67 * Math.sin(xx / 329 + t * 1.6 + bend) + bend * xx * 0.18]);
    }
    return reverse ? g.reverse() : g;
  };
  const upper = path(-h / 2, false), lower = path(h / 2, true);
  poly(c, [...upper, ...lower], grad(c, 0, -h * 0.7, 0, h * 0.72, '#fff0ce80', col + '8a', col + 'ab', '#fff1d880'), col + 'a0', 2);
  c.clip();
  poly(c, upper, undefined, '#fffbd1', 9);
  poly(c, lower, undefined, '#ffefb5cf', 4);
  c.setLineDash([9, 8]);
  poly(c, upper.map(([px, py]): XY => [px, py + 18]), undefined, '#fff7e3af', 2);
  c.setLineDash([]);
  const dx = 503 * Math.sin(t * 1.6 + bend);
  poly(c, [[dx - 267, -428], [dx - 48, -422], [dx + 331, 460], [dx + 64, 451]], '#fff9e553');
  poly(c, [[dx - 20, -420], [dx + 371, 458]], undefined, '#fff2c984', 8);
  if (warp) {
    c.rotate(-a);
    c.translate(-x, -y);
    thread(c, { a: [-48, 411], b: [1320, 368], sag: 14, width: 11, ink: '#ffc3a9' });
    thread(c, { a: [-48, 411], b: [1320, 368], sag: 14, width: 5, ink: plum, amp: warp, phase: t * 1.6, cycles: 4 });
  }
  c.restore();
}

/** ‘꽃가루’ 때 날리던 종이는 사라지고 노을의 반투명한 금박 자국만 반대 방향으로 흐른다. */
function scent(f: Shot) {
  const { c, t, u } = f;
  const lead = 1386 - u * 1551;
  const trail = (p: number, side: number): XY => {
    const a = p * 10 + t * 2 + 0.32 * side;
    return [lead + 745 * p + 103 * Math.sin(a), 468 + side * 11 + 41 * Math.sin(a * 0.55) - 85 * Math.cos(a)];
  };
  for (const s of [-1, 1]) {
    const points = Array.from({ length: 95 }, (_, i) => trail(i / 94, s));
    const gold = grad(c, lead - 88, 0, lead + 739, 0, '#fff2c500', '#ffe9ac', '#fffbeaaf', '#ffeaac00');
    c.save();
    if (s === 1) {
      c.setLineDash([4, 13]);
      c.lineDashOffset = t * 78;
    }
    poly(c, points, undefined, gold, s === 1 ? 3.6 : 2.3);
    c.restore();
  }
  for (let i = 1; i < 17; i++) {
    const p = (i + 0.45 * Math.sin(i + t * 2)) / 17;
    const [x, y] = trail(p, 1);
    const k = Math.sin(p * Math.PI);
    const r = (14 + 27 * hash(541 + i)) * k;
    fade(c, 0.18 + 0.62 * k);
    if (i % 3) sparkle(c, x, y, r * 0.49, cream, t + i);
    else {
      place(c, x, y, t * 1.38 + i, 0.7 + 0.4 * Math.sin(t * 4 + i), 1);
      heart(c, 0, 0, r, grad(c, -r, 0, r, r, '#fff9ce', '#ffccb791', '#ed6075a1'), cream, 2.4);
      poly(c, [[0, -r * 0.44], [0, r * 0.84]], undefined, '#ffefc7cf', 2.2);
      c.restore();
    }
    c.restore();
  }
}

export function sunset(f: Shot) {
  const { c, n, u, t, at, age, voice } = f;
  if (n <= 34) return shadows(f);
  field(c, '#ffedbd', '#ffb18e', '#e2757a');
  dust(c, t, '#fff7c599', 28);
  if (n === 35 || n === 36) {
    const press = n === 36;
    const set = step(at(29, 1), at(29, 2) + 0.03, t);
    const q = press ? set * (1 - step(at(29, 3) + 0.4, at(30), t)) : 0;
    const strike = press ? bell(age - 0.64) + 0.71 * bell(age - 1.1) : bell(age - 0.3) + 0.76 * bell(age - 0.77);
    const cx = 705 - 89 * u, cy = 336 - strike * 28;
    place(c, cx, cy, -0.16 + 0.12 * u, 1);
    const dx = (1 - q) * (76 + 14 * Math.cos(t * 5) - 23 * strike);
    for (let i = 0; i < 2; i++) {
      const s = i ? -1 : 1;
      fade(c, 0.25);
      place(c, -19 + s * dx, 58, -0.38 * s, 1.07);
      girl(f, 0, 126, 420, walking(2 * u), { ink: plum, groove: 0, flip: !i });
      c.restore();
      c.restore();
      film(f, dx * s, 0, s * (0.37 - 0.2 * q), 280, i ? '#da4267' : '#ffa544', 0, i);
      heart(c, s * dx, 0, 123 + strike * 11, i ? '#c22f6087' : '#ffe891ac', white, 4);
    }
    if (q) {
      fade(c, q);
      heart(c, 0, 0, 124, '#ec5376');
      heart(c, 0, 0, 101, '#ff707f', gum, 3);
      sparkle(c, 66, -67, 21 + 16 * voice, white);
      c.restore();
    }
    if (press) {
      place(c, 155, -412 + 67 * q + 37 * strike, 0.27, 1.4);
      forearm(c, 161);
      c.restore();
    }
    c.restore();
    if (press) {
      const reply = t >= at(29, 2);
      words(f, reply ? 992 : 258, reply ? 508 : 206, 64, 377, {
        from: reply ? 2 : 0, to: reply ? 4 : 2, rows: [1, 1], active: plum, edge: cream, angle: -0.09,
      });
    } else words(f, 628, 594, 71, 693, { ...book, active: plum });
    return;
  }
  if (n === 37) {
    const k = step(-0.24, 1.44, t - at(30, 1));
    for (let i = 0; i < 3; i++) {
      const z = i * 382 + 140 - u * (171 + 207 * i);
      film(f, z, 349, 1.38 + 0.23 * Math.sin(i + u * 3) + k * (i + 1) * 0.45, 326, ['#ff6888', '#f89e41', '#c32e75'][i], 0, i);
    }
    place(c, 235 + 880 * k, 438 - 225 * Math.sin(k * Math.PI), -0.4, 1, 0.64);
    for (let i = 0; i < 6; i++) {
      const r = 127 - i * 18;
      c.beginPath();
      c.arc(0, 0, r, u * TAU * 1.46 + i * 0.27, u * TAU * 1.46 + i * 0.27 + 5.23);
      paint(c, undefined, i % 2 ? '#ffeeb6b9' : '#ce4668b6', 16);
    }
    c.restore();
    words(f, 640, 372, 113, 991, { active: berry, shadow: plum, edge: cream, angle: 0.06 - 0.15 * u });
  } else if (n === 38) {
    thread(c, { a: [-48, 411], b: [1320, 368], sag: 14, width: 5, ink: plum });
    for (let i = 0; i < 2; i++) {
      const x = 1386 - u * 1551 + i * 109;
      film(f, x, 410, -1.03 + 0.22 * Math.sin(i + u * 3), 198 - 79 * i, i ? '#e4798d' : '#ffaf79', 5 + 18 * voice, 0.4 * i);
      for (let j = 0; j < 6; j++) {
        sparkle(c, x + hash(j * 9 + i) * 81, 206 + 390 * hash(j + 827 + i) - 82 * u, 7 + 5 * Math.sin(t * 6 + j), white);
      }
    }
    scent(f);
    words(f, 640, 207, 74, 948, { ...book, active: plum, edge: '#ffe4c1' });
  } else {
    const p = step(at(32, 2) - 0.26, at(33), t);
    const x = lerp(341, 649, u), y = 351 - 51 * Math.sin(Math.PI * u);
    light(c, 906 - 171 * u, 445, 0.74, white);
    thread(c, { a: [x, y], b: [1310, 541], sag: 63, width: 9, ink: plum });
    const len = 166 + u * 146;
    place(c, x - 2.35 * (len + 23) * 0.934, y + 2.35 * (len + 23) * 0.36, -1.94, 2.35);
    forearm(c, len);
    c.restore();
    knot(c, x, y, 1.04, -0.5 + u, berry);
    if (p > 0) {
      const px = x + 49 + p * 75;
      foldHeart(c, px, y + 40, 39 * p, 0.26, 0, mint, '#afefdb');
      sparkle(c, px + 20, y + 23, 20 * p, white);
    }
    const answer = t >= at(32, 2);
    words(f, answer ? 926 : 871, 177, 70, 620, { angle: -0.16, from: answer ? 2 : 0, to: answer ? 3 : 2, edge: cream });
    fade(c, step(0.9, 1, u));
    c.fillStyle = plum;
    c.fillRect(0, 720 - step(0.9, 1, u) * 720, 1280, 720);
    c.restore();
  }
}
