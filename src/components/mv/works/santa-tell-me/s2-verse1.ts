// 1절(컷 8~13) — 크림 종이 + 체리 잉크 + 망점. 파티 소음 — 작은 것들이 박에 튄다(PLAN.md 색 규칙).
// 8 판이 찍히며 파티룸, 아야는 벽에 기대 팔짱(태연한 척) → 9 그 사람이 방을 가로지르고 고개가 따라감 → 10 라디오에서 LET IT SNOW, 귀 막기
// → 11 천장의 겨우살이가 따라오고 피해 다님 → 12 겨우살이 줄기가 전화선으로 → 13 선이 손목에 한 번 감기고 판이 빨강으로.
import { TAU, clamp, hash, lerp } from '../../engine';
import { mixHex } from '../../paint';
import { drawPedestrian } from '../../people';
import { P, type Pose, drawAya, jointAt, nod, reachOut, toBody, walkAt, washPal } from './aya';
import { drawHand } from './hand';
import { type CordStyle, drawCord, drawWire, line, pointAt, sag, through } from './cord';
import { COL, type Ctx, H, type Kit, type Pt, type SceneFn, W, easeIn, easeOut, edgeDots, paper, printText, shake, span01, zoomAt } from './kit';
import { bulb, mistletoe, radio, xmasTree } from './props';

const INK = COL.cherry;
const DEEP = COL.cherryDeep;
const PAPER = COL.cream;
/** 1절의 아야 — 옷 색은 그대로, 윤곽은 짙은 체리 */
const AYA_V1 = washPal(PAPER, 0, DEEP);
/** 크림 종이 위 체리 전화선 */
const cordInk = (o: Partial<CordStyle> = {}): CordStyle => ({ color: INK, shade: DEEP, shine: '#f08a90', ink: DEEP, width: 4, radius: 9, pitch: 12, tilt: 0.45, ...o });

/** 박 위치의 '톡' — 박 직후 1 → 감쇠 */
const tick = (nb: number, decay = 7) => Math.exp(-(nb - Math.floor(nb)) * decay);

/** 벽지 줄무늬 + 걸레받이·바닥(망점) — scroll은 가로 이동(px) */
function wall(c: Ctx, scroll = 0, floorY = 600) {
  paper(c, PAPER, DEEP, 0.07);
  c.save();
  c.strokeStyle = INK;
  c.globalAlpha = 0.08;
  c.lineWidth = 12;
  c.beginPath();
  const off = ((-scroll % 56) + 56) % 56;
  for (let x = off - 56; x < W + 56; x += 56) {
    c.moveTo(x, 0);
    c.lineTo(x, floorY - 70);
  }
  c.stroke();
  c.globalAlpha = 1;
  c.lineWidth = 3;
  c.beginPath();
  c.moveTo(0, floorY - 70);
  c.lineTo(W, floorY - 70);
  c.moveTo(0, floorY);
  c.lineTo(W, floorY);
  c.stroke();
  c.fillStyle = INK;
  c.globalAlpha = 0.13;
  c.fillRect(0, floorY, W, H - floorY);
  c.globalAlpha = 0.35;
  c.lineWidth = 2;
  c.beginPath();
  const poff = ((-scroll * 1.15 % 150) + 150) % 150;
  for (let x = poff - 150; x < W + 150; x += 150) {
    c.moveTo(x, floorY);
    c.lineTo(x - 60, H);
  }
  c.stroke();
  c.restore();
  edgeDots(c, 'v1', INK, 12, 0.42);
}

/** 위쪽 가랜드(7번 컷에서 이어진 전구 줄) — 박마다 번갈아 켜진다 */
function garland(c: Ctx, nb: number, scroll = 0) {
  const G = line(sag([-60 - scroll * 0.3, 52], [W + 60 - scroll * 0.3, 52], 74, 50));
  drawWire(c, G, INK, 2.6);
  const n = 14;
  const on = Math.floor(nb) % 2;
  for (let i = 0; i < n; i++) {
    const u = (i + 0.5) / n;
    const p0 = pointAt(G, u * G.total);
    const p1 = pointAt(G, u * G.total + 4);
    const rot = Math.atan2(p1[1] - p0[1], p1[0] - p0[0]);
    const lit = (i % 2 === on ? 1 : 0.15) * (0.75 + 0.25 * tick(nb, 5));
    bulb(c, p0[0], p0[1], 10, rot + 0.06 * Math.sin(nb * Math.PI + i), i % 3 === 0 ? COL.gold : INK, DEEP, lit, 2);
  }
}

