// 후렴1 — 사진 부스(원본)·타이핑→큰 글자·「ごめん」 도장·춤·게이지·만화 칸·가챠·능력치, 멈춤 「ざまあｗ」 → 풀 (스토리보드 27~42)
import { TAU, clamp, hash, lerp, setFont } from '../../engine';
import { CHEEK, CHORUS_ARMS, POKE, P, STRETCH, armsFrom, drawAya, jointAt } from './aya';
import {
  BEAT,
  COL,
  type Ctx,
  H,
  type Kit,
  type SceneFn,
  type SceneFrame,
  W,
  bow,
  bubble,
  corner,
  drawGlyph,
  easeIn,
  easeOut,
  heart,
  heart3,
  kick,
  misText,
  paper,
  popIn,
  sparkle,
  stamp,
  stampHit,
  star,
  stickerText,
  win,
} from './kit';
import { boothFrame } from './s2-verse1b';

/** 「ｗ」 풀 — cover 0~1(화면 높이 중 덮인 몫). colors는 줄마다 번갈아 */
export function grassField(c: Ctx, F: Kit['fonts'], cover: number, t: number, colors: string[], seed = 0) {
  const rowH = 30;
  const rows = Math.ceil(H / rowH) + 2;
  const want = cover * rows;
  for (let r = rows - 1; r >= 0; r--) {
    const rowK = clamp(want - r + 1);
    if (rowK <= 0) continue;
    const col = colors[(r + seed) % colors.length];
    for (let i = 0; i < 27; i++) {
      const k = clamp(rowK * 1.6 - hash(i * 3 + r * 7 + seed) * 0.6);
      if (k <= 0) continue;
      const size = (54 + (r % 3) * 10) * k;
      const x = i * 50 + (r % 2) * 25 - 14 + hash(i + r * 31 + seed) * 14 + Math.sin(t * 2 + r * 0.7 + i) * 2;
      const y = H + 8 - r * rowH + (1 - k) * 20;
      drawGlyph(c, 'ｗ', F.pop, col, x, y, size);
    }
  }
}

/** 가챠 기계 + 캡슐 「ご・め・ん」 — 후렴1(17줄)·후렴3(55줄)이 같이 쓴다 */
export function gachaScene(c: Ctx, K: Kit, f: SceneFrame, chuT: number, dropT: number, line: number, dark: boolean) {
  const F = K.fonts;
  if (dark) {
    c.fillStyle = COL.ink;
    c.fillRect(0, 0, W, H);
    c.fillStyle = '#2c2730';
    c.beginPath();
    c.ellipse(420, 640, 340, 60, 0, 0, TAU);
    c.fill();
  } else paper(c, COL.soft, { key: 'gacha', color: COL.white, k: (x) => 0.15 + 0.5 * clamp(x / W) });
  corner(c, F, dark ? COL.gray : COL.ink, '03 — CHORUS', 'GACHA');
  const mx = 400;
  // 몸통
  c.fillStyle = COL.pink;
  c.strokeStyle = COL.ink;
  c.lineWidth = 6;
  c.beginPath();
  c.roundRect(mx - 170, 360, 340, 250, 26);
  c.fill();
  c.stroke();
  // 돔 + 캡슐
  c.fillStyle = 'rgba(255,255,255,0.9)';
  c.beginPath();
  c.arc(mx, 250, 190, 0, TAU);
  c.fill();
  c.save();
  c.beginPath();
  c.arc(mx, 250, 184, 0, TAU);
  c.clip();
  const shake = kick(f.t - chuT, 0.2);
  for (let i = 0; i < 16; i++) {
    const a = hash(i * 9) * TAU;
    const r = 40 + hash(i * 5 + 1) * 120;
    const x = mx + Math.cos(a) * r + Math.sin(f.t * 20 + i) * 6 * shake;
    const y = 300 + Math.sin(a) * r * 0.55 + 40 - (i % 3) * 30;
    capsule(c, x, y, 34, [COL.pink, COL.lav, COL.yellow, COL.soft][i % 4], 0, a);
  }
  c.restore();
  c.strokeStyle = COL.ink;
  c.lineWidth = 6;
  c.beginPath();
  c.arc(mx, 250, 190, 0, TAU);
  c.stroke();
  // 손잡이 — Chu!에 한 바퀴
  const turn = easeOut((f.t - chuT) / 0.45) * TAU;
  c.save();
  c.translate(mx - 60, 460);
  c.fillStyle = COL.white;
  c.beginPath();
  c.arc(0, 0, 46, 0, TAU);
  c.fill();
  c.stroke();
  c.rotate(turn);
  c.fillStyle = COL.ink;
  c.fillRect(-40, -10, 80, 20);
  c.restore();
  // 나오는 구멍
  c.fillStyle = COL.ink;
  c.beginPath();
  c.roundRect(mx + 40, 500, 100, 70, 14);
  c.fill();
  setFont(c, 22, F.dot);
  c.fillStyle = COL.ink;
  c.fillText('1回 ♡', mx - 140, 400);
  // 떨어진 캡슐
  const dd = f.t - dropT;
  if (dd >= 0) {
    const y = lerp(520, 600, bounceY(dd / 0.45));
    capsule(c, mx + 90, y, 40, COL.hot, 0, 0);
  }
  // 「ご・め・ん」 캡슐 셋 — 한 박에 하나씩 굴러 나와 열림, 셋째가 UR
  const g = K.gomen(line);
  const chars = ['ご', 'め', 'ん'];
  for (let i = 0; i < 3; i++) {
    const dt = f.t - g[i];
    if (dt < 0) continue;
    const x = 720 + i * 170;
    const y = 470 - i * 90;
    const s = popIn(dt / 0.16);
    const open = easeOut((dt - 0.05) / 0.2);
    c.save();
    c.translate(x, y);
    c.scale(s, s);
    if (i === 2) {
      heart3(c, 'gloss', 0, -40, 170 * open, COL.hot, { rotY: f.t * 2.2, rotZ: -0.1, iridescence: 0.8 });
      for (let k = 0; k < 5; k++) {
        const a = (k / 5) * TAU + f.t * 1.5;
        sparkle(c, Math.cos(a) * 130, -40 + Math.sin(a) * 100, 14 * open, k % 2 ? COL.yellow : COL.white);
      }
      stickerText(c, 'UR', -34, -110, 44, F.pop, COL.yellow, COL.ink, 0.25);
    }
    capsule(c, 0, 60, 60, [COL.lav, COL.yellow, COL.hot][i], open, 0);
    stickerText(c, chars[i], -[40, 48, 62][i] / 1.6, 40 + [40, 48, 62][i] * 0.3, [64, 80, 104][i], F.pop, i === 2 ? COL.hot : COL.ink, COL.white);
    c.restore();
  }
}

