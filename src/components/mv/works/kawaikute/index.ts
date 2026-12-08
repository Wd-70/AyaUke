import { DotGothic16, Gowun_Dodum, Mochiy_Pop_One, Yusei_Magic } from 'next/font/google';
import type { MvWork } from '../../types';
import { createKawaikuteRenderer } from './scene';
import { BEAT_PERIOD, BEAT_PHASE, CUE_LIST, DURATION, LYRICS, SCENES } from './timeline';

// 캔버스 전용 폰트 — preload 없이 렌더 전에 document.fonts.load로 받는다(PLAN.md '글자')
const pop = Mochiy_Pop_One({ weight: '400', subsets: ['latin'], preload: false });
const dot = DotGothic16({ weight: '400', subsets: ['latin'], preload: false });
const hand = Yusei_Magic({ weight: '400', subsets: ['latin'], preload: false });
const ko = Gowun_Dodum({ weight: '400', subsets: ['latin'], preload: false });

const lyricText = LYRICS.flatMap((l) => l.ja.map((c) => c.text)).join('');
const koText = LYRICS.map((l) => l.ko ?? '').join('');
/** 시안에 쓰는 말 — 장면을 그리며 늘린다 */
const extraJa = '痛い変わってるねくない？ｗ送信できませんでした⚠かわいくてごめん♡ごめんChu!SMILE!0123456789EQUIPおでかけ重さかわいさ+MAX!!▸厚底ブーツリュックくし変わり者バカにされても曲げたくない“それが私”ざまあ';
const extraKo = '시안인물리플라이후렴사진부스장비거울풀밭핑크블랙유메카와파스텔크림라벤더노랑그린아야베레모검은리본트윈테일허벅지께하트별핀바보털에가려짐기준그림원피스·—()"그것이나야"3D만화풍명암광택Y2K정면옆/4비스듬';
/** 뼈대(콘티) 글자 — 컷 설명·기법·마디 표시 */
const contiText = SCENES.map((d) => `${d.what}${d.also ?? ''}${d.tech.join('')}${d.tone}${d.id}`).join('') +
  '마디박＋시안그림제작때이컷에맞춰다시0123456789.·+-()';

const work: MvWork = {
  duration: DURATION,
  lyrics: LYRICS,
  title: '귀여워서 미안해',
  subtitle: 'HoneyWorks · 아야 AyaUke cover',
  cues: CUE_LIST,
  beat: { period: BEAT_PERIOD, phase: BEAT_PHASE },
  fonts: [
    { family: pop.style.fontFamily, text: `${lyricText}${extraJa}` },
    { family: dot.style.fontFamily, text: `${lyricText}${extraJa}0123456789/BARVERSCHOUINLPTEQMXDGF—▸` },
    { family: hand.style.fontFamily, text: `${lyricText}${extraJa}` },
    { family: ko.style.fontFamily, text: `${koText}${extraKo}${contiText}ABC` },
  ],
  // 노래 앞 스트리머 말소리(0~1.55) — 반주는 1.90(첫 마디 첫 박)에 들어온다
  mute: [[0, 1.85]],
  createRenderer: (clip) =>
    createKawaikuteRenderer(clip, {
      pop: pop.style.fontFamily,
      dot: dot.style.fontFamily,
      hand: hand.style.fontFamily,
      ko: ko.style.fontFamily,
    }),
};

export default work;
