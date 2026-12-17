// 1960년대 다이얼 전화기 — 몸통·다이얼·수화기. 판화풍(평평한 색 + 잉크 윤곽 + 빗금) 또는 선화(밤 장면: 크림 선만).
// 수화기는 전화선이 붙는 자리(plug)를 돌려준다 — 선은 cord.ts가 그린다.
import { TAU, clamp } from '../../engine';
import { type Ctx, type Pt, hatch } from './kit';

export interface PhoneLook {
  /** 'print' 색면 + 윤곽, 'line' 선화(채우지 않음) */
  mode: 'print' | 'line';
  body: string;
  /** 윤곽·빗금 잉크 */
  ink: string;
  /** 다이얼 판·밝은 면 */
  light: string;
  /** 선 굵기(px, 기본은 크기 비례) */
  lw?: number;
}

/** 로컬 좌표(단위 1 = s px, 회전 rot)를 화면 좌표로 */
const toWorld = (x: number, y: number, s: number, rot: number, lx: number, ly0: number, ys = 1): Pt => {
  const ly = ly0 * ys;
  return [x + s * (lx * Math.cos(rot) - ly * Math.sin(rot)), y + s * (lx * Math.sin(rot) + ly * Math.cos(rot))];
};

/** 수화기 윤곽(로컬: 귀 쪽 컵 x −0.5, 입 쪽 컵 x +0.5, 컵 입구가 +y) */
function handsetPath(c: Ctx) {
  c.moveTo(-0.66, 0.16);
  c.bezierCurveTo(-0.67, 0.02, -0.6, -0.08, -0.45, -0.1);
  c.bezierCurveTo(-0.25, -0.15, 0.25, -0.15, 0.45, -0.1);
  c.bezierCurveTo(0.6, -0.08, 0.67, 0.02, 0.66, 0.16);
  c.lineTo(0.34, 0.16);
  c.bezierCurveTo(0.34, 0.08, 0.3, 0.03, 0.2, 0.02);
  c.bezierCurveTo(0.08, 0.0, -0.08, 0.0, -0.2, 0.02);
  c.bezierCurveTo(-0.3, 0.03, -0.34, 0.08, -0.34, 0.16);
  c.closePath();
}

export interface HandsetPoints {
  /** 귀 쪽 컵 입구 가운데 */
  ear: Pt;
  /** 입 쪽 컵 입구 가운데 */
  mouth: Pt;
  /** 전화선이 붙는 자리(입 쪽 컵 바깥 아래) */
  plug: Pt;
  /** 손잡이 가운데 */
  grip: Pt;
}

/** 수화기 자리만 계산(그리지 않음) */
export function handsetPoints(x: number, y: number, s: number, rot: number, ys = 1): HandsetPoints {
  return {
    ear: toWorld(x, y, s, rot, -0.5, 0.16, ys),
    mouth: toWorld(x, y, s, rot, 0.5, 0.16, ys),
    plug: toWorld(x, y, s, rot, 0.6, 0.17, ys),
    grip: toWorld(x, y, s, rot, 0, -0.06, ys),
  };
}

/**
 * 수화기 — (x, y) 손잡이 가운데, s 길이(px, 컵 가운데 사이 ≈ s), rot 회전(귀 쪽 → 입 쪽 방향).
 * ys는 세로 뒤집기(1 그대로, −1 컵 입구가 반대쪽 — 귀에 댈 때 얼굴 쪽으로). 사이 값이면 축을 따라 도는 것처럼 납작해진다.
 */
