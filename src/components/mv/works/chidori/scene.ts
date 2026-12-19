// 千鳥 MV 렌더러.
// 콘셉트(PLAN.md): 바람이 부르는 쪽으로 비틀비틀 걷는 한여름 낮의 산책 — 끝에서는 내가 바람을 부른다.
// 관통하는 소재는 쪽빛 지그재그 선(千鳥の線). 아직 그리지 않은 장면은 콘티(장면 바탕색 + 설명 + 마디·박 표시)로 그린다.
import { drawThumb } from './thumb';
import type { MvClipContext, MvLyricLine, MvRenderer } from '../../types';
import { TAU, beatGrid, chunksShown, clamp, decodeEnvelope, fitSize, lineAt, setFont } from '../../engine';
import { type CamTable, camAt, shortsCaption, shortsTitle } from '../../shorts';
import { ENVELOPE } from './envelope';
import { COL, type Ctx, DEFAULT_FOOTAGE, H, type Kit, type SceneFn, type SceneFrame, TONE, W, cropRect } from './kit';
import { scenes1 } from './scenes1';
import { scenes2 } from './scenes2';
import { scenes3 } from './scenes3';
import { scenes4 } from './scenes4';
import { scenes5 } from './scenes5';
import { BEAT_PERIOD, BEAT_PHASE, CUES, type Cues, LYRICS, type SceneSpan, barTime, scenesOf } from './timeline';

export { W, H };

/** 가사를 장면이 직접 크게 그리는 곳 — 일본어 자막은 숨기고 번역만(장면을 그리면서 채운다) */
const OWN_JA = new Set<string>(['curtainType', 'birdsCall', 'susuki']);

/**
 * 쇼츠 카메라(shorts.ts) — 장면마다 16:9 판의 어디를 얼마나 크게.
 * 쇼츠 ① 후렴1 앞 8마디 「風が私を呼んでいる」 고리(뒤 8마디가 같은 선율), ② 간주2 끝 → 후렴3 → 「私が風を呼んでいる」.
 */
const SHORTS_CAM: CamTable = {
  windCalls: { x: 520, y: 360, zoom: 0.8 },
  birdsCall: { x: 640, y: 340, zoom: 0.5625 },
  myWind: { x: 640, y: 360, zoom: 0.5625 },
  ikou: { x: 640, y: 360, zoom: 0.5625 },
};

export interface SceneFonts {
  /** 일본어 가사 (Zen Old Mincho) */
  ja: string;
  /** 한국어 번역 */
  ko: string;
  /** 화면을 채우는 한 단어 (Dela Gothic One) */
  display: string;
  /** 손글씨 주석 (Klee One) */
  hand: string;
}

