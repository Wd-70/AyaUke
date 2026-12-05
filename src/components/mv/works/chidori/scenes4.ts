// 후렴 2 (장면 24~30) — 흐린 회청 하늘이 갠다 · 간주 2 (장면 31) — 등나무 보라, 곡에서 가장 고요.
import { TAU, clamp, easeOutCubic, hash, lerp, smooth } from '../../engine';
import { pencil } from '../../paint';
import { POSE, type Pose, joints, runPose } from '../odo/pose';
import { aya } from './figure';
import { backdrop, paper, windStreaks } from './fx';
import { COL, type Ctx, H, type Kit, type SceneFn, W, cam, chunkT, span01 } from './kit';

type Pt = [number, number];

const FACE_WIND: Pose = { lean: 0.05, air: 0, la: [-0.42, -0.6], ra: [0.2, 0.1], ll: [-0.09, -0.06], rl: [0.08, 0.05], head: -0.24, fold: 0 };
const UMBRELLA: Pose = { lean: 0, air: 0, la: [-0.3, -0.15], ra: [0.95, 2.5], ll: [-0.08, -0.05], rl: [0.08, 0.05], head: -0.1, fold: 0 };

/** 빗줄기 — 가늘고 비스듬한 선 */
function rain(c: Ctx, t: number, n: number, alpha: number, slant = 0.25) {
  if (alpha <= 0) return;
  c.save();
  c.strokeStyle = '#ffffff';
  c.lineWidth = 1.3;
  c.globalAlpha = alpha;
  c.beginPath();
  for (let i = 0; i < n; i++) {
    const sp = 900 + 300 * hash(i * 3);
    const x0 = hash(i) * (W + 200) - 100;
    const y = ((hash(i * 7) * H + t * sp) % (H + 60)) - 30;
    const x = x0 - y * slant;
    c.moveTo(x, y);
    c.lineTo(x - 22 * slant, y + 22);
  }
  c.stroke();
  c.restore();
}

/** 파문 — (x,y)에서 퍼지는 고리. age 초가 지날수록 커지고 옅어진다 */
function ripple(c: Ctx, x: number, y: number, age: number, scale: number, color: string) {
  if (age < 0 || age > 1.6) return;
  c.save();
  c.strokeStyle = color;
  for (const lag of [0, 0.18]) {
    const a = age - lag;
    if (a < 0) continue;
    c.globalAlpha = 0.6 * (1 - a / 1.6);
    c.lineWidth = 2;
    c.beginPath();
    c.ellipse(x, y, a * 70 * scale, a * 34 * scale, 0, 0, TAU);
    c.stroke();
  }
  c.restore();
}

