// 손뼉 후렴·끝(컷 36~40) — 크림 종이 + 남색. 반주가 빠지고 손뼉+목소리만 — 다시 조용히, 첫눈(PLAN.md 색 규칙).
// 36 손뼉마다 남색 망점 도장 → 37 창가에 앉아 수화기를 귀에 댄 아야 → 38 손이 수화기를 내려놓고 선이 감긴다
// → 39 원본 ④ 망점 두 색 인쇄의 진짜 아야, 창밖 첫눈 → 40 제목·원곡자·AyaUke MV, 눈이 계속 내린다.
import { TAU, clamp, hash, lerp } from '../../engine';
import { P, type Pose, drawAya, nod, phoneAtEar, washPal } from './aya';
import { drawHand } from './hand';
import { drawCord, heartPts, line, through } from './cord';
import { COL, type Ctx, H, type Kit, type Pt, type SceneFn, W, cached, easeInOut, easeOut, paper, printText, snow, span01, zoomAt } from './kit';
import { type PhoneLook, handset, handsetPoints, phonePoints, rotaryPhone } from './phone';
import { fingers, windowFrame } from './props';

const BG = COL.cream;
const INK = COL.ink;
const LINE: PhoneLook = { mode: 'line', body: BG, ink: INK, light: BG, lw: 3 };
const PRINT: PhoneLook = { mode: 'print', body: '#fbf5ea', ink: INK, light: '#ffffff' };
const AYA_N = washPal(BG, 0, INK);
const cordNavy = { color: '#2c3a5c', shade: '#151c33', shine: '#6a7aa0', width: 3.6, radius: 8, pitch: 11, tilt: 0.45 };

function creamPaper(c: Ctx) {
  paper(c, BG, INK, 0.07);
}

/** 망점 도장 — clip 모양 안을 남색 점으로 채우고 윤곽선. k는 찍힌 뒤 시간(초) */
function dotStamp(c: Ctx, shape: (g: Ctx) => void, x: number, y: number, s: number, rot: number, k: number, key: string) {
  if (k < 0) return;
  const pop = k < 0.12 ? lerp(1.25, 1, easeOut(k / 0.12)) : 1;
  c.save();
  c.translate(x, y);
  c.rotate(rot);
  c.scale(s * pop, s * pop);
  c.beginPath();
  shape(c);
  c.save();
  c.clip();
  c.fillStyle = INK;
  c.beginPath();
  const step = 0.08;
  for (let yy = -1.2; yy <= 1.2; yy += step) {
    const row = Math.round(yy / step);
    for (let xx = -1.2 + (row % 2 ? step / 2 : 0); xx <= 1.2; xx += step) {
      const r = step * 0.32 * (0.75 + 0.25 * hash(row * 31 + Math.round(xx / step) + key.length));
      c.moveTo(xx + r, yy);
      c.arc(xx, yy, r, 0, TAU);
    }
  }
  c.fill();
  c.restore();
  c.beginPath();
  shape(c);
  c.strokeStyle = INK;
  c.lineWidth = 0.035;
  c.lineJoin = 'round';
  c.stroke();
  c.restore();
}

