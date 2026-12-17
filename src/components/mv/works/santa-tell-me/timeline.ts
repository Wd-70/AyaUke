// Santa Tell Me (Ariana Grande) — 아야 커버, 2026.11.07 클립 OL9zru8t9zzD (다시보기 16055305, 26235~26442초)
// 시간은 모두 클립 시작 기준 초(MV 시각). 기획은 PLAN.md — 컷 번호·내용이 그 '장면 표'와 같다.
// 가사 글자는 공식 가사, 타이밍은 자동 정렬 초안(후렴2·드롭은 후렴1 틀로 채움) → 편집기에서 줄 시작 탭·박 보정 후 lyrics.json에 둔다.
import { toLines } from '../../lyrics-doc';
import type { MvCue, MvSection } from '../../types';
import type { Tone } from './kit';
import cuesDoc from './cues.json';
import lyricsDoc from './lyrics.json';

/**
 * 96 BPM 4/4 — 박 0.625초, 한 마디 2.5초. 마디 첫 박 = 0.016 + 2.5n
 * (반주 시작 2.52 · 드롭 152.52 · 반주 빠짐 182.52 · 끝 202.52가 모두 마디 첫 박, 그 박의 킥이 가장 셈 — PLAN.md).
 */
export const BAR = 2.5;
export const BEAT_PERIOD = BAR / 4;
export const BEAT_PHASE = 0.016;
export const DURATION = 207;

export const CUES: { beatOffset: number } = cuesDoc;
export const CUE_LIST: MvCue[] = [
  { id: 'beatOffset', label: '박 보정 — 마디 첫 박과 콘티 (+ 늦게 / − 일찍)', offset: true, t: CUES.beatOffset },
];

/** 가사 타이밍 — lyrics.json (로컬 편집기 `/mv/[id]/edit`로 조정) */
export const LYRICS = toLines(lyricsDoc);

/** 마디 번호(0부터, 소수 가능) → 시각 */
export const barTime = (bar: number, beatOffset = CUES.beatOffset) => BEAT_PHASE + beatOffset + bar * BAR;

export interface SceneDef {
  /** 시작: 가사 줄·덩어리 [줄(1부터), 덩어리(0부터)] 또는 마디 번호(가사가 없는 곳) */
  at: [number, number] | { bar: number };
  /** 구간 이름 */
  part: string;
  what: string;
  /** 기법 · 전환 */
  tech: string;
  /** 바탕(자막 색) — PLAN.md '구간별 색 규칙' */
  tone: Tone;
  /** 장면이 가사를 직접 그리면 false(아래 자막을 띄우지 않음) */
  caption?: false;
}

