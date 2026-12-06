// 매화 가지 생성기 — 씨앗값 하나로 꺾이며 뻗는 가지와 꽃·봉오리를 만들고, 자람(grow)·핌(bloom) 두 값으로 그린다(만개화에서 처음 만듦).
//
// 매화 가지의 특징을 따른다: 마디마다 각지게 꺾이는 줄기(곡선이 아니라 꺾인 선), 위로 곧게 솟는 가는 새 가지(도장지),
// 꽃은 가지에 바짝 붙어 마디 근처에 한두 송이씩, 끝에는 봉오리. 줄기에는 수묵화의 이끼 점(태점).
// 시간은 '자람 단위' 0~1로 정규화돼 있어 장면이 grow를 시각·박에 맞춰 넘겨 주면 된다(결정적).
import { TAU, clamp, hash, lerp, noise1, rng } from './engine';
import { type Pt, brushStrokeCached, kinkPath } from './ink';

type Ctx = CanvasRenderingContext2D;

export interface Twig {
  /** 꺾인 점들(화면 좌표) */
  pts: Pt[];
  /** 각 점까지의 길이 비율 0~1 */
  u: number[];
  w0: number;
  w1: number;
  depth: number;
  /** 자람 단위에서 나기 시작·다 자람 */
  born: number;
  done: number;
  /** 첫 가지(줄기)만 갈필 붓으로 */
  trunk: boolean;
}

export interface Blossom {
  x: number;
  y: number;
  size: number;
  rot: number;
  /** 0 정면 ~ 1 옆모습(납작) */
  tilt: number;
  /** 이 꽃이 피는 차례(0~1) — bloom 값이 이것을 넘으면 핀다 */
  order: number;
  /** 가지가 여기까지 자라야 보인다 */
  born: number;
  bud: boolean;
}

export interface Plum {
  twigs: Twig[];
  blossoms: Blossom[];
  dots: { x: number; y: number; r: number; born: number }[];
  seed: number;
  /** 단계(줄기 0, 굵은 가지 1, …)마다 다 자라는 자람 값 — 장면이 '줄기까지', '굵은 가지까지'를 시각에 맞출 때 */
  levels: number[];
}

export interface PlumOpts {
  seed: number;
  root: Pt;
  /** 처음 뻗는 방향(라디안, 0 = 오른쪽, -π/2 = 위) */
  dir: number;
  /** 줄기 길이(px) */
  length: number;
  /** 줄기 밑동 굵기(px) */
  width: number;
  /** 가지 단계 수. 기본 4 */
  depth?: number;
  /** 꽃 많음 0~1. 기본 0.6 */
  flowers?: number;
  /** 꽃 크기(px). 기본 width × 0.9 */
  flowerSize?: number;
  /** 도장지(위로 솟는 가는 가지) 많음 0~1. 기본 0.5 */
  shoots?: number;
  /**
   * 자라는 순서. 'paint'(기본) = 화가가 그리는 순서 — 줄기를 다 긋고, 굵은 가지, 잔가지 차례로(단계가 조금씩 겹침).
   * 'organic' = 줄기가 자라는 동안 곁가지도 동시에.
   */
  order?: 'paint' | 'organic';
}

