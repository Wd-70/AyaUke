// 간주(도트 미니 게임) + 2절 A(셀카 화면 원본·방해 금지·새 떼·헤드폰·두 색 인쇄 원본) — 스토리보드 43~54
import { TAU, clamp, hash, lerp, setFont } from '../../engine';
import { P, STAND, drawAya, jointAt } from './aya';
import {
  BEAT,
  COL,
  type Ctx,
  H,
  type Kit,
  type SceneFn,
  type SceneFrame,
  W,
  bubble,
  corner,
  duotone,
  easeIn,
  easeOut,
  heart,
  kick,
  paper,
  pixels,
  popIn,
  sparkle,
} from './kit';

const S = 6; // 도트 한 칸
export const RUN_A = [
  '...bbbbbb...',
  '..bbbbbbbb..',
  '..hhhhhhhh..',
  '.bhhssssshb.',
  '.hhssssssh..',
  'hhhsssssshh.',
  'hh.sssssshh.',
  'hh..wyyw.hh.',
  'hh.wwllww.h.',
  'h..wwwwww.h.',
  'h.swwwwwws..',
  '...wwwwww...',
  '..wwwwwwww..',
  '..yyyyyyyy..',
  '...s....s...',
  '...s.....s..',
  '..yy.....yy.',
];
const RUN_B = [...RUN_A.slice(0, 14), '....s..s....', '....s.s.....', '...yy.yy....'];
const BUBBLE = ['.gggggggggg.', 'gggggggggggg', 'ggwggwggwggg', 'gggggggggggg', '.gggggggggg.', '..gg........', '.g..........'];
const PHEART = ['.kk.kk.', 'kppkppk', 'kpwpppk', 'kpppppk', '.kpppk.', '..kpk..', '...k...'];
const COIN = ['.yyy.', 'yyoyy', 'yyoyy', 'yyoyy', '.yyy.'];
const CLOUD = ['..wwww....', '.wwwwwww..', 'wwwwwwwwww', '.wwwwwwww.'];
export const PAL_AYA = { b: COL.ink, h: '#c4aef4', s: '#ffe7de', w: '#fbfaf6', y: COL.yellow, l: '#9b80d8' };
const PAL_PINK = { b: COL.hot, h: COL.pink, s: '#ffd0e0', w: COL.soft, y: COL.hot, l: COL.hot };
const PAL_UI = { g: COL.gray, w: COL.white, k: COL.ink, p: COL.pink, y: COL.yellow, o: '#e0a92a' };

type Mode = 'run' | 'power' | 'score' | 'clear';

