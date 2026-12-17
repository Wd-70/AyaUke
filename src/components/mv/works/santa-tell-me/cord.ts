// 관통하는 소재 — 꼬인 전화선(용수철 선) 한 줄(PLAN.md A안).
// 선은 어떤 길(꺾은선)이든 따라가며 감긴다: 길의 축을 중심으로 도는 나선을 살짝 비스듬히 본 것처럼 투영해 고리가 보이게 하고,
// 뒤로 도는 반쪽은 어둡게 먼저, 앞쪽 반쪽은 밝게 나중에 그린다. 감긴 정도(radius)를 0으로 풀면 곧은 선이 되어
// 전구 줄·겨우살이 줄기·불꽃 윤곽 같은 다음 모양으로 이어진다(모양을 이어받는 전환).
// 고리의 위상은 길 위의 거리(s)에 묶여 있다 — 선이 자라거나(그려지는 선) 다른 모양으로 바뀌어도 고리가 미끄러지지 않는다.
import { TAU, clamp, lerp } from '../../engine';
import type { Ctx, Pt } from './kit';

/** 길이를 잰 꺾은선 */
export interface Line {
  pts: Pt[];
  /** 누적 길이 */
  acc: number[];
  total: number;
}

export function line(pts: Pt[]): Line {
  const acc = [0];
  for (let i = 1; i < pts.length; i++) acc.push(acc[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  return { pts, acc, total: acc[acc.length - 1] ?? 0 };
}

/** 거리 s 지점 */
export function pointAt(L: Line, s: number): Pt {
  const { pts, acc } = L;
  if (pts.length < 2) return pts[0] ?? [0, 0];
  const v = clamp(s, 0, L.total);
  let lo = 0;
  let hi = acc.length - 1;
  while (hi - lo > 1) {
    const m = (lo + hi) >> 1;
    if (acc[m] <= v) lo = m;
    else hi = m;
  }
  const seg = acc[hi] - acc[lo] || 1e-9;
  const k = (v - acc[lo]) / seg;
  return [lerp(pts[lo][0], pts[hi][0], k), lerp(pts[lo][1], pts[hi][1], k)];
}

/** 거리 s 지점의 매끄러운 접선(앞뒤 smoothPx를 이은 방향 — 꺾은선의 꼭짓점에서 고리가 꺾이지 않게) */
export function dirAt(L: Line, s: number, smoothPx = 7): Pt {
  const a = pointAt(L, s - smoothPx);
  const b = pointAt(L, s + smoothPx);
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const n = Math.hypot(dx, dy);
  if (n < 1e-6) {
    const p = L.pts;
    return p.length > 1 ? norm([p[p.length - 1][0] - p[0][0], p[p.length - 1][1] - p[0][1]]) : [1, 0];
  }
  return [dx / n, dy / n];
}

const norm = (v: Pt): Pt => {
  const n = Math.hypot(v[0], v[1]) || 1;
  return [v[0] / n, v[1] / n];
};

// ── 길 만들기 ─────────────────────────────────────

/** 3차 베지어 */
export function cubic(p0: Pt, p1: Pt, p2: Pt, p3: Pt, n = 40): Pt[] {
  const out: Pt[] = [];
  for (let i = 0; i <= n; i++) {
    const u = i / n;
    const a = (1 - u) ** 3;
    const b = 3 * (1 - u) ** 2 * u;
    const c = 3 * (1 - u) * u * u;
    const d = u ** 3;
    out.push([a * p0[0] + b * p1[0] + c * p2[0] + d * p3[0], a * p0[1] + b * p1[1] + c * p2[1] + d * p3[1]]);
  }
  return out;
}

/** 점들을 지나는 매끄러운 곡선(Catmull-Rom) — 구간마다 n점 */
export function through(pts: Pt[], n = 14, closed = false): Pt[] {
  if (pts.length < 3) return pts.slice();
  const out: Pt[] = [];
  const m = pts.length;
  const get = (i: number) => (closed ? pts[((i % m) + m) % m] : pts[clamp(i, 0, m - 1)]);
  const last = closed ? m : m - 1;
  for (let i = 0; i < last; i++) {
    const p0 = get(i - 1);
    const p1 = get(i);
    const p2 = get(i + 1);
    const p3 = get(i + 2);
    for (let j = 0; j < n; j++) {
      const u = j / n;
      const u2 = u * u;
      const u3 = u2 * u;
      const f = (a: number, b: number, c: number, d: number) =>
        0.5 * (2 * b + (-a + c) * u + (2 * a - 5 * b + 4 * c - d) * u2 + (-a + 3 * b - 3 * c + d) * u3);
      out.push([f(p0[0], p1[0], p2[0], p3[0]), f(p0[1], p1[1], p2[1], p3[1])]);
    }
  }
  out.push(closed ? pts[0] : pts[m - 1]);
  return out;
}

/** 두 점 사이에 늘어진 줄(가랜드) — drop은 가운데가 처지는 깊이 */
export function sag(a: Pt, b: Pt, drop: number, n = 40): Pt[] {
  const out: Pt[] = [];
  for (let i = 0; i <= n; i++) {
    const u = i / n;
    out.push([lerp(a[0], b[0], u), lerp(a[1], b[1], u) + drop * 4 * u * (1 - u)]);
  }
  return out;
}

/** 하트 — 가운데 (cx, cy), s는 폭의 절반. 아래 끝에서 시작해 왼쪽으로 돌아 아래 끝으로(닫힘) */
export function heartPts(cx: number, cy: number, s: number, n = 160): Pt[] {
  const out: Pt[] = [];
  for (let i = 0; i <= n; i++) {
    const a = Math.PI + (i / n) * TAU;
    // 고전 하트 곡선(16 sin³, 13cos−5cos2−2cos3−cos4)을 폭 1로 맞춤
    const x = 16 * Math.sin(a) ** 3;
    const y = -(13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a));
    out.push([cx + (x / 16) * s, cy + (y / 16) * s - s * 0.05]);
  }
  return out;
}

/** 꺾은선을 같은 간격 n점으로 다시 찍기 — 모양 바꾸기(morph) 전에 두 모양의 점 수를 맞춘다 */
export function resample(L: Line, n: number): Pt[] {
  const out: Pt[] = [];
  for (let i = 0; i < n; i++) out.push(pointAt(L, (i / (n - 1)) * L.total));
  return out;
}

/** 같은 점 수의 두 모양 사이 */
export function morph(a: Pt[], b: Pt[], k: number): Pt[] {
  const t = clamp(k);
  return a.map((p, i) => [lerp(p[0], b[i][0], t), lerp(p[1], b[i][1], t)] as Pt);
}

/** 길 전체를 옮기고 키우기 */
export function place(pts: Pt[], dx: number, dy: number, s = 1, ox = 0, oy = 0): Pt[] {
  return pts.map(([x, y]) => [ox + (x - ox) * s + dx, oy + (y - oy) * s + dy] as Pt);
}

// ── 그리기 ────────────────────────────────────────

export interface CordStyle {
  /** 앞쪽(보는 쪽) 반 바퀴 */
  color: string;
  /** 뒤쪽 반 바퀴(어둡게) */
  shade: string;
  /** 바깥 윤곽(판화 선) — 앞쪽 반 바퀴에만 */
  ink?: string;
  /** 전선 굵기(px) */
  width: number;
  /** 감긴 반지름(px). 0이면 곧은 선. s(길 위 거리)마다 다르게 줄 수 있다 */
  radius: number | ((s: number) => number);
  /** 고리 간격(px) */
  pitch: number;
  /** 고리가 열린 정도(비스듬히 보는 각) — 클수록 고리가 동그랗다 */
  tilt?: number;
  /** 고리 위상(라디안) — 천천히 돌리면 선이 꼬이며 흐르는 것처럼 보인다 */
  spin?: number;
  /** 앞쪽 반 바퀴의 윤기 */
  shine?: string;
  /** 축을 옆으로 흔들기(px, s마다) — 떨리는 선 */
  wobble?: (s: number) => number;
  /** 바퀴당 점 수(기본 16) */
  per?: number;
}

/**
 * 꼬인 전화선을 길 L의 from~to(거리, px) 구간에 그린다. to를 늘리면 선이 자라며 그려진다(끝은 점 사이 정확한 자리까지).
 * 끝점(to) 위치를 돌려준다 — 펜 끝·수화기를 거기에 붙인다.
 */
export function drawCord(c: Ctx, L: Line, st: CordStyle, from = 0, to = L.total): Pt {
  const a = clamp(from, 0, L.total);
  const b = clamp(to, a, L.total);
  if (b - a < 0.5 || L.pts.length < 2) return pointAt(L, b);
  const per = st.per ?? 16;
  let ds = st.pitch / per;
  // 아주 긴 선은 점 수를 줄인다(6000점 이하)
  ds = Math.max(ds, (b - a) / 6000);
  const n = Math.max(2, Math.ceil((b - a) / ds));
  const tilt = st.tilt ?? 0.42;
  const P: Pt[] = new Array(n + 1);
  const Z: number[] = new Array(n + 1);
  for (let i = 0; i <= n; i++) {
    const s = i === n ? b : a + i * ds;
    const p = pointAt(L, s);
    const d = dirAt(L, s);
    const nx = -d[1];
    const ny = d[0];
    const r = typeof st.radius === 'function' ? st.radius(s) : st.radius;
    const w = st.wobble ? st.wobble(s) : 0;
    const th = (s / st.pitch) * TAU + (st.spin ?? 0);
    const cs = Math.cos(th);
    const sn = Math.sin(th);
    P[i] = [p[0] + nx * (w + r * cs) + d[0] * r * tilt * sn, p[1] + ny * (w + r * cs) + d[1] * r * tilt * sn];
    Z[i] = r > 0.05 ? sn : 1;
  }
  const run = (front: boolean, minZ = -2) => {
    c.beginPath();
    let pen = false;
    for (let i = 0; i < n; i++) {
      const z = (Z[i] + Z[i + 1]) / 2;
      if ((z >= 0) === front && z >= minZ) {
        if (!pen) {
          c.moveTo(P[i][0], P[i][1]);
          pen = true;
        }
        c.lineTo(P[i + 1][0], P[i + 1][1]);
      } else pen = false;
    }
  };
  c.save();
  c.lineCap = 'round';
  c.lineJoin = 'round';
  // 뒤쪽 반 바퀴
  run(false);
  c.strokeStyle = st.shade;
  c.lineWidth = st.width * 0.86;
  c.stroke();
  // 앞쪽 반 바퀴 — 윤곽, 색, 윤기
  run(true);
  if (st.ink) {
    c.strokeStyle = st.ink;
    c.lineWidth = st.width + Math.max(1.4, st.width * 0.55);
    c.stroke();
  }
  c.strokeStyle = st.color;
  c.lineWidth = st.width;
  c.stroke();
  if (st.shine) {
    run(true, 0.55);
    c.strokeStyle = st.shine;
    c.lineWidth = Math.max(0.8, st.width * 0.32);
    c.stroke();
  }
  c.restore();
  return pointAt(L, b);
}

/** 곧은 선(감기지 않은 전선·줄기)을 from~to까지 — setLineDash로 끝까지 매끄럽게 */
export function drawWire(c: Ctx, L: Line, color: string, width: number, from = 0, to = L.total) {
  if (L.pts.length < 2 || to - from < 0.5) return;
  c.save();
  c.strokeStyle = color;
  c.lineWidth = width;
  c.lineCap = 'round';
  c.lineJoin = 'round';
  c.setLineDash([Math.max(0, to - from), L.total * 2 + 10]);
  c.lineDashOffset = -from;
  c.beginPath();
  c.moveTo(L.pts[0][0], L.pts[0][1]);
  for (let i = 1; i < L.pts.length; i++) c.lineTo(L.pts[i][0], L.pts[i][1]);
  c.stroke();
  c.restore();
}

/** 감긴 선 색 묶음 */
export const CORD = {
  /** 밤 장면 — 크림 선 */
  cream: { color: '#f4ead6', shade: '#a99f8e', shine: '#ffffff' },
  /** 크림 종이 위 — 남색 잉크 */
  ink: { color: '#2c3a5c', shade: '#151c33', shine: '#6a7aa0' },
  /** 빨간 전화기 선 */
  cherry: { color: '#c8323c', shade: '#7d1d26', shine: '#f07a80' },
} as const;

/**
 * 길을 따라가며 한 축의 '지금까지의 최댓값(또는 최솟값)' — 카메라가 고리에서 되돌아가지 않게(거리 s → 값).
 * axis 0 = x, 1 = y. 미리 n점을 찍어 두고 사이를 잇는다.
 */
export function runningExtreme(L: Line, axis: 0 | 1, mode: 'max' | 'min', n = 400): (s: number) => number {
  const vals: number[] = [];
  let ext = mode === 'max' ? -Infinity : Infinity;
  for (let i = 0; i <= n; i++) {
    const v = pointAt(L, (i / n) * L.total)[axis];
    ext = mode === 'max' ? Math.max(ext, v) : Math.min(ext, v);
    vals.push(ext);
  }
  return (s: number) => {
    const u = clamp(s / (L.total || 1)) * n;
    const i = Math.min(n - 1, Math.floor(u));
    return lerp(vals[i], vals[i + 1], u - i);
  };
}

/** 시각 t 앞쪽 창(win초)의 평균 — 결정적인 부드러운 카메라(지난 상태를 기억하지 않는다) */
export function smoothAt(f: (t: number) => number, t: number, win = 0.8, n = 16): number {
  let sum = 0;
  for (let i = 0; i < n; i++) sum += f(t - (i / (n - 1)) * win);
  return sum / n;
}