export function scenesClaps(K: Kit): Record<string, SceneFn> {
  const nb = (t: number) => K.beat().pos(t);

  // ── 36 손뼉마다 남색 망점 도장(여백) ─────────────────────────────
  const heartShape = (c0: Ctx) => {
    const h = heartPts(0, 0, 0.9, 60);
    h.forEach(([x, y], i) => (i ? c0.lineTo(x, y) : c0.moveTo(x, y)));
    c0.closePath();
  };
  const starShape = (c0: Ctx) => {
    for (let i = 0; i < 10; i++) {
      const a = -Math.PI / 2 + (i * Math.PI) / 5;
      const r = i % 2 ? 0.45 : 1;
      c0.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    c0.closePath();
  };
  const bellShape = (c0: Ctx) => {
    c0.moveTo(-0.8, 0.6);
    c0.bezierCurveTo(-0.6, 0.4, -0.65, -0.7, 0, -0.75);
    c0.bezierCurveTo(0.65, -0.7, 0.6, 0.4, 0.8, 0.6);
    c0.closePath();
    c0.moveTo(0.18, 0.75);
    c0.arc(0, 0.75, 0.18, 0, TAU);
  };
  const handsetShape = (c0: Ctx) => {
    c0.moveTo(-0.95, 0.3);
    c0.bezierCurveTo(-0.95, -0.05, -0.8, -0.2, -0.6, -0.22);
    c0.bezierCurveTo(-0.3, -0.32, 0.3, -0.32, 0.6, -0.22);
    c0.bezierCurveTo(0.8, -0.2, 0.95, -0.05, 0.95, 0.3);
    c0.lineTo(0.45, 0.3);
    c0.bezierCurveTo(0.45, 0.12, 0.3, 0.05, 0, 0.05);
    c0.bezierCurveTo(-0.3, 0.05, -0.45, 0.12, -0.45, 0.3);
    c0.closePath();
  };
  const SHAPES = [heartShape, starShape, handsetShape, bellShape];
  const STAMP_AT: Pt[] = [[340, 250], [930, 220], [640, 400], [190, 470], [1090, 440], [640, 140], [470, 520], [820, 520]];
  const s36: SceneFn = (c, f) => {
    const t = f.t;
    creamPaper(c);
    const b = nb(t);
    // 여백은 두되 멈춰 있지 않게 — 천천히 다가간다
    c.save();
    const zz = 1 + 0.014 * f.age;
    c.translate(W / 2, H / 2);
    c.scale(zz, zz);
    c.translate(-W / 2, -H / 2);
    // 이 컷에서 지난 손뼉(2·4박)마다 도장 하나 — 자리는 미리 정한 흩어진 자리
    const first = Math.ceil(nb(f.span.start - 0.05));
    let n = 0;
    for (let k = first; k <= Math.floor(b); k++) {
      const inBar = ((k % 4) + 4) % 4;
      if (inBar !== 1 && inBar !== 3) continue;
      const at = K.beat().timeOf(k);
      // 미리 정한 자리에 고르게(무작위 자리는 구석에 겹쳐 찍혔다) — 자막 자리는 비운다
      const [x, y] = STAMP_AT[n % STAMP_AT.length];
      dotStamp(c, SHAPES[n % SHAPES.length], x, y, 96 + 14 * hash(n * 3), (hash(n * 5) - 0.5) * 0.4, t - at, `s${n}`);
      n++;
    }
    c.restore();
    snow(c, t, { n: 50, color: INK, speed: 18, size: 2.2, alpha: 0.5, seed: 93 });
  };

  // ── 37 창가에 앉아 수화기를 귀에 댄 아야(미디엄) ──────────────────────
  const SIT: Pose = P({ face: 0.35, head: 0.06, la: [-0.35, 0.9], ll: [-0.08, -0.02], rl: [0.1, 0.03], bend: [1.45, 1.45], heel: [-1.45, -1.45] });
  const s37: SceneFn = (c, f) => {
    const t = f.t;
    creamPaper(c);
    zoomAt(c, 1 + 0.015 * f.age, 560, 380, () => {
      // 창(오른쪽) — 밖에 눈
      const WX = 720;
      const WY = 90;
      const WW = 470;
      const WH = 440;
      c.save();
      c.beginPath();
      c.rect(WX, WY, WW, WH);
      c.clip();
      c.fillStyle = '#e9e2d2';
      c.fillRect(WX, WY, WW, WH);
      snow(c, t, { n: 80, color: INK, speed: 26, size: 2.4, alpha: 0.7, seed: 97 });
      c.restore();
      windowFrame(c, WX, WY, WW, WH, INK, 5);
      // 창가 의자(긴 걸상)
      c.save();
      c.strokeStyle = INK;
      c.lineWidth = 3;
      c.fillStyle = '#efe5d0';
      c.beginPath();
      c.roundRect(300, 560, 600, 40, 10);
      c.fill();
      c.stroke();
      c.beginPath();
      c.moveTo(330, 600);
      c.lineTo(330, 720);
      c.moveTo(870, 600);
      c.lineTo(870, 720);
      c.stroke();
      c.restore();
      // 창턱 위 전화기
      const phone: Pt = [1000, 560];
      rotaryPhone(c, phone[0], phone[1], 170, LINE, {});
      const AX = 520;
      const AG = 724;
      const AH = 600;
      const P0 = phoneAtEar(AX, AG, AH, nod(SIT, nb(t), 0.35), 0.15);
      drawAya(c, AX, AG, AH, P0.pose, t, { pal: AYA_N, offset: 3 });
      const hp = handsetPoints(P0.cx, P0.cy, P0.hs, P0.rot, P0.ys);
      const jack: Pt = [phone[0] - 170 * 0.46, phone[1] - 170 * 0.1];
      const L = line(through([hp.plug, [hp.plug[0] + 60, hp.plug[1] + 160], [780, 600], [880, 590], [jack[0] - 20, jack[1] + 10], jack], 12));
      drawCord(c, L, { ...cordNavy, spin: -t * 0.6 });
      handset(c, P0.cx, P0.cy, P0.hs, P0.rot, PRINT, P0.ys);
      fingers(c, P0.grip, P0.rot, P0.hs, AYA_N.skin, INK, 1.6);
    });
  };

  // ── 38 손이 수화기를 내려놓는다 — 선이 감긴다(손 클로즈업) ─────────────────
  const s38: SceneFn = (c, f) => {
    const t = f.t;
    creamPaper(c);
    const PH: Pt = [700, 780];
    const PS = 560;
    const pp = phonePoints(PH[0], PH[1], PS);
    const rest: Pt = [pp.cradle[0], pp.cradle[1] + PS * 0.03];
    const down = easeInOut(span01(t, f.span.start + 0.2, f.span.start + 1.9));
    const release = span01(t, f.span.start + 2.1, f.span.start + 2.5);
    const away = easeInOut(span01(t, f.span.start + 2.5, f.span.start + 3.6));
    const hx = lerp(rest[0] - 120, rest[0], down);
    const hy = lerp(rest[1] - 230, rest[1], down);
    const hrot = lerp(-0.5, 0, down);
    const hs = PS * 0.72;
    zoomAt(c, 1 + 0.035 * f.age, 640 + 30 * away, 360, () => {
      rotaryPhone(c, PH[0], PH[1], PS, LINE, {});
      const hp = handsetPoints(hx, hy, hs, hrot);
      const jack: Pt = [PH[0] + PS * 0.46, PH[1] - PS * 0.1];
      // 선 — 수화기가 내려갈수록 짧아지며 촘촘히 감긴다
      const sagY = lerp(120, 40, down) + 10 * Math.sin(t * 1.7) * down;
      const L = line(through([hp.plug, [hp.plug[0] + 40, hp.plug[1] + sagY], [jack[0] + 30, jack[1] + sagY * 0.5], jack], 14));
      drawCord(c, L, { ...cordNavy, width: 5, radius: 11, pitch: lerp(16, 9, down), spin: -t * 0.6 });
      handset(c, hx, hy, hs, hrot, PRINT);
      // 손 — 왼쪽 위에서 수화기 손잡이를 쥐고 내려와 놓고 물러난다
      const grip = hp.grip;
      const handAt: Pt = [grip[0] - 200 - 260 * away, grip[1] - 40 - 160 * away];
      drawHand(c, handAt[0], handAt[1], 260, 0.12 + 0.1 * away, { curl: lerp(0.75, 0.15, release), ink: INK, lw: 3 });
    });
  };

  // ── 39 원본 ④ — 망점 두 색 인쇄의 진짜 아야, 창밖 첫눈 ──────────────────
  const s39: SceneFn = (c, f) => {
    const t = f.t;
    creamPaper(c);
    const r = 1 + 0.01 * f.age;
    const w = 620 * r;
    const h = 520 * r;
    const x = W / 2 - w / 2;
    const y = 300 - h / 2 + 30;
    c.save();
    c.beginPath();
    c.rect(x, y, w, h);
    c.clip();
    // 두 색 인쇄 — 회색조·대비 → 크림을 곱하고(밝은 곳 크림) → 남색으로 밝히기(어두운 곳 남색)
    c.filter = 'grayscale(1) contrast(1.35) brightness(1.05)';
    K.footage(c, f.video, x, y, w, h, 1.05);
    c.filter = 'none';
    c.globalCompositeOperation = 'multiply';
    c.fillStyle = BG;
    c.fillRect(x, y, w, h);
    c.globalCompositeOperation = 'lighten';
    c.fillStyle = '#2c3a5c';
    c.fillRect(x, y, w, h);
    c.globalCompositeOperation = 'source-over';
    // 망점 결 — 화면 크기 그림을 한 번 그려 둔 것
    c.globalAlpha = 0.22;
    cached(c, 'santa:halftone-fine', (g) => {
      g.fillStyle = INK;
      g.beginPath();
      for (let yy = 0; yy < H; yy += 6) {
        for (let xx = (yy / 6) % 2 ? 3 : 0; xx < W; xx += 6) {
          g.moveTo(xx + 1.1, yy);
          g.arc(xx, yy, 1.1, 0, TAU);
        }
      }
      g.fill();
    });
    c.globalAlpha = 1;
    // 첫눈(창 밖에서 앞으로)
    snow(c, t, { n: 60, color: '#ffffff', speed: 22, size: 3, seed: 99 });
    c.restore();
    // 창틀 — 통유리(가운데 창살이 얼굴을 가르지 않게), 두 겹 테만
    c.save();
    c.strokeStyle = INK;
    c.lineWidth = 6;
    c.strokeRect(x, y, w, h);
    c.lineWidth = 2;
    c.strokeRect(x - 12, y - 12, w + 24, h + 24);
    c.restore();
  };

  // ── 40 끝 — 제목·원곡자·AyaUke MV, 눈이 계속 내린다(계속 물러남) ─────────────
  const s40: SceneFn = (c, f) => {
    const t = f.t;
    creamPaper(c);
    const z = lerp(1.08, 1.0, clamp(f.age / 3)) - 0.01 * f.age;
    zoomAt(c, z, 640, 330, () => {
      const k = easeOut(clamp(f.age / 0.6));
      c.save();
      c.globalAlpha = k;
      printText(c, 'Santa Tell Me', 640, 250, K.fonts.display, 120, COL.cherry, INK, 0.03);
      c.font = `600 30px ${K.fonts.cap}`;
      c.textAlign = 'center';
      c.fillStyle = INK;
      c.fillText('Ariana Grande', 640, 340);
      c.font = `700 24px ${K.fonts.ko}`;
      c.fillText(K.dateLabel ? `아야 AyaUke cover · ${K.dateLabel}` : '아야 AyaUke cover', 640, 386);
      c.font = `22px ${K.fonts.tag ?? K.fonts.display}`;
      c.fillStyle = COL.cherry;
      c.fillText('AyaUke MV', 640, 600);
      c.restore();
      // 작은 전화기 + 선이 그리는 작은 하트
      rotaryPhone(c, 640, 540, 110, LINE, { onHook: true });
      const hpts = heartPts(760, 470, 34, 90);
      const p = clamp((f.age - 0.4) / 1.4);
      const L = line([[690, 522], [720, 512], ...hpts]);
      drawCord(c, L, { ...cordNavy, width: 2.4, radius: 5, pitch: 7 }, 0, p * L.total);
    });
    snow(c, t, { n: 90, color: INK, speed: 26, size: 2.2, alpha: 0.6, seed: 101 });
  };

  return { '36': s36, '37': s37, '38': s38, '39': s39, '40': s40 };
}
