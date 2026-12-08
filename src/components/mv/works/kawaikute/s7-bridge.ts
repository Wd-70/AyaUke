// 브릿지 — 줄 공책·연필(색 빼기): 낙서 → 「変わり者」 지우기 → 「バカ」 지우개 → 곧은 선 → 쪼그라드는 낙서 괴물 → 구긴 말풍선 →
// 손잡은 둘 → 하트 하나만 분홍(색이 처음 돌아옴) → 테이프 뜯기 → 찢어지며 「“それが私”」 거울(원본) (스토리보드 82~94)
import { TAU, clamp, hash, lerp, setFont } from '../../engine';
import { P, PENCIL, SASSY, STAND, drawAya, jointAt } from './aya';
import {
  BEAT,
  COL,
  type Ctx,
  H,
  type Kit,
  type SceneFn,
  type SceneFrame,
  W,
  easeIn,
  easeOut,
  heart,
  heart3,
  heartPath,
  kick,
  notebook,
  paper,
  popIn,
  sparkle,
  zoomAt,
} from './kit';

const PEN = COL.pencil;

/** 연필 선 — path를 p(0~1)만큼만 그린다(점선 길이로). len은 대략의 길이 */
function pencil(c: Ctx, p: number, len: number, path: (c: Ctx) => void, width = 4, color: string = PEN) {
  if (p <= 0) return;
  c.save();
  c.lineCap = 'round';
  c.lineJoin = 'round';
  c.strokeStyle = color;
  c.setLineDash([Math.max(0.01, len * clamp(p)), len * 2 + 10]);
  c.lineWidth = width;
  c.beginPath();
  path(c);
  c.stroke();
  // 연필 결 — 살짝 비켜 옅게 한 번 더
  c.globalAlpha = 0.35;
  c.translate(1.5, 1);
  c.lineWidth = width * 0.6;
  c.beginPath();
  path(c);
  c.stroke();
  c.restore();
}

/** 손글씨 글자를 왼쪽에서부터 써 나간다 */
function writeText(c: Ctx, text: string, x: number, y: number, size: number, font: string, p: number, color: string = PEN) {
  setFont(c, size, font);
  const w = c.measureText(text).width;
  c.save();
  c.beginPath();
  c.rect(x - 10, y - size * 1.2, (w + 20) * clamp(p), size * 1.6);
  c.clip();
  c.fillStyle = color;
  c.fillText(text, x, y);
  c.restore();
  return w;
}

