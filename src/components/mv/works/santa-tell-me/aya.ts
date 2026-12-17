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

/** 팔꿈치가 바깥으로 가는 쪽의 IK(귀 막기·머리 위 손 등) — 왼팔은 왼쪽, 오른팔은 오른쪽 */
export function reachOut(pose: Pose, side: 'l' | 'r', target: Pt): Pose {
  const a = reach(pose, side, target, 1);
  const b = reach(pose, side, target, -1);
  const ea = joints(a, true)[side === 'l' ? 'le' : 're'][0];
  const eb = joints(b, true)[side === 'l' ? 'le' : 're'][0];
  return (side === 'l' ? ea < eb : ea > eb) ? a : b;
}

export interface HandLook {
  /** 0 편 손 ~ 1 쥔 손 */
  curl?: number;
  skin?: string;
  ink?: string;
  /** 비치는 흰 소매 */
  sleeve?: string;
  /** 금색 프릴 소맷부리 */
  cuff?: string;
  lw?: number;
  /** 소매를 그리지 않음 */
  bare?: boolean;
}

/**
 * 손 클로즈업 — 손등이 보이고 손끝이 +x. (x, y) 손목 가운데, s 손 길이(px, 손목~가운뎃손가락 끝 ≈ 1.05s), rot 회전.
 * 소매는 손목에서 −x 쪽으로 화면 밖까지. 손목 위·아래 가장자리(감기는 선이 지나는 자리)를 돌려준다.
 */
