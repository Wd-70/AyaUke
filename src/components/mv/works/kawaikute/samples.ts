// 시안(샘플 샷) — 기획 확인용. 주요 장면 여섯 개를 색 조합 세 가지로 그린다(PLAN.md '연출 기법 검토').
// 정식 장면을 만들면 이 파일의 그림을 장면으로 옮기고 시안 모드는 없앤다.
import { TAU, clamp, hash, lerp, setFont } from '../../engine';
import { AYA_DAY, type AyaPalette, aya } from '../chidori/figure';
import { POSE, type Pose } from '../odo/pose';
import { type HeartDraw, type HeartStyle, drawHeart3d } from './heart3d';

type Ctx = CanvasRenderingContext2D;
export const W = 1280;
export const H = 720;

export interface Fonts {
  pop: string;
  dot: string;
  hand: string;
  ko: string;
}

/** 색 조합 — paper 밝은 바탕, main 강한 바탕, soft 옅은 바탕, ink 글자·선, alt 두 번째 강조, grass 「ｗ」 풀 */
export interface Scheme {
  name: string;
  paper: string;
  main: string;
  soft: string;
  ink: string;
  alt: string;
  gray: string;
  grass: string;
  /** 아야 리본·베레모·핀 */
  hairAcc: string;
}

export const SCHEMES: Scheme[] = [
  {
    name: 'A 핑크·블랙',
    paper: '#fff4f8',
    main: '#ff6fa5',
    soft: '#ffd3e3',
    ink: '#1d1a1f',
    alt: '#ffffff',
    gray: '#a59ca8',
    grass: '#1d1a1f',
    hairAcc: '#1d1a1f',
  },
  {
    name: 'B 유메카와 파스텔',
    paper: '#fbf8ff',
    main: '#b79cf2',
    soft: '#dff6ec',
    ink: '#4b3d7a',
    alt: '#ffb8d6',
    gray: '#b3aec4',
    grass: '#7fd9b4',
    hairAcc: '#2a2340',
  },
  {
    name: 'C 크림·라벤더·노랑',
    paper: '#fff7e6',
    main: '#ffd45c',
    soft: '#ece3ff',
    ink: '#2e2a4f',
    alt: '#a98be0',
    gray: '#b9b2a6',
    grass: '#8fcf6a',
    hairAcc: '#1d1a1f',
  },
];

export const SAMPLES = ['인물', '리플라이', '후렴', '사진 부스', '장비', '거울', '풀밭'] as const;
export const SLOT = 4;

// ── 기본 도형 ─────────────────────────────────

function heartPath(c: Ctx, x: number, y: number, s: number) {
  // (x, y) 가운데, s 폭의 절반
  c.moveTo(x, y + s * 0.95);
  c.bezierCurveTo(x - s * 1.25, y + s * 0.15, x - s * 1.05, y - s * 0.95, x - s * 0.5, y - s * 0.9);
  c.bezierCurveTo(x - s * 0.15, y - s * 0.88, x, y - s * 0.6, x, y - s * 0.45);
  c.bezierCurveTo(x, y - s * 0.6, x + s * 0.15, y - s * 0.88, x + s * 0.5, y - s * 0.9);
  c.bezierCurveTo(x + s * 1.05, y - s * 0.95, x + s * 1.25, y + s * 0.15, x, y + s * 0.95);
  c.closePath();
}

function heart(c: Ctx, x: number, y: number, s: number, fill: string, rot = 0) {
  c.save();
  c.translate(x, y);
  c.rotate(rot);
  c.beginPath();
  heartPath(c, 0, 0, s);
  c.fillStyle = fill;
  c.fill();
  c.restore();
}

/** 네 갈래 반짝이(방사선이 아니라 오목한 별) */
function sparkle(c: Ctx, x: number, y: number, r: number, fill: string) {
  c.beginPath();
  c.moveTo(x, y - r);
  c.quadraticCurveTo(x, y, x + r, y);
  c.quadraticCurveTo(x, y, x, y + r);
  c.quadraticCurveTo(x, y, x - r, y);
  c.quadraticCurveTo(x, y, x, y - r);
  c.fillStyle = fill;
  c.fill();
}

/** 망점 — 사각 영역에 기울인 격자 점, 세기는 위치 함수 */
function halftone(c: Ctx, x0: number, y0: number, w: number, h: number, step: number, color: string, k: (x: number, y: number) => number) {
  c.save();
  c.beginPath();
  c.rect(x0, y0, w, h);
  c.clip();
  c.fillStyle = color;
  c.beginPath();
  for (let y = y0 - step; y < y0 + h + step; y += step) {
    const row = Math.round((y - y0) / step);
    for (let x = x0 - step + (row % 2 ? step / 2 : 0); x < x0 + w + step; x += step) {
      const r = (step / 2) * clamp(k(x, y));
      if (r < 0.4) continue;
      c.moveTo(x + r, y);
      c.arc(x, y, r, 0, TAU);
    }
  }
  c.fill();
  c.restore();
}

/** 종이결 — 잔 점 */
function grain(c: Ctx, color: string, alpha: number, seed = 1) {
  c.save();
  c.globalAlpha = alpha;
  c.fillStyle = color;
  for (let i = 0; i < 900; i++) {
    const x = hash(i * 31 + seed * 7919) * W;
    const y = hash(i * 77 + seed * 104729) * H;
    c.fillRect(x, y, 1.6, 1.6);
  }
  c.restore();
}

/** 판 어긋남 글자 — 같은 글자를 두 색으로 조금 비켜 찍는다(리소그래프) */
function misText(c: Ctx, text: string, x: number, y: number, size: number, font: string, a: string, b: string, off = 6) {
  setFont(c, size, font);
  c.fillStyle = b;
  c.fillText(text, x + off, y + off * 0.6);
  c.fillStyle = a;
  c.fillText(text, x, y);
}

