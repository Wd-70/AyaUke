// 여러 장면이 같이 쓰는 소품 — 판화·선화 한 가지 결로: 집, 창, 별, 전구, 구름, 탁자, 둥근 번짐.
// 빛 번짐은 둥근 그라데이션만(방사선·햇살 무늬 금지 — 검수 목록).
import { TAU, clamp, hash } from '../../engine';
import { rgba } from '../../paint';
import type { Ctx, Pt } from './kit';

/** 둥근 빛 번짐 — 같은 색을 투명으로(검은 투명으로 끝내면 회색 띠가 생긴다) */
export function glow(c: Ctx, x: number, y: number, r: number, color: string, alpha = 1) {
  if (r <= 0 || alpha <= 0) return;
  const g = c.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, rgba(color, 0.55 * alpha));
  g.addColorStop(0.35, rgba(color, 0.22 * alpha));
  g.addColorStop(1, rgba(color, 0));
  c.save();
  // 어두운 바탕에서 따뜻한 빛이 회색으로 탁해지지 않게 '스크린'으로 더한다
  c.globalCompositeOperation = 'screen';
  c.fillStyle = g;
  c.fillRect(x - r, y - r, r * 2, r * 2);
  c.restore();
}

/**
 * 수화기를 쥔 손가락 — 손잡이 가운데(grip)에 축(rot)과 수직으로 네 개가 감긴다. 손가락끼리 붙어 겹치고(사이에 틈이 없게),
 * 가운뎃손가락이 가장 길며, 가운데 마디 주름과 손끝 쪽 그늘. 반대쪽엔 엄지 끝이 조금 보인다.
 * 예전엔 같은 길이의 알약 네 개가 떨어져 떠 있었다.
 */
export function fingers(c: Ctx, grip: Pt, rot: number, s: number, skin: string, ink: string, lw = 1.8) {
  c.save();
  c.translate(grip[0], grip[1]);
  c.rotate(rot);
  c.strokeStyle = ink;
  c.lineWidth = lw;
  c.lineJoin = 'round';
  const w = s * 0.074;
  const gap = s * 0.066;
  const lens = [0.165, 0.18, 0.172, 0.148];
  const top = -s * 0.112;
  const band = (i: number) => {
    const x = (i - 1.5) * gap;
    const len = s * lens[i];
    c.roundRect(x - w / 2, top + Math.abs(i - 1.3) * s * 0.006, w, len, [w * 0.45, w * 0.45, w * 0.5, w * 0.5]);
  };
  // 엄지 끝 — 손가락 끝 쪽 아래로 살짝(검지 옆)
  c.fillStyle = skin;
  c.beginPath();
  c.ellipse(-1.9 * gap, top + s * 0.155, w * 0.55, w * 0.62, 0.5, 0, Math.PI * 2);
  c.fill();
  c.stroke();
  for (let i = 3; i >= 0; i--) {
    c.fillStyle = skin;
    c.beginPath();
    band(i);
    c.fill();
    c.stroke();
  }
  // 가운데 마디 주름(손가락마다 짧은 곡선)과 손끝 쪽 그늘
  c.save();
  c.beginPath();
  for (let i = 0; i < 4; i++) band(i);
  c.clip();
  c.globalAlpha = 0.18;
  c.fillStyle = ink;
  c.fillRect(-2.2 * gap, top + s * 0.11, 4.4 * gap, s * 0.1);
  c.globalAlpha = 0.45;
  c.lineWidth = lw * 0.7;
  c.beginPath();
  for (let i = 0; i < 4; i++) {
    const x = (i - 1.5) * gap;
    const y = top + s * 0.06;
    c.moveTo(x - w * 0.28, y);
    c.quadraticCurveTo(x, y + w * 0.16, x + w * 0.28, y);
  }
  c.stroke();
  c.restore();
  c.restore();
}

