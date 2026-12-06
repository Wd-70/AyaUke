// 후렴 3 (장면 32~39) — 깊은 파랑 + 흰색 + 금색, 가장 진한 채도. 지금까지의 소재가 다 모이고, 끝에서 아야가 바람을 그린다.
import { POSE, type Pose, joints, runPose } from '../odo/pose';
import { TAU, clamp, easeInCubic, easeOutCubic, hash, lerp, setFont, smooth } from '../../engine';
import { pencil } from '../../paint';
import { art } from './art';
import { aya } from './figure';
import { backdrop, plover, windStreaks } from './fx';
import { COL, type Ctx, H, type Kit, type SceneFn, W, cam, span01 } from './kit';

type Pt = [number, number];

const RAISE: Pose = { lean: -0.04, air: 0, la: [-0.35, -0.2], ra: [2.3, 2.55], ll: [-0.1, -0.06], rl: [0.1, 0.06], head: -0.3, fold: 0 };

/** 깊은 파랑 하늘 — 한낮 하늘 그림에 짙은 파랑을 곱해 채도를 올린다 */
function deepSky(c: Ctx, zoom: number, px: number, py: number) {
  backdrop(c, 'skyNoon', COL.deep, zoom, px, py);
  c.save();
  c.globalCompositeOperation = 'multiply';
  c.fillStyle = 'rgba(31,95,174,0.55)';
  c.fillRect(0, 0, W, H);
  c.restore();
}

/** 바람 띠 — 굵기가 변하며 물결치는 리본(금색/흰색). pts를 따라, 앞쪽(head)으로 갈수록 굵다 */
function ribbon(c: Ctx, pts: Pt[], width: number, color: string, alpha = 1) {
  if (pts.length < 2) return;
  const L: Pt[] = [];
  const R: Pt[] = [];
  pts.forEach((p, i) => {
    const q = pts[Math.min(pts.length - 1, i + 1)];
    const o = pts[Math.max(0, i - 1)];
    const dx = q[0] - o[0];
    const dy = q[1] - o[1];
    const n = Math.hypot(dx, dy) || 1;
    const w = width * Math.sin((i / (pts.length - 1)) * Math.PI) ** 0.6;
    L.push([p[0] - (dy / n) * w, p[1] + (dx / n) * w]);
    R.push([p[0] + (dy / n) * w, p[1] - (dx / n) * w]);
  });
  c.save();
  c.globalAlpha *= alpha;
  c.fillStyle = color;
  c.beginPath();
  [...L, ...R.reverse()].forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
  c.closePath();
  c.fill();
  c.restore();
}

