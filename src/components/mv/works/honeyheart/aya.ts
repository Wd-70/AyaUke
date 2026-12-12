import { clamp, lerp, smooth, TAU } from '../../engine';
import { AYA_DAY, aya, type AyaPalette } from '../chidori/figure';
import { groove, P, walk } from '../kawaikute/aya';
import { joints, mixPose, type Pose } from '../odo/pose';
import { cream, grad, paint, place, poly, sparkle, white, type C, type Shot, type XY } from './kit';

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
  c.moveTo(-29, -2);
  c.bezierCurveTo(-30, -26, 30, -26, 29, -2);
  c.lineTo(43, len - 16);
  c.lineTo(-43, len - 16);
  c.closePath();
  paint(c, grad(c, -40, 0, 40, 0, '#efd4e0', pal.dress, '#fff7eb'), pal.line, 3.5);
  poly(c, [[-26, 8], [-28, len - 28], [-12, len - 26]], '#bd81a132');
  poly(c, [[-43, len - 30], [43, len - 30], [44, len - 16], [-44, len - 16]], pal.accent, pal.line, 2.5);
  poly(c, [[-37, len - 25], [36, len - 25]], undefined, white, 2.2);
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
  const [hx, hy] = j.head;
  const side = 1 - 0.55 * j.face;
  place(c, hx * 1000 + j.face * 12, hy * 1000, 0, 1);
  // 둥글게 모이는 앞머리와 빛이 닿는 옆 가닥.
  c.beginPath();
  c.moveTo(-83, -34);
  c.bezierCurveTo(-72, -97, 47, -101, 80, -36);
  c.quadraticCurveTo(76, 12, 59, 15);
  c.quadraticCurveTo(41, 18, 30, -17);
  c.bezierCurveTo(18, 25, 2, 37, -17, -9);
  c.quadraticCurveTo(-60, 56, -83, -34);
  paint(c, grad(c, 0, -78, 0, 25, '#9473cb', colors.hair, '#d7bffc'));
  // 옆을 볼 때 먼 쪽 리본의 끈이 앞머리 안에서 눈처럼 한 획만 드러나지 않게 덮는다.
  if (j.face > 0.26) {
    c.beginPath();
    c.moveTo(4, -32);
    c.bezierCurveTo(35, -67, 88, -52, 85, 20);
    c.quadraticCurveTo(66, 15, 58, 24);
    c.quadraticCurveTo(45, 22, 33, 16);
    c.quadraticCurveTo(14, 27, 5, 22);
    c.closePath();
    paint(c, grad(c, 0, -47, 0, 24, '#b59bea', colors.hair, '#d7bffc'));
  }
  for (let i = -2; i <= 2; i++) {
    const sx = i * 29;
    c.beginPath();
    c.moveTo(sx - 8, -27 + i * i * 3);
    c.quadraticCurveTo(sx, -32 + i * i * 3, sx + 7, -32 + i * i * 3);
    paint(c, undefined, '#fff6f69e', i === 0 ? 7 : 4.5);
  }
  place(c, -12 * side - 2 * j.face, -78, -0.2, side, 1);
  c.beginPath();
  c.moveTo(-107, -6);
  c.bezierCurveTo(-95, -52, -19, -68, 46, -49);
  c.quadraticCurveTo(-70, -49, -107, -6);
  paint(c, '#685077');
  poly(c, [[-85, 6], [-10, 12], [74, 7]], undefined, '#604859', 3);
  place(c, 60, -10, 0.46, 1);
  poly(c, [[-10, -15], [13, -13], [14, 14], [-10, 15]], '#dc3555', '#ffa991', 2);
  sparkle(c, 1, 0, 9, cream);
  c.restore();
  c.restore();
  c.restore();
  // 머리 앞에 놓이는 두 손과 소매. 손목 위치는 춤의 관절 투영과 공유한다.
  for (const [which, elbow, wrist, sign] of [['left', j.le, j.lh, -1], ['right', j.re, j.rh, 1]] as const) {
    const dx = wrist[0] - elbow[0], dy = wrist[1] - elbow[1];
    const front = o.front === 'both' || o.front === which;
    if (!front && (h < 220 || (j.face > 0.8 && which === 'right'))) continue;
    place(c, elbow[0] * 1000, elbow[1] * 1000, -Math.atan2(dx, dy), sign, 1);
    const len = 1000 * Math.hypot(dx, dy);
    if (front) forearm(c, len, colors, o.grip);
    else {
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
