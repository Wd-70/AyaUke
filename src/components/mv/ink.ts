// 수묵 도구 — 한지에 스미는 먹 번짐(InkBleed)과 갈필(飛白) 붓 획(brushStroke). 여러 MV 작품이 같이 쓴다(만개화에서 처음 만듦).
//
// 먹 번짐: 번지는 모양을 '거리장'으로 미리 한 번 계산해 두고(원천 모양에서 떨어진 거리 − 한지 결 잡음 − 섬유를 따라 더 멀리),
//   매 프레임은 반지름 r 하나로 문턱만 넘긴다 → 어느 시각으로 건너뛰어도 같은 그림(결정적)이고 프레임당 수 ms.
//   수묵화 특유의 '가장자리가 진한 테'(물이 마르며 먹이 가장자리로 몰림)와 앞쪽으로 실처럼 스미는 섬유 번짐을 낸다.
//   색으로 칠할 수도, 알파만 쓰는 가리개(원본 영상을 먹 번짐 모양으로 드러내기)로 쓸 수도 있다.
// 갈필: 붓털 수십 가닥을 따로 긋는다. 가닥마다 먹 양이 달라 획이 길어지며 가장자리 가닥부터 말라 갈라진다.
import { TAU, clamp, hash, lerp, noise1, rng, smooth } from './engine';

type Ctx = CanvasRenderingContext2D;
export type Pt = [number, number];

const isClient = typeof document !== 'undefined';
function canvas(w: number, h: number) {
  const cv = isClient ? document.createElement('canvas') : ({} as HTMLCanvasElement);
  cv.width = Math.max(1, Math.ceil(w));
  cv.height = Math.max(1, Math.ceil(h));
  return cv;
}

// ── 2D 잡음 ─────────────────────────────────────────

/** 2D 값 잡음 [-1,1] */
export function noise2(x: number, y: number, seed = 0): number {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const fx = smooth(x - xi);
  const fy = smooth(y - yi);
  const h = (i: number, j: number) => hash(i * 7919 + j * 104729 + seed * 1299709) * 2 - 1;
  return lerp(lerp(h(xi, yi), h(xi + 1, yi), fx), lerp(h(xi, yi + 1), h(xi + 1, yi + 1), fx), fy);
}

export function fbm2(x: number, y: number, seed = 0, octaves = 4): number {
  let a = 0.5;
  let f = 1;
  let s = 0;
  for (let o = 0; o < octaves; o++) {
    s += a * noise2(x * f, y * f, seed + o * 31);
    a *= 0.5;
    f *= 2.03;
  }
  return s;
}