function bubble(c: Ctx, x: number, y: number, text: string, f: Fonts, fill: string, ink: string, size = 26, tailLeft = true) {
  setFont(c, size, f.dot);
  const w = c.measureText(text).width + size * 1.2;
  const h = size * 1.75;
  c.beginPath();
  c.roundRect(x - w / 2, y - h / 2, w, h, h / 2);
  const tx = tailLeft ? x - w / 2 + h * 0.6 : x + w / 2 - h * 0.6;
  c.moveTo(tx - 8, y + h / 2 - 2);
  c.lineTo(tx - (tailLeft ? 16 : -16), y + h / 2 + 12);
  c.lineTo(tx + 10, y + h / 2 - 2);
  c.fillStyle = fill;
  c.fill();
  c.fillStyle = ink;
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.fillText(text, x, y + 1);
  c.textAlign = 'left';
  c.textBaseline = 'alphabetic';
  return w;
}

/** 「ごめん」 도장 — 비뚤어진 둥근 네모 테 + 글자, 잉크가 덜 묻은 얼룩 */
function stamp(c: Ctx, x: number, y: number, s: number, rot: number, text: string, f: Fonts, ink: string, paper: string, seed: number) {
  c.save();
  c.translate(x, y);
  c.rotate(rot);
  c.strokeStyle = ink;
  c.lineWidth = s * 0.08;
  c.beginPath();
  c.roundRect(-s * 1.25, -s * 0.55, s * 2.5, s * 1.1, s * 0.22);
  c.stroke();
  setFont(c, s * 0.78, f.pop);
  c.fillStyle = ink;
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.fillText(text, 0, s * 0.04);
  c.textAlign = 'left';
  c.textBaseline = 'alphabetic';
  c.fillStyle = paper;
  for (let i = 0; i < 26; i++) {
    const px = (hash(seed * 131 + i) - 0.5) * s * 2.6;
    const py = (hash(seed * 257 + i * 17 + 3) - 0.5) * s * 1.2;
    c.globalAlpha = 0.55;
    c.beginPath();
    c.arc(px, py, s * 0.03 + hash(seed * 389 + i * 29 + 7) * s * 0.05, 0, TAU);
    c.fill();
  }
  c.restore();
}

/** 자막 — 일본어 한 줄 + 한국어 번역 */
/** 시안 자막을 그릴지 — 콘티 미리 보기에서는 진짜 가사 자막을 따로 쓰므로 끈다 */
let subtitlesOn = true;

/** 시안 자막을 그리는 장면 함수를 자막 없이 부른다 — 진짜 가사 자막과 겹치지 않게 */
export function withoutSubtitles(draw: () => void) {
  const prev = subtitlesOn;
  subtitlesOn = false;
  try {
    draw();
  } finally {
    subtitlesOn = prev;
  }
}

function subtitle(c: Ctx, ja: string, ko: string, f: Fonts, ink: string, halo: string, y = H - 74) {
  if (!subtitlesOn) return;
  c.textAlign = 'center';
  c.lineJoin = 'round';
  setFont(c, 40, f.pop);
  c.strokeStyle = halo;
  c.lineWidth = 10;
  c.strokeText(ja, W / 2, y);
  c.fillStyle = ink;
  c.fillText(ja, W / 2, y);
  setFont(c, 21, f.ko);
  c.lineWidth = 7;
  c.strokeText(ko, W / 2, y + 34);
  c.fillText(ko, W / 2, y + 34);
  c.textAlign = 'left';
}

/** 구석 장식 글자 — 구간 이름·마디 */
function corner(c: Ctx, f: Fonts, ink: string, left: string, right: string) {
  c.save();
  c.globalAlpha = 0.75;
  c.fillStyle = ink;
  setFont(c, 15, f.dot);
  c.fillText(left, 28, 34);
  c.textAlign = 'right';
  c.fillText(right, W - 28, 34);
  c.textAlign = 'left';
  c.fillRect(28, 44, 120, 2);
  c.restore();
}

function ayaPal(s: Scheme): AyaPalette {
  return { ...AYA_DAY, line: s.ink === '#1d1a1f' ? '#2a2230' : s.ink };
}

const P = (o: Partial<Pose>): Pose => ({ ...POSE.stand, ...o });
/** 머리 위 하트(두 손을 머리 위에서 모음) */
const HEART_UP = P({ la: [-2.45, 2.55], ra: [2.45, -2.55], ll: [-0.1, -0.06], rl: [0.14, 0.06] });
/** 가슴 앞 손하트 */
const HEART_CHEST = P({ la: [-0.35, 2.45], ra: [0.35, -2.45], head: 0.12, ll: [-0.06, -0.02], rl: [0.18, 0.08] });
/** 허리에 손, 턱 들기(새침) */
const SASSY = P({ ...POSE.hips, head: -0.22, lean: -0.05, ll: [-0.1, -0.04], rl: [0.26, 0.2] });
/** 한 손 들어 Chu(손 키스) */
const KISS = P({ ra: [2.0, -2.6], la: [-0.35, -0.2], head: 0.15, lean: 0.06, rl: [0.2, 0.14] });

/** 볼 콕 — 두 주먹을 볼 옆에 */
const CHEEK = P({ la: [-1.45, 2.3], ra: [1.45, -2.3], head: 0.14 });
/** Chu 하기 전 — 오른손을 입가로 */
const KISS_IN = P({ ra: [1.3, -2.15], la: [-0.5, 0.6], head: 0.1 });
/** Chu — 오른손을 위로 날림 */
const KISS_OUT = P({ ra: [2.25, 2.05], la: [-0.5, 0.6], head: -0.12, lean: -0.04 });

/** 「ごめ〜ん」 — 검지로 볼을 콕, 다른 손은 허리, 고개를 그쪽으로 갸웃 */
const POKE = P({ ra: [1.45, -2.3], la: [-0.7, 0.55], head: 0.2 });

/**
 * 후렴 한 줄(「Chu！可愛くてごめん」, 두 마디 8박) 팔 동작. 유행 안무에서 알려진 두 동작을 발췌해 넣는다(사용자 허용 2026-12-08):
 * 후렴 머리 「Chu!」의 손 키스, 「ごめ〜ん」에서 볼에 손가락 대기. 나머지는 우리 동작.
 * 시안은 박 순서로 돌리고, 정식 장면에서는 가사 덩어리 시각(사용자 탭 뒤)에 붙인다.
 */
