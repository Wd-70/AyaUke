// 드롭·마지막 후렴(컷 30~35) — 체리·민트·크림 판이 번갈아, 금박 한 점. 전곡에서 가장 화려하게, 눈·전구(PLAN.md 색 규칙).
// 30 원본 ③ 전화선 하트 안 활짝 웃는 진짜 아야(D5 3초) → 31 마디마다 판 색이 바뀌며 IF HE / WON'T BE … HERE, 매달린 수화기
// → 32 전구 줄이 걸린 거리를 아야가 걷는다 → 33 지붕 위에서 내려다본 거리, 눈 → 34 가장 큰 춤, 금박 별
// → 35 전구가 하나씩 꺼지며 줄이 다시 전화선으로 감기고, 판이 크림 종이로.
// 쇼츠(세로 720×1280, portrait())는 29~35를 그대로 잇는다 — 장면마다 세로 구도를 따로(위 제목·아래 자막 자리를 비운다).
import { TAU, clamp, hash, lerp } from '../../engine';
import { mixHex } from '../../paint';
import { AYA_CARD, BERET, type Pose, drawAya, walkAt, washPal } from './aya';
import { CORD, type CordStyle, drawCord, drawWire, heartPts, line, pointAt, sag } from './cord';
import { DANCE_BASE, HOOK_BIG, hookAt } from './dance';
import { COL, type Ctx, H, type Kit, type Pt, type SceneFn, type Tone, W, easeIn, easeOut, edgeDots, paper, portrait, printText, snow, span01, zoomAt } from './kit';
import { type PhoneLook, handset } from './phone';
import { bulb, glow, house } from './props';

const RED = COL.cherry;
const MINT = COL.mint;
const CREAM = COL.cream;
const INK = COL.ink;
const GOLD = COL.gold;

/** 금박 한 점 — 통통한 별에 빛나는 띠가 지나간다(가시·방사선 없음) */
function goldStar(c: Ctx, x: number, y: number, r: number, rot: number, t: number) {
  c.save();
  c.translate(x, y);
  c.rotate(rot);
  const path = () => {
    c.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = -Math.PI / 2 + (i * Math.PI) / 5;
      const rr = i % 2 ? r * 0.5 : r;
      c.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
    }
    c.closePath();
  };
  path();
  const g = c.createLinearGradient(-r, -r, r, r);
  const s = (Math.sin(t * 2.2) + 1) / 2;
  g.addColorStop(0, '#b8862f');
  g.addColorStop(clamp(s - 0.15), '#e9c46a');
  g.addColorStop(clamp(s), '#fff3c4');
  g.addColorStop(clamp(s + 0.15), '#e9c46a');
  g.addColorStop(1, '#9c6f22');
  c.fillStyle = g;
  c.lineJoin = 'round';
  c.fill();
  c.strokeStyle = '#7a5418';
  c.lineWidth = Math.max(1.5, r * 0.06);
  c.stroke();
  c.restore();
}

/** 떨어지는 색종이(위에서 아래로만 — 퍼지는 무늬는 만들지 않는다) */
function confettiRain(c: Ctx, t: number, t0: number, colors: string[], n = 60) {
  c.save();
  for (let i = 0; i < n; i++) {
    const delay = hash(i * 3) * 0.6;
    const age = t - t0 - delay;
    if (age < 0) continue;
    const x = hash(i * 7 + 1) * W + Math.sin(age * 2 + i) * 22;
    const y = -20 + age * (160 + 120 * hash(i * 11));
    if (y > H + 20) continue;
    c.save();
    c.translate(x, y);
    c.rotate(age * (2 + 3 * hash(i)) + i);
    c.fillStyle = colors[i % colors.length];
    if (i % 3) c.fillRect(-7, -3, 14, 6);
    else {
      c.beginPath();
      c.arc(0, 0, 4.5, 0, TAU);
      c.fill();
    }
    c.restore();
  }
  c.restore();
}

/** 아래 한국어 줄(장면이 영어 가사를 직접 그릴 때) */
function koLine(c: Ctx, K: Kit, text: string | undefined, color: string, tone: Tone) {
  if (!text) return;
  if (portrait()) return K.koTall(c, text, tone);
  c.save();
  c.textAlign = 'center';
  c.font = `700 20px ${K.fonts.ko}`;
  c.fillStyle = color;
  c.fillText(text, W / 2, H - 38);
  c.restore();
}