/** 캡슐 — open 0~1이면 윗뚜껑이 젖혀진다 */
function capsule(c: Ctx, x: number, y: number, r: number, top: string, open: number, rot: number) {
  c.save();
  c.translate(x, y);
  c.rotate(rot);
  c.strokeStyle = COL.ink;
  c.lineWidth = Math.max(2, r * 0.08);
  c.fillStyle = COL.white;
  c.beginPath();
  c.arc(0, 0, r, 0, Math.PI);
  c.closePath();
  c.fill();
  c.stroke();
  c.save();
  c.translate(-r, 0);
  c.rotate(-open * 1.9);
  c.translate(r, 0);
  c.fillStyle = top;
  c.beginPath();
  c.arc(0, 0, r, Math.PI, TAU);
  c.closePath();
  c.fill();
  c.stroke();
  c.restore();
  c.restore();
}

function bounceY(x: number) {
  const k = clamp(x);
  return 1 - Math.abs(Math.cos(k * Math.PI * 1.5)) * (1 - k);
}

  /** 만화 네 칸 — 스킨케어·공부·스트레칭·앞머리, 박마다 한 칸 */
export function effortPanels(c: Ctx, K: Kit, f: SceneFrame, step: number, gomenT: number) {
  const F = K.fonts;
    paper(c, COL.paper);
    corner(c, F, COL.ink, '03 — CHORUS', '努力');
    const cells: [number, number, number, string][] = [
      [70, 60, -0.02, 'スキンケア'],
      [660, 50, 0.018, 'べんきょう'],
      [80, 350, 0.02, 'ストレッチ'],
      [650, 345, -0.018, 'まえがみ'],
    ];
    cells.forEach(([x, y, rot, label], i) => {
      const dt = f.age - i * step;
      const w = 540;
      const h = 270;
      c.save();
      c.translate(x + w / 2, y + h / 2);
      c.rotate(rot);
      c.fillStyle = COL.ink;
      c.fillRect(-w / 2 + 8, -h / 2 + 8, w, h);
      c.fillStyle = dt >= 0 ? [COL.soft, COL.cream, COL.cream, COL.soft][i] : COL.paper;
      c.fillRect(-w / 2, -h / 2, w, h);
      if (dt >= 0) {
        c.save();
        c.beginPath();
        c.rect(-w / 2, -h / 2, w, h);
        c.clip();
        const s = popIn(dt / 0.2);
        const lt = f.t;
        if (i === 0) {
          drawAya(c, K, -60, 620, 760, { ...P({ la: [-0.4, 2.3], ra: [0.5, -2.5] }), head: 0.1 }, lt, { groove: 0.3 });
          c.fillStyle = COL.white;
          c.strokeStyle = COL.ink;
          c.lineWidth = 4;
          c.beginPath();
          c.roundRect(130, -60, 60 * s, 110 * s, 12);
          c.fill();
          c.stroke();
          for (let k = 0; k < 3; k++) sparkle(c, 70 + k * 60, -80 + 20 * Math.sin(lt * 4 + k), 14 * s, COL.pink);
        } else if (i === 1) {
          c.fillStyle = COL.white;
          c.strokeStyle = COL.ink;
          c.lineWidth = 5;
          for (const sd of [-1, 1]) {
            c.beginPath();
            c.moveTo(0, -60);
            c.quadraticCurveTo(sd * 90, -80, sd * 170, -60);
            c.lineTo(sd * 170, 70);
            c.quadraticCurveTo(sd * 90, 50, 0, 70);
            c.closePath();
            c.fill();
            c.stroke();
          }
          c.strokeStyle = COL.gray;
          c.lineWidth = 3;
          for (let k = 0; k < 4; k++) {
            c.beginPath();
            c.moveTo(-150, -30 + k * 24);
            c.lineTo(-30 - (k === 3 ? 60 * (1 - s) : 0), -30 + k * 24);
            c.stroke();
          }
          c.save();
          c.translate(60 + 40 * Math.sin(lt * 8), -10 + 10 * Math.cos(lt * 8));
          c.rotate(0.7);
          c.fillStyle = COL.yellow;
          c.fillRect(-8, -70, 16, 90);
          c.fillStyle = COL.ink;
          c.beginPath();
          c.moveTo(-8, 20);
          c.lineTo(8, 20);
          c.lineTo(0, 36);
          c.fill();
          c.restore();
        } else if (i === 2) {
          drawAya(c, K, -20, 120, 230, STRETCH, lt);
          drawAya(c, K, 130, 120, 230, { ...STRETCH, lean: 0.25, la: [-2.4, -2.2], ra: [2.9, 2.6] }, lt, { flip: true });
        } else {
          drawAya(c, K, -100, 1100, 1100, { ...P({}), head: -0.05 }, lt, { groove: 0.3 });
          const sweep = (lt * 1.6) % 1;
          c.save();
          c.translate(-200 + sweep * 300, -40);
          c.rotate(-0.3);
          c.fillStyle = COL.ink;
          c.fillRect(0, 0, 120, 16);
          for (let k = 0; k < 10; k++) c.fillRect(4 + k * 11.5, 16, 5, 24);
          c.restore();
          sparkle(c, -170 + sweep * 300, -70, 16, COL.pink);
        }
        c.restore();
        setFont(c, 26, F.hand);
        c.fillStyle = COL.ink;
        c.fillText(label, -w / 2 + 16, h / 2 - 16);
      }
      c.strokeStyle = COL.ink;
      c.lineWidth = 6;
      c.strokeRect(-w / 2, -h / 2, w, h);
      c.restore();
    });
    stampHit(c, F, f.t - gomenT, W / 2, H / 2 - 10, 80, -0.1, 'ごめん', COL.hot, COL.paper, 41);
  }

  /** 여자력 육각형 그래프가 틀 밖으로 넘침 */
