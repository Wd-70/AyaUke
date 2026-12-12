import { clamp, lerp, smooth, TAU } from '../../engine';
import { AYA_DAY, aya, type AyaPalette } from '../chidori/figure';
import { groove, P, walk } from '../kawaikute/aya';
import { joints, mixPose, type Pose } from '../odo/pose';
import { grad, oval, paint, place, poly, white, type C, type Shot, type XY } from './kit';

const colors: AyaPalette = {
  ...AYA_DAY, line: '#39243f', hair: '#c6aafa', hairTip: '#8f81de',
  skin: '#ffe0cf', dress: '#fffaf6', accent: '#ffbf49', tie: '#9d69d6',
};

export const listen = P({ face: 0.2, la: [-0.64, 0.56], ra: [1.33, -2.79], head: 0.16, lean: 0.05 });
export const cheeks = P({ la: [-1.44, 2.68], ra: [1.44, -2.68], head: -0.047, face: 0.12 });
export const offer = P({ la: [-1.05, 1.94], ra: [1.05, -1.94], head: 0.09, face: 0.1 });
export const open = P({ la: [-1.58, -2.17], ra: [1.58, 2.17], face: 0.16, lean: -0.07 });
export const overhead = P({ la: [-2.32, -3.89], ra: [2.32, 3.89], head: -0.13, lean: -0.04 });
export const give = P({ la: [-0.64, 0.56], ra: [1.17, 1.56], face: 0.55, lean: 0.13, head: -0.15 });
export const handHeart = P({ la: [-0.98, 1.96], ra: [0.98, -1.96], head: -0.13, face: 0.15 });
export const raised = P({ la: [-0.74, 0.84], ra: [1.53, -2.77], head: -0.085, face: 0.24, lean: -0.08 });
export const pull = P({ la: [-0.71, 0.83], ra: [1.26, -2.58], head: 0.14, face: 0.22 });
export const reach = P({ la: [-0.49, 0.55], ra: [0.82, -4.93], face: 0.69, lean: 0.16, head: -0.08 });

/** 보간 때 팔이 아래에서 위로 한 바퀴 돌아가지 않게 각도를 가까운 쪽으로 푼다. */
export function blend(a: Pose, b: Pose, k: number) {
  const limb = (x: XY, y: XY): XY => x.map((v, i) => y[i] - TAU * Math.round((y[i] - v) / TAU)) as XY;
  return mixPose(a, { ...b, la: limb(a.la, b.la), ra: limb(a.ra, b.ra) }, smooth(clamp(k)));
}
export function action(p: number, keys: [number, Pose][]) {
  for (let i = 1; i < keys.length; i++) {
    const [a, last] = keys[i - 1], [b, next] = keys[i];
    if (p < b) return blend(last, next, (p - a) / (b - a));
  }
  return keys[keys.length - 1][1];
}

export function walking(beat: number) {
  const pose = walk(beat * Math.PI);
  pose.head = -0.055 + Math.sin(beat * Math.PI) * 0.052;
  return pose;
}

/** 손가락이 모인 손. 손목은 (0,0), 손끝은 +y. 엄지까지 한 경로로 그린다. */
export function palm(c: C, skin: string, line: string, w: number, grip = 0) {
  c.beginPath();
  c.moveTo(-14, -10);
  c.bezierCurveTo(-12, 4, -23, 8, -23, 25);
  c.bezierCurveTo(-23, 40, -20, 49 - grip * 5, -8, 51 - grip * 6);
  c.bezierCurveTo(3, 54 - grip * 6, 14, 45 - grip * 3, 15, 29);
  c.bezierCurveTo(20, 31, 25, 26, 26, 16);
  c.bezierCurveTo(28, 6, 16, 8, 14, -10);
  paint(c, skin, line, w);
  c.beginPath();
  c.moveTo(-17, 33);
  c.quadraticCurveTo(-12, 47 - grip * 4, -3, 45 - grip * 4);
  paint(c, undefined, '#f1a78a88', 3.8);
}