export function handset(c: Ctx, x: number, y: number, s: number, rot: number, look: PhoneLook, ys = 1): HandsetPoints {
  c.save();
  c.translate(x, y);
  c.rotate(rot);
  c.scale(s, s * (Math.abs(ys) < 0.06 ? Math.sign(ys || 1) * 0.06 : ys));
  const lw = (look.lw ?? Math.max(1.6, s * 0.022)) / s;
  c.lineJoin = 'round';
  c.lineCap = 'round';
  c.beginPath();
  handsetPath(c);
  if (look.mode === 'print') {
    c.fillStyle = look.body;
    c.fill();
    // 아래쪽 그늘 — 손잡이 밑과 컵 안쪽에 빗금(수화기 윤곽 안에서만)
    c.save();
    c.clip();
    hatch(
      c,
      () => {
        c.rect(-0.7, 0.04, 1.4, 0.2);
        c.rect(-0.22, -0.02, 0.44, 0.08);
      },
      [-0.7, -0.05, 1.4, 0.28],
      look.ink,
      0.045,
      0.32,
      -0.7,
    );
    c.restore();
    c.beginPath();
    handsetPath(c);
  }
  c.strokeStyle = look.ink;
  c.lineWidth = lw;
  c.stroke();
  // 컵 입구(송수화 구멍판)
  for (const sx of [-0.5, 0.5]) {
    c.beginPath();
    c.ellipse(sx, 0.16, 0.16, 0.035, 0, 0, TAU);
    if (look.mode === 'print') {
      c.fillStyle = look.ink;
      c.fill();
    } else c.stroke();
  }
  // 손잡이 윤기
  c.beginPath();
  c.moveTo(-0.3, -0.105);
  c.bezierCurveTo(-0.12, -0.13, 0.12, -0.13, 0.3, -0.105);
  c.strokeStyle = look.mode === 'print' ? look.light : look.ink;
  c.globalAlpha *= look.mode === 'print' ? 0.75 : 0.5;
  c.lineWidth = lw * 0.9;
  c.stroke();
  c.restore();
  return handsetPoints(x, y, s, rot, ys);
}

// ── 다이얼 ───────────────────────────────────────

/** 손가락 멈춤쇠 각도(화면 각, 시계 방향 +) — 오른쪽 아래 4시 방향 */
export const STOP = (55 * Math.PI) / 180;
/** 숫자 구멍 각도(돌리기 전) — 1이 멈춤쇠 바로 위, 시계 반대 방향으로 0까지 */
export const holeAngle = (digit: number) => {
  const i = digit === 0 ? 9 : digit - 1;
  return STOP - (60 * Math.PI) / 180 - i * ((30 * Math.PI) / 180);
};
/** 그 숫자를 멈춤쇠까지 돌리는 각(시계 방향) */
export const dialTurn = (digit: number) => {
  let a = STOP - holeAngle(digit);
  while (a <= 0) a += TAU;
  return a;
};

/**
 * 숫자 하나 걸기의 다이얼 각 — k: 0 손가락을 넣음 → 0.45 멈춤쇠까지(시계 방향) → 0.55 손을 뗌 → 1 용수철로 제자리.
 * 돌아가는 동안 멈추지 않게: 돌리는 쪽은 처음과 끝만 살짝 느리고, 돌아오는 쪽은 고른 속도.
 */
export function dialSpin(digit: number, k: number): number {
  const full = dialTurn(digit);
  if (k <= 0) return 0;
  if (k < 0.45) {
    const u = k / 0.45;
    return full * (u * u * (3 - 2 * u) * 0.7 + u * 0.3);
  }
  if (k < 0.55) return full;
  return full * (1 - clamp((k - 0.55) / 0.45));
}

/** 다이얼 클로즈업의 숫자판 — 구멍 밑 숫자판에 1~0을 찍고, 도는 판을 칠해 숫자는 구멍으로만 보이게 */
export interface DialDigits {
  font: string;
  /** 숫자 색 */
  color: string;
  /** 숫자판(구멍 밑) 색 */
  plate: string;
  /** 도는 판 색 */
  wheel: string;
}