/** 도트 게임 한 화면 — t0 게임 시작(STAGE 2), mode에 따라 리플라이를 뛰어넘거나(run) 무적으로 부수거나(power) 하트로 쏜다(score) */
export function pixelGame(c: Ctx, K: Kit, f: SceneFrame, t0: number, mode: Mode, label = 'STAGE 2', world0 = t0) {
  const F = K.fonts;
  const t = f.t;
  const v = 70; // 게임 칸/초
  c.fillStyle = '#ffe3ee';
  c.fillRect(0, 0, W, H);
  c.imageSmoothingEnabled = false;
  // 구름(느린 겹)
  for (let i = 0; i < 5; i++) {
    const x = ((((i * 61 - (t - world0) * v * 0.25) % 260) + 260) % 260) - 30;
    pixels(c, CLOUD, { w: COL.white }, x * S, (14 + (i % 3) * 12) * S, S);
  }
  // 땅
  const gy = 96;
  // 땅·구름은 간주 내내 이어서 흐른다(컷마다 처음부터 다시 그리면 땅이 튀어 깜빡여 보였다 — 사용자 지적 74.9초)
  const scroll = (t - world0) * v;
  for (let x = -1; x < W / S / 6 + 2; x++) {
    const wx = x * 6 - (scroll % 12);
    const px0 = Math.round(wx * S);
    const pw = Math.round((wx + 6) * S) - px0;
    c.fillStyle = COL.pink;
    c.fillRect(px0, gy * S, pw, 2 * S);
    for (let y = 0; y < 4; y++) {
      c.fillStyle = (Math.floor((x * 6 + scroll - (scroll % 12)) / 6) + y) % 2 ? COL.hot : '#ff8fb9';
      c.fillRect(px0, (gy + 2 + y * 6) * S, pw, 6 * S);
    }
  }
  const ax = 48;
  const beats: number[] = [];
  const b0 = Math.ceil((t - 1.5 - K.phase()) / BEAT);
  // 리플라이는 두 박에 하나(박마다면 줄지어 붙어 보인다)
  for (let b = b0; b < b0 + 12; b++) if (((b % 2) + 2) % 2 === 0) beats.push(K.phase() + b * BEAT);
  // 무적(power): 첫 박에 하트 상자를 쳐서 얻는다
  const powerT = t0 + BEAT;
  const invincible = mode === 'power' && t >= powerT;
  // 점프 — 박마다
  let jump = 0;
  for (const tb of beats) {
    const d = (t - tb) / 0.2;
    if (Math.abs(d) < 1 && tb >= t0 - 0.01 && !invincible && mode !== 'clear') jump = Math.max(jump, 16 * (1 - d * d));
  }
  if (mode === 'power' && Math.abs(t - powerT) < 0.2) jump = Math.max(jump, 18 * (1 - ((t - powerT) / 0.2) ** 2));
  // 리플라이 장애물 — 박 시각에 아야 자리에 온다
  for (const tb of beats) {
    if (tb < t0 + (mode === 'power' ? 2 * BEAT : 0) - 0.01 || mode === 'clear') continue;
    const x = ax + 2 + (tb - t) * v;
    if (x < -20 || x > W / S + 10) continue;
    const hitDt = t - tb;
    if (mode === 'power' && hitDt > 0) {
      // 부딪혀 터짐 — 조각
      for (let k = 0; k < 6; k++) {
        const px = ax + 8 + hash(k * 3 + tb) * 8 + hitDt * 60 * (hash(k * 7 + tb) - 0.2);
        const py = gy - 6 - hitDt * 50 * hash(k * 5 + tb) + hitDt * hitDt * 120;
        c.fillStyle = k % 2 ? COL.gray : COL.pink;
        if (hitDt < 0.6) c.fillRect(px * S, py * S, S * 2, S * 2);
      }
      continue;
    }
    if (mode === 'score') {
      // 하트 탄 — 박 반 박 전에 쏴서 박에 맞힘
      const shot = tb - BEAT / 2;
      if (t >= shot && t < tb) {
        const u = (t - shot) / (BEAT / 2);
        pixels(c, PHEART, PAL_UI, lerp(ax + 12, x + 18 + (tb - shot) * v * 0, u) * S, (gy - 12) * S, S);
      }
      if (hitDt > 0) {
        if (hitDt < 0.5) pixels(c, COIN, PAL_UI, (x + 4) * S, (gy - 14 - hitDt * 30) * S, S);
        continue;
      }
      pixels(c, BUBBLE, PAL_UI, (x + 18) * S, (gy - 8) * S, S);
      continue;
    }
    pixels(c, BUBBLE, PAL_UI, x * S, (gy - 7) * S, S);
  }
  // 하트 상자(power)
  if (mode === 'power') {
    const hit = t >= powerT;
    const bx = ax + 1;
    const by = gy - 40 - (hit ? 2 * kick(t - powerT, 0.1) : 0);
    c.fillStyle = hit ? '#c98a3a' : COL.yellow;
    c.fillRect(bx * S, by * S, 10 * S, 10 * S);
    c.fillStyle = COL.ink;
    c.fillRect(bx * S, (by + 10) * S, 10 * S, S);
    if (!hit) pixels(c, PHEART, PAL_UI, (bx + 1.5) * S, (by + 1.5) * S, S);
    else if (t - powerT < 0.6) pixels(c, PHEART, PAL_UI, (bx + 1.5) * S, (by - 9 - (t - powerT) * 20) * S, S);
  }
  // 아야
  const frame = Math.floor((t - t0) / (BEAT / 2)) % 2 ? RUN_B : RUN_A;
  const blink = invincible && Math.floor(t * 12) % 2 === 0;
  pixels(c, mode === 'clear' ? RUN_A : frame, blink ? PAL_PINK : PAL_AYA, ax * S, (gy - 17 - jump) * S, S);
  if (invincible) {
    for (let k = 0; k < 3; k++) {
      const u = ((t * 2 + k / 3) % 1);
      c.fillStyle = COL.hot;
      c.fillRect((ax - 3 - u * 10) * S, (gy - 14 + k * 4) * S, S, S);
    }
  }
  c.imageSmoothingEnabled = true;
  // HUD
  setFont(c, 30, F.dot);
  c.fillStyle = COL.ink;
  c.fillText(label, 36, 50);
  const nb = Math.max(0, Math.floor((t - t0) / BEAT));
  const score = mode === 'run' ? nb * 100 : mode === 'power' ? 1200 + nb * 300 : mode === 'score' ? 4800 + nb * 1000 : 16800;
  c.textAlign = 'right';
  c.fillText(`SCORE ${String(score).padStart(6, '0')}`, W - 36, 50);
  c.textAlign = 'left';
  for (let i = 0; i < 3; i++) pixels(c, PHEART, PAL_UI, 40 + i * 52, 66, 6);
}