function hexRgb(hex: string): [number, number, number] {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

// ── 먹 번짐 ─────────────────────────────────────────

export interface BleedOpts {
  seed: number;
  /** 거리장 가로 칸 수 — 화면에 그릴 크기보다 작게(번짐 가장자리는 확대해도 자연스럽다). 기본 320 */
  res?: number;
  /** 세로/가로 비 (기본 9/16) */
  aspect?: number;
  /** 가장자리 일렁임(칸). 기본 6 */
  rough?: number;
  /** 한지 섬유를 따라 더 스미는 거리(칸). 기본 5 */
  fiber?: number;
  /** 섬유 개수(넓이 1만 칸당). 기본 14 */
  fiberDensity?: number;
}

export interface BleedLook {
  /** '#rrggbb' — 가리개로만 쓸 땐 아무 색 */
  color: string;
  /** 안쪽 먹 농도 0~1. 기본 0.55 */
  core?: number;
  /** 가장자리 테 농도(core에 더함). 기본 0.4 */
  edge?: number;
  /** 테 두께(칸). 기본 2.5 */
  edgeWidth?: number;
  /** 전체 알파 */
  alpha?: number;
  /** 먹 알갱이(농도 얼룩). 기본 true — 가리개로 쓸 땐 false(안쪽이 비쳐 보이지 않게) */
  grain?: boolean;
}

/**
 * 원천 모양(draw로 그린 것)에서 한지로 스며 나가는 먹. r은 원천에서 번진 거리(칸).
 * 예) const b = new InkBleed({ seed: 3 }, (g, w, h) => { g.beginPath(); g.arc(w/2, h/2, 4, 0, TAU); g.fill(); });
 *     b.draw(c, 0, 0, W, H, 40 * easeOutCubic(k), { color: '#1c1a1a' });
 */
export class InkBleed {
  readonly w: number;
  readonly h: number;
  private field: Float32Array;
  private grain: Float32Array;
  private cv: HTMLCanvasElement;
  private img: ImageData | null = null;
  private last = '';

  constructor(o: BleedOpts, source: (g: Ctx, w: number, h: number) => void) {
    this.w = Math.round(o.res ?? 320);
    this.h = Math.round(this.w * (o.aspect ?? 9 / 16));
    const { w, h } = this;
    const n = w * h;
    this.field = new Float32Array(n);
    this.grain = new Float32Array(n);
    this.cv = canvas(w, h);
    if (!isClient) return;

    // 1) 원천 모양 → 칸마다 '먹이 처음부터 있음'
    const src = canvas(w, h).getContext('2d', { willReadFrequently: true })!;
    src.fillStyle = '#000';
    src.strokeStyle = '#000';
    source(src, w, h);
    const a = src.getImageData(0, 0, w, h).data;

    // 2) 거리 변환(3-4 챔퍼, 두 번 훑기) — 칸 단위 거리
    const BIG = 1e6;
    const d = this.field;
    for (let i = 0; i < n; i++) d[i] = a[i * 4 + 3] > 127 ? 0 : BIG;
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        const i = y * w + x;
        let v = d[i];
        if (x > 0) v = Math.min(v, d[i - 1] + 3);
        if (y > 0) {
          v = Math.min(v, d[i - w] + 3);
          if (x > 0) v = Math.min(v, d[i - w - 1] + 4);
          if (x < w - 1) v = Math.min(v, d[i - w + 1] + 4);
        }
        d[i] = v;
      }
    for (let y = h - 1; y >= 0; y--)
      for (let x = w - 1; x >= 0; x--) {
        const i = y * w + x;
        let v = d[i];
        if (x < w - 1) v = Math.min(v, d[i + 1] + 3);
        if (y < h - 1) {
          v = Math.min(v, d[i + w] + 3);
          if (x < w - 1) v = Math.min(v, d[i + w + 1] + 4);
          if (x > 0) v = Math.min(v, d[i + w - 1] + 4);
        }
        d[i] = v;
      }

    // 3) 한지 섬유 — 무작위 방향의 짧은 실. 섬유 위에서는 먹이 더 멀리 간다
    const fib = new Float32Array(n);
    const r = rng(o.seed * 977 + 13);
    const count = Math.round(((o.fiberDensity ?? 14) * n) / 10000);
    for (let k = 0; k < count; k++) {
      const x0 = r() * w;
      const y0 = r() * h;
      const ang = r() * Math.PI;
      const len = 6 + r() * 22;
      const s = 0.5 + r() * 0.5;
      for (let u = 0; u <= len; u += 0.7) {
        const xi = Math.round(x0 + Math.cos(ang) * u);
        const yi = Math.round(y0 + Math.sin(ang) * u);
        if (xi < 0 || yi < 0 || xi >= w || yi >= h) continue;
        const v = s * Math.sin((u / len) * Math.PI);
        const i = yi * w + xi;
        if (v > fib[i]) fib[i] = v;
      }
    }

    // 4) 거리장 = 거리 − 결 잡음 − 섬유. 알갱이(먹 입자 뭉침)는 따로 둔다
    const rough = o.rough ?? 6;
    const fiber = o.fiber ?? 5;
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        const i = y * w + x;
        const base = d[i] >= BIG ? BIG : d[i] / 3;
        const nz = fbm2(x / 18, y / 18, o.seed, 4);
        d[i] = base - rough * (nz + 0.5) * Math.min(1, base / 3 + 0.3) - fiber * fib[i];
        this.grain[i] = 0.82 + 0.18 * (fbm2(x / 3, y / 3, o.seed + 9, 2) + 0.5);
      }
  }

  /** 반지름 r(칸)까지 번진 먹 한 장(필드 크기 캔버스). 같은 값이면 다시 계산하지 않는다 */
  layer(r: number, look: BleedLook): HTMLCanvasElement {
    const key = `${r.toFixed(2)}|${look.color}|${look.core}|${look.edge}|${look.edgeWidth}|${look.grain}`;
    const useGrain = look.grain !== false;
    if (key === this.last || !isClient) return this.cv;
    this.last = key;
    const g = this.cv.getContext('2d')!;
    if (!this.img) this.img = g.createImageData(this.w, this.h);
    const px = this.img.data;
    const [cr, cg, cb] = hexRgb(look.color);
    const core = look.core ?? 0.55;
    const edge = look.edge ?? 0.4;
    const ew = look.edgeWidth ?? 2.5;
    const f = this.field;
    for (let i = 0, n = f.length; i < n; i++) {
      const e = r - f[i];
      let al = 0;
      if (e > 0) {
        // 앞쪽 1.2칸은 부드럽게, 안쪽은 core, 앞 가장자리는 테만큼 진하게
        al = clamp(e / 1.2) * (core + edge * Math.exp(-e / ew)) * (useGrain ? this.grain[i] : 1);
      }
      const j = i * 4;
      px[j] = cr;
      px[j + 1] = cg;
      px[j + 2] = cb;
      px[j + 3] = Math.round(clamp(al) * 255);
    }
    g.putImageData(this.img, 0, 0);
    return this.cv;
  }

  /** (x,y,w,h)에 늘려 그린다 */
  draw(c: Ctx, x: number, y: number, w: number, h: number, r: number, look: BleedLook) {
    const cv = this.layer(r, look);
    c.save();
    c.globalAlpha *= look.alpha ?? 1;
    c.imageSmoothingEnabled = true;
    c.imageSmoothingQuality = 'high';
    c.drawImage(cv, x, y, w, h);
    c.restore();
  }

  /** 이미 그린 것(c의 지금 내용)을 이 번짐 모양으로만 남긴다 — 원본 영상을 먹 번짐으로 드러낼 때 */
  clip(c: Ctx, x: number, y: number, w: number, h: number, r: number) {
    const cv = this.layer(r, { color: '#000000', core: 1, edge: 0, grain: false });
    c.save();
    c.globalCompositeOperation = 'destination-in';
    c.imageSmoothingEnabled = true;
    c.drawImage(cv, x, y, w, h);
    c.restore();
  }
}

