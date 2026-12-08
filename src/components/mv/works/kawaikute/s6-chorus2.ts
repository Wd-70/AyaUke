// 후렴2 — 바탕화면 창(원본 영상 창)·시대 넘기기(브라운관·폴더폰)·눈에 띔·잡지 표지(원본 두 색)·반짝 쓸기·거울 예고·분신 셋·하트에 물드는 말풍선, 멈춤 (스토리보드 64~81)
import { TAU, clamp, hash, lerp, setFont } from '../../engine';
import { CHORUS_ARMS, HEART_CHEST, HEART_UP, SASSY, STAND, armsFrom, drawAya, jointAt } from './aya';
import {
  BEAT,
  COL,
  type Ctx,
  H,
  type Kit,
  type SceneFn,
  type SceneFrame,
  W,
  button,
  corner,
  duotone,
  easeIn,
  easeOut,
  heart,
  heart3,
  kick,
  misText,
  paper,
  pixels,
  popIn,
  sparkle,
  stampHit,
  stickerText,
  win,
  zoomAt,
} from './kit';
import { grassField, stampsScene } from './s3-chorus1';
import { PAL_AYA, RUN_A } from './s4-inter';
import { desktop } from './s5-verse2b';

/** 회색이었다가 k(0~1)만큼 분홍으로 물든 말풍선 — 꼬리는 ang 쪽 */
function turnBubble(c: Ctx, x: number, y: number, w: number, h: number, ang: number, k: number, text: string, font: string) {
  const col = mixHex(COL.gray, COL.pink, k);
  c.save();
  c.translate(x, y);
  c.fillStyle = col;
  c.beginPath();
  c.roundRect(-w / 2, -h / 2, w, h, h / 2);
  c.fill();
  const tx = Math.cos(ang);
  const ty = Math.sin(ang);
  const ex = (tx * w) / 2;
  const ey = (ty * h) / 2;
  c.beginPath();
  c.moveTo(ex * 0.75 - ty * 10, ey * 0.75 + tx * 10);
  c.lineTo(ex + tx * 26, ey + ty * 26);
  c.lineTo(ex * 0.75 + ty * 10, ey * 0.75 - tx * 10);
  c.fill();
  if (text) {
    setFont(c, h * 0.55, font);
    c.fillStyle = COL.white;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText(text, 0, 2);
    c.textAlign = 'left';
    c.textBaseline = 'alphabetic';
  }
  c.restore();
}

function mixHex(a: string, b: string, k: number) {
  const pa = [1, 3, 5].map((i) => parseInt(a.slice(i, i + 2), 16));
  const pb = [1, 3, 5].map((i) => parseInt(b.slice(i, i + 2), 16));
  const m = pa.map((v, i) => Math.round(lerp(v, pb[i], clamp(k))));
  return `rgb(${m[0]},${m[1]},${m[2]})`;
}

