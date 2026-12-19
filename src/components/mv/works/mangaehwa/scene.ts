// 만개화 MV 렌더러.
// 콘셉트(PLAN.md): 먹으로 그린 마른 매화 가지가 노래가 이어지는 동안 다시 꽃을 피워 만개한다 — 홀로 남은 사람이 기억으로 피워 내는 두 번째 봄.
// 시험판에서 확인한 그림(sheets.ts)은 그대로 그리고, 아직 그리지 않은 장면은 콘티(장면 바탕색 + 설명 + 마디·박 표시)로 그린다.
import type { MvClipContext, MvLyricLine, MvRenderer } from '../../types';
import { TAU, beatGrid, chunksShown, clamp, fitSize, lerp, lineAt, setFont } from '../../engine';
import { COL, type Ctx, DEFAULT_KEYS, H, type Keys, type SheetFonts, W, createSheets } from './sheets';
import { createNight } from './night';
import { createBloom2 } from './bloom2';
import { createBridge } from './bridge';
import { createBloom3 } from './bloom3';
import { createOutro } from './outro';
import { drawThumb } from './thumb';
import { type CamTable, camAt, shortsCaption, shortsTitle } from '../../shorts';
import { BEAT_PERIOD, BEAT_PHASE, CUES, type Cues, LYRICS, type SceneSpan, type Tone, scenesOf } from './timeline';

export { W, H };

/**
 * 쇼츠 카메라(shorts.ts) — 장면마다 16:9 판의 어디를 얼마나 크게.
 * 쇼츠 ① 1:58~2:22 빛의 가지 → 드럼에 봄 → 족자 속 아야 → 첫 C6, ② 3:02~3:26 빈 2초 → 먹 방울이 터져 만개 → C6 두 번.
 */
const SHORTS_CAM: CamTable = {
  beatBranch: { x: 640, y: 330, zoom: 0.9 },
  scroll: { x: 640, y: 330, zoom: 0.95 },
  joinStroke: { x: 640, y: 340, zoom: 0.9 },
  fullBloom: { x: 640, y: 330, zoom: 1.05 },
  ayaWind: { x: 640, y: 360, zoom: 1.1 },
  footageBig: { x: 640, y: 340, zoom: 0.9 },
};

/** 장면 바탕별 바탕색·강조색·글자색(자막이 읽히게) — PLAN.md 색 규칙 */
const TONE: Record<Tone, { bg: string; accent: string; text: string; halo: string }> = {
  paper: { bg: COL.paper, accent: COL.ink, text: '#2a2424', halo: 'rgba(245,240,230,0.9)' },
  blossom: { bg: '#f1e3df', accent: COL.pink, text: '#2a2424', halo: 'rgba(248,238,236,0.9)' },
  night: { bg: '#1b2340', accent: '#e8f09a', text: '#f4f1e6', halo: 'rgba(10,14,30,0.65)' },
  spring: { bg: COL.pinkPale, accent: COL.pinkDeep, text: '#2a2424', halo: 'rgba(250,240,242,0.9)' },
  wind: { bg: '#9fb3c4', accent: '#ffffff', text: '#1f2630', halo: 'rgba(232,238,242,0.85)' },
  sky: { bg: '#8fc3ea', accent: '#f2a7bd', text: '#ffffff', halo: 'rgba(22,52,84,0.55)' },
  dusk: { bg: '#e7b9a3', accent: COL.white, text: '#2a2020', halo: 'rgba(250,236,226,0.88)' },
  /** 「香」처럼 큰 먹 글자 위 — 흰 글씨에 먹빛 테(분홍 바탕·먹 획 어디서나 읽힘) */
  inkSpring: { bg: COL.pinkPale, accent: COL.ink, text: '#ffffff', halo: 'rgba(40,30,34,0.72)' },
};