/** 밤하늘 별 — 작은 점(가시 없음), 천천히 깜빡임 */
export function stars(c: Ctx, t: number, color: string, o: { n?: number; seed?: number; box?: [number, number, number, number]; size?: number } = {}) {
  const n = o.n ?? 60;
  const [bx, by, bw, bh] = o.box ?? [0, 0, 1280, 420];
  const seed = o.seed ?? 11;
  c.save();
  c.fillStyle = color;
  for (let i = 0; i < n; i++) {
    const x = bx + hash(i * 3 + seed) * bw;
    const y = by + hash(i * 5 + seed * 7) * bh;
    const r = (o.size ?? 1.6) * (0.5 + hash(i * 11 + seed));
    c.globalAlpha = 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(t * (0.8 + hash(i) * 1.6) + i * 2.1));
    c.beginPath();
    c.arc(x, y, r, 0, TAU);
    c.fill();
  }
  c.restore();
}

export interface HouseLook {
  ink: string;
  /** 벽 채움(없으면 선화) */
  fill?: string;
  lw: number;
  /** 지붕 위 눈 */
  snow?: string;
  /** 불 켜진 창 색 */
  lamp?: string;
}

export interface HouseOpts {
  /** 지붕 높이(폭 비율) */
  roof?: number;
  /** 창 [가로 칸 수, 세로 칸 수] */
  grid?: [number, number];
  /** 불 켜진 창 번호(왼쪽 위부터) */
  lit?: number[];
  chimney?: boolean;
  door?: boolean;
  /** 둥근 창(다이얼에서 이어진 창) — 지붕 밑 가운데 하나 */
  round?: boolean;
}

export interface HouseInfo {
  /** 굴뚝 꼭대기 가운데 */
  chimney: Pt;
  /** 창 가운데 목록 */
  windows: Pt[];
  winW: number;
  winH: number;
  roofTop: Pt;
}

/** 박공지붕 집 — (x, ground) 바닥 가운데, w 폭, h 벽 높이 */
export function house(c: Ctx, x: number, ground: number, w: number, h: number, look: HouseLook, o: HouseOpts = {}): HouseInfo {
  const roofH = w * (o.roof ?? 0.42);
  const L = x - w / 2;
  const R = x + w / 2;
  const top = ground - h;
  const eave = w * 0.06;
  const chX = x + w * 0.24;
  const chW = w * 0.11;
  const chTop = top - roofH * 0.78;
  c.save();
  c.lineJoin = 'round';
  c.lineCap = 'round';
  c.lineWidth = look.lw;
  c.strokeStyle = look.ink;
  // 굴뚝(지붕 뒤)
  if (o.chimney !== false) {
    c.beginPath();
    c.rect(chX - chW / 2, chTop, chW, top - chTop - roofH * 0.2);
    if (look.fill) {
      c.fillStyle = look.fill;
      c.fill();
    }
    c.stroke();
  }
  // 벽
  c.beginPath();
  c.rect(L, top, w, h);
  if (look.fill) {
    c.fillStyle = look.fill;
    c.fill();
  }
  c.stroke();
  // 지붕
  c.beginPath();
  c.moveTo(L - eave, top);
  c.lineTo(x, top - roofH);
  c.lineTo(R + eave, top);
  c.closePath();
  if (look.fill) {
    c.fillStyle = look.fill;
    c.fill();
  }
  c.stroke();
  // 지붕 위 눈 — 처마를 따라 둥글게 처진 띠
  if (look.snow) {
    c.beginPath();
    c.moveTo(L - eave * 1.2, top + 1);
    c.lineTo(x, top - roofH - look.lw);
    c.lineTo(R + eave * 1.2, top + 1);
    // 아래 가장자리 — 오른쪽 처마에서 왼쪽 처마로(지붕선과 같은 방향으로 돌아와 닫힌다), 물결진 눈 띠
    const n = 12;
    for (let i = 0; i <= n; i++) {
      const u = i / n;
      const px = R + eave * 1.2 - u * (w + eave * 2.4);
      const k = Math.abs(px - x) / (w / 2 + eave);
      const py = top - roofH * (1 - k) + roofH * 0.16 + (i % 2 ? roofH * 0.06 : 0);
      c.lineTo(px, Math.min(py, top + roofH * 0.08));
    }
    c.closePath();
    c.fillStyle = look.snow;
    c.fill();
  }
  // 창
  const [gx, gy] = o.grid ?? [2, 1];
  const winW = (w * 0.5) / gx;
  const winH = Math.min(h * 0.32, winW * 1.15);
  const windows: Pt[] = [];
  for (let j = 0; j < gy; j++) {
    for (let i = 0; i < gx; i++) {
      const cx = L + (w * (i + 0.5)) / gx;
      const cy = top + h * 0.3 + j * winH * 1.5;
      windows.push([cx, cy]);
      const lit = o.lit?.includes(j * gx + i);
      c.beginPath();
      c.rect(cx - winW / 2, cy - winH / 2, winW, winH);
      if (lit && look.lamp) {
        c.fillStyle = look.lamp;
        c.fill();
      }
      c.stroke();
      c.beginPath();
      c.moveTo(cx, cy - winH / 2);
      c.lineTo(cx, cy + winH / 2);
      c.moveTo(cx - winW / 2, cy);
      c.lineTo(cx + winW / 2, cy);
      c.globalAlpha *= lit ? 0.5 : 1;
      c.stroke();
      c.globalAlpha = 1;
    }
  }
  if (o.round) {
    const r = Math.min(roofH * 0.28, w * 0.1);
    c.beginPath();
    c.arc(x, top - roofH * 0.38, r, 0, TAU);
    c.stroke();
  }
  if (o.door) {
    const dw = w * 0.16;
    const dh = h * 0.42;
    c.beginPath();
    c.moveTo(x - dw / 2, ground);
    c.lineTo(x - dw / 2, ground - dh + dw / 2);
    c.arc(x, ground - dh + dw / 2, dw / 2, Math.PI, 0);
    c.lineTo(x + dw / 2, ground);
    c.stroke();
  }
  c.restore();
  return { chimney: [chX, chTop], windows, winW, winH, roofTop: [x, top - roofH] };
}