// ── 갈필 붓 획 ───────────────────────────────────────

export interface BrushOpts {
  /** 가장 굵을 때 붓 폭(px) */
  width: number;
  color: string;
  seed: number;
  /** 붓털 가닥 수. 기본 26 */
  bristles?: number;
  /** 먹 양 — 1이면 거의 끝까지 꽉 차고, 0.4면 일찍 갈라진다. 기본 0.8 */
  ink?: number;
  /** 길이 위치(0~1)별 누름 0~1. 기본: 처음에 꾹 눌렀다가 끝으로 빠짐 */
  press?: (u: number) => number;
  /** 획 머리에 먹이 고이는 정도 0~1. 기본 0.6 */
  head?: number;
  /** 마르는 빠르기 — 클수록 획 뒤쪽이 일찍 갈라진다. 기본 1 */
  dry?: number;
}

/** 꺾인 점 목록 → 꺾임은 살리고 모서리만 살짝 둥글린 고른 경로(매화 가지처럼 각진 획) */
export function kinkPath(pts: Pt[], step = 3, round = 0.18): Pt[] {
  if (pts.length < 3) return smoothPath(pts, step);
  // 모서리마다 앞뒤 round 비율만큼 잘라 2차 곡선으로 잇는다
  const ctrl: Pt[] = [pts[0]];
  for (let i = 1; i < pts.length - 1; i++) {
    const [a, b, c] = [pts[i - 1], pts[i], pts[i + 1]];
    ctrl.push([lerp(b[0], a[0], round), lerp(b[1], a[1], round)], b, [lerp(b[0], c[0], round), lerp(b[1], c[1], round)]);
  }
  ctrl.push(pts[pts.length - 1]);
  const out: Pt[] = [];
  const seg = (p: Pt, q: Pt) => {
    const n = Math.max(1, Math.ceil(Math.hypot(q[0] - p[0], q[1] - p[1]) / step));
    for (let k = 0; k < n; k++) out.push([lerp(p[0], q[0], k / n), lerp(p[1], q[1], k / n)]);
  };
  let i = 0;
  seg(ctrl[0], ctrl[1]);
  for (i = 1; i + 2 < ctrl.length; i += 3) {
    const [p, m, q] = [ctrl[i], ctrl[i + 1], ctrl[i + 2]];
    const n = Math.max(2, Math.ceil((Math.hypot(m[0] - p[0], m[1] - p[1]) * 2) / step));
    for (let k = 0; k < n; k++) {
      const t = k / n;
      out.push([(1 - t) * (1 - t) * p[0] + 2 * (1 - t) * t * m[0] + t * t * q[0], (1 - t) * (1 - t) * p[1] + 2 * (1 - t) * t * m[1] + t * t * q[1]]);
    }
    seg(q, ctrl[Math.min(ctrl.length - 1, i + 3)]);
  }
  out.push(pts[pts.length - 1]);
  return out;
}

