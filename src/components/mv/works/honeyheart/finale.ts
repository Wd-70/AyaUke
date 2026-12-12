import { Vector3 } from 'three';
import { lerp } from '../../engine';
import { forearm, girl, listen, open } from './aya';
import { audience, dancer, unison } from './dance';
import {
  bell, cream, dusk, fade, gold, heart, mint, oval, peach, pink,
  place, plum, poly, sparkle, step, white, type C, type Shot, type XY,
} from './kit';
import { darkType, lettering, words } from './lettering';
import { confetti, knot, onThread, thread, well, type Thread } from './paper';
import { portrait } from './portrait';
import { deck, lens, orbit, perform, ranks, theatre } from './stage';
import { BEAT_PERIOD } from './timeline';

/** 손바닥 안의 하트는 처음 컵 바닥의 압인과 같은 자리에 놓인다. */
function printHand(c: C, x: number, y: number, size: number) {
  place(c, x, y, 0.24, size);
  for (let i = -2; i < 2; i++) {
    oval(c, i * 31 + 11, -65 + 9 * (i + 0.5) ** 2, 13, 25, pink, undefined, 0, 0.18 * i);
  }
  oval(c, 64, -3, 15, 27, pink, undefined, 0, 0.65);
  oval(c, 0, 12, 54, 45, pink);
  heart(c, 2, 13, 21, cream);
  c.restore();
}

function arrival(f: Shot) {
  const { c, t, n, u, beat, at, pulse, bass } = f;
  if (n === 53) {
    const push = step(147.88, 148.64, t);
    theatre(f, -0.52 + u * 0.4, 0.11 + push * 0.33);
    const cam = lens(12 - u * 3, 4, 1.55, -0.08);
    const solo = deck(cam, 4, new Vector3(0, 0, 0), 1.55, 0.76);
    const w = 13 + push * 733;
    if (push > 0) {
      for (const s of [-1, 1]) {
        place(c, 640, solo.y + 43, 0, s, 1);
        for (let i = 0; i < 4; i++) {
          const y = 16 * i;
          poly(c, [[15, y], [w, y + i * 7 - 42]], undefined, [gold, pink, mint, peach][i], 5 + i);
        }
        c.restore();
      }
    }
    perform(f, [solo], d => {
      girl(f, d.x, d.y, d.scale * 1.96, t >= at(44, 1) ? open : listen, { edge: cream, front: 'both' });
    });
    if (t >= at(44, 1) && push > 0) {
      lettering(f, f.lines[43].ja[1].text, 640, 145, 100 + 12 * pulse, 1048, { ink: white, angle: -0.045, edge: dusk });
    } else {
      words(f, 640, 145, 77, 1048, { ...darkType, angle: -0.045, active: white, edge: dusk });
    }
    return;
  }

  const b = beat - 404;
  const lift = step(-4, -0.02, b);
  const openStage = n === 54 ? step(-4.06, -2.5, b) : 1;
  const heartBeat = (t - at(47)) / BEAT_PERIOD;
  const heartShot = n === 56;
  const cover = step(at(48) - 0.32, at(48) + 0.04, t);
  theatre(f, t * 0.24, 0.3 + 0.63 * lift);
  if (n === 54 && openStage < 1) {
    const x = 640 - 112 * openStage, y = 397 + 148 * openStage;
    const stamp = step(149.37, 150.14, t);
    const r = (254 + 10 * bass + 14 * pulse) * (1 - 0.64 * openStage);
    fade(c, 1 - openStage);
    well(c, x, y, r, 0.82 - 0.48 * openStage, t, false, pink);
    printHand(c, x, y, stamp * r * 0.0058);
    c.restore();
  }
  if (openStage > 0) {
    const down = heartShot ? step(-0.35, 2.35, heartBeat) : 0;
    place(c, 640, 360, 0, 1 + 0.016 * (b + 4) / 13 + 0.035 * down);
    c.translate(-640, -360);
    const cam = lens(9.3, 3.4 - 1.8 * down, 1.13, 0, 38);
    const decks = ranks(cam, lift);
    const cycle = b >= 3 && !heartShot;
    const same = cycle ? undefined : unison(heartShot ? heartBeat : b, heartShot ? 'heart' : 'land');
    perform(f, decks, d => {
      const rear = d.id >= 1 && d.id <= 3;
      const h = (rear ? 244 : 297) * (1 + down * 0.08);
      const landing = d.id === 5 ? step(-0.78, 0, b) : 1;
      if (!landing) {
        printHand(c, d.x, d.y, 0.21);
        return;
      }
      const index = [1, 2, 2, 1, 0, 0][d.id];
      const delay = 0.5 * index * step(3, 4.48, b) * (1 - step(5.2, 6.72, b));
      fade(c, landing);
      dancer(c, d.x, d.y - 146 * (1 - landing), h, b - 3 - delay, same);
      c.restore();
    }, lift);
    c.restore();
  }
  if (n === 54) {
    words(f, 640, 100, 55, 1100, { ...darkType, edge: dusk });
  } else {
    words(f, 640, 92, 64, 1020, { ...darkType, active: mint, edge: dusk });
    if (!heartShot) confetti(c, t - (f.phase + 406 * BEAT_PERIOD), 532, 576, 19, 0.73);
    if (heartShot) audience(c, t, beat, cover);
  }
}