/** 뭉게구름 선 — (x, y) 아래 가운데, w 폭. fill이 있으면 채움 */
export function cloud(c: Ctx, x: number, y: number, w: number, ink: string, lw: number, fill?: string) {
  const bumps = [0.18, 0.26, 0.22, 0.16];
  c.save();
  c.beginPath();
  let px = x - w / 2;
  c.moveTo(px, y);
  for (const b of bumps) {
    const bw = w * b * 1.33;
    c.arc(px + bw / 2, y, bw / 2, Math.PI, 0);
    px += bw;
  }
  c.closePath();
  if (fill) {
    c.fillStyle = fill;
    c.fill();
  }
  c.strokeStyle = ink;
  c.lineWidth = lw;
  c.lineJoin = 'round';
  c.stroke();
  c.restore();
}

/** 전구 하나 — (x, y)는 소켓(줄에 매달린 자리), 전구는 rot 방향(기본 아래)으로. on 0~1 */
export function bulb(c: Ctx, x: number, y: number, r: number, rot: number, color: string, ink: string, on: number, lw = 1.6) {
  c.save();
  c.translate(x, y);
  c.rotate(rot);
  if (on > 0) glow(c, 0, r * 1.5, r * 4.2, color, on);
  // 소켓
  c.beginPath();
  c.roundRect(-r * 0.42, -r * 0.2, r * 0.84, r * 0.62, r * 0.12);
  c.fillStyle = ink;
  c.fill();
  // 유리 — 둥근 물방울(아래가 불룩)
  c.beginPath();
  c.moveTo(-r * 0.4, r * 0.42);
  c.bezierCurveTo(-r * 0.55, r * 0.9, -r * 0.95, r * 1.4, -r * 0.6, r * 2.0);
  c.bezierCurveTo(-r * 0.3, r * 2.45, r * 0.3, r * 2.45, r * 0.6, r * 2.0);
  c.bezierCurveTo(r * 0.95, r * 1.4, r * 0.55, r * 0.9, r * 0.4, r * 0.42);
  c.closePath();
  c.fillStyle = on > 0.02 ? color : ink;
  c.globalAlpha *= on > 0.02 ? 0.35 + 0.65 * clamp(on) : 0.35;
  c.fill();
  c.globalAlpha = 1;
  c.strokeStyle = ink;
  c.lineWidth = lw;
  c.stroke();
  if (on > 0.3) {
    c.beginPath();
    c.ellipse(-r * 0.28, r * 1.35, r * 0.12, r * 0.32, 0.3, 0, TAU);
    c.fillStyle = 'rgba(255,255,255,0.7)';
    c.fill();
  }
  c.restore();
}

