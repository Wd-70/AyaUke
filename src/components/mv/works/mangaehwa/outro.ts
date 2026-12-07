// 만개화 — 아웃트로·꼬리(장면 28~31). 해 질 녘 하늘 → 한지로 돌아옴.
//   28 「봄에 만날 꽃향기 품어」 — 아야가 두 손에 꽃잎을 모아 가슴께에 품음, 손 사이로 빛
//   29 「하늘 위로」 — 손을 펼치자 꽃잎이 하늘로, 아래서 올려다보며 꽃잎이 멀어지며 작아짐. 가사는 지평선 위에 한 단어씩
//   30 「날리네」 — 해 질 녘 높은 하늘, 꽃잎들이 하나씩 별이 되어 남음 → 하늘이 한지로 바램
//   31 노래 끝(무음 12초) — 한지에 끝까지 만개한 그 한 그루, 세로 크레딧, 작은 네모 낙관이 찍힘, 꽃잎 하나가 천천히 떨어짐
import { TAU, clamp, easeOutCubic, hash, lerp, setFont } from '../../engine';
import { depthPetals, drawBlurred, petalStack } from '../../depth';
import { COL, type Ctx, H, type Sheets, type SheetFonts, W } from './sheets';
import { POSE, ayaWashed, figure, handsAt } from './figure';

type Pt = [number, number];
const PETAL = '#f7cbd8';