export function growPlum(o: PlumOpts): Plum {
  const r = rng(o.seed * 7717 + 3);
  const twigs: Twig[] = [];
  const blossoms: Blossom[] = [];
  const dots: Plum['dots'] = [];
  const maxDepth = o.depth ?? 4;
  const fl = o.flowers ?? 0.6;
  const fsize = o.flowerSize ?? o.width * 0.9;
  // 그리는 순서를 다시 매길 때 쓰는 연결(어느 가지의 어디에서 났는가)
  const parentOf: number[] = [];
  const atOf: number[] = [];
  const levelOf: number[] = [];
  const blossomRef: [number, number][] = [];
  const dotRef: [number, number][] = [];

  function twig(root: Pt, dir: number, len: number, w0: number, depth: number, born: number, shoot: boolean, parent = -1, pk = 0) {
    // 너무 짧은 잔가지는 만들지 않는다(끝 봉오리만 달린 성냥개비처럼 보인다)
    if (depth > 0 && len < 34) return;
    // 매화 줄기: 마디 3~6개, 마디마다 각지게 꺾임(좌우 번갈아 + 약간 위로)
    const nodes = shoot ? 2 : 3 + Math.floor(r() * 3);
    const pts: Pt[] = [root];
    let a = dir;
    let side = r() < 0.5 ? 1 : -1;
    let x = root[0];
    let y = root[1];
    const segs: number[] = [];
    for (let i = 0; i < nodes; i++) segs.push(0.6 + r() * 0.8);
    const sum = segs.reduce((s, v) => s + v, 0);
    for (let i = 0; i < nodes; i++) {
      const l = (segs[i] / sum) * len;
      a += shoot ? (r() - 0.5) * 0.12 : side * (0.18 + r() * 0.4);
      // 너무 아래로 처지지 않게 위쪽으로 조금 당김
      a = lerp(a, -Math.PI / 2, shoot ? 0.25 : 0.06);
      side = -side;
      x += Math.cos(a) * l;
      y += Math.sin(a) * l;
      pts.push([x, y]);
    }
    const u = [0];
    for (let i = 1; i < pts.length; i++) u.push(u[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
    const total = u[u.length - 1] || 1;
    for (let i = 0; i < u.length; i++) u[i] /= total;
    // 자라는 데 걸리는 시간은 길이에 비례(나중에 0~1로 맞춤)
    const dur = len / o.length;
    const t: Twig = { pts, u, w0, w1: Math.max(0.8, w0 * (shoot ? 0.2 : 0.28)), depth, born, done: born + dur, trunk: depth === 0 };
    const ti = twigs.length;
    twigs.push(t);
    parentOf.push(parent);
    atOf.push(pk);
    levelOf.push(parent < 0 ? 0 : levelOf[parent] + 1);

    const at = (k: number): Pt => {
      for (let i = 1; i < pts.length; i++)
        if (k <= u[i]) {
          const f = (k - u[i - 1]) / (u[i] - u[i - 1] || 1);
          return [lerp(pts[i - 1][0], pts[i][0], f), lerp(pts[i - 1][1], pts[i][1], f)];
        }
      return pts[pts.length - 1];
    };
    const width = (k: number) => lerp(w0, t.w1, k);

    // 이끼 점(줄기·굵은 가지만)
    if (depth <= 1)
      for (let i = 0; i < 4 + depth * 2; i++) {
        const k = 0.1 + r() * 0.8;
        const [px, py] = at(k);
        const wk = width(k);
        dots.push({ x: px + (r() - 0.5) * wk * 0.9, y: py + (r() - 0.5) * wk * 0.9, r: 0.8 + r() * Math.max(1, wk * 0.12), born: born + dur * k });
        dotRef.push([ti, k]);
      }

    // 꽃·봉오리: 마디 근처에 한두 송이, 끝에 봉오리
    if (depth >= 1 || maxDepth <= 1)
      for (let i = 1; i < pts.length; i++) {
        if (r() > fl + 0.15) continue;
        const k = clamp(u[i] - r() * 0.08);
        const [px, py] = at(k);
        const n = 1 + (r() < fl * 0.6 ? 1 : 0);
        for (let j = 0; j < n; j++) {
          const sz = fsize * (0.75 + r() * 0.45) * (shoot ? 0.8 : 1);
          const ang = r() * TAU;
          blossoms.push({
            x: px + Math.cos(ang) * width(k) * 0.6,
            y: py + Math.sin(ang) * width(k) * 0.6,
            size: sz,
            rot: r() * TAU,
            tilt: r() < 0.35 ? 0.3 + r() * 0.6 : r() * 0.25,
            order: 0,
            born: born + dur * k,
            bud: false,
          });
          blossomRef.push([ti, k]);
        }
      }
    const tip = pts[pts.length - 1];
    blossoms.push({ x: tip[0], y: tip[1], size: fsize * 0.4, rot: a + Math.PI / 2, tilt: 0.5, order: 0, born: born + dur, bud: true });
    blossomRef.push([ti, 1]);

    if (depth >= maxDepth) return;
    // 곁가지: 마디에서 갈라짐(각도 크게), 길이는 남은 길이의 비율
    for (let i = 1; i < pts.length - 1; i++) {
      if (r() < 0.25) continue;
      const k = u[i];
      const sideA = (r() < 0.5 ? 1 : -1) * (0.45 + r() * 0.6);
      const segDir = Math.atan2(pts[i + 1][1] - pts[i][1], pts[i + 1][0] - pts[i][0]);
      twig(pts[i], segDir + sideA, len * (1 - k) * (0.45 + r() * 0.35), width(k) * 0.6, depth + 1, born + dur * k, false, ti, k);
    }
    // 도장지: 위로 곧게
    const sh = o.shoots ?? 0.5;
    if (depth <= 2 && r() < sh) {
      const k = 0.3 + r() * 0.5;
      twig(at(k), -Math.PI / 2 + (r() - 0.5) * 0.35, len * (0.3 + r() * 0.3), width(k) * 0.35, maxDepth, born + dur * k, true, ti, k);
    }
  }

  twig(o.root, o.dir, o.length, o.width, 0, 0, false);

  // 화가의 순서: 단계마다 시작을 앞 단계의 70% 지점으로 미루고, 가지는 부모가 그 자리를 지난 뒤에 난다
  const maxLevel = Math.max(...levelOf);
  const levelEnd: number[] = [];
  if ((o.order ?? 'paint') === 'paint') {
    let prevStart = 0;
    for (let d = 0; d <= maxLevel; d++) {
      const start = d === 0 ? 0 : prevStart + 0.7 * (levelEnd[d - 1] - prevStart);
      let lend = start;
      twigs.forEach((t, i) => {
        if (levelOf[i] !== d) return;
        const dur = t.done - t.born;
        const p = parentOf[i];
        const fromParent = p < 0 ? 0 : twigs[p].born + (twigs[p].done - twigs[p].born) * atOf[i];
        t.born = Math.max(start, fromParent);
        t.done = t.born + dur;
        lend = Math.max(lend, t.done);
      });
      levelEnd.push(lend);
      prevStart = start;
    }
    blossoms.forEach((b, i) => {
      const [ti, k] = blossomRef[i];
      b.born = twigs[ti].born + (twigs[ti].done - twigs[ti].born) * k;
    });
    dots.forEach((d, i) => {
      const [ti, k] = dotRef[i];
      d.born = twigs[ti].born + (twigs[ti].done - twigs[ti].born) * k;
    });
  } else
    for (let d = 0; d <= maxLevel; d++) levelEnd.push(Math.max(...twigs.filter((_, i) => levelOf[i] === d).map((t) => t.done)));

  // 자람 단위 0~1로 맞춤
  let end = 0;
  for (const t of twigs) end = Math.max(end, t.done);
  for (const t of twigs) {
    t.born /= end;
    t.done /= end;
  }
  for (const b of blossoms) b.born /= end;
  for (const d of dots) d.born /= end;
  const levels = levelEnd.map((v) => v / end);
  // 피는 차례: 대체로 먼저 자란 곳부터, 조금 섞어서
  const ranked = blossoms.map((b, i) => ({ i, k: b.born + hash(o.seed + i * 13) * 0.25 + (b.bud ? 0.4 : 0) })).sort((a, b) => a.k - b.k);
  ranked.forEach((x, n) => (blossoms[x.i].order = n / Math.max(1, ranked.length - 1)));
  return { twigs, blossoms, dots, seed: o.seed, levels };
}

// ── 꽃 그림(스프라이트) ───────────────────────────────

export interface FlowerColors {
  /** 꽃잎 */
  petal: string;
  /** 꽃잎 안쪽(가운데로 갈수록) */
  heart: string;
  /** 꽃잎 테두리 선(백매처럼 선으로 그릴 때). 없으면 선 없음 */
  line?: string;
  /** 꽃술 */
  stamen: string;
  /** 꽃받침(봉오리) */
  calyx: string;
}

export const WHITE_PLUM: FlowerColors = { petal: '#fbf7f2', heart: '#f3dfe3', line: '#3a3433', stamen: '#c9a24a', calyx: '#5a2b33' };
export const PINK_PLUM: FlowerColors = { petal: '#f2a7bd', heart: '#e07a98', stamen: '#e9c46a', calyx: '#6b2a3a' };

const S = 96; // 스프라이트 한 변(px)
const STAGES = 10;
const spriteCache = new Map<string, HTMLCanvasElement[]>();

/** 피는 단계별(0 봉오리 ~ 1 활짝) 꽃 스프라이트 */
function flowerSprites(col: FlowerColors): HTMLCanvasElement[] {
  const key = Object.values(col).join('|');
  const hit = spriteCache.get(key);
  if (hit) return hit;
  const list: HTMLCanvasElement[] = [];
  for (let s = 0; s < STAGES; s++) {
    const cv = document.createElement('canvas');
    cv.width = S;
    cv.height = S;
    const g = cv.getContext('2d')!;
    g.translate(S / 2, S / 2);
    drawFlower(g, col, s / (STAGES - 1), S * 0.46);
    list.push(cv);
  }
  spriteCache.set(key, list);
  return list;
}

/** 매화 한 송이 — 둥근 꽃잎 다섯 장. open 0이면 꽃받침에 싸인 봉오리 */
function drawFlower(g: Ctx, col: FlowerColors, open: number, R: number) {
  const k = clamp(open);
  if (k < 0.25) {
    // 봉오리: 꽃받침 위로 둥근 꽃잎 덩이
    const b = R * (0.32 + k * 0.5);
    g.fillStyle = col.petal;
    g.beginPath();
    g.ellipse(0, -b * 0.15, b * 0.78, b, 0, 0, TAU);
    g.fill();
    g.fillStyle = col.heart;
    g.globalAlpha = 0.5;
    g.beginPath();
    g.ellipse(-b * 0.2, -b * 0.05, b * 0.35, b * 0.6, 0.3, 0, TAU);
    g.fill();
    g.globalAlpha = 1;
    if (col.line) {
      g.strokeStyle = col.line;
      g.lineWidth = 1.6;
      g.beginPath();
      g.ellipse(0, -b * 0.15, b * 0.78, b, 0, 0, TAU);
      g.stroke();
    }
    g.fillStyle = col.calyx;
    for (const sx of [-1, 0, 1]) {
      g.beginPath();
      g.ellipse(sx * b * 0.42, b * 0.75, b * 0.26, b * 0.34, sx * 0.5, 0, TAU);
      g.fill();
    }
    return;
  }
  const o = (k - 0.25) / 0.75; // 0~1 벌어짐
  const spread = 0.35 + 0.65 * o; // 꽃잎이 가운데서 떨어진 정도
  const pr = R * (0.36 + 0.14 * o); // 꽃잎 반지름
  // 뒤쪽 꽃받침이 꽃잎 사이로 살짝
  g.fillStyle = col.calyx;
  for (let i = 0; i < 5; i++) {
    const a = ((i + 0.5) / 5) * TAU - Math.PI / 2;
    g.beginPath();
    g.ellipse(Math.cos(a) * R * 0.42 * spread, Math.sin(a) * R * 0.42 * spread, pr * 0.32, pr * 0.2, a, 0, TAU);
    g.fill();
  }
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * TAU - Math.PI / 2;
    const cx = Math.cos(a) * R * 0.5 * spread;
    const cy = Math.sin(a) * R * 0.5 * spread;
    const grad = g.createRadialGradient(0, 0, 0, cx, cy, pr * 1.4);
    grad.addColorStop(0, col.heart);
    grad.addColorStop(0.55, col.petal);
    grad.addColorStop(1, col.petal);
    g.fillStyle = grad;
    g.beginPath();
    g.arc(cx, cy, pr, 0, TAU);
    g.fill();
    if (col.line) {
      g.strokeStyle = col.line;
      g.lineWidth = 1.5;
      g.beginPath();
      g.arc(cx, cy, pr, a - Math.PI * 0.62, a + Math.PI * 0.62);
      g.stroke();
    }
  }
  // 꽃술: 가운데서 짧게 — 핀 정도만큼
  if (o > 0.3) {
    const sl = R * 0.34 * clamp((o - 0.3) / 0.7);
    g.strokeStyle = col.stamen;
    g.fillStyle = col.stamen;
    g.lineWidth = 1;
    for (let i = 0; i < 11; i++) {
      const a = (i / 11) * TAU + 0.3;
      const l = sl * (0.7 + 0.3 * ((i * 7) % 3) / 2);
      g.beginPath();
      g.moveTo(Math.cos(a) * R * 0.06, Math.sin(a) * R * 0.06);
      g.lineTo(Math.cos(a) * l, Math.sin(a) * l);
      g.stroke();
      g.beginPath();
      g.arc(Math.cos(a) * l, Math.sin(a) * l, 1.6, 0, TAU);
      g.fill();
    }
  }
}

/** 꽃 한 송이(단계 open) — 크기 size(px), 회전, 옆으로 기울기(tilt) */
export function flower(c: Ctx, col: FlowerColors, x: number, y: number, size: number, open: number, rot = 0, tilt = 0) {
  const sp = flowerSprites(col);
  // 피는 단계 사이를 겹쳐 그려 부드럽게(단계 그림만 바꾸면 열 번에 걸쳐 뚝뚝 열린다)
  const x01 = clamp(open) * (STAGES - 1);
  const i = Math.floor(x01);
  const f = x01 - i;
  c.save();
  c.translate(x, y);
  c.rotate(rot);
  c.scale(1, 1 - tilt * 0.6);
  const d = (size / (S * 0.46)) * (S / 2);
  c.drawImage(sp[i], -d, -d, d * 2, d * 2);
  if (f > 0.01 && i + 1 < STAGES) {
    c.globalAlpha *= f;
    c.drawImage(sp[i + 1], -d, -d, d * 2, d * 2);
  }
  c.restore();
}

// ── 가지 그리기 ───────────────────────────────────────

export interface PlumLook {
  ink: string;
  flowers: FlowerColors;
  /** 줄기를 갈필 붓으로(기본 true). false면 굵기가 변하는 먹 면 */
  dryTrunk?: boolean;
  /** 꽃 하나하나의 열림 배율 — 목소리 반응 등(1 = 그대로) */
  breathe?: (b: Blossom, i: number) => number;
  /** 꽃이 피는 데 걸리는 bloom 폭(기본 0.08) */
  bloomSoft?: number;
  /** 아직 안 핀 봉오리 색(예: 먹 그림엔 흰 봉오리, 피면 분홍). 없으면 flowers */
  budFlowers?: FlowerColors;
}

const trunkPaths = new WeakMap<Twig, Pt[]>();

function partial(t: Twig, k: number): Pt[] {
  if (k >= 1) return t.pts;
  const out: Pt[] = [t.pts[0]];
  for (let i = 1; i < t.pts.length; i++) {
    if (k >= t.u[i]) out.push(t.pts[i]);
    else {
      const f = (k - t.u[i - 1]) / (t.u[i] - t.u[i - 1] || 1);
      out.push([lerp(t.pts[i - 1][0], t.pts[i][0], f), lerp(t.pts[i - 1][1], t.pts[i][1], f)]);
      break;
    }
  }
  return out;
}

/** 굵기가 변하는 꺾인 가지를 한 면으로(끝으로 갈수록 가늘게) */
function twigFill(c: Ctx, t: Twig, k: number) {
  const pts = partial(t, k);
  if (pts.length < 2) return;
  const left: Pt[] = [];
  const right: Pt[] = [];
  for (let i = 0; i < pts.length; i++) {
    const a = pts[Math.max(0, i - 1)];
    const b = pts[Math.min(pts.length - 1, i + 1)];
    const dx = b[0] - a[0];
    const dy = b[1] - a[1];
    const m = Math.hypot(dx, dy) || 1;
    const uu = i < t.u.length ? Math.min(t.u[i], k) : k;
    // 끝은 뾰족하게(마지막 점은 굵기 0), 가장자리는 조금 울퉁불퉁
    const w = (i === pts.length - 1 && k >= 1 ? 0.15 : 1) * lerp(t.w0, t.w1, uu) * 0.5 * (1 + 0.18 * noise1(i * 1.9 + t.w0, 5));
    left.push([pts[i][0] - (dy / m) * w, pts[i][1] + (dx / m) * w]);
    right.push([pts[i][0] + (dy / m) * w, pts[i][1] - (dx / m) * w]);
  }
  c.beginPath();
  c.moveTo(left[0][0], left[0][1]);
  for (const p of left) c.lineTo(p[0], p[1]);
  for (let i = right.length - 1; i >= 0; i--) c.lineTo(right[i][0], right[i][1]);
  c.closePath();
  c.fill();
}

/**
 * 매화 가지 — grow(0~1)만큼 자라고, bloom(0~1)만큼 핀다(피는 차례대로).
 * 줄기는 갈필 붓 획, 곁가지는 먹 면, 꽃은 스프라이트.
 */
export function drawPlum(c: Ctx, p: Plum, grow: number, bloom: number, look: PlumLook) {
  c.save();
  c.fillStyle = look.ink;
  for (const t of p.twigs) {
    if (grow <= t.born) continue;
    const k = clamp((grow - t.born) / (t.done - t.born || 1));
    // 줄기와 굵은 가지는 갈필 붓(꺾임을 살린 경로), 가는 가지는 먹 면
    if (look.dryTrunk !== false && (t.trunk || t.w0 >= 7)) {
      let path = trunkPaths.get(t);
      if (!path) {
        path = kinkPath(t.pts, 3);
        trunkPaths.set(t, path);
      }
      const bo = {
        width: t.w0 * (t.trunk ? 1.05 : 1.1),
        color: look.ink,
        seed: p.seed + t.depth * 7 + Math.round(t.pts[0][0]),
        bristles: t.trunk ? 30 : 14,
        ink: t.trunk ? 0.8 : 0.75,
        dry: t.trunk ? 1.35 : 1.5,
        press: (u: number) => lerp(1, t.w1 / t.w0, Math.pow(u, 0.8)),
        head: t.trunk ? 0.5 : 0,
      };
      // 다 자란 줄기는 스프라이트로 굳혀 둔다(가닥 수백 개를 매 프레임 긋지 않게)
      brushStrokeCached(c, `plum|${p.seed}|${t.pts[0].join(',')}|${t.w0}|${look.ink}`, path, bo, k);
    } else twigFill(c, t, k);
  }
  for (const d of p.dots) {
    if (grow < d.born) continue;
    c.globalAlpha = 0.9;
    c.beginPath();
    c.arc(d.x, d.y, d.r, 0, TAU);
    c.fill();
  }
  c.globalAlpha = 1;
  const soft = look.bloomSoft ?? 0.08;
  p.blossoms.forEach((b, i) => {
    if (grow < b.born) return;
    const appear = clamp((grow - b.born) / 0.04);
    // 봉오리는 자라면 바로 보이고, 꽃은 bloom이 차례에 닿으면 열린다
    let open = b.bud ? 0.12 : clamp((bloom - b.order * (1 - soft)) / soft);
    if (!b.bud && open <= 0) open = 0.1; // 아직 안 핀 꽃은 작은 봉오리로
    const br = look.breathe ? look.breathe(b, i) : 1;
    // 봉오리 → 꽃으로 넘어갈 때 색도 겹쳐 바뀐다(한 번에 바뀌면 깜빡임)
    if (look.budFlowers && open < 0.4) {
      const k = clamp((open - 0.2) / 0.2);
      const size = b.size * appear * (b.bud ? 1 : lerp(0.42, 1, open)) * br;
      flower(c, look.budFlowers, b.x, b.y, size, open, b.rot, b.tilt);
      if (k > 0) {
        c.save();
        c.globalAlpha *= k;
        flower(c, look.flowers, b.x, b.y, size, open, b.rot, b.tilt);
        c.restore();
      }
      return;
    }
    flower(c, look.flowers, b.x, b.y, b.size * appear * (b.bud ? 1 : lerp(0.42, 1, open)) * br, open, b.rot, b.tilt);
  });
  c.restore();
}

/** 가지 전체의 바깥 상자 — 카메라 맞추기용 */
export function plumBounds(p: Plum) {
  let x0 = Infinity;
  let y0 = Infinity;
  let x1 = -Infinity;
  let y1 = -Infinity;
  for (const t of p.twigs)
    for (const [x, y] of t.pts) {
      x0 = Math.min(x0, x);
      y0 = Math.min(y0, y);
      x1 = Math.max(x1, x);
      y1 = Math.max(y1, y);
    }
  return { x0, y0, x1, y1 };
}

/** 지금 가장 앞에서 자라는 끝(줄기 기준) — 카메라가 따라갈 점 */
export function growTip(p: Plum, grow: number): Pt {
  const t = p.twigs[0];
  const k = clamp((grow - t.born) / (t.done - t.born || 1));
  const pts = partial(t, k);
  return pts[pts.length - 1];
}