/**
 * 아주 작은 뒷모습 아야(지붕 위에서 내려다본 거리) — (x, ground) 발, h 키. 긴 라벤더 머리가 등을 덮고, 기울여 쓴 검은 베레모,
 * 머리 양옆으로 흰 원피스 치맛자락과 노란 단, 걸을 때 다리와 소매가 번갈아. 앞 컷(32)에서 걷던 아야를 위에서 본다.
 */
function ayaBack(c: Ctx, x: number, ground: number, h: number, nb: number) {
  const ph = nb * Math.PI;
  const lw = Math.max(1, h * 0.018);
  c.save();
  c.translate(x, ground - Math.abs(Math.sin(ph)) * h * 0.012);
  c.lineJoin = 'round';
  c.lineCap = 'round';
  c.strokeStyle = INK;
  c.lineWidth = lw;
  // 그림자
  c.fillStyle = 'rgba(31,42,68,0.18)';
  c.beginPath();
  c.ellipse(0, 0, h * 0.16, h * 0.035, 0, 0, TAU);
  c.fill();
  // 다리 — 번갈아 한쪽 발이 조금 들린다
  for (const side of [-1, 1]) {
    const up = Math.max(0, Math.sin(ph) * side) * h * 0.035;
    c.strokeStyle = INK;
    c.lineWidth = h * 0.056 + lw;
    c.beginPath();
    c.moveTo(side * h * 0.045, -h * 0.4);
    c.lineTo(side * h * 0.05, -up - h * 0.02);
    c.stroke();
    c.strokeStyle = AYA_CARD.skin;
    c.lineWidth = h * 0.056 - lw * 0.4;
    c.stroke();
    c.fillStyle = GOLD;
    c.beginPath();
    c.ellipse(side * h * 0.05, -up - h * 0.012, h * 0.034, h * 0.02, 0, 0, TAU);
    c.fill();
    c.lineWidth = lw * 0.8;
    c.strokeStyle = INK;
    c.stroke();
  }
  // 소매(팔) — 걸음과 반대로 흔들림
  for (const side of [-1, 1]) {
    const sw = Math.sin(ph) * side * h * 0.03;
    c.fillStyle = AYA_CARD.dress;
    c.strokeStyle = INK;
    c.lineWidth = lw;
    c.beginPath();
    c.moveTo(side * h * 0.1, -h * 0.76);
    c.lineTo(side * h * 0.17 + sw * 0.4, -h * 0.56);
    c.lineTo(side * h * 0.12 + sw, -h * 0.53);
    c.lineTo(side * h * 0.08, -h * 0.68);
    c.closePath();
    c.fill();
    c.stroke();
  }
  // 원피스(치마가 퍼진다) + 노란 단
  c.fillStyle = AYA_CARD.dress;
  c.beginPath();
  c.moveTo(-h * 0.1, -h * 0.78);
  c.lineTo(h * 0.1, -h * 0.78);
  c.lineTo(h * 0.17, -h * 0.38);
  c.lineTo(-h * 0.17, -h * 0.38);
  c.closePath();
  c.fill();
  c.stroke();
  c.fillStyle = GOLD;
  c.fillRect(-h * 0.168, -h * 0.415, h * 0.336, h * 0.03);
  // 긴 머리 — 등을 덮어 허벅지까지
  c.fillStyle = AYA_CARD.hair;
  c.beginPath();
  c.moveTo(-h * 0.075, -h * 0.9);
  c.quadraticCurveTo(-h * 0.11, -h * 0.66, -h * 0.125, -h * 0.44);
  c.quadraticCurveTo(0, -h * 0.4 + Math.sin(ph) * h * 0.006, h * 0.125, -h * 0.44);
  c.quadraticCurveTo(h * 0.11, -h * 0.66, h * 0.075, -h * 0.9);
  c.closePath();
  c.fill();
  c.stroke();
  // 머리 끝 가닥 사이
  c.globalAlpha = 0.5;
  c.beginPath();
  c.moveTo(-h * 0.03, -h * 0.6);
  c.lineTo(-h * 0.04, -h * 0.43);
  c.moveTo(h * 0.035, -h * 0.62);
  c.lineTo(h * 0.045, -h * 0.43);
  c.stroke();
  c.globalAlpha = 1;
  // 뒷머리(둥근 머리) + 기울여 쓴 베레모
  c.beginPath();
  c.arc(0, -h * 0.87, h * 0.075, 0, TAU);
  c.fill();
  c.stroke();
  c.fillStyle = BERET.color;
  c.beginPath();
  c.ellipse(h * 0.018, -h * 0.935, h * 0.1, h * 0.04, -0.22, 0, TAU);
  c.fill();
  c.stroke();
  c.restore();
}

