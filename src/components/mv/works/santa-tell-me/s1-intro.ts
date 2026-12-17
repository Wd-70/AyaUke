// 앞·전주·훅(컷 1~7) — 남색 밤 + 크림 선. 어둡고 느리게, 창 하나만 밝다(PLAN.md 색 규칙).
// 1 먼 밤의 불 켜진 창 → 2 창 안 탁자 위 전화기(선이 바닥까지) → 3 아야가 수화기를 들고 다이얼을 돌림(다이얼 원 → 둥근 창)
// → 4 원본 ① 둥근 창 안의 진짜 아야 → 5 전화선이 밤하늘에 길을 그림 → 6 굴뚝 위로 → 7 선이 풀려 전구 줄이 되어 하나씩 켜짐.
import { TAU, clamp, lerp } from '../../engine';
import { AYA_CARD, P, drawAya, jointAt, reach, toBody, washPal } from './aya';
import { CORD, type CordStyle, drawCord, drawWire, line, morph, pointAt, resample, runningExtreme, sag, smoothAt, through } from './cord';
import { COL, type Ctx, H, type Kit, type Pt, type SceneFn, W, beatFlow, easeInOut, paper, snow, zoomAt } from './kit';
import { drawHand, indexTipLocal } from './hand';
import { mixHex } from '../../paint';
import { type PhoneLook, dial, dialSpin, dialTurn, handset, handsetPoints, holeAngle, phonePoints, rotaryPhone } from './phone';
import { bulb, cloud, fingers, glow, house, stars, table, vignette, windowFrame } from './props';

/** 밤 선화 — 크림 선 */
const NIGHT_LINE: PhoneLook = { mode: 'line', body: COL.night, ink: COL.cream, light: COL.cream };
const HILL = '#27345c';

/** 크림 전화선(밤) */
const cordNight = (o: Partial<CordStyle> = {}): CordStyle => ({ ...CORD.cream, width: 3.2, radius: 8, pitch: 10, tilt: 0.45, ...o });

/** 검정에서 밝아짐 */
function fromBlack(c: Ctx, k: number) {
  if (k >= 1) return;
  c.save();
  c.fillStyle = COL.black;
  c.globalAlpha = 1 - clamp(k);
  c.fillRect(0, 0, W, H);
  c.restore();
}

/** 작은 전나무(선화) */
function pine(c: Ctx, x: number, ground: number, h: number, ink: string, lw: number) {
  c.save();
  c.strokeStyle = ink;
  c.lineWidth = lw;
  c.lineJoin = 'round';
  c.beginPath();
  for (let i = 0; i < 3; i++) {
    const top = ground - h + i * h * 0.24;
    const w = h * (0.22 + i * 0.1);
    c.moveTo(x, top);
    c.lineTo(x - w, top + h * 0.38);
    c.lineTo(x + w, top + h * 0.38);
    c.closePath();
  }
  c.moveTo(x, ground - h * 0.04);
  c.lineTo(x, ground);
  c.stroke();
  c.restore();
}

/** 눈 덮인 언덕(앞·뒤 두 겹) */
function hills(c: Ctx, base: number, lw: number) {
  c.save();
  c.fillStyle = HILL;
  c.strokeStyle = COL.cream;
  c.lineWidth = lw;
  c.beginPath();
  c.moveTo(-40, base + 30);
  c.bezierCurveTo(260, base - 40, 520, base - 10, 760, base - 20);
  c.bezierCurveTo(980, base - 28, 1150, base + 10, 1320, base - 10);
  c.lineTo(1320, H + 40);
  c.lineTo(-40, H + 40);
  c.closePath();
  c.fill();
  c.stroke();
  c.restore();
}

