// 1절 B — 옷 입히기 게임 → 화장 → 하프 트윈 → 외출 준비 → 텅 빈 화면의 작은 아야 → 화면 가득 → 사진 부스 카운트다운 (스토리보드 18~26)
import { TAU, clamp, hash, setFont } from '../../engine';
import { HEART_CHEST, STAND, drawAya, jointAt, walk } from './aya';
import {
  BEAT,
  COL,
  type Ctx,
  H,
  type Kit,
  type SceneFn,
  W,
  bow,
  corner,
  easeIn,
  easeOut,
  heart,
  kick,
  misText,
  paper,
  parasol,
  popIn,
  sparkle,
  stickerText,
  win,
  zoomAt,
} from './kit';

/** 사진 부스 틀(체크 바닥 + 검은 틀 + 원본 화면) — 카운트다운·후렴1 첫 컷이 같이 쓴다. 틀 안 영역을 돌려준다 */
export function boothFrame(c: Ctx, K: Kit, video: HTMLVideoElement | null, t: number): [number, number, number, number] {
  c.fillStyle = COL.soft;
  c.fillRect(0, 0, W, H);
  c.fillStyle = COL.cream;
  for (let y = 0; y < H; y += 60) for (let x = (y / 60) % 2 ? 0 : 60; x < W; x += 120) c.fillRect(x, y, 60, 60);
  const fx = 300;
  const fy = 46;
  const fw = 680;
  const fh = 500;
  c.fillStyle = COL.ink;
  c.beginPath();
  c.roundRect(fx - 24, fy - 24, fw + 48, fh + 48, 32);
  c.fill();
  c.save();
  c.beginPath();
  c.roundRect(fx, fy, fw, fh, 18);
  c.clip();
  K.footage(c, video, fx, fy, fw, fh, 1.05 + 0.02 * Math.sin(t * 0.8));
  c.restore();
  // 틀 아래 단추 셋(장식)
  for (let i = 0; i < 3; i++) {
    c.fillStyle = [COL.pink, COL.white, COL.lav][i];
    c.beginPath();
    c.arc(fx + fw / 2 - 60 + i * 60, fy + fh + 12, 7, 0, TAU);
    c.fill();
  }
  return [fx, fy, fw, fh];
}