/**
 * 내려다보는 자리 — 화면 아래를 가로지르는 가까운 지붕 마루(눈이 덮여 크림색, 아래 끝에 빨간 기와가 조금)와 왼쪽 굴뚝.
 * 자막이 눈 덮인 마루 위에 놓인다(빨간 기와 위에 남색 자막이 걸리면 안 읽혔다).
 */
function nearRoof(c: Ctx, dy = 0) {
  c.save();
  c.lineJoin = 'round';
  // 세로 판은 dy만큼 내려 그린다(기와는 판 아래 끝까지)
  c.translate(0, dy);
  const ridge = (x: number) => 600 + 8 * Math.sin(x * 0.004 + 0.6);
  // 기와(마루 아래로 조금 보인다)
  c.fillStyle = RED;
  c.fillRect(-10, 700, W + 20, Math.max(40, H - 700 - dy + 10));
  c.strokeStyle = COL.cherryDeep;
  c.lineWidth = 3;
  c.beginPath();
  for (let x = -10; x < W + 20; x += 44) {
    c.moveTo(x, 709);
    c.quadraticCurveTo(x + 22, 722, x + 44, 709);
  }
  c.stroke();
  // 굴뚝(왼쪽 끝 — 화면 밖으로 조금 잘린다)
  const cx = -14;
  const top = 446;
  c.fillStyle = '#b94a3e';
  c.strokeStyle = INK;
  c.lineWidth = 3;
  c.beginPath();
  c.rect(cx, top, 78, ridge(30) - top + 10);
  c.fill();
  c.stroke();
  c.lineWidth = 1.6;
  c.globalAlpha = 0.5;
  c.beginPath();
  for (let y = top + 18, k = 0; y < ridge(30); y += 18, k++) {
    c.moveTo(cx, y);
    c.lineTo(cx + 78, y);
    const off = k % 2 ? 20 : 44;
    c.moveTo(cx + off, y - 18);
    c.lineTo(cx + off, y);
  }
  c.stroke();
  c.globalAlpha = 1;
  c.fillStyle = CREAM;
  c.lineWidth = 3;
  c.beginPath();
  c.moveTo(cx - 8, top + 6);
  c.quadraticCurveTo(cx + 39, top - 22, cx + 86, top + 6);
  c.quadraticCurveTo(cx + 62, top + 14, cx + 42, top + 8);
  c.quadraticCurveTo(cx + 16, top + 16, cx - 8, top + 6);
  c.fill();
  c.stroke();
  // 눈 덮인 마루 — 위는 둥글게 쌓이고 아래 끝은 처마에서 물결
  c.beginPath();
  c.moveTo(-10, ridge(-10));
  for (let x = -10; x <= W + 10; x += 16) c.lineTo(x, ridge(x) - 3 * Math.sin(x * 0.05));
  c.lineTo(W + 10, 700);
  for (let x = W + 10; x >= -10; x -= 22) c.lineTo(x, 700 + 4 * Math.sin(x * 0.13));
  c.closePath();
  c.fillStyle = CREAM;
  c.fill();
  c.strokeStyle = INK;
  c.lineWidth = 3;
  c.stroke();
  // 눈 위 결(옅은 선 두 줄)
  c.globalAlpha = 0.25;
  c.lineWidth = 2;
  c.beginPath();
  c.moveTo(60, 612);
  c.quadraticCurveTo(300, 606, 520, 614);
  c.moveTo(820, 616);
  c.quadraticCurveTo(1020, 610, 1240, 620);
  c.stroke();
  c.restore();
}

