// 브릿지·정지(컷 26~29) — 짙은 밤 + 벽난로 주황(작게). 따뜻하지만 좁은 빛 → 반주가 멎으면 검정에 크림 선 하나(PLAN.md 색 규칙).
// 26 낮은 각도, 벽난로 앞 빈 의자 두 개 → 27 전화선이 벽난로 불꽃 윤곽을 그린다 → 28 의자에서 일어나 고개를 젓고, 불이 훅 꺼진다
// → 29 반주 정지 — 검정 화면에 크림 선 하나가 떨리다 하트로 감긴다(드롭의 하트 창으로).
import { TAU, clamp, hash, lerp } from '../../engine';
import { mixHex } from '../../paint';
import { P, type Pose, drawAya, mixPose, washPal } from './aya';
import { drawCord, drawWire, heartPts, line, morph, resample, through } from './cord';
import { COL, type Ctx, H, type Kit, type Pt, type SceneFn, W, easeIn, easeInOut, paper, portrait, span01, zoomAt } from './kit';
import { glow } from './props';

const BG = '#131828';
const LINE = 'rgba(244,234,214,0.42)';
const EMBER = COL.ember;
const GOLD = '#ffc46b';

/** 흔들리는 불꽃 한 덩이(물방울 모양) — (x, y) 밑동, h 높이 */
function flame(c: Ctx, x: number, y: number, w: number, h: number, t: number, seed: number, color: string) {
  const sway = Math.sin(t * 7 + seed) * w * 0.25 + Math.sin(t * 11.3 + seed * 2) * w * 0.12;
  const hh = h * (0.85 + 0.15 * Math.sin(t * 9 + seed * 3));
  c.beginPath();
  c.moveTo(x - w / 2, y);
  c.bezierCurveTo(x - w * 0.6, y - hh * 0.45, x + sway - w * 0.15, y - hh * 0.7, x + sway, y - hh);
  c.bezierCurveTo(x + sway + w * 0.15, y - hh * 0.7, x + w * 0.6, y - hh * 0.45, x + w / 2, y);
  c.closePath();
  c.fillStyle = color;
  c.fill();
}

/** 벽난로 — (x, floor) 바닥 가운데, w 폭. fire 0~1(불 세기). 둥근 번짐은 주황 하나 */
function fireplace(c: Ctx, x: number, floor: number, w: number, t: number, fire: number, stockings = false) {
  const h = w * 0.86;
  const L = x - w / 2;
  const T = floor - h;
  const ow = w * 0.56;
  const oh = h * 0.6;
  c.save();
  if (fire > 0) glow(c, x, floor - oh * 0.35, w * 1.5, EMBER, 0.75 * fire);
  c.strokeStyle = LINE;
  c.lineWidth = 3;
  c.lineJoin = 'round';
  // 벽난로 틀·선반
  c.beginPath();
  c.rect(L, T, w, h);
  c.moveTo(L - w * 0.06, T);
  c.lineTo(L + w * 1.06, T);
  c.lineTo(L + w * 1.06, T - h * 0.06);
  c.lineTo(L - w * 0.06, T - h * 0.06);
  c.closePath();
  c.stroke();
  // 아궁이(아치)
  c.beginPath();
  c.moveTo(x - ow / 2, floor);
  c.lineTo(x - ow / 2, floor - oh + ow / 2);
  c.arc(x, floor - oh + ow / 2, ow / 2, Math.PI, 0);
  c.lineTo(x + ow / 2, floor);
  c.fillStyle = '#0b0d16';
  c.fill();
  c.stroke();
  // 장작 + 불꽃
  c.save();
  c.clip();
  if (fire > 0) {
    c.globalAlpha = fire;
    flame(c, x - ow * 0.16, floor - h * 0.08, ow * 0.3, oh * 0.62, t, 1, EMBER);
    flame(c, x + ow * 0.14, floor - h * 0.08, ow * 0.28, oh * 0.55, t, 2.4, EMBER);
    flame(c, x, floor - h * 0.08, ow * 0.34, oh * 0.78, t, 4.1, EMBER);
    flame(c, x - ow * 0.02, floor - h * 0.08, ow * 0.18, oh * 0.42, t, 5.3, GOLD);
    c.globalAlpha = 1;
  }
  c.fillStyle = '#2a1f1c';
  c.beginPath();
  c.roundRect(x - ow * 0.38, floor - h * 0.1, ow * 0.76, h * 0.06, h * 0.03);
  c.fill();
  c.restore();
  // 양말 두 짝(선반 끝에)
  if (stockings) {
    for (const sx of [-0.32, 0.32]) {
      const px = x + sx * w;
      c.beginPath();
      c.moveTo(px - 16, T + 6);
      c.lineTo(px - 16, T + 70);
      c.quadraticCurveTo(px - 16, T + 96, px + 14, T + 96);
      c.lineTo(px + 22, T + 80);
      c.lineTo(px + 6, T + 70);
      c.lineTo(px + 6, T + 6);
      c.closePath();
      c.stroke();
    }
  }
  c.restore();
  return { mouth: [x, floor - oh * 0.4] as Pt, opening: { x: x - ow / 2, y: floor - oh, w: ow, h: oh } };
}