export function scenesVerse1B(K: Kit): Record<string, SceneFn> {
  const F = K.fonts;

  /** 옷 아이콘 */
  function dress(c: Ctx, x: number, y: number, s: number, body: string, collar: string | null) {
    c.fillStyle = body;
    c.strokeStyle = COL.ink;
    c.lineWidth = 4;
    c.lineJoin = 'round';
    c.beginPath();
    c.moveTo(x - s * 0.28, y - s * 0.5);
    c.lineTo(x + s * 0.28, y - s * 0.5);
    c.lineTo(x + s * 0.24, y - s * 0.1);
    c.lineTo(x + s * 0.55, y + s * 0.5);
    c.lineTo(x - s * 0.55, y + s * 0.5);
    c.lineTo(x - s * 0.24, y - s * 0.1);
    c.closePath();
    c.fill();
    c.stroke();
    if (collar) {
      c.fillStyle = collar;
      c.beginPath();
      c.moveTo(x - s * 0.3, y - s * 0.5);
      c.lineTo(x + s * 0.3, y - s * 0.5);
      c.lineTo(x, y - s * 0.18);
      c.closePath();
      c.fill();
      c.stroke();
      bow(c, x, y - s * 0.16, s * 0.1, COL.lav);
    }
  }

  /** 옷장 문이 열리며 옷 입히기 게임 — 옷걸이가 박마다 넘어가고 세일러 원피스 ✓ */
  const dressGame: SceneFn = (c, f) => {
    paper(c, COL.soft, { key: 'dressGame', color: COL.white, k: () => 0.3 });
    corner(c, F, COL.ink, '02 — VERSE B', 'きせかえ');
    const [ix, iy, iw, ih] = win(c, F, 70, 70, 440, 540, 'きせかえ ▸ アヤ', { bar: COL.pink });
    c.save();
    c.beginPath();
    c.rect(ix, iy, iw, ih);
    c.clip();
    c.fillStyle = COL.cream;
    c.fillRect(ix, iy, iw, ih);
    drawAya(c, K, ix + iw / 2, iy + ih - 20, 450, STAND, f.t, { groove: 0.5 });
    c.restore();
    // 옷걸이 카드 — 박마다 하나씩 왼쪽으로
    const items: [string, string | null, string][] = [
      [COL.pink, null, 'ピンク'],
      [COL.ink, null, 'くろ'],
      [COL.lav, null, 'ラベンダー'],
      [COL.white, COL.yellow, 'セーラー'],
    ];
    const steps = Math.min(Math.floor(f.age / BEAT), 7);
    const fb = f.age / BEAT - Math.floor(f.age / BEAT);
    const slide = steps >= 7 ? 0 : easeOut(fb / 0.3);
    const sel = (steps % 4 + 4) % 4;
    const cx = 860;
    // 행거 봉 — 창 오른쪽만
    c.save();
    c.beginPath();
    c.rect(545, 0, W - 545, H);
    c.clip();
    c.strokeStyle = COL.ink;
    c.lineWidth = 8;
    c.beginPath();
    c.moveTo(560, 150);
    c.lineTo(1230, 150);
    c.stroke();
    for (let k = -2; k <= 2; k++) {
      const idx = (((steps + k) % 4) + 4) % 4;
      const x = cx + (k + 1 - slide) * 230;
      const [body, collar, name] = items[idx];
      const focus = k === 0;
      c.save();
      c.translate(x, 150);
      c.rotate(Math.sin(f.t * 4 + k) * 0.04);
      c.strokeStyle = COL.ink;
      c.lineWidth = 4;
      c.beginPath();
      c.arc(0, -8, 12, Math.PI, TAU);
      c.moveTo(0, 4);
      c.lineTo(-70, 40);
      c.lineTo(70, 40);
      c.closePath();
      c.stroke();
      dress(c, 0, 150, focus ? 210 : 170, body, collar);
      setFont(c, 22, F.dot);
      c.fillStyle = COL.ink;
      c.textAlign = 'center';
      c.fillText(name, 0, 290);
      c.textAlign = 'left';
      c.restore();
    }
    c.restore();
    // 선택 테
    c.strokeStyle = COL.hot;
    c.lineWidth = 6;
    c.setLineDash([14, 10]);
    c.lineDashOffset = -f.t * 40;
    c.beginPath();
    c.roundRect(cx - 130, 120, 260, 330, 20);
    c.stroke();
    c.setLineDash([]);
    if (steps >= 7 || (sel === 3 && f.age > 5.5 * BEAT)) {
      const dt = f.age - 7 * BEAT;
      const s = popIn(dt / 0.2);
      c.save();
      c.translate(cx + 110, 170);
      c.scale(s, s);
      c.fillStyle = COL.hot;
      c.beginPath();
      c.arc(0, 0, 44, 0, TAU);
      c.fill();
      c.strokeStyle = COL.white;
      c.lineWidth = 12;
      c.lineCap = 'round';
      c.beginPath();
      c.moveTo(-20, 0);
      c.lineTo(-4, 18);
      c.lineTo(22, -16);
      c.stroke();
      c.restore();
    }
    // 옷장 문 — 처음 0.45초에 양옆으로 열림
    const open = easeOut(f.age / 0.45);
    if (open < 1) {
      for (const side of [-1, 1]) {
        const x0 = side < 0 ? -W / 2 * open : W / 2 + (W / 2) * open;
        c.fillStyle = COL.pink;
        c.fillRect(x0, 0, W / 2, H);
        c.strokeStyle = COL.ink;
        c.lineWidth = 8;
        c.strokeRect(x0 + 30, 30, W / 2 - 60, H - 60);
        heart(c, side < 0 ? x0 + W / 2 - 50 : x0 + 50, H / 2, 22, COL.white, 0, COL.ink, 4);
      }
    }
  };

  /** 화장 팔레트 — 박마다 색칸을 톡, 볼터치가 쌓인다 */
  const makeup: SceneFn = (c, f) => {
    paper(c, COL.soft, { key: 'makeup', color: COL.pink, k: (x, y) => 0.08 + 0.4 * clamp((x - 640) / 640) * (y / H) });
    corner(c, F, COL.ink, '02 — VERSE B', 'MAKE UP');
    const x = 900;
    const ground = 1650;
    const h = 1600;
    drawAya(c, K, x, ground, h, { ...STAND, head: 0.08 }, f.t, { groove: 0.4 });
    const head = jointAt(K, x, ground, h, { ...STAND, head: 0.08 }, f.t, 'head', { groove: 0.4 });
    const nb = Math.floor(f.age / BEAT);
    const blush = clamp((nb + 1) / 6);
    c.save();
    c.globalAlpha = 0.25 + 0.45 * blush;
    c.fillStyle = COL.pink;
    for (const s of [-1, 1]) {
      c.beginPath();
      c.ellipse(head[0] + s * h * 0.032, head[1] + h * 0.018, h * 0.016, h * 0.009, 0, 0, TAU);
      c.fill();
    }
    c.restore();
    // 콤팩트
    const cx = 330;
    const cy = 360;
    c.fillStyle = COL.ink;
    c.beginPath();
    c.ellipse(cx + 8, cy + 10, 250, 200, 0, 0, TAU);
    c.fill();
    c.fillStyle = COL.white;
    c.beginPath();
    c.ellipse(cx, cy, 250, 200, 0, 0, TAU);
    c.fill();
    c.strokeStyle = COL.ink;
    c.lineWidth = 6;
    c.stroke();
    const pans = ['#ff9cc2', '#ff6fa5', '#f7c6d9', '#c9a8e8', '#ffd1b3', '#e86a9a'];
    pans.forEach((col, i) => {
      const px = cx - 150 + (i % 3) * 150;
      const py = cy - 70 + Math.floor(i / 3) * 140;
      const on = nb % 6 === i;
      const dt = f.age - nb * BEAT;
      const press = on ? kick(dt, 0.12) : 0;
      c.fillStyle = col;
      c.beginPath();
      c.ellipse(px, py, 58 - press * 6, 52 - press * 6, 0, 0, TAU);
      c.fill();
      c.lineWidth = 4;
      c.stroke();
      if (on) {
        // 붓이 톡
        c.save();
        c.translate(px + 30, py - 40 - 30 * (1 - clamp(dt / 0.1)));
        c.rotate(0.6);
        c.fillStyle = COL.ink;
        c.fillRect(-8, -110, 16, 90);
        c.fillStyle = col;
        c.beginPath();
        c.ellipse(0, -12, 16, 26, 0, 0, TAU);
        c.fill();
        c.stroke();
        c.restore();
        sparkle(c, px - 40, py - 40, 18 * (1 - clamp(dt / 0.35)), COL.ink);
      }
    });
    // 볼터치 게이지
    setFont(c, 22, F.dot);
    c.fillStyle = COL.ink;
    c.fillText('チーク', 120, 620);
    c.strokeStyle = COL.ink;
    c.lineWidth = 4;
    c.strokeRect(210, 600, 300, 26);
    c.fillStyle = COL.pink;
    c.fillRect(213, 603, 294 * blush, 20);
  };

  /** 머리 확대(3/4) — 리본이 「キュッ」 묶이고 트윈테일이 튀어나옴 */
  const hairTie: SceneFn = (c, f) => {
    paper(c, COL.paper, { key: 'hairTie', color: COL.soft, k: (x, y) => 0.2 + 0.6 * clamp(1 - Math.hypot(x - 640, y - 300) / 700) });
    corner(c, F, COL.ink, '02 — VERSE B', 'HALF TWIN');
    const tie = K.chunk(7, 1);
    const dt = f.t - tie;
    const x = 640;
    const ground = 2080;
    const h = 1950;
    const pose = { ...STAND, face: 0.5, head: -0.05 };
    drawAya(c, K, x, ground, h, pose, f.t, { groove: 0.35 });
    const head = jointAt(K, x, ground, h, pose, f.t, 'head', { groove: 0.35 });
    if (dt >= -0.1) {
      const k = kick(dt, 0.18);
      for (const s of [-1, 1]) {
        const bx = head[0] + s * h * 0.075 * (s < 0 ? 0.75 : 1);
        const by = head[1] - h * 0.035;
        bow(c, bx, by, h * 0.03 * (1 + 0.5 * k), COL.ink, s * 0.25);
        // 튀는 선(평행한 짧은 선 — 방사선이 아니다)
        c.strokeStyle = COL.pink;
        c.lineWidth = 7;
        c.lineCap = 'round';
        c.globalAlpha = clamp(1 - dt / 0.5);
        for (let i = 0; i < 3; i++) {
          c.beginPath();
          c.moveTo(bx + s * (80 + i * 6), by - 50 + i * 40);
          c.lineTo(bx + s * (130 + i * 6 + 60 * easeOut(dt / 0.3)), by - 50 + i * 40);
          c.stroke();
        }
        c.globalAlpha = 1;
      }
      const s = popIn(dt / 0.18);
      c.save();
      c.translate(head[0] + h * 0.15, head[1] - h * 0.11);
      c.rotate(0.12);
      c.scale(s, s);
      stickerText(c, 'キュッ', -90, 30, 92, F.pop, COL.hot, COL.white);
      c.restore();
    }
  };

  /** 트윈테일 끝이 돌돌 — 손그림 화살표 */
  const curl: SceneFn = (c, f) => {
    paper(c, COL.paper);
    c.strokeStyle = COL.soft;
    c.lineWidth = 1.5;
    c.beginPath();
    for (let x = 40; x < W; x += 40) {
      c.moveTo(x, 0);
      c.lineTo(x, H);
    }
    for (let y = 40; y < H; y += 40) {
      c.moveTo(0, y);
      c.lineTo(W, y);
    }
    c.stroke();
    corner(c, F, COL.ink, '02 — VERSE B', 'くるっ');
    const x = 470;
    const ground = 720;
    const h = 640;
    drawAya(c, K, x, ground, h, { ...STAND, face: 0.15, la: [-0.3, 0.2] }, f.t);
    // 오른쪽 꼬리 끝 둘레로 돌돌 말리는 연필 화살표
    const cx = x + h * 0.13;
    const cy = ground - h * 0.47;
    const p = easeOut(f.age / 1.1);
    const turns = 2.2;
    c.strokeStyle = COL.hot;
    c.lineWidth = 7;
    c.lineCap = 'round';
    c.lineJoin = 'round';
    c.beginPath();
    const N = 90;
    let lx = 0;
    let ly = 0;
    let la = 0;
    for (let i = 0; i <= N * p; i++) {
      const u = i / N;
      const a = -Math.PI / 2 + u * turns * TAU;
      const r = 150 - u * 110;
      lx = cx + 170 + Math.cos(a) * r + u * -40;
      ly = cy - 40 + Math.sin(a) * r * 0.8 + u * 120;
      la = a;
      if (i === 0) c.moveTo(lx, ly);
      else c.lineTo(lx, ly);
    }
    c.stroke();
    if (p > 0.05) {
      const dx = -Math.sin(la);
      const dy = Math.cos(la) * 0.8;
      const n = Math.hypot(dx, dy);
      const ux = dx / n;
      const uy = dy / n;
      c.beginPath();
      c.moveTo(lx + ux * 6, ly + uy * 6);
      c.lineTo(lx - ux * 26 - uy * 18, ly - uy * 26 + ux * 18);
      c.moveTo(lx + ux * 6, ly + uy * 6);
      c.lineTo(lx - ux * 26 + uy * 18, ly - uy * 26 - ux * 18);
      c.stroke();
    }
    const tp = clamp((f.age - 0.5) / 0.3);
    if (tp > 0) {
      c.save();
      c.globalAlpha = tp;
      c.translate(900, 250);
      c.rotate(-0.1);
      setFont(c, 90, F.hand);
      c.fillStyle = COL.ink;
      c.fillText('くるっ', 0, 0);
      c.restore();
      sparkle(c, 1150, 190, 22 * (0.8 + 0.2 * Math.sin(f.t * 8)), COL.hot);
    }
  };

  /** 「おでかけ準備 100%」 배지가 뒤집히며 열림 */
  const badge: SceneFn = (c, f) => {
    paper(c, COL.pink, { key: 'badge', color: COL.hot, step: 14, k: (x, y) => 0.15 + 0.4 * (Math.hypot(x - 640, y - 330) / 700) });
    corner(c, F, COL.ink, '02 — VERSE B', 'UNLOCK');
    const a = f.age;
    const flip = clamp(a / 0.4);
    const sx = Math.cos(Math.PI * (1 - flip));
    const front = sx > 0;
    c.save();
    c.translate(W / 2, 320 + 8 * Math.sin(f.t * 2.5));
    c.scale(Math.max(0.02, Math.abs(sx)) * (1 + 0.06 * kick(a - 0.4, 0.15)), 1);
    // 리본 꼬리
    c.fillStyle = COL.ink;
    for (const s of [-1, 1]) {
      c.beginPath();
      c.moveTo(s * 40, 120);
      c.lineTo(s * 110, 300);
      c.lineTo(s * 70, 280);
      c.lineTo(s * 50, 320);
      c.lineTo(s * 0, 140);
      c.fill();
    }
    heart(c, 0, 20, 230, COL.ink);
    heart(c, -8, 10, 200, front ? COL.white : COL.soft);
    if (front) {
      setFont(c, 34, F.dot);
      c.fillStyle = COL.ink;
      c.textAlign = 'center';
      c.fillText('おでかけ準備', -8, -30);
      misText(c, '100%', -8 - 120, 80, 96, F.pop, COL.hot, COL.ink, 5);
      c.textAlign = 'left';
    } else {
      heart(c, -8, 10, 90, COL.pink);
    }
    c.restore();
    for (let i = 0; i < 6; i++) {
      const ang = (i / 6) * TAU + 0.3 + f.t * 0.6;
      const r = 330 + 20 * Math.sin(f.t * 3 + i);
      sparkle(c, W / 2 + Math.cos(ang) * r, 330 + Math.sin(ang) * r * 0.62, (14 + 8 * hash(i)) * clamp((a - 0.35) / 0.2), i % 2 ? COL.white : COL.ink);
    }
  };

  /** 텅 빈 넓은 화면 — 작은 아야가 양산 들고 옆모습으로 걸음(여백) */
  const parasolWalk: SceneFn = (c, f) => {
    paper(c, COL.paper);
    corner(c, F, COL.ink, '02 — VERSE B', 'ぼっち', 0.5);
    const ground = 520;
    c.strokeStyle = COL.ink;
    c.lineWidth = 2;
    c.beginPath();
    c.moveTo(0, ground);
    c.lineTo(W, ground);
    c.stroke();
    const h = 170;
    // 한 박에 한 걸음 — 한 바퀴(두 걸음)에 몸 0.8배만큼 간다
    const ph = (f.age / (2 * BEAT)) * TAU;
    const x = 330 + (ph / TAU) * h * 0.8;
    // 양산 든 팔은 걸음에 따라 흔들지 않고 어깨 앞에 고정(사용자 지적 39초) — 다른 팔만 걸음에 맞춰 흔든다
    // 지나온 자리에 작은 하트 발자국
    for (let i = 0; i < 12; i++) {
      const fx = 330 + i * h * 0.4;
      if (fx > x - 30) break;
      heart(c, fx, ground + 14 + (i % 2) * 8, 5, COL.pink);
    }
    const pose = { ...walk(ph), ra: [0.4, 1.45] as [number, number] };
    const hand = jointAt(K, x, ground, h, pose, f.t, 'rhand', { groove: 0 });
    // 손잡이는 손에, 양산은 늘 같은 기울기 — 걸음의 위아래만 따라간다
    parasol(c, hand[0], hand[1], h * 0.75, COL.pink, COL.ink, -0.12);
    drawAya(c, K, x, ground, h, pose, f.t, { groove: 0 });
    // 멀리 떠 있는 하트 풍선 하나
    const by = 200 + 10 * Math.sin(f.t * 1.5);
    c.strokeStyle = COL.ink;
    c.lineWidth = 1.5;
    c.beginPath();
    c.moveTo(1040, by + 26);
    c.quadraticCurveTo(1050 + 8 * Math.sin(f.t * 2), by + 70, 1036, by + 120);
    c.stroke();
    heart(c, 1040, by, 24, COL.soft, 0.1, COL.ink, 2);
  };

  /** 줌 펀치 → 화면 가득 아야 + 「幸せ」 */
  const happy: SceneFn = (c, f) => {
    const z = 1 + 0.08 * Math.exp(-f.age * 9);
    zoomAt(c, z, W / 2, H / 2, () => {
      paper(c, COL.soft, { key: 'happy', color: COL.pink, step: 14, k: (x, y) => 0.1 + 0.45 * (1 - y / H) * clamp(x / W) });
      corner(c, F, COL.ink, '02 — VERSE B', 'HAPPY');
      c.save();
      c.translate(80, 470);
      c.rotate(-0.06);
      misText(c, '幸せ', 0, 0, 330, F.pop, COL.white, COL.pink, 10);
      c.restore();
      for (let i = 0; i < 10; i++) {
        const u = (f.age * 0.5 + hash(i * 7)) % 1;
        heart(c, 120 + hash(i * 3 + 1) * 1040, H + 30 - u * (H + 60), 14 + 18 * hash(i * 5), i % 3 ? COL.pink : COL.white, Math.sin(u * 6 + i) * 0.3);
      }
      drawAya(c, K, 830, 1180, 1100, HEART_CHEST, f.t);
    });
  };

  /** 사진 부스 — 「3·2·1」 박마다 */
  const countdown: SceneFn = (c, f) => {
    const [fx, fy, fw] = boothFrame(c, K, f.video, f.t);
    corner(c, F, COL.ink, '02 — CHORUS IN', 'PHOTO 1/4');
    const marks: [number, string][] = [
      [K.bar(28), '3'],
      [K.bar(28.25), '2'],
      [K.bar(28.5), '1'],
      [K.bar(28.75), 'SMILE!'],
    ];
    let cur = 'READY?';
    let at = f.span.start;
    for (const [t, s] of marks) {
      if (f.t >= t) {
        cur = s;
        at = t;
      }
    }
    const dt = f.t - at;
    const s = popIn(dt / 0.14);
    c.save();
    c.translate(fx + fw + 150, 300);
    c.scale(s, s);
    if (cur.length === 1) misText(c, cur, -70, 80, 230, F.pop, COL.ink, COL.pink, 8);
    else {
      setFont(c, 40, F.dot);
      c.fillStyle = COL.ink;
      c.textAlign = 'center';
      c.fillText(cur, 0, 10);
      c.textAlign = 'left';
    }
    c.restore();
    // 틀 위쪽 빨간 점 대신 분홍 녹화 점(천천히 숨)
    c.fillStyle = COL.pink;
    c.beginPath();
    c.arc(fx + 30, fy + 30, 10 + 3 * Math.sin(f.t * 6), 0, TAU);
    c.fill();
    // 셔터 직전 틀 테두리가 하얘짐(틀 안만)
    const pre = easeIn((f.age - (f.dur - 0.2)) / 0.2);
    if (pre > 0) {
      c.fillStyle = COL.white;
      c.globalAlpha = pre * 0.5;
      c.fillRect(fx, fy, fw, 500);
      c.globalAlpha = 1;
    }
  };

  return { dressGame, makeup, hairTie, curl, badge, parasol: parasolWalk, happy, countdown };
}