export function scenesDrop(K: Kit): Record<string, SceneFn> {
  const nb = (t: number) => K.beat().pos(t);
  const pulse = (t: number, d = 7) => K.beat().pulse(t, d);

  // ── 30 드롭 — 전화선 하트 안, 활짝 웃는 진짜 아야 ─────────────────────
  const s30: SceneFn = (c, f) => {
    const t = f.t;
    paper(c, RED, COL.cherryDeep, 0.08);
    edgeDots(c, 'c1', COL.cherryDeep, 13, 0.5);
    const tall = portrait();
    const size = (tall ? 285 : 250) + 22 * easeOut(clamp(f.age / 0.3)) + 4 * f.age;
    const beat = 1 + 0.035 * pulse(t, 6);
    const C: Pt = tall ? [W / 2, 500] : [640, 330];
    const s = size * beat;
    const hp = heartPts(C[0], C[1], s, 220);
    // 하트 안 — 원본(얼굴이 하트 가운데)
    c.save();
    c.beginPath();
    hp.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
    c.closePath();
    c.clip();
    c.fillStyle = CREAM;
    c.fillRect(C[0] - s * 1.1, C[1] - s * 1.1, s * 2.2, s * 2.2);
    K.footage(c, f.video, C[0] - s * 1.05, C[1] - s * 1.0, s * 2.1, s * 2.0, 1.05);
    c.restore();
    drawCord(c, line(hp), { ...CORD.cream, ink: COL.cherryDeep, width: 5, radius: 9, pitch: 12, tilt: 0.45, spin: -t * 1.2 });
    snow(c, t, { n: 70, color: CREAM, speed: 60, size: 2.6, seed: 81 });
    confettiRain(c, t, K.bar(61), [CREAM, GOLD, MINT]);
  };

  // ── 31 부르는 낱말이 그 순간에 찍힌다 — 판 색은 구절이 바뀔 때 한 번씩(한 마디에 한 번 넘지 않게) ─────────────
  // 민트 「IF HE / WON'T BE,」 → 크림 「IF HE / WON'T BE / HERE」 → 체리: 길게 끄는 「HERE」와 아무도 받지 않는 수화기.
  // 낱말 하나가 가사 덩어리 하나(27줄 덩어리 0~4)라 편집기에서 낱말마다 탭해 맞춘다.
  // 공식 가사의 "(Santa, tell me)"는 괄호 속 코러스 — 이 클립 반주에도 아야 노래에도 없어서 화면에 쓰지 않는다.
  const PLATES = [MINT, CREAM, RED];
  const HANG: PhoneLook = { mode: 'print', body: CREAM, ink: COL.cherryDeep, light: '#ffffff' };
  interface Word {
    text: string;
    at: number;
    x: number;
    y: number;
    size: number;
    rot: number;
    color?: string;
  }
  const s31: SceneFn = (c, f) => {
    const t = f.t;
    const b = nb(t);
    // 낱말 시각 = 27줄 덩어리(If he · won't be, · if he · won't be · here)
    const Wt = [0, 1, 2, 3, 4].map((i) => K.chunk(27, i));
    // 판: 첫 구절은 민트, 둘째 구절 「if he」에서 크림, 긴 「here」가 이어지는 다음 마디 첫 박부터 체리(끝까지 바꾸지 않는다)
    const plate1 = Wt[2];
    const plate2 = K.bar(Math.floor(nb(Wt[4] + 0.6) / 4) + 1);
    const which = t < plate1 ? 0 : t < plate2 ? 1 : 2;
    const plateStart = which === 0 ? f.span.start : which === 1 ? plate1 : plate2;
    const age = t - plateStart;
    const pb = b - nb(plateStart);
    const bg = PLATES[which];
    K.setTone(bg === RED ? 'cherry' : bg === MINT ? 'mint' : 'cream');
    const ink = bg === RED ? CREAM : bg === MINT ? RED : INK;
    const deep = bg === RED ? COL.cherryDeep : INK;
    const shade = bg === RED ? COL.cherryDeep : bg === MINT ? COL.mintDeep : COL.creamDeep;
    paper(c, bg, INK, 0.07);
    edgeDots(c, `p${which}`, shade, 13, 0.45);
    const HERE_AT = Wt[4];
    const tall = portrait();
    // 세로 판: 같은 낱말을 가운데 맞춰 더 높이 쌓는다(「WON'T BE,」는 두 줄)
    const wordsTall: Word[] =
      which === 0
        ? [
            { text: 'IF HE', at: Wt[0], x: W / 2, y: 390, size: 150, rot: -0.05 },
            { text: "WON'T", at: Wt[1], x: W / 2, y: 570, size: 190, rot: -0.05 },
            { text: 'BE,', at: Wt[1], x: W / 2, y: 740, size: 190, rot: -0.05 },
          ]
        : which === 1
          ? [
              { text: 'IF HE', at: Wt[2], x: W / 2, y: 330, size: 110, rot: 0.04 },
              { text: "WON'T BE", at: Wt[3], x: W / 2, y: 480, size: 150, rot: -0.03 },
              { text: 'HERE', at: HERE_AT, x: W / 2, y: 660, size: 230, rot: 0.02, color: RED },
            ]
          : [{ text: 'HERE', at: plateStart, x: W / 2 + 10, y: 650, size: 280, rot: -0.06 }];
    const words: Word[] = tall
      ? wordsTall
      : which === 0
        ? [
            { text: 'IF HE', at: Wt[0], x: 640, y: 245, size: 170, rot: -0.05 },
            { text: "WON'T BE,", at: Wt[1], x: 640, y: 445, size: 190, rot: -0.05 },
          ]
        : which === 1
          ? [
              { text: 'IF HE', at: Wt[2], x: 640, y: 140, size: 120, rot: 0.04 },
              { text: "WON'T BE", at: Wt[3], x: 640, y: 295, size: 150, rot: -0.03 },
              { text: 'HERE', at: HERE_AT, x: 640, y: 500, size: 230, rot: 0.02, color: RED },
            ]
          : [{ text: 'HERE', at: plateStart, x: 500, y: 455, size: 280, rot: -0.06 }];
    // 판 전체가 고르게 다가오며 옆으로 흐른다(낱말이 다 놓인 뒤에도 멈추지 않게) — 판이 바뀌는 마디 첫 박에서만 끊긴다.
    // 체리 판은 한 마디보다 길어 조금만 흐른다(많이 흐르면 H가 화면 왼쪽 끝에 닿았다)
    c.save();
    const zz = 1 + 0.012 * f.age + 0.012 * pb;
    c.translate(W / 2, H / 2);
    c.scale(zz, zz);
    c.rotate(0.012 * (pb - 2));
    c.translate(-W / 2 - (which === 2 ? 5 : tall ? 7 : 14) * pb, -H / 2);
    const font = K.fonts.display;
    words.forEach((w) => {
      const k = (t - w.at) / 0.16;
      if (k < 0) return;
      // 넓은 글꼴이라 폭을 재서 줄인다(판 밖으로 넘치지 않게 · 체리 판은 오른쪽에 수화기 자리를 남긴다)
      c.font = `${w.size}px ${font}`;
      const size = Math.min(w.size, (w.size * (tall ? (which === 2 ? 500 : 620) : which === 2 ? 740 : 1060)) / c.measureText(w.text).width);
      const pop = k < 1 ? lerp(1.35, 1, easeOut(k)) : 1 + 0.03 * pulse(t, 8);
      c.save();
      c.translate(w.x, w.y);
      c.rotate(w.rot);
      c.scale(pop, pop);
      printText(c, w.text, 0, 0, font, size, w.color ?? ink, deep, 0.035);
      c.restore();
    });
    if (which === 1) {
      // 'here'가 놓이면 그 아래로 전화선이 그어진다
      const u = clamp((t - HERE_AT - 0.15) / 1.0);
      if (u > 0) {
        const Lc = line(tall ? sag([100, 770], [620, 776], 20, 50) : sag([210, 602], [1070, 608], 20, 50));
        drawCord(c, Lc, { color: RED, shade: COL.cherryDeep, ink: INK, width: 4, radius: 9, pitch: 12, tilt: 0.45, spin: -t }, 0, u * Lc.total);
      }
    }
    if (which === 2) {
      // 아무도 받지 않는 수화기 — 위에서 떨어져 감긴 선에 매달려 통통 튀다가 계속 흔들린다
      // 'HERE'와 떨어진 오른쪽에 매단다(붙어 있으면 수화기가 글자 끝의 괄호처럼 읽혔다)
      const hang: Pt = tall ? [W - 85, -40] : [1110, -40];
      const len = (tall ? 330 : 290) - 290 * Math.exp(-5 * age) * Math.cos(8 * age);
      const swing = 0.26 * Math.exp(-0.6 * age) * Math.sin(age * 4.6) + 0.07 * Math.sin(t * 2.2);
      const plug: Pt = [hang[0] + Math.sin(swing) * len, hang[1] + Math.cos(swing) * len];
      // 선이 붙는 끝(plug)이 위를 보게 — 수화기 긴 축이 선 방향과 나란히
      const rot = Math.atan2(-Math.cos(swing), -Math.sin(swing));
      const s = tall ? 150 : 190;
      const ox = 0.6 * s * Math.cos(rot) - 0.17 * s * Math.sin(rot);
      const oy = 0.6 * s * Math.sin(rot) + 0.17 * s * Math.cos(rot);
      drawCord(c, line([hang, plug]), { color: CREAM, shade: '#d8c7a8', shine: '#ffffff', ink: COL.cherryDeep, width: 4, radius: 9, pitch: 11, tilt: 0.45, spin: -t * 1.4 });
      handset(c, plug[0] - ox, plug[1] - oy, s, rot, HANG);
    }
    c.restore();
    // 금박 한 점
    const starAt: Pt[] = tall ? [[610, 290], [600, 820], [110, 400]] : [[1170, 110], [1170, 575], [165, 125]];
    goldStar(c, starAt[which][0], starAt[which][1], 40 + 4 * pulse(t, 5), 0.4 * t, t);
    confettiRain(c, t, plateStart, bg === RED ? [CREAM, GOLD] : bg === MINT ? [RED, GOLD, CREAM] : [RED, GOLD, INK], 26);
    koLine(c, K, K.lines()[26]?.ko, bg === RED ? CREAM : INK, bg === RED ? 'cherry' : bg === MINT ? 'mint' : 'cream');
  };

  // ── 32 전구 줄이 걸린 거리를 아야가 걷는다(옆모습 트래킹) ────────────────
  const AH32 = 330;
  const STRIDE = 0.41 * AH32;
  const s32: SceneFn = (c, f) => {
    const t = f.t;
    paper(c, MINT, INK, 0.07);
    edgeDots(c, 'p0', COL.mintDeep, 13, 0.4);
    const b = nb(t) - nb(f.span.start);
    const cam = b * STRIDE;
    // 세로 판은 거리 전체를 내려(하늘을 넓게) 아야 발이 자막 바로 위에 오게
    const tall = portrait();
    c.save();
    c.translate(0, tall ? 175 : 0);
    // 먼 집들(느리게)
    c.save();
    // 집 번호는 계속 늘어나는 번호로(칸이 넘어갈 때 창·굴뚝이 바뀌어 튀지 않게)
    const farBase = Math.floor((cam * 0.45) / 280);
    c.translate(-((cam * 0.45) % 280), 0);
    for (let i = -1; i < 7; i++) {
      const id = i + farBase;
      house(c, i * 280 + 140, 470, 190, 120, { ink: INK, lw: 2.2, fill: '#c2e6d8', snow: CREAM, lamp: GOLD }, { grid: [2, 1], lit: [((id % 2) + 2) % 2], chimney: ((id % 2) + 2) % 2 === 0 });
    }
    c.restore();
    // 앞 거리 — 집 사이로 지그재그 전구 줄(아야와 같은 빠르기)
    const off = cam % 420;
    c.save();
    c.translate(-off, 0);
    for (let k = -1; k < 5; k++) {
      const x0 = k * 420;
      const G = line(sag([x0, 150], [x0 + 420, 150], 90, 40));
      drawWire(c, G, INK, 2.2);
      for (let j = 0; j < 7; j++) {
        const u = (j + 0.5) / 7;
        const p = pointAt(G, u * G.total);
        const idx = Math.floor((cam - off) / 420) + k;
        const col = [RED, GOLD, CREAM][(((j + idx) % 3) + 3) % 3];
        const blink = 0.75 + 0.25 * Math.sin(t * 4 + j + idx);
        bulb(c, p[0], p[1], 9, 0.1 * Math.sin(t * 2 + j), col, INK, blink, 1.6);
      }
      c.strokeStyle = INK;
      c.lineWidth = 3;
      c.beginPath();
      c.moveTo(x0, 150);
      c.lineTo(x0, 640);
      c.stroke();
    }
    c.restore();
    // 인도
    c.save();
    c.fillStyle = '#c2e6d8';
    c.fillRect(0, 640, W, H);
    c.strokeStyle = INK;
    c.lineWidth = 3;
    c.beginPath();
    c.moveTo(0, 640);
    c.lineTo(W, 640);
    c.stroke();
    c.restore();
    drawAya(c, tall ? W / 2 - 30 : 560, 640, AH32, walkAt(nb(t)), t, { pal: washPal(MINT, 0.05, INK), offset: 2 });
    c.restore();
    snow(c, t, { n: 90, color: CREAM, speed: 40, size: 2.6, seed: 83 });
  };

  // ── 33 지붕 위에서 내려다본 거리 — 멀리 좁아지는 길, 양옆 집, 길을 가로지르는 전구 줄, 눈 ───────────
  // 세로 판은 소실점·바닥·지붕 마루를 모두 ROOF_DY만큼 내린다(위는 하늘과 제목, 마루 위에 자막)
  const ROOF_DY = 270;
  let VP: Pt = [640, 120];
  /** 깊이 z(0 가까움 ~ 1 멂)의 화면 높이·크기 — 멀수록 소실점으로 모인다 */
  const depthS = (z: number) => 1 / (1 + 9 * z);
  const depthY = (z: number) => VP[1] + (760 + (portrait() ? ROOF_DY : 0) - VP[1]) * depthS(z);
  const s33: SceneFn = (c, f) => {
    const t = f.t;
    paper(c, CREAM, INK, 0.07);
    edgeDots(c, 'p1', COL.creamDeep, 13, 0.45);
    VP = portrait() ? [W / 2, 330] : [640, 120];
    // 카메라가 천천히 길 위로 나아간다 — 집 번호는 계속 늘어나는 번호로 붙여 칸이 넘어갈 때 색이 튀지 않게
    const travel = (t - f.span.start) * 0.32;
    const base = Math.floor(travel);
    const frac = travel - base;
    const streetHalf = (z: number) => 330 * depthS(z);
    // 길 바닥(가장자리 두 선)
    c.save();
    c.strokeStyle = RED;
    c.lineWidth = 3;
    c.beginPath();
    for (const side of [-1, 1]) {
      for (let i = 0; i <= 40; i++) {
        const z = i / 40;
        const x = VP[0] + side * streetHalf(z);
        const y = depthY(z);
        if (i) c.lineTo(x, y);
        else c.moveTo(x, y);
      }
    }
    c.stroke();
    c.restore();
    // 먼 것부터 — 집(길 양옆)과 길을 가로지르는 전구 줄
    for (let i = 10; i >= 0; i--) {
      const z = (i - frac) / 8;
      if (z <= 0.005 || z > 1.25) continue;
      const id = i + base;
      const y = depthY(z);
      const sc = depthS(z);
      const half = streetHalf(z);
      for (const side of [-1, 1]) {
        const hx = VP[0] + side * (half + 150 * sc);
        const w = 230 * sc;
        const h = 150 * sc;
        c.save();
        c.lineJoin = 'round';
        c.strokeStyle = RED;
        c.lineWidth = Math.max(1, 3 * sc);
        c.fillStyle = id % 2 ? '#f6dcd5' : CREAM;
        c.beginPath();
        c.moveTo(hx - w / 2, y);
        c.lineTo(hx - w / 2, y - h);
        c.lineTo(hx, y - h - w * 0.4);
        c.lineTo(hx + w / 2, y - h);
        c.lineTo(hx + w / 2, y);
        c.closePath();
        c.fill();
        c.stroke();
        // 불 켜진 창 하나
        c.fillStyle = GOLD;
        c.fillRect(hx - w * 0.15, y - h * 0.7, w * 0.3, h * 0.3);
        c.restore();
      }
      // 전구 줄 — 길 양쪽 지붕 끝을 잇는 늘어진 줄
      const a: Pt = [VP[0] - half - 40 * sc, y - 150 * sc];
      const b: Pt = [VP[0] + half + 40 * sc, y - 150 * sc];
      const G = line(sag(a, b, 60 * sc, 24));
      drawWire(c, G, INK, Math.max(0.8, 2 * sc));
      for (let j = 0; j < 9; j++) {
        const p = pointAt(G, ((j + 0.5) / 9) * G.total);
        const col = [RED, GOLD, MINT][(j + id) % 3];
        glow(c, p[0], p[1], 22 * sc + 4, col, 0.45);
        c.fillStyle = col;
        c.beginPath();
        c.arc(p[0], p[1], Math.max(1.2, 6 * sc), 0, TAU);
        c.fill();
      }
    }
    // 그 거리를 걷는 아야(앞 컷의 걸음) — 카메라가 같은 빠르기로 위에서 따라간다
    const AZ = 0.16;
    ayaBack(c, VP[0] + 6, depthY(AZ), 190 * depthS(AZ), nb(t));
    snow(c, t, { n: 110, color: INK, speed: 34, size: 2.2, alpha: 0.55, seed: 87 });
    // 내려다보는 자리 — 가까운 지붕 끝, 그 앞을 지나는 큰 눈송이
    nearRoof(c, portrait() ? ROOF_DY : 0);
    snow(c, t, { n: 24, color: INK, speed: 76, size: 4.6, alpha: 0.42, seed: 91 });
  };

  // ── 34 가장 큰 춤(후렴 훅을 두 팔로) — 정면, 금박 별 ─────────────────────────────
  const s34: SceneFn = (c, f) => {
    const t = f.t;
    paper(c, RED, COL.cherryDeep, 0.08);
    edgeDots(c, 'c1', COL.cherryDeep, 13, 0.5);
    const b = nb(t);
    // 손짓 사이에 멈춰 보이지 않게 — 컷 내내 천천히 다가간다
    const zz = 1 + 0.014 * f.age;
    // 세로 판: 아야를 크게, 두 팔을 들어도 손이 제목에 닿지 않게 · 전구 줄은 제목 아래로
    const tall = portrait();
    const AX = W / 2;
    const AG = tall ? 866 : 668;
    const AH = tall ? 575 : 560;
    c.save();
    c.translate(AX, AG - 268);
    c.scale(zz, zz);
    c.translate(-AX, -(AG - 268));
    // 위쪽 크림 전구 줄
    const wy = tall ? 262 : 60;
    const NB = tall ? 9 : 14;
    const G = line(sag([-40, wy], [W + 40, wy], 60, 50));
    drawWire(c, G, CREAM, 2.4);
    for (let j = 0; j < NB; j++) {
      const p = pointAt(G, ((j + 0.5) / NB) * G.total);
      const on = (j + Math.floor(b)) % 2 ? 1 : 0.4;
      bulb(c, p[0], p[1], 10, 0.08 * Math.sin(b * Math.PI + j), j % 3 ? CREAM : GOLD, COL.cherryDeep, on, 1.8);
    }
    // 바닥 크림 조명 타원
    c.save();
    c.fillStyle = CREAM;
    c.globalAlpha = 0.18;
    c.beginPath();
    c.ellipse(AX, AG, tall ? 310 : 380, 50, 0, 0, TAU);
    c.fill();
    c.restore();
    // 가장 큰 후렴 훅 춤(dance.ts) — 「Santa」에 두 팔 V(금박 별 쪽 하늘), 「cares」에 두 팔 활짝. 뛰거나 무릎을 굽혀 튀기지 않는다
    const words = [0, 1, 2, 3, 4, 5, 6].map((i) => K.chunk(30, i));
    const pose: Pose = hookAt(HOOK_BIG, words, t, b, DANCE_BASE);
    drawAya(c, AX, AG, AH, pose, t, { pal: washPal(RED, 0.06, COL.cherryDeep), offset: 4 });
    goldStar(c, tall ? 590 : 950, tall ? 370 : 210, 52 + 6 * pulse(t, 5), 0.15 * Math.sin(t * 1.3), t);
    c.restore();
    snow(c, t, { n: 80, color: CREAM, speed: 50, size: 2.6, seed: 89 });
  };

  // ── 35 전구가 하나씩 꺼지며 줄이 다시 전화선으로 → 크림 종이로 ────────────
  const s35: SceneFn = (c, f) => {
    const t = f.t;
    // 세로 판: 줄을 판 가운데 높이로, 전구는 좁은 폭에 맞춰 적게
    const tall = portrait();
    const N35 = tall ? 10 : 16;
    const gy = tall ? 470 : 230;
    const b = nb(t) - nb(f.span.start);
    // 끝 한 마디(반주가 빠지는 182.5 앞)에 판이 크림 종이로 천천히
    const toCream = span01(t, f.span.end - 1.6, f.span.end);
    const bg = mixHex(RED, CREAM, toCream);
    if (toCream > 0.45) K.setTone('cream');
    paper(c, bg, mixHex(COL.cherryDeep, INK, toCream), 0.08);
    const coil = easeIn(span01(b, 6, 8.5));
    // 처음부터 천천히 다가가다(멈추지 않게) 줄이 감기는 동안 크게 당긴다
    const z = 1 + 0.03 * f.age + 1.1 * easeIn(span01(b, 6.5, 9.6));
    zoomAt(c, z, tall ? W - 150 : 1000, gy + 70, () => {
      const G = line(sag([-40, gy], [W + 40, gy], tall ? 120 : 140, 80));
      const st: CordStyle = {
        color: mixHex(CREAM, '#2c3a5c', toCream),
        shade: mixHex('#d9a39f', '#151c33', toCream),
        ink: mixHex(COL.cherryDeep, INK, toCream),
        width: 3 + 1.2 * coil,
        radius: 9 * coil,
        pitch: 12,
        tilt: 0.45,
        spin: -t,
      };
      if (coil <= 0) drawWire(c, G, st.color, 3);
      else drawCord(c, G, st);
      // 전구 — 오른쪽부터 반 박마다 하나씩 꺼지고, 꺼진 전구는 떨어져 사라진다
      for (let j = 0; j < N35; j++) {
        const u = (j + 0.5) / N35;
        const p = pointAt(G, u * G.total);
        const offAt = (N35 - 1 - j) * 0.45 + 0.5;
        const off = clamp((b - offAt) / 0.2);
        const drop = Math.max(0, b - offAt - 0.4);
        if (drop > 2) continue;
        const col = [CREAM, GOLD, MINT][j % 3];
        c.save();
        c.globalAlpha = clamp(1 - drop / 2);
        bulb(c, p[0], p[1] + drop * drop * 120, 11, 0.18 * Math.sin(t * 2.2 + j * 0.7) + drop * 2, col, COL.cherryDeep, 1 - off, 1.8);
        c.restore();
      }
    });
    if (toCream < 0.5) snow(c, t, { n: 60, color: CREAM, speed: 40, size: 2.4, alpha: 1 - toCream * 2, seed: 91 });
  };

  return { '30': s30, '31': s31, '32': s32, '33': s33, '34': s34, '35': s35 };
}
