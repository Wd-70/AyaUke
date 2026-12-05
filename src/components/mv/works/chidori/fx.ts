// 千鳥 공용 효과 — 바람 줄기, 그림 재료 깔기.
import { clamp, hash } from '../../engine';
import { paperGrain } from '../../paint';
import { art, type ArtName } from './art';
import { type Ctx, H, W } from './kit';

/**
 * 그림 재료를 화면에 꽉 채워 깐다(비율 유지, 넘치는 쪽을 자름). zoom ≥ 1, (panX, panY)는 -1~1 — 확대해서 남는 만큼 옮긴다.
 * 재료가 아직 없으면 fallback 색으로.
 */
export function backdrop(c: Ctx, name: ArtName, fallback: string, zoom = 1, panX = 0, panY = 0) {
  const img = art(name);
  if (!img) {
    c.fillStyle = fallback;
    c.fillRect(0, 0, W, H);
    return;
  }
  const s = Math.max(W / img.naturalWidth, H / img.naturalHeight) * Math.max(1, zoom);
  const dw = img.naturalWidth * s;
  const dh = img.naturalHeight * s;
  const x = (W - dw) / 2 - ((dw - W) / 2) * clamp(panX, -1, 1);
  const y = (H - dh) / 2 - ((dh - H) / 2) * clamp(panY, -1, 1);
  c.drawImage(img, x, y, dw, dh);
}

export interface StreakOpts {
  /** 줄기 수 */
  count: number;
  /** 바람 방향(+1 오른쪽으로, -1 왼쪽으로) */
  dir: number;
  /** 흐르는 속도(px/초) */
  speed: number;
  color: string;
  alpha: number;
  /** 세로 범위 */
  y0?: number;
  y1?: number;
  seed?: number;
  /** 줄기 길이(px) */
  len?: number;
  /** 굵기(px) */
  width?: number;
}

/**
 * 바람 줄기 — 화면을 가로질러 흐르는 가는 획. 머리(앞쪽)가 굵고 꼬리로 갈수록 가늘고 옅어지며(혜성 모양),
 * 흐르면서 위아래로 완만하게 물결친다. 줄기마다 속도·높이·길이가 조금씩 달라 같은 박자로 움직이지 않는다.
 */
export function windStreaks(c: Ctx, t: number, o: StreakOpts) {
  const y0 = o.y0 ?? 0;
  const y1 = o.y1 ?? H;
  const len0 = o.len ?? 260;
  const w0 = o.width ?? 2.4;
  const seed = o.seed ?? 0;
  c.save();
  c.lineCap = 'round';
  c.strokeStyle = o.color;
  for (let i = 0; i < o.count; i++) {
    const r1 = hash(i * 13 + seed);
    const r2 = hash(i * 7 + 31 + seed);
    const r3 = hash(i * 29 + 5 + seed);
    const speed = o.speed * (0.7 + 0.6 * r1);
    const len = len0 * (0.6 + 0.8 * r2);
    const span = W + len * 2;
    const head = ((t * speed + r3 * span) % span) - len; // 화면 왼쪽 밖에서 오른쪽 밖까지
    const hx = o.dir > 0 ? head : W - head;
    const y = y0 + (y1 - y0) * hash(i * 17 + 3 + seed);
    const wave = 10 + 14 * r1;
    const segs = 10;
    for (let k = 0; k < segs; k++) {
      const u0 = k / segs;
      const u1 = (k + 1) / segs;
      const xa = hx - o.dir * len * u0;
      const xb = hx - o.dir * len * u1;
      const ya = y + Math.sin(xa * 0.006 + i + t * 1.5) * wave;
      const yb = y + Math.sin(xb * 0.006 + i + t * 1.5) * wave;
      c.globalAlpha = o.alpha * (1 - u0) * (0.55 + 0.45 * r2);
      c.lineWidth = w0 * (1 - 0.8 * u0);
      c.beginPath();
      c.moveTo(xa, ya);
      c.lineTo(xb, yb);
      c.stroke();
    }
  }
  c.restore();
}

/** 생성지 바탕 — 단색 위에 종이결을 곱하기로 얹는다 */
export function paper(c: Ctx, color: string, grain = 0.5) {
  c.fillStyle = color;
  c.fillRect(0, 0, W, H);
  c.save();
  c.globalCompositeOperation = 'multiply';
  c.globalAlpha = grain;
  c.drawImage(paperGrain(), 0, 0, W, H);
  c.restore();
}

/**
 * 물떼새(千鳥) — 일본 전통 문양 「波千鳥」의 통통한 새 실루엣. (x,y) 몸 가운데, s 몸 길이(px), rot 나는 방향(0 = 오른쪽),
 * flap 날갯짓(-1 내림 ~ 1 올림). 한 path로 칠한다.
 */
export function plover(c: Ctx, x: number, y: number, s: number, rot: number, flap: number, color: string) {
  c.save();
  c.translate(x, y);
  c.rotate(rot);
  c.scale(s, s);
  c.fillStyle = color;
  c.beginPath();
  // 몸통(앞이 둥글고 꼬리로 갈수록 뾰족)
  c.moveTo(0.42, -0.06);
  c.bezierCurveTo(0.44, -0.26, 0.12, -0.3, -0.06, -0.16);
  c.bezierCurveTo(-0.22, -0.06, -0.42, -0.02, -0.62, -0.1);
  c.bezierCurveTo(-0.48, 0.06, -0.3, 0.2, 0.0, 0.2);
  c.bezierCurveTo(0.24, 0.2, 0.4, 0.1, 0.42, -0.06);
  c.closePath();
  // 부리
  c.moveTo(0.4, -0.12);
  c.lineTo(0.6, -0.08);
  c.lineTo(0.41, -0.02);
  c.closePath();
  // 날개 — 등에서 뒤로 휘어 올라감
  const lift = 0.18 + 0.42 * (0.5 + 0.5 * flap);
  c.moveTo(0.14, -0.16);
  c.bezierCurveTo(0.02, -0.2 - lift * 0.5, -0.22, -0.22 - lift, -0.44, -0.16 - lift);
  c.bezierCurveTo(-0.3, -0.12 - lift * 0.4, -0.16, -0.1, -0.04, -0.1);
  c.closePath();
  c.fill();
  c.restore();
}
