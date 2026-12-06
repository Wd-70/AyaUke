// 간주 1 · 3절 · 4절 · 프리 2 (장면 16~23) — 마른 억새 베이지 + 청풍(青風) 파랑 한 획. 「花吹雪」만 흰 꽃잎.
import { TAU, clamp, easeInCubic, easeOutCubic, hash, lerp, setFont, smooth } from '../../engine';
import { pencil } from '../../paint';
import { type Pose, walkPose } from '../odo/pose';
import { aya } from './figure';
import { paper, plover } from './fx';
import { COL, type Ctx, H, type Kit, type SceneFn, W, blitLayer, chunkT, screenLayer, span01, zoomAt } from './kit';

type Pt = [number, number];

const STAND_SIDE: Pose = { lean: 0.02, air: 0, la: [-0.08, 0.05], ra: [0.1, 0.18], ll: [0.04, 0.02], rl: [-0.06, -0.04], head: -0.05, fold: 0, face: 1 };
const LIE: Pose = { lean: 0, air: 0, la: [-0.5, -0.35], ra: [0.55, 0.4], ll: [-0.06, -0.03], rl: [0.07, 0.04], head: 0, fold: 0 };

/** 억새 한 포기 — 줄기 끝에 깃털 같은 이삭. (x,ground) 뿌리, len 길이, bend 바람에 휜 정도(+ 오른쪽) */
function susuki(c: Ctx, x: number, ground: number, len: number, bend: number, t: number, seed: number, color: string, alpha = 1) {
  const sway = bend + 0.08 * Math.sin(t * 1.7 + seed);
  const tip: Pt = [x + Math.sin(sway) * len, ground - Math.cos(sway) * len];
  const mid: Pt = [x + Math.sin(sway * 0.4) * len * 0.5, ground - len * 0.55];
  c.save();
  c.globalAlpha *= alpha;
  c.strokeStyle = color;
  c.lineCap = 'round';
  c.lineWidth = Math.max(1, len * 0.008);
  c.beginPath();
  c.moveTo(x, ground);
  c.quadraticCurveTo(mid[0], mid[1], tip[0], tip[1]);
  c.stroke();
  // 이삭 — 끝에서 아래로 늘어진 가는 털 여러 가닥
  const n = 14;
  c.lineWidth = Math.max(0.8, len * 0.004);
  for (let i = 0; i < n; i++) {
    const u = i / n;
    const bx = lerp(mid[0], tip[0], 0.55 + 0.45 * u);
    const by = lerp(mid[1], tip[1], 0.55 + 0.45 * u);
    const l = len * (0.12 + 0.1 * hash(seed * 31 + i));
    const a = sway + Math.PI * 0.82 + (i % 2 ? 0.35 : -0.35) + 0.15 * Math.sin(t * 2.3 + i + seed);
    c.beginPath();
    c.moveTo(bx, by);
    c.quadraticCurveTo(bx + Math.sin(a) * l * 0.5 + bend * 8, by - Math.cos(a) * l * 0.5, bx + Math.sin(a) * l + bend * 16, by - Math.cos(a) * l);
    c.stroke();
  }
  c.restore();
}

/** 꽃잎 — 흰 타원 하나. spin은 뒤집히는 정도 */
function petal(c: Ctx, x: number, y: number, r: number, rot: number, spin: number, color = '#ffffff') {
  c.save();
  c.translate(x, y);
  c.rotate(rot);
  c.scale(1, 0.35 + 0.65 * Math.abs(Math.cos(spin)));
  c.fillStyle = color;
  c.beginPath();
  c.ellipse(0, 0, r, r * 0.6, 0, 0, TAU);
  c.fill();
  c.restore();
}

/**
 * 꽃잎 시계 — 평소엔 실제 시간과 같고, 프리 2 반주가 멈추는 동안(stop2~chorus2)만 rate배로 느리게 흐른다.
 * 빠르기가 smoothstep으로 이어서 바뀌도록 적분해 둔 것(뚝 떨어지거나 튀지 않게).
 * a~b: 느려짐, b~c: 느린 채, c~d: 다시 빨라짐
 */