export function scenes5(kit: Kit): Record<string, SceneFn> {
  /** 원본 영상을 둥근 틀에 — 흰 테두리 */
  function framed(c: Ctx, video: HTMLVideoElement | null, x: number, y: number, w: number, h: number, r = 26) {
    c.save();
    c.beginPath();
    c.roundRect(x, y, w, h, r);
    c.clip();
    if (!kit.footage(c, video, x, y, w, h)) {
      c.fillStyle = 'rgba(255,255,255,0.12)';
      c.fillRect(x, y, w, h);
    }
    c.restore();
    c.strokeStyle = '#ffffff';
    c.lineWidth = 4;
    c.beginPath();
    c.roundRect(x, y, w, h, r);
    c.stroke();
  }

  return {
    /** 32 「風をあなたが呼んでいる」(후렴 3) — 바람에 젖혀진 등나무 사이로 원본 아야를 크게, 바람 줄기가 둘레를 돈다 */
    youCall(c: Ctx, f) {
      const { t, age, video } = f;
      deepSky(c, 1.15, -0.3, -0.5);
      // 등나무 — 바람에 화면 위쪽으로 밀려 올라가며 흔들린다(간주 2에서 이어짐)
      const img = art('wisteria');
      const push = easeOutCubic(clamp(age / 0.8));
      if (img) {
        c.save();
        c.globalAlpha = 1 - 0.7 * push;
        const s = (W / img.naturalWidth) * 1.1;
        c.translate(W / 2, -push * 470);
        c.rotate(0.04 * Math.sin(t * 2.4));
        c.drawImage(img, (-img.naturalWidth * s) / 2, 0, img.naturalWidth * s, img.naturalHeight * s);
        c.restore();
      }
      // 원본 영상 — 크게
      const fw = 640;
      const fh = 440;
      const fx = (W - fw) / 2;
      const fy = 110;
      framed(c, video, fx, fy, fw, fh);
      // 영상 둘레를 도는 바람 띠 둘(금색·흰색)
      for (const [col, ph, wd] of [[COL.gold, 0, 9], ['#ffffff', Math.PI, 6]] as const) {
        const pts: Pt[] = [];
        for (let i = 0; i <= 40; i++) {
          const a = t * 1.6 + ph + (i / 40) * 2.2;
          pts.push([W / 2 + Math.cos(a) * (fw * 0.62), fy + fh / 2 + Math.sin(a) * (fh * 0.66)]);
        }
        ribbon(c, pts, wd, col, 0.9);
      }
      windStreaks(c, t, { count: 14, dir: 1, speed: 900, color: '#ffffff', alpha: 0.45, y0: 30, y1: 690, seed: 71, len: 320 });
    },

    /** 33 「私の風を呼んでいる」 — 왼쪽 그려진 아야 / 오른쪽 원본 영상, 금색 바람 띠가 왼쪽에서 오른쪽으로 건너간다 */
    myWind(c: Ctx, f) {
      const { t, age, video } = f;
      deepSky(c, 1.2, 0.4, -0.2);
      c.fillStyle = 'rgba(8,28,64,0.25)';
      c.fillRect(W / 2, 0, W / 2, H);
      framed(c, video, W / 2 + 40, 90, W / 2 - 80, 470, 22);
      c.strokeStyle = '#ffffff';
      c.lineWidth = 3;
      c.beginPath();
      c.moveTo(W / 2, 0);
      c.lineTo(W / 2, H);
      c.stroke();
      c.fillStyle = COL.paper;
      c.fillRect(0, 600, W / 2, H - 600);
      aya(c, 300, 604, 470, { ...POSE.stand, head: -0.2, la: [-0.3, -0.2], ra: [0.5, 0.75] }, { t, wind: 0.75 });
      // 바람 띠 — 아야의 머리카락 쪽에서 출발해 경계를 넘어 영상 쪽으로
      const k = easeOutCubic(clamp(age / 2.2));
      const pts: Pt[] = [];
      for (let i = 0; i <= 50; i++) {
        const u = (i / 50) * k;
        pts.push([lerp(380, 1180, u), 300 - Math.sin(u * 9 - t * 3) * 60 * u - 80 * u]);
      }
      ribbon(c, pts, 12, COL.gold, 0.95);
    },

    /** 34 「ふざけた晴れの炎天」 — 새·구름·꽃잎·빛이 한꺼번에 아야 둘레를 휘돈다(지금까지의 소재가 다 모임) */
    whirl(c: Ctx, f) {
      const { t, age } = f;
      cam(c, 1.3, 640, 380, () => {
        deepSky(c, 1.25, 0, -0.6);
      }, age * 0.03);
      const cx = 640;
      const cy = 380;
      // 소용돌이 — 바깥일수록 느리게
      for (let i = 0; i < 46; i++) {
        const rad = 170 + 330 * hash(i * 3);
        const a = hash(i) * TAU + t * (1.6 - rad / 700) * 1.6;
        const x = cx + Math.cos(a) * rad * 1.35;
        const y = cy + Math.sin(a) * rad * 0.7;
        const kind = i % 4;
        if (kind === 0) plover(c, x, y, 34, a + Math.PI / 2, 0.5 * Math.sin(t * 6 + i), '#ffffff');
        else if (kind === 1) {
          c.fillStyle = 'rgba(255,255,255,0.85)';
          c.beginPath();
          c.arc(x, y, 16, 0, TAU);
          c.arc(x + 16, y + 4, 12, 0, TAU);
          c.arc(x - 15, y + 5, 11, 0, TAU);
          c.fill();
        } else if (kind === 2) {
          c.save();
          c.translate(x, y);
          c.rotate(t * 3 + i);
          c.fillStyle = i % 3 ? '#fbfaf6' : '#f6e3e6';
          c.beginPath();
          c.ellipse(0, 0, 8, 4.5, 0, 0, TAU);
          c.fill();
          c.restore();
        } else {
          c.fillStyle = COL.gold;
          c.globalAlpha = 0.85;
          c.beginPath();
          c.arc(x, y, 4, 0, TAU);
          c.fill();
          c.globalAlpha = 1;
        }
      }
      aya(c, cx, 640, 500, { ...POSE.vee, head: -0.35 }, { t, wind: 0.9 * Math.sin(t * 1.6) });
    },

    /** 35 「行こう、私は酔いに酔った振り」 — 「行こう」 한 단어가 화면을 채우고, 그 뒤로 아야가 달려 나간다 */
    ikou(c: Ctx, f) {
      const { t, age } = f;
      deepSky(c, 1.2, 0.2 - age * 0.06, 0);
      windStreaks(c, t, { count: 22, dir: 1, speed: 1000, color: '#ffffff', alpha: 0.5, y0: 30, y1: 690, seed: 83, len: 360 });
      const G = 610;
      c.fillStyle = COL.paper;
      c.fillRect(0, G, W, H - G);
      // 큰 글자 — 왼쪽으로 흘러가며 가장자리에서 잘림
      const k = easeOutCubic(span01(age, 0, 0.35));
      c.save();
      c.globalAlpha = 0.92 * k;
      c.fillStyle = '#ffffff';
      c.textBaseline = 'middle';
      c.textAlign = 'left';
      setFont(c, 430, kit.fonts.display, 400);
      c.fillText('行こう', 120 - age * 70, 320);
      c.restore();
      const ph = t * 2.3 * Math.PI;
      for (const [lag, a] of [[0.12, 0.2], [0.06, 0.35]] as const) {
        aya(c, 560 - lag * 700, G + 4, 360, runPose(ph - lag * 2.3 * Math.PI), { t: t - lag, wind: 0.9, silhouette: COL.gold, alpha: a });
      }
      aya(c, 560, G + 4, 360, runPose(ph), { t, wind: 0.9 });
    },

    /** 36 「私が風を呼んでいる」 — 뒤집히는 순간: 아야가 손을 들자 지그재그 선이 손끝을 따라 그려지고, 굵은 바람 띠가 되어 화면을 감싼다 */
    iCall(c: Ctx, f) {
      const { t, age, dur } = f;
      deepSky(c, 1.18, -0.2, -0.3);
      const G = 640;
      const h = 520;
      const x = 420;
      // 손을 드는 동작(처음 0.6초)
      const raise = easeOutCubic(clamp(age / 0.6));
      const pose: Pose = { ...RAISE, ra: [lerp(0.3, RAISE.ra[0], raise), lerp(0.4, RAISE.ra[1], raise)] };
      // 바람이 이번엔 아야 쪽에서 밖으로 — 머리카락이 손이 가리키는 쪽(오른쪽)으로
      aya(c, x, G, h, pose, { t, wind: 0.85 });
      const j = joints(pose, true);
      const tip: Pt = [x + j.rhand[0] * h, G + j.rhand[1] * h];
      // 손끝에서 시작하는 쪽빛 지그재그 — 점점 굵은 금색 바람 띠로
      const k = easeInCubic(clamp((age - 0.4) / (dur * 0.5)));
      const pts: Pt[] = [];
      for (let i = 0; i <= 60; i++) {
        const u = (i / 60) * k;
        const zig = (i % 2 ? -1 : 1) * 14 * (1 - smooth(clamp(u * 2)));
        pts.push([tip[0] + u * 1100, tip[1] - u * 120 + Math.sin(u * 7 - t * 2) * 140 * u + zig]);
      }
      if (k > 0) {
        pencil(c, pts, 1, { width: 3.5, color: COL.ink, seed: 41 });
        ribbon(c, pts, 6 + 40 * smooth(span01(age, 1.2, dur)), COL.gold, 0.9);
        ribbon(c, pts.map(([px, py]) => [px, py + 30] as Pt), 4 + 20 * smooth(span01(age, 1.6, dur)), '#ffffff', 0.8);
      }
      windStreaks(c, t, { count: 12, dir: 1, speed: 800, color: '#ffffff', alpha: 0.4, y0: 40, y1: 600, seed: 91, len: 280 });
    },

    /** 37 「木々よ叫べと呼んでいる」 — 나무들이 크게 휘고 잎이 터진다. 「叫べ」 큰 글자가 박마다 떨림 */
    sakebe(c: Ctx, f) {
      const { t, age } = f;
      deepSky(c, 1.2, 0.5, -0.4);
      const G = 620;
      c.fillStyle = COL.paper;
      c.fillRect(0, G, W, H - G);
      const beat = kit.beat();
      const hit = beat.pulse(t, 7);
      // 박마다 오는 돌풍 — 박 직후 0.1박 동안 부드럽게 차오르고 천천히 풀린다(값이 튀지 않음).
      // 왼쪽 나무부터 차례로 받아 바람이 화면을 가로질러 지나가는 게 보인다
      const gustAt = (p: number) => {
        const q = p - Math.floor(p);
        return q < 0.12 ? smooth(q / 0.12) : Math.exp(-(q - 0.12) * 4.5);
      };
      for (let i = 0; i < 7; i++) {
        const x = 80 + i * 190;
        const r = 120 + 50 * hash(i);
        const g = gustAt(beat.pos(t) - i * 0.07);
        // 오른쪽(잎이 날아가는 쪽)으로 휨 — 밑동은 땅에 박혀 있고 위로 갈수록 더 휜다
        const bend = 0.3 + 0.07 * Math.sin(t * 2.2 - i * 0.6) + 0.14 * g;
        const h = r * 1.4;
        const top: Pt = [x + bend * h * 0.75, G - h * (1 - 0.12 * bend)];
        c.fillStyle = COL.ink;
        c.strokeStyle = COL.ink;
        c.lineCap = 'round';
        c.lineWidth = 16;
        c.beginPath();
        c.moveTo(x, G + 6);
        c.quadraticCurveTo(x + bend * h * 0.12, G - h * 0.55, top[0], top[1]);
        c.stroke();
        // 수관 — 줄기 끝을 따라가며 바람 쪽으로 눌려 길쭉해진다
        c.save();
        c.translate(top[0], top[1]);
        c.rotate(bend * 0.55);
        c.scale(1 + 0.25 * bend, 1 - 0.12 * bend);
        c.beginPath();
        c.arc(0, -r * 0.3, r * 0.62, 0, TAU);
        c.arc(-r * 0.42, r * 0.05, r * 0.48, 0, TAU);
        c.arc(r * 0.45, 0, r * 0.5, 0, TAU);
        c.fill();
        c.restore();
      }
      // 잎이 터져 날아감
      for (let i = 0; i < 70; i++) {
        const sp = 300 + 300 * hash(i * 3);
        const x = ((hash(i) * W + age * sp) % (W + 40)) - 20;
        const y = 80 + hash(i * 5) * 460 + Math.sin(t * 4 + i) * 24;
        c.save();
        c.translate(x, y);
        c.rotate(t * 6 + i);
        c.fillStyle = i % 4 ? '#ffffff' : COL.gold;
        c.beginPath();
        c.ellipse(0, 0, 7, 3, 0, 0, TAU);
        c.fill();
        c.restore();
      }
      // 「叫べ」 — 박이 떨어질 때 떨림(전체 화면 점멸 없이 글자만)
      const shake = 10 * hit;
      c.save();
      c.fillStyle = '#ffffff';
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.shadowColor = 'rgba(8,28,64,0.45)';
      c.shadowBlur = 24;
      setFont(c, 300, kit.fonts.display, 400);
      c.fillText('叫べ', 640 + (hash(Math.floor(t * 8)) - 0.5) * shake, 300 + (hash(Math.floor(t * 8) + 9) - 0.5) * shake);
      c.restore();
    },

    /** 38 「風下からり炎天」 — 6번의 종이 지도를 하늘 높이에서: 돌아가던 길이 이제 금색 바람 띠로 땅 전체를 가로지른다 */
    mapWind(c: Ctx, f) {
      const { t, age, dur } = f;
      const z = lerp(0.85, 0.62, smooth(clamp(age / dur)));
      cam(c, z, 640, 360, () => {
        c.fillStyle = COL.paper;
        c.fillRect(-800, -600, W + 1600, H + 1200);
        c.strokeStyle = 'rgba(168,145,94,0.2)';
        c.lineWidth = 1.5;
        for (let x = -800; x <= W + 800; x += 48) {
          c.beginPath();
          c.moveTo(x, -600);
          c.lineTo(x, H + 600);
          c.stroke();
        }
        for (let y = -600; y <= H + 600; y += 48) {
          c.beginPath();
          c.moveTo(-800, y);
          c.lineTo(W + 800, y);
          c.stroke();
        }
        c.strokeStyle = COL.skyPale;
        c.lineWidth = 60;
        c.lineCap = 'round';
        c.beginPath();
        c.moveTo(-800, 200);
        c.bezierCurveTo(300, 120, 520, 420, 900, 360);
        c.bezierCurveTo(1300, 300, 1700, 560, 2100, 480);
        c.stroke();
        c.fillStyle = 'rgba(168,145,94,0.24)';
        for (let i = 0; i < 60; i++) {
          c.beginPath();
          c.roundRect(-700 + hash(i * 3) * 2700, -500 + hash(i * 5) * 1700, 50 + hash(i) * 60, 36 + hash(i * 7) * 46, 6);
          c.fill();
        }
        // 6번에서 그린 비틀걸음 길(그대로) — 작게 보인다
        const path: Pt[] = [];
        for (let i = 0; i <= 44; i++) {
          const u = i / 44;
          const a = clamp((u - 0.45) / 0.2) * TAU;
          const loop = Math.sin(clamp((u - 0.45) / 0.2) * Math.PI);
          path.push([lerp(170, 1100, u) + loop * Math.sin(a) * 120, lerp(600, 150, u) + (i % 2 ? -13 : 13) * (1 - 0.6 * loop) - loop * (1 - Math.cos(a)) * 70]);
        }
        pencil(c, path, 1, { width: 4, color: COL.ink, seed: 7 });
        // 금색 바람 띠 — 지도 전체를 가로지르며 그 길을 감싼다
        const k = easeOutCubic(clamp(age / (dur * 0.7)));
        const band: Pt[] = [];
        for (let i = 0; i <= 80; i++) {
          const u = (i / 80) * k;
          band.push([lerp(-700, 2000, u), lerp(900, -400, u) + Math.sin(u * 8 - t * 2) * 120]);
        }
        ribbon(c, band, 70, COL.gold, 0.75);
      });
      // 가장자리 — 깊은 파랑으로 둘러 높은 하늘에서 내려다보는 느낌
      const g = c.createRadialGradient(W / 2, H / 2, 260, W / 2, H / 2, 760);
      g.addColorStop(0, 'rgba(31,95,174,0)');
      g.addColorStop(1, 'rgba(31,95,174,0.7)');
      c.fillStyle = g;
      c.fillRect(0, 0, W, H);
    },

    /** 39 「目眩晴れ 薄い今日の月」 — 바람이 잦아들고 파란 하늘에 작은 낮달, 멀리 걸어가는 작은 아야 */
    farMoon(c: Ctx, f) {
      const { t, age, dur } = f;
      backdrop(c, 'skyNoon', COL.sky, 1.1 + 0.03 * age / dur, -0.8, -0.8);
      const calm = 1 - smooth(clamp(age / dur));
      windStreaks(c, t, { count: Math.round(10 * calm), dir: 1, speed: 400, color: '#ffffff', alpha: 0.35, y0: 60, y1: 520, seed: 97 });
      c.fillStyle = 'rgba(255,255,255,0.8)';
      c.beginPath();
      c.arc(960, 150, 22, 0, TAU);
      c.fill();
      const G = 560;
      c.fillStyle = COL.paper;
      c.beginPath();
      c.moveTo(0, H);
      for (let x = 0; x <= W; x += 20) c.lineTo(x, G + 10 * Math.sin(x * 0.005));
      c.lineTo(W, H);
      c.closePath();
      c.fill();
      // 작은 아야 — 지평선 쪽으로 걸어감(왼쪽으로, 점점 멀리)
      const ph = kit.beat().pos(t) * Math.PI * 0.5;
      const walk = runPose(ph);
      walk.lean = 0.05;
      walk.ll = [walk.ll[0] * 0.45, walk.ll[1] * 0.5];
      walk.rl = [walk.rl[0] * 0.45, walk.rl[1] * 0.5];
      walk.la = [-Math.sin(ph) * 0.4, -Math.sin(ph) * 0.4 + 0.2];
      walk.ra = [Math.sin(ph) * 0.4, Math.sin(ph) * 0.4 + 0.2];
      walk.air = 0;
      const s = lerp(150, 90, smooth(clamp(age / dur)));
      aya(c, 700 - age * 30, G + 6, s, walk, { t, wind: 0.3 * calm, flip: true, outline: 0.009 });
    },
  };
}
