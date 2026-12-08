// 그린 아야 — 베레모 + 검은 리본 트윈테일 + 하트·별 핀, 기준 그림의 흰 세일러 원피스(figure.ts 공용).
// 춤은 3D로 짜서 투영한다(groove — 무릎은 앞으로, 살짝 비스듬한 각도가 가장 잘 읽힌다). 눈·입은 그리지 않는다.
import { TAU, clamp, lerp } from '../../engine';
import { AYA_DAY, type AyaPalette, aya } from '../chidori/figure';
import { POSE, type Pose, type Pt, joints, walkPose } from '../odo/pose';
import { BEAT, COL, type Ctx, type Kit } from './kit';

export const P = (o: Partial<Pose>): Pose => ({ ...POSE.stand, ...o });

export const STAND = POSE.stand;
/** 머리 위 하트(두 손을 머리 위에서 모음) */
export const HEART_UP = P({ la: [-2.45, 2.55], ra: [2.45, -2.55], ll: [-0.1, -0.06], rl: [0.14, 0.06] });
/** 가슴 앞 손하트 */
export const HEART_CHEST = P({ la: [-0.35, 2.45], ra: [0.35, -2.45], head: 0.12, ll: [-0.06, -0.02], rl: [0.18, 0.08] });
/** 허리에 손, 턱 들기(새침) */
export const SASSY = P({ ...POSE.hips, head: -0.22, lean: -0.05, ll: [-0.1, -0.04], rl: [0.26, 0.2] });
/** 한 손 들어 Chu(손 키스) */
export const KISS = P({ ra: [2.0, -2.6], la: [-0.35, -0.2], head: 0.15, lean: 0.06, rl: [0.2, 0.14] });
/** 볼 콕 — 두 주먹을 볼 옆에 */
export const CHEEK = P({ la: [-1.45, 2.3], ra: [1.45, -2.3], head: 0.14 });
/** Chu 하기 전 — 오른손을 입가로 */
export const KISS_IN = P({ ra: [1.3, -2.15], la: [-0.5, 0.6], head: 0.1 });
/** Chu — 오른손을 위로 날림 */
export const KISS_OUT = P({ ra: [2.25, 2.05], la: [-0.5, 0.6], head: -0.12, lean: -0.04 });
/** 「ごめ〜ん」 — 검지로 볼을 콕, 다른 손은 허리, 고개 갸웃 */
export const POKE = P({ ra: [1.45, -2.3], la: [-0.7, 0.55], head: 0.2 });
/** 두 손 앞으로(폰을 든 듯) */
export const PHONE = P({ la: [-0.5, 1.9], ra: [0.5, -1.9], head: 0.22 });
/** 손 흔들기 */
export const WAVE = P({ ra: [2.5, 2.9], la: [-0.25, -0.15], head: -0.06 });
/** 한 손 들어 가리킴 */
export const POINT_UP = P({ ra: [2.6, 2.75], la: [-0.6, 0.6], head: -0.15, lean: -0.03 });
/** 기지개 */
export const STRETCH = P({ la: [-2.85, -3.0], ra: [2.85, 3.0], head: -0.2, lean: -0.04 });
/** 발차기(옆모습, 오른쪽으로) */
export const KICK = P({ face: 1, lean: -0.22, la: [0.9, 1.4], ra: [-0.9, -1.2], ll: [-0.05, 0.05], rl: [1.45, 0.05], head: -0.1 });

/**
 * 후렴 한 줄(「Chu！可愛くてごめん」, 8박) 팔 동작 — 유행 안무에서 알려진 두 동작을 발췌(사용자 허용 2026-12-08):
 * 「Chu!」 손 키스, 「ごめ〜ん」 볼에 검지. 나머지는 우리 동작.
 */
export const CHORUS_ARMS: Pose[] = [KISS_IN, KISS_OUT, CHEEK, { ...CHEEK, head: -0.14 }, POKE, { ...POKE, head: 0.3 }, HEART_CHEST, HEART_UP];
/** 전주·간주용 — 손하트·흔들기 */
export const INTRO_ARMS: Pose[] = [HEART_CHEST, { ...HEART_CHEST, head: -0.12 }, WAVE, { ...WAVE, head: 0.12 }, CHEEK, { ...CHEEK, head: -0.14 }, POINT_UP, HEART_UP];

const easeBack = (x: number) => 1 + 2.2 * (x - 1) ** 3 + 1.2 * (x - 1) ** 2;

