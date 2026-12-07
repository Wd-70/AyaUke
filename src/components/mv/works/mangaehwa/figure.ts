// 만개화의 아야 — 千鳥의 figure.ts(같은 흰 오프숄더 세일러 원피스, 바람에 날리는 머리·치마)를 그대로 쓰고,
// 이 곡에서 구간마다 바뀌는 그리는 방식(PLAN.md '인물')과 춤에 쓰는 '두 손의 긴 흰 천'을 더한다.
//   1절·후렴1 먹 선화(담채) → 2절 달빛 역광 실루엣(옷 색 없음) → 후렴2·3 색을 입힌 아야(분홍 조명)
// 얼굴에 눈·입은 그리지 않는다. 바보털은 노란색(선화에서는 옅은 담채로).
import { clamp, lerp } from '../../engine';
import { type Pose, type Pt, POSE, joints, mixPose } from '../odo/pose';
import { AYA_DAY, type AyaPalette, aya } from '../chidori/figure';
import { mixHex } from '../../paint';

type Ctx = CanvasRenderingContext2D;
export type { Pose, Pt };
export { POSE, mixPose };

/** 먹 선화 + 옅은 담채 — 윤곽은 먹, 안은 한지에 가까운 색(머리는 연보라 물, 깃·바보털은 옅은 노랑) */
export const AYA_INK: AyaPalette = {
  hair: '#d8cfe0',
  hairTip: '#b4abc4',
  skin: '#f4ebe0',
  dress: '#fbf8f1',
  accent: '#eadb9e',
  tie: '#cbbfe0',
  flower: '#f6f2f8',
  flowerCore: '#b9a9d4',
  line: '#1c1a1a',
};

/** 색을 입힌 아야 — 분홍 조명이 k만큼 물듦(후렴2·3) */
export function ayaWashed(k: number, tint = '#f4b3c6'): AyaPalette {
  const m = (c: string, a = 1) => mixHex(c, tint, k * 0.28 * a);
  return {
    hair: m(AYA_DAY.hair),
    hairTip: m(AYA_DAY.hairTip),
    skin: m(AYA_DAY.skin, 0.8),
    dress: m(AYA_DAY.dress, 1.2),
    accent: m(AYA_DAY.accent, 0.5),
    tie: m(AYA_DAY.tie),
    flower: m(AYA_DAY.flower),
    flowerCore: AYA_DAY.flowerCore,
    line: mixHex(AYA_DAY.line, '#6a2a48', k * 0.6),
  };
}

export type AyaStyle = { kind: 'ink' } | { kind: 'silhouette'; color: string } | { kind: 'color'; pal: AyaPalette };

export interface FigOpts {
  t: number;
  wind: number;
  style: AyaStyle;
  flip?: boolean;
  alpha?: number;
}

/** 아야 한 명 — (x, ground)가 발 닿는 곳, h가 키(px) */
export function figure(c: Ctx, x: number, ground: number, h: number, pose: Pose, o: FigOpts) {
  const s = o.style;
  if (s.kind === 'silhouette') aya(c, x, ground, h, pose, { t: o.t, wind: o.wind, silhouette: s.color, flip: o.flip, alpha: o.alpha });
  else if (s.kind === 'ink')
    // 작게 그릴수록 선이 상대적으로 굵어야 붓 선으로 읽힌다(키 150px에서 약 1.6px)
    aya(c, x, ground, h, pose, { t: o.t, wind: o.wind, pal: AYA_INK, outline: clamp(1.7 / h, 0.006, 0.011), flip: o.flip, alpha: o.alpha, sailor: true });
  else aya(c, x, ground, h, pose, { t: o.t, wind: o.wind, pal: s.pal, flip: o.flip, alpha: o.alpha, sailor: true });
}

/** 손 위치(화면 좌표) — 천을 쥔 손 */
export function handsAt(x: number, ground: number, h: number, pose: Pose, flip = false): [Pt, Pt] {
  const j = joints(pose, true);
  const f = flip ? -1 : 1;
  const at = (p: Pt): Pt => [x + p[0] * h * f, ground + p[1] * h];
  return [at(j.lhand), at(j.rhand)];
}

// ── 춤 ─────────────────────────────────────────────

/** 한삼 춤 동작 — 칼 없이 두 손의 긴 천을 휘두른다(크고 느린 원, 박마다 무릎으로 무게) */
const D = (o: Partial<Pose>): Pose => ({ ...POSE.stand, ...o });
export const SLEEVE_DANCE: Pose[] = [
  // 오른팔을 머리 위로 크게 감아 올림
  D({ lean: -0.08, la: [-0.7, -0.4], ra: [2.5, 2.9], ll: [-0.12, -0.05], rl: [0.22, 0.12], head: -0.15 }),
  // 두 팔을 옆으로 펼쳐 날개처럼 — 다리는 모든 동작에서 무릎이 바깥을 향하게(허벅지 각 > 정강이 각, 왼쪽은 반대).
  // 한 동작만 무릎이 안쪽이면 그 사이를 지날 때 다리가 곧게 펴지는 순간이 생기고, 가라앉는(dip) 중이면 무릎이 반대로 홱 꺾인다(2026-12-07 사용자)
  D({ lean: 0.04, la: [-1.75, -2.1], ra: [1.6, 1.25], ll: [-0.2, -0.14], rl: [0.3, 0.16], head: 0.1 }),
  // 왼팔을 위로, 몸을 왼쪽으로 기울임
  D({ lean: 0.14, la: [-2.6, -3.0], ra: [0.9, 0.3], ll: [-0.25, 0.05], rl: [0.14, 0.08], head: 0.2 }),
  // 두 팔을 앞으로 모아 내림(천이 아래로 흐름)
  D({ lean: -0.04, la: [-0.5, 0.35], ra: [0.5, -0.35], ll: [-0.3, 0.15], rl: [0.3, -0.1], head: 0.25, fold: 0.08 }),
];

