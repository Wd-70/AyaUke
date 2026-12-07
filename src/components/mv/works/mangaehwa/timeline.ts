// 만개화 (안예은) — 아야 커버, 2026.08.14 클립 HbQj46qqQmqA (다시보기 14695290, 9482~9729초)
// 시간은 모두 클립 시작 기준 초. 기획은 PLAN.md — 장면 번호·내용이 그 표와 같다.
// 가사 글자는 공식 가사(지니 대조 완료), 타이밍은 자동 정렬 초안(후렴2·3·브릿지는 추정) → 편집기에서 다듬어 lyrics.json에 둔다.
import type { MvCue, MvLyricLine, MvSection } from '../../types';
import { type LyricsDoc, toLines } from '../../lyrics-doc';
import lyricsDoc from './lyrics.json';
import cuesDoc from './cues.json';

/**
 * 62 BPM 느린 4/4 — 한 마디 3.8707초. 마디 첫 박 = 2.49 + 3.8707n (후렴2 드럼 126.35·후렴3 184.41 킥으로 확인, PLAN.md).
 * 가사 한 줄 ≈ 2마디. 노래는 마디 첫 박보다 반 박~한 박 먼저 들어온다(못갖춘마디).
 * 가사가 없는 곳(간주·멈춤·꼬리)의 장면은 마디에, 나머지는 가사 타이밍에 붙인다.
 */
export const BAR = 3.8707;
export const BEAT_PERIOD = BAR / 4;
export const BEAT_PHASE = 2.49;
export const DURATION = 247;

/** 효과 시각 — cues.json (로컬 편집기 `/mv/[id]/edit`의 "효과" 탭으로 조정) */
export type Cues = Record<keyof typeof cuesDoc, number>;
export const CUES: Cues = cuesDoc;

/** 편집기에 보이는 이름 — 순서도 이대로 */
export const CUE_LABELS: Record<keyof Cues, string> = {
  beatOffset: '박 보정 — 장면 전환·박 연출 전체 (+ 늦게 / − 일찍)',
  drums: '후렴2 드럼 첫 킥 — 빛 가지가 진짜 꽃가지로 (장면 16)',
  stop: '브릿지 거의 무음 — 꽃잎이 먹물 연못에 닿음 (장면 21)',
  burst: '「생을 채우네」의 「네」 — 먹 방울이 터지며 만개 (장면 24, 첫 킥보다 약 0.65초 앞)',
  songEnd: '노래 끝 — 한지로 돌아와 낙관, 무음 꼬리 (장면 31)',
  outro: '페이드 아웃',
};

const OFFSET_IDS: (keyof Cues)[] = ['beatOffset'];
const SECTION_IDS: (keyof Cues)[] = ['drums', 'burst'];

export const CUE_LIST: MvCue[] = (Object.keys(CUE_LABELS) as (keyof Cues)[]).map((id) => ({
  id,
  label: CUE_LABELS[id],
  t: CUES[id],
  ...(SECTION_IDS.includes(id) ? { section: true } : {}),
  ...(OFFSET_IDS.includes(id) ? { offset: true } : {}),
}));

/** 가사 타이밍 — lyrics.json (로컬 편집기 `/mv/[id]/edit`로 조정) */
export const LYRICS: MvLyricLine[] = toLines(lyricsDoc as LyricsDoc);

/**
 * 「꽃잎이 되려 하네」의 「하」(후렴2·후렴3) — 꽃잎이 터지는 자리. 보컬에서 'ㅎ' 뒤 모음이 시작하는 순간을 쟀다
 * (137.66~137.75·199.57~199.60 숨소리 뒤 G♯4). 그 뒤 「네」에서 C6로 뛰지만 터지는 느낌은 「하」(2026-12-07 사용자).
 * 소리는 움직이지 않으므로 고정 시각
 */
export const HA = [137.78, 199.63] as const;

/** 마디 번호(0부터, 소수 가능) → 시각 */
export const barTime = (bar: number, c: Cues) => BEAT_PHASE + c.beatOffset + bar * BAR;
/** 시각 → 마디 위치(소수) */
export const barAt = (t: number, c: Cues) => (t - BEAT_PHASE - c.beatOffset) / BAR;

// ── 장면 ──────────────────────────────────────────

/** 표현 기법(PLAN.md 약호) */
export type Tech = '수묵' | '세로' | '선화' | '실루엣' | '입자' | '타이포' | '영상' | '향기선' | '여백' | '반사' | '색';