export function hexChart(c: Ctx, K: Kit, f: SceneFrame, cx: number, cy: number, R: number, t0: number) {
  const F = K.fonts;
    const labels = ['かわいさ', 'あざとさ', '努力', '女子力', '尊さ', '自分磨き'];
    const target = [0.95, 0.9, 0.85, 1.75, 0.92, 0.88];
    c.strokeStyle = COL.gray;
    c.lineWidth = 2;
    for (const r of [0.33, 0.66, 1]) {
      c.beginPath();
      for (let i = 0; i < 6; i++) {
        const a = -Math.PI / 2 + (i / 6) * TAU;
        c.lineTo(cx + Math.cos(a) * R * r, cy + Math.sin(a) * R * r);
      }
      c.closePath();
      c.stroke();
    }
    c.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = -Math.PI / 2 + (i / 6) * TAU;
      const dt = f.t - t0 - i * (BEAT / 2);
      const v = target[i] * (i === 3 ? easeOut(dt / 0.6) * (1 + 0.04 * Math.sin(f.t * 14)) : popIn(dt / 0.3));
      c.lineTo(cx + Math.cos(a) * R * v, cy + Math.sin(a) * R * v);
    }
    c.closePath();
    c.fillStyle = 'rgba(255,111,165,0.7)';
    c.fill();
    c.strokeStyle = COL.ink;
    c.lineWidth = 5;
    c.lineJoin = 'round';
    c.stroke();
    setFont(c, 24, F.dot);
    c.textAlign = 'center';
    labels.forEach((l, i) => {
      const a = -Math.PI / 2 + (i / 6) * TAU;
      c.fillStyle = i === 3 ? COL.hot : COL.ink;
      c.fillText(l, cx + Math.cos(a) * (R + 46), cy + Math.sin(a) * (R + 40) + 8);
    });
    c.textAlign = 'left';
  }

  /** 「ごめん」 도장 쾅 — n번째(1~), 앞의 도장은 그대로 남는다 */
