// 만개화 — 후렴2 뒷부분(장면 17~19). 봄 낮 연분홍 하늘, 드럼과 함께 처음 크게 핀다.
//   17 족자 — 위에서 족자가 펼쳐지며 그 안에 원본 아야(지금 화면). 「되려 하네」의 「하」(137.8)에 족자 밖으로 꽃잎이 화면 가득 쏟아짐
//   18 바로 위에서 — 아야(색)가 돌면 두 손의 흰 천이 원을 그리고, 천 끝이 지나간 자리에 꽃이 고리처럼 핌
//   19 「香」 — 한 글자가 먹으로 번져 화면을 채워 잘리고, 획 사이로 꽃잎이 쏟아져 차오름
import { TAU, clamp, easeOutCubic, hash, lerp } from '../../engine';
import { InkBleed } from '../../ink';
import { PINK_PLUM, WHITE_PLUM, flower } from '../../branch';
import { depthPetals, drawBlurred, petalBurst, petalStack } from '../../depth';
import { BAR } from './timeline';
import { COL, type Ctx, H, type Sheets, type SheetFonts, W } from './sheets';
import { AYA_DAY } from '../chidori/figure';
import { cloth, clothPoint } from './figure';

type Pt = [number, number];
const PETAL = '#f7cbd8';

