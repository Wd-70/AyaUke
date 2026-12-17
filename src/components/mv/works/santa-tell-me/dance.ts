// 이 곡의 춤 — 후렴 훅 「Santa, / tell / me / if / he / really / cares」 낱말마다 손짓 하나(16·25·34에서 변주).
// 60년대 걸그룹처럼 윗몸으로 추는 춤: 발은 붙이고 다리는 곧게, 무게는 몸통 기울기와 고개로만 싣는다.
// 무릎을 굽혀 박을 타거나 무릎을 벌리지 않는다(개다리춤처럼 보였다 — 사용자 2026-12-17). 踊의 춤 묶음(DANCE)은 쓰지 않는다.
// 손짓 시각은 가사 덩어리 시각을 따르므로 편집기에서 낱말을 탭하면 춤도 같이 맞는다.
import { TAU, clamp, lerp } from '../../engine';
import { joints } from '../odo/pose';
import { P, type Pose, nod, reachOut } from './aya';
import { type Pt, easeInOut, easeOut } from './kit';

export type Gesture = 'up' | 'vee' | 'ear' | 'me' | 'ask' | 'he' | 'heart' | 'hug' | 'wide' | 'hips' | 'rest';

/** 후렴 훅 — 산타(하늘 가리키기) · 말해(귀에 손) · 줘(가슴) · 만약(두 손 펴 묻기) · 그가(옆 가리키기) · 정말(두 손 가슴) · 아낀다면(스스로 안기) */
export const HOOK: Gesture[] = ['up', 'ear', 'me', 'ask', 'he', 'heart', 'hug'];
/** 가장 큰 춤 — 산타에 두 팔 V, 끝에 두 팔 활짝 */
export const HOOK_BIG: Gesture[] = ['vee', 'ear', 'me', 'ask', 'he', 'heart', 'wide'];

/** 춤 기본 자세 — 비스듬히 서서 다리는 곧게 조금 벌려 둔다 */
export const DANCE_BASE: Pose = P({ face: 0.25, ll: [-0.09, -0.06], rl: [0.09, 0.06] });

export interface DanceOpts {
  /** 손짓하는 손(기본 오른손) */
  hand?: 'l' | 'r';
  /** 오른손에 수화기 — 오른팔은 두고(뒤에서 수화기 쥔 자리로 다시 푼다) 왼손만 춘다 */
  phone?: boolean;
}

const add = (a: Pt, b: Pt): Pt => [a[0] + b[0], a[1] + b[1]];

/** 손짓 하나의 자세 */
export function gesture(g: Gesture, base: Pose, o: DanceOpts = {}): Pose {
  const hand = o.hand ?? 'r';
  const d = hand === 'r' ? 1 : -1;
  const other: 'l' | 'r' = hand === 'r' ? 'l' : 'r';
  const free = (s: 'l' | 'r') => !(o.phone && s === 'r');
  // 몸통·고개를 먼저 정하고(어깨·머리 자리가 바뀐다) 그 자리를 기준으로 손을 놓는다
  const body: Record<Gesture, [number, number]> = {
    up: [d * 0.05, d * 0.1],
    vee: [0, -0.04],
    ear: [d * 0.06, d * 0.16],
    me: [0, -d * 0.06],
    ask: [0, d * 0.12],
    he: [d * 0.07, d * 0.1],
    heart: [-d * 0.02, -d * 0.12],
    hug: [0, d * 0.14],
    wide: [0, -0.05],
    hips: [0, 0],
    rest: [0, 0],
  };
  let p: Pose = { ...base, lean: base.lean + body[g][0], head: base.head + body[g][1] };
  const j = joints(p, true);
  const set = (s: 'l' | 'r', a: [number, number]) => {
    if (free(s)) p = s === 'l' ? { ...p, la: a } : { ...p, ra: a };
  };
  const to = (s: 'l' | 'r', target: Pt) => {
    if (free(s)) p = reachOut(p, s, target);
  };
  const sd = (s: 'l' | 'r') => (s === 'l' ? -1 : 1);
  const onHip = (s: 'l' | 'r') => to(s, add(j.hip, [sd(s) * 0.075, -0.03]));
  switch (g) {
    case 'up':
      set(hand, [d * 2.5, d * 2.62]);
      onHip(other);
      break;
    case 'vee':
      set('l', [-2.4, -2.55]);
      set('r', [2.4, 2.55]);
      break;
    case 'ear':
      to(hand, add(j.head, [d * 0.07, 0.015]));
      onHip(other);
      break;
    case 'me':
      to(hand, add(j.neck, [-d * 0.012, 0.08]));
      onHip(other);
      break;
    case 'ask':
      set('l', [-0.62, -1.35]);
      set('r', [0.62, 1.35]);
      break;
    case 'he':
      set(hand, [d * 1.75, d * 1.7]);
      onHip(other);
      break;
    case 'heart':
      to('l', add(j.neck, [-0.02, 0.085]));
      to('r', add(j.neck, [0.02, 0.085]));
      break;
    case 'hug':
      to('l', add(j.rs, [-0.03, 0.055]));
      to('r', add(j.ls, [0.03, 0.055]));
      break;
    case 'wide':
      set('l', [-1.95, -2.05]);
      set('r', [1.95, 2.05]);
      break;
    case 'hips':
      onHip('l');
      onHip('r');
      break;
    case 'rest':
      set('l', [-0.18, -0.1]);
      set('r', [0.18, 0.1]);
      break;
  }
  return p;
}