/** 뒤에서 본 안락의자(실루엣 + 불 쪽 가장자리 주황 빛) */
function chairBack(c: Ctx, x: number, base: number, s: number, rimSide: 1 | -1, fire: number) {
  const shape = () => {
    c.beginPath();
    c.moveTo(x - s * 0.5, base);
    c.lineTo(x - s * 0.5, base - s * 0.55);
    c.quadraticCurveTo(x - s * 0.62, base - s * 0.62, x - s * 0.56, base - s * 0.72);
    c.lineTo(x - s * 0.4, base - s * 0.72);
    c.lineTo(x - s * 0.38, base - s * 1.05);
    c.bezierCurveTo(x - s * 0.36, base - s * 1.32, x + s * 0.36, base - s * 1.32, x + s * 0.38, base - s * 1.05);
    c.lineTo(x + s * 0.4, base - s * 0.72);
    c.lineTo(x + s * 0.56, base - s * 0.72);
    c.quadraticCurveTo(x + s * 0.62, base - s * 0.62, x + s * 0.5, base - s * 0.55);
    c.lineTo(x + s * 0.5, base);
    c.closePath();
  };
  c.save();
  shape();
  c.fillStyle = '#0b0d16';
  c.fill();
  // 불 쪽 가장자리 빛 — 선을 불 쪽으로 조금 밀어 그어 윤곽 한쪽만 밝게
  c.clip();
  c.translate(-rimSide * 5, 2);
  shape();
  c.strokeStyle = EMBER;
  c.globalAlpha = 0.65 * fire;
  c.lineWidth = 6;
  c.stroke();
  c.restore();
}