const DEFAULT_PRESS = (u: number) => (u < 0.06 ? 0.55 + 0.45 * (u / 0.06) : 1 - 0.75 * Math.pow((u - 0.06) / 0.94, 1.6));

/** 점 목록 → 고르게 다시 뽑은 매끈한 경로(캣멀-롬) */
export function smoothPath(pts: Pt[], step = 4): Pt[] {
  if (pts.length < 2) return pts.slice();
  const out: Pt[] = [];
  const P = (i: number) => pts[Math.max(0, Math.min(pts.length - 1, i))];
  for (let i = 0; i < pts.length - 1; i++) {
    const [p0, p1, p2, p3] = [P(i - 1), P(i), P(i + 1), P(i + 2)];
    const seg = Math.hypot(p2[0] - p1[0], p2[1] - p1[1]);
    const n = Math.max(2, Math.ceil(seg / step));
    for (let k = 0; k < n; k++) {
      const t = k / n;
      const t2 = t * t;
      const t3 = t2 * t;
      const f = (a: number, b: number, c: number, d: number) =>
        0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3);
      out.push([f(p0[0], p1[0], p2[0], p3[0]), f(p0[1], p1[1], p2[1], p3[1])]);
    }
  }
  out.push(pts[pts.length - 1]);
  return out;
}

interface StrokeGeo {
  pts: Pt[];
  nx: number[];
  ny: number[];
  u: number[];
  len: number;
}

function geometry(path: Pt[]): StrokeGeo {
  const n = path.length;
  const nx: number[] = [];
  const ny: number[] = [];
  const u: number[] = [0];
  for (let i = 1; i < n; i++) u.push(u[i - 1] + Math.hypot(path[i][0] - path[i - 1][0], path[i][1] - path[i - 1][1]));
  const len = u[n - 1] || 1;
  for (let i = 0; i < n; i++) {
    const a = path[Math.max(0, i - 1)];
    const b = path[Math.min(n - 1, i + 1)];
    const dx = b[0] - a[0];
    const dy = b[1] - a[1];
    const m = Math.hypot(dx, dy) || 1;
    nx.push(-dy / m);
    ny.push(dx / m);
    u[i] /= len;
  }
  return { pts: path, nx, ny, u, len };
}

