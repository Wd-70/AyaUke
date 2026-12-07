// 만개화 — 멈춤·브릿지(장면 20~23). 색을 걷어 낸다: 회청 바람 → 먹물 연못 → 한지.
//   20 「그리웠던」 — 꽃잎들이 공중에 아주 느리게 떠 있고, 흰 꽃잎 하나만 천천히 떨어져 아래 먹물 연못으로
//   21 멈춤(거의 무음) — 꽃잎이 수면에 닿는 순간. 바로 위에서 본 먹물에 지난 봄의 매화 숲이 거꾸로 비치고 파문에 흔들림
//   22 「바람 결에 피어올라」 — 아래에서 부는 바람에 꽃잎이 솟구치고 카메라도 올라감. 171 끊김에 한순간 떠서 멈칫(느려짐)
//   23 「잇지 못하고 남아버린 생을 채우네」 — 중간이 끊긴 먹 가지를 아야의 손이 붓으로 이어 그림 → 이은 자리에서 먹이 번지며
//      그 속에 원본 아야(지금 화면) → 빈 2초 동안 붓끝에 먹 한 방울이 맺힘(184.41 킥에 터짐 = 후렴3)
import { TAU, clamp, easeInCubic, easeOutCubic, hash, lerp, setFont } from '../../engine';
import { InkBleed, type Pt, brushStroke, brushStrokeCached, kinkPath } from '../../ink';
import { WHITE_PLUM, flower } from '../../branch';
import { depthPetals, drawBlurred, petalStack } from '../../depth';
import { COL, type Ctx, H, type Sheets, type SheetFonts, W } from './sheets';

const WIND_TOP = '#c9d6df';
const WIND = '#9fb3c4';
const POND = '#1d2128';
/** 171 끊김(소리 자리 — 고정) */
const HALT = 171;

/** 한 번 느려졌다 돌아오는 시간 — 171 근처 0.9초 동안 속도가 15%까지 줄어듦(멈추지 않음) */
function warped(t: number) {
  const w = 0.9;
  const a = HALT - w / 2;
  const u = clamp((t - a) / w);
  // ∫(1 − 0.85·sin²(πu)) — 느려진 만큼 시간이 덜 흐름
  const lost = 0.85 * w * (u / 2 - Math.sin(TAU * u) / (4 * Math.PI));
  return t - lost;
}