export function forearm(c: C, len: number, pal = colors, grip = 0) {
  place(c, 0, len, 0, 1);
  palm(c, pal.skin, pal.line, 4, grip);
  c.restore();
  c.beginPath();
  c.moveTo(30.5, -1);
  c.lineTo(44, len - 16);
  c.lineTo(-44, len - 16);
  c.lineTo(-30.5, -1);
  paint(c, grad(c, -40, 0, 40, 0, '#efd4e0', pal.dress, '#fff7eb'), pal.line, 3.5);
  c.beginPath();
  c.moveTo(15, 2);
  c.quadraticCurveTo(25, 5, 27, len - 39);
  paint(c, undefined, '#ffffffbd', 4.4);
  poly(c, [[-26, 8], [-28, len - 28], [-12, len - 26]], '#bd81a132');
  poly(c, [[-43, len - 30], [43, len - 30], [44, len - 16], [-44, len - 16]], pal.accent, pal.line, 2.5);
  poly(c, [[-37, len - 25], [36, len - 25]], undefined, white, 2.2);
}

/** 모자·리본은 바탕 그림과 같은 머리 중심에 놓고 가르마의 반사광만 기울인다. */
function hair(c: C, face: number, wind: number, swing: number) {
  const side = 1 - 0.55 * face;
  const dx = face * 12;
  // 턱에 걸친 먼 쪽 옆머리와 리본을 가린다. 고개를 돌리면 아래턱만 코 쪽으로 이동한다.
  const jaw = face * 24;
  c.beginPath();
  c.moveTo(-60, -27);
  c.bezierCurveTo(-71, 23, -43 + face * 10, 75, jaw, 77.5);
  c.bezierCurveTo(53 + face * 17, 78, 69 + face * 8, 12, 61 + face * 6, -27);
  paint(c, grad(c, 0, -3, 0, 55, '#ecb4ad', '#ffdbcb', colors.skin), '#b3646b8c', 1.8);
  place(c, dx, 0, 0, 1);
  const wig = wind * 12 + swing * 5;
  c.beginPath();
  c.moveTo(-83, -33);
  c.bezierCurveTo(-75, -102, 64, -104, 84, -31);
  c.quadraticCurveTo(88, 6, 75 + wig, 15);
  c.quadraticCurveTo(61 + wig, 24, 53, 4);
  c.bezierCurveTo(53, 27, 31 + wig, 26, 25, -9);
  c.bezierCurveTo(24, 23, -9 + wig, 41, -21, -6);
  c.bezierCurveTo(-38 + wig, 33, -74 + wig, 20, -83, -33);
  paint(c, grad(c, 12, -77, 2, 23, '#8061b2', '#b296ed', '#d8bffd'));
  c.save();
  c.clip();
  for (let i = -2; i <= 2; i++) {
    const x = i * 27 + wig;
    c.beginPath();
    c.moveTo(x * 0.36 + 9, -78);
    c.quadraticCurveTo(x * 1.24 - 2, -43, x, 28);
    c.quadraticCurveTo(x * 1.16 + 3, -32, x * 0.36 + 9, -78);
    paint(c, i % 2 ? '#fce3fc42' : '#58388a2b');
    const r = -28 + i * i * 2 + Math.sin(1 + i) * 2;
    c.beginPath();
    c.moveTo(x - 10, r);
    c.quadraticCurveTo(x, r - 4, x + 10, r - 1);
    c.quadraticCurveTo(x + 2, r + (i % 2 ? 5 : 10), x - 10, r);
    paint(c, '#fff4f785');
  }
  c.restore();

  for (const s of [-1, 1]) {
    // 가까운 쪽은 귀 앞을 타고, 뒤쪽은 뺨 너머로 짧아진다.
    const bow = wind * 9 + swing * 6;
    const k = s === -1 ? 1 : 1 - smooth(clamp((face - 0.28) / 0.42));
    const len = 33 + 112 * k;
    const x = (s < 0 ? 67 - face * 20 : 65 - face * 3) * s - dx;
    place(c, x, -9, 0, s, 1);
    c.beginPath();
    c.moveTo(1, 0);
    c.bezierCurveTo(11, 15, 26 + bow, len * 0.54, 18 + bow, len);
    c.bezierCurveTo(11, len * 0.8, 6 + bow, len * 0.43, 1, 0);
    paint(c, grad(c, 3, 0, 10, len, '#cdaffa', '#b396e9'));
    c.restore();
  }

  // 3/4 이상에서는 뒤쪽 매듭이 앞쪽으로 넘어오지 않는다.
  for (const s of [-1, 1]) {
    const visibility = s < 0 ? 1 : 1 - smooth(clamp((face - 0.17) / 0.27));
    if (!visibility) continue;
    const x = s * 90 * side - face * 20 - dx;
    place(c, x, -35, s * 0.12 + swing * 0.4, visibility);
    for (const wing of [-1, 1]) {
      place(c, 0, 0, 0, wing, 1);
      c.beginPath();
      c.moveTo(1, 0);
      c.bezierCurveTo(35, -34, 50, -8, 30, 5);
      c.quadraticCurveTo(23, 10, 1, 0);
      paint(c, grad(c, 0, 0, 36, -10, '#281e32', '#584566', '#1b1825'), '#211931', 2.4);
      c.beginPath();
      c.moveTo(9, -1);
      c.quadraticCurveTo(36, -14, 31, -4);
      c.quadraticCurveTo(24, 4, 9, -1);
      paint(c, '#251938');
      poly(c, [[4, 1], [9 + wind * 22 * wing, 35], [13 + wind * 21 * wing, 45], [14 + wind * 16 * wing, 31], [8, 3]], '#453354');
      c.restore();
    }
    oval(c, 0, 0, 8, 8.5, '#33233f', '#16131f', 2.3);
    oval(c, -2.5, -3, 3.3, 1.8, '#967fb0');
    c.restore();
  }
  c.restore();

  const w = 112 * side + 10;
  place(c, -12 * side + face * 10, -78, -0.2, w / 120, 1);
  c.beginPath();
  c.moveTo(-118, -1);
  c.bezierCurveTo(-113, -77, 113, -82, 118, -2);
  c.bezierCurveTo(114, 24, -102, 35, -118, -1);
  paint(c, grad(c, -22, -59, 9, 18, '#574566', '#2b203c', '#20192c'), '#281b31', 2.1);
  c.beginPath();
  c.moveTo(-106, -6);
  c.bezierCurveTo(-87, -51, -20, -64, 45, -50);
  c.quadraticCurveTo(-62, -44, -106, -6);
  paint(c, '#89769a95');
  c.beginPath();
  c.moveTo(-92, 8);
  c.quadraticCurveTo(16, 25, 98, 3);
  paint(c, undefined, '#685073', 2.6);
  place(c, 59, -13, 0.37, 1);
  poly(c, [[-12, -15], [13, -13], [14, 14], [-12, 15]], '#ce3552', '#ffac8d', 2.2);
  poly(c, [[-6, 8], [0, -9], [7, 8]], undefined, '#ffe5b4', 2.8);
  poly(c, [[-4, 3], [5, 3]], undefined, '#ffe5b4', 2.2);
  c.restore();
  c.restore();
}

