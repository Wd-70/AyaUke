// 만개화 — 후렴3(장면 24~27). 곡에서 가장 진한 화면: 맑은 봄 하늘 + 분홍·흰 꽃 + 아야 연보라.
//   24 「채우네」의 「네」(183.61) — 붓끝의 먹 방울이 터지며 화면 전체가 만개한 매화 숲으로. 185.5 C6에 꽃잎이 한꺼번에 날림
//   25 색을 입은 아야 정면 전신 — 바람에 머리·치마가 날리고 꽃잎이 둘레를 휘돎, 카메라가 천천히 돎. 회오리가 점점 거세져 화면 전체로, 「하」(199.63)에 꽃잎이 화면을 덮음
//   26 원본 아야(지금 화면) 크게 — 둘레를 흰 천과 꽃잎이 휘돌고, 마디마다 영상 가장자리에서 꽃이 터져 나옴
//   27 1절의 그 한 그루가 같은 구도로 끝까지 만개(전후 대비) — 향기 선이 가지 끝에서 하늘로
import { TAU, clamp, easeOutCubic, hash, lerp, setFont, splatter } from '../../engine';
import { PINK_PLUM, type Plum, WHITE_PLUM, drawPlum, flower, growPlum } from '../../branch';
import { depthPetals, drawBlurred, petalBurst, petalStack } from '../../depth';
import { BAR } from './timeline';
import { COL, type Ctx, H, type Sheets, type SheetFonts, W } from './sheets';
import { POSE, ayaWashed, cloth, figure, mixPose } from './figure';

type Pt = [number, number];
const SKY_TOP = '#7fb8e6';
const SKY_BOT = '#cfe6f6';
const PETAL = '#f7cbd8';

