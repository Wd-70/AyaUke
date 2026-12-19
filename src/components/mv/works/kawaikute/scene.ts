// 귀여워서 미안해 MV 렌더러 — A안 「리플라이는 안 닿아요」(PLAN.md): 회색 리플라이가 날아올 때마다 아야는 Chu! 하트로 튕겨 내고,
// 좋아하는 걸로 자기를 꾸며 외출한다. 리소그래프 두 색 + 구간마다 SNS·게임·손글씨로 기법 전환.
// 컷은 timeline.ts SCENES, 그림은 구간별 파일(s1~s8). 아직 그리지 않은 컷은 콘티(설명 글자)로 그린다.
import type { MvClipContext, MvLyricLine, MvRenderer } from '../../types';
import { TAU, beatGrid, chunksShown, clamp, fitSize, lineAt, setFont } from '../../engine';
import { HEART_UP, drawAya } from './aya';
import { type CamTable, camAt, shortsCaption, shortsTitle } from '../../shorts';
import { COL, type Ctx, DEFAULT_FOOTAGE, type Fonts, H, type Kit, type SceneFn, type SceneFrame, W, cropRect, heart, heart3, paper, sparkle } from './kit';
import { scenesIntro } from './s1-intro';
import { drawThumb } from './thumb';
import { scenesVerse1B } from './s2-verse1b';
import { scenesChorus1 } from './s3-chorus1';
import { scenesInter } from './s4-inter';
import { scenesVerse2B } from './s5-verse2b';
import { scenesChorus2 } from './s6-chorus2';
import { scenesBridge } from './s7-bridge';
import { scenesFinal } from './s8-final';
import {
  BAR,
  BEAT_PERIOD,
  BEAT_PHASE,
  CUES,
  type Cues,
  GOMEN3,
  LYRICS,
  type SceneSpan,
  type Tone,
  barTime,
  gomenBeats,
  scenesOf,
} from './timeline';

/** 컷 바탕 — 자막 글자색·테 */
const TONE: Record<Tone, { bg: string; accent: string; text: string; halo: string }> = {
  paper: { bg: COL.paper, accent: COL.ink, text: COL.ink, halo: 'rgba(251,246,243,0.92)' },
  soft: { bg: COL.soft, accent: COL.pink, text: COL.ink, halo: 'rgba(255,230,238,0.92)' },
  hot: { bg: COL.pink, accent: COL.white, text: COL.ink, halo: 'rgba(255,214,230,0.92)' },
  black: { bg: COL.ink, accent: COL.pink, text: COL.white, halo: 'rgba(29,26,31,0.85)' },
  note: { bg: COL.note, accent: '#8d8a86', text: '#3a3836', halo: 'rgba(236,234,230,0.92)' },
};

/**
 * 쇼츠 카메라(shorts.ts) — 장면마다 16:9 판의 어디를 얼마나 크게.
 * 쇼츠 ① 사진 부스 카운트다운 → 「Chu！可愛くてごめん」 후렴1 → 반주 멈춤 「ざまあｗ」(고리), ② 반주가 빠진 후렴3 앞 D5 → 반주 복귀 → 「ざまあｗ」.
 */
// UI·글자가 판 폭 전체에 퍼진 장면이 많아 기본은 폭 전체(0.5625), 원본 아야 장면만 가까이
const SHORTS_DEFAULT = { x: 640, y: 360, zoom: 0.5625 };
const SHORTS_CAM: CamTable = {
  booth: { x: 640, y: 330, zoom: 0.75 },
  voiceOnly: { x: 640, y: 340, zoom: 0.78 },
  voiceHeart: { x: 640, y: 340, zoom: 0.78 },
};

