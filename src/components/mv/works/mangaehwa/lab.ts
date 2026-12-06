// 만개화 시험판 — 새 도구 다섯 가지(가지 생성·먹 번짐·갈필·목소리 반응·심도)를 실제 곡 시각에 얹어 보는 화면.
// 장면 표(PLAN.md) 그대로가 아니라, 도구가 쓰일 자리(전주·1절·후렴1·후렴2)에서 시험한다. 나머지 구간은 안내 카드.
// 확인이 끝나면 이 파일은 뼈대(timeline.ts·scene.ts)로 바뀐다.
import type { MvClipContext, MvFootageRegion, MvLyricLine, MvRenderer, MvSection } from '../../types';
import { TAU, clamp, easeOutCubic, easeOutExpo, hash, lerp, lineAt, chunksShown, setFont, fitSize } from '../../engine';
import { InkBleed, type Pt } from '../../ink';
import { PINK_PLUM, type Plum, WHITE_PLUM, drawPlum, growPlum, growTip } from '../../branch';
import { blurStack, depthPetals, drawBlurred, petalBurst } from '../../depth';
import { paperGrain } from '../../paint';
import { decodeVoice } from '../../voice';
import { VOICE } from './voice';

type Ctx = CanvasRenderingContext2D;
export const W = 1280;
export const H = 720;

/** 62 BPM 느린 4/4 — 마디 첫 박 2.49 + 3.8707n (후렴2·3 첫 킥으로 확인, PLAN.md) */
export const BAR = 3.8707;
export const BAR_PHASE = 2.49;
const barT = (n: number) => BAR_PHASE + n * BAR;

const COL = {
  paper: '#efe8da',
  ink: '#1c1a1a',
  pink: '#e58aa5',
  pinkDeep: '#d9607f',
  pinkPale: '#f6dde2',
  white: '#fbf7f2',
};

/** 이 방송(2026.08.14)의 아바타 자리 — 왼쪽 채팅·제목 글자(~0.32), 오른쪽 위 후원 알림(0.82~)을 피한다 */
const DEFAULT_FOOTAGE: MvFootageRegion = { x: 0.33, w: 0.48, faceX: 0.5, faceY: 0.45 };

/** 시험판 구간 */
const SPANS: (MvSection & { tools: string; title: string })[] = [
  { id: 'intro', start: 0, end: 18, tools: '② 먹 번짐 · ③ 갈필 · ① 가지', title: '전주 — 먹 한 방울, 붓 한 획의 가지' },
  { id: 'verse1', start: 18, end: 48.68, tools: '① 가지 · ② 먹 번짐 가리개(원본 영상)', title: '1절 — 가지가 자라고, 먹 번짐 속에 아야' },
  { id: 'chorus1', start: 48.68, end: 86, tools: '④ 목소리(향기 선·꽃) · ⑤ 심도 · ① 가지', title: '후렴1 — 향기 선 = 노래의 음높이, 목소리만큼 핌' },
  { id: 'gap1', start: 86, end: 126.35, tools: '', title: '간주1·2절 — 시험판에서는 비워 둠' },
  { id: 'chorus2', start: 126.35, end: 162.5, tools: '① 박마다 뻗는 가지 · ⑤ 심도 · ④ 최고음 터짐', title: '후렴2 — 마디마다 한 매듭씩 뻗으며 핌' },
  { id: 'rest', start: 162.5, end: 247, tools: '', title: '브릿지·후렴3·아웃트로 — 시험판에서는 비워 둠' },
];

export interface LabFonts {
  lyric: string;
  brush: string;
  ui: string;
}

function cropRect(rx: number, rw: number, vh: number, fx: number, fy: number, aspect: number, zoom = 1) {
  let sw = rw;
  let sh = rw / aspect;
  if (sh > vh) {
    sh = vh;
    sw = vh * aspect;
  }
  sw /= Math.max(1, zoom);
  sh /= Math.max(1, zoom);
  const sx = clamp(fx - sw / 2, rx, rx + rw - sw);
  const sy = clamp(fy - sh / 2, 0, vh - sh);
  return [sx, sy, sw, sh] as const;
}

