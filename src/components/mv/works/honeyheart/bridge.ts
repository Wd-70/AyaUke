import { clamp, lerp } from '../../engine';
import { girl, listen } from './aya';
import {
  bell, cream, dusk, dust, fade, field, gold, mint, oval, peach, place, plum, poly, glow,
  sparkle, step, white, type Shot,
} from './kit';
import { darkType, words } from './lettering';
import { knot, onThread, thread, type Thread } from './paper';
import { portrait } from './portrait';
import { lens, orbit, perform, theatre } from './stage';

function whisper(f: Shot) {
  const { c, t, at, n, voice } = f;
  const growth = step(at(41, 1) + 0.8, at(41, 2) + 0.57, t);
  const out = step(139.55, 139.92, t);
  const x = 450 + 41 * growth, y = 353 + 14 * Math.sin((t - 134) * 1.2);
  field(c, dusk, '#372443', dusk);
  const dy = 14 * Math.sin(3 * t);
  const first = t < at(41, 2);
  const age = t - at(41, first ? 1 : 2);
  const p = step(139.7, 140.3, t);
  const join: [number, number] = [lerp(x, 636, p), lerp(y + 57, 464, p)];
  const wire: Thread = {
    a: join, b: [1301, 408 + dy], sag: 1 + 24 * Math.sin(age * 1.5),
    amp: 37 * step(0, 0.14, age) * voice, cycles: 6,
    phase: age * 3.6, wave: age * 0.77, ink: first ? cream : mint, width: 2 + voice * 5,
  };
  thread(c, wire);
  thread(c, { a: [-20, 344], b: join, sag: 28, width: 2.6 + 3 * voice, ink: peach });
  for (let i = 0; i < 3; i++) {
    const p = clamp(age * 0.83 - i * 0.07);
    const q = onThread(wire, p);
    fade(c, step(0.13, 0.32, p) * (1 - step(0.77, 1, p)));
    sparkle(c, ...q, 15 * voice + 3, white, -0.16);
    c.restore();
  }
  dust(c, t * 0.31, '#ffe9d398', 14);
  if (t >= 134.2 && t < 139.9) {
    const w = 274 + 45 * growth;
    portrait(f, 2, x, y, w, 397 + growth * 48, 0.055 * Math.sin(t * 1.5) - 0.055, out);
  }
  if (p > 0) knot(c, ...join, p * 2, -0.28 + p, peach);
  if (n === 48 && t < at(41, 1)) {
    words(f, 882, 306, 115, 320, { ...darkType, face: 'book', to: 1 });
  } else {
    const show = n === 50 ? 3 : n === 49 ? 2 : 1;
    words(f, 923, 316, n === 50 ? 59 : 79, 522, { ...darkType, face: 'book', from: show, to: show + 1, active: first ? cream : mint });
  }
}