const CHORUS_ARMS: Pose[] = [
  KISS_IN, KISS_OUT, CHEEK, { ...CHEEK, head: -0.14 }, POKE, { ...POKE, head: 0.3 }, HEART_CHEST, HEART_UP,
];
const BEAT = 0.375;
const PHASE = 0.48;
const easeBack = (x: number) => 1 + 2.2 * (x - 1) ** 3 + 1.2 * (x - 1) ** 2;
/** 박 위치의 팔 동작 — 박이 떨어지면 다음 동작으로 탁(0.25박 동안, 살짝 지나쳤다 돌아옴) */
function armsAt(seq: Pose[], t: number): Pose {
  const pos = (t - PHASE) / BEAT;
  const i = Math.floor(pos);
  const f = pos - i;
  const n = seq.length;
  const cur = seq[((i % n) + n) % n];
  const prev = seq[(((i - 1) % n) + n) % n];
  const k = f < 0.25 ? easeBack(f / 0.25) : 1;
  const m = (a: [number, number], b: [number, number]): [number, number] => [lerp(a[0], b[0], k), lerp(a[1], b[1], k)];
  return { ...cur, la: m(prev.la, cur.la), ra: m(prev.ra, cur.ra), head: lerp(prev.head, cur.head, k), lean: lerp(prev.lean, cur.lean, k) };
}

/**
 * 앞뒤 그루브 — 3D로 생각한 움직임을 화면에 투영한다(2026-12-08 사용자 지적: 옆으로 굽히면 개다리춤, 앞뒤로 타야 한다).
 *   3D: 박이 떨어질 때 두 무릎이 앞으로 굽으며 몸이 내려가고 윗몸이 살짝 숙여진다(고개 끄덕) → 박 사이에 다시 펴짐.
 *       두 박마다 한쪽 다리에 무게를 싣고, 다른 다리는 무릎을 더 앞으로 내밀며 뒤꿈치를 든다(번갈아).
 *   정면 2D: 무릎이 옆으로 벌어지지 않고 허벅지·정강이가 짧아 보이며 몸이 내려간다. 앞으로 나온 무릎은 조금 굵고
 *       무릎 아래 그늘이 생기며, 뒤꿈치를 든 발은 발끝이 아래로 서고 그 다리만 짧아 보인다. 치마 앞자락이 살짝 들린다.
 */
export function groove(base: Pose, t: number): Pose {
  const pos = (t - PHASE) / BEAT;
  const bf = pos - Math.floor(pos);
  // 박에서 가장 낮고(1) 박 사이에서 가장 높다(0) — 내려가는 쪽을 빠르게
  const d = Math.pow(0.5 + 0.5 * Math.cos(TAU * bf), 1.6);
  const unit = Math.floor(pos / 2);
  const uf = pos / 2 - unit;
  const side = (((unit % 2) + 2) % 2) ? 1 : -1; // +1이면 왼발을 든다(오른발에 무게)
  // 든 발: 두 박 중 첫 박에서 톡 들었다 내려놓는다(두 박 내내 들고 있으면 학다리처럼 보임)
  const e = Math.pow(Math.sin(Math.PI * clamp(uf / 0.6)), 0.7);
  const knee = 0.1 + 0.32 * d;
  const lifted = (s: number) => (side === s ? e : 0);
  const L = lifted(1);
  const R = lifted(-1);
  return {
    ...base,
    ll: [-0.035 + 0.035 * L, -0.02 + 0.03 * L],
    rl: [0.035 - 0.035 * R, 0.02 - 0.03 * R],
    bend: [knee + 0.18 * L, knee + 0.18 * R],
    heel: [0.45 * L, 0.45 * R],
    fold: (base.fold ?? 0) + 0.02 + 0.06 * d,
    sway: (base.sway ?? 0) + 0.008 * (R - L),
    head: base.head + 0.06 * (R - L),
  };
}

function drawAya(c: Ctx, s: Scheme, x: number, ground: number, h: number, pose: Pose, t: number, flip = false) {
  // 박마다 통통 — 트윈테일이 몸보다 늦게 튄다
  const beat = (((t - PHASE) / BEAT) % 1 + 1) % 1;
  const swing = 0.16 * Math.sin(TAU * beat - 1.2);
  aya(c, x, ground, h, groove(pose, t), {
    t,
    wind: 0,
    pal: ayaPal(s),
    sailor: true,
    flip,
    outline: 0.0055,
    twin: { ribbon: s.hairAcc, beret: s.hairAcc, pin: s.hairAcc, swing },
  });
}

// 원본 화면 — 이 방송(2026.03.12)의 아바타 자리
const REGION = { x: 0.33, w: 0.47, faceX: 0.51, faceY: 0.42 };
function footage(c: Ctx, video: HTMLVideoElement | null, x: number, y: number, w: number, h: number, zoom = 1, fallback = '#cdb8f5') {
  if (video && video.readyState >= 2 && video.videoWidth > 0) {
    const vw = video.videoWidth;
    const vh = video.videoHeight;
    let sw = vw * REGION.w;
    let sh = sw / (w / h);
    if (sh > vh) {
      sh = vh;
      sw = vh * (w / h);
    }
    sw /= zoom;
    sh /= zoom;
    const sx = clamp(vw * REGION.faceX - sw / 2, vw * REGION.x, vw * (REGION.x + REGION.w) - sw);
    const sy = clamp(vh * REGION.faceY - sh / 2, 0, vh - sh);
    c.drawImage(video, sx, sy, sw, sh, x, y, w, h);
    return;
  }
  const g = c.createLinearGradient(x, y, x, y + h);
  g.addColorStop(0, fallback);
  g.addColorStop(1, '#f3e9ff');
  c.fillStyle = g;
  c.fillRect(x, y, w, h);
}

