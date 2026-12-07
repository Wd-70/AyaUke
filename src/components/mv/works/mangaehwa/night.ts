// 만개화 — 간주1·2절(장면 11~15): 밤 쪽빛 + 반딧불. 꽃잎 → 빛 → 꽃잎으로 모양을 이어받는 구간.
// 한 장의 밤 풍경(땅·매화 다섯 그루·낮게 뜬 달) 위를 카메라가 움직인다:
//   11 땅 가까이 — 꽃잎이 떨어져 땅에 닿는 순간 반딧불이 되어 떠오름
//   12 와이드 — 달빛 아래 다섯 그루, 한 그루씩 먹이 바래 사라지고 한 그루만 남음
//   13 남은 나무 아래 앉은 아야의 달빛 역광 실루엣 · 여백에 「홀로」
//   14 올려다봄 — 풀숲의 반딧불이 한꺼번에 일어나 아야 둘레를 감아 오름
//   15 밤하늘 — 반딧불이 모여 빛으로 된 매화 가지(후렴2 첫 화면의 그 가지 모양) → 드럼 킥에 먹 가지가 이어받음
import { TAU, clamp, easeOutCubic, hash, lerp, setFont } from '../../engine';
import { WHITE_PLUM, type Plum, drawPlum, growPlum } from '../../branch';
import { drawBlurred, petalStack } from '../../depth';
import { BAR } from './timeline';
import { type Ctx, H, NIGHT, type Sheets, type SheetFonts, W, chunkT } from './sheets';
import { POSE, figure } from './figure';
import { joints } from '../odo/pose';

type Pt = [number, number];
const GROUND = 560;
const SKY_TOP = '#121a33';
/** 남은 한 그루와 그 아래 아야, 그 뒤에 낮게 뜬 달(세계 좌표) */
const LAST_TREE_X = 1150;
const AYA_AT: Pt = [1062, GROUND];
const AYA_H = 140;
const MOON: Pt = [1092, 468];
const MOON_R = 96;