export function scenesInter(K: Kit): Record<string, SceneFn> {
  const F = K.fonts;
  const t0 = () => K.start('pixelRun');

  const pixelRun: SceneFn = (c, f) => pixelGame(c, K, f, t0(), 'run');
  const pixelPower: SceneFn = (c, f) => pixelGame(c, K, f, f.span.start, 'power', 'STAGE 2', t0());
  const pixelScore: SceneFn = (c, f) => pixelGame(c, K, f, f.span.start, 'score', 'STAGE 2', t0());

  // 셀카 폰(2절 A) — 화면 안쪽 자리
  const PX = 470;
  const PY = 40;
  const PW = 340;
  const PH = 640;
  const IN: [number, number, number, number] = [PX + 16, PY + 16, PW - 32, PH - 32];

  /** 「STAGE CLEAR」 → 게임 화면이 폰 화면으로 줄어듦 */
  const stageClear: SceneFn = (c, f) => {
    const shrink = easeIn((f.age - (f.dur - 0.7)) / 0.7);
    if (shrink > 0) {
      paper(c, COL.paper);
      phoneBody(c, lerp(0, 1, shrink));
    }
    c.save();
    const [x, y, w, h] = IN;
    const sx = lerp(1, w / W, shrink);
    const sy = lerp(1, h / H, shrink);
    c.translate(lerp(0, x, shrink), lerp(0, y, shrink));
    c.scale(sx, sy);
    c.beginPath();
    c.rect(0, 0, W, H);
    c.clip();
    pixelGame(c, K, f, f.span.start, 'clear', 'STAGE 2', t0());
    const word = 'STAGE CLEAR';
    setFont(c, 96, F.dot);
    const ww = c.measureText(word).width;
    let cx = W / 2 - ww / 2;
    for (let i = 0; i < word.length; i++) {
      const ch = word[i];
      const dt = f.age - 0.1 - i * 0.05;
      const cw = c.measureText(ch).width;
      if (dt >= 0) {
        const yy = 300 - 30 * Math.max(0, Math.sin(clamp(dt / 0.25) * Math.PI));
        c.fillStyle = COL.ink;
        c.fillText(ch, cx + 6, yy + 6);
        c.fillStyle = COL.white;
        c.fillText(ch, cx, yy);
      }
      cx += cw;
    }
    for (let i = 0; i < 6; i++) sparkle(c, 200 + i * 180, 400 + 20 * Math.sin(f.t * 5 + i), 18 * clamp(f.age - 0.6), COL.hot);
    c.restore();
  };

  function phoneBody(c: Ctx, alpha = 1) {
    c.save();
    c.globalAlpha = alpha;
    c.fillStyle = COL.pink;
    c.beginPath();
    c.roundRect(PX + 12, PY + 12, PW, PH, 46);
    c.fill();
    c.fillStyle = COL.ink;
    c.beginPath();
    c.roundRect(PX, PY, PW, PH, 46);
    c.fill();
    c.restore();
  }

  /** 앞 카메라 UI — 셔터·위 막대 */
  function cameraUi(c: Ctx, f: SceneFrame) {
    const [x, y, w, h] = IN;
    c.fillStyle = 'rgba(29,26,31,0.35)';
    c.fillRect(x, y, w, 46);
    c.fillRect(x, y + h - 120, w, 120);
    setFont(c, 18, F.dot);
    c.fillStyle = COL.white;
    c.fillText('SELFIE', x + 16, y + 30);
    c.fillStyle = COL.pink;
    c.beginPath();
    c.arc(x + w - 24, y + 23, 7 + 1.5 * Math.sin(f.t * 6), 0, TAU);
    c.fill();
    c.strokeStyle = COL.white;
    c.lineWidth = 6;
    c.beginPath();
    c.arc(x + w / 2, y + h - 60, 34, 0, TAU);
    c.stroke();
    heart(c, x + w / 2, y + h - 60, 16, COL.pink);
    setFont(c, 16, F.dot);
    c.fillStyle = COL.white;
    c.textAlign = 'center';
    c.fillText('PHOTO   VIDEO   ♡', x + w / 2, y + h - 104);
    c.textAlign = 'left';
  }

  function screenFootage(c: Ctx, f: SceneFrame, dim = 0) {
    const [x, y, w, h] = IN;
    c.save();
    c.beginPath();
    c.roundRect(x, y, w, h, 32);
    c.clip();
    K.footage(c, f.video, x, y, w, h, 1);
    if (dim > 0) {
      c.fillStyle = `rgba(29,26,31,${dim})`;
      c.fillRect(x, y, w, h);
    }
    return () => c.restore();
  }

  /** 셀카 앱 속 원본 아야 — 옆으로 알림이 쌓임 */
  const selfie: SceneFn = (c, f) => {
    paper(c, COL.paper, { key: 'selfie', color: COL.soft, k: (x) => 0.2 + 0.6 * Math.abs(x - 640) / 640 });
    corner(c, F, COL.ink, '04 — VERSE 2A', 'SELFIE');
    const pop = popIn(f.age / 0.25);
    c.save();
    c.translate(640, 360);
    c.scale(lerp(0.9, 1, pop), lerp(0.9, 1, pop));
    c.translate(-640, -360);
    phoneBody(c);
    const done = screenFootage(c, f);
    cameraUi(c, f);
    done();
    c.restore();
    // 알림 — 박마다 하나씩 양옆에 쌓임
    const notes = ['リプライ 3件', '痛い', '…', '変わってる', 'ｗ', 'リプライ 12件', '？', '通知 99+'];
    const nb = Math.floor(f.age / BEAT);
    notes.forEach((w, i) => {
      if (i > nb) return;
      const dt = f.age - i * BEAT;
      const left = i % 2 === 0;
      const row = Math.floor(i / 2);
      const x = left ? 250 : 1030;
      const y = 140 + row * 120 + 6 * Math.sin(f.t * 3 + i);
      c.save();
      c.translate(x + (left ? -1 : 1) * 200 * (1 - easeOut(dt / 0.2)), y);
      bubble(c, F, 0, 0, w, { size: 28, tail: left ? 1 : -1 });
      c.restore();
    });
  };

  /** 「おやすみ」 켜짐 → 알림을 박마다 하나씩 밀어서 지움 */
  const dnd: SceneFn = (c, f) => {
    paper(c, COL.paper, { key: 'selfie', color: COL.soft, k: (x) => 0.2 + 0.6 * Math.abs(x - 640) / 640 });
    corner(c, F, COL.ink, '04 — VERSE 2A', 'DO NOT DISTURB');
    phoneBody(c);
    const done = screenFootage(c, f, 0.35);
    const [x, y, w] = IN;
    // 토글
    const on = easeOut((f.age - 0.15) / 0.2);
    c.fillStyle = COL.white;
    c.beginPath();
    c.roundRect(x + 16, y + 20, w - 32, 70, 22);
    c.fill();
    setFont(c, 22, F.dot);
    c.fillStyle = COL.ink;
    c.fillText('おやすみモード', x + 34, y + 62);
    c.fillStyle = on > 0.5 ? COL.pink : COL.grayPale;
    c.beginPath();
    c.roundRect(x + w - 96, y + 38, 64, 34, 17);
    c.fill();
    c.fillStyle = COL.white;
    c.beginPath();
    c.arc(x + w - 79 + 30 * on, y + 55, 13, 0, TAU);
    c.fill();
    // 알림 카드 — 박마다 위에서부터 하나씩 오른쪽으로 밀려 나감
    const cards = ['リプライ 3件', '痛い', '変わってる', 'リプライ 12件', '通知 99+', '…', 'ｗ'];
    cards.forEach((text, i) => {
      const swipeT = 0.45 + i * BEAT;
      const u = easeIn((f.age - swipeT) / 0.22);
      if (u >= 1) return;
      const gone = cards.filter((_, k) => f.age - (0.45 + k * BEAT) >= 0.22 && k < i).length;
      const cy = y + 110 + (i - gone) * 70;
      if (cy > y + 520) return;
      c.save();
      c.translate(u * 420, 0);
      c.globalAlpha = 1 - u * 0.5;
      c.fillStyle = 'rgba(255,255,255,0.92)';
      c.beginPath();
      c.roundRect(x + 16, cy, w - 32, 58, 16);
      c.fill();
      c.fillStyle = COL.gray;
      c.beginPath();
      c.arc(x + 46, cy + 29, 14, 0, TAU);
      c.fill();
      setFont(c, 22, F.dot);
      c.fillStyle = COL.ink;
      c.fillText(text, x + 72, cy + 37);
      c.restore();
    });
    done();
    // 손가락(밀기) — 지금 밀리는 카드 옆
    const cur = Math.floor((f.age - 0.45) / BEAT);
    if (cur >= 0 && cur < cards.length) {
      const u = clamp((f.age - 0.45 - cur * BEAT) / 0.25);
      heart(c, x + w * 0.3 + u * 300, y + 140, 18, COL.pink, 0, COL.ink, 3);
    }
    sparkle(c, 960, 180, 18 * on, COL.ink);
    setFont(c, 40, F.hand);
    c.fillStyle = COL.ink;
    c.globalAlpha = on;
    c.fillText('しーっ', 900, 300);
    c.globalAlpha = 1;
  };

  /** 회색 말풍선들이 새 떼처럼 — 아야는 딴청(분홍 음료) */
  const flock: SceneFn = (c, f) => {
    paper(c, COL.soft, { key: 'flock', color: COL.white, k: (_x, y) => 0.15 + 0.35 * (1 - y / H) });
    corner(c, F, COL.ink, '04 — VERSE 2A', 'FLOCK');
    const n = 22;
    for (let i = 0; i < n; i++) {
      const u = (f.age / 2.6 - hash(i * 3) * 0.6 + 0.15);
      const x = lerp(-120, W + 120, u) + hash(i * 7) * 120;
      const y = 140 + hash(i * 11) * 220 + Math.sin(u * 7 + i) * 30;
      if (x < -100 || x > W + 100) continue;
      const flap = Math.sin(f.t * 14 + i * 1.3);
      c.save();
      c.translate(x, y);
      c.scale(1, 1 + 0.12 * flap);
      bubble(c, F, 0, 0, '', { size: 18 + 6 * hash(i * 5), tail: -1 });
      c.restore();
    }
    // 딴청 — 뒤돌아 분홍 음료
    const ax = 960;
    const pose = { ...P({ ra: [0.6, -2.4], la: [-0.3, -0.1] }), face: 0.6, head: -0.1 };
    drawAya(c, K, ax, 700, 560, pose, f.t, { groove: 0.5 });
    const hnd = jointAt(K, ax, 700, 560, pose, f.t, 'rhand', { groove: 0.5 });
    c.fillStyle = COL.pink;
    c.strokeStyle = COL.ink;
    c.lineWidth = 3;
    c.beginPath();
    c.moveTo(hnd[0] - 18, hnd[1] - 44);
    c.lineTo(hnd[0] + 18, hnd[1] - 44);
    c.lineTo(hnd[0] + 13, hnd[1] + 10);
    c.lineTo(hnd[0] - 13, hnd[1] + 10);
    c.closePath();
    c.fill();
    c.stroke();
    c.beginPath();
    c.moveTo(hnd[0] + 4, hnd[1] - 44);
    c.lineTo(hnd[0] + 14, hnd[1] - 78);
    c.stroke();
    heart(c, hnd[0], hnd[1] - 18, 7, COL.white);
    // 홀짝 — 박마다 작은 거품
    const dt = (f.age % BEAT) / BEAT;
    c.fillStyle = COL.white;
    c.globalAlpha = 1 - dt;
    c.beginPath();
    c.arc(hnd[0] + 22, hnd[1] - 86 - dt * 30, 5, 0, TAU);
    c.fill();
    c.globalAlpha = 1;
  };

  /** 아야가 분홍 헤드폰을 씀 */
  const headphones: SceneFn = (c, f) => {
    paper(c, COL.soft, { key: 'hp', color: COL.pink, step: 14, k: (x, y) => 0.08 + 0.4 * clamp(1 - Math.hypot(x - 640, y - 300) / 600) });
    corner(c, F, COL.ink, '04 — VERSE 2A', 'NOISE CANCEL');
    const x = 640;
    const ground = 1700;
    const h = 1640;
    const pose = { ...STAND, head: 0.04 };
    drawAya(c, K, x, ground, h, pose, f.t, { groove: 0.4 });
    const head = jointAt(K, x, ground, h, pose, f.t, 'head', { groove: 0.4 });
    const land = 0.25;
    const u = easeIn(f.age / land);
    const bounceY = f.age > land ? -12 * Math.exp(-(f.age - land) * 10) * Math.cos((f.age - land) * 30) : 0;
    const hy = lerp(-200, head[1], u) + bounceY;
    const R = h * 0.085;
    c.strokeStyle = COL.ink;
    c.lineWidth = 34;
    c.lineCap = 'round';
    c.beginPath();
    c.arc(head[0], hy - 10, R, Math.PI * 1.05, Math.PI * 1.95);
    c.stroke();
    c.strokeStyle = COL.pink;
    c.lineWidth = 22;
    c.stroke();
    for (const s of [-1, 1]) {
      c.fillStyle = COL.ink;
      c.beginPath();
      c.roundRect(head[0] + s * R - 46, hy - 70, 92, 140, 40);
      c.fill();
      c.fillStyle = COL.pink;
      c.beginPath();
      c.roundRect(head[0] + s * R - 38, hy - 62, 76, 124, 34);
      c.fill();
      heart(c, head[0] + s * R, hy, 18, COL.white);
    }
    // 음표
    if (f.age > land) {
      for (let i = 0; i < 8; i++) {
        const k = ((f.age - land) * 0.9 + i / 8) % 1;
        const s = i % 2 ? -1 : 1;
        const nx = head[0] + s * (R + 90 + k * 200) + Math.sin(k * 8 + i) * 20;
        const ny = hy - 40 - k * 260;
        note(c, nx, ny, 18, i % 3 ? COL.ink : COL.hot, 1 - k);
      }
    }
  };

  function note(c: Ctx, x: number, y: number, s: number, col: string, alpha: number) {
    c.save();
    c.globalAlpha = alpha;
    c.fillStyle = col;
    c.beginPath();
    c.ellipse(x, y, s * 0.6, s * 0.45, -0.4, 0, TAU);
    c.fill();
    c.fillRect(x + s * 0.45, y - s * 2, s * 0.18, s * 2);
    c.beginPath();
    c.moveTo(x + s * 0.6, y - s * 2);
    c.quadraticCurveTo(x + s * 1.3, y - s * 1.6, x + s * 1.1, y - s * 0.9);
    c.lineTo(x + s * 0.6, y - s * 1.5);
    c.fill();
    c.restore();
  }

  /** 속닥이는 말풍선이 음표로 바뀌어 흘러감 — 분홍·검정 망점으로 인쇄한 원본 위로 */
  const whisper: SceneFn = (c, f) => {
    paper(c, COL.pink, { key: 'whisper', color: COL.hot, step: 12, k: () => 0.35 });
    corner(c, F, COL.ink, '04 — VERSE 2A', 'RISO PRINT');
    const x = 230;
    const y = 50;
    const w = 820;
    const h = 470;
    c.fillStyle = COL.ink;
    c.fillRect(x + 12, y + 12, w, h);
    duotone(c, K, f.video, x, y, w, h, 1.1);
    for (let i = 0; i < 9; i++) {
      const u = f.age / 1.4 - i * 0.09;
      if (u < 0 || u > 1.2) continue;
      const bx = lerp(-80, W + 80, u);
      const by = 170 + (i % 3) * 140 + Math.sin(u * 9 + i) * 26;
      const m = clamp((bx - 420) / 260);
      if (m < 1) {
        c.save();
        c.globalAlpha = 1 - m;
        c.translate(bx, by);
        c.scale(1 - m * 0.5, 1 - m * 0.5);
        bubble(c, F, 0, 0, 'ひそひそ', { size: 22, tail: -1 });
        c.restore();
      }
      if (m > 0) note(c, bx, by, 26 * m, i % 2 ? COL.white : COL.ink, m);
    }
  };

  return { pixelRun, pixelPower, pixelScore, stageClear, selfie, dnd, flock, headphones, whisper };
}