// ── 장면 ─────────────────────────────────────

/** 0. 인물 시안 — 트윈테일·베레모·검은 리본·하트·별 핀, 길이는 허벅지께 */
export function sheetFigure(c: Ctx, s: Scheme, f: Fonts, t: number) {
  c.fillStyle = s.paper;
  c.fillRect(0, 0, W, H);
  c.strokeStyle = s.soft;
  c.lineWidth = 1;
  c.beginPath();
  for (let x = 0; x <= W; x += 40) {
    c.moveTo(x, 0);
    c.lineTo(x, H);
  }
  for (let y = 0; y <= H; y += 40) {
    c.moveTo(0, y);
    c.lineTo(W, y);
  }
  c.stroke();
  drawAya(c, s, 190, 660, 560, POSE.stand, t);
  drawAya(c, s, 470, 660, 560, HEART_CHEST, t + 0.2);
  // 오른쪽: 머리 확대
  c.save();
  c.beginPath();
  c.roundRect(640, 60, 600, 600, 24);
  c.fillStyle = s.alt === '#ffffff' ? s.soft : s.alt;
  c.globalAlpha = 0.35;
  c.fill();
  c.globalAlpha = 1;
  c.clip();
  drawAya(c, s, 940, 2060, 1900, POSE.stand, t + 0.4);
  c.restore();
  c.fillStyle = s.ink;
  setFont(c, 18, f.ko);
  c.fillText('그린 아야 시안 — 베레모 · 검은 리본 트윈테일(허벅지께) · 하트·별 핀(바보털은 모자에 가려짐) · 기준 그림 원피스', 40, 700);
}

/** 1. 「届きませんね。そのリプライ」 — 회색 리플라이가 하트 방패에 튕겨 나간다 */
export function sceneReply(c: Ctx, s: Scheme, f: Fonts, t: number) {
  c.fillStyle = s.paper;
  c.fillRect(0, 0, W, H);
  halftone(c, 0, 0, W, H, 18, s.soft, (x, y) => 0.15 + 0.85 * clamp((x - 640) / 640) * (1 - y / H) * 1.4);
  grain(c, s.ink, 0.08);
  corner(c, f, s.ink, '01 — VERSE A', 'BAR 15 / 160BPM');
  // 날아오는 리플라이(가사에 나온 말만)
  const words = ['痛い', '変わってる', '痛いｗ', '変わってるね', '痛くない？'];
  words.forEach((w, i) => {
    const k = (t * 0.35 + i * 0.21) % 1;
    const x = lerp(-140, 560, k) + i * 8;
    const y = 150 + i * 82 + Math.sin(k * 6 + i) * 12;
    c.save();
    c.globalAlpha = k > 0.85 ? (1 - k) / 0.15 : 1;
    bubble(c, x, y, w, f, s.gray, '#ffffff', 24);
    c.restore();
  });
  // 튕겨 나간 하나 — 전송 실패
  c.save();
  c.translate(560, 120);
  c.rotate(-0.35);
  bubble(c, 0, 0, '⚠ 送信できませんでした', f, s.alt === '#ffffff' ? '#ffffff' : s.paper, s.gray, 18);
  c.restore();
  // 하트 방패
  const pulse = 1 + 0.05 * Math.max(0, Math.cos(TAU * ((t / 0.375) % 1)));
  heart(c, 720, 390, 150 * pulse, s.main);
  c.save();
  c.globalAlpha = 0.9;
  c.strokeStyle = s.ink;
  c.lineWidth = 5;
  c.beginPath();
  heartPath(c, 720, 390, 150 * pulse);
  c.stroke();
  c.restore();
  setFont(c, 40, f.pop);
  c.fillStyle = s.alt === '#ffffff' ? '#ffffff' : s.ink;
  c.textAlign = 'center';
  c.fillText('Chu!', 720, 400);
  c.textAlign = 'left';
  sparkle(c, 610, 250, 18, s.ink);
  sparkle(c, 840, 290, 12, s.ink);
  drawAya(c, s, 980, 680, 560, SASSY, t);
  subtitle(c, '届きませんね。そのリプライ', '와닿지 않네요. 그런 댓글들', f, s.ink, s.paper);
}

/** 2. 후렴 「Chu！可愛くてごめん」 — 화면을 꽉 채운 글자, 「ごめん」 도장, 진분홍 판 */
export function sceneChorus(c: Ctx, s: Scheme, f: Fonts, t: number) {
  c.fillStyle = s.main;
  c.fillRect(0, 0, W, H);
  halftone(c, 0, 0, W, H, 14, s.ink, (x, y) => 0.08 + 0.35 * (y / H) * (1 - x / W));
  grain(c, s.ink, 0.1, 3);
  // 잘리는 큰 글자
  c.save();
  c.globalAlpha = 0.95;
  misText(c, '可愛くて', -40, 250, 300, f.pop, s.ink, s.alt === '#ffffff' ? s.soft : s.alt, 9);
  c.restore();
  // 도장 — 박마다 하나씩 쌓임
  const n = Math.min(6, 1 + Math.floor(t / 0.375));
  const spots: [number, number, number][] = [
    [880, 380, -0.18], [1080, 330, 0.12], [960, 500, 0.08], [1150, 470, -0.22], [820, 540, 0.2], [1170, 600, 0.05],
  ];
  for (let i = 0; i < n; i++) {
    const [x, y, r] = spots[i];
    stamp(c, x, y, 62, r, 'ごめん', f, s.ink, s.main, i * 11 + 5);
  }
  // 입술 하트 Chu!
  heart(c, 250, 470, 70, s.paper, -0.2);
  setFont(c, 34, f.pop);
  c.fillStyle = s.ink;
  c.fillText('Chu!', 205, 482);
  sparkle(c, 340, 400, 16, s.paper);
  sparkle(c, 160, 560, 11, s.paper);
  drawAya(c, s, 560, 700, 560, armsAt(CHORUS_ARMS, t), t);
  corner(c, f, s.ink, '02 — CHORUS', 'ごめん × 9');
  subtitle(c, 'Chu！可愛くてごめん', 'Chu! 귀여워서 미안해', f, s.ink, s.main === '#ffd45c' ? '#fff3c4' : s.soft);
}