export function stampsScene(c: Ctx, K: Kit, f: SceneFrame, n: number, at: number) {
  const F = K.fonts;
    paper(c, COL.pink, { key: `stamps${n}`, color: COL.hot, step: 14, k: (x, y) => 0.1 + 0.35 * (((x + y) / 140) % 2 < 1 ? 1 : 0.3) });
    corner(c, F, COL.ink, '03 — CHORUS', `ごめん × ${n}`);
    const spots: [number, number, number, number][] = [
      [470, 300, -0.12, 120],
      [820, 400, 0.14, 120],
      [600, 520, -0.05, 100],
    ];
    for (let i = 0; i < n; i++) {
      const [x, y, r, s] = spots[i];
      if (i < n - 1) stamp(c, F, x, y, s, r, 'ごめん', COL.ink, COL.pink, i * 11 + 5);
      else {
        const dt = f.t - at;
        c.save();
        const sh = kick(dt, 0.1) * 8;
        c.translate(Math.sin(f.t * 80) * sh, 0);
        stampHit(c, F, dt, x, y, s, r, 'ごめん', COL.ink, COL.pink, i * 11 + 5);
        c.restore();
        // 잉크 튐
        if (dt > 0) {
          for (let k = 0; k < 7; k++) {
            const a = hash(k * 7 + n) * TAU;
            const d = 190 + 60 * hash(k * 3 + n) + 40 * easeOut(dt / 0.3);
            c.fillStyle = COL.ink;
            c.globalAlpha = 1 - clamp((dt - 0.4) / 0.6);
            c.beginPath();
            c.arc(x + Math.cos(a) * d * 1.3, y + Math.sin(a) * d * 0.6, 4 + 6 * hash(k), 0, TAU);
            c.fill();
            c.globalAlpha = 1;
          }
        }
      }
    }
    heart(c, 1120, 170 + 10 * Math.sin(f.t * 3), 34, COL.white, 0.2, COL.ink, 4);
    heart(c, 170, 560 + 10 * Math.sin(f.t * 3 + 1), 26, COL.white, -0.2, COL.ink, 4);
  }