/** 장면의 바탕 — PLAN.md 색 규칙(한 장면 = 바탕 하나 + 강조 하나) */
export type Tone = 'paper' | 'blossom' | 'night' | 'spring' | 'wind' | 'sky' | 'dusk' | 'inkSpring';

/** 시험판에서 확인한 그림(sheets.ts) — 이 장면은 콘티 대신 그것을 그린다 */
export type Drawn = 'spring' | 'night' | 'chorus2' | 'bloom2' | 'bridge' | 'bloom3' | 'outro';

export interface SceneDef {
  id: string;
  /**
   * 시작: [가사 줄 번호(1부터), 덩어리 번호(0부터)] — 그 말이 시작하는 시각(사용자가 맞춘 가사 타이밍),
   * 마디 번호(소수 가능 — 가사가 없는 간주·멈춤·꼬리), 'start'(클립 시작), 효과 시각 이름
   */
  at: [number, number] | number | 'start' | keyof Cues;
  /** 무엇을 보여 주나 */
  what: string;
  /** 구도 */
  shot: string;
  tech: Tech[];
  tone: Tone;
  /** 확인된 그림으로 그리는 장면 */
  drawn?: Drawn;
  /** 확인된 그림 위에 더 얹을 것(제작 때) */
  todo?: string;
  /** 가사 놓는 법 — 기본은 아래 가운데. 'vertical' = 오른쪽 세로쓰기(1절·브릿지), 'none' = 장면이 직접 씀 */
  lyric?: 'vertical' | 'none';
}