export function scenesChorus2(K: Kit): Record<string, SceneFn> {
  const F = K.fonts;

  /** 대화상자 — 박마다 하나씩 겹겹이(Chu!부터) */
  function dialogStack(c: Ctx, f: SceneFrame, t0: number, max: number) {
    for (let i = 0; i < max; i++) {
      const dt = f.t - t0 - i * BEAT;
      if (dt < 0) continue;
      const s = popIn(dt / 0.14);
      const x = 170 + hash(i * 13) * 780;
      const y = 80 + hash(i * 7 + 2) * 380;
      c.save();
      c.translate(x + 150, y + 80);
      c.scale(s, s);
      c.translate(-x - 150, -y - 80);
      const [ix, iy] = win(c, F, x, y, 300, 160, 'メッセージ', { bar: i % 2 ? COL.pink : COL.lav, size: 18 });
      heart(c, ix + 36, iy + 44, 18, COL.hot);
      setFont(c, 24, F.pop);
      c.fillStyle = COL.ink;
      c.fillText('かわいくてごめん', ix + 64, iy + 54);
      button(c, F, ix + 190, iy + 76, 90, 34, 'OK', COL.soft);
      c.restore();
    }
  }

  const dialogs: SceneFn = (c, f) => {
    desktop(c, K, f.t);
    dialogStack(c, f, f.span.start, 4);
  };

  /** 창 하나는 원본 아야(영상 창) + 「ご」「め」「ん」 창 셋이 계단처럼 */
  const videoWindow: SceneFn = (c, f) => {
    desktop(c, K, f.t);
    const t0 = K.start('dialogs');
    dialogStack(c, f, t0, 3);
    const s = popIn(f.age / 0.2);
    c.save();
    c.translate(520, 320);
    c.scale(s, s);
    c.translate(-520, -320);
    const [ix, iy, iw, ih] = win(c, F, 190, 90, 660, 460, '● LIVE  アヤ.mp4', { bar: COL.ink, barInk: COL.white, size: 20 });
    K.footage(c, f.video, ix, iy, iw, ih, 1.05);
    c.restore();
    const g = K.gomen(30);
    ['ご', 'め', 'ん'].forEach((ch, i) => {
      const dt = f.t - g[i];
      if (dt < 0) return;
      const sc = popIn(dt / 0.14);
      const x = 860 + i * 120;
      const y = 400 - i * 120;
      const w = 220 + i * 20;
      c.save();
      c.translate(x + w / 2, y + 80);
      c.scale(sc, sc);
      c.translate(-x - w / 2, -y - 80);
      const [jx, jy, jw, jh] = win(c, F, x, y, w, 170, `${ch}.txt`, { bar: i === 2 ? COL.hot : COL.soft, size: 18 });
      stickerText(c, ch, jx + jw / 2 - [36, 44, 54][i] / 2 * 1.1, jy + jh / 2 + [36, 44, 54][i] * 0.55, [72, 88, 108][i], F.pop, i === 2 ? COL.hot : COL.ink, COL.white);
      c.restore();
    });
  };

  /** 브라운관 TV 속 아야(주사선) */
  const crt: SceneFn = (c, f) => {
    c.fillStyle = COL.ink;
    c.fillRect(0, 0, W, H);
    corner(c, F, COL.gray, '06 — CHORUS 2', '1999', 0.7);
    const x = 330;
    const y = 90;
    const w = 620;
    const h = 470;
    // 안테나
    c.strokeStyle = COL.grayPale;
    c.lineWidth = 6;
    c.beginPath();
    c.moveTo(x + w / 2, y);
    c.lineTo(x + w / 2 - 120, y - 80 + 6 * Math.sin(f.t * 3));
    c.moveTo(x + w / 2, y);
    c.lineTo(x + w / 2 + 110, y - 85);
    c.stroke();
    c.fillStyle = '#efe4d6';
    c.beginPath();
    c.roundRect(x, y, w, h, 40);
    c.fill();
    c.fillStyle = '#d8c9b6';
    c.fillRect(x + w - 120, y + 40, 90, h - 80);
    for (let i = 0; i < 2; i++) {
      c.fillStyle = COL.ink;
      c.beginPath();
      c.arc(x + w - 75, y + 110 + i * 100, 24, 0, TAU);
      c.fill();
    }
    const sx = x + 40;
    const sy = y + 40;
    const sw = w - 190;
    const sh = h - 80;
    c.save();
    c.beginPath();
    c.roundRect(sx, sy, sw, sh, 50);
    c.clip();
    c.fillStyle = '#5b4a7a';
    c.fillRect(sx, sy, sw, sh);
    drawAya(c, K, sx + sw / 2, sy + sh + 60, 470, { ...armsFrom(CHORUS_ARMS, f.t, f.span.start), face: 0.25 }, f.t);
    // 주사선 + 색 번짐
    c.fillStyle = 'rgba(0,0,0,0.22)';
    for (let yy = sy; yy < sy + sh; yy += 4) c.fillRect(sx, yy, sw, 2);
    c.fillStyle = 'rgba(255,111,165,0.18)';
    c.fillRect(sx, sy + ((f.t * 140) % sh), sw, 30);
    c.restore();
    setFont(c, 30, F.dot);
    c.fillStyle = COL.white;
    c.fillText('1999', x + 40, y + h + 60);
  };

  /** 폴더폰(도트 아야) → 「ごめん」에서 스마트폰으로 + 도장 */
  const flipPhone: SceneFn = (c, f) => {
    paper(c, COL.paper, { key: 'era', color: COL.soft, k: (x, y) => 0.15 + 0.4 * ((Math.floor(x / 80) + Math.floor(y / 80)) % 2) });
    const mT = f.span.start + 1.0;
    const m = easeOut((f.t - mT) / 0.3);
    corner(c, F, COL.ink, '06 — CHORUS 2', m > 0.5 ? '2026' : '2005');
    const cx = 640 + 10 * Math.sin(f.t * 2.2);
    const w = lerp(220, 300, m);
    const h = lerp(560, 560, m);
    const y = 70 + 8 * Math.sin(f.t * 3.1);
    if (m < 1) {
      // 폴더폰 — 위 화면 + 경첩 + 아래 자판
      c.save();
      c.globalAlpha = 1 - m;
      c.fillStyle = COL.lav;
      c.strokeStyle = COL.ink;
      c.lineWidth = 5;
      c.beginPath();
      c.roundRect(cx - 110, y, 220, 270, 30);
      c.fill();
      c.stroke();
      c.beginPath();
      c.roundRect(cx - 110, y + 290, 220, 270, 30);
      c.fill();
      c.stroke();
      c.fillStyle = COL.ink;
      c.fillRect(cx - 80, y + 268, 160, 26);
      c.fillStyle = '#cde8c7';
      c.fillRect(cx - 80, y + 30, 160, 200);
      pixels(c, RUN_A, PAL_AYA, cx - 36, y + 70 + (Math.floor(f.t / BEAT) % 2) * 6, 6);
      for (let k = 0; k < 12; k++) {
        c.fillStyle = COL.white;
        c.beginPath();
        c.roundRect(cx - 80 + (k % 3) * 56, y + 320 + Math.floor(k / 3) * 56, 46, 40, 10);
        c.fill();
      }
      c.restore();
    }
    if (m > 0) {
      c.save();
      c.globalAlpha = m;
      c.fillStyle = COL.ink;
      c.beginPath();
      c.roundRect(cx - w / 2, y, w, h, 40);
      c.fill();
      c.fillStyle = COL.soft;
      c.beginPath();
      c.roundRect(cx - w / 2 + 14, y + 14, w - 28, h - 28, 28);
      c.fill();
      c.restore();
      stampHit(c, F, f.t - mT - 0.12, cx, y + h / 2, 62, -0.15, 'ごめん', COL.hot, COL.soft, 61);
    }
    setFont(c, 40, F.dot);
    c.fillStyle = COL.ink;
    c.fillText(m > 0.5 ? '2026' : '2005', 860, 360);
    sparkle(c, 900, 260, 16 * (0.6 + 0.4 * Math.sin(f.t * 5)), COL.pink);
  };

  /** 회색 말풍선 무리 속 분홍 아야 — 「ご・め・ん」 분홍 말풍선이 위로 차례로 켜짐 */
  const standOut: SceneFn = (c, f) => {
    paper(c, COL.paper);
    corner(c, F, COL.ink, '06 — CHORUS 2', 'ONLY ONE');
    const g = K.gomen(32);
    const lit: Record<number, number> = { 17: 0, 10: 1, 4: 2 };
    for (let r = 0; r < 5; r++) {
      for (let q = 0; q < 8; q++) {
        const i = r * 8 + q;
        const x = 100 + q * 155 + (r % 2) * 70;
        const y = 90 + r * 105 + 6 * Math.sin(f.t * 3 + i);
        if (Math.abs(x - 640) < 130 && y > 300) continue;
        const L = lit[i];
        const on = L !== undefined && f.t >= g[L] ? clamp((f.t - g[L]) / 0.08) : 0;
        const s = 1 + 0.25 * (L !== undefined ? kick(f.t - g[L], 0.15) : 0);
        c.save();
        c.translate(x, y);
        c.scale(s, s);
        turnBubble(c, 0, 0, 110 + (L ?? 0) * 14, 58 + (L ?? 0) * 8, Math.PI * 0.6, on, on > 0 && L !== undefined ? ['ご', 'め', 'ん'][L] : '…', F.pop);
        c.restore();
      }
    }
    drawAya(c, K, 640, 690, 330, { ...armsFrom(CHORUS_ARMS, f.t, K.chunk(32, 0) - BEAT), face: 0.25 }, f.t);
    heart(c, 640, 330 + 6 * Math.sin(f.t * 4), 22, COL.hot);
  };

  /** 말풍선들이 아야 쪽으로 고개(꼬리)를 돌림 */
  const turnHeads: SceneFn = (c, f) => {
    paper(c, COL.paper, { key: 'turn', color: COL.soft, k: (x, y) => 0.4 - 0.4 * clamp(Math.hypot(x - 640, y - 420) / 500) });
    corner(c, F, COL.ink, '06 — CHORUS 2', '…！？');
    const ax = 640;
    const ay = 420;
    const nb = f.age / BEAT;
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * TAU + 0.2;
      const x = ax + Math.cos(a) * 470;
      const y = ay - 40 + Math.sin(a) * 260;
      if (y > H - 120) continue;
      const toward = Math.atan2(ay - y, ax - x);
      const from = hash(i * 9) * TAU;
      const step = clamp((Math.floor(nb) + easeOut((nb % 1) / 0.25) - hash(i) * 2) / 4);
      turnBubble(c, x, y, 120, 60, lerp(from, toward, step), 0, ['…', '？', '！', 'ｗ'][i % 4], F.pop);
    }
    drawAya(c, K, ax, 690, 380, SASSY, f.t);
  };

  const stamp3: SceneFn = (c, f) => stampsScene(c, K, f, 3, K.chunk(33, 1));

  /** 잡지 표지 — 원본 아야 두 색 인쇄 + 표제 「ご・め・ん」 한 자씩 */
  const magazine: SceneFn = (c, f) => {
    paper(c, COL.pink, { key: 'mag', color: COL.hot, step: 12, k: () => 0.3 });
    corner(c, F, COL.ink, '06 — CHORUS 2', 'MAGAZINE');
    const s = 1 - 0.04 * easeOut(f.age / 2.8);
    zoomAt(c, s, 640, 330, () => {
      const x = 400;
      const y = 26;
      const w = 480;
      const h = 600;
      c.save();
      c.translate(640, 330);
      c.rotate(-0.025);
      c.translate(-640, -330);
      c.fillStyle = COL.ink;
      c.fillRect(x + 14, y + 14, w, h);
      duotone(c, K, f.video, x, y, w, h, 1.15);
      // 표제
      setFont(c, 92, F.pop);
      c.fillStyle = COL.white;
      c.fillText('Kawaii', x + 24, y + 96);
      setFont(c, 20, F.dot);
      c.fillStyle = COL.ink;
      c.fillText('No.160  特集: 自分磨き', x + 28, y + 128);
      setFont(c, 26, F.pop);
      c.fillStyle = COL.white;
      c.fillText('Chu!', x + 28, y + h - 120);
      // 바코드
      c.fillStyle = COL.white;
      c.fillRect(x + w - 120, y + h - 70, 96, 50);
      c.fillStyle = COL.ink;
      for (let k = 0; k < 16; k++) c.fillRect(x + w - 114 + k * 5.5, y + h - 64, hash(k) > 0.5 ? 3 : 1.5, 34);
      const g = K.gomen(34);
      const spots: [number, number, number][] = [
        [x + w - 100, y + 470, 70],
        [x + w - 84, y + 350, 92],
        [x + w - 70, y + 220, 120],
      ];
      ['ご', 'め', 'ん'].forEach((ch, i) => {
        const dt = f.t - g[i];
        if (dt < 0) return;
        const sc = popIn(dt / 0.14);
        const [px, py, sz] = spots[i];
        c.save();
        c.translate(px, py);
        c.rotate([0.08, -0.06, 0.1][i]);
        c.scale(sc, sc);
        stickerText(c, ch, -sz / 2, sz * 0.35, sz, F.pop, i === 2 ? COL.white : COL.ink, i === 2 ? COL.hot : COL.white);
        c.restore();
      });
      c.restore();
    });
    heart(c, 1060, 160 + 8 * Math.sin(f.t * 3), 36, COL.white, 0.2, COL.ink, 4);
    sparkle(c, 220, 520, 22, COL.white);
  };

  /** 반짝 쓸기 — 대각선 띠가 화면을 닦고 지나감 */
  const shine: SceneFn = (c, f) => {
    paper(c, COL.soft, { key: 'shine', color: COL.white, k: (x, y) => 0.2 + 0.3 * Math.sin((x + y) / 60) });
    corner(c, F, COL.ink, '06 — CHORUS 2', 'SHINE');
    drawAya(c, K, 640, 700, 600, { ...HEART_CHEST, face: 0.25 }, f.t);
    const u = easeInOutQuad(f.age / 0.8);
    const bx = lerp(-400, W + 400, u);
    c.save();
    const g = c.createLinearGradient(bx - 200, 0, bx + 200, 0);
    g.addColorStop(0, 'rgba(255,255,255,0)');
    g.addColorStop(0.5, 'rgba(255,255,255,0.75)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = g;
    c.beginPath();
    c.moveTo(bx - 120, 0);
    c.lineTo(bx + 200, 0);
    c.lineTo(bx + 20, H);
    c.lineTo(bx - 300, H);
    c.fill();
    c.restore();
    for (let i = 0; i < 9; i++) {
      const px = 380 + hash(i * 3) * 520;
      const py = 120 + hash(i * 5) * 440;
      const passed = clamp((bx - px) / 200);
      sparkle(c, px, py, 20 * passed * (0.7 + 0.3 * Math.sin(f.t * 7 + i)), i % 2 ? COL.white : COL.hot);
    }
  };

  /** 거울 앞 아야(아직 그림만) */
  const mirrorTease: SceneFn = (c, f) => {
    paper(c, COL.paper, { key: 'mtease', color: COL.soft, k: (x) => 0.1 + 0.5 * clamp((x - 600) / 680) });
    corner(c, F, COL.ink, '06 — CHORUS 2', 'MIRROR');
    const mx = 860;
    const my = 330;
    c.fillStyle = COL.ink;
    c.fillRect(mx - 8, my + 260, 16, 110);
    c.fillRect(mx - 90, H - 30, 180, 14);
    c.fillStyle = COL.pink;
    c.beginPath();
    c.ellipse(mx, my, 200, 270, 0, 0, TAU);
    c.fill();
    c.save();
    c.beginPath();
    c.ellipse(mx, my, 172, 240, 0, 0, TAU);
    c.clip();
    c.fillStyle = '#eef3ff';
    c.fillRect(mx - 200, my - 280, 400, 560);
    const pose = { ...STAND, face: 0.6, la: [-0.4, 1.9] as [number, number], ra: [0.4, -1.9] as [number, number], head: 0.1 };
    drawAya(c, K, mx + 40, my + 330, 560, pose, f.t, { flip: true, alpha: 0.85 });
    c.fillStyle = 'rgba(255,255,255,0.35)';
    c.beginPath();
    c.moveTo(mx - 120, my - 200);
    c.lineTo(mx - 60, my - 220);
    c.lineTo(mx - 160, my + 60);
    c.lineTo(mx - 200, my + 40);
    c.fill();
    c.restore();
    drawAya(c, K, 420, 700, 600, pose, f.t);
    heart(c, mx + 150, my - 230, 30, COL.white, 0.3, COL.ink, 3);
  };

  /** 분신 셋(정면·비스듬·옆) — Chu!에 손 키스 → 3D 하트 셋 */
  function clonesDraw(c: Ctx, f: SceneFrame, close: boolean) {
    const chu = K.chunk(36, 0);
    const arms = armsFrom(CHORUS_ARMS, f.t, chu - BEAT);
    const xs: [number, number][] = [
      [270, 0],
      [640, 0.25],
      [1010, 1],
    ];
    const h = close ? 560 : 470;
    const ground = close ? 760 : 690;
    for (const [x, face] of xs) {
      c.fillStyle = COL.pink;
      c.globalAlpha = 0.35;
      c.beginPath();
      c.ellipse(x, ground, 130, 20, 0, 0, TAU);
      c.fill();
      c.globalAlpha = 1;
      drawAya(c, K, x, ground, h, { ...arms, face }, f.t);
    }
    const hd = f.t - chu;
    if (hd >= 0 && hd < 2.2) {
      xs.forEach(([x, face], i) => {
        const from = jointAt(K, x, ground, h, { ...CHORUS_ARMS[1], face }, chu, 'rhand');
        const u = easeOut(hd / 0.9);
        heart3(c, 'toon', lerp(from[0], x + 60, u), lerp(from[1], 110, u), 110 * popIn(hd / 0.25) * (1 - easeIn((hd - 1.8) / 0.4)), [COL.hot, COL.pink, COL.white][i], { rotY: f.t * 2 + i, rotZ: 0.15 });
      });
    }
  }

  const clones: SceneFn = (c, f) => {
    paper(c, COL.soft, { key: 'clones', color: COL.white, step: 18, k: (_x, y) => 0.2 + 0.3 * (y / H) });
    corner(c, F, COL.ink, '06 — CHORUS 2', '×3');
    clonesDraw(c, f, false);
  };

  /** 가까이 — 셋이 「ご」「め」「ん」을 하나씩 외침(말풍선이 위로) */
  const cloneKiss: SceneFn = (c, f) => {
    paper(c, COL.soft, { key: 'cloneKiss', color: COL.pink, step: 14, k: (x) => 0.08 + 0.3 * (0.5 + 0.5 * Math.sin(x / 50)) });
    corner(c, F, COL.ink, '06 — CHORUS 2', 'ご・め・ん');
    // 뒤에서 하트 셋이 박마다
    const nb = Math.floor((f.t - K.phase()) / BEAT);
    for (let i = 0; i < 3; i++) {
      const on = ((nb % 3) + 3) % 3 === i;
      heart(c, 270 + i * 370, 200, 70 * (on ? 1 + 0.15 * kick((f.t - K.phase()) % BEAT, 0.12) : 0.8), on ? COL.white : 'rgba(255,255,255,0.5)');
    }
    clonesDraw(c, f, true);
    const g = K.gomen(36);
    ['ご', 'め', 'ん'].forEach((ch, i) => {
      const dt = f.t - g[i];
      if (dt < 0) return;
      const s = popIn(dt / 0.14);
      const x = 270 + i * 370 + 90;
      const y = 250 - i * 70;
      c.save();
      c.translate(x, y);
      c.scale(s, s);
      turnBubble(c, 0, 0, 130 + i * 20, 100 + i * 16, Math.PI * 0.7, 1, '', F.pop);
      stickerText(c, ch, -[30, 36, 44][i], [22, 26, 32][i], [64, 76, 92][i], F.pop, i === 2 ? COL.ink : COL.white, i === 2 ? COL.white : COL.ink, 0.12);
      c.restore();
    });
  };

  /** 회색 말풍선이 하트에 닿는 대로 분홍으로 + 「ごめん」 도장 */
  const captive: SceneFn = (c, f) => {
    paper(c, COL.paper);
    corner(c, F, COL.ink, '06 — CHORUS 2', '虜');
    for (let i = 0; i < 12; i++) {
      const x = 130 + (i % 4) * 300 + (Math.floor(i / 4) % 2) * 120;
      const y = 120 + Math.floor(i / 4) * 160 + 6 * Math.sin(f.t * 3 + i);
      const hitT = f.span.start + 0.2 + (x / W) * 1.6;
      const k = clamp((f.t - hitT) / 0.15);
      const s = 1 + 0.2 * kick(f.t - hitT, 0.12);
      c.save();
      c.translate(x, y);
      c.scale(s, s);
      turnBubble(c, 0, 0, 140, 64, Math.PI * 0.65, k, k > 0.5 ? '♡' : '…', F.pop);
      c.restore();
    }
    // 하트 떼가 왼쪽에서 오른쪽으로 쓸고 지나감
    const hx = lerp(-100, W + 200, (f.age - 0.2) / 1.6);
    for (let i = 0; i < 5; i++) heart(c, hx - i * 60, 140 + i * 110 + 20 * Math.sin(f.t * 5 + i), 26, i % 2 ? COL.hot : COL.pink, 0.2);
    drawAya(c, K, 1120, 700, 300, HEART_UP, f.t, { flip: true });
    stampHit(c, F, f.t - K.chunk(37, 1), 640, 300, 110, -0.08, 'ごめん', COL.hot, COL.paper, 91);
  };

  /** 분홍이 된 말풍선들이 부들부들 — 「ムカついちゃうでしょ？」 */
  const zamaa2: SceneFn = (c, f) => {
    paper(c, COL.pink, { key: 'zamaa2', color: COL.hot, step: 14, k: (_x, y) => 0.15 + 0.3 * (y / H) });
    corner(c, F, COL.ink, '06 — CHORUS 2', 'ムカッ');
    for (let i = 0; i < 10; i++) {
      const x = 120 + (i % 5) * 260;
      const y = 150 + Math.floor(i / 5) * 230;
      turnBubble(c, x + 4 * Math.sin(f.t * 55 + i * 3), y + 3 * Math.cos(f.t * 43 + i), 150, 70, Math.PI * 0.6, 1, '…！', F.pop);
      for (let k = 0; k < 2; k++) {
        const u = (f.age * 1.4 + k / 2 + i * 0.17) % 1;
        c.fillStyle = COL.white;
        c.globalAlpha = 0.8 * (1 - u);
        c.beginPath();
        c.arc(x - 10 + k * 20, y - 50 - u * 70, 10 + u * 14, 0, TAU);
        c.fill();
        c.globalAlpha = 1;
      }
    }
    drawAya(c, K, 640, 700, 300, { ...STAND, la: [-0.7, 0.55], ra: [0.7, -0.55], head: -0.25 }, f.t);
  };

  /** 반주 멈춤 — 「ざまあｗ」, 풀이 화면 반까지 */
  const stop3: SceneFn = (c, f) => {
    c.fillStyle = COL.ink;
    c.fillRect(0, 0, W, H);
    corner(c, F, COL.gray, '06 — CHORUS 2 END', '…', 0.5);
    const z = K.chunk(38, 1);
    const dt = f.t - z;
    grassField(c, F, 0.08 + 0.42 * easeOut((dt - 0.3) / 1.2), f.t, [COL.pink, COL.hot, COL.soft]);
    if (dt >= 0) {
      const s = popIn(dt / 0.18);
      c.save();
      c.translate(140, 260);
      c.scale(s, s);
      misText(c, 'ざまあｗ', 0, 0, 200, F.pop, COL.paper, COL.pink, 8);
      c.restore();
    }
    sparkle(c, 1100, 140, 10 + 5 * Math.sin(f.age * 2.4), COL.pink);
  };

  return { dialogs, videoWindow, crt, flipPhone, standOut, turnHeads, stamp3, magazine, shine, mirrorTease, clones, cloneKiss, captive, zamaa2, stop3 };
}

function easeInOutQuad(x: number) {
  const k = clamp(x);
  return k < 0.5 ? 2 * k * k : 1 - (-2 * k + 2) ** 2 / 2;
}