export function scenesChorus1(K: Kit): Record<string, SceneFn> {
  const F = K.fonts;

  /** 찰칵 → 사진 부스 + 원본, 스티커 낙서가 박마다 + 「ご・め・ん」 스티커 계단 */
  const booth: SceneFn = (c, f) => {
    const [fx, fy, fw, fh] = boothFrame(c, K, f.video, f.t);
    corner(c, F, COL.ink, '03 — CHORUS', 'PHOTO 1/4');
    // 찰칵 — 틀 안만 하얗게(화면 전체 섬광 아님)
    const flash = 1 - clamp(f.age / 0.3);
    if (flash > 0) {
      c.fillStyle = COL.white;
      c.globalAlpha = 0.5 + 0.5 * flash;
      c.fillRect(fx, fy, fw, fh);
      c.globalAlpha = 1;
    }
    // 낙서 스티커 — 박마다 하나
    const stickers: ((s: number) => void)[] = [
      (s) => heart(c, fx + 60, fy + 70, 42 * s, COL.pink, -0.3, COL.white, 6),
      (s) => sparkle(c, fx + fw - 70, fy + 70, 34 * s, COL.white),
      (s) => {
        c.save();
        c.translate(fx + 110, fy + fh - 50);
        c.rotate(-0.12);
        c.scale(s, s);
        stickerText(c, 'かわいい', -90, 0, 50, F.hand, COL.hot, COL.white);
        c.restore();
      },
      (s) => star(c, fx + 40, fy + fh / 2, 30 * s, COL.yellow, 0.2),
      (s) => bow(c, fx + fw - 60, fy + fh - 80, 40 * s, COL.ink, 0.2),
      (s) => heart(c, fx + fw / 2 + 200, fy + 40, 26 * s, COL.white, 0.25),
    ];
    stickers.forEach((draw, i) => {
      const dt = f.age - 0.15 - i * BEAT;
      if (dt < 0) return;
      draw(popIn(dt / 0.16));
    });
    // 「ご・め・ん」 — 틀 오른쪽 바깥으로 계단처럼 올라가는 스티커 글자, ん에 하트 스티커
    const g = K.gomen(11);
    const pos: [number, number, number][] = [
      [fx + fw + 60, 540, 66],
      [fx + fw + 105, 410, 88],
      [fx + fw + 130, 250, 116],
    ];
    ['ご', 'め', 'ん'].forEach((ch, i) => {
      const dt = f.t - g[i];
      if (dt < 0) return;
      const [x, y, s] = pos[i];
      const sc = popIn(dt / 0.14);
      c.save();
      c.translate(x, y);
      c.rotate([-0.12, 0.08, -0.06][i]);
      c.scale(sc, sc);
      if (i === 2) heart(c, 0, -s * 0.3, s * 0.75, COL.pink, 0.15, COL.white, 8);
      stickerText(c, ch, -s / 2, s * 0.05, s, F.pop, i === 2 ? COL.white : COL.ink, i === 2 ? COL.ink : COL.white);
      c.restore();
    });
  };

  /** 입력창 타이핑 → 화면을 뚫는 큰 글자 */
  const bornTyping: SceneFn = (c, f) => {
    c.fillStyle = COL.ink;
    c.fillRect(0, 0, W, H);
    corner(c, F, COL.gray, '03 — CHORUS', 'INPUT', 0.6);
    const text = K.lines()[11]?.ja[0]?.text.trim() ?? '';
    const t0 = K.chunk(12, 0);
    const n = clamp(Math.floor((f.t - t0) / 0.06) + 1, 0, text.length);
    const typed = text.slice(0, n);
    const big = easeIn((f.age - 0.9) / 0.35);
    // 입력창
    c.save();
    c.globalAlpha = 1 - big;
    c.fillStyle = COL.white;
    c.beginPath();
    c.roundRect(240, 290, 800, 90, 45);
    c.fill();
    c.restore();
    const size = lerp(44, 230, big);
    setFont(c, size, F.pop);
    const tw = c.measureText(typed).width;
    const x = lerp(290, W / 2 - tw / 2 - 60 * clamp(f.age - 1.25), big);
    const y = lerp(350, 430, big);
    if (big < 0.05) {
      c.fillStyle = COL.ink;
      c.fillText(typed, x, y);
      if (Math.floor(f.t * 3) % 2 === 0) c.fillRect(x + tw + 6, 312, 4, 48);
    } else {
      c.save();
      c.translate(0, 0);
      misText(c, typed, x, y, size, F.pop, COL.pink, COL.white, 4 + 6 * big);
      c.restore();
    }
    if (big > 0) {
      for (let i = 0; i < 8; i++) sparkle(c, 100 + hash(i * 3) * 1080, 120 + hash(i * 5) * 480, 14 * big * (0.6 + 0.4 * Math.sin(f.t * 6 + i)), i % 2 ? COL.white : COL.pink);
    }
  };

  const stamp1: SceneFn = (c, f) => stampsScene(c, K, f, 1, K.chunk(12, 1));
  const stamp2: SceneFn = (c, f) => stampsScene(c, K, f, 2, K.chunk(14, 1));

  /** 후렴 춤(비스듬) — 손 키스에서 3D 하트가 날아가고, 「あざとさ」 게이지가 ご・め・ん 한 칸씩 */
  const azatoi: SceneFn = (c, f) => {
    paper(c, COL.soft, { key: 'azatoi', color: COL.pink, step: 14, k: (x, y) => 0.06 + 0.45 * clamp((640 - x) / 640) * (1 - y / H) });
    corner(c, F, COL.ink, '03 — CHORUS', 'あざとさ');
    const chu = K.chunk(13, 0);
    const x = 400;
    const pose = { ...armsFrom(CHORUS_ARMS, f.t, chu - BEAT), face: 0.25 };
    c.fillStyle = COL.pink;
    c.globalAlpha = 0.4;
    c.beginPath();
    c.ellipse(x, 700, 160, 24, 0, 0, TAU);
    c.fill();
    c.globalAlpha = 1;
    drawAya(c, K, x, 700, 620, pose, f.t);
    // 하트 — Chu!에 손끝에서 날아감
    const hd = f.t - chu;
    if (hd >= 0) {
      const from = jointAt(K, x, 700, 620, { ...CHORUS_ARMS[1], face: 0.25 }, chu, 'rhand');
      const u = easeOut(hd / 0.8);
      heart3(c, 'toon', lerp(from[0], 930, u), lerp(from[1], 190, u) - Math.sin(u * Math.PI) * 80 + 8 * Math.sin(f.t * 2.4), 200 * popIn(hd / 0.3), COL.hot, {
        rotY: -TAU * (1 - u) + 0.4 * Math.sin(f.t * 1.7),
        rotZ: 0.12,
      });
    }
    // 게이지
    const g = K.gomen(13);
    const gx = 700;
    const gy = 470;
    const gw = 480;
    setFont(c, 30, F.dot);
    c.fillStyle = COL.ink;
    c.fillText('あざとさ', gx, gy - 20);
    c.fillStyle = COL.ink;
    c.beginPath();
    c.roundRect(gx + 6, gy + 6, gw, 70, 16);
    c.fill();
    c.fillStyle = COL.white;
    c.beginPath();
    c.roundRect(gx, gy, gw, 70, 16);
    c.fill();
    c.strokeStyle = COL.ink;
    c.lineWidth = 5;
    c.stroke();
    let lv = 0.1 + 0.03 * Math.sin(f.t * 9);
    for (let i = 0; i < 3; i++) if (f.t >= g[i]) lv = (i + 1) / 3;
    const segW = (gw - 20) / 3;
    for (let i = 0; i < 3; i++) {
      const fill = clamp(lv * 3 - i);
      if (fill <= 0) continue;
      const dt = f.t - g[i];
      c.fillStyle = i === 2 ? COL.hot : COL.pink;
      c.fillRect(gx + 10 + i * segW, gy + 10, (segW - 6) * (dt >= 0 ? easeOut(dt / 0.1) : fill), 50);
      if (dt >= 0) {
        const s = popIn(dt / 0.14);
        c.save();
        c.translate(gx + 10 + i * segW + segW / 2, gy - 60 - i * 40);
        c.scale(s, s);
        stickerText(c, ['ご', 'め', 'ん'][i], -[30, 38, 52][i] / 2, 0, [56, 72, 96][i], F.pop, i === 2 ? COL.hot : COL.ink, COL.white);
        c.restore();
      }
    }
    const md = f.t - g[2];
    if (md >= 0) {
      const s = popIn((md - 0.08) / 0.18);
      c.save();
      c.translate(gx + gw - 30, gy + 110);
      c.rotate(-0.08);
      c.scale(s, s);
      stickerText(c, 'MAX!!', -70, 20, 56, F.pop, COL.hot, COL.ink, 0.18);
      c.restore();
    }
  };

  /** 「既読」이 박마다 늘어남 */
  const kidoku: SceneFn = (c, f) => {
    paper(c, COL.paper, { key: 'kidoku', color: COL.soft, k: (x) => 0.1 + 0.6 * clamp((x - 900) / 380) });
    corner(c, F, COL.ink, '03 — CHORUS', 'CHAT');
    const [ix, iy, iw] = win(c, F, 250, 80, 700, 470, 'トーク', { bar: COL.soft });
    // 아야의 분홍 말풍선
    c.fillStyle = COL.pink;
    c.beginPath();
    c.roundRect(ix + iw - 330, iy + 40, 300, 84, 30);
    c.fill();
    setFont(c, 38, F.pop);
    c.fillStyle = COL.white;
    c.fillText('Chu ♡', ix + iw - 270, iy + 96);
    const nb = Math.floor(f.age / BEAT);
    const counts = [1, 3, 12, 48, 120, 999];
    const n = counts[Math.min(counts.length - 1, nb)];
    const dt = f.age - nb * BEAT;
    setFont(c, 24 + 6 * kick(dt, 0.1), F.dot);
    c.fillStyle = COL.ink;
    c.textAlign = 'right';
    c.fillText(`既読 ${n >= 999 ? '999+' : n}`, ix + iw - 344, iy + 118);
    c.textAlign = 'left';
    // 왼쪽 — 입력 중 표시(점 셋이 통통)가 박마다 하나씩 늘어남
    for (let i = 0; i <= Math.min(3, nb); i++) {
      // 창 안에 들어가게(사용자 지적 54초 — 넷째 줄이 창 밖으로 나갔다)
      const y = iy + 150 + i * 64;
      c.fillStyle = COL.grayPale;
      c.beginPath();
      c.roundRect(ix + 30, y, 130, 56, 28);
      c.fill();
      for (let k = 0; k < 3; k++) {
        c.fillStyle = COL.gray;
        c.beginPath();
        c.arc(ix + 65 + k * 30, y + 28 - 6 * Math.max(0, Math.sin(f.t * 9 - k * 0.8 - i)), 7, 0, TAU);
        c.fill();
      }
    }
    drawAya(c, K, 1110, 700, 420, CHEEK, f.t, { flip: true });
  };

  /** 화면을 꽉 채워 잘리는 「可愛くて」 + 「ご」「め」「ん」 도장이 대각선으로 */
  const bigKawaii: SceneFn = (c, f) => {
    paper(c, COL.pink, { key: 'bigK', color: COL.ink, step: 14, k: (x, y) => 0.06 + 0.3 * (y / H) * (1 - x / W) });
    const text = (K.lines()[14]?.ja[1]?.text ?? '可愛くてごめん').replace('ごめん', '');
    c.save();
    c.translate(-30 - 90 * f.k, 300);
    c.rotate(-0.04);
    misText(c, text, 0, 0, 300, F.pop, COL.ink, COL.white, 10);
    c.restore();
    drawAya(c, K, 1080, 710, 500, { ...armsFrom(CHORUS_ARMS, f.t, K.chunk(15, 0) - BEAT), face: 0.25 }, f.t, { flip: true });
    const g = K.gomen(15);
    const spots: [number, number, number, number][] = [
      [260, 560, -0.15, 62],
      [520, 470, 0.1, 82],
      [800, 360, -0.08, 110],
    ];
    ['ご', 'め', 'ん'].forEach((ch, i) => {
      const [x, y, r, s] = spots[i];
      stampHit(c, F, f.t - g[i], x, y, s, r, ch, i === 2 ? COL.white : COL.ink, COL.pink, i * 7 + 3);
    });
    corner(c, F, COL.ink, '03 — CHORUS', 'ご・め・ん');
  };

  const effort: SceneFn = (c, f) => effortPanels(c, K, f, BEAT, K.chunk(16, 1));

  const gacha: SceneFn = (c, f) => gachaScene(c, K, f, K.chunk(17, 0), K.chunk(17, 1), 17, false);
  const urCard: SceneFn = (c, f) => gachaScene(c, K, f, K.chunk(17, 0), K.chunk(17, 1), 17, true);

  const hexagon: SceneFn = (c, f) => {
    paper(c, COL.paper, { key: 'hex', color: COL.soft, k: (x, y) => 0.12 + 0.5 * clamp(Math.hypot(x - 640, y - 330) / 700) });
    corner(c, F, COL.ink, '03 — CHORUS', 'STATUS');
    // 그래프 틀(창) — 여자력 꼭짓점이 틀을 뚫고 나간다
    win(c, F, 330, 70, 620, 520, 'ステータス', { bar: COL.soft });
    hexChart(c, K, f, 640, 350, 180, f.span.start + 0.1);
    const over = f.t - f.span.start - 0.1 - 1.5 * BEAT;
    if (over > 0.4) {
      const s = popIn((over - 0.4) / 0.2);
      c.save();
      c.translate(640 + 300, 520);
      c.rotate(-0.1);
      c.scale(s, s);
      stickerText(c, '限界突破!', -110, 0, 52, F.pop, COL.hot, COL.white);
      c.restore();
    }
    drawAya(c, K, 170, 700, 420, POKE, f.t);
  };

  /** 「LEVEL UP!」 + 도장 */
  const levelUp: SceneFn = (c, f) => {
    paper(c, COL.pink, { key: 'lv', color: COL.white, step: 18, k: (_x, y) => 0.1 + 0.3 * (y / H) });
    corner(c, F, COL.ink, '03 — CHORUS', 'Lv.100');
    const word = 'LEVEL UP!';
    setFont(c, 120, F.dot);
    let x = W / 2 - c.measureText(word).width / 2;
    for (let i = 0; i < word.length; i++) {
      const ch = word[i];
      const w = c.measureText(ch).width;
      const dt = f.age - i * 0.04;
      const y = 230 - 40 * Math.max(0, Math.sin(clamp(dt / 0.25) * Math.PI)) - 8 * Math.max(0, Math.sin(f.t * 9 - i * 0.6));
      if (dt >= 0) misText(c, ch, x, y, 120, F.dot, COL.white, COL.ink, 6);
      x += w;
    }
    setFont(c, 34, F.dot);
    c.fillStyle = COL.ink;
    c.textAlign = 'center';
    c.fillText('Lv.99 ▸ Lv.100', W / 2, 300);
    c.textAlign = 'left';
    stampHit(c, F, f.t - K.chunk(18, 1), W / 2, 450, 110, 0.08, 'ごめん', COL.ink, COL.pink, 77);
    for (let i = 0; i < 6; i++) sparkle(c, 200 + i * 180, 560 + 30 * Math.sin(f.t * 4 + i), 16, COL.white);
  };

  /** 회색 말풍선들이 부들부들 김이 남 */
  const steam: SceneFn = (c, f) => {
    paper(c, COL.paper);
    corner(c, F, COL.ink, '03 — CHORUS', 'ムカッ');
    const spots: [number, number, string][] = [
      [200, 200, '…'],
      [430, 140, '…！'],
      [170, 420, '？'],
      [420, 360, '…'],
      [640, 250, '！'],
      [640, 470, '…'],
    ];
    spots.forEach(([x, y, w], i) => {
      const j = 4 * Math.sin(f.t * 60 + i * 3);
      const jy = 3 * Math.cos(f.t * 47 + i);
      bubble(c, F, x + j, y + jy, w, { size: 34, tail: i % 2 ? 1 : -1 });
      // 김 — 위로 올라가며 커지고 옅어짐
      for (let k = 0; k < 3; k++) {
        const u = (f.age * 1.2 + k / 3 + i * 0.13) % 1;
        c.fillStyle = COL.grayPale;
        c.globalAlpha = 1 - u;
        c.beginPath();
        c.arc(x - 20 + k * 20 + Math.sin(u * 6 + k) * 8, y - 40 - u * 90, 10 + u * 16, 0, TAU);
        c.fill();
        c.globalAlpha = 1;
      }
      // 화난 표시(네 갈래 곡선)
      c.strokeStyle = COL.hot;
      c.lineWidth = 4;
      c.lineCap = 'round';
      const ax = x + 50;
      const ay = y - 30;
      const s = 12 * (1 + 0.15 * Math.sin(f.t * 12 + i));
      c.beginPath();
      for (let q = 0; q < 4; q++) {
        const a = (q / 4) * TAU + Math.PI / 4;
        const ox = Math.cos(a) * s;
        const oy = Math.sin(a) * s;
        c.moveTo(ax + ox * 0.4 + oy * 0.6, ay + oy * 0.4 - ox * 0.6);
        c.quadraticCurveTo(ax + ox * 0.3, ay + oy * 0.3, ax + ox * 0.4 - oy * 0.6, ay + oy * 0.4 + ox * 0.6);
      }
      c.stroke();
    });
    drawAya(c, K, 1000, 700, 560, { ...POKE, face: 0.25 }, f.t, { flip: true });
  };

  /** 반주 멈춤 — 검정 바탕 「ざまあ」, 「ｗ」에서 풀 첫 싹 */
  const stop2: SceneFn = (c, f) => {
    c.fillStyle = COL.ink;
    c.fillRect(0, 0, W, H);
    corner(c, F, COL.gray, '03 — CHORUS END', '…', 0.5);
    const z = K.chunk(19, 1);
    const dt = f.t - z;
    if (dt >= 0) {
      const s = popIn(dt / 0.18);
      c.save();
      c.translate(120, 400);
      c.scale(s, s);
      misText(c, 'ざまあ', 0, 0, 220, F.pop, COL.paper, COL.pink, 9);
      c.restore();
      // 「ｗ」 — 큰 글자 하나가 싹처럼 솟음
      const g = easeOut((dt - 0.25) / 0.5);
      if (g > 0) drawGlyph(c, 'ｗ', F.pop, COL.pink, 830, 400, 220 * g);
      grassField(c, F, 0.08 * easeOut((dt - 0.5) / 1.2), f.t, [COL.pink, COL.hot]);
    } else {
      // 반주가 빠진 자리 — 작은 점 셋이 천천히
      for (let k = 0; k < 3; k++) {
        c.fillStyle = COL.gray;
        c.beginPath();
        c.arc(W / 2 - 30 + k * 30, 360, 6 + 2 * Math.sin(f.t * 3 - k), 0, TAU);
        c.fill();
      }
    }
    sparkle(c, 1080, 160, 10 + 5 * Math.sin(f.age * 2.4), COL.pink);
  };

  /** 반주가 돌아오는 박에 풀이 한꺼번에 자라 화면을 덮음 → 도트로 바뀌며 도트 게임으로 */
  const grassCover: SceneFn = (c, f) => {
    paper(c, COL.soft);
    corner(c, F, COL.ink, '03 — CHORUS END', 'ｗｗｗ');
    const cover = lerp(0.08, 1.05, easeOut(f.age / 0.9));
    grassField(c, F, cover, f.t, [COL.hot, COL.pink, COL.white]);
    // 끝 반 마디 — 큰 도트 칸이 차례로 덮여 도트 게임 하늘이 된다
    const pix = clamp((f.age - (f.dur - 0.55)) / 0.5);
    if (pix > 0) {
      const S = 40;
      c.fillStyle = '#ffe3ee';
      for (let y = 0; y < H; y += S) {
        for (let x = 0; x < W; x += S) {
          if (hash(x * 0.37 + y * 1.91) < pix) c.fillRect(x, y, S, S);
        }
      }
    }
  };

  return { booth, bornTyping, stamp1, azatoi, kidoku, stamp2, bigKawaii, effort, gacha, urCard, hexagon, levelUp, steam, stop2, grassCover };
}

