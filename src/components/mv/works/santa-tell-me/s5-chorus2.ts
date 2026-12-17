// 후렴2(컷 24~25) — 민트 바탕 + 체리·남색. 3분할 화면 → 하나로 합쳐 전신 춤(PLAN.md 색 규칙).
// 24 세 칸마다 아야가 수화기를 다른 각도·크기로 들고(반 박씩 늦게 따라 하는 돌림), 마디마다 칸이 한 칸씩 돈다. 체리 전화선이 칸을 잇는다.
// 25 세 칸이 하나로 합쳐지며 아야 전신 춤(후렴 훅 손짓 → 머리 위 원 → 옆 8자) — 수화기를 쥔 손을 따라 전화선이 리본처럼 흐르고,
//    끝에 선이 연기가 되어 오르며 짙은 밤으로.
import { TAU, clamp, hash, lerp } from '../../engine';
import { mixHex } from '../../paint';
import { P, type Pose, drawAya, jointAt, nod, phoneAtEar, washPal } from './aya';
import { type CordStyle, drawCord, line, through } from './cord';
import { DANCE_BASE, HOOK, hookAt, mixDance } from './dance';
import { COL, type Ctx, H, type Kit, type Pt, type SceneFn, W, easeInOut, edgeDots, paper, span01 } from './kit';
import { type PhoneLook, handset, handsetPoints } from './phone';
import { fingers } from './props';

const BG = COL.mint;
const INK = COL.ink;
const RED = COL.cherry;
const PANEL = '#f1f6f2';
const PRINT: PhoneLook = { mode: 'print', body: RED, ink: INK, light: '#f4a9ad' };
const AYA_M = washPal(BG, 0.06, INK);
const cordRed = (o: Partial<CordStyle> = {}): CordStyle => ({ color: RED, shade: COL.cherryDeep, shine: '#f4a9ad', ink: INK, width: 4, radius: 9, pitch: 12, tilt: 0.45, ...o });

function mintPaper(c: Ctx, color: string = BG) {
  paper(c, color, INK, 0.07);
  edgeDots(c, 'm1', COL.mintDeep, 13, 0.45);
}

/** 수화기를 귀에 댄 아야 한 명(그리기 포함) — 수화기 선이 붙는 자리를 돌려준다 */
function phoneAya(c: Ctx, x: number, ground: number, h: number, base: Pose, t: number, flip = false): Pt {
  const P0 = phoneAtEar(x, ground, h, base, 0.15, flip);
  drawAya(c, x, ground, h, P0.pose, t, { pal: AYA_M, offset: 3, flip });
  handset(c, P0.cx, P0.cy, P0.hs, P0.rot, PRINT, P0.ys);
  fingers(c, P0.grip, P0.rot, P0.hs, AYA_M.skin, INK, 1.6);
  return handsetPoints(P0.cx, P0.cy, P0.hs, P0.rot, P0.ys).plug;
}

