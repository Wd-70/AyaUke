import { describe, expect, it, vi } from 'vitest';
import { hasMv, mvClipSettings } from '../../registry';
import { TIMING_FILES } from '../../timing-files';
import { ENVELOPE } from './envelope';
import work from './index';
import { BEAT_PERIOD, BEAT_PHASE, CUES, DURATION, LYRICS, SCENES, scenesOf } from './timeline';

vi.mock('next/font/google', () => {
  const font = () => ({ style: { fontFamily: 'sans-serif' } });
  return { Dela_Gothic_One: font, Gowun_Batang: font, Jua: font, Shrikhand: font };
});

const clip = { songId: '686f6ce9f4cd24e5e3c69f34', shareId: '8fWqXzQdGjOs', startTime: 12672, endTime: 12858 };

describe('HoneyHeart♡ 편집용 콘티', () => {
  it('썸네일 렌더러와 채널 꼬리표용 글꼴을 함께 준비한다', () => {
    expect(work.createRenderer({ sungDateLabel: null }).thumbnail).toBeTypeOf('function');
    expect(work.fonts).toContainEqual(expect.objectContaining({ text: 'AyaUke MV' }));
  });

  it('3월 기준 범위만 열고 운영에서는 숨긴다', () => {
    expect(hasMv(clip)).toBe(true);
    expect(hasMv({ ...clip, startTime: 12671 })).toBe(false);
    expect(mvClipSettings(clip).footage).toEqual({ x: 0.35, w: 0.43, faceX: 0.60, faceY: 0.45 });
    expect(TIMING_FILES[clip.songId]).toEqual({
      lyrics: 'src/components/mv/works/honeyheart/lyrics.json',
      cues: 'src/components/mv/works/honeyheart/cues.json',
    });
    vi.stubEnv('NODE_ENV', 'production');
    try {
      expect(hasMv(clip)).toBe(false);
    } finally {
      vi.unstubAllEnvs();
    }
  });

  it('186초 전 구간을 겹치지 않는 64컷으로 채운다', () => {
    const spans = scenesOf();
    expect(spans).toHaveLength(64);
    expect(new Set(spans.map(s => s.id)).size).toBe(64);
    expect(DURATION).toBe(clip.endTime - clip.startTime);
    spans.forEach((span, i) => {
      expect(span.start).toBe(i ? spans[i - 1].end : 0);
      expect(span.end).toBeGreaterThan(span.start);
      expect(SCENES[i].what).toBeTruthy();
    });
    expect(spans[63].end).toBe(DURATION);
    expect(ENVELOPE.low.length).toBe(DURATION * ENVELOPE.fps);
  });

  it('가사·마디·방송 시각은 서로 독립적으로 움직인다', () => {
    expect(BEAT_PHASE + 4 * BEAT_PERIOD * 49).toBeCloseTo(74.355);
    expect(work.beat).toEqual({ phase: 0.855, period: 0.375 });
    expect(work.cues).toContainEqual(expect.objectContaining({ id: 'beatOffset', offset: true, t: CUES.beatOffset }));
    const renderer = work.createRenderer({ sungDateLabel: null });
    renderer.setCues!({ beatOffset: 0.08 });
    const spans = renderer.scenes!();
    expect(spans[0].start).toBe(0);
    expect(spans[4].start).toBeCloseTo(8.435);
    expect(spans[5].start).toBe(9.6);
    expect(spans[54].start).toBe(LYRICS[45].t);
    expect(spans[63]).toMatchObject({ start: 182.35, end: 186 });
    const lines = structuredClone(LYRICS);
    lines[40].ja[2].t += 0.12;
    renderer.setLyrics!(lines);
    const moved = renderer.scenes!();
    expect(moved[48].start).toBeCloseTo(lines[40].ja[2].t);
    expect(moved[47].end).toBe(moved[48].start);
    expect(moved[49]).toEqual(spans[49]);
    expect(moved[4]).toEqual(spans[4]);
    expect(moved[62].start).toBe(lines[53].t);
    expect(moved[62].end).toBe(182.35);
  });

  it('공식 가사 55줄을 보존하며 각 줄은 편집기 저장 조건을 만족한다', () => {
    expect(LYRICS).toHaveLength(55);
    expect(LYRICS.filter(l => l.ja[0].text.startsWith('click me'))).toHaveLength(3);
    expect(LYRICS.filter(l => l.ja[0].text.startsWith('쿵 하고'))).toHaveLength(2);
    for (const line of LYRICS) {
      let last = 0;
      for (const chunk of line.ja) {
        expect(chunk.t).toBeGreaterThanOrEqual(last);
        last = chunk.t;
      }
      expect(line.end).toBeGreaterThan(last);
    }
  });
});