/** 3. 사진 부스(프리쿠라) — 3·2·1 뒤 찰칵, 원본 화면 둘레에 납작한 스티커 낙서 */
export function scenePhotoBooth(c: Ctx, s: Scheme, f: Fonts, t: number, video: HTMLVideoElement | null) {
  c.fillStyle = s.soft;
  c.fillRect(0, 0, W, H);
  // 체크 무늬 바닥
  c.fillStyle = s.paper;
  for (let y = 0; y < H; y += 60) for (let x = (y / 60) % 2 ? 0 : 60; x < W; x += 120) c.fillRect(x, y, 60, 60);
  c.globalAlpha = 1;
  // 사진 틀
  const fx = 330;
  const fy = 50;
  const fw = 620;
  const fh = 500;
  c.fillStyle = s.ink;
  c.beginPath();
  c.roundRect(fx - 22, fy - 22, fw + 44, fh + 44, 30);
  c.fill();
  c.save();
  c.beginPath();
  c.roundRect(fx, fy, fw, fh, 18);
  c.clip();
  footage(c, video, fx, fy, fw, fh, 1.1);
  c.restore();
  // 낙서 스티커
  heart(c, fx + 70, fy + 70, 40, s.main, -0.3);
  heart(c, fx + fw - 60, fy + fh - 90, 52, s.alt === '#ffffff' ? s.main : s.alt, 0.25);
  sparkle(c, fx + fw - 90, fy + 80, 26, '#ffffff');
  sparkle(c, fx + 120, fy + fh - 60, 18, '#ffffff');
  c.save();
  c.translate(fx + fw / 2, fy + fh - 40);
  c.rotate(-0.06);
  setFont(c, 52, f.hand);
  c.textAlign = 'center';
  c.lineJoin = 'round';
  c.strokeStyle = '#ffffff';
  c.lineWidth = 12;
  c.strokeText('かわいくてごめん♡', 0, 0);
  c.fillStyle = s.main === '#ffd45c' ? s.alt : s.main;
  c.fillText('かわいくてごめん♡', 0, 0);
  c.restore();
  // 카운트다운 숫자(오른쪽)
  const n = 3 - Math.floor((t % 1.5) / 0.5);
  misText(c, String(n), 1010, 330, 220, f.pop, s.ink, s.main === '#ffd45c' ? s.alt : s.main, 8);
  setFont(c, 22, f.dot);
  c.fillStyle = s.ink;
  c.fillText('SMILE!', 1030, 380);
  // 셔터 테두리 깜빡임 대신 구석 표시
  corner(c, f, s.ink, '02 — CHORUS IN', 'PHOTO 1/4');
  subtitle(c, '生まれてきちゃってごめん', '태어나 버려서 미안해', f, s.ink, s.paper);
}

/** 4. 장비 — 「重い厚底ブーツ」「重すぎるっつーの！」 게임 화면 */
export function sceneGear(c: Ctx, s: Scheme, f: Fonts, t: number) {
  c.fillStyle = s.soft;
  c.fillRect(0, 0, W, H);
  halftone(c, 0, 0, W, H, 20, s.paper, () => 0.55);
  // 왼쪽 아야
  c.fillStyle = s.paper;
  c.beginPath();
  c.ellipse(330, 660, 190, 34, 0, 0, TAU);
  c.fill();
  drawAya(c, s, 330, 660, 540, SASSY, t);
  // 오른쪽 장비 창
  const px = 640;
  const py = 90;
  c.fillStyle = s.paper;
  c.strokeStyle = s.ink;
  c.lineWidth = 5;
  c.beginPath();
  c.roundRect(px, py, 560, 470, 20);
  c.fill();
  c.stroke();
  c.fillStyle = s.ink;
  c.fillRect(px, py, 560, 54);
  setFont(c, 26, f.dot);
  c.fillStyle = s.paper;
  c.fillText('EQUIP ▸ おでかけ', px + 22, py + 37);
  const items: [string, string][] = [['厚底ブーツ', 'boots'], ['リュック', 'bag'], ['くし', 'comb']];
  items.forEach(([name, kind], i) => {
    const y = py + 90 + i * 92;
    c.fillStyle = s.soft;
    c.beginPath();
    c.roundRect(px + 24, y - 32, 76, 76, 14);
    c.fill();
    c.fillStyle = s.ink;
    if (kind === 'boots') {
      c.beginPath();
      c.roundRect(px + 44, y - 20, 22, 38, 4);
      c.roundRect(px + 40, y + 14, 44, 20, 5);
      c.fill();
    } else if (kind === 'bag') {
      c.beginPath();
      c.roundRect(px + 40, y - 14, 44, 46, 12);
      c.fill();
      c.strokeStyle = s.ink;
      c.lineWidth = 5;
      c.beginPath();
      c.arc(px + 62, y - 14, 12, Math.PI, TAU);
      c.stroke();
      heart(c, px + 62, y + 10, 9, s.main);
    } else {
      c.fillRect(px + 38, y - 6, 48, 12);
      for (let k = 0; k < 7; k++) c.fillRect(px + 40 + k * 6.5, y + 6, 3, 16);
    }
    setFont(c, 30, f.pop);
    c.fillStyle = s.ink;
    c.fillText(name, px + 124, y + 14);
    setFont(c, 20, f.dot);
    c.fillText(['重さ +40', '重さ +25', 'かわいさ +99'][i], px + 380, y + 14);
  });
  // 무게 게이지 넘침
  const gy = py + 380;
  setFont(c, 22, f.dot);
  c.fillStyle = s.ink;
  c.fillText('重さ', px + 24, gy + 22);
  c.strokeStyle = s.ink;
  c.lineWidth = 4;
  c.strokeRect(px + 90, gy, 420, 30);
  const over = 1 + 0.06 * Math.sin(t * 20);
  c.fillStyle = s.main === '#ffd45c' ? s.alt : s.main;
  c.fillRect(px + 92, gy + 2, 416 * over, 26);
  misText(c, 'MAX!!', px + 400, gy - 12, 46, f.pop, s.ink, s.main === '#ffd45c' ? s.alt : s.main, 4);
  // 기울어진 큰 글자 — 가사 그 자체라 시안에서만(콘티·정식 장면에서는 진짜 가사 자막과 겹친다 — 사용자 지적 97초)
  if (subtitlesOn) {
  c.save();
  c.translate(820, 650);
  c.rotate(-0.06);
  misText(c, '重すぎるっつーの！', -170, 0, 64, f.pop, s.ink, s.main === '#ffd45c' ? s.alt : s.main, 5);
  c.restore();
  }
  corner(c, f, s.ink, '04 — VERSE B2', 'LV.MAX');
}