export function scenesChorus2(K: Kit): Record<string, SceneFn> {
  const nb = (t: number) => K.beat().pos(t);

  // 칸 세 개(23번 컷 끝의 세 칸과 이어진다)
  const PW = 360;
  const PH = 556;
  const PY = 34;
  const PX = [70, 460, 850];
  /** 칸 아래 전화선이 지나는 높이(자막 위) */
  const WIRE_Y = 614;

  /** 칸 안의 아야 — 구도 세 가지(정면 클로즈업 / 비스듬한 미디엄 / 반대쪽 비스듬) */
  const framing = (c: Ctx, k: number, cx: number, t: number, b: number): Pt => {
    const g = (base: Pose, lag: number) => nod(base, b - lag, 0.9);
    // 머리 가운데가 칸 위에서 약 1/3에 오게(클로즈업에서 얼굴이 잘리지 않게)
    if (k === 0) return phoneAya(c, cx - 10, PY + 200 + 0.9 * 1150, 1150, g(P({ face: 0.05, head: -0.04 }), 0), t);
    if (k === 1) return phoneAya(c, cx - 10, PY + PH - 6, 500, g(P({ face: 0.3, head: 0.05, la: [-0.5, 0.6] }), 0.5), t);
    return phoneAya(c, cx + 30, PY + 170 + 0.9 * 820, 820, g(P({ face: 0.3, head: 0.08 }), 1), t, true);
  };

  // ── 24 민트 3분할 — 칸마다 다른 각도, 마디마다 한 칸씩 돈다 ───────────────
  const s24: SceneFn = (c, f) => {
    const t = f.t;
    mintPaper(c);
    const b = nb(t);
    const barF = b / 4;
    const bar = Math.floor(barF);
    // 마디 첫 박마다 칸 내용이 한 칸씩 돌며 찍힌다(살짝 커졌다 제자리 — 미끄러지는 전환은 정지 화면에서 머리가 거꾸로 걸려 헷갈렸다)
    const stamp = 1 + 0.06 * Math.exp(-(barF - bar) * 4 * 9);
    const plugs: Pt[] = [];
    PX.forEach((px, i) => {
      c.save();
      c.beginPath();
      c.rect(px, PY, PW, PH);
      c.clip();
      c.fillStyle = PANEL;
      c.fillRect(px, PY, PW, PH);
      c.translate(px + PW / 2, PY + PH / 2);
      c.scale(stamp, stamp);
      c.translate(-(px + PW / 2), -(PY + PH / 2));
      const k = (((bar + i) % 3) + 3) % 3;
      const plug = framing(c, k, px + PW / 2, t, b);
      plugs[i] = [px + PW / 2 + (plug[0] - px - PW / 2) * stamp, PY + PH / 2 + (plug[1] - PY - PH / 2) * stamp];
      c.restore();
      c.save();
      c.strokeStyle = INK;
      c.lineWidth = 4;
      c.strokeRect(px, PY, PW, PH);
      c.restore();
    });
    // 체리 전화선 — 칸마다 수화기에서 늘어져 칸 아래로 나오고, 칸 아래를 따라 이어진다
    const pts: Pt[] = [[-60, WIRE_Y + 10]];
    plugs.forEach((p, i) => {
      const dropX = Math.min(PX[i] + PW - 30, Math.max(PX[i] + 30, p[0] + 30));
      pts.push([dropX - 40, WIRE_Y + 6 + 6 * Math.sin(t * 2 + i)], [dropX, PY + PH - 4], [lerp(dropX, p[0], 0.5) + 20, lerp(PY + PH, p[1], 0.55)], p);
      pts.push([lerp(dropX, p[0], 0.5) + 36, lerp(PY + PH, p[1], 0.45)], [dropX + 26, PY + PH + 2], [dropX + 70, WIRE_Y + 8 - 6 * Math.sin(t * 2 + i)]);
    });
    pts.push([W + 60, WIRE_Y + 10]);
    const L = line(through(pts, 8));
    drawCord(c, L, cordRed({ spin: -t * 0.8, radius: 7, pitch: 10, width: 3.4 }));
  };

  // ── 25 세 칸이 하나로 — 아야 전신 춤, 전화선이 리본처럼 ─────────────────
  const AX = 640;
  const AG = 660;
  const AH = 540;
  // 춤(dance.ts) — 첫 줄 「Santa, tell me if he really cares」는 후렴 훅 손짓을 부드럽게 이어(손이 지나간 길이 리본이 된다),
  // 둘째 줄 「'Cause I can't give it all away」에선 오른손이 머리 위로 원을, 「if he won't be here next year」에선 옆으로 8자를 그린다.
  // 발은 붙이고 다리는 곧게 — 몸을 옆으로 미끄러뜨리지도 않는다(발이 붙은 채 미끄러지면 스케이트 타는 것처럼 보였다).
  const swirl = (b: number, eight: number): Pose => {
    const th = b * Math.PI; // 두 박에 한 바퀴
    // 머리 위 원: 위팔은 든 채 조금 흔들리고 아래팔이 돌며 손이 원을 그린다
    const circle: [number, number] = [2.45 + 0.3 * Math.cos(th), 2.75 + 0.85 * Math.sin(th)];
    // 옆 8자: 위팔이 오르내리고 아래팔이 두 배 빠르기로 흔들린다
    const fig8: [number, number] = [1.75 + 0.45 * Math.sin(th), 1.95 + 0.75 * Math.sin(2 * th)];
    return {
      ...DANCE_BASE,
      lean: 0.06 * Math.sin(th - 0.6),
      head: 0.08 * Math.sin(th - 0.3),
      la: [-1.25 - 0.25 * Math.sin(th + 0.4), -1.6 - 0.35 * Math.sin(th + 1.2)],
      ra: [lerp(circle[0], fig8[0], eight), lerp(circle[1], fig8[1], eight)],
    };
  };
  const danceAtT = (t: number): Pose => {
    const b = nb(t);
    const words = [0, 1, 2, 3, 4, 5, 6].map((i) => K.chunk(21, i));
    const hook = hookAt(HOOK, words, t, b, DANCE_BASE, { smooth: true, dur: 0.24 });
    const s0 = K.chunk(22, 0);
    const w = easeInOut(clamp((t - (s0 - 0.35)) / 0.7));
    if (w <= 0) return hook;
    const eight = easeInOut(clamp((t - (K.chunk(22, 1) - 0.3)) / 0.8));
    return mixDance(hook, nod(swirl(b, eight), b, 0.4), w);
  };
  const handAt = (t: number): Pt => jointAt(AX, AG, AH, danceAtT(t), 'rhand');
  const s25: SceneFn = (c, f) => {
    const t = f.t;
    // 끝 한 마디 동안 판이 짙은 밤으로 가라앉는다(번쩍임 없이 천천히)
    const dusk = span01(t, f.span.end - 2.4, f.span.end);
    const bg = mixHex(BG, COL.nightDeep, dusk);
    paper(c, bg, INK, 0.07);
    if (dusk < 0.6) edgeDots(c, 'm1', COL.mintDeep, 13, 0.45 * (1 - dusk / 0.6));
    // 들어올 때 세 칸이 넓어지며 합쳐진다
    const merge = easeInOut(clamp(f.age / 0.45));
    if (merge < 1) {
      // 칸 세 개가 화면 전체로 넓어지며 겹쳐 하나가 된다(칸 바탕은 넓어질수록 옅어져 민트 판만 남는다)
      c.save();
      PX.forEach((px) => {
        const x0 = lerp(px, 0, merge);
        const y0 = lerp(PY, 0, merge);
        const w0 = lerp(PW, W, merge);
        const h0 = lerp(PH, H, merge);
        c.globalAlpha = 1 - merge;
        c.fillStyle = PANEL;
        c.fillRect(x0, y0, w0, h0);
        c.strokeStyle = INK;
        c.lineWidth = 4;
        c.strokeRect(x0, y0, w0, h0);
      });
      c.restore();
    }
    const b = nb(t);
    // 바닥 타원·박마다 작은 체리 점
    c.save();
    c.fillStyle = mixHex(PANEL, COL.nightDeep, dusk);
    c.globalAlpha = 0.5;
    c.beginPath();
    c.ellipse(AX, AG + 4, 360, 52, 0, 0, TAU);
    c.fill();
    c.restore();
    c.save();
    for (let i = 0; i < 30; i++) {
      const x = 40 + hash(i * 5 + 3) * 1200;
      const y = 40 + hash(i * 11 + 1) * 540;
      const k = Math.exp(-(((b + hash(i) * 4) % 4) * 1.4));
      c.fillStyle = i % 2 ? RED : INK;
      c.globalAlpha = (0.25 + 0.55 * k) * (1 - dusk);
      c.beginPath();
      c.arc(x, y, 2.5 + 3 * k, 0, TAU);
      c.fill();
    }
    c.restore();
    // 리본 — 손이 지나온 자리(0.9초)를 따라 감긴 선이 흐른다. 끝 무렵엔 손을 떠나 위로 오르며 연기가 된다
    const smoke = span01(t, f.span.end - 1.8, f.span.end);
    const trail: Pt[] = [];
    // 손이 지나온 1.6초 — 뒤로 갈수록 아래로 처지고(무게) 옆으로 물결친다(리본이 흐르듯)
    for (let i = 0; i <= 44; i++) {
      const tt = t - i * 0.036;
      const p = handAt(tt);
      const rise = smoke * (i * 9 + 140 * smoke);
      const sagY = (1 - smoke) * Math.pow(i, 1.3) * 0.95; // 너무 처지면 몸 뒤 자취가 다리 사이로 바닥까지 늘어졌다
      const flutter = (10 + i * 0.9) * Math.sin(i * 0.33 - t * 5) * (1 - smoke) + 8 * smoke * Math.sin(i * 0.5 + t * 3);
      trail.push([p[0] + flutter, p[1] + sagY - rise]);
    }
    const pose = danceAtT(t);
    const R = line(through(trail, 4));
    const fadeCol = mixHex(RED, '#8b8f9c', smoke);
    const ribbon = cordRed({ color: fadeCol, shade: mixHex(COL.cherryDeep, '#5b6070', smoke), ink: mixHex(INK, '#3b3f4c', smoke), radius: (s) => 9 * (1 - smoke) * clamp(1.15 - s / R.total), pitch: 13, spin: -t, width: 4.4 * (1 - 0.5 * smoke) });
    // 손 가까운 끝만 몸 앞에, 나머지는 몸 뒤로 흐른다 — 귀·가슴 손짓에선 자취가 얼굴·몸을 가로질렀다(연기로 오를 땐 모두 앞)
    const front = Math.min(R.total, 150 + smoke * 3 * R.total);
    if (front < R.total) drawCord(c, R, ribbon, front, R.total);
    drawAya(c, AX, AG, AH, pose, t, { pal: washPal(dusk > 0 ? COL.nightDeep : bg, dusk > 0 ? 0.7 * dusk : 0.06, INK), offset: 3 });
    drawCord(c, R, ribbon, 0, front);
    // 손에 쥔 작은 수화기(연기가 되기 전까지)
    if (smoke < 0.6) {
      const hand = handAt(t);
      const ang = Math.atan2(hand[1] - trail[3][1], hand[0] - trail[3][0]);
      c.save();
      c.globalAlpha = 1 - smoke / 0.6;
      handset(c, hand[0], hand[1], 64, ang, PRINT);
      c.restore();
    }
  };

  return { '24': s24, '25': s25 };
}
