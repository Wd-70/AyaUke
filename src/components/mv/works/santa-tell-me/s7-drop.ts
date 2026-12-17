// 드롭·마지막 후렴(컷 30~35) — 체리·민트·크림 판이 번갈아, 금박 한 점. 전곡에서 가장 화려하게, 눈·전구(PLAN.md 색 규칙).
// 30 원본 ③ 전화선 하트 안 활짝 웃는 진짜 아야(D5 3초) → 31 마디마다 판 색이 바뀌며 SANTA TELL ME
// → 32 전구 줄이 걸린 거리를 아야가 걷는다 → 33 지붕 위에서 내려다본 거리, 눈 → 34 가장 큰 춤, 금박 별
// → 35 전구가 하나씩 꺼지며 줄이 다시 전화선으로 감기고, 판이 크림 종이로.
import { TAU, clamp, hash, lerp } from '../../engine';
import { mixHex } from '../../paint';
import { DANCE, DANCE2, danceAt } from '../odo/pose';
import { type Pose, drawAya, walkAt, washPal } from './aya';
import { CORD, type CordStyle, drawCord, drawWire, heartPts, line, pointAt, sag } from './cord';
import { COL, type Ctx, H, type Kit, type Pt, type SceneFn, W, easeIn, easeOut, edgeDots, paper, printText, snow, span01, zoomAt } from './kit';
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
function koLine(c: Ctx, K: Kit, text: string | undefined, color: string) {
  if (!text) return;
  c.save();
  c.textAlign = 'center';
  c.font = `700 20px ${K.fonts.ko}`;
  c.fillStyle = color;
  c.fillText(text, W / 2, H - 38);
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
    const size = 250 + 22 * easeOut(clamp(f.age / 0.3)) + 4 * f.age;
    const beat = 1 + 0.035 * pulse(t, 6);
    const C: Pt = [640, 330];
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

  // ── 31 마디마다 판 색이 바뀌며 SANTA TELL ME(한 마디에 한 번) ──────────────
  const PLATES = [MINT, CREAM, RED];
  const s31: SceneFn = (c, f) => {
    const t = f.t;
    const b = nb(t);
    const barN = Math.floor(b / 4);
    const which = ((barN - 62) % 3 + 3) % 3;
    const bg = PLATES[which];
    const ink = bg === RED ? CREAM : bg === MINT ? RED : INK;
    const shade = bg === RED ? COL.cherryDeep : bg === MINT ? COL.mintDeep : COL.creamDeep;
    paper(c, bg, INK, 0.07);
    edgeDots(c, `p${which}`, shade, 13, 0.45);
    const inBar = b - barN * 4;
    // 박마다 한 단어씩 놓인다(SANTA 1박, TELL 2박, ME 3박), 넷째 박엔 전화선이 감긴다
    const words = ['SANTA', 'TELL', 'ME'];
    const font = K.fonts.display;
    const layouts: Record<number, { x: number; y: number; size: number; rot: number }[]> = {
      0: [
        { x: 330, y: 330, size: 150, rot: -0.06 },
        { x: 770, y: 312, size: 150, rot: -0.06 },
        { x: 1090, y: 296, size: 150, rot: -0.06 },
      ],
      1: [
        { x: 640, y: 170, size: 170, rot: 0.05 },
        { x: 640, y: 350, size: 200, rot: -0.04 },
        { x: 640, y: 540, size: 230, rot: 0.03 },
      ],
      2: [
        { x: 380, y: 230, size: 230, rot: -0.12 },
        { x: 760, y: 380, size: 200, rot: -0.12 },
        { x: 1040, y: 520, size: 210, rot: -0.12 },
      ],
    };
    const L = layouts[which];
    // 끝까지 움직이게 — 컷 전체가 천천히 다가가고 마디 안에서 글자 판이 조금씩 흐른다
    c.save();
    // 마디마다 판이 바뀌고, 마디 안에서는 판이 고르게 다가오며 옆으로 흐른다(단어가 다 놓인 뒤에도 멈추지 않게)
    const zz = 1 + 0.012 * f.age + 0.05 * (inBar / 4);
    c.translate(W / 2, H / 2);
    c.scale(zz, zz);
    c.rotate(0.012 * (inBar - 2));
    c.translate(-W / 2 - 14 * inBar, -H / 2);
    if (which === 0) {
      // 한 줄 — 단어 폭을 재서 사이를 띄워 가운데 맞춤(Shrikhand는 넓어 고정 자리면 붙는다)
      c.save();
      c.font = `150px ${font}`;
      const ws = words.map((w) => c.measureText(w).width);
      c.restore();
      const gap = 46;
      const total = ws.reduce((a, b) => a + b, 0) + gap * 2;
      const sc = Math.min(1, 1160 / total);
      let x = W / 2 - (total * sc) / 2;
      ws.forEach((w, i) => {
        L[i] = { x: x + (w * sc) / 2, y: 330 - i * 14, size: 150 * sc, rot: -0.06 };
        x += (w + gap) * sc;
      });
    }
    words.forEach((w, i) => {
      const k = inBar - i;
      if (k < 0) return;
      const pop = k < 0.25 ? lerp(1.35, 1, easeOut(k / 0.25)) : 1 + 0.03 * Math.exp(-(inBar - Math.floor(inBar)) * 8);
      const p = L[i];
      c.save();
      c.translate(p.x, p.y);
      c.rotate(p.rot);
      c.scale(pop, pop);
      printText(c, w, 0, 0, font, p.size, ink, bg === RED ? COL.cherryDeep : INK, 0.035);
      c.restore();
    });
    // 넷째 박 — 단어들 아래로 전화선이 한 줄 그어진다
    const u = clamp((inBar - 3) / 0.9);
    if (u > 0) {
      const y = which === 1 ? 640 : which === 0 ? 470 : 620;
      const Lc = line(sag([120, y], [1160, y + 10], 30, 50));
      drawCord(c, Lc, { color: ink, shade: shade, ink: bg === RED ? COL.cherryDeep : INK, width: 4, radius: 9, pitch: 12, tilt: 0.45, spin: -t }, 0, u * Lc.total);
    }
    c.restore();
    // 금박 한 점
    const starAt: Pt[] = [[1180, 120], [1080, 110], [170, 560]];
    goldStar(c, starAt[which][0], starAt[which][1], 40 + 4 * pulse(t, 5), 0.4 * t, t);
    confettiRain(c, t, K.bar(barN), bg === RED ? [CREAM, GOLD] : bg === MINT ? [RED, GOLD, CREAM] : [RED, GOLD, INK], 26);
    koLine(c, K, K.lines()[25]?.ko, bg === RED ? CREAM : INK);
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
    c.fillRect(0, 640, W, H - 640);
    c.strokeStyle = INK;
    c.lineWidth = 3;
    c.beginPath();
    c.moveTo(0, 640);
    c.lineTo(W, 640);
    c.stroke();
    c.restore();
    drawAya(c, 560, 640, AH32, walkAt(nb(t)), t, { pal: washPal(MINT, 0.05, INK), offset: 2 });
    snow(c, t, { n: 90, color: CREAM, speed: 40, size: 2.6, seed: 83 });
  };

  // ── 33 지붕 위에서 내려다본 거리 — 멀리 좁아지는 길, 양옆 집, 길을 가로지르는 전구 줄, 눈 ───────────
  const VP: Pt = [640, 120];
  /** 깊이 z(0 가까움 ~ 1 멂)의 화면 높이·크기 — 멀수록 소실점으로 모인다 */
  const depthS = (z: number) => 1 / (1 + 9 * z);
  const depthY = (z: number) => VP[1] + (760 - VP[1]) * depthS(z);
  const s33: SceneFn = (c, f) => {
    const t = f.t;
    paper(c, CREAM, INK, 0.07);
    edgeDots(c, 'p1', COL.creamDeep, 13, 0.45);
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
    snow(c, t, { n: 110, color: INK, speed: 34, size: 2.2, alpha: 0.55, seed: 87 });
  };

  // ── 34 가장 큰 춤 — 정면, 금박 별 ─────────────────────────────
  const s34: SceneFn = (c, f) => {
    const t = f.t;
    paper(c, RED, COL.cherryDeep, 0.08);
    edgeDots(c, 'c1', COL.cherryDeep, 13, 0.5);
    const b = nb(t);
    // 위쪽 크림 전구 줄
    const G = line(sag([-40, 60], [W + 40, 60], 60, 50));
    drawWire(c, G, CREAM, 2.4);
    for (let j = 0; j < 14; j++) {
      const p = pointAt(G, ((j + 0.5) / 14) * G.total);
      const on = (j + Math.floor(b)) % 2 ? 1 : 0.4;
      bulb(c, p[0], p[1], 10, 0.08 * Math.sin(b * Math.PI + j), j % 3 ? CREAM : GOLD, COL.cherryDeep, on, 1.8);
    }
    // 바닥 크림 조명 타원
    c.save();
    c.fillStyle = CREAM;
    c.globalAlpha = 0.18;
    c.beginPath();
    c.ellipse(640, 668, 380, 50, 0, 0, TAU);
    c.fill();
    c.restore();
    const seq = Math.floor(b / 4) % 2 ? DANCE : DANCE2;
    const base = danceAt(seq, b, 0.28);
    const pose: Pose = { ...base, face: 0.25, air: (base.air ?? 0) + 0.035 * Math.max(0, Math.sin((b % 1) * Math.PI)) * (Math.floor(b) % 4 === 0 ? 1 : 0) };
    drawAya(c, 640, 668, 560, pose, t, { pal: washPal(RED, 0.06, COL.cherryDeep), offset: 4 });
    goldStar(c, 950, 210, 52 + 6 * pulse(t, 5), 0.15 * Math.sin(t * 1.3), t);
    snow(c, t, { n: 80, color: CREAM, speed: 50, size: 2.6, seed: 89 });
  };

  // ── 35 전구가 하나씩 꺼지며 줄이 다시 전화선으로 → 크림 종이로 ────────────
  const N35 = 16;
  const s35: SceneFn = (c, f) => {
    const t = f.t;
    const b = nb(t) - nb(f.span.start);
    // 끝 한 마디(반주가 빠지는 182.5 앞)에 판이 크림 종이로 천천히
    const toCream = span01(t, f.span.end - 1.6, f.span.end);
    const bg = mixHex(RED, CREAM, toCream);
    paper(c, bg, mixHex(COL.cherryDeep, INK, toCream), 0.08);
    const coil = easeIn(span01(b, 6, 8.5));
    // 처음부터 천천히 다가가다(멈추지 않게) 줄이 감기는 동안 크게 당긴다
    const z = 1 + 0.03 * f.age + 1.1 * easeIn(span01(b, 6.5, 9.6));
    zoomAt(c, z, 1000, 300, () => {
      const G = line(sag([-40, 230], [W + 40, 230], 140, 80));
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