/** t0부터 한 박에 하나씩 seq의 팔 동작 — 박이 떨어지면 다음 동작으로 탁(0.25박 동안, 살짝 지나쳤다 돌아옴) */
export function armsFrom(seq: Pose[], t: number, t0: number): Pose {
  const pos = (t - t0) / BEAT;
  const i = Math.floor(pos);
  const f = pos - i;
  const n = seq.length;
  const cur = seq[((i % n) + n) % n];
  const prev = seq[(((i - 1) % n) + n) % n];
  const k = f < 0.25 ? easeBack(f / 0.25) : 1;
  const m = (a: [number, number], b: [number, number]): [number, number] => [lerp(a[0], b[0], k), lerp(a[1], b[1], k)];
  return { ...cur, la: m(prev.la, cur.la), ra: m(prev.ra, cur.ra), head: lerp(prev.head, cur.head, k), lean: lerp(prev.lean, cur.lean, k) };
}

/**
 * 앞뒤 그루브 — 3D로 생각한 움직임을 화면에 투영한다(2026-12-08 사용자: 옆으로 굽히면 개다리춤, 앞뒤로 타야 한다).
 * 박에 두 무릎이 앞으로 굽으며 몸이 내려가고 윗몸이 살짝 숙여짐 → 박 사이에 펴짐. 두 박마다 한쪽 뒤꿈치를 톡(번갈아).
 */
export function groove(base: Pose, t: number, phase: number, amount = 1): Pose {
  const pos = (t - phase) / BEAT;
  const bf = pos - Math.floor(pos);
  const d = Math.pow(0.5 + 0.5 * Math.cos(TAU * bf), 1.6) * amount;
  const unit = Math.floor(pos / 2);
  const uf = pos / 2 - unit;
  const side = ((unit % 2) + 2) % 2 ? 1 : -1;
  const e = Math.pow(Math.sin(Math.PI * clamp(uf / 0.6)), 0.7) * amount;
  const knee = 0.1 * amount + 0.32 * d;
  const L = side === 1 ? e : 0;
  const R = side === -1 ? e : 0;
  return {
    ...base,
    ll: [-0.035 + 0.035 * L, -0.02 + 0.03 * L],
    rl: [0.035 - 0.035 * R, 0.02 - 0.03 * R],
    bend: [knee + 0.18 * L, knee + 0.18 * R],
    heel: [0.45 * L, 0.45 * R],
    fold: (base.fold ?? 0) + 0.02 * amount + 0.06 * d,
    sway: (base.sway ?? 0) + 0.008 * (R - L),
    head: base.head + 0.06 * (R - L),
  };
}

/** 이 곡의 아야 색 */
export const PAL: AyaPalette = { ...AYA_DAY, line: '#2a2230' };
/** 브릿지(공책) — 연필 회색 */
export const PENCIL: AyaPalette = {
  hair: '#d8d5d0',
  hairTip: '#c4c1bc',
  skin: '#f3f1ed',
  dress: '#f6f5f2',
  accent: '#d0cdc8',
  tie: '#b4b1ac',
  flower: '#f3f1ed',
  flowerCore: '#b4b1ac',
  line: COL.pencil,
};

export interface AyaDraw {
  flip?: boolean;
  /** 그루브 세기(0 = 가만히 선 자세 그대로) */
  groove?: number;
  pal?: AyaPalette;
  silhouette?: string;
  alpha?: number;
  /** 머리 장식 색 */
  acc?: string;
  noBeret?: boolean;
  outline?: number;
}

/** 아야 한 명. (x, ground) 발 닿는 바닥, h 키 */
export function drawAya(c: Ctx, K: Kit, x: number, ground: number, h: number, pose: Pose, t: number, o: AyaDraw = {}) {
  const phase = K.phase();
  const bf = ((((t - phase) / BEAT) % 1) + 1) % 1;
  const g = o.groove ?? 1;
  const swing = 0.16 * g * Math.sin(TAU * bf - 1.2);
  const acc = o.acc ?? (o.pal === PENCIL ? COL.pencil : COL.ink);
  aya(c, x, ground, h, g > 0 ? groove(pose, t, phase, g) : pose, {
    t,
    wind: 0,
    pal: o.pal ?? PAL,
    silhouette: o.silhouette,
    sailor: true,
    flip: o.flip,
    alpha: o.alpha,
    outline: o.outline ?? 0.0055,
    twin: { ribbon: acc, beret: acc, pin: acc, swing, noBeret: o.noBeret },
  });
}

/** 그 자세에서 관절의 화면 위치 — drawAya와 같은 그루브 */
export function jointAt(K: Kit, x: number, ground: number, h: number, pose: Pose, t: number, which: 'lhand' | 'rhand' | 'head' | 'neck' | 'hip' | 'lf' | 'rf' | 'lt' | 'rt', o: AyaDraw = {}): Pt {
  const g = o.groove ?? 1;
  const j = joints(g > 0 ? groove(pose, t, K.phase(), g) : pose, true);
  const p = j[which];
  return [x + (o.flip ? -1 : 1) * p[0] * h, ground + p[1] * h];
}

/** 옆모습 걷기(오른쪽을 보고 오른쪽으로) — phase는 걸음 진행 */
export function walk(phase: number): Pose {
  return { ...walkPose(phase), face: 1 };
}