export function createBloom3(sheets: Sheets, fonts: SheetFonts) {
  const voice = sheets.voice;
  const K = () => sheets.keys();

  // ── 24 만개한 숲 ─────────────────────────────────
  const BURST_C: Pt = [W / 2, H * 0.55];
  // 화면을 가득 채우는 숲 — 뒷줄(작고 옅게)과 앞줄, 가지가 화면 가운데로 모이게 기울임
  // depth: 카메라가 숲으로 들어갈 때 다가오는 빠르기(뒷줄 작은 두 그루는 느리게)
  const MID_DEF = [
    { x: 60, len: 430, dir: -1.05, seed: 81, w: 24, depth: 1 },
    { x: 330, len: 470, dir: -1.3, seed: 82, w: 26, depth: 1 },
    { x: 620, len: 420, dir: -1.6, seed: 89, w: 22, depth: 0.85 },
    { x: 900, len: 470, dir: -1.85, seed: 83, w: 26, depth: 1 },
    { x: 1220, len: 440, dir: -2.1, seed: 84, w: 24, depth: 1 },
    { x: 200, len: 330, dir: -1.6, seed: 85, w: 18, depth: 0.55 },
    { x: 1060, len: 340, dir: -1.5, seed: 86, w: 18, depth: 0.55 },
  ];
  const MID: Plum[] = MID_DEF.map((o) => growPlum({ seed: o.seed, root: [o.x, H + 40], dir: o.dir, length: o.len, width: o.w, depth: 4, flowers: 1, flowerSize: 26, shoots: 0.6 }));
  const NEAR: Plum = growPlum({ seed: 88, root: [-80, 30], dir: 0.32, length: 980, width: 34, depth: 3, flowers: 1, flowerSize: 40, shoots: 0.3 });
  /** 숲으로 들어가는 소실점 */
  const VP: Pt = [W / 2, H * 0.42];

  /**
   * 「희미하게 스러졌다」(터짐 두 마디 뒤)부터 장면 끝까지: 마디마다 바람 한 줄기가 꽃잎을 왼쪽에서 오른쪽으로 쓸고 가고,
   * 나무가 그 바람에 휘었다 돌아오며, 카메라는 숲 안으로 천천히 들어간다. 예전엔 터짐 뒤 8초 가까이 같은 화면이라
   * 곡에서 가장 큰 자리가 심심했다(2026-12-07 사용자)
   */
  // 첫 킥(47마디) 뒤 두 박(185.5 C6 터짐이 퍼진 뒤)부터 반 마디(두 박)마다 한 줄기 — 화면 위아래 전체를 쓸고 감(2026-12-07 사용자)
  const GUST_GAP = BAR / 2;
  const gustStart = () => K().bar0 + 47.5 * BAR;
  const GUSTS = 6;
  function gustEnv(t: number) {
    let e = 0;
    for (let j = 0; j < GUSTS; j++) {
      const a = t - (gustStart() + j * GUST_GAP);
      if (a > 0) e += (a / 0.4) * Math.exp(1 - a / 0.4);
    }
    return e;
  }
  /** 한 그루를 뿌리를 축으로 바람 쪽으로 휨(위로 갈수록 많이) */
  function swayed(c: Ctx, root: Pt, k: number, draw: () => void) {
    c.save();
    c.translate(root[0], root[1]);
    c.transform(1, 0, -k, 1, 0, 0);
    c.translate(-root[0], -root[1]);
    draw();
    c.restore();
  }
  function gusts(c: Ctx, t: number) {
    const pf = petalStack(PETAL, COL.pinkDeep, false);
    const pb = petalStack('#fbf7f2', '#f3dfe3', true);
    const end = K().s[25];
    for (let j = 0; j < GUSTS; j++) {
      const tg = gustStart() + j * GUST_GAP;
      if (t < tg || tg > end) continue;
      for (let i = 0; i < 170; i++) {
        const h1 = hash(j * 101 + i * 1.31);
        // 화면 높이 전체에 고르게 + 앞쪽 물결이 먼저(위아래로 비스듬한 바람 앞면)
        const y0 = -40 + (H + 80) * hash(i * 5.7 + j * 13.1);
        const u = (t - tg - h1 * 0.5 - (y0 / H) * 0.25) / (1.2 + 0.5 * hash(i * 2.9 + j));
        if (u <= 0 || u >= 1) continue;
        const near = hash(i * 4.1 + j * 7);
        const x = -80 + (W + 160) * u;
        const y = y0 + Math.sin(u * Math.PI * 1.6 + i) * 40 + (u - 0.5) * 90;
        const flip = Math.cos(t * 3 + i);
        c.globalAlpha = 0.65 + 0.35 * near;
        drawBlurred(c, hash(i * 8.3) > 0.3 ? pf : pb, x, y, 14 + 26 * near, near < 0.25 ? 1.5 : 0, t * 2 + i, Math.max(0.15, Math.abs(flip)), 1);
      }
    }
    c.globalAlpha = 1;
  }

  function sceneForest(c: Ctx, t: number) {
    const k = K();
    const t0 = k.s[24];
    const age = t - t0;
    sheets.springSky(c, age * 40, 0.55, SKY_TOP, SKY_BOT);
    depthPetals(c, t, { seed: 51, count: 40, color: PETAL, heart: COL.pink, layer: 'far', w: W, h: H, wind: 60, fall: 30, near: 120, far: 10, focus: 0.4 });
    // 먹 방울이 터진 자리에서 숲이 한꺼번에 자라 핌
    const grow = easeOutCubic(clamp(age / 1.6));
    const bloom = easeOutCubic(clamp((age - 0.3) / 2.2));
    const ls = voice.levelSmooth(t, 0.4);
    // 숲으로 들어감 — 바람이 불기 시작할 무렵부터 장면 끝까지(시작·끝이 느린 곡선), 가까운 층일수록 빨리 커짐
    const push = (() => {
      const u = clamp((t - (gustStart() + BAR * 0.25)) / (k.s[25] - gustStart() - BAR * 0.25));
      return u * u * (3 - 2 * u);
    })();
    const gust = gustEnv(t);
    const sway = 0.045 * gust + 0.012 * Math.sin(t * 1.3);
    MID.forEach((p, i) => {
      const d = MID_DEF[i];
      const z = 1 + 0.08 * clamp(age / 10) + d.depth * 0.75 * push;
      c.save();
      c.translate(VP[0], VP[1]);
      c.scale(z, z);
      c.translate(-VP[0], -VP[1]);
      swayed(c, [d.x, H + 40], sway * (0.7 + 0.3 * hash(i * 3.3)), () =>
        drawPlum(c, p, grow, bloom, { ink: '#2a2124', flowers: i % 2 ? WHITE_PLUM : PINK_PLUM, budFlowers: WHITE_PLUM, breathe: (_b, j) => 0.9 + 0.25 * ls * (0.7 + 0.3 * hash(j + i * 50)) }),
      );
      c.restore();
    });
    // 먹 방울 터짐 — 잠깐 크게 튀고 숲 속으로 스며 사라짐
    if (age < 1.2) {
      c.save();
      c.globalAlpha = 1 - clamp(age / 1.2);
      const r = 20 + 260 * easeOutCubic(clamp(age / 0.5));
      splatter(c, BURST_C[0], BURST_C[1], r, 40, 7, COL.ink, 1);
      c.fillStyle = COL.ink;
      c.beginPath();
      c.arc(BURST_C[0], BURST_C[1], 30 * (1 - clamp(age / 0.6)) + 2, 0, TAU);
      c.fill();
      c.restore();
    }
    // 가까운 큰 가지가 위를 감쌈(가장 가까운 층) — 들어갈 때 가장 빨리 커지며 왼쪽 위로 빠져나감
    c.save();
    const zn = 1 + 1.3 * push;
    c.translate(VP[0], VP[1]);
    c.scale(zn, zn);
    c.translate(-VP[0], -VP[1]);
    swayed(c, [-80, 30], -sway * 0.6, () =>
      drawPlum(c, NEAR, easeOutCubic(clamp((age - 0.2) / 1.8)), bloom, { ink: COL.ink, flowers: PINK_PLUM, budFlowers: WHITE_PLUM, breathe: (_b, j) => 0.92 + 0.22 * ls * (0.7 + 0.3 * hash(j)) }),
    );
    c.restore();
    gusts(c, t);
    // C6(편집기 효과 시각 forestPetals) — 꽃잎이 한꺼번에 날림
    if (t >= k.forestPetals) {
      const a = t - k.forestPetals;
      petalBurst(c, a, { seed: 501, x: BURST_C[0], y: BURST_C[1] - 60, count: 200, color: PETAL, heart: COL.pinkDeep, power: 1150, size: 30 });
      petalBurst(c, a, { seed: 502, x: BURST_C[0], y: BURST_C[1] - 60, count: 80, color: '#fbf7f2', heart: '#f3dfe3', power: 900, size: 26 });
    }
    depthPetals(c, t, { seed: 52, count: 12, color: PETAL, heart: COL.pink, layer: 'near', w: W, h: H, wind: 80, fall: 40, near: 180, far: 10, focus: 0.4 });
  }

  // ── 25 색을 입은 아야, 바람 ───────────────────────
  const AYA_X = W / 2;
  const AYA_GROUND = 640;
  const AYA_HEIGHT = 470;
  /**
   * 회오리 세기 0~1 — 장면 시작부터 「되려 하네」의 「하」까지 점점 거세짐(제곱 곡선), 그 뒤 장면 끝까지 최대.
   * 회오리가 아야 둘레에만 머물러 절정치고 얌전했다(2026-12-07 사용자) — 점점 빨라지고 넓어져 화면 전체를 휘돈다
   */
  const RAMP = (t: number) => {
    const t0 = K().s[25];
    const D = Math.max(1, K().windCover - t0);
    const u = clamp((t - t0) / D);
    return { k: u * u, // 세기
      // 돈 각도에 쓰는 세기의 적분(초) — 빠르기가 끊김 없이 붙게
      acc: t - t0 <= D ? (D * u * u * u) / 3 : D / 3 + (t - t0 - D) };
  };
  function orbitPetals(c: Ctx, t: number, front: boolean) {
    const pf = petalStack(PETAL, COL.pinkDeep, false);
    const pb = petalStack('#fbf7f2', '#f3dfe3', true);
    const { k, acc } = RAMP(t);
    const n = Math.round(46 + 190 * k);
    for (let i = 0; i < n; i++) {
      // 늦게 합류하는 꽃잎은 그 순간 옅게 들어옴(갑자기 생기지 않게)
      const join = clamp((46 + 190 * k - i) / 6);
      const a = hash(i * 3.1) * TAU + t * (0.7 + 0.4 * hash(i * 1.7)) + acc * 1.8 * (0.8 + 0.4 * hash(i * 2.3));
      const s = Math.sin(a);
      if (front !== s > 0) continue;
      const wide = hash(i * 6.1);
      const rx = 250 + 150 * hash(i * 5.3) + k * 620 * wide;
      const band = 360 + k * 520 * wide;
      // 위아래는 느린 물결만 — 예전 톱니(% 60)는 회오리가 빨라질수록 60px씩 되돌아가 떨려 보였다(2026-12-08 사용자)
      const y = AYA_GROUND - 80 - hash(i * 7.9) * band + 18 * Math.sin(t * 0.9 + i * 1.7) + k * 140 * wide;
      const x = AYA_X + Math.cos(a) * rx;
      const size = ((front ? 26 : 16) + 12 * hash(i)) * (1 + 0.5 * k * wide);
      // 꽃잎 자체의 회전·뒤집힘은 회오리 세기와 상관없이 천천히(돌아가는 길만 빨라짐)
      const spinRot = hash(i * 8.7) * TAU + t * (0.5 + 0.6 * hash(i * 4.4));
      const flip = Math.cos(t * (1.1 + 0.8 * hash(i * 9.3)) + i);
      c.globalAlpha = (front ? 1 : 0.75) * join;
      drawBlurred(c, flip > 0 ? pf : pb, x, y + s * 30, size, front ? (k * wide > 0.6 ? 1 : 0) : 1.5, spinRot, Math.max(0.15, Math.abs(flip)), 1);
    }
    c.globalAlpha = 1;
  }
  function sceneAya(c: Ctx, t: number) {
    const k = K();
    const t0 = k.s[25];
    const age = t - t0;
    sheets.springSky(c, 600 + age * 40, 0.5, SKY_TOP, SKY_BOT);
    // 꽃잎 덮인 언덕
    c.fillStyle = '#f6d8e0';
    c.beginPath();
    c.ellipse(W / 2, AYA_GROUND + 160, 900, 180, 0, Math.PI, TAU);
    c.fill();
    depthPetals(c, t, { seed: 53, count: 26, color: PETAL, heart: COL.pink, layer: 'far', w: W, h: H, wind: 70, fall: 26, near: 110, far: 10, focus: 0.45 });
    // 카메라가 천천히 돎 — 몸이 정면에서 조금씩 옆으로, 한쪽으로만(약 5초에 걸쳐 돈 뒤 머묾).
    // 예전엔 좌우로 오가다 장면 끝에 반대쪽으로 넘어가며 그림을 뒤집어, 머리카락이 한 장 만에 반대로 튀었다(2026-12-08 사용자)
    const orbit = Math.sin(Math.min(age * 0.3, Math.PI / 2));
    const pose = { ...mixPose(POSE.stand, POSE.lookUp, 0.35 + 0.2 * Math.sin(age * 0.6)), la: [-0.5, -0.3] as [number, number], ra: [0.5 + 0.1 * Math.sin(t * 1.3), 0.35] as [number, number], face: Math.abs(orbit) * 0.4 };
    const wind = 0.7 + 0.2 * Math.sin(t * 0.8) * (1 - RAMP(t).k) + 0.25 * RAMP(t).k;
    orbitPetals(c, t, false);
    c.save();
    c.translate(AYA_X, AYA_GROUND);
    c.rotate(orbit * 0.02);
    c.translate(-AYA_X, -AYA_GROUND);
    figure(c, AYA_X, AYA_GROUND, AYA_HEIGHT, pose, { t, wind, style: { kind: 'color', pal: ayaWashed(0.45) } });
    c.restore();
    orbitPetals(c, t, true);
    // 「되려 하네」의 「하」 — 회오리가 가장 거세진 자리에서 꽃잎이 화면을 덮음(다음 장면으로 넘어가는 막).
    // 예전엔 그 뒤 C6(200.7)에 터져 노래가 터지는 느낌보다 늦었다(2026-12-07 사용자)
    if (t >= K().windCover) {
      const a = t - K().windCover;
      petalBurst(c, a, { seed: 601, x: AYA_X, y: AYA_GROUND - AYA_HEIGHT * 0.6, count: 240, color: PETAL, heart: COL.pinkDeep, power: 1250, size: 34 });
    }
    depthPetals(c, t, { seed: 54, count: 8, color: PETAL, heart: COL.pink, layer: 'near', w: W, h: H, wind: 90, fall: 30, near: 170, far: 10, focus: 0.45 });
  }

  // ── 26 원본 영상 크게 ────────────────────────────
  const FR = { x: 330, y: 70, w: 620, h: 540 };
  /** 테두리 위의 자리(u 0~1, 위 → 오른쪽 → 아래 → 왼쪽) */
  function edgeAt(u: number): Pt {
    const p = (((u % 1) + 1) % 1) * 2 * (FR.w + FR.h);
    if (p < FR.w) return [FR.x + p, FR.y];
    if (p < FR.w + FR.h) return [FR.x + FR.w, FR.y + p - FR.w];
    if (p < 2 * FR.w + FR.h) return [FR.x + FR.w - (p - FR.w - FR.h), FR.y + FR.h];
    return [FR.x, FR.y + FR.h - (p - 2 * FR.w - FR.h)];
  }
  function sceneFootage(c: Ctx, t: number, video: HTMLVideoElement | null) {
    const k = K();
    const t0 = k.s[26];
    const age = t - t0;
    sheets.springSky(c, 1200 + age * 30, 0.45, SKY_TOP, SKY_BOT);
    depthPetals(c, t, { seed: 55, count: 30, color: PETAL, heart: COL.pink, layer: 'far', w: W, h: H, wind: 50, fall: 26, near: 100, far: 10, focus: 0.45 });
    const cx = FR.x + FR.w / 2;
    const cy = FR.y + FR.h / 2;
    // 흰 천 두 자락이 영상 둘레를 타원으로 돎(뒤쪽 반)
    const orbit = (side: 0 | 1) => (tt: number): Pt => {
      const a = tt * 1.1 + side * Math.PI;
      return [cx + Math.cos(a) * 420, cy + Math.sin(a) * 300];
    };
    const CL = { span: 1.1, width: 34, drift: [0, 0] as Pt, color: '#fffdf8', edge: 'rgba(150,110,130,0.35)' };
    // 천 한 자락을 앞(타원 아래 반)·뒤(위 반)로 나눠 그린다 — 손 쪽만 보고 통째로 옮기면 꼬리가 영상 위에 걸린 채
    // 앞으로 튀어나왔다(2026-12-07 사용자). 앞뒤가 바뀌는 자리는 타원의 양 끝(영상 밖)이다.
    const parts = (side: 0 | 1, front: boolean) => {
      const a = t * 1.1 + side * Math.PI;
      const sweep = 1.1 * CL.span;
      const kz = Math.floor(a / Math.PI) * Math.PI;
      const cut = a - kz < sweep ? (a - kz) / sweep : 1;
      const headFront = Math.sin(a - 1e-4) > 0;
      const out: [number, number][] = [];
      if (headFront === front && cut > 0) out.push([0, cut]);
      if (headFront !== front && cut < 1) out.push([cut, 1]);
      return out;
    };
    const drawCloth = (front: boolean) => {
      for (const side of [0, 1] as const) for (const [u0, u1] of parts(side, front)) cloth(c, orbit(side), t, { ...CL, seed: side, u0, u1 });
    };
    drawCloth(false);
    // 영상 — 들어올 때 살짝 커지며 나타남
    const inK = easeOutCubic(clamp(age / 0.8));
    const sc = lerp(0.92, 1, inK);
    c.save();
    c.translate(cx, cy);
    c.scale(sc, sc);
    c.translate(-cx, -cy);
    c.globalAlpha = inK;
    c.fillStyle = '#ffffff';
    c.fillRect(FR.x - 10, FR.y - 10, FR.w + 20, FR.h + 20);
    if (!sheets.footage(c, video, FR.x, FR.y, FR.w, FR.h)) {
      c.fillStyle = '#cbbbe0';
      c.fillRect(FR.x, FR.y, FR.w, FR.h);
      c.fillStyle = '#ffffff';
      setFont(c, 20, fonts.ui, 700);
      c.textAlign = 'center';
      c.fillText('(원본 영상 — 재생하면 보입니다)', cx, cy);
    }
    c.restore();
    // 테두리를 따라 피어나는 꽃 — 시간이 갈수록 둘레를 채움(한 번 핀 자리는 그대로)
    const n = 64;
    const filled = clamp(age / 5.5);
    for (let i = 0; i < n; i++) {
      const at = (i / n) * 0.999;
      const born = hash(i * 3.7) * 0.9;
      if (filled < born) continue;
      const open = clamp((filled - born) * 5);
      const p = edgeAt(at + (hash(i) - 0.5) * 0.008);
      const j = (hash(i * 9.1) - 0.5) * 22;
      flower(c, hash(i * 1.3) > 0.35 ? PINK_PLUM : WHITE_PLUM, p[0] + j, p[1] + j * 0.6, (20 + 14 * hash(i * 5.5)) * (0.5 + 0.5 * open), open, hash(i * 7.7) * TAU, 0);
    }
    // 마디 첫 박마다 가장자리 네 곳에서 꽃이 터져 나옴(곡에서 가장 센 자리)
    const bar0 = k.bar0;
    const nb = (t - bar0) / BAR;
    const fi = Math.floor(nb);
    const fa = (nb - fi) * BAR;
    if (t - fa >= t0) {
      for (let q = 0; q < 4; q++) {
        const p = edgeAt(hash(fi * 7 + q) );
        petalBurst(c, fa, { seed: fi * 10 + q, x: p[0], y: p[1], count: 26, color: PETAL, heart: COL.pinkDeep, power: 520, size: 22 });
      }
    }
    drawCloth(true);
    depthPetals(c, t, { seed: 56, count: 8, color: PETAL, heart: COL.pink, layer: 'near', w: W, h: H, wind: 60, fall: 30, near: 170, far: 10, focus: 0.45 });
  }

  // ── 27 그 한 그루, 끝까지 만개 ────────────────────
  function sceneFirstTree(c: Ctx, t: number) {
    const k = K();
    const t0 = k.s[27];
    const age = t - t0;
    const bloom = easeOutCubic(clamp(age / 4.5));
    const tip = sheets.firstTreeFull(c, t, 0.1 + 0.9 * bloom, 1 + 0.04 * clamp(age / 8), 1);
    // 향기 선 — 가지 끝에서 하늘로 피어오름
    const rise = easeOutCubic(clamp((age - 1.2) / 5));
    if (rise > 0) {
      const N = 50;
      const n = Math.max(2, Math.round(N * rise));
      const pts: Pt[] = [];
      for (let i = 0; i <= n; i++) {
        const u = i / N;
        pts.push([tip[0] + Math.sin(u * 7 - t * 1.6) * 40 * u + u * 160, tip[1] - u * (tip[1] + 60)]);
      }
      c.save();
      c.lineCap = 'round';
      c.lineJoin = 'round';
      for (const [w, col, a] of [[10, COL.pink, 0.4], [3.5, COL.pinkDeep, 0.8], [1.2, '#ffffff', 0.9]] as const) {
        c.globalAlpha = a;
        c.strokeStyle = col;
        c.lineWidth = w;
        c.beginPath();
        pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
        c.stroke();
      }
      c.restore();
    }
    depthPetals(c, t, { seed: 57, count: 18, color: PETAL, heart: COL.pink, w: W, h: H, wind: 30, fall: 22, near: 120, far: 10, focus: 0.45, alpha: clamp(age / 2) });
  }

  function draw(c: Ctx, t: number, index: number, video: HTMLVideoElement | null) {
    if (index === 24) sceneForest(c, t);
    else if (index === 25) sceneAya(c, t);
    else if (index === 26) sceneFootage(c, t, video);
    else sceneFirstTree(c, t);
  }

  return { draw };
}
