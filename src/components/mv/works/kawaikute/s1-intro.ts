// 전주(로딩·꾸미기) + 1절 A(SNS 입력창·회색 리플라이 vs Chu! 하트 방패) — PLAN.md 스토리보드 1~15
import { TAU, clamp, hash, lerp, setFont } from '../../engine';
import { CHEEK, HEART_CHEST, INTRO_ARMS, KISS, P, PHONE, SASSY, armsFrom, drawAya, jointAt } from './aya';
import {
  BEAT,
  COL,
  type Ctx,
  H,
  type Kit,
  type SceneFn,
  type SceneFrame,
  W,
  beret,
  boot,
  bow,
  bubble,
  button,
  corner,
  easeIn,
  easeOut,
  heart,
  heart3,
  kick,
  misText,
  paper,
  parasol,
  pixels,
  popIn,
  sparkle,
  star,
} from './kit';

const PIX_HEART = ['.kk.kk.', 'kppkppk', 'kpwpppk', 'kpppppk', '.kpppk.', '..kpk..', '...k...'];

export function scenesIntro(K: Kit): Record<string, SceneFn> {
  const F = K.fonts;
  const bp = (t: number) => (t - K.phase()) / BEAT;

  /** 로딩 막대 — p 0~1 */
  function loadingBar(c: Ctx, p: number, x: number, y: number, alpha = 1) {
    c.save();
    c.globalAlpha = alpha;
    const w = 560;
    const n = 20;
    c.strokeStyle = COL.ink;
    c.lineWidth = 5;
    c.beginPath();
    c.roundRect(x - w / 2, y, w, 44, 10);
    c.stroke();
    const filled = p * n;
    for (let i = 0; i < n; i++) {
      const k = clamp(filled - i);
      if (k <= 0) break;
      c.fillStyle = i === n - 1 && p >= 1 ? COL.hot : COL.pink;
      c.fillRect(x - w / 2 + 8 + i * ((w - 16) / n), y + 8, ((w - 16) / n - 4) * k, 28);
    }
    setFont(c, 24, F.dot);
    c.fillStyle = COL.ink;
    c.textAlign = 'right';
    c.fillText('かわいさ', x - w / 2 - 18, y + 31);
    c.textAlign = 'left';
    c.fillText(`${Math.floor(p * 100)}%`, x + w / 2 + 18, y + 31);
    c.restore();
  }

  const loading: SceneFn = (c, f) => {
    const t = f.t;
    paper(c, COL.paper, { key: 'load', color: COL.soft, k: (x, y) => 0.1 + 0.9 * clamp((x - 700) / 600) * clamp((y - 300) / 420) * 1.3 });
    corner(c, F, COL.ink, '00 — INTRO', 'NOW LOADING');
    // 0~1.85는 앞 곡 말소리 구간(음소거) — 막대가 차고 반주 첫 박(1.90)에 100%
    const p = easeOut(clamp(t / 1.85) * 0.92) / easeOut(0.92);
    const bob = Math.sin(t * 5) * 6;
    pixels(c, PIX_HEART, { k: COL.ink, p: COL.pink, w: COL.white }, W / 2 - 42, 230 + bob, 12);
    setFont(c, 34, F.dot);
    c.fillStyle = COL.ink;
    c.textAlign = 'center';
    c.fillText(`NOW LOADING${'.'.repeat(1 + (Math.floor(t * 4) % 3))}`, W / 2, 372);
    c.textAlign = 'left';
    loadingBar(c, Math.min(1, p), W / 2, 410);
  };

  const heartPop: SceneFn = (c, f) => {
    const a = f.age;
    paper(c, COL.soft, { key: 'pop', color: COL.pink, k: (x, y) => 0.08 + 0.45 * (1 - y / H) * (1 - x / W) });
    corner(c, F, COL.ink, '00 — INTRO', 'LOAD COMPLETE');
    if (a < 0.35) loadingBar(c, 1, W / 2, 410, 1 - a / 0.35);
    // 반짝이 — 박마다 하나씩, 하트 둘레 정해진 자리에
    const b = Math.floor(bp(f.t));
    for (let i = 0; i < 4; i++) {
      const bi = b - i;
      const bt = K.phase() + bi * BEAT;
      if (bt < f.span.start - 0.02) continue;
      const dt = f.t - bt;
      const ang = hash(bi * 13 + 5) * TAU;
      const r = 250 + 60 * hash(bi * 7 + 1);
      sparkle(c, W / 2 + Math.cos(ang) * r * 1.25, 330 + Math.sin(ang) * r * 0.7, 26 * popIn(dt / 0.2) * (1 - clamp((dt - 0.6) / 0.5)), i % 2 ? COL.ink : COL.white);
    }
    // 작은 평면 하트가 바닥에서 떠오름(둘째 마디부터)
    for (let i = 0; i < 9; i++) {
      const born = 1.5 + i * 0.17;
      const u = (a - born) / 1.6;
      if (u < 0 || u > 1) continue;
      const x = 120 + hash(i * 17 + 3) * (W - 240);
      heart(c, x + Math.sin(u * 6 + i) * 20, H + 40 - u * (H * 0.9), 18 + 14 * hash(i * 5 + 2), i % 3 ? COL.pink : COL.white, Math.sin(u * 4 + i) * 0.3);
    }
    // 3D 하트 — 막대 자리에서 튀어나와 한 바퀴, 그 뒤엔 박마다 말랑
    const pop = popIn(a / 0.45);
    const dt = f.t - (K.phase() + b * BEAT);
    const sq = Math.exp(-dt * 12) * 0.08;
    const y = lerp(430, 320, easeOut(a / 0.45)) + 10 * Math.sin(a * 2.4);
    heart3(c, 'toon', W / 2, y, 380 * pop, COL.hot, {
      rotY: TAU * easeOut(a / 1.4) + 0.35 * Math.sin(a * 1.6),
      rotX: 0.12 * Math.sin(a * 1.3),
      rotZ: 0.06 * Math.sin(a * 1.1),
      sx: 1 + sq,
      sy: 1 - sq,
    });
    setFont(c, 28, F.dot);
    c.fillStyle = COL.ink;
    c.textAlign = 'center';
    c.globalAlpha = clamp((a - 0.5) / 0.2);
    c.fillText('かわいさ 100%', W / 2, 590);
    c.textAlign = 'left';
    c.globalAlpha = 1;
  };

  /** 만화 칸 2×2 — 베레모·리본·통굽·양산이 박마다 하나씩 */
  const itemPanels: SceneFn = (c, f) => {
    paper(c, COL.paper);
    corner(c, F, COL.ink, '00 — INTRO', 'ITEM GET');
    const cells: [number, number, number, string][] = [
      [180, 60, -0.025, 'ベレー帽'],
      [660, 70, 0.02, 'リボン'],
      [190, 345, 0.018, '厚底ブーツ'],
      [655, 340, -0.022, '日傘'],
    ];
    cells.forEach(([x, y, rot, name], i) => {
      const dt = f.age - i * BEAT;
      const w = 440;
      const h = 262;
      c.save();
      c.translate(x + w / 2, y + h / 2);
      c.rotate(rot);
      c.fillStyle = COL.ink;
      c.fillRect(-w / 2 + 8, -h / 2 + 8, w, h);
      c.fillStyle = dt >= 0 ? (i % 2 ? COL.soft : COL.cream) : COL.paper;
      c.fillRect(-w / 2, -h / 2, w, h);
      if (dt >= 0) {
        // 칸 안 사선 줄무늬(리소 띠)
        c.save();
        c.beginPath();
        c.rect(-w / 2, -h / 2, w, h);
        c.clip();
        c.fillStyle = i % 2 ? COL.white : COL.soft;
        c.globalAlpha = 0.8;
        for (let k = -6; k < 8; k++) {
          c.beginPath();
          c.moveTo(k * 70 - 20, -h / 2);
          c.lineTo(k * 70 + 10, -h / 2);
          c.lineTo(k * 70 - 140, h / 2);
          c.lineTo(k * 70 - 170, h / 2);
          c.fill();
        }
        c.restore();
        const s = popIn(dt / 0.22);
        const wob = Math.sin(f.t * 9 + i) * 0.06 + 0.12 * kick(dt, 0.12);
        c.save();
        c.translate(-40, 10);
        c.rotate(wob);
        c.scale(s, s);
        if (i === 0) beret(c, 0, 0, 92, COL.ink, -0.12);
        else if (i === 1) bow(c, 0, -10, 80, COL.ink, 0.05);
        else if (i === 2) {
          boot(c, -38, 60, 92, COL.ink, COL.pink);
          boot(c, 34, 70, 92, COL.ink, COL.pink);
        } else parasol(c, 10, 90, 150, COL.pink, COL.ink, 0.25);
        c.restore();
        sparkle(c, 120, -70, 16 * s, COL.ink);
        setFont(c, 26, F.dot);
        c.fillStyle = COL.ink;
        c.fillText(name, 70, 100);
      }
      c.strokeStyle = COL.ink;
      c.lineWidth = 6;
      c.strokeRect(-w / 2, -h / 2, w, h);
      c.restore();
    });
  };

  /** 빈 실루엣 아야에게 아이템이 박마다 날아와 붙는다 */
  const dressUp: SceneFn = (c, f) => {
    paper(c, COL.soft, { key: 'dress', color: COL.white, k: () => 0.35 });
    corner(c, F, COL.ink, '00 — INTRO', 'DRESS UP');
    const x = 640;
    const ground = 700;
    const h = 600;
    const pose = HEART_CHEST;
    const head = jointAt(K, x, ground, h, pose, f.t, 'head');
    const full = clamp((f.age - 3 * BEAT) / 0.12);
    if (full < 1) drawAya(c, K, x, ground, h, pose, f.t, { silhouette: '#e7b9cb', outline: 0 });
    if (full > 0) drawAya(c, K, x, ground, h, pose, f.t, { alpha: full });
    // 날아오는 아이템(도착하면 실루엣 위에 그대로 남음 — 마지막 박에 색이 들어오면 아야가 직접 그린다)
    const items: [number, number, number, (u: number) => void][] = [
      [0, -560, -300, (u) => beret(c, head[0] + 4, head[1] - h * 0.06, h * 0.075 * u, COL.ink, -0.1)],
      [1, 720, -200, (u) => {
        bow(c, head[0] - h * 0.085, head[1] - h * 0.035, h * 0.035 * u, COL.ink, -0.2);
        bow(c, head[0] + h * 0.085, head[1] - h * 0.035, h * 0.035 * u, COL.ink, 0.2);
      }],
      [2, -500, 260, (u) => {
        heart(c, head[0] + h * 0.05, head[1] - h * 0.01, h * 0.012 * u, COL.ink);
        star(c, head[0] - h * 0.05, head[1] - h * 0.015, h * 0.013 * u, COL.ink);
      }],
    ];
    for (const [i, fx, fy, draw] of items) {
      const dt = f.age - i * BEAT;
      if (dt < 0 || full >= 1) continue;
      const u = easeOut(dt / 0.25);
      c.save();
      c.translate(fx * (1 - u), fy * (1 - u));
      draw(lerp(1.8, 1, u));
      c.restore();
    }
    // 마지막 박: 머리 색 — 분홍 반짝이 몇 개
    if (full > 0) {
      for (let i = 0; i < 5; i++) {
        const dt = f.age - 3 * BEAT;
        const a = (i / 5) * TAU + 0.4;
        sparkle(c, head[0] + Math.cos(a) * (110 + dt * 160), head[1] + Math.sin(a) * (90 + dt * 120), 18 * (1 - clamp(dt / 0.5)), COL.white);
      }
    }
  };

  /** 완성된 아야가 비스듬히 그루브 + 제목이 한 글자씩 */
  const introDance: SceneFn = (c, f) => {
    paper(c, COL.soft, { key: 'introDance', color: COL.pink, step: 14, k: (x, y) => 0.06 + 0.5 * clamp((x - 640) / 640) * (0.4 + 0.6 * (1 - y / H)) });
    corner(c, F, COL.ink, '00 — INTRO', 'HoneyWorks');
    // 바닥 그림자
    c.fillStyle = COL.pink;
    c.globalAlpha = 0.45;
    c.beginPath();
    c.ellipse(900, 700, 170, 26, 0, 0, TAU);
    c.fill();
    c.globalAlpha = 1;
    drawAya(c, K, 900, 700, 610, { ...armsFrom(INTRO_ARMS, f.t, f.span.start), face: 0.25 }, f.t);
    // 제목 — 한 글자씩 판 어긋나게 찍힘
    const rows: [string, number][] = [['可愛くて', 250], ['ごめん', 400]];
    let n = 0;
    for (const [text, y] of rows) {
      let x = 90;
      for (const ch of text) {
        const dt = f.age - 0.35 - n * (BEAT / 2);
        n++;
        if (dt < 0) {
          setFont(c, 124, F.pop);
          x += c.measureText(ch).width;
          continue;
        }
        const s = popIn(dt / 0.16);
        setFont(c, 124, F.pop);
        const w = c.measureText(ch).width;
        c.save();
        c.translate(x + w / 2, y - 45);
        c.scale(s, s);
        c.rotate(Math.sin(n * 2.1) * 0.06);
        misText(c, ch, -w / 2, 45, 124, F.pop, COL.ink, COL.white, 7);
        c.restore();
        x += w;
      }
    }
    const tail = clamp((f.age - 1.95) / 0.25);
    if (tail > 0) {
      c.globalAlpha = tail;
      setFont(c, 26, F.dot);
      c.fillStyle = COL.ink;
      c.fillText('HoneyWorks', 96, 470);
      setFont(c, 30, F.ko);
      c.fillText('아야 AyaUke cover', 96, 515);
      c.globalAlpha = 1;
    }
    heart(c, 560, 180 + 8 * Math.sin(f.t * 3), 26, COL.white, 0.2, COL.ink, 3);
  };

  /** 반주 멈춤 — 검정 바탕에 회색 알림 하나 */
  const stop1: SceneFn = (c, f) => {
    c.fillStyle = COL.ink;
    c.fillRect(0, 0, W, H);
    corner(c, F, COL.gray, '00 — INTRO', '…', 0.5);
    const a = f.age;
    const s = popIn((a - 0.12) / 0.25);
    // 끝 무렵 알약이 늘어나 다음 장면의 입력창이 된다
    const grow = easeIn((a - (f.dur - 0.45)) / 0.45);
    if (s > 0) {
      c.save();
      c.translate(W / 2, 330);
      c.scale(s, s);
      const w = lerp(300, 700, grow);
      const h = lerp(70, 300, grow);
      c.fillStyle = COL.gray;
      c.beginPath();
      c.roundRect(-w / 2, -h / 2, w, h, Math.min(35, h / 2));
      c.fill();
      c.globalAlpha = 1 - grow;
      setFont(c, 30, F.dot);
      c.fillStyle = COL.white;
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText('リプライ 1件', 10, 2);
      c.textAlign = 'left';
      c.textBaseline = 'alphabetic';
      // 배지 점 — 천천히 숨 쉼(반주가 없는 자리라 박이 아니라 느린 맥)
      c.fillStyle = COL.pink;
      c.beginPath();
      c.arc(-w / 2 + 6, -h / 2 + 6, 14 + 2 * Math.sin(a * 3), 0, TAU);
      c.fill();
      c.restore();
    }
    sparkle(c, 980, 190, 8 + 5 * Math.sin(a * 2.2), COL.gray);
  };

  // ── 1절 A ──

  /** 글 쓰기 입력창에 한 글자씩 → 「게시」 → 좋아요 하트 */
  const typing: SceneFn = (c, f) => {
    paper(c, COL.paper, { key: 'typing', color: COL.soft, k: (x) => 0.12 + 0.8 * clamp((x - 820) / 460) });
    corner(c, F, COL.ink, '01 — VERSE A', 'POST');
    const lines = K.lines();
    const l1 = lines[0];
    // 카드
    const x = 120;
    const y = 150;
    const w = 660;
    const h = 300;
    c.fillStyle = COL.ink;
    c.beginPath();
    c.roundRect(x + 10, y + 10, w, h, 22);
    c.fill();
    c.fillStyle = COL.white;
    c.beginPath();
    c.roundRect(x, y, w, h, 22);
    c.fill();
    c.strokeStyle = COL.ink;
    c.lineWidth = 5;
    c.stroke();
    setFont(c, 22, F.dot);
    c.fillStyle = COL.gray;
    c.fillText('ひとこと', x + 28, y + 46);
    c.fillStyle = COL.pink;
    c.beginPath();
    c.arc(x + w - 40, y + 38, 14, 0, TAU);
    c.fill();
    // 타이핑 — 덩어리 시작부터 0.07초에 한 글자
    let typed = '';
    if (l1) {
      for (let i = 0; i < l1.ja.length; i++) {
        const ch = l1.ja[i];
        const n = Math.floor((f.t - ch.t) / 0.07) + 1;
        if (n <= 0) break;
        typed += ch.text.slice(0, n);
      }
    }
    setFont(c, 48, F.dot);
    c.fillStyle = COL.ink;
    c.fillText(typed, x + 32, y + 140);
    const cw = c.measureText(typed).width;
    if (Math.floor(f.t * 2.5) % 2 === 0) c.fillRect(x + 36 + cw, y + 100, 4, 52);
    // 게시 단추 — 「愛して」 뒤
    const postT = (l1?.ja[2]?.t ?? f.span.start + 2.3) + 0.5;
    const press = kick(f.t - postT, 0.1);
    button(c, F, x + w - 170, y + h - 82, 140, 54, '投稿', f.t >= postT ? COL.pink : COL.soft, COL.ink, press);
    // 좋아요 하트 — 단추에서 톡 튀어나와 떠오름, 숫자가 순식간에 늘어남
    const la = f.t - postT;
    if (la >= 0) {
      const u = easeOut(la / 0.6);
      heart3(c, 'toon', lerp(x + w - 100, x + w + 40, u), y + h - 90 - 190 * u, 150 * popIn(la / 0.3), COL.hot, { rotY: la * 3, rotZ: -0.15 });
      const count = Math.min(999, Math.floor(1 + (la * 1400) ** 1.3));
      setFont(c, 30, F.dot);
      c.fillStyle = COL.ink;
      c.fillText(`♡ ${count >= 999 ? '999+' : count}`, x + 32, y + h - 42);
    }
    drawAya(c, K, 1030, 690, 520, PHONE, f.t, { groove: 0.6 });
    // 폰
    const hand = jointAt(K, 1030, 690, 520, PHONE, f.t, 'rhand', { groove: 0.6 });
    c.fillStyle = COL.ink;
    c.beginPath();
    c.roundRect(hand[0] - 34, hand[1] - 46, 44, 72, 8);
    c.fill();
    c.fillStyle = COL.soft;
    c.fillRect(hand[0] - 29, hand[1] - 40, 34, 56);
  };

  /** 새침 포즈 + 「？」 도장이 박마다 */
  const sassy: SceneFn = (c, f) => {
    paper(c, COL.paper);
    // 사선 분홍 띠(리소 판)
    c.fillStyle = COL.soft;
    c.beginPath();
    c.moveTo(560, 0);
    c.lineTo(980, 0);
    c.lineTo(760, H);
    c.lineTo(340, H);
    c.fill();
    corner(c, F, COL.ink, '01 — VERSE A', '？？？');
    drawAya(c, K, 700, 700, 600, SASSY, f.t);
    const spots: [number, number, number, number][] = [
      [250, 230, -0.2, 120],
      [1010, 200, 0.18, 100],
      [420, 470, 0.12, 90],
      [1080, 460, -0.15, 130],
    ];
    spots.forEach(([x, y, r, s], i) => {
      const dt = f.age - i * BEAT;
      if (dt < 0) return;
      const sc = popIn(dt / 0.14);
      c.save();
      c.translate(x, y);
      c.rotate(r + 0.05 * Math.sin(f.t * 6 + i));
      c.scale(sc, sc);
      misText(c, '？', -s * 0.45, s * 0.35, s, F.pop, i % 2 ? COL.pink : COL.ink, i % 2 ? COL.ink : COL.pink, 5);
      c.restore();
    });
  };

  /** 회색 말풍선들이 가장자리에서 빼꼼 */
  const peek: SceneFn = (c, f) => {
    paper(c, COL.paper, { key: 'peek', color: COL.grayPale, k: (x, y) => 0.5 * (Math.abs(x - 640) / 640 + Math.abs(y - 360) / 360) - 0.25 });
    corner(c, F, COL.ink, '01 — VERSE A', 'REPLY ×6');
    const b = Math.floor(f.age / BEAT);
    const look = b % 2 ? 0.22 : -0.22;
    drawAya(c, K, 640, 690, 470, { ...P({ la: [-0.4, 2.2], ra: [0.4, -2.2] }), head: look, face: 0.15 }, f.t, { flip: b % 2 === 1 });
    // [옆(-1 왼쪽, 1 오른쪽, 0 위), 자리, 말]
    const peeks: [number, number, string][] = [
      [-1, 170, '…'],
      [1, 260, '嫉妬？'],
      [0, 260, 'ｗ'],
      [-1, 470, '？'],
      [1, 520, '…'],
      [0, 1000, 'ｗｗ'],
    ];
    peeks.forEach(([sx, p, word], i) => {
      const dt = f.age - i * (BEAT / 1.5);
      if (dt < 0) return;
      const u = easeOut(dt / 0.25);
      const wob = Math.sin(f.t * 7 + i) * 5;
      const x = sx ? (sx < 0 ? lerp(-160, 60, u) : lerp(W + 160, W - 60, u)) : p + wob;
      const y = sx ? p + wob : lerp(-80, 80, u);
      bubble(c, F, x, y, word, { size: 30, tail: sx ? -sx : 1 });
    });
  };

  /** 하트 방패 — dir: 리플라이가 오는 쪽(-1 왼쪽), 아야는 반대편 */
  function shield(c: Ctx, f: SceneFrame, word: string, dir: number, tone: string) {
    const a = f.age;
    const ax = dir < 0 ? 960 : 330;
    const pose = { ...KISS, face: 0.25 };
    drawAya(c, K, ax, 700, 560, pose, f.t, { flip: dir > 0 ? false : true });
    // 하트 — 손끝에서 나와 방패 자리로
    const hand = jointAt(K, ax, 700, 560, pose, f.t, 'rhand', { flip: dir < 0 });
    const hx = W / 2 + dir * 40;
    const hy = 330;
    const hu = easeOut(a / 0.3);
    const hitT = 0.48;
    const hit = kick(a - hitT, 0.12);
    const x = lerp(hand[0], hx, hu);
    const y = lerp(hand[1], hy, hu);
    heart3(c, 'toon', x, y, 240 * popIn(a / 0.25), COL.hot, { rotY: -dir * (0.5 - 0.3 * hit) + 0.2 * Math.sin(a * 3), rotZ: dir * 0.1, sx: 1 + 0.12 * hit, sy: 1 - 0.1 * hit });
    stickerTextC(c, 'Chu!', x, y + 14, 46, COL.white, COL.ink);
    // 리플라이 — 날아와 부딪혀 튕겨 나감
    let bx: number;
    let by: number;
    let rot = 0;
    if (a < hitT) {
      const u = a / hitT;
      bx = lerp(dir < 0 ? -180 : W + 180, hx + dir * 150, u * u);
      by = hy + 20 - Math.sin(u * Math.PI) * 30;
    } else {
      const u = a - hitT;
      bx = hx + dir * 150 + dir * u * 900;
      by = hy + 20 - u * 700 + u * u * 500;
      rot = dir * -u * 7;
    }
    c.save();
    c.translate(bx, by);
    c.rotate(rot);
    bubble(c, F, 0, 0, word, { size: 40, tail: -dir });
    c.restore();
    if (a >= hitT) {
      const u = a - hitT;
      for (let i = 0; i < 4; i++) sparkle(c, hx + dir * 120 + Math.cos(i * 1.7) * u * 260, hy + Math.sin(i * 1.7 + 1) * u * 200, 22 * (1 - clamp(u / 0.5)), tone);
    }
  }

  function stickerTextC(c: Ctx, text: string, x: number, y: number, size: number, fill: string, edge: string) {
    setFont(c, size, F.pop);
    c.textAlign = 'center';
    c.lineJoin = 'round';
    c.lineWidth = size * 0.2;
    c.strokeStyle = edge;
    c.strokeText(text, x, y);
    c.fillStyle = fill;
    c.fillText(text, x, y);
    c.textAlign = 'left';
  }

  const bounce1: SceneFn = (c, f) => {
    paper(c, COL.paper, { key: 'b1', color: COL.soft, k: (x) => 0.1 + 0.6 * clamp((x - 700) / 580) });
    corner(c, F, COL.ink, '01 — VERSE A', 'BLOCK!');
    shield(c, f, '痛い', -1, COL.ink);
  };

  const bounce2: SceneFn = (c, f) => {
    paper(c, COL.soft, { key: 'b2', color: COL.white, k: (x) => 0.1 + 0.6 * clamp((560 - x) / 560) });
    corner(c, F, COL.ink, '01 — VERSE A', 'BLOCK!!');
    shield(c, f, '変わってる', 1, COL.white);
  };

  /** 「送信できませんでした ⚠」 — 말풍선이 부서져 흩어짐 */
  const sendFail: SceneFn = (c, f) => {
    paper(c, COL.paper);
    corner(c, F, COL.ink, '01 — VERSE A', 'ERROR');
    const a = f.age;
    drawAya(c, K, 1040, 700, 470, SASSY, f.t, { flip: true });
    // 보내는 중 막대 → 실패
    const failT = 0.55;
    const x = 430;
    const y = 250;
    if (a < failT + 0.35) {
      c.save();
      const crack = clamp((a - failT) / 0.35);
      c.globalAlpha = 1 - crack;
      bubble(c, F, x, y, '変わってるね', { size: 38, tail: 1 });
      c.restore();
    }
    // 부서진 조각(점)
    if (a > failT) {
      const u = a - failT;
      c.fillStyle = COL.gray;
      for (let i = 0; i < 40; i++) {
        const px = x - 150 + hash(i * 7) * 300 + (hash(i * 3 + 1) - 0.5) * u * 200;
        const py = y - 30 + hash(i * 11 + 2) * 60 + u * u * 700 * (0.5 + hash(i * 5));
        const r = 4 + hash(i * 13) * 7;
        if (py > H + 20) continue;
        c.fillRect(px - r / 2, py - r / 2, r, r);
      }
    }
    // 진행 막대
    c.strokeStyle = COL.ink;
    c.lineWidth = 4;
    c.strokeRect(x - 200, y + 70, 400, 22);
    c.fillStyle = a < failT ? COL.gray : COL.pink;
    c.fillRect(x - 197, y + 73, 394 * Math.min(0.72, a / failT * 0.72), 16);
    // 오류 알림
    if (a >= failT) {
      const s = popIn((a - failT) / 0.2);
      const sh = Math.sin((a - failT) * 50) * 8 * Math.exp(-(a - failT) * 6);
      c.save();
      c.translate(x + sh, 420);
      c.scale(s, s);
      c.rotate(-0.04);
      c.fillStyle = COL.ink;
      c.beginPath();
      c.roundRect(-250, -40, 500, 80, 18);
      c.fill();
      setFont(c, 30, F.dot);
      c.fillStyle = COL.white;
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText('⚠ 送信できませんでした', 0, 2);
      c.textAlign = 'left';
      c.textBaseline = 'alphabetic';
      c.restore();
    }
  };

  /** 「ミュート」 토글 ON → 말풍선이 점으로 줄어들어 빨려 들어감 */
  const mute: SceneFn = (c, f) => {
    paper(c, COL.paper, { key: 'mute', color: COL.soft, k: (_x, y) => 0.15 + 0.4 * (y / H) });
    corner(c, F, COL.ink, '01 — VERSE A', 'MUTE');
    const a = f.age;
    const onT = 0.22;
    const on = easeOut((a - onT) / 0.18);
    const tx = 860;
    const ty = 330;
    // 말풍선들
    const words = ['痛い', '変わってる', 'ｗ', '…', '？', '痛いｗ', '…', 'ｗｗ'];
    words.forEach((w, i) => {
      const bx = 110 + (i % 4) * 140 + hash(i * 3) * 40;
      const by = 150 + Math.floor(i / 4) * 230 + hash(i * 7) * 60 + Math.sin(f.t * 3 + i) * 8;
      const shrink = easeIn((a - 0.45 - i * 0.04) / 0.25);
      const suck = easeIn((a - 0.75 - i * 0.03) / 0.3);
      if (suck >= 1) return;
      const x = lerp(bx, tx - 110, suck);
      const y = lerp(by, ty, suck);
      if (shrink < 1) {
        c.save();
        c.translate(x, y);
        c.scale(1 - shrink * 0.85, 1 - shrink * 0.85);
        bubble(c, F, 0, 0, w, { size: 28, tail: 1 });
        c.restore();
      } else {
        c.fillStyle = COL.gray;
        c.beginPath();
        c.arc(x, y, 9 * (1 - suck * 0.6), 0, TAU);
        c.fill();
      }
    });
    // 토글
    c.save();
    c.translate(tx, ty);
    c.fillStyle = COL.ink;
    c.beginPath();
    c.roundRect(-115, -50 + 8, 230, 100, 50);
    c.fill();
    c.fillStyle = on > 0.5 ? COL.pink : COL.grayPale;
    c.beginPath();
    c.roundRect(-115, -50, 230, 100, 50);
    c.fill();
    c.strokeStyle = COL.ink;
    c.lineWidth = 5;
    c.stroke();
    const kx = lerp(-65, 65, on);
    c.fillStyle = COL.white;
    c.beginPath();
    c.arc(kx, 0, 40, 0, TAU);
    c.fill();
    c.stroke();
    setFont(c, 34, F.dot);
    c.fillStyle = COL.ink;
    c.textAlign = 'center';
    c.fillText('ミュート', 0, -78);
    setFont(c, 24, F.dot);
    c.fillText(on > 0.5 ? 'ON' : 'OFF', on > 0.5 ? -50 : 50, 10);
    c.textAlign = 'left';
    c.restore();
    sparkle(c, tx + 140, ty - 80, 20 * on * (0.8 + 0.2 * Math.sin(f.t * 8)), COL.ink);
    drawAya(c, K, 1130, 700, 300, CHEEK, f.t, { flip: true });
  };

  return { loading, heartPop, itemPanels, dressUp, introDance, stop1, typing, sassy, peek, bounce1, bounce2, sendFail, mute };
}
