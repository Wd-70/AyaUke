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

/** 수화기를 쥔 손가락 — 손잡이 가운데(grip)에 축(rot)과 수직으로 네 개 */
export function fingers(c: Ctx, grip: Pt, rot: number, s: number, skin: string, ink: string, lw = 1.8) {
  c.save();
  c.translate(grip[0], grip[1]);
  c.rotate(rot);
  c.fillStyle = skin;
  c.strokeStyle = ink;
  c.lineWidth = lw;
  for (let i = 0; i < 4; i++) {
    const x = (i - 1.5) * s * 0.075;
    c.beginPath();
    c.roundRect(x - s * 0.034, -s * 0.11, s * 0.068, s * 0.17 - Math.abs(i - 1.5) * s * 0.018, s * 0.034);
    c.fill();
    c.stroke();
  }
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