/** 5. 브릿지 「“それが私”」 — 줄 공책·연필, 거울 속은 진짜 아야, 하트가 다시 돌아옴 */
export function sceneMirror(c: Ctx, s: Scheme, f: Fonts, t: number, video: HTMLVideoElement | null) {
  c.fillStyle = '#f1efea';
  c.fillRect(0, 0, W, H);
  c.strokeStyle = '#c9d3e2';
  c.lineWidth = 1.5;
  c.beginPath();
  for (let y = 60; y < H; y += 44) {
    c.moveTo(0, y);
    c.lineTo(W, y);
  }
  c.stroke();
  c.strokeStyle = '#e6b8c0';
  c.beginPath();
  c.moveTo(110, 0);
  c.lineTo(110, H);
  c.stroke();
  // 연필 글씨 — 지워진 말들
  setFont(c, 30, f.hand);
  c.fillStyle = '#8b8a90';
  const scrib: [string, number, number][] = [['変わり者', 150, 140], ['バカにされても', 150, 228], ['曲げたくない', 150, 316]];
  for (const [w, x, y] of scrib) {
    c.fillText(w, x, y);
    if (w !== '曲げたくない') {
      c.strokeStyle = '#8b8a90';
      c.lineWidth = 3;
      c.beginPath();
      c.moveTo(x - 6, y - 10);
      c.lineTo(x + c.measureText(w).width + 6, y - 14);
      c.stroke();
    }
  }
  // 거울(원본)
  const mx = 860;
  const my = 330;
  c.fillStyle = s.main;
  c.beginPath();
  c.ellipse(mx, my, 230, 290, 0, 0, TAU);
  c.fill();
  c.save();
  c.beginPath();
  c.ellipse(mx, my, 200, 258, 0, 0, TAU);
  c.clip();
  footage(c, video, mx - 200, my - 258, 400, 516, 1.25, '#d9cbf5');
  c.restore();
  heart(c, mx + 150, my - 230, 34, s.alt === '#ffffff' ? s.soft : s.alt, 0.3);
  // 거울을 보는 그린 아야(옆모습)
  drawAya(c, s, 470, 690, 520, P({ face: 1, head: -0.08, la: [0.25, 0.5], ra: [0.6, 1.9] }), t);
  // 손글씨 큰 글자 — 가사 그 자체라 시안에서만(콘티에서는 진짜 가사 자막이 있다)
  if (subtitlesOn) {
  c.save();
  c.translate(150, 560);
  c.rotate(-0.04);
  setFont(c, 78, f.hand);
  c.fillStyle = s.ink;
  c.fillText('“それが私”', 0, 0);
  c.restore();
  }
  heart(c, 520, 470, 16 + 4 * Math.sin(t * 4), s.main);
  corner(c, f, '#6b6a72', '05 — BRIDGE', 'BAR 109');
  subtitle(c, '', '"그것이 나야"', f, s.ink, '#f1efea', H - 40);
}

/** 6. 「ざまあｗ」 — ｗ가 풀처럼 자라 바닥을 덮는다 */
export function sceneGrass(c: Ctx, s: Scheme, f: Fonts, t: number) {
  c.fillStyle = s.ink;
  c.fillRect(0, 0, W, H);
  halftone(c, 0, 0, W, H, 16, s.main, (_x, y) => 0.06 + 0.25 * (1 - y / H));
  // 큰 글자
  misText(c, 'ざまあ', 120, 300, 230, f.pop, s.main === '#ffd45c' ? s.main : s.paper, s.main === '#ffd45c' ? s.alt : s.main, 9);
  // 풀 — 「ｗ」가 줄지어 자람. 104개가 저마다 다른 크기로 커져서 글자로 그리면 매 프레임 크기마다 새로 래스터화한다
  // (실재생 150ms/프레임 — 사용자 "렉") → 한 번 그려 둔 「ｗ」 그림을 늘려 찍는다
  const grow = clamp(t / 2.4);
  for (let row = 0; row < 4; row++) {
    const sprite = glyphSprite('ｗ', f.pop, row % 2 ? s.grass : mixGrass(s));
    for (let i = 0; i < 26; i++) {
      const x = i * 52 + (row % 2) * 26 - 10 + hash(i + row * 31) * 14;
      const k = clamp(grow * 1.6 - hash(i * 3 + row) * 0.6);
      if (k <= 0) continue;
      const size = (52 + row * 16) * k;
      const y = H - 10 - row * 34 + (1 - k) * 30;
      if (sprite) drawGlyph(c, sprite, x, y, size);
      else {
        setFont(c, size, f.pop);
        c.fillStyle = row % 2 ? s.grass : mixGrass(s);
        c.fillText('ｗ', x, y);
      }
    }
  }
  drawAya(c, s, 980, 560, 360, KISS, t);
  corner(c, f, s.paper, '03 — CHORUS END', 'ｗｗｗ');
  subtitle(c, 'ムカついちゃうよね？ざまあｗ', '짜증나지? 꼴좋네ㅋ', f, s.paper, s.ink, H - 250);
}

function mixGrass(s: Scheme) {
  return s.grass === s.ink ? s.main : s.grass;
}

