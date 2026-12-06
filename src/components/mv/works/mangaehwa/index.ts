import { Gowun_Batang, Yuji_Boku } from 'next/font/google';
import type { MvWork } from '../../types';
import { type LyricsDoc, toLines } from '../../lyrics-doc';
import lyricsDoc from './lyrics.json';
import { BAR, BAR_PHASE, LAB_DURATION, createLab } from './lab';

// 캔버스 전용 폰트 — preload 없이 렌더 전에 document.fonts.load로 받는다. 굵기는 하나씩.
const batang = Gowun_Batang({ weight: '700', subsets: ['latin'], preload: false });
const brush = Yuji_Boku({ weight: '400', subsets: ['latin'], preload: false });

const LYRICS = toLines(lyricsDoc as LyricsDoc);
const lyricText = LYRICS.flatMap((l) => l.ja.map((c) => c.text)).join('');

const work: MvWork = {
  duration: LAB_DURATION,
  lyrics: LYRICS,
  title: '만개화',
  subtitle: '안예은 · 아야 AyaUke cover',
  // 박 그리드는 마디(62 BPM 4/4)의 한 박 — 편집기 박자 탭용
  beat: { period: BAR / 4, phase: BAR_PHASE },
  fonts: [
    { family: batang.style.fontFamily, text: `${lyricText}안예은만개화cover아야AyaUke시험판` },
    { family: brush.style.fontFamily, text: '滿開花' },
  ],
  createRenderer: (clip) =>
    createLab(clip, { lyric: batang.style.fontFamily, brush: brush.style.fontFamily, ui: "'Pretendard Variable', Pretendard, sans-serif" }, LYRICS),
};

export default work;