export function createBloom2(sheets: Sheets, fonts: SheetFonts) {
  const K = () => sheets.keys();
  const beatPos = (t: number) => (t - K().bar0) / (BAR / 4);

  // ── 17 족자 ───────────────────────────────────────
  const SW = 430;
  const SH = 556;
  /** 족자: 위 막대에서 아래 막대가 내려오며 펼쳐짐. 안쪽 그림 자리에 원본 영상 */
  function scroll(c: Ctx, t: number, video: HTMLVideoElement | null) {
    const t0 = K().s[17];
    const open = easeOutCubic(clamp((t - t0 - 0.15) / 1.5));
    const sway = Math.sin(t * 0.9) * 0.012;
    const top = 48;
    c.save();
    c.translate(W / 2, top);
    c.rotate(sway);
    const len = 26 + (SH - 26) * open;
    // 비단 표구(연한 청회색 테) + 그림 자리
    c.fillStyle = '#dcd8c6';
    c.fillRect(-SW / 2, 0, SW, len);
    c.fillStyle = '#ede7d8';
    c.fillRect(-SW / 2 + 22, 14, SW - 44, Math.max(0, len - 28));
    const iw = SW - 70;
    const ih = SH - 120;
    const ix = -iw / 2;
    const iy = 46;
    const shown = Math.max(0, Math.min(ih, len - iy - 20));
    if (shown > 0) {
      c.save();
      c.beginPath();
      c.rect(ix, iy, iw, shown);
      c.clip();
      if (!sheets.footage(c, video, ix, iy, iw, ih, 1.05)) {
        c.fillStyle = '#cbbbe0';
        c.fillRect(ix, iy, iw, ih);
        c.fillStyle = '#fff';
        c.textAlign = 'center';
        c.font = `600 18px ${fonts.ui}`;
        c.fillText('(원본 영상 — 재생하면 보입니다)', 0, iy + ih / 2);
      }
      c.restore();
      c.strokeStyle = 'rgba(60,40,30,0.35)';
      c.lineWidth = 1.5;
      c.strokeRect(ix, iy, iw, shown);
    }
    // 위·아래 막대(먹빛 나무, 양끝 꼭지)
    const rod = (y: number, w: number) => {
      c.fillStyle = '#2b2321';
      c.fillRect(-w / 2, y - 7, w, 14);
      c.fillStyle = '#6b4b3a';
      for (const s of [-1, 1]) {
        c.beginPath();
        c.ellipse((s * w) / 2 + s * 6, y, 9, 10, 0, 0, TAU);
        c.fill();
      }
    };
    rod(0, SW + 16);
    rod(len, SW + 24);
    // 걸개 끈
    c.strokeStyle = '#6b4b3a';
    c.lineWidth = 2;
    c.beginPath();
    c.moveTo(-60, 0);
    c.lineTo(0, -40);
    c.lineTo(60, 0);
    c.stroke();
    c.restore();
  }

  function sceneScroll(c: Ctx, t: number, video: HTMLVideoElement | null) {
    const k = K();
    // 바탕(하늘·먼 숲·자라는 가지)은 scene.ts가 sheets.chorus2로 먼저 그린다 — 족자가 떠 보이게 옅은 안개 한 겹
    c.fillStyle = 'rgba(249,238,240,0.22)';
    c.fillRect(0, 0, W, H);
    // 천천히 다가감
    const z = 1 + 0.05 * clamp((t - k.s[17]) / 7);
    c.save();
    c.translate(W / 2, H / 2);
    c.scale(z, z);
    c.translate(-W / 2, -H / 2);
    scroll(c, t, video);
    c.restore();
    // 「되려 하네」의 「하」에 족자 밖으로 꽃잎이 쏟아짐(예전엔 그 뒤 C6 시작 138.75 — 노래가 터지는 느낌보다 늦었다, 2026-12-07 사용자)
    const age = t - k.pourScroll;
    if (age >= 0 && age < 5 && k.pourScroll > k.s[17] - 0.5 && k.pourScroll < k.s[18]) {
      for (const [sx, sd] of [[-1, 0], [1, 1], [0, 2]] as const)
        petalBurst(c, age, { seed: 300 + sd, x: W / 2 + sx * 200, y: H * 0.5 + sd * 40, count: 70, color: PETAL, heart: COL.pinkDeep, power: 980, size: 28 });
    }
    depthPetals(c, t, { seed: 22, count: 9, color: PETAL, heart: COL.pink, layer: 'near', w: W, h: H, wind: 40, fall: 30, near: 170, far: 10, focus: 0.4 });
  }

  // ── 18 바로 위에서 본 춤 ─────────────────────────
  const CX = W / 2;
  const CY = H / 2 - 10;
  /** 위에서 본 몸 배율 — 꽃 고리(반지름 250)에 비해 사람이 읽히는 크기 */
  const BODY = 1.6;
  // 팔은 치마(반지름 74)보다 길게 — 위에서 보면 두 팔이 치마 밖으로 뻗어 천을 쥔다
  const ARM = 122 * BODY;
  /**
   * 도는 각도 — 일정한 빠르기로 한 마디에 한 바퀴 남짓. 박마다 빨라졌다 느려지던 것은 툭툭 끊겨 보여 뺐다(2026-12-07 사용자).
   * 박 대신 마디 단위로 팔이 숨 쉬듯 올라갔다 내려옴(위에서 보면 손이 몸 쪽으로 조금 들어왔다 나감) — hand의 반지름.
   */
  function spin(t: number) {
    return (beatPos(t) / 4) * TAU * 1.1;
  }
  const handR = (side: number, tt: number) => ARM * (1 - 0.05 * (0.5 - 0.5 * Math.cos((TAU * beatPos(tt)) / 4 + side * 0.6)));
  const hand = (side: 0 | 1) => (tt: number): Pt => {
    const a = spin(tt) + side * Math.PI;
    const r = handR(side, tt);
    return [CX + Math.cos(a) * r, CY + Math.sin(a) * r];
  };
  const CLOTH = { span: 0.9, width: 30, drift: [0, 0] as Pt, edge: 'rgba(120,70,90,0.35)', color: '#fffdf8' };
  /** 천 끝이 닿는 꽃 고리 자리 — 손이 지나온 원호를 원심력으로 바깥 반지름까지 밀어 냄 */
  function clothTip(side: 0 | 1, tt: number): Pt {
    const p = clothPoint(hand(side), tt, 1, CLOTH);
    const dx = p[0] - CX;
    const dy = p[1] - CY;
    const d = Math.hypot(dx, dy) || 1;
    const R = 290;
    return [CX + (dx / d) * R, CY + (dy / d) * R * 0.92];
  }
  function sceneAbove(c: Ctx, t: number) {
    const k = K();
    const t0 = k.s[18];
    // 땅(위에서): 연분홍 한지 + 흩어진 꽃잎
    c.fillStyle = '#f6e4e6';
    c.fillRect(0, 0, W, H);
    const pf = petalStack(PETAL, COL.pink, false);
    for (let i = 0; i < 70; i++) {
      c.globalAlpha = 0.55;
      drawBlurred(c, pf, hash(i * 3.1) * W, hash(i * 7.3) * H, 16 + hash(i) * 12, 1, hash(i * 2.2) * TAU, 1, 1);
    }
    c.globalAlpha = 1;
    // 카메라: 천천히 돌며 내려옴
    const z = lerp(1.18, 1, easeOutCubic(clamp((t - t0) / 3)));
    const rot = (t - t0) * 0.05;
    c.save();
    c.translate(CX, CY);
    c.rotate(rot);
    c.scale(z, z);
    c.translate(-CX, -CY);
    // 꽃 고리 — 천 끝이 지나간 자리(0.1초 격자)에 차례로 피어 남음
    const STEP = 0.1;
    const q0 = Math.floor(t / STEP) * STEP;
    const first = Math.ceil((t0 + 0.8) / STEP) * STEP;
    for (let tq = first; tq <= q0 + 1e-6; tq += STEP) {
      const age = t - tq;
      for (const side of [0, 1] as const) {
        const p = clothTip(side, tq);
        const j = Math.round(tq * 10) * 2 + side;
        const jit = 22 * (hash(j * 1.7) - 0.5);
        const open = clamp(age / 0.8);
        flower(c, hash(j) > 0.3 ? PINK_PLUM : WHITE_PLUM, p[0] + jit, p[1] + jit * 0.6, (22 + 10 * hash(j * 3.3)) * (0.5 + 0.5 * open), open, hash(j * 5.1) * TAU, 0);
      }
    }
    // 그림자
    c.fillStyle = 'rgba(120,70,90,0.18)';
    c.beginPath();
    c.ellipse(CX + 20, CY + 24, 86 * BODY, 80 * BODY, 0, 0, TAU);
    c.fill();
    cloth(c, hand(0), t, { ...CLOTH, seed: 1 });
    cloth(c, hand(1), t, { ...CLOTH, seed: 2 });
    topDownAya(c, t);
    c.restore();
    depthPetals(c, t, { seed: 23, count: 8, color: PETAL, heart: COL.pink, layer: 'near', w: W, h: H, wind: 30, fall: 20, near: 160, far: 10, focus: 0.4 });
  }

  /** 바로 위에서 본 아야 — 치마는 도는 원(밑단 노란 프릴), 두 팔을 펼쳐 천을 쥠, 정수리(연보라)·바보털(노랑)·등나무 장식 */
  function topDownAya(c: Ctx, t: number) {
    const a = spin(t);
    const pal = AYA_DAY;
    const flare = 1 + 0.08 * Math.sin(t * 3);
    c.save();
    c.translate(CX, CY);
    c.scale(BODY, BODY);
    const arm = ARM / BODY;
    // 치마 — 돌며 펼쳐진 물결 원
    const ruffle = (r: number, n: number, amp: number) => {
      c.beginPath();
      for (let i = 0; i <= 64; i++) {
        const u = (i / 64) * TAU;
        const rr = r * flare + amp * Math.sin(u * n + a * 2);
        const x = Math.cos(u + a * 0.5) * rr;
        const y = Math.sin(u + a * 0.5) * rr;
        if (i) c.lineTo(x, y);
        else c.moveTo(x, y);
      }
      c.closePath();
    };
    c.fillStyle = pal.accent;
    ruffle(74, 14, 4);
    c.fill();
    c.fillStyle = pal.dress;
    ruffle(66, 10, 5);
    c.fill();
    c.strokeStyle = 'rgba(200,170,90,0.55)';
    c.lineWidth = 2;
    ruffle(52, 10, 3);
    c.stroke();
    // 팔 — 어깨에서 손으로 가늘어지게(흰 소매 + 손). 치마 위에 그려 위에서도 팔이 보이게
    for (const s of [0, 1]) {
      const ang = a + s * Math.PI;
      const sx = Math.cos(ang) * 22;
      const sy = Math.sin(ang) * 22;
      const ar = (handR(s, t) / ARM) * arm;
      const hx = Math.cos(ang) * (ar - 4);
      const hy = Math.sin(ang) * (ar - 4);
      const nx = -Math.sin(ang);
      const ny = Math.cos(ang);
      c.fillStyle = pal.dress;
      c.beginPath();
      c.moveTo(sx + nx * 10, sy + ny * 10);
      c.lineTo(hx + nx * 8, hy + ny * 8);
      c.lineTo(hx - nx * 8, hy - ny * 8);
      c.lineTo(sx - nx * 10, sy - ny * 10);
      c.closePath();
      c.fill();
      // 흰 치마 위의 흰 소매가 묻히지 않게 옅은 윤곽 + 금색 소맷부리
      c.strokeStyle = 'rgba(110,70,95,0.45)';
      c.lineWidth = 1.2;
      c.stroke();
      c.fillStyle = pal.accent;
      c.beginPath();
      c.moveTo(hx + nx * 8, hy + ny * 8);
      c.lineTo(hx - nx * 8, hy - ny * 8);
      c.lineTo(hx - nx * 8 - Math.cos(ang) * 7, hy - ny * 8 - Math.sin(ang) * 7);
      c.lineTo(hx + nx * 8 - Math.cos(ang) * 7, hy + ny * 8 - Math.sin(ang) * 7);
      c.closePath();
      c.fill();
      c.fillStyle = pal.skin;
      c.beginPath();
      c.ellipse(Math.cos(ang) * ar, Math.sin(ang) * ar, 7, 6, ang, 0, TAU);
      c.fill();
    }
    // 어깨·깃(노란 세일러 깃이 위에서 보임)
    c.fillStyle = pal.accent;
    c.beginPath();
    c.ellipse(0, 0, 30, 24, a, 0, TAU);
    c.fill();
    // 머리 — 정수리 연보라, 도는 쪽 반대로 머리카락이 원심력으로 퍼짐
    c.fillStyle = pal.hair;
    for (let i = 0; i < 7; i++) {
      const u = a + Math.PI + (i - 3) * 0.32;
      const len = 46 + 8 * Math.sin(t * 2 + i);
      c.beginPath();
      c.moveTo(Math.cos(u - 0.2) * 14, Math.sin(u - 0.2) * 14);
      c.quadraticCurveTo(Math.cos(u - 0.45) * len * 0.7, Math.sin(u - 0.45) * len * 0.7, Math.cos(u - 0.6) * len, Math.sin(u - 0.6) * len);
      c.quadraticCurveTo(Math.cos(u - 0.2) * len * 0.6, Math.sin(u - 0.2) * len * 0.6, Math.cos(u + 0.2) * 14, Math.sin(u + 0.2) * 14);
      c.fill();
    }
    c.beginPath();
    c.arc(0, 0, 24, 0, TAU);
    c.fill();
    c.strokeStyle = pal.hairTip;
    c.lineWidth = 1.2;
    c.globalAlpha = 0.5;
    for (let i = 0; i < 6; i++) {
      const u = (i / 6) * TAU + a * 0.3;
      c.beginPath();
      c.moveTo(0, 0);
      c.lineTo(Math.cos(u) * 22, Math.sin(u) * 22);
      c.stroke();
    }
    c.globalAlpha = 1;
    // 등나무 장식 + 노란 바보털
    c.fillStyle = pal.flower;
    for (let i = 0; i < 5; i++) {
      const u = a + 0.9 + (i / 5) * TAU;
      c.beginPath();
      c.arc(Math.cos(a + 0.9) * 15 + Math.cos(u) * 4, Math.sin(a + 0.9) * 15 + Math.sin(u) * 4, 3.4, 0, TAU);
      c.fill();
    }
    c.strokeStyle = pal.accent;
    c.lineWidth = 3;
    c.lineCap = 'round';
    c.beginPath();
    c.moveTo(0, 0);
    c.quadraticCurveTo(Math.cos(a - 1) * 12, Math.sin(a - 1) * 12, Math.cos(a - 0.3) * 16, Math.sin(a - 0.3) * 16);
    c.stroke();
    c.restore();
  }

  // ── 19 「香」 ────────────────────────────────────
  let hyangBleed: InkBleed | null = null;
  /** 글자 먹의 위·아래 끝 가운데(번짐 칸의 비율) — 만들 때 글꼴에서 잰다 */
  let hyangMid = 0.5;
  // 크기는 그대로, 글자 먹의 위아래 가운데를 화면 가운데에 — 위와 아래가 똑같이 잘린다(2026-12-08 사용자: 위만 살짝 잘려 실수처럼 보였다)
  const HY = { x: 190, w: 900, h: 900 };
  function sceneHyang(c: Ctx, t: number) {
    const k = K();
    const t0 = k.s[19];
    sheets.springSky(c, (t - k.drums) * 30, 0.3);
    // 획 사이로 쏟아져 내리는 꽃잎 — 시간이 지날수록 많아짐
    const fill = clamp((t - t0) / Math.max(2, k.s[20] - t0));
    depthPetals(c, t, { seed: 31, count: Math.round(20 + 50 * fill), color: PETAL, heart: COL.pink, w: W, h: H, wind: 18, fall: 80, near: 70, far: 14, focus: 0.5, maxBlur: 3 });
    // 바닥에 차오르는 꽃잎 더미
    const level = H * 0.62 * easeOutCubic(fill);
    const pf = petalStack(PETAL, COL.pinkDeep, false);
    const pb = petalStack('#f2a7bd', COL.pinkDeep, true);
    for (let i = 0; i < 260; i++) {
      const y = H + 10 - hash(i * 4.7) * H * 0.62;
      if (y < H - level) continue;
      const x = hash(i * 9.1) * (W + 40) - 20;
      drawBlurred(c, hash(i) > 0.5 ? pf : pb, x, y + Math.sin(t * 1.5 + i) * 2, 26 + hash(i * 2.3) * 18, 0, hash(i * 6.6) * TAU, 1, 1);
    }
    // 「香」 — 먹이 번지며 나타남(화면보다 커서 가장자리가 잘림)
    if (!hyangBleed)
      hyangBleed = new InkBleed({ seed: 12, res: 200, aspect: 1, rough: 3, fiber: 3, fiberDensity: 20 }, (g, w) => {
        g.font = `${Math.round(w * 0.98)}px ${fonts.brush}`;
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.fillText('香', w / 2, w * 0.55);
        const m = g.measureText('香');
        if (m.actualBoundingBoxAscent + m.actualBoundingBoxDescent > 0)
          hyangMid = (w * 0.55 + (m.actualBoundingBoxDescent - m.actualBoundingBoxAscent) / 2) / w;
      });
    const hyY = H / 2 - hyangMid * HY.h;
    const kk = clamp((t - t0 - 0.1) / 1.4);
    const z = 1.05 + 0.06 * clamp((t - t0) / 8);
    c.save();
    c.translate(W / 2, H / 2);
    c.scale(z, z);
    c.translate(-W / 2, -H / 2);
    hyangBleed.draw(c, HY.x, hyY, HY.w, HY.h, lerp(0, 2.4, easeOutCubic(kk)) + Math.max(0, t - t0 - 1.4) * 0.12, { color: '#1c1a1a', core: 0.9, edge: 0.1, alpha: clamp(kk * 2.5) });
    c.restore();
    depthPetals(c, t, { seed: 32, count: Math.round(4 + 10 * fill), color: PETAL, heart: COL.pink, layer: 'near', w: W, h: H, wind: 24, fall: 90, near: 150, far: 14, focus: 0.5 });
  }

  function draw(c: Ctx, t: number, index: number, video: HTMLVideoElement | null) {
    if (index === 17) sceneScroll(c, t, video);
    else if (index === 18) sceneAbove(c, t);
    else sceneHyang(c, t);
  }

  return { draw };
}
