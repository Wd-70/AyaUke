import { clamp, lerp, TAU } from '../../engine';
import { P } from '../kawaikute/aya';
import { type Pose } from '../odo/pose';
import { action, cheeks, cyclePose, girl, handHeart, listen, open, pull, raised, reach } from './aya';
import { cream, frac, grad, heart, oval, paint, pink, place, plum, sparkle, step, surface, type C } from './kit';
import { BEAT_PERIOD } from './timeline';

// 앞쪽으로 뻗는 손의 여백까지 확보하되, 실제로 겹치는 자세 수만큼만 캔버스를 둔다.
const masks = new Map<number, C>();

/** 종이 바깥의 밝은 테와 실제 윤곽을 분리한다. 밝은 컵에 겹쳐도 다리와 샌들이 묻히지 않는다. */
function rim(c: C, ink: string, r: number) {
  const { width, height } = c.canvas;
  const mask = masks.get(width) ?? surface(width, height);
  masks.set(width, mask);
  mask.save();
  mask.clearRect(0, 0, width, height);
  mask.drawImage(c.canvas, 0, 0);
  mask.globalCompositeOperation = 'source-in';
  mask.fillStyle = ink;
  mask.fillRect(0, 0, width, height);
  mask.restore();
  c.save();
  c.globalCompositeOperation = 'destination-over';
  for (let i = 0; i < 6; i++) {
    const a = i * TAU / 6;
    c.drawImage(mask.canvas, r * Math.cos(a), r * Math.sin(a));
  }
  c.restore();
}

const axis = 0.475;
function poseFrame(c: C, beat: number, pose: Pose, edge: string, heartPose = 0) {
  const h = c.canvas.height * 0.78, x = c.canvas.width * axis, ground = c.canvas.height * 0.932;
  // 머리카락의 바람도 4박 후 원위치에 오도록 그루브의 기준시각을 함께 옮긴다.
  const t = 2 + 0.45 * Math.sin(beat * TAU / 4);
  const at = girl({ c, beat, t, phase: t - BEAT_PERIOD * beat }, x, ground, h, pose, {
    edge: '#713b53', outline: 0.0042, front: 'both', groove: 0.83, grip: 0.48,
  });
  rim(c, edge, h * 0.006);
  if (heartPose > 0) {
    const l = at('lhand'), r = at('rhand');
    const cx = (l[0] + r[0]) * 0.5, cy = (l[1] + r[1]) * 0.5;
    // 두 손가락 사이를 오려 낸 자두색 하트. 중심은 팔의 실시간 투영값이다.
    place(c, cx, cy, 0, h * 0.047 * heartPose);
    heart(c, 0, 0, 1, plum, '#ffe0cf', 0.32);
    heart(c, 0, 0, 0.63, pink);
    sparkle(c, 0.48, -0.42, 0.36, cream);
    c.restore();
  }
}

// 프레임 사이의 빠른 손을 겹쳐 그리지 않는다. 같은 박을 밟는 두 자리는 같은 그림을 본다.
const positions: C[] = [];
export function ensemble(startBeat = 0) {
  const drawn = new Map<number, HTMLCanvasElement>();
  return (beat: number) => {
    const b = frac(beat / 4) * 4;
    const ready = drawn.get(b);
    if (ready) return ready;
    const c = positions[drawn.size] ??= surface(436, 560);
    c.clearRect(0, 0, c.canvas.width, c.canvas.height);
    poseFrame(c, b + startBeat, cyclePose(b), cream);
    drawn.set(b, c.canvas);
    return c.canvas;
  };
}

let shared: C | undefined;
export function unison(b: number, kind: 'land' | 'heart' | 'finish', groove = b) {
  const c = shared ??= surface(528, 646);
  c.clearRect(0, 0, c.canvas.width, c.canvas.height);
  let pose: Pose;
  let join = 0;
  switch (kind) {
    case 'land':
      pose = action(b, [
        [-1, listen], [-0.18, raised], [0.28, { ...raised, head: 0.05 }],
        [1, pull], [2, reach], [2.36, { ...reach, lean: 0.2 }], [3, listen],
      ]);
      break;
    case 'heart':
      pose = action(b, [
        [0, listen], [0.34, cheeks], [0.86, open], [1.54, cheeks],
        [2.55, handHeart], [4.1, { ...handHeart, head: 0.13 }], [5.72, cheeks], [7.4, open], [8, listen],
      ]);
      join = step(2.05, 2.64, b) * (1 - step(4.1, 4.9, b));
      break;
    case 'finish':
      pose = action(b, [
        [0, listen], [1.04, raised], [2, pull], [3, reach],
        [5.2, P({ ...reach, ra: [1.59, 1.87], lean: 0.22 })], [7.2, reach],
      ]);
  }
  poseFrame(c, groove, pose, cream, join);
  return c.canvas;
}

/** 복제되는 것은 인쇄 인물뿐. 위치와 시차는 해당 시각의 카메라 및 음악이 정한다. */
export function dancer(c: C, x: number, y: number, h: number, sprite: HTMLCanvasElement) {
  const height = h / 0.78;
  const width = height * sprite.width / sprite.height;
  c.drawImage(sprite, x - width * axis, y - height * 0.932, width, height);
}

export function audience(c: C, t: number, beat: number, cover: number) {
  for (let i = 0; i < 15; i++) {
    const b = beat + Math.sin(i * 4.8) * 0.084;
    const sway = Math.sin(t * 4.2 + i * 1.2);
    const up = (0.5 + 0.5 * Math.cos(TAU * b)) * 22;
    const h = lerp(52, 100, (i * 7 % 13) / 13) + up;
    place(c, i * 97 - 23 + sway * 24, 756 - h - cover * (910 + 100 * Math.sin(i)), sway * 0.18, 0.9 + 5.6 * cover);
    const ink = grad(c, 0, -52, 0, 105, i % 2 ? '#5c3158' : '#352040', '#22162e');
    c.beginPath();
    c.moveTo(-29, 210);
    c.lineTo(-14, 20);
    c.quadraticCurveTo(-36, -16, -31, -29);
    c.quadraticCurveTo(-24, -35, -15, -19);
    c.lineTo(-20, -54);
    c.quadraticCurveTo(-10, -67, -4, -47);
    c.quadraticCurveTo(1, -72, 8, -52);
    c.quadraticCurveTo(21, -66, 19, -40);
    c.quadraticCurveTo(32, -41, 25, -16);
    c.lineTo(15, 20);
    c.lineTo(29, 210);
    c.closePath();
    paint(c, ink, '#ae6798', 2 * (1 - step(0.2, 0.72, cover)));
    if (i % 3 === 0 && clamp(1 - cover * 4)) oval(c, 0, 26, 18, 3, cream);
    c.restore();
  }
}