export function scenesBridge(K: Kit): Record<string, SceneFn> {
  const F = K.fonts;

  function base(c: Ctx, right: string) {
    notebook(c);
    setFont(c, 15, F.dot);
    c.fillStyle = '#8d8a86';
    c.globalAlpha = 0.8;
    c.textAlign = 'right';
    c.fillText(right, W - 28, 34);
    c.textAlign = 'left';
    c.fillText('07 — BRIDGE', 140, 34);
    c.globalAlpha = 1;
  }

  /** 줄 공책 — 연필 낙서(리본·통굽·양산) */
  const hobby: SceneFn = (c, f) => {
    base(c, '趣味');
    const a = f.age;
    // 리본
    pencil(c, a / 0.45, 900, (g) => {
      g.save();
      g.translate(340, 300);
      g.moveTo(0, 0);
      g.bezierCurveTo(-50, -90, -140, -60, -130, 0);
      g.bezierCurveTo(-140, 60, -50, 90, 0, 0);
      g.bezierCurveTo(50, -90, 140, -60, 130, 0);
      g.bezierCurveTo(140, 60, 50, 90, 0, 0);
      g.moveTo(-10, 10);
      g.lineTo(-60, 130);
      g.moveTo(10, 10);
      g.lineTo(60, 130);
      g.restore();
    });
    // 통굽
    pencil(c, (a - 0.4) / 0.45, 800, (g) => {
      g.moveTo(580, 180);
      g.lineTo(580, 330);
      g.lineTo(700, 330);
      g.lineTo(720, 380);
      g.lineTo(560, 380);
      g.lineTo(560, 330);
      g.moveTo(580, 180);
      g.lineTo(640, 180);
      g.lineTo(640, 300);
      g.lineTo(700, 330);
    });
    // 양산
    pencil(c, (a - 0.8) / 0.5, 1100, (g) => {
      g.moveTo(900, 420);
      g.lineTo(900, 180);
      g.moveTo(760, 220);
      g.quadraticCurveTo(900, 80, 1040, 220);
      for (let i = 0; i < 4; i++) g.quadraticCurveTo(1040 - i * 70 - 35, 250, 1040 - (i + 1) * 70, 220);
      g.moveTo(900, 420);
      g.arc(885, 420, 15, 0, Math.PI);
    });
    // 작은 하트 낙서가 떨림
    pencil(c, 1, 200, (g) => heartPath(g, 1120 + 10 * Math.sin(f.t * 2), 480 - 30 * Math.abs(Math.sin(f.t * 4.2)), 22), 3);
  };

  /** 「変わり者と」 쓰고 「変わり者」를 두 줄로 지움 */
  const kawarimono: SceneFn = (c, f) => {
    base(c, '変わり者');
    const text = K.lines()[39]?.ja[0]?.text.trim() ?? '';
    const word = '変わり者';
    const x = 200;
    const y = 360;
    writeText(c, text, x, y, 150, F.hand, f.age / 0.5);
    setFont(c, 150, F.hand);
    const ww = c.measureText(word).width;
    for (let i = 0; i < 2; i++) {
      const p = (f.age - 0.6 - i * BEAT) / 0.18;
      pencil(c, p, ww + 40, (g) => {
        g.moveTo(x - 20, y - 70 + i * 40);
        g.lineTo(x + ww + 20, y - 80 + i * 44);
      }, 9);
    }
    drawAya(c, K, 1100, 690, 300, SASSY, f.t, { pal: PENCIL });
  };

  /** 「バカにされても」 — 「バカ」를 지우개로 박박 */
  const baka: SceneFn = (c, f) => {
    base(c, 'ゴシゴシ');
    const text = K.lines()[40]?.ja[0]?.text.trim() ?? '';
    const x = 170;
    const y = 360;
    setFont(c, 140, F.hand);
    const bw = c.measureText('バカ').width;
    const rubs = Math.max(0, (f.age - 0.45) / BEAT);
    const fade = clamp(rubs / 3.2);
    // 앞부분 「バカ」는 지워지고, 나머지는 그대로
    c.save();
    c.beginPath();
    c.rect(x - 20, 100, bw + 20, 400);
    c.clip();
    c.globalAlpha = 1 - 0.9 * fade;
    writeText(c, text, x, y, 140, F.hand, f.age / 0.4);
    c.restore();
    c.save();
    c.beginPath();
    c.rect(x + bw, 100, W, 400);
    c.clip();
    writeText(c, text, x, y, 140, F.hand, f.age / 0.4);
    c.restore();
    // 지우개 — 박마다 한 번 왔다 갔다
    if (f.age > 0.45) {
      const ex = x + bw / 2 + Math.sin(rubs * Math.PI) * bw * 0.45;
      const ey = y - 50 + Math.cos(rubs * Math.PI * 2) * 12;
      c.save();
      c.translate(ex, ey);
      c.rotate(-0.25);
      c.fillStyle = '#f7f6f3';
      c.strokeStyle = PEN;
      c.lineWidth = 4;
      c.beginPath();
      c.roundRect(-70, -36, 140, 72, 10);
      c.fill();
      c.stroke();
      c.fillStyle = '#d6d2cc';
      c.fillRect(-70, -36, 50, 72);
      c.strokeRect(-70, -36, 50, 72);
      c.restore();
      // 지우개 가루 — 쌓여 감
      c.fillStyle = '#b4b0aa';
      const n = Math.floor(rubs * 10);
      for (let i = 0; i < n; i++) {
        const px = x + hash(i * 7) * bw;
        const py = y + 30 + hash(i * 3) * 40;
        c.save();
        c.translate(px, py);
        c.rotate(hash(i) * 3);
        c.fillRect(-5, -2, 10, 4);
        c.restore();
      }
    }
  };

  /** 공책 장 넘기기 — 오른쪽 끝에서 접히며 왼쪽으로 */
  function pageTurn(c: Ctx, f: SceneFrame, label: string) {
    base(c, label);
    const u = easeInOutCubic(f.age / 0.7);
    if (u < 1) {
      const fx = lerp(W, 110, u);
      const back = (W - fx) * 0.5;
      // 넘어가는 장(앞면은 줄 공책, 접힌 뒷면은 회색)
      c.fillStyle = COL.note;
      c.fillRect(110, 0, fx - 110, H);
      c.strokeStyle = COL.noteLine;
      c.lineWidth = 1.5;
      c.beginPath();
      for (let y = 64; y < H; y += 44) {
        c.moveTo(110, y);
        c.lineTo(fx, y);
      }
      c.stroke();
      c.fillStyle = '#d9d6d0';
      c.beginPath();
      c.moveTo(fx, 0);
      c.lineTo(fx + back, 30);
      c.lineTo(fx + back, H - 30);
      c.lineTo(fx, H);
      c.fill();
      c.strokeStyle = PEN;
      c.lineWidth = 2;
      c.stroke();
    }
    // 새 장 — 구석에 작은 별 낙서(천천히 돎) + 통통 뛰는 하트 낙서
    pencil(c, (f.age - 0.5) / 0.3, 220, (g) => heartPath(g, 300 + 60 * f.age, 560 - 50 * Math.abs(Math.sin(f.age * 6)), 22), 3);
    pencil(c, (f.age - 0.75) / 0.4, 300, (g) => {
      for (let i = 0; i <= 10; i++) {
        const a = -Math.PI / 2 + (i * Math.PI) / 5 + f.age * 1.2;
        const r = i % 2 ? 18 : 40;
        g.lineTo(1100 + Math.cos(a) * r, 150 + Math.sin(a) * r);
      }
    }, 3);
  }
  const page1: SceneFn = (c, f) => pageTurn(c, f, 'p.2');
  const page2: SceneFn = (c, f) => pageTurn(c, f, 'p.3');

  /** 자로 곧은 선 — 옆모습 아야가 꼿꼿이 */
  const straight: SceneFn = (c, f) => {
    base(c, '曲げたくない');
    const p = easeOut(f.age / 0.9);
    // 자
    c.save();
    c.translate(lerp(160, 180, p), 520);
    c.fillStyle = 'rgba(220,226,236,0.7)';
    c.strokeStyle = PEN;
    c.lineWidth = 3;
    c.beginPath();
    c.rect(0, 0, 900, 70);
    c.fill();
    c.stroke();
    for (let i = 0; i <= 45; i++) {
      c.beginPath();
      c.moveTo(i * 20, 0);
      c.lineTo(i * 20, i % 5 ? 14 : 28);
      c.stroke();
    }
    c.restore();
    pencil(c, p, 880, (g) => {
      g.moveTo(190, 512);
      g.lineTo(1070, 512);
    }, 6);
    // 연필 끝
    const px = lerp(190, 1070, p);
    c.save();
    c.translate(px, 512);
    c.rotate(-0.6);
    c.fillStyle = '#e8e4dc';
    c.strokeStyle = PEN;
    c.lineWidth = 3;
    c.fillRect(0, -10, 150, 20);
    c.strokeRect(0, -10, 150, 20);
    c.fillStyle = PEN;
    c.beginPath();
    c.moveTo(0, -10);
    c.lineTo(-26, 0);
    c.lineTo(0, 10);
    c.fill();
    c.restore();
    drawAya(c, K, 620, 500, 420, { ...STAND, face: 1, lean: -0.03, head: -0.12 }, f.t, { pal: PENCIL, groove: 0.2 });
  };

  /** 커다란 회색 낙서 괴물이 작은 아야 앞에서 쪼그라듦 */
  const monster: SceneFn = (c, f) => {
    base(c, '怖くもない');
    const nb = f.age / BEAT;
    const sc = lerp(1, 0.28, clamp((Math.floor(nb) + easeOut((nb % 1) / 0.2)) / 3.5));
    const jit = 6 * kick((nb % 1) * BEAT, 0.08);
    const mx = 760;
    const my = 620;
    c.save();
    c.translate(mx + Math.sin(f.t * 40) * jit, my);
    c.scale(sc, sc);
    for (let r = 0; r < 3; r++) {
      c.strokeStyle = PEN;
      c.lineWidth = 6 / Math.max(0.4, sc);
      c.globalAlpha = 0.85 - r * 0.2;
      c.beginPath();
      for (let i = 0; i <= 64; i++) {
        const a = (i / 64) * TAU;
        const rr = 260 + 30 * Math.sin(a * 7 + r * 2 + f.t * 3) + 20 * hash(i + r * 70);
        c.lineTo(Math.cos(a) * rr * 1.1, -300 + Math.sin(a) * rr);
      }
      c.closePath();
      c.stroke();
    }
    c.globalAlpha = 1;
    // 눈 둘 + 뾰족한 입
    c.fillStyle = PEN;
    c.beginPath();
    c.arc(-90, -380, 26, 0, TAU);
    c.arc(90, -380, 26, 0, TAU);
    c.fill();
    c.strokeStyle = PEN;
    c.lineWidth = 8;
    c.beginPath();
    for (let i = 0; i <= 8; i++) c.lineTo(-140 + i * 35, -250 + (i % 2 ? 30 : 0));
    c.stroke();
    c.restore();
    drawAya(c, K, 330, 640, 300, { ...SASSY, face: 0.4 }, f.t, { pal: PENCIL });
  };

  /** 회색 말풍선을 구겨 종이 공으로 → 휴지통 */
  const crumple: SceneFn = (c, f) => {
    base(c, 'ポイッ');
    const a = f.age;
    const crush = easeIn(a / 0.35);
    const fly = clamp((a - 0.45) / 0.6);
    const sx = 360;
    const sy = 300;
    const ex = 1010;
    const ey = 470;
    const x = lerp(sx, ex, fly);
    const y = lerp(sy, ey, fly) - Math.sin(fly * Math.PI) * 220;
    // 휴지통
    c.strokeStyle = PEN;
    c.lineWidth = 5;
    c.fillStyle = '#e2dfd9';
    c.beginPath();
    c.moveTo(930, 460);
    c.lineTo(1090, 460);
    c.lineTo(1070, 640);
    c.lineTo(950, 640);
    c.closePath();
    c.fill();
    c.stroke();
    for (let i = 0; i < 4; i++) {
      c.beginPath();
      c.moveTo(965 + i * 30, 480);
      c.lineTo(970 + i * 27, 620);
      c.stroke();
    }
    if (fly < 1) {
      c.save();
      c.translate(x, y);
      c.rotate(fly * 8);
      const w = lerp(300, 90, crush);
      const h = lerp(110, 90, crush);
      c.fillStyle = COL.grayPale;
      c.strokeStyle = PEN;
      c.lineWidth = 4;
      c.beginPath();
      if (crush < 1) c.roundRect(-w / 2, -h / 2, w, h, h / 2);
      else {
        for (let i = 0; i <= 14; i++) {
          const ang = (i / 14) * TAU;
          const r = 45 + 8 * hash(i * 3);
          c.lineTo(Math.cos(ang) * r, Math.sin(ang) * r);
        }
        c.closePath();
      }
      c.fill();
      c.stroke();
      if (crush < 0.5) {
        setFont(c, 40, F.hand);
        c.fillStyle = PEN;
        c.textAlign = 'center';
        c.fillText('…', 0, 10);
        c.textAlign = 'left';
      } else {
        c.beginPath();
        c.moveTo(-20, -18);
        c.lineTo(8, 4);
        c.lineTo(-6, 26);
        c.moveTo(18, -24);
        c.lineTo(4, -2);
        c.stroke();
      }
      c.restore();
    } else {
      setFont(c, 70, F.hand);
      c.fillStyle = PEN;
      c.fillText('ポイッ', 880, 360 - 20 * easeOut((a - 1.05) / 0.3));
    }
    drawAya(c, K, 230, 660, 380, { ...P({ ra: [2.2, 1.4], la: [-0.4, -0.2] }), face: 0.5, head: -0.1 }, f.t, { pal: PENCIL, groove: 0.4 });
  };

  /** 그린 아야 둘이 손을 잡음 — 둘 다 연필 선 */
  function pair(c: Ctx, f: SceneFrame) {
    const poseL = { ...STAND, face: 0.35, ra: [0.75, 0.25] as [number, number], la: [-0.3, -0.15] as [number, number], head: 0.05 };
    drawAya(c, K, 520, 650, 470, poseL, f.t, { pal: PENCIL, groove: 0.4 });
    drawAya(c, K, 760, 650, 470, poseL, f.t + 0.05, { pal: PENCIL, groove: 0.4, flip: true });
    const h1 = jointAt(K, 520, 650, 470, poseL, f.t, 'rhand', { groove: 0.4 });
    const h2 = jointAt(K, 760, 650, 470, poseL, f.t + 0.05, 'rhand', { groove: 0.4, flip: true });
    return [(h1[0] + h2[0]) / 2, (h1[1] + h2[1]) / 2] as const;
  }

  const ally: SceneFn = (c, f) => {
    base(c, '味方');
    const [hx, hy] = pair(c, f);
    c.fillStyle = '#f3f1ed';
    c.strokeStyle = PEN;
    c.lineWidth = 3;
    c.beginPath();
    c.arc(hx, hy, 14, 0, TAU);
    c.fill();
    c.stroke();
    // 연필 하트 낙서 — 박마다 하나씩
    for (let i = 0; i < 6; i++) {
      const p = (f.age - 0.3 - i * BEAT) / 0.3;
      pencil(c, p, 220, (g) => heartPath(g, 300 + i * 140 + 20 * Math.sin(i * 2), 180 + 40 * Math.sin(i * 1.7), 24), 3);
    }
  };

  /** 두 손에 든 하트 하나만 분홍 — 색이 처음 돌아옴 */
  const firstPink: SceneFn = (c, f) => {
    base(c, '大切に');
    const [hx, hy] = pair(c, f);
    const s = popIn(f.age / 0.6);
    heart3(c, 'toon', hx, hy - 90 + 8 * Math.sin(f.t * 2), 170 * s, COL.pink, { rotY: 0.4 * Math.sin(f.t * 1.3), rotZ: 0.05 }, PEN);
    for (let i = 0; i < 4; i++) {
      const a = f.t * 0.8 + (i / 4) * TAU;
      sparkle(c, hx + Math.cos(a) * 140, hy - 90 + Math.sin(a) * 90, 12 * s, '#b4b0aa');
    }
  };

  /** 공책을 묶은 테이프가 박마다 하나씩 뜯김 */
  const tape: SceneFn = (c, f) => {
    base(c, '我慢しない');
    drawAya(c, K, 640, 650, 470, { ...HEART_SMALL }, f.t, { pal: PENCIL });
    heart(c, 640, 250 + 6 * Math.sin(f.t * 3), 18, COL.pink);
    const strips: [number, number, number][] = [
      [150, 110, -0.6],
      [W - 150, 110, 0.6],
      [150, H - 110, 0.6],
      [W - 150, H - 110, -0.6],
      [640, 70, 0.05],
      [640, H - 60, -0.05],
    ];
    strips.forEach(([x, y, r], i) => {
      const dt = f.age - 0.2 - i * BEAT;
      const u = clamp(dt / 0.45);
      if (u >= 1) return;
      c.save();
      c.translate(x + (x < 640 ? -1 : 1) * u * 300, y - u * 260 + u * u * 120);
      c.rotate(r + (dt > 0 ? (x < 640 ? -1 : 1) * u * 2 : 0));
      c.fillStyle = 'rgba(214,206,190,0.85)';
      c.beginPath();
      c.moveTo(-140, -32);
      for (let k = 0; k <= 6; k++) c.lineTo(-140 + k * 47, -32 + (k % 2 ? -5 : 0));
      c.lineTo(140, 32);
      for (let k = 6; k >= 0; k--) c.lineTo(-140 + k * 47, 32 + (k % 2 ? 5 : 0));
      c.closePath();
      c.fill();
      c.restore();
    });
  };
  const HEART_SMALL = P({ la: [-0.35, 2.45], ra: [0.35, -2.45], head: 0.12 });

  /** (에너지 최고) 공책 장이 찢어지며 「“それが私”」 거울 — 거울 속은 원본 아야, 분홍·검정이 돌아옴 */
  const mirror: SceneFn = (c, f) => {
    const a = f.age;
    const pink = easeOut(a / 1.6);
    zoomAt(c, 1 + 0.06 * easeOut(a / 6), 760, 330, () => {
      paper(c, COL.soft, { key: 'mirror', color: COL.pink, step: 14, k: (x, y) => 0.06 + 0.4 * clamp(1 - Math.hypot(x - 860, y - 330) / 700) });
      // 색이 돌아오는 동안 공책 회색이 걷힘
      if (pink < 1) {
        c.globalAlpha = 1 - pink;
        notebook(c);
        c.globalAlpha = 1;
      }
      const mx = 860;
      const my = 330;
      c.fillStyle = COL.ink;
      c.beginPath();
      c.ellipse(mx + 10, my + 12, 236, 296, 0, 0, TAU);
      c.fill();
      c.fillStyle = COL.pink;
      c.beginPath();
      c.ellipse(mx, my, 236, 296, 0, 0, TAU);
      c.fill();
      c.save();
      c.beginPath();
      c.ellipse(mx, my, 204, 262, 0, 0, TAU);
      c.clip();
      K.footage(c, f.video, mx - 204, my - 262, 408, 524, 1.2);
      c.fillStyle = 'rgba(255,255,255,0.18)';
      c.beginPath();
      c.moveTo(mx - 150, my - 220);
      c.lineTo(mx - 90, my - 240);
      c.lineTo(mx - 190, my + 40);
      c.lineTo(mx - 220, my + 20);
      c.fill();
      c.restore();
      drawAya(c, K, 420, 700, 560, P({ face: 1, head: -0.08, la: [0.25, 0.5], ra: [0.6, 1.9] }), f.t, { groove: 0.3 });
      // 마디마다 거울 둘레에 하트가 하나씩
      const bars = Math.floor(a / 1.5);
      for (let i = 0; i <= Math.min(bars, 4); i++) {
        const dt = a - i * 1.5;
        const ang = -Math.PI / 2 + 0.7 + i * 1.25;
        heart(c, mx + Math.cos(ang) * 270, my + Math.sin(ang) * 320, 34 * popIn(dt / 0.25), i % 2 ? COL.white : COL.hot, ang * 0.2, COL.ink, 4);
      }
      // 손글씨 큰 글자(가사)
      const text = K.lines()[47]?.ja[0]?.text ?? '“それが私”';
      const wp = clamp((a - 0.3) / 0.8);
      c.save();
      c.translate(90, 600);
      c.rotate(-0.04);
      writeText(c, text, 0, 0, 92, F.hand, wp, COL.ink);
      c.restore();
    });
    // 찢어지는 장 — 처음 0.4초, 들쭉날쭉한 찢긴 선이 왼쪽에서 오른쪽으로 지나가며 공책이 걷힘
    const tear = easeIn(a / 0.4);
    if (tear < 1) {
      const tx = lerp(-60, W + 60, tear);
      c.save();
      c.beginPath();
      c.moveTo(tx, 0);
      for (let y = 0; y <= H; y += 30) c.lineTo(tx + 18 * (hash(y) - 0.5) + (y / H) * 60, y);
      c.lineTo(W, H);
      c.lineTo(W, 0);
      c.closePath();
      c.clip();
      notebook(c);
      c.restore();
    }
    sparkle(c, 1130, 120, 18 * (0.7 + 0.3 * Math.sin(f.t * 4)), COL.white);
  };

  return { hobby, kawarimono, baka, page1, straight, monster, crumple, page2, ally, firstPink, tape, mirror };
}

function easeInOutCubic(x: number) {
  const k = clamp(x);
  return k < 0.5 ? 4 * k * k * k : 1 - (-2 * k + 2) ** 3 / 2;
}