/** PLAN.md 장면 표(A안, 40컷). 가사 위의 컷은 그 말이 시작하는 덩어리에 붙는다 — 탭하면 함께 움직인다 */
export const SCENES: SceneDef[] = [
  { at: { bar: 0 }, part: '앞', what: '남색 밤, 불 켜진 창 하나가 아주 멀리', tech: '와이드 · 검정에서', tone: 'night' },
  { at: { bar: 1 }, part: '전주', what: '창 안 탁자 위 수화기 — 꼬인 전화선이 바닥까지 늘어져 있다', tech: '천천히 다가감', tone: 'night' },
  { at: { bar: 3 }, part: '전주', what: '아야가 수화기를 들어 귀에 대고 다이얼 2·5를 돌린다', tech: '미디엄 → 다이얼 클로즈업 · 다이얼 원 → 창', tone: 'night' },
  { at: [1, 0], part: '훅', what: '원본 ① 밝은 창 안의 진짜 아야, 밖은 남색 밤', tech: '창 정면 · 원본', tone: 'night' },
  { at: [2, 0], part: '훅', what: '전화선이 밤하늘에 꼬불꼬불 길을 그린다', tech: '그려지는 선', tone: 'night' },
  { at: [3, 0], part: '훅', what: '선이 굴뚝 위로 올라간다(산타 집 쪽)', tech: '위로 팬', tone: 'night' },
  { at: [4, 0], part: '훅', what: '선이 가랜드 전구 줄로 바뀌며 하나씩 켜진다', tech: '클로즈업 → 와이드 · 선 → 전구 줄', tone: 'night' },
  { at: [5, 0], part: '1절', what: '크림 종이 파티룸, 아야가 벽에 기대 태연한 척', tech: '망점 판화 · 크림 판이 찍힘', tone: 'cream' },
  { at: [6, 0], part: '1절', what: '그 사람의 실루엣이 방을 가로지르고 아야 고개가 따라간다', tech: '옆으로 트래킹', tone: 'cream' },
  { at: [7, 0], part: '1절', what: '라디오에서 「LET IT SNOW」 글자가 튀어나오고 아야는 귀를 막는다', tech: '키네틱 글자, 박마다 튐', tone: 'cream' },
  { at: [8, 0], part: '1절', what: '천장의 겨우살이가 따라오고 아야가 피해 다닌다', tech: '옆모습 걸음 · 따라오는 겨우살이', tone: 'cream' },
  { at: [8, 2], part: '1절', what: '겨우살이 줄기가 전화선으로 이어진다', tech: '클로즈업 · 줄기 → 선', tone: 'cream' },
  { at: [9, 0], part: '1절', what: '선이 아야 손목에 한 번 감긴다', tech: '손 클로즈업 · 판이 빨강으로', tone: 'cream' },
  { at: [10, 0], part: '후렴1', what: '빨강 바탕 「SANTA / TELL / ME」 손뼉마다 한 단어', tech: '꽉 찬 글자, 가장자리 잘림', tone: 'cherry', caption: false },
  { at: [11, 0], part: '후렴1', what: '수화기 그림 두 개가 서로 비켜 간다', tech: '좌우 대칭', tone: 'cherry' },
  { at: [12, 0], part: '후렴1', what: '아야 전신 — 수화기를 귀에 대고 왼손으로 낱말마다 손짓(후렴 훅 춤)', tech: '비스듬(face 0.25) · 다리는 곧게', tone: 'cherry' },
  { at: [13, 0], part: '후렴1', what: '선물 상자 리본이 풀려 전화선이 된다', tech: '위에서 · 회청으로 바램', tone: 'cherry' },
  { at: [14, 0], part: '2절', what: '눈 덮인 길에 발자국 두 줄 → 한 줄', tech: '위에서, 선만', tone: 'dawn' },
  { at: [15, 0], part: '2절', what: '새해 아침 창빛, 빈 베개 하나와 끊어진 전화선', tech: '느린 이동', tone: 'dawn' },
  { at: [16, 0], part: '2절', what: '꺼진 성냥 → 작은 불씨 하나(주황 한 점)', tech: '클로즈업', tone: 'dawn' },
  { at: [17, 0], part: '2절', what: '불씨가 둘로 갈라졌다 하나로', tech: '여백 크게', tone: 'dawn' },
  { at: [17, 2], part: '2절', what: '아야 옆모습 실루엣, 창밖 새벽', tech: '역광 실루엣', tone: 'dawn' },
  { at: [18, 1], part: '2절', what: '원본 ② D5 "boy~" — 회청 화면을 가르는 세로 띠로 진짜 아야', tech: '띠가 벌어짐 → 3분할', tone: 'dawn' },
  { at: [19, 0], part: '후렴2', what: '민트 3분할 — 칸마다 수화기를 다른 각도로, 선이 칸을 잇는다', tech: '분할 화면', tone: 'mint' },
  { at: [21, 0], part: '후렴2', what: '3칸이 하나로 합쳐지며 아야 전신 춤', tech: '와이드 · 선 → 굴뚝 연기', tone: 'mint' },
  { at: [23, 0], part: '브릿지', what: '짙은 밤, 벽난로 앞 빈 의자 두 개', tech: '낮은 각도', tone: 'dark' },
  { at: [24, 0], part: '브릿지', what: '벽난로 불꽃 윤곽을 전화선이 그린다(주황 작게)', tech: '그려지는 선', tone: 'dark' },
  { at: [25, 0], part: '브릿지', what: '아야가 의자에서 일어나 고개를 젓는다', tech: '미디엄 · 불이 훅 꺼짐', tone: 'dark' },
  { at: { bar: 59.65 }, part: '정지', what: '반주 정지(149.04) — 검정 화면에 크림 선 하나만 떨린다', tech: '빈 화면 · 선이 하트로 감김', tone: 'black' },
  { at: { bar: 61 }, part: '드롭', what: '원본 ③ 전화선 하트 안 활짝 웃는 진짜 아야(D5 3초)', tech: '하트 가운데 얼굴', tone: 'cherry' },
  { at: [27, 0], part: '드롭', what: '민트·크림·체리 판이 마디마다 바뀌며 부르는 낱말 「IF HE / WON’T BE … HERE」, 끝엔 아무도 받지 않는 수화기가 매달려 흔들린다', tech: '한 마디에 한 번 · 낱말은 부르는 순간에', tone: 'cherry', caption: false },
  { at: [28, 0], part: '마지막 후렴', what: '전구 줄이 걸린 거리를 아야가 걷는다', tech: '옆모습 트래킹', tone: 'mint' },
  { at: [29, 0], part: '마지막 후렴', what: '지붕 위에서 거리 전체를 내려다봄, 눈', tech: '하이 앵글', tone: 'cream' },
  { at: [30, 0], part: '마지막 후렴', what: '아야 춤(후렴 훅을 두 팔로 가장 크게), 금박 한 점', tech: '정면 · 다리는 곧게', tone: 'cherry' },
  { at: [31, 0], part: '마지막 후렴', what: '전구가 하나씩 꺼지며 다시 전화선으로', tech: '와이드 → 클로즈업 · 크림 종이로', tone: 'cherry' },
  { at: [32, 0], part: '손뼉 후렴', what: '크림 종이에 손뼉마다 남색 망점 도장', tech: '여백', tone: 'cream' },
  { at: [33, 0], part: '손뼉 후렴', what: '아야가 수화기를 귀에 대고 창가에 앉아 있다', tech: '미디엄', tone: 'cream' },
  { at: [34, 0], part: '손뼉 후렴', what: '수화기를 내려놓는다 — 선이 감긴다', tech: '손 클로즈업', tone: 'cream' },
  { at: [35, 0], part: '손뼉 후렴', what: '원본 ④ 망점 두 색 인쇄의 진짜 아야, 창밖 첫눈', tech: '얼굴 가운데 · 원본', tone: 'cream' },
  { at: { bar: 81.6 }, part: '끝', what: '제목·원곡자·AyaUke MV, 눈이 계속 내린다', tech: '계속 물러남', tone: 'cream' },
];

/** 컷 시작 시각 — 가사 줄은 지금 타이밍(편집기에서 바꾸면 따라감), 마디는 박 보정 반영 */
export function sceneStart(s: SceneDef, lines = LYRICS, beatOffset = CUES.beatOffset): number {
  if ('bar' in s.at) return Math.max(0, barTime(s.at.bar, beatOffset));
  const [line, chunk] = s.at;
  return lines[line - 1].ja[chunk].t;
}

/** 장면 경계(검수 도구·편집기용) */
export function scenesOf(lines = LYRICS, beatOffset = CUES.beatOffset): MvSection[] {
  const starts = SCENES.map((s, i) => (i === 0 ? 0 : sceneStart(s, lines, beatOffset)));
  return SCENES.map((_, i) => ({ id: `${i + 1}`, start: starts[i], end: i + 1 < starts.length ? starts[i + 1] : DURATION }));
}