/** 다이얼 — (x, y) 가운데, r 판 반지름, spin 돌아간 각. 손가락 자리(돌아간 구멍 가운데)를 돌려준다 */
export function dial(c: Ctx, x: number, y: number, r: number, spin: number, look: PhoneLook, finger?: number, digits?: DialDigits): Pt | null {
  const lw = look.lw ?? Math.max(1.4, r * 0.035);
  const holeR = r * 0.16;
  const ringR = r * 0.68;
  c.save();
  c.translate(x, y);
  c.lineJoin = 'round';
  c.lineWidth = lw;
  c.strokeStyle = look.ink;
  // 바탕 숫자판(구멍 밑에 보이는 숫자 자리 — 작은 점, 클로즈업이면 숫자)
  c.beginPath();
  c.arc(0, 0, r * 1.06, 0, TAU);
  if (look.mode === 'print' || digits) {
    c.fillStyle = digits ? digits.plate : look.light;
    c.fill();
  }
  c.stroke();
  c.fillStyle = digits ? digits.color : look.ink;
  if (digits) {
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.font = `600 ${Math.round(holeR * 0.95)}px ${digits.font}`;
  }
  for (let d = 0; d < 10; d++) {
    const a = holeAngle(d);
    const px = Math.cos(a) * ringR;
    const py = Math.sin(a) * ringR;
    if (digits) {
      c.fillText(String(d), px, py + holeR * 0.04);
      continue;
    }
    c.beginPath();
    c.arc(px, py, holeR * 0.22, 0, TAU);
    c.fill();
  }
  // 도는 판 — 구멍 열 개를 뚫은 고리(evenodd)
  c.save();
  c.rotate(spin);
  c.beginPath();
  c.arc(0, 0, r, 0, TAU);
  for (let d = 0; d < 10; d++) {
    const a = holeAngle(d);
    c.moveTo(Math.cos(a) * ringR + holeR, Math.sin(a) * ringR);
    c.arc(Math.cos(a) * ringR, Math.sin(a) * ringR, holeR, 0, TAU);
  }
  c.moveTo(r * 0.36, 0);
  c.arc(0, 0, r * 0.36, 0, TAU);
  if (look.mode === 'print' || digits) {
    c.fillStyle = digits ? digits.wheel : look.body;
    c.fill('evenodd');
  }
  c.stroke();
  if (digits) {
    // 구멍 안쪽 테(판 두께) — 구멍마다 아래쪽에 얇은 그늘
    c.save();
    c.globalAlpha = 0.35;
    c.lineWidth = lw * 1.6;
    for (let d = 0; d < 10; d++) {
      const a = holeAngle(d);
      c.beginPath();
      c.arc(Math.cos(a) * ringR, Math.sin(a) * ringR, holeR - lw * 1.2, 0.2 - spin, Math.PI - 0.2 - spin);
      c.stroke();
    }
    c.restore();
  }
  c.restore();
  // 가운데 딱지
  c.beginPath();
  c.arc(0, 0, r * 0.3, 0, TAU);
  if (look.mode === 'print') {
    c.fillStyle = look.light;
    c.fill();
  }
  c.stroke();
  // 딱지 글자 줄(클로즈업은 부르는 쪽이 글자를 쓴다)
  if (!digits) {
    c.beginPath();
    c.moveTo(-r * 0.16, -r * 0.04);
    c.lineTo(r * 0.16, -r * 0.04);
    c.moveTo(-r * 0.12, r * 0.06);
    c.lineTo(r * 0.12, r * 0.06);
    c.lineWidth = lw * 0.7;
    c.stroke();
  }
  // 멈춤쇠 — 판 바깥 오른쪽 아래의 작은 갈고리
  c.beginPath();
  c.moveTo(Math.cos(STOP) * r * 0.86, Math.sin(STOP) * r * 0.86);
  c.quadraticCurveTo(Math.cos(STOP + 0.1) * r * 1.1, Math.sin(STOP + 0.1) * r * 1.1, Math.cos(STOP + 0.2) * r * 1.02, Math.sin(STOP + 0.2) * r * 1.02);
  c.lineWidth = lw * 1.6;
  c.lineCap = 'round';
  c.stroke();
  c.restore();
  if (finger === undefined) return null;
  const a = holeAngle(finger) + spin;
  return [x + Math.cos(a) * ringR, y + Math.sin(a) * ringR];
}

// ── 몸통 ─────────────────────────────────────────