function slowClock(t: number, a: number, b: number, c: number, d: number, rate: number) {
  const F = (u: number) => u * u * u - (u * u * u * u) / 2; // ∫ smoothstep
  let dip: number; // ∫(느려진 정도 0→1)
  if (t < a) dip = 0;
  else if (t < b) dip = (b - a) * F((t - a) / (b - a));
  else if (t < c) dip = (b - a) / 2 + (t - b);
  else if (t < d) {
    const u = (t - c) / (d - c);
    dip = (b - a) / 2 + (c - b) + (d - c) * (u - F(u));
  } else dip = (b - a) / 2 + (c - b) + (d - c) / 2;
  return t - (1 - rate) * dip;
}

/** 꽃보라 한 판 — clk(꽃잎 시계)로 흐른다. 20·21번이 같은 함수·같은 시계라 장면이 바뀌어도 꽃잎 빠르기가 이어진다 */
function petalField(c: Ctx, clk: number, n: number, keep = n, fade = 0) {
  for (let i = 0; i < n; i++) {
    const sp = 40 + 90 * hash(i * 5);
    const x = ((((hash(i) * W + clk * sp + Math.sin(clk + i) * 30) % (W + 40)) + W + 40) % (W + 40)) - 20;
    const y = ((((hash(i * 3) * H + clk * sp * 0.6) % (H + 40)) + H + 40) % (H + 40)) - 20;
    c.globalAlpha = i < keep ? 1 : 1 - fade;
    if (c.globalAlpha <= 0) continue;
    petal(c, x, y, 5 + 4 * hash(i * 7), clk * 2 + i, clk * 3 + i, i % 5 ? '#fbfaf6' : '#f6e3e6');
  }
  c.globalAlpha = 1;
}