export function createNight(sheets: Sheets, fonts: SheetFonts) {
  const voice = sheets.voice;
  const K = () => sheets.keys();

  // ── 재료 ────────────────────────────────────────
  const TREES: { p: Plum; x: number; fade: number }[] = [
    { x: 170, seed: 51, len: 330, dir: -1.75, fade: 0 },
    { x: 500, seed: 52, len: 370, dir: -1.35, fade: 2 },
    { x: 800, seed: 53, len: 310, dir: -1.95, fade: 3 },
    { x: LAST_TREE_X, seed: 54, len: 400, dir: -1.45, fade: -1 },
    { x: 1500, seed: 55, len: 340, dir: -1.7, fade: 1 },
  ].map((o) => ({
    x: o.x,
    fade: o.fade,
    p: growPlum({ seed: o.seed, root: [o.x, GROUND + 6], dir: o.dir, length: o.len, width: 15, depth: 3, flowers: 0.55, flowerSize: 15, shoots: 0.4 }),
  }));
  const BLADES = Array.from({ length: 340 }, (_, i) => ({ x: -500 + hash(i * 3.1) * 2600, h: 8 + hash(i * 7.7) * 26, lean: (hash(i * 1.3) - 0.5) * 0.6 }));

  let glow: HTMLCanvasElement | null = null;
  function glowSprite() {
    if (glow) return glow;
    glow = document.createElement('canvas');
    glow.width = glow.height = 64;
    const g = glow.getContext('2d')!;
    const r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    r.addColorStop(0, 'rgba(255,253,225,1)');
    r.addColorStop(0.16, 'rgba(240,246,170,0.95)');
    r.addColorStop(0.4, 'rgba(232,240,154,0.35)');
    r.addColorStop(1, 'rgba(232,240,154,0)');
    g.fillStyle = r;
    g.fillRect(0, 0, 64, 64);
    return glow;
  }
  function firefly(c: Ctx, x: number, y: number, r: number, a: number) {
    if (a <= 0.01) return;
    c.globalAlpha = a;
    c.drawImage(glowSprite(), x - r * 2, y - r * 2, r * 4, r * 4);
  }

  // ── 카메라 ─────────────────────────────────────
  function camRaw(t: number): [number, number, number] {
    const k = K();
    const s = k.s;
    const keys: [number, number, number, number][] = [
      [s[11], 420, 468, 1.6],
      [s[12] - 0.5, 560, 470, 1.4],
      [s[12] + 2.5, 840, 380, 0.82],
      [s[13] - 0.6, 900, 390, 0.86],
      [s[13] + 1, 1090, 440, 1.3],
      [s[14], 1095, 410, 1.32],
      [s[15] - 0.5, 1100, 120, 1.12],
      [s[15] + 3, 1100, -240, 1],
      [k.drums, 1100, -330, 1],
    ];
    return [1, 2, 3].map((j) => sheets.piecewise(keys.map((q) => [q[0], q[j]] as const), t)) as [number, number, number];
  }
  function cam(t: number): [number, number, number] {
    let x = 0;
    let y = 0;
    let z = 0;
    const n = 13;
    for (let i = 0; i < n; i++) {
      const [a, b, cz] = camRaw(t + ((i / (n - 1)) * 2 - 1) * 1.5);
      x += a / n;
      y += b / n;
      z += cz / n;
    }
    return [x, y, z];
  }

  // ── 장면 11: 떨어지는 꽃잎 → 반딧불 ──────────────
  const PETALS = 16;
  function petalPath(i: number, t: number): { p: Pt; landed: number } | null {
    const k = K();
    const t0 = k.s[11] + 0.3 + i * 0.6;
    if (t < t0) return null;
    const x0 = 160 + hash(i * 5.3) * 560;
    const y0 = 220 + hash(i * 2.9) * 120;
    const fall = 2.4 + hash(i * 1.7) * 0.8;
    const age = t - t0;
    const land: Pt = [x0 + fall * 22, GROUND + 4 + hash(i * 9.1) * 22];
    if (age < fall) {
      const u = age / fall;
      return { p: [x0 + age * 22 + Math.sin(age * 2.4 + i) * 16, lerp(y0, land[1], u * u * 0.35 + u * 0.65)], landed: -1 };
    }
    return { p: land, landed: age - fall };
  }
  /** 땅에 닿은 꽃잎이 바뀐 반딧불 — 위로 떠오르며 천천히 헤맴(끝까지 남음) */
  function petalFly(i: number, since: number, land: Pt): Pt {
    const up = since * 16 + (1 - Math.exp(-since * 1.5)) * 26;
    return [land[0] + Math.sin(since * 0.7 + i * 1.9) * 28 + since * 5, land[1] - up];
  }

  // ── 장면 14: 풀숲에서 한꺼번에 일어나 아야 둘레를 감아 오름 ──
  const RISE = 64;
  function risePos(i: number, t: number): { p: Pt; front: number; a: number } | null {
    const k = K();
    const st = k.s[14] - 0.4 + hash(i * 3.7) * 2.6;
    const age = t - st;
    if (age < 0) return null;
    const a0 = hash(i * 1.9) * TAU;
    const r0 = 70 + hash(i * 4.4) * 220;
    // 처음엔 제자리 풀숲에서 깜빡이다 감아 오르며 반지름이 줄어듦
    const ang = a0 + age * (0.9 + hash(i) * 0.6);
    const r = r0 * lerp(1, 0.45, clamp(age / 6));
    const y = GROUND - 4 - age * (34 + hash(i * 8.8) * 30) - (1 - Math.exp(-age * 2)) * 10;
    const front = Math.sin(ang);
    // 장면 15에서 하늘의 빛 가지로 모여 가며 사라짐(가운데에 뭉쳐 남지 않게)
    const gone = clamp((t - k.s[15] - hash(i * 2.2) * 2.5) / 1.2);
    return { p: [AYA_AT[0] + 20 + Math.cos(ang) * r, y + front * 18 - gone * 120], front, a: clamp(age / 0.6) * (1 - gone) };
  }

  // ── 장면 15: 빛 가지 — 후렴2 첫 화면의 그 가지 모양(화면 좌표) ──
  let starsFor = NaN;
  /** order: 먹 가지(T3)가 자라 이 점에 닿는 grow2 값 */
  let STARS: { p: Pt; twig: number; big: boolean; order: number }[] = [];
  let LINKS: [number, number][] = [];
  function stars() {
    const k = K();
    if (starsFor === k.drums) return STARS;
    starsFor = k.drums;
    const [cx, cy] = sheets.cam2(k.drums + BAR * 0.6);
    const pts: { p: Pt; twig: number; big: boolean; order: number }[] = [];
    const links: [number, number][] = [];
    sheets.T3.twigs.forEach((tw, ti) => {
      if (tw.depth > 1) return;
      let acc = 0;
      let prev = -1;
      for (let i = 1; i < tw.pts.length; i++) {
        const a = tw.pts[i - 1];
        const b = tw.pts[i];
        const d = Math.hypot(b[0] - a[0], b[1] - a[1]);
        for (let s = acc; s < d; s += 34) {
          const p: Pt = [lerp(a[0], b[0], s / d) - cx, lerp(a[1], b[1], s / d) - cy];
          if (p[0] < -20 || p[0] > W + 20 || p[1] < -20 || p[1] > H + 20) continue;
          pts.push({ p, twig: ti, big: false, order: tw.born + (tw.done - tw.born) * ((i - 1 + s / d) / (tw.pts.length - 1)) });
          if (prev >= 0) links.push([prev, pts.length - 1]);
          prev = pts.length - 1;
        }
        acc = (acc + Math.ceil((d - acc) / 34) * 34) - d;
      }
    });
    for (const b of sheets.T3.blossoms) {
      const p: Pt = [b.x - cx, b.y - cy];
      if (b.bud || p[0] < 0 || p[0] > W || p[1] < 0 || p[1] > H) continue;
      pts.push({ p, twig: -1, big: true, order: b.born });
    }
    // 밑동에서 끝으로 차례로 모이게(붓이 긋는 순서)
    const idx = pts.map((_, i) => i).sort((a, b) => pts[a].order - pts[b].order);
    const rank = new Map(idx.map((v, r) => [v, r]));
    STARS = idx.map((i) => pts[i]);
    LINKS = links.map(([a, b]) => [rank.get(a)!, rank.get(b)!]);
    return STARS;
  }
  function starArrive(i: number, n: number) {
    const k = K();
    return k.s[15] + 0.8 + (i / Math.max(1, n)) * Math.max(2, k.drums - k.s[15] - 2.6);
  }
  /**
   * 빛 가지 — alpha 전체 농도, t에 따라 반딧불이 아래에서 날아와 자리 잡고 별자리 선이 이어짐.
   * grow가 있으면(후렴2) 먹 가지가 자라 그 점에 닿는 순간 반딧불이 한 번 커졌다 먹 속으로 스며든다 — 빛 가지가 그대로 먹 가지가 된다.
   * off는 후렴2 카메라가 움직인 만큼(별은 후렴2 첫 화면 기준 자리라서). 예전엔 먹이 닿기 전에 별이 한꺼번에 사라져
   * 먹 가지가 별자리와 다른 길로 가는 것처럼 보였다(2026-12-07 사용자)
   */
  function lightBranch(c: Ctx, t: number, alpha: number, off: Pt = [0, 0], grow: number | null = null) {
    const st = stars();
    const n = st.length;
    // 먹이 닿은 정도(0 아직 ~ 1 다 스며듦) — 한 점이 약 1초에 걸쳐(grow2는 1초에 약 0.03 자람)
    const conv = (i: number) => (grow === null ? 0 : clamp((grow - st[i].order) / 0.03));
    c.save();
    // 별자리 선(두 점이 다 도착한 뒤)
    c.strokeStyle = 'rgba(240,246,190,1)';
    c.lineWidth = 1.2;
    c.lineCap = 'round';
    for (const [a, b] of LINKS) {
      const k = clamp((t - Math.max(starArrive(a, n), starArrive(b, n))) / 0.5);
      if (k <= 0) continue;
      const gone = Math.max(conv(a), conv(b));
      if (gone >= 1) continue;
      c.globalAlpha = alpha * 0.35 * k * (1 - gone);
      c.beginPath();
      c.moveTo(st[a].p[0] + off[0], st[a].p[1] + off[1]);
      c.lineTo(lerp(st[a].p[0], st[b].p[0], k) + off[0], lerp(st[a].p[1], st[b].p[1], k) + off[1]);
      c.stroke();
    }
    const lv = voice.levelSmooth(t, 0.4);
    st.forEach((s, i) => {
      const at = starArrive(i, n);
      const fly = 2.2;
      const u = clamp((t - (at - fly)) / fly);
      if (u <= 0) return;
      const cv = conv(i);
      if (cv >= 1) return;
      const from: Pt = [s.p[0] + (hash(i * 3.3) - 0.5) * 500, H + 40 + hash(i * 6.1) * 160];
      const e = easeOutCubic(u);
      const x = lerp(from[0], s.p[0], e) + Math.sin(u * 5 + i) * 30 * (1 - e) + off[0];
      const y = lerp(from[1], s.p[1], e) + off[1];
      const tw = 0.75 + 0.25 * Math.sin(t * 3.1 + i * 2.3);
      const flare = 1 + 1.2 * Math.sin(Math.PI * Math.min(1, cv * 1.4));
      firefly(c, x, y, (s.big ? 9 : 5.5) * (1 + 0.35 * lv) * flare, alpha * tw * clamp(u * 3) * (1 - cv * cv));
    });
    c.restore();
  }

  // ── 그리기 ──────────────────────────────────────
  function sky(c: Ctx, t: number, cy: number) {
    const g = c.createLinearGradient(0, 0, 0, H);
    // 카메라가 하늘로 올라갈수록 위쪽이 더 깊은 쪽빛
    const up = clamp((440 - cy) / 700);
    g.addColorStop(0, lerpHex(NIGHT, SKY_TOP, up));
    g.addColorStop(1, lerpHex('#2b3762', NIGHT, up));
    c.fillStyle = g;
    c.fillRect(0, 0, W, H);
    // 별 몇 개(작고 고정 — 카메라와 함께 아주 느리게)
    c.fillStyle = '#e9ecf7';
    for (let i = 0; i < 70; i++) {
      const x = (hash(i * 9.7) * W * 1.4 - (cy - 400) * 0.02 + W) % W;
      const y = ((hash(i * 4.1) * H * 1.6 - (cy - 400) * 0.08) % (H * 1.6)) - H * 0.3;
      c.globalAlpha = (0.25 + 0.4 * hash(i)) * (0.7 + 0.3 * Math.sin(t * 1.7 + i));
      c.fillRect(x, y, 1.6, 1.6);
    }
    c.globalAlpha = 1;
  }

  function world(c: Ctx, t: number) {
    const k = K();
    // 달 — 지평선에 낮게(붉은 빛 없이 맑은 흰 노랑)
    const halo = c.createRadialGradient(MOON[0], MOON[1], MOON_R * 0.8, MOON[0], MOON[1], MOON_R * 4.2);
    halo.addColorStop(0, 'rgba(236,232,200,0.32)');
    halo.addColorStop(1, 'rgba(236,232,200,0)');
    c.fillStyle = halo;
    c.fillRect(MOON[0] - MOON_R * 4.2, MOON[1] - MOON_R * 4.2, MOON_R * 8.4, MOON_R * 8.4);
    c.fillStyle = '#efeacb';
    c.beginPath();
    c.arc(MOON[0], MOON[1], MOON_R, 0, TAU);
    c.fill();
    // 달 표면의 옅은 얼룩
    c.fillStyle = 'rgba(205,198,160,0.35)';
    for (const [dx, dy, r] of [[-30, -20, 22], [24, 14, 30], [-6, 40, 14]] as const) {
      c.beginPath();
      c.arc(MOON[0] + dx, MOON[1] + dy, r, 0, TAU);
      c.fill();
    }

    // 매화 다섯 그루 — 달빛에 검은 먹 실루엣, 꽃은 희게. 장면 12에서 한 그루씩 바램
    TREES.forEach((tr) => {
      let a = 1;
      if (tr.fade >= 0) {
        const f0 = k.s[12] + 0.9 + tr.fade * 1.25;
        a = 1 - clamp((t - f0) / 1.5);
      }
      if (a <= 0) return;
      c.save();
      c.globalAlpha = a;
      drawPlum(c, tr.p, 1, 1, { ink: '#0a0d1a', flowers: WHITE_PLUM, dryTrunk: true });
      c.restore();
    });

    // 땅 + 풀
    c.fillStyle = '#0c1124';
    c.fillRect(-2000, GROUND, 6000, 1400);
    c.strokeStyle = '#0c1124';
    c.lineWidth = 2.2;
    c.lineCap = 'round';
    c.beginPath();
    for (const b of BLADES) {
      const sway = Math.sin(t * 1.1 + b.x * 0.013) * 3 + b.lean * b.h;
      c.moveTo(b.x, GROUND + 2);
      c.quadraticCurveTo(b.x + sway * 0.3, GROUND - b.h * 0.6, b.x + sway, GROUND - b.h);
    }
    c.stroke();

    // 아야 — 남은 나무 아래 뿌리에 앉음(달빛 역광 실루엣, 옷·머리 색 없음)
    if (t > k.s[12] + 3) {
      c.save();
      c.globalAlpha = clamp((t - (k.s[12] + 3)) / 1.5);
      const pose = { ...POSE.sit, head: 0.18 - 0.3 * clamp((t - k.s[14]) / 3) };
      // 발은 땅에 닿고, 돌 윗면이 엉덩이 바로 밑에 오게(2026-12-07 사용자: 돌과 엉덩이 사이가 떠 있음)
      const foot = GROUND + 1;
      const jt = joints(pose, true);
      const seatY = foot + (jt.hip[1] + 0.03) * AYA_H;
      const seatX = AYA_AT[0] + (jt.hip[0] - 0.02) * AYA_H;
      c.fillStyle = '#070a16';
      c.beginPath();
      c.moveTo(seatX - 52, GROUND + 3);
      c.bezierCurveTo(seatX - 50, seatY + 6, seatX - 30, seatY - 2, seatX, seatY - 1);
      c.bezierCurveTo(seatX + 26, seatY, seatX + 40, seatY + 8, seatX + 44, GROUND + 3);
      c.closePath();
      c.fill();
      figure(c, AYA_AT[0], foot, AYA_H, pose, { t, wind: 0.18, style: { kind: 'silhouette', color: '#070a16' } });
      c.restore();
    }
  }

  function draw(c: Ctx, t: number) {
    const k = K();
    const [cx, cy, z] = cam(t);
    sky(c, t, cy);
    c.save();
    c.translate(W / 2, H / 2);
    c.scale(z, z);
    c.translate(-cx, -cy);
    world(c, t);

    // 장면 11의 꽃잎과 그 반딧불
    const pf = petalStack('#f6e9ee', '#e7b7c6', false);
    const pb = petalStack('#f6e9ee', '#e7b7c6', true);
    c.save();
    for (let i = 0; i < PETALS; i++) {
      const s = petalPath(i, t);
      if (!s) continue;
      if (s.landed < 0) {
        const flip = Math.cos(t * 2 + i);
        c.globalAlpha = 0.9;
        drawBlurred(c, flip > 0 ? pf : pb, s.p[0], s.p[1], 22, 0, t * 0.8 + i, Math.max(0.15, Math.abs(flip)), 1);
      } else {
        // 닿는 순간 꽃잎이 빛으로(작게 번쩍) → 반딧불
        const since = s.landed;
        const q = petalFly(i, since, s.p);
        if (since < 0.5) {
          c.globalAlpha = 1 - since / 0.5;
          drawBlurred(c, pf, s.p[0], s.p[1], 22 * (1 - since), 0, i, 1, 1);
        }
        firefly(c, q[0], q[1], 7 + 6 * Math.exp(-since * 3), clamp(since * 4) * (0.75 + 0.25 * Math.sin(t * 2.6 + i)));
      }
    }
    // 장면 14 — 풀숲에서 일어나는 반딧불(목소리가 커질수록 밝게)
    const lv = voice.levelSmooth(t, 0.4);
    for (let i = 0; i < RISE; i++) {
      const r = risePos(i, t);
      if (!r) continue;
      firefly(c, r.p[0], r.p[1], (5 + 3 * (r.front + 1)) * (1 + 0.4 * lv), r.a * (0.55 + 0.3 * (r.front + 1) / 2) * (0.8 + 0.2 * Math.sin(t * 3 + i)));
    }
    c.restore();
    c.restore();

    // 「홀로」 — 여백에 세로 두 글자, 그 말에 붓으로
    const holo = chunkT(k, 9, 1, 106.3);
    if (t > holo - 0.1 && t < k.s[14] + 2) {
      c.save();
      setFont(c, 92, fonts.lyric, 700);
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillStyle = '#ece6c8';
      ['홀', '로'].forEach((g, i) => {
        const kk = clamp((t - holo - i * 0.28) / 0.35);
        if (kk <= 0) return;
        c.save();
        c.globalAlpha = kk * 0.9 * clamp((k.s[14] + 2 - t) / 1.5);
        c.translate(230, 220 + i * 112);
        const sc = 1 + 0.2 * (1 - kk) * (1 - kk);
        c.scale(sc, sc);
        c.fillText(g, 0, 0);
        c.restore();
      });
      c.restore();
    }

    // 장면 15 — 빛 가지
    if (t > k.s[15] - 1) lightBranch(c, t, 1);
    // 킥 직전 하늘이 봄 낮 쪽으로 밝아지기 시작(킥에 연분홍 하늘로 바뀜)
    const dawn = clamp((t - (k.drums - 0.7)) / 0.7);
    if (dawn > 0) {
      c.save();
      const g = c.createLinearGradient(0, H, 0, 0);
      g.addColorStop(0, '#fbeef1');
      g.addColorStop(1, 'rgba(251,238,241,0)');
      c.globalAlpha = dawn * dawn * dawn * 0.9;
      c.fillStyle = g;
      c.fillRect(0, 0, W, H);
      c.restore();
    }
  }

  /** 후렴2(장면 16·17) — 빛 가지가 자라는 먹 가지에 한 점씩 자리를 넘겨줌(킥에 한 번 밝아졌다가) */
  function handoff(c: Ctx, t: number) {
    const k = K();
    const age = t - k.drums;
    if (age < 0 || t > k.s[18]) return;
    const [x0, y0] = sheets.cam2(k.drums + BAR * 0.6);
    const [x1, y1] = sheets.cam2(t);
    c.save();
    c.globalCompositeOperation = 'source-over';
    // 장면 18 직전까지 먹이 닿지 못한 점(화면 밖으로 지나간 곁가지 등)은 마지막 반 마디에 옅어짐
    const tail = 1 - clamp((t - (k.s[18] - BAR * 0.5)) / (BAR * 0.5));
    const g = sheets.grow2(t);
    const off: Pt = [x0 - x1, y0 - y1];
    lightBranch(c, t, (0.7 + 0.3 * Math.exp(-age * 3)) * tail, off, g);
    c.restore();
  }

  return { draw, handoff };
}

function lerpHex(a: string, b: string, k: number) {
  const pa = [1, 3, 5].map((i) => parseInt(a.slice(i, i + 2), 16));
  const pb = [1, 3, 5].map((i) => parseInt(b.slice(i, i + 2), 16));
  return `rgb(${pa.map((v, i) => Math.round(lerp(v, pb[i], k))).join(',')})`;
}
