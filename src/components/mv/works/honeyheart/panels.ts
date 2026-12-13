import { hash, lerp } from '../../engine';
import { P } from '../kawaikute/aya';
import { blend, forearm, girl, listen, open } from './aya';
import {
  bell, berry, clip, cream, fade, field, foldHeart, gold, gum, heart, mint, oval, paint,
  peach, pink, place, plum, poly, pop, print, sparkle, step, white, type Shot,
} from './kit';
import { lettering, words } from './lettering';
import { contact, cup, thread, well } from './paper';

function press(f: Shot) {
  const { c, t, u, at } = f;
  const hit = bell(t - 38.59, 0.11) + bell(t - 38.99, 0.13);
  const reply = step(at(9, 2) - 0.1, at(9, 2) + 0.19, t);
  const pull = step(at(9, 3), at(10), t);
  const mid = 783 - 76 * step(0, 0.45, u) - 56 * hit - 155 * reply + 46 * pull;
  field(c, cream, '#ffe4b2');
  print(c, '#d5886238', 12, 0.21, t * 37);
  const a = -0.19 + 0.08 * pull;
  const x = mid * 0.47, y = 560;
  const squash = 1 - 0.29 * hit - 0.15 * step(38.46, 39.31, t);
  contact(c, x, y + 22, 192, 50);
  place(c, x, y, 0, 1 + 0.09 * hit, squash);
  cup(c, 0, -222, 129, 0, pink, t, 0.19);
  c.restore();
  place(c, x + 79, y - 222 * squash - 414, 0.2, 2);
  forearm(c, 161);
  c.restore();
  place(c, mid, 360, a, 1);
  clip(c, 0, -641, 1102, 1282);
  c.fillStyle = pink;
  c.fillRect(0, -621, 1111, 1256);
  print(c, '#92245249', 14, -0.33, -t * 30);
  for (let i = 0; i < 6; i++) {
    const xx = hash(i + 45) * 662;
    foldHeart(c, xx, hash(i + 32) * 650 - 320, 32 + hash(i + 97) * 37, t + i, i + t, peach, cream);
  }
  c.restore();
  poly(c, [[0, -600], [0, 620]], undefined, plum, 21);
  poly(c, [[0, -600], [0, 620]], undefined, white, 13);
  c.restore();

  const pos = 962 - 67 * reply;
  const h = 434 + 19 * reply;
  const pose = blend(listen, open, reply - 0.72 * pull);
  girl(f, pos, 618 + 22 * reply + 43 * hit, h, { ...pose, head: 0.15 - reply * 0.31, air: 0.085 * bell(t - at(9, 2) - 0.18, 0.13) }, {
    edge: white, outline: 0.012, front: 'both', groove: 0.85,
  });
  if (t < at(9, 2)) {
    // 손이 지나가는 공간은 두고 왼쪽에 앞뒤 구절을 따로 앉힌다.
    const second = t >= at(9, 1);
    words(f, x + 48, 635, 69 - 8 * hit, 460, { to: second ? 2 : 1, from: second ? 1 : 0, active: plum, edge: cream });
  } else {
    const k = t < at(9, 3);
    words(f, 920, 82, k ? 92 : 74, 500, { from: k ? 2 : 3, to: k ? 3 : 4, angle: -0.1, active: white, shadow: plum, edge: plum });
  }
}

function tumble(f: Shot) {
  const { c, t, u, pulse, at } = f;
  field(c, plum, '#642857');
  const fall = step(at(10, 1) - 0.2, at(11), t);
  const angle = (0.15 + 0.03 * Math.sin(t * 6)) * (1 - fall * 1.8);
  const cards = [mint, '#ffcb74', gum];
  for (let i = 0; i < 3; i++) {
    const x = 625 + (i - 1) * 427 + Math.sin(t * 6 + i) * 7;
    const y = 355 + fall * ((i - 1) * 124 + 68);
    const a = angle + (i - 1) * 0.069;
    place(c, x, y, a, 1);
    c.fillStyle = white;
    c.fillRect(-197, -370, 394, 740);
    clip(c, -186, -355, 372, 710);
    c.fillStyle = cards[i];
    c.fillRect(-196, -375, 392, 750);
    print(c, '#fffbe170', 12, -0.51, 54 * t);
    if (i !== 1) {
      cup(c, 0, i ? -117 : -93, 136, (i - 1) * (0.21 + fall * 0.48) - 0.18 * pulse, i ? pink : '#fb795e', t);
    } else {
      // 인물은 기운 종이 위에서 수직을 지킨다.
      c.rotate(-a);
      const bend = step(0.17, 0.7, u);
      girl(f, 0, 242, 488, P({ ...open, la: [-1.4, -1.7], ra: [1.3, 2.36], lean: 0.07 }), {
        groove: 1.25 + 0.23 * bend, front: 'both', edge: white, outline: 0.01,
      });
    }
    c.restore();
    c.restore();
  }
  const right = t >= at(10, 1);
  words(f, right ? 997 : 272, right ? 478 : 192, 114 + pulse * 10, 408, {
    from: right ? 1 : 0, to: right ? 2 : 1, active: right ? berry : plum, angle: right ? 0.16 : -0.16, edge: white, shadow: plum,
  });
}