export function drawHand(c: Ctx, x: number, y: number, s: number, rot: number, o: HandLook = {}) {
  const curl = clamp(o.curl ?? 0.1);
  const skin = o.skin ?? AYA_CARD.skin;
  const ink = o.ink ?? COL.ink;
  const lw = o.lw ?? Math.max(2, s * 0.012);
  const fingersDef: [number, number, number][] = [
    // [손등 쪽 위치(y), 길이, 굵기]
    [-0.165, 0.42, 0.09],
    [-0.055, 0.48, 0.094],
    [0.055, 0.45, 0.09],
    [0.16, 0.35, 0.08],
  ];
  const handShape = () => {
    // 손등(손목 → 손가락 뿌리)
    c.moveTo(-0.06, -0.2);
    c.bezierCurveTo(0.16, -0.23, 0.42, -0.25, 0.62, -0.22);
    c.lineTo(0.64, 0.21);
    c.bezierCurveTo(0.42, 0.24, 0.2, 0.22, -0.06, 0.2);
    c.closePath();
    // 손가락 — 두 마디, 쥘수록 아래(+y)로 굽어 짧아진다
    fingersDef.forEach(([fy, len, wd], i) => {
      const a1 = curl * (0.9 + i * 0.08);
      const a2 = curl * 1.9;
      const l1 = len * 0.55;
      const l2 = len * 0.45;
      const k: Pt = [0.6, fy];
      const m: Pt = [k[0] + Math.cos(a1) * l1, k[1] + Math.sin(a1) * l1];
      const e: Pt = [m[0] + Math.cos(a2) * l2, m[1] + Math.sin(a2) * l2];
      capsule(k, m, wd / 2, wd * 0.44);
      capsule(m, e, wd * 0.44, wd * 0.36);
    });
    // 엄지 — 손목 아래에서 앞으로 두 마디(끝이 살짝 위로 휜다)
    const tb: Pt = [0.12, 0.16];
    const tm: Pt = [0.3 + 0.04 * (1 - curl), 0.28 - 0.02 * curl];
    const te: Pt = [tm[0] + 0.13 - 0.05 * curl, tm[1] + 0.02 - 0.05 * (1 - curl)];
    capsule(tb, tm, 0.078, 0.064);
    capsule(tm, te, 0.064, 0.05);
  };
  const capsule = (a: Pt, b: Pt, ra: number, rb: number) => {
    const th = Math.atan2(b[1] - a[1], b[0] - a[0]);
    c.moveTo(a[0] + Math.cos(th + Math.PI / 2) * ra, a[1] + Math.sin(th + Math.PI / 2) * ra);
    c.arc(a[0], a[1], ra, th + Math.PI / 2, th + Math.PI * 1.5);
    c.arc(b[0], b[1], rb, th - Math.PI / 2, th + Math.PI / 2);
    c.closePath();
  };
  c.save();
  c.translate(x, y);
  c.rotate(rot);
  c.scale(s, s);
  const w = lw / s;
  const fill = (draw: () => void, color: string) => {
    c.fillStyle = ink;
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      c.save();
      c.translate(Math.cos(a) * w, Math.sin(a) * w);
      c.beginPath();
      draw();
      c.fill();
      c.restore();
    }
    c.fillStyle = color;
    c.beginPath();
    draw();
    c.fill();
  };
  fill(handShape, skin);
  // 아래쪽 그늘(판화 빗금) — 손바닥 쪽 가장자리
  c.save();
  c.beginPath();
  handShape();
  c.clip();
  c.strokeStyle = ink;
  c.globalAlpha *= 0.22;
  c.lineWidth = w * 0.7;
  c.beginPath();
  for (let k = -0.2; k < 1.2; k += 0.045) {
    c.moveTo(k, 0.12);
    c.lineTo(k + 0.12, 0.42);
  }
  c.stroke();
  c.restore();
  // 손톱 — 펴진 손가락 끝에만(쥐면 손바닥 쪽으로 숨는다)
  if (curl < 0.55) {
    c.save();
    c.fillStyle = '#fff2ec';
    c.strokeStyle = ink;
    c.lineWidth = w * 0.6;
    c.globalAlpha *= 1 - curl / 0.55;
    fingersDef.forEach(([fy, len, wd], i) => {
      const a1 = curl * (0.9 + i * 0.08);
      const a2 = curl * 1.9;
      const m: Pt = [0.6 + Math.cos(a1) * len * 0.55, fy + Math.sin(a1) * len * 0.55];
      const e: Pt = [m[0] + Math.cos(a2) * len * 0.45, m[1] + Math.sin(a2) * len * 0.45];
      const nx = e[0] - Math.cos(a2) * wd * 0.42;
      const ny = e[1] - Math.sin(a2) * wd * 0.42;
      c.save();
      c.translate(nx, ny);
      c.rotate(a2);
      c.beginPath();
      c.roundRect(-wd * 0.32, -wd * 0.26, wd * 0.5, wd * 0.52, wd * 0.18);
      c.fill();
      c.stroke();
      c.restore();
    });
    c.restore();
  }
  // 손가락 사이 주름(옅게)
  c.strokeStyle = ink;
  c.globalAlpha *= 0.35;
  c.lineWidth = w * 0.8;
  c.beginPath();
  for (const fy of [-0.11, 0.0, 0.11]) {
    c.moveTo(0.5, fy);
    c.lineTo(0.62, fy);
  }
  c.stroke();
  c.globalAlpha /= 0.35;
  if (!o.bare) {
    // 소매 — 손목에서 화면 밖으로 넓어지는 비치는 흰 소매 + 금색 프릴 소맷부리
    const sleeve = () => {
      c.moveTo(0.02, -0.27);
      c.lineTo(-3, -0.42);
      c.lineTo(-3, 0.42);
      c.lineTo(0.02, 0.27);
      c.closePath();
    };
    fill(sleeve, o.sleeve ?? AYA_CARD.dress);
    const cuff = () => {
      c.moveTo(-0.16, -0.3);
      for (let i = 0; i <= 6; i++) {
        const yy = -0.3 + (0.6 * i) / 6;
        c.quadraticCurveTo(0.06, yy + 0.05, -0.02, yy + 0.1);
      }
      c.lineTo(-0.16, 0.3);
      c.closePath();
    };
    fill(cuff, o.cuff ?? AYA_CARD.accent);
  }
  c.restore();
  const to = (lx: number, ly: number): Pt => [x + s * (lx * Math.cos(rot) - ly * Math.sin(rot)), y + s * (lx * Math.sin(rot) + ly * Math.cos(rot))];
  return { top: to(0.08, -0.24), bottom: to(0.08, 0.24), wrist: to(0.08, 0) };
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