export function scenes4(kit: Kit): Record<string, SceneFn> {
  /** 등나무 꽃송이 — 위에서 늘어진 송이(작은 꽃 점이 아래로 갈수록 작아짐). sway는 흔들린 각 */
  function raceme(c: Ctx, x: number, top: number, len: number, sway: number, seed: number) {
    for (let i = 0; i < 18; i++) {
      const u = i / 17;
      const a = sway * u * u;
      const px = x + Math.sin(a) * len * u + Math.sin(seed + i) * 3 * (1 - u);
      const py = top + Math.cos(a) * len * u;
      const r = lerp(11, 3, u);
      c.fillStyle = i % 3 ? '#b49be0' : '#8c72c6';
      c.beginPath();
      c.arc(px, py, r, 0, TAU);
      c.fill();
    }
  }

  return {
    /** 24 「風が私を呼んでいる」(후렴 2) — 8번과 거울 구도: 흐린 회청 하늘, 아야는 오른쪽에서 왼쪽 바람을 맞는다 */
    windCalls2(c: Ctx, f) {
      const { t, age } = f;
      backdrop(c, 'skyCloudy', COL.cloudy, 1.12 + 0.02 * age, 0.6 - age * 0.06, -0.2);
      const gust = -(0.8 + 0.2 * Math.sin(t * 1.9) * Math.sin(t * 0.7 + 2));
      windStreaks(c, t, { count: 16, dir: -1, speed: 620, color: '#ffffff', alpha: 0.4, y0: 40, y1: 560, seed: 51, len: 320 });
      const crest = (x: number) => 600 - 36 * Math.exp(-(((x - 850) / 420) ** 2)) + 4 * Math.sin(x * 0.03);
      c.fillStyle = '#dcd6c8';
      c.beginPath();
      c.moveTo(0, H);
      for (let x = 0; x <= W; x += 16) c.lineTo(x, crest(x));
      c.lineTo(W, H);
      c.closePath();
      c.fill();
      c.strokeStyle = '#8b8470';
      c.lineWidth = 1.6;
      c.beginPath();
      for (let i = 0; i < 90; i++) {
        const x = (i / 90) * W + ((i * 37) % 11);
        const y = crest(x) + 2;
        const lean = -(10 + 9 * Math.abs(gust) + 4 * Math.sin(t * 6 + i));
        c.moveTo(x, y);
        c.quadraticCurveTo(x + lean * 0.4, y - 9, x + lean, y - 14 - (i % 3) * 3);
      }
      c.stroke();
      const pose = { ...FACE_WIND, lean: FACE_WIND.lean - 0.03 * (Math.abs(gust) - 0.8) };
      aya(c, 850, crest(850) + 8, 560, pose, { t, wind: gust });
    },

    /** 25 「晴れも私を呼んでいる」 — 구름 사이로 둥근 빛 자국이 하나씩 땅에 떨어진다(빛줄기 없이) */
    sunPatches(c: Ctx, f) {
      const { t, age } = f;
      backdrop(c, 'skyCloudy', COL.cloudy, 1.25, -0.4, -1);
      const G = 330;
      const gg = c.createLinearGradient(0, G, 0, H);
      gg.addColorStop(0, '#cfc8b4');
      gg.addColorStop(1, '#e8e1cf');
      c.fillStyle = gg;
      c.fillRect(0, G, W, H - G);
      // 빛 자국 — 박마다 하나씩 켜지고 천천히 흘러간다
      const beat = kit.beat();
      const start = beat.index(f.span.start);
      const now = beat.index(t);
      for (let b = start; b <= now; b++) {
        const k = b - start;
        const bornAt = beat.timeOf(b);
        const grow = easeOutCubic(span01(t, bornAt, bornAt + 0.6));
        const x = 120 + hash(k * 13) * 1040 + (t - bornAt) * 14;
        const y = G + 60 + hash(k * 7) * (H - G - 120);
        const r = (90 + 90 * hash(k * 3)) * (0.6 + 0.4 * ((y - G) / (H - G)));
        // 둥근 빛 자국 — 원을 납작하게 눌러 땅에 누운 빛으로(가장자리가 잘리지 않게 그라데이션째 눌러 그림)
        const g = c.createRadialGradient(0, 0, 0, 0, 0, r);
        g.addColorStop(0, 'rgba(255,250,232,0.95)');
        g.addColorStop(0.65, 'rgba(255,250,232,0.5)');
        g.addColorStop(1, 'rgba(255,250,232,0)');
        c.save();
        c.globalAlpha = grow;
        c.translate(x, y);
        c.scale(1.6 * grow, 0.55 * grow);
        c.fillStyle = g;
        c.beginPath();
        c.arc(0, 0, r, 0, TAU);
        c.fill();
        c.restore();
      }
      // 빛 자국 사이를 걷는 작은 아야 — 빛에 들어서면 밝아진다
      const ax = 380 + age * 60;
      const ph = beat.pos(t) * Math.PI;
      const walk: Pose = { ...runPose(ph), lean: 0.06, la: [-Math.sin(ph) * 0.45, -Math.sin(ph) * 0.45 + 0.25], ra: [Math.sin(ph) * 0.45, Math.sin(ph) * 0.45 + 0.25], air: 0 };
      const legs = runPose(ph);
      walk.ll = [legs.ll[0] * 0.45, legs.ll[1] * 0.5];
      walk.rl = [legs.rl[0] * 0.45, legs.rl[1] * 0.5];
      aya(c, ax, 560, 200, walk, { t, wind: -0.3, outline: 0.008 });
    },

    /** 26 「ふざけた雨の曇天でさえ」 — 물웅덩이에 원본 아야, 빗방울 파문. 최고음(157.6)에 큰 빗방울 */
    puddle(c: Ctx, f) {
      const { t, video } = f;
      paper(c, '#bdb6a6', 0.6);
      const cx = 640;
      const cy = 350;
      const rx = 470;
      const ry = 250;
      c.save();
      c.beginPath();
      c.ellipse(cx, cy, rx, ry, 0, 0, TAU);
      c.clip();
      backdrop(c, 'skyCloudy', COL.cloudy, 1.4, 0, 1);
      // 웅덩이에 비친 아야(원본) — 물결에 살짝 일렁임
      const src = kit.footageSrc(video, 1.2, 1.0);
      if (video && src) {
        const [sx, sy, sw, sh] = src;
        const bw = 460;
        const bh = 384;
        const bx = cx - bw / 2;
        const by = cy - bh / 2 - 10;
        c.globalAlpha = 0.85;
        for (let i = 0; i < 48; i++) {
          const v = i / 48;
          const off = Math.sin(t * 3 + v * 18) * 3;
          c.drawImage(video, sx, sy + sh * v, sw, sh / 48 + 0.5, bx + off, by + bh * v, bw, bh / 48 + 0.5);
        }
        c.globalAlpha = 1;
      }
      // 가장자리로 갈수록 어둡게(물 깊이)
      const edge = c.createRadialGradient(cx, cy, 120, cx, cy, rx);
      edge.addColorStop(0, 'rgba(60,72,92,0)');
      edge.addColorStop(1, 'rgba(60,72,92,0.55)');
      c.fillStyle = edge;
      c.fillRect(0, 0, W, H);
      // 빗방울 파문 — 여기저기
      for (let i = 0; i < 16; i++) {
        const period = 1.2 + hash(i) * 1.1;
        const ph = (t + hash(i * 5) * period) % period;
        const x = cx + (hash(i * 3 + Math.floor((t + hash(i * 5) * period) / period)) - 0.5) * rx * 1.6;
        const y = cy + (hash(i * 9 + Math.floor((t + hash(i * 5) * period) / period)) - 0.5) * ry * 1.6;
        ripple(c, x, y, ph, 0.7, '#ffffff');
      }
      // 최고음 — 큰 빗방울 하나, 파문이 웅덩이 전체로
      const peak = 157.6;
      ripple(c, cx + 40, cy - 30, t - peak, 5, '#ffffff');
      c.restore();
      c.strokeStyle = '#6f685a';
      c.lineWidth = 3;
      c.beginPath();
      c.ellipse(cx, cy, rx, ry, 0, 0, TAU);
      c.stroke();
      rain(c, t, 60, 0.35);
    },

    /** 27 「私は酔いに酔った振り」 — 우산을 돌리며 빙그르, 11번과 반대로 기울어지는 카메라 */
    umbrella(c: Ctx, f) {
      const { t, age } = f;
      const spinAt = chunkT(kit.lines(), 30, 1); // 酔いに酔った振り
      const tilt = -0.07 * Math.sin(age * 1.5) - 0.03;
      cam(c, 1.06, 640, 360, () => {
        backdrop(c, 'skyCloudy', COL.cloudy, 1.15, 0.3, 0);
        c.fillStyle = '#d6cfbe';
        c.fillRect(-200, 590, W + 400, 400);
        rain(c, t, 70, 0.4, 0.15);
        const x = 640;
        const G = 596;
        const h = 430;
        aya(c, x, G, h, UMBRELLA, { t, wind: 0.25 });
        // 우산 — 오른손에서 위로, 「酔いに酔った振り」부터 빙글빙글
        const j = joints(UMBRELLA, true);
        const hand: Pt = [x + j.rhand[0] * h, G + j.rhand[1] * h];
        const lean = -0.18 + 0.06 * Math.sin(age * 1.3);
        const topP: Pt = [hand[0] + Math.sin(lean) * h * 0.42, hand[1] - Math.cos(lean) * h * 0.42];
        c.strokeStyle = COL.ink;
        c.lineWidth = 4;
        c.beginPath();
        c.moveTo(hand[0], hand[1]);
        c.lineTo(topP[0], topP[1]);
        c.stroke();
        const spin = Math.max(0, t - spinAt) * 5 + age * 0.4;
        c.save();
        c.translate(topP[0], topP[1] + 30);
        c.rotate(lean);
        const R = h * 0.36;
        c.fillStyle = '#fbfaf6';
        c.strokeStyle = COL.ink;
        c.lineWidth = 2.5;
        c.beginPath();
        c.moveTo(-R, 0);
        c.quadraticCurveTo(-R * 0.9, -R * 0.75, 0, -R * 0.78);
        c.quadraticCurveTo(R * 0.9, -R * 0.75, R, 0);
        for (let i = 8; i >= 0; i--) {
          const x0 = lerp(-R, R, i / 8);
          const x1 = lerp(-R, R, (i + 0.5) / 8);
          c.quadraticCurveTo(x1, 14, x0, 0);
        }
        c.closePath();
        c.fill();
        c.stroke();
        // 살 — 돌면서 위치가 바뀐다(정면에서 보는 회전)
        c.lineWidth = 1.6;
        for (let i = 0; i < 8; i++) {
          const a = spin + (i / 8) * Math.PI;
          const sx = Math.cos(a) * R;
          if (Math.sin(a) < 0) continue;
          c.beginPath();
          c.moveTo(0, -R * 0.78);
          c.quadraticCurveTo(sx * 0.7, -R * 0.6, sx, 0);
          c.stroke();
        }
        c.restore();
      }, tilt);
    },

    /** 28 「雲が私を / 木々が私を呼んでいる」 — 웅덩이에 거꾸로 비친 구름과 나무, 끝에 발이 웅덩이를 밟는다 */
    upsideDown(c: Ctx, f) {
      const { t, age } = f;
      const treesAt = chunkT(kit.lines(), 32, 0); // 木々が私を
      paper(c, '#c3bcab', 0.6);
      c.save();
      c.beginPath();
      c.ellipse(640, 360, 600, 300, 0, 0, TAU);
      c.clip();
      // 거꾸로 비친 하늘(위아래 뒤집어 그림)
      c.save();
      c.translate(0, H);
      c.scale(1, -1);
      backdrop(c, 'skyCloudy', COL.cloudy, 1.3, -0.3 + age * 0.03, 0.4);
      c.restore();
      // 거꾸로 선 나무 — 웅덩이 윗가장자리에서 아래로 자란다
      const tk = smooth(span01(t, treesAt - 0.3, treesAt + 1.2));
      for (let i = 0; i < 7; i++) {
        const x = 120 + i * 175 + Math.sin(i * 2.3) * 30;
        const r = (85 + 45 * hash(i)) * tk;
        const top = 70;
        const sw = Math.sin(t * 1.3 + i) * 4;
        c.fillStyle = 'rgba(43,74,122,0.7)';
        c.fillRect(x - 6, top, 12, r * 0.7);
        // 수관 — 둥근 뭉치 여럿(거꾸로라 아래로 부풂)
        c.beginPath();
        for (let k = 0; k < 7; k++) {
          const a = (k / 7) * Math.PI + 0.2;
          const rr = r * (0.42 + 0.12 * hash(i * 7 + k));
          c.moveTo(x + sw + Math.cos(a) * r * 0.55 + rr, top + r * 1.15 + Math.sin(a) * r * 0.5);
          c.arc(x + sw + Math.cos(a) * r * 0.55, top + r * 1.15 + Math.sin(a) * r * 0.5, rr, 0, TAU);
        }
        c.moveTo(x + sw + r * 0.6, top + r * 1.0);
        c.arc(x + sw, top + r * 1.0, r * 0.6, 0, TAU);
        c.fill();
      }
      // 물결 — 수면이 살짝 일렁여 그림이 가로로 떨린다
      c.globalAlpha = 0.18;
      c.strokeStyle = '#ffffff';
      c.lineWidth = 2;
      for (let i = 0; i < 12; i++) {
        const y = 90 + i * 48 + Math.sin(t * 1.5 + i) * 6;
        c.beginPath();
        c.moveTo(80, y);
        c.bezierCurveTo(400, y - 8, 880, y + 8, 1200, y);
        c.stroke();
      }
      c.globalAlpha = 1;
      // 끝 1초 — 샌들 신은 발이 웅덩이를 밟아 파문이 퍼짐
      const stepAt = f.span.end - 1.1;
      ripple(c, 760, 470, t - stepAt, 3.5, '#ffffff');
      c.restore();
      c.strokeStyle = '#6f685a';
      c.lineWidth = 3;
      c.beginPath();
      c.ellipse(640, 360, 600, 300, 0, 0, TAU);
      c.stroke();
      const foot = smooth(span01(t, stepAt - 0.5, stepAt));
      if (foot > 0) {
        // 위에서 본 발(금색 샌들) — 화면 아래에서 들어와 디딘다
        const fy = lerp(H + 60, 470, foot);
        c.fillStyle = '#ffe7de';
        c.beginPath();
        c.ellipse(760, fy - 30, 26, 52, 0, 0, TAU);
        c.fill();
        c.fillStyle = COL.gold;
        c.beginPath();
        c.ellipse(760, fy + 6, 34, 22, 0, 0, TAU);
        c.fill();
        c.strokeStyle = COL.ink;
        c.lineWidth = 2;
        c.stroke();
      }
    },

    /** 29 「風下からり晴天」 — 비가 그치고 젖은 땅이 반짝, 14번과 반대 방향으로 달린다 */
    clearRun(c: Ctx, f) {
      const { t, age } = f;
      backdrop(c, 'skyNoon', COL.sky, 1.25, 0.5 - age * 0.08, -0.3);
      windStreaks(c, t, { count: 20, dir: -1, speed: 860, color: '#ffffff', alpha: 0.5, y0: 40, y1: 600, seed: 61, len: 340 });
      const G = 600;
      c.fillStyle = '#e3ddcc';
      c.fillRect(0, G, W, H - G);
      // 젖은 땅의 반짝임
      for (let i = 0; i < 40; i++) {
        const x = ((hash(i) * W + age * 600) % (W + 20)) - 10;
        const y = G + 10 + hash(i * 3) * (H - G - 20);
        const tw = 0.5 + 0.5 * Math.sin(t * 9 + i * 2.1);
        c.fillStyle = `rgba(255,255,255,${0.75 * tw})`;
        c.beginPath();
        c.arc(x, y, 1.5 + 2 * tw, 0, TAU);
        c.fill();
      }
      const ph = t * 2.2 * Math.PI;
      for (const [lag, a] of [[0.12, 0.18], [0.06, 0.32]] as const) {
        aya(c, 680 + lag * 600, G + 4, 360, runPose(ph - lag * 2.2 * Math.PI), { t: t - lag, wind: -0.85, silhouette: COL.white, alpha: a, flip: true });
      }
      aya(c, 680, G + 4, 360, runPose(ph), { t, wind: -0.85, flip: true });
    },

    /** 30 「目眩晴れ 白い蘭の月」 — 흰 난초 꽃잎 하나가 선으로 그려지고, 그 꽃잎이 그대로 낮달이 된다 */
    orchidMoon(c: Ctx, f) {
      const { t, age, dur } = f;
      const moonAt = chunkT(kit.lines(), 34, 1); // 白い蘭の月
      backdrop(c, 'skyNoon', COL.sky, 1.2, -0.6, -1);
      // 꽃잎(위가 넓고 아래가 뾰족) → 동그라미로 모양을 이어받는다
      // 꽃잎을 충분히 보여 준 뒤(「白い蘭の月」 1초 뒤부터) 달로
      const morph = smooth(span01(t, moonAt + 1.0, moonAt + 3.4));
      const cx = lerp(640, 300, morph);
      const cy = lerp(380, 170, morph);
      const size = lerp(230, 34, morph);
      const pts: Pt[] = [];
      for (let i = 0; i <= 48; i++) {
        const a = (i / 48) * TAU;
        // 꽃잎(물방울꼴): 위가 넓고 아래 끝이 뾰족 → 달(원)로
        const px = Math.sin(a) * 0.46 * (0.62 + 0.38 * Math.cos(a)) * (1 - 0.25 * Math.max(0, -Math.cos(a)));
        const py = -Math.cos(a);
        pts.push([cx + lerp(px, Math.sin(a), morph) * size, cy + lerp(py, -Math.cos(a), morph) * size]);
      }
      const draw = clamp(age / 1.2);
      const fill = smooth(span01(age, 0.9, 1.8));
      if (fill > 0) {
        c.save();
        c.globalAlpha = fill * lerp(1, 0.8, morph);
        c.fillStyle = '#ffffff';
        c.beginPath();
        pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
        c.closePath();
        c.fill();
        // 꽃잎 결(달이 되면 사라짐)
        c.globalAlpha = 0.25 * (1 - morph);
        c.strokeStyle = COL.skyPale;
        c.lineWidth = 2;
        for (let k = -2; k <= 2; k++) {
          c.beginPath();
          c.moveTo(cx, cy + size * 0.9);
          c.quadraticCurveTo(cx + k * size * 0.12, cy, cx + k * size * 0.22, cy - size * 0.8);
          c.stroke();
        }
        c.restore();
      }
      if (morph < 1) pencil(c, pts, draw, { width: 3, color: '#ffffff', seed: 13, alpha: 1 - morph });
      // 끝으로 갈수록 등나무 보라 저녁빛이 번져 다음 장면(간주 2)으로
      const dusk = smooth(span01(age, dur - 2.5, dur));
      if (dusk > 0) {
        c.fillStyle = `rgba(154,134,200,${0.85 * dusk})`;
        c.fillRect(0, 0, W, H);
      }
    },

    /** 31 간주 2 — 등나무 보라 저녁빛, 늘어진 등나무 아래 쉬는 아야. 바람이 멎었다가 무음 끝에 꽃송이가 살짝 흔들린다 */
    wisteria(c: Ctx, f) {
      const { t, age } = f;
      const C = kit.cues();
      backdrop(c, 'wisteria', COL.wisteria, 1.08 + 0.01 * age, -0.3 + age * 0.02, -0.4);
      c.fillStyle = 'rgba(94,77,140,0.18)';
      c.fillRect(0, 0, W, H);
      // 바람: 간주 동안 잦아들어 거의 멎고, 무음 끝(windBack)부터 살짝 → 후렴 3 직전 확
      const calm = 1 - smooth(clamp(age / 3));
      const back = smooth(span01(t, C.windBack, C.chorus3)) * 0.6;
      const wind = 0.25 * calm + back;
      // 벤치와 앉은 아야(옆모습)
      const G = 600;
      c.fillStyle = '#5e4d8c';
      c.fillRect(380, G - 92, 360, 14);
      c.fillRect(400, G - 78, 10, 78);
      c.fillRect(710, G - 78, 10, 78);
      c.fillStyle = 'rgba(94,77,140,0.3)';
      c.fillRect(0, G, W, H - G);
      aya(c, 560, G - 6, 330, { ...POSE.sit, head: 0.1 - 0.25 * back }, { t, wind: wind * 0.8, outline: 0.006 });
      // 앞쪽에 늘어진 등나무 송이 — 바람에 따라 흔들림
      for (let i = 0; i < 9; i++) {
        const x = 60 + i * 150 + Math.sin(i * 1.7) * 30;
        const len = 160 + 90 * hash(i * 3);
        const sway = wind * (0.8 + 0.3 * Math.sin(t * 2.2 + i)) + 0.03 * Math.sin(t * 0.9 + i);
        raceme(c, x, -10, len, sway, i);
      }
      // 마디 표시 — 간주 여덟 마디
      const bar = Math.floor(kit.beat().pos(t) / 4) - 90;
      c.fillStyle = 'rgba(255,255,255,0.6)';
      c.font = `600 18px ${kit.fonts.hand}`;
      c.textAlign = 'right';
      c.fillText(`${clamp(bar, 1, 8)} / 8`, W - 30, H - 24);
    },
  };
}