export function createOutro(sheets: Sheets, fonts: SheetFonts, credit: { date?: string }) {
  const voice = sheets.voice;
  const K = () => sheets.keys();

  function dusk(c: Ctx, k: number) {
    // k 0 = 노을 가까이(아래가 주황) ~ 1 = 높은 하늘(보라·쪽빛)
    const g = c.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, mix('#8a7fb4', '#2e3463', k));
    g.addColorStop(0.55, mix('#e7a9a6', '#7c6fa6', k));
    g.addColorStop(1, mix('#f3c39c', '#d99a9a', k));
    c.fillStyle = g;
    c.fillRect(0, 0, W, H);
  }

  // ── 28 두 손에 품은 꽃잎 ─────────────────────────
  /** 두 손이 모인 자리 — 아야의 팔(소매 포함)이 실제로 가슴 앞으로 모이는 자세에서 손 사이 */
  const HOLD_H = 1500;
  const HOLD_GROUND = 380 + 0.64 * HOLD_H;
  const HOLD_POSE = { ...POSE.stand, la: [-0.62, 1.02] as [number, number], ra: [0.62, -1.02] as [number, number], head: 0.2 };
  const [hl, hr] = handsAt(W / 2, HOLD_GROUND, HOLD_H, HOLD_POSE);
  const BOWL: Pt = [(hl[0] + hr[0]) / 2, (hl[1] + hr[1]) / 2 - 6];
  /** 위로 모은 두 손(손바닥이 위) — 앞에서 본 오목한 그릇 모양, 살빛 + 가는 먹 선(인물의 둥근 손 위를 덮음) */
  function cuppedHands(c: Ctx, s0: number) {
    const [cx, cy] = BOWL;
    c.save();
    c.translate(cx, cy);
    c.scale(s0, s0);
    c.lineJoin = 'round';
    c.lineCap = 'round';
    c.strokeStyle = '#6b4a52';
    for (const s of [-1, 1]) {
      // 손 — 손목(바깥 위)에서 가운데로 오목하게 내려와, 새끼손가락 쪽이 맞닿음
      c.fillStyle = '#ffe2d6';
      c.lineWidth = 2;
      c.beginPath();
      c.moveTo(s * 92, -26);
      c.bezierCurveTo(s * 70, -10, s * 36, -4, s * 4, -6);
      c.bezierCurveTo(s * 2, 16, s * 8, 38, s * 22, 46);
      c.bezierCurveTo(s * 54, 56, s * 84, 40, s * 100, 14);
      c.closePath();
      c.fill();
      c.stroke();
      // 손가락 사이 선 — 바깥 아래 곡면을 따라
      c.lineWidth = 1.2;
      c.beginPath();
      for (let i = 0; i < 3; i++) {
        const x = s * (26 + i * 20);
        c.moveTo(x, -4 - i * 2);
        c.quadraticCurveTo(x + s * 4, 18, x + s * 1, 40 - i * 4);
      }
      c.stroke();
      // 엄지 — 위 가장자리를 따라 안쪽으로
      c.lineWidth = 1.8;
      c.beginPath();
      c.moveTo(s * 88, -24);
      c.quadraticCurveTo(s * 64, -34, s * 40, -18);
      c.stroke();
    }
    c.restore();
  }
  /** 모여드는 꽃잎 i — 화면 가장자리에서 돌아 들어와 손 안에 쌓임 */
  function gather(i: number, t: number): { p: Pt; settled: boolean; rot: number } | null {
    const k = K();
    const t0 = k.s[28] + 0.4 + i * 0.13;
    if (t < t0) return null;
    const u = clamp((t - t0) / 2.6);
    const a0 = hash(i * 3.3) * TAU;
    const R0 = 700;
    const end: Pt = [BOWL[0] + (hash(i * 5.1) - 0.5) * 110, BOWL[1] - 10 - hash(i * 7.7) * 22 + Math.abs(hash(i * 5.1) - 0.5) * 24];
    const e = easeOutCubic(u);
    const a = a0 + e * 2.2;
    const r = R0 * (1 - e);
    return { p: [lerp(BOWL[0] + Math.cos(a) * r, end[0], e * e), lerp(BOWL[1] - 120 + Math.sin(a) * r * 0.6, end[1], e * e)], settled: u >= 1, rot: hash(i) * TAU + (1 - e) * 6 };
  }
  const GATHER = 46;

  function sceneHold(c: Ctx, t: number) {
    const k = K();
    const age = t - k.s[28];
    dusk(c, 0);
    // 가슴께 — 아야를 크게(고개 숙여 손을 내려다봄), 두 팔을 가슴 앞으로 모음
    figure(c, W / 2, HOLD_GROUND, HOLD_H, HOLD_POSE, { t, wind: 0.25, style: { kind: 'color', pal: ayaWashed(0.35, '#f4b48c') } });
    // 손 사이의 빛 — 목소리만큼 숨 쉼
    const lv = voice.levelSmooth(t, 0.5);
    const glow = clamp(age / 3) * (0.7 + 0.3 * lv);
    const r = 150 + 40 * lv;
    const gr = c.createRadialGradient(BOWL[0], BOWL[1] - 30, 0, BOWL[0], BOWL[1] - 30, r);
    gr.addColorStop(0, `rgba(255,248,224,${0.85 * glow})`);
    gr.addColorStop(0.4, `rgba(255,226,190,${0.35 * glow})`);
    gr.addColorStop(1, 'rgba(255,226,190,0)');
    c.fillStyle = gr;
    c.fillRect(BOWL[0] - r, BOWL[1] - 30 - r, r * 2, r * 2);
    // 꽃잎: 쌓인 것 → 손 → 날아드는 것
    const pf = petalStack(PETAL, COL.pinkDeep, false);
    const pb = petalStack('#fbf7f2', '#f3dfe3', true);
    for (let i = 0; i < GATHER; i++) {
      const g = gather(i, t);
      if (g && g.settled) drawBlurred(c, hash(i * 2) > 0.3 ? pf : pb, g.p[0], g.p[1], 28, 0, g.rot, 1, 0.7);
    }
    cuppedHands(c, 0.9);
    for (let i = 0; i < GATHER; i++) {
      const g = gather(i, t);
      if (g && !g.settled) drawBlurred(c, hash(i * 2) > 0.3 ? pf : pb, g.p[0], g.p[1], 30, 0, g.rot, Math.max(0.2, Math.abs(Math.cos(t * 2 + i))), 1);
    }
  }

  // ── 29·30 하늘로 → 별 ────────────────────────────
  const FLY = 64;
  /** 꽃잎 i — 펼친 손(화면 아래 가운데)에서 하늘로 퍼지며 멀어짐(작아짐). 장면 30에서 차례로 별이 됨 */
  function flight(i: number, t: number): { p: Pt; size: number; star: number } | null {
    const k = K();
    const t0 = k.s[29] + 0.2 + hash(i * 1.9) * 1.4;
    if (t < t0) return null;
    const age = t - t0;
    const dir = (hash(i * 3.7) - 0.5) * 2.4;
    const dist = 1 - Math.exp(-age * 0.55);
    const x = W / 2 + Math.sin(dir) * 620 * dist + Math.sin(age * 1.3 + i) * 20 * (1 - dist);
    const y = H + 40 - (H - 40 - hash(i * 6.3) * 320) * dist - 60 * age * 0.1;
    // 하늘 높이 올라가면 별이 됨(장면 30 동안 차례로)
    const turn = k.s[30] + 0.2 + (i / FLY) * Math.max(1, k.s[31] - k.s[30] - 1);
    const star = clamp((t - turn) / 0.6);
    return { p: [x, y], size: lerp(46, 10, dist), star };
  }
  function sceneSky(c: Ctx, t: number) {
    const k = K();
    // 장면 31이 겹쳐 그릴 때 바깥의 투명도를 지킨다
    const a0 = c.globalAlpha;
    const up = easeOutCubic(clamp((t - k.s[29]) / Math.max(1, k.s[31] - k.s[29])));
    dusk(c, up);
    // 지평선의 먼 언덕(아래서 올려다봄 — 카메라가 올라가면 내려감)
    const hz = 620 + up * 220;
    c.fillStyle = mix('#5b4a6a', '#2b2745', up);
    c.beginPath();
    c.moveTo(0, H);
    for (let x = 0; x <= W; x += 40) c.lineTo(x, hz - 30 * Math.sin(x * 0.006 + 1) - 14 * Math.sin(x * 0.017));
    c.lineTo(W, H);
    c.closePath();
    c.fill();
    const pf = petalStack(PETAL, COL.pinkDeep, false);
    const pb = petalStack('#fbf7f2', '#f3dfe3', true);
    for (let i = 0; i < FLY; i++) {
      const f = flight(i, t);
      if (!f) continue;
      const [x, y] = f.p;
      if (f.star < 1) {
        c.globalAlpha = a0 * (1 - f.star);
        const flip = Math.cos(t * 2.2 + i);
        drawBlurred(c, flip > 0 ? pf : pb, x, y, f.size, 0, t + i, Math.max(0.15, Math.abs(flip)), 1);
      }
      if (f.star > 0) {
        const tw = 0.75 + 0.25 * Math.sin(t * 3 + i * 1.7);
        c.globalAlpha = a0 * f.star * tw;
        const gr = c.createRadialGradient(x, y, 0, x, y, 10);
        gr.addColorStop(0, 'rgba(255,252,240,1)');
        gr.addColorStop(0.3, 'rgba(255,240,220,0.6)');
        gr.addColorStop(1, 'rgba(255,240,220,0)');
        c.fillStyle = gr;
        c.fillRect(x - 10, y - 10, 20, 20);
      }
    }
    c.globalAlpha = a0;
    // 가사 — 지평선 위에 한 단어씩(크게, 그 말이 불릴 때)
    const line = k.lines[24];
    if (line) {
      line.ja.forEach((ch, ci) => {
        const next = ci + 1 < line.ja.length ? line.ja[ci + 1].t : line.end + 0.4;
        const a = clamp((t - ch.t) / 0.4) * clamp((next - t) / 0.5);
        if (a <= 0) return;
        c.save();
        c.globalAlpha = a0 * a;
        setFont(c, 54, fonts.lyric, 700);
        c.textAlign = 'center';
        c.lineJoin = 'round';
        c.lineWidth = 8;
        c.strokeStyle = 'rgba(40,30,60,0.45)';
        // 지평선 바로 위(카메라가 올라가 지평선이 내려가도 화면 안에)
        const y = Math.min(hz, 640) - 70 - (1 - a) * 10;
        c.strokeText(ch.text, W / 2, y);
        c.fillStyle = '#fff7ee';
        c.fillText(ch.text, W / 2, y);
        c.restore();
      });
    }
  }

  // ── 31 한지 · 낙관 ───────────────────────────────
  function sceneSeal(c: Ctx, t: number) {
    const k = K();
    const t0 = k.s[31];
    const age = t - t0;
    sheets.firstTreeFull(c, t, 1, 1, 0);
    // 세로 크레딧 — 붓으로 한 글자씩
    const cols: [string, number, number][] = [
      ['滿開花  만개화', 30, 1.0],
      ['노래  안예은', 20, 2.4],
      ['부른 이  아야', 20, 3.4],
    ];
    cols.forEach(([text, size, at], ci) => {
      const x = 1180 - ci * 52;
      let y = 110;
      [...text].forEach((g, gi) => {
        const kk = clamp((age - at - gi * 0.07) / 0.3);
        if (g === ' ') {
          y += size * 0.5;
          return;
        }
        if (kk > 0) {
          c.save();
          c.globalAlpha = kk * 0.9;
          setFont(c, size, ci === 0 && gi < 3 ? fonts.brush : fonts.lyric, ci === 0 && gi < 3 ? 400 : 700);
          c.textAlign = 'center';
          c.textBaseline = 'middle';
          c.fillStyle = COL.ink;
          c.fillText(g, x, y);
          c.restore();
        }
        y += size * 1.15;
      });
    });
    // 작은 네모 낙관(이 영상의 유일한 빨강) — 꾹 찍힘
    const st = age - 5.2;
    if (st > 0) {
      const press = easeOutCubic(clamp(st / 0.35));
      const sc = lerp(1.35, 1, press);
      c.save();
      c.translate(1128, 560);
      c.scale(sc, sc);
      c.globalAlpha = clamp(st / 0.2) * 0.92;
      c.fillStyle = '#b8312f';
      c.fillRect(-30, -30, 60, 60);
      c.fillStyle = '#f6ece2';
      setFont(c, 25, fonts.brush, 400);
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText('滿', -0.5, -12);
      c.fillText('開', -0.5, 14);
      c.restore();
    }
    // 가로 작은 글씨(영문·날짜는 세로로 세우지 않음)
    const ck = clamp((age - 4.4) / 0.8);
    if (ck > 0) {
      c.save();
      c.globalAlpha = ck * 0.7;
      setFont(c, 15, fonts.lyric, 700);
      c.textAlign = 'right';
      c.fillStyle = COL.ink;
      c.fillText(`cover  AyaUke${credit.date ? `  ·  ${credit.date}` : ''}`, 1200, 640);
      c.restore();
    }
    // 고요한 꼬리에도 멈추지 않게 — 아주 느리게 떠도는 꽃잎 몇 장
    depthPetals(c, t, { seed: 71, count: 7, color: PETAL, heart: COL.pink, w: W, h: H, wind: 9, fall: 11, near: 60, far: 12, focus: 0.5, alpha: 0.75 });
    // 꽃잎 하나가 천천히 떨어짐
    const fa = clamp((age - 1.5) / 9);
    if (fa > 0 && fa < 1) {
      const x = lerp(700, 560, fa) + Math.sin(age * 0.9) * 50;
      const y = lerp(120, H + 30, fa);
      const flip = Math.cos(age * 1.2);
      drawBlurred(c, petalStack(PETAL, COL.pinkDeep, flip < 0), x, y, 34, 0, age * 0.6, Math.max(0.2, Math.abs(flip)), 1);
    }
    // 하늘이 한지로 바램 — 장면 30의 하늘이 처음 1.6초에 걸쳐 걷힘
    const fade = 1 - clamp(age / 1.6);
    if (fade > 0) {
      c.save();
      c.globalAlpha = fade;
      sceneSky(c, t);
      c.restore();
    }
  }

  function draw(c: Ctx, t: number, index: number) {
    if (index === 28) sceneHold(c, t);
    else if (index === 31) sceneSeal(c, t);
    else sceneSky(c, t);
  }

  return { draw };
}

function mix(a: string, b: string, k: number) {
  const pa = [1, 3, 5].map((i) => parseInt(a.slice(i, i + 2), 16));
  const pb = [1, 3, 5].map((i) => parseInt(b.slice(i, i + 2), 16));
  return `rgb(${pa.map((v, i) => Math.round(lerp(v, pb[i], k))).join(',')})`;
}