/** PLAN.md '장면 표'와 같은 순서·번호(0부터) */
export const SCENES: SceneDef[] = [
  // 전주 · 1절 — 한지 크림 + 먹. 한 그루를 지우지 않고 화가의 순서로 이어 그린다(시험판 확인)
  { id: 'inkDrop', at: 'start', what: '빈 한지에 먹 한 방울이 떨어져 번짐', shot: '한지 정면, 가득', tech: ['수묵'], tone: 'paper', drawn: 'spring' },
  { id: 'firstStroke', at: 0, what: '2.49 첫 음에 붓이 출발해 갈필로 줄기를 그어 나감 · 세로 제목 「滿開花」', shot: '가까이, 줄기 따라', tech: ['수묵', '세로'], tone: 'paper', drawn: 'spring' },
  { id: 'bigBranches', at: 2, what: '굵은 가지들이 차례로 뻗음', shot: '조금 물러남', tech: ['수묵'], tone: 'paper', drawn: 'spring' },
  { id: 'verticalVerse', at: [1, 0], what: '잔가지가 퍼지는 동안 1절 가사', shot: '한 그루 쪽으로 천천히', tech: ['수묵', '세로'], tone: 'paper', drawn: 'spring', lyric: 'vertical' },
  { id: 'firstPink', at: [2, 0], what: '「다시 피었다」(29.04)에 처음으로 분홍 한 송이', shot: '한 그루 전체로 물러나는 중', tech: ['수묵', '선화'], tone: 'paper', drawn: 'spring', lyric: 'vertical' },
  { id: 'scentRise', at: [3, 0], what: '한 그루가 다 그려짐 — 한 그루 전체', shot: '한 그루 전체', tech: ['수묵', '향기선'], tone: 'paper', drawn: 'spring', lyric: 'vertical' },
  { id: 'bleedFootage', at: [4, 0], what: '먹이 번지는 자리에서 원본 아야 · 후렴 첫 박 직전 1.6초에 번짐이 화면을 다 덮음', shot: '오른쪽 번짐 → 화면 가득', tech: ['수묵', '영상'], tone: 'paper', drawn: 'spring', lyric: 'vertical' },
  // 후렴 1 — 처음 색. 번짐이 걷히면 새 종이
  { id: 'newSheet', at: [5, 0], what: '번짐이 걷히며 새 종이 — 오른쪽 위에서 늘어지는 새 가지를 붓이 그림', shot: '거의 세운 종이', tech: ['수묵', '색'], tone: 'blossom', drawn: 'spring' },
  { id: 'petalFall', at: [6, 0], what: '꽃이 부른 만큼 핌 · 62.5 C5 정점에 꽃잎이 작게 흩날림', shot: '한 그루 전체로 살짝 물러남', tech: ['입자', '향기선'], tone: 'blossom', drawn: 'spring' },
  { id: 'clothDance', at: [7, 0], what: '가지가 다 그려지고 꽃이 차오름', shot: '한 그루 전체', tech: ['수묵', '선화', '색'], tone: 'blossom', drawn: 'spring' },
  { id: 'scentFill', at: [8, 0], what: '향기 선(노래의 음높이)이 흐르고 꽃 많은 쪽으로 천천히 다가감', shot: '꽃 쪽으로 다가감', tech: ['향기선', '색'], tone: 'blossom', drawn: 'spring' },
  // 간주 1 · 2절 — 밤 쪽빛 + 반딧불
  { id: 'fireflies', at: 21.5, what: '밤, 꽃잎이 하나씩 떨어지다 땅에 닿는 순간 반딧불로 바뀌어 떠오름 (87.5~93 허밍)', shot: '땅 가까이, 낮게', tech: ['입자'], tone: 'night', drawn: 'night' },
  { id: 'fadingGrove', at: [9, 0], what: '달빛 아래 매화나무 여러 그루의 먹 그림 — 한 그루씩 먹이 바래 사라지고 한 그루만 남음', shot: '와이드, 지평선 낮게', tech: ['수묵'], tone: 'night', drawn: 'night' },
  { id: 'aloneMoon', at: [10, 0], what: '남은 나무 아래 앉은 아야의 달빛 역광 실루엣 · 여백에 「홀로」 세로 두 글자', shot: '나무·인물 옆, 넓은 여백', tech: ['실루엣', '세로'], tone: 'night', drawn: 'night' },
  { id: 'firefliesRise', at: [11, 0], what: '풀숲에서 반딧불이 한꺼번에 일어나 아야 둘레를 감아 오름', shot: '아래서 올려다봄', tech: ['입자'], tone: 'night', drawn: 'night' },
  { id: 'lightBranch', at: [12, 0], what: '반딧불이 모여 밤하늘에 빛으로 된 매화 가지를 그림(별자리처럼)', shot: '밤하늘 와이드', tech: ['입자'], tone: 'night', drawn: 'night' },
  // 후렴 2 — 드럼, 처음 크게 핌
  { id: 'beatBranch', at: 'drums', what: '드럼 킥에 빛 가지가 진짜 꽃가지로 · 연분홍 하늘을 가로질러 가지가 마디마다 뻗음', shot: '가지 끝을 따라 옆으로', tech: ['수묵', '색'], tone: 'spring', drawn: 'chorus2' },
  { id: 'scroll', at: [14, 0], what: '위에서 족자가 펼쳐지며 그 안에 원본 아야 영상 · 139~141 C6에 족자 밖으로 꽃잎이 쏟아짐', shot: '족자 정면', tech: ['영상', '입자'], tone: 'spring', drawn: 'bloom2' },
  { id: 'danceAbove', at: [15, 0], what: '바로 위에서 내려다본 아야가 돌면 흰 천이 원을 그리고, 그 원을 따라 꽃이 고리처럼 핌', shot: '바로 위', tech: ['선화', '색'], tone: 'spring', drawn: 'bloom2' },
  { id: 'hyang', at: [16, 0], what: '「香」 한 글자가 화면을 채워 잘리고, 획 사이로 꽃잎이 쏟아져 차오름', shot: '글자 크게', tech: ['타이포', '입자'], tone: 'inkSpring', drawn: 'bloom2' },
  // 멈춤 · 브릿지 — 색을 걷어 냄
  { id: 'slowPetal', at: [17, 0], what: '꽃잎이 공중에 아주 느리게 떠 있고, 꽃잎 하나만 천천히 떨어져 먹물 연못으로', shot: '회청 여백, 꽃잎 작게', tech: ['여백'], tone: 'wind', drawn: 'bridge', lyric: 'vertical' },
  { id: 'inkPond', at: 'stop', what: '소리가 끊긴 순간 꽃잎이 먹물 연못에 닿아 파문, 물에 지난 봄의 매화 숲이 거꾸로 비쳤다 흔들림', shot: '바로 위, 수면', tech: ['수묵', '반사'], tone: 'night', drawn: 'bridge', lyric: 'vertical' },
  { id: 'windUp', at: [18, 0], what: '바람이 아래에서 불어 꽃잎이 위로 솟구침, 171 끊김에 한순간 떠서 멈칫(느려짐)', shot: '아래→위 틸트', tech: ['입자'], tone: 'wind', drawn: 'bridge', lyric: 'vertical' },
  { id: 'joinStroke', at: [19, 0], what: '중간이 끊긴 먹 가지를 아야의 손이 붓으로 이어 그림 → 번짐 속에 원본 아야 영상 · 빈 2초 동안 붓끝에 먹 한 방울', shot: '손·붓 클로즈업 → 번짐', tech: ['수묵', '영상'], tone: 'paper', drawn: 'bridge', lyric: 'vertical' },
  // 후렴 3 — 곡에서 가장 진한 화면
  { id: 'fullBloom', at: 'burst', what: '「채우네」의 「네」(183.61)에 먹 방울이 터지며 화면 전체가 만개한 매화 숲 · 185.5 C6에 꽃잎이 한꺼번에 날림 · 그 뒤 두 박마다 꽃잎 바람이 화면 가득', shot: '와이드, 숲 가득', tech: ['수묵', '입자', '색'], tone: 'sky', drawn: 'bloom3' },
  { id: 'ayaWind', at: [21, 0], what: '색을 입은 아야 정면 전신, 바람에 머리·치마가 날리고 꽃잎이 둘레를 휘돎', shot: '정면 전신, 천천히 돎', tech: ['선화', '입자', '색'], tone: 'sky', drawn: 'bloom3' },
  { id: 'footageBig', at: [22, 0], what: '원본 아야 영상 크게, 둘레를 흰 천과 꽃잎이 휘돎 · 201~203 C6에 영상 가장자리에서 꽃이 터져 나옴', shot: '영상 크게, 정면', tech: ['영상', '입자'], tone: 'sky', drawn: 'bloom3' },
  { id: 'firstBranchFull', at: [23, 0], what: '1절의 그 한 그루가 같은 구도로 끝까지 만개(전후 대비) · 향기 선이 가지 끝에서 하늘로', shot: '1절 한 그루 전체와 같은 구도', tech: ['수묵', '색', '향기선'], tone: 'blossom', drawn: 'bloom3' },
  // 아웃트로 · 꼬리 — 해 질 녘 → 한지
  { id: 'holdPetals', at: [24, 0], what: '아야가 두 손에 꽃잎을 모아 가슴께에 품음, 손 사이로 빛', shot: '손·가슴 클로즈업', tech: ['선화', '색'], tone: 'dusk', drawn: 'outro' },
  { id: 'skyward', at: [25, 0], what: '손을 펼치자 꽃잎이 하늘로 — 꽃잎이 멀어지며 작아짐 · 가사는 지평선 위에 한 단어씩', shot: '아래서 올려다봄', tech: ['입자', '타이포'], tone: 'dusk', drawn: 'outro', lyric: 'none' },
  { id: 'stars', at: [25, 1], what: '해 질 녘 높은 하늘, 꽃잎들이 하나씩 별이 되어 남음', shot: '하늘만', tech: ['입자'], tone: 'dusk', drawn: 'outro', lyric: 'none' },
  { id: 'seal', at: 'songEnd', what: '한지로 돌아와 만개한 가지 먹그림 · 세로 크레딧 · 작은 네모 낙관이 찍힘 · 꽃잎 하나가 천천히 떨어짐 (무음 12초)', shot: '1절 한 그루와 같은 구도', tech: ['수묵', '세로'], tone: 'paper', drawn: 'outro', lyric: 'none' },
];