export function createChidoriRenderer(clip: MvClipContext, fonts: SceneFonts): MvRenderer {
  const rawEnv = decodeEnvelope(ENVELOPE);
  let lines = LYRICS;
  let C: Cues = CUES;
  let scenes = scenesOf(lines, C);
  let beat = beatGrid(BEAT_PERIOD, BEAT_PHASE + C.beatOffset);

  function derive() {
    scenes = scenesOf(lines, C);
    beat = beatGrid(BEAT_PERIOD, BEAT_PHASE + C.beatOffset);
  }

  const sceneAt = (t: number) => scenes.find((s) => t >= s.start && t < s.end) ?? scenes[scenes.length - 1];
  const footageReady = (v: HTMLVideoElement | null): v is HTMLVideoElement => !!v && v.readyState >= 2 && v.videoWidth > 0;
  const region = clip.footage ?? DEFAULT_FOOTAGE;

  const kit: Kit = {
    fonts,
    dateLabel: clip.sungDateLabel,
    lines: () => lines,
    cues: () => C,
    beat: () => beat,
    bar: (n) => barTime(n, C),
    env: (ch, t) => rawEnv(ch, t),
    footageSrc(video, aspect, zoom = 1) {
      if (!footageReady(video)) return null;
      const vw = video.videoWidth;
      const vh = video.videoHeight;
      return cropRect(vw * region.x, vw * region.w, vh, vw * region.faceX, vh * region.faceY, aspect, zoom);
    },
    footage(c, video, x, y, w, h, zoom = 1) {
      if (!footageReady(video)) return false;
      const vw = video.videoWidth;
      const vh = video.videoHeight;
      const [sx, sy, sw, sh] = cropRect(vw * region.x, vw * region.w, vh, vw * region.faceX, vh * region.faceY, w / h, zoom);
      c.drawImage(video, sx, sy, sw, sh, x, y, w, h);
      return true;
    },
  };

  // 장면 그리기는 구간별 파일(scenes1~)로 채운다 — 없으면 콘티
  const DRAW: Partial<Record<string, SceneFn>> = { ...scenes1(kit), ...scenes2(kit), ...scenes3(kit), ...scenes4(kit), ...scenes5(kit) };

  function drawScene(c: Ctx, span: SceneSpan, t: number, video: HTMLVideoElement | null) {
    const f: SceneFrame = {
      t,
      k: Math.max(0, (t - span.start) / Math.max(0.01, span.end - span.start)),
      age: t - Math.max(0, span.start),
      dur: span.end - Math.max(0, span.start),
      span,
      video,
    };
    c.save();
    (DRAW[span.id] ?? storyboard)(c, f);
    c.restore();
  }

  // ── 콘티(아직 그리지 않은 장면) ──────────────────────

  /** 쪽빛 지그재그 선 — 콘티에서는 마디 진행만큼 그려 박 느낌을 본다 */
  function zigzag(c: Ctx, t: number, color: string) {
    const steps = 16;
    const p = clamp(beat.pos(t) / 4 - Math.floor(beat.pos(t) / 4)) * steps;
    c.save();
    c.strokeStyle = color;
    c.lineWidth = 3;
    c.lineCap = 'round';
    c.lineJoin = 'round';
    c.globalAlpha = 0.5;
    c.beginPath();
    for (let i = 0; i <= Math.ceil(p); i++) {
      const u = Math.min(i, p);
      const x = 140 + (u / steps) * (W - 280);
      const y = H * 0.5 + (i % 2 ? -18 : 18);
      if (i === 0) c.moveTo(x, y);
      else c.lineTo(x, y);
    }
    c.stroke();
    c.restore();
  }

  function storyboard(c: Ctx, f: SceneFrame) {
    const { def, index } = f.span;
    const tone = TONE[def.tone];
    c.fillStyle = tone.bg;
    c.fillRect(0, 0, W, H);
    zigzag(c, f.t, tone.accent);
    // 원본 영상이 들어가는 장면은 그 자리를 미리 보여 준다
    if (def.tech.includes('영상')) {
      const w = 420;
      const h = 300;
      const x = W / 2 - w / 2;
      const y = 150;
      if (!kit.footage(c, f.video, x, y, w, h)) {
        c.fillStyle = 'rgba(0,0,0,0.15)';
        c.fillRect(x, y, w, h);
      }
      c.strokeStyle = tone.accent;
      c.lineWidth = 2;
      c.strokeRect(x, y, w, h);
    }
    c.fillStyle = tone.text;
    c.textBaseline = 'top';
    setFont(c, 64, fonts.ko, 800);
    c.globalAlpha = 0.4;
    c.fillText(String(index).padStart(2, '0'), 52, 40);
    c.globalAlpha = 1;
    setFont(c, 24, fonts.ko, 700);
    c.fillText(def.what, 148, 46, W - 330);
    setFont(c, 18, fonts.ko, 500);
    c.globalAlpha = 0.75;
    c.fillText(`${def.shot}  ·  ${def.tech.join(' + ') || '—'}  ·  ${def.tone}  ·  ${def.id}`, 148, 84, W - 330);
    const idx = beat.index(f.t);
    const inBar = ((idx % 4) + 4) % 4;
    c.textAlign = 'right';
    c.fillText(`마디 ${Math.floor(idx / 4)} · 박 ${inBar + 1}`, W - 84, 48);
    c.globalAlpha = 0.3 + 0.7 * beat.pulse(f.t, 5);
    c.beginPath();
    c.arc(W - 58, 58, inBar === 0 ? 13 : 7, 0, TAU);
    c.fill();
    c.globalAlpha = 1;
  }

  // ── 가사 ────────────────────────────────────────────

  /** 아래 가운데 자막 — 명조 덩어리가 순서대로 스며 나오고, 한국어는 그 아래. 장면 바탕에 맞춘 글자색 + 부드러운 테 */
  function caption(c: Ctx, t: number, line: MvLyricLine, ja: boolean, tone: (typeof TONE)[keyof typeof TONE]) {
    const out = clamp((line.end + 0.3 - t) / 0.3);
    c.save();
    c.lineJoin = 'round';
    if (ja) {
      const shown = chunksShown(line, t);
      const full = line.ja.map((j) => j.text).join('');
      const size = fitSize(c, full, fonts.ja, 42, 1100, 600);
      setFont(c, size, fonts.ja, 600);
      c.textBaseline = 'alphabetic';
      c.textAlign = 'left';
      let x = W / 2 - c.measureText(full).width / 2;
      for (let i = 0; i < line.ja.length; i++) {
        const ch = line.ja[i];
        const w = c.measureText(ch.text).width;
        if (i < shown) {
          const k = clamp((t - ch.t) / 0.18);
          c.globalAlpha = out * k;
          c.lineWidth = 8;
          c.strokeStyle = tone.halo;
          c.strokeText(ch.text, x, 636 - (1 - k) * 6);
          c.fillStyle = tone.text;
          c.fillText(ch.text, x, 636 - (1 - k) * 6);
        }
        x += w;
      }
    }
    if (line.ko) {
      c.globalAlpha = out * clamp((t - line.t) * 6);
      setFont(c, 20, fonts.ko, 600);
      c.textAlign = 'center';
      c.textBaseline = 'alphabetic';
      c.lineWidth = 5;
      c.strokeStyle = tone.halo;
      c.strokeText(line.ko, W / 2, 674);
      c.fillStyle = tone.text;
      c.fillText(line.ko, W / 2, 674);
    }
    c.restore();
  }

  function poster(c: Ctx) {
    c.fillStyle = COL.paper;
    c.fillRect(0, 0, W, H);
    c.save();
    c.strokeStyle = COL.ink;
    c.lineWidth = 3;
    c.lineCap = 'round';
    c.lineJoin = 'round';
    c.beginPath();
    for (let i = 0; i <= 12; i++) c.lineTo(420 + i * 37, 470 + (i % 2 ? -10 : 10));
    c.stroke();
    c.textAlign = 'center';
    c.fillStyle = '#232a36';
    setFont(c, 150, fonts.ja, 600);
    c.fillText('千鳥', W / 2, 380);
    setFont(c, 22, fonts.ko, 600);
    c.fillStyle = 'rgba(35,42,54,0.8)';
    c.fillText(clip.sungDateLabel ? `ヨルシカ · AyaUke cover · ${clip.sungDateLabel}` : 'ヨルシカ · AyaUke cover', W / 2, 540);
    setFont(c, 20, fonts.ko, 600);
    c.fillStyle = 'rgba(35,42,54,0.6)';
    c.fillText('▶  아래 플레이어에서 재생하면 MV가 시작됩니다', W / 2, 650);
    c.restore();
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
        const span = sceneAt(t);
        const tone = TONE[span.def.capTone ?? span.def.tone];
        shortsTitle(c, { title: '千鳥', font: fonts.ja, size: 62, sub: 'YORUSHIKA  ·  AYA UKE LIVE COVER', subFont: fonts.ko, color: tone.text, halo: tone.halo });
        const line = lineAt(lines, t);
        const cut = line ? scenes.find((x) => x.start > line.t && x.start - line.t <= 0.5) : undefined;
        if (line && t < C.endTitle && !(cut && t < cut.start)) {
          const tt = TONE[(cut && t >= cut.start ? sceneAt(cut.start) : span).def.capTone ?? span.def.tone];
          shortsCaption(c, t, line, { font: fonts.ja, weight: 700, size: 44, koFont: fonts.ko, color: tt.text, halo: tt.halo, koOnly: OWN_JA.has(span.id) });
        }
      },
    },
    thumbnail(main, frame) {
      const s = main.canvas.width / W;
      main.setTransform(s, 0, 0, s, 0, 0);
      main.globalAlpha = 1;
      main.globalCompositeOperation = 'source-over';
      main.filter = 'none';
      drawThumb(main, fonts, frame);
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
      if (t === null) {
        poster(main);
        return;
      }
      const video = footageReady(frame.footage) ? frame.footage : null;
      const span = sceneAt(t);
      main.save();
      main.beginPath();
      main.rect(0, 0, W, H);
      main.clip();
      drawScene(main, span, t, video);
      main.restore();
      reset(main);

      if (frame.bare) return;
      const line = lineAt(lines, t);
      // 가사가 장면 전환 직전(0.5초 안)에 먼저 시작하면(후렴 첫 줄의 당김음 등) 자막은 전환에 맞춰 새 장면과 함께 띄운다
      const cut = line ? scenes.find((x) => x.start > line.t && x.start - line.t <= 0.5) : undefined;
      if (line && t < C.endTitle && !(cut && t < cut.start)) caption(main, t, line, !OWN_JA.has(span.id), TONE[span.def.capTone ?? span.def.tone]);

      // 시작/끝 페이드 — 크림 종이로 열고 닫는다
      main.setTransform(1, 0, 0, 1, 0, 0);
      const fade = Math.max(1 - clamp(t / 0.4), clamp((t - C.outro) / 1.2));
      if (fade > 0) {
        main.globalAlpha = fade;
        main.fillStyle = COL.paper;
        main.fillRect(0, 0, main.canvas.width, main.canvas.height);
      }
      main.globalAlpha = 1;
    },
  };
}