const geoCache = new WeakMap<Pt[], StrokeGeo>();
/** 획 하나를 그려 얹는 작업 판(다시 씀) */
let scratch: HTMLCanvasElement | null = null;

/**
 * 갈필 붓 획 — pts를 따라 progress(0~1)만큼. 붓 끝 위치를 돌려준다(그리는 중인 붓을 따라가는 카메라·먹 방울용).
 * pts는 같은 배열을 계속 넘기면 경로 계산을 다시 하지 않는다(smoothPath 결과를 한 번 만들어 두고 쓸 것).
 */
export function brushStroke(c: Ctx, pts: Pt[], o: BrushOpts, progress = 1): Pt {
  let g = geoCache.get(pts);
  if (!g) {
    g = geometry(pts);
    geoCache.set(pts, g);
  }
  const N = o.bristles ?? 26;
  const ink = o.ink ?? 0.8;
  const press = o.press ?? DEFAULT_PRESS;
  const p = clamp(progress);
  const n = g.pts.length;
  let last = 0;
  while (last < n - 1 && g.u[last + 1] <= p) last++;
  if (p <= 0) return g.pts[0];
  // 붓끝은 점 사이의 정확한 자리까지 — 점(3px) 단위로만 나아가면 프레임마다 갔다 섰다 하며 끊겨 보인다
  if (last < n - 1 && p > g.u[last]) {
    const f = (p - g.u[last]) / (g.u[last + 1] - g.u[last] || 1);
    const a = g.pts[last];
    const b = g.pts[last + 1];
    g = {
      pts: [...g.pts.slice(0, last + 1), [lerp(a[0], b[0], f), lerp(a[1], b[1], f)]],
      u: [...g.u.slice(0, last + 1), p],
      nx: [...g.nx.slice(0, last + 1), lerp(g.nx[last], g.nx[last + 1], f)],
      ny: [...g.ny.slice(0, last + 1), lerp(g.ny[last], g.ny[last + 1], f)],
      len: g.len,
    };
    last++;
  }
  const tip = g.pts[last];

  // 획은 오프스크린에 그려 한 번에 얹는다: ① 먹 면을 칠하고 ② 붓털 결을 옅게 ③ 마른 붓털 자리를 지워 흰 틈(비백)을 낸다.
  // (붓털을 하나씩 그으면 전선 다발처럼 보였다 — 먹은 한 면이고, 갈필은 '빠진 자리'다)
  const tr = c.getTransform();
  const sc = Math.max(1, Math.hypot(tr.a, tr.b));
  let x0 = Infinity;
  let y0 = Infinity;
  let x1 = -Infinity;
  let y1 = -Infinity;
  for (let i = 0; i <= last; i++) {
    x0 = Math.min(x0, g.pts[i][0]);
    y0 = Math.min(y0, g.pts[i][1]);
    x1 = Math.max(x1, g.pts[i][0]);
    y1 = Math.max(y1, g.pts[i][1]);
  }
  const pad = o.width * 0.9 + 4;
  x0 -= pad;
  y0 -= pad;
  x1 += pad;
  y1 += pad;
  // 화면에 보이는 부분만 작업 판에 그린다 — 화면보다 훨씬 긴 가지를 통째로 그리면 프레임이 밀린다
  const inv = tr.inverse();
  const cv = c.canvas;
  let vx0 = Infinity;
  let vy0 = Infinity;
  let vx1 = -Infinity;
  let vy1 = -Infinity;
  for (const [px, py] of [
    [0, 0],
    [cv.width, 0],
    [0, cv.height],
    [cv.width, cv.height],
  ]) {
    const x = inv.a * px + inv.c * py + inv.e;
    const y = inv.b * px + inv.d * py + inv.f;
    vx0 = Math.min(vx0, x);
    vy0 = Math.min(vy0, y);
    vx1 = Math.max(vx1, x);
    vy1 = Math.max(vy1, y);
  }
  x0 = Math.max(x0, vx0 - 2);
  y0 = Math.max(y0, vy0 - 2);
  x1 = Math.min(x1, vx1 + 2);
  y1 = Math.min(y1, vy1 + 2);
  if (x1 <= x0 || y1 <= y0) return tip;
  const cw = Math.ceil((x1 - x0) * sc);
  const ch = Math.ceil((y1 - y0) * sc);
  if (!scratch) scratch = canvas(cw, ch);
  if (scratch.width < cw || scratch.height < ch) {
    scratch.width = Math.max(scratch.width, cw);
    scratch.height = Math.max(scratch.height, ch);
  }
  const s = scratch.getContext('2d')!;
  s.setTransform(1, 0, 0, 1, 0, 0);
  s.globalCompositeOperation = 'source-over';
  s.globalAlpha = 1;
  s.clearRect(0, 0, cw, ch);
  s.setTransform(sc, 0, 0, sc, -x0 * sc, -y0 * sc);

  const half = (i: number) => {
    const u = g.u[i];
    // 굵기: 누름 × 느린 굵기 흔들림, 그리는 중인 붓끝은 둥글게 모인다
    const tipK = p < 1 ? clamp((p - u) / 0.025) : 1;
    return o.width * 0.5 * press(u) * (1 + 0.12 * noise1(u * 11, o.seed)) * (0.55 + 0.45 * tipK);
  };
  const rough = (i: number, side: number) => 1 + 0.07 * noise1(g.u[i] * 60 + side * 17, o.seed + 3);

  // ① 먹 면
  s.fillStyle = o.color;
  s.beginPath();
  for (let i = 0; i <= last; i++) {
    const w = half(i) * rough(i, 1);
    s.lineTo(g.pts[i][0] + g.nx[i] * w, g.pts[i][1] + g.ny[i] * w);
  }
  for (let i = last; i >= 0; i--) {
    const w = half(i) * rough(i, -1);
    s.lineTo(g.pts[i][0] - g.nx[i] * w, g.pts[i][1] - g.ny[i] * w);
  }
  s.closePath();
  s.fill();
  // 붓 머리(누른 자리)와 그리는 중인 붓끝은 둥글게
  const head = o.head ?? 0.6;
  if (head > 0) {
    s.beginPath();
    s.arc(g.pts[0][0], g.pts[0][1], half(0) * (1 + head * 0.2), 0, TAU);
    s.fill();
  }

  // ② 먹의 농담 — 붓 가운데는 물이 많아 옅고 가장자리가 진하다(측필). 가운데를 넓게 한 번 밝히고, 붓털 결을 옅게
  s.globalCompositeOperation = 'source-atop';
  s.lineCap = 'round';
  s.lineJoin = 'round';
  s.strokeStyle = '#ffffff';
  // 가운데를 고르게 밝히면 파이프처럼 보인다 → 한쪽(빛 받는 쪽)으로 치우치고, 길이를 따라 얼룩지게(짧은 조각마다 굵기·농도가 다름)
  // 조각은 끝이 둥글면 겹친 자리가 구슬처럼 보인다 → 납작한 끝으로 이어 붙인다
  s.globalAlpha = 1;
  s.lineCap = 'butt';
  for (let i0 = 0; i0 < last; i0 += 6) {
    const i1 = Math.min(last, i0 + 6);
    const um = g.u[i0];
    const patch = 0.5 + 0.5 * noise1(um * 7, o.seed + 11);
    s.strokeStyle = `rgba(255,255,255,${0.03 + 0.11 * patch})`;
    s.lineWidth = half(i0) * (0.5 + 0.7 * patch);
    s.beginPath();
    for (let i = i0; i <= i1; i++) {
      const sh = half(i) * (0.3 + 0.15 * noise1(g.u[i] * 9, o.seed + 1));
      const x = g.pts[i][0] + g.nx[i] * sh;
      const y = g.pts[i][1] + g.ny[i] * sh;
      if (i === i0) s.moveTo(x, y);
      else s.lineTo(x, y);
    }
    s.stroke();
  }
  s.lineCap = 'round';
  s.strokeStyle = '#ffffff';
  for (let b = 0; b < N; b += 2) {
    const off = ((b + 0.5) / N - 0.5) * 1.8;
    s.globalAlpha = 0.06 + 0.1 * hash(o.seed * 53 + b);
    s.lineWidth = Math.max(0.5, (o.width / N) * 0.6);
    s.beginPath();
    for (let i = 0; i <= last; i += 2) {
      const w = half(i) * (off + 0.04 * noise1(g.u[i] * 20 + b, o.seed));
      if (i === 0) s.moveTo(g.pts[i][0] + g.nx[i] * w, g.pts[i][1] + g.ny[i] * w);
      else s.lineTo(g.pts[i][0] + g.nx[i] * w, g.pts[i][1] + g.ny[i] * w);
    }
    s.stroke();
  }

  // ③ 비백 — 붓털마다 먹이 떨어진 자리를 지운다. 가장자리 붓털부터, 획 뒤쪽으로 갈수록 마른다
  s.globalCompositeOperation = 'destination-out';
  s.globalAlpha = 1;
  const dryRate = o.dry ?? 1;
  for (let b = 0; b < N; b++) {
    const off = ((b + 0.5) / N - 0.5) * 2;
    const cap = ink * (0.85 + 0.35 * hash(o.seed * 131 + b));
    const dry = dryRate * (0.35 + 1.25 * Math.abs(off) ** 1.5) * (0.75 + 0.5 * hash(o.seed * 17 + b * 3));
    s.lineWidth = Math.max(0.6, (o.width / N) * (0.55 + 0.5 * hash(o.seed * 29 + b)));
    let pen = false;
    s.beginPath();
    for (let i = 0; i <= last; i++) {
      const u = g.u[i];
      const remain = cap - u * dry + 0.3 * noise1(u * 9 + b * 1.37, o.seed + b);
      const w = half(i) * off * 1.02;
      const x = g.pts[i][0] + g.nx[i] * w;
      const y = g.pts[i][1] + g.ny[i] * w;
      if (remain < 0) {
        if (pen) s.lineTo(x, y);
        else s.moveTo(x, y);
        pen = true;
      } else pen = false;
    }
    s.stroke();
  }

  c.save();
  c.drawImage(scratch, 0, 0, cw, ch, x0, y0, cw / sc, ch / sc);
  c.restore();
  return tip;
}