/**
 * 춤 자세 — 동작 사이를 천천히 부드럽게(사인 곡선) 넘어가고, 한 동작에 한 번 숨 쉬듯 몸이 살짝 가라앉았다 올라온다.
 * 박마다 무릎을 툭툭 굽히던 것은 이 곡에 경박해 보여 뺐다(2026-12-07 사용자). pos = 박 위치
 */
export function sleeveDanceAt(pos: number, beatsPerMove = 2): Pose {
  const seq = SLEEVE_DANCE;
  const m = pos / beatsPerMove;
  const i = Math.floor(m);
  const f = m - i;
  const a = seq[((i % seq.length) + seq.length) % seq.length];
  const b = seq[(((i + 1) % seq.length) + seq.length) % seq.length];
  // 동작의 85% 동안 넘어가고 끝에서 잠깐 머묾 — 시작·끝이 모두 느려 휘두르는 천이 무게 있게 흐른다
  const k = 0.5 - 0.5 * Math.cos(Math.PI * clamp(f / 0.85));
  const p = mixPose(a, b, k);
  const dip = 0.014 * (0.5 - 0.5 * Math.cos(2 * Math.PI * f));
  return { ...p, dip: (p.dip ?? 0) + dip };
}

// ── 긴 흰 천 ────────────────────────────────────────

export interface ClothOpts {
  /** 천 길이(초) — 손이 지나온 자리를 이만큼 따라간다 */
  span?: number;
  /** 손에서의 폭(px) */
  width?: number;
  /** 흘러가는 쪽(px/초) — 바람·중력 */
  drift?: Pt;
  color?: string;
  edge?: string;
  alpha?: number;
  seed?: number;
  /** 천의 일부만(u0~u1) — 앞뒤 깊이가 바뀌는 자리에서 둘로 나눠 그릴 때 */
  u0?: number;
  u1?: number;
}

/**
 * 손에 쥔 긴 천 — 손이 지나온 길(hand(t − s))을 따라 끝이 늦게 따라오는 리본. 같은 시각이면 같은 모양(결정적).
 * 끝으로 갈수록 가늘어지고 드리프트(바람·처짐)로 흘러간다. 끝점을 돌려준다(꽃이 피는 자리).
 */
/** 천 위의 한 점(u 0 = 손, 1 = 끝) */
export function clothPoint(hand: (tt: number) => Pt, t: number, u: number, o: ClothOpts = {}): Pt {
  const span = o.span ?? 1.1;
  const dr = o.drift ?? [20, 60];
  const s = u * span;
  const p = hand(t - s);
  // 물결 — 손에서 끝으로 흘러가는 잔물결
  const wv = Math.sin(t * 5.2 - u * 7 + (o.seed ?? 0)) * 10 * u;
  return [p[0] + dr[0] * s + wv * 0.6, p[1] + dr[1] * s * s + wv];
}

export function cloth(c: Ctx, hand: (tt: number) => Pt, t: number, o: ClothOpts = {}): Pt {
  const N = 28;
  const w0 = o.width ?? 14;
  const seed = o.seed ?? 0;
  const u0 = o.u0 ?? 0;
  const u1 = o.u1 ?? 1;
  const uOf = (i: number) => lerp(u0, u1, i / N);
  const mid: Pt[] = [];
  for (let i = 0; i <= N; i++) mid.push(clothPoint(hand, t, uOf(i), o));
  const left: Pt[] = [];
  const right: Pt[] = [];
  for (let i = 0; i <= N; i++) {
    const a = mid[Math.max(0, i - 1)];
    const b = mid[Math.min(N, i + 1)];
    const dx = b[0] - a[0];
    const dy = b[1] - a[1];
    const m = Math.hypot(dx, dy) || 1;
    const u = uOf(i);
    // 천이 비틀리며 폭이 넓어졌다 좁아짐 — 납작한 끝(공처럼 보이지 않게 끝을 둥글리지 않음)
    const tw = 0.55 + 0.45 * Math.abs(Math.cos(t * 2.3 - u * 4 + seed));
    const w = w0 * lerp(1, 0.35, u) * tw * 0.5;
    left.push([mid[i][0] - (dy / m) * w, mid[i][1] + (dx / m) * w]);
    right.push([mid[i][0] + (dy / m) * w, mid[i][1] - (dx / m) * w]);
  }
  c.save();
  c.globalAlpha *= o.alpha ?? 1;
  c.beginPath();
  c.moveTo(left[0][0], left[0][1]);
  for (const p of left) c.lineTo(p[0], p[1]);
  for (let i = right.length - 1; i >= 0; i--) c.lineTo(right[i][0], right[i][1]);
  c.closePath();
  if (o.edge) {
    c.strokeStyle = o.edge;
    c.lineWidth = 1.6;
    c.lineJoin = 'round';
    c.stroke();
  }
  c.fillStyle = o.color ?? '#fbf8f1';
  c.fill();
  c.restore();
  return mid[N];
}
