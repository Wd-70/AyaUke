// 심도(앞뒤 거리감) 도구 — 흐림 단계별 스프라이트와, 카메라 바로 앞부터 먼 곳까지 깊이를 가진 꽃잎 입자(만개화에서 처음 만듦).
//
// 흐림은 ctx.filter(사파리 일부 미지원·느림) 대신 '줄였다 늘리기'로 미리 만들어 둔다 → 매 프레임 drawImage만.
// 입자마다 깊이 z(0 = 카메라 바로 앞, 1 = 먼 곳)가 있어 크기·속도(시차)·흐림·알파가 z로 정해진다. 초점 z(focus)에서 가장 또렷하다.
// 꽃잎은 앞면/뒷면 스프라이트를 가로로 납작하게 뒤집어 3D로 도는 것처럼 보인다.
import { TAU, clamp, hash, lerp } from './engine';

type Ctx = CanvasRenderingContext2D;

const isClient = typeof document !== 'undefined';
const stacks = new Map<string, HTMLCanvasElement[]>();

function canvas(w: number, h = w) {
  const cv = document.createElement('canvas');
  cv.width = Math.max(1, Math.round(w));
  cv.height = Math.max(1, Math.round(h));
  return cv;
}

/**
 * 흐림 단계 스프라이트 묶음 — [0] 또렷 ~ [levels-1] 가장 흐림. draw(g, size)는 size×size 가운데에 그린다.
 * 흐린 단계는 그림이 번져 나갈 자리가 있게 바깥 여백을 둔다(size의 1.6배 캔버스).
 */
export function blurStack(key: string, size: number, draw: (g: Ctx, size: number) => void, levels = 6): HTMLCanvasElement[] {
  const hit = stacks.get(key);
  if (hit) return hit;
  const pad = Math.round(size * 0.3);
  const full = size + pad * 2;
  const base = canvas(full);
  if (!isClient) return [base];
  const bg = base.getContext('2d')!;
  bg.translate(pad, pad);
  draw(bg, size);
  const out = [base];
  for (let L = 1; L < levels; L++) {
    // 2^(L*0.8)배 줄였다가 두 번에 나눠 다시 키운다(한 번에 키우면 네모 무늬가 남음)
    const f = Math.pow(2, L * 0.8);
    const small = canvas(full / f);
    const sg = small.getContext('2d')!;
    sg.imageSmoothingQuality = 'high';
    sg.drawImage(base, 0, 0, small.width, small.height);
    const mid = canvas(full / Math.sqrt(f));
    const mg = mid.getContext('2d')!;
    mg.imageSmoothingQuality = 'high';
    mg.drawImage(small, 0, 0, mid.width, mid.height);
    const cv = canvas(full);
    const g = cv.getContext('2d')!;
    g.imageSmoothingQuality = 'high';
    g.drawImage(mid, 0, 0, full, full);
    out.push(cv);
  }
  stacks.set(key, out);
  return out;
}

/**
 * 흐림 단계 스프라이트를 (x,y) 가운데에 size 크기로. blur는 0 ~ levels-1 사이 실수(이웃 두 단계를 섞는다).
 * sx·sy로 납작하게(3D 뒤집힘), rot으로 돌림.
 */
export function drawBlurred(c: Ctx, stack: HTMLCanvasElement[], x: number, y: number, size: number, blur: number, rot = 0, sx = 1, sy = 1) {
  const b = clamp(blur, 0, stack.length - 1);
  const i = Math.floor(b);
  const f = b - i;
  const d = size * 0.8; // 캔버스는 size + 여백 0.3×2 = 1.6배
  c.save();
  c.translate(x, y);
  if (rot) c.rotate(rot);
  c.scale(sx, sy);
  const a = c.globalAlpha;
  c.globalAlpha = a * (1 - f);
  c.drawImage(stack[i], -d, -d, d * 2, d * 2);
  if (f > 0.02 && i + 1 < stack.length) {
    c.globalAlpha = a * f;
    c.drawImage(stack[i + 1], -d, -d, d * 2, d * 2);
  }
  c.restore();
}

// ── 꽃잎 ────────────────────────────────────────────

/** 매화 꽃잎 한 장(둥글고 끝이 살짝 패임). back이면 뒷면(조금 어둡고 결이 보임) */
export function petalStack(color: string, heart: string, back = false): HTMLCanvasElement[] {
  return blurStack(`petal|${color}|${heart}|${back}`, 64, (g, s) => {
    g.translate(s / 2, s / 2);
    const R = s * 0.42;
    const path = () => {
      g.beginPath();
      g.moveTo(0, R);
      g.bezierCurveTo(-R * 1.05, R * 0.55, -R * 0.95, -R * 0.85, -R * 0.12, -R * 0.92);
      g.quadraticCurveTo(0, -R * 0.78, R * 0.12, -R * 0.92);
      g.bezierCurveTo(R * 0.95, -R * 0.85, R * 1.05, R * 0.55, 0, R);
      g.closePath();
    };
    const grad = g.createLinearGradient(0, R, 0, -R);
    grad.addColorStop(0, heart);
    grad.addColorStop(0.45, color);
    grad.addColorStop(1, color);
    g.fillStyle = grad;
    path();
    g.fill();
    if (back) {
      g.globalAlpha = 0.18;
      g.fillStyle = '#5a3b44';
      path();
      g.fill();
    }
    g.globalAlpha = back ? 0.25 : 0.14;
    g.strokeStyle = heart;
    g.lineWidth = 1;
    for (const a of [-0.35, 0, 0.35]) {
      g.beginPath();
      g.moveTo(0, R * 0.9);
      g.quadraticCurveTo(Math.sin(a) * R * 0.5, 0, Math.sin(a) * R * 0.8, -R * 0.7);
      g.stroke();
    }
  });
}

