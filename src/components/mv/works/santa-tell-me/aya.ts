// 그린 아야 — 이 클립(2026.11.07)의 의상: 흰 오프숄더 세일러 원피스(노란 깃·연보라 타이), 크게 기울여 쓴 검은 베레모(빨간 네모 'A' 배지),
// 라벤더 긴 생머리, 모자 테 아래 연보라·흰 꽃핀, 등나무 귀걸이. 바보털은 베레모에 가려 안 보인다. 눈·입은 그리지 않는다.
// 몸은 공용 chidori/figure.ts(뼈대는 odo/pose.ts) — 옛 카드 인쇄라 명암 없이 평평한 색 + 잉크 윤곽, 판 어긋남을 조금.
import { clamp, lerp } from '../../engine';
import { mixHex } from '../../paint';
import { type AyaPalette, aya } from '../chidori/figure';
import { POSE, type Pose, joints, mixPose, walkPose } from '../odo/pose';
import { COL, type Ctx, type Pt } from './kit';

export type { Pose };
export { POSE, mixPose, walkPose };

export const P = (o: Partial<Pose>): Pose => ({ ...POSE.stand, ...o });

/** 카드 인쇄 색 — 전신 그림 고증을 조금 바랜 종이 색으로 */
export const AYA_CARD: AyaPalette = {
  hair: '#bba6ec',
  hairTip: '#8f9fe0',
  skin: '#fde6da',
  dress: '#fbf5ea',
  accent: '#efc04f',
  tie: '#a78ade',
  flower: '#f6f0ff',
  flowerCore: '#9f84dc',
  line: COL.ink,
};

export const BERET = { color: '#2a2833', badge: '#d8434b', mark: '#f4ead6' };

/** 조명 색을 옷·머리에 물들인 팔레트(곡 분위기는 wash로 맞춘다 — 의상은 그대로) */
export function washPal(tint: string, k: number, line: string = COL.ink): AyaPalette {
  const w = (c: string) => mixHex(c, tint, k);
  return {
    hair: w(AYA_CARD.hair),
    hairTip: w(AYA_CARD.hairTip),
    skin: w(AYA_CARD.skin),
    dress: w(AYA_CARD.dress),
    accent: w(AYA_CARD.accent),
    tie: w(AYA_CARD.tie),
    flower: w(AYA_CARD.flower),
    flowerCore: w(AYA_CARD.flowerCore),
    line,
  };
}

export interface AyaDraw {
  pal?: AyaPalette;
  flip?: boolean;
  /** 한 색 실루엣(역광) */
  silhouette?: string;
  /** 판 어긋남 — 잉크 판을 이만큼(px) 비켜 한 번 더 찍는다. 0이면 없음 */
  offset?: number;
  /** 바람(머리카락) */
  wind?: number;
  alpha?: number;
  /** 윤곽 굵기(키 비율) */
  outline?: number;
  /** 모자를 벗은 아야(쓰지 않음 — 이 클립은 늘 베레모) */
  noHat?: boolean;
}

/** 아야 한 명 — (x, ground) 발 닿는 바닥, h 키(px) */
export function drawAya(c: Ctx, x: number, ground: number, h: number, pose: Pose, t: number, o: AyaDraw = {}) {
  const pal = o.pal ?? AYA_CARD;
  const common = {
    t,
    wind: o.wind ?? 0,
    flip: o.flip,
    sailor: true,
    hat: o.noHat ? undefined : BERET,
    alpha: o.alpha,
  };
  if (o.silhouette) {
    aya(c, x, ground, h, pose, { ...common, silhouette: o.silhouette });
    return;
  }
  const off = o.offset ?? 0;
  if (off > 0) {
    c.save();
    c.globalAlpha *= 0.55;
    aya(c, x + off, ground + off * 0.6, h, pose, { ...common, silhouette: pal.line });
    c.restore();
  }
  aya(c, x, ground, h, pose, { ...common, pal, outline: o.outline });
}

export type JointName = 'head' | 'neck' | 'hip' | 'ls' | 'rs' | 'le' | 're' | 'lh' | 'rh' | 'lhand' | 'rhand' | 'lf' | 'rf';

/** 관절의 화면 자리 */
export function jointAt(x: number, ground: number, h: number, pose: Pose, which: JointName, flip = false): Pt {
  const j = joints(pose, true);
  const p = j[which] as Pt;
  return [x + (flip ? -1 : 1) * p[0] * h, ground + p[1] * h];
}

const UPPER = 0.16;
const FORE = 0.16;

/**
 * 팔 하나를 목표(손목) 자리로 — 두 마디 팔을 코사인 법칙으로 푼다(IK). target은 키 비율 좌표(바닥 가운데 원점, 위가 −).
 * elbow: +1이면 팔꿈치가 시계 방향 쪽(화면 오른쪽 팔은 바깥·아래), −1이면 반대.
 */
export function reach(pose: Pose, side: 'l' | 'r', target: Pt, elbow: 1 | -1 = 1): Pose {
  const j = joints(pose, true);
  const sh = side === 'l' ? j.ls : j.rs;
  const dx = target[0] - sh[0];
  const dy = target[1] - sh[1];
  const dist = clamp(Math.hypot(dx, dy), 0.02, UPPER + FORE - 1e-4);
  const th = Math.atan2(dx, dy); // pose 각: 아래가 0, 오른쪽 +
  const al = Math.acos(clamp((UPPER * UPPER + dist * dist - FORE * FORE) / (2 * UPPER * dist), -1, 1));
  const ua = th + elbow * al;
  const el: Pt = [sh[0] + Math.sin(ua) * UPPER, sh[1] + Math.cos(ua) * UPPER];
  const fa = Math.atan2(target[0] - el[0], target[1] - el[1]);
  return side === 'l' ? { ...pose, la: [ua, fa] } : { ...pose, ra: [ua, fa] };
}

/** 화면 좌표의 목표를 키 비율 좌표로(reach에 넘길 것) */
export const toBody = (x: number, ground: number, h: number, p: Pt, flip = false): Pt => [((p[0] - x) / h) * (flip ? -1 : 1), (p[1] - ground) / h];

/** 박을 타는 몸 — 무릎을 박마다 살짝(무게), 고개는 두 박에 한 번 */
export function groove(base: Pose, nb: number, amount = 1): Pose {
  const f = nb - Math.floor(nb);
  const dip = 0.022 * amount * Math.exp(-f * 4.5) * Math.min(1, f / 0.08);
  return {
    ...base,
    dip: (base.dip ?? 0) + dip,
    head: base.head + 0.05 * amount * Math.sin(nb * Math.PI),
    sway: (base.sway ?? 0) + 0.008 * amount * Math.sin(nb * Math.PI),
  };
}

/** 고른 걸음(옆모습) — 박 위치 nb에서 두 박에 한 걸음씩 */
export function walkAt(nb: number): Pose {
  const p = walkPose(nb * Math.PI);
  return { ...p, head: lerp(-0.02, 0.03, 0.5 + 0.5 * Math.sin(nb * Math.PI * 2)) };
}