function realSeat(f: Shot) {
  const { c, t, n, at } = f;
  const show = step(157.86, 158.15, t);
  const close = step(163.74, 164.1, t);
  const retreat = step(163.56, 164.1, t);
  if (retreat > 0) {
    fromAbove(f, 0);
    c.save();
    oval(c, 640, 358, (1 - retreat) * 798, (1 - retreat) * 780);
    c.clip();
  }
  theatre(f, t * 0.23, 0.53);
  const y = 344 - 6 * Math.sin((t - 158.3) * 2) * (1 - step(160, 161.05, t));
  const dancers: XY[] = [[126, 514], [296, 384], [986, 390], [1154, 528], [124, 222]];
  for (const [i, [x, sy]] of dancers.entries()) {
    fade(c, n === 58 ? 0.44 : 0.9);
    place(c, x, sy, 0, 1 - 0.38 * close);
    oval(c, 0, 0, 62, 15, '#ffbb98', plum, 2);
    girl(f, 0, 0, 125, i % 2 ? open : listen, { ink: dusk, flip: i > 1, groove: 0.84 });
    c.restore();
    c.restore();
  }
  for (let i = 0; i < 3; i++) {
    const a = t - at(49, i);
    const taut = step(-0.04, 0.14, a);
    for (const side of [-1, 1]) {
      const wire: Thread = {
        a: [640 + side * 144 * step(158.1, 158.27, t), 480 - i * 104], b: [640 + side * 663, 638 - i * 213],
        sag: (1 - taut) * 48 + 3 * Math.cos(t * 4 + i),
        width: 4 + 4 * bell(a - 0.11), ink: taut ? [gold, mint, pink][i] : '#ffcdc281',
        amp: 41 * bell(a - 0.15, 0.22), wave: a * 2.6, phase: t * 5,
      };
      thread(c, wire);
      if (taut > 0) {
        const pos = onThread(wire, 0.57);
        knot(c, ...pos, 0.41 + 0.38 * bell(a - 0.3), 0.2 + t * 0.9, cream);
      }
    }
  }
  // 창 바깥부터 무대가 돌아온다. 표정은 끝까지 같은 크기로, 현재 방송 프레임 한 장만 남긴다.
  if (retreat > 0) {
    c.restore();
    fade(c, 1 - step(0.31, 0.65, retreat));
    oval(c, 640, 358, (1 - retreat) * 798, (1 - retreat) * 780, undefined, peach, 4);
    c.restore();
  }
  const large = step(158.1, 159.42, t);
  if (t >= 158.1 && t < 164.1) {
    portrait(f, 3, 640, y, 338 + 46 * large, 486 + 44 * large, 0, close);
  } else if (t < 158.1) {
    girl(f, 640, 572, 346, listen, { front: 'right' });
  }
  if (n === 57) {
    const right = t >= at(48, 1);
    if (show < 1) audience(c, t, f.beat, 1 - show);
    words(f, right ? 1057 : 221, right ? 129 : 585, 47, 389, {
      ...darkType, active: white, edge: dusk, from: right ? 1 : 0, to: right ? 2 : 1, angle: right ? 0.08 : -0.08,
    });
  } else if (n === 59) {
    words(f, 193, 209, 47, 330, { ...darkType, edge: dusk, to: 1, angle: -0.09 });
  } else {
    for (let i = 0; i < 3; i++) {
      const age = t - at(49, i);
      if (age < 0) continue;
      const side = i === 1 ? -1 : 1;
      const x = 640 + side * 399;
      lettering(f, f.lines[48].ja[i].text.trim(), x, 157 + i * 107, 59 + 12 * bell(age - 0.13), 330, {
        face: 'display', ink: [gold, mint, gumColor][i], edge: dusk, angle: -0.12 * side,
      });
    }
    if (t >= at(49, 3)) words(f, 641, 655, 51, 480, { from: 3, ...darkType, edge: dusk });
  }
}
const gumColor = '#ffaabe';