function bodyPath(c: Ctx) {
  c.moveTo(-0.5, 0);
  c.lineTo(0.5, 0);
  c.bezierCurveTo(0.5, -0.12, 0.43, -0.36, 0.33, -0.43);
  c.quadraticCurveTo(0.29, -0.47, 0.21, -0.47);
  c.lineTo(-0.21, -0.47);
  c.quadraticCurveTo(-0.29, -0.47, -0.33, -0.43);
  c.bezierCurveTo(-0.43, -0.36, -0.5, -0.12, -0.5, 0);
  c.closePath();
}

export interface PhonePoints {
  /** 수화기 걸이 가운데(수화기를 올려 둘 자리) */
  cradle: Pt;
  /** 전화선이 몸통에서 나오는 자리(왼쪽 옆 아래) */
  jack: Pt;
  /** 다이얼 가운데·반지름 */
  dial: Pt;
  dialR: number;
}

export function phonePoints(x: number, y: number, s: number): PhonePoints {
  return {
    cradle: [x, y - s * 0.6],
    jack: [x - s * 0.47, y - s * 0.08],
    dial: [x, y - s * 0.22],
    dialR: s * 0.17,
  };
}

/**
 * 다이얼 전화기 — (x, y) 바닥 가운데, s 바닥 폭(px). onHook이면 수화기를 걸이에 올려 그린다.
 * spin: 다이얼 돌아간 각.
 */
export function rotaryPhone(c: Ctx, x: number, y: number, s: number, look: PhoneLook, o: { spin?: number; onHook?: boolean } = {}): PhonePoints {
  const pts = phonePoints(x, y, s);
  const lw = look.lw ?? Math.max(1.6, s * 0.012);
  c.save();
  c.translate(x, y);
  c.scale(s, s);
  c.lineJoin = 'round';
  c.lineCap = 'round';
  c.lineWidth = lw / s;
  c.strokeStyle = look.ink;
  // 받침
  c.beginPath();
  c.roundRect(-0.53, -0.035, 1.06, 0.05, 0.02);
  if (look.mode === 'print') {
    c.fillStyle = look.ink;
    c.fill();
  } else c.stroke();
  // 몸통
  c.beginPath();
  bodyPath(c);
  if (look.mode === 'print') {
    c.fillStyle = look.body;
    c.fill();
    c.save();
    c.clip();
    hatch(
      c,
      () => {
        // 오른쪽 옆면 그늘
        c.moveTo(0.3, 0.01);
        c.lineTo(0.52, 0.01);
        c.lineTo(0.4, -0.48);
        c.lineTo(0.25, -0.48);
        c.closePath();
      },
      [0.2, -0.48, 0.34, 0.5],
      look.ink,
      0.028,
      0.3,
      -0.9,
    );
    c.restore();
    c.beginPath();
    bodyPath(c);
  }
  c.stroke();
  // 앞판 윤곽(다이얼 둘레의 낮은 단)
  c.save();
  c.beginPath();
  c.moveTo(-0.38, -0.04);
  c.bezierCurveTo(-0.38, -0.2, -0.33, -0.36, -0.24, -0.4);
  c.lineTo(0.24, -0.4);
  c.bezierCurveTo(0.33, -0.36, 0.38, -0.2, 0.38, -0.04);
  c.globalAlpha *= 0.55;
  c.stroke();
  c.restore();
  // 수화기 걸이 두 개
  for (const sx of [-0.25, 0.25]) {
    c.beginPath();
    c.moveTo(sx - 0.05, -0.47);
    c.quadraticCurveTo(sx, -0.56, sx + 0.05, -0.47);
    if (look.mode === 'print') {
      c.fillStyle = look.body;
      c.fill();
    }
    c.stroke();
  }
  c.restore();
  dial(c, pts.dial[0], pts.dial[1], pts.dialR, o.spin ?? 0, look);
  if (o.onHook) handset(c, pts.cradle[0], pts.cradle[1] + s * 0.03, s * 0.72, 0, look);
  return pts;
}
