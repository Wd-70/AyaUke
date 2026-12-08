// 귀여워서 미안해 (HoneyWorks 「可愛くてごめん」) — 아야 커버, 2026.03.12 클립 GXLr5EfXsQSH (다시보기 12198177, 25152~25372초)
// 시간은 모두 클립 시작 기준 초. 기획은 PLAN.md.
// 가사 글자는 공식 가사(UtaTen 대조 완료), 타이밍은 자동 정렬 초안 → 편집기에서 줄 시작 탭·박 보정 후 lyrics.json에 둔다.
import type { MvCue, MvLyricLine } from '../../types';
import { type LyricsDoc, toLines } from '../../lyrics-doc';
import lyricsDoc from './lyrics.json';
import cuesDoc from './cues.json';

/**
 * 160 BPM 4/4 — 박 0.375초, 한 마디 1.5초. 마디 첫 박 = 0.48 + 1.5n
 * (반주가 멈췄다 다시 들어오는 70.98·139.98·174.48이 모두 같은 박, 그 박의 킥이 평균 가장 셈 — PLAN.md).
 */
export const BAR = 1.5;
export const BEAT_PERIOD = BAR / 4;
export const BEAT_PHASE = 0.48;
export const DURATION = 220;

export type Cues = Record<keyof typeof cuesDoc, number>;
export const CUES: Cues = cuesDoc;

export const CUE_LABELS: Record<keyof Cues, string> = {
  beatOffset: '박 보정 — 장면 전환·박 연출 전체 (+ 늦게 / − 일찍)',
};

export const CUE_LIST: MvCue[] = (Object.keys(CUE_LABELS) as (keyof Cues)[]).map((id) => ({
  id,
  label: CUE_LABELS[id],
  t: CUES[id],
  ...(id === 'beatOffset' ? { offset: true } : {}),
}));

export const LYRICS: MvLyricLine[] = toLines(lyricsDoc as LyricsDoc);