/** 창틀(십자 창살) — (x, y, w, h) */
export function windowFrame(c: Ctx, x: number, y: number, w: number, h: number, ink: string, lw: number) {
  c.save();
  c.strokeStyle = ink;
  c.lineWidth = lw;
  c.lineJoin = 'round';
  c.beginPath();
  c.rect(x, y, w, h);
  c.moveTo(x + w / 2, y);
  c.lineTo(x + w / 2, y + h);
  c.moveTo(x, y + h * 0.46);
  c.lineTo(x + w, y + h * 0.46);
  c.stroke();
  c.restore();
}

/** 옆에서 본 둥근 탁자 — (x, top) 상판 가운데, w 폭, h 높이(바닥까지) */
export function table(c: Ctx, x: number, top: number, w: number, h: number, ink: string, lw: number, fill?: string) {
  c.save();
  c.strokeStyle = ink;
  c.lineWidth = lw;
  c.lineJoin = 'round';
  c.lineCap = 'round';
  // 상판(납작한 타원) + 두께
  c.beginPath();
  c.ellipse(x, top, w / 2, w * 0.09, 0, 0, TAU);
  if (fill) {
    c.fillStyle = fill;
    c.fill();
  }
  c.stroke();
  c.beginPath();
  c.moveTo(x - w / 2, top);
  c.lineTo(x - w / 2, top + w * 0.035);
  c.ellipse(x, top + w * 0.035, w / 2, w * 0.09, 0, Math.PI, 0, true);
  c.lineTo(x + w / 2, top);
  c.stroke();
  // 다리 하나 + 받침
  c.beginPath();
  c.moveTo(x - w * 0.035, top + w * 0.12);
  c.lineTo(x - w * 0.03, top + h - w * 0.06);
  c.moveTo(x + w * 0.035, top + w * 0.12);
  c.lineTo(x + w * 0.03, top + h - w * 0.06);
  c.moveTo(x - w * 0.24, top + h);
  c.quadraticCurveTo(x, top + h - w * 0.12, x + w * 0.24, top + h);
  c.stroke();
  c.restore();
}

/** 화면 크기 비네트 — 가장자리를 어둡게(둥근 번짐만) */
export function vignette(c: Ctx, color: string, k = 0.55) {
  const g = c.createRadialGradient(640, 360, 200, 640, 360, 820);
  g.addColorStop(0, rgba(color, 0));
  g.addColorStop(1, rgba(color, k));
  c.fillStyle = g;
  c.fillRect(0, 0, 1280, 720);
}

// ── 1절 파티 소품 ─────────────────────────────────