/**
 * 뒤쪽 손님들 — 판화의 둘째 잉크처럼 옅은 체리 한 색으로 평평하게. 사람마다 종이색 테를 둘러 겹쳐도 한 덩어리가 되지 않게.
 * 머리 모양·모자가 저마다 다르고(올림머리·단발·긴 머리·산타 모자·고깔모자), 몇은 잔을 든 손을 들고 있다. 박마다 고개를 까딱.
 * 예전엔 옅은 동그라미 윤곽이라 유령처럼 보였다. strength: 바탕에 섞는 정도(0~1, 클수록 진함)
 */
function guests(c: Ctx, nb: number, xs: number[], base: number, h: number, strength = 0.55) {
  const ink = mixHex(PAPER, INK, 0.12 + 0.22 * strength);
  c.save();
  c.lineCap = 'round';
  c.lineJoin = 'round';
  xs.forEach((x, i) => {
    const bob = 6 * tick(nb + i * 0.37, 6);
    const hh = h * (0.9 + 0.2 * hash(i * 7));
    const y = base - bob;
    const tilt = 0.08 * Math.sin(nb * Math.PI + i);
    const kind = ((i * 3 + 1) % 5 + 5) % 5;
    const side = i % 4 === 0 ? 1 : -1;
    const cup = i % 2 === 0;
    const r = hh * 0.13;
    const body = () => {
      c.moveTo(-hh * 0.31, 0);
      c.bezierCurveTo(-hh * 0.31, -hh * 0.4, -hh * 0.2, -hh * 0.54, -hh * 0.06, -hh * 0.56);
      c.lineTo(hh * 0.06, -hh * 0.56);
      c.bezierCurveTo(hh * 0.2, -hh * 0.54, hh * 0.31, -hh * 0.4, hh * 0.31, 0);
      c.closePath();
      c.rect(-hh * 0.045, -hh * 0.66, hh * 0.09, hh * 0.12);
    };
    const arm = () => {
      c.moveTo(side * hh * 0.24, -hh * 0.42);
      c.lineTo(side * hh * 0.3, -hh * 0.2);
      c.lineTo(side * hh * 0.17, -hh * 0.36);
    };
    const glass = () => {
      c.save();
      c.translate(side * hh * 0.16, -hh * 0.4);
      c.rotate(side * 0.12 * tick(nb + i * 0.37, 4));
      c.moveTo(-hh * 0.045, -hh * 0.1);
      c.lineTo(hh * 0.045, -hh * 0.1);
      c.lineTo(hh * 0.012, -hh * 0.03);
      c.lineTo(hh * 0.012, hh * 0.02);
      c.lineTo(hh * 0.035, hh * 0.03);
      c.lineTo(-hh * 0.035, hh * 0.03);
      c.lineTo(-hh * 0.012, hh * 0.02);
      c.lineTo(-hh * 0.012, -hh * 0.03);
      c.closePath();
      c.restore();
    };
    const head = () => {
      c.save();
      c.translate(0, -hh * 0.76);
      c.rotate(tilt);
      c.moveTo(r, 0);
      c.arc(0, 0, r, 0, TAU);
      if (kind === 0) {
        // 올림머리
        c.moveTo(r * 0.55, -r * 1.2);
        c.arc(0, -r * 1.2, r * 0.55, 0, TAU);
      } else if (kind === 1) {
        // 단발
        c.roundRect(-r * 1.18, -r * 1.12, r * 2.36, r * 2.15, [r * 1.1, r * 1.1, r * 0.3, r * 0.3]);
      } else if (kind === 2) {
        // 긴 머리
        c.roundRect(-r * 1.2, -r * 1.1, r * 2.4, r * 3.4, [r * 1.15, r * 1.15, r * 0.4, r * 0.4]);
      } else if (kind === 3) {
        // 산타 모자 — 끝이 한쪽으로 늘어지고 방울
        c.moveTo(-r * 1.15, -r * 0.55);
        c.quadraticCurveTo(-r * 0.2, -r * 2.6, r * 1.5, -r * 1.6);
        c.lineTo(r * 1.15, -r * 0.55);
        c.closePath();
        c.moveTo(r * 1.82, -r * 1.55);
        c.arc(r * 1.5, -r * 1.55, r * 0.32, 0, TAU);
      } else {
        // 고깔모자
        c.moveTo(-r * 0.7, -r * 0.7);
        c.lineTo(r * 0.15, -r * 2.5);
        c.lineTo(r * 0.85, -r * 0.6);
        c.closePath();
      }
      c.restore();
    };
    c.save();
    c.translate(x, y);
    c.rotate(tilt * 0.3);
    // 종이색 테 → 한 색 채움
    for (const halo of [true, false]) {
      c.fillStyle = ink;
      c.strokeStyle = halo ? PAPER : ink;
      c.lineWidth = 6;
      for (const part of cup ? [body, glass, head] : [body, head]) {
        c.beginPath();
        part();
        if (halo) c.stroke();
        else c.fill();
      }
      if (cup) {
        c.lineWidth = hh * 0.075 + (halo ? 6 : 0);
        c.beginPath();
        arm();
        c.stroke();
      }
    }
    c.restore();
  });
  c.restore();
}

