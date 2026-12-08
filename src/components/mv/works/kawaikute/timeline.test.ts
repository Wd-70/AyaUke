import { describe, expect, it } from 'vitest';
import { CUES, CUE_LIST, DURATION, GOMEN3, LYRICS, SCENES, barAt, barTime, gomenBeats, scenesOf } from './timeline';

describe('cues', () => {
  it('cues.json 항목과 편집기 목록이 일치', () => {
    expect(CUE_LIST.map((c) => c.id).sort()).toEqual(Object.keys(CUES).sort());
  });

  it('반주 멈춤은 다시 들어오는 마디 첫 박 앞', () => {
    expect(CUES.stop2).toBeLessThan(barTime(47, CUES));
    expect(CUES.stop3).toBeLessThan(barTime(93, CUES));
    expect(CUES.hit).toBeGreaterThan(CUES.stop4);
  });
});

describe('scenesOf', () => {
  it('스토리보드 99컷(같은 화면 줄은 앞 컷에 합침, 탭 뒤 간주 두 곳이 사라져 7컷을 앞뒤 컷에 합침), id가 겹치지 않고 빈틈없이 이어진다', () => {
    const s = scenesOf(LYRICS, CUES);
    expect(s).toHaveLength(99);
    expect(new Set(SCENES.map((d) => d.id)).size).toBe(99);
    s.slice(1).forEach((x, i) => {
      expect(x.start).toBe(s[i].end);
      expect(x.start).toBeGreaterThan(s[i].start);
    });
    expect(s[s.length - 1].end).toBeGreaterThan(DURATION);
  });

  it('지금 가사 타이밍에서 컷 시각이 스스로 순서대로다(최소 간격으로 밀린 컷이 없다)', () => {
    const s = scenesOf(LYRICS, CUES);
    s.slice(1).forEach((x, i) => expect(x.start - s[i].start, `${s[i].id} → ${x.id}`).toBeGreaterThan(0.3));
  });

  it('한 마디에 화면 전체가 두 번 바뀌지 않는다(광과민 — 160BPM이라 마디에 한 번)', () => {
    const s = scenesOf(LYRICS, CUES).slice(1);
    s.slice(1).forEach((x, i) => {
      expect(Math.floor(barAt(x.start, CUES)), `${s[i].id} → ${x.id}`).not.toBe(Math.floor(barAt(s[i].start, CUES)));
    });
  });

  it('원본 화면 자리(사진 부스·셀카·두 색 인쇄·바탕화면 창·잡지 표지·거울·후렴3 앞·후렴3 몰아 보기)', () => {
    const footage = SCENES.filter((d) => d.tech.includes('원본')).map((d) => d.id);
    expect(footage).toEqual(['booth', 'selfie', 'whisper', 'videoWindow', 'magazine', 'mirror', 'voiceOnly', 'voiceHeart', 'recap']);
  });

  it('가사 타이밍을 고치면 그 줄에 붙은 컷이 따라 움직이고, 박 보정은 마디에 붙은 컷만 민다', () => {
    const moved = LYRICS.map((l, i) => (i === 19 ? { ...l, t: l.t + 0.2, ja: l.ja.map((c) => ({ ...c, t: c.t + 0.2 })) } : l));
    expect(scenesOf(moved, CUES).find((x) => x.id === 'selfie')!.start).toBeCloseTo(LYRICS[19].t + 0.2);
    const s = scenesOf(LYRICS, { ...CUES, beatOffset: CUES.beatOffset + 0.08 });
    expect(s.find((x) => x.id === 'pixelRun')!.start).toBeCloseTo(barTime(48, CUES) + 0.08);
    expect(s.find((x) => x.id === 'selfie')!.start).toBe(LYRICS[19].t);
  });
});

describe('「ご・め・ん」 세 박', () => {
  it('Chu! 줄 열 곳, 목소리만 남는 후렴3 앞(49·51줄)은 뺀다', () => {
    expect(GOMEN3.map((g) => g.line)).toEqual([11, 13, 15, 17, 30, 32, 34, 36, 53, 55]);
    GOMEN3.forEach((g) => expect(LYRICS[g.line - 1].ja[0].text.startsWith('Chu')).toBe(true));
  });

  it('부른 리듬(ご 반 박 → め 한 박 → ん)대로 이어지고, 그 줄의 「ごめん」 덩어리 안(다음 줄 전)에 떨어진다', () => {
    // 사용자 탭(2026-12-08) 뒤 — 후렴3(53·55줄)까지 모두 그 줄 안에 떨어진다. 간격은 음높이로 잰 것(gomenBeats 설명)
    GOMEN3.forEach((g) => {
      const [go, me, n] = gomenBeats(g, CUES);
      expect(me - go).toBeCloseTo(0.1875);
      expect(n - me).toBeCloseTo(0.375);
      const line = LYRICS[g.line - 1];
      expect(go).toBeGreaterThan(line.ja[line.ja.length - 1].t);
      expect(n).toBeLessThan(LYRICS[g.line].t);
    });
  });
});