export interface SceneSpan extends MvSection {
  /** SCENES 안 번호 = PLAN.md 장면 번호 */
  index: number;
  def: SceneDef;
}

function sceneStart(def: SceneDef, lines: MvLyricLine[], c: Cues) {
  if (def.at === 'start') return -1;
  if (Array.isArray(def.at)) {
    const line = lines[def.at[0] - 1];
    return line?.ja[Math.min(def.at[1], line.ja.length - 1)]?.t ?? 0;
  }
  return typeof def.at === 'number' ? barTime(def.at, c) : c[def.at];
}

/** 장면 경계 — 가사에 붙은 장면은 가사 타이밍을 고치면 같이 움직이고, 마디에 붙은 장면은 박 보정을 따른다 */
export function scenesOf(lines: MvLyricLine[], c: Cues): SceneSpan[] {
  const starts: number[] = [];
  SCENES.forEach((def, k) => {
    const s = sceneStart(def, lines, c);
    // 편집 중 순서가 뒤집혀도 장면이 사라지지 않게 최소 0.05초는 남긴다
    starts.push(k ? Math.max(s, starts[k - 1] + 0.05) : s);
  });
  return SCENES.map((def, k) => ({
    id: def.id,
    index: k,
    def,
    start: starts[k],
    end: k + 1 < starts.length ? starts[k + 1] : DURATION + 1,
  }));
}