/** 시점 축 하나로 51과 52를 통과한다. round가 들릴 때 회전이 가장 빨라진다. */
export function bridge(f: Shot) {
  if (f.n <= 50) return whisper(f);
  const { c, t, at, n } = f;
  const start = at(42);
  const p = clamp((t - start) / Math.max(0.3, at(44) - start));
  const q = p - 0.53 * Math.sin(2 * Math.PI * p) / (2 * Math.PI);
  const yaw = Math.PI + Math.PI * q - Math.PI / 6;
  const rise = step(0, 0.57, p), drop = step(0.7, 1, p);
  const r = 6.3 + 5.2 * rise - 3.87 * drop;
  const h = 2.45 + 7.8 * rise - 6.4 * drop;
  const cam = lens(r, h, 0.43 + 0.18 * (1 - rise) - 2.15 * drop, yaw, 47 - 5 * rise + 6 * drop);
  theatre(f, yaw, 0.29 + q * 0.38);
  const decks = orbit(cam);
  // 뒤쪽 베레모와 영문을 떼어 놓는다. 인물뿐 아니라 무대의 실과 테까지 한 번에 움직인다.
  place(c, 0, 64 * step(0.22, 0.51, p) * (1 - step(0.805, 0.96, p)), 0, 1);
  const cue = step(at(43, 1) - 0.34, at(43, 1) + 0.49, t);
  for (const d of decks) {
    if (d.id === 5) {
      // ‘me your honey’에 그림자가 없는 한 자리에서만 바깥쪽으로 빛이 번진다.
      const r = d.scale * (1.38 + cue * 0.61);
      fade(c, cue);
      oval(c, d.x, d.y, r, r, glow(c, d.x, d.y, r, '#fff6bf', '#ffbf55a6', '#ff9c3900'));
      c.restore();
      continue;
    }
    const y = d.y - 1.23 * d.scale, r = 2.35 * d.scale;
    fade(c, step(0.07, 0.52, p) * (1 - 0.67 * cue));
    oval(c, d.x, y, r, r, glow(c, d.x, y, r, '#ffcd99de', '#f4859261', '#dc638600'));
    c.restore();
  }
  perform(f, decks, d => {
    if (d.id === 5) {
      const { x, y, scale } = d;
      const wave = (t - at(43, 1) + 4.5) / 0.75;
      const radius = 1.04 + 0.47 * (wave - Math.floor(wave));
      fade(c, cue * (1 - step(1.08, 1.51, radius)));
      poly(c, d.top.map(([px, py]) => [x + radius * (px - x), y + radius * (py - y)]), undefined, gold, scale * 0.04);
      c.restore();
      sparkle(c, x, y, scale * (0.15 + cue * 0.12 + 0.09 * Math.sin(t * 6)), white, -0.14);
      return;
    }
    const kj = step(0.08, 0.48, p + d.id * 0.012);
    if (kj > 0) {
      // 하강할 때 인물이 발판 안으로 수축하면 여섯 자리가 모두 비어 보인다.
      const shade = 1 - step(0.55, 0.96, drop);
      fade(c, kj * shade);
      girl(f, d.x, d.y, d.scale * (0.15 + 1.73 * kj), listen, { ink: dusk, wind: 0.04, groove: 0.48 });
      c.restore();
    }
  }, { empty: 5 });
  c.restore();
  // 하강하며 뒷줄을 그늘에 묻어 앞의 빈자리에 초점을 넘긴다.
  if (drop > 0) {
    const veil = c.createLinearGradient(0, 0, 0, 489);
    veil.addColorStop(0, dusk);
    veil.addColorStop(0.35, plum);
    veil.addColorStop(1, '#42294500');
    fade(c, step(0.22, 0.73, drop));
    c.fillStyle = veil;
    c.fillRect(0, 0, 1280, 529);
    c.restore();
  }
  if (p < 0.25) {
    const x = 625 - 212 * p, y = 454 + 2500 * p;
    const a = step(0, 0.25, p);
    thread(c, { a: [-140, y - 100], b: [1460, y + 146], sag: -33, width: 9 + 34 * a, ink: peach });
    knot(c, x, y, 2.4 + 3 * a, 0.61 + a, gold);
  }
  if (p < 0.22) {
    for (const sign of [-1, 1]) {
      const k = step(-0.12, 0.23, p);
      const x = 640 + sign * (391 + 839 * k);
      oval(c, x, 440, 515, 718, '#422945', peach, 10);
      oval(c, x, 440, 482, 690, undefined, '#ffb58080', 3);
    }
  }
  // 너의 곁을, round and round 두 덩어리는 따로 읽힌다.
  const last = t >= at(n === 51 ? 42 : 43, 1);
  place(c, 640, 85, 0, 1);
  oval(c, 0, 4, 308, 63, '#301b3533');
  c.restore();
  words(f, 640, 85, 62 + 7 * bell(t - at(42, 1)), 762, {
    from: last ? 1 : 0, to: last ? 2 : 1, active: cream, edge: dusk, face: last ? 'display' : n === 51 ? 'book' : 'type',
  });
}