/** 그림이 따라가는 시각 — 장면 경계와 가사 덩어리, 효과 시각에서 */
export function keysOf(scenes: SceneSpan[], lines: MvLyricLine[], C: Cues): Keys {
  const s = scenes.map((x) => x.start);
  const chunk = (line: number, k: number, d: number) => lines[line]?.ja[k]?.t ?? d;
  return {
    s,
    bar0: s[1],
    stem: s[2],
    verse: s[3],
    pink: chunk(1, 1, DEFAULT_KEYS.pink),
    bleed: s[6],
    c1: s[7],
    sungEnd: lines[7]?.end ?? DEFAULT_KEYS.sungEnd,
    night: s[11],
    drums: C.drums,
    pourScroll: C.pourScroll,
    forestPetals: C.forestPetals,
    windCover: C.windCover,
    lines,
  };
}

export function createMangaehwaRenderer(clip: MvClipContext, fonts: SheetFonts): MvRenderer {
  let lines = LYRICS;
  let C: Cues = CUES;
  let scenes = scenesOf(lines, C);
  let beat = beatGrid(BEAT_PERIOD, BEAT_PHASE + C.beatOffset);
  const sheets = createSheets(clip, fonts);
  const night = createNight(sheets, fonts);
  const bloom2 = createBloom2(sheets, fonts);
  const bridge = createBridge(sheets, fonts);
  const bloom3 = createBloom3(sheets, fonts);
  const outro = createOutro(sheets, fonts, { date: clip.sungDateLabel ?? undefined });

  function derive() {
    scenes = scenesOf(lines, C);
    beat = beatGrid(BEAT_PERIOD, BEAT_PHASE + C.beatOffset);
    sheets.setKeys(keysOf(scenes, lines, C));
  }
  derive();

  const sceneAt = (t: number) => scenes.find((s) => t >= s.start && t < s.end) ?? scenes[scenes.length - 1];
  const footageReady = (v: HTMLVideoElement | null): v is HTMLVideoElement => !!v && v.readyState >= 2 && v.videoWidth > 0;

  // ── 콘티(아직 그리지 않은 장면) ──────────────────────

  /** 먹 한 획 — 마디 진행만큼 그어지고 박마다 점이 찍혀 박 느낌을 본다 */
  function barStroke(c: Ctx, t: number, color: string) {
    const p = clamp(beat.pos(t) / 4 - Math.floor(beat.pos(t) / 4));
    const x0 = 140;
    const x1 = W - 140;
    const y = H * 0.52;
    c.save();
    c.strokeStyle = color;
    c.fillStyle = color;
    c.globalAlpha = 0.45;
    c.lineCap = 'round';
    c.lineWidth = 4;
    c.beginPath();
    c.moveTo(x0, y);
    c.lineTo(x0 + (x1 - x0) * p, y + Math.sin(p * 5) * 6);
    c.stroke();
    for (let i = 0; i < 4; i++) {
      if (p * 4 < i) break;
      c.beginPath();
      c.arc(x0 + ((x1 - x0) * i) / 4, y - 18, i === 0 ? 7 : 4, 0, TAU);
      c.fill();
    }
    c.restore();
  }

  function storyboard(c: Ctx, span: SceneSpan, t: number, video: HTMLVideoElement | null) {
    const { def, index } = span;
    const tone = TONE[def.tone];
    c.fillStyle = tone.bg;
    c.fillRect(0, 0, W, H);
    barStroke(c, t, tone.accent);
    // 원본 영상이 들어가는 장면은 그 자리를 미리 보여 준다
    if (def.tech.includes('영상')) {
      const w = 420;
      const h = 300;
      const x = W / 2 - w / 2;
      const y = 170;
      if (!sheets.footage(c, video, x, y, w, h)) {
        c.fillStyle = 'rgba(0,0,0,0.15)';
        c.fillRect(x, y, w, h);
      }
      c.strokeStyle = tone.accent;
      c.lineWidth = 2;
      c.strokeRect(x, y, w, h);
    }
    c.fillStyle = tone.text;
    c.textBaseline = 'top';
    setFont(c, 64, fonts.ui, 800);
    c.globalAlpha = 0.4;
    c.fillText(String(index).padStart(2, '0'), 52, 40);
    c.globalAlpha = 1;
    setFont(c, 22, fonts.ui, 700);
    wrap(c, def.what, 148, 46, W - 360, 30, 2);
    setFont(c, 17, fonts.ui, 500);
    c.globalAlpha = 0.75;
    c.fillText(`${def.shot}  ·  ${def.tech.join(' + ')}  ·  ${def.tone}  ·  ${def.id}`, 148, 112, W - 360);
    c.globalAlpha = 1;
    beatMark(c, t, tone.text);
  }

  /** 긴 설명을 maxLines 줄까지 접어 쓴다 */
  function wrap(c: Ctx, text: string, x: number, y: number, maxW: number, lh: number, maxLines: number) {
    const words = text.split(' ');
    let line = '';
    let n = 0;
    for (const w of words) {
      const next = line ? `${line} ${w}` : w;
      if (c.measureText(next).width > maxW && line) {
        c.fillText(line, x, y + n * lh, maxW);
        n++;
        line = w;
        if (n >= maxLines - 1) {
          line = words.slice(words.indexOf(w)).join(' ');
          break;
        }
      } else line = next;
    }
    c.fillText(line, x, y + n * lh, maxW);
  }

  /** 오른쪽 위 마디·박 */
  function beatMark(c: Ctx, t: number, color: string) {
    const idx = beat.index(t);
    const inBar = ((idx % 4) + 4) % 4;
    c.save();
    c.fillStyle = color;
    c.textBaseline = 'top';
    c.textAlign = 'right';
    setFont(c, 17, fonts.ui, 600);
    c.globalAlpha = 0.8;
    c.fillText(`마디 ${Math.floor(idx / 4)} · 박 ${inBar + 1}`, W - 84, 48);
    c.globalAlpha = 0.3 + 0.7 * beat.pulse(t, 5);
    c.beginPath();
    c.arc(W - 58, 58, inBar === 0 ? 12 : 6, 0, TAU);
    c.fill();
    c.restore();
  }

  /** 확인된 그림 위의 작은 장면 표시 — 번호·설명, 제작 때 더 얹을 것 */
  function drawnLabel(c: Ctx, span: SceneSpan, t: number) {
    const { def, index } = span;
    c.save();
    c.textBaseline = 'top';
    setFont(c, 14, fonts.ui, 600);
    const head = `${String(index).padStart(2, '0')}  ${def.what}`;
    const todo = def.todo ? `＋ 제작 때: ${def.todo}` : '';
    const w = Math.min(W - 260, Math.max(c.measureText(head).width, todo ? c.measureText(todo).width : 0) + 20);
    c.fillStyle = 'rgba(20,18,18,0.5)';
    c.fillRect(12, 12, w, todo ? 46 : 26);
    c.fillStyle = '#fff';
    c.fillText(head, 22, 18, w - 20);
    if (todo) {
      c.fillStyle = '#f7c9d6';
      c.fillText(todo, 22, 38, w - 20);
    }
    c.restore();
    c.save();
    c.fillStyle = 'rgba(20,18,18,0.5)';
    c.fillRect(W - 220, 34, 196, 46);
    c.restore();
    beatMark(c, t, '#ffffff');
  }

  // ── 가사 ────────────────────────────────────────────

  /** 아래 가운데 자막 — 덩어리가 순서대로 스며 나옴. 장면 바탕에 맞춘 글자색 + 부드러운 테 */
  function caption(c: Ctx, t: number, line: MvLyricLine, tone: (typeof TONE)[Tone]) {
    const shown = chunksShown(line, t);
    const full = line.ja.map((j) => j.text).join(' ');
    const out = clamp((line.end + 0.3 - t) / 0.3);
    c.save();
    const size = fitSize(c, full, fonts.lyric, 36, 1000, 700);
    setFont(c, size, fonts.lyric, 700);
    c.textBaseline = 'alphabetic';
    c.lineJoin = 'round';
    let x = W / 2 - c.measureText(full).width / 2;
    for (let i = 0; i < line.ja.length; i++) {
      const ch = line.ja[i];
      const text = i < line.ja.length - 1 ? `${ch.text} ` : ch.text;
      const w = c.measureText(text).width;
      if (i < shown) {
        const k = clamp((t - ch.t) / 0.3);
        c.globalAlpha = out * k;
        c.lineWidth = 7;
        c.strokeStyle = tone.halo;
        c.strokeText(text, x, 660);
        c.fillStyle = tone.text;
        c.fillText(text, x, 660);
      }
      x += w;
    }
    c.restore();
  }

  /**
   * 세로쓰기 가사(1절·브릿지) — 오른쪽 끝 세로 한 줄에 붓으로 한 글자씩 써짐(덩어리 시각에 맞춰).
   * 다음 줄이 시작되면 앞 줄은 왼쪽으로 한 칸 물러나 옅어진다(오른쪽에서 왼쪽으로 읽는 세로 글).
   */
  function verticalCaption(c: Ctx, t: number, tone: (typeof TONE)[Tone]) {
    const idx = lines.findIndex((l, i) => t >= l.t - 0.05 && (i + 1 >= lines.length || t < lines[i + 1].t));
    if (idx < 0) return;
    const X0 = 1196;
    const column = (li: number, x: number, alpha: number) => {
      const line = lines[li];
      // 긴 줄도 화면 안(76~650)에 들어오게 글자 간격을 줄인다
      const n = line.ja.reduce((s, ch) => s + [...ch.text].filter((g) => g !== ' ').length + [...ch.text].filter((g) => g === ' ').length * 0.45 + 0.45, 0);
      const STEP = Math.min(40, 574 / Math.max(1, n));
      let y = 76 + STEP / 2;
      c.save();
      setFont(c, Math.round(STEP * 0.8), fonts.lyric, 700);
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.lineJoin = 'round';
      line.ja.forEach((ch, ci) => {
        const next = ci + 1 < line.ja.length ? line.ja[ci + 1].t : line.end;
        const chars = [...ch.text];
        const per = Math.min(0.2, (Math.max(0.2, next - ch.t) * 0.8) / Math.max(1, chars.length));
        chars.forEach((g, gi) => {
          if (g === ' ') {
            y += STEP * 0.45;
            return;
          }
          const k = clamp((t - (ch.t + gi * per)) / 0.25);
          if (k > 0) {
            const sc = 1 + 0.25 * (1 - k) * (1 - k);
            c.save();
            c.globalAlpha = alpha * k;
            c.translate(x, y);
            c.scale(sc, sc);
            c.lineWidth = 6;
            c.strokeStyle = tone.halo;
            c.strokeText(g, 0, 0);
            c.fillStyle = tone.text;
            c.fillText(g, 0, 0);
            c.restore();
          }
          y += STEP;
        });
        y += STEP * 0.45;
      });
      c.restore();
    };
    // 다음 줄이 오기 조금 전부터 앞 줄들이 천천히 한 칸씩 물러나 자리를 비운다(2026-12-07 사용자: 줄 넘김이 너무 급함).
    // 물러난 만큼(age) 옅어지고, 두 칸 물러나면 사라짐 — 한 줄씩 툭 끊기지 않고 이어서 흘러간다.
    const LEAD = 1.2;
    const MOVE = 1.7;
    const easeInOut = (k: number) => 0.5 - 0.5 * Math.cos(Math.PI * k);
    const isVertical = (li: number) => sceneAt(lines[li].t + 0.01).def.lyric === 'vertical';
    const ageOf = (li: number) => {
      let a = 0;
      for (let j = li + 1; j < Math.min(lines.length, li + 4); j++) {
        if (!isVertical(j)) break;
        a += easeInOut(clamp((t - (lines[j].t - LEAD)) / MOVE));
      }
      return a;
    };
    const cur = lines[idx];
    // 마지막 줄이 끝나고 2초 뒤 모두 함께 걷힘
    const out = clamp((cur.end + 2 - t) / 1.2);
    for (let li = Math.max(0, idx - 2); li <= Math.min(lines.length - 1, idx + 1); li++) {
      if (!isVertical(li)) continue;
      const age = ageOf(li);
      if (age >= 2) continue;
      const a = age <= 1 ? lerp(1, 0.45, age) : lerp(0.45, 0, age - 1);
      column(li, X0 - 60 * age, a * (li > idx ? 1 : out));
    }
  }

  // ── 메인 ────────────────────────────────────────────

  return {
    setLyrics(next) {
      lines = next;
      derive();
    },
    setCues(next) {
      C = { ...C, ...next };
      derive();
    },
    scenes: () => scenes.map(({ id, start, end }) => ({ id, start, end })),
    shorts: {
      camera: (t) => camAt(SHORTS_CAM, sceneAt(t), t),
      overlay(c, t) {
        const tone = TONE[sceneAt(t).def.tone];
        shortsTitle(c, { title: '만개화', font: fonts.brush, size: 62, sub: '안예은  ·  AYA UKE LIVE COVER', subFont: fonts.ui, color: tone.text, halo: tone.halo });
        const line = lineAt(lines, t);
        if (line) shortsCaption(c, t, line, { font: fonts.lyric, weight: 700, size: 40, color: tone.text, halo: tone.halo, spaced: true });
      },
    },
    thumbnail(main, portrait) {
      const s = main.canvas.width / W;
      main.setTransform(s, 0, 0, s, 0, 0);
      main.globalAlpha = 1;
      main.globalCompositeOperation = 'source-over';
      main.filter = 'none';
      sheets.ensure(main);
      drawThumb(main, sheets, fonts, portrait);
    },
    render(main, frame) {
      const s = main.canvas.width / W;
      const reset = (c: Ctx) => {
        c.setTransform(s, 0, 0, s, 0, 0);
        c.globalAlpha = 1;
        c.globalCompositeOperation = 'source-over';
        c.shadowBlur = 0;
        c.shadowColor = 'transparent';
        c.filter = 'none';
        c.setLineDash([]);
        c.textAlign = 'left';
        c.textBaseline = 'alphabetic';
      };
      reset(main);

      const t = frame.t;
      sheets.ensure(main);
      if (t === null) {
        sheets.poster(main);
        return;
      }
      const video = footageReady(frame.footage) ? frame.footage : null;
      const span = sceneAt(t);
      main.save();
      main.beginPath();
      main.rect(0, 0, W, H);
      main.clip();
      if (span.def.drawn === 'spring') sheets.spring(main, t, video);
      else if (span.def.drawn === 'night') night.draw(main, t);
      else if (span.def.drawn === 'chorus2') {
        sheets.chorus2(main, t);
        night.handoff(main, t);
      } else if (span.def.drawn === 'bloom2') {
        // 족자는 후렴2의 그 가지(계속 자라는 중) 앞에 걸린다
        if (span.def.id === 'scroll') {
          sheets.chorus2(main, t, { peak: false });
          night.handoff(main, t);
        }
        bloom2.draw(main, t, span.index, video);
      }
      else if (span.def.drawn === 'bridge') bridge.draw(main, t, span.index, video);
      else if (span.def.drawn === 'bloom3') bloom3.draw(main, t, span.index, video);
      else if (span.def.drawn === 'outro') outro.draw(main, t, span.index);
      else storyboard(main, span, t, video);
      main.restore();
      reset(main);

      if (frame.bare) return;
      // 그린 장면의 바탕(종이·분홍 하늘)은 밝다 — 자막은 그 장면 바탕색 규칙을 따른다
      if (span.def.lyric === 'vertical') verticalCaption(main, t, TONE[span.def.tone]);
      else if (span.def.lyric !== 'none') {
        const line = lineAt(lines, t);
        if (line) caption(main, t, line, TONE[span.def.tone]);
      }
      // 아직 더 얹을 것이 남은 그린 장면만 작은 표시(다 만든 장면은 깨끗하게)
      if (span.def.drawn && span.def.todo) drawnLabel(main, span, t);

      // 시작/끝 페이드 — 한지로 열고 닫는다
      main.setTransform(1, 0, 0, 1, 0, 0);
      const fade = Math.max(1 - clamp(t / 0.3), clamp((t - C.outro) / 1.5));
      if (fade > 0) {
        main.globalAlpha = fade;
        main.fillStyle = COL.paper;
        main.fillRect(0, 0, main.canvas.width, main.canvas.height);
      }
      main.globalAlpha = 1;
    },
  };
}