/**
 * 다 그린 획은 스프라이트로 굳혀 둔다(매 프레임 가닥 수백 개를 긋지 않게). 그리는 중이면 그냥 그린다.
 * 같은 key로 부르면 같은 스프라이트.
 */
const strokeSprites = new Map<string, { cv: HTMLCanvasElement; x: number; y: number }>();
export function brushStrokeCached(c: Ctx, key: string, pts: Pt[], o: BrushOpts, progress = 1): Pt {
  if (progress < 1 || !isClient) return brushStroke(c, pts, o, progress);
  let s = strokeSprites.get(key);
  if (!s) {
    let x0 = Infinity;
    let y0 = Infinity;
    let x1 = -Infinity;
    let y1 = -Infinity;
    for (const [x, y] of pts) {
      x0 = Math.min(x0, x);
      y0 = Math.min(y0, y);
      x1 = Math.max(x1, x);
      y1 = Math.max(y1, y);
    }
    const pad = o.width;
    const scale = 2; // 화면이 1280보다 크게 그려져도 깨지지 않게
    const cv = canvas((x1 - x0 + pad * 2) * scale, (y1 - y0 + pad * 2) * scale);
    const g = cv.getContext('2d')!;
    g.scale(scale, scale);
    g.translate(-x0 + pad, -y0 + pad);
    brushStroke(g, pts, o, 1);
    s = { cv, x: x0 - pad, y: y0 - pad };
    strokeSprites.set(key, s);
  }
  c.drawImage(s.cv, s.x, s.y, s.cv.width / 2, s.cv.height / 2);
  return pts[pts.length - 1];
}