/** 각도 b를 a에서 가장 가까운 같은 각도로(팔이 아래로 한 바퀴 돌아가지 않게) */
const near = (a: number, b: number) => b + TAU * Math.round((a - b) / TAU);
const mixAng = (a: [number, number], b: [number, number], k: number): [number, number] => [lerp(a[0], near(a[0], b[0]), k), lerp(a[1], near(a[1], b[1]), k)];

/** 두 자세 섞기 — 팔 각도는 가까운 쪽으로 돈다(다리·발은 그대로 base의 것) */
export function mixDance(a: Pose, b: Pose, k: number): Pose {
  return { ...a, lean: lerp(a.lean, b.lean, k), head: lerp(a.head, b.head, k), la: mixAng(a.la, b.la, k), ra: mixAng(a.ra, b.ra, k) };
}

const cache = new WeakMap<Pose, Map<string, Pose>>();
function cached(g: Gesture, base: Pose, o: DanceOpts): Pose {
  let m = cache.get(base);
  if (!m) cache.set(base, (m = new Map()));
  const key = `${g}|${o.hand ?? 'r'}|${o.phone ? 1 : 0}`;
  let p = m.get(key);
  if (!p) m.set(key, (p = gesture(g, base, o)));
  return p;
}

export interface HookOpts extends DanceOpts {
  /** 첫 낱말 전의 손짓 */
  from?: Gesture;
  /** 낱말보다 먼저 움직이기 시작하는 시간(초) — 소리에 손짓이 닿게 */
  lead?: number;
  /** 손짓이 넘어가는 시간(초) */
  dur?: number;
  /** 부드럽게(리본처럼 손 길이 그려지는 컷) — 기본은 탁 닿는 손짓 */
  smooth?: boolean;
}

/**
 * 낱말 시각 times마다 손짓 seq를 하나씩. 앞 손짓이 덜 끝났어도 '그 순간의 자세'에서 다음으로 넘어가 튀지 않는다.
 * 손짓 사이엔 몸통이 한 마디에 한 번 좌우로 살짝(마지막 손짓에선 크게) 흔들리고, 고개는 박마다(nod) — 다리는 그대로.
 */
export function hookAt(seq: Gesture[], times: number[], t: number, nb: number, base: Pose, o: HookOpts = {}): Pose {
  const lead = o.lead ?? 0.06;
  const dur = o.dur ?? 0.16;
  const ease = o.smooth ? easeInOut : easeOut;
  const from = cached(o.from ?? 'hips', base, o);
  const at = (i: number, tt: number): Pose => {
    if (i < 0) return from;
    const start = times[i] - lead;
    const a = at(i - 1, start);
    return mixDance(a, cached(seq[i], base, o), ease(clamp((tt - start) / dur)));
  };
  let i = -1;
  for (let k = 0; k < seq.length; k++) if (t >= times[k] - lead) i = k;
  const pose = at(i, t);
  const swayK = i === seq.length - 1 ? clamp((t - times[i]) / 0.5) : 0;
  const lean = pose.lean + lerp(0.03, 0.06, swayK) * Math.sin(nb * Math.PI * 0.5);
  return nod({ ...pose, lean }, nb, 0.6);
}