// ── 글자 그림(스프라이트) — 같은 글자를 여러 크기로 많이 찍을 때 ──
const GLYPH_PX = 160;
const GLYPH_PAD = 24;
interface Glyph {
  canvas: HTMLCanvasElement;
  /** 그림 안 글자 기준선 */
  base: number;
}
const glyphs = new Map<string, Glyph>();
/** 글자 하나를 GLYPH_PX 크기로 한 번만 그려 둔다. 폰트가 아직 없으면 null(대신 글자로 그림 — 대체 글꼴이 굳지 않게) */
function glyphSprite(ch: string, font: string, color: string): Glyph | null {
  const key = `${ch}|${font}|${color}`;
  const hit = glyphs.get(key);
  if (hit) return hit;
  if (typeof document === 'undefined' || !document.fonts.check(`${GLYPH_PX}px ${font}`, ch)) return null;
  const canvas = document.createElement('canvas');
  const g = canvas.getContext('2d');
  if (!g) return null;
  setFont(g, GLYPH_PX, font);
  const w = Math.ceil(g.measureText(ch).width) + GLYPH_PAD * 2;
  canvas.width = w;
  canvas.height = Math.ceil(GLYPH_PX * 1.4) + GLYPH_PAD;
  const base = GLYPH_PX * 1.05 + GLYPH_PAD;
  setFont(g, GLYPH_PX, font);
  g.fillStyle = color;
  g.fillText(ch, GLYPH_PAD, base);
  const out = { canvas, base };
  glyphs.set(key, out);
  return out;
}
/** fillText(ch, x, y)와 같은 자리(기준선 y)에 size 크기로 */
function drawGlyph(c: Ctx, g: Glyph, x: number, y: number, size: number) {
  const k = size / GLYPH_PX;
  c.drawImage(g.canvas, x - GLYPH_PAD * k, y - g.base * k, g.canvas.width * k, g.canvas.height * k);
}

// ── 3D 하트 시안 — 후렴 「Chu！」에서 손끝에서 튀어나온 하트가 돌고, 긴 음에 부풀었다가 터진다 ──
export const HEART3D_START = SAMPLES.length * SCHEMES.length * SLOT; // 84초부터
export const HEART3D_LEN = 8;
const HEART_STYLES: { style: HeartStyle; name: string }[] = [
  { style: 'toon', name: '만화풍 명암' },
  { style: 'gloss', name: '광택(Y2K)' },
];
const easeOut = (x: number) => 1 - (1 - x) ** 3;
const easeOutBack = (x: number) => 1 + 2.4 * (x - 1) ** 3 + 1.4 * (x - 1) ** 2;

function heart3(c: Ctx, style: HeartStyle, x: number, y: number, size: number, color: string, s: Scheme, o: Partial<HeartDraw> = {}) {
  const ok = drawHeart3d(c, x, y, size, {
    style,
    color,
    line: s.ink,
    shadow: style === 'toon' ? { dx: size * 0.04, dy: size * 0.05, color: s.ink, alpha: 0.85 } : { dx: 0, dy: size * 0.09, color: s.ink, alpha: 0.28, blur: size * 0.06 },
    ...o,
  });
  if (!ok) heart(c, x, y, size / 2, color, o.rotZ ?? 0);
}

export function sceneHeart3d(c: Ctx, s: Scheme, f: Fonts, t: number, style: HeartStyle) {
  c.fillStyle = s.soft;
  c.fillRect(0, 0, W, H);
  halftone(c, 0, 0, W, H, 16, s.main, (x, y) => 0.12 + 0.4 * (1 - y / H) * (x / W));
  grain(c, s.ink, 0.08, 9);
  // 박마다 살짝 눌렸다 펴지는 젤리 — 박 안 위치 0~1
  const bp = (((t - 0.48) % 0.375) + 0.375) % 0.375 / 0.375;
  const squash = Math.exp(-bp * 9) * 0.07;

  // 작은 하트 셋 — 제자리에서 천천히 돈다(검정 에나멜, 흰색, 분홍)
  const small: [number, number, number, string, number][] = [
    [170, 170, 120, s.ink, 0],
    [330, 560, 86, '#ffffff', 2.1],
    [700, 120, 70, s.main, 4.2],
  ];
  for (const [x, y, size, col, ph] of small) {
    heart3(c, style, x, y + 8 * Math.sin(t * 2 + ph), size, col, s, {
      rotY: t * 1.4 + ph,
      rotZ: 0.2 * Math.sin(ph),
      rotX: 0.15 * Math.sin(t + ph),
      iridescence: col === s.ink ? 0.2 : 0.6,
    });
  }

  drawAya(c, s, 960, 700, 560, armsAt(CHORUS_ARMS, t), t);

  // 큰 하트 — 0.2초에 손끝(Chu!)에서 튀어나와 왼쪽으로, 4초부터 부풀고 6.2초에 터진 뒤 7.2초에 다시 나온다
  const hand: [number, number] = [905, 250];
  const home: [number, number] = [480, 330];
  const life = t < 7.2 ? t - 0.2 : t - 7.2;
  const pop = clamp(life / 0.6);
  if (life >= 0 && !(t >= 6.4 && t < 7.2)) {
    const k = easeOut(pop);
    const x = lerp(hand[0], home[0], k);
    const y = lerp(hand[1], home[1], k) - Math.sin(Math.PI * k) * 90 + 10 * Math.sin(t * 2.2);
    const inf = t < 7.2 ? clamp((t - 4) / 2.2) : 0;
    const burst = t < 7.2 ? clamp((t - 6.2) / 0.2) : 0;
    const size = 320 * easeOutBack(pop) * (1 + 0.45 * inf * inf + 0.25 * burst);
    const wob = 0.05 * inf * Math.sin(t * 19);
    // 터질 때는 흐려지지 않고 커지다가 톡 사라진다(흐리게 하면 윤곽선·그림자가 겹쳐 비쳐 탁해짐)
    c.save();
    heart3(c, style, x, y, size, style === 'toon' ? '#ff4f93' : '#ff3d8b', s, {
      rotY: -TAU * (1 - k) + 0.55 * Math.sin(t * 1.7) * (1 - inf * 0.7),
      rotX: 0.15 * Math.sin(t * 1.3),
      rotZ: -0.12 + 0.08 * Math.sin(t * 1.1),
      sx: 1 + squash + wob,
      sy: 1 - squash - wob,
      iridescence: 0.55,
    });
    c.restore();
  }
  // 터질 때 — 작은 평면 하트·반짝이가 사방으로(화면 전체 번쩍임은 아님)
  if (t >= 6.2 && t < 7.4) {
    const u = (t - 6.2) / 1.2;
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * TAU + 0.3;
      const r = 60 + 300 * easeOut(u) * (0.7 + 0.3 * hash(i * 7 + 1));
      const px = home[0] + Math.cos(a) * r;
      const py = home[1] + Math.sin(a) * r * 0.8 + 120 * u * u;
      c.globalAlpha = 1 - u;
      if (i % 3 === 0) sparkle(c, px, py, 16, s.ink);
      else heart(c, px, py, 16 + 8 * hash(i * 3 + 2), i % 2 ? s.main : '#ffffff', a);
    }
    c.globalAlpha = 1;
  }
  corner(c, f, s.ink, '02 — CHORUS', 'Chu!');
  subtitle(c, 'Chu！可愛くてごめん', 'Chu! 귀여워서 미안해', f, s.ink, s.soft);
}

