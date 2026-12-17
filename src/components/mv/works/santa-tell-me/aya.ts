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
    // 옆모습 실루엣엔 이마·코끝·턱 윤곽을 더한다(눈·입이 아니라 옆얼굴 선) — 둥근 머리만으로는 덩어리처럼 보였다
    const face = pose.face ?? 0;
    if (face > 0.75) {
      const hd = jointAt(x, ground, h, pose, 'head', o.flip);
      const d = o.flip ? -1 : 1;
      const k = (face - 0.75) / 0.25;
      const P2 = (u: number, v: number): Pt => [hd[0] + d * u * h, hd[1] + v * h];
      const pts = [P2(0.03, -0.03), P2(0.07, -0.006), P2(0.079, 0.017), P2(0.068, 0.028), P2(0.07, 0.042), P2(0.063, 0.052), P2(0.064, 0.064), P2(0.048, 0.079), P2(0.02, 0.07)];
      c.save();
      c.globalAlpha *= (o.alpha ?? 1) * Math.min(1, k * 1.5);
      c.fillStyle = o.silhouette;
      c.beginPath();
      c.moveTo(pts[0][0], pts[0][1]);
      for (let i = 1; i < pts.length - 1; i++) {
        const m: Pt = [(pts[i][0] + pts[i + 1][0]) / 2, (pts[i][1] + pts[i + 1][1]) / 2];
        c.quadraticCurveTo(pts[i][0], pts[i][1], m[0], m[1]);
      }
      c.lineTo(pts[pts.length - 1][0], pts[pts.length - 1][1]);
      c.closePath();
      c.fill();
      c.restore();
    }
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

/**
 * 박을 타는 고개 — 박마다 고개를 좌우로 번갈아 살짝 기울인다(박에서 가장 기울고 사이에 가운데를 지난다).
 * 다리·골반은 건드리지 않는다: 박마다 무릎을 굽혀 골반을 내리면 정면에서 무릎이 바깥으로 벌어져 개다리춤처럼 보였다(사용자 2026-12-17).
 */
export function nod(base: Pose, nb: number, amount = 1): Pose {
  const s = Math.cos(nb * Math.PI);
  return { ...base, head: base.head + 0.055 * amount * Math.sign(s) * Math.abs(s) ** 0.6 };
}

/** 고른 걸음(옆모습) — 박 위치 nb에서 두 박에 한 걸음씩 */
export function walkAt(nb: number): Pose {
  const p = walkPose(nb * Math.PI);
  return { ...p, head: lerp(-0.02, 0.03, 0.5 + 0.5 * Math.sin(nb * Math.PI * 2)) };
}

/** 팔꿈치가 바깥으로 가는 쪽의 IK(귀 막기·머리 위 손 등) — 왼팔은 왼쪽, 오른팔은 오른쪽 */
export function reachOut(pose: Pose, side: 'l' | 'r', target: Pt): Pose {
  const a = reach(pose, side, target, 1);
  const b = reach(pose, side, target, -1);
  const ea = joints(a, true)[side === 'l' ? 'le' : 're'][0];
  const eb = joints(b, true)[side === 'l' ? 'le' : 're'][0];
  return (side === 'l' ? ea < eb : ea > eb) ? a : b;
}

/**
 * 오른손으로 수화기를 귀에 댄 자세 — 수화기 자리(가운데·각)와 팔을 푼 자세를 돌려준다(그리기는 부르는 쪽).
 * 귀 쪽 컵이 화면 오른쪽 귀에, 입 쪽 컵이 턱 옆으로 거의 세로. flip이면 좌우를 뒤집어 그리는 사람 기준.
 */
export function phoneAtEar(x: number, ground: number, h: number, base: Pose, size = 0.15, flip = false) {
  const face = base.face ?? 0;
  const head = jointAt(x, ground, h, base, 'head', flip);
  const sk = 1 - 0.55 * face;
  const dir = flip ? -1 : 1;
  const ear: Pt = [head[0] + dir * 0.064 * sk * h, head[1] + 0.014 * h];
  const chin: Pt = [head[0] + dir * (0.05 - 0.03 * face) * h, head[1] + 0.092 * h];
  const rot = Math.atan2(chin[1] - ear[1], chin[0] - ear[0]);
  const hs = size * h;
  const ys = flip ? -1 : 1;
  // 귀 쪽 컵(로컬 −0.5, 0.16·ys)이 귀에 오도록
  const cx = ear[0] + hs * (0.5 * Math.cos(rot) + 0.16 * ys * Math.sin(rot));
  const cy = ear[1] + hs * (0.5 * Math.sin(rot) - 0.16 * ys * Math.cos(rot));
  const grip: Pt = [cx + hs * (0.06 * ys * Math.sin(rot)), cy - hs * (0.06 * ys * Math.cos(rot))];
  const pose = reach(base, 'r', toBody(x, ground, h, grip, flip), -1);
  return { pose, cx, cy, rot, hs, ys, grip };
}