function burst(f: Shot) {
  const { c, u, t, age, at } = f;
  field(c, '#fb7f87', '#ffe694');
  const gap = 31 + 42 * step(0, 0.07, u) + 193 * step(0.07, 0.96, u);
  place(c, 640, 350, -0.13 + u * 0.11, 1);
  for (let i = 0; i < 2; i++) {
    const sign = i ? -1 : 1;
    place(c, 0, sign * gap, 0, 1, sign);
    c.fillStyle = i ? cream : pink;
    c.fillRect(-940, 0, 1880, 610);
    c.save();
    c.setLineDash([11, 8]);
    poly(c, [[-930, 17], [930, 17]], undefined, i ? berry : cream, 2);
    c.restore();
    poly(c, [[-930, 0], [930, 0]], undefined, plum, 7);
    c.restore();
  }
  // 먼저 압축된 틈을 통과하고 ‘날리며’에 양쪽 박음질 선이 풀려나간다.
  const wind = t - at(11, 1);
  for (const side of [-1, 1]) {
    fade(c, 0.8 * step(-0.28, 0.14, wind) * (1 - step(0.84, 1.51, wind)));
    c.setLineDash([41, 18, 9, 17]);
    c.lineDashOffset = -t * (side < 0 ? 216 : 272);
    const y = side * gap;
    c.beginPath();
    c.moveTo(-690, y * 0.9);
    c.bezierCurveTo(-221, y * 1.31, 72, y * 0.14, 726, y * 0.86);
    paint(c, undefined, white, 3);
    c.restore();
  }
  for (let i = 0; i < 95; i++) {
    const k = hash(155 + i), large = i >= 76;
    const start = i < 36 ? 0.38 * hash(i + 29) - 0.16 : at(11, 1) - at(11) + 1.36 * hash(i + 177) - 0.45;
    const p = (age - start) * (0.48 + 0.32 * k + (large ? 0.23 : 0));
    if (p < 0 || p > 1.09) continue;
    const x = -764 + 1525 * p;
    const side = i % 2 ? -1 : 1;
    const y = side * gap * (0.32 + 0.81 * hash(i + 785) + 0.24 * Math.sin(i * 5 + p * 7));
    const r = large ? 32 + 26 * k : 5 + k * k * 23;
    if (i % 3) foldHeart(c, x, y, r, i + t * 1.72, i + t * 4.5, i % 4 ? pink : mint, i % 4 === 1 ? berry : cream);
    else sparkle(c, x, y, r * 0.92, white, p);
  }
  c.restore();
  // 가장 가까운 한 장이 바닥의 하트가 된다. 18컷 첫 프레임과 중심·윤곽을 일치시킨다.
  const settle = step(0.54, 1, u);
  if (settle > 0) {
    const x = -78 + settle * 985;
    const arc = Math.sin(Math.PI * settle);
    place(c, x, 352 + 188 * arc, (settle - 1) * 5, 38 + 40 * arc);
    heart(c, 0, 0, 1, pink, berry, 0.08);
    c.clip();
    c.fillStyle = `rgba(255,251,225,${arc * 0.77})`;
    c.fillRect(0, -1, 1, 2);
    c.restore();
  }
  words(f, 635, 345 + u * 12, 99, 852, { edge: white, shadow: plum, active: berry, angle: -0.1 });
}

export function panels(f: Shot) {
  const { c, n, t, u, at } = f;
  if (n === 15) return press(f);
  if (n === 16) return tumble(f);
  if (n === 17) return burst(f);
  field(c, cream, peach);
  print(c, '#dd855d32', 15, 0.13, t * 14);
  const hit = t - at(12, 2);
  const k = step(0.1, 0.78, u);
  const thrust = step(0.43, 0.98, hit);
  const x = 907 - k * 267 + 107 * thrust;
  const r = 145 + k * 122 + 67 * thrust;
  thread(c, { a: [x, 353], b: [1360, 656], sag: 73, width: 8 });
  place(c, x + 382, 830, 2.58, 2.66);
  forearm(c, 179);
  c.restore();
  well(c, x, 352, r, 0.89, t, false, pink);
  if (hit < 0) {
    const message = step(at(12, 1) - 0.26, at(12, 1) + 0.12, t);
    heart(c, x, 352, r * (0.26 + 0.046 * f.pulse * k), pink, berry, 4);
    words(f, 378 - message * 149, 329, 70, 445 - 137 * message, {
      from: t < at(12, 1) ? 0 : 1, to: t < at(12, 1) ? 1 : 2, angle: -0.09, shadow: white,
    });
  } else {
    const s = pop(hit + 0.07, 0.21);
    place(c, x + 10, 355, -0.17 + 0.09 * hit, s * (1 + thrust * 0.14));
    oval(c, -4 - 32 * thrust, 12, 294, 119, plum, plum, 8);
    oval(c, 0, 0, 294, 119, berry, plum, 9);
    oval(c, 0, 0, 279, 104, undefined, gold, 3);
    lettering(f, f.lines[11].ja[2].text, 0, 0, 85, lerp(307, 483, s), { ink: white, shadow: plum, face: 'display' });
    c.restore();
    sparkle(c, x + r * 0.84, 206 - thrust * 28, s * (32 + f.pulse * 29), white, hit * 0.61);
  }
}