function fromAbove(f: Shot, u: number) {
  const { c, beat } = f;
  theatre(f, 0.16 - u * 0.24, 0.88);
  const p = step(0.02, 0.38, u);
  const cam = lens(6.68 - p * 0.68, 15.3 + p * 0.7, 1.15, -0.1 + 0.08 * p + 0.04 * u);
  perform(f, orbit(cam), d => {
    const delay = d.id * 0.19 * (1 - step(0, 0.69, u));
    dancer(c, d.x, d.y, d.scale * 2.56, beat - delay);
  }, 1, step(0.07, 0.53, u));
}

function high(f: Shot) {
  const { c, t, at } = f;
  fromAbove(f, (t - 164.1) / Math.max(0.18, at(51) - 164.1));
  words(f, 640, 365, 45, 362, { rows: [1, 1], ...darkType, active: white, edge: plum });
  if (t > at(50, 1)) {
    const k = step(at(50, 1), at(51), t);
    const x = 345 + k * 600;
    sparkle(c, x, 502 + 133 * Math.sin(k * Math.PI), 29, gold);
  }
}

function finish(f: Shot) {
  const { c, u, t, age, at } = f;
  const fold = step(0.03, 0.63, u);
  const take = step(at(51, 1) + 0.25, at(51, 1) + 0.43, t);
  theatre(f, t / 3, 0.72 * (1 - take));
  const cam = lens(9, 3.75 - 1.38 * fold, 1, 0, 38);
  const same = unison(age / BEAT_PERIOD, 'finish');
  const zoom = step(0.18, 0.66, u);
  place(c, 640 + 70 * zoom, 362, 0, 1 + zoom);
  c.translate(-640, -360);
  fade(c, 1 - take);
  perform(f, ranks(cam, 1, fold), d => {
    fade(c, d.id === 5 ? 1 : 1 - step(0.19, 0.62, fold));
    dancer(c, d.x, d.y, lerp(246 + d.id * 10, 312, fold), 0, same);
    c.restore();
  });
  c.restore();
  c.restore();
  if (take > 0) {
    fade(c, take);
    const y = 358 + 57 * Math.sin((t - 168) * 2.7);
    const x = 723 + (t - 168.7) * 70;
    const a = step(169.34, 170.2, t);
    thread(c, { a: [x, y], b: [1330, y - 171], sag: 85 + 104 * a, width: 12, ink: gold });
    const turn = -1.83 - 0.3 * a;
    place(c, x + 3.9 * 262 * Math.sin(turn), y - 3.9 * 262 * Math.cos(turn), turn, 3.9);
    forearm(c, 241, undefined, 1);
    c.restore();
    knot(c, x, y, 1.05, -0.5 + a, pink);
    c.restore();
  }
  words(f, 640, 86, 72, 970, { ...darkType, edge: dusk });
}

export function finale(f: Shot) {
  if (f.n <= 56) arrival(f);
  else if (f.n < 59 || f.t < 164.1) realSeat(f);
  else if (f.n === 59) high(f);
  else finish(f);
}