export function scenesBridge(K: Kit): Record<string, SceneFn> {
  const nb = (t: number) => K.beat().pos(t);

  // ── 26 낮은 각도 — 벽난로 앞 빈 의자 두 개 ─────────────────────────
  const s26: SceneFn = (c, f) => {
    const t = f.t;
    paper(c, BG, COL.cream, 0.04);
    const oh = span01(t, K.chunk(23, 1), K.chunk(23, 1) + 2.4);
    const fire = 0.85 + 0.1 * Math.sin(t * 3) + 0.15 * Math.sin(oh * Math.PI * 3) * (oh > 0 && oh < 1 ? 1 : 0);
    zoomAt(c, 1 + 0.02 * f.age, 640, 420, () => {
      // 바닥선(낮은 각도 — 바닥이 넓게)
      c.save();
      c.strokeStyle = LINE;
      c.lineWidth = 2;
      c.beginPath();
      c.moveTo(0, 560);
      c.lineTo(W, 560);
      for (let i = -6; i <= 6; i++) {
        c.moveTo(640 + i * 40, 560);
        c.lineTo(640 + i * 260, H + 20);
      }
      c.globalAlpha = 0.5;
      c.stroke();
      c.restore();
      fireplace(c, 640, 560, 430, t, fire, true);
      chairBack(c, 300, 790, 420, 1, fire);
      chairBack(c, 980, 790, 420, -1, fire);
    });
  };

  // ── 27 전화선이 벽난로 불꽃 윤곽을 그린다(주황 작게) ──────────────────
  /** 불꽃 윤곽(밑동이 둥글고 끝이 왼쪽으로 휜 큰 혀 + 양옆 작은 혀) — 가운데 기준, 폭 ≈ 0.9 */
  const FLAME_KEYS: Pt[] = [
    [0, 0.5], [-0.3, 0.45], [-0.44, 0.28], [-0.46, 0.08], [-0.38, -0.12], [-0.43, -0.32], [-0.26, -0.18], [-0.17, -0.38],
    [-0.07, -0.64], [0.01, -0.42], [0.12, -0.3], [0.24, -0.5], [0.3, -0.22], [0.42, -0.02], [0.46, 0.18], [0.4, 0.36], [0.26, 0.47],
  ];
  const FLAME_PATH = through(FLAME_KEYS, 8, true);
  const s27: SceneFn = (c, f) => {
    const t = f.t;
    paper(c, BG, COL.cream, 0.04);
    const z = 1.0 + 0.04 * f.age;
    zoomAt(c, z, 640, 380, () => {
      fireplace(c, 640, 760, 900, t, 0.35, true);
      // 불꽃 윤곽 — 고르게 그려지고, 다 그린 뒤엔 흔들린다
      const p = clamp((nb(t) - nb(f.span.start) + 0.2) / ((nb(f.span.end) - nb(f.span.start)) * 0.7));
      const S = 300;
      const pts = FLAME_PATH.map(([x, y], i) => {
        const wob = 7 * Math.sin(t * 8 + i * 0.35) * (y < -0.15 ? 1 : 0.25);
        return [640 + x * S + wob, 520 + y * S] as Pt;
      });
      const L = line(pts);
      c.save();
      c.globalAlpha = 0.18 * p;
      c.fillStyle = EMBER;
      c.beginPath();
      pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
      c.fill();
      c.restore();
      drawCord(c, L, { color: EMBER, shade: '#9c4a1a', shine: GOLD, width: 4, radius: 8, pitch: 11, tilt: 0.45, spin: -t * 0.8 }, 0, p * L.total);
      // 오르는 불티
      c.save();
      c.fillStyle = GOLD;
      for (let i = 0; i < 18; i++) {
        const k = ((t * (0.35 + 0.3 * hash(i)) + hash(i * 7)) % 1);
        c.globalAlpha = (1 - k) * 0.8;
        c.beginPath();
        c.arc(640 + (hash(i * 3) - 0.5) * 260 + 20 * Math.sin(t * 2 + i), 560 - k * 420, 2.5, 0, TAU);
        c.fill();
      }
      c.restore();
    });
  };

  // ── 28 의자에서 일어나 고개를 젓는다 → 불이 훅 꺼진다 ───────────────────
  const SIT: Pose = P({ face: 0.95, lean: 0.14, head: 0.12, la: [0.45, 1.25], ra: [0.35, 1.15], ll: [1.45, 0.05], rl: [1.4, 0.1] });
  const STAND: Pose = P({ face: 0.9, lean: 0.02, head: -0.04, la: [-0.12, -0.06], ra: [0.12, 0.06] });
  const s28: SceneFn = (c, f) => {
    const t = f.t;
    paper(c, BG, COL.cream, 0.04);
    // 끝까지 움직이게 — 아주 천천히 다가간다(일어선 뒤 고개 젓기가 잦아들면 불이 꺼지기 전까지 화면이 거의 멈췄다)
    const zz = 1 + 0.018 * f.age;
    c.save();
    c.translate(560, 470);
    c.scale(zz, zz);
    c.translate(-560, -470);
    const out = span01(t, f.span.end - 0.45, f.span.end - 0.1);
    const fire = (1 - out) * (0.9 + 0.1 * Math.sin(t * 3));
    // 불은 화면 오른쪽 밖 — 오른쪽에서 비치는 주황
    glow(c, W + 80, 420, 900, EMBER, 0.8 * fire);
    // 앉아 있다가 둘째 박쯤 일어난다(컷이 가사 첫 덩어리에서 시작하므로 그 시각 기준으로는 늦게)
    const up = easeInOut(span01(t, f.span.start + 0.7, f.span.start + 1.7));
    const no = span01(t, K.chunk(25, 1), K.chunk(25, 1) + 1.6);
    const AH = 560;
    const AG = 700;
    const AX = lerp(500, 500 + 0.22 * AH, up);
    let pose = mixPose(SIT, STAND, up);
    if (no > 0 && no < 1) pose = { ...pose, head: pose.head + 0.16 * Math.sin(no * TAU * 2) * (1 - no) };
    // 옆에서 본 안락의자(실루엣) — 앉은 자리 뒤
    c.save();
    c.fillStyle = '#0b0d16';
    c.strokeStyle = EMBER;
    c.lineWidth = 4;
    c.globalAlpha = 1;
    c.beginPath();
    c.roundRect(380, 330, 90, 350, 30);
    c.roundRect(390, 530, 260, 70, 18);
    c.roundRect(600, 480, 60, 130, 20);
    c.fill();
    c.globalAlpha = 0.55 * fire;
    c.beginPath();
    c.moveTo(660, 486);
    c.lineTo(660, 600);
    c.moveTo(470, 336);
    c.lineTo(470, 520);
    c.stroke();
    c.restore();
    // 역광 — 몸은 어둡게 가라앉히고 불 쪽(오른쪽) 가장자리만 주황으로 빛난다(온몸을 주황으로 칠하면 납작했다)
    if (fire > 0.02) drawAya(c, AX + 5 * fire, AG - 1, AH, pose, t, { silhouette: EMBER, alpha: 0.9 * fire });
    // 한 벌의 어두운 색으로 한 번에(반투명으로 덧칠하면 여러 조각이 비쳐 유령처럼 보인다) — 불빛이 조금 물든 어둠
    const dark = washPal('#2a2236', 0.58, '#120e14');
    const warm = (x: string) => mixHex(x, EMBER, 0.1 * fire);
    const pal = { ...dark, hair: warm(dark.hair), hairTip: warm(dark.hairTip), skin: warm(dark.skin), dress: warm(dark.dress), accent: warm(dark.accent), tie: warm(dark.tie), flower: warm(dark.flower) };
    drawAya(c, AX, AG, AH, pose, t, { pal });
    // 불이 꺼지면 어둠이 덮는다
    if (out > 0) {
      c.save();
      c.fillStyle = COL.black;
      c.globalAlpha = 0.85 * out;
      c.fillRect(0, 0, W, H);
      c.restore();
    }
    // 바닥선
    c.save();
    c.strokeStyle = LINE;
    c.lineWidth = 2;
    c.globalAlpha = 1 - out;
    c.beginPath();
    c.moveTo(0, AG + 2);
    c.lineTo(W, AG + 2);
    c.stroke();
    c.restore();
    c.restore();
  };

  // ── 29 반주 정지 — 검정에 크림 선 하나가 떨리다 하트로 감긴다 ──────────────
  const N = 160;
  // 드롭(30)의 하트 창과 같은 자리·크기 — 쇼츠(세로)는 판 가운데 아래쪽에 조금 크게
  const heartIn = new Map<boolean, Pt[]>();
  const heart = () => {
    const tall = portrait();
    if (!heartIn.has(tall)) heartIn.set(tall, resample(line(tall ? heartPts(W / 2, 500, 285, 220) : heartPts(640, 330, 250, 220)), N));
    return heartIn.get(tall)!;
  };
  const s29: SceneFn = (c, f) => {
    const t = f.t;
    c.fillStyle = COL.black;
    c.fillRect(0, 0, W, H);
    // 감기기는 점점 빨라지며 드롭(마디 61 첫 박)으로 그대로 들어간다 — 끝에서 느려지면 멈췄다 넘어가는 것처럼 보였다
    const curlT0 = K.bar(61) - 0.9;
    const curl = easeIn(span01(t, curlT0, K.bar(61)));
    const flat: Pt[] = [];
    for (let i = 0; i < N; i++) {
      const u = i / (N - 1);
      const x = lerp(-30, W + 30, u);
      const env = 0.6 + 0.4 * Math.sin(t * 2.3);
      const y = (portrait() ? 520 : 360) + (3.5 * Math.sin(u * 52 + t * 31) + 2 * Math.sin(u * 17 - t * 19)) * env * Math.sin(Math.PI * u);
      flat.push([x, y]);
    }
    const L = line(morph(flat, heart(), curl));
    if (curl <= 0) drawWire(c, L, COL.cream, 2.4);
    else drawCord(c, L, { color: COL.cream, shade: '#a99f8e', shine: '#ffffff', width: 2.4 + 1.4 * curl, radius: 8 * curl, pitch: 11, tilt: 0.45, spin: -t });
  };

  return { '26': s26, '27': s27, '28': s28, '29': s29 };
}