export function scenes3(kit: Kit): Record<string, SceneFn> {
  const trainLayer = screenLayer();
  /** 꽃잎 시계 — 반주가 멈추기 조금 전부터 0.9초에 걸쳐 0.12배로 느려지고, 후렴 2 직전 0.6초에 걸쳐 되돌아온다 */
  const petalClock = (t: number) => {
    const C = kit.cues();
    return slowClock(t, C.stop2 - 0.3, C.stop2 + 0.6, C.chorus2 - 0.6, C.chorus2, 0.12);
  };
  /** 물결 대신 봄꽃 무늬 천(21) — 2번 천과 같은 방식, 연분홍 바탕에 흰 꽃 */
  function flowerCloth(c: Ctx, anchor: Pt, w: number, h: number, rot: number, bend: number, t: number, flutter: number, shred: number) {
    const at = (u: number, v: number): Pt => {
      const a = rot + bend * Math.pow(v, 1.15) + flutter * 0.28 * v * Math.sin(t * 4.2 - v * 4 + u * 1.5);
      const x = u * (w / 2) * (1 + 0.25 * v);
      const y = v * h;
      return [anchor[0] + x * Math.cos(a) - y * Math.sin(a), anchor[1] + x * Math.sin(a) + y * Math.cos(a)];
    };
    c.save();
    c.globalAlpha *= 1 - shred;
    const N = 10;
    c.beginPath();
    for (let i = 0; i <= N; i++) c.lineTo(...at(-1 + (2 * i) / N, 0));
    for (let i = 1; i <= N; i++) c.lineTo(...at(1, i / N));
    for (let i = N - 1; i >= 0; i--) c.lineTo(...at(-1 + (2 * i) / N, 1));
    for (let i = N - 1; i >= 1; i--) c.lineTo(...at(-1, i / N));
    c.closePath();
    c.fillStyle = '#f6e3e6';
    c.fill();
    c.strokeStyle = COL.ink;
    c.lineWidth = 2;
    c.stroke();
    c.clip();
    for (let i = 0; i < 18; i++) {
      const p = at(-0.9 + (i % 4) * 0.6, 0.1 + Math.floor(i / 4) * 0.22);
      for (let k = 0; k < 5; k++) petal(c, p[0] + Math.cos((k / 5) * TAU) * 7, p[1] + Math.sin((k / 5) * TAU) * 7, 6, (k / 5) * TAU, 0);
    }
    c.restore();
  }

  return {
    /** 16 간주 1 — 완행열차 창가: 창틀은 고정, 바다 → 들 → 억새가 흘러가고 창유리에 원본 아야가 비친다 */
    train(c: Ctx, f) {
      const { t, age, dur, video } = f;
      const bob = 2 * Math.sin(kit.beat().pos(t) * Math.PI); // 레일 이음매마다 살짝 덜컹
      // 바깥 풍경 — 앞(가까운 것)일수록 빨리 흐른다. 바다 → 들 → 억새
      const u = age / dur;
      const sea = 1 - smooth(span01(u, 0.25, 0.42));
      const reeds = smooth(span01(u, 0.58, 0.78));
      const WX = 250;
      const WY = 110 + bob;
      const WW = 780;
      const WH = 380;
      c.fillStyle = '#e7dcc2';
      c.fillRect(0, 0, W, H);
      c.save();
      c.beginPath();
      c.roundRect(WX, WY, WW, WH, 28);
      c.clip();
      const sky = c.createLinearGradient(0, WY, 0, WY + WH);
      sky.addColorStop(0, '#dfeaf3');
      sky.addColorStop(1, '#f6f1e3');
      c.fillStyle = sky;
      c.fillRect(WX, WY, WW, WH);
      const horizon = WY + WH * 0.55;
      // 먼 산
      c.fillStyle = '#b8c9d9';
      c.beginPath();
      c.moveTo(WX, horizon);
      for (let x = 0; x <= WW; x += 20) c.lineTo(WX + x, horizon - 40 - 30 * Math.sin((x + age * 12) * 0.008) - 18 * Math.sin((x + age * 12) * 0.021));
      c.lineTo(WX + WW, horizon);
      c.fill();
      // 바다(앞쪽 절반) — 잔물결 선
      if (sea > 0) {
        c.globalAlpha = sea;
        c.fillStyle = '#9fc4e2';
        c.fillRect(WX, horizon, WW, WH);
        c.strokeStyle = '#ffffff';
        c.lineWidth = 1.5;
        for (let i = 0; i < 26; i++) {
          const y = horizon + 8 + (i % 9) * 18;
          const x = WX + ((hash(i) * WW - age * (40 + (i % 9) * 18)) % WW + WW) % WW;
          c.beginPath();
          c.moveTo(x, y);
          c.lineTo(x + 26, y);
          c.stroke();
        }
        c.globalAlpha = 1;
      }
      // 들(초록빛 베이지 띠)
      if (sea < 1) {
        c.globalAlpha = 1 - sea;
        c.fillStyle = '#c9cf9f';
        c.fillRect(WX, horizon, WW, WH);
        c.fillStyle = '#b4bd86';
        for (let i = 0; i < 6; i++) c.fillRect(WX, horizon + 14 + i * 32, WW, 6);
        c.globalAlpha = 1;
      }
      // 억새 — 창 아래쪽을 빠르게 스침
      if (reeds > 0) {
        for (let i = 0; i < 26; i++) {
          const x = WX + ((i * 47 - age * 260) % (WW + 120) + WW + 120) % (WW + 120) - 60;
          susuki(c, x, WY + WH + 20, 150 + hash(i) * 90, -0.35, t, i, COL.reedDeep, reeds);
        }
      }
      // 가까운 전봇대 — 가끔 휙
      for (let k = 0; k < 2; k++) {
        const x = WX + ((k * 900 - age * 700) % 1400 + 1400) % 1400 - 200;
        c.fillStyle = '#6d6a63';
        c.fillRect(x, WY, 14, WH);
      }
      // 창유리에 비친 원본 아야 — 옅게(반사). 지난 화면이 아니라 늘 지금 화면.
      // 위아래는 창틀에 닿아 잘리고, 좌우는 가장자리로 갈수록 투명해져 유리에 스며든다(오프스크린에 그려 가로 그라데이션으로 지움)
      const RX = WX + WW * 0.04;
      const RW = WW * 0.5;
      const [rcv, rg] = trainLayer(c);
      if (kit.footage(rg, video, RX, WY, RW, WH)) {
        const fade = rg.createLinearGradient(RX, 0, RX + RW, 0);
        fade.addColorStop(0, 'rgba(0,0,0,0)');
        fade.addColorStop(0.3, 'rgba(0,0,0,1)');
        fade.addColorStop(0.7, 'rgba(0,0,0,1)');
        fade.addColorStop(1, 'rgba(0,0,0,0)');
        rg.globalCompositeOperation = 'destination-in';
        rg.fillStyle = fade;
        rg.fillRect(RX - 2, WY - 2, RW + 4, WH + 4);
        c.globalAlpha = 0.32;
        c.globalCompositeOperation = 'luminosity';
        blitLayer(c, rcv);
        c.globalCompositeOperation = 'source-over';
        c.globalAlpha = 1;
      }
      c.restore();
      // 창틀·좌석 등받이
      c.strokeStyle = '#8c7b5c';
      c.lineWidth = 16;
      c.beginPath();
      c.roundRect(WX, WY, WW, WH, 28);
      c.stroke();
      c.fillStyle = '#b79f73';
      c.fillRect(WX - 40, WY + WH + 18, WW + 80, 16);
      c.fillStyle = '#7d6a4c';
      c.beginPath();
      c.roundRect(-40, 300 + bob, 170, 460, 40);
      c.fill();
      c.beginPath();
      c.roundRect(W - 130, 300 + bob, 170, 460, 40);
      c.fill();
      // 마디 표시(구석의 작은 숫자) — 간주 여덟 마디를 세어 감
      const bar = Math.floor(kit.beat().pos(t) / 4) - 45;
      c.fillStyle = 'rgba(42,38,32,0.55)';
      setFont(c, 18, kit.fonts.hand, 600);
      c.textAlign = 'right';
      c.fillText(`${Math.max(1, bar)} / 8`, W - 30, H - 24);
    },

    /** 17 「すすきの中に立っている」 — 가까운 억새 사이에 선 아야, 지평선 위에 명조 가사가 한 단어씩 */
    susuki(c: Ctx, f) {
      const { t } = f;
      paper(c, COL.reed, 0.5);
      const G = 560;
      pencil(c, [[-10, G], [W + 10, G]], 1, { width: 1.6, color: COL.reedDeep, seed: 31, alpha: 0.7 });
      for (let i = 0; i < 30; i++) susuki(c, hash(i * 3) * W, G + 2, 80 + hash(i) * 60, -0.15, t, i + 50, COL.reedDeep, 0.45);
      aya(c, 640, G + 4, 300, STAND_SIDE, { t, wind: -0.35, flip: true });
      // 앞의 큰 억새 — 화면 아래에서 솟아 아야 앞을 스친다
      for (let i = 0; i < 7; i++) {
        const x = 120 + i * 170 + Math.sin(i * 2.1) * 40;
        susuki(c, x, H + 30, 380 + hash(i * 5) * 160, -0.25 + 0.05 * Math.sin(t + i), t, i, '#8a7546', 0.95);
      }
      // 지평선 위 가사 — 한 단어씩 놓인다(장면이 가사를 그리므로 아래 자막의 일본어는 숨김)
      const line = kit.lines()[18];
      const xs = [380, 820];
      line.ja.forEach((ch, i) => {
        const k = span01(t, ch.t - 0.05, ch.t + 0.5);
        if (k <= 0) return;
        c.save();
        c.globalAlpha = k;
        c.fillStyle = '#2a2620';
        c.textAlign = 'center';
        c.translate(xs[i] ?? 640, G - 300 + (1 - easeOutCubic(k)) * 10);
        c.transform(1, 0, -0.18, 1, 0, 0); // 기울인 명조
        setFont(c, 58, kit.fonts.ja, 600);
        c.fillText(ch.text.trim(), 0, 0);
        c.restore();
      });
    },

    /** 18 「ふいに吹く青風 雲の稜線」 — 파란 붓 한 획이 가로지르고, 그 선이 그대로 구름 능선이 된다 */
    blueGust(c: Ctx, f) {
      const { t, age } = f;
      paper(c, COL.reed, 0.5);
      const ridgeAt = chunkT(kit.lines(), 20, 1); // 雲の稜線
      const G = 600;
      // 붓 한 획 — 왼쪽에서 오른쪽으로 0.8초에 긋는다
      const sweep = easeOutCubic(clamp(age / 0.8));
      const toRidge = smooth(span01(t, ridgeAt - 0.4, ridgeAt + 0.8));
      const pts: Pt[] = [];
      for (let i = 0; i <= 40; i++) {
        const u = i / 40;
        const x = -40 + u * (W + 80);
        const gust = 300 + Math.sin(u * 5 + 0.6) * 60;
        const ridge = 300 - 70 * Math.exp(-(((u - 0.3) / 0.12) ** 2)) - 110 * Math.exp(-(((u - 0.62) / 0.15) ** 2)) - 40 * Math.sin(u * 23) * u * (1 - u);
        pts.push([x, lerp(gust, ridge, toRidge)]);
      }
      // 능선 아래를 옅은 파랑으로 채움(구름 덩어리)
      if (toRidge > 0) {
        c.save();
        c.globalAlpha = 0.35 * toRidge;
        c.fillStyle = COL.aoKaze;
        c.beginPath();
        c.moveTo(-40, H);
        pts.forEach(([x, y]) => c.lineTo(x, y));
        c.lineTo(W + 40, H);
        c.closePath();
        c.fill();
        c.restore();
      }
      pencil(c, pts, sweep, { width: 9, color: COL.aoKaze, seed: 8, passes: 3, jitter: 2.2 });
      // 땅과 억새 — 붓이 지나가는 순간 한꺼번에 눕는다
      c.fillStyle = COL.reed;
      c.fillRect(0, G, W, H - G);
      const gustBend = 0.75 * Math.exp(-Math.max(0, age - 0.5) * 1.2) * smooth(clamp(age / 0.6));
      for (let i = 0; i < 40; i++) susuki(c, hash(i * 7) * W, G + 4, 120 + hash(i) * 120, -0.1 + gustBend, t, i + 90, COL.reedDeep, 0.9);
      aya(c, 300, G + 4, 260, STAND_SIDE, { t, wind: 0.2 + gustBend });
    },

    /** 19 「私このまま死んでしまいそうだな」 — 풀밭에 누운 아야를 바로 위에서. 풀만 바람에 살랑 */
    lyingDown(c: Ctx, f) {
      const { t, age, dur } = f;
      // 끝까지 같은 빠르기로 물러난다(끝에서 감속해 멈추지 않게)
      const z = lerp(1.3, 1.0, clamp(age / dur));
      zoomAt(c, z, 640, 360, () => {
        paper(c, '#cdbf94', 0.5);
        // 위에서 본 풀 — 짧은 획이 사방으로, 바람에 한쪽으로 살랑
        c.strokeStyle = '#a8915e';
        c.lineCap = 'round';
        c.lineWidth = 2;
        for (let i = 0; i < 420; i++) {
          const x = hash(i * 3) * W;
          const y = hash(i * 7) * H;
          const a = hash(i * 11) * TAU;
          const l = 10 + hash(i) * 14;
          const sw = 0.25 * Math.sin(t * 1.2 + x * 0.01);
          c.globalAlpha = 0.5;
          c.beginPath();
          c.moveTo(x, y);
          c.lineTo(x + Math.cos(a + sw) * l, y + Math.sin(a + sw) * l);
          c.stroke();
        }
        c.globalAlpha = 1;
        // 누운 아야(키 420) — 화면을 -90° 돌려 그린다(그림의 위쪽 = 화면 왼쪽, 머리가 왼쪽)
        c.save();
        c.translate(640, 360);
        c.rotate(-Math.PI / 2);
        c.translate(-640, -360);
        // 머리카락이 머리 둘레로 부채처럼 퍼진다(그림 좌표로 머리 위쪽 반원)
        const headY = 570 - 0.9 * 420;
        const fan = c.createRadialGradient(640, headY, 20, 640, headY, 170);
        fan.addColorStop(0, '#c4aef4');
        fan.addColorStop(1, '#8d9ee6');
        c.fillStyle = fan;
        c.beginPath();
        // 둥근 물결 테두리(가닥 끝이 부드럽게 굽이침) — 점 사이를 곡선으로 잇는다
        const rim: Pt[] = [];
        for (let i = 0; i <= 12; i++) {
          const a = Math.PI * (1.02 + 0.96 * (i / 12));
          const r = 128 + 14 * Math.sin(i * 1.9 + t * 0.6);
          rim.push([640 + Math.cos(a) * r * 1.12, headY + 10 + Math.sin(a) * r]);
        }
        c.moveTo(640 - 70, headY + 40);
        c.lineTo(rim[0][0], rim[0][1]);
        for (let i = 1; i < rim.length; i++) {
          const m: Pt = [(rim[i - 1][0] + rim[i][0]) / 2, (rim[i - 1][1] + rim[i][1]) / 2];
          c.quadraticCurveTo(rim[i - 1][0], rim[i - 1][1], m[0], m[1]);
        }
        c.lineTo(rim[rim.length - 1][0], rim[rim.length - 1][1]);
        c.lineTo(640 + 70, headY + 40);
        c.closePath();
        c.fill();
        c.strokeStyle = COL.ink;
        c.lineWidth = 2.4;
        c.stroke();
        // 머릿결 — 머리에서 가장자리로 퍼지는 가는 선
        c.strokeStyle = '#8d9ee6';
        c.lineWidth = 1.6;
        c.lineCap = 'round';
        for (let i = 0; i < 9; i++) {
          const a = Math.PI * (1.12 + 0.76 * (i / 8));
          const r0 = 60;
          const r1 = 110 + 10 * Math.sin(i * 1.9 + t * 0.6);
          c.beginPath();
          c.moveTo(640 + Math.cos(a) * r0, headY + 10 + Math.sin(a) * r0);
          c.quadraticCurveTo(640 + Math.cos(a + 0.12) * (r0 + r1) * 0.5 * 1.1, headY + 10 + Math.sin(a + 0.12) * (r0 + r1) * 0.5, 640 + Math.cos(a) * r1 * 1.1, headY + 10 + Math.sin(a) * r1);
          c.stroke();
        }
        aya(c, 640, 570, 420, LIE, { t, wind: 0 });
        c.restore();
      });
    },

    /** 20 「風がおもてで呼んでいる / 泣いている」 — 0번의 창을 바깥에서, 커튼이 밖으로 부푼다 */
    windowOut(c: Ctx, f) {
      const { t, age } = f;
      paper(c, COL.reed, 0.5);
      c.save();
      c.translate(640, 335);
      c.scale(1 + age * 0.025, 1 + age * 0.025);
      c.translate(-640, -335);
      // 집 벽(판자) + 창 — 안은 어둡다
      c.fillStyle = '#e8dcc0';
      c.fillRect(180, 60, 920, 600);
      c.strokeStyle = 'rgba(138,117,70,0.35)';
      c.lineWidth = 2;
      for (let y = 90; y < 660; y += 34) {
        c.beginPath();
        c.moveTo(180, y);
        c.lineTo(1100, y);
        c.stroke();
      }
      const WX = 430;
      const WY = 170;
      const WW = 420;
      const WH = 330;
      c.fillStyle = COL.room;
      c.fillRect(WX, WY, WW, WH);
      c.strokeStyle = '#8c7b5c';
      c.lineWidth = 12;
      c.strokeRect(WX, WY, WW, WH);
      // 밖으로 부푸는 커튼 — 아래 자락이 창 밖으로 나와 바람에 날림(오른쪽으로)
      const puff = 0.55 + 0.45 * Math.sin(age * 1.7) * Math.sin(age * 0.6 + 1);
      c.fillStyle = 'rgba(251,250,246,0.92)';
      c.beginPath();
      c.moveTo(WX + 20, WY + 10);
      c.lineTo(WX + WW - 20, WY + 10);
      const tipX = WX + WW + 140 * puff;
      const tipY = WY + WH + 40 - 60 * puff;
      c.bezierCurveTo(WX + WW + 30, WY + 80, tipX + 20 * Math.sin(t * 3), tipY - 120, tipX, tipY);
      for (let i = 0; i <= 6; i++) {
        const u = i / 6;
        c.lineTo(lerp(tipX, WX + 60, u), lerp(tipY, WY + WH + 30, u) + Math.sin(u * 9 + t * 4) * 10);
      }
      c.bezierCurveTo(WX + 20, WY + WH, WX + 10, WY + 120, WX + 20, WY + 10);
      c.closePath();
      c.fill();
      c.strokeStyle = 'rgba(143,155,176,0.5)';
      c.lineWidth = 2;
      c.stroke();
      // 날리는 억새 이삭 털·꽃잎 몇 개
      for (let i = 0; i < 14; i++) {
        const x = ((hash(i) * W + age * (180 + 80 * hash(i * 3))) % (W + 100)) - 50;
        const y = 120 + hash(i * 5) * 420 + Math.sin(t * 2 + i) * 18;
        petal(c, x, y, 5, t * 2 + i, t * 3 + i, '#fbfaf6');
      }
      c.fillStyle = COL.ink;
      c.beginPath();
      c.arc(WX + WW / 2, WY + WH + 2, 6, 0, TAU);
      c.fill();
      c.restore();
    },

    /** 21 「さぁ行こう東風を脱いで」 — 2번과 거울 구도, 봄꽃 무늬 천이 반대쪽(오른쪽)으로 날아가 꽃잎으로 흩어짐 */
    eastCloth(c: Ctx, f) {
      const { t, span } = f;
      paper(c, COL.reed, 0.5);
      const release = chunkT(kit.lines(), 24, 1); // 東風を脱いで
      const wind = 0.55 + 0.15 * Math.sin(t * 1.3);
      pencil(c, [[0, 612], [W, 612]], 1, { width: 2.4, color: COL.ink, seed: 15 });
      pencil(c, [[980, 120], [980, 612]], 1, { width: 3, color: COL.inkSoft, seed: 16 });
      pencil(c, [[810, 120], [980, 120]], 1, { width: 3, color: COL.inkSoft, seed: 17 });
      pencil(c, [[810, 120], [810, 612]], 1, { width: 3, color: COL.inkSoft, seed: 18 });
      c.fillStyle = 'rgba(43,74,122,0.06)';
      c.fillRect(980, 0, W - 980, 612);
      const walk = Math.max(0, t - release + 0.2);
      const pose = walk > 0 ? walkPose(walk * Math.PI * 2) : STAND_SIDE;
      const ax = 880 - walk * 70;
      const h = 380;
      aya(c, ax, 612, h, pose, { t, wind, flip: true });
      const fly = Math.max(0, t - release);
      const k = easeInCubic(clamp(fly / Math.max(0.5, span.end - release)));
      const lift = easeOutCubic(clamp(fly / 0.7));
      const neck: Pt = [ax + 0.01 * h, 612 - 0.79 * h];
      const anchor: Pt = [neck[0] + lift * 150 + k * 420, neck[1] - lift * 150 - k * 140];
      const shred = smooth(span01(fly, 1.6, 2.6));
      flowerCloth(c, anchor, 0.13 * h * (1 + 1.2 * lift), 0.34 * h, lerp(0, -0.9, lift), -wind * 1.25 * (1 - 0.3 * lift), t, 0.5 + 0.5 * lift, shred);
      // 천이 꽃잎으로 흩어짐 — 다음 장면의 꽃보라로
      if (shred > 0) {
        for (let i = 0; i < 40; i++) {
          const a = hash(i) * TAU;
          const d = shred * (60 + 260 * hash(i * 3));
          petal(c, anchor[0] + Math.cos(a) * d + shred * 200, anchor[1] + Math.sin(a) * d * 0.6 + 60, 7, t * 3 + i, t * 4 + i, i % 3 ? '#fbfaf6' : '#f6e3e6');
        }
      }
    },

    /** 22 「千鳥足の二人 俯瞰一面の花吹雪」 — 내려다본 땅에 지그재그 선 두 개가 얽히며 가고, 흰 꽃보라가 덮는다 */
    twoPaths(c: Ctx, f) {
      const { t, age, dur } = f;
      paper(c, COL.reed, 0.55);
      const storm = chunkT(kit.lines(), 25, 2); // 花吹雪
      const k = clamp(age / (dur - 0.5));
      const path = (phase: number, x0: number): Pt[] => {
        const out: Pt[] = [];
        for (let i = 0; i <= 40; i++) {
          const u = i / 40;
          out.push([x0 + Math.sin(u * 7 + phase) * 120 + (i % 2 ? -12 : 12), lerp(H + 40, -40, u)]);
        }
        return out;
      };
      pencil(c, path(0, 600), k, { width: 3.2, color: COL.ink, seed: 21 });
      pencil(c, path(Math.PI, 680), k, { width: 3.2, color: COL.aoKaze, seed: 22 });
      // 꽃보라 — 「花吹雪」에서 확 늘어난다
      const n = Math.round(lerp(30, 220, smooth(span01(t, storm - 0.6, storm + 0.6))));
      petalField(c, petalClock(t), n);
    },

    /** 23 「たぶんあなたも生きている」 — 두 선이 나란히. 반주가 멈춘 2초엔 꽃잎이 아주 천천히 떠 있다(정지가 아님) */
    youAlive(c: Ctx, f) {
      const { t, age, dur } = f;
      const z = lerp(1.08, 1.0, smooth(clamp(age / dur)));
      // 멈춘 동안 시간이 느리게 흐른다 — 꽃잎 시계(빠르기가 이어져서 줄어든다)
      const pt = petalClock(t);
      zoomAt(c, z, 640, 360, () => {
        paper(c, COL.reed, 0.55);
        for (const [x0, color, seed] of [[600, COL.ink, 31], [680, COL.aoKaze, 32]] as const) {
          const pts: Pt[] = [];
          for (let i = 0; i <= 30; i++) pts.push([x0 + (i % 2 ? -8 : 8), lerp(H + 40, -40, i / 30)]);
          pencil(c, pts, 1, { width: 3, color, seed });
        }
        // 앞 장면의 꽃보라(220장)를 그대로 이어받아, 처음 3초에 걸쳐 70장만 남기고 옅어진다
        petalField(c, pt, 220, 70, smooth(clamp(age / 3)));
      });
      // 물떼새 둘 — 두 선 끝에 나란히
      plover(c, 600, 160, 34, -Math.PI / 2, 0.2 * Math.sin(pt * 4), COL.ink);
      plover(c, 680, 150, 34, -Math.PI / 2, 0.2 * Math.sin(pt * 4 + 1), COL.aoKaze);
    },
  };
}