// ── 춤 설계 — 같은 움직임을 정면·3/4·옆에서 나란히(3D로 짠 움직임이 각 방향에서 어떻게 보이는지) ──
export const DANCE_START = HEART3D_START + HEART_STYLES.length * HEART3D_LEN; // 100초부터
export const DANCE_LEN = 8;
export function sceneDanceViews(c: Ctx, s: Scheme, f: Fonts, t: number) {
  c.fillStyle = s.paper;
  c.fillRect(0, 0, W, H);
  // 모눈 — 몸이 내려가는 양이 보이게
  c.strokeStyle = s.soft;
  c.lineWidth = 1;
  for (let y = 40; y < H; y += 40) {
    c.beginPath();
    c.moveTo(0, y);
    c.lineTo(W, y);
    c.stroke();
  }
  const ground = 640;
  c.strokeStyle = s.ink;
  c.lineWidth = 2;
  c.beginPath();
  c.moveTo(60, ground);
  c.lineTo(W - 60, ground);
  c.stroke();
  const arms = armsAt(CHORUS_ARMS, t);
  const views: [number, number, string][] = [
    [170, 0, '정면'],
    [480, 0.25, '비스듬'],
    [790, 0.5, '3/4'],
    [1100, 1, '옆'],
  ];
  for (const [x, face, name] of views) {
    drawAya(c, s, x, ground, 500, { ...arms, face }, t);
    setFont(c, 22, f.ko);
    c.fillStyle = s.ink;
    c.textAlign = 'center';
    c.fillText(name, x, ground + 40);
  }
  c.textAlign = 'left';
  // 박 표시 — 지금 박(한 마디 네 칸)
  const pos = (t - PHASE) / BEAT;
  const b = ((Math.floor(pos) % 4) + 4) % 4;
  for (let i = 0; i < 4; i++) {
    c.fillStyle = i === b ? s.main : s.soft;
    c.beginPath();
    c.arc(560 + i * 54, 50, 14, 0, TAU);
    c.fill();
  }
}

/** 시안 한 장 — t를 SLOT초 칸으로 나눠 (장면, 색 조합)을 고른다 */
export function drawSample(c: Ctx, t: number, f: Fonts, video: HTMLVideoElement | null) {
  if (t >= DANCE_START) {
    c.save();
    sceneDanceViews(c, SCHEMES[0], f, (t - DANCE_START) % DANCE_LEN);
    c.restore();
    return;
  }
  if (t >= HEART3D_START) {
    const k = Math.floor((t - HEART3D_START) / HEART3D_LEN) % HEART_STYLES.length;
    const v = HEART_STYLES[k];
    c.save();
    sceneHeart3d(c, SCHEMES[0], f, (t - HEART3D_START) % HEART3D_LEN, v.style);
    setFont(c, 16, f.ko);
    const label = `시안 7 · 3D 하트 · ${v.name}`;
    const w = c.measureText(label).width + 20;
    c.fillStyle = 'rgba(0,0,0,0.55)';
    c.fillRect(W - w - 16, H - 36, w, 26);
    c.fillStyle = '#ffffff';
    c.fillText(label, W - w - 6, H - 17);
    c.restore();
    return;
  }
  const slot = Math.max(0, Math.floor(t / SLOT));
  const scene = Math.floor(slot / SCHEMES.length) % SAMPLES.length;
  const s = SCHEMES[slot % SCHEMES.length];
  const lt = t - slot * SLOT;
  c.save();
  switch (scene) {
    case 0:
      sheetFigure(c, s, f, lt);
      break;
    case 1:
      sceneReply(c, s, f, lt);
      break;
    case 2:
      sceneChorus(c, s, f, lt);
      break;
    case 3:
      scenePhotoBooth(c, s, f, lt, video);
      break;
    case 4:
      sceneGear(c, s, f, lt);
      break;
    case 5:
      sceneMirror(c, s, f, lt, video);
      break;
    default:
      sceneGrass(c, s, f, lt);
  }
  // 시안 이름표
  c.globalAlpha = 1;
  setFont(c, 16, f.ko);
  const label = `시안 ${scene} · ${SAMPLES[scene]} · ${s.name}`;
  const w = c.measureText(label).width + 20;
  c.fillStyle = 'rgba(0,0,0,0.55)';
  c.fillRect(W - w - 16, H - 36, w, 26);
  c.fillStyle = '#ffffff';
  c.fillText(label, W - w - 6, H - 17);
  c.restore();
}

export const sampleTime = (scene: number, scheme: number, lt = 1.6) => (scene * SCHEMES.length + scheme) * SLOT + lt;