export function createKawaikuteRenderer(clip: MvClipContext, fonts: Fonts): MvRenderer {
  let lines = LYRICS;
  let C: Cues = CUES;
  let scenes = scenesOf(lines, C);
  let beat = beatGrid(BEAT_PERIOD, BEAT_PHASE + C.beatOffset);
  let starts = new Map(scenes.map((s) => [s.id, s.start]));

  function derive() {
    scenes = scenesOf(lines, C);
    beat = beatGrid(BEAT_PERIOD, BEAT_PHASE + C.beatOffset);
    starts = new Map(scenes.map((s) => [s.id, s.start]));
  }

  const sceneAt = (t: number) => scenes.find((s) => t >= s.start && t < s.end) ?? scenes[scenes.length - 1];
  const footageReady = (v: HTMLVideoElement | null): v is HTMLVideoElement => !!v && v.readyState >= 2 && v.videoWidth > 0;
  const region = clip.footage ?? DEFAULT_FOOTAGE;

  const K: Kit = {
    fonts,
    dateLabel: clip.sungDateLabel,
    lines: () => lines,
    cues: () => C,
    beat: () => beat,
    phase: () => BEAT_PHASE + C.beatOffset,
    bar: (n) => barTime(n, C),
    chunk(line, i = 0) {
      const l = lines[line - 1];
      return l?.ja[Math.min(i, l.ja.length - 1)]?.t ?? 0;
    },
    start: (id) => starts.get(id) ?? 0,
    gomen(line) {
      const g = GOMEN3.find((x) => x.line === line);
      return g ? gomenBeats(g, C) : [-99, -99, -99];
    },
    footage(c, video, x, y, w, h, zoom = 1) {
      if (!footageReady(video)) {
        // 영상이 없을 때(정지 미리 보기·재생 전) — 연보라 바탕 + 작은 아야 실루엣 자리
        const g = c.createLinearGradient(x, y, x, y + h);
        g.addColorStop(0, '#cdb8f5');
        g.addColorStop(1, '#f3e9ff');
        c.fillStyle = g;
        c.fillRect(x, y, w, h);
        return false;
      }
      const vw = video.videoWidth;
      const vh = video.videoHeight;
      const [sx, sy, sw, sh] = cropRect(vw * region.x, vw * region.w, vh, vw * region.faceX, vh * region.faceY, w / h, zoom);
      c.drawImage(video, sx, sy, sw, sh, x, y, w, h);
      return true;
    },
  };

  // 장면 그리기는 구간별 파일로 — 없으면 콘티
  const DRAW: Partial<Record<string, SceneFn>> = {
    ...scenesIntro(K),
    ...scenesVerse1B(K),
    ...scenesChorus1(K),
    ...scenesInter(K),
    ...scenesVerse2B(K),
    ...scenesChorus2(K),
    ...scenesBridge(K),
    ...scenesFinal(K),
  };

  function drawScene(c: Ctx, span: SceneSpan, t: number, video: HTMLVideoElement | null) {
    const start = Math.max(0, span.start);
    const f: SceneFrame = {
      t,
      k: clamp((t - start) / Math.max(0.01, span.end - start)),
      age: t - start,
      dur: span.end - start,
      span,
      video,
    };
    c.save();
    (DRAW[span.id] ?? storyboard)(c, f);
    c.restore();
  }

  // ── 콘티(아직 그리지 않은 컷) ──────────────────────

  function storyboard(c: Ctx, f: SceneFrame) {
    const { def, index } = f.span;
    const tone = TONE[def.tone];
    c.fillStyle = tone.bg;
    c.fillRect(0, 0, W, H);
    if (def.tech.includes('원본')) {
      K.footage(c, f.video, W / 2 - 180, 196, 360, 202);
      c.strokeStyle = tone.accent;
      c.lineWidth = 3;
      c.strokeRect(W / 2 - 180, 196, 360, 202);
    }
    c.fillStyle = tone.text;
    c.textBaseline = 'top';
    setFont(c, 64, fonts.pop);
    c.globalAlpha = 0.35;
    c.fillText(String(index + 1).padStart(3, '0'), 40, 34);
    c.globalAlpha = 1;
    setFont(c, 24, fonts.ko);
    c.fillText(def.what, 196, 40, W - 300);
    setFont(c, 17, fonts.ko);
    c.globalAlpha = 0.75;
    c.fillText(`${def.tech.join(' + ')}  ·  ${def.tone}  ·  ${def.id}`, 196, 80, W - 300);
    const idx = beat.index(f.t);
    const inBar = ((idx % 4) + 4) % 4;
    c.globalAlpha = 0.3 + 0.7 * beat.pulse(f.t, 5);
    c.beginPath();
    c.arc(W - 58, 40, inBar === 0 ? 12 : 6, 0, TAU);
    c.fill();
    c.globalAlpha = 1;
    c.textBaseline = 'alphabetic';
  }

  // ── 「ご・め・ん」 세 박 — 장면이 직접 그리지 않을 때만(지금은 열 곳 모두 장면이 그 재료로 그린다) ──

  const OWN_GOMEN = new Set(['booth', 'azatoi', 'bigKawaii', 'urCard', 'videoWindow', 'standOut', 'magazine', 'cloneKiss', 'fallingGomen', 'recapGacha']);

  function gomen3(c: Ctx, t: number, id: string) {
    if (OWN_GOMEN.has(id)) return;
    for (const g of GOMEN3) {
      const b = gomenBeats(g, C);
      // 그 「ご・め・ん」을 장면이 직접 그렸으면 다음 컷으로 넘어와 덧그리지 않는다
      if (OWN_GOMEN.has(sceneAt(b[0]).id)) continue;
      if (t < b[0] - 0.05 || t > b[2] + 0.9) continue;
      const out = clamp((b[2] + 0.9 - t) / 0.25);
      const chars = ['ご', 'め', 'ん'];
      c.save();
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.lineJoin = 'round';
      for (let i = 0; i < 3; i++) {
        const k = clamp((t - b[i]) / 0.12);
        if (k <= 0) continue;
        const pop = k < 1 ? 0.4 + 0.75 * k : 1 + 0.12 * Math.exp(-(t - b[i] - 0.12) * 10);
        c.globalAlpha = out;
        setFont(c, [74, 100, 136][i] * pop, fonts.pop);
        c.lineWidth = 12;
        c.strokeStyle = COL.white;
        c.strokeText(chars[i], [430, 640, 870][i], [430, 350, 260][i]);
        c.fillStyle = i === 2 ? COL.pink : COL.ink;
        c.fillText(chars[i], [430, 640, 870][i], [430, 350, 260][i]);
      }
      c.restore();
    }
  }

  // ── 가사 ────────────────────────────────────────────

  /** 아래 가운데 자막 — 덩어리가 순서대로 톡 나오고, 번역 줄은 작게 */
  function caption(c: Ctx, t: number, line: MvLyricLine, tone: (typeof TONE)[Tone], ja: boolean) {
    const out = clamp((line.end + 0.3 - t) / 0.3);
    c.save();
    c.lineJoin = 'round';
    if (ja) {
      const shown = chunksShown(line, t);
      const full = line.ja.map((j) => j.text).join('');
      const size = fitSize(c, full, fonts.pop, 40, 1100);
      setFont(c, size, fonts.pop);
      let x = W / 2 - c.measureText(full).width / 2;
      for (let i = 0; i < line.ja.length; i++) {
        const text = line.ja[i].text;
        const w = c.measureText(text).width;
        if (i < shown) {
          const k = clamp((t - line.ja[i].t) / 0.12);
          c.globalAlpha = out * k;
          const y = H - 70 + (1 - k) * 8;
          c.lineWidth = 10;
          c.strokeStyle = tone.halo;
          c.strokeText(text, x, y);
          c.fillStyle = tone.text;
          c.fillText(text, x, y);
        }
        x += w;
      }
    }
    if (line.ko) {
      c.globalAlpha = out * clamp((t - line.t) * 6);
      c.textAlign = 'center';
      setFont(c, 21, fonts.ko);
      c.lineWidth = 7;
      c.strokeStyle = tone.halo;
      c.fillStyle = tone.text;
      c.strokeText(line.ko, W / 2, H - 36);
      c.fillText(line.ko, W / 2, H - 36);
    }
    c.restore();
  }

  function poster(c: Ctx) {
    paper(c, COL.soft, { key: 'poster', color: COL.pink, step: 14, k: (x, y) => 0.06 + 0.5 * clamp((x - 640) / 640) * (0.4 + 0.6 * (1 - y / H)) });
    drawAya(c, K, 930, 690, 600, { ...HEART_UP, face: 0.25 }, 0.3, { groove: 0 });
    heart3(c, 'toon', 930, 110, 120, COL.hot, { rotY: 0.4, rotZ: -0.1 });
    c.save();
    setFont(c, 116, fonts.pop);
    c.fillStyle = COL.white;
    c.fillText('可愛くて', 96, 266);
    c.fillText('ごめん', 96, 400);
    c.fillStyle = COL.ink;
    c.fillText('可愛くて', 90, 260);
    c.fillText('ごめん', 90, 394);
    setFont(c, 26, fonts.dot);
    c.fillText('HoneyWorks', 96, 470);
    setFont(c, 28, fonts.ko);
    c.fillText(clip.sungDateLabel ? `아야 AyaUke cover · ${clip.sungDateLabel}` : '아야 AyaUke cover', 96, 514);
    setFont(c, 20, fonts.ko);
    c.globalAlpha = 0.7;
    c.fillText('▶  아래 플레이어에서 재생하면 MV가 시작됩니다', 96, 640);
    c.restore();
    heart(c, 600, 170, 26, COL.white, 0.2, COL.ink, 3);
    sparkle(c, 700, 560, 18, COL.white);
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
      camera: (t) => camAt(SHORTS_CAM, sceneAt(t), t, SHORTS_DEFAULT),
      overlay(c, t) {
        const span = sceneAt(t);
        const tone = TONE[span.def.tone];
        shortsTitle(c, { title: '可愛くてごめん', font: fonts.pop, size: 50, sub: 'HONEYWORKS  ·  AYA UKE LIVE COVER', subFont: fonts.ko, color: tone.text, halo: tone.halo });
        if (span.def.lyric === 'none') return;
        const line = lineAt(lines, t);
        const cut = line ? scenes.find((x) => x.start > line.t && x.start - line.t <= BAR / 8) : undefined;
        if (line && !(cut && t < cut.start)) {
          const capSpan = cut && t >= cut.start ? sceneAt(Math.max(t, cut.start)) : span;
          const tt = TONE[capSpan.def.tone];
          shortsCaption(c, t, line, { font: fonts.pop, weight: 400, size: 42, koFont: fonts.ko, color: tt.text, halo: tt.halo, koOnly: capSpan.def.lyric === 'ko' });
        }
      },
    },
    thumbnail(main, portrait) {
      const s = main.canvas.width / W;
      main.setTransform(s, 0, 0, s, 0, 0);
      main.globalAlpha = 1;
      main.globalCompositeOperation = 'source-over';
      main.filter = 'none';
      drawThumb(main, { ...fonts, display: fonts.display ?? fonts.pop }, portrait);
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
        c.imageSmoothingEnabled = true;
      };
      reset(main);
      if (frame.t === null) {
        poster(main);
        return;
      }
      const t = frame.t;
      const video = footageReady(frame.footage) ? frame.footage : null;
      const span = sceneAt(t);
      main.save();
      main.beginPath();
      main.rect(0, 0, W, H);
      main.clip();
      drawScene(main, span, t, video);
      main.restore();
      reset(main);
      gomen3(main, t, span.id);
      if (span.def.lyric !== 'none' && !frame.bare) {
        const line = lineAt(lines, t);
        // 가사가 컷 전환 직전(반 박 안)에 먼저 시작하면 자막은 전환에 맞춰 새 컷과 함께 띄운다
        const cut = line ? scenes.find((x) => x.start > line.t && x.start - line.t <= BAR / 8) : undefined;
        if (line && !(cut && t < cut.start)) {
          const capSpan = cut && t >= cut.start ? sceneAt(Math.max(t, cut.start)) : span;
          caption(main, t, line, TONE[capSpan.def.tone], capSpan.def.lyric !== 'ko');
        }
      }
      // 시작/끝 페이드
      const fade = frame.bare ? 0 : Math.max(1 - clamp(t / 0.3), clamp((t - C.outro) / 1.5));
      if (fade > 0) {
        main.setTransform(1, 0, 0, 1, 0, 0);
        main.globalAlpha = fade;
        main.fillStyle = COL.paper;
        main.fillRect(0, 0, main.canvas.width, main.canvas.height);
        main.globalAlpha = 1;
      }
    },
  };
}
