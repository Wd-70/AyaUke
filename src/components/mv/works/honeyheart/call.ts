import { hash, lerp } from '../../engine';
import { girl, listen } from './aya';
import {
  arc, bell, berry, cream, dusk, fade, field, gold, grad, gum, light, mint, paint, peach,
  pink, place, plum, sparkle, step, white, type Shot,
} from './kit';
import { book, darkType, words } from './lettering';
import { colors, cup, cupBase, knot, onThread, thread, well, type Thread } from './paper';
import { breath, portrait } from './portrait';

/** 컵 안쪽의 긴 곡선이 드러낸 전화 대역. 오른쪽은 두 번째 want에 뒤늦게 떤다. */
function tunnel(f: Shot, x: number) {
  const { c, t } = f;
  field(c, dusk, '#5a2650', plum);
  for (const side of [-1, 1]) {
    const echo = side === 1 ? bell(t - 77.03, 0.13) : bell(t - 76.66, 0.13);
    place(c, x, 352, 0, side, 1);
    for (let i = 0; i < 9; i++) {
      const w = 222 + 6 * i * i + 10 * Math.sin(2 * t + i / 3) + echo * i * 5;
      c.beginPath();
      c.moveTo(w + 88, -400);
      c.bezierCurveTo(w - 75, -220, w - 75, 188, w + 64, 408);
      paint(c, undefined, i === 5 ? '#ffbf8344' : '#f59aa825', i % 3 ? 2 : 5);
    }
    c.restore();
  }
}

/** 접어 만든 양 날개는 컵을 펼쳐 얻은 색지다. 옆면을 번갈아 보인다. */
function wings(f: Shot, x: number, y: number, size: number, k: number) {
  const { c, t } = f;
  place(c, x, y, 0.035 * Math.sin(6 * t), size);
  for (const side of [-1, 1]) {
    const open = step(0.03, 0.89, k + side * 0.085);
    place(c, side * 96, -36, side * (1.3 * (1 - open) + 0.13 * Math.sin(11 * t)), side * (0.15 + open * 0.85), 1);
    c.globalAlpha *= step(0.04, 0.38, open);
    for (let i = 3; i >= 0; i--) {
      place(c, -4, i * 26 - 10, i * 0.27 - 0.57, 1);
      c.beginPath();
      c.moveTo(0, -45);
      c.bezierCurveTo(80, -24, 164 - i * 17, -96, 210 - i * 36, -61);
      c.quadraticCurveTo(209 - i * 38, 43, 0, 12);
      paint(c, grad(c, 0, 0, 130, 0, i % 2 ? peach : gum, white), plum, 3.4);
      c.beginPath();
      c.moveTo(9, -10);
      c.quadraticCurveTo(92, -8, 185 - i * 36, -48);
      paint(c, undefined, '#c8758370', 2.2);
      c.restore();
    }
    c.restore();
  }
  well(c, 0, 0, 126, 0.85, t, false);
  knot(c, 0, 0, 1.04, -0.46 + 0.04 * Math.sin(t * 8), berry);
  c.restore();
}