/** 1960년대 탁상 라디오 — (x, y) 바닥 가운데, s 폭(px). pump(0~1)는 스피커가 박에 부푸는 정도 */
export function radio(c: Ctx, x: number, y: number, s: number, body: string, ink: string, light: string, pump = 0) {
  const w = s;
  const h = s * 0.62;
  const L = x - w / 2;
  const T = y - h;
  const lw = Math.max(2, s * 0.012);
  c.save();
  c.lineJoin = 'round';
  c.lineCap = 'round';
  c.lineWidth = lw;
  c.strokeStyle = ink;
  // 몸통(윗모서리가 둥근 상자) + 다리
  c.beginPath();
  c.roundRect(L, T, w, h - s * 0.04, [s * 0.14, s * 0.14, s * 0.04, s * 0.04]);
  c.fillStyle = body;
  c.fill();
  c.stroke();
  c.beginPath();
  c.moveTo(L + w * 0.12, y - s * 0.04);
  c.lineTo(L + w * 0.1, y);
  c.moveTo(L + w * 0.88, y - s * 0.04);
  c.lineTo(L + w * 0.9, y);
  c.stroke();
  // 스피커 망(둥근 네모, 가로 줄) — 박에 살짝 부푼다
  const gx = L + w * 0.08;
  const gy = T + h * 0.14;
  const gw = w * 0.52;
  const gh = h * 0.66;
  c.save();
  c.translate(gx + gw / 2, gy + gh / 2);
  c.scale(1 + pump * 0.05, 1 + pump * 0.05);
  c.beginPath();
  c.roundRect(-gw / 2, -gh / 2, gw, gh, s * 0.06);
  c.fillStyle = light;
  c.fill();
  c.stroke();
  c.beginPath();
  for (let i = 1; i < 8; i++) {
    const yy = -gh / 2 + (gh * i) / 8;
    c.moveTo(-gw / 2 + s * 0.04, yy);
    c.lineTo(gw / 2 - s * 0.04, yy);
  }
  c.lineWidth = lw * 0.8;
  c.stroke();
  c.restore();
  // 주파수 창(반원 눈금) + 손잡이 두 개
  const dx = L + w * 0.78;
  const dy = T + h * 0.38;
  const dr = w * 0.13;
  c.beginPath();
  c.arc(dx, dy, dr, Math.PI, 0);
  c.closePath();
  c.fillStyle = light;
  c.fill();
  c.stroke();
  c.beginPath();
  for (let i = 0; i <= 6; i++) {
    const a = Math.PI + (i / 6) * Math.PI;
    c.moveTo(dx + Math.cos(a) * dr * 0.62, dy + Math.sin(a) * dr * 0.62);
    c.lineTo(dx + Math.cos(a) * dr * 0.86, dy + Math.sin(a) * dr * 0.86);
  }
  c.lineWidth = lw * 0.7;
  c.stroke();
  c.beginPath();
  c.moveTo(dx, dy);
  c.lineTo(dx + Math.cos(-1.1) * dr * 0.85, dy + Math.sin(-1.1) * dr * 0.85);
  c.lineWidth = lw;
  c.stroke();
  for (const kx of [-0.5, 0.5]) {
    c.beginPath();
    c.arc(dx + kx * dr * 1.1, T + h * 0.72, s * 0.045, 0, TAU);
    c.fillStyle = light;
    c.fill();
    c.stroke();
  }
  c.restore();
  return { mouth: [gx + gw / 2, gy + gh / 2] as Pt };
}

/** 겨우살이 한 송이 — (x, y) 매단 자리(꼭지), s 크기. 잎 여섯 장과 동그란 열매, 리본 매듭 */
export function mistletoe(c: Ctx, x: number, y: number, s: number, rot: number, leaf: string, berry: string, ink: string, lw = 2) {
  c.save();
  c.translate(x, y);
  c.rotate(rot);
  c.lineJoin = 'round';
  c.lineCap = 'round';
  c.strokeStyle = ink;
  c.lineWidth = lw;
  // 리본 매듭
  c.beginPath();
  c.ellipse(-s * 0.16, s * 0.04, s * 0.15, s * 0.07, -0.35, 0, TAU);
  c.ellipse(s * 0.16, s * 0.04, s * 0.15, s * 0.07, 0.35, 0, TAU);
  c.fillStyle = leaf;
  c.fill();
  c.stroke();
  // 줄기
  c.beginPath();
  c.moveTo(0, s * 0.05);
  c.quadraticCurveTo(s * 0.04, s * 0.4, 0, s * 0.62);
  c.stroke();
  // 잎 — 길쭉한 잎이 양쪽으로 짝지어
  const leaves: [number, number, number][] = [
    [0.22, -1.0, 0.5], [0.24, 1.0, 0.5], [0.42, -0.75, 0.44], [0.44, 0.8, 0.44], [0.6, -0.45, 0.36], [0.6, 0.45, 0.36],
  ];
  for (const [v, a, l] of leaves) {
    const bx = 0;
    const by = s * v;
    const ex = Math.sin(a) * s * l;
    const ey = Math.cos(a) * s * l * 0.55;
    c.beginPath();
    c.moveTo(bx, by);
    c.quadraticCurveTo(bx + ex * 0.5 - ey * 0.35, by + ey * 0.5 + ex * 0.25, bx + ex, by + ey);
    c.quadraticCurveTo(bx + ex * 0.5 + ey * 0.35, by + ey * 0.5 - ex * 0.25, bx, by);
    c.fillStyle = leaf;
    c.fill();
    c.stroke();
  }
  // 열매
  for (const [bx, by] of [[-0.05, 0.66], [0.06, 0.68], [0, 0.76], [-0.09, 0.75], [0.09, 0.78]] as const) {
    c.beginPath();
    c.arc(s * bx, s * by, s * 0.055, 0, TAU);
    c.fillStyle = berry;
    c.fill();
    c.stroke();
  }
  c.restore();
}

