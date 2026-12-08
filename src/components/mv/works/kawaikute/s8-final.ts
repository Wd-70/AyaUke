// 드롭(리듬 게임) → 후렴3 앞(목소리만 — 원본 크게, 광택 하트가 긴 고음에 부풀었다 터짐) → 후렴3 몰아 보기(쌓이는 스티커) → 아웃트로(풀밭·마지막 포즈·제목·스티커 떼기)
// 스토리보드 95~114
import { TAU, clamp, hash, lerp, setFont } from '../../engine';
import { CHORUS_ARMS, HEART_UP, KISS, WAVE, armsFrom, drawAya } from './aya';
import {
  BEAT,
  COL,
  type Ctx,
  H,
  type Kit,
  type SceneFn,
  type SceneFrame,
  W,
  bounce,
  bow,
  bubble,
  corner,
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
} from './kit';
import { effortPanels, gachaScene, grassField, hexChart } from './s3-chorus1';
import { boothFrame } from './s2-verse1b';
import { pixelGame } from './s4-inter';

/** 후렴3 앞 원본 화면 자리 */
const VX = 190;
const VY = 60;
const VW = 900;
const VH = 506;

export function scenesFinal(K: Kit): Record<string, SceneFn> {
  const F = K.fonts;

  // ── 드롭 — 리듬 게임 ──

  /** 노트는 「FULL COMBO」 컷 직전 박까지만 — 마지막 노트가 판정선에 닿은 다음 박에 FULL COMBO(사용자 지적 174초: 노트가 남았는데 떴다) */
  function rhythmGame(c: Ctx, f: SceneFrame, withAya: boolean, hideCombo = false): number {
    const lastT = K.start('fullCombo') + 0.01;
    c.fillStyle = COL.ink;
    c.fillRect(0, 0, W, H);
    corner(c, F, COL.gray, '08 — DROP', 'RHYTHM', 0.7);
    const t0 = K.start('rhythm');
    if (withAya) {
      c.save();
      c.globalAlpha = 0.95;
      drawAya(c, K, 980, 720, 640, { ...armsFrom(CHORUS_ARMS, f.t, t0), face: 0.5 }, f.t);
      c.restore();
    }
    const lx = withAya ? 230 : 440;
    const lw = 100;
    const jy = 560;
    const speed = 620;
    // 레인
    for (let i = 0; i < 4; i++) {
      c.fillStyle = i % 2 ? '#2a2530' : '#332c3a';
      c.fillRect(lx + i * lw, 0, lw, H);
    }
    c.strokeStyle = COL.pink;
    c.lineWidth = 6;
    c.beginPath();
    c.moveTo(lx - 10, jy);
    c.lineTo(lx + 4 * lw + 10, jy);
    c.stroke();
    const b0 = Math.ceil((t0 - K.phase()) / BEAT);
    const bNow = Math.floor((f.t - K.phase()) / BEAT);
    for (let b = Math.max(b0, bNow - 2); b <= bNow + 4; b++) {
      const tb = K.phase() + b * BEAT;
      if (tb > lastT) continue;
      const lane = Math.floor(hash(b * 7) * 4);
      const y = jy - (tb - f.t) * speed;
      const x = lx + lane * lw + lw / 2;
      if (f.t < tb) {
        if (y > -60) heart(c, x, y, 30, b % 4 === 0 ? COL.hot : COL.pink, 0, COL.white, 3);
      } else {
        const dt = f.t - tb;
        if (dt < 0.35) {
          // 레인만 밝아짐(화면 전체가 아님)
          c.fillStyle = `rgba(255,111,165,${0.35 * (1 - dt / 0.35)})`;
          c.fillRect(lx + lane * lw, 0, lw, jy);
          c.save();
          c.globalAlpha = 1 - dt / 0.35;
          setFont(c, 26, F.dot);
          c.fillStyle = COL.white;
          c.textAlign = 'center';
          c.fillText('PERFECT', x, jy - 70 - dt * 60);
          c.textAlign = 'left';
          c.restore();
          sparkle(c, x, jy, 30 * (1 - dt / 0.35), COL.white);
        }
      }
    }
    const bLast = Math.floor((lastT - K.phase()) / BEAT);
    const combo = Math.max(0, Math.min(bNow, bLast) - b0 + 1);
    if (hideCombo) return combo;
    const cd = f.t - (K.phase() + bNow * BEAT);
    c.save();
    c.textAlign = 'center';
    const cx = withAya ? 760 : 1060;
    setFont(c, 24, F.dot);
    c.fillStyle = COL.gray;
    c.fillText('COMBO', cx, 250);
    // 마지막 노트 뒤로는 숫자가 박에 튀지 않는다(튀면 계속 세는 것처럼 보임 — 사용자 지적)
    const sz = (withAya ? 120 : 90) * (1 + (bNow <= bLast ? 0.15 * kick(cd, 0.1) : 0));
    setFont(c, sz, F.pop);
    c.fillStyle = COL.pink;
    c.fillText(String(combo), cx, 250 + sz);
    c.restore();
    return combo;
  }

  const rhythm: SceneFn = (c, f) => rhythmGame(c, f, false);
  const combo: SceneFn = (c, f) => rhythmGame(c, f, true);

  /** 「FULL COMBO」 → 화면이 다음 장면의 원본 자리로 줄어듦 */
  const fullCombo: SceneFn = (c, f) => {
    const shrink = easeIn((f.age - (f.dur - 0.55)) / 0.55);
    c.fillStyle = COL.ink;
    c.fillRect(0, 0, W, H);
    c.save();
    c.translate(lerp(0, VX, shrink), lerp(0, VY, shrink));
    c.scale(lerp(1, VW / W, shrink), lerp(1, VH / H, shrink));
    c.beginPath();
    c.rect(0, 0, W, H);
    c.clip();
    // FULL COMBO가 뜨면 콤보 숫자는 지우고 글자 아래에 최종 콤보로 정리한다
    const total = rhythmGame(c, f, true, true);
    c.fillStyle = 'rgba(29,26,31,0.55)';
    c.fillRect(0, 0, W, H);
    const word = 'FULL COMBO';
    setFont(c, 120, F.pop);
    let x = W / 2 - c.measureText(word).width / 2;
    for (let i = 0; i < word.length; i++) {
      const ch = word[i];
      const w = c.measureText(ch).width;
      const dt = f.age - 0.05 - i * 0.05;
      if (dt >= 0) {
        const s = popIn(dt / 0.15);
        c.save();
        c.translate(x + w / 2, 330);
        c.scale(s, s);
        misText(c, ch, -w / 2, 40, 120, F.pop, COL.white, COL.pink, 6);
        c.restore();
      }
      x += w;
    }
    const tail = clamp((f.age - 0.6) / 0.2);
    if (tail > 0) {
      c.globalAlpha = tail;
      setFont(c, 40, F.dot);
      c.fillStyle = COL.pink;
      c.textAlign = 'center';
      c.fillText(`${total} COMBO`, W / 2, 440);
      c.textAlign = 'left';
      c.globalAlpha = 1;
    }
    c.restore();
  };

  // ── 후렴3 앞 — 목소리만 ──

  function voice(c: Ctx, f: SceneFrame, dim = 0) {
    c.fillStyle = COL.ink;
    c.fillRect(0, 0, W, H);
    const z = 1 + 0.16 * clamp((f.t - K.start('voiceOnly')) / 15);
    c.fillStyle = COL.pink;
    c.fillRect(VX - 8, VY - 8, VW + 16, VH + 16);
    K.footage(c, f.video, VX, VY, VW, VH, z);
    if (dim > 0) {
      c.fillStyle = `rgba(29,26,31,${dim})`;
      c.fillRect(VX, VY, VW, VH);
    }
    // 천천히 떠도는 작은 반짝이(반주가 빠진 자리 — 박이 아니라 느린 흐름)
    for (let i = 0; i < 6; i++) {
      const u = (f.t * 0.05 + hash(i * 3)) % 1;
      sparkle(c, 60 + hash(i * 7) * 1160, H - u * H, 6 + 4 * Math.sin(f.t + i), i % 2 ? COL.pink : COL.grayDeep);
    }
  }

  const voiceOnly: SceneFn = (c, f) => voice(c, f);

  const HEART_X = 1150;
  const HEART_Y = 320;
  const voiceHeart: SceneFn = (c, f) => {
    voice(c, f);
    heart3(c, 'toon', HEART_X, HEART_Y + 8 * Math.sin(f.t * 1.6), 130 * popIn(f.age / 0.5), COL.pink, { rotY: 0.5 * Math.sin(f.t * 1.2), rotZ: 0.1 });
  };

  /** 184.1 D5 긴 음 — 광택 하트가 가운데로 와서 부풂 */
  const inflate: SceneFn = (c, f) => {
    voice(c, f, 0.25 * easeOut(f.age / 1));
    const longT = 184.1;
    const move = easeOut(f.age / 0.7);
    const inf = clamp((f.t - longT) / 1.8);
    const x = lerp(HEART_X, 1010, move);
    const y = lerp(HEART_Y, 360, move);
    const size = lerp(130, 170, move) * (1 + 1.3 * inf * inf);
    const wob = 0.04 * inf * Math.sin(f.t * 19);
    heart3(c, 'gloss', x, y + 6 * Math.sin(f.t * 1.6), size, '#ff3d8b', {
      rotY: 0.55 * Math.sin(f.t * 1.3) * (1 - 0.7 * inf),
      rotX: 0.12 * Math.sin(f.t),
      rotZ: -0.1,
      sx: 1 + wob,
      sy: 1 - wob,
      iridescence: 0.6,
    });
  };

  /** 톡 터져 작은 하트·반짝이 — 화면 전체 번쩍임은 아님 */
  const burst: SceneFn = (c, f) => {
    voice(c, f, 0.25 * (1 - easeOut(f.age / 1.2)));
    const u = f.age;
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * TAU + 0.3;
      const r = 80 + 420 * easeOut(u / 0.9) * (0.7 + 0.3 * hash(i * 7 + 1));
      const px = 1010 + Math.cos(a) * r;
      const py = 360 + Math.sin(a) * r * 0.75 + 140 * u * u;
      if (py > H + 30) continue;
      c.globalAlpha = clamp(1.6 - u * 0.6);
      if (i % 3 === 0) sparkle(c, px, py, 18, COL.white);
      else heart(c, px, py, 16 + 10 * hash(i * 3 + 2), i % 2 ? COL.pink : COL.white, a);
    }
    c.globalAlpha = 1;
    // 그 뒤 천천히 내려오는 꽃가루 하트
    for (let i = 0; i < 12; i++) {
      const v = (u * 0.25 + hash(i * 11)) % 1;
      if (u < 0.6) break;
      heart(c, 80 + hash(i * 5) * 1120, v * (H + 40) - 20, 10 + 6 * hash(i), i % 2 ? COL.pink : COL.soft, Math.sin(u * 2 + i) * 0.4);
    }
  };

  // ── 후렴3 — 몰아 보기 ──

  /** 반주가 돌아옴 — 사진 부스·도장·큰 글자를 한 화면에 */
  const recap: SceneFn = (c, f) => {
    paper(c, COL.pink, { key: 'recap', color: COL.hot, step: 14, k: (x, y) => 0.1 + 0.3 * (((x / 100) | 0) % 2 ? y / H : 1 - y / H) });
    corner(c, F, COL.ink, '09 — CHORUS 3', 'ALL!!');
    c.save();
    c.translate(330, 320);
    c.rotate(-0.06);
    c.scale(0.55, 0.55);
    c.translate(-640, -296);
    boothFrame(c, K, f.video, f.t);
    c.restore();
    c.save();
    c.translate(700, 250);
    c.rotate(0.05);
    misText(c, 'Chu!', 0, 0, 190, F.pop, COL.white, COL.ink, 8);
    c.restore();
    const spots: [number, number, number][] = [
      [860, 420, 0.1],
      [1080, 520, -0.12],
      [620, 560, 0.06],
    ];
    spots.forEach(([x, y, r], i) => stampHit(c, F, f.age - i * BEAT, x, y, 70, r, 'ごめん', COL.ink, COL.pink, 120 + i));
  };

  /** 떨어져 쌓이는 스티커 — 되감아도 같은 그림(미리 정한 자리·시각) */
  function pile(c: Ctx, t: number, t0: number, rate: number, upto = 999) {
    const n = Math.min(upto, Math.floor((t - t0) * rate));
    for (let i = 0; i < n; i++) {
      const born = t0 + i / rate;
      const x = 40 + hash(i * 13 + 1) * (W - 80);
      const layer = Math.floor(i / 14);
      const restY = H - 30 - layer * 46 - hash(i * 5 + 2) * 22;
      const fall = clamp((t - born) / 0.45);
      const y = lerp(-60, restY, bounce(fall));
      const rot = (hash(i * 3) - 0.5) * 1.2;
      const kind = i % 6;
      if (kind === 0 || kind === 3) heart(c, x, y, 30 + 10 * hash(i), kind ? COL.white : COL.hot, rot, COL.ink, 3);
      else if (kind === 1) star(c, x, y, 30, COL.yellow, rot);
      else if (kind === 2) bow(c, x, y, 30, COL.ink, rot);
      else if (kind === 4) stamp(c, F, x, y, 26, rot, 'ごめん', COL.hot, COL.white, i);
      else sparkle(c, x, y, 26, COL.pink);
    }
  }

  /** 「ご・め・ん」 큰 글자가 한 박에 하나씩 떨어져 계단으로 쌓임 → 스티커도 떨어지기 시작 */
  const fallingGomen: SceneFn = (c, f) => {
    paper(c, COL.soft, { key: 'fall', color: COL.white, step: 18, k: () => 0.35 });
    corner(c, F, COL.ink, '09 — CHORUS 3', 'ご・め・ん');
    const g = K.gomen(53);
    pile(c, f.t, g[2] + 0.2, 9);
    const rest: [number, number, number][] = [
      [290, 560, 160],
      [570, 470, 220],
      [890, 390, 290],
    ];
    ['ご', 'め', 'ん'].forEach((ch, i) => {
      // 0.15초 떨어져 그 글자를 부르는 순간 바닥에 닿고, 닿은 뒤 작게 통통(사용자 지적 192.4초: 빨랐다)
      const dt = f.t - g[i];
      if (dt < -0.15) return;
      const [x, y, s] = rest[i];
      const yy = dt < 0 ? lerp(-200, y, ((dt + 0.15) / 0.15) ** 2) : y - 26 * Math.exp(-dt * 9) * Math.abs(Math.sin(dt * 22));
      c.save();
      c.translate(x, yy);
      c.rotate([-0.08, 0.06, -0.04][i]);
      stickerText(c, ch, -s / 2, 0, s, F.pop, i === 2 ? COL.hot : COL.ink, COL.white, 0.16);
      c.restore();
    });
  };

  const recapPanels: SceneFn = (c, f) => effortPanels(c, K, f, BEAT / 2, K.chunk(54, 1));
  const recapPixel: SceneFn = (c, f) => pixelGame(c, K, f, f.span.start, 'score', 'STAGE 3');

  /** 가챠 UR + 「ご・め・ん」 캡슐 셋 → 198.48 마디부터 육각형 그래프가 밀고 들어옴 */
  const recapGacha: SceneFn = (c, f) => {
    gachaScene(c, K, f, K.chunk(55, 0), K.chunk(55, 1), 55, true);
    const at = K.chunk(56, 0);
    const u = easeOut((f.t - at) / 0.4);
    if (u > 0) {
      c.save();
      c.translate(lerp(W, 0, u), 0);
      c.fillStyle = COL.paper;
      c.beginPath();
      c.roundRect(700, 70, 540, 520, 24);
      c.fill();
      c.strokeStyle = COL.ink;
      c.lineWidth = 6;
      c.stroke();
      hexChart(c, K, f, 970, 330, 160, at + 0.1);
      c.restore();
    }
  };

  /** 분신 셋 춤 + 스티커 더미가 화면 반 */
  const recapClones: SceneFn = (c, f) => {
    paper(c, COL.soft, { key: 'clones', color: COL.white, step: 18, k: (_x, y) => 0.2 + 0.3 * (y / H) });
    corner(c, F, COL.ink, '09 — CHORUS 3', '×3');
    const arms = armsFrom(CHORUS_ARMS, f.t, f.span.start);
    ([[270, 0], [640, 0.25], [1010, 1]] as const).forEach(([x, face]) => drawAya(c, K, x, 600, 440, { ...arms, face }, f.t));
    pile(c, f.t, f.span.start - 1.2, 16);
  };

  /** 회색 말풍선이 스티커 더미에 파묻힘 */
  const buried: SceneFn = (c, f) => {
    paper(c, COL.soft);
    corner(c, F, COL.ink, '09 — CHORUS 3', 'ムカッ');
    for (let i = 0; i < 8; i++) {
      const x = 150 + (i % 4) * 330;
      const y = 300 + Math.floor(i / 4) * 200 + 4 * Math.sin(f.t * 40 + i);
      bubble(c, F, x, y, '…！', { size: 40, tail: i % 2 ? 1 : -1 });
    }
    pile(c, f.t, f.span.start - 2.4, 26);
    drawAya(c, K, 640, 380, 300, HEART_UP, f.t);
  };

  /** 「ざまあｗ」 — 풀(이번엔 연두)이 화면을 다 덮고 풀밭 위 아야 */
  function grassAllDraw(c: Ctx, t: number, age: number) {
    paper(c, COL.soft, { key: 'gall', color: COL.white, step: 18, k: (_x, y) => 0.3 * (1 - y / H) });
    corner(c, F, COL.ink, '09 — CHORUS 3', 'ｗｗｗｗｗ');
    grassField(c, F, lerp(0.2, 0.62, easeOut(age / 0.8)), t, [COL.grassDeep, COL.grass, COL.white]);
    drawAya(c, K, 960, 520, 380, KISS, t);
    const s = popIn(age / 0.2);
    c.save();
    c.translate(110, 230);
    c.rotate(-0.05);
    c.scale(s, s);
    misText(c, 'ざまあｗ', 0, 0, 170, F.pop, COL.ink, COL.white, 7);
    c.restore();
  }
  const grassAll: SceneFn = (c, f) => grassAllDraw(c, f.t, f.age);

  /** 정지 — 풀밭이 사진처럼 멈춰 기울어진 폴라로이드 */
  const stop4: SceneFn = (c, f) => {
    paper(c, COL.paper, { key: 'stop4', color: COL.soft, k: () => 0.4 });
    const frozenT = f.span.start - 0.02;
    const tilt = -0.05 * easeOut(f.age / 0.5);
    const s = lerp(1, 0.72, easeOut(f.age / 0.5));
    c.save();
    c.translate(W / 2, H / 2 - 20);
    c.rotate(tilt);
    c.scale(s, s);
    c.fillStyle = COL.ink;
    c.fillRect(-W / 2 - 24 + 14, -H / 2 - 24 + 14, W + 48, H + 130);
    c.fillStyle = COL.white;
    c.fillRect(-W / 2 - 24, -H / 2 - 24, W + 48, H + 130);
    c.translate(-W / 2, -H / 2);
    c.beginPath();
    c.rect(0, 0, W, H);
    c.clip();
    grassAllDraw(c, frozenT, frozenT - f.span.start + 2);
    c.restore();
    sparkle(c, 1140, 110, 14 + 6 * Math.sin(f.age * 3), COL.hot);
  };

  /** 마지막 한 방 — 머리 위 하트 + 만화풍 3D 하트 */
  const finalPose: SceneFn = (c, f) => {
    paper(c, COL.pink, { key: 'final', color: COL.hot, step: 14, k: (x, y) => 0.1 + 0.4 * clamp(Math.hypot(x - 640, y - 260) / 700) });
    corner(c, F, COL.ink, '10 — OUTRO', 'FIN');
    heart3(c, 'toon', 640, 200 + 8 * Math.sin(f.t * 2), 420 * popIn(f.age / 0.35), COL.white, { rotY: TAU * easeOut(f.age / 1.2) + 0.3 * Math.sin(f.t * 1.4), rotZ: 0.05 }, COL.ink);
    drawAya(c, K, 640, 760, 660, HEART_UP, f.t, { groove: 0.6 });
    for (let i = 0; i < 10; i++) {
      const u = (f.age * 0.4 + hash(i * 7)) % 1;
      heart(c, 80 + hash(i * 3) * 1120, H + 30 - u * (H + 60), 14 + 14 * hash(i * 5), i % 3 ? COL.white : COL.soft, Math.sin(u * 6 + i) * 0.3);
    }
  };

  /** 제목 화면(제목·떼기 컷이 같이 쓴다) */
  function titleCard(c: Ctx, t: number, age: number) {
    paper(c, COL.paper, { key: 'title', color: COL.soft, k: (x, y) => 0.1 + 0.6 * clamp((x - 700) / 580) * (0.4 + 0.6 * (y / H)) });
    drawAya(c, K, 960, 690, 560, { ...WAVE, face: 0.25 }, t, { groove: 0.6 });
    const rows: [string, number][] = [['可愛くて', 260], ['ごめん', 400]];
    let n = 0;
    for (const [text, y] of rows) {
      let x = 90;
      setFont(c, 124, F.pop);
      for (const ch of text) {
        const w = c.measureText(ch).width;
        const dt = age - n * 0.07;
        n++;
        if (dt >= 0) {
          const s = popIn(dt / 0.16);
          c.save();
          c.translate(x + w / 2, y - 45);
          c.scale(s, s);
          misText(c, ch, -w / 2, 45, 124, F.pop, COL.ink, COL.pink, 7);
          c.restore();
        }
        x += w;
      }
    }
    const tail = clamp((age - 0.7) / 0.3);
    c.globalAlpha = tail;
    setFont(c, 26, F.dot);
    c.fillStyle = COL.ink;
    c.fillText('HoneyWorks', 96, 476);
    setFont(c, 30, F.ko);
    c.fillText(K.dateLabel ? `아야 AyaUke cover · ${K.dateLabel}` : '아야 AyaUke cover', 96, 522);
    c.globalAlpha = 1;
    heart(c, 600, 180 + 8 * Math.sin(t * 3), 26, COL.pink, 0.2, COL.ink, 3);
  }

  const title: SceneFn = (c, f) => titleCard(c, f.t, f.age);

  /** 화면이 스티커처럼 오른쪽 위 귀퉁이부터 떼어지고 끝 */
  const peel: SceneFn = (c, f) => {
    // 아래 — 떼어 낸 자리
    paper(c, COL.soft, { key: 'under', color: COL.white, step: 18, k: () => 0.35 });
    heart(c, W / 2, H / 2 - 30, 50 + 4 * Math.sin(f.t * 3), COL.pink, 0, COL.ink, 4);
    setFont(c, 44, F.hand);
    c.fillStyle = COL.ink;
    c.textAlign = 'center';
    c.fillText('ありがとう', W / 2, H / 2 + 80);
    c.textAlign = 'left';
    const p = easeIn((f.age - 0.6) / 2.6);
    const k = lerp(W + 2, -H * 0.9, p);
    // 남은 스티커(제목 화면)
    c.save();
    c.beginPath();
    c.moveTo(-10, -10);
    c.lineTo(k - 10, -10);
    c.lineTo(k + H + 10, H + 10);
    c.lineTo(-10, H + 10);
    c.closePath();
    c.clip();
    titleCard(c, f.t, f.age + 3);
    c.restore();
    if (p > 0 && p < 1) {
      // 접힌 뒷면 — 흰 스티커 뒷면 + 그림자
      c.save();
      c.fillStyle = 'rgba(29,26,31,0.18)';
      c.beginPath();
      c.moveTo(k + 10, 0);
      c.lineTo(k + 10, W - k + 14);
      c.lineTo(W + 10, W - k + 14);
      c.closePath();
      c.fill();
      const g = c.createLinearGradient(k, W - k, (k + W) / 2, (W - k) / 2);
      g.addColorStop(0, '#ffffff');
      g.addColorStop(1, '#f1e6ec');
      c.fillStyle = g;
      c.beginPath();
      c.moveTo(k, 0);
      c.lineTo(k, W - k);
      c.lineTo(W, W - k);
      c.closePath();
      c.fill();
      c.strokeStyle = COL.grayPale;
      c.lineWidth = 2;
      c.stroke();
      c.restore();
    }
  };

  return {
    rhythm,
    combo,
    fullCombo,
    voiceOnly,
    voiceHeart,
    inflate,
    burst,
    recap,
    fallingGomen,
    recapPanels,
    recapPixel,
    recapGacha,
    recapClones,
    buried,
    grassAll,
    stop4,
    finalPose,
    title,
    peel,
  };
}