export function scenesIntro(K: Kit): Record<string, SceneFn> {
  const nb = (t: number) => K.beat().pos(t);

  // ── 1 먼 밤, 불 켜진 창 하나 ─────────────────────────
  const s1: SceneFn = (c, f) => {
    const t = f.t;
    paper(c, COL.night, COL.cream, 0.05);
    const win: Pt = [810, 494];
    zoomAt(c, 1 + 0.12 * t, win[0], win[1], () => {
      stars(c, t, COL.cream, { n: 70, box: [0, 0, W, 400] });
      hills(c, 560, 2);
      pine(c, 300, 560, 90, COL.cream, 2);
      pine(c, 372, 552, 64, COL.cream, 2);
      pine(c, 1080, 548, 80, COL.cream, 2);
      const info = house(c, 760, 552, 200, 110, { ink: COL.cream, lw: 2.2, snow: COL.cream, lamp: COL.lamp, fill: COL.night }, { grid: [2, 1], lit: [1], door: true });
      const w = info.windows[1];
      glow(c, w[0], w[1], 150, COL.amber, 0.85 + 0.15 * Math.sin(t * 2.1));
    });
    snow(c, t, { n: 80, speed: 28, size: 2.4, alpha: 0.9 });
    vignette(c, COL.nightDeep, 0.5);
    fromBlack(c, t / 1.6);
  };

  // ── 2 창 안: 탁자 위 전화기, 꼬인 선이 바닥까지 ───────────
  const PHONE: Pt = [700, 470];
  const PHONE_S = 230;
  /** 탁자 오른쪽으로 늘어진 선 — 수화기 끝에서 내려가 바닥 가까이 고리를 만들고 몸통 옆으로 돌아온다 */
  const hangingCord = (t: number) => {
    const pp = phonePoints(PHONE[0], PHONE[1], PHONE_S);
    const hs = handsetPoints(pp.cradle[0], pp.cradle[1] + PHONE_S * 0.03, PHONE_S * 0.72, 0);
    const edge = PHONE[0] + 205;
    const sw = 10 * Math.sin(t * 1.5);
    const jack: Pt = [PHONE[0] + PHONE_S * 0.46, PHONE[1] - PHONE_S * 0.1];
    return line(
      through(
        [hs.plug, [hs.plug[0] + 18, PHONE[1] - 30], [edge - 26, PHONE[1] - 2], [edge + 8, PHONE[1] + 40], [edge + 22 + sw * 0.5, 560], [edge + 30 + sw, 655], [edge + 4 + sw, 690], [edge - 26 + sw, 660], [edge - 30 + sw * 0.6, 580], [edge - 40, PHONE[1] + 40], [jack[0] + 30, PHONE[1] - 6], jack],
        12,
      ),
    );
  };
  const s2: SceneFn = (c, f) => {
    const t = f.t;
    paper(c, COL.night, COL.cream, 0.05);
    zoomAt(c, 1 + 0.045 * f.age, PHONE[0] + 40, PHONE[1] - 60, () => {
      // 뒷벽의 창 — 밖에 눈
      c.save();
      c.beginPath();
      c.rect(150, 120, 250, 300);
      c.clip();
      c.fillStyle = '#2b3963';
      c.fillRect(150, 120, 250, 300);
      snow(c, t, { n: 60, speed: 34, size: 2.2, seed: 7 });
      c.restore();
      windowFrame(c, 150, 120, 250, 300, COL.cream, 3);
      // 바닥선
      c.strokeStyle = COL.cream;
      c.lineWidth = 2;
      c.globalAlpha = 0.6;
      c.beginPath();
      c.moveTo(0, 700);
      c.lineTo(W, 700);
      c.stroke();
      c.globalAlpha = 1;
      // 탁자 위 스탠드 불빛
      glow(c, 470, 330, 360, COL.amber, 0.55);
      c.save();
      c.strokeStyle = COL.cream;
      c.lineWidth = 2.4;
      c.lineJoin = 'round';
      c.beginPath();
      c.moveTo(430, 300);
      c.lineTo(510, 300);
      c.lineTo(540, 360);
      c.lineTo(400, 360);
      c.closePath();
      c.fillStyle = COL.lamp;
      c.fill();
      c.stroke();
      c.beginPath();
      c.moveTo(470, 360);
      c.lineTo(470, 452);
      c.moveTo(440, 466);
      c.quadraticCurveTo(470, 446, 500, 466);
      c.stroke();
      c.restore();
      table(c, PHONE[0] - 60, PHONE[1], 520, 230, COL.cream, 2.4, COL.night);
      // 선은 탁자 앞으로 늘어진다 — 전화기보다 먼저(몸통 옆에서 나와 뒤로 돌아가는 부분은 몸통이 가린다)
      const L = hangingCord(t);
      drawCord(c, L, cordNight({ spin: -t * 0.6 }));
      rotaryPhone(c, PHONE[0], PHONE[1], PHONE_S, NIGHT_LINE, { onHook: true });
    });
    snow(c, t, { n: 24, speed: 22, size: 1.6, alpha: 0.35, seed: 19 });
    vignette(c, COL.nightDeep, 0.55);
  };

  // ── 3 아야가 수화기를 든다 → 다이얼 2·5 → 다이얼 가운데가 창이 된다 ──
  const AYA_X = 470;
  const AYA_G = 838;
  const AYA_H = 650;
  const DARK_LINE = '#0d1226';
  const s3: SceneFn = (c, f) => {
    const t = f.t;
    const cut = K.bar(4);
    if (t < cut) {
      // 미디엄(살짝 비스듬한 정면) — 옆 탁자의 수화기를 오른손으로 들어 귀에 댄다. 팔꿈치는 바깥으로(전화 받는 자세)
      paper(c, COL.night, COL.cream, 0.05);
      const z = 1 + 0.03 * f.age;
      zoomAt(c, z, 560, 330, () => {
        glow(c, 900, 250, 460, COL.amber, 0.5);
        const phone: Pt = [668, 566];
        const ps = 210;
        table(c, phone[0] + 40, phone[1], 470, 300, COL.cream, 2.4, COL.night);
        const pp = phonePoints(phone[0], phone[1], ps);
        // 수화기: 걸이 → 귀(두 박에 걸쳐 들어 올리며 뒤집고, 그 뒤로도 천천히 고쳐 쥔다)
        const lift = clamp((nb(t) - nb(K.bar(3)) - 0.35) / 2.2);
        const u = lift * lift * (3 - 2 * lift);
        const pose0 = P({ face: 0.12, head: -0.05 + 0.08 * u, lean: 0.015, la: [-0.16, -0.08] });
        const head = jointAt(AYA_X, AYA_G, AYA_H, pose0, 'head');
        const sk = 1 - 0.55 * 0.12;
        const ear: Pt = [head[0] + 0.064 * sk * AYA_H, head[1] + 0.014 * AYA_H];
        const chin: Pt = [head[0] + 0.05 * AYA_H, head[1] + 0.092 * AYA_H];
        const rotEar = Math.atan2(chin[1] - ear[1], chin[0] - ear[0]);
        const s1 = ps * 0.72 * 0.62;
        // 귀 쪽 컵(로컬 −0.5, 0.16)이 귀에 오도록 가운데를 잡는다 — 얼굴 옆을 따라 거의 세로로, 컵 입구는 얼굴 쪽
        const cupAt = (s: number, rot: number, ys: number): Pt => [
          s * (-0.5 * Math.cos(rot) - 0.16 * ys * Math.sin(rot)),
          s * (-0.5 * Math.sin(rot) + 0.16 * ys * Math.cos(rot)),
        ];
        const ce = cupAt(s1, rotEar, 1);
        const atEar = { x: ear[0] - ce[0], y: ear[1] - ce[1] };
        const onHook = { x: pp.cradle[0], y: pp.cradle[1] + ps * 0.03 };
        // 들어 올리는 길은 위로 볼록한 호
        const hx = lerp(onHook.x, atEar.x, u);
        const hy = lerp(onHook.y, atEar.y, u) - Math.sin(u * Math.PI) * 50;
        const hrot = lerp(0, rotEar, u) + 0.015 * Math.sin(t * 2.3) * u;
        const ys = 1;
        const hsS = lerp(ps * 0.72, s1, u);
        const hp = handsetPoints(hx, hy, hsS, hrot, ys);
        // 오른손이 수화기 손잡이를 쥔다(IK) — 들기 전에는 팔꿈치를 내리고 걸이로 손을 뻗고, 귀에 대면 팔꿈치가 바깥 위로
        const pose = reach(pose0, 'r', toBody(AYA_X, AYA_G, AYA_H, hp.grip), -1);
        rotaryPhone(c, phone[0], phone[1], ps, NIGHT_LINE, {});
        const pal = washPal(COL.lamp, 0.16, DARK_LINE);
        drawAya(c, AYA_X, AYA_G, AYA_H, pose, t, { pal });
        // 선: 수화기 끝 → 몸 앞으로 처졌다가 전화기 왼쪽 옆으로(아야 앞을 지난다)
        const jack: Pt = [phone[0] - ps * 0.46, phone[1] - ps * 0.1];
        const low = Math.max(hp.plug[1], jack[1]) + lerp(30, 150, u);
        const L = line(through([hp.plug, [lerp(hp.plug[0], jack[0], 0.25), lerp(hp.plug[1], low, 0.75)], [lerp(hp.plug[0], jack[0], 0.6), low], [jack[0] - 24, jack[1] + 14], jack], 14));
        drawCord(c, L, cordNight({ radius: 7, pitch: lerp(9, 12, u), spin: -t * 0.8, ink: DARK_LINE }));
        handset(c, hx, hy, hsS, hrot, { mode: 'print', body: AYA_CARD.dress, ink: DARK_LINE, light: '#ffffff' }, ys);
        fingers(c, hp.grip, hrot, hsS, pal.skin, DARK_LINE, 1.6);
      });
      vignette(c, COL.nightDeep, 0.5);
      return;
    }
    // 다이얼 클로즈업 — 2, 5(크리스마스 25일)를 건다. 오른손 검지가 구멍에 들어가 멈춤쇠까지 돌리고, 손을 떼면 다이얼이 돌아온다.
    // 손은 화면 오른쪽 아래(팔이 오는 쪽)를 축으로 돌아 검지 끝이 구멍을 따라간다. 숫자 사이엔 손을 들어(조금 커지고 그림자가 멀어짐) 다음 구멍으로.
    paper(c, COL.night, COL.cream, 0.05);
    const b = nb(t) - nb(cut);
    const end = f.span.end;
    const zoomK = clamp((t - (end - 0.6)) / 0.6);
    // 손이 빠진 뒤부터 가운데 딱지가 밝아지기 시작한다(다이얼이 돌아온 뒤 멈춰 있지 않게)
    const glowK = clamp((t - (end - 1.0)) / 1.0);
    const zIn = 1 + 9 * zoomK * zoomK * zoomK;
    const D: Pt = [640, 380];
    const R = 250;
    const ringR = R * 0.68;
    const digit = b < 1.6 ? 2 : 5;
    const k = b < 1.6 ? b / 1.6 : (b - 1.6) / 1.8;
    const spin = dialSpin(digit, k);
    const holeAt = (d: number, sp: number): Pt => [D[0] + Math.cos(holeAngle(d) + sp) * ringR, D[1] + Math.sin(holeAngle(d) + sp) * ringR];
    const stopAt = (d: number) => holeAt(d, dialTurn(d));
    // 손끝 자리와 들린 정도(0 구멍 안 ~ 1 들림)
    let tip: Pt;
    let lift = 0;
    let out = 0;
    // 멈춤쇠에 닿으면(k 0.45) 곧 손을 떼기 시작한다 — 다이얼이 멈춰 있는 동안에도 손은 움직인다
    if (b < 0.8) tip = holeAt(2, spin);
    else if (b < 1.6) {
      const u = (b - 0.8) / 0.8;
      const m = easeInOut(u);
      const a = stopAt(2);
      const z = holeAt(5, 0);
      lift = Math.sin(Math.PI * u);
      tip = [lerp(a[0], z[0], m), lerp(a[1], z[1], m) - 40 * lift];
    } else if (b < 2.5) tip = holeAt(5, spin);
    else {
      const u = clamp((b - 2.5) / 0.85);
      lift = clamp(u * 2.5);
      out = u ** 1.6;
      const a = stopAt(5);
      tip = [a[0] + 520 * out, a[1] + 640 * out - 30 * lift];
    }
    const ARM: Pt = [1250, 1180];
    const rot = Math.atan2(tip[1] - ARM[1], tip[0] - ARM[0]);
    const HAND = { curls: [0.06, 0.9, 0.96, 1] as [number, number, number, number], thumb: 0.55, tilt: 0, mirror: true, ink: DARK_LINE, lw: 3, shade: 0.08 };
    const hs = 500 * (1 + 0.07 * lift);
    const tl = indexTipLocal(HAND);
    const lx = tl[0] * hs;
    const ly = -tl[1] * hs;
    const wrist: Pt = [tip[0] - (lx * Math.cos(rot) - ly * Math.sin(rot)), tip[1] - (lx * Math.sin(rot) + ly * Math.cos(rot))];
    zoomAt(c, zIn * (1 + 0.025 * (t - cut) + 0.04 * glowK * glowK), D[0], D[1], () => {
      glow(c, D[0], D[1], 520, COL.amber, 0.35 + 0.3 * glowK);
      // 가운데 딱지 안이 먼저 밝아진다 — 다음 컷의 둥근 창
      c.save();
      c.beginPath();
      c.arc(D[0], D[1], R * 0.3, 0, TAU);
      c.fillStyle = COL.lamp;
      c.globalAlpha = 0.25 + 0.75 * Math.max(zoomK, glowK * glowK);
      c.fill();
      c.restore();
      dial(c, D[0], D[1], R, spin, { ...NIGHT_LINE, lw: 3 }, undefined, { font: K.fonts.cap, color: COL.cream, plate: '#18213d', wheel: '#2a3660' });
      // 딱지 글자 — 북극의 산타(밝아지는 창에 묻혀 사라진다)
      c.save();
      c.globalAlpha = 1 - Math.max(zoomK, glowK * 0.6);
      c.fillStyle = COL.cream;
      c.textAlign = 'center';
      c.textBaseline = 'alphabetic';
      c.font = `600 13px ${K.fonts.cap}`;
      c.letterSpacing = '2px';
      c.fillText('NORTH POLE', D[0] + 1, D[1] - 22);
      c.letterSpacing = '0px';
      c.font = `40px ${K.fonts.script}`;
      c.fillText('Santa', D[0], D[1] + 22);
      c.strokeStyle = COL.cream;
      c.lineWidth = 1.5;
      c.globalAlpha *= 0.6;
      c.beginPath();
      c.moveTo(D[0] - 46, D[1] + 34);
      c.lineTo(D[0] + 46, D[1] + 34);
      c.stroke();
      c.restore();
      if (out < 1) {
        // 손 그림자(다이얼 판 위) — 들수록 멀어지고 옅어진다
        c.save();
        c.globalAlpha = 0.34 * (1 - 0.45 * lift);
        drawHand(c, wrist[0] + 10 + 26 * lift, wrist[1] + 14 + 30 * lift, hs, rot, { ...HAND, silhouette: '#080c1c' });
        c.restore();
        drawHand(c, wrist[0], wrist[1], hs, rot, { ...HAND, skin: mixHex(AYA_CARD.skin, COL.lamp, 0.12) });
      }
    });
    vignette(c, COL.nightDeep, 0.5 * (1 - zoomK));
  };

  // ── 4 원본 ① 둥근 창 안의 진짜 아야 ──────────────────
  const s4: SceneFn = (c, f) => {
    const t = f.t;
    paper(c, COL.night, COL.cream, 0.05);
    const C: Pt = [640, 330];
    const r = 232 + 560 * Math.exp(-f.age * 6) + 6 * f.age;
    // 벽(가로 판자 선)
    c.save();
    c.strokeStyle = COL.cream;
    c.globalAlpha = 0.16;
    c.lineWidth = 2;
    c.beginPath();
    for (let y = 40; y < H; y += 46) {
      c.moveTo(0, y);
      c.lineTo(W, y);
    }
    c.stroke();
    c.restore();
    glow(c, C[0], C[1], r * 2.1, COL.amber, 0.7);
    // 창 안 — 원본(얼굴이 창 가운데)
    c.save();
    c.beginPath();
    c.arc(C[0], C[1], r, 0, TAU);
    c.clip();
    c.fillStyle = COL.lamp;
    c.fillRect(C[0] - r, C[1] - r, r * 2, r * 2);
    K.footage(c, f.video, C[0] - r, C[1] - r, r * 2, r * 2, 1.05);
    c.restore();
    // 창틀 — 두 겹 고리와 십자 창살(얇게, 얼굴을 가리지 않게 가장자리만)
    c.save();
    c.strokeStyle = COL.cream;
    c.lineWidth = 9;
    c.beginPath();
    c.arc(C[0], C[1], r, 0, TAU);
    c.stroke();
    c.lineWidth = 2.5;
    c.beginPath();
    c.arc(C[0], C[1], r + 16, 0, TAU);
    c.stroke();
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * TAU + 0.39;
      c.beginPath();
      c.arc(C[0] + Math.cos(a) * (r + 8), C[1] + Math.sin(a) * (r + 8), 4, 0, TAU);
      c.fillStyle = COL.cream;
      c.fill();
    }
    c.restore();
    snow(c, t, { n: 90, speed: 32, size: 2.8 });
    vignette(c, COL.nightDeep, 0.45);
  };

  // ── 5 전화선이 밤하늘에 꼬불꼬불 길을 그린다 ─────────────
  const SKY_PATH = line(
    through(
      [
        [60, 760], [120, 560], [230, 420], [360, 380], [420, 470], [340, 520], [290, 430], [400, 300], [580, 250], [720, 330], [680, 430],
        [590, 380], [680, 250], [860, 200], [1020, 280], [1080, 390], [990, 430], [940, 340], [1060, 220], [1260, 190], [1420, 260],
        [1480, 360], [1400, 400], [1350, 320], [1460, 200], [1680, 170], [1880, 230],
      ],
      14,
    ),
  );
  const SKY_MAXX = runningExtreme(SKY_PATH, 0, 'max');
  const s5: SceneFn = (c, f) => {
    const t = f.t;
    paper(c, COL.night, COL.cream, 0.05);
    const b0 = nb(f.span.start);
    const b1 = nb(f.span.end);
    const p = clamp((beatFlow(nb(t) - b0, 0.5) + 0.4) / (b1 - b0 + 0.2));
    const s = p * SKY_PATH.total;
    const tip = pointAt(SKY_PATH, s);
    // 카메라는 박 흔들림을 뺀 고른 진행으로, 고리에서 되돌아가지 않게(지금까지의 가장 오른쪽) 따라가고 0.8초 창으로 고른다
    const lin = (tt: number) => clamp((nb(tt) - b0 + 0.4) / (b1 - b0 + 0.2)) * SKY_PATH.total;
    const camX = clamp(smoothAt((tt) => SKY_MAXX(lin(tt)), t) - 760, 0, 1880 - W + 60);
    const camY = (smoothAt((tt) => pointAt(SKY_PATH, lin(tt))[1], t, 1.2) - 360) * 0.2;
    c.save();
    c.translate(-camX, -camY);
    stars(c, t, COL.cream, { n: 140, box: [-100, -200, 2200, 640], seed: 5 });
    c.save();
    c.translate(camX * 0.35, 0);
    for (let i = 0; i < 9; i++) house(c, 80 + i * 260, 800 + camY * 0.2, 150 + (i % 3) * 30, 90 + (i % 2) * 30, { ink: COL.cream, lw: 2, snow: COL.cream, lamp: COL.lamp, fill: COL.night }, { grid: [2, 1], lit: i % 3 === 1 ? [0] : [], chimney: i % 2 === 0 });
    c.restore();
    drawCord(c, SKY_PATH, cordNight({ width: 3.6, radius: 9, pitch: 11, spin: -t * 0.5 }), 0, s);
    glow(c, tip[0], tip[1], 40, COL.lamp, 0.9);
    c.beginPath();
    c.arc(tip[0], tip[1], 4, 0, TAU);
    c.fillStyle = '#ffffff';
    c.fill();
    c.restore();
    snow(c, t, { n: 50, speed: 26, size: 2.2, alpha: 0.7, seed: 23 });
    vignette(c, COL.nightDeep, 0.45);
  };

  // ── 6 굴뚝 위로, 산타 집 쪽으로 ───────────────────────
  const s6: SceneFn = (c, f) => {
    const t = f.t;
    paper(c, COL.night, COL.cream, 0.05);
    const b0 = nb(f.span.start);
    const b1 = nb(f.span.end);
    const p = clamp((beatFlow(nb(t) - b0, 0.5) + 0.3) / (b1 - b0 + 0.1));
    // 굴뚝 자리(집 그림과 같은 식) — 길을 먼저 만들어 카메라가 선 끝을 따라가게 한다
    const HX = 600;
    const HG = 770;
    const HW = 560;
    const HH = 250;
    const ch: Pt = [HX + HW * 0.24, HG - HH - HW * 0.5 * 0.78];
    // 길: 왼쪽에서 들어와 굴뚝을 한 바퀴 반 감고 위로
    const pts: Pt[] = [[-60, 300], [180, 260], [360, 330], [ch[0] - 40, ch[1] - 40]];
    const turns = 1.5;
    for (let i = 0; i <= 24; i++) {
      const a = Math.PI + (i / 24) * TAU * turns;
      pts.push([ch[0] + Math.cos(a) * 46, ch[1] + 30 + Math.sin(a) * 14 - i * 3.2]);
    }
    pts.push([ch[0] + 10, ch[1] - 180], [ch[0] - 40, ch[1] - 420], [ch[0] + 30, ch[1] - 700], [ch[0] - 20, ch[1] - 980], [ch[0] + 20, ch[1] - 1300]);
    const L = line(through(pts, 10));
    const s = p * L.total;
    // 카메라는 박 흔들림을 뺀 고른 진행으로 선 끝이 지금까지 오른 가장 높은 곳을 따라 위로(굴뚝을 감으며 오르내릴 때 멈칫하지 않게),
    // 0.8초 창으로 고른다. 굴뚝을 감는 동안은 집이 보이는 높이
    const minY = runningExtreme(L, 1, 'min');
    const raw = (tt: number) => {
      const pl = clamp((nb(tt) - b0 + 0.3) / (b1 - b0 + 0.1));
      const want = minY(pl * L.total) - 340;
      return 30 - Math.log(1 + Math.exp((30 - want) / 40)) * 40;
    };
    // 선 끝이 굴뚝을 감는 동안엔 따라갈 높이가 그대로라 카메라가 섰다 — 컷 내내 아주 느린 상승을 더한다
    const camY = smoothAt(raw, t) - 34 * (t - f.span.start);
    c.save();
    c.translate(0, -camY);
    stars(c, t, COL.cream, { n: 160, box: [0, -1300, W, 1600], seed: 9 });
    // 큰 집과 굴뚝
    house(c, HX, HG, HW, HH, { ink: COL.cream, lw: 3, snow: COL.cream, lamp: COL.lamp, fill: COL.night }, { grid: [3, 1], lit: [1], round: true, roof: 0.5 });
    drawCord(c, L, cordNight({ width: 3.6, radius: 9, pitch: 11, spin: -t * 0.5 }), 0, s);
    const tip = pointAt(L, s);
    glow(c, tip[0], tip[1], 40, COL.lamp, 0.9);
    // 위쪽 구름 — 선이 그 속으로
    cloud(c, ch[0] - 160, ch[1] - 1010, 300, COL.cream, 2.4, COL.night);
    cloud(c, ch[0] + 180, ch[1] - 1080, 360, COL.cream, 2.4, COL.night);
    cloud(c, ch[0] + 10, ch[1] - 1150, 420, COL.cream, 2.4, COL.night);
    c.restore();
    snow(c, t, { n: 70, speed: 30 + 60 * p, size: 2.4, alpha: 0.8, seed: 29 });
    vignette(c, COL.nightDeep, 0.45);
  };

  // ── 7 선이 풀려 전구 줄이 되고 하나씩 켜진다(클로즈업 → 와이드) ─────
  const N = 140;
  const s7: SceneFn = (c, f) => {
    const t = f.t;
    paper(c, COL.night, COL.cream, 0.05);
    const b0 = nb(f.span.start);
    const b = nb(t) - b0;
    // 1.5박 동안 내려온 선이 풀리며(감긴 반지름 → 0) 늘어진 줄 모양으로 휜다
    const unc = clamp((b - 0.4) / 1.6);
    const ue = unc * unc * (3 - 2 * unc);
    const z = lerp(1.75, 1.0, clamp((t - f.span.start) / f.dur));
    zoomAt(c, z, 640, 250, () => {
      stars(c, t, COL.cream, { n: 90, box: [0, 0, W, 500], seed: 41 });
      const drop = clamp(b / 0.6);
      const vertical = line([[640, -80], [640, -80 + 420 * drop]]);
      const garland = line(sag([-60, 150], [1340, 150], 150, 60));
      const shapeA = resample(vertical, N);
      const shapeB = resample(garland, N);
      const L = line(morph(shapeA, shapeB, ue));
      if (ue < 1) drawCord(c, L, cordNight({ width: 3.6, radius: 9 * (1 - ue), pitch: 11, spin: -t * 0.5 }));
      else drawWire(c, L, COL.cream, 3);
      // 전구 — 박마다 하나씩(줄이 다 휜 뒤), 가운데에서 바깥으로 번갈아
      const strands: { L: ReturnType<typeof line>; n: number; first: number; on: boolean }[] = [{ L, n: 11, first: 2, on: ue >= 1 }];
      // 와이드로 물러나며 보이는 위·아래 두 줄 — 먼저 켜져 있던 줄
      // 와이드로 물러나며 보이는 위·아래 두 줄 — 화면에 들어오기 전부터 그려 두고(갑자기 생기지 않게) 천천히 짙어진다
      const wide = clamp((1.75 - z) / 0.5);
      const a = line(sag([-100, 40], [1380, 40], 110, 60));
      const d = line(sag([-100, 330], [1380, 330], 170, 60));
      c.save();
      c.globalAlpha = 0.35 + 0.65 * wide;
      drawWire(c, a, COL.cream, 2.6);
      drawWire(c, d, COL.cream, 2.6);
      c.restore();
      strands.push({ L: a, n: 12, first: 3.5, on: true }, { L: d, n: 12, first: 4.5, on: true });
      for (const st of strands) {
        if (!st.on) continue;
        for (let i = 0; i < st.n; i++) {
          // 가운데부터 바깥으로
          const order = Math.floor(Math.abs(i - (st.n - 1) / 2) * 2 + (i < st.n / 2 ? 0 : 1));
          const at = st.first + order * 0.5;
          const pop = clamp((b - at) / 0.12);
          if (pop <= 0) continue;
          const u = (i + 0.5) / st.n;
          const p0 = pointAt(st.L, u * st.L.total);
          const p1 = pointAt(st.L, u * st.L.total + 4);
          const rot = Math.atan2(p1[1] - p0[1], p1[0] - p0[0]);
          const sway = 0.08 * Math.sin(t * 2.2 + i);
          const col = i % 3 === 0 ? COL.cream : COL.lamp;
          bulb(c, p0[0], p0[1], 9 * (0.6 + 0.4 * pop), rot + sway, col, COL.cream, pop * (0.8 + 0.2 * Math.sin(t * 3 + i * 1.7)), 1.6);
        }
      }
    });
    snow(c, t, { n: 60, speed: 26, size: 2.2, alpha: 0.75, seed: 31 });
    vignette(c, COL.nightDeep, 0.4);
  };

  return { '1': s1, '2': s2, '3': s3, '4': s4, '5': s5, '6': s6, '7': s7 };
}
