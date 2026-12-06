import { Gowun_Batang, Yuji_Boku } from 'next/font/google';
import type { MvWork } from '../../types';
import { createMangaehwaRenderer } from './scene';
import { BEAT_PERIOD, BEAT_PHASE, CUE_LIST, DURATION, LYRICS } from './timeline';

// 캔버스 전용 폰트 — preload 없이 렌더 전에 document.fonts.load로 받는다. 굵기는 하나씩.
const batang = Gowun_Batang({ weight: '700', subsets: ['latin'], preload: false });
const brush = Yuji_Boku({ weight: '400', subsets: ['latin'], preload: false });

const lyricText = LYRICS.flatMap((l) => l.ja.map((c) => c.text)).join('');
/** 먹 붓 한자 — 제목·한 글자 장면·구석 구간 이름(장면을 그리며 늘린다) */
const brushText = '滿開花香春梅夜風';

const work: MvWork = {
  duration: DURATION,
  lyrics: LYRICS,
  title: '만개화',
  subtitle: '안예은 · 아야 AyaUke cover',
  cues: CUE_LIST,
  beat: { period: BEAT_PERIOD, phase: BEAT_PHASE },
  fonts: [
    { family: batang.style.fontFamily, text: `${lyricText}안예은만개화cover아야AyaUke` },
    { family: brush.style.fontFamily, text: brushText },
  ],
  createRenderer: (clip) =>
    createMangaehwaRenderer(clip, { lyric: batang.style.fontFamily, brush: brush.style.fontFamily, ui: "'Pretendard Variable', Pretendard, sans-serif" }),
};

export default work;