export function createBridge(sheets: Sheets, fonts: SheetFonts) {
  const K = () => sheets.keys();

  // ── 20 느린 꽃잎 ─────────────────────────────────
  /** 떨어지는 흰 꽃잎 하나의 자리 — 장면 20 시작에 위에서, 멈춤(장면 21)에 수면에 닿음 */
  const WATER_Y = 560;
  function onePetal(t: number): Pt {
    const k = K();
    const t0 = k.s[20];
    const t1 = k.s[21];
    const u = clamp((t - t0) / Math.max(1, t1 - t0));
    return [W / 2 + Math.sin(t * 0.8) * 70 * (1 - u * 0.6), lerp(-40, WATER_Y, u)];
  }
  function sceneSlow(c: Ctx, t: number) {
    const k = K();
    const g = c.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, WIND_TOP);
    g.addColorStop(1, WIND);
    c.fillStyle = g;
    c.fillRect(0, 0, W, H);
    // 공중에 거의 멈춘 듯 떠 있는 꽃잎들(아주 느리게 돌고 흐름)
    depthPetals(c, t, { seed: 41, count: 34, color: '#f7f2ef', heart: '#e9c9d2', w: W, h: H, wind: 3, fall: 2.5, near: 120, far: 10, focus: 0.45, alpha: 0.85 });
    // 아래에서 떠오르는 먹물 연못(카메라가 꽃잎을 따라 내려감)
    const wy = lerp(H + 40, WATER_Y, easeOutCubic(clamp((t - k.s[20] - 0.8) / 3.2)));
    const wg = c.createLinearGradient(0, wy, 0, H);
    wg.addColorStop(0, '#3a4350');
    wg.addColorStop(0.15, POND);
    wg.addColorStop(1, '#111418');
    c.fillStyle = wg;
    c.fillRect(0, wy, W, H - wy + 2);
    const p = onePetal(t);
    // 수면에 비친 꽃잎(가까워질수록 또렷)
    const near = clamp(1 - (wy - p[1]) / 260);
    const pf = petalStack('#ffffff', '#f0d2da', false);
    if (near > 0 && wy < H) {
      c.save();
      c.globalAlpha = near * 0.35;
      drawBlurred(c, pf, p[0], wy + (wy - p[1]), 66, 1, -t * 0.5, 1, 0.6);
      c.restore();
    }
    const flip = Math.cos(t * 1.1);
    drawBlurred(c, flip > 0 ? pf : petalStack('#ffffff', '#f0d2da', true), p[0], p[1], 72, 0, t * 0.5, Math.max(0.2, Math.abs(flip)), 1);
  }

  // ── 21 먹물 연못(바로 위) ─────────────────────────
  function scenePond(c: Ctx, t: number) {
    const k = K();
    const age = t - k.s[21];
    c.fillStyle = POND;
    c.fillRect(0, 0, W, H);
    // 지난 봄 숲의 거꾸로 비친 그림 — 오프스크린에 그려 가로 띠마다 파문만큼 밀어 붙임
    const [cv, g2] = sheets.layer(c);
    g2.save();
    g2.translate(0, H);
    g2.scale(1, -1);
    sheets.springSky(g2, 220, 0.9);
    g2.restore();
    const s = c.canvas.width / W;
    const cx = W / 2;
    const cy = H / 2;
    c.save();
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.globalAlpha = 0.42;
    const band = Math.max(2, Math.round(4 * s));
    for (let y = 0; y < cv.height; y += band) {
      const dy = y / s - cy;
      // 파문: 중심에서 바깥으로 퍼지는 물결이 띠를 좌우로 민다(멀수록·오래될수록 약하게)
      let off = 0;
      for (let r = 0; r < 3; r++) {
        const R = (age - r * 0.35) * 260;
        if (R <= 0) continue;
        const d = Math.abs(Math.abs(dy) - R * 0.55);
        off += Math.exp(-d / 30) * 14 * Math.exp(-age * 0.9) * Math.sin(dy * 0.08 - age * 9);
      }
      off += Math.sin(y * 0.02 + t * 1.3) * 2;
      // 띠를 조금 넓게 늘려 그려 밀린 쪽 가장자리가 비지 않게
      const pad = 30 * s;
      c.drawImage(cv, 0, y, cv.width, band, off * s - pad, y, cv.width + pad * 2, band);
    }
    c.restore();
    // 먹물이 비친 빛을 눌러 어둡게(하늘색이 아니라 먹물 속의 숲으로)
    c.save();
    c.globalAlpha = 0.5;
    c.fillStyle = POND;
    c.fillRect(0, 0, W, H);
    c.restore();
    // 파문 고리(흰 선 — 붉은 원·방사선이 아님)
    c.save();
    c.strokeStyle = '#e9edf2';
    for (let r = 0; r < 3; r++) {
      const a = age - r * 0.35;
      if (a <= 0) continue;
      const R = a * 260;
      c.globalAlpha = 0.5 * Math.exp(-a * 1.1);
      c.lineWidth = 2.2 - r * 0.5;
      c.beginPath();
      c.ellipse(cx, cy, R, R * 0.92, 0, 0, TAU);
      c.stroke();
    }
    c.restore();
    // 떠 있는 꽃잎 하나
    const pf = petalStack('#ffffff', '#f0d2da', false);
    drawBlurred(c, pf, cx + Math.sin(t * 0.6) * 4, cy, 46, 0, 0.4 + age * 0.1, 1, 1);
  }

  // ── 22 솟구치는 꽃잎 ─────────────────────────────
  function sceneWind(c: Ctx, t: number) {
    const k = K();
    const τ = warped(t);
    const t0 = k.s[22];
    const g = c.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, '#dde6ec');
    g.addColorStop(1, WIND);
    c.fillStyle = g;
    c.fillRect(0, 0, W, H);
    // 옅은 구름 띠가 아래로 흘러 카메라가 올라가는 느낌
    c.save();
    for (let i = 0; i < 6; i++) {
      const y = ((hash(i * 3.3) * (H + 200) + (τ - t0) * 70) % (H + 200)) - 100;
      c.globalAlpha = 0.18;
      c.fillStyle = '#ffffff';
      c.beginPath();
      c.ellipse(hash(i * 7.1) * W, y, 260 + hash(i) * 200, 26, 0, 0, TAU);
      c.fill();
    }
    c.restore();
    // 바람 줄기 — 아래에서 위로 휘어 오르는 가는 흰 선
    c.save();
    c.strokeStyle = '#ffffff';
    c.lineCap = 'round';
    for (let i = 0; i < 9; i++) {
      const x0 = 80 + hash(i * 5.7) * (W - 160);
      const ph = ((τ - t0) * 0.55 + hash(i * 2.1)) % 1;
      c.globalAlpha = 0.35 * Math.sin(Math.PI * ph);
      c.lineWidth = 1.4;
      c.beginPath();
      for (let j = 0; j <= 20; j++) {
        const u = j / 20;
        const y = H + 60 - (ph * 1.6 - 0.3 + u * 0.35) * (H + 120);
        const x = x0 + Math.sin(u * 3 + i) * 40 + u * 60 * (hash(i) - 0.5);
        if (j) c.lineTo(x, y);
        else c.moveTo(x, y);
      }
      c.stroke();
    }
    c.restore();
    // 솟구치는 꽃잎 — 아래에서 위로, 처음엔 연못에서 한꺼번에
    const pf = petalStack('#fbf4f2', '#ecc3cf', false);
    const pb = petalStack('#f6d9e0', '#e3a9b9', true);
    const N = 90;
    for (let i = 0; i < N; i++) {
      const v = 160 + hash(i * 3.9) * 260;
      const span = H + 200;
      const born = t0 + hash(i * 1.3) * 1.2;
      if (τ < born) continue;
      const y = H + 80 - (((τ - born) * v + hash(i * 6.1) * span * 0.2) % span);
      const x = hash(i * 8.3) * W + Math.sin(τ * 1.4 + i) * 40;
      const z = hash(i * 2.7);
      const size = 14 + z * z * 36;
      const flip = Math.cos(τ * (1.5 + hash(i)) + i);
      c.globalAlpha = 0.6 + 0.4 * z;
      drawBlurred(c, flip > 0 ? pf : pb, x, y, size, z > 0.85 ? 2.5 : 0, τ * (hash(i) - 0.5) * 3 + i, Math.max(0.15, Math.abs(flip)), 1);
    }
    c.globalAlpha = 1;
  }

  // ── 23 끊긴 가지를 붓으로 잇기 ────────────────────
  const LEFT: Pt[] = kinkPath([[60, 470], [230, 420], [380, 430], [520, 388]], 3);
  const RIGHT: Pt[] = kinkPath([[760, 372], [900, 336], [1040, 352], [1230, 290]], 3);
  const JOIN: Pt[] = kinkPath([[520, 388], [600, 372], [680, 366], [760, 372]], 3);
  const JOIN_C: Pt = [640, 368];
  const TWIGS: Pt[][] = [
    [[230, 420], [210, 360], [236, 318]],
    [[380, 430], [430, 480], [470, 492]],
    [[900, 336], [880, 280], [900, 240]],
    [[1040, 352], [1090, 410]],
  ].map((p) => kinkPath(p as Pt[], 3));
  const BRUSH = { width: 22, color: COL.ink, seed: 61, bristles: 22, ink: 0.85, dry: 1.2 };
  let joinBleed: InkBleed | null = null;

  /**
   * 붓을 쥔 손 — 붓대 방향 좌표(+x = 붓끝에서 소매 쪽)로 그린다. 순서: 붓대 → 소매(금색 소맷부리) → 손.
   * 손은 붓대를 감아쥔 주먹 하나(살빛 + 가는 먹 선): 아래쪽에 손가락 마디 넷, 위쪽에 붓대를 누르는 엄지.
   */
  function hand(c: Ctx, tip: Pt, lift: number) {
    const ang = -1.15; // 붓대가 오른쪽 위로
    c.save();
    c.translate(tip[0], tip[1] - lift);
    c.rotate(ang);
    c.lineJoin = 'round';
    c.lineCap = 'round';
    // 붓대(대나무) + 붓털(먹을 머금어 끝이 뾰족)
    c.strokeStyle = COL.ink;
    c.lineWidth = 12;
    c.beginPath();
    c.moveTo(30, 0);
    c.lineTo(200, 0);
    c.stroke();
    c.strokeStyle = '#cdb27a';
    c.lineWidth = 8;
    c.stroke();
    c.fillStyle = COL.ink;
    c.beginPath();
    c.moveTo(36, -8);
    c.quadraticCurveTo(12, -7, 0, 0);
    c.quadraticCurveTo(12, 7, 36, 8);
    c.closePath();
    c.fill();
    // 소매 — 손목에서 오른쪽 위 화면 밖으로 넓어짐, 소맷부리 금색 프릴
    c.fillStyle = '#fbf8f1';
    c.strokeStyle = COL.ink;
    c.lineWidth = 2.2;
    c.beginPath();
    c.moveTo(168, -34);
    c.lineTo(440, -84);
    c.lineTo(440, 92);
    c.lineTo(168, 40);
    c.closePath();
    c.fill();
    c.stroke();
    c.lineWidth = 1.2;
    c.beginPath();
    c.moveTo(230, -10);
    c.quadraticCurveTo(320, 0, 420, -30);
    c.moveTo(240, 22);
    c.quadraticCurveTo(330, 34, 420, 40);
    c.stroke();
    c.fillStyle = '#eadb9e';
    c.lineWidth = 1.8;
    c.beginPath();
    c.moveTo(160, -36);
    for (let i = 0; i <= 6; i++) c.lineTo(166 + (i % 2) * 8, -36 + (i / 6) * 78);
    c.lineTo(188, 44);
    c.lineTo(188, -40);
    c.closePath();
    c.fill();
    c.stroke();
    // 주먹 — 손등에서 손가락이 붓대를 감아 아래로 말림
    c.fillStyle = '#f3dccb';
    c.strokeStyle = COL.ink;
    c.lineWidth = 1.8;
    c.beginPath();
    c.moveTo(164, -30);
    c.bezierCurveTo(138, -38, 112, -34, 100, -16);
    c.bezierCurveTo(92, -2, 94, 18, 104, 30);
    // 손가락 마디 넷(아래쪽 물결)
    for (let i = 0; i < 4; i++) {
      const x0 = 104 + i * 15;
      c.quadraticCurveTo(x0 + 7.5, 42 - i, x0 + 15, 31 - i * 0.5);
    }
    c.bezierCurveTo(170, 30, 170, 0, 164, -30);
    c.closePath();
    c.fill();
    c.stroke();
    // 손가락 사이 선
    c.lineWidth = 1.2;
    c.beginPath();
    for (let i = 1; i < 4; i++) {
      const x0 = 104 + i * 15;
      c.moveTo(x0, 31);
      c.quadraticCurveTo(x0 - 2, 22, x0 + 3, 12);
    }
    c.stroke();
    // 엄지 — 붓대 위쪽을 눌러 붓끝 쪽으로
    c.lineWidth = 1.8;
    c.beginPath();
    c.moveTo(140, -30);
    c.bezierCurveTo(124, -26, 104, -18, 92, -8);
    c.bezierCurveTo(88, -4, 92, 2, 98, 0);
    c.bezierCurveTo(112, -8, 130, -14, 146, -16);
    c.stroke();
    c.fill();
    c.restore();
  }

  function sceneJoin(c: Ctx, t: number, video: HTMLVideoElement | null) {
    const k = K();
    const t0 = k.s[23];
    const tEnd = k.s[24];
    sheets.paper(c);
    sheets.grain(c, 0.5);
    // 시간표: 손이 들어옴 → 잇기 → 번짐(영상) → 붓끝 먹 방울
    const inEnd = t0 + 0.8;
    const joinEnd = Math.min(t0 + 5.4, tEnd - 6.5);
    const bleed0 = joinEnd + 0.5;
    const drop0 = tEnd - 2.4;
    // 끊긴 가지(양쪽)와 잔가지·봉오리
    brushStrokeCached(c, 'mh-bridge-L', LEFT, { ...BRUSH, press: (u) => lerp(1, 0.75, u), head: 0.5 });
    brushStrokeCached(c, 'mh-bridge-R', RIGHT, { ...BRUSH, seed: 62, press: (u) => lerp(0.8, 0.3, u), head: 0.2 });
    TWIGS.forEach((p, i) => brushStrokeCached(c, `mh-bridge-T${i}`, p, { ...BRUSH, width: 7, seed: 70 + i, bristles: 8, press: (u) => lerp(1, 0.2, u), head: 0 }));
    for (const [x, y] of [[236, 318], [470, 492], [900, 240], [1090, 410]] as const) flower(c, WHITE_PLUM, x, y, 18, 0.14, x * 0.01, 0.2);
    // 잇는 획 — 붓끝이 점 사이까지 매끄럽게
    const prog = easeOutCubic(clamp((t - inEnd) / (joinEnd - inEnd)));
    let tip: Pt = JOIN[0];
    if (prog > 0) tip = prog >= 1 ? (brushStrokeCached(c, 'mh-bridge-J', JOIN, { ...BRUSH, seed: 63, press: () => 0.9, head: 0.3 }), JOIN[JOIN.length - 1]) : brushStroke(c, JOIN, { ...BRUSH, seed: 63, press: () => 0.9, head: 0.3 }, prog);

    // 번짐 속 원본 영상 — 얼굴을 번짐 가운데(이은 자리)에 맞춤
    if (t > bleed0) {
      if (!joinBleed)
        joinBleed = new InkBleed({ seed: 9, res: 240, rough: 9, fiber: 7 }, (g, w, h) => {
          g.beginPath();
          g.arc((JOIN_C[0] / W) * w, (JOIN_C[1] / H) * h, 3, 0, TAU);
          g.fill();
        });
      const r = 2 + 40 * easeOutCubic(clamp((t - bleed0) / Math.max(1, drop0 - bleed0)));
      const [cv, g2] = sheets.layer(c);
      // 번짐이 다 퍼지면 위아래 약 500·좌우 약 510까지 — 영상이 그보다 넉넉히 덮어야 번짐 위쪽에 영상 없는 빈 띠(곧은 윗변)가 안 생긴다
      // (470일 때 윗변이 번짐 안에 걸려 비어 보였다, 2026-12-07 사용자)
      const fh = 640;
      const fw = fh * 1.1;
      if (!sheets.footage(g2, video, JOIN_C[0] - fw / 2, JOIN_C[1] - fh / 2, fw, fh)) {
        g2.fillStyle = '#cbbbe0';
        g2.fillRect(0, 0, W, H);
        g2.fillStyle = '#ffffff';
        setFont(g2, 20, fonts.ui, 700);
        g2.textAlign = 'center';
        g2.fillText('(원본 영상 자리 — 재생하면 보입니다)', JOIN_C[0], JOIN_C[1]);
      } else {
        // 영상 둘레는 한지 빛으로 녹임
        g2.save();
        g2.globalCompositeOperation = 'destination-over';
        g2.fillStyle = '#d9cfd8';
        g2.fillRect(0, 0, W, H);
        g2.restore();
      }
      joinBleed.clip(g2, 0, 0, W, H, r);
      c.save();
      c.setTransform(1, 0, 0, 1, 0, 0);
      c.drawImage(cv, 0, 0);
      c.restore();
      joinBleed.draw(c, 0, 0, W, H, r, { color: COL.ink, core: 0, edge: 0.75, edgeWidth: 1.8 });
    }

    // 손: 들어와서 붓끝을 획 머리에 대고 따라가다, 다 이은 뒤 살짝 들어 번짐 위에 머묾
    const enter = easeOutCubic(clamp((t - t0) / 0.8));
    const lift = 14 + 60 * easeOutCubic(clamp((t - joinEnd) / 1.2)) + 6 * Math.sin(t * 1.3);
    const hp: Pt = prog >= 1 ? [lerp(tip[0], JOIN_C[0] + 30, clamp((t - joinEnd) / 1.5)), tip[1]] : tip;
    const off = (1 - enter) * 500;
    hand(c, [hp[0] + off * 0.5, hp[1] - off], prog > 0 ? 0 + (prog >= 1 ? lift : 0) : 30 * (1 - enter) + 4);

    // 붓끝에 맺히는 먹 한 방울(빈 2초) — 킥 직전에 떨어지기 시작
    if (t > drop0) {
      const tipNow: Pt = [hp[0] + off * 0.5, hp[1] - off - (prog >= 1 ? lift : 0)];
      const grow = easeOutCubic(clamp((t - drop0) / 2));
      const fall = easeInCubic(clamp((t - (tEnd - 0.25)) / 0.25));
      const r = 3 + 9 * grow;
      c.fillStyle = COL.ink;
      c.beginPath();
      const dy = r * 1.1 + fall * 200;
      c.moveTo(tipNow[0], tipNow[1] + 2);
      c.quadraticCurveTo(tipNow[0] + r, tipNow[1] + dy - r * 0.2, tipNow[0], tipNow[1] + dy + r);
      c.quadraticCurveTo(tipNow[0] - r, tipNow[1] + dy - r * 0.2, tipNow[0], tipNow[1] + 2);
      c.fill();
      // 맺힌 방울의 빛
      c.fillStyle = 'rgba(255,255,255,0.5)';
      c.beginPath();
      c.arc(tipNow[0] - r * 0.3, tipNow[1] + dy, r * 0.25, 0, TAU);
      c.fill();
    }
  }

  function draw(c: Ctx, t: number, index: number, video: HTMLVideoElement | null) {
    if (index === 20) sceneSlow(c, t);
    else if (index === 21) scenePond(c, t);
    else if (index === 22) sceneWind(c, t);
    else sceneJoin(c, t, video);
  }

  return { draw };
}