export interface DepthPetalOpts {
  seed: number;
  count: number;
  /** 꽃잎 색·안쪽 색 */
  color: string;
  heart: string;
  /** 초점 깊이 0~1(기본 0.45) */
  focus?: number;
  /** 바람(가로 px/초, 멀리 있는 것 기준) */
  wind?: number;
  /** 떨어지는 속도(px/초, 멀리 있는 것 기준) */
  fall?: number;
  /** 가장 가까운 꽃잎 크기 / 가장 먼 꽃잎 크기(px) */
  near?: number;
  far?: number;
  /** 'far'면 초점보다 먼 것만, 'near'면 초점보다 가까운 것만(인물 앞뒤로 나눠 그릴 때) */
  layer?: 'all' | 'far' | 'near';
  /** 화면 크기 */
  w: number;
  h: number;
  alpha?: number;
  /** 가장 흐린 정도(단계). 기본 5 */
  maxBlur?: number;
}

/** 깊이 있는 꽃잎 비 — 먼 것부터 그린다 */
export function depthPetals(c: Ctx, t: number, o: DepthPetalOpts) {
  if (!isClient) return;
  const front = petalStack(o.color, o.heart, false);
  const back = petalStack(o.color, o.heart, true);
  const focus = o.focus ?? 0.45;
  const near = o.near ?? 120;
  const far = o.far ?? 10;
  const maxBlur = o.maxBlur ?? 5;
  const items: { z: number; i: number }[] = [];
  for (let i = 0; i < o.count; i++) {
    const z = hash(o.seed * 101 + i * 7);
    if (o.layer === 'far' && z < focus) continue;
    if (o.layer === 'near' && z >= focus) continue;
    items.push({ z, i });
  }
  items.sort((a, b) => b.z - a.z);
  c.save();
  const a0 = c.globalAlpha * (o.alpha ?? 1);
  for (const { z, i } of items) {
    const h1 = hash(o.seed * 31 + i * 13);
    const h2 = hash(o.seed * 17 + i * 29);
    const closeness = 1 - z;
    const size = lerp(far, near, closeness * closeness);
    // 가까울수록 빨리 지나간다(시차)
    const par = 0.35 + 1.9 * closeness * closeness;
    const vx = (o.wind ?? 40) * par * (0.7 + 0.6 * h2);
    const vy = (o.fall ?? 30) * par * (0.7 + 0.6 * h1);
    const spanX = o.w + size * 2;
    const spanY = o.h + size * 2;
    const x = ((((h1 * spanX + t * vx + Math.sin(t * (0.6 + h2) + i) * size * 0.6) % spanX) + spanX) % spanX) - size;
    const y = ((((h2 * spanY + t * vy) % spanY) + spanY) % spanY) - size;
    const blur = Math.abs(z - focus) * maxBlur * 1.7;
    const flip = Math.cos(t * (0.8 + 2.2 * h1) + i * 1.7);
    const rot = t * (0.4 + h2) * (h1 < 0.5 ? 1 : -1) + i;
    c.globalAlpha = a0 * (0.55 + 0.4 * clamp(1 - Math.abs(z - focus) * 1.2)) * (z > 0.92 ? 0.7 : 1);
    drawBlurred(c, flip >= 0 ? front : back, x, y, size, blur, rot, Math.max(0.12, Math.abs(flip)), 1);
  }
  c.restore();
}

/** 꽃잎이 한 점에서 터져 나가는 것(최고음 등) — born 시각부터 age초. 깊이감 있게 몇 장은 카메라 쪽으로 */
export function petalBurst(c: Ctx, age: number, o: { seed: number; x: number; y: number; count: number; color: string; heart: string; power?: number; size?: number }) {
  if (!isClient || age < 0) return;
  const front = petalStack(o.color, o.heart, false);
  const back = petalStack(o.color, o.heart, true);
  const P = o.power ?? 520;
  const s0 = o.size ?? 22;
  c.save();
  const a0 = c.globalAlpha;
  for (let i = 0; i < o.count; i++) {
    const h1 = hash(o.seed * 41 + i * 5);
    const h2 = hash(o.seed * 59 + i * 11);
    const h3 = hash(o.seed * 73 + i * 3);
    const ang = h1 * TAU;
    // 바깥으로 빠르게 나갔다가 공기 저항으로 느려지며 떨어진다(멈추지 않음)
    const sp = P * (0.35 + 0.65 * h2);
    const drag = 1.6;
    const d = (sp / drag) * (1 - Math.exp(-drag * age));
    const toward = h3 > 0.8; // 카메라 쪽으로 오는 것 — 커지고 흐려짐
    const grow = toward ? 1 + age * (1.5 + h1 * 2) : 1;
    const x = o.x + Math.cos(ang) * d * (toward ? 1.4 : 1);
    const y = o.y + Math.sin(ang) * d * 0.8 + age * age * 30;
    const flip = Math.cos(age * (3 + h2 * 4) + i);
    c.globalAlpha = a0 * clamp(1.4 - age / 3.2) * (toward ? clamp(1.6 - age * 0.6) : 1);
    drawBlurred(c, flip >= 0 ? front : back, x, y, s0 * (0.6 + 0.8 * h3) * grow, toward ? Math.min(5, age * 2.2) : 0.3, age * (2 + h1 * 3) + i, Math.max(0.12, Math.abs(flip)), 1);
  }
  c.restore();
}