export function call(f: Shot) {
  const { c, n, t, u, voice, at, age } = f;
  if (n === 27 || n === 28) {
    const drift = step(at(22), at(22) + 0.84, t);
    const x = 640 - 246 * drift;
    const y = 348 + Math.sin(t * 3) * 4;
    const first = bell(t - 76.66, 0.1), second = bell(t - 77.03, 0.1);
    tunnel(f, x);
    const close = step(79.38, 79.55, t);
    const s = 0.92 + step(74.2, 74.57, t) * 0.08;
    const wire: Thread = {
      a: [x - 60, y + 46], b: [1360 - 371 * drift, 423], sag: 100 + 25 * drift, amp: 16 + 35 * voice,
      phase: (t - 74.2) * 2, wave: (t - 76.46) * 1.49, cycles: 6, ink: peach, width: 4,
    };
    thread(c, wire);
    const [kx, ky] = onThread(wire, 0.56);
    knot(c, kx, ky, 0.6 + 0.41 * second, first * 0.35 - second * 0.45, peach);
    fade(c, drift);
    well(c, 989, 423, 86 + 6 * Math.sin(t * 3), 0.73, t, true, berry);
    c.restore();
    // 닫힐 때 원본을 찌그러뜨리지 않고 양쪽 종이가 안으로 덮인다.
    c.save();
    c.beginPath();
    c.rect(x - 235 * (1 - close), 0, 470 * (1 - close), 720);
    c.clip();
    if (t >= 74.2 && t < 79.55) portrait(f, 1, x, y, 321 * s, 482 * s, -0.045 * drift + 0.009 * first);
    else well(c, x, y, 178, 1.35, t);
    c.restore();
    if (n === 27) {
      const answer = t >= at(21, 1);
      words(f, answer ? 1031 : 224, answer ? 248 : 311, answer ? 45 : 55, 344, {
        from: answer ? 1 : 0, to: answer ? 2 : 1, ...darkType, active: answer ? mint : cream, mark: true, angle: answer ? 0.052 : -0.1,
      });
    } else {
      words(f, 1039 - 108 * drift, 233, 61, 341 + drift * 201, { ...darkType, active: peach, mark: true });
    }
    return;
  }

  if (n === 29) {
    field(c, dusk, plum);
    const slack: Thread = { a: [-22, 224], b: [1302, 224], sag: 140 + 120 * u - 141 * step(0.82, 1, u), width: 4, ink: peach };
    thread(c, slack);
    knot(c, ...onThread(slack, 0.5), 0.67, -0.6 + 2 * u, peach);
    fade(c, 1 - step(0, 0.38, u));
    words(f, 931, 233, 61, 542, { ...darkType, active: peach, mark: true });
    c.restore();
    return;
  }
  if (n === 30) {
    field(c, dusk, '#632e58', plum);
    const x = 641 + 57 * Math.sin(age * 2.4);
    thread(c, { a: [-88, 461], b: [1370, 208], sag: 45, amp: 12 * voice, phase: t, width: 3.5, ink: peach });
    wings(f, x, 355 + 19 * Math.cos(t * 4), 1.15 + u * 0.22, age * 1.27);
    for (let i = 0; i < 12; i++) {
      const dx = (i % 2 ? 1 : -1) * (188 + hash(i + 12) * 420);
      sparkle(c, x + dx, 234 + hash(17 + i) * 200 - age * 73, 7 + 6 * Math.sin(i + age * 5), i % 3 ? gold : mint);
    }
    words(f, 640, 605, 64, 1090, { ...darkType, mark: true });
    return;
  }
  const tighten = step(at(24, 2), at(24, 2) + 0.56, t);
  field(c, plum, '#923c62');
  const horizon = 409 - tighten * 55;
  fade(c, step(85, 85.87, t));
  c.fillStyle = grad(c, 0, horizon, 0, 720, '#ffe7af', '#fda276', '#da6374');
  c.fillRect(0, horizon, 1280, 720 - horizon);
  light(c, 829, 640, -0.54, white);
  c.restore();
  const x = 181 + u * 935;
  for (let i = 0; i < 2; i++) {
    thread(c, {
      a: [-22, horizon], b: [1302, horizon], sag: (1 - tighten) * 63, width: i ? 4 : 6,
      amp: (i ? -1 : 1) * ((1 - tighten) * 130 + 3) * voice, ink: i ? cream : pink,
      wave: (t - at(24, i)) * 1.55, phase: t * 3.1, cycles: 7,
    });
  }
  knot(c, x, horizon + (1 - tighten) * 45, 0.9 + voice * 0.25, -u * 1.3, gold);
  words(f, 640, 212, 78, 1090, { ...darkType, mark: true });
}