/** 크리스마스트리(선화 + 장식 방울) — (x, ground) 밑동, h 높이. bob(i)는 방울마다 박에 튀는 높이(px) */
export function xmasTree(c: Ctx, x: number, ground: number, h: number, ink: string, fill: string, ball: string, lw: number, bob: (i: number) => number = () => 0) {
  c.save();
  c.lineJoin = 'round';
  c.lineCap = 'round';
  c.lineWidth = lw;
  c.strokeStyle = ink;
  // 줄기·화분
  c.beginPath();
  c.rect(x - h * 0.05, ground - h * 0.16, h * 0.1, h * 0.1);
  c.moveTo(x - h * 0.12, ground - h * 0.08);
  c.lineTo(x + h * 0.12, ground - h * 0.08);
  c.lineTo(x + h * 0.09, ground);
  c.lineTo(x - h * 0.09, ground);
  c.closePath();
  c.fillStyle = fill;
  c.fill();
  c.stroke();
  // 세 단 잎(가장자리 물결)
  for (let i = 0; i < 3; i++) {
    const top = ground - h + i * h * 0.24;
    const bot = ground - h * 0.16 - (2 - i) * h * 0.13;
    const w = h * (0.2 + i * 0.09);
    c.beginPath();
    c.moveTo(x, top);
    c.lineTo(x + w, bot);
    for (let k = 6; k >= 0; k--) {
      const px = x - w + (2 * w * k) / 6;
      c.quadraticCurveTo(px + w / 6, bot + h * 0.03, px, bot);
    }
    c.closePath();
    c.fillStyle = fill;
    c.fill();
    c.stroke();
  }
  // 방울
  const balls: [number, number][] = [[-0.08, 0.3], [0.1, 0.36], [-0.15, 0.55], [0.05, 0.5], [0.2, 0.62], [-0.22, 0.76], [-0.02, 0.72], [0.18, 0.8], [0.0, 0.18]];
  balls.forEach(([bx, by], i) => {
    const px = x + bx * h;
    const py = ground - h + by * h - bob(i);
    c.beginPath();
    c.arc(px, py, h * 0.028, 0, TAU);
    c.fillStyle = ball;
    c.fill();
    c.stroke();
  });
  // 꼭대기 별(통통한 다섯 꼭짓점 — 빛줄기 없음)
  c.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const r = i % 2 ? h * 0.03 : h * 0.065;
    c.lineTo(x + Math.cos(a) * r, ground - h - h * 0.02 + Math.sin(a) * r - bob(9));
  }
  c.closePath();
  c.fillStyle = ball;
  c.fill();
  c.stroke();
  c.restore();
}

/** 여러 조각을 한 덩어리로 칠하고 바깥 윤곽만(안쪽 이음매 선 없이) — 둘레 여덟 방향으로 잉크를 밀어 찍은 뒤 색 */
export function outlined(c: Ctx, draw: () => void, fill: string, ink: string, w: number) {
  c.save();
  c.fillStyle = ink;
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU;
    c.save();
    c.translate(Math.cos(a) * w, Math.sin(a) * w);
    c.beginPath();
    draw();
    c.fill();
    c.restore();
  }
  c.fillStyle = fill;
  c.beginPath();
  draw();
  c.fill();
  c.restore();
}