export interface Look {
  groove?: number;
  flip?: boolean;
  ink?: string;
  wind?: number;
  edge?: string;
  front?: 'left' | 'right' | 'both';
  grip?: number;
  outline?: number;
}

export function girl(f: Pick<Shot, 'c' | 't' | 'phase' | 'beat'>, x: number, ground: number, h: number, base: Pose, o: Look = {}) {
  const { c, phase, t, beat } = f;
  const amount = o.groove ?? 0.73;
  const pose = amount ? groove(base, t, phase, amount) : base;
  const j = joints(pose, true);
  const pal = o.edge ? { ...colors, line: o.edge } : colors;
  const acc = '#261d32';
  const swing = 0.13 * amount * Math.sin(TAU * beat - 1.26) + Math.sin(beat * Math.PI - 0.6) * 0.066;
  aya(c, x, ground, h, pose, {
    pal, t, wind: o.wind ?? 0, outline: o.outline ?? 0.005, sailor: true,
    silhouette: o.ink, flip: o.flip, twin: { ribbon: acc, beret: acc, pin: acc, swing },
  });
  const at = (key: 'lhand' | 'rhand' | 'head' | 'lf' | 'rf' | 'neck'): XY =>
    [x + (o.flip ? -1 : 1) * h * j[key][0], ground + h * j[key][1]];
  if (o.ink) return at;
  place(c, x, ground, 0, (o.flip ? -1 : 1) * h / 1000, h / 1000);
  // 동작에 따라 기우는 타이 매듭과 금색 깃 안쪽의 얇은 음영.
  const [nx, ny] = j.neck;
  place(c, nx * 1000, ny * 1000, pose.lean, 1 - 0.6 * j.face, 1);
  for (const side of [-1, 1]) {
    poly(c, [[side * 30, 37], [side * 15, 74], [side * 8, 68]], '#d16d5466');
    poly(c, [[side * 64, 43], [side * 18, 77]], undefined, '#c96b418c', 2);
  }
  c.beginPath();
  c.moveTo(-19, 54);
  c.bezierCurveTo(-8, 48, 13, 50, 20, 55);
  c.quadraticCurveTo(16, 66, 10, 74);
  c.lineTo(-9, 74);
  c.closePath();
  paint(c, grad(c, -16, 55, 18, 63, '#805798', '#c3a2f7', '#915fc8'), '#915db9', 1.7);
  poly(c, [[-9, 75], [10, 75]], undefined, '#773b8e', 2.4);
  c.restore();
  const [hx, hy] = j.head;
  place(c, hx * 1000, hy * 1000, 0, 1);
  hair(c, j.face, (o.flip ? -1 : 1) * (o.wind ?? 0), swing);
  c.restore();
  // 머리 앞에 놓이는 두 손과 소매. 손목 위치는 춤의 관절 투영과 공유한다.
  for (const [which, elbow, wrist, sign] of [['left', j.le, j.lh, -1], ['right', j.re, j.rh, 1]] as const) {
    const dx = wrist[0] - elbow[0], dy = wrist[1] - elbow[1];
    const front = o.front === 'both' || o.front === which;
    if (!front && (h < 220 || (j.face > 0.8 && which === 'right'))) continue;
    place(c, elbow[0] * 1000, elbow[1] * 1000, -Math.atan2(dx, dy), sign, 1);
    const len = 1000 * Math.hypot(dx, dy);
    if (front) {
      // 앞소매 안쪽이 머리 위를 지날 때도 팔꿈치 아래의 옷이 끊기지 않는다.
      oval(c, 0, 0, 30.1, 30, '#fff1ea');
      forearm(c, len, colors, o.grip);
    } else {
      c.translate(0, len);
      palm(c, colors.skin, colors.line, 2.3, 0.7);
    }
    c.restore();
  }
  c.restore();
  return at;
}

/** 4박 주기. 손을 귀에 대기 → 보내기 → 받기. 관절의 각을 잇고 내려오는 발은 고정한다. */
export function cyclePose(b: number) {
  return action(b, [[0, listen], [0.8, pull], [1.65, reach], [2.4, give], [3.2, raised], [4, listen]]);
}

/** 1절 포인트. 양 볼에 들어오기 직전 손목이 가장 가깝다. */
export function cheekDance(b: number) {
  return action(b, [
    [-0.9, P({ la: [-0.48, 0.98], ra: [0.48, -0.98] })],
    [0, P({ la: [-1.17, 2.34], ra: [1.17, -2.34], fold: 0.13 })],
    [1, P({ la: [-0.88, 1.84], ra: [0.88, -1.84], head: 0.14 })],
    [2, cheeks], [2.5, { ...cheeks, head: 0.13 }], [3.9, offer], [5.6, open], [7.1, give],
  ]);
}

export function handCenter(left: XY, right: XY): XY {
  return [lerp(left[0], right[0], 0.5), lerp(left[1], right[1], 0.5)];
}
