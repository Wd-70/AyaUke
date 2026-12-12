# Codex 작업 지침 — HoneyHeart♡ 기획 수정 + 뼈대

`docs/mv-codex-brief.md`, `docs/mv-codex-honeyheart-replan.md`의 규칙은 그대로다. 이번엔 범위가 **README '새 곡 순서' 8단계(뼈대)까지** 넓어진다.
작업은 계속 mv-codex worktree. 시작 전에 `git merge mv-maker`(rebase 금지)로 이 문서를 받는다.

## 1. 사용자 결정 (2026-12-12)

1. **다른 멤버**: 등장하지 않는다. 아야 단독(분신은 아야).
2. **허리 아래 의상**: 같은 방송(3/13)으로 만든 귀여워서 미안해의 치마·신발을 그대로 쓴다(`works/kawaikute/aya.ts` → `works/chidori/figure.ts`). 베레모 붉은 표식은 더한다.
3. **포인트 안무**: 후렴 군무(특히 마지막 후렴 152.35~)에 HoneyHeart **공식 안무의 포인트 동작을 일부 발췌**해 넣는다.
   어느 동작을 몇 박 가져올지는 공식 MV·안무 영상을 직접 보고 네가 고른다. 시퀀스를 통째로 옮기지 않고, 장면마다 짧게(대략 2~4박).
   3D 관절 투영(`works/odo/pose.ts` 방식)으로 짠다. 컵을 듣고 건네는 동작과 섞어도 좋다. PLAN.md에 고른 동작·박·출처 시각을 적는다.
4. **매화·수묵 교체**: 1절 매화 가지(컷 12~14 부근)와 2절 수묵 먹 번짐·갈필(컷 35~38 부근)은 밝은 팝 곡에 겉돈다.
   이 곡과 컵·실 세계에 맞는 소재로 바꾼다. 무엇으로 바꿀지는 맡긴다. 기법 다양성(한 기법이 한 구간을 넘지 않게)은 유지한다.

위 결정에 맞게 PLAN.md를 고친다(장면 표·제작량·결정 목록).

## 2. 뼈대 (README 8단계)

README '새 곡 순서' 1·2·8단계와 기존 작품(특히 `works/kawaikute/` — index.ts·timeline.ts·timeline.test.ts·kit.ts, `registry.ts` 등록)을 직접 읽고 같은 방식으로 만든다.

- `approved-clips.json`에 HoneyHeart♡(곡 `686f6ce9f4cd24e5e3c69f34`) 기준 클립 `8fWqXzQdGjOs`(12672~12858, 186초)를 **`draft: true`**로 등록. footage 좌표는 PLAN.md 측정값.
- `works/honeyheart/`: index.ts, timeline.ts(64컷 장면 목록 — 아직 안 그린 장면은 설명 글자로 보이게), envelope.ts(3/13 분석 결과), 가사(lyrics.json 등 기존 작품 형식), timeline.test.ts. registry에 연결.
- 박: 160 BPM, 마디 첫 박 0.855 + 1.5n(PLAN.md). 가사는 `align_lyrics.py` 자동 정렬 **초안** — 글자는 DB 공식 가사 그대로, 정렬은 타이밍에만(README '가사 규칙'). 후렴이 무너지는 곳은 그대로 두고 보고에 적는다(사용자가 편집기에서 맞춘다).
- 작업 폴더: `D:\cache\ayauke-mv\work\honeyheart\`에 8/14 자료와 3/13 자료(`march/`)가 섞여 있다. 제작에서 헷갈리지 않게 정리하는 방법은 맡기되, 어느 파일이 어느 방송인지 PLAN.md에 분명히 적는다.
- `works/honeyheart/proto/` 시험 코드: 사이트 빌드·lint에 걸리지 않게 둘지 옮길지 판단한다(import되지 않는 위치·형식).

### 확인

- `npx tsc --noEmit`, 바꾼 파일 eslint, `npx vitest run`(honeyheart 테스트 포함). **`npm run build`는 하지 않는다.**
- 화면 확인이 필요하면 mv-codex에서 dev 서버를 **빈 포트로 직접 띄우고 자기 PID만** 끈다(다른 node 프로세스는 건드리지 않는다).
  `/mv/<shareId>`와 편집기 `/mv/<shareId>/edit`가 열리고 장면 설명·가사 초안·박이 보이는지, `sheet.mjs`로 장면 모음을 한 번 찍어 본다.
- 제작(장면 그림)은 하지 않는다 — 뼈대에서 멈춘다. 9단계(편집기에서 가사·박 맞추기)는 사용자 몫이다.

## 3. 그대로인 금지

push·배포·유튜브 채널 작업, 운영 DB 쓰기(가사가 틀리면 PLAN.md에 적기만), `draft` 해제, main 폴더·다른 worktree, `D:\cache\ayauke-clip-analysis`, 맨 `git stash`, `git rebase`.

## 4. 끝나면

커밋(구간마다 나눠도 좋다) → 보고: PLAN.md에서 바뀐 것(고른 포인트 안무, 매화·수묵 대신 쓴 소재), 뼈대 파일 목록, 편집기 주소,
가사 초안 상태(무너진 줄), 확인 결과(tsc·lint·vitest·화면), 사용자가 편집기에서 할 일. 그리고 멈춘다.
