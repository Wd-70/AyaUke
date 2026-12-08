import { Dela_Gothic_One, DotGothic16, Gowun_Dodum, Mochiy_Pop_One, Yusei_Magic } from 'next/font/google';
import { CHANNEL_TAG } from '../../thumb-portrait';
import type { MvWork } from '../../types';
import { createKawaikuteRenderer } from './scene';
import { BEAT_PERIOD, BEAT_PHASE, CUE_LIST, DURATION, LYRICS } from './timeline';

// 캔버스 전용 폰트 — preload 없이 렌더 전에 document.fonts.load로 받는다(PLAN.md '글자')
const pop = Mochiy_Pop_One({ weight: '400', subsets: ['latin'], preload: false });
const dot = DotGothic16({ weight: '400', subsets: ['latin'], preload: false });
const hand = Yusei_Magic({ weight: '400', subsets: ['latin'], preload: false });
const ko = Gowun_Dodum({ weight: '400', subsets: ['latin'], preload: false });
// 썸네일 채널 꼬리표 전용(MV 화면엔 안 쓴다) — 다른 작품 썸네일과 같은 글꼴
const display = Dela_Gothic_One({ weight: '400', subsets: ['latin'], preload: false });

const lyricText = LYRICS.flatMap((l) => l.ja.map((c) => c.text)).join('');
const koText = LYRICS.map((l) => l.ko ?? '').join('');
/** 장면에 쓰는 말(가사 밖) — 장면 파일의 글자에서 모았다. 장면 글자를 바꾸면 여기도 */
const extraJa = 'かわいさ—ベレー帽リボン厚底ブツ日傘可愛くてごめん…プライ件ひとこ投稿♡？×嫉妬ｗ痛変っるね⚠送信できませしたミュトえ▸アヤピクろダセチキッおけ準備ぼち幸回努力スケべょうがみあざ女子尊自分磨既読・テタ限界突破ムカ！通知やすモドそファルへゅじ重ズもの前髪軽警告量オバメジ●特集虜趣味り者ゴシ曲げな怖ポ方大切に我慢“れ私”·▶ありがとうしーっ';
const extraKo = '아야원본래플레이어에서재생하면가시작됩니다';
const latin = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789!?.:+-%/() ';

const work: MvWork = {
  duration: DURATION,
  lyrics: LYRICS,
  title: '귀여워서 미안해',
  subtitle: 'HoneyWorks · 아야 AyaUke cover',
  cues: CUE_LIST,
  beat: { period: BEAT_PERIOD, phase: BEAT_PHASE },
  fonts: [
    { family: pop.style.fontFamily, text: `${lyricText}${extraJa}${latin}` },
    { family: dot.style.fontFamily, text: `${lyricText}${extraJa}${latin}` },
    { family: hand.style.fontFamily, text: `${lyricText}${extraJa}` },
    { family: ko.style.fontFamily, text: `${koText}${extraKo}${latin}` },
    { family: display.style.fontFamily, text: CHANNEL_TAG },
  ],
  // 노래 앞 스트리머 말소리(0~1.55) — 반주는 1.90(첫 마디 첫 박)에 들어온다
  mute: [[0, 1.85]],
  createRenderer: (clip) =>
    createKawaikuteRenderer(clip, {
      pop: pop.style.fontFamily,
      dot: dot.style.fontFamily,
      hand: hand.style.fontFamily,
      ko: ko.style.fontFamily,
      display: display.style.fontFamily,
    }),
};

export default work;