/** 색종이 — 천천히 떨어지며 박마다 살짝 튄다 */
function confetti(c: Ctx, t: number, nb: number, n = 34) {
  c.save();
  for (let i = 0; i < n; i++) {
    const x = hash(i * 13 + 5) * W + Math.sin(t * 0.7 + i) * 18;
    const y = ((hash(i * 29 + 3) * (H + 60) + t * (26 + 20 * hash(i))) % (H + 60)) - 30 - 7 * tick(nb + hash(i * 3) * 0.3, 8);
    const r = t * (1 + hash(i * 5) * 2) + i;
    c.save();
    c.translate(x, y);
    c.rotate(r);
    c.fillStyle = i % 3 ? INK : DEEP;
    c.globalAlpha = 0.75;
    if (i % 2) c.fillRect(-5, -2.5, 10, 5);
    else {
      c.beginPath();
      c.arc(0, 0, 3.4, 0, TAU);
      c.fill();
    }
    c.restore();
  }
  c.restore();
}

export function scenesVerse1(K: Kit): Record<string, SceneFn> {
  const nb = (t: number) => K.beat().pos(t);

  // ── 8 판이 찍힌다 — 파티룸, 벽에 기대 팔짱 낀 아야(태연한 척) ───────
  const COOL = P({ lean: -0.04, face: 0.18, head: -0.1, la: [-0.42, 1.8], ra: [0.42, -1.8], ll: [-0.07, -0.05], rl: [-0.04, -0.18] });
  const s8: SceneFn = (c, f) => {
    const t = f.t;
    const b = nb(t);
    const stamp = clamp(f.age / 0.18);
    c.save();
    const sc = lerp(1.25, 1, easeOut(stamp));
    c.translate(W / 2, H / 2);
    c.scale(sc, sc);
    c.rotate((1 - stamp) * -0.04);
    c.translate(-W / 2, -H / 2);
    const hit = f.age - 0.18;
    if (hit > 0 && hit < 0.3) shake(c, 7 * (1 - hit / 0.3), t);
    zoomAt(c, 1 + 0.014 * f.age, 420, 380, () => {
      wall(c);
      garland(c, b);
      guests(c, b, [700, 790, 880, 960], 600, 230, 0.18);
      xmasTree(c, 1110, 600, 400, INK, PAPER, INK, 2.8, (i) => 7 * tick(b + i * 0.13, 6));
      // 「태연한 척」에서 슬쩍 옆을 본다
      const glance = span01(t, K.chunk(5, 1) - 0.2, K.chunk(5, 1) + 0.6);
      const pose: Pose = { ...COOL, face: lerp(0.18, 0.4, glance), head: lerp(-0.1, 0.06, glance) };
      drawAya(c, 420, 690, 540, nod(pose, b, 0.45), t, { pal: AYA_V1, offset: 3 });
    });
    c.restore();
    confetti(c, t, b);
  };

  // ── 9 그 사람이 방을 가로지르고, 아야 고개가 따라간다(옆으로 트래킹) ─────
  const HIM = { build: 1.12, outfit: 'coat' as const, hair: 'short' as const, prop: 'none' as const, umbrella: null };
  const s9: SceneFn = (c, f) => {
    const t = f.t;
    const b = nb(t);
    const camX = (t - f.span.start) * 46;
    // 뒤 배경(느리게)
    c.save();
    wall(c, camX * 0.5);
    garland(c, b, camX * 0.5);
    c.restore();
    c.save();
    c.translate(-camX * 0.75, 0);
    guests(c, b, [520, 640, 1180, 1290, 1420], 612, 250, 0.16);
    c.restore();
    // 그 사람 — '보이는' 순간(when I see him) 왼쪽에서 들어와 오른쪽으로 걷는다. 한 박에 한 걸음, 보폭만큼 나아가 미끄러지지 않게
    const HH = 400;
    const enter = K.chunk(6, 1) - 0.7;
    const hb = Math.max(0, nb(t) - nb(enter));
    const stride = 0.41 * HH;
    // 바닥 판자와 같은 빠르기로 밀려야 발이 미끄러지지 않는다
    const sx = -160 + stride * hb - camX * 0.575;
    if (t > enter) {
      // 판 어긋남 — 옅은 판을 비켜 한 번, 짙은 체리로 한 번(아야와 같은 인쇄 결)
      drawPedestrian(c, sx + 6, 643, HH, 1, hb * Math.PI, HIM, { body: '#efa3a3', rim: null, raining: false });
      drawPedestrian(c, sx, 640, HH, 1, hb * Math.PI, HIM, { body: DEEP, rim: null, raining: false });
    }
    // 앞의 아야(크게, 옆모습) — 고개가 그 사람을 따라간다
    const follow = clamp((sx - 180) / 760);
    const pose = P({ face: lerp(0.45, 0.98, follow), head: lerp(0.02, -0.08, follow) + 0.03 * Math.sin(t * 1.3), la: [-0.2, -0.15], ra: [0.25, 0.3] });
    drawAya(c, 250, 1230, 1020, pose, t, { pal: AYA_V1, offset: 4 });
    // 「hard to focus」 — 그 사람이 들어오기 전까지 배경이 흐릿한 망점(옅은 체리 막)
    const haze = 1 - span01(t, enter, enter + 0.6);
    if (haze > 0) {
      c.save();
      c.globalAlpha = 0.28 * haze;
      c.fillStyle = PAPER;
      c.fillRect(0, 0, W, H);
      c.restore();
    }
  };

  // ── 10 라디오에서 LET IT SNOW가 튀어나오고, 아야는 귀를 막는다 ───────────
  const WORDS: { text: string; at: number; to: Pt; size: number; rot: number }[] = [
    { text: 'LET', at: 0, to: [640, 150], size: 96, rot: -0.12 },
    { text: 'IT', at: 1, to: [790, 205], size: 84, rot: 0.1 },
    { text: 'SNOW', at: 2, to: [700, 318], size: 150, rot: -0.05 },
    { text: 'let', at: 4, to: [560, 470], size: 56, rot: 0.2 },
    { text: 'it', at: 4.5, to: [660, 520], size: 50, rot: -0.15 },
    { text: 'snow', at: 5, to: [800, 470], size: 66, rot: 0.08 },
    { text: 'LET IT', at: 6, to: [920, 120], size: 60, rot: 0.12 },
    { text: 'SNOW', at: 6.5, to: [1080, 210], size: 78, rot: -0.1 },
  ];
  const s10: SceneFn = (c, f) => {
    const t = f.t;
    const b = nb(t);
    wall(c, 0, 640);
    garland(c, b);
    const pump = tick(b, 8);
    const R = radio(c, 330, 640, 400, INK, DEEP, PAPER, pump);
    // 「but I won't get in the mood」부터 글자가 떨어진다
    const dropT = K.chunk(7, 1);
    const fall = Math.max(0, t - dropT);
    WORDS.forEach((w, i) => {
      const born = f.span.start + w.at * K.beat().period;
      const k = (t - born) / 0.3;
      if (k <= 0) return;
      const fly = easeOut(Math.min(1, k));
      const from = R.mouth;
      const x = lerp(from[0], w.to[0], fly);
      const y = lerp(from[1], w.to[1], fly) - Math.sin(Math.min(1, k) * Math.PI) * 60 + 4 * tick(b + i * 0.2, 6) + 900 * fall * fall * (0.6 + 0.4 * hash(i));
      const pop = k < 1 ? 0.3 + 0.85 * k : 1 + 0.12 * Math.exp(-(k - 1) * 5);
      c.save();
      c.translate(x, y);
      c.rotate(w.rot + fall * (hash(i * 3) - 0.5) * 3);
      c.scale(pop, pop);
      printText(c, w.text, 0, 0, K.fonts.display, w.size, INK, DEEP, 0.05);
      c.restore();
    });
    // 스피커에서 튀는 눈송이(둥근 점)
    c.save();
    c.fillStyle = INK;
    for (let i = 0; i < 16; i++) {
      const born = f.span.start + i * 0.26;
      const k = (t - born) / 1.2;
      if (k <= 0 || k >= 1) continue;
      const a = -0.9 + hash(i * 7) * 1.6;
      const d = 80 + 260 * k;
      c.globalAlpha = 1 - k;
      c.beginPath();
      c.arc(R.mouth[0] + Math.cos(a) * d * 0.9, R.mouth[1] + Math.sin(a) * d * 0.6 - 60 * k, 4 + 3 * hash(i), 0, TAU);
      c.fill();
    }
    c.restore();
    // 아야 — 두 손으로 귀를 막고 박마다 고개를 젓는다(싫어)
    const AX = 1000;
    const AG = 700;
    const AH = 520;
    const shakeHead = 0.12 * Math.sin(b * Math.PI);
    let pose = P({ face: 0.1, head: shakeHead, lean: 0.02 * Math.sin(b * Math.PI) });
    const head = jointAt(AX, AG, AH, pose, 'head');
    const sk = 1 - 0.55 * 0.1;
    pose = reachOut(pose, 'l', toBody(AX, AG, AH, [head[0] - 0.072 * sk * AH, head[1] + 0.03 * AH]));
    pose = reachOut(pose, 'r', toBody(AX, AG, AH, [head[0] + 0.072 * sk * AH, head[1] + 0.03 * AH]));
    drawAya(c, AX, AG, AH, nod(pose, b, 0.6), t, { pal: AYA_V1, offset: 3 });
  };

  // ── 11 천장의 겨우살이가 따라오고, 아야가 피해 다닌다(옆모습 걸음) ─────
  const AH11 = 420;
  const STEP = 0.41 * AH11;
  /** 아야의 바닥 위치와 방향(박 기준) — 오른쪽으로 네 걸음, 멈춰 위를 보고, 돌아서 빠르게 왼쪽으로 */
  const ayaPath = (b: number): { x: number; dir: 1 | -1; walk: number | null } => {
    if (b < 4) return { x: 200 + STEP * b, dir: 1, walk: b };
    if (b < 5.3) return { x: 200 + STEP * 4, dir: 1, walk: null };
    const bb = b - 5.3;
    return { x: 200 + STEP * 4 - STEP * 1.35 * bb, dir: -1, walk: bb * 1.35 };
  };
  const s11: SceneFn = (c, f) => {
    const t = f.t;
    const b = nb(t) - nb(f.span.start);
    const A = ayaPath(b);
    // 겨우살이 — 천장 레일을 따라 늦게 따라온다(멈추면 머리 위에서 흔들림)
    const lagX = (bb: number) => ayaPath(Math.max(0, bb)).x + (bb < 0 ? bb * STEP : 0);
    const mx = lagX(b - 0.5);
    const swing = (A.x - mx) * 0.0028 + 0.08 * Math.sin(t * 5.2) * Math.exp(-Math.max(0, b - 4) * 0.8) * (b > 4 ? 1 : 0);
    const camX = lerp(lagX(b - 0.15), A.x, 0.5) - 560;
    wall(c, camX, 640);
    c.save();
    c.translate(-camX, 0);
    // 천장 레일·액자
    c.save();
    c.strokeStyle = INK;
    c.lineWidth = 4;
    c.beginPath();
    c.moveTo(camX - 40, 60);
    c.lineTo(camX + W + 40, 60);
    c.stroke();
    c.lineWidth = 3;
    for (let i = -2; i < 8; i++) {
      const fx = 120 + i * 330;
      if (fx < camX - 300 || fx > camX + W + 100) continue;
      c.strokeRect(fx, 220, 130, 96);
      c.globalAlpha = 0.18;
      c.fillStyle = INK;
      c.fillRect(fx + 12, 232, 106, 72);
      c.globalAlpha = 1;
    }
    c.restore();
    // 겨우살이 줄과 송이
    const top: Pt = [mx, 60];
    const len = 62;
    const tip: Pt = [mx + Math.sin(swing) * len, 60 + Math.cos(swing) * len];
    c.save();
    c.strokeStyle = INK;
    c.lineWidth = 2.4;
    c.beginPath();
    c.moveTo(top[0], top[1]);
    c.lineTo(tip[0], tip[1]);
    c.stroke();
    c.fillStyle = INK;
    c.fillRect(top[0] - 14, 54, 28, 12);
    c.restore();
    mistletoe(c, tip[0], tip[1], 104, -swing, INK, PAPER, DEEP, 2.4);
    // 아야
    let pose: Pose;
    if (A.walk !== null) pose = walkAt(A.walk);
    else {
      const look = span01(b, 4.2, 4.6);
      pose = P({ face: 0.9, head: -0.38 * look, lean: -0.05 * look, la: [-0.35 * look, -0.2], ra: [0.5 * look, 0.9 * look] });
    }
    drawAya(c, A.x, 700, AH11, pose, t, { pal: AYA_V1, offset: 3, flip: A.dir < 0 });
    // 알아챈 순간 「!」
    const alarm = span01(b, 4.4, 4.55) * (1 - span01(b, 5.4, 5.7));
    if (alarm > 0) {
      const hp = jointAt(A.x, 700, AH11, P({ face: 0.9 }), 'head');
      printText(c, '!', hp[0] + 70, hp[1] - 90 - 10 * tick(nb(t), 6), K.fonts.display, 84 * (0.6 + 0.4 * alarm), INK, DEEP);
    }
    c.restore();
  };

  // ── 12 겨우살이 줄기가 전화선으로 이어진다(클로즈업) ─────────────────
  const s12: SceneFn = (c, f) => {
    const t = f.t;
    const b = nb(t);
    paper(c, PAPER, DEEP, 0.07);
    edgeDots(c, 'v1', INK, 12, 0.42);
    const sway = 0.05 * Math.sin(t * 1.8);
    const S: Pt = [460, 40];
    const size = 330;
    c.save();
    c.strokeStyle = INK;
    c.lineWidth = 3;
    c.beginPath();
    c.moveTo(S[0], -20);
    c.lineTo(S[0], S[1]);
    c.stroke();
    c.restore();
    zoomAt(c, 1 + 0.03 * f.age, 640, 360, () => {
      mistletoe(c, S[0], S[1], size, sway, INK, PAPER, DEEP, 3.2);
      // 줄기 끝에서 이어지는 선 — 처음엔 곧은 줄기, 멀어질수록 감긴다
      const base: Pt = [S[0] - Math.sin(sway) * size * 0.62, S[1] + Math.cos(sway) * size * 0.62];
      const L = line(through([base, [base[0] + 10, 400], [base[0] + 90, 540], [base[0] + 330, 640], [base[0] + 600, 690], [base[0] + 900, 820]], 16));
      const p = clamp((nb(t) - nb(f.span.start) + 0.2) / (nb(f.span.end) - nb(f.span.start) - 0.2));
      drawCord(c, L, cordInk({ radius: (s) => 9 * clamp((s - 30) / 160), spin: -t * 0.7 }), 0, p * L.total);
    });
    confetti(c, t, b, 12);
  };

  // ── 13 선이 아야 손목에 한 번 감긴다(손 클로즈업) → 판이 빨강으로 ─────────
  const WR: Pt = [520, 430];
  const HS = 300;
  /** 손목을 한 바퀴 감는 길 — 접근·앞쪽(위→아래)·뒤쪽(아래→위)·빠져나감. 구간 경계 거리를 함께 돌려준다 */
  const wrapPath = () => {
    const approach = through([[1180, -60], [960, 110], [760, 250], [600, 318], [WR[0] + 16, WR[1] - 82]], 14);
    const front = through([[WR[0] + 16, WR[1] - 82], [WR[0] + 30, WR[1]], [WR[0] + 12, WR[1] + 84]], 12);
    const backSide = through([[WR[0] + 12, WR[1] + 84], [WR[0] - 8, WR[1]], [WR[0] + 2, WR[1] - 84]], 12);
    const exit = through([[WR[0] + 2, WR[1] - 84], [WR[0] - 40, WR[1] - 70], [WR[0] - 90, WR[1] + 10], [WR[0] - 150, WR[1] + 180], [WR[0] - 200, 800]], 14);
    const pts = [...approach, ...front.slice(1), ...backSide.slice(1), ...exit.slice(1)];
    const L = line(pts);
    const len = (a: Pt[]) => line(a).total;
    const s1 = len(approach);
    const s2 = s1 + len(front);
    const s3 = s2 + len(backSide);
    return { L, s1, s2, s3 };
  };
  const WRAP = wrapPath();
  const s13: SceneFn = (c, f) => {
    const t = f.t;
    const b = nb(t);
    const b0 = nb(f.span.start);
    // 감기는 진행 — 두 마디 남짓에 걸쳐 고르게, 그 뒤로는 천천히 늘어진 끝이 내려온다
    const p = clamp((b - b0 + 0.3) / 7.5);
    const reach = p * WRAP.L.total;
    const curl = lerp(0.12, 0.62, span01(t, K.chunk(9, 1) - 0.2, K.chunk(9, 1) + 1.2));
    const breathe = 3 * Math.sin(t * 1.6);
    // 판이 빨강으로 — 마디 24의 셋째 박에 위에서 내려와 찍힌다
    const wipeAt = K.bar(24) + K.beat().period * 2;
    const wk = clamp((t - wipeAt) / 0.22);
    const plate = (red: boolean) => {
      const ink = DEEP;
      paper(c, red ? COL.cherry : PAPER, red ? COL.cherryDeep : DEEP, 0.07);
      if (!red) edgeDots(c, 'v1', INK, 12, 0.42);
      zoomAt(c, 1.02 + 0.02 * f.age, WR[0], WR[1], () => {
        const st = red ? { color: PAPER, shade: '#e8b9b0', shine: '#ffffff', ink: COL.cherryDeep } : {};
        // 뒤쪽 반 바퀴(손목 뒤) → 손 → 나머지
        drawCord(c, WRAP.L, cordInk({ ...st, spin: -t * 0.6 }), WRAP.s2, Math.min(reach, WRAP.s3));
        drawHand(c, WR[0] - 0.08 * HS, WR[1] + breathe, HS, -0.05, {
          curl,
          ink,
          skin: red ? PAPER : undefined,
          sleeve: red ? PAPER : undefined,
          cuff: red ? '#f3c9c0' : undefined,
          lw: 3,
        });
        drawCord(c, WRAP.L, cordInk({ ...st, spin: -t * 0.6 }), 0, Math.min(reach, WRAP.s2));
        if (reach > WRAP.s3) drawCord(c, WRAP.L, cordInk({ ...st, spin: -t * 0.6 }), WRAP.s3, reach);
      });
    };
    plate(false);
    if (wk > 0) {
      const y = H * easeIn(wk);
      c.save();
      c.beginPath();
      c.rect(0, 0, W, y);
      c.clip();
      plate(true);
      c.restore();
      // 찍히는 순간 판 가장자리 그림자
      if (wk < 1) {
        c.fillStyle = COL.cherryDeep;
        c.fillRect(0, y - 6, W, 6);
      }
    }
  };

  return { '8': s8, '9': s9, '10': s10, '11': s11, '12': s12, '13': s13 };
}