export function createLab(clip: MvClipContext, fonts: LabFonts, lyrics: MvLyricLine[]): MvRenderer {
  let lines = lyrics;
  const voice = decodeVoice(VOICE, { peakBelow: 2.5, peakMin: 0.25 });
  // 목소리 세기 누적(후렴1 꽃이 '부른 만큼' 피게)
  const cum = new Float32Array(VOICE.level.length + 1);
  for (let i = 0; i < VOICE.level.length; i++) cum[i + 1] = cum[i] + VOICE.level[i] / 100;
  const cumAt = (t: number) => cum[Math.max(0, Math.min(cum.length - 1, Math.round(t * VOICE.fps)))];

  const region = clip.footage ?? DEFAULT_FOOTAGE;
  const footageReady = (v: HTMLVideoElement | null): v is HTMLVideoElement => !!v && v.readyState >= 2 && v.videoWidth > 0;
  function footage(c: Ctx, video: HTMLVideoElement | null, x: number, y: number, w: number, h: number, zoom = 1) {
    if (!footageReady(video)) return false;
    const vw = video.videoWidth;
    const vh = video.videoHeight;
    const [sx, sy, sw, sh] = cropRect(vw * region.x, vw * region.w, vh, vw * region.faceX, vh * region.faceY, w / h, zoom);
    c.drawImage(video, sx, sy, sw, sh, x, y, w, h);
    return true;
  }

  // 오프스크린 한 장(원본 영상을 먹 번짐 모양으로 자를 때)
  let off: HTMLCanvasElement | null = null;
  function layer(c: Ctx) {
    const w = c.canvas.width;
    const h = c.canvas.height;
    if (!off || off.width !== w || off.height !== h) {
      off = document.createElement('canvas');
      off.width = w;
      off.height = h;
    }
    const g = off.getContext('2d')!;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.globalCompositeOperation = 'source-over';
    g.globalAlpha = 1;
    g.clearRect(0, 0, w, h);
    g.setTransform(c.getTransform());
    return [off, g] as const;
  }

  // ── 재료(처음 한 번) ───────────────────────────────
  const T1: Plum = growPlum({ seed: 11, root: [230, 650], dir: -0.62, length: 900, width: 30, depth: 3, flowers: 0.55, shoots: 0.7 });
  const T2: Plum = growPlum({ seed: 23, root: [-80, 600], dir: -0.22, length: 1650, width: 40, depth: 4, flowers: 0.85, flowerSize: 34 });
  const T3: Plum = growPlum({ seed: 37, root: [-40, 470], dir: -0.02, length: 3000, width: 36, depth: 3, flowers: 0.9, flowerSize: 36, shoots: 0.8 });
  const trunk1Done = T1.twigs[0].done;
  // 후렴1의 정점(한 옥타브 낮게 부른 C5)
  const c1Peaks = voice.peaksIn(48.68, 86, 0.6, 0.3);

  /** 후렴2 가지 자람 — 마디(126.35부터)마다 첫 0.6초에 확 뻗고 나머지는 조금씩(멈추지 않음) */
  function grow2(t: number) {
    const nb = (t - 126.35) / BAR;
    const bars = 8;
    const fi = Math.floor(clamp(nb, 0, bars));
    const fr = clamp(nb - fi);
    const step = nb >= bars ? bars + (nb - bars) * 0.05 : nb < 0 ? 0 : fi + easeOutExpo(clamp((fr * BAR) / 0.6)) * 0.85 + fr * 0.15;
    return clamp(0.06 + (step / bars) * 0.94);
  }

  // 먹 한 방울(전주) — 화면 전체 거리장, 가지 밑동에서
  let dropBleed: InkBleed | null = null;
  let titleBleed: InkBleed | null = null;
  let footBleed: InkBleed | null = null;
  let farTrees: HTMLCanvasElement[] | null = null;

  const FIELD = 320; // 화면 가로 1280 → 4px 한 칸
  const cell = W / FIELD;

  function ensure() {
    if (!dropBleed)
      dropBleed = new InkBleed({ seed: 5, res: FIELD, rough: 7, fiber: 6 }, (g) => {
        g.beginPath();
        g.arc(230 / cell, 650 / cell, 3, 0, TAU);
        g.fill();
      });
    if (!footBleed)
      footBleed = new InkBleed({ seed: 8, res: 240, rough: 10, fiber: 7 }, (g, w, h) => {
        g.beginPath();
        g.arc(w * 0.63, h * 0.46, 4, 0, TAU);
        g.arc(w * 0.7, h * 0.55, 3, 0, TAU);
        g.fill();
      });
    if (!farTrees)
      farTrees = blurStack('mangaehwa-far', 512, (g, s) => {
        const p = growPlum({ seed: 91, root: [s * 0.1, s * 0.95], dir: -0.9, length: s * 0.9, width: 16, depth: 3, flowers: 0.9, flowerSize: 18 });
        drawPlum(g, p, 1, 1, { ink: '#6d5560', flowers: PINK_PLUM, dryTrunk: false });
      });
  }

  function title(c: Ctx, t: number) {
    // 세로 제목 「滿開花」 — 글씨가 먹처럼 번지며 나타남
    const bx = 1000;
    const by = 110;
    const bw = 180;
    const bh = 470;
    if (!titleBleed)
      titleBleed = new InkBleed({ seed: 4, res: 90, aspect: bh / bw, rough: 2.5, fiber: 2.5, fiberDensity: 30 }, (g, w) => {
        const s = w / bw;
        g.font = `${Math.round(128 * s)}px ${fonts.brush}`;
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        ['滿', '開', '花'].forEach((ch, i) => g.fillText(ch, w / 2, (70 + i * 140) * s));
      });
    const k = clamp((t - 4) / 2.2);
    if (k <= 0) return;
    titleBleed.draw(c, bx, by, bw, bh, lerp(0, 2.2, easeOutCubic(k)) + (t - 6) * 0.05, { color: COL.ink, core: 0.92, edge: 0.08, alpha: clamp(k * 3) });
    c.save();
    c.globalAlpha = clamp((t - 6.5) / 1.5) * 0.75;
    c.fillStyle = COL.ink;
    setFont(c, 19, fonts.lyric, 700);
    c.textAlign = 'center';
    c.fillText('안예은 · 만개화', bx + bw / 2, by + bh + 34);
    setFont(c, 15, fonts.lyric, 700);
    c.fillText('cover  아야 AyaUke', bx + bw / 2, by + bh + 60);
    c.restore();
  }

  function paper(c: Ctx, tint = COL.paper) {
    c.fillStyle = tint;
    c.fillRect(0, 0, W, H);
    c.save();
    c.globalCompositeOperation = 'multiply';
    c.globalAlpha = 0.55;
    c.drawImage(paperGrain(), 0, 0, W, H);
    c.restore();
  }

  // ── 장면 ────────────────────────────────────────────

  function intro(c: Ctx, t: number) {
    paper(c);
    // 먹 한 방울: 0.25초 동안 떨어져 닿고, 2.49 첫 음까지 번짐, 그 뒤로도 아주 천천히
    if (t < 0.25) {
      c.fillStyle = COL.ink;
      c.beginPath();
      c.arc(230, 650 - (1 - t / 0.25) * 260, 5, 0, TAU);
      c.fill();
    } else {
      const k = clamp((t - 0.25) / 2.3);
      const r = 1 + 13 * easeOutCubic(k) + Math.max(0, t - 2.55) * 0.35;
      dropBleed!.draw(c, 0, 0, W, H, r, { color: COL.ink, core: 0.5, edge: 0.45, edgeWidth: 3 });
    }
    // 가지: 2.49부터 줄기(갈필 한 획) → 10.2부터 곁가지
    const camZoom = 1 + t * 0.004;
    c.save();
    c.translate(W / 2, H / 2);
    c.scale(camZoom, camZoom);
    c.translate(-W / 2, -H / 2);
    let g = 0;
    if (t > 2.49) g = t < 10.2 ? trunk1Done * ((t - 2.49) / (10.2 - 2.49)) : lerp(trunk1Done, 0.55, (t - 10.2) / (18 - 10.2));
    drawPlum(c, T1, g, 0, { ink: COL.ink, flowers: WHITE_PLUM });
    c.restore();
    title(c, t);
  }

  function verse1(c: Ctx, t: number, video: HTMLVideoElement | null) {
    paper(c);
    // 카메라: 일정한 속도로 가지를 따라 오른쪽 위로(끝에서 감속하지 않음)
    const u = (t - 18) / (48.68 - 18);
    const camZoom = 1.072 + u * 0.18;
    const px = lerp(W / 2, W * 0.58, u);
    const py = lerp(H / 2, H * 0.42, u);
    c.save();
    c.translate(W / 2, H / 2);
    c.scale(camZoom, camZoom);
    c.translate(-px, -py);
    const g = lerp(0.55, 1, clamp((t - 18) / 20));
    // 「다시 피었다」(29.04)에 첫 꽃 — 처음으로 분홍 한 점
    const bloom = t < 29.04 ? 0 : lerp(0.02, 0.1, clamp((t - 29.04) / 10));
    drawPlum(c, T1, g, bloom, { ink: COL.ink, flowers: t < 29.04 ? WHITE_PLUM : PINK_PLUM, bloomSoft: 0.05 });
    c.restore();
    // 전주의 제목은 1절 첫 줄 동안 옅어지며 물러남(계속 조금씩 번짐)
    c.save();
    c.globalAlpha = clamp(1 - (t - 18) / 4);
    if (c.globalAlpha > 0) title(c, t);
    c.restore();

    // 40.56 「추억하듯 되살려 보네」 — 먹이 번지는 자리에서 원본 아야
    if (t >= 40.3) {
      const k = clamp((t - 40.3) / 7);
      const r = 2 + 62 * k + Math.max(0, t - 47.3) * 2;
      const [cv, g2] = layer(c);
      if (!footage(g2, video, 0, 0, W, H)) {
        g2.fillStyle = '#b9a3d8';
        g2.fillRect(0, 0, W, H);
        g2.fillStyle = '#ffffff';
        setFont(g2, 26, fonts.ui, 700);
        g2.textAlign = 'center';
        g2.fillText('(원본 영상 자리 — 재생하면 보입니다)', W * 0.64, H * 0.5);
      }
      footBleed!.clip(g2, 0, 0, W, H, r);
      c.save();
      c.setTransform(1, 0, 0, 1, 0, 0);
      c.drawImage(cv, 0, 0);
      c.restore();
      // 가장자리 먹 테
      footBleed!.draw(c, 0, 0, W, H, r, { color: COL.ink, core: 0, edge: 0.75, edgeWidth: 1.6 });
    }
  }

  /** 향기 선 — 노래의 음높이가 왼쪽에서 오른쪽으로 흘러가는 선. 굵기는 그때 목소리 세기, 잔물결은 비브라토 */
  function scentRibbon(c: Ctx, t: number, alpha: number, color: string, baseY = 380) {
    const N = 90;
    const LAG = 2.6; // 화면 왼쪽 끝 = 2.6초 전 목소리
    const top: Pt[] = [];
    const bot: Pt[] = [];
    const mid: Pt[] = [];
    const fades: number[] = [];
    for (let i = 0; i <= N; i++) {
      const x = lerp(W + 40, -40, i / N);
      const tt = t - (i / N) * LAG;
      // 숨 쉬는 틈에는 직전 음을 붙잡고 굵기만 0으로 — 선이 아래로 튀지 않고 프레이즈마다 끊긴다
      const m = voice.melody(tt, 0.5);
      const h = m.midi > 0 ? clamp((m.midi - 58) / (voice.top - 58)) : 0.4;
      const lv = voice.levelSmooth(tt, 0.25);
      const vib = voice.vibrato(tt);
      const y = baseY - (h - 0.5) * 300 + Math.sin(x / 230 + t * 0.6) * 22 + vib * 16 * m.fade;
      const w = (2 + 30 * lv) * m.fade * (1 - (i / N) * 0.55);
      fades.push(m.fade);
      mid.push([x, y]);
      top.push([x, y - w]);
      bot.push([x, y + w]);
    }
    // 음이 크게 뛰는 자리(다음 프레이즈가 다른 높이에서 시작)는 선을 끊는다 — 세로로 꺾인 이음선이 생기지 않게
    for (let i = 1; i <= N; i++) {
      if (Math.abs(mid[i][1] - mid[i - 1][1]) > 22) {
        for (const j of [i - 1, i]) {
          fades[j] = 0;
          top[j] = [mid[j][0], mid[j][1]];
          bot[j] = [mid[j][0], mid[j][1]];
        }
      }
    }
    c.save();
    c.globalAlpha = alpha * 0.5;
    c.fillStyle = color;
    c.beginPath();
    top.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
    for (let i = bot.length - 1; i >= 0; i--) c.lineTo(bot[i][0], bot[i][1]);
    c.closePath();
    c.fill();
    // 가운데 밝은 실 — 소리가 있는 곳만
    c.globalAlpha = alpha * 0.9;
    c.strokeStyle = '#ffffff';
    c.lineWidth = 1.6;
    c.lineCap = 'round';
    c.beginPath();
    let pen = false;
    mid.forEach(([x, y], i) => {
      if (fades[i] > 0.15) {
        if (pen) c.lineTo(x, y);
        else c.moveTo(x, y);
        pen = true;
      } else pen = false;
    });
    c.stroke();
    // 지금 목소리 자리(오른쪽 끝)에 맺힌 빛
    const [hx, hy] = mid[0];
    const lv = voice.level(t);
    const rad = 6 + 26 * lv;
    const grad = c.createRadialGradient(hx - 40, hy, 0, hx - 40, hy, rad * 2);
    grad.addColorStop(0, 'rgba(255,255,255,0.9)');
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    c.globalAlpha = alpha * clamp(lv * 2);
    c.fillStyle = grad;
    c.beginPath();
    c.arc(hx - 40, hy, rad * 2, 0, TAU);
    c.fill();
    c.restore();
  }

  function chorus1(c: Ctx, t: number) {
    paper(c, '#f1e6e0');
    // 먼 매화(흐림) — 심도 맨 뒤
    c.save();
    c.globalAlpha = 0.55;
    for (let i = 0; i < 3; i++) drawBlurred(c, farTrees!, 260 + i * 420 - ((t - 48.68) * 6) % 420, 330 + (i % 2) * 40, 560, 3.2);
    c.restore();
    depthPetals(c, t, { seed: 3, count: 26, color: '#f4c0cf', heart: COL.pink, layer: 'far', w: W, h: H, wind: 26, fall: 18, near: 90, far: 9, focus: 0.35 });
    // 가지: 처음 7초에 화면을 가로질러 뻗고, 꽃은 '부른 만큼' 핀다
    const g = lerp(0.3, 1, clamp((t - 48.68) / 7.5));
    const sung = (cumAt(t) - cumAt(48.68)) / Math.max(1e-3, cumAt(80) - cumAt(48.68));
    const ls = voice.levelSmooth(t, 0.5);
    c.save();
    const z = 1.03 + (t - 48.68) * 0.002;
    c.translate(W / 2, H / 2);
    c.scale(z, z);
    c.translate(-W / 2, -H / 2);
    drawPlum(c, T2, g, clamp(sung * 1.05), {
      ink: COL.ink,
      flowers: PINK_PLUM,
      breathe: (_b, i) => 0.9 + 0.2 * ls * (0.7 + 0.3 * hash(i)),
    });
    c.restore();
    scentRibbon(c, t, clamp((t - 48.68) / 1.5) * clamp((86 - t) / 2), COL.pinkDeep);
    // 후렴1은 한 옥타브 낮게(C5) 부른다 — 이 구간의 정점에서 작게 터짐(후렴2·3의 C6보다 작게)
    for (const pk of c1Peaks) {
      const age = t - pk.t;
      if (age >= 0 && age < 4) petalBurst(c, age, { seed: Math.round(pk.t * 10), x: W * 0.62, y: H * 0.4, count: 40, color: '#f7c9d6', heart: COL.pinkDeep, power: 420 });
    }
    depthPetals(c, t, { seed: 4, count: 7, color: '#f4c0cf', heart: COL.pink, layer: 'near', w: W, h: H, wind: 30, fall: 20, near: 150, far: 9, focus: 0.35 });
  }

  function chorus2(c: Ctx, t: number) {
    // 연분홍 봄 하늘
    const sky = c.createLinearGradient(0, 0, 0, H);
    sky.addColorStop(0, '#f9eef0');
    sky.addColorStop(1, COL.pinkPale);
    c.fillStyle = sky;
    c.fillRect(0, 0, W, H);
    const nb = (t - 126.35) / BAR;
    const bars = 8;
    const fi = Math.floor(clamp(nb, 0, bars));
    const fr = clamp(nb - fi);
    const g = grow2(t);
    // 카메라: 가지 끝을 지난 1.6초 평균으로 따라감(끝이 마디마다 튀어도 카메라는 고르게) — 먼 숲은 느리게(시차)
    let ax = 0;
    let ay = 0;
    const K = 8;
    for (let k = 0; k < K; k++) {
      const [x, y] = growTip(T3, grow2(t - k * 0.2));
      ax += x / K;
      ay += y / K;
    }
    const camX = Math.max(0, ax - W * 0.6);
    const camY = clamp(ay - H * 0.5, -260, 260) * 0.8;
    c.save();
    c.globalAlpha = 0.5;
    for (let i = 0; i < 5; i++) {
      const x = i * 380 - ((camX * 0.25) % 380);
      drawBlurred(c, farTrees!, x + 120, 300 + (i % 2) * 60, 520, 3.4);
    }
    c.restore();
    depthPetals(c, t, { seed: 6, count: 30, color: '#f7cbd8', heart: COL.pink, layer: 'far', w: W, h: H, wind: 34, fall: 22, near: 100, far: 10, focus: 0.35 });
    c.save();
    c.translate(-camX, -camY);
    const ls = voice.levelSmooth(t, 0.5);
    drawPlum(c, T3, g, clamp(g * 1.02 - 0.06), { ink: COL.ink, flowers: PINK_PLUM, breathe: (_b, i) => 0.9 + 0.22 * ls * (0.7 + 0.3 * hash(i)) });
    const tip = growTip(T3, g);
    c.restore();
    // 마디 첫 박에 가지 끝에서 꽃잎 몇 장
    if (nb >= 0 && nb < bars) {
      const age = fr * BAR;
      petalBurst(c, age, { seed: fi + 40, x: tip[0] - camX, y: tip[1] - camY, count: 14, color: '#f7cbd8', heart: COL.pinkDeep, power: 260, size: 18 });
    }
    const pk = voice.peakAt(t);
    if (pk && pk.peak.t > 126 && pk.peak.t < 160 && pk.age < 4.5) {
      petalBurst(c, pk.age, { seed: 777, x: W * 0.55, y: H * 0.45, count: 110, color: '#f7cbd8', heart: COL.pinkDeep, power: 760, size: 26 });
    }
    depthPetals(c, t, { seed: 7, count: 8, color: '#f7cbd8', heart: COL.pink, layer: 'near', w: W, h: H, wind: 40, fall: 24, near: 170, far: 10, focus: 0.35 });
  }

  function card(c: Ctx, t: number, span: (typeof SPANS)[number]) {
    paper(c);
    depthPetals(c, t, { seed: 9, count: 18, color: '#f4c0cf', heart: COL.pink, w: W, h: H, wind: 20, fall: 14, near: 80, far: 8, alpha: 0.6 });
    c.save();
    c.fillStyle = COL.ink;
    c.textAlign = 'center';
    setFont(c, 30, fonts.ui, 700);
    c.fillText(span.title, W / 2, H / 2 - 10);
    setFont(c, 18, fonts.ui, 500);
    c.globalAlpha = 0.6;
    c.fillText('시험판은 새 도구가 쓰일 구간(전주 · 1절 · 후렴1 · 후렴2)만 그렸습니다', W / 2, H / 2 + 30);
    c.restore();
  }

  // ── 위에 얹는 것 ─────────────────────────────────────

  function hud(c: Ctx, t: number, span: (typeof SPANS)[number]) {
    c.save();
    c.font = `600 14px ${fonts.ui}`;
    c.textBaseline = 'top';
    const label = `시험판 · ${span.title}${span.tools ? `   [${span.tools}]` : ''}`;
    const w = c.measureText(label).width + 20;
    c.fillStyle = 'rgba(20,18,18,0.55)';
    c.fillRect(12, 12, w, 26);
    c.fillStyle = '#fff';
    c.fillText(label, 22, 18);
    // 목소리 계기: 세기 막대 + 음높이
    const lv = voice.level(t);
    const p = voice.pitch(t);
    const x = W - 214;
    const y = 14;
    c.fillStyle = 'rgba(20,18,18,0.55)';
    c.fillRect(x, y, 200, 26);
    c.fillStyle = '#f2a7bd';
    c.fillRect(x + 6, y + 18, 120 * lv, 4);
    c.fillStyle = '#fff';
    const names = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
    const note = p > 0 ? `${names[Math.round(p) % 12]}${Math.floor(Math.round(p) / 12) - 1}` : '—';
    const pk = voice.peakAt(t);
    const inPeak = pk && t < pk.peak.end;
    c.fillText(`목소리 ${note}${inPeak ? '  ★최고음' : ''}`, x + 8, y + 3);
    // 마디·박
    const bpos = (t - BAR_PHASE) / BAR;
    const beat = Math.floor((bpos - Math.floor(bpos)) * 4);
    c.fillText(`마디 ${Math.floor(bpos)} · ${beat + 1}`, x + 132, y + 3);
    c.restore();
  }

  function caption(c: Ctx, t: number, dark: boolean) {
    const line = lineAt(lines, t);
    if (!line) return;
    const shown = chunksShown(line, t);
    const full = line.ja.map((j) => j.text).join(' ');
    const out = clamp((line.end + 0.3 - t) / 0.3);
    c.save();
    const size = fitSize(c, full, fonts.lyric, 36, 1000, 700);
    setFont(c, size, fonts.lyric, 700);
    c.textBaseline = 'alphabetic';
    let x = W / 2 - c.measureText(full).width / 2;
    c.lineJoin = 'round';
    for (let i = 0; i < line.ja.length; i++) {
      const ch = line.ja[i];
      const text = i < line.ja.length - 1 ? `${ch.text} ` : ch.text;
      const w = c.measureText(text).width;
      if (i < shown) {
        const k = clamp((t - ch.t) / 0.3);
        c.globalAlpha = out * k;
        c.lineWidth = 7;
        c.strokeStyle = dark ? 'rgba(20,18,30,0.6)' : 'rgba(245,240,230,0.9)';
        c.strokeText(text, x, 660);
        c.fillStyle = dark ? '#fff' : '#2a2424';
        c.fillText(text, x, 660);
      }
      x += w;
    }
    c.restore();
  }

  function poster(c: Ctx) {
    paper(c);
    c.save();
    c.fillStyle = COL.ink;
    c.textAlign = 'center';
    setFont(c, 150, fonts.brush, 400);
    c.fillText('滿開花', W / 2, 370);
    setFont(c, 22, fonts.lyric, 700);
    c.globalAlpha = 0.75;
    c.fillText('만개화 · 안예은 · 아야 AyaUke cover — 시험판', W / 2, 450);
    setFont(c, 18, fonts.ui, 600);
    c.globalAlpha = 0.6;
    c.fillText('▶  아래 플레이어에서 재생하면 시작됩니다', W / 2, 640);
    c.restore();
  }

  return {
    setLyrics(next) {
      lines = next;
    },
    scenes: () => SPANS.map(({ id, start, end }) => ({ id, start, end })),
    render(main, frame) {
      const s = main.canvas.width / W;
      main.setTransform(s, 0, 0, s, 0, 0);
      main.globalAlpha = 1;
      main.globalCompositeOperation = 'source-over';
      main.filter = 'none';
      main.textAlign = 'left';
      const t = frame.t;
      if (t === null) {
        poster(main);
        return;
      }
      ensure();
      const video = footageReady(frame.footage) ? frame.footage : null;
      const span = SPANS.find((x) => t >= x.start && t < x.end) ?? SPANS[SPANS.length - 1];
      main.save();
      main.beginPath();
      main.rect(0, 0, W, H);
      main.clip();
      if (span.id === 'intro') intro(main, t);
      else if (span.id === 'verse1') verse1(main, t, video);
      else if (span.id === 'chorus1') chorus1(main, t);
      else if (span.id === 'chorus2') chorus2(main, t);
      else card(main, t, span);
      main.restore();
      main.setTransform(s, 0, 0, s, 0, 0);
      main.globalAlpha = 1;
      caption(main, t, false);
      hud(main, t, span);
      // 시작 페이드
      const fade = 1 - clamp(t / 0.3);
      if (fade > 0) {
        main.globalAlpha = fade;
        main.fillStyle = COL.paper;
        main.fillRect(0, 0, W, H);
        main.globalAlpha = 1;
      }
    },
  };
}

export const LAB_DURATION = 247;
export { barT };