export function answer(f: Shot) {
  const { c, t, n, u, voice, at } = f;
  if (n === 64) return breath(f);
  field(c, '#fff8e4', cream, '#ffc9ac');
  light(c, 890 - u * 180, 480, 0.41, white);
  if (n === 61) {
    const first = bell(t - 172.65, 0.1), second = bell(t - 173.05, 0.1);
    const x = 1070 - step(170.21, 170.63, t) * 86;
    const y = 326 + 9 * Math.sin(3 * t);
    const base = cupBase(x, y, 197, 1.32);
    const w: Thread = {
      a: [256, 395], b: base, sag: 107, ink: berry, width: 6, amp: voice * 56,
      wave: (t - 172.56) * 2.2, phase: t * 3.6,
    };
    thread(c, w);
    girl(f, 187, 488, 235, listen, { groove: 0.36, wind: 0.12, front: 'right' });
    knot(c, 256, 395, 0.58 + first * 0.44, 0.15 - first * 0.55);
    girl(f, 1247 - 37 * u, 1804, 1610, { ...listen, face: 0.91, head: -0.07 }, { flip: true, groove: 0.07, wind: -0.04 });
    cup(c, x, y, 197, 1.32, pink, t, 0.15);
    knot(c, ...base, 0.99 + second * 0.36, 0.34 - second * 0.71);
    words(f, 434, 151, 64, 741, { from: t < at(52, 1) ? 0 : 1, to: t < at(52, 1) ? 1 : 2, mark: true });
  } else if (n === 62) {
    const sag = 126 * bell(t - 175.75, 0.25);
    const w: Thread = { a: [-100, 425], b: [1380, 306], sag: 42 + sag, width: 5 };
    thread(c, w);
    for (let i = 0; i < 3; i++) {
      const z = step(0.03 + i * 0.18, 0.45 + i * 0.18, u);
      const k = 0.76 - i * 0.265 - 0.019 * u;
      const [x, y] = onThread(w, k);
      const a = 0.12 * Math.cos(i + t * 4);
      for (let j = 0; j < 2; j++) {
        const r = lerp(68 + j * 20, 90, z);
        cup(c, x + (j ? 1 : -1) * (72 - z * 72), y + 14 - r - j * (26 + 48 * (1 - z)), r, a + (1 - z) * (j ? 0.42 : -0.42), colors[2 * i + j], t);
      }
    }
    words(f, 640, 599, 76, 1000, book);
  } else {
    const a = step(at(55), at(55) + 0.49, t);
    const b = step(at(55, 1), at(55, 1) + 0.53, t);
    const z = step(181.7, 182.52, t);
    const y = 302 + 10 * Math.sin(2 * t) + 40 * step(at(55, 2), 181.28, t);
    thread(c, { a: [-30, y - 18], b: [1310, y - 18], sag: 28, amp: (1 - z) * voice * 12, phase: t * 3 });
    for (const side of [-1, 1]) {
      const k = side === 1 ? a : b;
      well(c, 640 + side * 341 * (1 - k), y, 94 + 21 * k, 0.86, t, false, side > 0 ? mint : pink);
    }
    wings(f, 640, y, 1.07 + 0.18 * u + z, 1 - step(0.06, 0.52, u));
    if (z > 0) {
      arc(c, 640, y, 144 + z * 139, -2.8, lerp(-2.8, 3.4, z), gold, 6);
      sparkle(c, 640 + (144 + z * 139) * Math.cos(-2.8 + 6.2 * z), y + (144 + z * 139) * Math.sin(-2.8 + 6.2 * z), 27, white);
    }
    const k = step(181.27, 182.35, t);
    words(f, lerp(640, 187, k), lerp(581, 400, k), 63 - 15 * k, 1060 - 845 * k, {
      from: t >= 181.6 ? 2 : 0, face: 'book', active: plum,
    });
  }
}
